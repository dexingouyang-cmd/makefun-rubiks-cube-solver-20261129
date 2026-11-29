// The two-phase search: my own implementation of Kociemba's published method.
// Phase 1 searches (by iterative deepening) for a sequence that brings the cube
// into the subgroup H = <U, D, R2, F2, L2, B2> (corners oriented, edges oriented,
// slice edges in the middle layer). Phase 2 finishes the cube inside H, where
// only the ten moves U, U2, U', R2, F2, D, D2, D', L2, B2 are needed. Both phases
// are depth-first with the pruning-table distances as admissible heuristics, and
// the search is driven by a fixed node budget (never by the wall clock), so the
// result is deterministic. The best (shortest) solution found within the budget
// is returned.

import { COORD, T, initTables, dist1, dist2, MOVES2, IN_MOVES2, NEXT1, NEXT2, PARITY_FLIP, SLICE_HOME } from './coords.mjs';
import { cornerParity } from './cube.mjs';

export const MOVE_NAMES = ['U', 'U2', "U'", 'R', 'R2', "R'", 'F', 'F2', "F'", 'D', 'D2', "D'", 'L', 'L2', "L'", 'B', 'B2', "B'"];

/** Solve one cube. Returns {moves: Int8Array|null, nodes}. `budget` is the maximum
 *  number of search nodes (a node is one phase-1 or phase-2 call); the search
 *  stops when it is spent, and the best solution found so far is returned. With
 *  `first` it stops at the first solution found instead of improving it. */
export function solveCube(cube, budget, first = false) {
  initTables();
  const flip0 = COORD.flip.get(cube.eo);
  const twist0 = COORD.twist.get(cube.co);
  const frtobr0 = COORD.frToBr.get(cube.ep);
  const slice0 = (frtobr0 / 24) | 0;
  const parity0 = cornerParity(cube);
  const urftodlf0 = COORD.urfToDlf.get(cube.cp);
  const urtoul0 = COORD.urToUl.get(cube.ep);
  const ubtodf0 = COORD.ubToDf.get(cube.ep);

  const path = new Int8Array(64);
  let best = null;
  let bestLen = 23; // accept solutions of at most 22 moves
  let spent = 0;
  let stop = false;

  function phase2(depth, togo, urtodf, urftodlf, slicePerm, parity, last) {
    if (++spent > budget) {
      stop = true;
      return false;
    }
    if (togo === 0) return dist2(urtodf, urftodlf, slicePerm, parity) === 0;
    if (dist2(urtodf, urftodlf, slicePerm, parity) > togo) return false;
    const next = NEXT2[last];
    for (let k = 0; k < next.length; k++) {
      const m = next[k];
      path[depth] = m;
      if (
        phase2(
          depth + 1,
          togo - 1,
          T.urToDf[urtodf * 18 + m],
          T.urfToDlf[urftodlf * 18 + m],
          T.slicePermMove[slicePerm * 18 + m],
          parity ^ PARITY_FLIP[m],
          (m / 3) | 0
        )
      ) {
        return true;
      }
      if (stop) return false;
    }
    return false;
  }

  function startPhase2(d1) {
    let urftodlf = urftodlf0;
    let frtobr = frtobr0;
    let parity = parity0;
    let urtoul = urtoul0;
    let ubtodf = ubtodf0;
    for (let i = 0; i < d1; i++) {
      const m = path[i];
      urftodlf = T.urfToDlf[urftodlf * 18 + m];
      frtobr = T.frToBr[frtobr * 18 + m];
      parity ^= PARITY_FLIP[m];
      urtoul = T.urToUl[urtoul * 18 + m];
      ubtodf = T.ubToDf[ubtodf * 18 + m];
    }
    const urtodf = T.merge[urtoul * 336 + ubtodf];
    const last = d1 === 0 ? 6 : (path[d1 - 1] / 3) | 0;
    const d2min = dist2(urtodf, urftodlf, frtobr % 24, parity);
    for (let d2 = d2min; d1 + d2 < bestLen; d2++) {
      if (phase2(d1, d2, urtodf, urftodlf, frtobr % 24, parity, last)) {
        best = Array.from(path.subarray(0, d1 + d2));
        bestLen = d1 + d2;
        if (first) stop = true;
        return;
      }
      if (stop) return;
    }
  }

  function phase1(depth, togo, flip, twist, slice, last) {
    if (++spent > budget) {
      stop = true;
      return;
    }
    if (togo === 0) {
      // A phase-1 solution ending in a phase-2 move is skipped: the same total
      // solution is reachable with a shorter phase 1 and a longer phase 2, so
      // it would only duplicate work.
      if (dist1(flip, twist, slice) === 0 && (depth === 0 || !IN_MOVES2[path[depth - 1]])) startPhase2(depth);
      return;
    }
    if (dist1(flip, twist, slice) > togo) return;
    const next = NEXT1[last];
    for (let k = 0; k < next.length; k++) {
      const m = next[k];
      path[depth] = m;
      phase1(depth + 1, togo - 1, T.flip[flip * 18 + m], T.twist[twist * 18 + m], T.sliceMove[slice * 18 + m], (m / 3) | 0);
      if (stop) return;
    }
  }

  for (let d1 = 0; d1 < bestLen && !stop; d1++) phase1(0, d1, flip0, twist0, slice0, 6);
  return { moves: best, nodes: Math.min(spent, budget) };
}

/** The move names of a solution, as a single space-separated string. */
export function movesToString(moves) {
  return moves.map((m) => MOVE_NAMES[m]).join(' ');
}
