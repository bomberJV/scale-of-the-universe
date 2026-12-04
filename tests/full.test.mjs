import test from 'node:test';
import assert from 'node:assert/strict';
import { parseFull, fullOn } from '../scale/full.js';

test('?full= lists the preview switches that are on', () => {
  assert.deepEqual([...parseFull('?full=lod,windows')], ['lod', 'windows']);
  assert.deepEqual([...parseFull('?time=2026-06-21T16:00:00Z&full=Windows%2C%20lod&gpu=on')], ['windows', 'lod']);
  assert.deepEqual([...parseFull('?full=all')], ['all']);
});
test('no ?full= means every switch is off', () => {
  assert.equal(parseFull('').size, 0);
  assert.equal(parseFull('?gpu=on').size, 0);
  assert.equal(parseFull('?fullscreen=1').size, 0);
  assert.equal(parseFull(undefined).size, 0);
  assert.equal(fullOn('lod'), false, 'outside a page nothing is on');
});
