// The Earth as a globe centred on New York, and the label style every scene uses. The city itself
// is in city.js. Measured: the coastlines (Natural Earth 1:110m), and the night side and its lights
// (the real Sun, sun.js; NASA's Black Marble, night-lights.js).
import { drawNightSide } from "./night-lights.js";
import { now, sunDirection, earthVector } from "./sun.js";
const RAD = Math.PI / 180, TAU = Math.PI * 2, IDENTITY = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
// 1 below `a`, 0 above `b`, on a logarithmic scale.
export const below = (W, a, b) => 1 - ease(Math.log(W / a) / Math.log(b / a));

// The globe turns so that Times Square (Broadway at 45th Street) faces the viewer.
export const HERE = { lat: 40.758, lon: -73.9855 };

// Names are written as red's homepage writes them (/home/red/ink.js): a dot on the thing, a
// leader, and the words on a dark plate, kept off words already in the frame where there is room.
const lines = new Map();
function tag(ctx, x, y, text, alpha, w) {
  if (alpha < .03) return;
  let l = lines.get(text); if (!l) { if (lines.size > 800) lines.clear(); l = [text]; lines.set(text, l); }
  const h = ctx.canvas.height / (ctx.getTransform().d || 1);
  redInk.tag(ctx, l, x, y, w, h, alpha);
}
export { tag };

// Every coastline point as a unit vector, turned so that Times Square faces the viewer:
// x east, y north, z toward the viewer.
const sin0 = Math.sin(HERE.lat * RAD), cos0 = Math.cos(HERE.lat * RAD);
// The same turn as a matrix from the Earth's own axes (sun.js: x toward 0° 0°, y toward 90° E, z north).
const sinL = Math.sin(HERE.lon * RAD), cosL = Math.cos(HERE.lon * RAD);
export const TURN = [[-sinL, cosL, 0], [-sin0 * cosL, -sin0 * sinL, cos0], [cos0 * cosL, cos0 * sinL, sin0]];
const product = (a, b) => a.map(row => [0, 1, 2].map(j => row[0] * b[0][j] + row[1] * b[1][j] + row[2] * b[2][j]));
/** The globe's turn for a camera view R: from the turned axes to the frame's (right, down, away). */
export const globeTurn = R => [[R[0][0], -R[0][1], -R[0][2]], [R[1][0], -R[1][1], -R[1][2]], [R[2][0], -R[2][1], -R[2][2]]];
/** The globe's turn that shows the Earth's axes P (Earth to frame) as they are. */
export const turnFor = P => product(P, [[TURN[0][0], TURN[1][0], TURN[2][0]], [TURN[0][1], TURN[1][1], TURN[2][1]], [TURN[0][2], TURN[1][2], TURN[2][2]]]);
const turned = (lon, lat) => {
  const p = lat * RAD, l = (lon - HERE.lon) * RAD, x = Math.cos(p) * Math.sin(l), y = Math.sin(p), z = Math.cos(p) * Math.cos(l);
  return [x, y * cos0 - z * sin0, y * sin0 + z * cos0];
};
const LAND = atlasLand.map(polygon => polygon.map(ring => {
  const pts = new Float32Array(ring.length * 3); let cx = 0, cy = 0, cz = 0;
  ring.forEach(([lon, lat], i) => { const v = turned(lon, lat); pts.set(v, i * 3); cx += v[0]; cy += v[1]; cz += v[2]; });
  const n = Math.hypot(cx, cy, cz) || 1; cx /= n; cy /= n; cz /= n; let far = 1;
  for (let i = 0; i < pts.length; i += 3) far = Math.min(far, pts[i] * cx + pts[i + 1] * cy + pts[i + 2] * cz);
  // Which way round the ring runs about its own middle: the sign of its vector area along the middle.
  let ax = 0, ay = 0, az = 0;
  for (let i = 0; i < pts.length; i += 3) { const j = (i + 3) % pts.length; ax += pts[i + 1] * pts[j + 2] - pts[i + 2] * pts[j + 1]; ay += pts[i + 2] * pts[j] - pts[i] * pts[j + 2]; az += pts[i] * pts[j + 1] - pts[i + 1] * pts[j]; }
  return { pts, centre: [cx, cy, cz], radius: Math.acos(clamp(far, -1, 1)), sense: Math.sign(ax * cx + ay * cy + az * cz) };
}));
const FLIP = 1;
// Where "Lights at night" points: one of the large cities that shine brightest on NASA's Black
// Marble, the one on the night side (the Sun 10° or more below its horizon) nearest the middle of
// the disc. New York has its own name. The choice is kept until that city leaves the night or the
// near side, or another is much nearer the middle, and the leader slides between cities.
const NIGHT_CITIES = [
  [41.88, -87.63], [34.05, -118.24], [29.76, -95.37], [32.78, -96.8], [33.75, -84.39], [25.76, -80.19], [38.91, -77.04],
  [42.36, -71.06], [39.95, -75.17], [43.65, -79.38], [45.5, -73.57], [42.33, -83.05], [37.77, -122.42], [47.61, -122.33],
  [33.45, -112.07], [39.74, -104.99], [19.43, -99.13], [4.71, -74.07], [-12.05, -77.04], [-23.55, -46.63], [-22.91, -43.17],
  [-34.6, -58.38], [-33.45, -70.67], [51.51, -.13], [48.86, 2.35], [40.42, -3.7], [52.52, 13.4], [45.46, 9.19], [55.76, 37.62],
  [41.01, 28.98], [30.04, 31.24], [6.52, 3.38], [-26.2, 28.05], [24.71, 46.68], [25.2, 55.27], [35.69, 51.39], [24.86, 67.01],
  [28.61, 77.21], [19.08, 72.88], [22.57, 88.36], [23.81, 90.41], [13.76, 100.5], [39.9, 116.41], [31.23, 121.47],
  [23.13, 113.26], [37.57, 126.98], [35.68, 139.69], [34.69, 135.5], [14.6, 120.98], [-6.21, 106.85], [-33.87, 151.21], [-37.81, 144.96],
].map(([lat, lon]) => earthVector(lat, lon));
const NIGHT_SIN = Math.sin(-10 * RAD);
let nightPick = -1, nightAt = null;
function nightCity(P, u) {
  const facing = v => P[2][0] * v[0] + P[2][1] * v[1] + P[2][2] * v[2];
  const off = v => Math.hypot(P[0][0] * v[0] + P[0][1] * v[1] + P[0][2] * v[2], P[1][0] * v[0] + P[1][1] * v[1] + P[1][2] * v[2]);
  const ok = v => v[0] * u[0] + v[1] * u[1] + v[2] * u[2] < NIGHT_SIN && facing(v) < -.35;
  let best = -1, bestOff = Infinity;
  NIGHT_CITIES.forEach((v, i) => { if (ok(v) && off(v) < bestOff) { best = i; bestOff = off(v); } });
  if (best < 0) return null;
  if (!(nightPick >= 0 && ok(NIGHT_CITIES[nightPick]) && off(NIGHT_CITIES[nightPick]) < bestOff + .25)) nightPick = best;
  const target = NIGHT_CITIES[nightPick];
  if (!nightAt) nightAt = target.slice();
  else {
    const m = nightAt.map((a, k) => a + (target[k] - a) * .25), n = Math.hypot(...m) || 1;
    nightAt = m.map(a => a / n);
  }
  return nightAt;
}
const GRATICULE = (() => {
  const lines = [];
  for (let lon = -180; lon < 180; lon += 30) lines.push(Array.from({ length: 61 }, (_, i) => turned(lon, -90 + i * 3)));
  for (let lat = -60; lat <= 60; lat += 30) lines.push(Array.from({ length: 121 }, (_, i) => turned(-180 + i * 3, lat)));
  return lines;
})();

/** The Earth as a disc of radius r pixels at x, y. opts.A replaces the turn the view R gives
 * (the pull back shows the Earth as it really stands toward the Sun); opts.night: false leaves out
 * the night side, for a globe hidden under the regional chart. */
export function globe(ctx, w, h, x, y, r, alpha = 1, R = IDENTITY, opts = {}) {
  // A point of the sphere (east, north, toward the viewer) in the frame's axes (right, down, away), turned by R.
  const A = opts.A || globeTurn(R);
  if (alpha < .01 || r < .5) return;
  ctx.save(); ctx.globalAlpha = alpha;
  if (r < 3) { ctx.fillStyle = '#7fb48a'; ctx.beginPath(); ctx.arc(x, y, Math.max(1, r), 0, TAU); ctx.fill(); ctx.restore(); return; }
  // The part of the sphere on screen, as an angle from its middle, when the globe is larger than the frame.
  const reach = Math.hypot(Math.max(x, w - x), Math.max(y, h - y)), cap = reach < r ? Math.asin(reach / r) + .02 : Math.PI;
  // The air glows where the Sun lights it: the halo leans toward the Sun and dims with the share
  // of the disc that is night.
  const P = product(A, TURN), u = sunDirection(now()), sun = P.map(row => row[0] * u[0] + row[1] * u[1] + row[2] * u[2]);
  const lit = opts.night === false ? 1 : .25 + .75 * (1 - sun[2]) / 2, lean = opts.night === false ? 0 : .07 * r;
  if (reach > r) { const hx = x + sun[0] * lean, hy = y + sun[1] * lean, halo = ctx.createRadialGradient(hx, hy, r * .96, hx, hy, r * 1.16); halo.addColorStop(0, '#7fc79a55'); halo.addColorStop(1, '#7fc79a00'); ctx.save(); ctx.globalAlpha = alpha * lit; ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(hx, hy, r * 1.16, 0, TAU); ctx.fill(); ctx.restore(); }
  ctx.fillStyle = '#0f2a24'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip();
  if (r > 28) {
    ctx.strokeStyle = '#2b4a3f'; ctx.lineWidth = .7; ctx.globalAlpha = alpha * .6 * ease((r - 28) / 22); ctx.beginPath();
    for (const line of GRATICULE) { let pen = false; for (const v of line) { if (A[2][0] * v[0] + A[2][1] * v[1] + A[2][2] * v[2] > 0) { pen = false; continue; } const sx = x + (A[0][0] * v[0] + A[0][1] * v[1] + A[0][2] * v[2]) * r, sy = y + (A[1][0] * v[0] + A[1][1] * v[1] + A[1][2] * v[2]) * r; if (pen) ctx.lineTo(sx, sy); else ctx.moveTo(sx, sy); pen = true; } }
    ctx.stroke(); ctx.globalAlpha = alpha;
  }
  ctx.fillStyle = '#3f7350'; ctx.strokeStyle = '#86b98f'; ctx.lineWidth = .8; ctx.beginPath();
  for (const polygon of LAND) for (const ring of polygon) {
    const c = ring.centre, away = Math.acos(clamp(-(A[2][0] * c[0] + A[2][1] * c[1] + A[2][2] * c[2]), -1, 1));
    if (away - ring.radius > Math.min(cap, Math.PI / 2 + .05)) continue;
    const p = ring.pts; let was = false, from = 0, first = null, swept = 0;
    const step = (sx, sy, behind, start) => {
      // A point on the far side is held at the limb. Two such points in a row are joined round the
      // limb, the short way, so a shape that passes behind the Earth never cuts a chord across it.
      const angle = Math.atan2(sy, sx);
      if (!start) { const d = ((angle - from) % TAU + TAU) % TAU; swept += d > Math.PI ? d - TAU : d; }
      if (behind) { const n = Math.hypot(sx, sy) || 1; sx /= n; sy /= n; }
      if (start) ctx.moveTo(x + sx * r, y + sy * r);
      else if (behind && was) ctx.arc(x, y, r, from, angle, ((angle - from) % TAU + TAU) % TAU > Math.PI);
      else ctx.lineTo(x + sx * r, y + sy * r);
      was = behind; from = angle;
    };
    for (let i = 0; i < p.length; i += 3) {
      const sx = A[0][0] * p[i] + A[0][1] * p[i + 1] + A[0][2] * p[i + 2], sy = A[1][0] * p[i] + A[1][1] * p[i + 1] + A[1][2] * p[i + 2], behind = A[2][0] * p[i] + A[2][1] * p[i + 1] + A[2][2] * p[i + 2] > 0;
      if (!i) first = [sx, sy, behind];
      step(sx, sy, behind, !i);
    }
    if (first) step(first[0], first[1], first[2], false);
    ctx.closePath();
    // A ring that runs right round the middle of the disc holds either the point facing the viewer
    // or the point opposite it. Round the opposite point, the ring drawn flat fills the wrong side,
    // so the whole disc is added once to turn it back.
    if (Math.round(swept / TAU) * ring.sense === FLIP) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); ctx.closePath(); }
  }
  ctx.fill('evenodd'); if (r > 90) { ctx.globalAlpha = alpha * .5 * ease((r - 90) / 45); ctx.stroke(); ctx.globalAlpha = alpha; }
  // Lit by the Sun where it is now: day, twilight and night, and the night side's lights.
  if (opts.night !== false) drawNightSide(ctx, w, h, x, y, r, P, alpha);
  ctx.restore(); ctx.restore();
  // The night side's name, on it, while the globe is whole in the frame and night is a good part of it.
  const share = ease((sun[2] + .25) / .5), size = ease((r - 50) / 30) * (1 - ease((r - .42 * Math.min(w, h)) / (.12 * Math.min(w, h))));
  if (opts.night !== false && share * size > .03) {
    const c = nightCity(P, u);
    if (c) tag(ctx, x + (P[0][0] * c[0] + P[0][1] * c[1] + P[0][2] * c[2]) * r, y + (P[1][0] * c[0] + P[1][1] * c[1] + P[1][2] * c[2]) * r, 'Lights at night', alpha * share * size, w);
    else {
      const n = Math.hypot(sun[0], sun[1]), k = sun[2] > 0 ? Math.min(.55, n) / Math.max(n, 1e-6) : .55 / Math.max(n, 1e-6);
      tag(ctx, x - sun[0] * r * k, y - sun[1] * r * k, 'Lights at night', alpha * share * size, w);
    }
  }
}
