import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PERCH, createPigeon } from '../scale/pigeon.js';
import { dogWalk, handPoint } from '../scale/dog-walker.js';

const close = (actual, expected, tolerance = 1e-8) => assert.ok(Math.abs(actual - expected) < tolerance, [actual, expected]);

test('the pigeon stays perched on the rail at every moment and every zoom, its feet on the tube', () => {
  const bird = createPigeon();
  for (let time = 0; time < 120; time += .37) {
    const p = bird(time);
    close(p.u, PERCH.u); close(p.v, PERCH.v);
    assert.ok(p.z > PERCH.top && p.z < PERCH.top + .12, 'sitting on the rail');
    assert.equal(p.spread, 0); assert.equal(p.tucked, 0);
    for (const [u, v, z] of p.toes) { close(z, PERCH.top); assert.ok(u > PERCH.left && u < PERCH.right && Math.abs(v - PERCH.v) < PERCH.tube); }
  }
  // Reduced motion (a clock that stands still) gives the same perched bird.
  const still = createPigeon()(0); close(still.u, PERCH.u); assert.equal(still.spread, 0);
});

test('the perch is well off the line from the street camera to the walker\'s hand', () => {
  // The camera closes on the hand from the south (the rail lies between them). The bird sits more
  // than a metre to the side of that line, so it leaves the frame while it is still small in it.
  for (const time of [0, 5, 17]) {
    const hand = handPoint(dogWalk(time).walker);
    assert.ok(Math.abs(PERCH.u - hand[0]) > 1, 'pigeon beside the camera\'s path');
  }
});
