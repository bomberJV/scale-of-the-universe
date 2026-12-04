// Screen axes are right, down, and into the screen. In New York's local frame
// those axes start east, south, and down into the ground.
const GRID = 29 * Math.PI / 180, LEAN = 58 * Math.PI / 180;
const identity = () => [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const ease = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const progress = (width, a, b) => ease(Math.log(width / a) / Math.log(b / a));
const product = (a, b) => a.map(row => [0, 1, 2].map(j => row[0] * b[0][j] + row[1] * b[1][j] + row[2] * b[2][j]));

function levelAxes(heading, lean) {
  const c = Math.cos(lean), s = Math.sin(lean), cg = Math.cos(heading), sg = Math.sin(heading);
  return [[cg, -sg, 0], [c * sg, c * cg, s], [-s * sg, -s * cg, c]];
}

function handTilt(yaw, pitch) {
  const a = Math.cos(yaw), b = Math.sin(yaw), c = Math.cos(pitch), s = Math.sin(pitch);
  return [[a, 0, -b], [-s * b, c, -s * a], [c * b, s, c * a]];
}

// By this width the local map can meet the globe at New York. The larger
// globe stays spherical, including the location of its New York marker.
export const REGIONAL_WIDTH = 4.5e6;
const surfaceWeight = width => progress(width, .20, 1.5) * (1 - progress(width, 6.6e6, 3.2e7));

// A single rotation between the visitor's orbit and the level local frame.
function quaternion(m) {
  const t = m[0][0] + m[1][1] + m[2][2];
  if (t > 0) {
    const s = Math.sqrt(t + 1) * 2;
    return [.25 * s, (m[2][1] - m[1][2]) / s, (m[0][2] - m[2][0]) / s, (m[1][0] - m[0][1]) / s];
  }
  const i = m[0][0] > m[1][1] && m[0][0] > m[2][2] ? 0 : m[1][1] > m[2][2] ? 1 : 2;
  const j = (i + 1) % 3, k = (i + 2) % 3, s = Math.sqrt(1 + m[i][i] - m[j][j] - m[k][k]) * 2;
  const q = [(m[k][j] - m[j][k]) / s, 0, 0, 0];
  q[i + 1] = s * .25; q[j + 1] = (m[i][j] + m[j][i]) / s; q[k + 1] = (m[i][k] + m[k][i]) / s;
  return q;
}
function matrix([w, x, y, z]) {
  return [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
    [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
    [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]];
}
const dot4 = (a, b) => a.reduce((sum, x, i) => sum + x * b[i], 0);
const aligned = (q, reference) => dot4(q, reference) < 0 ? q.map(x => -x) : q;
export function blend(a, b, weight) {
  const from = quaternion(a), to = quaternion(b);
  let dot = dot4(from, to);
  if (dot < 0) { dot = -dot; for (let i = 0; i < 4; i++) to[i] = -to[i]; }
  const arc = Math.acos(Math.min(1, dot)), sin = Math.sin(arc);
  const u = sin < 1e-5 ? 1 - weight : Math.sin((1 - weight) * arc) / sin;
  const v = sin < 1e-5 ? weight : Math.sin(weight * arc) / sin;
  const q = from.map((x, i) => x * u + to[i] * v), n = Math.hypot(...q);
  return matrix(q.map(x => x / n));
}

// At exactly half a revolution both routes to the surface have the same
// length. A drag during the approach must stay on the route already in view,
// or one pixel of input can reverse the whole interpolated orbit.
function keepApproachSide(orbit, surface, nextOrbit, nextSurface) {
  const prior = quaternion(orbit), next = aligned(quaternion(nextOrbit), prior);
  const facing = aligned(quaternion(nextSurface), aligned(quaternion(surface), prior));
  const along = dot4(next, facing), edge = .001;
  if (along >= edge) return nextOrbit;
  let tangent = next.map((v, i) => v - along * facing[i]);
  if (Math.hypot(...tangent) < 1e-8) {
    const previousAlong = dot4(prior, facing);
    tangent = prior.map((v, i) => v - previousAlong * facing[i]);
  }
  const length = Math.hypot(...tangent);
  if (length < 1e-8) return orbit;
  const scale = Math.sqrt(1 - edge * edge) / length;
  return matrix(tangent.map((v, i) => scale * v + edge * facing[i]));
}

export class SurfaceCamera {
  constructor() { this.reset(); }
  reset() { this.orbit = identity(); this.heading = 0; this.lean = LEAN; this.handYaw = 0; this.handPitch = 0; this.handArc = null; }

  turn(dx, dy, width) {
    // Sliding round the focused spot on the hand stays on its outward hemisphere.
    if (width >= .65) this.handArc = null;
    const hand = progress(width, .65, .12) * progress(width, 7e-6, 22e-6);
    this.handYaw = clamp(this.handYaw + dx * .005 * hand, -.53, .53);
    this.handPitch = clamp(this.handPitch + dy * .005 * hand, -.42, .42);
    if (hand === 1) return;
    dx *= 1 - hand; dy *= 1 - hand;
    const ground = surfaceWeight(width);
    const previousSurface = ground > 0 && ground < 1 ? this.streetView(width) : null;
    if (ground > 0) {
      this.heading = (this.heading - dx * .008 * ground) % (2 * Math.PI);
      this.lean = clamp(this.lean + dy * .005 * ground, .15, 1.42);
    }
    if (ground === 1) return;
    const a = dx * .008 * (1 - ground), b = dy * .008 * (1 - ground);
    const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
    const r = product([[1, 0, 0], [0, cb, -sb], [0, sb, cb]],
      product([[ca, 0, -sa], [0, 1, 0], [sa, 0, ca]], this.orbit));
    const normalize = row => { const n = Math.hypot(...row); return row.map(v => v / n); };
    const x = normalize(r[0]), dot = x.reduce((sum, v, i) => sum + v * r[1][i], 0);
    const y = normalize(r[1].map((v, i) => v - dot * x[i]));
    const nextOrbit = [x, y, [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]];
    this.orbit = previousSurface ? keepApproachSide(this.orbit, previousSurface, nextOrbit, this.streetView(width)) : nextOrbit;
  }

  // The tangent frame is level on screen when seen head-on. Its third axis points
  // into the tissue, in the same east/south/down coordinates as the street lens.
  handView(width, outward) {
    const into = [-outward[0], outward[1], outward[2]];
    const h = Math.hypot(into[0], into[1]);
    const right = h > 1e-9 ? [-into[1] / h, into[0] / h, 0] : [1, 0, 0];
    const local = handTilt(this.handYaw, this.handPitch);
    if (width <= .12) {
      const down = [-into[2] * right[1], into[2] * right[0], h];
      return { street: product(local, [right, down, into]), local };
    }
    const road = this.streetView(width), weight = progress(width, .65, .12);
    const targetHeading = Math.atan2(-right[1], right[0]), streetHeading = Math.atan2(-road[0][1], road[0][0]);
    // Unwrap the heading along the route already on screen. Re-selecting the
    // shortest arc every frame flips the camera as a drag crosses 180 degrees.
    const previous = this.handArc ?? 0, difference = targetHeading - streetHeading - previous;
    this.handArc = previous + Math.atan2(Math.sin(difference), Math.cos(difference));
    const heading = targetHeading - (1 - weight) * this.handArc;
    const lean = Math.acos(clamp(road[2][2], -1, 1)) * (1 - weight) + Math.atan2(h, into[2]) * weight;
    const tilt = handTilt(this.handYaw * weight, this.handPitch * weight);
    return { street: product(tilt, levelAxes(heading, lean)), local };
  }

  streetView(width) {
    const street = 1 - progress(width, 3000, 30000), eyeLevel = 1 - progress(width, 1.5, 9);
    const streetLean = Math.max(this.lean, .15 + .67 * (1 - progress(width, 350, 900)));
    const closeLean = clamp(1.36 + .45 * (this.lean - LEAN), .90, 1.44);
    const mapLean = clamp(this.lean - LEAN, -.32, .32);
    let tilt = mapLean * (1 - street) + street * (streetLean + eyeLevel * (closeLean - streetLean));
    // The map can travel between boroughs above 1.3 km across. Clear the
    // tallest skyline on that part of the route, even with the narrowest lens.
    const roofClearance = 600 * progress(width, 650, 1300);
    const closestEye = width / (2 * Math.tan(31 * Math.PI / 180));
    tilt = Math.min(tilt, Math.acos(Math.min(1, roofClearance / closestEye)));
    return levelAxes(this.heading - GRID * street, tilt);
  }

  view(width) {
    const weight = surfaceWeight(width);
    if (weight === 0) return this.orbit;
    const surface = this.streetView(width);
    return weight === 1 ? surface : blend(this.orbit, surface, weight);
  }
}

// The New York surface normal is the negative third column in screen
// coordinates. Pan toward that point only after it clears the near limb.
export function globeFrame(w, h, width, radius, view) {
  const front = view[2][2], visible = ease((front - .035) / .27);
  const pin = (1 - progress(width, REGIONAL_WIDTH, 1.4e7)) * ease((front - .3) / .5);
  const x = w / 2 + pin * radius * view[0][2], y = h / 2 + pin * radius * view[1][2];
  return { x, y, cityX: x - radius * view[0][2], cityY: y - radius * view[1][2], visible };
}

// city() normally orbits its subject. Below the roofs the orbit's sideways
// travel stays in Seventh Avenue; the lens can keep turning from that position.
export function streetAim(centre, view, distance, targetHeight) {
  const altitude = targetHeight + distance * view[2][2];
  if (altitude > 600) return centre;
  const east = Math.cos(GRID), north = -Math.sin(GRID);
  const across = distance * (-view[2][0] * east + view[2][1] * north);
  if (Math.abs(across) <= 8) return centre;
  const inside = Math.sign(across) * (8 + 3 * Math.tanh((Math.abs(across) - 8) / 3));
  const shift = (inside - across) * (1 - ease((altitude - 550) / 50));
  return [centre[0] + east * shift, centre[1] + north * shift];
}
