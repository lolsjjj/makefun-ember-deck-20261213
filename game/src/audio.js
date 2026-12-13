// Ember Deck sound — tiny WebAudio synth, zero audio files. Every cue is a
// shaped oscillator/noise burst: card whoosh, hit thud, block clang, coin,
// heal chime, enemy death, victory and defeat stingers. M toggles mute.
let ctx = null, muted = false;
export function toggleMute() { muted = !muted; return muted; }
function ac() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur, type = 'sine', vol = 0.16, slide = 0, delay = 0) {
  if (muted) return;
  const c = ac(); if (!c) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol = 0.12, delay = 0) {
  if (muted) return;
  const c = ac(); if (!c) return;
  const t = c.currentTime + delay;
  const buf = c.createBuffer(1, c.sampleRate * dur, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900;
  const g = c.createGain(); g.gain.value = vol;
  src.connect(f).connect(g).connect(c.destination); src.start(t);
}
export const sfx = {
  card: () => noise(0.14, 0.10),
  hit: () => { tone(160, 0.16, 'square', 0.14, -90); noise(0.12, 0.14); },
  block: () => tone(520, 0.18, 'triangle', 0.15, -160),
  hurt: () => tone(220, 0.25, 'sawtooth', 0.13, -120),
  coin: () => { tone(1180, 0.09, 'square', 0.08); tone(1560, 0.16, 'square', 0.08, 0, 0.07); },
  heal: () => [523, 659, 784].forEach((f, i) => tone(f, 0.22, 'sine', 0.12, 0, i * 0.09)),
  death: () => tone(320, 0.5, 'sawtooth', 0.12, -260),
  turn: () => tone(392, 0.12, 'triangle', 0.10),
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, 'triangle', 0.15, 0, i * 0.13)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.14, 0, i * 0.17)),
  click: () => tone(700, 0.06, 'triangle', 0.08),
};
