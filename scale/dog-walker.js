import { PERCH, REFUGE } from './pigeon.js';

// The walker pauses on the pedestrian island while his beagle investigates a scent.
// The dog's heading follows his nose around the patch, including during a zoom reversal.
export function dogWalk(time) {
  const t = time * .52, angle = t - .78 * Math.sin(t);
  const dx = .12 * Math.cos(angle), dy = -.20 * Math.sin(angle), length = Math.hypot(dx, dy);
  const u = -.95, v = PERCH.v + 1.52, sway = .018 * Math.sin(time * .98);
  const hand = [u + .31 + sway, v - .18, REFUGE.height + .89 + .008 * Math.sin(time * .72)];
  const dog = {kind:'dog', u:1.20 + .12 * Math.sin(angle), v:PERCH.v + .74 + .20 * Math.cos(angle), z:REFUGE.height,
    way:dx / length, side:dy / length, gait:angle * 6, speed:length * .52 * (1 - .78 * Math.cos(t)),
    sniff:(1 + Math.cos(t)) / 2, hand, time};
  const walker = {kind:'walker', u, v, z:REFUGE.height, sway, hand, dog, time};
  dog.walker = walker;
  return { walker, dog };
}

// ── vectors ─────────────────────────────────────────────────────────────────────────────────
const TAU = Math.PI * 2;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit3 = v => { const n = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / n, v[1] / n, v[2] / n]; };
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mix3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const lerp = (a, b, k) => a + (b - a) * k;
const spow = (x, p) => Math.sign(x) * Math.abs(x) ** p;
const hash = (a, b = 0) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
// A smooth profile through [x, value] pairs (Catmull-Rom between them, flat beyond the ends).
const profile = pts => x => {
  const n = pts.length;
  if (x <= pts[0][0]) return pts[0][1];
  if (x >= pts[n - 1][0]) return pts[n - 1][1];
  let i = 1; while (pts[i][0] < x) i++;
  const [x1, y1] = pts[i - 1], [x2, y2] = pts[i], t = (x - x1) / (x2 - x1);
  const m1 = i > 1 ? (y2 - pts[i - 2][1]) / (x2 - pts[i - 2][0]) * (x2 - x1) : y2 - y1, m2 = i < n - 1 ? (pts[i + 1][1] - y1) / (pts[i + 1][0] - x1) * (x2 - x1) : y2 - y1;
  const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * y1 + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * y2 + (t3 - t2) * m2;
};

// ── the arm that holds the lead ─────────────────────────────────────────────────────────────
// Shoulder to elbow about 32 cm and elbow to knuckles about 36 cm for a man 1.75 m tall
// (NASA-STD-3000 anthropometry, 50th-percentile man). The elbow bends back and a little out.
const UPPER = .32, LOWER = .36;
function elbowFor(S, H, pref) {
  const d = sub(H, S), D = Math.hypot(...d), e = mul(d, 1 / D), x = (D * D + UPPER * UPPER - LOWER * LOWER) / (2 * D);
  const r = Math.sqrt(Math.max(0, UPPER * UPPER - x * x)), p = unit3(sub(pref, mul(e, dot(pref, e))));
  return add(add(S, mul(e, x)), mul(p, r));
}
const leftShoulder = actor => [actor.u + .19 + actor.sway, actor.v + .012, actor.z + 1.385];
const leftElbow = actor => elbowFor(leftShoulder(actor), actor.hand, unit3([.45, .85, -.1]));

// The hand that holds the lead: its forearm's direction (a, toward the knuckles), across the
// knuckles (b, toward the little finger) and the way the back of the hand faces (n, outward and
// up). The explorer zooms into the back of this hand.
export function handFrame(actor) {
  const { hand } = actor, elbow = leftElbow(actor);
  const a = unit3(sub(hand, elbow)), n0 = [.45, -.7, .55], k = dot(n0, a);
  const n = unit3(sub(n0, mul(a, k))), b = cross3(n, a);
  return { a, b, n, elbow, at: (x, y, zn) => [0, 1, 2].map(i => hand[i] + a[i] * x + b[i] * y + n[i] * zn) };
}
// The middle of the back of his hand, on the skin, in street coordinates (u, v, height).
export const handPoint = actor => handFrame(actor).at(...DIVE);
export function handNormal(actor) {
  const { a, b, n } = handFrame(actor), [, , , nx, ny, nz] = DIVE_ROUND[0];
  return n.map((z, i) => a[i] * nx + b[i] * ny + z * nz);
}

// ── a small painter for lit meshes ──────────────────────────────────────────────────────────
// Light in the street at night: the lamps and screens above and toward the camera's usual side
// (south), a cool fill from the screens up the avenue, the sky above and the pavement below.
const KEY = unit3([-.35, -.6, .72]), FILL = unit3([.55, .8, .1]), KEY_INK = [1.06, .99, .9], FILL_INK = [.36, .4, .54];
const SKY_INK = [.26, .27, .31], GROUND_INK = [.12, .1, .09];
// By day (city.js sets it each frame from daylight.js): the Sun from where it really is over
// Times Square, its color, the sky's light and the light off the pavement; night is the share the
// street's lamps and screens keep. Unset, the street is lit as at night.
const light = { night: 1, sun: [0, 0, 1], sunInk: [0, 0, 0], sky: [0, 0, 0], ground: [0, 0, 0], even: null };
/** The street's light for this frame: { night, sun (u, v, up), sunInk, sky, ground, even } (city.js).
 * even: how far the walker has settled to the skin's tone as the frame closes on his hand:
 * { gain, flat, plain (each 0 to 1), tone (r, g, b, 0 to 1) }; see exposure() and paintHand(). */
export function setStreetLight(o) { Object.assign(light, o); }

// Meshes are grids of points (rows along s, columns round t), sampled once for each level of
// detail with their normals; each frame only turns them into the camera and lights them.
class Painter {
  constructor(at, w, h, F, near) {
    this.w = w; this.h = h; this.F = F; this.near = near; this.cx = w / 2; this.cy = h / 2; this.items = [];
    const o = at(0, 0, 0), dir = v => unit3(sub(at(v[0], v[1], v[2]), o));
    this.key = dir(KEY); this.fill = dir(FILL); this.up = dir([0, 0, 1]); this.at = at;
    this.sun = dir(light.sun); this.night = light.night; this.sunInk = light.sunInk; this.skyInk = light.sky; this.groundInk = light.ground;
    this.day = this.sunInk[0] + this.sunInk[1] + this.sunInk[2] + this.skyInk[0] > .002;
    // The exposure (r, g, b) every lit point is multiplied by, once set (exposure()).
    this.even = light.even; this.gain = null;
    this.box = [Infinity, Infinity, -Infinity, -Infinity];
    // The frame's left and right edges, and its top and bottom, as planes through the eye (two
    // pixels outside the frame, as the quads' own test has it): unit normals' parts.
    const lx = Math.hypot(F, this.cx + 2), ly = Math.hypot(F, this.cy + 2);
    this.ex = F / lx; this.ez = (this.cx + 2) / lx; this.fy = F / ly; this.fz = (this.cy + 2) / ly;
  }
  // Is a ball (centre and radius in a frame's own coordinates, at b[i..i+3]) wholly out of the
  // picture: behind the lens, or beyond one edge of the frame? Then every quad with its corners
  // in the ball fails the quads' own test, so nothing in it need be turned into the camera.
  outside(fr, b, i, grow) {
    const { o, X, Y, Z } = fr, x = b[i], y = b[i + 1], z = b[i + 2];
    const c2 = o[2] + X[2] * x + Y[2] * y + Z[2] * z, R = b[i + 3] * fr.k + grow;
    if (c2 + R <= this.near) return true;
    const c0 = o[0] + X[0] * x + Y[0] * y + Z[0] * z, a = c0 * this.ex, e = c2 * this.ez;
    if (a + e < -R || a - e > R) return true;
    const c1 = o[1] + X[1] * x + Y[1] * y + Z[1] * z, d = c1 * this.fy, f = c2 * this.fz;
    return d + f < -R || d - f > R;
  }
  // A rectangle covered by the solid middle of the lead hand. Work only on
  // geometry behind its farthest point; pieces of sleeve and the other fingers
  // remain visible around its silhouette even when the camera leans.
  hideBehindHand(fr) {
    const points = [[-.088,-.014,0],[-.069,-.028,0],[-.029,-.033,0],[-.011,-.021,0],
      [-.011,.017,0],[-.025,.030,0],[-.066,.029,0],[-.089,.017,0]].map(p => this.cam(fr,p));
    if (points.some(p => p[2] <= this.near)) return;
    const center = this.scr(this.cam(fr, [-.049,0,0])), rim = points.map(p => this.scr(p));
    let size = Infinity;
    for (let i = 0; i < rim.length; i++) {
      const a = rim[i], b = rim[(i+1) % rim.length], dx = b[0]-a[0], dy = b[1]-a[1];
      const edge = Math.abs(dx*(center[1]-a[1]) - dy*(center[0]-a[0]));
      size = Math.min(size, edge / (Math.abs(dx) + Math.abs(dy) || 1));
    }
    size -= 2;
    if (size > 45) this.handCover = [center[0]-size,center[1]-size,center[0]+size,center[1]+size,Math.max(...points.map(p=>p[2]))];
  }
  // A frame in the street (origin and three axes, in u, v, height) as camera space.
  frame(origin, ax, ay, az) {
    const at = this.at, o = at(...origin), d = v => sub(at(origin[0] + v[0], origin[1] + v[1], origin[2] + v[2]), o);
    const X = d(ax), Y = d(ay), Z = d(az);
    // k: how much the frame can stretch a length (1 for the unit axes every part here uses).
    return { o, X, Y, Z, k: Math.max(1, Math.hypot(X[0], X[1], X[2]), Math.hypot(Y[0], Y[1], Y[2]), Math.hypot(Z[0], Z[1], Z[2])) * 1.000001 };
  }
  cam(fr, p) { const { o, X, Y, Z } = fr; return [o[0] + X[0] * p[0] + Y[0] * p[1] + Z[0] * p[2], o[1] + X[1] * p[0] + Y[1] * p[1] + Z[1] * p[2], o[2] + X[2] * p[0] + Y[2] * p[1] + Z[2] * p[2]]; }
  scr(c) { return [this.cx + c[0] * this.F / c[2], this.cy + c[1] * this.F / c[2]]; }
  // Pixels across for a length at a camera-space point.
  px(c, size) { return c[2] > this.near ? size * this.F / c[2] : 1e5; }
  // Light a point with camera-space normal (nx, ny, nz) at c into out[o..o+2].
  light(base, b, nx, ny, nz, c0, c1, c2, mat, specK, out, o) {
    const vl = Math.sqrt(c0 * c0 + c1 * c1 + c2 * c2) || 1, vx = -c0 / vl, vy = -c1 / vl, vz = -c2 / vl, K = this.key, Fl = this.fill, U = this.up;
    const nk = nx * K[0] + ny * K[1] + nz * K[2], nf = nx * Fl[0] + ny * Fl[1] + nz * Fl[2], nu = nx * U[0] + ny * U[1] + nz * U[2];
    let hx = K[0] + vx, hy = K[1] + vy, hz = K[2] + vz; const hl = Math.sqrt(hx * hx + hy * hy + hz * hz) || 1;
    const nh = (nx * hx + ny * hy + nz * hz) / hl, spec = nh > 0 ? mat.spec * specK * nh ** mat.gloss : 0;
    const nv = nx * vx + ny * vy + nz * vz, rim = mat.rim * (1 - (nv > 0 ? nv : 0)) ** 3, fill = nf > 0 ? nf : 0, sky = .5 + .5 * nu, w = mat.wrap, N = this.night;
    // The Sun: wrapped diffuse as for the lamps, and its own highlight.
    let ns = 0, specS = 0;
    if (this.day) {
      const S = this.sun; ns = nx * S[0] + ny * S[1] + nz * S[2];
      let gx = S[0] + vx, gy = S[1] + vy, gz = S[2] + vz; const gl = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1;
      const ng = (nx * gx + ny * gy + nz * gz) / gl; specS = ng > 0 && ns > 0 ? mat.spec * specK * ng ** mat.gloss : 0;
    }
    const SI = this.sunInk, SK = this.skyInk, GI = this.groundInk;
    for (let i = 0; i < 3; i++) {
      let diff = (nk + w[i]) / (1 + w[i]); diff = diff < 0 ? 0 : diff > 1 ? 1 : diff;
      let sd = (ns + w[i] * .6) / (1 + w[i] * .6); sd = sd < 0 ? 0 : sd > 1 ? 1 : sd;
      out[o + i] = base[b + i] * (N * (KEY_INK[i] * diff * .9 + FILL_INK[i] * fill + SKY_INK[i] * sky + GROUND_INK[i] * (1 - sky) + mat.glow) + SI[i] * sd + SK[i] * (.35 + .65 * sky) + GI[i] * (1 - sky))
        + N * (spec * KEY_INK[i] + rim * FILL_INK[i]) + specS * SI[i] * 1.4 + rim * SK[i] * .5;
    }
  }
  // Put a mesh's visible quads in the list. shear leans points sideways by height (the body's sway).
  // Most of a figure is out of the frame close up, so the mesh is tested first as one ball, then
  // in blocks of 8 by 8 quads (their balls measured once, bounds()); only the points of blocks
  // that may show are turned into the camera, and only those of quads that face it are lit. The
  // quads kept, and their order, are exactly those the test of every quad alone would keep.
  mesh(fr, m, mat, shear = 0, bias = 0) {
    const { nS, nT, wrap, P, N: Nl } = m, cols = wrap ? nT : nT + 1, rows = nS + 1, NV = rows * cols;
    if (!m.C || m.C.length !== NV * 3) {
      m.C = new Float64Array(NV * 3); m.S = new Float64Array(NV * 2); m.Nc = new Float64Array(NV * 3); m.L = new Float64Array(NV * 3); m.lf = new Uint8Array(NV);
      m.seen = new Int32Array(NV); m.quads = new Array(nS * nT); m.css = new Array(NV).fill(null); m.turn = 0; bounds(m);
    }
    // Points and quads of this turn carry its number: nothing is cleared between frames.
    const turn = m.turn = m.turn + 1 | 0, grow = Math.abs(shear) + 1e-9;
    m.fr = fr; m.shear = shear; m.kept = 0;
    if (this.outside(fr, m.ball, 0, grow)) return m;
    const C = m.C, S = m.S, Nc = m.Nc, L = m.L, lf = m.lf, seen = m.seen, quads = m.quads, blocks = m.blocks, nbT = m.nbT, show = m.show, css = m.css;
    for (let k = 0, n = show.length; k < n; k++) show[k] = this.outside(fr, blocks, 4 * k, grow) ? 0 : 1;
    const { o, X, Y, Z } = fr, F = this.F, cx = this.cx, cy = this.cy;
    const o0 = o[0], o1 = o[1], o2 = o[2], X0 = X[0], X1 = X[1], X2 = X[2], Y0 = Y[0], Y1 = Y[1], Y2 = Y[2], Z0 = Z[0], Z1 = Z[1], Z2 = Z[2];
    const place = k => {
      seen[k] = turn; lf[k] = 0;
      let x = P[3 * k]; const y = P[3 * k + 1], z = P[3 * k + 2];
      if (shear) x += shear * (z < .85 ? 0 : z > 1.4 ? 1 : (z - .85) / .55);
      const c0 = o0 + X0 * x + Y0 * y + Z0 * z, c1 = o1 + X1 * x + Y1 * y + Z1 * z, c2 = o2 + X2 * x + Y2 * y + Z2 * z;
      C[3 * k] = c0; C[3 * k + 1] = c1; C[3 * k + 2] = c2;
      S[2 * k] = cx + c0 * F / c2; S[2 * k + 1] = cy + c1 * F / c2;
      const nx = Nl[3 * k], ny = Nl[3 * k + 1], nz = Nl[3 * k + 2];
      Nc[3 * k] = X0 * nx + Y0 * ny + Z0 * nz; Nc[3 * k + 1] = X1 * nx + Y1 * ny + Z1 * nz; Nc[3 * k + 2] = X2 * nx + Y2 * ny + Z2 * nz;
    };
    const cover = this.handCover, near = this.near, w = this.w, h = this.h, box = this.box, ink = m.ink, spec = m.spec, items = this.items, first = items.length;
    const inner = mat.inner, innerRows = m.innerRows, rowBias = m.rowBias, texMask = m.texMask && m.texAlpha > 0 ? m.texMask : null, texAlpha = m.texAlpha;
    const gain = this.gain, flat = mat.flat || null;
    const lit = (k, back) => {
      const want = back ? 2 : 1; if (lf[k] === want) return; lf[k] = want; css[k] = null;
      const sg = back ? -1 : 1;
      this.light(back ? inner : ink, back ? 0 : 3 * k, sg * Nc[3 * k], sg * Nc[3 * k + 1], sg * Nc[3 * k + 2], C[3 * k], C[3 * k + 1], C[3 * k + 2], mat, spec && !back ? spec[k] : 1, L, 3 * k);
      if (!gain) return;
      L[3 * k] *= gain[0]; L[3 * k + 1] *= gain[1]; L[3 * k + 2] *= gain[2];
      // The lead hand evens out to the skin's tone, from the middle of the frame it will fill: by
      // how far from the middle of that frame the point will be (in half-diagonals of it).
      if (flat && !back) {
        const dx = C[3 * k] - flat.x, dy = C[3 * k + 1] - flat.y, deep = flat.d + C[3 * k + 2] - flat.z;
        let f = (flat.reach - Math.sqrt(dx * dx + dy * dy) * flat.k / (deep > flat.d * .3 ? deep : flat.d * .3)) / flat.band;
        if (f > 0) { if (f > 1) f = 1; const to = flat.to; L[3 * k] += (to[0] - L[3 * k]) * f; L[3 * k + 1] += (to[1] - L[3 * k + 1]) * f; L[3 * k + 2] += (to[2] - L[3 * k + 2]) * f; }
      }
    };
    for (let i = 0; i < nS; i++) for (let j = 0, row = (i >> 3) * nbT; j < nT; j++) {
      // A block out of the picture: on to the next one along the row.
      if (!show[row + (j >> 3)]) { j |= 7; continue; }
      const j1 = wrap ? (j + 1) % nT : j + 1, k0 = i * cols + j, k1 = (i + 1) * cols + j, k2 = (i + 1) * cols + j1, k3 = i * cols + j1;
      if (seen[k0] !== turn) place(k0); if (seen[k1] !== turn) place(k1); if (seen[k2] !== turn) place(k2); if (seen[k3] !== turn) place(k3);
      const z0 = C[3 * k0 + 2], z1 = C[3 * k1 + 2], z2 = C[3 * k2 + 2], z3 = C[3 * k3 + 2];
      if (z0 <= near || z1 <= near || z2 <= near || z3 <= near) continue;
      const x0 = S[2 * k0], x1 = S[2 * k1], x2 = S[2 * k2], x3 = S[2 * k3], y0 = S[2 * k0 + 1], y1 = S[2 * k1 + 1], y2 = S[2 * k2 + 1], y3 = S[2 * k3 + 1];
      if ((x0 < -2 && x1 < -2 && x2 < -2 && x3 < -2) || (x0 > w + 2 && x1 > w + 2 && x2 > w + 2 && x3 > w + 2) ||
          (y0 < -2 && y1 < -2 && y2 < -2 && y3 < -2) || (y0 > h + 2 && y1 > h + 2 && y2 > h + 2 && y3 > h + 2)) continue;
      if (cover && Math.min(z0,z1,z2,z3) > cover[4] &&
          Math.min(x0,x1,x2,x3) > cover[0] && Math.max(x0,x1,x2,x3) < cover[2] &&
          Math.min(y0,y1,y2,y3) > cover[1] && Math.max(y0,y1,y2,y3) < cover[3]) continue;
      // Facing: the quad's own normal, turned to agree with its points' normals.
      const ax = C[3 * k2] - C[3 * k0], ay = C[3 * k2 + 1] - C[3 * k0 + 1], az = z2 - z0, bx = C[3 * k3] - C[3 * k1], by = C[3 * k3 + 1] - C[3 * k1 + 1], bz = z3 - z1;
      let gx = ay * bz - az * by, gy = az * bx - ax * bz, gz = ax * by - ay * bx;
      const vx = Nc[3 * k0] + Nc[3 * k1] + Nc[3 * k2] + Nc[3 * k3], vy = Nc[3 * k0 + 1] + Nc[3 * k1 + 1] + Nc[3 * k2 + 1] + Nc[3 * k3 + 1], vz = Nc[3 * k0 + 2] + Nc[3 * k1 + 2] + Nc[3 * k2 + 2] + Nc[3 * k3 + 2];
      if (gx * vx + gy * vy + gz * vz < 0) { gx = -gx; gy = -gy; gz = -gz; }
      if (gx === 0 && gy === 0 && gz === 0) { gx = vx; gy = vy; gz = vz; }
      const mx = C[3 * k0] + C[3 * k1] + C[3 * k2] + C[3 * k3], my = C[3 * k0 + 1] + C[3 * k1 + 1] + C[3 * k2 + 1] + C[3 * k3 + 1], mz = z0 + z1 + z2 + z3;
      const back = gx * mx + gy * my + gz * mz > 0;
      // Linings show only through openings: elsewhere a back face is always covered.
      if (back && (!inner || (innerRows && !innerRows[i]))) continue;
      lit(k0, back); lit(k1, back); lit(k2, back); lit(k3, back);
      // One record for each quad, kept from frame to frame.
      const id = i * nT + j, q = quads[id] || (quads[id] = { z: 0, m, k0, k1, k2, k3, back: false, tex: 0, turn: 0 });
      q.z = mz / 4 - bias - (rowBias ? rowBias[i] : 0); q.back = back; q.relief = m.relief; q.tex = texMask ? texMask[id] * texAlpha : 0; q.turn = turn;
      if (x0 < box[0]) box[0] = x0; if (x1 < box[0]) box[0] = x1; if (x2 < box[0]) box[0] = x2; if (x3 < box[0]) box[0] = x3;
      if (y0 < box[1]) box[1] = y0; if (y1 < box[1]) box[1] = y1; if (y2 < box[1]) box[1] = y2; if (y3 < box[1]) box[1] = y3;
      if (x0 > box[2]) box[2] = x0; if (x1 > box[2]) box[2] = x1; if (x2 > box[2]) box[2] = x2; if (x3 > box[2]) box[2] = x3;
      if (y0 > box[3]) box[3] = y0; if (y1 > box[3]) box[3] = y1; if (y2 > box[3]) box[3] = y2; if (y3 > box[3]) box[3] = y3;
      items.push(q);
    }
    m.kept = items.length - first;
    return m;
  }
  // The quad under a point (s, t) of a mesh, if it is drawn.
  host(m, s, t) {
    if (!m.kept) return null;
    if (m.inv) [s, t] = m.inv(s, t);
    const i = Math.min(m.nS - 1, Math.max(0, Math.floor(s * m.nS))), j = m.wrap ? ((Math.floor(t * m.nT) % m.nT) + m.nT) % m.nT : Math.min(m.nT - 1, Math.max(0, Math.floor(t * m.nT)));
    const q = m.quads[i * m.nT + j];
    return q && q.turn === m.turn ? q : null;
  }
  // A point on a mesh's surface in camera space.
  on(m, s, t) {
    const p = m.fn(s, t); if (m.shear) p[0] += m.shear * clamp((p[2] - .85) / .55);
    return this.cam(m.fr, p);
  }
  item(z, draw) { this.items.push({ z, draw }); }
  flush(ctx, alpha) {
    const items = this.items.sort((a, b) => b.z - a.z);
    ctx.save(); ctx.globalAlpha = alpha; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (let n = 0, N = items.length; n < N; n++) {
      const q = items[n];
      if (q.draw) { q.draw(ctx, alpha); ctx.globalAlpha = alpha; continue; }
      const m = q.m, S = m.S, L = m.L, css = m.css, k0 = q.k0, k1 = q.k1, k2 = q.k2, k3 = q.k3;
      const x0 = S[2 * k0], y0 = S[2 * k0 + 1], x1 = S[2 * k1], y1 = S[2 * k1 + 1], x2 = S[2 * k2], y2 = S[2 * k2 + 1], x3 = S[2 * k3], y3 = S[2 * k3 + 1];
      const mx = x0 / 4 + x1 / 4 + x2 / 4 + x3 / 4, my = y0 / 4 + y1 / 4 + y2 / 4 + y3 / 4;
      const span = Math.max(Math.abs(x0 - mx) + Math.abs(y0 - my), Math.abs(x1 - mx) + Math.abs(y1 - my), Math.abs(x2 - mx) + Math.abs(y2 - my), Math.abs(x3 - mx) + Math.abs(y3 - my));
      // Two triangles, each shaded by a gradient that matches its three corners exactly (for
      // brightness), so shading runs on smoothly across every edge. Each grows half a pixel.
      const a = 3 * k0, b = 3 * k1, c = 3 * k2, d = 3 * k3;
      // A subpixel color change needs a single opaque fill. Reserve the two
      // gradient triangles for surfaces whose curvature produces a visible ramp.
      let uniform = true;
      for (let i = 0; i < 3; i++) {
        if (Math.max(L[a+i], L[b+i], L[c+i], L[d+i]) - Math.min(L[a+i], L[b+i], L[c+i], L[d+i]) > .009) { uniform = false; break; }
      }
      if (span < 2.5 || uniform) {
        ctx.fillStyle = css3((L[a] + L[b] + L[c] + L[d]) / 4, (L[a + 1] + L[b + 1] + L[c + 1] + L[d + 1]) / 4, (L[a + 2] + L[b + 2] + L[c + 2] + L[d + 2]) / 4);
        const grow = span > 0 ? 1 + .6 / span : 1;
        ctx.beginPath();
        ctx.moveTo(mx + (x0 - mx) * grow, my + (y0 - my) * grow); ctx.lineTo(mx + (x1 - mx) * grow, my + (y1 - my) * grow);
        ctx.lineTo(mx + (x2 - mx) * grow, my + (y2 - my) * grow); ctx.lineTo(mx + (x3 - mx) * grow, my + (y3 - my) * grow);
        ctx.fill();
      } else { tri(ctx, L, css, x0, y0, x1, y1, x2, y2, k0, k1, k2); tri(ctx, L, css, x0, y0, x2, y2, x3, y3, k0, k2, k3); }
      if (q.tex > .01) { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); texture(ctx, q, alpha); }
    }
    ctx.restore();
  }
}
// The balls a mesh is culled by (Painter.mesh): one round all of it, and one round each block of
// 8 by 8 quads, [x, y, z, radius] in the mesh's own coordinates. Measured once.
function bounds(m) {
  const { nS, nT, wrap, P } = m, cols = wrap ? nT : nT + 1, nbS = Math.ceil(nS / 8), nbT = Math.ceil(nT / 8);
  const ball = (i0, i1, j0, j1, out, at) => {
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = 3 * (i * cols + (wrap ? j % nT : j)), x = P[k], y = P[k + 1], z = P[k + 2];
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2; let r = 0;
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = 3 * (i * cols + (wrap ? j % nT : j)); r = Math.max(r, Math.hypot(P[k] - cx, P[k + 1] - cy, P[k + 2] - cz)); }
    out[at] = cx; out[at + 1] = cy; out[at + 2] = cz; out[at + 3] = r * 1.000001 + 1e-9;
  };
  m.ball = new Float64Array(4); ball(0, nS, 0, nT, m.ball, 0);
  m.nbT = nbT; m.blocks = new Float64Array(nbS * nbT * 4); m.show = new Uint8Array(nbS * nbT);
  for (let a = 0; a < nbS; a++) for (let b = 0; b < nbT; b++) ball(8 * a, Math.min(nS, 8 * a + 8), 8 * b, Math.min(nT, 8 * b + 8), m.blocks, 4 * (a * nbT + b));
}
// A corner of a triangle moved out along its bisector, so each edge moves out half a pixel
// (mitred, at most 2.5 pixels) and neighbours overlap: left in GX, GY.
let GX = 0, GY = 0;
function grown(x, y, px, py, qx, qy) {
  let ux = px - x, uy = py - y, vx = qx - x, vy = qy - y; const lu = Math.sqrt(ux * ux + uy * uy) || 1, lv = Math.sqrt(vx * vx + vy * vy) || 1;
  ux /= lu; uy /= lu; vx /= lv; vy /= lv;
  let bx = ux + vx, by = uy + vy; const lb = Math.sqrt(bx * bx + by * by) || 1; bx /= lb; by /= lb;
  const half = Math.sqrt(Math.max(1e-6, (1 - (ux * vx + uy * vy)) / 2)), d = Math.min(2.5, .5 / half);
  GX = x - bx * d; GY = y - by * d;
}
// A triangle with corners a, b, c on screen, lit as L has them at points ka, kb, kc. Each point's
// color is written out once a turn (css), however many triangles meet at it.
function tri(ctx, L, css, ax, ay, bx, by, cx, cy, ka, kb, kc) {
  const A = 3 * ka, B = 3 * kb, C = 3 * kc;
  const la = L[A] * .3 + L[A + 1] * .59 + L[A + 2] * .11, lb = L[B] * .3 + L[B + 1] * .59 + L[B + 2] * .11, lc = L[C] * .3 + L[C + 1] * .59 + L[C + 2] * .11;
  const det = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
  if (Math.abs(det) < .05) return;
  ctx.beginPath(); grown(ax, ay, bx, by, cx, cy); ctx.moveTo(GX, GY); grown(bx, by, cx, cy, ax, ay); ctx.lineTo(GX, GY); grown(cx, cy, ax, ay, bx, by); ctx.lineTo(GX, GY);
  let gx = ((lb - la) * (cy - ay) - (lc - la) * (by - ay)) / det, gy = ((bx - ax) * (lc - la) - (cx - ax) * (lb - la)) / det;
  const gl = Math.sqrt(gx * gx + gy * gy);
  if (gl * Math.max(Math.abs(bx - ax) + Math.abs(by - ay), Math.abs(cx - ax) + Math.abs(cy - ay)) < .006) {
    ctx.fillStyle = css3((L[A] + L[B] + L[C]) / 3, (L[A + 1] + L[B + 1] + L[C + 1]) / 3, (L[A + 2] + L[B + 2] + L[C + 2]) / 3); ctx.fill(); return;
  }
  gx /= gl; gy /= gl;
  const tb = (bx - ax) * gx + (by - ay) * gy, tc = (cx - ax) * gx + (cy - ay) * gy, t0 = Math.min(0, tb, tc), t1 = Math.max(0, tb, tc), span = t1 - t0 || 1;
  const grad = ctx.createLinearGradient(ax + gx * t0, ay + gy * t0, ax + gx * t1, ay + gy * t1);
  // The corners' colors along the gradient, in order (those level with each other, as given).
  let ta = 0, tm = tb, tz = tc, ia = ka, im = kb, iz = kc, t, i;
  if (tm < ta) { t = ta; ta = tm; tm = t; i = ia; ia = im; im = i; }
  if (tz < tm) { t = tm; tm = tz; tz = t; i = im; im = iz; iz = i; if (tm < ta) { t = ta; ta = tm; tm = t; i = ia; ia = im; im = i; } }
  grad.addColorStop(clamp((ta - t0) / span), css[ia] || (css[ia] = ink3(L, 3 * ia))); grad.addColorStop(clamp((tm - t0) / span), css[im] || (css[im] = ink3(L, 3 * im))); grad.addColorStop(clamp((tz - t0) / span), css[iz] || (css[iz] = ink3(L, 3 * iz)));
  ctx.fillStyle = grad; ctx.fill();
}
// The skin's furrows as a repeating tile in the hand's own millimeters, mapped onto a quad by
// the affine map through three of its corners, so the pattern stays on the skin as it turns.
// Branching microrelief about half a millimeter apart, with a pale rim beside each furrow.
const TILE = [18 * .45 / .866, 16 * .45];
let skinTile = null;
function tilePattern(ctx) {
  if (skinTile !== null) return skinTile;
  skinTile = false;
  if (typeof document === 'undefined') return skinTile;
  const c = document.createElement('canvas'), W = Math.round(TILE[0] * 30), Hh = Math.round(TILE[1] * 30); c.width = W; c.height = Hh;
  const g = c.getContext('2d'); if (!g) return skinTile;
  // Unequal plateaus separated by branching primary and secondary furrows. Wrap
  // the node jitter so each seam meets its neighbor when the tile repeats.
  const cols = 17, rows = 14;
  const noise = (i, j, key) => hash((i % cols + cols) % cols + 711 * key, (j % rows + rows) % rows);
  const node = (i, j) => [(i + .29 * Math.sin(j * TAU / rows) + .62 * (noise(i,j,1) - .5) + .45 * (j & 1)) * W / cols,
    (j + .35 * Math.sin(i * TAU / cols) + .55 * (noise(i,j,2) - .5)) * Hh / rows];
  g.lineCap = 'round';
  for (let j = -1; j <= rows; j++) for (let i = -1; i <= cols; i++) {
    const p = node(i,j), right = node(i+1,j), below = node(i,j+1);
    for (const [q,strength] of [[right,.36 + .58 * noise(i,j,3)], [below,.28 + .48 * noise(i,j,4)],
      [node(i + (j & 1 ? 1 : -1), j+1), .05 + .32 * noise(i,j,5)]]) {
      const dx = q[0]-p[0], dy = q[1]-p[1], bend = .2 * (noise(i,j,6)-.5);
      const mx = (p[0]+q[0])/2 - dy*bend, my = (p[1]+q[1])/2 + dx*bend;
      for (const [offset,color,alpha,width] of [[.85,'#ffe4c8',.43,1.3],[0,'#855441',.25,2.1],[0,'#744a3c',.36,.8]]) {
        g.strokeStyle = color; g.globalAlpha = alpha * strength; g.lineWidth = width * (.7 + strength);
        g.beginPath(); g.moveTo(p[0]+offset,p[1]+offset); g.quadraticCurveTo(mx+offset,my+offset,q[0]+offset,q[1]+offset); g.stroke();
      }
    }
  }
  // Openings of sweat glands, about 0.05 mm across, a few per square millimeter on the back of the hand.
  g.fillStyle = '#7b4a3b';
  for (let q = 0; q < 12; q++) { g.globalAlpha = .35; g.beginPath(); g.arc(hash(q, 5) * W, hash(q, 6) * Hh, .9, 0, TAU); g.fill(); }
  skinTile = ctx.createPattern(c, 'repeat');
  if (skinTile && !skinTile.setTransform) skinTile = false;
  return skinTile;
}
// Express the dive site's skin axes in hand coordinates. Each vertex keeps
// its material coordinates as the hand moves, the camera turns, or the mesh
// gains detail. The center of the baked field is the microscope's origin.
let reliefPattern = null;
function handMaterial(H) {
  const basis = globalThis.redSizes?.handTextureBasis;
  if (!basis || typeof document === 'undefined') return null;
  const image = document.getElementById('hand-furrows');
  if (!image?.complete || !image.naturalWidth) return null;
  const normal = DIVE_ROUND[0].slice(3);
  const right = unit3(cross3([H.a[2], H.b[2], H.n[2]], normal));
  const up = cross3(normal, right), scale = image.naturalWidth / .032768;
  const axis = i => right.map((r,j) => (r * basis[i] + up[j] * basis[i+1]) * scale);
  return { image, u:axis(0), v:axis(3), middle:image.naturalWidth / 2 };
}
function texture(ctx, q, alpha) {
  const relief = q.relief;
  const pat = relief ? (reliefPattern ??= ctx.createPattern(relief.image, 'repeat')) : tilePattern(ctx);
  if (!pat?.setTransform) return;
  const { P, S } = q.m, a = q.k0, b = q.k1, c = q.k3;
  const at = (n, axis) => {
    const k = 3 * n;
    if (!relief) return P[k + axis] * 30000;
    const row = axis ? relief.v : relief.u;
    return relief.middle + row[0] * (P[k] - DIVE[0]) + row[1] * (P[k+1] - DIVE[1]) + row[2] * (P[k+2] - DIVE[2]);
  };
  const u0 = at(a,0), v0 = at(a,1), u1 = at(b,0) - u0, v1 = at(b,1) - v0, u3 = at(c,0) - u0, v3 = at(c,1) - v0;
  const det = u1 * v3 - u3 * v1; if (Math.abs(det) < 1e-9) return;
  const sx0 = S[2 * a], sy0 = S[2 * a + 1], x1 = S[2 * b] - sx0, y1 = S[2 * b + 1] - sy0, x3 = S[2 * c] - sx0, y3 = S[2 * c + 1] - sy0;
  const A = (x1 * v3 - x3 * v1) / det, C = (x3 * u1 - x1 * u3) / det, B = (y1 * v3 - y3 * v1) / det, D = (y3 * u1 - y1 * u3) / det;
  pat.setTransform(new DOMMatrix([A, B, C, D, sx0 - A * u0 - C * v0, sy0 - B * u0 - D * v0]));
  ctx.globalAlpha = alpha * q.tex; ctx.fillStyle = pat;
  const compose = ctx.globalCompositeOperation;
  if (relief) ctx.globalCompositeOperation = 'soft-light';
  ctx.fill(); ctx.globalCompositeOperation = compose; ctx.globalAlpha = alpha;
}
const byte = x => x <= 0 ? 0 : x >= 1 ? 255 : Math.round(x * 255);
const HEX = Array.from({ length: 256 }, (_, i) => (i < 16 ? '0' : '') + i.toString(16));
const css3 = (r, g, b) => '#' + HEX[byte(r)] + HEX[byte(g)] + HEX[byte(b)];
const ink3 = (L, i) => css3(L[i], L[i + 1], L[i + 2]);
const css = c => css3(c[0], c[1], c[2]);

// How finely to cut a part, by how many pixels it spans: whole quads stay about 10 to 20
// pixels on screen, so a figure a few pixels tall costs almost nothing.
const LEVELS = [.15, .22, .32, .45, .65, .9, 1.25, 1.7, 2.3];
// Phones with little memory or few cores get coarser meshes (navigator.deviceMemory and
// hardwareConcurrency, where the browser gives them).
const NAV = typeof navigator === 'undefined' ? {} : navigator;
const QUALITY = (NAV.deviceMemory ?? 4) < 3 || (NAV.hardwareConcurrency ?? 4) < 4 ? .65 : 1;
const detailFor = px => { const want = px * QUALITY / 800; let k = LEVELS[0]; for (const l of LEVELS) if (l <= want) k = l; return k; };
const cut = (n, k, least) => Math.max(least, Math.round(n * k));

// Sample a surface function (s along, t round) into a grid with colours and normals. Normals
// point away from the axis centres A (one per row) when given, else follow the grid's turn;
// E gives the normal at rows that shrink to a point.
function grid(fn, nS, nT, wrap, ink, extra = {}) {
  const cols = wrap ? nT : nT + 1, rows = nS + 1, NV = rows * cols, P = new Float64Array(NV * 3), I = new Float64Array(NV * 3);
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const s = i / nS, t = j / nT, p = fn(s, t), c = ink(s, t, p), k = 3 * (i * cols + j);
    P[k] = p[0]; P[k + 1] = p[1]; P[k + 2] = p[2]; I[k] = c[0]; I[k + 1] = c[1]; I[k + 2] = c[2];
  }
  const m = { P, ink: I, nS, nT, wrap, fn, ...extra }, N = m.N = new Float64Array(NV * 3), A = m.A, E = m.E;
  const id = (i, j) => i * cols + (wrap ? (j + nT) % nT : clamp(j, 0, nT));
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const k = i * cols + j, a = 3 * id(Math.min(i + 1, nS), j), b = 3 * id(Math.max(i - 1, 0), j), c = 3 * id(i, j + 1), d = 3 * id(i, j - 1);
    let n = cross3([P[c] - P[d], P[c + 1] - P[d + 1], P[c + 2] - P[d + 2]], [P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]]);
    const axis = A ? [P[3 * k] - A[3 * i], P[3 * k + 1] - A[3 * i + 1], P[3 * k + 2] - A[3 * i + 2]] : null;
    if (Math.hypot(...n) < 1e-14) n = E ? E[i] : axis || [0, 0, 1];
    if (axis && dot(n, axis) < 0) n = mul(n, -1);
    if (m.flip) n = mul(n, -1);
    n = unit3(n); N[3 * k] = n[0]; N[3 * k + 1] = n[1]; N[3 * k + 2] = n[2];
  }
  return m;
}
// A tube along a bent centre line: joints, their half-widths and half-heights, a direction to
// keep to one side, rounded fillets at the joints and rounded ends. eval(s, t) is the surface.
function tube(points, radii, side, { fillet = .8, capStart = true, capEnd = true, shape = 1, samples = 64, capLen = 0 } = {}) {
  // A dense centre line: straight runs with quadratic fillets at the joints.
  const dense = [], marks = [0];
  let total = 0;
  for (let i = 1; i < points.length; i++) total += Math.hypot(...sub(points[i], points[i - 1]));
  const lens = [0];
  for (let i = 1; i < points.length; i++) lens.push(lens[i - 1] + Math.hypot(...sub(points[i], points[i - 1])));
  dense.push(points[0]);
  for (let i = 1; i < points.length - 1; i++) {
    const a = points[i - 1], j = points[i], b = points[i + 1], d1 = unit3(sub(j, a)), d2 = unit3(sub(b, j));
    const r = fillet * Math.min(radii[i][0], radii[i][1]), turn = Math.acos(clamp(dot(d1, d2), -1, 1));
    const cutLen = Math.min(r * Math.tan(turn / 2), .45 * Math.hypot(...sub(j, a)), .45 * Math.hypot(...sub(b, j)));
    const p0 = sub(j, mul(d1, cutLen)), p1 = add(j, mul(d2, cutLen));
    dense.push(p0);
    for (let k = 1; k < 6; k++) { const t = k / 6; dense.push(add(add(mul(p0, (1 - t) ** 2), mul(j, 2 * t * (1 - t))), mul(p1, t * t))); }
    dense.push(p1);
  }
  dense.push(points[points.length - 1]);
  // Ends extend by the end radius and close as half-domes.
  const first = unit3(sub(dense[1], dense[0])), last = unit3(sub(dense[dense.length - 1], dense[dense.length - 2]));
  const r0 = capStart ? Math.min(...radii[0]) : 0, r1 = capEnd ? capLen || Math.min(...radii[radii.length - 1]) : 0;
  const line = [sub(dense[0], mul(first, r0)), ...dense, add(dense[dense.length - 1], mul(last, r1))];
  const cum = [0];
  for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + Math.hypot(...sub(line[i], line[i - 1])));
  const L = cum[cum.length - 1];
  // A table of the centre, the frame and the radii along the length.
  const table = [];
  const sideHint = side;
  for (let k = 0; k <= samples; k++) {
    const d = k / samples * L;
    let i = 1; while (i < cum.length - 1 && cum[i] < d) i++;
    const f = (d - cum[i - 1]) / Math.max(1e-9, cum[i] - cum[i - 1]), c = mix3(line[i - 1], line[i], f);
    const T = unit3(sub(line[Math.min(i + 1, line.length - 1)], line[Math.max(i - 2, 0)]));
    const sd = typeof sideHint === 'function' ? sideHint(d / L, T) : sideHint;
    const S = unit3(sub(sd, mul(T, dot(sd, T)))), U = cross3(T, S);
    // Radii by distance along the original joints.
    const along = d - r0;
    let wr, hr;
    if (along <= 0) { wr = radii[0][0]; hr = radii[0][1]; }
    else if (along >= total) { wr = radii[radii.length - 1][0]; hr = radii[radii.length - 1][1]; }
    else { let q = 1; while (q < lens.length - 1 && lens[q] < along) q++; const g = (along - lens[q - 1]) / (lens[q] - lens[q - 1]); wr = lerp(radii[q - 1][0], radii[q][0], g); hr = lerp(radii[q - 1][1], radii[q][1], g); }
    let cap = 1;
    if (along < 0 && r0) cap = Math.sqrt(Math.max(0, 1 - (along / r0) ** 2));
    if (along > total && r1) cap = Math.sqrt(Math.max(0, 1 - ((along - total) / r1) ** 2));
    table.push({ c, T, S, U, w: wr * cap, h: hr * cap });
  }
  const at = s => { const x = clamp(s) * samples, i = Math.min(samples - 1, Math.floor(x)), f = x - i, a = table[i], b = table[i + 1];
    return { c: mix3(a.c, b.c, f), S: unit3(mix3(a.S, b.S, f)), U: unit3(mix3(a.U, b.U, f)), T: unit3(mix3(a.T, b.T, f)), w: lerp(a.w, b.w, f), h: lerp(a.h, b.h, f) }; };
  const fn = (s, t) => { const f = at(s), th = t * TAU, cs = spow(Math.cos(th), shape), sn = spow(Math.sin(th), shape);
    return [f.c[0] + f.S[0] * f.w * cs + f.U[0] * f.h * sn, f.c[1] + f.S[1] * f.w * cs + f.U[1] * f.h * sn, f.c[2] + f.S[2] * f.w * cs + f.U[2] * f.h * sn]; };
  // Where each joint falls along s.
  const jointS = lens.map(l => (l + r0) / L);
  return { fn, at, L, jointS, r0, total };
}
// Sample a tube at a level of detail; the axis centres orient its normals.
function tubeMesh(tb, nS, nT, ink, extra = {}) {
  const A = new Float64Array((nS + 1) * 3), E = [];
  for (let i = 0; i <= nS; i++) { const f = tb.at(i / nS); A[3 * i] = f.c[0]; A[3 * i + 1] = f.c[1]; A[3 * i + 2] = f.c[2]; E.push(i === 0 ? mul(f.T, -1) : f.T); }
  return grid(tb.fn, nS, nT, true, ink, { A, E, ...extra });
}
// Lines drawn on a part's surface. Each run of a line is painted just after the nearest quad it
// lies on, so the part's own nearer quads cannot cover it; a run whose quads are hidden is left out.
function drawOn(pt, m, path, style) {
  let run = [], key = Infinity;
  const end = () => {
    if (run.length > 1) {
      const pts = run, wd = typeof style.width === 'function' ? style.width(pts[pts.length >> 1].c[2]) : style.width;
      if (wd >= .04) pt.item(key - 1e-6, (ctx, A) => {
        ctx.globalAlpha = style.alpha * (wd < .7 ? wd / .7 : 1) * A; ctx.strokeStyle = style.ink; ctx.lineWidth = Math.max(.7, wd);
        ctx.beginPath(); pts.forEach((q, i) => i ? ctx.lineTo(q.p[0], q.p[1]) : ctx.moveTo(q.p[0], q.p[1])); ctx.stroke();
      });
    }
    run = []; key = Infinity;
  };
  for (const [s, t, local] of path) {
    const q = pt.host(m, s, t);
    if (!q || q.back) { end(); continue; }
    const c = local ? pt.cam(m.fr, local) : pt.on(m, s, t);
    if (c[2] <= pt.near) { end(); continue; }
    run.push({ c, p: pt.scr(c) }); key = Math.min(key, q.z);
    if (run.length > 9) { const last = run[run.length - 1]; end(); run = [last]; key = q.z; }
  }
  end();
}
function fillOn(pt, m, s0, t0, poly, ink, alpha, stroke) {
  const q = pt.host(m, s0, t0); if (!q || q.back || alpha <= 0) return;
  const pts = poly.map(([s, t]) => pt.on(m, s, t));
  if (pts.some(c => c[2] <= pt.near)) return;
  const p = pts.map(c => pt.scr(c));
  pt.item(q.z - 2e-6, (ctx, A) => { ctx.globalAlpha = alpha * A; ctx.fillStyle = ink; ctx.beginPath(); p.forEach((v, i) => i ? ctx.lineTo(...v) : ctx.moveTo(...v)); ctx.closePath(); ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke[0]; ctx.globalAlpha = stroke[1] * alpha * A; ctx.lineWidth = stroke[2]; ctx.stroke(); } });
}

// ── materials ───────────────────────────────────────────────────────────────────────────────
// Skin lets red light through further than green or blue, so its shadow edges are warm.
const SKIN_MAT = { wrap: [.55, .3, .25], spec: .07, gloss: 18, rim: .1, glow: .04 };
const FACE_MAT = { wrap: [.8, .6, .55], spec: .06, gloss: 16, rim: .12, glow: .1 };
const CLOTH = { wrap: [.2, .2, .2], spec: .015, gloss: 6, rim: .12, glow: .02 };
const DENIM = { wrap: [.15, .15, .15], spec: .01, gloss: 5, rim: .1, glow: .02, inner: rgb('#16191f') };
const JACKET = { wrap: [.2, .2, .2], spec: .03, gloss: 9, rim: .16, glow: .02, inner: rgb('#1a242c') };
const FUR = { wrap: [.45, .4, .35], spec: .03, gloss: 7, rim: .3, glow: .03 };
const NOSE = { wrap: [.1, .1, .1], spec: .45, gloss: 40, rim: .1, glow: .0 };
const EYE = { wrap: [.1, .1, .1], spec: .8, gloss: 70, rim: .05, glow: .0 };
const STRAP = { wrap: [.25, .2, .2], spec: .1, gloss: 14, rim: .1, glow: .03, inner: rgb('#b4483a') };

// ── the hand: a fist round the lead ────────────────────────────────────────────────────────
// An adult man's hand is about 19 cm from the wrist crease to the tip of the middle finger and
// 8.5 to 9 cm across the knuckles (ANSUR II, US Army anthropometric survey, 2012). The
// phalanges' lengths follow Alexander and Viktor's measurements (J. Hand Surg. 2010): middle
// finger 4.5, 2.8 and 1.9 cm; the thumb's metacarpal and two phalanges about 4.6, 3 and 2.2 cm.
// In this frame x runs along the forearm to the knuckles, y across them toward the little
// finger and z out of the back of the hand. The skin's colour on the back of the hand is the
// colour the shared zoom (home/red/sizes.js, skinSurface) continues with.
const SKIN = rgb('#cf9d7e'), SKIN_RED = rgb('#c98a72'), SKIN_PALM = rgb('#dca88f');
const FINGERS = [ // MCP joint [x, y], lengths, half-widths and half-heights at the four joints, flexion
  { x: -.003, y: -.0285, len: [.040, .024, .018], r: [[.0098, .0108], [.0098, .0088], [.0088, .0077], [.0083, .0068]] },
  { x: 0, y: -.0075, len: [.044, .027, .019], r: [[.01, .011], [.0101, .0091], [.009, .008], [.0085, .007]] },
  { x: -.004, y: .0125, len: [.042, .026, .019], r: [[.0094, .0104], [.0095, .0086], [.0086, .0076], [.008, .0066]] },
  { x: -.013, y: .0305, len: [.033, .019, .017], r: [[.0084, .0092], [.0083, .0075], [.0076, .0067], [.0071, .0061]] },
];
const POSES = {
  fist: { flex: [[52, 100, 58], [59, 103, 58], [66, 100, 54], [73, 96, 51]],
    thumb: [[-.078, -.018, -.012], [-.055, -.034, -.007], [-.031, -.046, -.006], [-.007, -.043, -.017]] },
  relaxed: { flex: [[26, 44, 22], [30, 50, 24], [34, 54, 26], [38, 58, 28]],
    thumb: [[-.088, -.020, -.004], [-.052, -.046, -.012], [-.026, -.054, -.020], [-.006, -.056, -.024]] },
  // Round a paper cup about 8 cm across (CUP below): the fingers curl round its far side, the
  // thumb round its near side on the index finger's, the palm against it.
  cup: { flex: [[48, 20, 18], [51, 22, 22], [47, 22, 20], [41, 16, 14]],
    thumb: [[-.088, -.022, -.004], [-.064, -.040, -.028], [-.064, -.046, -.058], [-.052, -.046, -.084]] },
};
// The back of the hand from under the cuff to the knuckles: half-width, half-thickness above
// and below its middle line, the knuckles of the metacarpal heads and the extensor tendons.
const DX0 = -.135, DX1 = .006;
const DW = profile([[-.135, .029], [-.1, .028], [-.075, .034], [-.045, .04], [-.018, .0425], [0, .041], [.006, .036]]);
const DT = profile([[-.135, .018], [-.1, .016], [-.06, .0165], [-.02, .017], [0, .015], [.006, .012]]);
const DB = profile([[-.135, .018], [-.1, .02], [-.06, .016], [-.02, .015], [.006, .013]]);
const DC = profile([[-.135, .002], [-.1, .002], [-.04, .0035], [0, .005], [.006, .005]]);
const dorsumCap = x => x > -.008 ? Math.sqrt(Math.max(0, 1 - ((x + .008) / (DX1 + .0085)) ** 2)) : 1;
function dorsumBumps(x, y) {
  let z = 0;
  for (const f of FINGERS) {
    // The heads of the metacarpals stand out when the fist is closed.
    z += .006 * Math.exp(-(((x - f.x + .007) / .011) ** 2) - (((y - f.y) / .007) ** 2));
    // An extensor tendon from the middle of the wrist to each knuckle.
    const k = clamp((x + .088) / (f.x + .088)), yy = lerp(.4 * f.y, f.y, k);
    z += .0018 * Math.sin(Math.PI * k) * Math.exp(-(((y - yy) / .0039) ** 2));
  }
  // The head of the ulna at the wrist, on the little finger's side.
  z += .0028 * Math.exp(-(((x + .103) / .008) ** 2) - (((y - .022) / .007) ** 2));
  return z;
}
// Rows closer together toward the knuckles, where the shape changes fastest.
const dorsumX = s => DX0 + (DX1 - DX0) * (1 - (1 - s) ** 1.5);
// The little-finger side ends nearer the wrist. Recessed webbing between
// metacarpal heads gives the leading edge the same stagger as the fingers.
function distalOffset(x, y) {
  const k = ease((x + .042) / .043);
  if (!k) return 0;
  let web = 0;
  for (let i = 1; i < FINGERS.length; i++) {
    const mid = (FINGERS[i-1].y + FINGERS[i].y) * .5;
    web = Math.max(web, Math.exp(-(((y - mid) / .004) ** 2)));
  }
  return k * (.008 * clamp((y + .004) / .043) ** 1.45 + .004 * web);
}
function dorsumFn(s, t) {
  const x = dorsumX(s), th = t * TAU, cs = Math.cos(th), sn = Math.sin(th), cap = dorsumCap(x);
  const y = DW(x) * cap * spow(cs, .72), along = x - distalOffset(x, y);
  const z = DC(x) + (sn >= 0 ? DT(x) : DB(x)) * cap * spow(sn, .82) + (sn > 0 ? dorsumBumps(along, y) * sn * cap : 0);
  return [along, y, z];
}
// Invert the distal taper to anchor markings and the diving camera on the mesh.
function dorsumRow(x, y) {
  let row = x;
  for (let i = 0; i < 5 && x > -.042; i++) row = x + distalOffset(row, y);
  return row;
}
function DORSUM_TOP(x, y) {
  const row = dorsumRow(x, y), cap = dorsumCap(row), u = clamp(y / (DW(row) * cap), -1, 1), cs = spow(u, 1 / .72), sn = Math.sqrt(Math.max(0, 1 - cs * cs));
  return DC(row) + DT(row) * cap * sn ** .82 + dorsumBumps(x, y) * sn * cap;
}
function dorsumST(x, y) {
  const row = dorsumRow(x, y), u = clamp(y / (DW(row) * dorsumCap(row)), -1, 1), cs = spow(u, 1 / .72);
  return [1 - (1 - clamp((row - DX0) / (DX1 - DX0))) ** (1 / 1.5), Math.acos(clamp(cs, -1, 1)) / TAU];
}

function fingerTube(f, flex, mirror) {
  const pts = [[f.x - .003, f.y * mirror, .011]];
  let th = 0;
  for (let k = 0; k < 3; k++) {
    th += flex[k] * Math.PI / 180;
    const p = pts[k];
    pts.push([p[0] + f.len[k] * Math.cos(th), p[1], p[2] - f.len[k] * Math.sin(th)]);
  }
  return tube(pts, f.r, [0, 1, 0], { fillet: .95, samples: 72 });
}
function thumbTube(pose, mirror) {
  const pts = pose.thumb.map(p => [p[0], p[1] * mirror, p[2]]);
  // The thumb's nail faces out of the fist, away from the index finger and up.
  const nail = unit3([.05, -.8 * mirror, .6]);
  return tube(pts, [[.0155, .0135], [.0118, .0102], [.0106, .0092], [.0098, .0082]], (s, T) => cross3(nail, T), { fillet: .8, samples: 64 });
}
// Each finger's color along it: redder over the knuckles, paler under the nails' free edges.
function fingerInk(tb) {
  return (s, t) => {
    const th = t * TAU, dorsal = Math.sin(th);
    let k = 0; for (const j of tb.jointS.slice(1, 3)) k = Math.max(k, Math.exp(-(((s - j) / .05) ** 2)));
    const c = mix3(mix3(SKIN, SKIN_PALM, clamp(-dorsal * .8)), SKIN_RED, .55 * k * clamp(dorsal + .3));
    // Light falls off in the grooves along the sides of the folded fingers,
    // particularly where the proximal phalanx emerges from under its knuckle.
    const sideShade = .09 * Math.cos(th) ** 2, rootShade = .15 * Math.exp(-(((s - .15) / .26) ** 2));
    return mul(c, 1 - sideShade - rootShade);
  };
}
// Meshes cut once per part and level of detail.
const meshCache = new Map();
const cached = (key, build) => { let m = meshCache.get(key); if (!m) { m = build(); meshCache.set(key, m); } return m; };
// A part's level of detail from its length on screen, so its quads stay about 25 pixels.
const partLevel = (pt, fr, centre, length, nS) => detailFor(32 * pt.px(pt.cam(fr, centre), length) / nS);
const tubes = new Map();
function handTubes(poseName, mirror) {
  const key = poseName + mirror;
  if (!tubes.has(key)) {
    const pose = POSES[poseName];
    tubes.set(key, { fingers: FINGERS.map((f, i) => fingerTube(f, pose.flex[i], mirror)), thumb: thumbTube(pose, mirror),
      sleeve: tube([[-.365, 0, .0], [-.2, 0, .002], [-.104, 0, .003]], [[.05, .046], [.047, .043], [.044, .040]], [0, 1, 0], { capStart: false, capEnd: false, samples: 24 }) });
  }
  return tubes.get(key);
}
// Skin is never one flat colour: a faint, blotchy variation toward red and toward yellow, a
// centimeter or so across.
const mottle = (c, p) => {
  const a = Math.sin(p[0] * 310 + p[1] * 170) * Math.sin(p[1] * 260 - p[2] * 190 + 1.3), b = Math.sin(p[0] * 520 - p[2] * 330 + 2.1) * Math.sin(p[1] * 410 + p[0] * 140);
  return [c[0] * (1 + .025 * a), c[1] * (1 - .02 * a + .015 * b), c[2] * (1 - .03 * a - .02 * b)];
};
// Light is shut out where a finger lies against its neighbour, the thumb or the palm: darken the
// skin there (ambient occlusion), from how close each point is to the other fingers' surfaces.
const occCache = new Map();
function occluders(poseName, mirror) {
  const key = poseName + mirror;
  if (!occCache.has(key)) {
    const tb = handTubes(poseName, mirror), list = [...tb.fingers, tb.thumb].map(t => Array.from({ length: 25 }, (_, q) => { const f = t.at(q / 24); return [f.c, (f.w + f.h) / 2]; }));
    occCache.set(key, (p, self) => {
      let o = 0;
      list.forEach((samples, i) => {
        if (i === self) return;
        let d = .018;
        for (const [c, r] of samples) {
          if (r <= .002) continue;
          const dx = p[0] - c[0], dy = p[1] - c[1], dz = p[2] - c[2], rr = dx*dx + dy*dy + dz*dz;
          if (rr < (r+d)*(r+d)) d = Math.sqrt(rr) - r;
          if (d <= 0) break;
        }
        o += .45 * Math.exp(-((Math.max(0, d) / .004) ** 2));
      });
      const k = 1 - .45 * clamp(o);
      return k;
    });
  }
  return occCache.get(key);
}
function dorsumMesh(mirror, k, poseName, close) {
  return cached('dorsum' + poseName + mirror + k + close, () => {
    const occ = occluders(poseName, mirror);
    const fn = mirror < 0 ? (s, t) => { const p = dorsumFn(s, t); return [p[0], -p[1], p[2]]; } : dorsumFn, nS = cut(40, k, close ? 18 : 6);
    const dorsum = grid(fn, nS, cut(54, k, close ? 32 : 12), true, (s, t, p) => {
      const y = p[1] * mirror, knuckle = FINGERS.reduce((a, f) => Math.max(a, Math.exp(-(((p[0] - f.x) / .009) ** 2) - (((y - f.y) / .008) ** 2))), 0);
      const dorsal = Math.max(0, Math.sin(t * TAU)), palm = clamp(-Math.sin(t * TAU) * 1.4);
      // Subtle warm/cool changes follow the four metacarpals. The highlights
      // and troughs remain fixed to their anatomy as the hand turns.
      let hollow = 0;
      for (let i = 1; i < FINGERS.length; i++) {
        const k = clamp((p[0] + .088) / .08), axis = (FINGERS[i].y + FINGERS[i - 1].y) * .5 * (.4 + .6 * k);
        hollow += Math.exp(-(((p[0] + .026) / .027) ** 2) - (((y - axis) / .0038) ** 2));
      }
      // The furrows between the knuckles.
      const valley = ease((p[0] + .02) / .016) * FINGERS.slice(1).reduce((a, f, i) => Math.max(a, Math.exp(-(((y - (f.y + FINGERS[i].y) / 2) / .0035) ** 2))), 0) * (1 - palm);
      return mottle(mul(mul(mix3(mix3(SKIN, SKIN_PALM, palm), SKIN_RED, .5 * knuckle * (1 - palm)), occ(p, -1)), 1 - .24 * valley - .075 * hollow * dorsal), p);
    }, { E: Array.from({ length: nS + 1 }, () => [1, 0, 0]), flip: mirror < 0 });
    // The wrist inside the cuff gives way to the sleeve in the painter's sort, so the cuff's edge stays clean.
    dorsum.rowBias = Float64Array.from({ length: nS }, (_, i) => dorsumX((i + .5) / nS) < -.096 ? -.012 : 0);
    // Where the skin's furrows are painted: the back of the hand, fading at its sides and toward the wrist.
    dorsum.texMask = new Float64Array(dorsum.nS * dorsum.nT).map((_, q) => { const i = Math.floor(q / dorsum.nT), j = q % dorsum.nT, x = dorsumX((i + .5) / dorsum.nS), up = Math.sin((j + .5) / dorsum.nT * TAU);
      return clamp(up * 2.5 - .4) * clamp((x + .1) / .02) * clamp((.004 - x) / .006); });
    // The knuckles shine where the skin is stretched tight over them.
    dorsum.spec = new Float64Array(dorsum.P.length / 3).map((_, i) => { const x = dorsum.P[3 * i], y = dorsum.P[3 * i + 1] * mirror; return 1 + 2.2 * FINGERS.reduce((a, f) => Math.max(a, Math.exp(-(((x - f.x) / .008) ** 2) - (((y - f.y) / .007) ** 2))), 0); });
    return dorsum;
  });
}
// Where the explorer goes into the back of the hand, in the hand's frame (handPoint).
const DIVE = [-.036, 0, DORSUM_TOP(-.036, 0)];
// The exposure that brings the back of the lead hand to the skin's tone (light.even): the skin's
// lit color round the point the explorer goes in at is worked out (five points, 1.5 cm apart),
// and each of red, green and blue gets the gain that would take it to the tone, by the share the
// frame has closed on the hand. Every lit point of the walker, his lead and his dog is
// multiplied by it, as one exposure, so the hand never stands apart from his sleeve.
const lit3 = [0, 0, 0];
// Those five points on the skin and the way it faces at each: [x, y, z, normal], in the hand's frame.
const DIVE_ROUND = [[0, 0], [.015, 0], [-.015, 0], [0, .015], [0, -.015]].map(([dx, dy]) => {
  const x = DIVE[0] + dx, y = dy, e = .002;
  return [x, y, DORSUM_TOP(x, y), ...unit3([-(DORSUM_TOP(x + e, y) - DORSUM_TOP(x - e, y)) / (2 * e), -(DORSUM_TOP(x, y + e) - DORSUM_TOP(x, y - e)) / (2 * e), 1])];
});
function exposure(pt, actor) {
  const E = pt.even;
  if (!E || !(E.gain > 0)) return null;
  const H = handFrame(actor), fr = pt.frame(actor.hand, H.a, H.b, H.n), { X, Y, Z } = fr;
  let r = 0, g = 0, b = 0;
  for (const [x, y, z, nx, ny, nz] of DIVE_ROUND) {
    const c = pt.cam(fr, [x, y, z]);
    pt.light(SKIN, 0, X[0] * nx + Y[0] * ny + Z[0] * nz, X[1] * nx + Y[1] * ny + Z[1] * nz, X[2] * nx + Y[2] * ny + Z[2] * nz, c[0], c[1], c[2], SKIN_MAT, 1, lit3, 0);
    r += lit3[0] / 5; g += lit3[1] / 5; b += lit3[2] / 5;
  }
  const k = E.gain, to = E.tone, gain = (now, want) => 1 + (clamp(want / Math.max(.02, now), .3, 4) - 1) * k;
  return [gain(r, to[0]), gain(g, to[1]), gain(b, to[2])];
}
function handParts(pt, fr, poseName, mirror) {
  const tb = handTubes(poseName, mirror), lvl = (c, L, n) => partLevel(pt, fr, c, L, n);
  const close = poseName === 'fist' && pt.px(pt.cam(fr, DIVE), .09) > 180;
  const dorsum = dorsumMesh(mirror, lvl([-.05, 0, .01], .15, 40), poseName, close);
  const occ = occluders(poseName, mirror), fingers = tb.fingers.map((t, i) => { const k = lvl(t.at(.4).c, .1, 26); return { tb: t, m: cached(poseName + mirror + 'f' + i + k + close, () => tubeMesh(t, cut(26, k, close ? 18 : 4), cut(26, k, close ? 16 : 6), (s, tt, p) => mottle(mul(fingerInk(t)(s, tt), occ(p, i)), p))) }; });
  const tk = lvl(tb.thumb.at(.5).c, .1, 24);
  const thumb = { tb: tb.thumb, m: cached(poseName + mirror + 'thumb' + tk + close, () => tubeMesh(tb.thumb, cut(24, tk, close ? 16 : 4), cut(28, tk, close ? 16 : 6), (s, t, p) => mottle(mul(mix3(SKIN, SKIN_PALM, clamp(-Math.sin(t * TAU)) * .7), occ(p, 4)), p))) };
  const sk = lvl([-.2, 0, 0], .26, 10);
  const sleeve = cached('sleeve' + sk, () => tubeMesh(tb.sleeve, cut(10, sk, 3), cut(12, sk, 10), s => s > .88 ? rgb('#2f4a5e') : rgb('#4b657a')));
  return { dorsum, fingers, thumb, sleeve };
}

// Fixed local coordinates for surface markings. At each zoom only the visible
// segments are projected; the veins and hairs need not be fitted to skin again.
const handMarkCache = new Map();
function handMarks(mirror) {
  if (handMarkCache.has(mirror)) return handMarkCache.get(mirror);
  const folds = [], veins = [], rims = [], hairs = [];
  const anchor = (x, y) => [...dorsumST(x, y), [x, mirror * y, DORSUM_TOP(x, y)]];
  for (const [i, f] of FINGERS.entries()) {
    for (let j = 0; j < 3; j++) {
      const path = [];
      for (let q = 0; q <= 9; q++) {
        const u = (2 * q / 9 - 1) * (.7 + .3 * hash(i, j + 31)) + .15 * Math.sin(i + 2*j);
        const y = f.y + u * (.0065 - .0007 * j);
        const x = f.x - .0115 - j * .0013 + .00115 * u * u + .0007 * u * Math.sin(i + j);
        path.push(anchor(x, y));
      }
      folds.push(path);
    }
  }
  // Shallow branching veins running toward the wrist, with a glancing rim.
  for (const points of [[[-.019,-.016],[-.041,-.018],[-.068,-.024],[-.099,-.026]], [[-.016,.003],[-.037,-.0005],[-.061,-.008],[-.078,-.015]], [[-.021,.023],[-.047,.019],[-.074,.024],[-.095,.022]], [[-.065,-.022],[-.063,-.007],[-.066,.010],[-.055,.020]]]) {
    const path = [], rim = [];
    for (let j = 1; j < points.length; j++) {
      const a = points[j - 1], b = points[j];
      for (let q = 0; q < 6; q++) {
        const t = q / 6, t2 = t*t, t3 = t*t2, p0 = points[Math.max(0, j-2)], p3 = points[Math.min(points.length-1, j+1)];
        const curve = d => .5 * (2*a[d] + (b[d]-p0[d])*t + (2*p0[d]-5*a[d]+4*b[d]-p3[d])*t2 + (3*a[d]-3*b[d]+p3[d]-p0[d])*t3);
        const x = curve(0), y = curve(1);
        path.push(anchor(x, y)); rim.push(anchor(x,y-.0007));
      }
    }
    veins.push(path); rims.push(rim);
  }
  for (let q = 0; q < 46; q++) {
    const x = -.1 + hash(q, 7) ** 1.4 * .075, y = (hash(q, 8) * 1.6 - .6) * DW(x) * .85, len = .005 + .004 * hash(q, 9), ang = .45 + .5 * hash(q, 10), bend = (hash(q, 11) - .3) * .5;
    hairs.push(Array.from({ length: 6 }, (_, r) => { const t = r / 5, a = ang + bend * t; return anchor(x + Math.cos(a) * len * t, y + Math.sin(a) * len * t); }));
  }
  const marks = { folds, veins, rims, hairs };
  handMarkCache.set(mirror, marks);
  return marks;
}
// Lines on the hand from close up: creases over the knuckles, veins, fine hairs, nails, and the
// crossing lines of the skin's surface, which the shared zoom continues below about 4 cm.
function handDetail(pt, H, parts, px, mirror, veins = 1) {
  const fine = ease((px - 160) / 260);
  if (fine <= 0) return;
  const { dorsum, fingers, thumb } = parts, wid = (m, k) => z => m * pt.F / z * k;
  // Creases over the middle and end joints of each finger.
  fingers.forEach(({ tb, m }, i) => {
    if (!m.kept) return;
    for (const [ji, n, depth] of [[1, 4, .55], [2, 3, .4]]) {
      const sj = tb.jointS[ji];
      for (let c = 0; c < n; c++) {
        const s = sj + (c - (n - 1) / 2) * .012, path = [];
        for (let q = 0; q <= 8; q++) path.push([s + .006 * Math.sin(q / 8 * Math.PI) * (c % 2 ? 1 : -1), .25 + (q / 8 - .5) * .32 * mirror]);
        drawOn(pt, m, path, { ink: '#8a5a48', alpha: .38 * fine * depth, width: wid(.00028, 1) });
      }
    }
    // The fingernail, on the back of the last bone, with its paler free edge.
    const sTip = tb.jointS[3], poly = [];
    for (let q = 0; q < 14; q++) { const a = q / 14 * TAU; poly.push([sTip - .055 + .042 * Math.cos(a) + (Math.cos(a) > 0 ? .012 * Math.cos(a) : 0), .25 + .085 * Math.sin(a)]); }
    fillOn(pt, m, sTip - .05, .25, poly, '#e3b8a6', .75 * ease((px - 90) / 120), ['#a87562', .45, .8]);
  });
  if (thumb.m.kept) { // The thumb's nail, which faces out of the fist.
    const { tb, m } = thumb, sTip = tb.jointS[3], poly = [];
    for (let q = 0; q < 16; q++) { const a = q / 16 * TAU; poly.push([sTip - .055 + .042 * Math.cos(a) + (Math.cos(a) > 0 ? .012 * Math.cos(a) : 0), .25 + .09 * Math.sin(a)]); }
    fillOn(pt, m, sTip - .055, .25, poly, '#e2b6a4', .75 * ease((px - 60) / 90), ['#a06e5c', .5, 1]);
    const lun = []; for (let q = 0; q <= 8; q++) { const a = Math.PI / 2 + q / 8 * Math.PI; lun.push([sTip - .1 + .02 * Math.cos(a), .25 + .05 * Math.sin(a)]); }
    fillOn(pt, m, sTip - .1, .25, lun, '#f3dcd2', .5 * fine);
    for (let c = 0; c < 3; c++) { const s = tb.jointS[2] + (c - 1) * .015, path = []; for (let q = 0; q <= 8; q++) path.push([s, .1 + q / 8 * .3]); drawOn(pt, m, path, { ink: '#8a5a48', alpha: .3 * fine, width: wid(.0003, 1) }); }
  }
  if (dorsum.kept) {
    const marks = handMarks(mirror), a = fine * veins;
    for (const path of marks.folds) drawOn(pt, dorsum, path, { ink: '#855947', alpha: .26 * a, width: wid(.00027, 1) });
    for (const path of marks.veins) drawOn(pt, dorsum, path, { ink: '#788b83', alpha: .076 * a, width: wid(.0014, 1) });
    for (const path of marks.rims) drawOn(pt, dorsum, path, { ink: '#f3cdb0', alpha: .04 * a, width: wid(.0006, 1) });
    const hairs = ease((px - 450) / 500);
    if (hairs > 0) for (const path of marks.hairs) drawOn(pt, dorsum, path, { ink: '#5b4233', alpha: .32 * hairs, width: wid(.00005, 1) });
  }
}
// The normal lighting remains across the knuckles while the small central patch
// exposed to the microscope settles to its tone.
function paintHand(pt, H, poseName, mirror, sleeve, lead = false) {
  const fr = pt.frame(H.origin, H.a, H.b, H.n);
  if (pt.outside(fr, [-.05, 0, -.012, sleeve ? .37 : .14], 0, 0)) return null;
  const c = pt.cam(fr, [-.03, 0, .01]), px = pt.px(c, .19);
  if (px < 1.2) return null;
  if (px < 10) { // a few pixels: a single shaded blob
    const p = pt.scr(c); pt.item(c[2], ctx => { ctx.fillStyle = '#c99674'; ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(.6, px * .3), 0, TAU); ctx.fill(); });
    return { fr, px };
  }
  const parts = handParts(pt, fr, poseName, mirror);
  const even = lead && pt.gain && pt.even.flat > 0 ? pt.even.flat : 0, band = 1.6;
  let skin = SKIN_MAT;
  if (even) {
    // The point the explorer goes in at, in the camera; the camera's distance from it in that last
    // frame (city.js lensFor); and pixels there for a half-diagonal of the frame.
    const D = pt.cam(fr, DIVE), wide = .006 * Math.max(1, pt.w / pt.h);
    skin = { ...SKIN_MAT, flat: { x: D[0], y: D[1], z: D[2], d: wide * pt.F / pt.w, k: pt.F / (Math.hypot(pt.w, pt.h) / 2), band, reach: (1.2 + band) * even, to: pt.even.tone } };
  }
  // The mesh snapshots its texture weight while queuing the quads. Set it for
  // this frame, including the first one after a jump or a mesh detail change.
  parts.dorsum.relief = lead && px > 90 ? handMaterial(H) : null;
  parts.dorsum.texAlpha = parts.dorsum.relief ? ease((px - 90) / 720)
    : .76 * ease((px - 245) / 1300) * (lead && pt.gain ? 1 - pt.even.plain : 1);
  pt.mesh(fr, parts.dorsum, skin);
  // Where the fingers meet the back of the hand, the painter needs to know which lies in front:
  // seen from the back of the hand, the back of the hand; from anywhere else, the knuckles.
  const ol = Math.hypot(...fr.o) || 1, zl = Math.hypot(...fr.Z) || 1, facing = -dot(fr.o, fr.Z) / ol / zl;
  const fingerBias = lerp(.005, -.024, ease((facing - .18) / .34));
  for (const f of parts.fingers) pt.mesh(fr, f.m, skin, 0, fingerBias);
  pt.mesh(fr, parts.thumb.m, skin, 0, fingerBias);
  if (sleeve) pt.mesh(fr, parts.sleeve, JACKET);
  // Ribbing round the cuff.
  if (sleeve && px > 220) for (let q = 0; q < 40; q++) { const t = q / 40; drawOn(pt, parts.sleeve, [[.9, t], [1, t]], { ink: '#20323f', alpha: .35 * ease((px - 220) / 300), width: z => .002 * pt.F / z }); }
  handDetail(pt, H, parts, px, mirror, 1 - even);
  return { fr, px, parts };
}

// ── the lead ────────────────────────────────────────────────────────────────────────────────
// A flat nylon lead 16 mm wide, from inside the fist to the ring on the puppy's collar. It
// leaves the fist under the little finger, and its end shows past the thumb.
const LEAD = rgb('#d0503b');
function paintLead(pt, H, collar) {
  const at = (x, y, z) => H.at(x, y, z);
  const exit = at(-.012, .047, -.024), out = at(-.016, .11, -.065);
  const span = Math.hypot(collar[0] - exit[0], collar[1] - exit[1]);
  const mid = mix3(exit, collar, .55); mid[2] = Math.min(exit[2], collar[2]) - .04 - .16 * Math.min(1, span / 2);
  const path = [at(-.012, -.03, -.02), at(-.01, -.01, -.021), at(-.01, .01, -.022), at(-.011, .033, -.023)];
  const before = path.length;
  for (let k = 0; k <= 40; k++) { const t = k / 40, u = 1 - t; path.push(add(add(mul(exit, u * u * u), mul(out, 3 * u * u * t)), add(mul(mid, 3 * u * t * t), mul(collar, t * t * t)))); }
  // The strap's flat side faces the back of the hand in the fist, and turns to lie flat as it hangs.
  const flat = path.map((p, i) => {
    const T = unit3(sub(path[Math.min(i + 1, path.length - 1)], path[Math.max(i - 1, 0)])), k = clamp((i - before) / 10);
    const W0 = unit3(mix3(H.a, cross3(T, [0, 0, 1]), k)), W = unit3(sub(W0, mul(T, dot(W0, T))));
    return W;
  });
  const n = path.length - 1, fn = (s, t) => { const x = s * n, i = Math.min(n - 1, Math.floor(x)), f = x - i, c = mix3(path[i], path[i + 1], f), W = mix3(flat[i], flat[i + 1], f); return add(c, mul(W, (t - .5) * .016)); };
  const m = grid(fn, n, 1, false, () => LEAD, {});
  pt.mesh(pt.frame([0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]), m, STRAP);
  // Stitching along both edges, seen close up.
  const c = pt.cam(m.fr, path[before]), near = pt.px(c, .016);
  if (near > 40) for (const t of [.12, .88]) { const line = []; for (let k = 0; k <= 16; k++) line.push([k / 16 * .4, t]); drawOn(pt, m, line, { ink: '#8e2f24', alpha: .5 * ease((near - 40) / 60), width: z => .0007 * pt.F / z }); }
}

// ── the walker ──────────────────────────────────────────────────────────────────────────────
// A man 1.78 m tall in a knitted wool cap, a field jacket over a dark T-shirt, jeans and canvas
// shoes. He faces south (-v) and turns his head toward his puppy. His build is near the means of
// the US Army's survey of men (ANSUR II, 2012) scaled to his height: shoulder joints about 1.40 m
// up and 36 cm apart (shoulders about 40 cm across at the acromions), chest about 25 cm deep,
// hips about 35 cm across, crotch at 84 cm, knees at 50 cm, wrists at 84 cm with the arm hanging.
// His head is 23.6 cm from chin to crown, 1/7.5 of his height. Clothes add a centimeter or so.
// In the body's frame x is his left (+u), y his back (+v) and z up from the soles.
const JACKET_INK = rgb('#4b657a'), JACKET_DARK = rgb('#344c5e'), JACKET_LIGHT = rgb('#5a7489'), SHIRT = rgb('#2a2c31');
const JEANS = rgb('#2e3a50'), JEANS_LIGHT = rgb('#4b5b77'), CANVAS = rgb('#33405a'), SOLE = rgb('#d6d2c3'), FOXING = rgb('#3a3f4a');
const CAP_INK = rgb('#80858c'), CAP_CUFF = rgb('#6d7279'), HAIR = rgb('#2b201a'), FACE = rgb('#d3a185'), LIPS = rgb('#b57766');
const SEAM = '#22313d', STITCH = '#8a9aa6';
// He sways from the hips; the shoulders and everything above move the whole sway.
const lean = (sway, z) => sway * clamp((z - .85) / .55);

// A surface lofted through horizontal sections: [height, centre (y), half-width, half-depth in
// front, half-depth behind, squareness]. Smooth between them; s runs up, t round from his left.
function loft(rows) {
  const z0 = rows[0][0], z1 = rows[rows.length - 1][0], P = [1, 2, 3, 4, 5].map(i => profile(rows.map(r => [r[0], r[i]])));
  const sec = s => { const z = z0 + (z1 - z0) * s; return [z, P[0](z), Math.max(0, P[1](z)), Math.max(0, P[2](z)), Math.max(0, P[3](z)), P[4](z)]; };
  const fn = (s, t) => { const [z, cy, w, f, b, k] = sec(s), th = t * TAU, sn = Math.sin(th);
    return [w * spow(Math.cos(th), k), cy + (sn < 0 ? f : b) * spow(sn, k), z]; };
  return { fn, sec, z0, z1 };
}
function loftMesh(L, nS, nT, ink) {
  const A = new Float64Array((nS + 1) * 3);
  for (let i = 0; i <= nS; i++) { const [z, cy] = L.sec(i / nS); A[3 * i + 1] = cy; A[3 * i + 2] = z; }
  return grid(L.fn, nS, nT, true, ink, { A, E: Array.from({ length: nS + 1 }, (_, i) => i ? [0, 0, 1] : [0, 0, -1]) });
}
// The s, t of the point on a loft at height z and x across (signed), on its front or its back.
function loftST(L, x, z, back = false) {
  const s = (z - L.z0) / (L.z1 - L.z0), [, , w, , , k] = L.sec(s), c = spow(clamp(x / Math.max(1e-6, w), -1, 1), 1 / k), th = Math.acos(clamp(c, -1, 1));
  return [s, back ? th / TAU : 1 - th / TAU];
}

// The jacket: hip length with a drawstring hem, cut straight and a little loose, the shoulders
// sloping about 20° from the collar to the sleeves' seams.
const TORSO = loft([
  [.80, .004, .192, .132, .128, .8], [.86, .003, .184, .127, .124, .8], [.98, 0, .172, .12, .116, .8],
  [1.10, -.003, .174, .126, .119, .8], [1.21, -.004, .18, .135, .124, .78], [1.29, -.001, .186, .132, .126, .74],
  [1.34, .002, .2, .124, .124, .68], [1.39, .006, .214, .108, .114, .64], [1.43, .01, .208, .092, .1, .7], [1.46, .014, .168, .078, .086, .82], [1.48, .016, .122, .068, .074, .94], [1.495, .018, .086, .062, .064, 1],
]);
// Hips and seat in jeans, filling the jacket's hem from below.
const HIPS = loft([[.74, .01, .02, .02, .02, 1], [.77, .01, .125, .085, .098, .85], [.83, .008, .163, .104, .112, .8], [.92, .006, .162, .104, .108, .8], [1.02, .004, .15, .096, .1, .8]]);
// The jacket stands open from 1.315 m up, over a dark T-shirt: the torso's columns are laid out
// so that two of them run along the edges of the opening (each doubled, jacket on one side and
// shirt on the other), so the edges stay sharp at every level of detail. nB columns go round
// the jacket from the opening's right edge to its left, nV across the opening.
const VEE = z => clamp((z - 1.315) * .6, 0, .1);
function torsoTh(s, j, nB, nV) {
  const [z, , w, , , k] = TORSO.sec(s), hv = VEE(z), front = x => -Math.acos(clamp(spow(clamp(x / Math.max(1e-6, w), -1, 1), 1 / k), -1, 1));
  const thR = front(hv), thL = front(-hv);
  if (j <= nB) return thR + j / nB * (thL + TAU - thR);
  if (j <= nB + 1) return thL + TAU;
  if (j <= nB + 1 + nV) return front(hv * (-1 + 2 * (j - nB - 1) / nV)) + TAU;
  return thR + TAU;
}
function torsoMesh(nS, nB, nV) {
  const nT = nB + nV + 2, fn = (s, t) => TORSO.fn(s, torsoTh(s, t * nT, nB, nV) / TAU);
  const A = new Float64Array((nS + 1) * 3);
  for (let i = 0; i <= nS; i++) { const [z, cy] = TORSO.sec(i / nS); A[3 * i + 1] = cy; A[3 * i + 2] = z; }
  return grid(fn, nS, nT, true, (s, t, p) => { const j = Math.round(t * nT); return j > nB && j <= nB + 1 + nV && p[2] > 1.3 ? SHIRT : jacketInk(s, t, p); },
    { A, E: Array.from({ length: nS + 1 }, (_, i) => i ? [0, 0, 1] : [0, 0, -1]), layout: [nB, nV] });
}
// The s, t on the torso's mesh of the point at x across (signed) and height z, front or back.
function torsoST(m, x, z, back = false) {
  const [nB, nV] = m.layout, nT = nB + nV + 2, s = (z - TORSO.z0) / (TORSO.z1 - TORSO.z0), [, , w, , , k] = TORSO.sec(s), hv = VEE(z);
  const c = Math.acos(clamp(spow(clamp(x / Math.max(1e-6, w), -1, 1), 1 / k), -1, 1)), th = back ? c : -c;
  if (!back && Math.abs(x) < hv) return [s, (nB + 1 + (x / hv + 1) / 2 * nV) / nT];
  const thR = -Math.acos(clamp(spow(clamp(hv / w, -1, 1), 1 / k), -1, 1)), thL = -Math.PI - thR;
  const g = (((th - thR) % TAU) + TAU) % TAU / (thL + TAU - thR);
  return [s, clamp(g) * nB / nT];
}
function jacketInk(s, t, p) {
  const [x, y, z] = p;
  let c = mix3(JACKET_INK, JACKET_DARK, .4 * ease((.846 - z) / .02) + .2 * Math.exp(-(((z - .87) / .02) ** 2)));
  // Soft folds where the cloth hangs, and the bloused back above the hem.
  const fold = Math.sin(x * 55 + z * 7) * Math.sin(z * 19 - x * 9);
  return mix3(c, fold > 0 ? JACKET_LIGHT : JACKET_DARK, .14 * Math.abs(fold));
}
function hipInk(s, t, p) { return mix3(JEANS, JEANS_LIGHT, .25 * clamp(-Math.sin(t * TAU)) * ease((p[2] - .8) / .1)); }

// Legs in straight jeans, his weight on the right one, the left knee eased forward. The feet
// stand a stride apart, the left behind, both turned out about 7°.
const FEET = { [1]: [.1, .068], [-1]: [-.1, -.07] };
function legTube(side) {
  const x = side * .093, [ax, ay] = FEET[side], knee = side > 0 ? -.03 : -.012;
  return tube([[x, .014, .955], [x * 1.02, .002, .74], [x + side * .004, knee, .5], [(x + ax) / 2, (knee + ay) / 2 - .004, .29], [ax, ay, .082]],
    [[.088, .093], [.077, .081], [.06, .062], [.057, .058], [.056, .056]], [1, 0, 0], { capStart: true, capEnd: false, samples: 40, fillet: 1.4 });
}
function legInk(tb, side) {
  return (s, t) => {
    const front = clamp(Math.sin(t * TAU)), along = s * tb.L;
    // Denim pales where it wears: down the front of the thighs and over the knees.
    const wear = front * (.55 * Math.exp(-(((along - .2) / .12) ** 2)) + .45 * Math.exp(-(((along - .47) / .05) ** 2)));
    return mix3(mix3(JEANS, JEANS_LIGHT, wear), [.17, .2, .27], .25 * clamp(-Math.sin(t * TAU)));
  };
}
// A low canvas shoe 28.5 cm long (a US men's 10) with a rubber sole 2.2 cm deep and toe cap.
const SHOE_L = .285;
const shoeW = profile([[0, .034], [.1, .038], [.3, .041], [.55, .05], [.72, .051], [.86, .046], [1, .036]]);
const shoeH = profile([[0, .07], [.12, .078], [.3, .077], [.5, .066], [.7, .05], [.88, .041], [1, .033]]);
const round01 = x => { x = clamp(x); return Math.sqrt(x * (2 - x)); };
function shoeLocal(s, t) {
  const th = t * TAU, sn = Math.sin(th), r = round01(s / .07) * round01((1 - s) / .12), w = shoeW(s) * r, hh = shoeH(s) / 2 * (1 - .3 * clamp((s - .85) / .15) * (1 - r));
  return [w * spow(Math.cos(th), .6), s * SHOE_L, hh + hh * spow(sn, sn < 0 ? .3 : .8)];
}
function shoeFrame(side) {
  const turn = side * .12, f = [Math.sin(turn), -Math.cos(turn), 0], a = [-f[1], f[0], 0], [ax, ay] = FEET[side];
  return { o: [ax - f[0] * .07, ay - f[1] * .07, 0], f, a };
}
function shoeMesh(side, k) {
  const { o, f, a } = shoeFrame(side), nS = cut(18, k, 8);
  const fn = (s, t) => { const [x, y, z] = shoeLocal(s, t); return [o[0] + f[0] * y + a[0] * x, o[1] + f[1] * y + a[1] * x, z]; };
  const A = new Float64Array((nS + 1) * 3);
  for (let i = 0; i <= nS; i++) { const y = i / nS * SHOE_L; A[3 * i] = o[0] + f[0] * y; A[3 * i + 1] = o[1] + f[1] * y; A[3 * i + 2] = .03; }
  return grid(fn, nS, cut(20, k, 10), true, (s, t, p) => p[2] < .021 ? SOLE : p[2] < .027 ? FOXING : s > .84 && p[2] < .043 ? SOLE : CANVAS, { A });
}
// The neck, and the jacket's stand collar, open at the throat.
const NECK = tube([[0, .022, 1.43], [0, .016, 1.5], [.004, .012, 1.585]], [[.06, .058], [.056, .056], [.052, .054]], [1, 0, 0], { capStart: false, capEnd: false, samples: 8 });
const GAP = .5;
function collarFn(s, t) {
  const th = -Math.PI / 2 + GAP + t * (TAU - 2 * GAP), sn = Math.sin(th), front = clamp(-sn);
  const rx = .07 + .012 * s + .006 * front * s, ry = .063 + .011 * s;
  return [rx * Math.cos(th), .02 + ry * sn, 1.482 - .01 * front + s * (.066 - .022 * front)];
}
// Which rows of a mesh can show their lining: the first and last few, at its open ends.
const openEnds = (n, a, b) => Uint8Array.from({ length: n }, (_, i) => i < a || i >= n - b ? 1 : 0);
const bodyCache = new Map();
// The parts that keep their shape (the painter leans them with his sway), at a level of detail.
function bodyParts(level) {
  if (bodyCache.has(level)) return bodyCache.get(level);
  const k = level, parts = [];
  const torso = torsoMesh(cut(26, k, 8), cut(32, k, 12), cut(6, k, 2));
  torso.innerRows = openEnds(torso.nS, 2, 2);
  parts.push({ m: torso, mat: JACKET, name: 'torso' });
  // The hips and the tops of the legs lie under the jacket: in the painter's sort they give way to it.
  parts.push({ m: loftMesh(HIPS, cut(8, k, 4), cut(28, k, 10), hipInk), mat: DENIM, bias: -.03 });
  const legs = [];
  for (const side of [-1, 1]) {
    const tb = legTube(side), nS = cut(28, k, 6), m = tubeMesh(tb, nS, cut(20, k, 8), legInk(tb, side));
    m.rowBias = Float64Array.from({ length: nS }, (_, i) => -.03 * (1 - ease((((i + .5) / nS) * tb.L - tb.r0 - .1) / .06)));
    m.innerRows = openEnds(nS, 0, 2);
    legs.push({ tb, m, side }); parts.push({ m, mat: DENIM });
    parts.push({ m: shoeMesh(side, k), mat: SHOE_MAT, bias: .004, shoe: side });
  }
  const nc = cut(4, k, 2), collar = grid(collarFn, nc, cut(26, k, 10), false, (s, t) => mix3(JACKET_DARK, JACKET_INK, .35 * s),
    { A: Float64Array.from({ length: (nc + 1) * 3 }, (_, q) => q % 3 === 1 ? .018 : q % 3 === 2 ? 1.47 + .03 * Math.floor(q / 3) / nc : 0) });
  // The collar's lowest row and the neck's ends lie inside the jacket and the head: in a tie
  // they give way, so the line where they meet stays clean.
  collar.rowBias = Float64Array.from({ length: nc }, (_, i) => i ? 0 : -.02);
  parts.push({ m: collar, mat: JACKET });
  const nn = cut(6, k, 3), neck = tubeMesh(NECK, nn, cut(16, k, 8), () => mix3(FACE, SKIN_RED, .12));
  neck.rowBias = Float64Array.from({ length: nn }, (_, i) => -.03 * (i === 0 || i === nn - 1 ? 1 : .3));
  parts.push({ m: neck, mat: SKIN_MAT });
  const out = { parts, torso, legs, collar };
  bodyCache.set(level, out);
  return out;
}
const SHOE_MAT = { wrap: [.2, .2, .2], spec: .04, gloss: 10, rim: .12, glow: .02 };

// A sleeve from inside the shoulder to the cuff at the wrist: one tube, bent at the elbow, the
// deltoid round under the cloth, the forearm fuller below the elbow. Seen from any side it is
// joined to the shoulder (its dome lies inside the jacket's) and to the hand (the wrist goes
// into the cuff).
const UPPER_TB = tube([[0, 0, 0], [UPPER * .45, 0, 0], [UPPER, 0, 0]], [[.064, .061], [.057, .055], [.052, .051]], [0, 1, 0], { samples: 24 });
const FORE_TB = tube([[-.36, 0, 0], [-.27, 0, .001], [-.104, 0, .003]], [[.049, .048], [.05, .047], [.045, .041]], [0, 1, 0], { capEnd: false, samples: 24 });
// His right arm holds a cup of coffee in front of him: the upper arm hangs a little forward, the
// elbow bent so the forearm comes forward and in, a little above level (shoulder to elbow 30 cm,
// elbow to the cuff 25.5 cm).
const RIGHT_E = [-.035, -.05, -.296], RIGHT_C = [.012, -.298, -.262];
const RIGHT_TB = tube([[0, 0, 0], mix3([0, 0, 0], RIGHT_E, .45), RIGHT_E, mix3(RIGHT_E, RIGHT_C, .35), RIGHT_C],
  [[.064, .061], [.057, .055], [.049, .048], [.05, .047], [.045, .041]], [1, 0, 0], { capEnd: false, fillet: 1.2, samples: 48 });
function sleeveMesh(tb, k, n, { shoulder = false, cuff = false } = {}) {
  const sCuff = cuff ? 1 - .05 / tb.L : 2, nS = cut(n, k, 6);
  const m = tubeMesh(tb, nS, cut(20, k, 9), (s, t) => s > sCuff ? mix3(JACKET_DARK, JACKET_INK, .3) : mix3(JACKET_INK, JACKET_DARK, .25 * clamp(-Math.cos(t * TAU))));
  // Where the sleeve is set into the shoulder the jacket's own surface wins a tie.
  // Down the upper arm, where it lies against the jacket's side, the same.
  if (shoulder) m.rowBias = Float64Array.from({ length: nS }, (_, i) => -.02 * (1 - ease(((i + .5) / nS * tb.L - tb.r0 - .2) / .1)));
  // At the elbow the forearm's sleeve comes out of the upper one's rounded end.
  if (tb === FORE_TB) m.rowBias = Float64Array.from({ length: nS }, (_, i) => (i + .5) / nS * tb.L < tb.r0 + .03 ? -.01 : 0);
  m.innerRows = openEnds(nS, 0, cuff ? 2 : 0);
  return m;
}
const upperSleeve = k => cached('upperSleeve' + k, () => sleeveMesh(UPPER_TB, k, 16, { shoulder: true }));
const foreSleeve = k => cached('foreSleeve' + k, () => sleeveMesh(FORE_TB, k, 16, { cuff: true }));
const rightSleeve = k => cached('rightSleeve' + k, () => sleeveMesh(RIGHT_TB, k, 32, { shoulder: true, cuff: true }));
// The arm that holds the cup, swinging a little with his sway; the hand's back turned out to his
// right, its knuckles' line about upright, so the cup stands up in it.
function rightArm(actor) {
  const { sway } = actor, time = actor.time ?? 0, swing = .02 * Math.sin(time * .98 + .5);
  const S = [-.19 + sway, .012, 1.385], c = Math.cos(swing), s = Math.sin(swing);
  const rot = p => [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c];
  const E = add(S, rot(RIGHT_E)), C = add(S, rot(RIGHT_C));
  const a = unit3(add(unit3(sub(C, E)), [0, 0, -.08])), n0 = [-1, -.08, -.2], n = unit3(sub(n0, mul(a, dot(n0, a)))), b = cross3(n, a);
  return { S, E, C, swing, H: { a, b, n, origin: sub(add(C, mul(a, .104)), mul(n, .003)) } };
}
// A plain paper hot cup, 12 fl oz: about 9 cm across the rim, 6 cm across the base and 11 cm
// tall, with a corrugated card sleeve round its middle and a white sip lid; no print on any of it.
// [radius, height] up its profile from the middle of the base to the middle of the lid, in the
// cup's frame (z up its axis, 0 at the grip).
const CUP = [[0, -.066], [.029, -.066], [.03, -.062], [.034, -.032], [.0355, -.03], [.0385, .012], [.0375, .014], [.042, .036], [.044, .044], [.0455, .046],
  [.047, .048], [.047, .056], [.044, .058], [.041, .06], [.04, .066], [.03, .068], [.012, .068], [0, .068]];
const CUP_SLEEVE = [-.031, .013];
function cupMesh(k) {
  return cached('cup' + k, () => {
    const n = CUP.length - 1, cum = [0];
    for (let i = 1; i <= n; i++) cum.push(cum[i - 1] + Math.hypot(CUP[i][0] - CUP[i - 1][0], CUP[i][1] - CUP[i - 1][1]));
    const at = s => { const d = s * cum[n]; let i = 1; while (i < n && cum[i] < d) i++; const f = (d - cum[i - 1]) / Math.max(1e-9, cum[i] - cum[i - 1]); return [lerp(CUP[i - 1][0], CUP[i][0], f), lerp(CUP[i - 1][1], CUP[i][1], f)]; };
    const nS = Math.max(14, Math.round(34 * k)), nT = cut(28, k, 10), A = new Float64Array((nS + 1) * 3);
    return grid((s, t) => { const [r, z] = at(s), th = t * TAU; return [r * Math.cos(th), r * Math.sin(th), z]; }, nS, nT, true, (s, t, p) => {
      const z = p[2];
      if (z > .046) return CUP_LID;
      if (z >= CUP_SLEEVE[0] && z <= CUP_SLEEVE[1] && Math.hypot(p[0], p[1]) > .03) return mix3(CUP_CARD, CUP_CARD_DARK, .25 * Math.abs(z - (CUP_SLEEVE[0] + CUP_SLEEVE[1]) / 2) / .022);
      return z < -.064 ? mix3(CUP_PAPER, [.6, .58, .55], .3) : CUP_PAPER;
    }, { A });
  });
}
const CUP_PAPER = rgb('#efebe2'), CUP_CARD = rgb('#a57a4e'), CUP_CARD_DARK = rgb('#8d6640'), CUP_LID = rgb('#f3f1ec');
const PAPER = { wrap: [.35, .3, .28], spec: .05, gloss: 10, rim: .1, glow: .03 };
// The cup in his right hand, its axis along the knuckles' line (up), held against the palm.
function paintCup(pt, H) {
  const o = add(add(add(H.origin, mul(H.a, -.014)), mul(H.b, .006)), mul(H.n, -.061));
  const up = unit3(H.b), x = unit3(sub(H.a, mul(up, dot(H.a, up)))), y = cross3(up, x);
  const fr = pt.frame(o, x, y, up), c = pt.cam(fr, [0, 0, 0]), px = pt.px(c, .13);
  if (px < 1.5 || pt.outside(fr, [0, 0, 0, .10], 0, 0)) return;
  if (px < 8) { const p = pt.scr(c); pt.item(c[2], ctx => { ctx.fillStyle = '#e9e5dc'; ctx.fillRect(p[0] - px * .3, p[1] - px * .45, px * .6, px * .9); }); return; }
  const k = detailFor(px * 3);
  pt.mesh(fr, cupMesh(k), PAPER);
}
// His head, turned 24° toward the dog and tipped 12° down. 23.6 cm from chin to crown, 15 cm
// across and 19.5 cm front to back (ANSUR II means).
const YAW = 24 * Math.PI / 180, PITCH = 12 * Math.PI / 180;
function headFrame(actor) {
  const face0 = [Math.sin(YAW), -Math.cos(YAW), 0], face = add(mul(face0, Math.cos(PITCH)), [0, 0, -Math.sin(PITCH)]);
  const up = add([0, 0, Math.cos(PITCH)], mul(face0, Math.sin(PITCH))), left = cross3(face, up).map(v => -v);
  // His left (x), back (y) and up (z) in street axes.
  return { origin: [actor.u + actor.sway + .006, actor.v - .008, actor.z + 1.652], X: unit3(left), Y: mul(face, -1), Z: up };
}
/** Where his breath leaves him (between the lips, street coordinates) and the way his face is
 * turned (u, v): street-detail.js draws it on a cold evening. */
export function mouthPoint(actor) {
  const H = headFrame(actor), f = mul(H.Y, -1);
  return { at: add(add(H.origin, mul(f, .1)), mul(H.Z, -.065)), face: unit3([f[0], f[1], 0]).slice(0, 2) };
}
// A head: a sphere stretched to the head's proportions, the jaw and chin narrowed, the face
// flattened, the back of the skull full. s from crown to chin, t round from his left.
const HR = [.075, .097, .118];
function headFn(s, t) {
  const th = s * Math.PI, ph = t * TAU, st = Math.sin(th), ct = Math.cos(th);
  let x = st * Math.cos(ph), y = st * Math.sin(ph), z = ct;
  const front = clamp(-y), low = clamp(-z);
  const high = clamp(z);
  x *= HR[0] * (1 - .24 * low * low - .1 * front * low) * (1 + .16 * high * (1 - high) + .04 * high * (1 - front));
  y *= HR[1] * (y < 0 ? .9 - .1 * low * (1 - Math.abs(x) / HR[0]) : 1 - .35 * low) * (1 + .1 * high * (1 - high));
  z *= z < 0 ? .126 * (1 - .07 * (1 - front)) : .11;
  // The brow ridge, the cheekbones and the chin; the eyes sit a little deeper.
  const ex = Math.abs(x);
  y -= .005 * front * Math.exp(-(((z - .026) / .01) ** 2)) + .004 * front * Math.exp(-(((z + .1) / .012) ** 2));
  y += .004 * front * Math.exp(-(((z - .002) / .01) ** 2) - (((ex - .033) / .014) ** 2));
  x += Math.sign(x) * .003 * Math.exp(-(((z + .012) / .016) ** 2)) * clamp(front * 2);
  // The nose, about 5 cm from its root to the base and 2 cm out at the tip, its wings 3.4 cm across.
  const f2 = clamp(front * 1.6), hw = NOSE_W(z);
  y -= f2 * (NOSE_P(z) * Math.exp(-((x / hw) ** 2)) + .006 * Math.exp(-(((ex - .012) / .0055) ** 2) - (((z + .037) / .006) ** 2)));
  // The lips, the upper a little ahead of the lower, and the chin's point.
  y -= f2 * (.004 * Math.exp(-(((z + .06) / .006) ** 2) - ((x / .024) ** 4)) + .003 * Math.exp(-(((z + .071) / .006) ** 2) - ((x / .021) ** 4)));
  return [x, y, z];
}
const NOSE_P = profile([[-.047, 0], [-.042, .006], [-.036, .016], [-.029, .019], [-.016, .013], [0, .008], [.014, .005], [.03, 0]]);
const NOSE_W = profile([[-.047, .01], [-.04, .013], [-.031, .0105], [-.02, .008], [0, .0065], [.02, .006]]);
// The head's grid runs closer together over the face, where its shape changes fastest.
const warpS = s => s + .45 * Math.sin(TAU * s) / TAU, warpT = u => u - .6 * Math.sin(TAU * (u - .75)) / TAU;
const unwarp = (w, d, x) => { let u = x; for (let q = 0; q < 6; q++) u -= (w(u) - x) / d(u); return u; };
const headInv = (s, t) => [unwarp(warpS, u => 1 + .45 * Math.cos(TAU * u), s), unwarp(warpT, u => 1 - .6 * Math.cos(TAU * (u - .75)), t)];
// Where on the head a direction from its middle comes out (for features).
const headST = (x, y, z) => { const n = Math.hypot(x / HR[0], y / HR[1], z / HR[2]), th = Math.acos(clamp(z / HR[2] / n, -1, 1)), ph = Math.atan2(y / HR[1], x / HR[0]); return [th / Math.PI, ((ph / TAU) + 1) % 1]; };
// The cap comes down to about 3 cm above the brows, over the tops of the ears and low at the back.
const capEdge = t => { const sn = Math.sin(t * TAU); return .4 - .07 * clamp(-sn) + .07 * clamp(sn); };
// Short hair shows below the cap: at the temples, as sideburns, round the ears and at the nape.
const hairLow = profile([[-.04, .08], [-.03, .04], [-.02, -.012], [0, -.016], [.03, -.036], [.06, -.066], [.1, -.078]]);
function headInk(s, t) {
  const [x, y, z] = headFn(s, t), ex = Math.abs(x), front = clamp(-y / .085);
  let c = FACE;
  // Warmer over the cheeks, nose and ears; shade in the eye sockets; a little stubble.
  c = mix3(c, SKIN_RED, .18 * front * Math.exp(-(((z + .03) / .025) ** 2) - (((ex - .045) / .02) ** 2)) + .08 * front * Math.exp(-(((z + .03) / .012) ** 2) - ((ex / .01) ** 2)));
  c = mix3(c, [.6, .42, .36], .16 * front * Math.exp(-(((z - .002) / .012) ** 2) - (((ex - .034) / .02) ** 2)));
  c = mix3(c, LIPS, .55 * front * Math.exp(-(((z + .063) / .006) ** 2) - ((ex / .022) ** 4)));
  const hair = ease((z - hairLow(y)) / .008) * ease((y + .028) / .01);
  return mix3(c, HAIR, hair);
}
function capFn(s, t) {
  const edge = capEdge(t), th = s * edge, p = headFn(th, t), f = th / edge;
  // Knit about 6 mm thick, a soft fullness at the crown and the turned-up cuff, doubled.
  const cuff = ease((f - .66) / .04), puff = 1.075 + .03 * cuff + .02 * (1 - f) * f * 2;
  return [p[0] * puff, p[1] * puff, p[2] * puff + .004 * (1 - f) ** 2];
}
const headCache = new Map();
function headParts(k) {
  if (headCache.has(k)) return headCache.get(k);
  const zero = n => new Float64Array((n + 1) * 3), hs = cut(22, k, 9), cs = cut(12, k, 4), parts = { extra: [] };
  parts.head = grid((s, t) => headFn(warpS(s), warpT(t)), hs, cut(32, k, 13), true, (s, t) => headInk(warpS(s), warpT(t)), { A: zero(hs), fn: headFn, inv: headInv });
  parts.cap = grid(capFn, cs, cut(30, k, 12), true, s => s > .67 ? CAP_CUFF : CAP_INK, { A: zero(cs) });
  for (const side of [-1, 1]) {
    // Ears, 6 cm long, their tops level with the brows.
    const ear = tube([[side * .073, .011, .016], [side * .079, .018, .002], [side * .077, .014, -.016], [side * .072, .007, -.026]], [[.015, .007], [.017, .007], [.015, .007], [.011, .006]], [0, 1, 0], { samples: 16 });
    parts.extra.push(tubeMesh(ear, cut(8, k, 4), cut(10, k, 6), () => mix3(FACE, SKIN_RED, .35)));
  }
  headCache.set(k, parts);
  return parts;
}
function paintHead(pt, actor, px) {
  const hf = headFrame(actor), fr = pt.frame(hf.origin, hf.X, hf.Y, hf.Z);
  if (pt.outside(fr, [0, -.015, 0, .20], 0, 0)) return;
  const k = detailFor(Math.max(px * 5, 60)), parts = headParts(k), { head, cap } = parts;
  // The face takes a little more of the signs' and the street's light than the hand does (its
  // lower half faces down and away from the lamps), so it reads as the same skin.
  pt.mesh(fr, head, FACE_MAT);
  pt.mesh(fr, cap, { ...CLOTH, rim: .2, inner: rgb('#3d4045') });
  for (const m of parts.extra) pt.mesh(fr, m, SKIN_MAT);
  const feat = ease((px - 14) / 22), wd = m => z => m * pt.F / z;
  if (feat <= 0) return;
  for (const side of [-1, 1]) {
    // An eye 3 cm wide: the white mostly in shade, a brown iris under the upper lid, the lids.
    const [s0, t0] = headST(side * .034, -.09, .002), white = [], iris = [], lid = [];
    for (let q = 0; q < 14; q++) { const a = q / 14 * TAU, up = Math.sin(a) < 0; white.push([s0 + (up ? .011 : .009) * Math.sin(a), t0 + .024 * Math.cos(a) * side + (up ? .004 : -.002) * side * (1 - Math.abs(Math.cos(a)))]); }
    fillOn(pt, head, s0, t0, white, '#cdbdb2', .8 * feat);
    for (let q = 0; q < 12; q++) { const a = q / 12 * TAU; iris.push([s0 + .0015 + .0085 * Math.sin(a), t0 + .0075 * Math.cos(a) * side + .002 * side]); }
    fillOn(pt, head, s0, t0 + .001 * side, iris, '#3b2a20', feat);
    for (let q = 0; q <= 8; q++) { const a = Math.PI + q / 8 * Math.PI; lid.push([s0 + .011 * Math.sin(a) - .001, t0 + .025 * Math.cos(a) * side]); }
    drawOn(pt, head, lid, { ink: '#3a2620', alpha: .9 * feat, width: wd(.0022) });
    drawOn(pt, head, lid.map(([s, t]) => [s - .012, t]), { ink: '#8a5a4a', alpha: .35 * feat, width: wd(.0012) });
    const brow = []; for (let q = 0; q <= 7; q++) brow.push([s0 - .045 - .012 * Math.sin(q / 7 * Math.PI * .9), t0 + (q / 7 - .35) * .058 * side]);
    drawOn(pt, head, brow, { ink: '#2f221c', alpha: .9 * feat, width: wd(.0065) });
    // The nostril, and the fold from the nose to the corner of the mouth.
    const [sn, tn] = headST(side * .0075, -.09, -.043), nos = [];
    for (let q = 0; q < 8; q++) { const a = q / 8 * TAU; nos.push([sn + .003 * Math.sin(a), tn + .0055 * Math.cos(a)]); }
    fillOn(pt, head, sn, tn, nos, '#5e3a30', .8 * feat);
    const fold = []; for (let q = 0; q <= 6; q++) { const g = q / 6; fold.push(headST(side * (.018 + .012 * g), -.088 + .006 * g, -.04 - .03 * g)); }
    drawOn(pt, head, fold, { ink: '#9a6a56', alpha: .35 * feat, width: wd(.0018) });
  }
  // The mouth, 5 cm wide: the line between the lips and the lower lip's lit edge.
  const mouth = []; for (let q = 0; q <= 10; q++) { const g = q / 10 - .5; mouth.push(headST(g * .05, -.087 + .012 * g * g, -.064 + .004 * g * g)); }
  drawOn(pt, head, mouth, { ink: '#5d342c', alpha: .85 * feat, width: wd(.0022) });
  const lower = []; for (let q = 0; q <= 8; q++) { const g = q / 8 - .5; lower.push(headST(g * .034, -.087, -.072)); }
  drawOn(pt, head, lower, { ink: '#d39a86', alpha: .35 * feat, width: wd(.002) });
  // The cap's knit: ribs all round, the fold of the cuff and a seam to the crown.
  const knit = ease((px - 45) / 60);
  if (knit > 0) {
    for (let q = 0; q < 64; q++) drawOn(pt, cap, [[.69, q / 64], [.84, q / 64], [1, q / 64]], { ink: '#4f5358', alpha: .45 * knit, width: wd(.0016) });
    drawOn(pt, cap, Array.from({ length: 41 }, (_, q) => [.665, q / 40]), { ink: '#4a4e53', alpha: .7 * knit, width: wd(.0025) });
    for (let q = 0; q < 6; q++) drawOn(pt, cap, Array.from({ length: 8 }, (_, r) => [.06 + r / 7 * .55, q / 6 + .02]), { ink: '#5d6166', alpha: .3 * knit, width: wd(.0015) });
  }
}

// Seams, pockets and stitching on his clothes, painted on their surfaces once he is big enough.
function paintClothes(pt, B, arms, tall) {
  const show = ease((tall - 110) / 90);
  if (show <= 0) return;
  const { torso, legs } = B, wd = m => z => m * pt.F / z, on = (m, pts, ink, a, width) => drawOn(pt, m, pts, { ink, alpha: a * show, width: wd(width) });
  const line = (pts, ink, a, width, back) => on(torso, pts.map(([x, z]) => torsoST(torso, x, z, back)), ink, a, width);
  const run = (x0, z0, x1, z1, n = 8) => Array.from({ length: n + 1 }, (_, q) => [lerp(x0, x1, q / n), lerp(z0, z1, q / n)]);
  if (torso.kept) {
    // The zip under its storm flap, up the middle to where the jacket stands open.
    line(run(0, .805, 0, 1.315, 12), SEAM, .8, .003);
    line(run(.016, .805, .016, 1.31, 12), '#6f8798', .35, .0015);
    for (const side of [-1, 1]) {
      line(run(0, 1.315, side * .1, 1.48, 6), '#1f2c36', .85, .0035);
      // Flap pockets on the chest and lower down, each a little darker under its flap.
      for (const [x0, x1, z0, z1, fz] of [[.045, .15, 1.155, 1.285, 1.25], [.035, .165, .87, 1.025, .99]]) {
        const box = [...run(side * x0, z1, side * x1, z1, 4), ...run(side * x1, z1, side * x1, fz, 2), ...run(side * x1, fz, side * x0, fz, 4), ...run(side * x0, fz, side * x0, z1, 2)];
        const [s0, t0] = torsoST(torso, side * (x0 + x1) / 2, (fz + z1) / 2);
        fillOn(pt, torso, s0, t0, box.map(([x, z]) => torsoST(torso, x, z)), '#3b5265', .75 * show, [SEAM, .7 * show, Math.max(.6, wd(.002)(pt.on(torso, s0, t0)[2]))]);
        line(run(side * x0, fz, side * x0, z0, 4), SEAM, .55, .002); line(run(side * x1, fz, side * x1, z0, 4), SEAM, .55, .002);
        line(run(side * x0, z0, side * x1, z0, 4), SEAM, .4, .002);
      }
      // Side seams, and the yoke across the back.
      on(torso, Array.from({ length: 9 }, (_, q) => torsoST(torso, side * .3, .81 + q * .065, true)), SEAM, .5, .0025);
    }
    line(run(-.17, 1.365, .17, 1.365, 10), SEAM, .5, .0025, true);
    // The drawstring channel round the hem.
    on(torso, Array.from({ length: 33 }, (_, q) => [(.846 - TORSO.z0) / (TORSO.z1 - TORSO.z0), q / 32]), SEAM, .6, .003);
  }
  // Sleeves: the seam where each is set into the shoulder, the cuff's edge and its tab, and
  // creases in the crook of the elbow.
  for (const { tb, m, shoulder, cuff, elbow } of arms) {
    if (!m.kept) continue;
    if (shoulder) on(m, Array.from({ length: 25 }, (_, q) => [(tb.r0 + .05) / tb.L, q / 24]), SEAM, .55, .0025);
    if (cuff) { const sCuff = 1 - .05 / tb.L; on(m, Array.from({ length: 25 }, (_, q) => [sCuff, q / 24]), SEAM, .6, .0025); on(m, [[sCuff + .004, .2], [.997, .2]], SEAM, .5, .004); }
    if (elbow) {
      const f = tb.at(elbow), mid = tb.at((elbow + 1) / 2).c, inward = sub(mid, f.c), ang = Math.atan2(dot(inward, f.U), dot(inward, f.S)) / TAU;
      for (let q = 0; q < 3; q++) on(m, Array.from({ length: 7 }, (_, r) => [elbow + q * .03 + .01 * Math.sin(r / 6 * Math.PI), ang + (r / 6 - .5) * .28]), '#2a3b48', .45, .002);
    }
  }
  // Jeans: the outer and inner seams, creases behind the knees, the hems' stitching.
  for (const { tb, m, side } of legs) {
    if (!m.kept) continue;
    const outer = side > 0 ? 0 : .5;
    on(m, Array.from({ length: 13 }, (_, q) => [.06 + q / 12 * .93, outer]), '#7d8aa3', .35, .0018);
    on(m, Array.from({ length: 9 }, (_, q) => [.45 + q / 8 * .54, outer + .5]), '#1c2333', .4, .0018);
    for (let q = 0; q < 3; q++) on(m, Array.from({ length: 7 }, (_, r) => [tb.jointS[2] + (q - 1) * .03 + .01 * Math.sin(r / 6 * Math.PI), .75 + (r / 6 - .5) * .3]), '#1e2638', .4, .002);
    on(m, Array.from({ length: 25 }, (_, q) => [.985, q / 24]), '#a08a5a', .4, .0012);
  }
  // Laces on the shoes.
  if (tall > 380) for (const p of B.parts) if (p.shoe && p.m.kept) {
    const lace = []; for (let q = 0; q <= 8; q++) lace.push([.42 + q * .036, .25 + (q % 2 ? .05 : -.05)]);
    on(p.m, lace, '#d8d4c8', .8, .0035);
  }
}

// Keep the already projected, visible hand quads only when there is a leaf behind
// the hand. The same silhouette gates its note and bracket; no canvas readback.
function keepHandSilhouette(hit, items, first = 0) {
  if (!hit) return;
  const faces = items.slice(first).filter(q => q.m);
  hit.covers = (x, y) => {
    let s;
    const crosses = (a, b) => {
      a *= 2; b *= 2;
      return (s[a+1] > y) !== (s[b+1] > y) && x < s[a] + (s[b]-s[a]) * (y-s[a+1]) / (s[b+1]-s[a+1]);
    };
    return faces.some(q => {
      s = q.m.S;
      return crosses(q.k0,q.k1) ^ crosses(q.k1,q.k2) ^ crosses(q.k2,q.k3) ^ crosses(q.k3,q.k0);
    });
  };
}
// Once the hand fills the frame, draw just its curved, lit, textured surface.
export function drawLeadHand(ctx, actor, at, near, focal, w, h, handHit = null) {
  const pt = new Painter(at, w, h, focal, near), H = handFrame(actor);
  H.origin = actor.hand; pt.gain = exposure(pt, actor);
  paintHand(pt, H, 'fist', 1, false, true);
  keepHandSilhouette(handHit, pt.items);
  pt.flush(ctx, 1);
}
// The whole walker. Returns his box on screen, or null when none of him is in view.
export function drawWalker(ctx, actor, at, scr, near, focal, w, h, alpha, handHit = null) {
  const { u, v, z, sway } = actor, pt = new Painter(at, w, h, focal, near);
  const body = pt.frame([u, v, z], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  const mid = pt.cam(body, [0, 0, 1]), tall = pt.px(mid, 1.78);
  // Far away a few strokes are enough, and cheap.
  if (tall < 24 && mid[2] > near * 4) return drawTiny(ctx, actor, at, scr, near, focal, w, h, alpha);
  pt.gain = exposure(pt, actor);
  const H = handFrame(actor); H.origin = actor.hand;
  const hand = pt.frame(H.origin, H.a, H.b, H.n);
  if (pt.px(pt.cam(hand, DIVE), .09) > 160) pt.hideBehindHand(hand);
  const B = bodyParts(detailFor(tall));
  for (const p of B.parts) pt.mesh(body, p.m, p.mat, sway, p.bias || 0);
  // The sleeves, cut each frame, as finely as their nearest part needs.
  const local = p => [p[0] - u, p[1] - v, p[2] - z];
  const R = rightArm(actor), RH = { ...R.H, origin: add([u, v, z], R.H.origin) };
  // Each piece of sleeve is rigid in a frame of its own, so its mesh is cut once per level of
  // detail and only turned into place each frame.
  const arms = [];
  { // The lead arm: the upper sleeve from the shoulder to the elbow (always 32 cm), and the
    // forearm's, which moves with the hand. Their rounded ends overlap inside the elbow.
    const S = leftShoulder(actor), X = unit3(sub(H.elbow, S)), Y = unit3(cross3(X, [1, 0, 0])), Z = cross3(X, Y);
    const up = pt.frame(S, X, Y, Z), k = Math.max(partLevel(pt, up, [0, 0, 0], .3, 14), partLevel(pt, up, [UPPER, 0, 0], .3, 14));
    const m = upperSleeve(k); pt.mesh(up, m, JACKET);
    arms.push({ tb: UPPER_TB, m, shoulder: true });
    const fr = pt.frame(H.origin, H.a, H.b, H.n), kf = Math.max(partLevel(pt, fr, [-.36, 0, 0], .26, 14), partLevel(pt, fr, [-.104, 0, 0], .26, 14));
    const mf = foreSleeve(kf); pt.mesh(fr, mf, JACKET);
    arms.push({ tb: FORE_TB, m: mf, cuff: true, elbow: FORE_TB.r0 / FORE_TB.L + .03 });
  }
  { // The arm at his side, one sleeve swinging about the shoulder.
    const c = Math.cos(R.swing), sn = Math.sin(R.swing), fr = pt.frame(add([u, v, z], R.S), [1, 0, 0], [0, c, sn], [0, -sn, c]);
    const k = Math.max(...[[0, 0, 0], RIGHT_E, RIGHT_C].map(p => partLevel(pt, fr, p, .3, 16)));
    const m = rightSleeve(k); pt.mesh(fr, m, JACKET);
    arms.push({ tb: RIGHT_TB, m, shoulder: true, cuff: true, elbow: RIGHT_TB.jointS[2] });
  }
  paintHead(pt, actor, pt.px(pt.cam(body, [sway, -.02, 1.65]), .236));
  // The hand round his coffee cup, and the one round the lead.
  paintHand(pt, RH, 'cup', -1, false);
  if (globalThis.SCALE_STREET_DETAIL !== false) paintCup(pt, RH);
  pt.handCover = null;
  const handStart = pt.items.length;
  paintHand(pt, H, 'fist', 1, false, true);
  keepHandSilhouette(handHit, pt.items, handStart);
  paintClothes(pt, B, arms, tall);
  if (actor.dog) paintLead(pt, H, collarPoint(actor.dog, actor.dog.time ?? actor.time ?? 0));
  if (!pt.items.length) return null;
  pt.flush(ctx, alpha);
  const b = pt.box;
  if (!(b[2] > 0 && b[3] > 0 && b[0] < w && b[1] < h)) return null;
  return [Math.max(b[0], -w), Math.max(b[1], -h), Math.min(b[2], 2 * w), Math.min(b[3], 2 * h)];
}
// The figure when he is under about 24 pixels tall.
function drawTiny(ctx, actor, at, scr, near, focal, w, h, alpha) {
  const { u, v, z, sway } = actor, world = (x, y, height) => at(u + x, v + y, z + height);
  const foot = world(0, 0, 0), cap = world(sway, 0, 1.78);
  if (Math.min(foot[2], cap[2]) <= near) return null;
  const size = focal / foot[2], heel = scr(foot), crown = scr(cap), reach = size * .5;
  if (Math.max(heel[0], crown[0]) + reach < 0 || Math.min(heel[0], crown[0]) - reach > w ||
      Math.max(heel[1], crown[1]) + reach < 0 || Math.min(heel[1], crown[1]) - reach > h) return null;
  const bounds = [Infinity, Infinity, -Infinity, -Infinity];
  const point = (p, pad) => { const s = scr(p); bounds[0] = Math.min(bounds[0], s[0] - pad); bounds[1] = Math.min(bounds[1], s[1] - pad); bounds[2] = Math.max(bounds[2], s[0] + pad); bounds[3] = Math.max(bounds[3], s[1] + pad); return s; };
  const stroke = (points, diameter, color) => { const width = Math.max(.65, diameter * size); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); points.forEach((p, i) => { const s = point(p, width / 2); if (i) ctx.lineTo(...s); else ctx.moveTo(...s); }); ctx.stroke(); };
  ctx.save(); ctx.globalAlpha = alpha; ctx.lineJoin = ctx.lineCap = 'round';
  for (const side of [-1, 1]) { const [ax, ay] = FEET[side]; stroke([world(side * .093 + sway * .1, 0, .9), world(ax, ay, .08)], .15, '#2e3a50'); stroke([world(ax, ay, .03), world(ax + side * .02, ay - .2, .03)], .07, '#33405a'); }
  stroke([world(sway * .2, 0, .9), world(sway, 0, 1.38)], .38, '#4b657a');
  stroke([world(sway + .18, 0, 1.38), world(.31 + sway, -.18, .89)], .1, '#4b657a');
  stroke([world(sway - .18, 0, 1.38), world(-.22 + sway, -.04, 1.09), world(-.16 + sway, -.38, 1.12)], .1, '#4b657a');
  stroke([world(-.1 + sway, -.39, 1.08), world(-.1 + sway, -.39, 1.19)], .08, '#efebe2');
  stroke([world(sway, -.01, 1.56), world(sway, -.01, 1.66)], .17, '#d3a185');
  stroke([world(sway, 0, 1.69), world(sway, 0, 1.75)], .17, '#80858c');
  ctx.restore();
  return bounds;
}

// ── the beagle puppy ────────────────────────────────────────────────────────────────────────
// A beagle about four months old, 28 cm at the shoulder and about as long from chest to rump,
// with the breed's tricolour coat (a black saddle; tan head, ears and flanks; white legs, chest,
// muzzle, blaze and tail tip), long ears that reach toward his nose and big puppy paws (AKC
// breed standard; proportions from photographs of beagle puppies).
const BLACK = rgb('#231e1b'), TAN = rgb('#b66d2f'), WHITE = rgb('#f1e7d6'), EAR_DARK = rgb('#8a4a1f');
const DOG_NOSE = rgb('#1b1513'), DOG_EYE = rgb('#2b1a10'), TONGUE = rgb('#d26e72'), COLLAR = rgb('#cf4639');
function dogPose(t) {
  const step = Math.min(.067, t.speed * .35), trot = Math.cos(t.gait * 2) * step * .28, wag = Math.sin((t.time ?? 0) * 10) * .095;
  const sniff = t.sniff, pitch = -(8 + 42 * sniff) * Math.PI / 180;
  // The head's frame in the dog's: x forward, y to his left, z up.
  const hx = .17 + .03 * sniff, hz = .34 - .14 * sniff + trot;
  const hf = [Math.cos(pitch), 0, Math.sin(pitch)], hu = [-Math.sin(pitch), 0, Math.cos(pitch)];
  return { step, trot, wag, sniff, head: [hx, 0, hz], hf, hu };
}
const dogFrame = t => ({ origin: [t.u, t.v, t.z], X: [t.way, t.side, 0], Y: [-t.side, t.way, 0], Z: [0, 0, 1] });
const inHead = (P, p) => add(P.head, add(add(mul(P.hf, p[0]), [0, p[1], 0]), mul(P.hu, p[2])));
function dogNeck(P) {
  const base = [.08, 0, .24 + P.trot], top = inHead(P, [-.045, 0, -.01]);
  return tube([base, mix3(base, top, .5), top], [[.048, .056], [.042, .047], [.037, .04]], [0, 1, 0], { samples: 16, capStart: false });
}
// The ring on his collar where the lead clips on, in street coordinates.
export function collarPoint(t, time) {
  const P = dogPose({ ...t, time }), f = dogFrame(t), a = dogNeck(P).at(.42), c = add(a.c, mul(a.U, a.h * 1.2));
  return [0, 1, 2].map(i => f.origin[i] + f.X[i] * c[0] + f.Y[i] * c[1] + f.Z[i] * c[2]);
}
// Coat colour from where a point is on the dog, with soft, uneven edges.
function coat(part, p, s, t) {
  const n = p ? .02 * Math.sin(p[0] * 90 + p[2] * 40) + .015 * Math.sin(p[1] * 120 - p[0] * 60) : 0;
  if (part === 'body') {
    const up = Math.sin(t * TAU), front = clamp((p[0] - .075) / .05);
    const saddle = ease((up - .2 - n * 3 + .6 * clamp((p[0] - .045) / .04) + .5 * clamp((-.11 - p[0]) / .03)) / .18);
    const white = Math.max(ease((-up - .35 + n * 6) / .2), front * ease((.45 - Math.abs(Math.cos(t * TAU)) * 1.3 - up * .4) / .2));
    return mix3(mix3(TAN, WHITE, white), BLACK, saddle * (1 - white));
  }
  if (part === 'neck') { const up = Math.sin(t * TAU); return mix3(mix3(TAN, WHITE, ease((-up - .1) / .25)), BLACK, ease((up - .8 + n * 3) / .15) * clamp((.11 - p[0]) / .03)); }
  if (part === 'leg') return mix3(WHITE, TAN, ease((.22 - s - n * 3) / .12) * .9);
  if (part === 'thigh') return mix3(WHITE, TAN, ease((.45 - s - n * 4) / .12));
  if (part === 'tail') return mix3(BLACK, WHITE, ease((s - .72) / .06));
  return TAN;
}
// Parts that keep their shape (in the dog's, the head's or a paw's frame), cut once per level.
const dogCache = new Map();
function dogParts(k) {
  if (dogCache.has(k)) return dogCache.get(k);
  const parts = {};
  const body = tube([[-.115, 0, .222], [-.04, 0, .215], [.035, 0, .21], [.095, 0, .222]], [[.058, .068], [.055, .062], [.066, .08], [.062, .074]], [0, 1, 0], { samples: 32 });
  parts.body = tubeMesh(body, cut(16, k, 4), cut(16, k, 6), (s, tt) => coat('body', body.fn(s, tt), s, tt));
  const skull = tube([[-.05, 0, .002], [0, 0, .008], [.035, 0, 0]], [[.043, .043], [.045, .047], [.036, .036]], [0, 1, 0], { samples: 20 });
  parts.skull = tubeMesh(skull, cut(10, k, 4), cut(16, k, 6), (s, tt) => { const up = Math.sin(tt * TAU), side = Math.cos(tt * TAU);
    return mix3(TAN, WHITE, ease((.2 - Math.abs(side) / Math.max(.2, up)) / .08) * ease((s - .3) / .25) * clamp(up * 3)); });
  const muzzle = tube([[.02, 0, -.006], [.065, 0, -.012], [.095, 0, -.016]], [[.026, .027], [.024, .023], [.021, .019]], [0, 1, 0], { samples: 14 });
  parts.muzzle = tubeMesh(muzzle, cut(8, k, 3), cut(14, k, 6), (s, tt) => mix3(WHITE, TAN, .45 * ease((Math.sin(tt * TAU) - .55) / .3) * (1 - s)));
  const nose = tube([[.094, 0, -.008], [.107, 0, -.009]], [[.0125, .0105], [.011, .009]], [0, 1, 0], { samples: 8 });
  parts.nose = tubeMesh(nose, cut(5, k, 3), cut(10, k, 6), () => DOG_NOSE);
  parts.eyes = [-1, 1].map(side => tubeMesh(tube([[.03, side * .029, .014], [.036, side * .03, .014]], [[.0085, .0085], [.0085, .0085]], [0, 0, 1], { samples: 8 }), cut(5, k, 3), cut(10, k, 6), () => DOG_EYE));
  const paw = tube([[-.008, 0, -.002], [.022, 0, -.006]], [[.019, .015], [.018, .011]], [0, 1, 0], { samples: 10, shape: .85 });
  // One mesh for each paw: a mesh holds where it was last drawn, so one shared by the four legs
  // drew all four paws on the last leg.
  const pawMesh = tubeMesh(paw, cut(6, k, 3), cut(10, k, 5), () => WHITE);
  parts.paws = [0, 1, 2, 3].map(() => ({ ...pawMesh }));
  dogCache.set(k, parts);
  return parts;
}
function paintDog(pt, t) {
  const f = dogFrame(t), fr = pt.frame(f.origin, f.X, f.Y, f.Z), P = dogPose(t), c = pt.cam(fr, [0, 0, .2]), px = pt.px(c, .4);
  if (px < 1.5) return null;
  // Nothing to cut when the whole puppy (within 35 cm of his middle) is behind the lens or off the frame.
  { const r = .35, far = c[2] + r, kx = pt.cx / pt.F, ky = pt.cy / pt.F;
    if (far <= pt.near || Math.abs(c[0]) > kx * far + r * 1.5 || Math.abs(c[1]) > ky * far + r * 1.5) return null; }
  if (px < 20) { // a few pixels: strokes in the coat's colours
    const S = p => pt.cam(fr, p), seg = (a, b, wd, ink) => { const A = S(a), B = S(b); if (A[2] <= pt.near || B[2] <= pt.near) return; const z = (A[2] + B[2]) / 2, pa = pt.scr(A), pb = pt.scr(B);
      for (const q of [pa, pb]) { pt.box[0] = Math.min(pt.box[0], q[0]); pt.box[1] = Math.min(pt.box[1], q[1]); pt.box[2] = Math.max(pt.box[2], q[0]); pt.box[3] = Math.max(pt.box[3], q[1]); }
      pt.item(z, ctx => { ctx.strokeStyle = ink; ctx.lineWidth = Math.max(.6, wd * pt.F / z); ctx.beginPath(); ctx.moveTo(...pa); ctx.lineTo(...pb); ctx.stroke(); }); };
    const h = P.head;
    for (const [x, y] of [[.07, -.04], [.07, .04], [-.085, -.04], [-.085, .04]]) seg([x, y, .2], [x + Math.sin(t.gait) * P.step * .5, y, .02], .026, '#e9e0d2');
    seg([-.14, 0, .22], [.12, 0, .22], .12, '#b86d30'); seg([-.11, 0, .26], [.06, 0, .26], .06, '#2a2420');
    seg([.1, 0, .24], h, .07, '#b86d30'); seg(h, inHead(P, [.09, 0, -.012]), .045, '#efe6d6'); seg([-.13, 0, .26], [-.17, P.wag, .41], .02, '#2a2420');
    return { px, nose: pt.cam(fr, inHead(P, [.1, 0, -.009])), head: pt.cam(fr, h) };
  }
  const k = detailFor(px * 7), trot = P.trot, parts = dogParts(k), lk = detailFor(px * 4);
  const toStreet = p => [0, 1, 2].map(i => f.origin[i] + f.X[i] * p[0] + f.Y[i] * p[1] + f.Z[i] * p[2]);
  const sub3 = (o, X, Y, Z) => pt.frame(toStreet(o), sub(toStreet(X), f.origin), sub(toStreet(Y), f.origin), sub(toStreet(Z), f.origin));
  pt.mesh(sub3([0, 0, trot], [1, 0, 0], [0, 1, 0], [0, 0, 1]), parts.body, FUR);
  const neck = dogNeck(P), neckM = tubeMesh(neck, cut(8, lk, 3), cut(14, lk, 6), (s, tt) => coat('neck', neck.fn(s, tt), s, tt));
  pt.mesh(fr, neckM, FUR);
  // The collar round the neck.
  { const a = neck.at(.42), ring = [];
    for (let q = 0; q <= 16; q++) { const th = q / 16 * TAU; ring.push(add(a.c, add(mul(a.S, a.w * 1.04 * Math.cos(th)), mul(a.U, a.h * 1.04 * Math.sin(th))))); }
    pt.mesh(fr, tubeMesh(tube(ring, ring.map(() => [.0055, .007]), a.T, { capStart: false, capEnd: false, fillet: .3, samples: 34 }), cut(20, lk, 8), cut(6, lk, 4), () => COLLAR), CLOTH); }
  // The head: skull, muzzle, nose, eyes and the lower jaw, in the head's frame.
  const hfr = sub3(P.head, P.hf, [0, 1, 0], P.hu), H = p => inHead(P, p);
  pt.mesh(hfr, parts.skull, FUR); pt.mesh(hfr, parts.muzzle, FUR); pt.mesh(hfr, parts.nose, NOSE);
  for (const m of parts.eyes) pt.mesh(hfr, m, EYE);
  const open = Math.min(1, t.bark || 0), jawDrop = .012 + .03 * open;
  pt.mesh(hfr, tubeMesh(tube([[.01, 0, -.024], [.07, 0, -.026 - jawDrop * .6], [.085, 0, -.028 - jawDrop]], [[.02, .012], [.017, .01], [.014, .008]], [0, 1, 0], { samples: 10 }), cut(6, lk, 3), cut(10, lk, 5), () => WHITE), FUR);
  if (open > .05) pt.mesh(hfr, tubeMesh(tube([[.04, 0, -.024 - jawDrop * .3], [.075, 0, -.022 - jawDrop * .7]], [[.012, .004], [.01, .003]], [0, 1, 0], { samples: 6 }), 4, 8, () => TONGUE), FUR);
  // Ears: long soft flaps hanging from the sides of the skull, swinging a little.
  const swing = .006 * Math.sin((t.time ?? 0) * 3.1) + .5 * P.trot;
  for (const side of [-1, 1]) {
    const root = H([-.012, side * .04, .022]), down = unit3(add(mul([0, 0, -1], .75), mul(mul(P.hu, -1), .25))), fwd = [1, 0, 0], out = [0, side, 0];
    const line = [root, add(root, add(add(mul(down, .035), mul(fwd, .014)), mul(out, .014))), add(root, add(add(mul(down, .07), mul(fwd, .024 + swing)), mul(out, .016))), add(root, add(add(mul(down, .1), mul(fwd, .03 + swing)), mul(out, .011)))];
    const ear = tube(line, [[.004, .016], [.004, .023], [.004, .025], [.004, .018]], [0, side, 0], { samples: 20 });
    pt.mesh(fr, tubeMesh(ear, cut(12, lk, 4), cut(10, lk, 6), (s, tt) => mix3(TAN, EAR_DARK, ease((s - .55) / .4) * .7 + .2 * ease((Math.abs(Math.sin(tt * TAU)) - .7) / .3))), FUR);
  }
  // Legs, trotting, each one tube from inside the body to the paw: the front legs straight
  // down through the elbow and wrist; the hind legs with a full thigh, the knee forward and the
  // hock bent back. Paws big, as a puppy's are.
  for (const [x0, side, ph, hind, paw] of [[.07, -1, 0, false, 0], [.07, 1, Math.PI, false, 1], [-.085, -1, Math.PI, true, 2], [-.085, 1, 0, true, 3]]) {
    const g = t.gait + ph, fwd = Math.sin(g) * P.step, lift = Math.max(0, Math.cos(g)) * P.step * .55, y = side * .042;
    const pts = hind
      ? [[x0 + .005, y * .85, .21 + trot], [x0 + .036 + fwd * .3, y * 1.1, .128], [x0 - .034 + fwd * .7, y, .064 + lift * .5], [x0 - .022 + fwd, y, .017 + lift]]
      : [[x0 + .008, y * .9, .2 + trot], [x0 - .012 + fwd * .3, y * 1.04, .125], [x0 + fwd * .8, y, .052 + lift * .6], [x0 + .01 + fwd, y, .017 + lift]];
    const radii = hind ? [[.04, .048], [.025, .03], [.0135, .016], [.015, .013]] : [[.031, .036], [.019, .021], [.0145, .015], [.015, .013]];
    const leg = tube(pts, radii, [0, 1, 0], { samples: 24, capEnd: true, fillet: 1.3 }), nS = cut(14, lk, 5), m = tubeMesh(leg, nS, cut(12, lk, 7), (s, tt) => coat(hind ? 'thigh' : 'leg', leg.fn(s, tt), s, tt));
    m.rowBias = Float64Array.from({ length: nS }, (_, i) => i < nS * .3 ? -.01 : 0);
    pt.mesh(fr, m, FUR, 0, .004);
    pt.mesh(sub3(pts[3], [1, 0, 0], [0, 1, 0], [0, 0, 1]), parts.paws[paw], FUR);
  }
  // Tail, carried up and wagging, its tip white.
  const tail = tube([[-.125, 0, .25 + trot], [-.165, P.wag * .4, .31 + trot], [-.182, P.wag * .8, .37 + trot], [-.175, P.wag, .415 + trot]], [[.021, .022], [.015, .015], [.011, .011], [.008, .008]], [0, 1, 0], { samples: 20, fillet: 2 });
  pt.mesh(fr, tubeMesh(tail, cut(8, lk, 3), cut(8, lk, 5), s => coat('tail', null, s, 0)), FUR);
  // From close up: a highlight in each eye, the line of the mouth, fur.
  const close = ease((px - 120) / 160);
  if (close > 0) {
    for (const m of parts.eyes) fillOn(pt, m, .55, .3, Array.from({ length: 8 }, (_, q) => [.55 + .1 * Math.cos(q / 8 * TAU), .3 + .05 * Math.sin(q / 8 * TAU)]), '#f4f1ea', .85 * close);
    drawOn(pt, parts.muzzle, Array.from({ length: 7 }, (_, q) => [.25 + q * .1, .75]), { ink: '#5b4134', alpha: .55 * close, width: z => .0018 * pt.F / z });
    const fur = ease((px - 260) / 300);
    if (fur > 0) for (const [m, n, len] of [[parts.body, 240, .03], [neckM, 70, .05], [parts.skull, 60, .04]]) {
      for (let q = 0; q < n; q++) {
        const s = .08 + .84 * hash(q, n), tt = hash(q, 41), light = hash(q, 47) > .5;
        drawOn(pt, m, [[s, tt], [s - len * .5, tt + .003 * (hash(q, 43) - .5)], [s - len, tt + .006 * (hash(q, 43) - .5)]], { ink: light ? '#f7e7cf' : '#1a1411', alpha: .18 * fur, width: z => .0008 * pt.F / z });
      }
    }
  }
  return { px, nose: pt.cam(hfr, [.1, 0, -.009]), head: pt.cam(hfr, [0, 0, .01]) };
}
// The puppy. Returns his box on screen and where his nose is, or null when he is out of view.
export function drawDog(ctx, t, at, near, focal, w, h, alpha) {
  const pt = new Painter(at, w, h, focal, near);
  // In his master's exposure (the walker rides along with the dog: dogWalk).
  if (t.walker) pt.gain = exposure(pt, t.walker);
  const d = paintDog(pt, t);
  if (!d || !pt.items.length) return null;
  pt.flush(ctx, alpha);
  return { box: pt.box, k: focal / Math.max(near, d.head[2]), nose: d.nose[2] > near ? pt.scr(d.nose) : null };
}

// The painter and its meshes, for other street things drawn the same way (litter-basket.js).
export { Painter, grid, tube, tubeMesh, drawOn, detailFor, cut, rgb, CLOTH };
