import test from 'node:test';
import assert from 'node:assert/strict';
import { WheelZoom, wheelTravel } from '../scale/wheel-zoom.js';

const wheel = (deltaY, deltaMode = 0, extra = {}) => ({ deltaY, deltaMode, deltaX: 0, ...extra });
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, `${a} vs ${b}`);

test('mouse notches retain their distance when the browser groups them together', () => {
  const one = wheelTravel(wheel(120), 800, true);
  for (const count of [2, 3, 6, 8]) close(wheelTravel(wheel(120 * count), 800, true), one * count);
  close(wheelTravel(wheel(-6, 1), 800, true), wheelTravel(wheel(-96), 800, true));
  close(wheelTravel(wheel(2, 2), 800, true), .32);
  close(wheelTravel(wheel(45, 0, { ctrlKey: true }), 800, false), 45 * .0044);
});

test('notched and precision wheel input keep their response across a gesture', () => {
  const zoom = new WheelZoom();
  for (const [i, dy] of [120, 120, 240, -120, -100].entries()) {
    assert.equal(zoom.isStepped(wheel(dy), i * 12), true);
  }
  for (const [i, dy] of [2.5, 8, 24, 41, 22, 11, 2].entries()) {
    assert.equal(zoom.isStepped(wheel(dy), 500 + i * 12), false);
  }
  assert.equal(zoom.isStepped(wheel(16), 900), true);
  assert.equal(zoom.isStepped(wheel(3, 1), 1000), true);
  assert.equal(zoom.isStepped(wheel(.45, 1), 1050), false);
  assert.equal(zoom.isStepped(wheel(1, 2), 1100), true);
  assert.equal(zoom.isStepped(wheel(45, 0, { ctrlKey: true }), 1300), false);
  assert.equal(zoom.isStepped(wheel(45, 0, { deltaX: 15 }), 1500), false);
  assert.equal(zoom.isStepped(wheel(8, 0, { timeStamp: 1800 }), 2000), false);
  assert.equal(zoom.isStepped(wheel(8, 0, { timeStamp: 1875 }), 2001), true);
  assert.equal(zoom.isStepped(wheel(8, 0, { timeStamp: 1887 }), 2002), false);
});

test('a single notch eases in from the input timestamp at any frame rate', () => {
  const sample = times => {
    const zoom = new WheelZoom();
    zoom.retarget(0, .192, 1000, false);
    return times.map(time => zoom.sample(1000 + time));
  };
  const delayed = sample([-7, 16, 50, 100, 200, 400, 900]);
  assert.equal(delayed[0], 0);
  assert.ok(delayed[1] > 0 && delayed[1] < .192 * .04, 'no jump on the first refresh');
  assert.ok(delayed[2] < .192 * .18, 'even a late frame begins near the starting width');
  assert.ok(delayed.every((v, i) => !i || v >= delayed[i - 1]));
  assert.equal(delayed.at(-1), .192);
  close(delayed[4], sample(Array.from({ length: 25 }, (_, i) => (i + 1) * 8)).at(-1));
});

test('a wheel train carries velocity, and a reversal starts from the displayed frame', () => {
  const zoom = new WheelZoom();
  zoom.retarget(1, 1.192, 0, false);
  for (let tick = 1; tick <= 4; tick++) {
    const at = tick * 40, position = zoom.sample(at), speed = zoom.velocity;
    zoom.retarget(position, 1 + .192 * (tick + 1), at, true);
    assert.ok(speed > 0); close(zoom.velocity, speed); close(zoom.sample(at), position);
  }
  const displayed = zoom.sample(181);
  zoom.retarget(displayed, displayed - .192, 194, false);
  close(zoom.sample(191), displayed);
  assert.ok(zoom.sample(212) < displayed);
  close(zoom.sample(1194), displayed - .192);
  assert.equal(zoom.target, null);
  zoom.retarget(displayed, 2, 1200, false);
  zoom.clear();
  assert.equal(zoom.target, null);
});

test('a busy first paint cannot consume the opening of a notch or a batched wheel train', () => {
  const zoom = new WheelZoom();
  zoom.retarget(0, .192, 0, false);
  zoom.retarget(0, .384, 30, true);
  zoom.retarget(0, .576, 260, true);
  const first = zoom.sample(340);
  assert.ok(first > 0 && first < .576 * .18);
  for (let time = 356; time < 1350; time += 16) zoom.sample(time);
  close(zoom.position, .576);
});
