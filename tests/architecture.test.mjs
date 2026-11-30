import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeBlock, writeBuildings } from '../scale/architecture.js';

const height = (x, y, seed) => 22 + Math.round(170 * seed);
const make = (overlaps = () => false) => makeBlock(1, -3, 0, 0, 250, 62, height, overlaps);
function atResolution(block, pixels) {
  const actors = [];
  writeBuildings(block, pixels, 1, actors);
  return actors.map(t => ({ ...t }));
}
function roofAt(actors, x, y) {
  return actors.find(t => t.u <= x && t.u+t.bw > x && t.v <= y && t.v+t.bh > y)?.top;
}

test('splitting a distant Manhattan block preserves its roofline at every occupied point', () => {
  const block = make(), points = block.plots.map(t => [t.u+t.bw/2, t.v+t.bh/2]);
  for (const threshold of [5.4, 16]) {
    const before = atResolution(block, threshold - .0001), after = atResolution(block, threshold + .0001);
    assert.ok(before.length < after.length);
    for (const p of points) assert.ok(Math.abs(roofAt(before,...p) - roofAt(after,...p)) < .001);
  }
  const close = atResolution(block, 60);
  assert.equal(close.length, 14);
  assert.ok(new Set(close.map(t => t.style)).size >= 4);
  atResolution(block, 1);
  assert.deepEqual(atResolution(block, 60), close);
});

test('a footprint reserved for a named landmark stays empty at every level of detail', () => {
  const intersects = (x, y, w, h) => x < 62 && x+w > 31 && y < 40 && y+h > 26;
  const block = make(intersects);
  for (const pixels of [1.2, 4, 8, 13, 23, 50]) {
    const actors = atResolution(block, pixels);
    assert.ok(actors.length > 1);
    assert.ok(actors.every(t => !intersects(t.u,t.v,t.bw,t.bh)));
  }
});
