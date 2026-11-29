// Tiny WebAudio synth: no sound files, everything generated.
let ctx = null;
let enabled = true;
let master = null;

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.25;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type, vol, slideTo = null, delay = 0) {
  if (!enabled) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.connect(g); g.connect(master);
  o.start(t0); o.stop(t0 + dur + 0.02);
}

function noise(dur, vol, lowpass = 1200) {
  if (!enabled) return;
  const ac = ensure();
  if (!ac) return;
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buf;
  const f = ac.createBiquadFilter();
  f.type = 'lowpass'; f.frequency.value = lowpass;
  const g = ac.createGain();
  g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(master);
  src.start();
}

export const sfx = {
  click() { tone(660, 0.06, 'triangle', 0.25); },
  place() { tone(330, 0.09, 'triangle', 0.3, 520); },
  thud(power = 0.5) { noise(0.09, 0.25 * power, 500); tone(90, 0.1, 'sine', 0.3 * power, 55); },
  pop() { tone(520, 0.12, 'sine', 0.3, 880); },
  boom() { noise(0.7, 0.7, 900); tone(70, 0.6, 'sine', 0.6, 30); },
  chime() { tone(523, 0.18, 'sine', 0.3); tone(659, 0.18, 'sine', 0.3, null, 0.12); tone(784, 0.3, 'sine', 0.35, null, 0.24); },
  spring() { tone(220, 0.16, 'sine', 0.25, 660); },
  erase() { tone(300, 0.08, 'square', 0.12, 140); },
};

export function setEnabled(v) { enabled = v; }
export function isEnabled() { return enabled; }
export function unlock() { ensure(); }
