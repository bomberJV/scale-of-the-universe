import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SurfaceCamera, REGIONAL_WIDTH, globeFrame, streetAim } from '../scale/surface-camera.js';

const cameraDistance = (width, aspect = 1) => width * Math.max(1, .8 / aspect) / (2 * Math.tan(31 * Math.PI / 180));
const close = (a, b) => Math.abs(a - b) < 1e-7;

test('a far-side orbit comes around the Earth before New York fills the frame and retraces on exit', () => {
  const camera = new SurfaceCamera();
  camera.turn(185, 0, 3.2e7);
  camera.turn(185, 0, 3.2e7);
  const widths = Array.from({length: 201}, (_, i) => 3.2e7 * (.05 ** (i / 200)));
  const views = widths.map(width => camera.view(width));
  assert.ok(views[0][2][2] < -.98);
  for (let i = 0; i < widths.length; i++) {
    const view = views[i], width = widths[i];
    assert.ok(!i || view[2][2] >= views[i - 1][2][2] - 1e-9, 'New York comes steadily toward the eye');
    assert.ok(!i || view[2][2] - views[i - 1][2][2] < .06, 'the approach runs around the limb continuously');
    if (width <= 6.6e6) assert.ok(view[2][2] > .99, 'face the surface before handing off to the regional map');
  }
  for (let i = widths.length - 1; i >= 0; i--) assert.deepEqual(camera.view(widths[i]), views[i]);
});

test('the orbital marker is clipped on the back, follows the spherical surface, and meets the local map', () => {
  const camera = new SurfaceCamera(), w = 1000, h = 620;
  camera.turn(230, 160, 3.2e7);
  camera.turn(110, -65, 3.2e7);
  for (const width of [3.2e7, 2e7, 1.4e7, 1.2e7, 9e6, 6e6, REGIONAL_WIDTH]) {
    const view = camera.view(width), radius = 6378137 * w / width;
    const frame = globeFrame(w, h, width, radius, view);
    assert.ok(close(frame.cityX - frame.x, -radius * view[0][2]));
    assert.ok(close(frame.cityY - frame.y, -radius * view[1][2]));
    if (view[2][2] <= 0) {
      assert.equal(frame.visible, 0);
      assert.ok(close(frame.x, w / 2) && close(frame.y, h / 2), 'an occulted city cannot pull the globe off centre');
    }
    if (width === REGIONAL_WIDTH) {
      assert.equal(frame.visible, 1);
      assert.ok(close(frame.cityX, w / 2) && close(frame.cityY, h / 2));
    }
  }
});

test('dragging through the far side during the approach keeps the chosen orbit continuous', () => {
  for (const width of [1.5e7, 1.8e7, 2.1e7, .6]) {
    const camera = new SurfaceCamera();
    let previous = camera.view(width);
    for (let i = 0; i < 900; i++) {
      camera.turn(i < 450 ? 3 : -3, .6 * Math.sin(i / 30), width);
      const view = camera.view(width);
      const trace = view.reduce((n, row, j) => n + row.reduce((s, v, k) => s + v * previous[j][k], 0), 0);
      assert.ok(trace > 1 + 2 * Math.cos(.045), 'a small drag moved the view by more than 2.6 degrees');
      previous = view;
    }
  }
});

test('horizontal input moves the street view at person, traffic, rooftop and borough scales while the horizon stays level', () => {
  for (const width of [3.6, 7, 22, 90, 520, 3200, 27000]) {
    const camera = new SurfaceCamera(), initial = camera.view(width);
    camera.turn(70, 0, width);
    const turned = camera.view(width);
    assert.ok(Math.hypot(turned[0][0] - initial[0][0], turned[0][1] - initial[0][1]) > .5);
    assert.equal(turned[0][2], 0);
    assert.ok(turned[2][2] > 0);
    camera.turn(-70, 0, width);
    assert.deepEqual(camera.view(width), initial);
  }
});

test('the eye stays in the open avenue below the roofs and can circle the subject above them', () => {
  const across = [Math.cos(29 * Math.PI / 180), -Math.sin(29 * Math.PI / 180)];
  let walked = false, orbited = false;
  for (const width of [3.6, 7, 22, 90, 240, 400, 800, 1300, 3200]) {
    for (const aspect of [.45, 1.8]) {
      const camera = new SurfaceCamera(), d = cameraDistance(width, aspect);
      camera.turn(0, 900, width);
      for (let i = 0; i < 64; i++) {
        camera.turn(2 * Math.PI / (.008 * 64), 0, width);
        const view = camera.view(width), altitude = 1.3 + view[2][2] * d;
        const centre = [18, -34], aim = streetAim(centre, view, d, 1.3);
        const east = aim[0] - centre[0] - d * view[2][0], north = aim[1] - centre[1] + d * view[2][1];
        const side = Math.abs(across[0] * east + across[1] * north);
        assert.ok(altitude > 1.3);
        if (altitude <= 550) {
          assert.ok(side <= 11 + 1e-7, `eye moved ${side} m across the avenue at ${width} m wide`);
          if (side > 5) walked = true;
        }
        if (altitude >= 600) {
          assert.equal(centre, aim);
          if (side > 100) orbited = true;
        }
      }
    }
  }
  assert.ok(walked && orbited);
});

test('a rotated microscopic subject leaves the street background above ground and level view resets local and space controls', () => {
  const camera = new SurfaceCamera();
  camera.turn(395, 5, 7e-8);
  assert.ok(camera.view(7e-8)[2][2] < -.99);
  const background = camera.streetView(7e-3);
  assert.ok(background[2][2] > 0 && background[0][2] === 0);
  camera.turn(200, -300, 90);
  camera.reset();
  for (const width of [7e-3, 1, 3.6, 90, 1.6e7, 3.2e7]) {
    assert.deepEqual(camera.view(width), new SurfaceCamera().view(width));
  }
});

test('dragging on either zoom direction stays in front of the hand until the cellular cutaway', () => {
  const normal = [.48, -.64, .6], into = [-normal[0], normal[1], normal[2]];
  for (const dx of [-950, 0, 950]) {
    const c = new SurfaceCamera();
    c.turn(dx, 45, 3);
    const widths = Array.from({length: 120}, (_, i) => .65 * (.006 / .65) ** (i / 119));
    const forwardDot = v => v.reduce((sum, x, k) => sum + x * into[k], 0);
    const inward = widths.map(w => c.handView(w, normal).street);
    for (let i = 1; i < widths.length; i++) {
      const difference = inward[i].flat().reduce((sum, x, k) => sum + (x - inward[i - 1].flat()[k]) ** 2, 0);
      assert.ok(difference < .07, 'the approach turns gradually');
      if (widths[i] <= .12) assert.ok(forwardDot(inward[i][2]) > .99);
    }
    for (let i = widths.length - 1; i >= 0; i--) assert.deepEqual(c.handView(widths[i], normal).street, inward[i]);
    c.turn(dx, -1000, .028);
    const { street, local } = c.handView(.028, normal);
    assert.ok(forwardDot(street[2]) > .78);
    assert.ok(local[2][2] > .78, 'the macro surface and walker stay on the same side');
    c.reset();
    assert.deepEqual(c.handView(.028, normal), new SurfaceCamera().handView(.028, normal));
  }
});

test('dragging through half a revolution during the hand approach keeps the camera turning continuously', () => {
  const normal = [.6, .5, Math.sqrt(.39)];
  for (const width of [.45, .32, .25, .2, .08]) {
    const camera = new SurfaceCamera();
    let previous = camera.handView(width, normal).street;
    for (let i = 0; i < 1100; i++) {
      camera.turn(i < 550 ? 4 : -4, .4, width);
      const next = camera.handView(width, normal).street;
      const trace = next.reduce((n, row, j) => n + row.reduce((sum, v, k) => sum + v * previous[j][k], 0), 0);
      assert.ok(trace > 1 + 2 * Math.cos(.05), 'four pixels of drag move the lens less than three degrees');
      previous = next;
    }
  }
});
