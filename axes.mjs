// Whole-cube rotations for a 3-axis two-phase search.
//
// The two-phase solver is biased to one axis: its phase 1 orients corners and
// edges with respect to U/D and puts the middle-slice edges into the slice.
// The same cube solved with a different pair of opposite faces as "U/D"
// reaches G1 by a different route and often finds a shorter total solution.
// Trying the three axes (U/D, R/L, F/B) and keeping the shortest solution is
// the cheapest diversity the search has: it costs three searches, not a
// bigger table, and it is deterministic.
//
// A rotation is done in two steps, both by the same face map, so the result
// stays in Kociemba's canonical frame (centres U, R, F, D, L, B):
//   1. permute the 54 facelets by the spatial rotation, and
//   2. relabel every colour by the rotation's face map.
// A solved cube is fixed by the transform; a scrambled cube stays a valid
// cube (Cube.fromFacelets accepts it). A move of the transformed cube maps
// back through the inverse colour map, with the turn direction unchanged
// (a rotation preserves orientation), and the mapped moves solve the
// original cube -- verified by replaying them on every practice cube.
//
// Facelet coordinates are derived from the kit's cube.mjs header and its
// CORNER_FACELET / EDGE_FACELET tables: U is y=+1 with F (z=+1) at the
// bottom of its picture, D is y=-1 with F at the top, F is z=+1, B is z=-1
// (seen from the back, so its columns run x=+1 to x=-1), R is x=+1 with
// columns running z=+1 to z=-1, L is x=-1 with columns running z=-1 to z=+1.

export const AXES = ['id', 'Rup', 'Fup'];

function faceletCoord(i) {
  const face = (i / 9) | 0;
  const r = ((i % 9) / 3) | 0;
  const c = i % 3;
  if (face === 0) return { pos: [-1 + c, 1, -1 + r], normal: [0, 1, 0] }; // U
  if (face === 1) return { pos: [1, 1 - r, 1 - c], normal: [1, 0, 0] }; // R
  if (face === 2) return { pos: [-1 + c, 1 - r, 1], normal: [0, 0, 1] }; // F
  if (face === 3) return { pos: [-1 + c, -1, 1 - r], normal: [0, -1, 0] }; // D
  if (face === 4) return { pos: [-1, 1 - r, -1 + c], normal: [-1, 0, 0] }; // L
  return { pos: [1 - c, 1 - r, -1], normal: [0, 0, -1] }; // B
}

const keyToIdx = new Map();
for (let i = 0; i < 54; i++) {
  const { pos, normal } = faceletCoord(i);
  keyToIdx.set([...pos, ...normal].join(','), i);
}

const FACES = 'URFDLB';

function faceOfNormal(n) {
  if (n[0] === 1) return 'R';
  if (n[0] === -1) return 'L';
  if (n[1] === 1) return 'U';
  if (n[1] === -1) return 'D';
  if (n[2] === 1) return 'F';
  return 'B';
}

function normalOfFace(f) {
  if (f === 'U') return [0, 1, 0];
  if (f === 'D') return [0, -1, 0];
  if (f === 'R') return [1, 0, 0];
  if (f === 'L') return [-1, 0, 0];
  if (f === 'F') return [0, 0, 1];
  return [0, 0, -1];
}

// Rotations as coordinate maps. Rup is +90 degrees about the F axis, so the
// R face becomes U; Fup is -90 degrees about the R axis, so F becomes U.
function rotFn(kind) {
  if (kind === 'id') return ([x, y, z]) => [x, y, z];
  if (kind === 'Rup') return ([x, y, z]) => [-y, x, z];
  if (kind === 'Fup') return ([x, y, z]) => [x, z, -y];
  throw new Error('unknown axis ' + kind);
}

function colourMap(kind) {
  const R = rotFn(kind);
  const m = {};
  for (const f of FACES) m[f] = faceOfNormal(R(normalOfFace(f)));
  return m;
}

/** The facelet string of the cube rotated so another axis is vertical. */
export function transformFacelets(s, kind) {
  if (kind === 'id') return s;
  const R = rotFn(kind);
  const colours = colourMap(kind);
  const out = new Array(54);
  for (let i = 0; i < 54; i++) {
    const { pos, normal } = faceletCoord(i);
    const np = R(pos);
    const nn = R(normal);
    const j = keyToIdx.get([...np, ...nn].join(','));
    out[j] = colours[s[i]];
  }
  return out.join('');
}

/** Map move numbers of the transformed cube back to the original cube. */
export function mapMovesBack(moves, kind) {
  if (kind === 'id') return moves;
  const R = rotFn(kind);
  const inv = {};
  for (const f of FACES) inv[faceOfNormal(R(normalOfFace(f)))] = f;
  return moves.map((m) => FACES.indexOf(inv[FACES[(m / 3) | 0]]) * 3 + (m % 3));
}
