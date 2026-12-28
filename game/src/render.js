// render.js — the rink from above: pebbled ice, painted house, granite
// stones with coloured handles, brooms and their glossy swept trail, and a
// clubhouse scoreboard that always shows the end, the hammer and the score.

import { VIEW, SHEET, TEAMS, MATCH, countingStones, stonesLeft } from './state.js';

const PEBBLES = [];
{
  let seed = 1234567;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let i = 0; i < 900; i++) {
    PEBBLES.push({ x: SHEET.left + rnd() * (SHEET.right - SHEET.left), y: SHEET.top + rnd() * (SHEET.bottom - SHEET.top), r: 0.8 + rnd() * 1.7, a: 0.05 + rnd() * 0.13 });
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'center', weight = 'bold', font = 'Georgia, serif') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function drawScene(ctx, state, preview) {
  drawRoom(ctx, state);
  drawSheet(ctx, state);
  drawSweepTrail(ctx, state);
  if (state.phase === 'aim' && state.turn === 'ember' && preview) drawAimPreview(ctx, state, preview);
  drawStones(ctx, state);
  if (state.active && state.active.moving && state.sweep.on) drawBrooms(ctx, state);
  drawScoreboard(ctx, state);
  drawBottomBar(ctx, state);
  if (state.banner && state.time < state.bannerUntil) drawBanner(ctx, state);
  if (state.phase === 'title') drawTitle(ctx, state);
  if (state.phase === 'endcard') drawEndCard(ctx, state);
  if (state.phase === 'over') drawMatchOver(ctx, state);
  if (state.showHelp) drawHelp(ctx);
  if (state.paused && state.phase !== 'title') drawPaused(ctx);
}

function drawRoom(ctx, state) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, '#13253f'); g.addColorStop(0.5, '#0b1626'); g.addColorStop(1, '#081120');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Warm clubhouse lamps along the top.
  for (let i = 0; i < 7; i++) {
    const x = 110 + i * 178;
    const glow = ctx.createRadialGradient(x, 8, 2, x, 8, 120);
    glow.addColorStop(0, 'rgba(255,196,110,0.28)'); glow.addColorStop(1, 'rgba(255,196,110,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 120, 0, 240, 130);
  }
  void state;
}

function drawSheet(ctx, state) {
  const { left, right, top, bottom, centreY, house } = SHEET;
  // Boards around the ice.
  ctx.fillStyle = '#5a3d24';
  roundRect(ctx, left - 16, top - 16, right - left + 32, bottom - top + 32, 18); ctx.fill();
  ctx.fillStyle = '#77522f';
  roundRect(ctx, left - 9, top - 9, right - left + 18, bottom - top + 18, 13); ctx.fill();

  const ice = ctx.createLinearGradient(left, top, right, bottom);
  ice.addColorStop(0, '#dceef7'); ice.addColorStop(0.45, '#f4fafc'); ice.addColorStop(1, '#d3e7f2');
  ctx.fillStyle = ice;
  roundRect(ctx, left, top, right - left, bottom - top, 8); ctx.fill();

  // Pebble texture.
  for (const p of PEBBLES) {
    ctx.fillStyle = `rgba(90,140,175,${p.a})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }

  // Faint club crest lettering down the sheet.
  ctx.save();
  ctx.globalAlpha = 0.10;
  text(ctx, 'EMBER  CURLING  CLUB', 560, centreY - 128, 34, '#1c4d6e');
  text(ctx, 'EST. 2026 · SHEET No. 1', 560, centreY + 132, 20, '#1c4d6e');
  ctx.restore();

  // Lines: centre, hog, tee, back.
  ctx.strokeStyle = 'rgba(28,77,110,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(left, centreY); ctx.lineTo(right, centreY); ctx.stroke();
  ctx.strokeStyle = 'rgba(200,40,40,0.75)'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(SHEET.hogX, top); ctx.lineTo(SHEET.hogX, bottom); ctx.stroke();
  text(ctx, 'HOG LINE', SHEET.hogX, top + 20, 15, 'rgba(170,30,30,0.8)');
  ctx.strokeStyle = 'rgba(28,77,110,0.4)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(house.x, top); ctx.lineTo(house.x, bottom); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(SHEET.backX, top); ctx.lineTo(SHEET.backX, bottom); ctx.stroke();

  drawHouse(ctx, house);
  drawHack(ctx, state);
}

function drawHouse(ctx, house) {
  const rings = [
    [house.twelve, '#2b6ea8'], [house.eight, '#f7fbfd'],
    [house.four, '#d63a2a'], [house.button, '#f7fbfd'],
  ];
  for (const [r, color] of rings) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(house.x, house.y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(20,50,80,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  }
  ctx.fillStyle = '#d63a2a';
  ctx.beginPath(); ctx.arc(house.x, house.y, 5, 0, Math.PI * 2); ctx.fill();
  text(ctx, 'THE HOUSE', house.x, house.y - house.twelve - 18, 16, 'rgba(28,77,110,0.85)');
}

function drawHack(ctx, state) {
  const x = SHEET.hackX, y = SHEET.centreY;
  ctx.fillStyle = '#33475e';
  roundRect(ctx, x - 34, y - 30, 16, 60, 5); ctx.fill();
  ctx.fillStyle = '#5b7896';
  roundRect(ctx, x - 30, y - 24, 8, 20, 3); ctx.fill();
  roundRect(ctx, x - 30, y + 4, 8, 20, 3); ctx.fill();
  text(ctx, 'HACK', x - 26, y - 52, 14, 'rgba(28,77,110,0.8)');
  if (state.phase === 'aim') {
    const team = TEAMS[state.turn];
    drawStoneBody(ctx, { x, y, team: state.turn, angle: state.aim.curl * 0.5 }, false, state.time);
    text(ctx, team.name + ' TO THROW', x + 6, y + 64, 16, team.dark);
  }
}

// The glossy path the brooms have polished: overlapping warm streaks with
// bristle ticks, fading as the ice cools again.
function drawSweepTrail(ctx, state) {
  for (const p of state.sweep.trail) {
    const fade = Math.max(0, 1 - p.age / 14);
    if (fade <= 0) continue;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.fillStyle = `rgba(255,206,120,${0.30 * fade * p.strength})`;
    ctx.beginPath(); ctx.ellipse(0, 0, 40, 23, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = `rgba(255,255,255,${0.42 * fade * p.strength})`;
    ctx.beginPath(); ctx.ellipse(6, 0, 29, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = `rgba(180,120,40,${0.4 * fade})`;
    ctx.lineWidth = 2;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-30 + Math.abs(i) * 4, i * 7);
      ctx.lineTo(26 - Math.abs(i) * 3, i * 7 + (i % 2 ? 3 : -3));
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawAimPreview(ctx, state, preview) {
  ctx.save();
  for (let i = 0; i < preview.length - 1; i++) {
    const p = preview[i];
    const t = i / preview.length;
    ctx.fillStyle = `rgba(232,69,44,${0.85 - t * 0.45})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, 5 - t * 2, 0, Math.PI * 2); ctx.fill();
  }
  const rest = preview[preview.length - 1];
  if (rest) {
    ctx.strokeStyle = '#e8452c'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(rest.x, rest.y, SHEET.stoneR, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(rest.x - 9, rest.y - 9); ctx.lineTo(rest.x + 9, rest.y + 9);
    ctx.moveTo(rest.x + 9, rest.y - 9); ctx.lineTo(rest.x - 9, rest.y + 9);
    ctx.stroke();
    text(ctx, 'RESTS HERE', rest.x, rest.y - SHEET.stoneR - 16, 15, '#a02c17');
  }
  // Curl arrow beside the hack.
  const dir = state.aim.curl;
  text(ctx, dir > 0 ? 'CURL ↷  (E)' : 'CURL ↶  (Q)', SHEET.hackX + 70, SHEET.centreY - 86, 19, '#8f1f10');
  ctx.restore();
}

function drawStones(ctx, state) {
  const counting = countingStones(state);
  const countingIds = new Set(counting.stones.map((s) => s.id));
  const sorted = [...state.stones].filter((s) => s.live && s.delivered).sort((a, b) => a.y - b.y);
  for (const s of sorted) {
    if (countingIds.has(s.id)) {
      const pulse = 3 + Math.sin(state.time * 4) * 1.6;
      ctx.strokeStyle = 'rgba(245,180,30,0.95)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(s.x, s.y, SHEET.stoneR + 6 + pulse, 0, Math.PI * 2); ctx.stroke();
    }
    drawStoneBody(ctx, s, state.active === s, state.time);
  }
}

function drawStoneBody(ctx, s, isActive, time) {
  const team = TEAMS[s.team];
  const r = SHEET.stoneR;
  // Shadow.
  ctx.fillStyle = 'rgba(30,60,90,0.30)';
  ctx.beginPath(); ctx.ellipse(s.x + 4, s.y + 6, r, r * 0.92, 0, 0, Math.PI * 2); ctx.fill();
  // Granite body.
  const g = ctx.createRadialGradient(s.x - 6, s.y - 7, 3, s.x, s.y, r);
  g.addColorStop(0, '#9fb2c0'); g.addColorStop(0.55, '#5d7183'); g.addColorStop(1, '#37485a');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#22303f'; ctx.lineWidth = 2; ctx.stroke();
  // Coloured handle ring and grip, turning with the stone's rotation.
  ctx.fillStyle = team.main;
  ctx.beginPath(); ctx.arc(s.x, s.y, r * 0.66, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = team.dark; ctx.lineWidth = 2; ctx.stroke();
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle || 0);
  ctx.fillStyle = team.dark;
  roundRect(ctx, -r * 0.52, -4.5, r * 1.04, 9, 4.5); ctx.fill();
  ctx.fillStyle = team.light;
  roundRect(ctx, -r * 0.52, -4.5, r * 1.04, 3.5, 2); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#eef6fb';
  ctx.beginPath(); ctx.arc(s.x - 6, s.y - 8, 3.4, 0, Math.PI * 2); ctx.fill();
  if (isActive) {
    ctx.strokeStyle = `rgba(255,190,60,${0.65 + Math.sin(time * 6) * 0.3})`;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(s.x, s.y, r + 5, 0, Math.PI * 2); ctx.stroke();
  }
}

// Two brooms working just ahead of the sliding stone, bristles blurred by
// the sweep, with a little spray of ice crystals.
function drawBrooms(ctx, state) {
  const s = state.active;
  const speed = Math.hypot(s.vx, s.vy) || 1;
  const ux = s.vx / speed, uy = s.vy / speed;
  const px = -uy, py = ux;
  const wiggle = Math.sin(state.time * 26) * 9;
  for (const side of [-1, 1]) {
    const hx = s.x + ux * 44 + px * side * 26 + px * wiggle * side;
    const hy = s.y + uy * 44 + py * side * 26 + py * wiggle * side;
    // Handle.
    ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(hx + px * side * 74 - ux * 26, hy + py * side * 74 - uy * 26);
    ctx.stroke();
    // Brush head.
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(Math.atan2(uy, ux));
    ctx.fillStyle = '#c98f2e';
    roundRect(ctx, -10, -26, 20, 52, 6); ctx.fill();
    ctx.fillStyle = '#8a5a14';
    for (let i = -3; i <= 3; i++) ctx.fillRect(-10, i * 7 - 2, 20, 3);
    ctx.fillStyle = TEAMS[s.team].main;
    roundRect(ctx, -10, -26, 20, 9, 4); ctx.fill();
    ctx.restore();
  }
  text(ctx, 'SWEEP! HARD!', s.x + ux * 40, s.y - 86, 23, '#a3540a');
  // Ice spray.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 14; i++) {
    const a = state.time * 9 + i * 2.4;
    const d = 30 + ((i * 37 + Math.floor(state.time * 60)) % 34);
    ctx.beginPath();
    ctx.arc(s.x + ux * d + Math.cos(a) * 16, s.y + uy * d + Math.sin(a) * 16, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function stonePips(ctx, x, y, left, team, alignRight) {
  for (let i = 0; i < MATCH.stonesPerEnd; i++) {
    const px = alignRight ? x - i * 26 : x + i * 26;
    ctx.fillStyle = i < left ? team.main : 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.arc(px, y, 9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = i < left ? team.dark : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2; ctx.stroke();
    if (i < left) {
      ctx.fillStyle = team.light;
      ctx.beginPath(); ctx.arc(px - 3, y - 3, 2.6, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawScoreboard(ctx, state) {
  // Clubhouse board across the top: END · HAMMER · SCORE, big and plain.
  ctx.fillStyle = 'rgba(16,30,50,0.94)';
  roundRect(ctx, 28, 16, VIEW.width - 56, 128, 16); ctx.fill();
  ctx.strokeStyle = '#c98f2e'; ctx.lineWidth = 3; ctx.stroke();

  text(ctx, 'BUTTON & BROOM', 196, 52, 27, '#f5d9a8', 'center');
  text(ctx, 'EMBER CURLING CLUB', 196, 84, 15, '#9fc3dd', 'center');
  text(ctx, `END ${Math.min(state.end, MATCH.ends)} / ${MATCH.ends}`, 196, 116, 24, '#ffffff', 'center');

  // Ember side.
  text(ctx, '🔥 EMBER (YOU)', 452, 50, 25, TEAMS.ember.light);
  text(ctx, String(state.score.ember), 452, 98, 52, '#ffffff');
  stonePips(ctx, 388, 128, stonesLeft(state, 'ember'), TEAMS.ember, false);

  text(ctx, 'SCORE', 640, 50, 19, '#c98f2e');
  text(ctx, '—', 640, 98, 44, '#9fc3dd');
  const counting = countingStones(state);
  const countNote = counting.team
    ? `${TEAMS[counting.team].name} COUNTING ${counting.count}`
    : 'HOUSE EMPTY';
  text(ctx, countNote, 640, 128, 17, counting.team ? TEAMS[counting.team].light : '#9fc3dd');

  // Frost side.
  text(ctx, 'FROST (AI) ❄', 828, 50, 25, TEAMS.frost.light);
  text(ctx, String(state.score.frost), 828, 98, 52, '#ffffff');
  stonePips(ctx, 892, 128, stonesLeft(state, 'frost'), TEAMS.frost, true);

  // Hammer panel.
  const hammerTeam = TEAMS[state.hammer];
  ctx.fillStyle = hammerTeam.dark;
  roundRect(ctx, 984, 32, 240, 96, 12); ctx.fill();
  ctx.strokeStyle = hammerTeam.light; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, '🔨 HAMMER', 1104, 60, 23, '#ffffff');
  text(ctx, hammerTeam.name, 1104, 96, 32, hammerTeam.light);
  text(ctx, 'throws last stone', 1104, 120, 14, 'rgba(255,255,255,0.85)', 'center', 'normal');
}

function drawBottomBar(ctx, state) {
  ctx.fillStyle = 'rgba(16,30,50,0.94)';
  roundRect(ctx, 28, 662, VIEW.width - 56, 48, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(201,143,46,0.7)'; ctx.lineWidth = 2; ctx.stroke();

  if (state.phase === 'aim' && state.turn === 'ember') {
    const calls = [['1 DRAW', 'draw'], ['2 GUARD', 'guard'], ['3 TAKE-OUT', 'takeout']];
    calls.forEach(([label, id], i) => {
      const x = 48 + i * 140;
      const active = state.aim.call === id;
      ctx.fillStyle = active ? '#e8452c' : 'rgba(255,255,255,0.10)';
      roundRect(ctx, x, 672, 130, 28, 8); ctx.fill();
      text(ctx, label, x + 65, 687, 15, active ? '#ffffff' : '#cfe3f2');
    });
    // Weight meter.
    const mx = 556, mw = 372;
    text(ctx, 'WEIGHT', mx - 8, 687, 16, '#f5d9a8', 'right');
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    roundRect(ctx, mx, 674, mw, 24, 8); ctx.fill();
    const grad = ctx.createLinearGradient(mx, 0, mx + mw, 0);
    grad.addColorStop(0, '#3fa7c9'); grad.addColorStop(0.55, '#57b96a'); grad.addColorStop(0.8, '#f0b429'); grad.addColorStop(1, '#e8452c');
    ctx.fillStyle = grad;
    if (state.aim.power > 0) { roundRect(ctx, mx, 674, mw * state.aim.power / 100, 24, 8); ctx.fill(); }
    // Marker ticks: guard / draw / take-out weights.
    for (const [p, label] of [[34, 'GUARD'], [56, 'DRAW'], [72, 'HIT']]) {
      const tx = mx + mw * p / 100;
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(tx, 672); ctx.lineTo(tx, 700); ctx.stroke();
      text(ctx, label, tx, 686, 11, '#ffffff');
    }
    if (state.aim.charging) {
      text(ctx, `${Math.round(state.aim.power)}`, 1085, 687, 28, '#ffffff');
    } else {
      text(ctx, 'HOLD SPACE / MOUSE', 1085, 678, 14, '#ffffff');
      text(ctx, 'RELEASE TO THROW', 1085, 696, 14, '#ffd98a');
    }
  } else if (state.phase === 'slide') {
    const mine = state.active && state.active.team === 'ember';
    text(ctx, mine
      ? 'HOLD SPACE / MOUSE / S TO SWEEP — brooms make it run farther & straighter!'
      : 'Frost stone sliding… watch the line it takes.',
      VIEW.width / 2, 687, 19, mine ? '#ffd98a' : '#cfe3f2');
  } else {
    text(ctx, state.message, VIEW.width / 2, 687, 18, '#e8f2fa', 'center', 'normal');
  }
}

function drawBanner(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,22,38,0.82)';
  roundRect(ctx, VIEW.width / 2 - 330, 196, 660, 58, 14); ctx.fill();
  ctx.strokeStyle = '#c98f2e'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, state.banner, VIEW.width / 2, 226, 28, '#ffe9bd');
  ctx.restore();
}

function panel(ctx, w, h) {
  ctx.fillStyle = 'rgba(8,18,32,0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#10233a';
  roundRect(ctx, VIEW.width / 2 - w / 2, VIEW.height / 2 - h / 2, w, h, 20); ctx.fill();
  ctx.strokeStyle = '#c98f2e'; ctx.lineWidth = 3; ctx.stroke();
}

function drawTitle(ctx, state) {
  panel(ctx, 760, 430);
  const cx = VIEW.width / 2;
  text(ctx, '🥌 BUTTON & BROOM', cx, 218, 52, '#ffe9bd');
  text(ctx, 'The Ember Curling Club Championship', cx, 262, 22, '#9fc3dd', 'center', 'normal', 'Georgia, serif');
  const lines = [
    'You skip EMBER 🔥 against the Frost AI ❄ — 4 ends, 6 stones each.',
    'Mouse aims · Q/E set the curl · hold SPACE, release to throw.',
    'While your stone slides, HOLD to SWEEP: farther and straighter.',
    'Closest stone to the button counts. The 🔨 hammer throws last —',
    'score and you hand it over; blank an end and the hammer stays.',
  ];
  lines.forEach((line, i) => text(ctx, line, cx, 312 + i * 34, 20, '#e8f2fa', 'center', 'normal'));
  const blink = Math.sin(state.time * 3.4) > -0.25;
  if (blink) text(ctx, 'CLICK or press SPACE to take the ice', cx, 512, 26, '#ffd98a');
}

function endScoreTable(ctx, state, cx, y) {
  text(ctx, 'END', cx - 190, y, 17, '#9fc3dd');
  for (let i = 0; i < MATCH.ends; i++) text(ctx, String(i + 1), cx - 90 + i * 62, y, 17, '#9fc3dd');
  text(ctx, 'TOTAL', cx + 190, y, 17, '#f5d9a8');
  const rows = [['ember', TEAMS.ember], ['frost', TEAMS.frost]];
  rows.forEach(([id, team], r) => {
    const ry = y + 36 + r * 38;
    text(ctx, team.name, cx - 190, ry, 20, team.light);
    for (let i = 0; i < MATCH.ends; i++) {
      const v = state.endScores[i] ? String(state.endScores[i][id]) : '·';
      text(ctx, v, cx - 90 + i * 62, ry, 20, '#ffffff');
    }
    text(ctx, String(state.score[id]), cx + 190, ry, 24, '#ffffff');
  });
}

function drawEndCard(ctx, state) {
  panel(ctx, 700, 380);
  const cx = VIEW.width / 2;
  text(ctx, `END ${state.endScores.length} COMPLETE`, cx, 238, 40, '#ffe9bd');
  text(ctx, state.lastEndNote, cx, 284, 22, '#e8f2fa', 'center', 'normal');
  endScoreTable(ctx, state, cx, 340);
  text(ctx, `🔨 Hammer next end: ${TEAMS[state.hammer].name}`, cx, 478, 22, TEAMS[state.hammer].light);
  text(ctx, 'Click or press SPACE for the next end', cx, 520, 19, '#ffd98a', 'center', 'normal');
}

function drawMatchOver(ctx, state) {
  panel(ctx, 740, 420);
  const cx = VIEW.width / 2;
  const won = state.score.ember > state.score.frost;
  const tied = state.score.ember === state.score.frost;
  text(ctx, tied ? '🤝 HONOURS EVEN' : won ? '🏆 EMBER TAKES THE CLUB CUP!' : '❄ FROST TAKES THE CLUB CUP', cx, 226, 40, '#ffe9bd');
  text(ctx, `Final score — EMBER ${state.score.ember} · FROST ${state.score.frost}`, cx, 274, 26, '#ffffff');
  endScoreTable(ctx, state, cx, 330);
  text(ctx, 'Press R or click to play another match', cx, 512, 21, '#ffd98a', 'center', 'normal');
}

function drawHelp(ctx) {
  panel(ctx, 780, 460);
  const cx = VIEW.width / 2;
  text(ctx, 'HOW TO CURL', cx, 190, 38, '#ffe9bd');
  const lines = [
    'AIM — move the mouse; the dotted line is the true physics preview.',
    'CURL — Q turns one way, E the other. The bend grows as it slows.',
    'WEIGHT — hold SPACE / mouse to charge, release to deliver.',
    '  Guard ≈ 34 · Draw to the button ≈ 56 · Take-out ≈ 72+.',
    'SWEEP — hold SPACE / mouse / S while sliding: less friction,',
    '  straighter line. The golden brush trail shows where you worked.',
    'CALLS — 1 draw, 2 guard, 3 take-out set a suggested weight.',
    'RULES — alternate stones; hammer throws last. Only the team with',
    '  shot stone scores, one per stone inside the house beating theirs.',
    '  Stones stopping short of the hog line untouched are removed.',
    'P pause · H help · M mute · R restart',
  ];
  lines.forEach((line, i) => text(ctx, line, cx - 350, 242 + i * 30, 18, '#e8f2fa', 'left', 'normal'));
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(8,18,32,0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, '⏸ PAUSED — press P to resume', VIEW.width / 2, VIEW.height / 2, 36, '#ffe9bd');
}
