// Sound is unlocked by a gesture. The quiet score follows the scale continuously.
import { streetAudio } from './street-audio.js';

const KEY = 'scale-sound';
let enabled = true;
try { enabled = localStorage.getItem(KEY) !== 'off'; } catch { /* private browsing */ }
let ac, master, street, timer, resuming, listener, nextMix = 0, lastHowl = -60;
const layers = [];
const smooth = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const band = (x, lo, hi, edge = .7) => smooth((x - lo + edge) / edge) * smooth((hi + edge - x) / edge);

function connectScore() {
  const noise = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  function layer(lo, hi) {
    const gain = ac.createGain(); gain.gain.value = 0; gain.connect(master);
    layers.push({ lo, hi, gain: gain.gain });
    return gain;
  }
  function tone(out, hz, level, shape = 'sine', rate = .13, depth = .2) {
    const source = ac.createOscillator(), amp = ac.createGain();
    source.type = shape; source.frequency.value = hz; amp.gain.value = level;
    const lfo = ac.createOscillator(), amount = ac.createGain();
    lfo.frequency.value = rate; amount.gain.value = level * depth;
    lfo.connect(amount).connect(amp.gain); source.connect(amp).connect(out);
    lfo.start(); source.start();
  }
  function air(out, hz, width, level) {
    const source = ac.createBufferSource(), filter = ac.createBiquadFilter(), amp = ac.createGain();
    source.buffer = noise; source.loop = true; filter.type = 'bandpass';
    filter.frequency.value = hz; filter.Q.value = width; amp.gain.value = level;
    source.connect(filter).connect(amp).connect(out); source.start(0, Math.random() * 2);
  }

  const small = layer(-36, -33.3);
  tone(small, 165, .019); tone(small, 247.5, .009, 'sine', .07);
  air(layer(-33.3, -19.6), 2000, .8, .018);
  const particles = layer(-19.6, -12.6);
  tone(particles, 58, .033, 'triangle', 2, .22); air(particles, 275, 1.2, .055);
  const fluid = layer(-11.8, -3.4);
  air(fluid, 430, 1.4, .07); tone(fluid, 108, .014, 'sine', .57, .48);
  const bee = layer(-2.7, -.9);
  tone(bee, 170, .033, 'triangle', 5, .16); tone(bee, 85, .014, 'sine', .61, .5);
  air(layer(2.65, 7.3), 470, .66, .095);
  const space = layer(7.8, 16);
  tone(space, 55, .034); tone(space, 82.5, .014, 'sine', .05);
  const stars = layer(16, 21.6);
  tone(stars, 110, .022, 'sine', .045); tone(stars, 165, .012, 'sine', .073);
  tone(stars, 220, .006, 'sine', .031);
  const horizon = layer(21.6, 28);
  tone(horizon, 36.7, .038); tone(horizon, 55, .019); air(horizon, 240, .65, .018);
}

function start() {
  if (!enabled || document.hidden) return;
  clearTimeout(timer);
  if (!ac) {
    const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Context) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* optional */ }
    ac = new Context(); master = ac.createGain(); master.gain.value = 0;
    const limiter = ac.createDynamicsCompressor();
    limiter.threshold.value = -11; limiter.knee.value = 9; limiter.ratio.value = 5;
    master.connect(limiter).connect(ac.destination);
    street = streetAudio(ac, master);
    connectScore();
    ac.onstatechange = () => listener?.();
  }
  master.gain.setTargetAtTime(.78, ac.currentTime, .035);
  if (ac.state !== 'running' && !resuming) {
    // Start a silent sample inside the gesture for iOS.
    const unlock = ac.createBufferSource(); unlock.buffer = ac.createBuffer(1, 1, ac.sampleRate);
    unlock.connect(ac.destination); unlock.onended = () => unlock.disconnect(); unlock.start();
    resuming = ac.resume().catch(() => {}).finally(() => { resuming = null; listener?.(); });
  }
}

function pause(immediate = false) {
  if (!ac) return;
  street.clear(); nextMix = 0;
  const t = ac.currentTime;
  master.gain.setTargetAtTime(0, t, .014);
  for (const layer of layers) layer.gain.setTargetAtTime(0, t, .025);
  clearTimeout(timer);
  const suspend = () => { if ((!enabled || document.hidden || immediate) && ac.state === 'running') ac.suspend().catch(() => {}); };
  if (immediate) suspend(); else timer = setTimeout(suspend, 100);
}

export const sound = {
  get on() { return enabled; },
  get active() { return enabled && ac?.state === 'running' && !document.hidden; },
  onChange(fn) { listener = fn; },
  set(value) {
    enabled = value;
    try { localStorage.setItem(KEY, enabled ? 'on' : 'off'); } catch { /* private browsing */ }
    if (enabled) start(); else pause();
    listener?.();
  },
  wake() { if (!this.active) start(); },
  visibility() { if (document.hidden) pause(true); else if (ac) start(); },
  hide() { pause(true); },
  restore() { if (ac) start(); },
  frame(lw, listen, moving) {
    if (!this.active) return;
    const t = ac.currentTime;
    if (t < nextMix) return;
    nextMix = t + 1 / 15;
    for (const layer of layers) layer.gain.setTargetAtTime(band(lw, layer.lo, layer.hi), t, .20);
    const amount = smooth((lw + 1.15) / 1.3) * smooth((3.25 - lw) / .65);
    street.update(amount > .001 && listen ? listen() : null, amount, moving);
  },
  bark() { if (enabled && !document.hidden) { start(); street?.bark(); nextMix = 0; } },
  // The Moon's old Easter egg is heard only when someone opens its note.
  howl() {
    if (!this.active || ac.currentTime - lastHowl < 30) return;
    const t = ac.currentTime; lastHowl = t;
    const voice = ac.createOscillator(), body = ac.createBiquadFilter(), level = ac.createGain();
    voice.type = 'triangle'; voice.frequency.setValueAtTime(250, t);
    voice.frequency.exponentialRampToValueAtTime(406, t + .48);
    voice.frequency.exponentialRampToValueAtTime(325, t + 1.32);
    voice.frequency.exponentialRampToValueAtTime(218, t + 1.75);
    body.type = 'lowpass'; body.frequency.value = 1000; body.Q.value = .7;
    level.gain.setValueAtTime(0, t); level.gain.linearRampToValueAtTime(.055, t + .28);
    level.gain.exponentialRampToValueAtTime(.0001, t + 1.78);
    voice.connect(body).connect(level).connect(master); voice.start(t); voice.stop(t + 1.8);
    voice.onended = () => { voice.disconnect(); body.disconnect(); level.disconnect(); };
  },
};
