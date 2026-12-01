// Camera-space meters: right, down, forward. Zoom moves the listener. Only an
// actor's own velocity shifts its pitch, so scrubbing the scale cannot wind it up.
export function acoustics([x, y, z], reach, radial = 0) {
  const distance = Math.hypot(x, y, z);
  const behind = Math.max(0, -z / Math.max(1, distance));
  return {
    level: reach / Math.hypot(reach, distance),
    pan: x / Math.max(1, Math.hypot(x, z, y * .6)),
    cutoff: (450 + 15500 / (1 + distance / 48)) * (1 - .42 * behind),
    pitch: 343 / (343 + Math.max(-35, Math.min(35, radial))),
  };
}

const loops = ['city', 'voices', 'idle', 'passing', 'diesel'];
const horns = ['horn1', 'horn2', 'horn3'];
const steps = ['step1', 'step2', 'step3'];
const clips = [...loops, ...horns, ...steps, 'truckhorn', 'rail', 'bark', 'siren'];
const heavy = new Set(['bus', 'artic', 'box', 'garbage', 'semi']);
const between = (a, b) => a + Math.random() * (b - a);
const pick = list => list[Math.floor(Math.random() * list.length)];

// Discard codec padding and overlap the ends once, at decode time. Nothing has
// to be restarted or cross-faded on the animation thread at a loop boundary.
function seamless(ac, buffer) {
  const pad = Math.round(.055 * buffer.sampleRate);
  const overlap = Math.round(.12 * buffer.sampleRate);
  const length = buffer.length - 2 * pad - overlap;
  const out = ac.createBuffer(buffer.numberOfChannels, length, buffer.sampleRate);
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const src = buffer.getChannelData(c), dst = out.getChannelData(c);
    dst.set(src.subarray(pad + overlap, pad + overlap + length));
    for (let i = 0; i < overlap; i++) {
      const j = length - overlap + i, k = i / overlap;
      dst[j] = dst[j] * (1 - k) + src[pad + i] * k;
    }
  }
  return out;
}

export function recordingURL(name) {
  return new URL('./audio/' + name + '.mp3', import.meta.url).href;
}

export function nativeRecordingURL(name) {
  return recordingURL(name);
}

// A packaged download may supply an HTTPS copy if native playback of its
// embedded bytes is unsupported. The ordinary site already uses HTTPS clips.
export function alternateRecordingURL(name) {
  return null;
}

export function embeddedRecording(url) {
  const prefix = 'data:audio/mpeg;base64,';
  if (!url.startsWith(prefix)) return null;
  const binary = atob(url.slice(prefix.length)), bytes = new Uint8Array(binary.length);
  for (let i = 0; i < bytes.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export async function loadRecording(ac, name, loop = false) {
  const url = recordingURL(name);
  let data = embeddedRecording(url)?.buffer;
  if (!data) {
    const response = await fetch(url);
    if (!response.ok) throw Error('Audio unavailable');
    data = await response.arrayBuffer();
  }
  const buffer = await ac.decodeAudioData(data);
  return loop ? seamless(ac, buffer) : buffer;
}

export function streetAudio(ac, destination) {
  const bus = ac.createGain();
  bus.gain.value = 0;
  bus.connect(destination);
  // Two short, dark reflections from opposite facades. The direct sound keeps
  // its own position, including as a vehicle crosses in front of the listener.
  for (const [seconds, pan, amount] of [[.057, -.63, .09], [.093, .71, .065]]) {
    const echo = ac.createDelay(.15), wall = ac.createBiquadFilter(), wet = ac.createGain();
    echo.delayTime.value = seconds;
    wall.type = 'lowpass'; wall.frequency.value = 1350; wet.gain.value = amount;
    const stereo = ac.createStereoPanner(); stereo.pan.value = pan;
    bus.connect(echo).connect(wall).connect(wet).connect(stereo).connect(destination);
  }

  const buffers = new Map(), retryAfter = new Map(), pending = new Set();
  const beds = new Map(), shots = new Set();
  let positions = new Map(), due = null, barkUntil = -1, nextLoad = 0, lastStep = 0;
  async function load(name) {
    if (buffers.has(name) || pending.has(name) || ac.currentTime < (retryAfter.get(name) || 0)) return;
    pending.add(name);
    try {
      buffers.set(name, await loadRecording(ac, name, loops.includes(name)));
    } catch {
      retryAfter.set(name, ac.currentTime + 20);
    } finally {
      pending.delete(name);
    }
  }

  function place(voice, location, t) {
    const mix = acoustics(location.p, voice.reach, location.radial);
    voice.volume.gain.setTargetAtTime(voice.level * mix.level * (location.presence ?? 1), t, .09);
    voice.filter.frequency.setTargetAtTime(Math.min(voice.tone, mix.cutoff), t, .09);
    voice.pan.pan.setTargetAtTime(mix.pan * voice.width, t, .055);
    voice.source.playbackRate.setTargetAtTime(voice.rate * mix.pitch, t, .10);
  }

  function play(name, id, level, reach, { loop = false, tone = 16000, width = 1, rate = 1 } = {}) {
    const buffer = buffers.get(name), location = positions.get(id);
    if (!buffer || !location || (!loop && shots.size >= 10)) return;
    const source = ac.createBufferSource(), filter = ac.createBiquadFilter();
    const pan = ac.createStereoPanner(), volume = ac.createGain(), t = ac.currentTime;
    source.buffer = buffer; source.loop = loop;
    filter.type = 'lowpass'; filter.Q.value = .65;
    const mix = acoustics(location.p, reach, location.radial);
    filter.frequency.value = Math.min(tone, mix.cutoff);
    pan.pan.value = mix.pan * width; source.playbackRate.value = rate * mix.pitch;
    volume.gain.value = loop ? 0 : level * mix.level;
    source.connect(filter).connect(pan).connect(volume).connect(bus);
    const voice = { name, source, filter, pan, volume, id, level, reach, width, tone, rate };
    source.onended = () => {
      shots.delete(voice);
      source.disconnect(); filter.disconnect(); pan.disconnect(); volume.disconnect();
    };
    place(voice, location, t);
    source.start(t, loop ? Math.random() * buffer.duration : 0);
    if (!loop) shots.add(voice);
    return voice;
  }
  function release(voice, t) {
    if (voice.ending) return;
    voice.ending = true;
    voice.volume.gain.setTargetAtTime(0, t, .075);
    voice.source.stop(t + .42);
  }
  function clear() {
    if (!due) return;
    const t = ac.currentTime;
    bus.gain.setTargetAtTime(0, t, .04);
    for (const voice of beds.values()) release(voice, t);
    for (const voice of shots) release(voice, t);
    beds.clear(); positions.clear(); due = null; barkUntil = -1;
  }
  function update(scene, amount, moving) {
    if (!scene || amount <= .001) { clear(); return; }
    const t = ac.currentTime;
    if (t >= nextLoad) {
      if (buffers.size < clips.length) clips.forEach(load);
      nextLoad = t + 1;
    }
    const traffic = scene.activity?.vehicles ?? 1, footfall = scene.activity?.pedestrians ?? 1;
    const hornRate = .20 + traffic * .80, stepRate = .34 + footfall * .66;
    if (!due) due = { horn: t + between(.9, 2.3)/hornRate, rail: t + between(4, 9),
      siren: t + between(6, 14), step: t + .15 };
    bus.gain.setTargetAtTime(amount, t, .095);
    positions.clear();
    positions.set('avenue', { p: scene.avenue });
    positions.set('siren', { p: scene.siren });
    if (scene.subway) positions.set('subway', { p: scene.subway });
    if (scene.dog) positions.set('dog', { p: scene.dog });
    for (const car of scene.vehicles) positions.set('v' + car.id, moving ? car : { p: car.p, presence:car.presence });
    for (const person of scene.people) positions.set('p' + person.id, person);
    for (const group of scene.crowds) positions.set('c' + group.id, group);

    const wanted = new Set();
    function keep(name, id, level, reach, settings) {
      wanted.add(id);
      let voice = beds.get(id);
      if (voice && voice.name !== name) { release(voice, t); beds.delete(id); voice = null; }
      if (voice) { voice.level = level; place(voice, positions.get(id), t); }
      else {
        voice = play(name, id, level, reach, { ...settings, loop: true });
        if (voice) beds.set(id, voice);
      }
    }
    keep('city', 'avenue', .9 * (.43 + traffic*.57), 90, { width: .35 });
    for (const group of scene.crowds.slice(0, 2)) {
      keep('voices', 'c' + group.id, .64 * (.15 + .85*footfall), 15, { tone: 6200, rate: group.id > 0 ? 1.02 : .96 });
    }
    // Budget separately so a line of parked cars cannot drown out a passing cab or a bus.
    const counts = { diesel: 0, passing: 0, idle: 0 };
    for (const car of scene.vehicles) {
      const name = heavy.has(car.type) ? 'diesel' : car.moving ? 'passing' : 'idle';
      if (counts[name] >= (name === 'passing' ? 2 : 1)) continue;
      counts[name]++;
      const diesel = name === 'diesel';
      keep(name, 'v' + car.id, diesel ? .86 : .53, diesel ? 22 : 14, { rate: .94 + car.id % 11 * .012 });
    }
    for (const [id, voice] of beds) {
      if (!wanted.has(id)) { release(voice, t); beds.delete(id); }
    }
    for (const voice of shots) {
      if (voice.ending) continue;
      const location = positions.get(voice.id);
      if (location) place(voice, location, t);
      else release(voice, t);
    }

    if (t >= due.horn) {
      const car = pick(scene.vehicles.slice(0, 18));
      if (car) play(heavy.has(car.type) ? 'truckhorn' : pick(horns), 'v' + car.id, 1.10, 38, { rate: between(.95, 1.04) });
      due.horn = t + between(1.7, 4.9) / hornRate;
    }
    if (t >= due.step && scene.people.length && moving) {
      const person = scene.people[Math.random() < .78 ? 0 : Math.min(1, scene.people.length - 1)];
      lastStep = (lastStep + (Math.random() < .7 ? 1 : 2)) % steps.length;
      play(steps[lastStep], 'p' + person.id, .68, 3.8, { rate: between(.91, 1.09) });
      due.step = t + between(.36, .61) / stepRate;
    }
    if (t >= due.rail) {
      play('rail', 'subway', .86, 27, { tone: 850, rate: .91 });
      due.rail = t + between(20, 37) / (.54 + .46*footfall);
    }
    if (t >= due.siren) {
      play('siren', 'siren', .84, 68, { tone: 3900 });
      due.siren = t + between(23, 49) / (.62 + .38*traffic);
    }
    if (barkUntil >= t && play('bark', 'dog', 1.12, 16)) barkUntil = -1;
  }
  return { update, clear, bark() { barkUntil = ac.currentTime + .55; } };
}
