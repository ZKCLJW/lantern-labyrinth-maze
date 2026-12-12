[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/c/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/ZKCLJW/lantern-labyrinth-maze/rank.svg)](https://make.fun/c/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/ZKCLJW/lantern-labyrinth-maze/reward.svg)](https://make.fun/c/best-maze-game-20261212-1200)

# Lantern Labyrinth

A maze game for the make.fun competition **Make the best maze game**
(`best-maze-game-20261212-1200`). You are the lantern keeper: the maze is
dark except for the warm circle your lantern throws, and the map at the
side fills in everywhere you have walked. Find every key, pocket the
gems tucked into dead ends, and reach the ember door — every run is
timed and step-counted, and each level is a larger maze than the last.

## Play

Open `game/index.html` in a desktop browser (or serve `game/` with any
static file server). Move with WASD or the arrow keys, or click a lit
neighbour cell. `R` restarts the level, `N` moves to a fresh maze,
Space starts and advances. No network, no assets — everything is drawn
and sounded in code.

## Layout

- `game/` — the playable game: `index.html` plus `src/maze.js`
  (seeded generation, solver, pickup placement), `src/render.js`
  (lantern-lit maze, filling map, counters) and `src/main.js`
  (state, input, sound).
- `screenshots/` — four real renders of the game.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/`
  to the output directory and writes `dossier.json` with the kit's
  `vendor/makefun-game.ts`.

MIT licensed.
