// physics.js — how a granite stone travels on pebbled ice.
// Friction bleeds speed at a steady rate, rotation bends the line (the curl
// grows as the stone slows, exactly when a skip starts shouting), sweeping
// warms the ice so the stone runs farther and straighter, and stone-on-stone
// contact is an equal-mass elastic hit with a little energy lost to the clack.

import { SHEET } from './state.js';

export const ICE = {
  friction: 185,         // px/s^2 of deceleration on unswept ice
  sweptFriction: 104,    // px/s^2 while the brooms are working
  curlAccel: 15,         // sideways px/s^2 at full curl, scaled by spin
  stopSpeed: 7,          // below this the stone is at rest
  restitution: 0.92,     // stone-on-stone bounciness
  minThrow: 240,         // px/s at power 0 (short of the hog line)
  maxThrow: 780,         // px/s at power 100 (a firm take-out weight)
};

// Power (0..100) to launch speed. Draw weight to the button sits near 52.
export function powerToSpeed(power) {
  return ICE.minThrow + (ICE.maxThrow - ICE.minThrow) * (power / 100);
}

// The power whose unswept stone just reaches a target distance from the hack.
export function speedForDistance(distance) {
  return Math.sqrt(2 * ICE.friction * Math.max(0, distance));
}

export function powerForDistance(distance) {
  const speed = speedForDistance(distance);
  return Math.max(0, Math.min(100, ((speed - ICE.minThrow) / (ICE.maxThrow - ICE.minThrow)) * 100));
}

export function launchStone(stone, angle, power, curl) {
  const speed = powerToSpeed(power);
  stone.x = SHEET.hackX;
  stone.y = SHEET.centreY;
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = curl;                 // +1 curls down-sheet-right, -1 the other way
  stone.moving = true;
  stone.delivered = true;
  stone.touched = false;
}

function speedOf(s) { return Math.hypot(s.vx, s.vy); }

// Advance every moving stone by dt seconds. `sweeping` is true while the
// brooms work in front of the delivered stone. Returns collision events
// ({a, b, force}) so the caller can play the clack and shake the sheet.
export function stepStones(state, dt, sweeping) {
  const events = [];
  const sub = 4;
  const h = dt / sub;
  for (let i = 0; i < sub; i++) {
    for (const s of state.stones) {
      if (!s.live || !s.moving) continue;
      const speed = speedOf(s);
      if (speed <= ICE.stopSpeed) { s.vx = 0; s.vy = 0; s.moving = false; continue; }

      const isDelivered = state.active === s;
      const friction = isDelivered && sweeping ? ICE.sweptFriction : ICE.friction;

      // Curl: sideways acceleration, stronger as the stone slows, and
      // sweeping straightens the line by roughly two thirds.
      const slowFactor = Math.max(0.25, Math.min(1.6, 260 / Math.max(speed, 60)));
      const straighten = isDelivered && sweeping ? 0.35 : 1;
      const curl = ICE.curlAccel * s.spin * slowFactor * straighten;
      const px = -s.vy / speed, py = s.vx / speed;   // left-hand perpendicular
      s.vx += px * curl * h;
      s.vy += py * curl * h;

      // Friction along the line of travel.
      const bleed = Math.min(speed, friction * h);
      s.vx -= (s.vx / speed) * bleed;
      s.vy -= (s.vy / speed) * bleed;

      s.x += s.vx * h;
      s.y += s.vy * h;
      s.angle += s.spin * h * 0.9;
    }
    collideStones(state, events);
    retireStones(state);
  }
  return events;
}

function collideStones(state, events) {
  const live = state.stones.filter((s) => s.live && s.delivered);
  for (let i = 0; i < live.length; i++) {
    for (let j = i + 1; j < live.length; j++) {
      const a = live[i], b = live[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = SHEET.stoneR * 2;
      if (dist === 0 || dist >= minDist) continue;
      const nx = dx / dist, ny = dy / dist;
      // Separate the overlap so stones never sit inside each other.
      const push = (minDist - dist) / 2;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      // Exchange the normal components of velocity (equal masses).
      const avn = a.vx * nx + a.vy * ny;
      const bvn = b.vx * nx + b.vy * ny;
      const closing = avn - bvn;
      if (closing <= 0) continue;
      const impulse = closing * (1 + ICE.restitution) / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      a.moving = speedOf(a) > ICE.stopSpeed;
      b.moving = speedOf(b) > ICE.stopSpeed;
      a.touched = true; b.touched = true;
      // A struck stone picks up a whisper of the striker's rotation.
      b.spin += a.spin * 0.25;
      events.push({ a, b, force: closing });
    }
  }
}

// Stones that leave the sheet, or stop short of the hog line untouched,
// are removed from play (the hog-line rule every curler learns first).
function retireStones(state) {
  for (const s of state.stones) {
    if (!s.live || !s.delivered) continue;
    const outSide = s.y < SHEET.top + SHEET.stoneR * 0.4 || s.y > SHEET.bottom - SHEET.stoneR * 0.4;
    const outBack = s.x > SHEET.right - SHEET.stoneR * 0.4;
    const outFront = s.x < SHEET.left + SHEET.stoneR * 0.4;
    if (outSide || outBack || outFront) {
      if (speedOf(s) > 0 || outBack || outSide) { s.live = false; s.moving = false; }
    }
  }
}

export function hogLineCheck(state) {
  const s = state.active;
  if (s && s.live && !s.touched && s.x + SHEET.stoneR < SHEET.hogX) {
    s.live = false;
    return true;
  }
  return false;
}

export function anyStoneMoving(state) {
  return state.stones.some((s) => s.live && s.moving);
}

// Dry-run a delivery for the aim preview: same friction and curl, no
// collisions, so the dotted line the player sees is the line physics keeps.
export function previewPath(angle, power, curl, sweeping = false) {
  const points = [];
  let x = SHEET.hackX, y = SHEET.centreY;
  const speed0 = powerToSpeed(power);
  let vx = Math.cos(angle) * speed0, vy = Math.sin(angle) * speed0;
  const h = 1 / 30;
  for (let i = 0; i < 420; i++) {
    const speed = Math.hypot(vx, vy);
    if (speed <= ICE.stopSpeed) break;
    const friction = sweeping ? ICE.sweptFriction : ICE.friction;
    const slowFactor = Math.max(0.25, Math.min(1.6, 260 / Math.max(speed, 60)));
    const curlAccel = ICE.curlAccel * curl * slowFactor * (sweeping ? 0.35 : 1);
    vx += (-vy / speed) * curlAccel * h;
    vy += (vx / speed) * curlAccel * h;
    const bleed = Math.min(speed, friction * h);
    vx -= (vx / speed) * bleed;
    vy -= (vy / speed) * bleed;
    x += vx * h; y += vy * h;
    if (i % 4 === 0) points.push({ x, y });
    if (x > SHEET.right || y < SHEET.top || y > SHEET.bottom) break;
  }
  points.push({ x, y, rest: true });
  return points;
}
