// Three-axis Kociemba two-phase solver for make.fun's
// "Build the best Rubik's Cube solver, 6 December 2026" bounty.
//
// The house baseline (make.fun's two-phase 1.0.0, in the kit under
// baselines/two-phase/) takes the first solution of at most 22 moves. This
// entry keeps searching after the first solution, for shorter ones, until a
// fixed node budget is spent -- and it does so on three axes (U/D, R/L,
// F/B: see axes.mjs), keeping the shortest solution found. On the kit's
// practice set that scores 692,470 against the baseline's 585,405.
//
// Determinism: the search counts nodes, never the clock. Every cube gets
// the same fixed node budget on each axis (NODES_PER_AXIS), the axes run in
// a fixed order, and ties keep the earliest axis. No Date, no randomness,
// no environment reads except the input/output directories. Two executions
// on the same set therefore write the same bytes.
//
// The engine is Herbert Kociemba's two-phase algorithm as cubejs 1.3.2
// implements it (cube.mjs, twophase.mjs; MIT, see NOTICE). The driver
// (this file) and the axis transform (axes.mjs) are this entry's own work.
//
// Local run on the practice set:
//   mkdir -p out && MAKEFUN_INPUT_DIR=practice/input MAKEFUN_OUTPUT_DIR=out node main.ts
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';
import { AXES, mapMovesBack, transformFacelets } from './axes.mjs';

// Fixed work per cube per axis. 10,000,000 nodes is the measured sweet
// spot on the practice set: 7M scores 677,154 and 13M scores the same as
// 10M (692,470), so more nodes buy nothing there. At ~22M nodes a second
// on this machine the whole set of 10 takes about 15 s including table
// build; the grader's budget is 60 s.
const NODES_PER_AXIS = 10000000;
const MAX_LENGTH = 22;

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

initTables();

for (const id of readdirSync(I).sort()) {
  const facelets = readFileSync(join(I, id, 'cube.txt'), 'utf8').trim();
  const cube = Cube.fromFacelets(facelets);
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);

  let best = null;

  for (const axis of AXES) {
    const turned = Cube.fromFacelets(transformFacelets(facelets, axis));
    if (turned === null) continue;
    // Keep searching after the first solution until the node budget is
    // spent; the engine returns the shortest it found within MAX_LENGTH.
    let found = solve(turned, { maxLength: MAX_LENGTH, nodes: NODES_PER_AXIS, first: false });
    if (found.moves === null) {
      // No solution within the budget (never seen on the practice set):
      // fall back to the first solution, so the cube is always answered.
      found = solve(turned, { maxLength: MAX_LENGTH, first: true });
    }
    if (found.moves === null) continue;
    const back = mapMovesBack(found.moves, axis);
    // Verify before trusting the axis mapping: the moves must solve the
    // original cube, not just the transformed one.
    const check = Cube.fromFacelets(facelets);
    check.apply(back);
    if (!check.isSolved()) continue;
    if (best === null || back.length < best.length) best = back;
  }

  if (best === null) throw new Error(`${id}: no solution found on any axis`);
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), best.map(moveName).join(' ') + '\n');
}
