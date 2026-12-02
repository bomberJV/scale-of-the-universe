// What stands, lies and walks round the walker at arm's length (scale/street-detail.js): every
// name opens a note; nothing pops (the steam's puffs and the people move continuously); nobody
// walks through the island, the walker, his dog, the basket or the camera; the season's things
// show only in their season.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NAMES, STANDING, SIGNAL, steamPuffs, passerAt, PASSERS, clearOfCamera, islandFree, breathShows, saltSeason, leafSeason, typicalAir } from '../scale/street-detail.js';
import { noteFor } from '../scale/notes.js';
import { dogWalk } from '../scale/dog-walker.js';
import { BASKET } from '../scale/litter-basket.js';
import { REFUGE, PERCH } from '../scale/pigeon.js';

test('every name the street detail writes or offers to press opens a note', () => {
  for (const name of Object.values(NAMES)) { const n = noteFor(name, []); assert.ok(n && n.body.length, name + ' has no note'); }
});

test('the steam rises and thins continuously: no puff appears, vanishes or jumps', () => {
  let prev = steamPuffs(0);
  for (let t = .04; t < 90; t += .04) {
    const now = steamPuffs(t);
    for (let k = 0; k < now.length; k++) {
      const [u, v, z, r, o] = now[k], [pu, pv, pz, , po] = prev[k];
      assert.ok(Math.abs(o - po) < .05, `puff ${k} opacity jumps at ${t.toFixed(2)} s`);
      if (o > .01 && po > .01) assert.ok(Math.hypot(u - pu, v - pv, z - pz) < .12, `puff ${k} jumps at ${t.toFixed(2)} s`);
      assert.ok(r > 0 && r < 1.6 && z >= 0 && z < 3);
    }
    prev = now;
  }
});

test('people crossing behind him move smoothly and keep clear of the island and everyone on it', () => {
  const inIsland = (u, v) => u > PERCH.left - .3 && u < PERCH.right + .95 && v > REFUGE.front - .05 && v < REFUGE.back + .1;
  let waited = 0;
  for (let k = 0; k < PASSERS.length; k++) {
    const late = PASSERS[k][6] === true;
    let prev = passerAt(k, 0);
    for (let t = .05; t < 240; t += .05) {
      const p = passerAt(k, t);
      assert.ok(Math.hypot(p.u - prev.u, p.v - prev.v) < .1, `passer ${k} jumps at ${t.toFixed(2)} s`);
      assert.ok(Math.abs(p.z - prev.z) < .03, `passer ${k} jumps up or down at ${t.toFixed(2)} s`);
      assert.ok(Math.abs(p.fu - prev.fu) + Math.abs(p.fv - prev.fv) < .3, `passer ${k} turns at once at ${t.toFixed(2)} s`);
      // Only the late crossers step onto the island, and only onto its north end, standing on its top.
      if (!late) assert.ok(!inIsland(p.u, p.v), `passer ${k} walks onto the island at ${t.toFixed(2)} s`);
      else if (inIsland(p.u, p.v)) assert.ok(p.v > REFUGE.back - .45, `passer ${k} goes too far onto the island at ${t.toFixed(2)} s`);
      if (p.waiting) { waited++; assert.ok(Math.abs(p.z - REFUGE.height) < 1e-6, `passer ${k} waits off the island's top`); }
      const { walker, dog } = dogWalk(t);
      for (const [u, v, r] of [[walker.u, walker.v, .6], [dog.u, dog.v, .6], [BASKET.u, BASKET.v, .5], [SIGNAL.u, SIGNAL.v, .4]]) assert.ok(Math.hypot(p.u - u, p.v - v) > r, `passer ${k} walks into someone at ${t.toFixed(2)} s`);
      prev = p;
    }
  }
  assert.ok(waited > 0, 'someone waits on the island');
});

test('the two late crossers never share a spot on the island', () => {
  const late = PASSERS.map((p, k) => p[6] === true ? k : -1).filter(k => k >= 0);
  assert.equal(late.length, 2);
  for (let t = 0; t < 240; t += .1) {
    const [a, b] = late.map(k => passerAt(k, t));
    assert.ok(Math.hypot(a.u - b.u, a.v - b.v) > .45, `the late crossers meet at ${t.toFixed(1)} s`);
  }
});

test('nobody walks through the camera, and stepping round it is smooth', () => {
  // (A path straight through the camera's exact spot is the one case no stateless push can
  // keep both smooth and clear; the cameras here stand 0.3 m or more off the path.)
  for (const [cu, cv] of [[0, -5.5], [-.6, -9.6], [3, -6.1], [1, -5.1]]) {
    let prev = null;
    for (let u = -6; u <= 6; u += .01) {
      const [a, b] = clearOfCamera(u, -5.8, cu, cv), d = Math.hypot(a - cu, b - cv);
      assert.ok(d >= .69, 'too near the camera');
      if (prev) assert.ok(Math.hypot(a - prev[0], b - prev[1]) < .06, 'a jump stepping round the camera');
      prev = [a, b];
    }
  }
});

test('the litter lies on the island, clear of the walker, his dog and the basket', () => {
  assert.ok(islandFree(.3, -7.2));
  assert.ok(!islandFree(-.95, PERCH.v + 1.52), 'under his feet');
  assert.ok(!islandFree(BASKET.u, BASKET.v), 'under the basket');
  assert.ok(!islandFree(3, -7), 'off the island');
});

test('standing things stand on the sidewalks or the roadway; only the signal stands on the island, clear of everyone', () => {
  for (const [kind, u, v] of STANDING) {
    if (kind === 'steam') continue;
    if (kind === 'signal') {
      assert.ok(u > PERCH.left - .2 && u < PERCH.right + .89 && v > REFUGE.front && v < REFUGE.back, 'the signal stands on the island');
      const { walker, dog } = dogWalk(0);
      for (const [a, b, r] of [[walker.u, walker.v, 1], [dog.u, dog.v, 1], [BASKET.u, BASKET.v, .8]]) assert.ok(Math.hypot(u - a, v - b) > r, 'the signal stands clear');
      assert.ok(!islandFree(u, v), 'no litter under the pole');
      continue;
    }
    assert.ok(Math.abs(u) > 9, `${kind} at ${u}, ${v} is in the roadway`);
  }
});

test('the season decides breath, salt and leaves, from normals, not invented weather', () => {
  const at = s => Date.parse(s);
  assert.ok(breathShows(at('2027-01-15T03:00:00Z')) > .95, 'a January night');
  assert.equal(breathShows(at('2026-07-15T03:00:00Z')), 0, 'a July night');
  assert.ok(breathShows(at('2026-12-01T17:00:00Z')) < breathShows(at('2026-12-01T23:00:00Z')) + .2);
  assert.ok(Math.abs(typicalAir(at('2026-12-01T11:00:00Z')) - 38) < 1.5, 'the normal low near dawn on 1 December');
  assert.equal(saltSeason(at('2026-12-01T23:00:00Z')), 0, 'no salt before the first snows');
  assert.equal(saltSeason(at('2027-01-20T23:00:00Z')), 1);
  assert.equal(saltSeason(at('2026-07-01T23:00:00Z')), 0);
  assert.equal(leafSeason(at('2026-12-01T23:00:00Z')), 1);
  assert.equal(leafSeason(at('2026-07-01T23:00:00Z')), 0);
});
