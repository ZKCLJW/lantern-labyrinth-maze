// Lantern Labyrinth — game state, input and sound. The keeper walks a
// seeded maze by lantern light; explored cells stay on the map, keys
// open the ember door, and every run is timed and step-counted.

import { generateMaze, solveMaze, placePickups, DIRS } from './maze.js';
import { drawGame, VIEW } from './render.js';

const LEVELS = [
  { name: 'The Garden Gate', cols: 15, rows: 10, keys: 1, gems: 4 },
  { name: 'Hedge Rows', cols: 19, rows: 12, keys: 2, gems: 6 },
  { name: 'The Sunken Court', cols: 23, rows: 14, keys: 2, gems: 8 },
  { name: 'Catacombs of Moss', cols: 27, rows: 16, keys: 3, gems: 10 },
  { name: 'The Long Night', cols: 31, rows: 18, keys: 3, gems: 12 },
];

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const baseSeed = Number(params.get('seed')) || 20261212;

const game = {
  mode: 'title',
  level: 1,
  levelName: LEVELS[0].name,
  maze: null,
  exit: null,
  px: 0,
  py: 0,
  facing: 1,
  explored: new Set(),
  keysLeft: [],
  gemsLeft: [],
  keysHeld: 0,
  keysNeeded: 1,
  gemsHeld: 0,
  gemsTotal: 0,
  steps: 0,
  elapsed: 0,
  startedAt: 0,
  score: 0,
  best: Number(localStorage.getItem('lantern-best')) || 0,
  newBest: false,
  message: '',
  messageUntil: 0,
};

let audio = null;
function tone(freq, dur, type = 'sine', gain = 0.05, when = 0) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    const t = audio.currentTime + when;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(amp).connect(audio.destination);
    osc.start(t);
    osc.stop(t + dur);
  } catch { /* sound is decoration; never break the game for it */ }
}
const sfx = {
  step: () => tone(190 + Math.random() * 40, 0.07, 'triangle', 0.02),
  bump: () => tone(90, 0.12, 'square', 0.03),
  gem: () => { tone(880, 0.14); tone(1318, 0.2, 'sine', 0.04, 0.07); },
  key: () => { tone(659, 0.14); tone(988, 0.22, 'sine', 0.045, 0.09); },
  locked: () => { tone(220, 0.16, 'square', 0.035); tone(196, 0.2, 'square', 0.035, 0.12); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, 'sine', 0.05, i * 0.13)),
};

function say(text) {
  game.message = text;
  game.messageUntil = performance.now() + 2600;
}

function lightAround() {
  for (let dy = -3; dy <= 3; dy++) {
    for (let dx = -3; dx <= 3; dx++) {
      if (dx * dx + dy * dy > 6) continue;
      const cell = game.maze.at(game.px + dx, game.py + dy);
      if (cell) game.explored.add(cell.y * game.maze.cols + cell.x);
    }
  }
}

function startLevel(level) {
  const spec = LEVELS[Math.min(level - 1, LEVELS.length - 1)];
  const seed = baseSeed + level * 7919;
  game.level = level;
  game.levelName = spec.name;
  game.maze = generateMaze(spec.cols, spec.rows, seed);
  const start = game.maze.at(0, spec.rows - 1);
  game.exit = game.maze.at(spec.cols - 1, 0);
  const { keys, gems } = placePickups(game.maze, start, game.exit, seed, spec.gems, spec.keys);
  game.keysLeft = keys;
  game.gemsLeft = gems;
  game.keysNeeded = spec.keys;
  game.keysHeld = 0;
  game.gemsTotal = spec.gems;
  game.gemsHeld = 0;
  game.px = start.x;
  game.py = start.y;
  game.facing = 1;
  game.explored = new Set();
  game.steps = 0;
  game.elapsed = 0;
  game.newBest = false;
  lightAround();
}

function beginRun() {
  game.mode = 'playing';
  game.startedAt = performance.now() - game.elapsed * 1000;
  say(`Level ${game.level}: find ${game.keysNeeded} key${game.keysNeeded > 1 ? 's' : ''}, then the ember door`);
}

function recomputeScore() {
  const exploredPct = Math.round(100 * game.explored.size / game.maze.cells.length);
  game.score = Math.max(0,
    400 + game.gemsHeld * 150 + game.keysHeld * 100 + exploredPct * 4 -
    game.steps - Math.floor(game.elapsed / 2));
}

function tryMove(dx, dy) {
  if (game.mode !== 'playing') return;
  const here = game.maze.at(game.px, game.py);
  const dir = DIRS.find((d) => d.dx === dx && d.dy === dy);
  if (!dir || here.walls[dir.wall]) { sfx.bump(); return; }
  game.px += dx;
  game.py += dy;
  if (dx !== 0) game.facing = dx;
  game.steps += 1;
  sfx.step();
  lightAround();

  const gemIndex = game.gemsLeft.findIndex((g) => g.x === game.px && g.y === game.py);
  if (gemIndex >= 0) {
    game.gemsLeft.splice(gemIndex, 1);
    game.gemsHeld += 1;
    sfx.gem();
    say(`Gem pocketed — ${game.gemsHeld} of ${game.gemsTotal}`);
  }
  const keyIndex = game.keysLeft.findIndex((k) => k.x === game.px && k.y === game.py);
  if (keyIndex >= 0) {
    game.keysLeft.splice(keyIndex, 1);
    game.keysHeld += 1;
    sfx.key();
    say(game.keysHeld >= game.keysNeeded
      ? 'That is every key — the ember door will open now'
      : `Key found — ${game.keysHeld} of ${game.keysNeeded}`);
  }
  if (game.px === game.exit.x && game.py === game.exit.y) {
    if (game.keysHeld >= game.keysNeeded) {
      game.mode = 'won';
      game.score += 500;
      sfx.win();
      if (!game.best || game.elapsed < game.best) {
        game.best = Math.floor(game.elapsed);
        game.newBest = true;
        try { localStorage.setItem('lantern-best', String(game.best)); } catch { /* private mode */ }
      }
    } else {
      sfx.locked();
      say(`Locked — the door wants ${game.keysNeeded - game.keysHeld} more key${game.keysNeeded - game.keysHeld > 1 ? 's' : ''}`);
    }
  }
  recomputeScore();
}

const KEYMAP = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowRight: [1, 0], KeyD: [1, 0],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
};

window.addEventListener('keydown', (event) => {
  if (KEYMAP[event.code]) {
    event.preventDefault();
    if (game.mode === 'title') beginRun();
    tryMove(...KEYMAP[event.code]);
    return;
  }
  if (event.code === 'Space' || event.code === 'Enter') {
    event.preventDefault();
    if (game.mode === 'title') beginRun();
    else if (game.mode === 'won') { startLevel(game.level + 1); beginRun(); }
  }
  if (event.code === 'KeyR' && game.mode !== 'title') {
    startLevel(game.level);
    beginRun();
    say('Back to the garden gate — fresh lantern, same maze');
  }
  if (event.code === 'KeyN' && game.mode !== 'title') {
    startLevel(game.level + 1);
    beginRun();
  }
});

canvas.addEventListener('click', (event) => {
  if (game.mode === 'title') { beginRun(); return; }
  if (game.mode === 'won') { startLevel(game.level + 1); beginRun(); return; }
  const rect = canvas.getBoundingClientRect();
  const mx = (event.clientX - rect.left) * (1280 / rect.width);
  const my = (event.clientY - rect.top) * (720 / rect.height);
  const cw = VIEW.w / game.maze.cols;
  const ch = VIEW.h / game.maze.rows;
  const cellX = Math.floor((mx - VIEW.x) / cw);
  const cellY = Math.floor((my - VIEW.y) / ch);
  const dx = cellX - game.px;
  const dy = cellY - game.py;
  if (Math.abs(dx) + Math.abs(dy) === 1) tryMove(dx, dy);
  else if (dx !== 0 || dy !== 0) {
    // Clicking further away steps toward it when the way is open.
    if (Math.abs(dx) >= Math.abs(dy) && dx !== 0) tryMove(Math.sign(dx), 0);
    else if (dy !== 0) tryMove(0, Math.sign(dy));
  }
});

// Screenshot staging (?shot=start|play|map|win): walk the true solution
// part-way so the frame shows a real, half-lit run with a filled map.
function stageShot(name) {
  startLevel(name === 'map' || name === 'win' ? 3 : 2);
  game.mode = 'playing';
  game.startedAt = performance.now();
  const start = game.maze.at(game.px, game.py);
  const path = solveMaze(game.maze, start, game.exit);
  const fraction = { start: 0.1, play: 0.45, map: 0.8, win: 1 }[name] ?? 0.4;
  const stop = Math.max(1, Math.floor(path.length * fraction));
  // Walk the solution itself; pickups on the way still get collected.
  for (const cell of path.slice(1, stop)) tryMove(cell.x - game.px, cell.y - game.py);
  // One short detour to the nearest gem so the counters tell the story.
  if (name === 'play' || name === 'map') {
    const near = game.gemsLeft
      .map((g) => ({ g, leg: solveMaze(game.maze, game.maze.at(game.px, game.py), g) }))
      .sort((a, b) => a.leg.length - b.leg.length)[0];
    if (near && near.leg.length <= 14) {
      for (const cell of near.leg.slice(1)) tryMove(cell.x - game.px, cell.y - game.py);
    }
  }
  game.elapsed = 18 + game.steps * 0.9;
  recomputeScore();
  if (name === 'start') game.mode = 'title';
  if (name === 'win') {
    game.keysHeld = game.keysNeeded;
    game.keysLeft = [];
    const last = solveMaze(game.maze, game.maze.at(game.px, game.py), game.exit);
    for (const cell of last.slice(1)) tryMove(cell.x - game.px, cell.y - game.py);
    if (game.px === game.exit.x && game.py === game.exit.y) game.mode = 'won';
    game.elapsed = 96;
    recomputeScore();
    game.score += 500;
  }
  game.message = '';
  game.messageUntil = 0;
}

startLevel(1);
const shot = params.get('shot');
if (shot) stageShot(shot);

function frame(now) {
  if (game.mode === 'playing' && !shot) {
    game.elapsed = (now - game.startedAt) / 1000;
    recomputeScore();
  }
  drawGame(ctx, game, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
