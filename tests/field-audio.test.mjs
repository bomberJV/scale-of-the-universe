import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fieldLevels, projectedSource } from '../scale/field-audio.js';

test('Earth, the solar system, nearby stars and the cosmic web crossfade throughout the trip', () => {
  for (let width = 7.4; width < 27.4; width += .05) {
    const { wind, shore, orbit, stars, horizon } = fieldLevels(width);
    assert.ok(Math.max(wind, shore, orbit, stars, horizon) > .5, 'gap at log width ' + width);
  }
  assert.equal(fieldLevels(7.5).glints, 0);
  assert.equal(fieldLevels(17.4).glints, 1);
  assert.equal(fieldLevels(24).horizon, 1);
});

test('a bee, a wet droplet and an atom each bring up their own foreground', () => {
  const bee = fieldLevels(-1.4), wet = fieldLevels(-3.7), atom = fieldLevels(-9.35);
  assert.equal(bee.bee, 1);
  assert.deepEqual([bee.bubbles, wet.bee, atom.bee], [0, 0, 0]);
  assert.deepEqual([wet.bubbles, wet.fizz, atom.bubbles, atom.fizz], [1, 0, 0, 1]);
  assert.ok(Object.values(fieldLevels(2)).every(level => level === 0));
});

test('turning the globe moves a fixed source across the stereo field and behind the listener', () => {
  const point = [.6, 0, -.8];
  const front = projectedSource(point);
  const turned = projectedSource(point, [[-1, 0, 0], [0, 1, 0], [0, 0, -1]]);
  assert.equal(front.pan, .6);
  assert.equal(turned.pan, -.6);
  assert.ok(front.depth < .11 && turned.depth > .89);
});
