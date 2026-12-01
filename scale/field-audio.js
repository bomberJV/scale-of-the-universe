// Interactive sound design. The Earth has recorded surf and wind. The other
// scales use a musical interpretation of the things in the frame.
import { loadRecording } from './street-audio.js';

const TAU = Math.PI * 2;
const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));
const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const range = (x, a, b, c, d) => ease((x - a) / (b - a)) * (1 - ease((x - c) / (d - c)));
const between = (a, b) => a + Math.random() * (b - a);
const identity = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export function fieldLevels(width) {
  return {
    planck: range(width, -37.5, -36, -33.7, -32.7),
    unknown: range(width, -33.9, -32.7, -19.65, -18.35),
    quarks: range(width, -20.0, -18.45, -15.0, -13.68),
    nucleus: range(width, -15.14, -13.88, -12.60, -11.12),
    fizz: range(width, -12.1, -11.0, -7.8, -6.55),
    bubbles: range(width, -8.25, -7.0, -3.35, -2.63),
    bee: range(width, -2.85, -2.05, -.72, .02),
    roofs: range(width, 2.40, 3.12, 3.65, 4.45),
    wind: range(width, 2.61, 4.95, 7.48, 8.64),
    shore: range(width, 4.22, 5.65, 7.52, 8.54),
    orbit: range(width, 7.34, 8.50, 14.96, 17.16),
    stars: range(width, 14.3, 16.72, 21.72, 23.66),
    horizon: range(width, 20.26, 22.56, 28.4, 30.0),
    glints: range(width, 11.20, 12.47, 26.55, 29.0),
  };
}

// Directions use the globe's unturned NYC frame, east, down and away.
function oceanAt(lon, lat) {
  const radians = Math.PI / 180, here = 40.758 * radians;
  const delta = (lon + 73.9855) * radians, phi = lat * radians;
  const north = Math.sin(phi), forward = Math.cos(phi) * Math.cos(delta);
  return [Math.cos(phi) * Math.sin(delta), forward * Math.sin(here) - north * Math.cos(here),
    -north * Math.sin(here) - forward * Math.cos(here)];
}
const oceans = [oceanAt(-48, 37), oceanAt(-134, 16), oceanAt(72, -22)];

// The score's diffuse sources occupy directions around the listener even
// where the visible survey has no individually resolved stars.
const directions = Array.from({ length: 12 }, (_, i) => {
  const y = 1 - 2 * (i + .5) / 12, radius = Math.sqrt(1 - y * y), a = i * 2.39996;
  return [radius * Math.cos(a), y, radius * Math.sin(a)];
});
export function projectedSource(vector, view = identity) {
  return { pan: clamp(dot(view[0], vector), -1, 1), depth: clamp(.5 + .5 * dot(view[2], vector)) };
}

// Fixed pitches preserve the colour of each register while the listener
// scrubs. Each part swells independently across the three astronomical bands.
const voices = [
  // Hz       orbit     nearby stars    cosmic web    source
  [36.71,      0,          0,            .034,          1],
  [55,         .040,       .013,         .026,          8],
  [82.41,      .024,       .012,         .027,          5],
  [110,        .036,       .031,         .006,          3],
  [146.83,     .022,       .004,         .026,          9],
  [165,        .019,       .014,         .005,          0],
  [220,        .013,       .028,         .010,          4],
  [261.63,     0,          .021,         .009,          6],
  [329.63,     .006,       .018,         .008,         10],
  [392,        .003,       .014,         0,             2],
  [493.88,     0,          .009,         0,             7],
];
const notes = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2];
const planckPartials = [3, 4, 5, 6, 7, 9, 11, 13];
const pluckPartials = [8, 10, 12, 15, 16, 18];
const nuclearTones = [[41, .068, 3], [61.5, .050, 6], [82.28, .058, 9]];
const saw = cycles => 2 * (cycles - Math.floor(cycles + .5));
function sourceKey(id) {
  const name = String(id);
  let h = 5381;
  for (let i = 0; i < name.length; i++) h = Math.imul(h, 33) ^ name.charCodeAt(i);
  return h >>> 0;
}

function palette(ac) {
  const samples = new Map(), sr = 22050;
  function make(key) {
    const lengths = { wing: 256, bow: 256, reed: 256, sine: 256, triangle: 256,
      noise: sr * 2, thin: sr, quark: sr * 4, crack: sr * .027, glass: sr * 1.6,
      glint: sr * 1.6, fold: sr * 3.2, wet: sr * .25, fizz: sr * .105 };
    const b = ac.createBuffer(1, Math.ceil(lengths[key]), sr), data = b.getChannelData(0);
    let rustle = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / sr, p = TAU * i / data.length;
      if (key === 'sine' || key === 'triangle') {
        data[i] = key === 'sine' ? Math.sin(p) : 2 / Math.PI * Math.asin(Math.sin(p));
      } else if (key === 'quark') {
        // The original 58/87 Hz saws, 29 Hz pulse and 11 Hz tremolo. The carriers
        // complete whole cycles in four seconds. Keep tremolo at audio rate even at low frame rates.
        const pulse = Math.tanh(4 * Math.sin(TAU * 29 * t));
        data[i] = (.41 * saw(58*t) + .38 * saw(87.25*t + .21) + .21 * pulse)
          * (.70 + .30 * Math.sin(TAU * 11 * t));
      } else if (key === 'crack' || key === 'thin') {
        const next = between(-1, 1);
        const high = .55 * (next - rustle); rustle = next;
        data[i] = key === 'thin' ? high : high * Math.min(1, t * 1350) * Math.exp(-t * 255);
      } else if (key === 'glass') {
        const phase = TAU * 880 * t;
        const env = (1 - Math.exp(-t * 320)) * Math.exp(-4.5 * t);
        data[i] = env * (.83 * Math.sin(phase) - .09 * Math.sin(3 * phase) + .035 * Math.sin(5 * phase));
      } else if (key === 'wing') {
        // Two slightly different wing strokes per period. The second harmonic
        // is strongest, giving the bee its familiar low, rounded 170 Hz buzz.
        data[i] = .12 * Math.sin(p) + .58 * Math.sin(2*p) + .18 * Math.sin(4*p + .5)
          + .10 * Math.sin(6*p + .8) + .07 * Math.sin(8*p + 1.6) + .035 * Math.sin(10*p);
      } else if (key === 'bow' || key === 'reed') {
        data[i] = .78 * Math.sin(p) + .14 * Math.sin(2*p + .22)
          + (key === 'bow' ? .15 : .064) * Math.sin(3*p + .7) + .035 * Math.sin(5*p + .3);
      } else if (key === 'noise') {
        rustle = .58 * rustle + .42 * between(-1, 1);
        data[i] = rustle;
      } else if (key === 'wet' || key === 'fizz') {
        // A rising, damped cavity resonance with a brief splash at the attack.
        const wet = key === 'wet', base = wet ? 265 : 690, sweep = wet ? 21 : 36;
        const phase = TAU * base * (1.85*t - .85 * (1 - Math.exp(-sweep*t)) / sweep);
        const env = (1 - Math.exp(-t * (wet ? 270 : 810))) * Math.exp(-t * (wet ? 25 : 58));
        data[i] = env * (.91 * Math.sin(phase) + .16 * Math.sin(phase*1.98) * Math.exp(-55*t))
          + between(-1, 1) * Math.exp(-t*280) * .022;
      } else if (key === 'glint') {
        const phase = TAU * 1250 * t;
        const attack = 1 - Math.exp(-120*t);
        data[i] = attack * (.78 * Math.sin(phase) * Math.exp(-3.7*t)
          + .18 * Math.sin(2.014*phase + .2) * Math.exp(-7.8*t)
          + .13 * Math.sin(.5*phase) * Math.exp(-3.1*t) + .06 * Math.sin(3.07*phase) * Math.exp(-11*t));
      } else {
        // A long, soft resonant swell underneath the bright star attacks.
        const phase = TAU * 195.998 * (t + .014 * Math.sin(t*1.8));
        const env = Math.sin(Math.PI * i / (data.length - 1)) ** 2;
        data[i] = env * (.57 * Math.sin(phase) + .22 * Math.sin(phase * 1.501)
          + .13 * Math.sin(phase * 2.006) + .08 * Math.sin(phase * 3.00))
          * (.80 + .20 * Math.sin(1.7*t));
      }
    }
    return b;
  }
  return key => {
    if (!samples.has(key)) samples.set(key, make(key));
    return samples.get(key);
  };
}

export function fieldAudio(ac, destination) {
  const sample = palette(ac), beds = new Map(), shots = new Set(), recordings = new Map(), retry = new Map();
  const gates = {};
  for (const name of ['water', 'sky', 'quarks', 'planck']) {
    gates[name] = ac.createGain(); gates[name].gain.value = 0; gates[name].connect(destination);
  }
  // Two low, decaying reflections spread a glint's tail across the sky while
  // leaving its first attack at the position of the star that produced it.
  const skyRoom = ac.createGain(); skyRoom.connect(gates.sky);
  for (const [time, side, level] of [[.16, -.68, .14], [.36, .74, .085]]) {
    const d = ac.createDelay(.4), lp = ac.createBiquadFilter(), pan = ac.createStereoPanner(), wet = ac.createGain();
    d.delayTime.value = time; lp.type = 'lowpass'; lp.frequency.value = 2150; pan.pan.value = side; wet.gain.value = level;
    skyRoom.connect(d).connect(lp).connect(pan).connect(wet).connect(gates.sky);
  }
  let bubbleAt = null, glintAt = null, swellAt = null, crackAt = null, pluckAt = null;
  function recording(name) {
    if (!recordings.has(name) && ac.currentTime >= (retry.get(name) || 0)) {
      recordings.set(name, null);
      loadRecording(ac, name, true).then(buffer => recordings.set(name, buffer)).catch(() => {
        recordings.delete(name); retry.set(name, ac.currentTime + 18);
      });
    }
    return recordings.get(name);
  }
  function start(buffer, settings, out, loop) {
    const source = ac.createBufferSource(), filter = ac.createBiquadFilter(), pan = ac.createStereoPanner(), amp = ac.createGain();
    source.buffer = buffer; source.loop = loop; source.playbackRate.value = settings.rate;
    filter.type = settings.type || 'lowpass'; filter.Q.value = settings.q ?? .66;
    filter.frequency.value = settings.cutoff; pan.pan.value = settings.pan; amp.gain.value = loop ? 0 : settings.level;
    source.connect(filter).connect(pan).connect(amp).connect(out);
    const v = { source, filter, pan, amp };
    source.onended = () => { shots.delete(v); source.disconnect(); filter.disconnect(); pan.disconnect(); amp.disconnect(); };
    source.start(ac.currentTime, loop ? Math.random() * buffer.duration : 0);
    return v;
  }
  function place(v, pan, depth, level, cutoff, t, lag = .09) {
    v.pan.pan.setTargetAtTime(clamp(pan, -1, 1), t, lag);
    v.amp.gain.setTargetAtTime(level * (1 - .58*depth), t, lag);
    v.filter.frequency.setTargetAtTime(cutoff * (1 - .59*depth), t, lag);
  }
  function release(v, lag = .045) {
    if (v.ending) return;
    v.ending = true;
    v.amp.gain.setTargetAtTime(0, ac.currentTime, lag);
    v.source.stop(ac.currentTime + lag * 6);
  }
  function keep(id, buffer, settings, t, wanted) {
    if (!buffer || settings.level < .0002) return;
    wanted.add(id);
    let v = beds.get(id);
    if (!v) { v = start(buffer, settings, destination, true); beds.set(id, v); }
    const lag = settings.lag ?? (id === 'bee' ? .042 : .16);
    place(v, settings.pan, settings.depth || 0, settings.level, settings.cutoff, t, lag);
    v.source.playbackRate.setTargetAtTime(settings.rate, t, lag);
  }
  function fallback(i, field) {
    const p = projectedSource(directions[i], field.view);
    return { ...p, level: .86, direction: i, id: 'field' + i };
  }
  function chooseStar(field) {
    const stars = field.stars || [];
    if (!stars.length) return fallback(Math.floor(Math.random() * directions.length), field);
    // Weight by visibility without always selecting the single brightest star.
    let best = null, score = -1;
    for (const star of stars) {
      const weight = (.14 + .86 * star.level) * Math.random();
      if (weight > score) { score = weight; best = star; }
    }
    return best;
  }
  function shot(key, emitter, rate, level, cutoff, bus, track) {
    if (shots.size >= 22) return;
    const v = start(sample(key), { rate, level: level * (1 - .58*emitter.depth),
      cutoff: cutoff * (1 - .59*emitter.depth), pan: emitter.pan }, bus, false);
    Object.assign(v, { track, emitter, level, cutoff }); shots.add(v);
  }
  function subatomic(mix, field, t, wanted) {
    gates.quarks.gain.setTargetAtTime(mix.quarks, t, .07);
    gates.planck.gain.setTargetAtTime(mix.planck, t, .10);
    if (mix.nucleus > .001) {
      const throb = .74 + .26 * Math.sin(TAU * 1.3 * t);
      nuclearTones.forEach(([hz, level, direction], i) => {
        const p = projectedSource(directions[direction], field.view);
        keep('nucleon' + i, sample(i === 2 ? 'triangle' : 'sine'), { pan: p.pan * .34, depth: p.depth * .23,
          level: mix.nucleus * throb * level, cutoff: 1150, rate: hz * 256 / 22050, lag: .035 }, t, wanted);
      });
    }
    if (mix.quarks > .001) {
      const particles = field.particles || [];
      const centre = { pan: 0, depth: .16, level: 1 };
      // As the camera approaches one quark the other two leave the frame.
      const lead = particles.find(p => p.id === 0) || particles[0] || centre;
      keep('quarkField', sample('quark'), { pan: lead.pan * .65, depth: lead.depth,
        level: mix.quarks * .25, cutoff: 430 + 110 * Math.sin(TAU * .3*t),
        rate: 1, type: 'bandpass', q: 1.75 }, t, wanted);
      if (mix.quarks < .04) crackAt = null;
      else if (crackAt === null) crackAt = t + between(.10, .29);
      else if (t >= crackAt) {
        const p = particles[Math.floor(Math.random() * particles.length)] || centre;
        shot('crack', p, between(.80, 1.29), .14 * p.level, between(3550, 6100), gates.quarks, 'quark');
        crackAt = t + between(.08, .245) / Math.max(.18, mix.quarks);
      }
    } else crackAt = null;
    if (mix.unknown > .001) {
      const p = projectedSource(directions[1], field.view);
      keep('unmeasured', sample('thin'), { pan: .18 * p.pan, level: .016 * mix.unknown,
        cutoff: 5900, type: 'highpass', rate: 1 }, t, wanted);
    }
    if (mix.planck > .001) {
      planckPartials.forEach((partial, i) => {
        const p = projectedSource(directions[i], field.view);
        const swell = .57 + .43 * Math.sin(TAU * (.05 + i*.023) * t + i * 2.4);
        const hz = 110 * partial * 2 ** (((i % 3) - 1) * 4 / 1200);
        keep('partial' + i, sample('sine'), { pan: .80*p.pan, depth: .4*p.depth,
          level: .027 * mix.planck * swell, cutoff: 4100, rate: hz * 256 / 22050 }, t, wanted);
      });
      if (pluckAt === null) pluckAt = t + between(.24, .6);
      if (t >= pluckAt) {
        const p = fallback(Math.floor(Math.random() * directions.length), field);
        const partial = pluckPartials[Math.floor(Math.random() * pluckPartials.length)];
        shot('glass', p, partial / 8, .065, 5000, gates.planck, 'planck');
        pluckAt = t + between(.57, 1.48) / Math.max(.25, mix.planck);
      }
    } else pluckAt = null;
  }
  function update(width, field = {}) {
    const t = ac.currentTime, mix = fieldLevels(width), wanted = new Set();
    const water = Math.max(mix.bubbles, mix.fizz), sky = Math.max(mix.orbit, mix.stars, mix.horizon);
    gates.water.gain.setTargetAtTime(water, t, .105); gates.sky.gain.setTargetAtTime(sky, t, .15);
    subatomic(mix, field, t, wanted);

    if (mix.bee > .001) {
      // If the renderer supplied the field, an absent bee is out of view.
      const bee = 'bee' in field ? field.bee : fallback(2, field);
      if (bee && bee.level > .001) {
        const hz = 84.5 + 2.6*Math.sin(t*3.73) + 1.4*Math.sin(t*TAU*5.1) + .8*Math.sin(t*12.0);
        const level = .158 * mix.bee * bee.level * (.90 + .10 * Math.sin(t * 5.47));
        keep('bee', sample('wing'), { pan: bee.pan, depth: bee.depth, level, cutoff: 1120, rate: hz * 256 / 22050 }, t, wanted);
        keep('wings', sample('noise'), { pan: bee.pan, depth: bee.depth, level: level * .28,
          cutoff: 810 + 90*Math.sin(t*17), rate: 1, type: 'bandpass', q: 1.35 }, t, wanted);
      }
    }
    if (mix.roofs > .001) {
      // Above individual car horns the traffic blends into a distant rumble.
      // Keep it under the rooftop wind while the field recording loads.
      keep('rooftops', sample('noise'), { pan: -.14, rate: .81, level: .13 * mix.roofs,
        cutoff: 365 + 85*Math.sin(.23*t), type: 'lowpass' }, t, wanted);
    }
    if (mix.wind > .001) {
      const wind = recording('wind'), p = projectedSource(directions[3], field.view);
      keep('wind', wind, { pan: .27*p.pan + .13*Math.sin(.21*t), depth: 0, rate: .98,
        level: .49 * mix.wind, cutoff: 5300 - 1700*ease((width-6.4)/1.8) }, t, wanted);
    }
    if (mix.shore > .001) {
      const shore = recording('shore');
      for (let i = 0; i < oceans.length; i++) {
        const p = projectedSource(oceans[i], field.view);
        keep('shore'+i, shore, { pan: .84*p.pan, depth: p.depth, rate: [.96, 1.015, .89][i],
          level: .49 * mix.shore * (.10 + .90*(1-p.depth)**2), cutoff: 4900 - 1700*ease((width-6.3)/1.9) }, t, wanted);
      }
    }
    if (sky > .001) {
      for (let i = 0; i < voices.length; i++) {
        const [hz, orbital, stars, far, dir] = voices[i], p = projectedSource(directions[dir], field.view);
        const swell = .48 + .52 * (.5 + .5 * Math.sin(t*(.105 + .012*i) + 1.91*i + .82*Math.sin(t*.063 + i)));
        const level = swell * (mix.orbit*orbital + mix.stars*stars + mix.horizon*far);
        keep('part'+i, sample(i%3 === 0 ? 'bow' : 'reed'), { pan: p.pan*.78, depth: .4*p.depth,
          level, cutoff: 560 + 1500*swell + 180*mix.stars, rate: hz * 256 / 22050 }, t, wanted);
      }
      for (let i = 0; i < 2; i++) {
        const p = projectedSource(directions[3+i*6], field.view);
        const breath = .55 + .45 * Math.sin(t*(.19+i*.048)+i*2.4);
        keep('air'+i, sample('noise'), { pan: .85*p.pan, depth: .4*p.depth, rate: .84+i*.23,
          level: (.058*mix.orbit + .036*mix.stars + .050*mix.horizon) * (.55 + .45*breath),
          cutoff: 450+390*breath+1600*mix.orbit+580*mix.stars, type: 'bandpass', q: .88 }, t, wanted);
      }
    }
    for (const [id, v] of beds) if (!wanted.has(id)) { release(v, .07); beds.delete(id); }

    // These clocks run while a region is audible, including when the camera
    // is parked. Navigation never fires or queues an event of its own.
    if (water > .045) {
      if (bubbleAt === null) bubbleAt = t + between(.10, .32);
      if (t >= bubbleAt) {
        const small = Math.random() * (mix.fizz + mix.bubbles) < mix.fizz;
        const emitter = fallback(Math.floor(Math.random()*directions.length), field);
        shot(small ? 'fizz' : 'wet', emitter, between(.66, 1.6), small ? .115 : .18,
          small ? 5900 : 3400, gates.water, 'bubble');
        bubbleAt = t + (small ? between(.07, .23) : between(.17, .63)) / Math.max(.25, water);
      }
    } else bubbleAt = null;

    if (mix.glints > .08) {
      if (glintAt === null) glintAt = t + between(.3, .8);
      if (t >= glintAt) {
        const emitter = chooseStar(field), pitch = notes[sourceKey(emitter.id) % notes.length];
        const rate = pitch * between(.981, 1.019) * (1 - .18*mix.horizon);
        shot('glint', emitter, rate, (.095 + .043*mix.stars) * (.45+.55*emitter.level) * mix.glints, 7200, skyRoom, 'star');
        glintAt = t + between(.52, 1.53) / (.44 + .67*mix.stars + .16*mix.horizon);
      }
    } else glintAt = null;
    if (sky > .06) {
      if (swellAt === null) swellAt = t + between(.5, 1.5);
      if (t >= swellAt) {
        const emitter = chooseStar(field), degree = notes[sourceKey(emitter.id) % notes.length];
        shot('fold', emitter, (.54 + .48*mix.orbit + .23*mix.stars)*degree, .075*sky, 3200, skyRoom, 'star');
        swellAt = t + between(2.9, 6.3);
      }
    } else swellAt = null;

    for (const v of shots) {
      if (v.ending) continue;
      if (v.track === 'quark') continue; // a crack decays before the next mixer tick
      if (v.track === 'planck') {
        if (mix.planck < .015) release(v);
        else {
          const p = fallback(v.emitter.direction, field);
          place(v, p.pan, p.depth, v.level, v.cutoff, t);
        }
        continue;
      }
      const b = v.track === 'bubble';
      if ((b ? water : sky) < .015) { release(v); continue; }
      const source = v.emitter.direction !== undefined ? fallback(v.emitter.direction, field)
        : (field.stars || []).find(p => p.id === v.emitter.id);
      if (source) place(v, source.pan, source.depth, v.level * (b ? 1 : .55+.45*source.level), v.cutoff, t);
      else release(v, .12);
    }
  }
  function clear() {
    bubbleAt = glintAt = swellAt = crackAt = pluckAt = null;
    for (const v of beds.values()) release(v);
    for (const v of shots) release(v);
    beds.clear();
    for (const gate of Object.values(gates)) gate.gain.setTargetAtTime(0, ac.currentTime, .02);
  }
  return { update, clear };
}
