// Sound is unlocked by a gesture and follows the current scene continuously.
import { acoustics, alternateRecordingURL, embeddedRecording, nativeRecordingURL, streetAudio } from './street-audio.js';
import { fieldAudio, fieldLevels } from './field-audio.js';

const KEY = 'scale-sound';
let enabled = true;
try { enabled = localStorage.getItem(KEY) !== 'off'; } catch { /* private browsing */ }
let ac, master, street, field, timer, listener, nextMix = 0, lastHowl = -60;
let graphUnavailable = false, graphAudible = false, requested = false, away = false;
let media, currentTrack, objectURL, alternateURL, mediaTimer;
let nativeWanted = false, nativePlaying = false, nativeMixAt = 0, nativeRetries = 0, retryTimer;
let currentWidth = Math.log10(90), currentListener, currentSources;
const layers = [];
const smooth = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const band = (x, lo, hi, edge = .7) => smooth((x - lo + edge) / edge) * smooth((hi + edge - x) / edge);
const streetAmount = lw => smooth((lw + 1.15) / 1.3) * smooth((3.25 - lw) / .65);

function releaseObjectURL() {
  if (objectURL) { URL.revokeObjectURL(objectURL); objectURL = null; }
}

function playNative() {
  clearTimeout(mediaTimer);
  media.play()?.catch(() => { if (media.paused) { nativePlaying = false; listener?.(); } });
  if (alternateURL) mediaTimer = setTimeout(tryAlternate, 2400);
}

function tryAlternate() {
  if (!nativeWanted || !alternateURL || (!media.error && media.readyState >= 2)) return;
  media.src = alternateURL;
  alternateURL = null;
  releaseObjectURL();
  playNative();
}

// Some phone web views only provide a media element. Keep one unlocked player
// across the journey so a change of scale doesn't need another tap.
function nativeMix(retry = false) {
  if (!media) {
    media = new Audio();
    media.loop = true;
    media.preload = 'auto';
    media.setAttribute('playsinline', '');
    for (const event of ['playing', 'pause', 'error']) media.addEventListener(event, () => {
      nativePlaying = nativeWanted && !media.paused && !media.error && media.readyState >= 2;
      if (event === 'error' && media.error) tryAlternate();
      // A browser can pause the player by itself: WebKit does when the Web Audio context that
      // has not yet come unstuck stirs at a touch, sometimes while the next recording is still
      // loading. It is started again a moment later, a few times at most for each touch or
      // recording, so the sound does not stay off until the next touch.
      if (event === 'pause' && nativeWanted && enabled && !away && !document.hidden && !graphAudible && nativeRetries < 4) {
        nativeRetries++; clearTimeout(retryTimer);
        retryTimer = setTimeout(() => {
          if (nativeWanted && media.paused && !media.error && enabled && !away && !document.hidden && !graphAudible) playNative();
        }, 180 * nativeRetries);
      }
      listener?.();
    });
  }
  const f = fieldLevels(currentWidth), city = streetAmount(currentWidth);
  const beds = [
    ['city', city], ['wind', Math.max(f.roofs, f.wind * .82)], ['shore', f.shore],
    ['bee-bed', f.bee], ['cell-bed', Math.max(f.bubbles, f.fizz)],
    ['nucleus-bed', f.nucleus], ['quark-bed', f.quarks], ['quantum-bed', f.unknown],
    ['planck-bed', f.planck], ['orbit-bed', f.orbit], ['stars-bed', f.stars],
    ['cosmic-bed', f.horizon],
  ];
  let [track, level] = beds[0];
  for (const [name, amount] of beds) if (amount > level) { track = name; level = amount; }
  if (track === 'city' && level > .001) {
    const scene = currentListener?.();
    if (scene) level *= (.43 + .57 * (scene.activity?.vehicles ?? 1)) *
      (scene.avenue ? acoustics(scene.avenue, 90).level : 1);
  } else if (track === 'bee-bed') level *= currentSources?.bee?.level ?? .55;
  media.muted = level < .001;
  media.volume = Math.min(1, .78 * level);
  const changed = track !== currentTrack;
  if (changed) {
    currentTrack = track;
    nativePlaying = false;
    const url = nativeRecordingURL(track);
    alternateURL = alternateRecordingURL(track);
    releaseObjectURL();
    const bytes = embeddedRecording(url);
    if (bytes) objectURL = URL.createObjectURL(new Blob([bytes], { type: 'audio/mpeg' }));
    media.src = objectURL || url;
  }
  if (changed || retry) {
    nativeRetries = 0;
    // Call play inside the same activation as resume: Safari may leave the
    // latter pending indefinitely and a later timeout cannot unlock media.
    if (media.error) media.load();
    playNative();
  }
}

function stopNative() {
  clearTimeout(mediaTimer); clearTimeout(retryTimer);
  nativeWanted = nativePlaying = false;
  if (media && !media.paused) media.pause();
}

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

  const fluid = layer(-11.8, -3.4);
  air(fluid, 430, 1.4, .07); tone(fluid, 108, .014, 'sine', .57, .48);
}

function start() {
  if (!enabled || away || document.hidden) return;
  requested = true;
  clearTimeout(timer);
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* optional */ }
  if (ac?.state === 'closed') {
    ac.onstatechange = null;
    ac = null; graphAudible = false;
    layers.length = 0;
  }
  if (!ac && !graphUnavailable) {
    const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (Context) {
      try {
        ac = new Context(); master = ac.createGain(); master.gain.value = 0;
        const limiter = ac.createDynamicsCompressor();
        limiter.threshold.value = -11; limiter.knee.value = 9; limiter.ratio.value = 5;
        master.connect(limiter).connect(ac.destination);
        street = streetAudio(ac, master);
        field = fieldAudio(ac, master);
        connectScore();
        ac.onstatechange = () => {
          if (ac.state === 'running') selectGraph();
          else if (enabled && !away && !document.hidden) start();
          listener?.();
        };
      } catch {
        ac?.close?.()?.catch(() => {});
        ac = null;
      }
    }
    graphUnavailable = !ac;
  }
  if (ac?.state === 'running') { selectGraph(); return; }
  if (ac) {
    graphAudible = false;
    master.gain.cancelScheduledValues(ac.currentTime);
    master.gain.setValueAtTime(0, ac.currentTime);
    const unlock = ac.createBufferSource(); unlock.buffer = ac.createBuffer(1, 1, ac.sampleRate);
    unlock.connect(ac.destination); unlock.onended = () => unlock.disconnect(); unlock.start();
    ac.resume().then(selectGraph).catch(() => {});
  }
  nativeWanted = true;
  nativeMix(true);
}

function selectGraph() {
  if (ac?.state !== 'running' || !enabled || away || document.hidden || graphAudible) return;
  stopNative();
  graphAudible = true;
  master.gain.cancelScheduledValues(ac.currentTime);
  master.gain.setTargetAtTime(.78, ac.currentTime, .035);
  nextMix = 0;
  listener?.();
}

function pause(immediate = false) {
  stopNative();
  graphAudible = false;
  if (!ac) return;
  street.clear(); field.clear(); nextMix = 0;
  const t = ac.currentTime;
  master.gain.setTargetAtTime(0, t, .014);
  for (const layer of layers) layer.gain.setTargetAtTime(0, t, .025);
  clearTimeout(timer);
  const suspend = () => { if ((!enabled || document.hidden || immediate) && ac.state === 'running') ac.suspend().catch(() => {}); };
  if (immediate) suspend(); else timer = setTimeout(suspend, 100);
}

export const sound = {
  get on() { return enabled; },
  get active() { return enabled && !away && !document.hidden && (graphAudible || nativePlaying); },
  onChange(fn) { listener = fn; },
  set(value) {
    enabled = value;
    try { localStorage.setItem(KEY, enabled ? 'on' : 'off'); } catch { /* private browsing */ }
    if (enabled) start(); else pause();
    listener?.();
  },
  wake() { if (!graphAudible && (!nativePlaying || ac)) start(); },
  visibility() { if (document.hidden) pause(true); else if (requested) start(); },
  hide() { away = true; pause(true); listener?.(); },
  restore() { away = false; if (requested) start(); },
  frame(lw, listen, moving, sources) {
    currentWidth = lw; currentListener = listen; currentSources = sources;
    if (nativeWanted && performance.now() >= nativeMixAt) {
      nativeMix(); nativeMixAt = performance.now() + 65;
    }
    if (!graphAudible || !this.active) return;
    const t = ac.currentTime;
    if (t < nextMix) return;
    nextMix = t + 1 / 15;
    for (const layer of layers) layer.gain.setTargetAtTime(band(lw, layer.lo, layer.hi), t, .20);
    field.update(lw, sources);
    const amount = streetAmount(lw);
    street.update(amount > .001 && listen ? listen() : null, amount, moving);
  },
  bark() { if (enabled && !document.hidden) { start(); street?.bark(); nextMix = 0; } },
  // The Moon's old Easter egg is heard only when someone opens its note.
  howl() {
    if (!graphAudible || !this.active || ac.currentTime - lastHowl < 30) return;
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
