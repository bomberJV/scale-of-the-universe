// The model of the Milky Way (home/galaxy.js) and the stars round the Sun. Close in, the Sun's
// neighborhood is left to the cataloged stars; from far out it must be part of the disc like
// any other (Brandon, 2026-11-25: "the part of the galaxy we zoom out of seems like a random
// block just inserted into the galaxy, not part of a spiral").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
vm.runInThisContext(fs.readFileSync(path.join(root, 'home/galaxy.js'), 'utf8'), { filename: 'galaxy.js' });
const m = vm.runInThisContext('milkyWay');
const journey = fs.readFileSync(path.join(root, 'home/journey.js'), 'utf8');
const model = fs.readFileSync(path.join(root, 'home/galaxy.js'), 'utf8');
const far = (i) => Math.hypot(m.X[i], m.Y[i], m.Z[i]);
// How many of the model's dots within `reach` light-years of the Sun are drawn when the gap is `gap`.
const drawn = (reach, gap) => { let n = 0; for (let i = 0; i < m.count; i++) if (far(i) < reach && m.near[i] > gap) n++; return n; };

test('close in, no model dot stands among the nearest cataloged stars', () => {
  assert.equal(m.near.length, m.count);
  assert.equal(drawn(2500, 1), 0);
});

test('from far out there is no gap round the Sun: the disc there is as full as beside it', () => {
  // The same area of disc at the Sun's distance from the center, a quarter turn round it.
  let beside = 0;
  for (let i = 0; i < m.count; i++) if (Math.hypot(m.X[i] - m.sunToCentre, m.Y[i] - m.sunToCentre) < 4500) beside++;
  const here = drawn(4500, 0);
  assert.ok(here > 150, `only ${here} dots within 4,500 light-years of the Sun`);
  assert.ok(here > .4 * beside && here < 2.5 * beside, `${here} round the Sun against ${beside} beside it`);
  // More dots come in the wider the frame, the nearest last.
  assert.ok(drawn(6500, 1) < drawn(6500, .5) && drawn(6500, .5) < drawn(6500, 0));
  assert.ok(drawn(2500, .5) < .5 * drawn(2500, 0));
});

test('both ways of drawing the disc close the gap, and the stars settle into dots', () => {
  assert.match(journey, /attribute float n;/);                       // the graphics card's dots
  assert.match(journey, /uniform1f\(where\.gap,gap\)/);
  assert.match(journey, /if\(near<=gap\)continue/);                  // the dots drawn one by one
  assert.match(journey, /const settled=/);
  // The brightness limit keeps rising past the catalog's own table.
  assert.match(journey, /limits=\[\.\.\.starCatalog\.limits,/);
});

// The arms. Brandon, 2026-11-29, after three rounds of arm-by-arm fits and added pieces: "u need
// to like rework it from scratch it should look basically symmetrical its been a mess every
// time". The model is now one logarithmic spiral turned a quarter turn four times. The Sun's own
// small arm is not drawn: "If the sun doesnt need to be in an arm, dont put it in an arm".
const rad = Math.PI / 180, kpc = m.kpc;
// A place in the model as [kpc from the centre, degrees round from the Sun's line].
const polar = (at) => [Math.hypot(m.sunToCentre - at[0], at[1]) / kpc, Math.atan2(at[1], m.sunToCentre - at[0]) / rad];
const off = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) / kpc;
const line = (name) => m.lanes.filter((lane) => lane.of === name).flatMap((lane) => lane.at);
const main = ['Norma arm', 'Scutum–Centaurus arm', 'Sagittarius arm', 'Perseus arm'];
const nearest = (point, name) => Math.min(...line(name).map((at) => off(point, at)));
// A point turned about the centre, in the direction of rotation.
const turned = (at, degrees) => { const [R, a] = polar(at), b = (a + degrees) * rad; return [m.sunToCentre - R * kpc * Math.cos(b), R * kpc * Math.sin(b)]; };

test('the four arms are one spiral, a quarter turn apart', () => {
  assert.deepEqual([...new Set(m.lanes.map((lane) => lane.of))], main);
  assert.deepEqual(m.labels.map((label) => label.name), main);
  for (let i = 0; i < 4; i++) {
    const next = main[(i + 1) % 4];
    let checked = 0;
    for (const at of line(main[i])) {
      const R = polar(at)[0];
      if (R < 4.5 || R > 13) continue;
      checked++;
      assert.ok(nearest(turned(at, 90), next) < .1, `${main[i]} at ${R.toFixed(1)} kpc, turned a quarter turn, is ${nearest(turned(at, 90), next).toFixed(2)} kpc off the ${next}`);
    }
    assert.ok(checked > 100, `${main[i]}: ${checked} points`);
  }
  // Each arm is a logarithmic spiral of the one pitch, about 13°.
  assert.ok(m.pitch > 12.5 && m.pitch < 14.2, `pitch ${m.pitch}°`);
  for (const name of main) {
    const points = line(name).map(polar).filter(([R]) => R > 4.5 && R < 13);
    for (let i = 40; i < points.length; i += 40) {
      let turn = points[i - 40][1] - points[i][1];
      turn -= 360 * Math.round(turn / 360);
      const pitch = Math.atan(Math.log(points[i][0] / points[i - 40][0]) / (turn * rad)) / rad;
      assert.ok(Math.abs(pitch - m.pitch) < .2, `${name}: pitch ${pitch.toFixed(2)}° at ${points[i][0].toFixed(1)} kpc`);
    }
  }
});

test('the dots are as symmetrical as the lines', () => {
  // Arm dots counted in four quarters of the disc: no quarter is far from the mean.
  const quarters = [0, 0, 0, 0];
  for (let i = 0; i < m.count; i++) {
    if (m.kind[i] > 1) continue;
    const [R, a] = polar([m.X[i], m.Y[i]]);
    if (R > 4 && R < 14) quarters[Math.floor(((a + 360) % 360) / 90)]++;
  }
  const mean = quarters.reduce((sum, n) => sum + n, 0) / 4;
  for (const n of quarters) assert.ok(Math.abs(n - mean) < .06 * mean, quarters.join(' '));
});

test('the arms pass the Sun where they have been measured', () => {
  // Reid et al. 2019, Table 2, on the line from the centre through the Sun: Sagittarius 6.87 kpc
  // from the centre, Perseus 10.07. The Sun is 8.15 from it.
  const onSunsLine = (name) => line(name).map(polar).filter(([, a]) => Math.abs(a) < .3).map(([R]) => R);
  assert.ok(onSunsLine('Sagittarius arm').some((R) => Math.abs(R - 6.87) < .05), String(onSunsLine('Sagittarius arm')));
  assert.ok(onSunsLine('Perseus arm').some((R) => Math.abs(R - 10.07) < .05), String(onSunsLine('Perseus arm')));
});

test('nothing branches: the Sun sits between two arms and has no arm of its own', () => {
  // Brandon, 2026-11-29: "do you not see how every other arm has no branches, yet the arm the
  // solar system is on inexplicably branches off another arm for no reason?" and "If the sun
  // doesnt need to be in an arm, dont put it in an arm". The Local arm is real but small; it
  // is not drawn. No loose piece, spur, bridge or fifth arm.
  assert.equal(m.lanes.some((lane) => lane.round), false);
  assert.equal(m.local, undefined);
  assert.equal(m.spur, undefined);
  // The Sun is in the gap: over a kiloparsec from the nearest arm's centre line, with the
  // Sagittarius arm inside it and the Perseus arm outside.
  const sun = [0, 0];
  assert.ok(nearest(sun, 'Sagittarius arm') > 1.1 && nearest(sun, 'Sagittarius arm') < 1.4, `${nearest(sun, 'Sagittarius arm')} kpc`);
  assert.ok(nearest(sun, 'Perseus arm') > 1.7 && nearest(sun, 'Perseus arm') < 2, `${nearest(sun, 'Perseus arm')} kpc`);
  // Every arm dot belongs to one of the four spirals: the dots between the arms are only the
  // wide scatter each arm has, the same in the Sun's gap as in the gap a half turn away.
  const between = (centre) => { let n = 0; for (let i = 0; i < m.count; i++) if (m.kind[i] < 2 && Math.hypot(m.X[i] - centre[0], m.Y[i] - centre[1]) < .6 * kpc) n++; return n; };
  const here = between(sun), opposite = between(turned(sun, 180)), quarter = between(turned(sun, 90));
  assert.ok(here < 1.6 * Math.max(opposite, quarter) + 6, `${here} arm dots by the Sun, ${quarter} and ${opposite} in the same gap elsewhere`);
  // And the middle of the gap is much emptier than an arm.
  const onArm = between(line('Perseus arm').find((at) => Math.abs(polar(at)[1]) < .3 && Math.abs(polar(at)[0] - 10.07) < .1));
  assert.ok(here < .45 * onArm, `${here} by the Sun, ${onArm} on the Perseus arm`);
});

test('no arm ends in the open disc', () => {
  // Brandon, 2026-11-29: "now it just ends in the middle of the galaxy". Every arm's light must
  // end by the bar, at the disc's edge, or inside another arm's light.
  for (const name of main) {
    const at = line(name);
    for (const end of [at[0], at[at.length - 1]]) {
      const R = polar(end)[0];
      const other = Math.min(...main.filter((arm) => arm !== name).map((arm) => nearest(end, arm)));
      assert.ok(R < 4 || R > 14 || other < .9, `${name} ends ${R.toFixed(1)} kpc from the centre, ${other.toFixed(2)} kpc from any other arm`);
    }
  }
  // No run of light has a strength a canvas would refuse (a negative one once drew a solid block).
  for (const lane of m.lanes) assert.ok(lane.strength > 0 && lane.strength <= 1, `${lane.of}: ${lane.strength}`);
});

test('the notes say the arms are drawn as a model', async () => {
  const { NOTES } = await import('../scale/notes.js');
  const galaxy = NOTES['milky way'].body.join(' ');
  assert.match(galaxy, /one regular spiral/);
  assert.match(galaxy, /real arms are less even/);
  assert.match(galaxy, /The Sun sits between the Sagittarius and Perseus arms/);
  const local = NOTES['local arm'];
  assert.equal(local.kind, 'Measured, not drawn');
  assert.match(local.body.join(' '), /It is not drawn here/);
});

test('the galaxy is drawn star by star: hundreds of thousands of small points', () => {
  // Brandon, 2026-11-29: "Can we make it so we actually have tons of stars instead of bright
  // groups that represent multiple". Before, 43,000 dots most of a pixel across.
  assert.ok(m.count > 500000 && m.count < 800000, `${m.count} stars`);
  assert.equal(m.X.length, m.count);
  assert.equal(m.near.length, m.count);
  // Most are a fraction of a pixel; few are large; the bright knots are as many as before.
  let small = 0, large = 0, knots = 0;
  for (let i = 0; i < m.count; i++) {
    if (m.kind[i] === 1) { knots++; continue; }
    if (m.size[i] < .5) small++;
    if (m.size[i] > 1) large++;
  }
  assert.ok(small > .7 * m.count, `${small} of ${m.count} under half a pixel`);
  assert.ok(large < .05 * m.count, `${large} over a pixel`);
  assert.ok(knots > 200 && knots < 500, `${knots} knots`);
  // The first `few` are a fair sample of the whole, with every knot, for the drawing that
  // cannot manage them all.
  assert.ok(m.few >= 30000 && m.few <= 60000 && m.few < m.count);
  const share = (to) => { const kinds = [0, 0, 0, 0]; for (let i = 0; i < to; i++) kinds[m.kind[i]]++; return kinds; };
  const all = share(m.count), first = share(m.few);
  assert.equal(first[1], all[1]);
  for (const k of [0, 2, 3]) {
    const expected = all[k] / (m.count - all[1]) * (m.few - all[1]);
    assert.ok(Math.abs(first[k] - expected) < .05 * expected, `kind ${k}: ${first[k]} in the sample, ${Math.round(expected)} expected`);
  }
  let near = 0, far = 0;
  for (let i = 0; i < m.few; i++) (Math.hypot(m.sunToCentre - m.X[i], m.Y[i]) < 8.15 * m.kpc ? near++ : far++);
  let nearAll = 0;
  for (let i = 0; i < m.count; i++) if (Math.hypot(m.sunToCentre - m.X[i], m.Y[i]) < 8.15 * m.kpc) nearAll++;
  assert.ok(Math.abs(near / m.few - nearAll / m.count) < .02, 'the sample is spread as the whole is');
  // Without a graphics card only the sample is drawn, each star larger so the light is the same.
  assert.match(journey, /const few=Math\.min\(m\.few,plain\.shown\|\|m\.few\),larger=Math\.sqrt\(m\.count\/few\),from=performance\.now\(\);/);
  assert.match(journey, /for\(let i=0;i<few;i\+\+\)\{/);
  assert.match(journey, /\(m\.kind\[i\]===1\?m\.size\[i\]:Math\.min\(1\.9,m\.size\[i\]\*larger\)\)\*grain/);
  // A cataloged star settles to a pixel on a 3× screen, the model's star size, not to the old dot's.
  assert.match(journey, /Math\.min\(size,1\/3\)/);
});

test('making the stars does not hold up the page', () => {
  // The stars are made in steps: nothing is made when the file loads, and asking for them
  // makes whatever is left.
  const source = fs.readFileSync(path.join(root, 'home/galaxy.js'), 'utf8');
  const fresh = vm.runInNewContext(`${source};milkyWay`);
  assert.equal(fresh.ready, false);
  assert.ok(fresh.lanes.length > 100 && fresh.labels.length === 4);
  assert.equal(fresh.ready, false);
  assert.ok(fresh.count > 500000);
  assert.equal(fresh.ready, true);
  assert.match(source, /function\* make\(\)\{/);
  assert.match(source, /setTimeout\(tick,400\)/);
});

test('each device draws as many stars as it can, found by timing it', () => {
  // Brandon, 2026-11-29: "Is there a way we can detect new vs old phones as the iPhone 18 pro
  // would probably perform better than my laptop" and "i want it to work on old laptops and
  // phones, something someone old and stingy would have, but i want it to take advantage of
  // high processing and graphical power". A website cannot tell which phone it is on, so the
  // device's own drawing is timed.
  assert.match(journey, /const budget=10,pixel=new Uint8Array\(4\),sets=\[\];/);
  assert.match(journey, /gl\.readPixels\(0,0,1,1,gl\.RGBA,gl\.UNSIGNED_BYTE,pixel\);samples\.push\(performance\.now\(\)-from\);/);
  assert.match(journey, /if\(cost>budget&&have>1\)\{retire\(sets\.pop\(\)\);growing=false;/);
  assert.match(journey, /else if\(cost>budget&&drawn>least\)drawn=Math\.max\(least,Math\.floor\(drawn\*budget\/cost\)\);/);
  // More sets only where the screen has the pixels to show them: its density squared.
  assert.match(journey, /const sharp=Math\.hypot\(t\.a,t\.b\);/);
  assert.match(journey, /if\(growing&&drawn===count&&have-1<Math\.min\(most,Math\.floor\(sharp\*sharp\)-1\)&&cost\*\(have\+1\)\/have<=\.8\*budget\)milkyWay\.more\(wake\);/);
  assert.match(journey, /gl\.uniform1f\(where\.larger,Math\.sqrt\(count\/total\)\);/);
  assert.match(journey, /min\(s\*larger,max\(s,1\.9\)\)/);
  // The rule itself, played out for a device whose draw of the first set costs so many
  // milliseconds: how many stars it ends up drawing.
  const settle = (perSet, most = 3, count = m.count, few = m.few, budget = 10) => {
    let drawn = count, sets = 1, growing = true;
    for (let round = 0; round < 40; round++) {
      const cost = perSet * (drawn / count + sets - 1);
      if (cost > budget && sets > 1) { sets--; growing = false; break; }
      if (cost > budget && drawn > few) { drawn = Math.max(few, Math.floor(drawn * budget / cost)); continue; }
      if (growing && drawn === count && sets - 1 < most && cost * (sets + 1) / sets <= .8 * budget) { sets++; continue; }
      break;
    }
    return drawn + (sets - 1) * count;
  };
  assert.equal(settle(9), m.count);                       // his laptop's built-in graphics: all of the first set
  assert.ok(Math.abs(settle(20) - m.count / 2) < 2);      // half as fast: half the stars
  assert.equal(settle(400), m.few);                       // very slow: the sample
  assert.equal(settle(3.5), 2 * m.count);                 // room for one more set
  assert.equal(settle(1), 4 * m.count);                   // a fast card and a dense screen: all four sets, 2.4 million
  assert.equal(settle(1, 2), 3 * m.count);                // the same card in a phone: three
  assert.equal(settle(1, 0), m.count);                    // little memory, or a plain monitor: no extras
  // Extra sets come from the model, in the background, with no bright knots of their own.
  assert.equal(typeof m.more, 'function');
  assert.deepEqual([...m.extras], []);
  assert.match(model, /if\(set\.kind\[i\]===1\)\{set\.kind\[i\]=0;set\.size\[i\]=star\(\)\}/);
  // Without a graphics card the drawing is timed too, and draws fewer if it is slow.
  assert.match(journey, /if\(plain\.cost>14&&few>8000\)\{if\(\+\+plain\.slow>1\)\{plain\.shown=Math\.max\(8000,Math\.floor\(few\*12\/plain\.cost\)\);plain\.slow=0\}\}else plain\.slow=0;/);
  // Stars not made yet are not waited for.
  assert.match(journey, /if\(!m\.ready\)wake\(\);\n\s+else if\(discDots\.draw\(/);
  // The readout for testing is only drawn when the address asks for it.
  assert.match(journey, /\/stars\/\.test\(location\.hash\)/);
});

test('the arms are as broad as arms are in visible light, with a narrow line of young stars', () => {
  // Brandon, 2026-11-29: "maybe they can be broader (if you think that would be accurate)". The
  // young stars keep to the masers' width (Reid et al. 2019); the rest spread to the width arms
  // have in visible light in galaxies like ours (Savchenko et al. 2020, with the Milky Way's
  // optical radius of 13.4 kpc), nearly twice as wide at the Sun's radius.
  const at = (R) => m.lanes.reduce((best, lane) => { const r = polar(lane.at[12] || lane.at[0])[0]; return Math.abs(r - R) < Math.abs(polar(best.at[12] || best.at[0])[0] - R) ? lane : best; });
  const sun = at(8.15), r = polar(sun.at[12] || sun.at[0])[0];
  assert.ok(Math.abs(sun.width / kpc - (.336 + .036 * (r - 8.15))) < .01, `young line ${sun.width / kpc} kpc at ${r} kpc`);
  assert.ok(Math.abs(sun.broad / kpc - (.239 * r - .268) / (2 * Math.SQRT2)) < .01, `broad ${sun.broad / kpc} kpc at ${r} kpc`);
  assert.ok(sun.broad > 1.6 * sun.width && sun.broad < 2 * sun.width);
  for (const lane of m.lanes) assert.ok(lane.broad >= lane.width, `${lane.of}: ${lane.broad} < ${lane.width}`);
  // The light along them is bright and broad, the strongest along the young line.
  assert.match(journey, /const broad=\[\[4\.6,/);
  assert.match(journey, /(?:g|ctx)\.lineWidth=lane\.broad\*wide/);
  assert.match(journey, /g\.globalAlpha=Math\.min\(1,haze\/hazeFull\)/);
});

test('the stars round the Sun stay until they are a pixel on a sharp screen, then blend in', () => {
  // Brandon, 2026-11-29: "i want them to stay even longer until they are pixels on the highest
  // quality screens then they can blend in". They keep their own look until the half-frame is
  // 14,000 light-years and close down to a third of a CSS pixel by 50,000, about the whole disc.
  assert.match(journey, /const settled=ease\(Math\.log\(edge\/14000\)\/Math\.log\(50000\/14000\)\);/);
  assert.match(journey, /const dot=Math\.max\(\.75-\(\.75-1\/3\)\*settled,size\)\*1\.6;/);
});

test('twinkling is a look, off for anyone who asks for less motion, and it moves no labels', () => {
  // "maybe twinkling a little bit as well as the galaxies in the far background". Not physical:
  // twinkling is Earth's air.
  assert.match(journey, /matchMedia\('\(prefers-reduced-motion: reduce\)'\)\.matches/);
  assert.match(journey, /const twinkle=still\?0:1;/);
  assert.match(journey, /uniform float time;uniform float twinkle;/);
  // Heavier and uneven, with an occasional flare: one star in 500 (as many whatever the number
  // drawn) has a chance in 240 every 2.5 seconds.
  assert.match(journey, /attribute float r;/);
  assert.match(journey, /if\(k<0\.5&&r<0\.002\*larger\*larger&&hash\(vec2\(floor\(beat\),h3\*8192\.0\)\)<1\.0\/240\.0\)/);
  assert.match(journey, /\['p',3\],\['c',4\],\['s',1\],\['k',1\],\['n',1\],\['r',1\]/);
  // A frame drawn only to twinkle does not fade labels in or out.
  assert.match(journey, /twinkling=setTimeout\(\(\)=>\{if\(frame===at\)\{twinkling=0;quiet=true;wake\(\)\}else twinkleLater\(\)\},40\)/);
  assert.match(journey, /step=quiet\?0:clamp\(/);
});

test('a ring name slides by the time that has really passed, not by the frames drawn', () => {
  // Frames drawn in one instant (a slider firing several events between two screen updates) used to give
  // a fifth of the slide each: a name raced along its ring at several times its speed limit.
  assert.match(journey, /spent=quiet\?0:clamp\(\(now-lastTime\)\/260,0,\.34\)/);
  assert.match(journey, /most=390\*spent\/pixels;/);
  assert.match(journey, /on\.u\+=Math\.max\(-most,Math\.min\(most,d\*Math\.min\(1,spent\*2\.2\)\)\);/);
});
