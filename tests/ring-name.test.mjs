// Ring names on the far part of the scale page (scale/far.js) stay on their ring and slide along it at a limited pace
// (hub #533): a circle too big for the frame has its best place for the name pass from one end of its visible arc to the
// other between two frames, and the name used to be carried straight across the frame in a few of them.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';

const source = fs.readFileSync(new URL('../scale/far.js', import.meta.url), 'utf8');
const from = source.indexOf('const RING_NAME = new Map();'), to = source.indexOf('\nconst NAMES = new Map()');
assert.ok(from > 0 && to > from, 'ringName is in far.js');
let clock = 0;
const sandbox = { performance: { now: () => clock }, Math, Map };
vm.createContext(sandbox);
vm.runInContext(`const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)); const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
${source.slice(from, to)}; globalThis.ringName = ringName; globalThis.sliding = () => ringSliding;`, sandbox);

// A circle of the given radius around (cx, cy), as far.js builds it: 121 points, three degrees apart.
const circle = (cx, cy, r) => Array.from({ length: 121 }, (_, i) => [cx + r * Math.cos(i * 3 * Math.PI / 180), cy + r * Math.sin(i * 3 * Math.PI / 180)]);

test('a ring name slides along its circle at a limited pace, and is on the circle in every frame', () => {
  const w = 853, h = 533, r = 1500;
  let prev = null, most = 0, slid = 0;
  // The frame's middle moves along the circle's far side, so that the best place passes from one end of the visible arc to the other.
  for (let f = 0; f < 600; f++) {
    clock += 16.7;
    const cx = 700 - f * 3, cy = 900 - f * 1.5, path = circle(cx, cy, r);
    const spot = sandbox.ringName('1 million light-years', path, w, h, 16.7 / 220);
    if (!spot) { prev = null; continue; }
    const onCircle = Math.abs(Math.hypot(spot.x - cx, spot.y - cy) - r);
    assert.ok(onCircle < 2, `frame ${f}: the name is ${onCircle.toFixed(1)} px off its circle`);
    assert.ok(spot.inside >= 0 && spot.inside <= 1);
    if (prev && prev.key === spot.key) { const moved = Math.hypot(spot.x - prev.x, spot.y - prev.y) - Math.hypot(3, 1.5) * 0; most = Math.max(most, moved); if (moved > 3.5) slid++; }
    prev = spot;
  }
  assert.ok(slid > 5, 'the name did slide (the test is set up so that it must)');
  // 1,500 px a second is 25 px a frame; the circle itself moves 3.4 px a frame under it.
  assert.ok(most < 25 + 3.4 + 2, `the name moved ${most.toFixed(1)} px in a frame`);
});

test('frames drawn in the same instant do not slide a ring name any farther', () => {
  clock += 1000; const w = 853, h = 533;
  const path0 = circle(-300, 600, 900), a = sandbox.ringName('10 million light-years', path0, w, h, .076);
  const path1 = circle(-100, 800, 1000);
  const b = sandbox.ringName('10 million light-years', path1, w, h, 0), c = sandbox.ringName('10 million light-years', path1, w, h, 0);
  assert.ok(b && c && a);
  assert.ok(Math.hypot(c.x - b.x, c.y - b.y) < .01, 'no time has passed, so the name has not moved');
});
