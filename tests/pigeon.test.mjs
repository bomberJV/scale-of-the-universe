import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PERCH, createPigeon } from '../scale/pigeon.js';

const close = (actual, expected, tolerance = 1e-8) => assert.ok(Math.abs(actual - expected) < tolerance, [actual, expected]);
const perched = p => {
  close(p.u, PERCH.u); close(p.v, PERCH.v);
  close(p.toes[0][2], PERCH.top); close(p.toes[1][2], PERCH.top);
  assert.ok(p.toes.every(([u, v]) => u > PERCH.left && u < PERCH.right && Math.abs(v - PERCH.v) < PERCH.tube));
};

test('a pigeon seen from the street or reached directly sits on the same rail before it takes off', () => {
  const bird = createPigeon();
  for (const [t, width] of [[0, 90], [10, 23], [30, 6], [31, 1.4], [33, 1.4]]) perched(bird(t, width));
  assert.ok(bird(34.5, 1.4).z > PERCH.top + .25);
  const fresh = createPigeon();
  perched(fresh(0, 1.4)); perched(fresh(2, 1.4));
  const reduced = createPigeon();
  for (const width of [90, 3, 1.4, .22, 10, 1.4]) { const p = reduced(0, width); perched(p); close(p.spread, 0); }
});

test('reversing the zoom during flight leaves the itinerary, heading, wings and feet on the forward clock', () => {
  const steady = createPigeon(), reversing = createPigeon();
  for (const b of [steady, reversing]) b(0, 1.4);
  let previous = steady(2.4, 1.4), airborne = 0;
  for (let step = 1; step <= 74; step++) {
    const time = 2.4 + step / 10;
    const a = steady(time, 1.4), b = reversing(time, step < 21 ? 1.4 : step < 42 ? 38 : .87);
    assert.deepEqual(a, b);
    const du = a.u - previous.u, dv = a.v - previous.v, displacement = Math.hypot(du, dv);
    if (displacement > .005) {
      const alignment = (du * Math.cos(a.yaw) + dv * Math.sin(a.yaw)) / displacement;
      assert.ok(alignment > .99, 'the beak should lead the motion');
      assert.ok(displacement < .4, 'continuous trajectory across frames');
      airborne++;
    }
    previous = a;
  }
  assert.ok(airborne > 65);
  const contact = steady(9.8, 1.4);
  perched(contact);
  const settled = steady(11, 1.4); perched(settled); close(settled.spread, 0);
  perched(steady(30, 1.4)); steady(31, 22); perched(steady(32, 1.4));
  assert.ok(steady(36, 1.4).z > PERCH.top + .25);
});
