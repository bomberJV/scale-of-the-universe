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
  return { walker: {kind:'walker', u, v, z:REFUGE.height, sway, hand, dog, time}, dog };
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
const leftShoulder = actor => [actor.u + .175 + actor.sway, actor.v + .01, actor.z + 1.40];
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
export const handPoint = actor => handFrame(actor).at(-.036, 0, DORSUM_TOP(-.036, 0));

// ── a small painter for lit meshes ──────────────────────────────────────────────────────────
// Light in the street at night: the lamps and screens above and toward the camera's usual side
// (south), a cool fill from the screens up the avenue, the sky above and the pavement below.
const KEY = unit3([-.35, -.6, .72]), FILL = unit3([.55, .8, .1]), KEY_INK = [1.06, .99, .9], FILL_INK = [.36, .4, .54];
const SKY_INK = [.26, .27, .31], GROUND_INK = [.12, .1, .09];

// Meshes are grids of points (rows along s, columns round t), sampled once for each level of
// detail with their normals; each frame only turns them into the camera and lights them.
class Painter {
  constructor(at, w, h, F, near) {
    this.w = w; this.h = h; this.F = F; this.near = near; this.cx = w / 2; this.cy = h / 2; this.items = [];
    const o = at(0, 0, 0), dir = v => unit3(sub(at(v[0], v[1], v[2]), o));
    this.key = dir(KEY); this.fill = dir(FILL); this.up = dir([0, 0, 1]); this.at = at;
    this.box = [Infinity, Infinity, -Infinity, -Infinity];
  }
  // A frame in the street (origin and three axes, in u, v, height) as camera space.
  frame(origin, ax, ay, az) {
    const at = this.at, o = at(...origin), d = v => sub(at(origin[0] + v[0], origin[1] + v[1], origin[2] + v[2]), o);
    return { o, X: d(ax), Y: d(ay), Z: d(az) };
  }
  cam(fr, p) { const { o, X, Y, Z } = fr; return [o[0] + X[0] * p[0] + Y[0] * p[1] + Z[0] * p[2], o[1] + X[1] * p[0] + Y[1] * p[1] + Z[1] * p[2], o[2] + X[2] * p[0] + Y[2] * p[1] + Z[2] * p[2]]; }
  scr(c) { return [this.cx + c[0] * this.F / c[2], this.cy + c[1] * this.F / c[2]]; }
  // Pixels across for a length at a camera-space point.
  px(c, size) { return c[2] > this.near ? size * this.F / c[2] : 1e5; }
  // Light a point with camera-space normal (nx, ny, nz) at c into out[o..o+2].
  light(base, b, nx, ny, nz, c0, c1, c2, mat, specK, out, o) {
    const vl = Math.hypot(c0, c1, c2) || 1, vx = -c0 / vl, vy = -c1 / vl, vz = -c2 / vl, K = this.key, Fl = this.fill, U = this.up;
    const nk = nx * K[0] + ny * K[1] + nz * K[2], nf = nx * Fl[0] + ny * Fl[1] + nz * Fl[2], nu = nx * U[0] + ny * U[1] + nz * U[2];
    let hx = K[0] + vx, hy = K[1] + vy, hz = K[2] + vz; const hl = Math.hypot(hx, hy, hz) || 1;
    const nh = (nx * hx + ny * hy + nz * hz) / hl, spec = nh > 0 ? mat.spec * specK * nh ** mat.gloss : 0;
    const nv = nx * vx + ny * vy + nz * vz, rim = mat.rim * (1 - (nv > 0 ? nv : 0)) ** 3, fill = nf > 0 ? nf : 0, sky = .5 + .5 * nu, w = mat.wrap;
    for (let i = 0; i < 3; i++) {
      let diff = (nk + w[i]) / (1 + w[i]); diff = diff < 0 ? 0 : diff > 1 ? 1 : diff;
      out[o + i] = base[b + i] * (KEY_INK[i] * diff * .9 + FILL_INK[i] * fill + SKY_INK[i] * sky + GROUND_INK[i] * (1 - sky) + mat.glow) + spec * KEY_INK[i] + rim * FILL_INK[i];
    }
  }
  // Put a mesh's visible quads in the list. shear leans points sideways by height (the body's sway).
  mesh(fr, m, mat, shear = 0, bias = 0) {
    const { nS, nT, wrap, P, N: Nl } = m, cols = wrap ? nT : nT + 1, rows = nS + 1, NV = rows * cols;
    if (!m.C || m.C.length !== NV * 3) { m.C = new Float64Array(NV * 3); m.S = new Float64Array(NV * 2); m.Nc = new Float64Array(NV * 3); m.L = new Float64Array(NV * 3); m.lf = new Uint8Array(NV); }
    const C = m.C, S = m.S, Nc = m.Nc, L = m.L, lf = m.lf;
    const { o, X, Y, Z } = fr, F = this.F, cx = this.cx, cy = this.cy;
    for (let k = 0; k < NV; k++) {
      let x = P[3 * k]; const y = P[3 * k + 1], z = P[3 * k + 2];
      if (shear) x += shear * (z < .85 ? 0 : z > 1.4 ? 1 : (z - .85) / .55);
      const c0 = o[0] + X[0] * x + Y[0] * y + Z[0] * z, c1 = o[1] + X[1] * x + Y[1] * y + Z[1] * z, c2 = o[2] + X[2] * x + Y[2] * y + Z[2] * z;
      C[3 * k] = c0; C[3 * k + 1] = c1; C[3 * k + 2] = c2;
      S[2 * k] = cx + c0 * F / c2; S[2 * k + 1] = cy + c1 * F / c2;
      const nx = Nl[3 * k], ny = Nl[3 * k + 1], nz = Nl[3 * k + 2];
      Nc[3 * k] = X[0] * nx + Y[0] * ny + Z[0] * nz; Nc[3 * k + 1] = X[1] * nx + Y[1] * ny + Z[1] * nz; Nc[3 * k + 2] = X[2] * nx + Y[2] * ny + Z[2] * nz;
      lf[k] = 0;
    }
    const near = this.near, w = this.w, h = this.h, quads = m.quads = new Array(nS * nT), box = this.box, ink = m.ink, spec = m.spec;
    const lit = (k, back) => {
      const want = back ? 2 : 1; if (lf[k] === want) return; lf[k] = want;
      const sg = back ? -1 : 1;
      this.light(back ? mat.inner : ink, back ? 0 : 3 * k, sg * Nc[3 * k], sg * Nc[3 * k + 1], sg * Nc[3 * k + 2], C[3 * k], C[3 * k + 1], C[3 * k + 2], mat, spec && !back ? spec[k] : 1, L, 3 * k);
    };
    for (let i = 0; i < nS; i++) for (let j = 0; j < nT; j++) {
      const j1 = wrap ? (j + 1) % nT : j + 1, k0 = i * cols + j, k1 = (i + 1) * cols + j, k2 = (i + 1) * cols + j1, k3 = i * cols + j1;
      const z0 = C[3 * k0 + 2], z1 = C[3 * k1 + 2], z2 = C[3 * k2 + 2], z3 = C[3 * k3 + 2];
      if (z0 <= near || z1 <= near || z2 <= near || z3 <= near) continue;
      const x0 = S[2 * k0], x1 = S[2 * k1], x2 = S[2 * k2], x3 = S[2 * k3], y0 = S[2 * k0 + 1], y1 = S[2 * k1 + 1], y2 = S[2 * k2 + 1], y3 = S[2 * k3 + 1];
      if ((x0 < -2 && x1 < -2 && x2 < -2 && x3 < -2) || (x0 > w + 2 && x1 > w + 2 && x2 > w + 2 && x3 > w + 2) ||
          (y0 < -2 && y1 < -2 && y2 < -2 && y3 < -2) || (y0 > h + 2 && y1 > h + 2 && y2 > h + 2 && y3 > h + 2)) continue;
      // Facing: the quad's own normal, turned to agree with its points' normals.
      const ax = C[3 * k2] - C[3 * k0], ay = C[3 * k2 + 1] - C[3 * k0 + 1], az = z2 - z0, bx = C[3 * k3] - C[3 * k1], by = C[3 * k3 + 1] - C[3 * k1 + 1], bz = z3 - z1;
      let gx = ay * bz - az * by, gy = az * bx - ax * bz, gz = ax * by - ay * bx;
      const vx = Nc[3 * k0] + Nc[3 * k1] + Nc[3 * k2] + Nc[3 * k3], vy = Nc[3 * k0 + 1] + Nc[3 * k1 + 1] + Nc[3 * k2 + 1] + Nc[3 * k3 + 1], vz = Nc[3 * k0 + 2] + Nc[3 * k1 + 2] + Nc[3 * k2 + 2] + Nc[3 * k3 + 2];
      if (gx * vx + gy * vy + gz * vz < 0) { gx = -gx; gy = -gy; gz = -gz; }
      if (gx === 0 && gy === 0 && gz === 0) { gx = vx; gy = vy; gz = vz; }
      const mx = C[3 * k0] + C[3 * k1] + C[3 * k2] + C[3 * k3], my = C[3 * k0 + 1] + C[3 * k1 + 1] + C[3 * k2 + 1] + C[3 * k3 + 1], mz = z0 + z1 + z2 + z3;
      const back = gx * mx + gy * my + gz * mz > 0;
      if (back && !mat.inner) continue;
      lit(k0, back); lit(k1, back); lit(k2, back); lit(k3, back);
      const q = { z: mz / 4 - bias, m, k0, k1, k2, k3, back, tex: m.texMask && m.texAlpha > 0 ? m.texMask[i * nT + j] * m.texAlpha : 0 };
      box[0] = Math.min(box[0], x0, x1, x2, x3); box[1] = Math.min(box[1], y0, y1, y2, y3); box[2] = Math.max(box[2], x0, x1, x2, x3); box[3] = Math.max(box[3], y0, y1, y2, y3);
      quads[i * nT + j] = q; this.items.push(q);
    }
    m.fr = fr; m.shear = shear;
    return m;
  }
  // The quad under a point (s, t) of a mesh, if it is drawn.
  host(m, s, t) {
    if (!m.quads) return null;
    const i = Math.min(m.nS - 1, Math.max(0, Math.floor(s * m.nS))), j = m.wrap ? ((Math.floor(t * m.nT) % m.nT) + m.nT) % m.nT : Math.min(m.nT - 1, Math.max(0, Math.floor(t * m.nT)));
    return m.quads[i * m.nT + j] || null;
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
    const ks = [0, 0, 0, 0], sx = [0, 0, 0, 0], sy = [0, 0, 0, 0];
    for (const q of items) {
      if (q.draw) { q.draw(ctx, alpha); ctx.globalAlpha = alpha; continue; }
      const { S, L } = q.m; ks[0] = q.k0; ks[1] = q.k1; ks[2] = q.k2; ks[3] = q.k3;
      let mx = 0, my = 0;
      for (let k = 0; k < 4; k++) { sx[k] = S[2 * ks[k]]; sy[k] = S[2 * ks[k] + 1]; mx += sx[k] / 4; my += sy[k] / 4; }
      let span = 0;
      for (let k = 0; k < 4; k++) span = Math.max(span, Math.abs(sx[k] - mx) + Math.abs(sy[k] - my));
      // Two triangles, each shaded by a gradient that matches its three corners exactly (for
      // brightness), so shading runs on smoothly across every edge. Each grows half a pixel.
      if (span < 2.5) {
        const a = 3 * ks[0], b = 3 * ks[1], c = 3 * ks[2], d = 3 * ks[3];
        ctx.fillStyle = css3((L[a] + L[b] + L[c] + L[d]) / 4, (L[a + 1] + L[b + 1] + L[c + 1] + L[d + 1]) / 4, (L[a + 2] + L[b + 2] + L[c + 2] + L[d + 2]) / 4);
        const grow = span > 0 ? 1 + .6 / span : 1;
        ctx.beginPath();
        for (let k = 0; k < 4; k++) { const x = mx + (sx[k] - mx) * grow, y = my + (sy[k] - my) * grow; if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
        ctx.fill();
      } else { tri(ctx, L, ks, sx, sy, 0, 1, 2); tri(ctx, L, ks, sx, sy, 0, 2, 3); }
      if (q.tex > .01) { ctx.beginPath(); for (let k = 0; k < 4; k++) { if (k) ctx.lineTo(sx[k], sy[k]); else ctx.moveTo(sx[k], sy[k]); } texture(ctx, q, alpha); }
    }
    ctx.restore();
  }
}
function grown(ctx, x, y, px, py, qx, qy) {
  let ux = px - x, uy = py - y, vx = qx - x, vy = qy - y; const lu = Math.hypot(ux, uy) || 1, lv = Math.hypot(vx, vy) || 1;
  ux /= lu; uy /= lu; vx /= lv; vy /= lv;
  let bx = ux + vx, by = uy + vy; const lb = Math.hypot(bx, by) || 1; bx /= lb; by /= lb;
  const half = Math.sqrt(Math.max(1e-6, (1 - (ux * vx + uy * vy)) / 2)), d = Math.min(2.5, .5 / half);
  const X = x - bx * d, Y = y - by * d;
  if (ctx.__first) { ctx.moveTo(X, Y); ctx.__first = false; } else ctx.lineTo(X, Y);
}
function tri(ctx, L, ks, sx, sy, i, j, k) {
  const ax = sx[i], ay = sy[i], bx = sx[j], by = sy[j], cx = sx[k], cy = sy[k], A = 3 * ks[i], B = 3 * ks[j], C = 3 * ks[k];
  const la = L[A] * .3 + L[A + 1] * .59 + L[A + 2] * .11, lb = L[B] * .3 + L[B + 1] * .59 + L[B + 2] * .11, lc = L[C] * .3 + L[C + 1] * .59 + L[C + 2] * .11;
  const det = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
  if (Math.abs(det) < .05) return;
  // Each edge moves out half a pixel (corners mitred, at most 2.5 pixels), so neighbours overlap.
  ctx.beginPath(); ctx.__first = true; grown(ctx, ax, ay, bx, by, cx, cy); grown(ctx, bx, by, cx, cy, ax, ay); grown(ctx, cx, cy, ax, ay, bx, by);
  let gx = ((lb - la) * (cy - ay) - (lc - la) * (by - ay)) / det, gy = ((bx - ax) * (lc - la) - (cx - ax) * (lb - la)) / det;
  const gl = Math.hypot(gx, gy);
  if (gl * Math.max(Math.abs(bx - ax) + Math.abs(by - ay), Math.abs(cx - ax) + Math.abs(cy - ay)) < .006) {
    ctx.fillStyle = css3((L[A] + L[B] + L[C]) / 3, (L[A + 1] + L[B + 1] + L[C + 1]) / 3, (L[A + 2] + L[B + 2] + L[C + 2]) / 3); ctx.fill(); return;
  }
  gx /= gl; gy /= gl;
  const ta = 0, tb = (bx - ax) * gx + (by - ay) * gy, tc = (cx - ax) * gx + (cy - ay) * gy, t0 = Math.min(ta, tb, tc), t1 = Math.max(ta, tb, tc), span = t1 - t0 || 1;
  const grad = ctx.createLinearGradient(ax + gx * t0, ay + gy * t0, ax + gx * t1, ay + gy * t1);
  for (const [t, I] of [[ta, A], [tb, B], [tc, C]].sort((p, q) => p[0] - q[0])) grad.addColorStop(clamp((t - t0) / span), ink3(L, I));
  ctx.fillStyle = grad; ctx.fill();
}
// The skin's furrows as a repeating tile in the hand's own millimetres, mapped onto a quad by
// the affine map through three of its corners, so the pattern stays on the skin as it turns.
// Furrows in three directions 0.45 mm apart (normals at 30, 90 and 150 degrees), the tile cut so
// each family repeats exactly; a pale rim beside each furrow, and the odd pore.
const TILE = [18 * .45 / .866, 16 * .45];
let skinTile = null;
function tilePattern(ctx) {
  if (skinTile !== null) return skinTile;
  skinTile = false;
  if (typeof document === 'undefined') return skinTile;
  const c = document.createElement('canvas'), W = Math.round(TILE[0] * 30), Hh = Math.round(TILE[1] * 30); c.width = W; c.height = Hh;
  const g = c.getContext('2d'); if (!g) return skinTile;
  const k = W / TILE[0], gap = .45 * k;
  g.lineCap = 'round';
  for (const [ang, ink, wd, al, shift] of [[Math.PI / 6, '#ecc3a6', 1.1, .5, .07], [Math.PI / 2, '#ecc3a6', 1.1, .45, .07], [5 * Math.PI / 6, '#ecc3a6', 1, .4, .07], [Math.PI / 6, '#8f5e48', 1.3, .55, 0], [Math.PI / 2, '#8f5e48', 1.25, .5, 0], [5 * Math.PI / 6, '#8f5e48', 1.15, .42, 0]]) {
    const nx = Math.cos(ang), ny = Math.sin(ang), dx = -ny, dy = nx;
    g.strokeStyle = ink;
    for (let n = -30; n <= 30; n++) {
      const strength = n % 2 ? .7 : 1;
      g.globalAlpha = al * strength; g.lineWidth = wd * (.7 + .5 * strength);
      g.beginPath();
      for (let q = -30; q <= 30; q++) {
        const along = q * gap * .6, off = (n + shift) * gap;
        let x = nx * off + dx * along, y = ny * off + dy * along;
        const wob = gap * .12 * Math.sin(TAU * (x / W * 2 + y / Hh * 3)) + gap * .08 * Math.sin(TAU * (x / W * 5 - y / Hh * 2));
        x += nx * wob + W / 2; y += ny * wob + Hh / 2;
        if (q === -30) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }
  }
  // Openings of sweat glands, about 0.05 mm across, a few per square millimetre on the back of the hand.
  g.fillStyle = '#7b4a3b';
  for (let q = 0; q < 12; q++) { g.globalAlpha = .35; g.beginPath(); g.arc(hash(q, 5) * W, hash(q, 6) * Hh, .9, 0, TAU); g.fill(); }
  skinTile = ctx.createPattern(c, 'repeat');
  if (skinTile && !skinTile.setTransform) skinTile = false;
  return skinTile;
}
function texture(ctx, q, alpha) {
  const pat = tilePattern(ctx); if (!pat) return;
  const { P, S } = q.m, a = q.k0, b = q.k1, c = q.k3;
  // Pattern pixels for the hand's metres: 30 pixels to the millimetre.
  const u0 = P[3 * a] * 30000, v0 = P[3 * a + 1] * 30000, u1 = P[3 * b] * 30000 - u0, v1 = P[3 * b + 1] * 30000 - v0, u3 = P[3 * c] * 30000 - u0, v3 = P[3 * c + 1] * 30000 - v0;
  const det = u1 * v3 - u3 * v1; if (Math.abs(det) < 1e-9) return;
  const sx0 = S[2 * a], sy0 = S[2 * a + 1], x1 = S[2 * b] - sx0, y1 = S[2 * b + 1] - sy0, x3 = S[2 * c] - sx0, y3 = S[2 * c + 1] - sy0;
  const A = (x1 * v3 - x3 * v1) / det, C = (x3 * u1 - x1 * u3) / det, B = (y1 * v3 - y3 * v1) / det, D = (y3 * u1 - y1 * u3) / det;
  pat.setTransform(new DOMMatrix([A, B, C, D, sx0 - A * u0 - C * v0, sy0 - B * u0 - D * v0]));
  ctx.globalAlpha = alpha * q.tex; ctx.fillStyle = pat; ctx.fill(); ctx.globalAlpha = alpha;
}
const byte = x => x <= 0 ? 0 : x >= 1 ? 255 : Math.round(x * 255);
const css3 = (r, g, b) => `rgb(${byte(r)},${byte(g)},${byte(b)})`;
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
  for (const [s, t] of path) {
    const q = pt.host(m, s, t);
    if (!q) { end(); continue; }
    const c = pt.on(m, s, t);
    if (c[2] <= pt.near) { end(); continue; }
    run.push({ c, p: pt.scr(c) }); key = Math.min(key, q.z);
    if (run.length > 9) { const last = run[run.length - 1]; end(); run = [last]; key = q.z; }
  }
  end();
}
function fillOn(pt, m, s0, t0, poly, ink, alpha, stroke) {
  const q = pt.host(m, s0, t0); if (!q || alpha <= 0) return;
  const pts = poly.map(([s, t]) => pt.on(m, s, t));
  if (pts.some(c => c[2] <= pt.near)) return;
  const p = pts.map(c => pt.scr(c));
  pt.item(q.z - 2e-6, (ctx, A) => { ctx.globalAlpha = alpha * A; ctx.fillStyle = ink; ctx.beginPath(); p.forEach((v, i) => i ? ctx.lineTo(...v) : ctx.moveTo(...v)); ctx.closePath(); ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke[0]; ctx.globalAlpha = stroke[1] * alpha * A; ctx.lineWidth = stroke[2]; ctx.stroke(); } });
}

// ── materials ───────────────────────────────────────────────────────────────────────────────
// Skin lets red light through further than green or blue, so its shadow edges are warm.
const SKIN_MAT = { wrap: [.55, .3, .25], spec: .07, gloss: 18, rim: .1, glow: .04 };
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
  fist: { flex: [[80, 100, 50], [85, 100, 52], [88, 100, 50], [92, 98, 48]],
    thumb: [[-.088, -.020, -.004], [-.050, -.047, -.010], [-.024, -.050, -.024], [-.006, -.046, -.034]] },
  relaxed: { flex: [[18, 32, 16], [22, 36, 18], [26, 40, 20], [30, 44, 22]],
    thumb: [[-.088, -.020, -.004], [-.052, -.046, -.012], [-.026, -.054, -.020], [-.006, -.056, -.024]] },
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
    z += .0032 * Math.exp(-(((x - f.x + .004) / .008) ** 2) - (((y - f.y) / .0065) ** 2));
    // An extensor tendon from the middle of the wrist to each knuckle.
    const k = clamp((x + .085) / (f.x + .08)), yy = lerp(-.004, f.y, k);
    z += .0009 * Math.sin(Math.PI * clamp((x + .085) / .08)) * Math.exp(-(((y - yy) / .0026) ** 2));
  }
  // The head of the ulna at the wrist, on the little finger's side.
  z += .0028 * Math.exp(-(((x + .103) / .008) ** 2) - (((y - .022) / .007) ** 2));
  return z;
}
// Rows closer together toward the knuckles, where the shape changes fastest.
const dorsumX = s => DX0 + (DX1 - DX0) * (1 - (1 - s) ** 1.5);
function dorsumFn(s, t) {
  const x = dorsumX(s), th = t * TAU, cs = Math.cos(th), sn = Math.sin(th), cap = dorsumCap(x);
  const y = DW(x) * cap * spow(cs, .72);
  const z = DC(x) + (sn >= 0 ? DT(x) : DB(x)) * cap * spow(sn, .82) + (sn > 0 ? dorsumBumps(x, y) * sn * sn * cap : 0);
  return [x, y, z];
}
// The height of the back of the hand at (x, y), and the s, t on the surface there.
function DORSUM_TOP(x, y) { const cap = dorsumCap(x), u = clamp(y / (DW(x) * cap), -1, 1), cs = spow(u, 1 / .72), sn = Math.sqrt(Math.max(0, 1 - cs * cs));
  return DC(x) + DT(x) * cap * sn ** .82 + dorsumBumps(x, y) * sn * sn * cap; }
const dorsumST = (x, y) => { const u = clamp(y / (DW(x) * dorsumCap(x)), -1, 1), cs = spow(u, 1 / .72); return [1 - (1 - clamp((x - DX0) / (DX1 - DX0))) ** (1 / 1.5), Math.acos(clamp(cs, -1, 1)) / TAU]; };

function fingerTube(f, flex, mirror) {
  const pts = [[f.x, f.y * mirror, .0085]];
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
// Each finger's colour along it: redder over the knuckles, paler under the nails' free edges.
function fingerInk(tb) {
  return (s, t) => {
    const th = t * TAU, dorsal = Math.sin(th);
    let k = 0; for (const j of tb.jointS.slice(1, 3)) k = Math.max(k, Math.exp(-(((s - j) / .05) ** 2)));
    const c = mix3(mix3(SKIN, SKIN_PALM, clamp(-dorsal * .8)), SKIN_RED, .55 * k * clamp(dorsal + .3));
    return c;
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
// centimetre or so across.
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
      list.forEach((samples, i) => { if (i === self) return; let d = 1; for (const [c, r] of samples) if (r > .002) d = Math.min(d, Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) - r); o += .45 * Math.exp(-((Math.max(0, d) / .004) ** 2)); });
      const k = 1 - .45 * clamp(o);
      return k;
    });
  }
  return occCache.get(key);
}
function dorsumMesh(mirror, k, poseName) {
  return cached('dorsum' + poseName + mirror + k, () => {
    const occ = occluders(poseName, mirror);
    const fn = mirror < 0 ? (s, t) => { const p = dorsumFn(s, t); return [p[0], -p[1], p[2]]; } : dorsumFn, nS = cut(40, k, 6);
    const dorsum = grid(fn, nS, cut(54, k, 12), true, (s, t, p) => {
      const y = p[1] * mirror, knuckle = FINGERS.reduce((a, f) => Math.max(a, Math.exp(-(((p[0] - f.x) / .009) ** 2) - (((y - f.y) / .008) ** 2))), 0);
      const palm = clamp(-Math.sin(t * TAU) * 1.4);
      // The furrows between the knuckles.
      const valley = ease((p[0] + .02) / .016) * FINGERS.slice(1).reduce((a, f, i) => Math.max(a, Math.exp(-(((y - (f.y + FINGERS[i].y) / 2) / .0035) ** 2))), 0) * (1 - palm);
      return mottle(mul(mul(mix3(mix3(SKIN, SKIN_PALM, palm), SKIN_RED, .5 * knuckle * (1 - palm)), occ(p, -1)), 1 - .22 * valley), p);
    }, { E: Array.from({ length: nS + 1 }, () => [1, 0, 0]), flip: mirror < 0 });
    // Where the skin's furrows are painted: the back of the hand, fading at its sides and toward the wrist.
    dorsum.texMask = new Float64Array(dorsum.nS * dorsum.nT).map((_, q) => { const i = Math.floor(q / dorsum.nT), j = q % dorsum.nT, x = dorsumX((i + .5) / dorsum.nS), up = Math.sin((j + .5) / dorsum.nT * TAU);
      return clamp(up * 2.5 - .4) * clamp((x + .1) / .02) * clamp((.004 - x) / .006); });
    // The knuckles shine where the skin is stretched tight over them.
    dorsum.spec = new Float64Array(dorsum.P.length / 3).map((_, i) => { const x = dorsum.P[3 * i], y = dorsum.P[3 * i + 1] * mirror; return 1 + 2.2 * FINGERS.reduce((a, f) => Math.max(a, Math.exp(-(((x - f.x) / .008) ** 2) - (((y - f.y) / .007) ** 2))), 0); });
    return dorsum;
  });
}
function handParts(pt, fr, poseName, mirror) {
  const tb = handTubes(poseName, mirror), lvl = (c, L, n) => partLevel(pt, fr, c, L, n);
  const dorsum = dorsumMesh(mirror, lvl([-.05, 0, .01], .15, 40), poseName);
  const occ = occluders(poseName, mirror), fingers = tb.fingers.map((t, i) => { const k = lvl(t.at(.4).c, .1, 26); return { tb: t, m: cached(poseName + mirror + 'f' + i + k, () => tubeMesh(t, cut(26, k, 5), cut(26, k, 8), (s, tt, p) => mottle(mul(fingerInk(t)(s, tt), occ(p, i)), p))) }; });
  const tk = lvl(tb.thumb.at(.5).c, .1, 24);
  const thumb = { tb: tb.thumb, m: cached(poseName + mirror + 'thumb' + tk, () => tubeMesh(tb.thumb, cut(24, tk, 5), cut(28, tk, 8), (s, t, p) => mottle(mul(mix3(SKIN, SKIN_PALM, clamp(-Math.sin(t * TAU)) * .7), occ(p, 4)), p))) };
  const sk = lvl([-.2, 0, 0], .26, 10);
  const sleeve = cached('sleeve' + sk, () => tubeMesh(tb.sleeve, cut(10, sk, 3), cut(12, sk, 10), s => s > .88 ? rgb('#2f4a5e') : rgb('#4b657a')));
  return { dorsum, fingers, thumb, sleeve };
}

// Lines on the hand from close up: creases over the knuckles, veins, fine hairs, nails, and the
// crossing lines of the skin's surface, which the shared zoom continues below about 4 cm.
function handDetail(pt, H, parts, px, mirror) {
  const fine = ease((px - 160) / 260);
  if (fine <= 0) return;
  const { dorsum, fingers, thumb } = parts, wid = (m, k) => z => m * pt.F / z * k;
  // Creases over the middle and end joints of each finger.
  fingers.forEach(({ tb, m }, i) => {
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
  { // The thumb's nail, which faces out of the fist.
    const { tb, m } = thumb, sTip = tb.jointS[3], poly = [];
    for (let q = 0; q < 16; q++) { const a = q / 16 * TAU; poly.push([sTip - .055 + .042 * Math.cos(a) + (Math.cos(a) > 0 ? .012 * Math.cos(a) : 0), .25 + .09 * Math.sin(a)]); }
    fillOn(pt, m, sTip - .055, .25, poly, '#e2b6a4', .75 * ease((px - 60) / 90), ['#a06e5c', .5, 1]);
    const lun = []; for (let q = 0; q <= 8; q++) { const a = Math.PI / 2 + q / 8 * Math.PI; lun.push([sTip - .1 + .02 * Math.cos(a), .25 + .05 * Math.sin(a)]); }
    fillOn(pt, m, sTip - .1, .25, lun, '#f3dcd2', .5 * fine);
    for (let c = 0; c < 3; c++) { const s = tb.jointS[2] + (c - 1) * .015, path = []; for (let q = 0; q <= 8; q++) path.push([s, .1 + q / 8 * .3]); drawOn(pt, m, path, { ink: '#8a5a48', alpha: .3 * fine, width: wid(.0003, 1) }); }
  }
  // Veins of the back of the hand: from between the knuckles into an arch, then toward the
  // wrist on the thumb's side (cephalic) and the little finger's (basilic). Faint and bluish.
  for (const path0 of [[[-.016, -.018], [-.04, -.022], [-.07, -.026], [-.1, -.028]], [[-.016, .002], [-.035, -.002], [-.056, -.01]], [[-.016, .021], [-.045, .02], [-.075, .023], [-.1, .024]], [[-.058, -.022], [-.06, -.005], [-.058, .012], [-.054, .021]]]) {
    const path = [];
    for (let q = 1; q < path0.length; q++) for (let r = 0; r < 5; r++) { const g = r / 5, a = path0[q - 1], b = path0[q]; path.push(dorsumST(lerp(a[0], b[0], g), lerp(a[1], b[1], g) + .0008 * Math.sin(q * 2 + r))); }
    path.push(dorsumST(...path0[path0.length - 1]));
    drawOn(pt, dorsum, path, { ink: '#8393ac', alpha: .12 * fine, width: wid(.0026, 1) });
    drawOn(pt, dorsum, path.map(([s, t]) => [s, t - .006]), { ink: '#f3cdb0', alpha: .035 * fine, width: wid(.001, 1) });
  }
  // Fine hairs on the back of the hand, lying distally and toward the little finger's side,
  // denser toward the wrist (terminal hairs about 0.05 mm thick, 5 to 9 mm long).
  const hairs = ease((px - 450) / 500);
  if (hairs > 0) {
    for (let q = 0; q < 46; q++) {
      const x = -.1 + hash(q, 7) ** 1.4 * .075, y = (hash(q, 8) * 1.6 - .6) * DW(x) * .85, len = .005 + .004 * hash(q, 9), ang = .45 + .5 * hash(q, 10), bend = (hash(q, 11) - .3) * .5;
      const path = []; for (let r = 0; r <= 5; r++) { const g = r / 5, a = ang + bend * g; path.push(dorsumST(x + Math.cos(a) * len * g, y + Math.sin(a) * len * g)); }
      drawOn(pt, dorsum, path, { ink: '#5b4233', alpha: .32 * hairs, width: wid(.00005, 1) });
    }
  }
  // The skin's surface: shallow furrows in three directions, about 0.45 mm apart, making the
  // small diamonds seen on the back of a hand (microrelief; Lagarde and others, Skin Res.
  // Technol. 2005), painted into the back of the hand's own quads as a texture.
  dorsum.texAlpha = ease((px - 900) / 1400);
}
function paintHand(pt, H, poseName, mirror, sleeve) {
  const fr = pt.frame(H.origin, H.a, H.b, H.n), c = pt.cam(fr, [-.03, 0, .01]), px = pt.px(c, .19);
  if (px < 1.2) return null;
  if (px < 7) { // a few pixels: a single shaded blob
    const p = pt.scr(c); pt.item(c[2], ctx => { ctx.fillStyle = '#c99674'; ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(.6, px * .3), 0, TAU); ctx.fill(); });
    return { fr, px };
  }
  const parts = handParts(pt, fr, poseName, mirror);
  pt.mesh(fr, parts.dorsum, SKIN_MAT);
  // Where the fingers meet the back of the hand, the painter needs to know which lies in front:
  // seen from the back of the hand, the back of the hand; from anywhere else, the knuckles.
  const ol = Math.hypot(...fr.o) || 1, zl = Math.hypot(...fr.Z) || 1, facing = -dot(fr.o, fr.Z) / ol / zl;
  const fingerBias = lerp(.008, -.006, ease((facing - .2) / .2));
  for (const f of parts.fingers) pt.mesh(fr, f.m, SKIN_MAT, 0, fingerBias);
  pt.mesh(fr, parts.thumb.m, SKIN_MAT, 0, fingerBias + .002);
  if (sleeve) pt.mesh(fr, parts.sleeve, JACKET);
  // Ribbing round the cuff.
  if (sleeve && px > 220) for (let q = 0; q < 40; q++) { const t = q / 40; drawOn(pt, parts.sleeve, [[.9, t], [1, t]], { ink: '#20323f', alpha: .35 * ease((px - 220) / 300), width: z => .002 * pt.F / z }); }
  handDetail(pt, H, parts, px, mirror);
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
// A man 1.75 m tall in a wool cap, a field jacket, jeans and canvas shoes. He faces south (-v)
// and turns his head a little toward his puppy. Body sizes follow NASA-STD-3000's 50th
// percentile man: shoulders about 46 cm across, chest about 25 cm deep, hips 36 cm.
const JACKET_INK = rgb('#4b657a'), JACKET_DARK = rgb('#344c5e'), JEANS = rgb('#363e4c'), SHOE = rgb('#4a3f38'), SOLE = rgb('#c9c7b8');
const CAP_INK = rgb('#8a4632'), CAP_DARK = rgb('#6e3526'), HAIR = rgb('#3a2a20'), FACE = rgb('#dcab8c'), LIPS = rgb('#b9786a');
// He sways from the hips; the shoulders and everything above move the whole sway.
const lean = (sway, z) => sway * clamp((z - .85) / .55);
const RIGHT = { s: [-.175, .01, 1.40], e: [-.205, .035, 1.09], w: [-.215, -.03, .855] };
const bodyCache = new Map();
// The body without its sway (the painter leans it), at a level of detail.
function bodyParts(level) {
  if (bodyCache.has(level)) return bodyCache.get(level);
  const k = level, parts = [];
  for (const side of [-1, 1]) {
    const x = side * .095, step = side * .075;
    const leg = tube([[x, .0, .93], [x + .012, step - .025, .49], [x + .004, step, .062]], [[.078, .082], [.058, .06], [.05, .052]], [1, 0, 0], { capStart: true, capEnd: false, samples: 24 });
    parts.push({ m: tubeMesh(leg, cut(10, k, 3), cut(16, k, 6), (s, t) => mix3(JEANS, [.28, .32, .4], .25 * (1 - Math.abs(Math.cos(t * TAU))) * (s > .4 ? 1 : .5))), mat: DENIM, tb: leg, name: 'leg' });
    const turn = side * .12, fx = Math.sin(turn), fy = -Math.cos(turn);
    const heel = [x - .01 * side, step + .055, .043], toe = [x + fx * .2, step + .055 + fy * .265, .029];
    const shoe = tube([heel, mix3(heel, toe, .55), toe], [[.042, .042], [.05, .036], [.045, .026]], [Math.cos(turn), Math.sin(turn), 0], { samples: 20, shape: .8 });
    parts.push({ bias: .004, m: tubeMesh(shoe, cut(8, k, 4), cut(14, k, 6), (s, t, p) => p[2] < .016 ? SOLE : SHOE), mat: CLOTH });
  }
  // The jacket over the torso, open at its hem, with the slope of the shoulders at its top.
  const tz = [[.80, .19, .13], [1.0, .175, .125], [1.22, .19, .135], [1.36, .21, .12], [1.43, .19, .1]];
  const torso = tube(tz.map(([z]) => [0, .005, z]), tz.map(([, w, h]) => [w, h]), [1, 0, 0], { capStart: false, capEnd: true, samples: 32, shape: .82, capLen: .045 });
  parts.push({ m: tubeMesh(torso, cut(12, k, 4), cut(26, k, 8), (s, t, p) => p[2] > 1.44 ? JACKET_DARK : mix3(JACKET_INK, JACKET_DARK, ease((.84 - p[2]) / .04))), mat: JACKET, tb: torso, name: 'torso' });
  const collar = tube([[0, .012, 1.425], [0, .02, 1.495]], [[.088, .08], [.083, .075]], [1, 0, 0], { capStart: false, capEnd: false, samples: 6 });
  parts.push({ bias: .012, m: tubeMesh(collar, cut(2, k, 1), cut(20, k, 8), () => JACKET_DARK), mat: JACKET });
  const neck = tube([[0, .018, 1.42], [0, .006, 1.58]], [[.058, .056], [.054, .05]], [1, 0, 0], { capStart: false, capEnd: false, samples: 6 });
  parts.push({ bias: .008, m: tubeMesh(neck, cut(3, k, 1), cut(14, k, 6), () => FACE), mat: SKIN_MAT });
  // The other arm hangs at his side.
  const rArm = tube([RIGHT.s, RIGHT.e, RIGHT.w], [[.056, .056], [.048, .048], [.043, .042]], [0, 1, 0], { capEnd: false, samples: 24 });
  parts.push({ bias: .01, m: tubeMesh(rArm, cut(12, k, 3), cut(14, k, 6), s => s > .93 ? JACKET_DARK : JACKET_INK), mat: JACKET });
  bodyCache.set(level, parts);
  return parts;
}
// The upper arm on the lead's side moves with the hand, so it is cut each frame.
function leftUpperArm(actor, level) {
  const local = p => [p[0] - actor.u, p[1] - actor.v, p[2] - actor.z];
  const arm = tube([local(leftShoulder(actor)), local(leftElbow(actor))], [[.057, .057], [.05, .05]], [0, 1, 0], { samples: 10 });
  return tubeMesh(arm, cut(8, level, 3), cut(14, level, 6), () => JACKET_INK);
}
// His head, turned 18° toward the dog and tipped 9° down. Head 23 cm from chin to crown,
// 15 cm across and 19.5 cm front to back (NASA-STD-3000, 50th-percentile man).
const YAW = 18 * Math.PI / 180, PITCH = 9 * Math.PI / 180;
function headFrame(actor) {
  const face0 = [Math.sin(YAW), -Math.cos(YAW), 0], face = add(mul(face0, Math.cos(PITCH)), [0, 0, -Math.sin(PITCH)]);
  const up = add([0, 0, Math.cos(PITCH)], mul(face0, Math.sin(PITCH))), left = cross3(face, up).map(v => -v);
  // His left (x), back (y) and up (z) in street axes.
  return { origin: [actor.u + actor.sway + .006, actor.v - .012, actor.z + 1.648], X: unit3(left), Y: mul(face, -1), Z: up };
}
// A head: a sphere stretched to the head's proportions, the jaw and chin narrowed, the face
// flattened, the back of the skull full. s from crown to chin, t round from his left.
const HR = [.075, .097, .118];
function headFn(s, t) {
  const th = s * Math.PI, ph = t * TAU, st = Math.sin(th), ct = Math.cos(th);
  let x = st * Math.cos(ph), y = st * Math.sin(ph), z = ct;
  const front = clamp(-y), low = clamp(-z);
  x *= HR[0] * (1 - .26 * low * low - .08 * front * low) * (1 + .05 * clamp(z) * (1 - front));
  y *= HR[1] * (y < 0 ? .9 - .1 * low * (1 - Math.abs(x) / HR[0]) : 1 - .35 * low);
  z *= HR[2] * (z < 0 ? 1 - .06 * (1 - front) : 1);
  // The brow ridge and the chin.
  y -= .006 * front * Math.exp(-(((z - .035) / .012) ** 2)) + .004 * front * Math.exp(-(((z + .1) / .012) ** 2));
  return [x, y, z];
}
// Where on the head a direction from its middle comes out (for features).
const headST = (x, y, z) => { const n = Math.hypot(x / HR[0], y / HR[1], z / HR[2]), th = Math.acos(clamp(z / HR[2] / n, -1, 1)), ph = Math.atan2(y / HR[1], x / HR[0]); return [th / Math.PI, ((ph / TAU) + 1) % 1]; };
const capEdge = t => { const ph = t * TAU, front = clamp(-Math.sin(ph)); return .40 + .07 * (1 - front) - .02 * front; };
function headInk(s, t) {
  const front = clamp(-Math.sin(t * TAU)), side = Math.abs(Math.cos(t * TAU));
  // Short dark hair below the cap at the back and sides, stubble on the jaw.
  const hairLine = capEdge(t) + .12 * (1 - front) * (side > .75 ? .6 : 1);
  if (s < hairLine && front < .35) return mix3(HAIR, FACE, ease((front - .15) / .2));
  const jaw = ease((s - .74) / .1) * (front > .15 ? 1 : .6);
  let c = mix3(FACE, [.72, .6, .54], .18 * jaw);
  // Cheeks a little redder.
  c = mix3(c, SKIN_RED, .25 * front * Math.exp(-(((s - .58) / .07) ** 2)) * side);
  return c;
}
function capFn(s, t) {
  const edge = capEdge(t), th = s * edge, p = headFn(th, t), band = ease((th / edge - .72) / .1), puff = 1.075 + .035 * band + .02 * (1 - th / edge);
  return [p[0] * puff, p[1] * puff, p[2] * puff + .004 * (1 - band)];
}
const headCache = new Map();
function headParts(k) {
  if (headCache.has(k)) return headCache.get(k);
  const zero = n => new Float64Array((n + 1) * 3), hs = cut(16, k, 6), cs = cut(9, k, 3), parts = { extra: [] };
  parts.head = grid(headFn, hs, cut(24, k, 8), true, headInk, { A: zero(hs) });
  parts.cap = grid(capFn, cs, cut(24, k, 8), true, s => s > .8 ? CAP_DARK : CAP_INK, { A: zero(cs) });
  for (const side of [-1, 1]) {
    const ear = tube([[side * .072, .006, .018], [side * .079, .016, .0], [side * .077, .012, -.03]], [[.012, .006], [.016, .008], [.011, .006]], [0, 1, 0], { samples: 12 });
    parts.extra.push(tubeMesh(ear, cut(6, k, 3), cut(10, k, 5), () => mix3(FACE, SKIN_RED, .3)));
    const wing = tube([[side * .008, -.09, -.02], [side * .011, -.092, -.025]], [[.005, .0045], [.0045, .004]], [0, 0, 1], { samples: 6 });
    parts.extra.push(tubeMesh(wing, cut(3, k, 2), cut(8, k, 5), () => mix3(FACE, SKIN_RED, .25)));
  }
  // The nose: a wedge from between the eyes to its tip.
  const nose = tube([[0, -.088, .014], [0, -.099, -.01], [0, -.1, -.022]], [[.005, .005], [.007, .0075], [.0095, .0085]], [1, 0, 0], { samples: 12, fillet: 1.4 });
  parts.extra.push(tubeMesh(nose, cut(6, k, 3), cut(10, k, 5), () => mix3(FACE, SKIN_RED, .2)));
  headCache.set(k, parts);
  return parts;
}
function paintHead(pt, actor, px) {
  const hf = headFrame(actor), fr = pt.frame(hf.origin, hf.X, hf.Y, hf.Z), parts = headParts(detailFor(px * 2.6)), { head, cap } = parts;
  pt.mesh(fr, head, SKIN_MAT);
  pt.mesh(fr, cap, { ...CLOTH, rim: .18 });
  for (const m of parts.extra) pt.mesh(fr, m, SKIN_MAT);
  // Eyes, brows and the mouth, drawn on the face.
  const feat = ease((px - 18) / 30);
  if (feat > 0) {
    for (const side of [-1, 1]) {
      const [s0, t0] = headST(side * .033, -.09, .014), lid = [], iris = [];
      for (let q = 0; q < 12; q++) { const a = q / 12 * TAU; lid.push([s0 + .0135 * Math.sin(a) * (Math.sin(a) > 0 ? .85 : 1.1), t0 + .026 * Math.cos(a) * side - .003 * side * Math.sin(a)]); }
      fillOn(pt, head, s0, t0, lid, '#e9ddd2', .75 * feat, ['#5a3a30', .65, Math.max(.6, px * .004)]);
      for (let q = 0; q < 10; q++) { const a = q / 10 * TAU; iris.push([s0 + .001 + .0125 * Math.sin(a), t0 + .0105 * Math.cos(a) * side + .003 * side]); }
      fillOn(pt, head, s0, t0 + .001, iris, '#4b3528', feat);
      const brow = []; for (let q = 0; q <= 6; q++) brow.push([s0 - .05 - .01 * Math.sin(q / 6 * Math.PI), t0 + (q / 6 - .4) * .06 * side]);
      drawOn(pt, head, brow, { ink: '#3d2a20', alpha: .85 * feat, width: z => .0055 * pt.F / z });
    }
    const [sm, tm] = headST(0, -.09, -.058), mouth = [];
    for (let q = 0; q <= 8; q++) mouth.push([sm + .008 * Math.sin(q / 8 * Math.PI), tm + (q / 8 - .5) * .09]);
    drawOn(pt, head, mouth, { ink: '#7b4a40', alpha: .6 * feat, width: z => .0022 * pt.F / z });
    drawOn(pt, head, mouth.map(([s, t]) => [s + .016, t]).slice(2, 7), { ink: css(LIPS), alpha: .25 * feat, width: z => .004 * pt.F / z });
    // Ribs of the knitted cap.
    if (px > 90) for (let q = 0; q < 40; q++) drawOn(pt, cap, [[.82, q / 40], [.9, q / 40], [1, q / 40]], { ink: '#5c2a1c', alpha: .4 * ease((px - 90) / 120), width: z => .0022 * pt.F / z });
  }
}

// The whole walker. Returns his box on screen, or null when none of him is in view.
export function drawWalker(ctx, actor, at, scr, near, focal, w, h, alpha) {
  const { u, v, z, sway } = actor, pt = new Painter(at, w, h, focal, near);
  const body = pt.frame([u, v, z], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  const mid = pt.cam(body, [0, 0, 1]), tall = pt.px(mid, 1.75);
  // Far away a few strokes are enough, and cheap.
  if (tall < 24 && mid[2] > near * 4) return drawTiny(ctx, actor, at, scr, near, focal, w, h, alpha);
  const level = detailFor(tall);
  for (const p of bodyParts(level)) pt.mesh(body, p.m, p.mat, sway, p.bias || 0);
  pt.mesh(body, leftUpperArm(actor, level), JACKET, 0, .01);
  paintHead(pt, actor, pt.px(pt.cam(body, [sway, -.02, 1.64]), .23));
  // The hand at his side, relaxed, and the one round the lead.
  const rw = [RIGHT.w[0] + lean(sway, RIGHT.w[2]), RIGHT.w[1], RIGHT.w[2]], re = [RIGHT.e[0] + lean(sway, RIGHT.e[2]), RIGHT.e[1], RIGHT.e[2]];
  const ra = unit3(sub(add(rw, [0, -.01, -.06]), re)), rn = unit3(sub([-1, -.25, .1], mul(ra, dot([-1, -.25, .1], ra)))), rb = cross3(rn, ra);
  const rOrigin = add([u, v, z], add(rw, mul(ra, .095)));
  paintHand(pt, { a: ra, b: rb, n: rn, origin: rOrigin }, 'relaxed', -1, false);
  const H = handFrame(actor); H.origin = actor.hand;
  paintHand(pt, H, 'fist', 1, true);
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
  const foot = world(0, 0, 0), cap = world(sway, 0, 1.75);
  if (Math.min(foot[2], cap[2]) <= near) return null;
  const size = focal / foot[2], heel = scr(foot), crown = scr(cap), reach = size * .5;
  if (Math.max(heel[0], crown[0]) + reach < 0 || Math.min(heel[0], crown[0]) - reach > w ||
      Math.max(heel[1], crown[1]) + reach < 0 || Math.min(heel[1], crown[1]) - reach > h) return null;
  const bounds = [Infinity, Infinity, -Infinity, -Infinity];
  const point = (p, pad) => { const s = scr(p); bounds[0] = Math.min(bounds[0], s[0] - pad); bounds[1] = Math.min(bounds[1], s[1] - pad); bounds[2] = Math.max(bounds[2], s[0] + pad); bounds[3] = Math.max(bounds[3], s[1] + pad); return s; };
  const stroke = (points, diameter, color) => { const width = Math.max(.65, diameter * size); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); points.forEach((p, i) => { const s = point(p, width / 2); if (i) ctx.lineTo(...s); else ctx.moveTo(...s); }); ctx.stroke(); };
  ctx.save(); ctx.globalAlpha = alpha; ctx.lineJoin = ctx.lineCap = 'round';
  for (const side of [-1, 1]) stroke([world(side * .095 + sway * .1, 0, .9), world(side * .1, side * .075, .06)], .14, '#363e4c');
  stroke([world(sway * .2, 0, .95), world(sway, 0, 1.36)], .36, '#4b657a');
  stroke([world(sway + .17, 0, 1.36), world(.31 + sway, -.18, .89)], .1, '#4b657a');
  stroke([world(sway - .17, 0, 1.36), world(-.21, -.03, .86)], .1, '#4b657a');
  stroke([world(sway, -.01, 1.55), world(sway, -.01, 1.66)], .19, '#d4a283');
  stroke([world(sway, 0, 1.7), world(sway, 0, 1.74)], .17, '#8a4632');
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
  const paw = tube([[-.012, 0, -.004], [.024, 0, -.009]], [[.02, .015], [.019, .012]], [0, 1, 0], { samples: 8, shape: .85 });
  parts.paw = tubeMesh(paw, cut(6, k, 3), cut(10, k, 5), () => WHITE);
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
  const k = detailFor(px * 3), trot = P.trot, parts = dogParts(k), lk = detailFor(px * 1.6);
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
  // Legs, trotting; thighs full, paws big.
  for (const [x0, side, ph, hind] of [[.07, -1, 0, false], [.07, 1, Math.PI, false], [-.085, -1, Math.PI, true], [-.085, 1, 0, true]]) {
    const g = t.gait + ph, fwd = Math.sin(g) * P.step, lift = Math.max(0, Math.cos(g)) * P.step * .55, y = side * .042;
    const pts = hind
      ? [[x0, y, .215 + trot], [x0 + .04 + fwd * .3, y * 1.12, .13], [x0 - .03 + fwd * .7, y, .07 + lift * .5], [x0 - .005 + fwd, y, .025 + lift]]
      : [[x0, y, .225 + trot], [x0 - .015 + fwd * .3, y * 1.06, .13], [x0 - .005 + fwd * .8, y, .06 + lift * .6], [x0 + .005 + fwd, y, .025 + lift]];
    const radii = hind ? [[.036, .046], [.022, .026], [.016, .017], [.016, .016]] : [[.03, .036], [.019, .021], [.016, .016], [.016, .016]];
    const leg = tube(pts, radii, [0, 1, 0], { samples: 20, capEnd: false });
    pt.mesh(fr, tubeMesh(leg, cut(10, lk, 3), cut(10, lk, 5), (s, tt) => coat(hind ? 'thigh' : 'leg', leg.fn(s, tt), s, tt)), FUR, 0, .012);
    pt.mesh(sub3(pts[3], [1, 0, 0], [0, 1, 0], [0, 0, 1]), parts.paw, FUR);
  }
  // Tail, carried up and wagging, its tip white.
  const tail = tube([[-.13, 0, .255 + trot], [-.17, P.wag * .4, .31 + trot], [-.185, P.wag * .8, .37 + trot], [-.175, P.wag, .42 + trot]], [[.017, .018], [.012, .012], [.0095, .0095], [.0085, .0085]], [0, 1, 0], { samples: 20, fillet: 2 });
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
  const pt = new Painter(at, w, h, focal, near), d = paintDog(pt, t);
  if (!d || !pt.items.length) return null;
  pt.flush(ctx, alpha);
  return { box: pt.box, k: focal / Math.max(near, d.head[2]), nose: d.nose[2] > near ? pt.scr(d.nose) : null };
}
