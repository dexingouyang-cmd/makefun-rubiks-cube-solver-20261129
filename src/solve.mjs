// Solve one cube: try the three U/D axes (the identity, R-up and F-up rotations),
// splitting the node budget between them, and keep the shortest solution found.
// Each axis is solved independently; a solution found on a rotated cube is mapped
// back to the original cube through the rotation's face map. The budget split is
// fixed, so the result is deterministic.

import { Cube } from './cube.mjs';
import { solveCube, movesToString } from './search.mjs';
import { AXES, rotateFacelets, unrotateMoves } from './rotate.mjs';

/** Solve one cube from its facelet string. `budget` is the total node budget for
 *  the cube, split across the three axes. Returns {moves, nodes, axis}. */
export function solveOne(facelets, budget) {
  let best = null;
  let bestLen = 23;
  let totalNodes = 0;
  let bestAxis = null;
  // The original axis gets half the budget; the two rotated axes a quarter each.
  const shares = [0.5, 0.25, 0.25];
  for (let a = 0; a < AXES.length; a++) {
    const axis = AXES[a];
    const axisBudget = Math.floor(budget * shares[a]);
    const rotFacelets = rotateFacelets(facelets, axis);
    const rotCube = Cube.fromFacelets(rotFacelets);
    if (!rotCube) continue;
    const { moves, nodes } = solveCube(rotCube, axisBudget);
    totalNodes += nodes;
    if (!moves) continue;
    const back = unrotateMoves(moves, axis);
    if (back.length < bestLen) {
      best = back;
      bestLen = back.length;
      bestAxis = axis.name;
      // A solution at or under par cannot be beaten in points (1000), so stop.
      // (The caller does not pass par here; the loop simply keeps the shortest.)
    }
  }
  return { moves: best, nodes: totalNodes, axis: bestAxis };
}

export { movesToString };
