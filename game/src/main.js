// main.js — Button & Broom match flow: title, aiming, delivery, sweeping,
// settling, end scoring with the hammer rule, and the club cup result.
// Physics lives in physics.js, the Frost skip in ai.js, drawing in render.js.

import { VIEW, SHEET, TEAMS, MATCH, freshMatch, makeStone, nextThrower, countingStones } from './state.js';
import { launchStone, stepStones, anyStoneMoving, hogLineCheck, previewPath } from './physics.js';
import { planAiShot, countingNote } from './ai.js';
import { drawScene } from './render.js';
import { createInput } from './input.js';
import { ensureAudio, setMuted, updateBeds, clack, releaseWhoosh, chime } from './audio.js';

const canvas = document.getElementById('rink');
const ctx = canvas.getContext('2d');
let state = freshMatch();
let input = null;
let trailTimer = 0;

const CALL_POWER = { draw: 56, guard: 34, takeout: 74 };
const CALL_NOTE = {
  draw: 'Draw called — weight for the button. Aim a touch wide of the curl.',
  guard: 'Guard called — soft weight, park it in front of the house.',
  takeout: 'Take-out called — firm weight. Hit their shot stone square.',
};

function banner(text, seconds = 2.2) {
  state.banner = text;
  state.bannerUntil = state.time + seconds;
}

function startMatch() {
  const muted = state.muted;
  state = freshMatch();
  state.muted = muted;
  state.phase = 'aim';
  startEnd();
  banner('End 1 — Frost holds the hammer. You throw first!', 3);
}

function startEnd() {
  state.stones = [];
  state.thrown = { ember: 0, frost: 0 };
  state.active = null;
  state.sweep.trail = [];
  state.sweep.on = false;
  beginTurn();
}

function beginTurn() {
  const thrower = nextThrower(state);
  if (!thrower) { finishEnd(); return; }
  state.turn = thrower;
  state.phase = 'aim';
  state.active = null;
  state.sweep.on = false;
  state.aim = { angle: 0, curl: 1, power: CALL_POWER[state.aim?.call ?? 'draw'], charging: false, call: state.aim?.call ?? 'draw' };
  if (thrower === 'frost') {
    state.aiTimer = 1.15;
    state.message = 'Frost skip is reading the house…';
  } else {
    const left = MATCH.stonesPerEnd - state.thrown.ember;
    state.message = `Your stone (${left} left). ${countingNote(state)}`;
  }
}

function deliver(team, angle, power, curl) {
  // Remember who was counting so the settle can call the shot honestly:
  // a take-out that flips shot stone reads very differently from a draw
  // that slides through the house.
  const before = countingStones(state);
  state.shotContext = { team, power, countingTeam: before.team, countingCount: before.count };
  const stone = makeStone(team, SHEET.hackX, SHEET.centreY);
  state.stones.push(stone);
  state.thrown[team]++;
  launchStone(stone, angle, power, curl);
  state.active = stone;
  state.phase = 'slide';
  state.sweep.on = false;
  state.sweep.heat = 0;
  releaseWhoosh();
}

function finishSlide() {
  const hogged = hogLineCheck(state);
  if (hogged) {
    banner('Hogged! Short of the hog line — stone removed.', 2.4);
    chime(false);
  } else {
    const c = countingStones(state);
    const ctxShot = state.shotContext;
    const who = ctxShot && ctxShot.team === 'ember' ? 'You' : 'Frost';
    if (ctxShot && c.team === ctxShot.team && ctxShot.countingTeam !== ctxShot.team && ctxShot.countingTeam) {
      banner(`${who} ${ctxShot.team === 'ember' ? 'steal' : 'steals'} shot stone!`, 1.8);
      if (ctxShot.team === 'ember') chime(true);
    } else if (ctxShot && c.team === ctxShot.team && c.count > ctxShot.countingCount && c.count >= 2) {
      banner(`${TEAMS[ctxShot.team].name} now counting ${c.count}!`, 1.8);
    } else if (ctxShot && state.active && !state.active.live) {
      banner('Through the house and gone…', 1.6);
    }
    if (c.team) state.message = countingNote(state);
  }
  state.phase = 'settle';
  state.settleTimer = 0.85;
  state.sweep.on = false;
}

function finishEnd() {
  const c = countingStones(state);
  const endScore = { ember: 0, frost: 0 };
  if (c.team) endScore[c.team] = c.count;
  state.endScores.push(endScore);
  state.score.ember += endScore.ember;
  state.score.frost += endScore.frost;
  if (c.team) {
    state.lastEndNote = `${TEAMS[c.team].name} scores ${c.count} in end ${state.end}.`;
    // Scoring team hands the hammer over.
    state.hammer = c.team === 'ember' ? 'frost' : 'ember';
    chime(c.team === 'ember');
  } else {
    state.lastEndNote = `Blank end — no score, ${TEAMS[state.hammer].name} keeps the hammer.`;
  }
  state.active = null;
  if (state.end >= MATCH.ends) {
    state.phase = 'over';
    if (state.score.ember !== state.score.frost) chime(state.score.ember > state.score.frost);
  } else {
    state.phase = 'endcard';
  }
}

function nextEnd() {
  state.end++;
  state.phase = 'aim';
  startEnd();
  banner(`End ${state.end} — ${TEAMS[state.hammer].name} holds the hammer.`, 2.6);
}

function setCall(call) {
  state.aim.call = call;
  state.aim.power = CALL_POWER[call];
  state.message = CALL_NOTE[call];
}

const handlers = {
  onAim(x, y) {
    if (state.phase !== 'aim' || state.turn !== 'ember') return;
    const raw = Math.atan2(y - SHEET.centreY, Math.max(60, x - SHEET.hackX));
    state.aim.angle = Math.max(-0.30, Math.min(0.30, raw));
  },
  onPress(x, y) {
    ensureAudio(state.muted);
    if (state.showHelp) { state.showHelp = false; return; }
    if (state.phase === 'title') { startMatch(); return; }
    if (state.phase === 'endcard') { nextEnd(); return; }
    if (state.phase === 'over') { startMatch(); return; }
    if (state.phase === 'aim' && state.turn === 'ember' && !state.paused) {
      handlers.onAim(x, y);
      state.aim.charging = true;
      state.aim.power = 0;
    }
  },
  onRelease() {
    if (state.phase === 'aim' && state.turn === 'ember' && state.aim.charging) {
      state.aim.charging = false;
      deliver('ember', state.aim.angle, Math.max(6, state.aim.power), state.aim.curl);
      state.message = 'Stone away — sweep it home!';
    }
  },
  onKey(key, down) {
    ensureAudio(state.muted);
    if (!down) {
      if (key === ' ' && state.aim.charging) handlers.onRelease();
      return;
    }
    if (key === 'h') state.showHelp = !state.showHelp;
    else if (key === 'p') state.paused = !state.paused;
    else if (key === 'm') { state.muted = !state.muted; setMuted(state.muted); }
    else if (key === 'r') startMatch();
    else if (key === 'q') state.aim.curl = -1;
    else if (key === 'e') state.aim.curl = 1;
    else if (key === '1') setCall('draw');
    else if (key === '2') setCall('guard');
    else if (key === '3') setCall('takeout');
    else if (key === 'arrowleft') state.aim.angle = Math.max(-0.30, state.aim.angle - 0.008);
    else if (key === 'arrowright') state.aim.angle = Math.min(0.30, state.aim.angle + 0.008);
    else if (key === 'arrowup') state.aim.power = Math.min(100, state.aim.power + 1);
    else if (key === 'arrowdown') state.aim.power = Math.max(0, state.aim.power - 1);
    else if (key === ' ' || key === 'enter') {
      if (state.phase === 'title') startMatch();
      else if (state.phase === 'endcard') nextEnd();
      else if (state.phase === 'over') startMatch();
      else if (state.phase === 'aim' && state.turn === 'ember' && !state.aim.charging && !state.paused) {
        state.aim.charging = true;
        state.aim.power = 0;
      }
    }
  },
};

input = createInput(canvas, handlers);

function update(dt) {
  state.time += dt;
  if (state.paused || state.showHelp) return;

  // Age the brush trail; the polished ice slowly frosts over.
  for (const p of state.sweep.trail) p.age += dt;
  state.sweep.trail = state.sweep.trail.filter((p) => p.age < 14);
  if (state.demo) return;

  if (state.phase === 'aim') {
    if (state.turn === 'ember' && state.aim.charging) {
      state.aim.power = Math.min(100, state.aim.power + dt * 58);
    }
    if (state.turn === 'frost') {
      state.aiTimer -= dt;
      if (state.aiTimer <= 0) {
        const shot = planAiShot(state);
        banner(shot.label, 2);
        deliver('frost', shot.angle, shot.power, shot.curl);
      }
    }
  }

  if (state.phase === 'slide' && state.active) {
    const mine = state.active.team === 'ember';
    if (mine) {
      state.sweep.on = input.sweepHeld();
    } else {
      // Frost sweepers work a draw that looks light.
      const speed = Math.hypot(state.active.vx, state.active.vy);
      state.sweep.on = speed < 300 && state.active.x < SHEET.house.x - 60;
    }
    state.sweep.heat += ((state.sweep.on ? 1 : 0) - state.sweep.heat) * Math.min(1, dt * 7);

    const events = stepStones(state, dt, state.sweep.on);
    for (const e of events) {
      clack(e.force);
      if (e.force > 130) banner('CLACK! What a hit!', 1.1);
    }

    if (state.sweep.on && state.active.moving) {
      trailTimer -= dt;
      if (trailTimer <= 0) {
        trailTimer = 0.055;
        const s = state.active;
        const speed = Math.hypot(s.vx, s.vy) || 1;
        state.sweep.trail.push({
          x: s.x + (s.vx / speed) * 42, y: s.y + (s.vy / speed) * 42,
          angle: Math.atan2(s.vy, s.vx), age: 0, strength: 0.55 + state.sweep.heat * 0.45,
        });
        if (state.sweep.trail.length > 260) state.sweep.trail.shift();
      }
    }

    const speed = state.active.moving ? Math.hypot(state.active.vx, state.active.vy) : 0;
    updateBeds(speed, state.sweep.on ? state.sweep.heat : 0);
    if (!anyStoneMoving(state)) finishSlide();
  } else {
    state.sweep.heat = Math.max(0, state.sweep.heat - dt * 2);
    updateBeds(0, 0);
  }

  if (state.phase === 'settle') {
    state.settleTimer -= dt;
    if (state.settleTimer <= 0) beginTurn();
  }
}

// ---- Staged demo scenes (?scene=cover|aim|sweep|end) ---------------------
// The same state a real end produces, arranged so a screenshot shows the
// sheet, house, both teams, brush trail, end, hammer and score at once.
function stageStone(team, x, y, angle = 0.6) {
  const s = makeStone(team, x, y);
  s.delivered = true; s.angle = angle;
  state.stones.push(s);
  return s;
}

function stageTrail(points) {
  state.sweep.trail = points.map((p, i) => ({
    x: p[0], y: p[1], angle: p[2] ?? 0.05, age: (points.length - i) * 0.16, strength: 1,
  }));
}

function stageScene(name) {
  state = freshMatch();
  state.demo = true;
  if (name === 'cover' || name === 'sweep') {
    state.end = name === 'cover' ? 2 : 3;
    state.score = name === 'cover' ? { ember: 3, frost: 2 } : { ember: 4, frost: 4 };
    state.endScores = name === 'cover' ? [{ ember: 2, frost: 0 }, { ember: 1, frost: 2 }] : [];
    state.hammer = 'ember';
    state.thrown = { ember: 3, frost: 3 };
    state.turn = 'ember';
    state.phase = 'slide';
    stageStone('frost', 716, 338, 0.9);            // Frost guard
    stageStone('ember', 742, 478, 2.1);            // Ember guard
    stageStone('ember', 948, 378, 0.4);            // shot stone, on the button's shoulder
    stageStone('frost', 1006, 446, 1.7);           // Frost counting second
    stageStone('ember', 1042, 352, 2.8);           // Ember in the eight-foot
    stageStone('frost', 902, 486, 0.2);            // Frost at the edge
    const active = stageStone('ember', name === 'cover' ? 806 : 856, name === 'cover' ? 452 : 430, 1.2);
    active.moving = true; active.vx = 210; active.vy = -26; active.spin = 1;
    state.active = active;
    state.sweep.on = true; state.sweep.heat = 1;
    const trail = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      trail.push([430 + t * (active.x - 386), 408 + Math.sin(t * 2.6) * 26 + t * (active.y - 408), 0.04]);
    }
    stageTrail(trail);
    state.message = 'Sweep it home!';
  } else if (name === 'aim') {
    state.end = 1; state.hammer = 'frost'; state.turn = 'ember'; state.phase = 'aim';
    state.thrown = { ember: 1, frost: 1 };
    stageStone('frost', 986, 392, 1.1);
    stageStone('ember', 726, 452, 0.3);
    state.aim = { angle: -0.082, curl: 1, power: 55, charging: false, call: 'draw' };
    state.message = 'Draw called — weight for the button.';
  } else if (name === 'end') {
    state.end = 3; state.hammer = 'frost'; state.phase = 'endcard';
    state.score = { ember: 5, frost: 3 };
    state.endScores = [{ ember: 2, frost: 0 }, { ember: 0, frost: 3 }, { ember: 3, frost: 0 }];
    state.lastEndNote = 'EMBER scores 3 in end 3 — a treble!';
    stageStone('ember', 958, 396, 0.5);
    stageStone('ember', 1002, 438, 1.9);
    stageStone('frost', 1036, 356, 2.6);
  }
}

const sceneParam = new URLSearchParams(location.search).get('scene');
if (sceneParam) stageScene(sceneParam);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  const preview = state.phase === 'aim' && state.turn === 'ember'
    ? previewPath(state.aim.angle, Math.max(8, state.aim.power), state.aim.curl)
    : null;
  drawScene(ctx, state, preview);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A tiny handle for the maker's screenshot script; harmless in play.
window.__buttonBroom = { get state() { return state; }, stageScene, startMatch };
