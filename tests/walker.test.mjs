import test from 'node:test';
import assert from 'node:assert/strict';
import { dogWalk, drawWalker, drawDog, handPoint, handFrame, collarPoint } from '../scale/dog-walker.js';

// A context that records how many shapes were painted and draws nothing.
function ink() {
  const seen = { fills: 0, strokes: 0 };
  const ctx = new Proxy({}, {
    get: (o, k) => k in o ? o[k] : k === 'fill' ? () => { seen.fills++; } : k === 'stroke' ? () => { seen.strokes++; }
      : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : k === 'createPattern' ? () => null : () => {},
    set: (o, k, v) => { o[k] = v; return true; },
  });
  return { ctx, seen };
}
// A camera d meters from a target, looking at it from a heading (degrees from north) and a tilt down.
function camera(target, yaw, pitch, d, w = 390, h = 664) {
  const y = yaw * Math.PI / 180, p = pitch * Math.PI / 180;
  const fwd = [Math.sin(y) * Math.cos(p), Math.cos(y) * Math.cos(p), -Math.sin(p)], right = [Math.cos(y), -Math.sin(y), 0];
  const down = [fwd[1] * right[2] - fwd[2] * right[1], fwd[2] * right[0] - fwd[0] * right[2], fwd[0] * right[1] - fwd[1] * right[0]];
  const eye = target.map((x, i) => x - fwd[i] * d), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const at = (u, v, z = 0) => { const q = [u - eye[0], v - eye[1], z - eye[2]]; return [dot(q, right), dot(q, down), dot(q, fwd)]; };
  const F = Math.max(w, h * .8) / 2 / Math.tan(31 * Math.PI / 180);
  return { at, F, w, h, near: Math.max(.003, d * .2), scr: c => [w / 2 + c[0] * F / c[2], h / 2 + c[1] * F / c[2]] };
}

test('the walker stays drawn however close the camera comes to his hand', () => {
  // Close in, the explorer's camera keeps within 55° of facing the back of his hand (app.js,
  // onBack); further out it may look from any side.
  for (const time of [0, 3.7, 11]) {
    const { walker } = dogWalk(time), target = handPoint(walker), { n, a, b } = handFrame(walker);
    const views = [];
    for (const d of [.018, .03, .06, .15]) for (const tilt of [0, 30, 55]) for (const round of [0, 90, 180, 270]) {
      const t = tilt * Math.PI / 180, r = round * Math.PI / 180, out = n.map((x, i) => x * Math.cos(t) + (a[i] * Math.cos(r) + b[i] * Math.sin(r)) * Math.sin(t));
      views.push([d, Math.atan2(-out[0], -out[1]) * 180 / Math.PI, Math.asin(out[2]) * 180 / Math.PI]);
    }
    for (const d of [.4, 1, 2.5]) for (const yaw of [-150, -90, -30, 0, 30, 90, 150, 180]) for (const pitch of [-30, 12, 60]) views.push([d, yaw, pitch]);
    for (const [d, yaw, pitch] of views) {
      const cam = camera(target, yaw, pitch, d), { ctx, seen } = ink();
      const box = drawWalker(ctx, walker, cam.at, cam.scr, cam.near, cam.F, cam.w, cam.h, 1);
      const where = `${d} m, heading ${yaw.toFixed(0)}, tilt ${pitch.toFixed(0)}, t=${time}`;
      assert.ok(box, 'walker missing at ' + where);
      assert.ok(box[0] < cam.w && box[2] > 0 && box[1] < cam.h && box[3] > 0, 'his box overlaps the frame at ' + where);
      assert.ok(seen.fills > 0, 'something of him is painted at ' + where);
    }
  }
});

test('the puppy is drawn when the camera passes within half a meter of him', () => {
  const { dog } = dogWalk(2);
  for (const d of [.2, .45, 1]) for (const yaw of [0, 90, 180, 270]) {
    const cam = camera([dog.u, dog.v, dog.z + .2], yaw, 15, d), { ctx } = ink();
    const out = drawDog(ctx, dog, cam.at, cam.near, cam.F, cam.w, cam.h, 1);
    assert.ok(out && out.box[2] > 0 && out.box[0] < cam.w, `puppy missing at ${d} m, heading ${yaw}`);
  }
});

test('the point the explorer zooms into lies on the back of the hand, facing out of it', () => {
  const { walker } = dogWalk(0), H = handFrame(walker), p = handPoint(walker);
  // The hand is an adult's: the knuckles about 36 cm from the elbow.
  assert.ok(Math.abs(Math.hypot(...walker.hand.map((x, i) => x - H.elbow[i])) - .36) < 1e-6);
  // The back of the hand faces up and toward the camera's usual side (south, -v).
  assert.ok(H.n[2] > .3 && H.n[1] < -.3);
  assert.ok(Math.hypot(...p.map((x, i) => x - H.at(-.036, 0, 0)[i])) > .015, 'the point is on the skin, not inside the hand');
  // The lead's collar end is at the puppy's neck, about 30 to 45 cm off the ground.
  const { dog } = dogWalk(0), c = collarPoint(dog, 0);
  assert.ok(c[2] - dog.z > .25 && c[2] - dog.z < .45);
});
