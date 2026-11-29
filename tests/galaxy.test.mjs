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

test('the Local arm is drawn as full as the arms either side of it', () => {
  // Brandon, 2026-11-25: "so the sun really sits between two brighter arms of the milky way as
  // shown?" It does not: the Local arm forms stars as actively as Sagittarius and Perseus (Xu et
  // al. 2013), and an earlier version drew it at 55% of them. Reid et al. 2019, Table 2.
  const rad = Math.PI / 180;
  const fitted = (kink, Rkink, below, above) => (a) => Rkink * Math.exp(-(a - kink) * rad * Math.tan((a < kink ? below : above) * rad));
  const arms = { sagittarius: fitted(24, 6.04, 17.1, 1), local: fitted(9, 8.26, 11.4, 11.4), perseus: fitted(40, 8.87, 10.3, 8.7) };
  // Arm dots per kiloparsec of arm, over the 25° of each arm that runs past the Sun.
  const density = {};
  for (const [name, fit] of Object.entries(arms)) {
    let dots = 0, length = 0;
    for (let a = 0; a < 25; a += .5) length += Math.hypot(fit(a + .5) - fit(a), fit(a) * .5 * rad);
    for (let i = 0; i < m.count; i++) {
      if (m.kind[i] > 1) continue;
      const x = m.sunToCentre - m.X[i], y = m.Y[i], R = Math.hypot(x, y) / m.kpc, a = Math.atan2(y, x) / rad;
      if (a > 0 && a < 25 && Math.abs(R - fit(a)) < .5) dots++;
    }
    density[name] = dots / length;
  }
  const beside = (density.sagittarius + density.perseus) / 2;
  assert.ok(density.local > .8 * beside && density.local < 1.2 * beside, JSON.stringify(density));
  // The light along it is as strong.
  const light = m.lanes.find((lane) => lane.of === 'Local arm');
  assert.equal(light.strength, 1);
  assert.equal(light.round, true);
  assert.match(journey, /g\.lineCap=lane\.round\?'round':'butt'/);
});

test('the note on the Local arm does not call it short or minor', async () => {
  const { NOTES } = await import('../scale/notes.js');
  const text = NOTES['local arm'].body.join(' ');
  assert.doesNotMatch(text, /short spiral arm|larger Perseus/);
  assert.match(text, /bridges to the Sagittarius arm/);
  assert.match(text, /runs into the stretch that radio maps give to the Perseus arm/);
  assert.match(text, /as actively as its neighbors/);
});

test('the Local arm is tied to the arms either side of it', () => {
  // Brandon, 2026-11-26: "Do you not notice how the arm the sun sits in connects to nothing on
  // either end????" It runs into the Perseus arm's line past the Sun (Poggio et al. 2021;
  // arXiv:2605.12603) and a spur bridges it to the Sagittarius arm (Xu et al. 2016).
  const kpc = m.kpc, off = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) / kpc;
  const nearest = (point, name) => Math.min(...m.lanes.filter((lane) => lane.of === name).flatMap((lane) => lane.at.map((at) => off(point, at))));
  const local = m.lanes.find((lane) => lane.of === 'Local arm').at;
  // Its light stops 5° short of the Perseus arm's line; by then the two are under half a kiloparsec apart.
  assert.ok(nearest(local[local.length - 1], 'Perseus arm') < .5, `${nearest(local[local.length - 1], 'Perseus arm')} kpc from the Perseus arm`);
  // At least 10 kpc long, as the young giants trace it.
  let length = 0;
  for (let i = 1; i < local.length; i++) length += off(local[i], local[i - 1]);
  assert.ok(length > 10, `${length} kpc`);
  // No gap along it: arm dots all the way, and on to the Perseus arm.
  const dotsBy = (point) => { let n = 0; for (let i = 0; i < m.count; i++) if (m.kind[i] < 2 && Math.hypot(m.X[i] - point[0], m.Y[i] - point[1]) < .35 * kpc) n++; return n; };
  for (let i = 0; i < local.length; i += 6) assert.ok(dotsBy(local[i]) >= 12, `${dotsBy(local[i])} dots by point ${i} of the Local arm`);
  // The Sun is toward its inner edge: a third to half a kiloparsec inside its centre line.
  const sun = Math.min(...local.map((at) => off(at, [0, 0])));
  assert.ok(sun > .3 && sun < .5, `${sun} kpc`);
  // The spur starts on the Local arm, ends on the Sagittarius arm and passes each of the five masers.
  const line = m.spur.line;
  assert.ok(nearest(line[0], 'Local arm') < .1);
  assert.ok(nearest(line[line.length - 1], 'Sagittarius arm') < .1);
  assert.equal(m.spur.masers.length, 5);
  for (const maser of m.spur.masers) assert.ok(Math.min(...line.map((at) => off(at, maser))) < .2);
  for (let i = 0; i < line.length; i += 6) assert.ok(dotsBy(line[i]) >= 8, `${dotsBy(line[i])} dots by point ${i} of the spur`);
});

test('no arm ends in the open disc', () => {
  // Brandon, 2026-11-29: "now it just ends in the middle of the galaxy". The Local arm stopped
  // at 34°, where its measurements do. Every arm's light must end at the bar, at the disc's
  // edge, or inside another arm's light.
  const kpc = m.kpc, radius = (at) => Math.hypot(m.sunToCentre - at[0], at[1]) / kpc;
  const names = [...new Set(m.lanes.map((lane) => lane.of))];
  assert.ok(names.length >= 6);
  for (const name of names) {
    const runs = m.lanes.filter((lane) => lane.of === name);
    const ends = [runs[0].at[0], runs[runs.length - 1].at[runs[runs.length - 1].at.length - 1]];
    for (const end of ends) {
      const R = radius(end);
      const other = Math.min(...m.lanes.filter((lane) => lane.of !== name).flatMap((lane) => lane.at.map((at) => Math.hypot(at[0] - end[0], at[1] - end[1]) / kpc)));
      assert.ok(R < 4 || R > 14 || other < .7, `${name} ends ${R.toFixed(1)} kpc from the centre, ${other.toFixed(2)} kpc from any other arm`);
    }
  }
});
