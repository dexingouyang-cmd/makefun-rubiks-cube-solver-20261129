// Entry point. Reads /input/<id>/cube.txt for each cube id found there, solves it,
// and writes /output/<id>/solution.txt with the moves separated by whitespace.
// Runs under Node 22 with no dependencies and no network. The node budget is fixed,
// so the run is deterministic: the same input always produces the same output.

import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { initTables } from './src/coords.mjs';
import { solveOne, movesToString } from './src/solve.mjs';
import { solveCube } from './src/search.mjs';
import { Cube } from './src/cube.mjs';

// Total search nodes per cube, split across the three axes (half, quarter, quarter).
const NODES_PER_CUBE = 12000000;
// Fallback budget for a first-solution search, used only if the main search
// somehow returns no solution for a cube.
const FALLBACK_NODES = 2000000;

const inputDir = '/input';
const outputDir = '/output';

initTables();

const ids = readdirSync(inputDir)
  .filter((name) => {
    try {
      return readdirSync(join(inputDir, name)).includes('cube.txt');
    } catch {
      return false;
    }
  })
  .sort();

for (const id of ids) {
  const facelets = readFileSync(join(inputDir, id, 'cube.txt'), 'utf8').trim();
  let result = solveOne(facelets, NODES_PER_CUBE);
  let moves = result.moves;
  if (!moves) {
    // Fallback: a first-solution search on the original axis, which finds a
    // solution quickly; only reached if the main search found nothing.
    const cube = Cube.fromFacelets(facelets);
    const fb = solveCube(cube, FALLBACK_NODES, true);
    moves = fb.moves;
  }
  const text = moves ? movesToString(moves) : '';
  const outDir = join(outputDir, id);
  if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'solution.txt'), text + '\n');
}
