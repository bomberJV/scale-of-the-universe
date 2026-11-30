import { test } from 'node:test';
import assert from 'node:assert/strict';
import { acoustics } from '../scale/street-audio.js';

test('the two sides of the street mirror one another at the same distance', () => {
  const left = acoustics([-12, 2, 16], 15), right = acoustics([12, 2, 16], 15);
  assert.ok(left.pan < -.5 && right.pan > .5);
  assert.equal(left.pan, -right.pan);
  assert.equal(left.level, right.level);
  assert.equal(left.cutoff, right.cutoff);
  assert.equal(acoustics([0, 0, 0], 15).level, 1);
});

test('pulling away attenuates the direct sound and takes the treble with it', () => {
  const curb = acoustics([0, 0, 3], 15);
  const roof = acoustics([0, 100, 3], 15);
  assert.ok(roof.level < curb.level / 5);
  assert.ok(roof.cutoff < curb.cutoff / 2);
  assert.ok(acoustics([0, 0, -3], 15).cutoff < curb.cutoff);
  assert.equal(curb.pitch, roof.pitch);
});

test('an approaching vehicle shifts up and a receding one shifts down', () => {
  const point = [6, 3, 18];
  assert.ok(acoustics(point, 12, -9).pitch > 1);
  assert.ok(acoustics(point, 12, 9).pitch < 1);
});
