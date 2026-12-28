// state.js — the match state for Button & Broom: teams, ends, hammer, stones.
// One plain object holds everything the renderer and the physics step need,
// so a demo scene can be staged by filling the same fields a real end fills.

export const VIEW = { width: 1280, height: 720 };

// The sheet, seen from above. Delivery hack on the left, house on the right.
export const SHEET = {
  left: 56, right: 1224, top: 168, bottom: 648,
  hackX: 168, centreY: 408,
  hogX: 430, teeX: 972, backX: 1148,
  house: { x: 972, y: 408, twelve: 152, eight: 108, four: 62, button: 22 },
  stoneR: 19,
};

export const TEAMS = {
  ember: { id: 'ember', name: 'EMBER', you: true,  main: '#e8452c', dark: '#8f1f10', light: '#ffb59d', ink: '#fff3ec' },
  frost: { id: 'frost', name: 'FROST', you: false, main: '#1b7fa8', dark: '#0c4661', light: '#a8e2f5', ink: '#eaf8ff' },
};

export const MATCH = { ends: 4, stonesPerEnd: 6 };

let nextStoneId = 1;

export function makeStone(team, x, y) {
  return {
    id: nextStoneId++, team, x, y, vx: 0, vy: 0,
    spin: 0, angle: Math.random() * Math.PI * 2,
    moving: false, live: true, touched: false, delivered: false,
  };
}

export function freshMatch() {
  return {
    phase: 'title',            // title | aim | slide | settle | endcard | over
    paused: false, showHelp: false, muted: false,
    end: 1, hammer: 'frost',   // Frost throws last in end 1; you open the match
    score: { ember: 0, frost: 0 },
    endScores: [],             // [{ember, frost}] per finished end
    thrown: { ember: 0, frost: 0 },
    turn: 'ember',
    stones: [],
    active: null,              // the stone currently sliding
    aim: { angle: 0, curl: 1, power: 0, charging: false, call: 'draw' },
    sweep: { on: false, heat: 0, trail: [] },
    banner: '', bannerUntil: 0,
    message: 'Welcome to the Ember Curling Club.',
    lastEndNote: '',
    time: 0, aiTimer: 0, settleTimer: 0,
    demo: false,
  };
}

// Whose stone is next, honouring the hammer: the hammer team throws last,
// so the other team opens the end and they alternate from there.
export function nextThrower(state) {
  const opener = state.hammer === 'ember' ? 'frost' : 'ember';
  const total = state.thrown.ember + state.thrown.frost;
  if (total >= MATCH.stonesPerEnd * 2) return null;
  return total % 2 === 0 ? opener : state.hammer;
}

export function stonesLeft(state, team) {
  return MATCH.stonesPerEnd - state.thrown[team];
}

export function distanceToButton(stone) {
  return Math.hypot(stone.x - SHEET.house.x, stone.y - SHEET.house.y);
}

// Stones counting right now: the team holding shot scores one per stone
// closer to the button than the opponent's best, inside the twelve-foot.
export function countingStones(state) {
  const inHouse = state.stones
    .filter((s) => s.live && s.delivered && distanceToButton(s) <= SHEET.house.twelve + SHEET.stoneR)
    .sort((a, b) => distanceToButton(a) - distanceToButton(b));
  if (inHouse.length === 0) return { team: null, count: 0, stones: [] };
  const holder = inHouse[0].team;
  const counting = [];
  for (const s of inHouse) {
    if (s.team !== holder) break;
    counting.push(s);
  }
  return { team: holder, count: counting.length, stones: counting };
}

export function shotStone(state) {
  const c = countingStones(state);
  return c.stones[0] ?? null;
}
