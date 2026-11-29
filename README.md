# makefun-rubiks-cube-solver-20261129

[![make.fun · rubiks-cube-solver-01-run-20261129](https://make.fun/badge/rubiks-cube-solver-01-run-20261129.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261129)
[![rank](https://make.fun/badge/rubiks-cube-solver-01-run-20261129/dexingouyang-cmd/makefun-rubiks-cube-solver-20261129/rank.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261129)
[![reward](https://make.fun/badge/rubiks-cube-solver-01-run-20261129/dexingouyang-cmd/makefun-rubiks-cube-solver-20261129/reward.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261129)

A Rubik's Cube solver for make.fun's "Build the best Rubik's Cube solver, 29 November 2026" bounty ($175 in USDC). One program, `main.ts` at the repo root, solves 10 scrambled 3x3 cubes per set: it reads `/input/<id>/cube.txt` (a 54-letter facelet string) and writes `/output/<id>/solution.txt` (moves separated by whitespace, half-turn metric). Node 22, no dependencies, no network, deterministic.

Bounty: https://make.fun/bounty/rubiks-cube-solver-01-run-20261129
Slug: `rubiks-cube-solver-01-run-20261129` — $175, 50 places. Deadline: 2026-12-02 20:00 Beijing time (2026-12-02T12:00:00Z).

## How it works

My own implementation of Kociemba's two-phase method, written from the published algorithm:

- **Cube model** (`src/cube.mjs`) — cubie representation (corner/edge permutation and orientation) with the six face turns.
- **Coordinates and tables** (`src/coords.mjs`) — the standard two-phase coordinates (corner twist, edge flip, slice-edge permutation, partial corner/edge permutations), their move tables, the merge table that combines two partial edge placements, and the phase-1/phase-2 pruning tables. All tables are generated at runtime by applying moves and by breadth-first search; none are shipped.
- **Search** (`src/search.mjs`) — phase 1 by iterative deepening into the subgroup H = <U, D, R2, F2, L2, B2>, then phase 2 inside H. Both phases are depth-first with the pruning tables as admissible heuristics, driven by a fixed node budget (never the wall clock), so the run is deterministic. The best (shortest) solution found within the budget is returned.
- **Axes** (`src/rotate.mjs`, `src/solve.mjs`) — the cube is also solved with the R-up and F-up orientations (whole-cube rotations derived from 3D coordinates), and the shortest of the three solutions is kept. A different U/D axis suits a different scramble, so this finds shorter solutions than any single axis.

Budget: 12,000,000 search nodes per cube, split half / quarter / quarter across the three axes.

## Results on the kit's practice set

| Cube | Moves | Par | Points |
|------|-------|-----|--------|
| i001 | 16 | 14 | 812,500 |
| i002 | 19 | 15 | 698,615 |
| i003 | 20 | 14 | 592,000 |
| i004 | 20 | 14 | 592,000 |
| i005 | 17 | 16 | 908,651 |
| i006 | 20 | 14 | 592,000 |
| i007 | 20 | 14 | 592,000 |
| i008 | 19 | 15 | 698,615 |
| i009 | 20 | 16 | 712,000 |
| i010 | 20 | 15 | 650,000 |

Total **684,838** (mean 684,838). The house baseline `two-phase 1.0.0` scores **564,967** on the same set (all solutions 21–22 moves). The whole run takes about 10 seconds here (about 2 s building tables, about 8 s solving), well inside the 60 s limit.

## Run it

```sh
node main.ts
```

It reads `/input/<id>/cube.txt` and writes `/output/<id>/solution.txt` for every cube id in `/input`. To try it on the kit's practice set, copy `practice/input` to `/input` (or point the paths at it) and run `node main.ts` twice — the outputs are byte-identical.

## Layout

- `main.ts` — entry point (reads `/input`, writes `/output`).
- `src/cube.mjs` — cubie model and face turns.
- `src/coords.mjs` — coordinates, move tables, pruning tables.
- `src/search.mjs` — the two-phase search.
- `src/rotate.mjs` — whole-cube rotations for the three axes.
- `src/solve.mjs` — solves one cube across the three axes and keeps the best.
