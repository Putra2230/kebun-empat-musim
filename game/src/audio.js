// Kebun Empat Musim — WebAudio sound effects, no audio files needed.
// All sounds are tiny oscillator envelopes; created lazily on first user gesture.
let ctx = null;
let muted = false;

export function setMuted(m) {
  muted = m;
}

export function isMuted() {
  return muted;
}

function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(freq, start, dur, type = 'sine', vol = 0.12) {
  if (muted) return;
  const c = ac();
  if (!c) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, c.currentTime + start);
  g.gain.linearRampToValueAtTime(vol, c.currentTime + start + 0.02);
  g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + start + dur);
  o.connect(g).connect(c.destination);
  o.start(c.currentTime + start);
  o.stop(c.currentTime + start + dur + 0.05);
}

export const sfx = {
  unlock() { ac(); },
  plant() { tone(420, 0, 0.12, 'triangle', 0.1); tone(560, 0.07, 0.14, 'triangle', 0.08); },
  water() { tone(700, 0, 0.1, 'sine', 0.06); tone(500, 0.08, 0.12, 'sine', 0.06); tone(340, 0.16, 0.14, 'sine', 0.05); },
  harvest() { tone(523, 0, 0.1, 'triangle', 0.1); tone(659, 0.08, 0.1, 'triangle', 0.1); tone(784, 0.16, 0.18, 'triangle', 0.1); },
  coin() { tone(988, 0, 0.09, 'square', 0.05); tone(1319, 0.07, 0.16, 'square', 0.05); },
  levelup() { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.16, 'triangle', 0.11)); },
  error() { tone(160, 0, 0.16, 'sawtooth', 0.06); },
  rain() { tone(300, 0, 0.25, 'sine', 0.04); tone(240, 0.12, 0.25, 'sine', 0.04); },
  win() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.11, 0.22, 'triangle', 0.11)); },
  hoe() { tone(220, 0, 0.08, 'square', 0.05); tone(180, 0.06, 0.1, 'square', 0.05); },
};
