import test from 'node:test';
import assert from 'node:assert/strict';
import { makeBlock } from '../scale/architecture.js';
import { addInstances, expandVertex, looseFaces, INSTANCE } from '../scale/building-pack.js';

const f32 = v => Math.fround(v);
const blocks = [];
for (let i = -3; i < 4; i++) for (let j = -20; j < 30; j += 7) {
  const height = (u, v, s) => 20 + 225 * Math.abs(Math.sin(u * .013 + v * .007 + s * 9));
  blocks.push(makeBlock(i, j, i * 280 + 15.7, j * 80 + 9.3, 250.3, 62.1, height, () => false, true));
}

test('a tier record makes the same vertices the quads had, for every unnamed lot', () => {
  let lots = 0, tiers = 0;
  for (const block of blocks) for (const lot of block.plots) {
    const records = addInstances(lot, []);
    assert.equal(records.length % INSTANCE, 0);
    const faces = looseFaces(lot).filter(f => true);
    // Faces come five a tier (four walls, then the roof), in the order of the records.
    assert.equal(faces.length, 5 * records.length / INSTANCE);
    for (let t = 0; t < records.length / INSTANCE; t++) for (let f = 0; f < 5; f++) for (let j = 0; j < 4; j++) {
      const old = faces[5 * t + f], v = expandVertex(records, t * INSTANCE, f, j);
      const where = `lot ${lot.key} tier ${t} face ${f} vertex ${j}`;
      assert.deepEqual(v.point.map(f32), old.points[j].map(f32), where + ' point');
      assert.equal(v.ink, old.ink, where + ' ink');
      assert.deepEqual(v.lot.map(f32), old.box.map(f32), where + ' lot');
      assert.deepEqual(v.win.map(f32), old.windows.slice(4 * j, 4 * j + 4).map(f32), where + ' windows');
      tiers++;
    }
    lots++;
  }
  assert.ok(lots > 400 && tiers > 8000, `checked ${lots} lots and ${tiers} vertices`);
});

test('a lot with setbacks has a record for each tier, and fewer bytes than its quads', () => {
  const lot = blocks.flatMap(b => b.plots).find(p => p.style === 2);
  const records = addInstances(lot, []);
  assert.ok(records.length / INSTANCE >= 3);
  const quadBytes = looseFaces(lot).length * 4 * 48 + looseFaces(lot).length * 12;
  assert.ok(records.length * 4 < quadBytes / 5, 'under a fifth of the bytes');
});
