// Cubie model of the 3x3x3 cube, written from the cube's geometry.
// Corners: 0 URF, 1 UFL, 2 ULB, 3 UBR, 4 DFR, 5 DLF, 6 DBL, 7 DRB.
// Edges:   0 UR, 1 UF, 2 UL, 3 UB, 4 DR, 5 DF, 6 DL, 7 DB, 8 FR, 9 FL, 10 BL, 11 BR.
// A move is face*3 + power, faces in the order U R F D L B; power 0 is a clockwise
// quarter turn, 1 a half turn, 2 a counter-clockwise quarter turn (half-turn metric).
// The facelet string is Kociemba's order: faces U, R, F, D, L, B, nine facelets each,
// read row by row as the face is seen from outside, U up for the side faces.

export const FACES = 'URFDLB';

// Facelet index of each cubie position, primary facelet first (the U/D face for a
// corner, the U/D face for a U/D-layer edge, the F/B face for a middle-layer edge).
export const CORNER_FACELETS = [
  [8, 9, 20], // URF: U9 R1 F3
  [6, 18, 38], // UFL: U7 F1 L3
  [0, 36, 47], // ULB: U1 L1 B3
  [2, 45, 11], // UBR: U3 B1 R3
  [29, 26, 15], // DFR: D3 F9 R7
  [27, 44, 24], // DLF: D1 L9 F7
  [33, 53, 42], // DBL: D7 B9 L7
  [35, 17, 51], // DRB: D9 R9 B7
];
export const EDGE_FACELETS = [
  [5, 10], // UR: U6 R2
  [7, 19], // UF: U8 F2
  [3, 37], // UL: U4 L2
  [1, 46], // UB: U2 B2
  [32, 16], // DR: D6 R8
  [28, 25], // DF: D2 F8
  [30, 43], // DL: D4 L8
  [34, 52], // DB: D8 B8
  [23, 12], // FR: F6 R4
  [21, 41], // FL: F4 L6
  [50, 39], // BL: B6 L4
  [48, 14], // BR: B4 R6
];
export const CORNER_COLORS = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
export const EDGE_COLORS = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];

// The six clockwise quarter turns, as cubie maps. turn.cp[to] is the cubie that moves
// INTO position `to`; turn.co[to] is the twist added to the corner arriving there,
// turn.eo[to] the flip added to the edge arriving there. Derived from the geometry:
// a U turn cycles the four U corners and the four U edges and twists nothing; an R
// turn cycles URF->DFR->DRB->UBR and UR->FR->DR->BR with the standard twists, and so
// on for the other faces.
export const BASIC = [
  { cp: [3, 0, 1, 2, 4, 5, 6, 7], co: [0, 0, 0, 0, 0, 0, 0, 0], ep: [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] }, // U
  { cp: [4, 1, 2, 0, 7, 5, 6, 3], co: [2, 0, 0, 1, 1, 0, 0, 2], ep: [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] }, // R
  { cp: [1, 5, 2, 3, 0, 4, 6, 7], co: [1, 2, 0, 0, 2, 1, 0, 0], ep: [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11], eo: [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0] }, // F
  { cp: [0, 1, 2, 3, 5, 6, 7, 4], co: [0, 0, 0, 0, 0, 0, 0, 0], ep: [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] }, // D
  { cp: [0, 2, 6, 3, 4, 1, 5, 7], co: [0, 1, 2, 0, 0, 2, 1, 0], ep: [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] }, // L
  { cp: [0, 1, 3, 7, 4, 5, 2, 6], co: [0, 0, 1, 2, 0, 0, 2, 1], ep: [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7], eo: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1] }, // B
];

/** A cube as four plain arrays: cp/co (corners), ep/eo (edges). */
export class Cube {
  constructor() {
    this.cp = [0, 1, 2, 3, 4, 5, 6, 7];
    this.co = [0, 0, 0, 0, 0, 0, 0, 0];
    this.ep = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    this.eo = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  }

  /** Multiply this cube by a quarter-turn map (corners only). */
  cornerMultiply(t) {
    const cp = new Array(8);
    const co = new Array(8);
    for (let to = 0; to < 8; to++) {
      const from = t.cp[to];
      cp[to] = this.cp[from];
      co[to] = (this.co[from] + t.co[to]) % 3;
    }
    this.cp = cp;
    this.co = co;
    return this;
  }

  /** Multiply this cube by a quarter-turn map (edges only). */
  edgeMultiply(t) {
    const ep = new Array(12);
    const eo = new Array(12);
    for (let to = 0; to < 12; to++) {
      const from = t.ep[to];
      ep[to] = this.ep[from];
      eo[to] = (this.eo[from] + t.eo[to]) % 2;
    }
    this.ep = ep;
    this.eo = eo;
    return this;
  }

  /** Apply one move number (face*3 + power). */
  turn(m) {
    const face = BASIC[(m / 3) | 0];
    for (let k = 0; k <= m % 3; k++) this.cornerMultiply(face).edgeMultiply(face);
    return this;
  }

  apply(moves) {
    for (const m of moves) this.turn(m);
    return this;
  }

  isSolved() {
    for (let i = 0; i < 8; i++) if (this.cp[i] !== i || this.co[i] !== 0) return false;
    for (let i = 0; i < 12; i++) if (this.ep[i] !== i || this.eo[i] !== 0) return false;
    return true;
  }

  /** The 54-letter facelet string of this cube. */
  toFacelets() {
    const out = new Array(54);
    for (let i = 0; i < 6; i++) out[9 * i + 4] = FACES[i];
    for (let i = 0; i < 8; i++) {
      for (let n = 0; n < 3; n++) out[CORNER_FACELETS[i][(n + this.co[i]) % 3]] = CORNER_COLORS[this.cp[i]][n];
    }
    for (let i = 0; i < 12; i++) {
      for (let n = 0; n < 2; n++) out[EDGE_FACELETS[i][(n + this.eo[i]) % 2]] = EDGE_COLORS[this.ep[i]][n];
    }
    return out.join('');
  }

  /** The cube a facelet string names, or null when it names no reachable cube. */
  static fromFacelets(s) {
    if (typeof s !== 'string' || !/^[URFDLB]{54}$/.test(s)) return null;
    for (let i = 0; i < 6; i++) if (s[9 * i + 4] !== FACES[i]) return null;
    const c = new Cube();
    const seenC = new Set();
    for (let i = 0; i < 8; i++) {
      const fl = CORNER_FACELETS[i];
      let ori = 0;
      while (ori < 3 && s[fl[ori]] !== 'U' && s[fl[ori]] !== 'D') ori++;
      if (ori === 3) return null;
      const col = s[fl[ori]] + s[fl[(ori + 1) % 3]] + s[fl[(ori + 2) % 3]];
      const j = CORNER_COLORS.indexOf(col);
      if (j < 0 || seenC.has(j)) return null;
      seenC.add(j);
      c.cp[i] = j;
      c.co[i] = ori;
    }
    const seenE = new Set();
    for (let i = 0; i < 12; i++) {
      const fl = EDGE_FACELETS[i];
      const a = s[fl[0]];
      const b = s[fl[1]];
      // Orientation is 0 when the piece's two colours appear in the order of
      // this position's facelets (the first facelet listed above), 1 when they
      // appear reversed.
      let j = EDGE_COLORS.indexOf(a + b);
      let o = 0;
      if (j < 0) {
        j = EDGE_COLORS.indexOf(b + a);
        o = 1;
      }
      if (j < 0 || seenE.has(j)) return null;
      seenE.add(j);
      c.ep[i] = j;
      c.eo[i] = o;
    }
    if (c.toFacelets() !== s) return null;
    return c;
  }
}

/** The name of move number m: U, U2, U', R, ... B'. */
export const moveName = (m) => FACES[(m / 3) | 0] + ['', '2', "'"][m % 3];

/** A move string as move numbers, or null when a token is no move. */
export function parseMoves(text) {
  const out = [];
  for (const tok of text.split(/\s+/)) {
    if (tok === '') continue;
    const m = /^([URFDLB])([2']?)$/.exec(tok);
    if (m === null) return null;
    out.push(FACES.indexOf(m[1]) * 3 + (m[2] === '' ? 0 : m[2] === '2' ? 1 : 2));
  }
  return out;
}

/** Corner permutation parity of a cube: 0 even, 1 odd. */
export function cornerParity(cube) {
  let s = 0;
  for (let i = 7; i >= 1; i--) for (let j = i - 1; j >= 0; j--) if (cube.cp[j] > cube.cp[i]) s++;
  return s % 2;
}
