// ai.js — the Frost skip. It reads the house the way a skip does: if Ember
// is counting, take the shot stone out; if Frost is counting, hide behind a
// guard; on an empty house, draw to the button. It aims by dry-running the
// same physics the player gets, then adds a human-sized error so ends stay
// winnable and no two deliveries land in exactly the same place.

import { SHEET, countingStones, distanceToButton, stonesLeft } from './state.js';
import { previewPath, powerForDistance } from './physics.js';

function restPoint(angle, power, curl) {
  const path = previewPath(angle, power, curl);
  return path[path.length - 1];
}

function closestApproach(angle, power, curl, tx, ty) {
  let best = Infinity;
  for (const p of previewPath(angle, power, curl)) {
    best = Math.min(best, Math.hypot(p.x - tx, p.y - ty));
  }
  return best;
}

// Search angle and curl so the stone comes to rest nearest the target.
function solveDraw(tx, ty) {
  const dist = Math.hypot(tx - SHEET.hackX, ty - SHEET.centreY);
  const basePower = powerForDistance(dist);
  let best = null;
  for (const curl of [1, -1]) {
    for (let da = -0.14; da <= 0.14; da += 0.01) {
      for (let dp = -6; dp <= 6; dp += 2) {
        const angle = Math.atan2(ty - SHEET.centreY, tx - SHEET.hackX) + da;
        const power = Math.max(4, Math.min(98, basePower + dp));
        const rest = restPoint(angle, power, curl);
        const err = Math.hypot(rest.x - tx, rest.y - ty);
        if (!best || err < best.err) best = { angle, power, curl, err };
      }
    }
  }
  return best;
}

// Search angle and curl so the stone passes through the target with pace.
function solveTakeout(tx, ty, extraPower) {
  const dist = Math.hypot(tx - SHEET.hackX, ty - SHEET.centreY);
  const power = Math.min(98, powerForDistance(dist) + extraPower);
  let best = null;
  for (const curl of [1, -1]) {
    for (let da = -0.16; da <= 0.16; da += 0.008) {
      const angle = Math.atan2(ty - SHEET.centreY, tx - SHEET.hackX) + da;
      const err = closestApproach(angle, power, curl, tx, ty);
      if (!best || err < best.err) best = { angle, power, curl, err };
    }
  }
  return best;
}

function withError(shot, state) {
  // Frost sharpens a little in the last end; never robot-perfect.
  const skill = state.end >= 4 ? 0.7 : 1;
  const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
  return {
    ...shot,
    angle: shot.angle + gauss() * 0.012 * skill,
    power: Math.max(4, Math.min(99, shot.power + gauss() * 3.4 * skill)),
  };
}

export function planAiShot(state) {
  const counting = countingStones(state);
  const myLeft = stonesLeft(state, 'frost');
  const lastStone = myLeft === 1;
  const house = SHEET.house;

  // Ember counting: remove the shot stone, harder if it sits on the button.
  if (counting.team === 'ember' && counting.stones[0]) {
    const target = counting.stones[0];
    const exposed = target.x > SHEET.hogX;
    if (exposed && (!lastStone || counting.count >= 1)) {
      const shot = solveTakeout(target.x, target.y, lastStone ? 20 : 16);
      return { ...withError(shot, state), call: 'takeout', label: 'Frost calls the take-out!' };
    }
  }

  // Frost counting with stones to spare: put a guard in front of the house.
  if (counting.team === 'frost' && !lastStone && myLeft > 2) {
    const guardY = house.y + (Math.random() < 0.5 ? -46 : 46);
    const shot = solveDraw(house.x - 268, guardY);
    return { ...withError(shot, state), call: 'guard', label: 'Frost lays a guard.' };
  }

  // Frost counting late: freeze onto the shot stone / draw for a second point.
  if (counting.team === 'frost' && counting.stones[0]) {
    const own = counting.stones[0];
    const tx = own.x + 44, ty = own.y + (own.y < house.y ? 34 : -34);
    const shot = solveDraw(tx, ty);
    return { ...withError(shot, state), call: 'draw', label: 'Frost draws for another.' };
  }

  // Empty house or blanking danger: draw to a corner of the four-foot.
  const cornerY = house.y + (Math.random() < 0.5 ? -38 : 38);
  const shot = solveDraw(house.x - 14, cornerY);
  return {
    ...withError(shot, state),
    call: 'draw',
    label: lastStone && state.hammer === 'frost' ? 'Frost, hammer in hand, draws…' : 'Frost draws to the house.',
  };
}

// A readable one-liner about who is counting, for the scoreboard strip.
export function countingNote(state) {
  const c = countingStones(state);
  if (!c.team) return 'House is empty — first stone in counts.';
  const who = c.team === 'ember' ? 'Ember' : 'Frost';
  const best = Math.round(distanceToButton(c.stones[0]));
  return `${who} counting ${c.count} · shot stone ${best}px from the button`;
}
