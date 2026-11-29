// Whole-cube rotations, for solving with a different U/D axis. A rotation is a
// permutation of the 54 facelets, derived from 3D coordinates: each facelet has a
// position (x, y, z) and an outward normal, the rotation matrix is applied to
// both, and the new face and in-face position are read back. The three axis
// choices are the identity, the rotation that brings R up to U, and the one that
// brings F up to U. A solution found for a rotated cube is mapped back by sending
// each move's face through the inverse rotation (a proper rotation keeps a
// clockwise turn clockwise).

const FACES = 'URFDLB';

// (face, row, col) -> 3D position and outward normal. x right (R), y up (U),
// z out of F. Rows run top to bottom as the face is seen from outside with U up
// (for R, F, L, B); U's picture has F at the bottom, D's has F at the top.
function faceletGeom(face, row, col) {
  switch (face) {
    case 'U': return { p: [col - 1, 1, row - 1], n: [0, 1, 0] };
    case 'D': return { p: [col - 1, -1, 1 - row], n: [0, -1, 0] };
    case 'F': return { p: [col - 1, 1 - row, 1], n: [0, 0, 1] };
    case 'B': return { p: [1 - col, 1 - row, -1], n: [0, 0, -1] };
    case 'R': return { p: [1, 1 - row, 1 - col], n: [1, 0, 0] };
    case 'L': return { p: [-1, 1 - row, col - 1], n: [-1, 0, 0] };
    default: throw new Error('bad face ' + face);
  }
}

// 3D position and normal -> (face, row, col).
function geomToFacelet(p, n) {
  let face;
  if (n[1] === 1) face = 'U';
  else if (n[1] === -1) face = 'D';
  else if (n[2] === 1) face = 'F';
  else if (n[2] === -1) face = 'B';
  else if (n[0] === 1) face = 'R';
  else face = 'L';
  let row;
  let col;
  switch (face) {
    case 'U': col = p[0] + 1; row = p[2] + 1; break;
    case 'D': col = p[0] + 1; row = 1 - p[2]; break;
    case 'F': col = p[0] + 1; row = 1 - p[1]; break;
    case 'B': col = 1 - p[0]; row = 1 - p[1]; break;
    case 'R': col = 1 - p[2]; row = 1 - p[1]; break;
    case 'L': col = p[2] + 1; row = 1 - p[1]; break;
    default: throw new Error('bad face');
  }
  return { face, row, col };
}

// A rotation is a 3x3 matrix (rows) applied to [x, y, z].
function applyMat(mat, v) {
  return [mat[0][0] * v[0] + mat[0][1] * v[1] + mat[0][2] * v[2], mat[1][0] * v[0] + mat[1][1] * v[1] + mat[1][2] * v[2], mat[2][0] * v[0] + mat[2][1] * v[1] + mat[2][2] * v[2]];
}

// The facelet permutation for a rotation: perm[newIndex] = oldIndex, so the
// rotated facelet string is new[i] = old[perm[i]].
function rotationPerm(mat) {
  const perm = new Array(54);
  for (let f = 0; f < 6; f++) {
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const g = faceletGeom(FACES[f], r, c);
        const p2 = applyMat(mat, g.p);
        const n2 = applyMat(mat, g.n);
        const t = geomToFacelet(p2, n2);
        const newIndex = 9 * FACES.indexOf(t.face) + t.row * 3 + t.col;
        const oldIndex = 9 * f + r * 3 + c;
        perm[newIndex] = oldIndex;
      }
    }
  }
  return perm;
}

// Rotations (matrices). Identity; +90 degrees about the F axis, which brings R
// up to U; -90 degrees about the R axis, which brings F up to U.
const ROTATIONS = [
  {
    name: 'U',
    mat: [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ],
  },
  {
    name: 'R',
    mat: [
      [0, -1, 0],
      [1, 0, 0],
      [0, 0, 1],
    ],
  },
  {
    name: 'F',
    mat: [
      [1, 0, 0],
      [0, 0, 1],
      [0, -1, 0],
    ],
  },
];

// For each rotation: the facelet permutation, and the face map new-face -> old-face
// (so a move on new-face f in the rotated cube is a move on old-face faceMap[f]).
// Also the colour relabel old-face -> new-face: a rotated facelet string has the
// centres permuted, which fromFacelets rejects, so the colours are renamed so the
// face now at each position carries that position's name.
export const AXES = ROTATIONS.map((rot) => {
  const perm = rotationPerm(rot.mat);
  // The face map: rotate the centre facelet of each face and see where it lands.
  const faceMap = new Array(6);
  for (let f = 0; f < 6; f++) {
    const centre = 9 * f + 4;
    const oldIndex = perm[centre];
    faceMap[f] = (oldIndex / 9) | 0;
  }
  // The inverse facelet permutation, for rotating facelets back.
  const invPerm = new Array(54);
  for (let i = 0; i < 54; i++) invPerm[perm[i]] = i;
  // Colour relabel: the old face that now sits at new face f takes f's name.
  const relabel = new Array(6);
  for (let f = 0; f < 6; f++) relabel[faceMap[f]] = f;
  return { name: rot.name, perm, invPerm, faceMap, relabel };
});

/** The facelet string of `facelets` rotated by `axis` (an entry of AXES), with the
 *  colours renamed so the centres match their faces (a valid cube string). */
export function rotateFacelets(facelets, axis) {
  const out = new Array(54);
  for (let i = 0; i < 54; i++) out[i] = FACES[axis.relabel[FACES.indexOf(facelets[axis.perm[i]])]];
  return out.join('');
}

/** Map a move (face*3+power) found on a rotated cube back to the original cube:
 *  the face goes through the rotation's face map, the power is unchanged. */
export function unrotateMove(move, axis) {
  const face = (move / 3) | 0;
  const power = move % 3;
  return axis.faceMap[face] * 3 + power;
}

/** Map a whole move list back. */
export function unrotateMoves(moves, axis) {
  return moves.map((m) => unrotateMove(m, axis));
}
