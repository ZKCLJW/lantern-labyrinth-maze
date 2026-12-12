// Rendering for Lantern Labyrinth. The main view shows the maze through
// lantern light: cells near the keeper are warm and bright, cells already
// explored stay dimly visible, and the rest is night. The side panel is
// the keeper's own map, which fills in cell by cell as the run goes on.

export const VIEW = { x: 36, y: 96, w: 876, h: 588 };
export const PANEL = { x: 940, y: 36, w: 304, h: 648 };

const PALETTE = {
  night: '#0a0e1a',
  floorNear: '#3d4a63',
  floorFar: '#232c42',
  floorSeen: '#1a2236',
  wallNear: '#8a6b45',
  wallTop: '#c99e63',
  wallSeen: '#4a3d2c',
  ink: '#f3e7cf',
  dim: '#9db0cc',
  gold: '#ffc456',
  gem: '#57e6c9',
  exit: '#ff7a59',
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function drawBackdrop(ctx, w, h) {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#111830');
  grad.addColorStop(0.55, '#0a0e1a');
  grad.addColorStop(1, '#060912');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  // A scatter of quiet stars behind the title band.
  ctx.fillStyle = 'rgba(220,232,255,0.5)';
  for (let i = 0; i < 90; i++) {
    const x = (i * 173) % w;
    const y = (i * 97) % 84;
    ctx.globalAlpha = 0.25 + ((i * 31) % 10) / 18;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
}

function drawTitle(ctx, game) {
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '700 34px Georgia, serif';
  ctx.fillText('Lantern Labyrinth', VIEW.x, 52);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '16px Georgia, serif';
  ctx.fillText('Light the way out — the map remembers everywhere your lantern has been.',
    VIEW.x, 78);
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '700 20px Georgia, serif';
  ctx.fillText(`Level ${game.level} · ${game.levelName}`, VIEW.x + VIEW.w, 52);
}

function cellShade(game, cell) {
  const dx = cell.x - game.px;
  const dy = cell.y - game.py;
  const dist = Math.sqrt(dx * dx + dy * dy);
  if (dist <= 3.4) return 1 - dist / 5.2;          // lantern light
  if (game.explored.has(cell.y * game.maze.cols + cell.x)) return 0.32;
  return 0;                                        // still night
}

function drawMaze(ctx, game, now) {
  const { maze } = game;
  const cw = VIEW.w / maze.cols;
  const ch = VIEW.h / maze.rows;
  ctx.save();
  roundRect(ctx, VIEW.x - 6, VIEW.y - 6, VIEW.w + 12, VIEW.h + 12, 14);
  ctx.fillStyle = '#05070f';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,196,86,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.rect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
  ctx.clip();

  for (const cell of maze.cells) {
    const shade = cellShade(game, cell);
    if (shade <= 0) continue;
    const x = VIEW.x + cell.x * cw;
    const y = VIEW.y + cell.y * ch;
    const checker = (cell.x + cell.y) % 2 === 0;
    ctx.fillStyle = shade > 0.4
      ? (checker ? PALETTE.floorNear : PALETTE.floorFar)
      : PALETTE.floorSeen;
    ctx.globalAlpha = Math.min(1, 0.35 + shade);
    ctx.fillRect(x, y, cw + 1, ch + 1);
    ctx.globalAlpha = 1;
  }

  // Pickups and the exit glow through the dark once their cell is lit.
  const drawPickup = (cell, draw) => {
    if (cellShade(game, cell) <= 0) return;
    draw(VIEW.x + (cell.x + 0.5) * cw, VIEW.y + (cell.y + 0.5) * ch, Math.min(cw, ch));
  };
  for (const gem of game.gemsLeft) {
    drawPickup(gem, (cx, cy, s) => {
      const bob = Math.sin(now / 320 + gem.x) * 2;
      ctx.fillStyle = PALETTE.gem;
      ctx.beginPath();
      ctx.moveTo(cx, cy - s * 0.26 + bob);
      ctx.lineTo(cx + s * 0.2, cy + bob);
      ctx.lineTo(cx, cy + s * 0.26 + bob);
      ctx.lineTo(cx - s * 0.2, cy + bob);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.arc(cx - s * 0.06, cy - s * 0.08 + bob, s * 0.05, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  for (const key of game.keysLeft) {
    drawPickup(key, (cx, cy, s) => {
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = Math.max(3, s * 0.1);
      ctx.beginPath();
      ctx.arc(cx - s * 0.12, cy, s * 0.16, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + s * 0.02, cy);
      ctx.lineTo(cx + s * 0.3, cy);
      ctx.moveTo(cx + s * 0.2, cy);
      ctx.lineTo(cx + s * 0.2, cy + s * 0.16);
      ctx.moveTo(cx + s * 0.3, cy);
      ctx.lineTo(cx + s * 0.3, cy + s * 0.2);
      ctx.stroke();
    });
  }
  drawPickup(game.exit, (cx, cy, s) => {
    const pulse = 1 + Math.sin(now / 260) * 0.08;
    const locked = game.keysHeld < game.keysNeeded;
    ctx.fillStyle = locked ? '#5a4a52' : PALETTE.exit;
    roundRect(ctx, cx - s * 0.3 * pulse, cy - s * 0.38 * pulse,
      s * 0.6 * pulse, s * 0.76 * pulse, s * 0.28);
    ctx.fill();
    ctx.fillStyle = locked ? '#2c2430' : '#ffd9a8';
    roundRect(ctx, cx - s * 0.19, cy - s * 0.27, s * 0.38, s * 0.54, s * 0.18);
    ctx.fill();
    ctx.fillStyle = locked ? PALETTE.gold : '#7a2d16';
    ctx.font = `700 ${Math.round(s * 0.34)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillText(locked ? '🔒' : '➜', cx, cy + s * 0.13);
  });

  // Walls as raised hedges of stone: a dark body with a lit top edge.
  for (const cell of maze.cells) {
    const shade = cellShade(game, cell);
    if (shade <= 0) continue;
    const x = VIEW.x + cell.x * cw;
    const y = VIEW.y + cell.y * ch;
    const t = Math.max(4, Math.min(cw, ch) * 0.2);
    ctx.globalAlpha = Math.min(1, 0.3 + shade);
    const segments = [];
    if (cell.walls.n) segments.push([x, y - t / 2, cw, t]);
    if (cell.walls.s) segments.push([x, y + ch - t / 2, cw, t]);
    if (cell.walls.w) segments.push([x - t / 2, y, t, ch]);
    if (cell.walls.e) segments.push([x + cw - t / 2, y, t, ch]);
    for (const [sx, sy, sw, sh] of segments) {
      ctx.fillStyle = shade > 0.4 ? PALETTE.wallNear : PALETTE.wallSeen;
      ctx.fillRect(sx, sy, sw, sh);
      ctx.fillStyle = shade > 0.4 ? PALETTE.wallTop : '#5d4c36';
      if (sw > sh) ctx.fillRect(sx, sy, sw, Math.max(2, t * 0.38));
      else ctx.fillRect(sx, sy, Math.max(2, t * 0.38), sh);
    }
    ctx.globalAlpha = 1;
  }

  // The keeper and the lantern glow that travels with them.
  const kx = VIEW.x + (game.px + 0.5) * cw;
  const ky = VIEW.y + (game.py + 0.5) * ch;
  const glow = ctx.createRadialGradient(kx, ky, 4, kx, ky, Math.min(cw, ch) * 3.6);
  glow.addColorStop(0, 'rgba(255,196,86,0.34)');
  glow.addColorStop(0.55, 'rgba(255,160,60,0.12)');
  glow.addColorStop(1, 'rgba(255,160,60,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
  const s = Math.min(cw, ch);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(kx, ky + s * 0.3, s * 0.26, s * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2e6f6a';                       // cloak
  ctx.beginPath();
  ctx.moveTo(kx, ky - s * 0.34);
  ctx.quadraticCurveTo(kx + s * 0.3, ky + s * 0.05, kx + s * 0.24, ky + s * 0.32);
  ctx.lineTo(kx - s * 0.24, ky + s * 0.32);
  ctx.quadraticCurveTo(kx - s * 0.3, ky + s * 0.05, kx, ky - s * 0.34);
  ctx.fill();
  ctx.fillStyle = '#f2c894';                       // face
  ctx.beginPath();
  ctx.arc(kx, ky - s * 0.16, s * 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1d4a47';                       // hood shadow
  ctx.beginPath();
  ctx.arc(kx, ky - s * 0.2, s * 0.17, Math.PI, Math.PI * 2);
  ctx.fill();
  const lx = kx + game.facing * s * 0.34;          // lantern
  const ly = ky + s * 0.08 + Math.sin(now / 240) * 1.6;
  ctx.strokeStyle = '#3a2c18';
  ctx.lineWidth = 3;
  ctx.strokeRect(lx - s * 0.11, ly - s * 0.14, s * 0.22, s * 0.28);
  ctx.fillStyle = '#ffd873';
  ctx.fillRect(lx - s * 0.07, ly - s * 0.1, s * 0.14, s * 0.2);
  ctx.restore();
}

function drawPanel(ctx, game) {
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 14);
  ctx.fillStyle = 'rgba(16,22,40,0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,196,86,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '700 19px Georgia, serif';
  ctx.fillText("Keeper's Map", PANEL.x + 20, PANEL.y + 34);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '13px Georgia, serif';
  const pct = Math.round(100 * game.explored.size / game.maze.cells.length);
  ctx.fillText(`explored ${pct}% — fills as you walk`, PANEL.x + 20, PANEL.y + 56);

  // The map itself: only explored cells are inked in.
  const mapX = PANEL.x + 20;
  const mapY = PANEL.y + 70;
  const mapW = PANEL.w - 40;
  const mapH = 236;
  const cw = mapW / game.maze.cols;
  const ch = mapH / game.maze.rows;
  ctx.fillStyle = '#070b16';
  roundRect(ctx, mapX - 4, mapY - 4, mapW + 8, mapH + 8, 8);
  ctx.fill();
  for (const cell of game.maze.cells) {
    if (!game.explored.has(cell.y * game.maze.cols + cell.x)) continue;
    const x = mapX + cell.x * cw;
    const y = mapY + cell.y * ch;
    ctx.fillStyle = '#31405f';
    ctx.fillRect(x, y, cw, ch);
    ctx.strokeStyle = '#c99e63';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    if (cell.walls.n) { ctx.moveTo(x, y); ctx.lineTo(x + cw, y); }
    if (cell.walls.s) { ctx.moveTo(x, y + ch); ctx.lineTo(x + cw, y + ch); }
    if (cell.walls.w) { ctx.moveTo(x, y); ctx.lineTo(x, y + ch); }
    if (cell.walls.e) { ctx.moveTo(x + cw, y); ctx.lineTo(x + cw, y + ch); }
    ctx.stroke();
  }
  const mark = (cell, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(mapX + (cell.x + 0.5) * cw, mapY + (cell.y + 0.5) * ch, r, 0, Math.PI * 2);
    ctx.fill();
  };
  if (game.explored.has(game.exit.y * game.maze.cols + game.exit.x)) {
    mark(game.exit, PALETTE.exit, 5);
  }
  for (const key of game.keysLeft) {
    if (game.explored.has(key.y * game.maze.cols + key.x)) mark(key, PALETTE.gold, 3.5);
  }
  mark({ x: game.px, y: game.py }, '#ffffff', 4.5);
  mark({ x: game.px, y: game.py }, PALETTE.gold, 2.6);

  // Run counters: the run is timed and counted, as the brief asks.
  const rows = [
    ['⏱  Time', formatTime(game.elapsed)],
    ['👣  Steps', String(game.steps)],
    ['🗝  Keys', `${game.keysHeld} / ${game.keysNeeded}`],
    ['💎  Gems', `${game.gemsHeld} / ${game.gemsTotal}`],
    ['⭐  Score', String(game.score)],
    ['🏆  Best', game.best ? formatTime(game.best) : '—'],
  ];
  let y = mapY + mapH + 42;
  ctx.font = '17px Georgia, serif';
  for (const [label, value] of rows) {
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText(label, PANEL.x + 20, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '700 19px Georgia, serif';
    ctx.fillText(value, PANEL.x + PANEL.w - 20, y);
    ctx.font = '17px Georgia, serif';
    y += 31;
  }

  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '14px Georgia, serif';
  const help = [
    'Move: WASD / arrow keys,',
    'or click a lit neighbour cell.',
    'Find every key, then reach',
    'the ember door. R restarts,',
    'N skips to a fresh maze.',
  ];
  help.forEach((line, i) => ctx.fillText(line, PANEL.x + 20, y + 8 + i * 20));
}

function drawOverlay(ctx, game) {
  if (game.mode === 'playing') return;
  ctx.fillStyle = 'rgba(5,8,16,0.62)';
  ctx.fillRect(0, 0, 1280, 720);
  const boxW = 620;
  const boxH = game.mode === 'won' ? 360 : 330;
  const bx = (1280 - boxW) / 2;
  const by = (720 - boxH) / 2;
  roundRect(ctx, bx, by, boxW, boxH, 18);
  ctx.fillStyle = 'rgba(18,25,46,0.97)';
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  if (game.mode === 'title') {
    ctx.fillStyle = PALETTE.gold;
    ctx.font = '700 52px Georgia, serif';
    ctx.fillText('Lantern Labyrinth', 640, by + 84);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '20px Georgia, serif';
    ctx.fillText('A maze you can only see by lantern light.', 640, by + 126);
    ctx.fillStyle = PALETTE.dim;
    ctx.font = '17px Georgia, serif';
    const lines = [
      'Walk with WASD or the arrow keys — or click a lit cell.',
      'Your map fills in everywhere the lantern has been.',
      'Gather the keys, pocket the gems, and find the ember door',
      'before your steps and the clock say otherwise.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, 640, by + 168 + i * 28));
    ctx.fillStyle = PALETTE.gold;
    ctx.font = '700 22px Georgia, serif';
    ctx.fillText('Press Space or click to begin', 640, by + boxH - 36);
  } else if (game.mode === 'won') {
    ctx.fillStyle = PALETTE.gold;
    ctx.font = '700 46px Georgia, serif';
    ctx.fillText('Out by lantern light!', 640, by + 78);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '21px Georgia, serif';
    const lines = [
      `Level ${game.level} cleared in ${formatTime(game.elapsed)} with ${game.steps} steps.`,
      `Gems ${game.gemsHeld}/${game.gemsTotal} · Map ${Math.round(100 * game.explored.size / game.maze.cells.length)}% explored`,
      `Score ${game.score}${game.newBest ? ' — a new best time!' : ''}`,
    ];
    lines.forEach((line, i) => ctx.fillText(line, 640, by + 132 + i * 36));
    ctx.fillStyle = PALETTE.gold;
    ctx.font = '700 22px Georgia, serif';
    ctx.fillText('Press Space for the next, larger maze', 640, by + boxH - 40);
  }
}

export function drawGame(ctx, game, now) {
  drawBackdrop(ctx, 1280, 720);
  drawTitle(ctx, game);
  drawMaze(ctx, game, now);
  drawPanel(ctx, game);
  if (game.message && now < game.messageUntil) {
    ctx.textAlign = 'center';
    ctx.font = '700 22px Georgia, serif';
    const w = ctx.measureText(game.message).width + 44;
    roundRect(ctx, 640 - w / 2, 622, w, 44, 22);
    ctx.fillStyle = 'rgba(10,14,26,0.88)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,196,86,0.6)';
    ctx.stroke();
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(game.message, 640, 651);
  }
  drawOverlay(ctx, game);
}
