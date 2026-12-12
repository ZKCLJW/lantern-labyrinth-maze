// Maze generation for Lantern Labyrinth: a seeded recursive-backtracker
// carves the corridors, a few walls are knocked through to make loops,
// and a breadth-first search finds the true solution so keys, gems and
// the exit can be placed at honest distances from the start.

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function next() {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export const DIRS = [
  { dx: 0, dy: -1, wall: 'n', opposite: 's' },
  { dx: 1, dy: 0, wall: 'e', opposite: 'w' },
  { dx: 0, dy: 1, wall: 's', opposite: 'n' },
  { dx: -1, dy: 0, wall: 'w', opposite: 'e' },
];

export function generateMaze(cols, rows, seed) {
  const rng = makeRng(seed);
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, seen: false });
    }
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows) ? null : cells[y * cols + x];
  const stack = [at(0, 0)];
  stack[0].seen = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS
      .map((d) => ({ d, next: at(cur.x + d.dx, cur.y + d.dy) }))
      .filter((o) => o.next && !o.next.seen);
    if (!options.length) { stack.pop(); continue; }
    const pick = options[Math.floor(rng() * options.length)];
    cur.walls[pick.d.wall] = false;
    pick.next.walls[pick.d.opposite] = false;
    pick.next.seen = true;
    stack.push(pick.next);
  }
  // Knock through a handful of interior walls so the maze has loops and
  // shortcuts worth discovering instead of one forced route.
  const loops = Math.floor(cols * rows / 14);
  for (let i = 0; i < loops; i++) {
    const cell = cells[Math.floor(rng() * cells.length)];
    const d = DIRS[Math.floor(rng() * DIRS.length)];
    const next = at(cell.x + d.dx, cell.y + d.dy);
    if (next) { cell.walls[d.wall] = false; next.walls[d.opposite] = false; }
  }
  for (const cell of cells) delete cell.seen;
  return { cols, rows, cells, at };
}

export function solveMaze(maze, from, to) {
  const key = (c) => c.y * maze.cols + c.x;
  const prev = new Map([[key(from), null]]);
  const queue = [from];
  while (queue.length) {
    const cur = queue.shift();
    if (cur === to) break;
    for (const d of DIRS) {
      if (cur.walls[d.wall]) continue;
      const next = maze.at(cur.x + d.dx, cur.y + d.dy);
      if (next && !prev.has(key(next))) { prev.set(key(next), cur); queue.push(next); }
    }
  }
  if (!prev.has(key(to))) return [];
  const path = [];
  let node = to;
  while (node) { path.push(node); node = prev.get(key(node)); }
  return path.reverse();
}

export function distancesFrom(maze, from) {
  const dist = new Map([[from.y * maze.cols + from.x, 0]]);
  const queue = [from];
  while (queue.length) {
    const cur = queue.shift();
    const base = dist.get(cur.y * maze.cols + cur.x);
    for (const d of DIRS) {
      if (cur.walls[d.wall]) continue;
      const next = maze.at(cur.x + d.dx, cur.y + d.dy);
      if (next && !dist.has(next.y * maze.cols + next.x)) {
        dist.set(next.y * maze.cols + next.x, base + 1);
        queue.push(next);
      }
    }
  }
  return dist;
}

// Scatter pickups on dead ends and far corners: gems reward exploring,
// and every key sits off the direct line to the exit.
export function placePickups(maze, start, exit, seed, gemCount, keyCount) {
  const rng = makeRng(seed ^ 0x9e3779b9);
  const dist = distancesFrom(maze, start);
  const deadEnds = maze.cells.filter((c) =>
    c !== start && c !== exit &&
    DIRS.filter((d) => !c.walls[d.wall]).length === 1);
  const far = maze.cells
    .filter((c) => c !== start && c !== exit)
    .sort((a, b) => (dist.get(b.y * maze.cols + b.x) || 0) -
                    (dist.get(a.y * maze.cols + a.x) || 0));
  const shuffled = deadEnds.slice();
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const taken = new Set();
  const take = (pool, n) => {
    const out = [];
    for (const cell of pool) {
      if (out.length >= n) break;
      const k = cell.y * maze.cols + cell.x;
      if (!taken.has(k)) { taken.add(k); out.push(cell); }
    }
    return out;
  };
  const keys = take(shuffled.concat(far), keyCount);
  const gems = take(shuffled.concat(far.slice().reverse()), gemCount);
  return { keys, gems };
}
