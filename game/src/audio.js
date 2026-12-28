// audio.js — every sound is synthesised with WebAudio: granite clack, broom
// swish, the low rumble of a sliding stone, and a small clubhouse chime.
// No audio files, nothing loaded; the context starts on the first input.

let ctx = null;
let rumbleGain = null;
let sweepGain = null;

export function ensureAudio(muted) {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  rumbleGain = makeNoiseLoop(180, 0.0);
  sweepGain = makeNoiseLoop(2400, 0.0);
  if (muted) ctx.suspend();
  return ctx;
}

function makeNoiseLoop(filterFreq, level) {
  const len = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buffer; src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass'; filter.frequency.value = filterFreq; filter.Q.value = 0.7;
  const gain = ctx.createGain(); gain.gain.value = level;
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start();
  return gain;
}

export function setMuted(muted) {
  if (!ctx) return;
  if (muted) ctx.suspend(); else ctx.resume();
}

// Continuous beds: stone rumble follows its speed, broom swish follows heat.
export function updateBeds(stoneSpeed, sweepHeat) {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime;
  if (rumbleGain) rumbleGain.gain.setTargetAtTime(Math.min(0.16, stoneSpeed / 4200), t, 0.08);
  if (sweepGain) sweepGain.gain.setTargetAtTime(Math.min(0.2, sweepHeat * 0.22), t, 0.05);
}

export function clack(force) {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime;
  const gain = ctx.createGain();
  const peak = Math.min(0.5, 0.08 + force / 900);
  gain.gain.setValueAtTime(peak, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(1900 + Math.random() * 500, t);
  osc.frequency.exponentialRampToValueAtTime(720, t + 0.12);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t); osc.stop(t + 0.18);
}

export function releaseWhoosh() {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(320, t);
  osc.frequency.exponentialRampToValueAtTime(140, t + 0.35);
  gain.gain.setValueAtTime(0.06, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t); osc.stop(t + 0.45);
}

export function chime(good) {
  if (!ctx || ctx.state !== 'running') return;
  const notes = good ? [659, 880, 1318] : [392, 330, 262];
  notes.forEach((freq, i) => {
    const t = ctx.currentTime + i * 0.13;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine'; osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.14, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t); osc.stop(t + 0.6);
  });
}
