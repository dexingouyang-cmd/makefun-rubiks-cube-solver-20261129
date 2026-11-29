// Kociemba two-phase coordinates, move tables and pruning tables, built at runtime.
// My own implementation of the published algorithm: the coordinates are the standard
// ones (corner twist, edge flip, the slice-edge permutation, and the partial corner /
// edge permutations), the tables are generated here by applying moves to coordinate
// representatives and by breadth-first search. No table is shipped in the repo.

import { Cube, BASIC, cornerParity } from './cube.mjs';

// ---------------------------------------------------------------- combinatorics

const FACT = [1, 1, 2, 6, 24, 120, 720, 5040, 40320];
const CNK = [];
for (let n = 0; n <= 12; n++) {
  CNK.push(new Array(13).fill(0));
  for (let k = 0; k <= n; k++) CNK[n][k] = k === 0 || k === n ? 1 : CNK[n - 1][k - 1] + CNK[n - 1][k];
}

/** Colex rank of sorted positions pos[0] < ... < pos[k-1]: sum of C(pos[i], i+1). */
function combRank(pos, k) {
  let r = 0;
  for (let i = 0; i < k; i++) r += CNK[pos[i]][i + 1];
  return r;
}

/** Inverse: the k positions (sorted) of combination rank r among n. */
function unrankComb(r, n, k, out) {
  let x = n - 1;
  for (let i = k; i >= 1; i--) {
    while (CNK[x][i] > r) x--;
    out[i - 1] = x;
    r -= CNK[x][i];
    x--;
  }
}

/** Lehmer rank of seq (a permutation of start..start+k-1) in scan order. */
function permRank(seq, k, start) {
  let r = 0;
  for (let i = 0; i < k; i++) {
    const v = seq[i] - start;
    let smaller = 0;
    for (let j = 0; j < v; j++) {
      // Count the values below v not already used: track with a bit mask.
      if (((permRankMask >> j) & 1) === 0) smaller++;
    }
    permRankMask |= 1 << v;
    r = r * (k - i) + smaller;
  }
  permRankMask = 0;
  return r;
}
let permRankMask = 0;

/** Inverse: the permutation of start..start+k-1 with Lehmer rank r. */
function unrankPerm(r, k, start, out) {
  // pool holds the values still unused, as a small array with a live count.
  for (let i = 0; i < k; i++) unrankPool[i] = start + i;
  let n = k;
  for (let i = 0; i < k; i++) {
    const f = FACT[k - 1 - i];
    const d = (r / f) | 0;
    r -= d * f;
    out[i] = unrankPool[d];
    for (let j = d; j < n - 1; j++) unrankPool[j] = unrankPool[j + 1];
    n--;
  }
}
const unrankPool = new Int8Array(8);

// Scratch buffers for the permutation coordinate get/set (no allocation).
const _pos = new Int8Array(12);
const _seq = new Int8Array(12);

// ---------------------------------------------------------------- coordinates

// A permutation coordinate over the cubies start..end of the corners (corners=true)
// or the edges, scanned in position order. get/set work on a cubie array; positions
// holding other cubies read as -1 after set. `moveSize` is the range the move table
// is built over, which for URtoDF is smaller than the full range: the full
// placement of six edges among twelve positions has 665,280 values, but inside
// the phase-2 subgroup those six edges never leave the first eight positions, so
// only 28 combinations x 720 permutations = 20,160 values ever occur there, and
// phase 2 only ever looks the table up for such cubes. The table stores whatever
// coordinate a move produces (a non-phase-2 move may land outside the range),
// it is just never indexed by such a value.
function permCoord(corners, start, end, moveSize) {
  const k = end - start + 1;
  const n = corners ? 8 : 12;
  const fact = FACT[k];
  return {
    size: CNK[n][k] * fact,
    moveSize: moveSize || CNK[n][k] * fact,
    get(arr) {
      let x = 0;
      for (let j = 0; j < n; j++) {
        const v = arr[j];
        if (v >= start && v <= end) {
          _pos[x] = j;
          _seq[x] = v;
          x++;
        }
      }
      return combRank(_pos, k) * fact + permRank(_seq, k, start);
    },
    set(arr, index) {
      const b = index % fact;
      const a = (index / fact) | 0;
      unrankComb(a, n, k, _pos);
      unrankPerm(b, k, start, _seq);
      for (let j = 0; j < n; j++) arr[j] = -1;
      for (let i = 0; i < k; i++) arr[_pos[i]] = _seq[i];
      return arr;
    },
  };
}

const twistCoord = {
  size: 2187,
  get(co) {
    let v = 0;
    for (let i = 0; i <= 6; i++) v = 3 * v + co[i];
    return v;
  },
  set(co, t) {
    let parity = 0;
    for (let i = 6; i >= 0; i--) {
      const d = t % 3;
      t = (t / 3) | 0;
      co[i] = d;
      parity += d;
    }
    co[7] = (3 - (parity % 3)) % 3;
  },
};

const flipCoord = {
  size: 2048,
  get(eo) {
    let v = 0;
    for (let i = 0; i <= 10; i++) v = 2 * v + eo[i];
    return v;
  },
  set(eo, f) {
    let parity = 0;
    for (let i = 10; i >= 0; i--) {
      const d = f % 2;
      f = (f / 2) | 0;
      eo[i] = d;
      parity += d;
    }
    eo[11] = (2 - (parity % 2)) % 2;
  },
};

export const COORD = {
  twist: twistCoord,
  flip: flipCoord,
  frToBr: permCoord(false, 8, 11),
  urfToDlf: permCoord(true, 0, 5),
  urToDf: permCoord(false, 0, 5, 20160),
  urToUl: permCoord(false, 0, 2),
  ubToDf: permCoord(false, 3, 5),
};

// Sizes of the coordinates.
export const N_TWIST = 2187;
export const N_FLIP = 2048;
export const N_SLICE = 495; // combinations of 4 slice-edge positions out of 12
export const N_SLICE_PERM = 24; // permutations of the 4 slice edges
export const N_URF = 20160;
export const N_URDF = 20160;
export const N_URUL = 1320;
export const N_UBDF = 1320;

// The combination rank of the home slice positions {8,9,10,11}: C(8,1)+C(9,2)+C(10,3)+C(11,4).
export const SLICE_HOME = 494;

/** Phase 2's moves: U, U2, U', R2, F2, D, D2, D', L2, B2. */
export const MOVES2 = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16];
const IN_MOVES2 = new Uint8Array(18);
for (const m of MOVES2) IN_MOVES2[m] = 1;
export { IN_MOVES2 };

/** Moves allowed after a move of face `last` (6 = no previous move): no face twice
 *  running, and opposite faces only in the order U D, R L, F B. */
function nextMoves(moves) {
  return Array.from({ length: 7 }, (_, last) => {
    const out = [];
    for (let face = 0; face < 6; face++) {
      if (last === 6 || (face !== last && face !== last - 3)) {
        for (let p = 0; p < 3; p++) out.push(face * 3 + p);
      }
    }
    return Int8Array.from(out.filter((m) => moves === null || moves.includes(m)));
  });
}
export const NEXT1 = nextMoves(null);
export const NEXT2 = nextMoves(MOVES2);

/** 1 when move m permutes the corners oddly: a quarter turn is one 4-cycle (odd),
 *  a half turn is two disjoint swaps (even), a counter-quarter is three quarter
 *  turns (odd). */
export const PARITY_FLIP = new Uint8Array(18);
for (let m = 0; m < 18; m++) PARITY_FLIP[m] = m % 3 === 1 ? 0 : 1;

// ---------------------------------------------------------------- tables

export const T = {};

/** Apply one quarter turn of face f to the four scratch cubie arrays, in place. */
function applyFace(cp, co, ep, eo, f, cp2, co2, ep2, eo2) {
  const t = BASIC[f];
  for (let to = 0; to < 8; to++) {
    cp2[to] = cp[t.cp[to]];
    co2[to] = (co[t.cp[to]] + t.co[to]) % 3;
  }
  for (let to = 0; to < 12; to++) {
    ep2[to] = ep[t.ep[to]];
    eo2[to] = (eo[t.ep[to]] + t.eo[to]) % 2;
  }
  cp.set(cp2);
  co.set(co2);
  ep.set(ep2);
  eo.set(eo2);
}

/** Move table for one coordinate: table[idx*18 + m] is the coordinate after move m.
 *  Built by setting scratch arrays to idx, turning each face once, twice, three
 *  times, and reading the coordinate back. Built over `moveSize` values (see
 *  permCoord), not the full range, for coordinates whose phase-2 range is smaller. */
function buildMoveTable(coord, kind) {
  const size = coord.moveSize || coord.size;
  const table = new Int32Array(size * 18);
  // The scratch cubie arrays start as the identity permutation: the orientation
  // coordinates only set the orientation arrays, so the permutation arrays must
  // already hold a valid cube state for the face turns to permute correctly.
  const cp = Int8Array.from([0, 1, 2, 3, 4, 5, 6, 7]);
  const co = new Int8Array(8);
  const ep = Int8Array.from([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  const eo = new Int8Array(12);
  const cp2 = new Int8Array(8);
  const co2 = new Int8Array(8);
  const ep2 = new Int8Array(12);
  const eo2 = new Int8Array(12);
  const isCorner = kind === 'corner';
  const isOri = coord === twistCoord || coord === flipCoord;
  for (let i = 0; i < size; i++) {
    if (isOri) {
      if (coord === twistCoord) coord.set(co, i);
      else coord.set(eo, i);
    } else {
      coord.set(isCorner ? cp : ep, i);
    }
    for (let f = 0; f < 6; f++) {
      for (let k = 0; k < 3; k++) {
        applyFace(cp, co, ep, eo, f, cp2, co2, ep2, eo2);
        table[i * 18 + f * 3 + k] = isOri
          ? coord === twistCoord
            ? coord.get(co)
            : coord.get(eo)
          : coord.get(isCorner ? cp : ep);
      }
      applyFace(cp, co, ep, eo, f, cp2, co2, ep2, eo2); // fourth turn restores
    }
  }
  return table;
}

/** Breadth-first pruning table over `size` states, starting from state `start`:
 *  table[i] is the distance from `start`, 255 where unreachable. `decode(i)` is
 *  called once per state and `next(m)` once per move, both reading the decoded
 *  state from closure, so no division happens in the inner loop. */
function buildPruningTable(size, start, moves, decode, next) {
  const table = new Uint8Array(size).fill(255);
  table[start] = 0;
  const queue = new Int32Array(size);
  let head = 0;
  let tail = 0;
  queue[tail++] = start;
  while (head < tail) {
    const i = queue[head++];
    const d = table[i] + 1;
    decode(i);
    for (let k = 0; k < moves.length; k++) {
      const j = next(moves[k]);
      if (table[j] === 255) {
        table[j] = d;
        queue[tail++] = j;
      }
    }
  }
  return table;
}

/** Builds every table once. */
export function initTables() {
  if (T.ready) return;
  T.twist = buildMoveTable(twistCoord, 'corner');
  T.flip = buildMoveTable(flipCoord, 'edge');
  T.frToBr = buildMoveTable(COORD.frToBr, 'edge');
  T.urfToDlf = buildMoveTable(COORD.urfToDlf, 'corner');
  T.urToDf = buildMoveTable(COORD.urToDf, 'edge');
  T.urToUl = buildMoveTable(COORD.urToUl, 'edge');
  T.ubToDf = buildMoveTable(COORD.ubToDf, 'edge');

  // The slice combination after each move, and the slice permutation after each
  // phase-2 move, as small tables of their own, so the pruning BFS below does no
  // division in its inner loop.
  T.sliceMove = new Int16Array(N_SLICE * 18);
  for (let s = 0; s < N_SLICE; s++) {
    for (let m = 0; m < 18; m++) T.sliceMove[s * 18 + m] = (T.frToBr[s * 24 * 18 + m] / 24) | 0;
  }
  T.slicePermMove = new Int8Array(N_SLICE_PERM * 18);
  for (let p = 0; p < N_SLICE_PERM; p++) {
    for (let m = 0; m < 18; m++) T.slicePermMove[p * 18 + m] = T.frToBr[(SLICE_HOME * 24 + p) * 18 + m] % 24;
  }

  // Merge table: merge[urToUl * 336 + ubToDf] is the URtoDF coordinate of the cube
  // holding those two partial edge placements, or -1 when they clash. Only valid
  // for cubes in the phase-2 subgroup, where edges 0..5 sit in the first eight
  // positions, so both partial coordinates are below 336. The partial placements
  // are decoded once each (positions + values), then merged by ranking the union.
  T.merge = new Int32Array(336 * 336);
  const partPos = new Int8Array(2 * 336 * 3);
  const partVal = new Int8Array(2 * 336 * 3);
  const epTmp = new Int8Array(12);
  for (const [coord, base] of [
    [COORD.urToUl, 0],
    [COORD.ubToDf, 336 * 3],
  ]) {
    for (let x = 0; x < 336; x++) {
      coord.set(epTmp, x);
      let w = 0;
      for (let p = 0; p < 12; p++) {
        if (epTmp[p] !== -1) {
          partPos[base + x * 3 + w] = p;
          partVal[base + x * 3 + w] = epTmp[p];
          w++;
        }
      }
    }
  }
  const unionPos = new Int8Array(6);
  const unionVal = new Int8Array(6);
  for (let x = 0; x < 336; x++) {
    for (let y = 0; y < 336; y++) {
      let clash = false;
      for (let i = 0; i < 3; i++) {
        unionPos[i] = partPos[x * 3 + i];
        unionVal[i] = partVal[x * 3 + i];
        unionPos[3 + i] = partPos[336 * 3 + y * 3 + i];
        unionVal[3 + i] = partVal[336 * 3 + y * 3 + i];
      }
      for (let i = 0; i < 3 && !clash; i++) {
        for (let j = 0; j < 3; j++) {
          if (unionPos[i] === unionPos[3 + j]) {
            clash = true;
            break;
          }
        }
      }
      if (clash) {
        T.merge[x * 336 + y] = -1;
        continue;
      }
      // Sort the six union positions (insertion sort, tiny) and rank the
      // combination and the permutation of the values in position order.
      for (let i = 1; i < 6; i++) {
        const p = unionPos[i];
        const v = unionVal[i];
        let j = i - 1;
        while (j >= 0 && unionPos[j] > p) {
          unionPos[j + 1] = unionPos[j];
          unionVal[j + 1] = unionVal[j];
          j--;
        }
        unionPos[j + 1] = p;
        unionVal[j + 1] = v;
      }
      T.merge[x * 336 + y] = combRank(unionPos, 6) * 720 + permRank(unionVal, 6, 0);
    }
  }

  const all18 = Array.from({ length: 18 }, (_, m) => m);
  let dTwist = 0;
  let dSlice = 0;
  let dFlip = 0;
  let dC = 0;
  let dSlicePerm = 0;
  let dParity = 0;
  // Phase-1 pruning: (twist, slice-combination) and (flip, slice-combination).
  // The solved cube sits at slice SLICE_HOME, so the BFS starts there.
  T.pSliceTwist = buildPruningTable(
    N_TWIST * N_SLICE,
    SLICE_HOME,
    all18,
    (i) => {
      dSlice = i % N_SLICE;
      dTwist = (i / N_SLICE) | 0;
    },
    (m) => T.twist[dTwist * 18 + m] * N_SLICE + T.sliceMove[dSlice * 18 + m]
  );
  T.pSliceFlip = buildPruningTable(
    N_FLIP * N_SLICE,
    SLICE_HOME,
    all18,
    (i) => {
      dSlice = i % N_SLICE;
      dFlip = (i / N_SLICE) | 0;
    },
    (m) => T.flip[dFlip * 18 + m] * N_SLICE + T.sliceMove[dSlice * 18 + m]
  );
  // Phase-2 pruning: (URFtoDLF, slice-permutation, parity) and (URtoDF, ...).
  // Inside phase 2 the slice edges never leave the middle layer, so the FRtoBR
  // combination stays SLICE_HOME and only its permutation part moves.
  T.pSliceUrf = buildPruningTable(
    N_SLICE_PERM * N_URF * 2,
    0,
    MOVES2,
    (i) => {
      dParity = i % 2;
      dSlicePerm = ((i / 2) | 0) % N_SLICE_PERM;
      dC = (i / 2 / N_SLICE_PERM) | 0;
    },
    (m) => (T.urfToDlf[dC * 18 + m] * N_SLICE_PERM + T.slicePermMove[dSlicePerm * 18 + m]) * 2 + (dParity ^ PARITY_FLIP[m])
  );
  T.pSliceUrDf = buildPruningTable(
    N_SLICE_PERM * N_URDF * 2,
    0,
    MOVES2,
    (i) => {
      dParity = i % 2;
      dSlicePerm = ((i / 2) | 0) % N_SLICE_PERM;
      dC = (i / 2 / N_SLICE_PERM) | 0;
    },
    (m) => (T.urToDf[dC * 18 + m] * N_SLICE_PERM + T.slicePermMove[dSlicePerm * 18 + m]) * 2 + (dParity ^ PARITY_FLIP[m])
  );
  T.ready = true;
}

/** Lower bounds on the moves still needed: phase 1 and phase 2. */
export function dist1(flip, twist, slice) {
  const a = T.pSliceFlip[flip * N_SLICE + slice];
  const b = T.pSliceTwist[twist * N_SLICE + slice];
  return a > b ? a : b;
}
export function dist2(urToDf, urfToDlf, slicePerm, parity) {
  const a = T.pSliceUrDf[(urToDf * N_SLICE_PERM + slicePerm) * 2 + parity];
  const b = T.pSliceUrf[(urfToDlf * N_SLICE_PERM + slicePerm) * 2 + parity];
  return a > b ? a : b;
}

export { cornerParity };
