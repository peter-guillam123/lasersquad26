// All sound is synthesised. The score is generated live from a chord loop per
// mission, with a second layer that fades in when the shooting starts.
let ctx, master, musicBus, sfxBus, verb, noiseBuf;
export const vol = { music: 0.5, sfx: 0.8 };

export function wake() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC(); master = ctx.createDynamicsCompressor(); master.threshold.value = -14; master.connect(ctx.destination);
  musicBus = ctx.createGain(); sfxBus = ctx.createGain(); musicBus.connect(master); sfxBus.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const ir = ctx.createBuffer(2, ctx.sampleRate * 2.4, ctx.sampleRate); for (let c = 0; c < 2; c++) { const b = ir.getChannelData(c); for (let i = 0; i < b.length; i++) b[i] = (Math.random() * 2 - 1) * (1 - i / b.length) ** 3; }
  verb = ctx.createConvolver(); verb.buffer = ir; const vg = ctx.createGain(); vg.gain.value = 0.35; verb.connect(vg); vg.connect(master);
  setVol(); if (song) startSong();
}
export function setVol() { if (!ctx) return; musicBus.gain.setTargetAtTime(vol.music * 0.5, ctx.currentTime, 0.1); sfxBus.gain.setTargetAtTime(vol.sfx * 0.8, ctx.currentTime, 0.05); }
function tone(type, f0, f1, dur, g = 0.3, when = 0, o = {}) {
  if (!ctx) return; const t = ctx.currentTime + when, os = ctx.createOscillator(), a = ctx.createGain(); os.type = type; os.frequency.setValueAtTime(f0, t); os.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(g, t + (o.att || 0.004)); a.gain.exponentialRampToValueAtTime(0.0001, t + dur); os.connect(a); a.connect(o.bus || sfxBus); if (o.wet) a.connect(verb); os.start(t); os.stop(t + dur + 0.05);
}
function hiss(type, f0, f1, dur, g = 0.4, when = 0, q = 0.8, wet = 0, bus) {
  if (!ctx) return; const t = ctx.currentTime + when, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), a = ctx.createGain(); s.buffer = noiseBuf; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f); f.connect(a); a.connect(bus || sfxBus); if (wet) a.connect(verb); s.start(t, Math.random()); s.stop(t + dur + 0.05);
}
const S = {
  rifle() { hiss('lowpass', 5200, 380, 0.18, 0.7, 0, 0.7, 1); tone('square', 210, 60, 0.09, 0.22); },
  smg() { hiss('bandpass', 2600, 700, 0.09, 0.8, 0, 0.8, 1); tone('square', 300, 110, 0.05, 0.16); },
  sniper() { hiss('lowpass', 8000, 200, 0.5, 0.9, 0, 0.6, 1); tone('sawtooth', 170, 38, 0.3, 0.32, 0, { wet: 1 }); },
  shotgun() { hiss('lowpass', 3200, 150, 0.4, 1, 0, 0.7, 1); tone('triangle', 130, 34, 0.24, 0.5); hiss('highpass', 1800, 2600, 0.05, 0.2, 0.32); hiss('highpass', 2600, 1600, 0.05, 0.2, 0.4); },
  silent() { hiss('bandpass', 1500, 500, 0.08, 0.35); tone('sine', 420, 160, 0.05, 0.12); },
  thump() { tone('sine', 190, 52, 0.18, 0.6); hiss('lowpass', 900, 200, 0.12, 0.4); },
  beam() { for (const [f, d] of [[180, 0], [271, 0.01], [363, 0.02], [725, 0.03]]) tone('sawtooth', f, f * 1.5, 0.75, 0.1, d, { wet: 1, att: 0.05 }); hiss('highpass', 2500, 7000, 0.65, 0.22, 0.03, 1, 1); },
  arc() { for (let i = 0; i < 6; i++) { hiss('highpass', 3000 + Math.random() * 3000, 900, 0.05, 0.4, i * 0.035); tone('sawtooth', 90 + Math.random() * 900, 60, 0.05, 0.12, i * 0.035); } },
  bite() { hiss('bandpass', 900, 300, 0.12, 0.6, 0, 3); tone('sawtooth', 150, 70, 0.14, 0.3); },
  boom() { tone('sine', 120, 26, 0.9, 0.95, 0, { wet: 1 }); hiss('lowpass', 2600, 70, 1.1, 1, 0, 0.6, 1); hiss('highpass', 900, 3000, 0.25, 0.2, 0.05); },
  glass() { for (let i = 0; i < 9; i++) tone('sine', 2200 + Math.random() * 3800, 1800 + Math.random() * 2000, 0.16, 0.08, Math.random() * 0.22, { wet: 1 }); hiss('highpass', 4200, 6000, 0.22, 0.35, 0, 0.8, 1); },
  hit() { hiss('bandpass', 700, 260, 0.1, 0.55, 0, 2); tone('triangle', 160, 70, 0.1, 0.3); },
  clang() { tone('square', 740, 700, 0.12, 0.08); tone('triangle', 1330, 1290, 0.22, 0.12, 0, { wet: 1 }); },
  wall() { hiss('lowpass', 1500, 200, 0.35, 0.6, 0, 0.7, 1); },
  down() { tone('triangle', 330, 110, 0.6, 0.3, 0, { wet: 1 }); tone('triangle', 247, 82, 0.8, 0.25, 0.12, { wet: 1 }); },
  step() { hiss('lowpass', 520 + Math.random() * 200, 160, 0.05, 0.16); },
  metalstep() { hiss('bandpass', 1300 + Math.random() * 500, 700, 0.045, 0.14, 0, 3); },
  door() { hiss('bandpass', 420, 1300, 0.2, 0.24, 0, 2); tone('sine', 520, 780, 0.09, 0.06, 0.12); },
  throw() { hiss('bandpass', 500, 1600, 0.2, 0.18, 0, 1.4); },
  smoke() { hiss('highpass', 1200, 3200, 1.2, 0.22, 0, 0.6, 1); },
  flash() { tone('sine', 3800, 3500, 1.2, 0.12, 0.03, { wet: 1 }); hiss('highpass', 2000, 9000, 0.16, 0.7, 0, 0.7, 1); },
  music() { [784, 988, 1175, 988, 1319, 1175].forEach((f, i) => tone('sine', f, f, 0.35, 0.13, i * 0.17, { wet: 1 })); },
  heal() { [523, 659, 784].forEach((f, i) => tone('sine', f, f, 0.28, 0.13, i * 0.07, { wet: 1 })); },
  use() { [660, 990, 880, 1320].forEach((f, i) => tone('square', f, f, 0.06, 0.05, i * 0.07)); },
  pick() { [784, 1175].forEach((f, i) => tone('triangle', f, f, 0.24, 0.17, i * 0.09, { wet: 1 })); },
  shiny() { [1047, 1319, 1568, 2093, 2637].forEach((f, i) => tone('sine', f, f, 0.6, 0.12, i * 0.075, { wet: 1 })); },
  goal() { [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, 0.42, 0.16, i * 0.1, { wet: 1 })); },
  bad() { [311, 233].forEach((f, i) => tone('sawtooth', f, f * 0.98, 0.4, 0.1, i * 0.2, { wet: 1 })); },
  alarm() { for (let i = 0; i < 3; i++) { tone('sawtooth', 440, 880, 0.32, 0.11, i * 0.42, { wet: 1 }); } },
  alert() { tone('square', 620, 930, 0.1, 0.1); tone('square', 930, 930, 0.14, 0.09, 0.1); },
  sus() { tone('sine', 500, 420, 0.16, 0.14); tone('sine', 420, 560, 0.2, 0.12, 0.15); },
  opp() { tone('square', 1200, 700, 0.09, 0.1); tone('square', 1500, 900, 0.09, 0.1, 0.08); },
  tap() { tone('sine', 880, 1100, 0.05, 0.07); }, over() { tone('sine', 1500, 1500, 0.02, 0.018); }, no() { tone('square', 190, 150, 0.12, 0.07); },
  turnP() { [392, 587, 784].forEach((f, i) => tone('triangle', f, f, 0.5, 0.1, i * 0.08, { wet: 1 })); }, turnE() { [196, 185].forEach((f, i) => tone('sawtooth', f, f, 0.5, 0.09, i * 0.13, { wet: 1 })); },
  reload() { hiss('highpass', 1800, 2800, 0.05, 0.25); hiss('highpass', 2600, 1600, 0.05, 0.25, 0.16); tone('square', 300, 240, 0.04, 0.08, 0.26); },
  cloak() { tone('sine', 300, 1400, 0.45, 0.12, 0, { wet: 1, att: 0.1 }); hiss('bandpass', 700, 4200, 0.45, 0.14, 0, 3, 1); },
  thunder() { hiss('lowpass', 340, 42, 3, 0.7, 0.35, 0.5, 1); hiss('lowpass', 170, 38, 2.4, 0.6, 1, 0.5, 1); },
  radio() { hiss('bandpass', 1900, 2100, 0.07, 0.12, 0, 5); tone('square', 1450, 1450, 0.03, 0.025, 0.05); },
  win() { [392, 494, 587, 784, 988, 1175].forEach((f, i) => tone('triangle', f, f, 1.1, 0.14, i * 0.13, { wet: 1 })); }, lose() { [330, 311, 262, 196].forEach((f, i) => tone('triangle', f, f * 0.98, 1, 0.14, i * 0.24, { wet: 1 })); },
};
export function sfx(name) { if (ctx && S[name]) S[name](); }

// --- score -----------------------------------------------------------------------------
// Chords are semitone offsets from a root; every progression here is original.
const SONGS = {
  title: { root: 45, bpm: 84, ch: [[0, 7, 14, 17], [-4, 3, 10, 15], [3, 10, 17, 19], [-2, 5, 12, 14]], arp: [0, 2, 1, 3, 2, 1, 3, 2], lead: 0.05 },
  snow: { root: 43, bpm: 76, ch: [[0, 7, 10, 15], [-4, 3, 8, 14], [-7, 0, 5, 12], [-2, 5, 8, 14]], arp: [0, 3, 1, 2, 3, 1, 2, 1], lead: 0.035 },
  orchard: { root: 47, bpm: 88, ch: [[0, 4, 11, 14], [-3, 4, 7, 12], [2, 5, 9, 16], [-5, 2, 6, 11]], arp: [3, 1, 2, 0, 3, 2, 1, 2], lead: 0.045 },
  train: { root: 40, bpm: 118, ch: [[0, 7, 12, 15], [0, 7, 10, 17], [-4, 3, 8, 12], [-2, 5, 10, 13]], arp: [0, 1, 2, 3, 2, 3, 1, 2], lead: 0.04 },
  storm: { root: 41, bpm: 92, ch: [[0, 7, 13, 15], [-2, 5, 12, 15], [-5, 2, 8, 12], [1, 8, 13, 17]], arp: [0, 2, 3, 1, 0, 3, 2, 1], lead: 0.04 },
};
let song, timer, step = 0, next = 0, tension = 0, tensionT = 0;
export function play(name) { if (song === name) return; song = name; if (ctx) startSong(); }
export function setTension(v) { tensionT = v; }
function startSong() { clearInterval(timer); step = 0; next = ctx.currentTime + 0.1; timer = setInterval(sched, 60); }
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
function note(type, n, t, dur, g, cut, wet) {
  const o = ctx.createOscillator(), a = ctx.createGain(), f = ctx.createBiquadFilter(); o.type = type; o.frequency.value = hz(n); o.detune.value = Math.random() * 10 - 5; f.type = 'lowpass'; f.frequency.value = cut;
  a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(g, t + Math.min(0.5, dur * 0.25)); a.gain.linearRampToValueAtTime(0.0001, t + dur); o.connect(f); f.connect(a); a.connect(musicBus); if (wet) a.connect(verb); o.start(t); o.stop(t + dur + 0.05);
}
function pluck(n, t, g, cut) { const o = ctx.createOscillator(), a = ctx.createGain(), f = ctx.createBiquadFilter(); o.type = 'triangle'; o.frequency.value = hz(n); f.type = 'lowpass'; f.frequency.setValueAtTime(cut, t); f.frequency.exponentialRampToValueAtTime(300, t + 0.4); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0001, t + 0.5); o.connect(f); f.connect(a); a.connect(musicBus); a.connect(verb); o.start(t); o.stop(t + 0.55); }
function drum(t, kind) {
  const a = ctx.createGain(); a.connect(musicBus);
  if (kind === 'k') { const o = ctx.createOscillator(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.12); a.gain.setValueAtTime(0.5 * tension, t); a.gain.exponentialRampToValueAtTime(0.0001, t + 0.22); o.connect(a); o.start(t); o.stop(t + 0.25); return; }
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = noiseBuf; f.type = 'highpass'; f.frequency.value = kind === 'h' ? 7500 : 1600; a.gain.setValueAtTime((kind === 'h' ? 0.07 : 0.2) * tension, t); a.gain.exponentialRampToValueAtTime(0.0001, t + (kind === 'h' ? 0.04 : 0.14)); s.connect(f); f.connect(a); s.start(t, Math.random()); s.stop(t + 0.2);
}
function sched() {
  if (!ctx || ctx.state !== 'running' || !song) return;
  if (next < ctx.currentTime - 0.5) next = ctx.currentTime + 0.05;
  const s = SONGS[song], six = 60 / s.bpm / 4; tension += (tensionT - tension) * 0.04;
  while (next < ctx.currentTime + 0.2) {
    const bar = (step / 16) | 0, i = step % 16, c = s.ch[bar % s.ch.length];
    if (i === 0) { for (const n of c) note('sawtooth', s.root + 12 + n, next, six * 17, 0.028, 520 + tension * 900, 1); note('sine', s.root - 12 + c[0], next, six * 15, 0.16, 400); }
    if (i % 2 === 0 && (bar % 4 !== 3 || i < 12)) pluck(s.root + 24 + c[s.arp[(i / 2) % 8]], next, 0.05 + tension * 0.02, 1500 + tension * 2200);
    if (bar % 8 >= 4 && (i === 0 || i === 6 || i === 10)) pluck(s.root + 36 + c[(bar + i) % 4], next, s.lead, 3000);
    if (tension > 0.05) { if (i % 8 === 0 || i === 11) drum(next, 'k'); if (i === 4 || i === 12) drum(next, 's'); if (i % 2 === 1) drum(next, 'h'); if (i % 4 !== 3) note('square', s.root - 12 + c[0], next, six * 0.9, 0.035 * tension, 420); }
    next += six; step++;
  }
}
