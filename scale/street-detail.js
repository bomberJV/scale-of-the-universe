// What a walker in Times Square has round him at arm's length, drawn into city.js's street: the
// litter and wear on the pedestrian island he stands on, the roadway's manholes (one of them
// venting Con Edison steam), the plaza's furniture on the sidewalks either side, people crossing
// close behind him, and his breath on a cold evening. Coordinates match city.js: u across the
// avenue (east), v up it (north), z up, in meters; the island is pigeon.js's REFUGE.
//
// Cost (Brandon reviews on an old iPhone; Safari keeps little canvas memory): everything here is
// a handful of canvas calls a frame. Flat things on the ground are batched into one path per ink
// and skipped below a pixel; the concrete's grain is one 128 px tile whose pattern is made once
// per canvas and fades out where app.js blurs the street (below 0.65 m); standing things are
// sorted with the street's actors and culled off screen; the steam is ten puffs drawn unturned
// from three 64 px sprites per tint (made once; no full-size canvases), skipped when faint, off
// screen or bigger than the frame; people are projected, shaded shapes (a dozen fills each), not
// meshes. Measured with an alternating on/off frame test, the whole module (with the walker's
// cup) costs about 2.5 to 3% of the frame at 2 m and 0.5 m on a phone-sized and a desktop view.
//
// Sizes and sources (each name the frame writes has a note in notes.js):
// - Chewing gum: flattened gum is the black spotting of New York's pavements (Legal Affairs, "The
//   Designer as Gumshoe"); a trodden piece is about 1 to 2.5 cm across. Drawn.
// - Cigarette butts: the most littered item on Earth, about 4.5 trillion a year (Johns Hopkins,
//   2024). A standard filter is about 7.8 mm thick; a butt about 2.5 to 3.5 cm long.
// - A plastic bottle cap (28 mm neck finish, about 3 cm across), a beer bottle's crown cap (about
//   3.2 cm across, 21 crimps), and a till receipt on 80 mm thermal paper. No logos, no text.
// - Road salt: Sanitation spreads rock salt on the streets when snow or ice comes; its grains and
//   dried white residue lie by the curbs from the first storms (about mid-December in New York)
//   into March. Shown only in that season (no weather is invented: no snow, no rain).
// - Steel-faced curb: New York's standard curb, concrete with a steel angle along its top edge
//   (NYC Street Design Manual, "Cast-in-Place Steel-Faced Concrete").
// - Manhole steam: Con Edison's steam system serves over 1,700 buildings in Manhattan; the vapor
//   from its manholes is rain or groundwater boiled off the hot pipes, or a small leak (Wikipedia,
//   New York City steam system). Prevailing winter winds in New York are from the northwest, so
//   the plume leans a little southeast. The pavement round a venting manhole stays wet, and at
//   night it mirrors the signs. Con Edison: visible steam is water falling on a steam pipe or a
//   cover, or a leak. Covers drawn 69 cm across (above) with a plain lattice (no lettering).
// - Times Square's plazas: "Almost every plaza holds immobile benches and moveable tables and
//   chairs" (NYC Street Activity Permit Office, Times Square); metal security bollards stand along
//   the plazas (NYPD, 2017); granite planters; free-newspaper boxes at the corners (no names).
//   Not confirmed: whether the movable chairs stay out in winter, and their color.
// - The pedestrian signal on the island: countdown heads (NYC, from 2010) with their bottoms about
//   2.4 m up and numbers 18 cm tall, and an accessible push button about 1.1 m up, its face
//   parallel to the crosswalk and its arrow along it (NYC DOT APS; MUTCD 2009, 4E.05, 4E.07,
//   4E.08, 4E.12). Whether this island has its own pole is not confirmed.
// - People waiting on the island: two late crossers, caught by the flashing hand, wait on its
//   north end for the next walk signal, as people do on wide avenues.
// - Breath: visible when the air is below about 45 °F (Farmers' Almanac). The air temperature is
//   not measured here: it is Central Park's 1991-2020 normal for the date and hour (NWS, daily
//   normal highs and lows), so the walker's breath shows on a typical cold evening, not a mild one.
import { REFUGE, PERCH } from './pigeon.js';
import { BASKET } from './litter-basket.js';
import { signalPhase } from './street-traffic.js';

const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const hash = (a, b, c = 0) => { const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return v - Math.floor(v); };
const frac = x => x - Math.floor(x);

// ── the island and what must stay clear on it ─────────────────────────────────────────────────
const TOP = REFUGE.height;
const ISLAND = [[PERCH.left + .10, REFUGE.front], [PERCH.right - .10, REFUGE.front], [PERCH.right + .89, PERCH.v + .52], [PERCH.right + .89, REFUGE.back - .22],
  [PERCH.right + .67, REFUGE.back], [PERCH.left - .07, REFUGE.back], [PERCH.left - .24, REFUGE.back - .16], [PERCH.left - .24, REFUGE.front + .30]];
function insidePoly(poly, u, v) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ui, vi] = poly[i], [uj, vj] = poly[j];
    if ((vi > v) !== (vj > v) && u < (uj - ui) * (v - vi) / (vj - vi) + ui) inside = !inside;
  }
  return inside;
}
// Distance from a point to the island's outline.
function edgeDistance(u, v) {
  let best = Infinity;
  for (let i = 0; i < ISLAND.length; i++) {
    const [a, b] = ISLAND[i], [c, d] = ISLAND[(i + 1) % ISLAND.length], du = c - a, dv = d - b;
    const t = clamp(((u - a) * du + (v - b) * dv) / (du * du + dv * dv));
    best = Math.min(best, Math.hypot(u - a - du * t, v - b - dv * t));
  }
  return best;
}
// Where the walker's feet, the beagle's round, the basket and the rail's feet are.
// The pedestrian signal's pole stands at the island's east edge, by the crosswalk's south side.
export const SIGNAL = Object.freeze({ u: 1.47, v: -6.95 });
const KEEP_CLEAR = [[-.95, PERCH.v + 1.52, .3], [1.2, PERCH.v + .74, .5], [BASKET.u, BASKET.v, .34], [SIGNAL.u, SIGNAL.v, .16]];
export function islandFree(u, v, margin = .04) {
  if (!insidePoly(ISLAND, u, v) || edgeDistance(u, v) < margin) return false;
  if (KEEP_CLEAR.some(([a, b, r]) => Math.hypot(u - a, v - b) < r)) return false;
  if (v > PERCH.v - .1 && v < PERCH.v + .45 && u > PERCH.left - .05 && u < PERCH.right + .05) return false;
  return true;
}
const onRoad = (u, v) => !insidePoly(ISLAND, u, v) && edgeDistance(u, v) > .03 && Math.abs(u) < 8.8;

// Litter and wear, placed once. Gum: [u, v, radius, dark?, turn, z].
const GUM = [], BUTTS = [], SALT = [], STAINS = [];
for (let k = 0; GUM.length < 48 && k < 900; k++) {
  const u = -1.25 + hash(k, 1) * 2.85, v = -9.0 + hash(k, 2) * 2.85;
  if (islandFree(u, v)) GUM.push([u, v, .006 + hash(k, 3) ** 2 * .008, hash(k, 4) < .75, hash(k, 5) * TAU, TOP]);
}
for (let k = 0, n = 0; n < 60 && k < 900; k++) {
  const u = -4.6 + hash(k, 11) * 9.2, v = -8.4 + hash(k, 12) * 4.6;
  if (onRoad(u, v)) { GUM.push([u, v, .006 + hash(k, 13) * .007, hash(k, 14) < .35, hash(k, 15) * TAU, 0]); n++; }
}
// Butts: [u, v, z, heading]; three on the island, the rest where the wind leaves them, by its curb.
for (const [u, v, a] of [[-.25, -6.92, .7], [1.32, -7.42, 2.1], [-1.12, -6.52, 4.0], [.55, -7.6, 5.2]]) if (islandFree(u, v, .02)) BUTTS.push([u, v, TOP, a]);
for (const [u, v, a] of [[1.79, -7.05, 1.2], [-1.42, -8.1, 3.3], [.62, -5.93, .4], [-1.38, -6.9, 2.6], [2.4, -6.4, 5.5]]) BUTTS.push([u, v, 0, a]);
// Salt: grains near the island's curb and dried residue along it.
for (let k = 0; SALT.length < 46 && k < 900; k++) {
  const u = -1.6 + hash(k, 21) * 3.6, v = -10.3 + hash(k, 22) * 4.5, d = edgeDistance(u, v), on = insidePoly(ISLAND, u, v);
  if (d < (on ? .18 : .32) && d > .015 && (on ? islandFree(u, v, .015) : true)) SALT.push([u, v, .0025 + hash(k, 23) * .004, hash(k, 24) * TAU, on ? TOP : 0]);
}
// Faint darker blotches: old spills and the grime of a busy crossing, and the stain under the basket.
for (let k = 0; k < 7; k++) STAINS.push([-1.0 + hash(k, 31) * 2.4, -9.6 + hash(k, 32) * 3.3, .18 + hash(k, 33) * .3, .5 + hash(k, 34) * .4, hash(k, 35) * TAU]);
STAINS.push([BASKET.u + .05, BASKET.v - .05, .46, .8, .4]);
// Fallen London plane leaves (New York's commonest street tree, over 80,000: NYC Parks), dry and
// curled: drawn about 18 cm across, five-lobed. [u, v, z, size, turn, ink]. They lie about from late October to the new year.
const LEAVES = [[-.55, -6.45, TOP, .18, .8, '#7a5a35'], [1.42, -6.75, TOP, .16, 2.6, '#8a6a3e'], [2.3, -5.7, 0, .19, 4.1, '#6b4e2f'], [-2.1, -7.6, 0, .17, 1.7, '#86643a']];
const LEAF = [[0, -.5], [.12, -.22], [.42, -.34], [.3, -.05], [.5, .12], [.18, .14], [.1, .42], [0, .2], [-.1, .42], [-.18, .14], [-.5, .12], [-.3, -.05], [-.42, -.34], [-.12, -.22]];
const CAP = { u: .82, v: -7.02, r: .015, h: .011 }, CROWN = { u: -1.62, v: -6.72, r: .016 };
const RECEIPT = { u: .64, v: -6.8, turn: .55, w: .08, l: .17 };
// Joints scored across the island, and the long one down its middle.
const JOINTS = [[[-1.3, -8.55], [1.65, -8.55]], [[-1.3, -7.05], [1.65, -7.05]], [[.18, -10.12], [.18, -6.08]]];

// ── the roadway ────────────────────────────────────────────────────────────────────────────────
// Covers 69 cm across: New York's standard 27-inch sewer manhole frame (NYC DEP sewer design
// standards); Con Edison's own cover size was not found, so the steam's is drawn the same.
export const STEAM = Object.freeze({ u: 1.35, v: -1.1, r: .345 });
const MANHOLES = [STEAM, { u: -3.6, v: -3.4, r: .345 }];
const WET = Array.from({ length: 14 }, (_, i) => { const a = i / 14 * TAU, r = 1.15 + .35 * Math.sin(a * 3 + 1) + .2 * Math.sin(a * 5 + 2); return [STEAM.u + .25 + r * Math.cos(a) * 1.1, STEAM.v - .2 + r * Math.sin(a) * .8]; });
// Utility cuts patched in a different asphalt: very New York.
const PATCHES = [[[2.1, -4.6], [3.9, -4.6], [3.9, -3.3], [2.1, -3.3]], [[-2.6, 1.2], [-1.4, 1.2], [-1.4, 3.9], [-2.6, 3.9]]];
// Catch basins in the curb at the corners, just upstream of the crosswalks.
const BASINS = [[8.72, 9.7], [-8.72, 9.7], [8.72, -9.7], [-8.72, -9.7]];
// The screens' colors the wet patch gives back at night.
const SIGNS = ['#ff3fa4', '#3fd6ff', '#ffd23f', '#ffffff', '#ff6a3f'];

// ── standing things on the plazas ──────────────────────────────────────────────────────────────
// [kind, u, v, extra]. The plaza furniture stands on the sidewalks (15 m wide here, as the
// plazas are), clear of the benches, lamps and kiosks city.js already places.
export const STANDING = (() => {
  const out = [['steam', STEAM.u, STEAM.v], ['signal', SIGNAL.u, SIGNAL.v]];
  for (const side of [-1, 1]) for (const end of [-1, 1]) for (let k = 0; k < 7; k++) out.push(['bollard', side * 9.42, end * (9.9 + k * 1.5)]);
  out.push(['bistro', 11.9, 19.4, 0], ['bistro', 14.3, 21.6, 1], ['bistro', 12.1, 24.1, 2], ['bistro', -12.2, 15.6, 3], ['bistro', -14.4, 18.9, 4], ['bistro', 12.4, -19.5, 5]);
  out.push(['planter', 11.3, 27.6], ['planter', -11.3, 23.2], ['planter', 11.3, -23.4], ['planter', -11.3, -21.0]);
  out.push(['boxes', 10.05, 10.4], ['hydrant', 9.72, 8.98], ['hydrant', -9.72, -9.2]);
  return out;
})();
const HALF = { steam: [1.6, 1.6, 3.5], signal: [.36, .3, 3.3], bollard: [.15, .15, .95], bistro: [1, 1, 1], planter: [.8, .8, 1.4], boxes: [.4, .9, 1.2], hydrant: [.3, .3, .8] };
export const NAMES = { steam: 'Manhole steam', signal: 'Pedestrian signal', button: 'Push button', bollard: 'Security bollard', bistro: 'Bistro chair', planter: 'Planter', boxes: 'Newspaper box', hydrant: 'Fire hydrant',
  gum: 'Chewing gum', butt: 'Cigarette butt', cap: 'Bottle cap', receipt: 'Receipt', salt: 'Road salt', curb: 'Steel-faced curb', manhole: 'Manhole cover', basin: 'Catch basin', breath: 'Breath', pedestrian: 'Pedestrian', leaf: 'London plane leaf' };

// ── the season and the hour, from normals, not weather ─────────────────────────────────────────
// Central Park's normal daily low and high (°F, 1991-2020, NWS) on the 1st and 15th of each month.
const LOWS = [30, 28, 28, 30, 32, 35, 40, 45, 51, 55, 60, 64, 69, 70, 70, 69, 67, 63, 57, 52, 46, 42, 38, 34];
const HIGHS = [41, 39, 40, 42, 45, 49, 56, 62, 68, 71, 75, 80, 84, 85, 85, 84, 81, 77, 70, 65, 59, 54, 49, 44];
// Local standard time is close enough (an hour's error only in summer, when no breath shows).
function local(ms) { const d = new Date(ms - 5 * 3600e3); return { month: d.getUTCMonth(), day: d.getUTCDate(), hour: d.getUTCHours() + d.getUTCMinutes() / 60 }; }
function normal(table, month, day) {
  const x = month * 2 + (day - 1) / 15, i = Math.floor(x) % 24, j = (i + 1) % 24, k = x - Math.floor(x);
  return table[i] + (table[j] - table[i]) * k;
}
/** The normal air temperature (°F) at Times Square for a moment: coldest near 6 am, warmest near 3 pm. */
export function typicalAir(ms) {
  const { month, day, hour } = local(ms), lo = normal(LOWS, month, day), hi = normal(HIGHS, month, day);
  const h = (hour + 24 - 6) % 24, rise = h < 9 ? (1 - Math.cos(Math.PI * h / 9)) / 2 : (1 + Math.cos(Math.PI * Math.pow((h - 9) / 15, .6))) / 2;
  return lo + (hi - lo) * rise;
}
/** How visible breath is (0..1): none above about 48 °F, clear below 40 °F. */
export const breathShows = ms => ease((48 - typicalAir(ms)) / 8);
/** How many fallen leaves still lie about (0..1): late October to the end of December. */
export function leafSeason(ms) {
  const { month, day } = local(ms), x = month + (day - 1) / 31;
  return ease((x - 9.6) / .6) * (1 - ease((x - 11.4) / .55));
}
/** How much road salt lies by the curbs (0..1): from the usual first snows of mid-December to March. */
export function saltSeason(ms) {
  const { month, day } = local(ms), x = month + (day - 1) / 31;           // months since 1 January
  const t = x < 6 ? x + 12 : x;                                               // run the winter on: 11.3 is 10 December
  return ease((t - 11.3) / .7) * (1 - ease((t - 14.3) / .7));
}

// ── people crossing close behind him ───────────────────────────────────────────────────────────
// They cross the avenue on the south crosswalk with the walk signal (the avenue's red, the first
// 40 s of each minute in street-traffic.js), passing round the north end of the island, then wait
// at the far curb for the next walk signal and cross back. Two set off late, in the flashing
// hand, and are caught by the light: they step up onto the island's north end, wait there for the
// next walk signal (a short way behind the walker) and go on. Nobody walks through the walker,
// his dog or the basket, and none comes near the camera (city.js pushes everyone clear).
// [lane v, delay s, speed m/s, flip, coat, style, late (waits on the island)]
export const PASSERS = [
  [-5.3, 32.5, 1.3, 0, '#2b3a4f', { hat: '#c9b48a', scarf: '#8a2f2a', long: true, puffer: true }, true],
  [-5.76, 33.6, 1.24, 1, '#6b2f36', { hood: true, cup: true, hair: '#1a1410' }, true],
  [-5.9, .6, 1.38, 0, '#1d2230', { bag: '#b08a5a', hat: '#7c2f35' }],
  [-6.4, 2.2, 1.22, 1, '#a9875c', { cup: true, hair: '#3a2a1e' }],
  [-6.9, 4.1, 1.42, 0, '#2a2d2b', { phone: true, hat: '#2c3e5c', long: true }],
  [-7.3, 1.4, 1.3, 1, '#5b2a30', { bag: '#e8e4da', hair: '#1a1410', long: true, puffer: true }],
  [-6.1, 6.0, 1.26, 1, '#3c4a5e', { phone: true, hair: '#6b4a2e', hood: true }],
  [-6.7, 5.2, 1.34, 0, '#1a1a1c', { cup: true, hat: '#9a9a98', puffer: true }],
];
const CURB_AT = 10.1;
// Distance along a crossing of length D at time t (s), for a walker who speeds up and slows down
// over `ta` seconds at each end: [distance, speed].
function stroll(t, D, speed, ta = .8) {
  const T = D / speed, vmax = D / (T - ta);
  if (t <= 0) return [0, 0, T];
  if (t < ta) return [.5 * vmax * t * t / ta, vmax * t / ta, T];
  if (t < T - ta) return [vmax * (t - ta / 2), vmax, T];
  if (t < T) return [D - .5 * vmax * (T - t) ** 2 / ta, vmax * (T - t) / ta, T];
  return [D, 0, T];
}
const ISLAND_BACK = REFUGE.back, WAIT_U = [-.6, 1.22];
/** Where passer k is at a time: u, v, z (on the island's top while waiting there), facing
 * (fu, fv), walking amplitude and gait phase. */
export function passerAt(k, time) {
  const [lane, delay, speed, flip, , , waitU] = PASSERS[k];
  if (waitU !== undefined) return lateAt(k, time);
  const phase = signalPhase(time), turn = Math.floor((time + 17) / 60);
  const dir = (turn + flip) % 2 ? -1 : 1, end = CURB_AT + k * .32, D = 2 * end;
  const t = phase - 1 - delay, [s, vel, T] = stroll(t, D, speed);
  const u = dir * (s - end);
  // Round the north end of the island (as city.js routes its own crossers).
  const v = lane + Math.max(0, REFUGE.back + .34 - lane) * (1 - ease((Math.abs(u) - 1.7) / 5));
  // Facing: the way he walks; arrived, he turns over a second to face back across the avenue.
  let a = dir > 0 ? 0 : Math.PI;
  if (t >= T) a += Math.PI * ease((t - T) / 1.2) * (k % 2 ? 1 : -1);
  return { u, v, z: 0, fu: Math.cos(a), fv: Math.sin(a), amp: clamp(vel / 1.1), gait: TAU * s / 1.5 + k };
}
// A late crosser: sets off in the flashing hand, is caught by the light at the island, steps up
// onto its north end and waits there for the next walk signal, then steps down northward into
// the crosswalk and crosses the rest of the way. His route is a smooth curve walked at his pace
// along its length.
const ROUTES = new Map();
function route(k, dir) {
  const key = k * 2 + (dir > 0 ? 1 : 0);
  if (ROUTES.has(key)) return ROUTES.get(key);
  const lane = PASSERS[k][0], end = CURB_AT + .3 + k * .25, stopU = dir > 0 ? WAIT_U[0] : WAIT_U[1], stopV = ISLAND_BACK - .3;
  const pts = [];
  // In along the crosswalk, then a long, gentle curve up onto the island to his spot.
  for (let i = 0; i <= 60; i++) { const u = -dir * end + (stopU - dir * 2.2 + dir * end) * i / 60; pts.push([u, lane]); }
  for (let i = 1; i <= 40; i++) { const f = i / 40, u = stopU - dir * 2.2 * (1 - f); pts.push([u, lane + (stopV - lane) * ease(f) ** 1]); }
  const stop = pts.length - 1;
  // Out: down off the island's north edge, turning along the crosswalk, and on to the far curb.
  const P1 = [stopU + dir * .15, lane], P2 = [stopU + dir * 1.3, lane];
  for (let i = 1; i <= 24; i++) { const f = i / 24, g1 = 1 - f; pts.push([g1 * g1 * stopU + 2 * g1 * f * P1[0] + f * f * P2[0], g1 * g1 * stopV + 2 * g1 * f * P1[1] + f * f * P2[1]]); }
  for (let i = 1; i <= 60; i++) { const u = P2[0] + (dir * end - P2[0]) * i / 60; pts.push([u, lane]); }
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const r = { pts, cum, stop, D1: cum[stop], D: cum[cum.length - 1] };
  ROUTES.set(key, r);
  return r;
}
function along(r, s) {
  const { pts, cum } = r;
  let lo = 0, hi = cum.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
  const f = clamp((s - cum[lo]) / Math.max(1e-9, cum[hi] - cum[lo])), a = pts[lo], b = pts[hi];
  // The way: smoothed over the neighboring segments of the same leg (in to his spot, or out).
  const out = lo >= r.stop, i0 = Math.max(out ? r.stop : 0, lo - 2), i1 = Math.min(out ? pts.length - 1 : r.stop, hi + 2);
  return { u: a[0] + (b[0] - a[0]) * f, v: a[1] + (b[1] - a[1]) * f, du: pts[i1][0] - pts[i0][0], dv: pts[i1][1] - pts[i0][1] };
}
function lateAt(k, time) {
  const [, delay, speed, flip] = PASSERS[k];
  const T0 = time + 17 - delay, round = Math.floor(T0 / 60), tau = T0 - round * 60;
  const dir = (round + flip) % 2 ? -1 : 1, r = route(k, dir);
  const go = 60 - delay + 1.4 + .9 * k;                                       // the next walk signal, and his reaction
  const [s1, v1, T1] = stroll(tau, r.D1, speed), [s2, v2, T2] = stroll(tau - go, r.D - r.D1, speed);
  const s = s1 + s2, vel = Math.max(v1, v2), p = along(r, s);
  // The step up and down the curb takes about a third of a second.
  const z = TOP * ease((ISLAND_BACK + .12 - p.v) / .36);
  // Facing: along his way while he walks, across the avenue while he stands; back across at the curb.
  const walking = clamp(vel / speed), l = Math.hypot(p.du, p.dv) || 1;
  let a = Math.atan2(p.dv / l * walking, dir * (1 - walking) + p.du / l * walking);
  const done = tau - go - T2;
  if (done > 0) a += Math.PI * ease(done / 1.2) * (k % 2 ? 1 : -1);
  return { u: p.u, v: p.v, z, fu: Math.cos(a), fv: Math.sin(a), amp: clamp(vel / 1.1), gait: TAU * s / 1.5 + k, waiting: tau > T1 && tau < go };
}
/** Moves a person standing at (u, v) out of the way of a camera standing at (cu, cv): never
 * nearer than half the radius R, smoothly as either moves. (No push can be both continuous and
 * keep everyone out of a disc, so one whose path runs within a few centimeters of the camera's
 * exact spot swings round it quickly; the routes here keep 0.5 m or more from where the camera
 * stands at 2 m and closer.) */
export function clearOfCamera(u, v, cu, cv, R = 1.4) {
  const du = u - cu, dv = v - cv, d = Math.hypot(du, dv);
  if (d >= R) return [u, v];
  const to = d + (R - d) ** 2 / (2 * R), k = d > 1e-6 ? to / d : 0;
  return d > 1e-6 ? [cu + du * k, cv + dv * k] : [cu + to, cv];
}

// ── the steam, as puffs from a cycle ───────────────────────────────────────────────────────────
const PUFFS = 10, LIFE = 6.8;
/** The plume's puffs at a time: [u, v, z, radius (m), opacity, shape, tint]. Each is born small and
 * dense at the cover, rises, slows, billows out and thins: none appears or vanishes at once. */
export function steamPuffs(time) {
  const out = [];
  for (let k = 0; k < PUFFS; k++) {
    // Each puff has its own path, seeded by its number and by which round of the cycle it is in
    // (the round changes only when the puff is fully faded, so nothing jumps).
    const x = time / LIFE + k / PUFFS, a = frac(x), round = Math.floor(x), seed = k * 13 + round * 7;
    const z = .05 + 2.5 * (1 - (1 - a) ** 1.5);
    const side = (hash(seed, 1) - .5) * .5 * (.3 + a), ahead = (hash(seed, 2) - .5) * .4 * (.3 + a);
    const gust = Math.sin(time * .41 + k * 2.3) * .22 * a + Math.sin(time * 1.1 + k * .7) * .06 * a;
    const lean = .42 * z;                                                       // the northwest wind's lean
    const u = STEAM.u + (hash(seed, 3) - .5) * .4 + side + lean * .7 + gust, v = STEAM.v + (hash(seed, 4) - .5) * .4 + ahead - lean * .5;
    const r = .26 + 1.1 * a ** .75 * (.8 + .4 * hash(seed, 5)), o = .62 * ease(a / .16) * (1 - a) ** 1.6 * (.75 + .5 * hash(seed, 6));
    out.push([u, v, z, r, o, (k + round) % 3, Math.floor(hash(seed, 8) * 4)]);
  }
  // The boil at the cover: a low, wide, steady layer with a slow wobble.
  out.push([STEAM.u + .05, STEAM.v, .12, .62 + .05 * Math.sin(time * .9), .3 + .05 * Math.sin(time * 1.7), 0, 0]);
  return out;
}
// A soft, lumpy puff (overlapping blobs) on a small canvas: three shapes for each tint, 64 px each
// (made once; about 16 kB apiece), drawn unturned so each draw is a plain scaled copy.
const SHAPES = [[[32, 33, 24, .42], [23, 29, 16, .4], [41, 26, 15, .38], [35, 42, 13, .32], [20, 40, 11, .3], [44, 39, 12, .3], [30, 20, 11, .3]],
  [[32, 32, 23, .42], [42, 30, 16, .4], [24, 25, 14, .36], [27, 42, 14, .34], [43, 42, 11, .3], [34, 19, 12, .3]],
  [[31, 34, 22, .42], [21, 34, 15, .38], [40, 35, 16, .38], [33, 22, 15, .34], [45, 24, 10, .28], [26, 45, 11, .3]]];
const SPRITES = new Map();
function sprite(ink, shape = 0) {
  const key = ink + shape;
  let c = SPRITES.get(key);
  if (c !== undefined) return c;
  c = null;
  if (typeof document !== 'undefined') {
    c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    if (g) for (const [x, y, r, a] of SHAPES[shape]) {
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, ink + Math.round(a * 255).toString(16).padStart(2, '0')); gr.addColorStop(.55, ink + Math.round(a * 110).toString(16).padStart(2, '0')); gr.addColorStop(1, ink + '00');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    } else c = null;
  }
  SPRITES.set(key, c);
  return c;
}
// The grain of worn concrete: aggregate specks and mottling on a 128 px tile, laid on the island in
// one fill (an affine fit of the island's plane; its small perspective error does not show in grain).
let GRAIN;
function grain() {
  if (GRAIN !== undefined) return GRAIN;
  GRAIN = null;
  if (typeof document === 'undefined') return GRAIN;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'); if (!g) return GRAIN;
  for (let i = 0; i < 26; i++) { const x = hash(i, 71) * 128, y = hash(i, 72) * 128, r = 10 + hash(i, 73) * 26, a = hash(i, 74) * .16;
    for (const [dx, dy] of [[0, 0], [128, 0], [-128, 0], [0, 128], [0, -128]]) { const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); gr.addColorStop(0, `rgba(${i % 2 ? '0,0,0' : '255,255,255'},${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); } }
  for (let i = 0; i < 1400; i++) { const v = hash(i, 75); g.fillStyle = v < .5 ? `rgba(0,0,0,${.15 + v * .5})` : `rgba(255,255,255,${(v - .5) * .5})`; const r = .5 + hash(i, 76) * 1.3; g.fillRect(hash(i, 77) * 128, hash(i, 78) * 128, r, r); }
  return GRAIN = c;
}
// One pattern per canvas it is drawn on (the street's and the blurred back canvas), made once.
const PATTERNS = new WeakMap();
function grainPattern(ctx) {
  let pat = PATTERNS.get(ctx);
  if (pat !== undefined) return pat;
  const img = grain();
  pat = img && ctx.createPattern && typeof DOMMatrix !== 'undefined' ? ctx.createPattern(img, 'repeat') : null;
  if (pat && !pat.setTransform) pat = null;
  PATTERNS.set(ctx, pat);
  return pat;
}
/** A breath: a small cloud from the mouth every 3.6 s (about 16 breaths a minute), carried
 * forward a little and gone in under two seconds. g: { at, scr, NEAR, F, time, night, breath (how
 * much shows, breathShows) }; the mouth in street coordinates and the way the face is turned. */
export function breathCloud(ctx, g, [mu, mv, mz], [fu, fv], seed) {
  const { at, scr, NEAR, F } = g, img = sprite(g.night > .5 ? '#d9dde2' : '#f2f4f5', Math.floor(seed) % 3);
  if (!img || g.breath < .02) return;
  const base = ctx.globalAlpha;
  for (const back of [0, 1]) {
    const a = frac((g.time + seed) / 3.6) * 3.6 + back * 3.6;
    if (a > 2.2) continue;
    const along = .05 + .3 * (1 - Math.exp(-a * 1.4)), r = .045 + .13 * (1 - Math.exp(-a * 1.2));
    const q = at(mu + fu * along, mv + fv * along, mz - .02 + .03 * a);
    if (q[2] <= NEAR * 2) continue;
    const R = r * F / q[2]; if (R < 1) continue;
    const [x, y] = scr(q);
    ctx.globalAlpha = base * g.breath * .75 * ease(a / .25) * (1 - ease((a - .4) / 1.6));
    ctx.drawImage(img, x - R, y - R, 2 * R, 2 * R);
  }
  ctx.globalAlpha = base;
}
// Lit by the screens at night (warm, magenta, cyan), white by day.
const NIGHT_TINTS = ['#f2e8dc', '#f6d6ee', '#d6ecfa', '#fbeccf'];

// ── the drawing ────────────────────────────────────────────────────────────────────────────────
/** Makes the drawer for one frame. g: { at, scr, path, NEAR, F, w, h, W, time, ms, L, cu, cv, camZ,
 * right (camera's right in u, v), alpha, near, thingInk, groundInk, sunlitAt, box, label, mark, quiet }. */
export function streetDetail(g) {
  const { at, scr, NEAR, F, w, h, L } = g;
  const night = L.night, day = 1 - night;
  const seen = (p, r) => { if (p[2] <= NEAR) return 0; const R = r * F / p[2], [x, y] = scr(p); return x < -R || x > w + R || y < -R || y > h + R ? 0 : R; };
  // A splat on the ground: an irregular polygon round (u, v), or a small disc once under 2 px.
  function splat(ctx, u, v, z, r, turn, seed) {
    const c = at(u, v, z), R = seen(c, r);
    if (R < .35) return false;
    if (R < 2) { const [x, y] = scr(c); ctx.moveTo(x + R, y); ctx.arc(x, y, R, 0, TAU); return true; }
    const pts = [];
    for (let i = 0; i < 9; i++) { const a = turn + i / 9 * TAU, k = r * (.78 + .3 * hash(seed, i)); pts.push(at(u + Math.cos(a) * k, v + Math.sin(a) * k * .85, z)); }
    g.path(pts); return true;
  }
  function polyAt(points, z) { return g.path(points.map(([u, v]) => at(u, v, z))); }
  const apply = (ctx, a) => { ctx.globalAlpha = g.alpha * g.near * a; };
  const D = {};
  // Below 0.65 m app.js draws the street out of focus behind the hand: what is finer than the
  // blur (the concrete's grain) fades out there rather than being drawn and blurred away.
  const sharp = ease((g.W - .45) / .2);

  // The roadway, under the island: asphalt patches, the wet patch by the steam (glossy, the signs
  // in it at night), the manhole covers, the catch basins, gum and butts in the crosswalk.
  D.road = ctx => {
    const ink = g.groundInk('#151d1b', 'asphalt');
    ctx.save();
    apply(ctx, .55); ctx.fillStyle = g.groundInk('#1b2321', 'asphalt'); ctx.beginPath(); for (const p of PATCHES) polyAt(p, .001); ctx.fill();
    apply(ctx, .4); ctx.strokeStyle = g.groundInk('#0d1312', 'asphalt'); ctx.lineWidth = 1; ctx.stroke();
    // The wet patch: darker, and a mirror at a grazing angle.
    ctx.beginPath();
    if (polyAt(WET, .002)) {
      apply(ctx, .6); ctx.fillStyle = mixHex(ink, '#000000', .45); ctx.fill();
      // At night it gives back the screens up the avenue: tall colored streaks, as on any wet
      // street under bright signs (the mirror sees what stands beyond the patch, low over the road).
      if (night > .05 && seen(at(STEAM.u, STEAM.v, 0), 1.5) > 6) {
        const [x0, y0, x1, y1] = box(WET, .002);
        if (x1 - x0 > 4) {
          ctx.save(); ctx.clip();
          for (let i = 0; i < SIGNS.length; i++) {
            // Each a soft streak, brightest at the patch's far edge (nearest the sign's foot in the
            // mirror) and fading toward the viewer.
            const x = x0 + (x1 - x0) * (.14 + .18 * i + .04 * Math.sin(i * 2.3)), ww = Math.max(1, (x1 - x0) * (.012 + .018 * hash(i, 61)));
            const gr = ctx.createLinearGradient(0, y0, 0, y1);
            gr.addColorStop(0, SIGNS[i] + '90'); gr.addColorStop(.45, SIGNS[i] + '30'); gr.addColorStop(1, SIGNS[i] + '00');
            apply(ctx, .55 * night); ctx.fillStyle = gr; ctx.fillRect(x - ww / 2, y0, ww, y1 - y0);
          }
          ctx.restore();
        }
      }
      // A sheen of sky by day.
      if (day > .05) { ctx.beginPath(); polyAt(WET, .002); apply(ctx, .18 * day); ctx.fillStyle = g.thingInk('#9fb3c8'); ctx.fill(); }
    }
    for (const m of MANHOLES) cover(ctx, m);
    for (const [u, v] of BASINS) basin(ctx, u, v);
    ctx.restore();
    litter(ctx, 0);
  };
  function cover(ctx, m) {
    const c = at(m.u, m.v, 0), R = seen(c, m.r);
    if (R < .6) return;
    const ring = Array.from({ length: R > 10 ? 20 : 10 }, (_, i) => { const a = i / (R > 10 ? 20 : 10) * TAU; return [m.u + m.r * Math.cos(a), m.v + m.r * Math.sin(a)]; });
    apply(ctx, .95); ctx.fillStyle = g.thingInk('#2c2a27', g.sunlitAt(m.u, m.v, 0)); ctx.beginPath(); if (!polyAt(ring, .003)) return; ctx.fill();
    g.mark(...box(ring, .003), NAMES.manhole);
    if (R < 5) return;
    // Its rim, and the cast lattice that grips tires (wet and gleaming round the steam).
    ctx.lineWidth = Math.max(.7, .03 * F / c[2]); ctx.strokeStyle = g.thingInk(m === STEAM ? '#6a6660' : '#4a4743'); ctx.stroke();
    if (R < 9) return;
    ctx.save(); ctx.beginPath(); polyAt(ring, .003); ctx.clip();
    ctx.beginPath();
    for (let i = -6; i <= 6; i++) { const o = i * m.r / 6; g.segment(at(m.u + o - m.r, m.v - m.r, .004), at(m.u + o + m.r, m.v + m.r, .004)); g.segment(at(m.u + o - m.r, m.v + m.r, .004), at(m.u + o + m.r, m.v - m.r, .004)); }
    apply(ctx, .5); ctx.lineWidth = Math.max(.6, .012 * F / c[2]); ctx.strokeStyle = g.thingInk(m === STEAM ? '#5e5a55' : '#46433f'); ctx.stroke();
    ctx.restore();
  }
  function basin(ctx, u, v) {
    const s = Math.sign(u), c = at(u, v, 0), R = seen(c, .6);
    if (R < 1) return;
    const plate = [[u - s * .25, v - .45], [u + s * .2, v - .45], [u + s * .2, v + .45], [u - s * .25, v + .45]];
    apply(ctx, .95); ctx.fillStyle = g.thingInk('#1c1b19'); ctx.beginPath(); if (!polyAt(plate, .002)) return; ctx.fill();
    g.mark(...box(plate, .002), NAMES.basin);
    if (R < 8) return;
    ctx.beginPath(); for (let k = 1; k < 9; k++) { const y = v - .45 + k * .1; g.segment(at(u - s * .22, y, .004), at(u + s * .17, y, .004)); }
    apply(ctx, .9); ctx.strokeStyle = g.thingInk('#4c4a46'); ctx.lineWidth = Math.max(.6, .025 * F / c[2]); ctx.stroke();
  }

  // The island's top, over drawRefuge's surface: grime, joints, the steel-faced curb, litter.
  D.island = ctx => {
    const c = at(0, -8, TOP);
    if (seen(c, 4) < 2) return;
    const lit = g.sunlitAt(0, -7.5, .3);
    ctx.save();
    ctx.beginPath(); for (const [u, v, r, sq, t] of STAINS) { const pts = []; for (let i = 0; i < 10; i++) { const a = t + i / 10 * TAU; pts.push([u + Math.cos(a) * r, v + Math.sin(a) * r * sq]); } polyAt(pts, TOP + .0005); }
    apply(ctx, .1); ctx.fillStyle = g.thingInk('#1a1c1a', lit); ctx.fill();
    texture(ctx, ISLAND, TOP + .0004, .4, .55 * (.55 + .45 * night) * sharp);
    // Joints: a groove and the tooled edge either side.
    if (seen(c, .006) > .25) {
      ctx.beginPath(); for (const [a, b] of JOINTS) g.segment(at(a[0], a[1], TOP + .001), at(b[0], b[1], TOP + .001));
      apply(ctx, .55); ctx.strokeStyle = g.thingInk('#3d403c', lit); ctx.lineWidth = Math.max(.6, .008 * F / c[2]); ctx.stroke();
    }
    curb(ctx, lit);
    ctx.restore();
    litter(ctx, TOP);
  };
  // Lays the grain on a ground polygon: one tile per `tile` meters, fitted at the polygon's point
  // nearest the middle of the frame.
  function texture(ctx, poly, z, tile, a) {
    if (a < .01) return;
    const pat = grainPattern(ctx); if (!pat) return;
    // The ground point under the middle of the frame, kept on the polygon's box.
    let u0 = Infinity, v0 = 0, best = Infinity;
    for (let i = 0; i <= 5; i++) for (let j = 0; j <= 5; j++) {
      const u = -1.3 + 2.95 * i / 5, v = -10.12 + 4.04 * j / 5, p = at(u, v, z); if (p[2] <= NEAR * 3) continue;
      const [x, y] = scr(p), d = Math.hypot(x - w / 2, y - h * .62); if (d < best) { best = d; u0 = u; v0 = v; }
    }
    if (!Number.isFinite(u0)) return;
    const o = at(u0, v0, z), du = at(u0 + tile, v0, z), dv = at(u0, v0 + tile, z);
    if (du[2] <= NEAR || dv[2] <= NEAR) return;
    const [ox, oy] = scr(o), [ax, ay] = scr(du), [bx, by] = scr(dv);
    const k = 1 / 128, m = new DOMMatrix([(ax - ox) * k, (ay - oy) * k, (bx - ox) * k, (by - oy) * k, ox, oy]);
    if (Math.abs(m.a * m.d - m.b * m.c) < 1e-6) return;
    pat.setTransform(m);
    ctx.beginPath(); if (!polyAt(poly, z)) return;
    apply(ctx, a); ctx.fillStyle = pat; ctx.fill();
  }
  // The steel angle along the top of the island's curb, on the sides the camera sees.
  function curb(ctx, lit) {
    ctx.beginPath(); let any = false;
    for (let i = 0; i < ISLAND.length; i++) {
      const [a, b] = ISLAND[i], [c2, d] = ISLAND[(i + 1) % ISLAND.length];
      if ((c2 - a) * (g.cv - b) - (d - b) * (g.cu - a) > 0) continue;           // faces away (the outline runs counterclockwise)
      any = g.path([at(a, b, TOP - .02), at(c2, d, TOP - .02), at(c2, d, TOP + .001), at(a, b, TOP + .001)]) || any;
    }
    if (!any) return;
    apply(ctx, .9); ctx.fillStyle = g.thingInk('#6f7471', lit); ctx.fill();
  }
  // Gum, butts, the caps, the receipt and the salt at a height (the island's top or the road).
  function litter(ctx, z) {
    const lit = g.sunlitAt(0, -7, .2);
    ctx.save();
    const named = [];
    for (const dark of [true, false]) {
      ctx.beginPath(); let n = 0;
      for (const [u, v, r, d, t, gz] of GUM) if (gz === z && d === dark && splat(ctx, u, v, z + .0008, r, t, u * 31 + v)) { n++; if (dark && z === TOP) named.push([u, v, r]); }
      if (!n) continue;
      apply(ctx, dark ? .82 : .6); ctx.fillStyle = g.thingInk(dark ? (z ? '#1b1a18' : '#121211') : (z ? '#4e4c48' : '#6b6964'), lit); ctx.fill();
    }
    // Name one gum spot near the middle of the island, while gum is a few pixels across.
    if (z === TOP && named.length && !g.quiet) {
      const [u, v, r] = named.reduce((b, s) => Math.abs(s[0] - .3) + Math.abs(s[1] + 7.3) < Math.abs(b[0] - .3) + Math.abs(b[1] + 7.3) ? s : b);
      const p = at(u, v, z), R = seen(p, r);
      if (R) { const [x, y] = scr(p); g.mark(x - R - 4, y - R - 4, x + R + 4, y + R + 4, NAMES.gum); g.label(p, NAMES.gum, ease((R - 1.5) / 2.5) * (1 - ease((R - 16) / 10)) * (1 - g.below(g.W, .45, .7))); }
    }
    for (const b of BUTTS) if (b[2] === z) butt(ctx, b, lit);
    if (z === TOP) { cap(ctx, lit); receipt(ctx, lit); } else crown(ctx, lit);
    if (g.leaves > .02) for (const L0 of LEAVES) if (L0[2] === z) leaf(ctx, L0, lit);
    const salt = g.salt;
    if (salt > .02) {
      ctx.beginPath(); let n = 0;
      for (const [u, v, r, t, gz] of SALT) {
        if (gz !== z) continue;
        const p = at(u, v, z + .002), R = seen(p, r);
        if (R < .3) continue;
        const [x, y] = scr(p); ctx.rect(x - R, y - R * .8, 2 * R, 1.6 * R); n++;
      }
      if (n) { apply(ctx, .85 * salt); ctx.fillStyle = g.thingInk('#e8ecee', lit); ctx.fill(); }
      // Dried brine along the foot and top of the curb.
      ctx.beginPath(); polyAt(ISLAND.map(([u, v]) => [u * 1.03 + .01, (v + 8.1) * 1.03 - 8.1]), z ? TOP + .0006 : .0006);
      if (!z) polyAt(ISLAND, .0006);
      apply(ctx, .12 * salt); ctx.fillStyle = g.thingInk('#e6e8e6', lit); ctx.fill('evenodd');
    }
    ctx.restore();
  }
  function butt(ctx, [u, v, z, a], lit) {
    const c = at(u, v, z + .004), R = seen(c, .03);
    if (R < .8) return;
    const du = Math.cos(a), dv = Math.sin(a), L1 = .022, L2 = .008, width = Math.max(.6, .0078 * F / c[2]);
    const p0 = at(u - du * .015, v - dv * .015, z + .004), p1 = at(u - du * .015 + du * L1, v - dv * .015 + dv * L1, z + .004), p2 = at(u - du * .015 + du * (L1 + L2), v - dv * .015 + dv * (L1 + L2), z + .004);
    ctx.lineCap = 'butt'; ctx.lineWidth = width; apply(ctx, .95);
    ctx.strokeStyle = g.thingInk('#c89a5e', lit); ctx.beginPath(); g.segment(p0, p1); ctx.stroke();
    ctx.strokeStyle = g.thingInk('#e4e0d6', lit); ctx.beginPath(); g.segment(p1, p2); ctx.stroke();
    if (R > 5) { ctx.fillStyle = g.thingInk('#3b3631', lit); const [x, y] = scr(p2); ctx.beginPath(); ctx.arc(x, y, width * .45, 0, TAU); ctx.fill(); }
    const [x, y] = scr(c); g.mark(x - R, y - R, x + R, y + R, NAMES.butt);
  }
  function leaf(ctx, [u, v, z, size, turn, ink], lit) {
    const c = at(u, v, z), R = seen(c, size / 2);
    if (R < .8) return;
    const cs = Math.cos(turn), sn = Math.sin(turn);
    // Curled: the lobes lift off the ground toward their tips.
    const pts = LEAF.map(([x, y]) => at(u + (x * cs - y * sn) * size, v + (x * sn + y * cs) * size, z + .002 + .025 * Math.hypot(x, y) ** 2));
    apply(ctx, .95 * g.leaves); ctx.fillStyle = g.thingInk(ink, lit); ctx.beginPath(); if (!g.path(pts)) return; ctx.fill();
    if (R > 12) { ctx.beginPath(); for (const [x, y] of [[0, .42], [.42, -.3], [-.42, -.3], [.45, .1], [-.45, .1]]) g.segment(at(u, v, z + .003), at(u + (x * cs - y * sn) * size * .9, v + (x * sn + y * cs) * size * .9, z + .003 + .02 * Math.hypot(x, y) ** 2));
      ctx.strokeStyle = g.thingInk('#a3875c', lit); ctx.lineWidth = Math.max(.5, .003 * F / c[2]); ctx.stroke(); }
    const [x, y] = scr(c); g.mark(x - R, y - R, x + R, y + R, NAMES.leaf);
  }
  function disc(u, v, r, n = 14) { return Array.from({ length: n }, (_, i) => { const a = i / n * TAU; return [u + r * Math.cos(a), v + r * Math.sin(a)]; }); }
  function cap(ctx, lit) {
    const { u, v, r, h: ht } = CAP, c = at(u, v, TOP), R = seen(c, r);
    if (R < .6) return;
    // Lying on its top, open side up: the wall, the rim and the dark inside.
    apply(ctx, .95); ctx.fillStyle = g.thingInk('#2c6db0', lit); ctx.beginPath(); polyAt(disc(u, v, r), TOP + .001); ctx.fill();
    if (R > 2) {
      ctx.beginPath(); polyAt(disc(u, v, r), TOP + ht); ctx.fillStyle = g.thingInk('#3f84c8', lit); ctx.fill();
      ctx.beginPath(); polyAt(disc(u, v, r * .82), TOP + ht + .0005); ctx.fillStyle = g.thingInk('#1d4a7a', lit); ctx.fill();
    }
    const [x, y] = scr(c); g.mark(x - R - 2, y - R - 2, x + R + 2, y + R + 2, NAMES.cap);
  }
  function crown(ctx, lit) {
    const { u, v, r } = CROWN, c = at(u, v, 0), R = seen(c, r);
    if (R < .6) return;
    const pts = Array.from({ length: 42 }, (_, i) => { const a = i / 42 * TAU, k = i % 2 ? r : r * .9; return [u + k * Math.cos(a), v + k * Math.sin(a)]; });
    apply(ctx, .95); ctx.fillStyle = g.thingInk('#a8a39a', lit); ctx.beginPath(); polyAt(R > 4 ? pts : disc(u, v, r, 10), .002); ctx.fill();
    if (R > 3) { ctx.beginPath(); polyAt(disc(u, v, r * .72), .0035); ctx.fillStyle = g.thingInk('#c9c3b6', lit); ctx.fill(); }
    const [x, y] = scr(c); g.mark(x - R - 2, y - R - 2, x + R + 2, y + R + 2, NAMES.cap);
  }
  function receipt(ctx, lit) {
    const { u, v, turn, w: rw, l } = RECEIPT, c = at(u, v, TOP), R = seen(c, l);
    if (R < .8) return;
    const au = Math.cos(turn), av = Math.sin(turn), bu = -av, bv = au;
    // Curled: flat for two thirds of its length, the end lifting off the ground.
    const P = (s, t, z) => at(u + au * (s - .5) * l + bu * (t - .5) * rw, v + av * (s - .5) * l + bv * (t - .5) * rw, TOP + z);
    const lift = s => s < .62 ? .001 : .001 + .03 * ((s - .62) / .38) ** 2;
    apply(ctx, .95); ctx.beginPath();
    for (const [s0, s1] of [[0, .62], [.62, .82], [.82, 1]]) { g.path([P(s0, 0, lift(s0)), P(s1, 0, lift(s1)), P(s1, 1, lift(s1)), P(s0, 1, lift(s0))]); }
    ctx.fillStyle = g.thingInk('#e9e7df', lit); ctx.fill();
    if (R > 30) {
      // Rows of faint print (no words: nothing here is legible).
      ctx.beginPath();
      for (let k = 0; k < 14; k++) { const s = .08 + k * .038, t1 = .15 + .7 * hash(k, 51); if (k % 5 !== 4) g.segment(P(s, .12, lift(s) + .0003), P(s, t1, lift(s) + .0003)); }
      apply(ctx, .35); ctx.strokeStyle = '#6c6a66'; ctx.lineWidth = Math.max(.5, .002 * F / c[2]); ctx.stroke();
    }
    const [x, y] = scr(c); g.mark(x - R * .6, y - R * .6, x + R * .6, y + R * .6, NAMES.receipt);
  }
  function box(points, z) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [u, v] of points) { const p = at(u, v, z); if (p[2] <= NEAR) continue; const [x, y] = scr(p); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    return [x0, y0, x1, y1];
  }

  // Standing things go into city.js's list, sorted with the street's actors.
  D.things = push => {
    for (const [kind, u, v, extra] of STANDING) {
      const [hu, hv, top] = HALF[kind], c = at(u, v, top / 2);
      if (c[2] < -top * 2) continue;
      // Not drawn under a pixel or two: the furniture is far from the island.
      if (c[2] > NEAR && top * F / c[2] < 1.5) continue;
      push({ kind: 'detail', what: kind, u, v, z: 0, extra, halfU: hu, halfV: hv, top });
    }
  };
  D.draw = (ctx, t) => {
    ctx.save();
    if (t.what === 'steam') steam(ctx);
    else if (t.what === 'signal') signal(ctx, t);
    else if (t.what === 'bollard') bollard(ctx, t);
    else if (t.what === 'bistro') bistro(ctx, t);
    else if (t.what === 'planter') planter(ctx, t);
    else if (t.what === 'boxes') boxes(ctx, t);
    else if (t.what === 'hydrant') hydrant(ctx, t);
    ctx.restore();
  };
  function steam(ctx) {
    const base = at(STEAM.u, STEAM.v, 1.4), R = seen(base, 2.2);
    if (R < 2) return;
    if (night <= .02 && day <= .02) return;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const big = Math.min(w, h);
    for (const [u, v, z, r, o, shape, tint] of steamPuffs(g.time)) {
      if (o < .01) continue;
      const p = at(u, v, z); if (p[2] <= NEAR * 2) continue;
      const Rp = r * F / p[2] * 1.25; if (Rp < .8) continue;
      const [x, y] = scr(p); if (x < -Rp || x > w + Rp || y < -Rp || y > h + Rp) continue;
      // Up close a puff thins out, as a cloud does when you are inside it; past the frame's
      // size it is gone, and not drawn.
      const thin = 1 - ease((Rp / big - .6) / .6);
      if (thin * o < .01) continue;
      const white = day > .02 && sprite('#f4f6f7', shape), tinted = night > .02 && sprite(NIGHT_TINTS[tint], shape);
      if (white) { apply(ctx, o * day * .9 * thin); ctx.drawImage(white, x - Rp, y - Rp, 2 * Rp, 2 * Rp); }
      if (tinted) { apply(ctx, o * night * thin); ctx.drawImage(tinted, x - Rp, y - Rp, 2 * Rp, 2 * Rp); }
      x0 = Math.min(x0, x - Rp * .6); y0 = Math.min(y0, y - Rp * .6); x1 = Math.max(x1, x + Rp * .6); y1 = Math.max(y1, y + Rp * .6);
    }
    if (x1 > x0) g.mark(x0, y0, x1, y1, NAMES.steam);
    const top = at(STEAM.u + .3, STEAM.v - .2, 2.3), px = 2.3 * F / Math.max(NEAR, top[2]);
    g.label(top, NAMES.steam, ease((px - 50) / 40) * (1 - ease((px / h - .9) / .3)) * (1 - g.below(g.W, .9, 1.6)), true);
  }
  // The pedestrian signal on the island: a steel pole, a head facing each way along the
  // crosswalk with the hand or the walking figure and the countdown, and the push button's box.
  // Its phases follow the avenue's: walk for the first 12 s of the avenue's red, then the
  // flashing hand counting down to the avenue's green, then the steady hand.
  function signal(ctx, t) {
    const z0 = TOP, lit = g.sunlitAt(t.u, t.v, 1.5), c = at(t.u, t.v, z0 + 1.6), k = F / Math.max(NEAR, c[2]);
    if (c[2] <= NEAR || 3.2 * k < 2) return;
    apply(ctx, 1);
    const steel = '#5d625f';
    cylinder(ctx, t.u, t.v, z0, z0 + .32, .11, '#4f5451', lit, '#5d625f');     // the base
    const pole = cylinder(ctx, t.u, t.v, z0 + .3, z0 + 3.25, .07, steel, lit, '#6a6f6c');
    if (!pole) return;
    const phase = signalPhase(g.time), walk = phase < 12, red = phase >= 38;
    // The flashing hand: on and off once a second, each change over a tenth of a second.
    const flash = walk || red ? 1 : .5 + .5 * clamp(Math.cos(phase * Math.PI * 2) * 5, -1, 1);
    const count = walk || red ? 0 : Math.ceil(38 - phase);
    // Heads facing east and west, the far one first.
    const sides = [1, -1].sort((a, b) => at(t.u + b * .3, t.v, z0 + 2.6)[2] - at(t.u + a * .3, t.v, z0 + 2.6)[2]);
    for (const sd of sides) head(ctx, t.u, t.v, z0 + 2.38, sd, lit, walk, flash, count, k);
    // The push button's box, about 1.1 m up, its face parallel to the crosswalk and its arrow
    // pointing along it (MUTCD 4K): on the pole's south side.
    if (k > 20) {
      const bv = t.v - .1, zb = z0 + .98;
      g.box(t.u - .055, bv - .035, .11, .07, zb + .18, BUTTON, 1, zb);
      const face = at(t.u, bv - .036, zb + .1), toward = at(t.u, bv - .2, zb + .1)[2] < face[2];
      if (toward && k > 50) {
        const [x, y] = scr(face), r = Math.max(.8, .022 * F / face[2]);
        ctx.fillStyle = g.thingInk('#a7acad', lit); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
        // The raised arrow on the button, pointing west across the avenue.
        const [ax, ay] = scr(at(t.u - .016, bv - .037, zb + .1)), [cx2, cy2] = scr(at(t.u + .016, bv - .037, zb + .1));
        ctx.strokeStyle = g.thingInk('#2a2c2b', lit); ctx.lineWidth = Math.max(.6, .004 * F / face[2]); ctx.beginPath(); ctx.moveTo(cx2, cy2); ctx.lineTo(ax, ay);
        const hx = (cx2 - ax) * .35, hy = (cy2 - ay) * .35; ctx.moveTo(ax + hx - hy * .8, ay + hy + hx * .8); ctx.lineTo(ax, ay); ctx.lineTo(ax + hx + hy * .8, ay + hy - hx * .8); ctx.stroke();
        // A small sign above it (the print left illegible).
        const s0 = at(t.u - .045, bv - .037, zb + .2), s1 = at(t.u + .045, bv - .037, zb + .2), s2 = at(t.u + .045, bv - .037, zb + .32), s3 = at(t.u - .045, bv - .037, zb + .32);
        ctx.fillStyle = g.thingInk('#e8e6df', lit); ctx.beginPath(); g.path([s0, s1, s2, s3]); ctx.fill();
      }
      const [bx, by] = scr(at(t.u, bv, zb + .08)), half = .1 * k;
      g.mark(bx - half, by - half, bx + half, by + half, NAMES.button);
    }
    const [tx, ty] = scr(at(t.u, t.v, z0 + 2.9)), [fx, fy] = scr(at(t.u, t.v, z0));
    g.mark(Math.min(tx, fx) - .35 * k, ty, Math.max(tx, fx) + .35 * k, fy, NAMES.signal);
    g.label(at(t.u, t.v, z0 + 3.0), NAMES.signal, ease((3 * k - 60) / 50) * (1 - ease((3 * k / h - 1.1) / .4)) * (1 - g.below(g.W, .9, 1.6)));
  }
  // A signal head: a dark housing 45 cm square on a bracket, its face toward +u (sd 1) or -u.
  function head(ctx, u, v, z, sd, lit, walk, flash, count, k) {
    const hu = u + sd * .1, face = hu + sd * .21;
    ctx.strokeStyle = g.thingInk('#3c403e', lit); ctx.lineWidth = Math.max(.6, .04 * k); ctx.beginPath();
    g.segment(at(u, v, z + .12), at(hu, v, z + .12)); g.segment(at(u, v, z + .34), at(hu, v, z + .34)); ctx.stroke();
    g.box(Math.min(hu, face), v - .225, .21, .45, z + .46, HOUSING, 1, z);
    // The face, seen only from its own side.
    const P = (a, b) => at(face + sd * .002, v + sd * (a - .5) * .4, z + .03 + b * .4);
    const o = P(0, 0), ex = P(1, 0), ey = P(0, 1);
    if (o[2] <= NEAR || ex[2] <= NEAR || ey[2] <= NEAR) return;
    const toward = at(face + sd, v, z + .2)[2] < at(face, v, z + .2)[2];
    if (!toward) return;
    const [ox, oy] = scr(o), [ax, ay] = scr(ex), [bx, by] = scr(ey);
    if (Math.hypot(ax - ox, ay - oy) < 2) return;
    ctx.save();
    ctx.transform((ax - ox) / 100, (ay - oy) / 100, (bx - ox) / 100, (by - oy) / 100, ox, oy);
    // In these units the face is 100 across and 100 up (y up is negative on screen after the flip).
    ctx.transform(1, 0, 0, -1, 0, 100);
    ctx.fillStyle = '#0d0e0e'; ctx.fillRect(0, 0, 100, 100);
    const glow = .35 + .65 * night, base = ctx.globalAlpha;
    if (walk) { ctx.globalAlpha = base * glow; ctx.fillStyle = '#f4f2ea'; figureGlyph(ctx); }
    else {
      ctx.globalAlpha = base * glow * flash; ctx.fillStyle = '#ff7a1f'; handGlyph(ctx);
      if (count > 0) {
        ctx.globalAlpha = base * glow; ctx.fillStyle = '#ff8a2a';
        ctx.font = '700 46px ui-monospace, Menlo, Consolas, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(String(count).padStart(2, ' '), 74, 52);
      }
    }
    ctx.restore();
  }
  // A vertical cylinder: its outline on screen (flat sides and an elliptical top), lit across.
  function cylinder(ctx, u, v, z0, z1, r, ink, lit, capInk) {
    const a = at(u, v, z0), b = at(u, v, z1);
    if (a[2] <= NEAR || b[2] <= NEAR) return null;
    const [ax, ay] = scr(a), [bx, by] = scr(b), ra = r * F / a[2], rb = r * F / b[2];
    if (Math.max(ax, bx) + ra < 0 || Math.min(ax, bx) - ra > w || Math.max(ay, by) < -ra || Math.min(ay, by) > h + ra) return null;
    const col = g.thingInk(ink, lit);
    if (ra < 1.2) { ctx.strokeStyle = col; ctx.lineWidth = Math.max(.6, ra * 2); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); return [ax, by, ra]; }
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(ax - ra, ay); ctx.lineTo(bx - rb, by); ctx.lineTo(bx + rb, by); ctx.lineTo(ax + ra, ay); ctx.closePath(); ctx.fill();
    if (ra > 3) {
      // A darker side away from the light and a highlight: the roundness, without a gradient.
      ctx.fillStyle = mixHex(col, '#000000', .35); ctx.beginPath(); ctx.moveTo(ax + ra * .35, ay); ctx.lineTo(bx + rb * .35, by); ctx.lineTo(bx + rb, by); ctx.lineTo(ax + ra, ay); ctx.closePath(); ctx.fill();
      ctx.fillStyle = mixHex(col, '#ffffff', .25); ctx.beginPath(); ctx.moveTo(ax - ra * .55, ay); ctx.lineTo(bx - rb * .55, by); ctx.lineTo(bx - rb * .3, by); ctx.lineTo(ax - ra * .3, ay); ctx.closePath(); ctx.fill();
    }
    const top = b[1] / b[2] < 0 ? .25 : .25;                                   // the top's ellipse, flattened by the view
    ctx.fillStyle = g.thingInk(capInk || ink, lit); ctx.beginPath(); ctx.ellipse(bx, by, rb, Math.max(.5, rb * Math.abs(squash(u, v, z1)) + .2), 0, 0, TAU); ctx.fill();
    return [ax, by, ra, top];
  }
  // How flat a horizontal circle at a point looks: the sine of the angle the view meets it at.
  function squash(u, v, z) { const p = at(u, v, z), q = at(u, v, z + 1); const dy = q[1] - p[1], dz = q[2] - p[2]; const n = Math.hypot(p[0], p[1], p[2]) || 1; return clamp(Math.abs((-dz * p[1] + dy * p[2]) / n) / (Math.hypot(dy, dz) || 1)); }
  function bollard(ctx, t) {
    const lit = g.sunlitAt(t.u, t.v, .5);
    apply(ctx, 1);
    const r = cylinder(ctx, t.u, t.v, 0, .9, .1, '#7d8386', lit, '#9aa0a3');
    if (r) g.mark(r[0] - r[2], r[1] - r[2], r[0] + r[2], scr(at(t.u, t.v, 0))[1], NAMES.bollard);
  }
  function bistro(ctx, t) {
    const lit = g.sunlitAt(t.u, t.v, .5), c = at(t.u, t.v, .5), R = seen(c, 1);
    if (R < 1) return;
    const k = F / c[2], steel = '#3e4a44';
    apply(ctx, 1); ctx.lineCap = 'round';
    // Two or three chairs round a round table, turned as people left them.
    const chairs = [0, 1, 2].slice(0, 2 + (t.extra % 2)).map(i => { const a = t.extra * 1.3 + i * TAU / (2 + (t.extra % 2)) + .3 * Math.sin(i * 2.1 + t.extra); return [t.u + .58 * Math.cos(a), t.v + .58 * Math.sin(a), a + Math.PI + .25 * Math.sin(i + t.extra)]; });
    // Farthest first.
    const order = chairs.map(ch => ({ ch, d: at(ch[0], ch[1], .4)[2] })).concat([{ table: true, d: c[2] }]).sort((a, b) => b.d - a.d);
    for (const o of order) o.table ? table(ctx, t, lit, steel, k) : chair(ctx, o.ch, lit, steel, k);
    const top = at(t.u, t.v, .9), [x, y] = scr(top), half = .9 * k;
    g.mark(x - half, y - half * .4, x + half, scr(at(t.u, t.v, 0))[1] + half * .2, NAMES.bistro);
    if (t.extra === 0) g.label(at(chairs[0][0], chairs[0][1], .9), NAMES.bistro, ease((k * .9 - 22) / 20) * (1 - ease((k * .9 / h - .5) / .2)));
  }
  function table(ctx, t, lit, steel, k) {
    const ink = g.thingInk(steel, lit);
    ctx.strokeStyle = ink; ctx.lineWidth = Math.max(.6, .05 * k);
    ctx.beginPath(); g.segment(at(t.u, t.v, 0), at(t.u, t.v, .72)); ctx.stroke();
    ctx.beginPath(); g.path(disc(t.u, t.v, .3, 16).map(([u, v]) => at(u, v, .74))); ctx.fillStyle = g.thingInk('#56625b', lit); ctx.fill();
    if (k > 25) { ctx.beginPath(); g.path(disc(t.u, t.v, .3, 16).map(([u, v]) => at(u, v, .72))); ctx.lineWidth = Math.max(.6, .015 * k); ctx.strokeStyle = ink; ctx.stroke(); }
  }
  function chair(ctx, [u, v, a], lit, steel, k) {
    const fu = Math.cos(a), fv = Math.sin(a), su = -fv, sv = fu, q = (x, y, z) => at(u + fu * x + su * y, v + fv * x + sv * y, z);
    const ink = g.thingInk(steel, lit);
    ctx.strokeStyle = ink; ctx.lineWidth = Math.max(.6, .022 * k); ctx.beginPath();
    for (const [x, y] of [[-.19, -.19], [.19, -.19], [.19, .19], [-.19, .19]]) g.segment(q(x, y, 0), q(x, y, .45));
    g.segment(q(-.2, -.19, .45), q(-.23, -.19, .88)); g.segment(q(-.2, .19, .45), q(-.23, .19, .88)); ctx.stroke();
    ctx.fillStyle = g.thingInk('#4a5751', lit); ctx.beginPath(); g.path([q(-.21, -.21, .45), q(.21, -.21, .45), q(.21, .21, .45), q(-.21, .21, .45)]); ctx.fill();
    // The back: slats once they can be told apart, else a panel.
    if (k > 40) { ctx.beginPath(); for (const z of [.6, .7, .8]) g.segment(q(-.215, -.19, z), q(-.225, .19, z + .01)); ctx.lineWidth = Math.max(.6, .03 * k); ctx.stroke(); }
    else { ctx.beginPath(); g.path([q(-.21, -.19, .6), q(-.21, .19, .6), q(-.23, .19, .86), q(-.23, -.19, .86)]); ctx.fill(); }
  }
  function planter(ctx, t) {
    const lit = g.sunlitAt(t.u, t.v, .5), c = at(t.u, t.v, .6), R = seen(c, 1.5);
    if (R < 1) return;
    apply(ctx, 1);
    g.box(t.u - .75, t.v - .75, 1.5, 1.5, .62, GRANITE, 1);
    // Soil, and a shrub bare for the winter: a few twigs.
    ctx.fillStyle = g.thingInk('#2b241e', lit); ctx.beginPath(); g.path([at(t.u - .65, t.v - .65, .6), at(t.u + .65, t.v - .65, .6), at(t.u + .65, t.v + .65, .6), at(t.u - .65, t.v + .65, .6)]); ctx.fill();
    const k = F / c[2];
    if (k > 6) {
      ctx.strokeStyle = g.thingInk('#4a3a2c', lit); ctx.lineCap = 'round'; ctx.beginPath();
      for (let i = 0; i < 11; i++) { const a = i * 2.4, r = .15 + .3 * hash(i, t.u), x = t.u + Math.cos(a) * .12, y = t.v + Math.sin(a) * .12, tip = at(x + Math.cos(a) * r, y + Math.sin(a) * r, 1.0 + .45 * hash(i, 3)); g.segment(at(x, y, .6), tip); if (k > 30) g.segment(tip, at(x + Math.cos(a + .6) * (r + .12), y + Math.sin(a + .6) * (r + .12), 1.2 + .3 * hash(i, 4))); }
      ctx.lineWidth = Math.max(.5, .012 * k); ctx.stroke();
    }
    const [x, y] = scr(c); g.mark(x - .9 * k, y - .8 * k, x + .9 * k, y + .6 * k, NAMES.planter);
  }
  function boxes(ctx, t) {
    const c = at(t.u, t.v, .6), R = seen(c, 1.5);
    if (R < 1) return;
    apply(ctx, 1);
    // Three free-paper boxes in a row, their windows toward the crosswalk; no names on them.
    const inks = [BOX_BLUE, BOX_RED, BOX_CREAM], k = F / c[2];
    const order = [0, 1, 2].sort((a, b) => at(t.u, t.v - .55 + b * .55, .5)[2] - at(t.u, t.v - .55 + a * .55, .5)[2]);
    for (const i of order) {
      const v = t.v - .55 + i * .55;
      g.box(t.u - .22, v - .24, .44, .48, 1.0, inks[i], 1);
      if (k > 12) { ctx.fillStyle = g.thingInk('#1e2a33', g.sunlitAt(t.u, v, .8)); ctx.beginPath(); g.path([at(t.u - .225, v - .16, .62), at(t.u - .225, v + .16, .62), at(t.u - .225, v + .16, .88), at(t.u - .225, v - .16, .88)]); ctx.fill(); }
    }
    const [x, y] = scr(c); g.mark(x - .5 * k, y - .7 * k, x + .5 * k, y + .7 * k, NAMES.boxes);
  }
  function hydrant(ctx, t) {
    const lit = g.sunlitAt(t.u, t.v, .4), c = at(t.u, t.v, .4), k = F / Math.max(NEAR, c[2]);
    if (c[2] <= NEAR || .8 * k < 1.5) return;
    apply(ctx, 1);
    const red = '#b8362c', s = Math.sign(t.u);
    // Barrel, the flange at its foot, the bonnet, the operating nut; the side outlets and the
    // pumper outlet toward the street.
    cylinder(ctx, t.u, t.v, 0, .06, .14, '#8f2a22', lit);
    if (k > 8) for (const dv of [-1, 1]) { ctx.strokeStyle = g.thingInk('#a5302a', lit); ctx.lineWidth = Math.max(.6, .1 * k); ctx.lineCap = 'butt'; ctx.beginPath(); g.segment(at(t.u, t.v, .44), at(t.u, t.v + dv * .17, .44)); ctx.stroke(); }
    cylinder(ctx, t.u, t.v, .05, .58, .1, red, lit);
    if (k > 8) { ctx.strokeStyle = g.thingInk('#a5302a', lit); ctx.lineWidth = Math.max(.6, .12 * k); ctx.beginPath(); g.segment(at(t.u, t.v, .38), at(t.u - s * .17, t.v, .38)); ctx.stroke(); }
    cylinder(ctx, t.u, t.v, .58, .66, .115, '#c4433a', lit);
    cylinder(ctx, t.u, t.v, .66, .72, .05, '#d0d2cc', lit);
    const top = at(t.u, t.v, .75), [x, y] = scr(top), [, yb] = scr(at(t.u, t.v, 0));
    g.mark(x - .2 * k, y, x + .2 * k, yb, NAMES.hydrant);
    if (t.v > 0) g.label(top, NAMES.hydrant, ease((.75 * k - 22) / 18) * (1 - ease((.75 * k / h - .4) / .2)));
  }

  // People: projected silhouettes. Returns false when city.js should draw its stick figure.
  D.person = (ctx, t) => {
    const z0 = t.z || 0, feet = at(t.u, t.v, z0); if (feet[2] <= NEAR * 2) return true;
    const k = F / feet[2], tall = 1.72 * k;
    if (tall < 26) return false;
    const [fx0, fy0] = scr(feet), headP = at(t.u, t.v, z0 + 1.75);
    if (headP[2] <= NEAR) return true;
    const [hx0, hy0] = scr(headP);
    if (Math.max(fx0, hx0) < -tall * .3 || Math.min(fx0, hx0) > w + tall * .3 || Math.max(fy0, hy0) < 0 || Math.min(fy0, hy0) > h + tall * .1) return true;
    figure(ctx, t, k, tall);
    return true;
  };
  function figure(ctx, t, k, tall) {
    const Z0 = t.z || 0, at = (u, v, z) => g.at(u, v, z + Z0);                // on the island's top while waiting there
    const style = t.style || styleOf(t.id ?? 0), lit = t.sunlit ?? 1, tone = ink => g.thingInk(ink, lit);
    const fu = t.fu ?? 1, fv = t.fv ?? 0, su = fv, sv = -fu;                  // facing, and his right
    const [ru, rv] = g.right, amp = t.amp ?? (t.walking ? 1 : 0), ph = t.gait ?? 0;
    const P = (x, y, z) => at(t.u + fu * x + su * y, t.v + fv * x + sv * y, z);     // x ahead, y to his right
    const S = p => scr(p);
    // How he is turned to the camera: toward it (1) or away (-1), and which way his face points
    // across the frame (his facing's share of the camera's right).
    const toward = -(fu * g.view[0] + fv * g.view[1]), across = fu * ru + fv * rv;
    // A level's half width across the frame: an ellipse a across his shoulders and b front to
    // back, seen from the camera's side.
    const sr = Math.abs(su * ru + sv * rv), fr = Math.abs(across);
    const half = (a, b) => Math.sqrt((a * sr) ** 2 + (b * fr) ** 2);
    // Shading gradients only for the few drawn large; flat inks for the rest of the crowd.
    const opacity = t.opacity ?? 1, big = tall > 70, round = tall > 120, fine = tall > 160;
    // The light comes from one side (the Sun by day, the avenue's screens at night).
    const lightLeft = g.lightLeft;
    const coat = tone(t.coat || '#2c2c34'), coatDark = mixHex(coat, '#000000', .38), coatLit = mixHex(coat, '#ffffff', .16);
    const pants = tone(style.pants || '#1f2229'), boots = tone('#151413');
    const shade = (x0, x1, ink, dark = .38, light = .14) => {
      if (!round || Math.abs(x1 - x0) < 2) return ink;
      const gr = ctx.createLinearGradient(x0, 0, x1, 0), a = mixHex(ink, '#ffffff', light), b = mixHex(ink, '#000000', dark);
      gr.addColorStop(0, lightLeft ? a : b); gr.addColorStop(.5, ink); gr.addColorStop(1, lightLeft ? b : a);
      return gr;
    };
    // A limb: a run of joints (person-local) with a width at each, drawn as one rounded shape.
    const limb = (pts, widths, ink) => {
      const sp = pts.map(p => S(P(...p))), wd = widths.map((wd, i) => Math.max(.6, wd * F / Math.max(NEAR, P(...pts[i])[2]) / 2));
      const L = [], R = [];
      for (let i = 0; i < sp.length; i++) {
        const a = sp[Math.max(0, i - 1)], b = sp[Math.min(sp.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
        L.push([sp[i][0] + nx * wd[i], sp[i][1] + ny * wd[i]]); R.push([sp[i][0] - nx * wd[i], sp[i][1] - ny * wd[i]]);
      }
      let x0 = Infinity, x1 = -Infinity;
      for (const [x] of [...L, ...R]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
      ctx.fillStyle = shade(x0, x1, ink); ctx.beginPath();
      L.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      const e = sp[sp.length - 1], b0 = sp[0];
      ctx.arc(e[0], e[1], wd[wd.length - 1], Math.atan2(L[L.length - 1][1] - e[1], L[L.length - 1][0] - e[0]), Math.atan2(R[R.length - 1][1] - e[1], R[R.length - 1][0] - e[0]), true);
      for (let i = R.length - 1; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]);
      ctx.arc(b0[0], b0[1], wd[0], Math.atan2(R[0][1] - b0[1], R[0][0] - b0[0]), Math.atan2(L[0][1] - b0[1], L[0][0] - b0[0]), true);
      ctx.fill();
      return sp;
    };
    ctx.save(); ctx.globalAlpha = g.alpha * opacity; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // A soft contact shadow.
    ctx.fillStyle = '#000000'; ctx.globalAlpha = g.alpha * opacity * .24; ctx.beginPath(); g.path(disc(t.u, t.v, .3, 12).map(([u, v]) => at(u, v, .002))); ctx.fill();
    ctx.globalAlpha = g.alpha * opacity;
    // Legs from the gait: each swings from the hip, the shin trailing in the swing.
    const leg = side => {
      const p = ph + (side > 0 ? Math.PI : 0), th = amp * .36 * Math.sin(p), sh = th - amp * .5 * Math.max(0, Math.sin(p - .7));
      const hip = [0, side * .09, .9], knee = [hip[0] + Math.sin(th) * .45, side * .095, hip[2] - Math.cos(th) * .45], ankle = [knee[0] + Math.sin(sh) * .42, side * .1, Math.max(.08, knee[2] - Math.cos(sh) * .42)];
      return { hip, knee, ankle, toe: [ankle[0] + .17, side * .1, Math.max(.035, ankle[2] - .05)], heel: [ankle[0] - .05, side * .1, Math.max(.035, ankle[2] - .05)] };
    };
    const holds = { [-1]: style.phone ? 'phone' : null, [1]: style.cup ? 'cup' : style.bag ? 'bag' : null };
    const arm = (side, hold) => {
      const S0 = [-.01, side * .19, 1.39];
      if (hold === 'phone') return { S0, E: [.05, side * .2, 1.1], H: [.26, side * .07, 1.17] };
      if (hold === 'cup') return { S0, E: [.02, side * .22, 1.1], H: [.28, side * .17, 1.06] };
      const sw = amp * .3 * Math.sin(ph + (side > 0 ? 0 : Math.PI)) * (hold === 'bag' ? .4 : 1);
      const E = [Math.sin(sw) * .3, side * .22, 1.39 - Math.cos(sw) * .3], H = [E[0] + Math.sin(sw + .25) * .26, side * .21, E[2] - Math.cos(sw + .25) * .26];
      return { S0, E, H };
    };
    const near = side => P(0, side * .2, 1.2)[2];
    const farSide = near(-1) > near(1) ? -1 : 1;
    const long = style.long, hem = long ? .58 : .8, puff = style.puffer ? 1.18 : 1;
    const drawLeg = (side, dim) => {
      const L2 = leg(side), ink = dim ? mixHex(pants, '#000000', .25) : pants;
      limb([L2.hip, L2.knee, L2.ankle], [.15, .12, .1], ink);
      limb([L2.heel, L2.ankle, L2.toe], [.1, .11, .09], dim ? mixHex(boots, '#000000', .2) : boots);
    };
    const drawArm = (side, dim) => {
      const A = arm(side, holds[side]), ink = dim ? coatDark : coat;
      limb([A.S0, A.E, A.H], [.13 * puff, .115 * puff, .1], ink);
      // The cuff, and a gloved hand.
      const [x, y] = S(P(...A.H)), r = Math.max(.7, .045 * k);
      ctx.fillStyle = tone(style.gloves || '#262220'); ctx.beginPath(); ctx.ellipse(x, y, r, r * 1.15, 0, 0, TAU); ctx.fill();
      carry(holds[side], A.H);
    };
    const carry = (what, H) => {
      if (what === 'bag') {
        const hw = half(.07, .18), top = H[2] - .06;
        const Lq = (z, o) => S(at(t.u + fu * H[0] + su * H[1] + ru * o, t.v + fv * H[0] + sv * H[1] + rv * o, z));
        const A = Lq(top, -hw), B = Lq(top, hw), C = Lq(top - .38, hw * 1.05), D2 = Lq(top - .38, -hw * 1.05);
        ctx.fillStyle = shade(Math.min(A[0], D2[0]), Math.max(B[0], C[0]), tone(style.bag), .3, .1); ctx.beginPath(); ctx.moveTo(...A); ctx.lineTo(...B); ctx.lineTo(...C); ctx.lineTo(...D2); ctx.closePath(); ctx.fill();
        if (k > 60) { ctx.strokeStyle = mixHex(tone(style.bag), '#000000', .35); ctx.lineWidth = Math.max(.6, .008 * k); const [hx, hy] = S(P(...H)); ctx.beginPath(); ctx.moveTo(A[0] * .7 + B[0] * .3, A[1]); ctx.lineTo(hx, hy); ctx.lineTo(A[0] * .3 + B[0] * .7, B[1]); ctx.stroke(); }
      } else if (what === 'cup') {
        const [x0, y0] = S(P(H[0] + .01, H[1], H[2] - .055)), [x1, y1] = S(P(H[0] + .01, H[1], H[2] + .055)), r0 = .03 * k, r1 = .045 * k;
        ctx.fillStyle = tone('#ece9e1'); ctx.beginPath(); ctx.moveTo(x0 - r0, y0); ctx.lineTo(x1 - r1, y1); ctx.lineTo(x1 + r1, y1); ctx.lineTo(x0 + r0, y0); ctx.closePath(); ctx.fill();
        if (k > 50) { ctx.fillStyle = tone('#a57a4e'); const ym = y0 * .55 + y1 * .45; ctx.fillRect(x0 - r0 * 1.2, ym - .025 * k, (r0 + r1) * 1.1, .05 * k); ctx.fillStyle = tone('#f3f1ec'); ctx.fillRect(x1 - r1 * 1.05, y1 - .014 * k, 2.1 * r1, .016 * k); }
      } else if (what === 'phone') {
        const [x, y] = S(P(H[0] + .02, H[1], H[2] + .05));
        ctx.fillStyle = '#101214'; ctx.fillRect(x - .035 * k, y - .07 * k, .07 * k, .14 * k);
        if (toward < .2 && night > .1) { ctx.globalAlpha *= .9; ctx.fillStyle = '#cfe4ff'; ctx.fillRect(x - .028 * k, y - .06 * k, .056 * k, .12 * k); ctx.globalAlpha = g.alpha * opacity; }
      }
    };
    // Back to front: the far arm and leg, the near leg, the coat, the near arm, the head.
    if (tall > 40) drawArm(farSide, true);
    drawLeg(farSide, true); drawLeg(-farSide, false);
    // The coat: lofted through levels, smoothly, its shoulders rounded and its hem a little full.
    const rows = [[1.5, .07, .06], [1.47, .15, .1], [1.42, .215, .12], [1.33, .215, .13], [1.15, .19, .13], [.98, .19, .13], [hem, long ? .24 : .2, long ? .17 : .14]]
      .map(([z, a, b]) => { const hw = half(a * puff, b * puff); return [at(t.u - ru * hw, t.v - rv * hw, z), at(t.u + ru * hw, t.v + rv * hw, z)]; });
    const left = rows.map(r => S(r[0])), right = rows.map(r => S(r[1]));
    const smooth = pts => { ctx.lineTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length - 1; i++) ctx.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2); ctx.lineTo(...pts[pts.length - 1]); };
    let x0 = Infinity, x1 = -Infinity; for (const [x] of [...left, ...right]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
    ctx.fillStyle = shade(x0, x1, coat); ctx.beginPath(); ctx.moveTo(...left[0]); smooth(left); smooth(right.slice().reverse()); ctx.closePath(); ctx.fill();
    if (big) {
      // The hem's shadow, and for a puffer the quilting's stitched lines across it.
      ctx.save(); ctx.clip();
      ctx.strokeStyle = coatDark; ctx.globalAlpha = g.alpha * opacity * .5;
      if (style.puffer) for (let z = hem + .12; z < 1.42; z += .13) {
        const hw = half(.21 * puff, .14 * puff), a = S(at(t.u - ru * hw, t.v - rv * hw, z)), b = S(at(t.u + ru * hw, t.v + rv * hw, z)), m = S(P(Math.sign(toward) * .14, 0, z - .015));
        ctx.lineWidth = Math.max(.7, .012 * k); ctx.beginPath(); ctx.moveTo(...a); ctx.quadraticCurveTo(m[0], m[1], b[0], b[1]); ctx.stroke();
      }
      // The front's opening (a zip or buttons) toward the camera.
      if (toward > .15) { const a = S(P(.14 * puff, 0, 1.44)), b = S(P((long ? .17 : .14) * puff, 0, hem + .02)); ctx.globalAlpha = g.alpha * opacity * .6 * ease((toward - .15) / .3); ctx.lineWidth = Math.max(.7, .012 * k); ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); }
      ctx.restore();
    }
    if (tall > 40) drawArm(-farSide, false);
    // The scarf or collar, then the head.
    const H0 = P(0, 0, 1.6), [hx, hy] = S(H0), hr = Math.max(.7, .095 * k), hv = Math.max(.8, .118 * k);
    const neck = tone(style.scarf || (style.hood ? t.coat || '#2c2c34' : mixHex(style.hat || '#5a5f66', '#000000', .1)));
    { const a = S(P(0, 0, 1.47)); ctx.fillStyle = neck; ctx.beginPath(); ctx.ellipse(a[0], a[1] - .02 * k, half(.1, .09) * k * 1.05, .055 * k, 0, 0, TAU); ctx.fill(); }
    const skin = tone(style.skin || SKINS[(t.id ?? 0) % SKINS.length]), hair = tone(style.hair || '#241a14');
    // The face's side on screen: which way his nose points, and how much of his face shows.
    const side = across >= 0 ? 1 : -1, profile = 1 - Math.abs(toward), face = clamp(toward * 1.4 + .3);
    if (style.hood) {
      // A hood up: round the head, open at the face.
      ctx.fillStyle = shade(hx - hr * 1.3, hx + hr * 1.3, coat); ctx.beginPath(); ctx.ellipse(hx - side * profile * hr * .12, hy - hv * .05, hr * 1.32, hv * 1.22, 0, 0, TAU); ctx.fill();
    }
    let headInk = skin;
    if (round) { const gr = ctx.createRadialGradient(hx + (lightLeft ? -1 : 1) * hr * .35, hy - hv * .3, hr * .1, hx, hy, hv * 1.1); gr.addColorStop(0, mixHex(skin, '#ffffff', .12)); gr.addColorStop(1, mixHex(skin, '#000000', .3)); headInk = gr; }
    if (face > .02 || profile > .3) {
      ctx.fillStyle = headInk; ctx.beginPath(); ctx.ellipse(hx, hy, hr, hv, 0, 0, TAU); ctx.fill();
      // The nose, standing off the face's side in profile.
      if (big && profile > .2 && toward > -.6) { ctx.beginPath(); ctx.moveTo(hx + side * hr * .9, hy - hv * .15); ctx.lineTo(hx + side * hr * (1.06 + .1 * profile), hy + hv * .14); ctx.lineTo(hx + side * hr * .88, hy + hv * .2); ctx.fillStyle = skin; ctx.fill(); }
    }
    // Hair over the back and top of the head: the head's outline clips a shape shifted toward
    // the back of his head, all of it when he faces away.
    if (!style.hood) {
      const back = clamp(.5 - toward * .6);
      ctx.save(); ctx.beginPath(); ctx.ellipse(hx, hy, hr * 1.04, hv * 1.03, 0, 0, TAU); ctx.clip();
      // How much of the head's width, from the back, the hair covers on screen.
      const cover = clamp(back * .85 + profile * .2), edge = hx + side * hr * (2 * cover - 1);
      ctx.fillStyle = hair; ctx.beginPath();
      ctx.ellipse(edge - side * hr * 1.2, hy - hv * .05, hr * 1.2, hv * 1.1, 0, 0, TAU);
      ctx.ellipse(hx, hy - hv * .66, hr * 1.1, hv * .52, 0, 0, TAU);
      ctx.fill(); ctx.restore();
      // An ear in profile.
      if (big && profile > .4 && back < .9) { ctx.fillStyle = mixHex(skin, '#000000', .12); ctx.beginPath(); ctx.ellipse(hx - side * hr * .12, hy + hv * .05, hr * .17, hv * .22, 0, 0, TAU); ctx.fill(); }
    }
    // The face's features toward the camera, faint, once big enough to tell.
    if (fine && face > .05) {
      const fx = hx + side * profile * hr * .45, ink = mixHex(skin, '#000000', .55);
      ctx.globalAlpha = g.alpha * opacity * ease((tall - 160) / 80) * face;
      ctx.fillStyle = ink;
      for (const e of [-1, 1]) { const ex = fx + e * hr * .36 * (1 - profile * .6); if (profile > .55 && e === -side) continue; ctx.beginPath(); ctx.ellipse(ex, hy - hv * .05, hr * .1, hv * .06, 0, 0, TAU); ctx.fill(); }
      ctx.strokeStyle = ink; ctx.lineWidth = Math.max(.6, .006 * k); ctx.beginPath(); ctx.moveTo(fx - hr * .2, hy + hv * .5); ctx.lineTo(fx + hr * .2, hy + hv * .5); ctx.stroke();
      ctx.globalAlpha = g.alpha * opacity;
    }
    if (style.hat && !style.hood) {
      // A knitted hat: the crown and its turned-up cuff.
      const hat = tone(style.hat);
      ctx.fillStyle = shade(hx - hr, hx + hr, hat, .3, .12); ctx.beginPath(); ctx.ellipse(hx, hy - hv * .34, hr * 1.08, hv * .74, 0, Math.PI, TAU); ctx.lineTo(hx + hr * 1.08, hy - hv * .12); ctx.lineTo(hx - hr * 1.08, hy - hv * .12); ctx.closePath(); ctx.fill();
      if (big) { ctx.fillStyle = mixHex(hat, '#000000', .18); ctx.fillRect(hx - hr * 1.09, hy - hv * .36, hr * 2.18, hv * .24); }
    }
    // Breath on a cold evening.
    if (g.breath > .02 && tall > 60) breath(ctx, [t.u + fu * .12, t.v + fv * .12, 1.56 + Z0], [fu, fv], (t.id ?? 0) * 1.7);
    ctx.restore();
    const [, fy] = S(P(0, 0, 0));
    g.mark(hx - .3 * k, hy - hv * 1.2, hx + .3 * k, fy, NAMES.pedestrian);
  }
  const air = { at, scr, NEAR, F, time: g.time, night, breath: g.breath };
  const breath = (ctx, mouth, face, seed) => breathCloud(ctx, air, mouth, face, seed);
  D.breath = breath;
  // Timing, for tuning (tests and the coordinator's frame-time check): set globalThis.__sdTime = { ms: 0 }.
  const T = globalThis.__sdTime;
  if (T) for (const key of Object.keys(D)) { const f = D[key]; D[key] = (...a) => { const t0 = performance.now(); try { return f(...a); } finally { const d = performance.now() - t0; T.ms += d; const part = key === 'draw' ? a[1].what : key; T[part] = (T[part] || 0) + d; } }; }
  return D;
}
// The symbols of a pedestrian signal (MUTCD): an upraised hand and a walking figure, in the
// face's units (100 across), drawn on the left half as on New York's countdown signals.
function handGlyph(ctx) {
  ctx.beginPath(); ctx.moveTo(20, 28); ctx.lineTo(18, 48); ctx.lineTo(12, 58); ctx.lineTo(16, 61); ctx.lineTo(24, 54);
  for (const [x, top] of [[26, 82], [33, 86], [40, 84], [46, 78]]) { ctx.lineTo(x - 2.6, top - 4); ctx.lineTo(x, top); ctx.lineTo(x + 2.6, top - 4); ctx.lineTo(x + 2.6, 60); }
  ctx.lineTo(48, 44); ctx.lineTo(44, 28); ctx.closePath(); ctx.fill();
}
function figureGlyph(ctx) {
  ctx.beginPath(); ctx.arc(31, 82, 6, 0, TAU); ctx.fill();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = ctx.fillStyle;
  ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(30, 72); ctx.lineTo(28, 50); ctx.stroke();
  ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(28, 50); ctx.lineTo(18, 28); ctx.moveTo(28, 50); ctx.lineTo(34, 38); ctx.lineTo(42, 26);
  ctx.moveTo(30, 69); ctx.lineTo(20, 58); ctx.lineTo(16, 48); ctx.moveTo(30, 69); ctx.lineTo(40, 60); ctx.lineTo(44, 50); ctx.stroke();
}
const HOUSING = ['#1b1c1b', '#222322', '#161716', '#1e1f1e', '#2a2b2a'], BUTTON = ['#3a3d3c', '#444746', '#323534', '#3d403f', '#4d5150'];
const GRANITE = ['#8a857d', '#97928a', '#7c776f', '#857f77', '#a19c94'];
const BOX_BLUE = ['#2d5a92', '#3466a3', '#264d7d', '#2a5487', '#3d70ad'], BOX_RED = ['#a9382d', '#b9423a', '#8f2f26', '#a03530', '#c44d43'], BOX_CREAM = ['#cfc9b9', '#dcd6c6', '#bdb7a8', '#c8c2b2', '#e4dfd1'];
const SKINS = ['#c99c7a', '#8d5a3c', '#e0b394', '#6b4430', '#b98564', '#f0c8aa'];
const COATS = ['#1d2230', '#2a2d2b', '#5b2a30', '#a9875c', '#3c4a5e', '#1a1a1c', '#4a5240', '#6f6a64'];
const HATS = [null, '#7c2f35', '#2c3e5c', '#9a9a98', null, '#3b4a3c', '#c9b48a', null];
/** A winter outfit for one of city.js's own pedestrians, by number. */
export function styleOf(id) {
  const r = hash(id, 91), r2 = hash(id, 92);
  return { hat: HATS[Math.floor(r * HATS.length)], long: r2 < .45, bag: r2 > .8 ? (r > .5 ? '#b08a5a' : '#1c1c1e') : null, cup: r2 > .62 && r2 <= .8, phone: hash(id, 93) < .3, hair: ['#241a14', '#3a2a1e', '#0f0c0a', '#6b4a2e'][Math.floor(hash(id, 94) * 4)] };
}
export const coatOf = id => COATS[Math.floor(hash(id, 95) * COATS.length)];
function mixHex(a, b, k) {
  if (typeof a !== 'string' || a[0] !== '#') return a;
  const p = i => parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k;
  return '#' + [1, 3, 5].map(i => Math.round(p(i)).toString(16).padStart(2, '0')).join('');
}
