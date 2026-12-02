// What a walker in Times Square has round him at arm's length, drawn into city.js's street: the
// litter and wear on the pedestrian island he stands on, the roadway's manholes (one of them
// venting Con Edison steam), the plaza's furniture on the sidewalks either side, people crossing
// close behind him, and his breath on a cold evening. Coordinates match city.js: u across the
// avenue (east), v up it (north), z up, in metres; the island is pigeon.js's REFUGE.
//
// Cost (Brandon reviews on an old iPhone; Safari keeps little canvas memory): everything here is
// a handful of canvas calls a frame. Flat things on the ground are batched into one path per ink
// and skipped below a pixel; standing things are sorted with the street's actors and culled off
// screen; the steam is a few small cached sprites (96 px, no full-size canvases); people are
// projected silhouettes, not meshes, with fewer strokes the smaller they are.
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
//   night it mirrors the signs. Covers drawn about 75 cm across with a plain lattice (no lettering).
// - Times Square's plazas: "Almost every plaza holds immobile benches and moveable tables and
//   chairs" (NYC Street Activity Permit Office, Times Square); metal security bollards stand along
//   the plazas (NYPD, 2017); granite planters; free-newspaper boxes at the corners (no names).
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
const KEEP_CLEAR = [[-.95, PERCH.v + 1.52, .3], [1.2, PERCH.v + .74, .5], [BASKET.u, BASKET.v, .34]];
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
export const STEAM = Object.freeze({ u: 1.35, v: -1.1, r: .38 });
const MANHOLES = [STEAM, { u: -3.6, v: -3.4, r: .38 }];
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
  const out = [['steam', STEAM.u, STEAM.v]];
  for (const side of [-1, 1]) for (const end of [-1, 1]) for (let k = 0; k < 7; k++) out.push(['bollard', side * 9.42, end * (9.9 + k * 1.5)]);
  out.push(['bistro', 11.9, 19.4, 0], ['bistro', 14.3, 21.6, 1], ['bistro', 12.1, 24.1, 2], ['bistro', -12.2, 15.6, 3], ['bistro', -14.4, 18.9, 4], ['bistro', 12.4, -19.5, 5]);
  out.push(['planter', 11.3, 27.6], ['planter', -11.3, 23.2], ['planter', 11.3, -23.4], ['planter', -11.3, -21.0]);
  out.push(['boxes', 10.05, 10.4], ['hydrant', 9.72, 8.98], ['hydrant', -9.72, -9.2]);
  return out;
})();
const HALF = { steam: [1.6, 1.6, 3.5], bollard: [.15, .15, .95], bistro: [1, 1, 1], planter: [.8, .8, 1.4], boxes: [.4, .9, 1.2], hydrant: [.3, .3, .8] };
export const NAMES = { steam: 'Manhole steam', bollard: 'Security bollard', bistro: 'Bistro chair', planter: 'Planter', boxes: 'Newspaper box', hydrant: 'Fire hydrant',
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
// at the far curb for the next walk signal and cross back. Nobody walks through the island, the
// walker, his dog or the basket, and none comes near the camera (city.js pushes everyone clear).
// [lane v, delay s, speed m/s, flip, coat, style]
export const PASSERS = [
  [-5.9, .6, 1.38, 0, '#1d2230', { bag: '#b08a5a', hat: '#7c2f35' }],
  [-6.4, 2.2, 1.22, 1, '#a9875c', { cup: true, hair: '#3a2a1e' }],
  [-6.9, 4.1, 1.42, 0, '#2a2d2b', { phone: true, hat: '#2c3e5c', long: true }],
  [-7.3, 1.4, 1.3, 1, '#5b2a30', { bag: '#e8e4da', hair: '#1a1410', long: true }],
  [-6.1, 6.0, 1.26, 1, '#3c4a5e', { phone: true, hair: '#6b4a2e' }],
  [-6.7, 5.2, 1.34, 0, '#1a1a1c', { cup: true, hat: '#9a9a98' }],
];
const CURB_AT = 10.1;
/** Where passer k is at a time: u, v, facing (fu, fv), walking amplitude and gait phase. */
export function passerAt(k, time) {
  const [lane, delay, speed, flip] = PASSERS[k], phase = signalPhase(time), turn = Math.floor((time + 17) / 60);
  const dir = (turn + flip) % 2 ? -1 : 1, end = CURB_AT + k * .32, D = 2 * end;
  const T = D / speed, ta = .8, vmax = D / (T - ta), t = phase - 1 - delay;
  let s, vel;
  if (t <= 0) { s = 0; vel = 0; }
  else if (t < ta) { s = .5 * vmax * t * t / ta; vel = vmax * t / ta; }
  else if (t < T - ta) { s = vmax * (t - ta / 2); vel = vmax; }
  else if (t < T) { s = D - .5 * vmax * (T - t) ** 2 / ta; vel = vmax * (T - t) / ta; }
  else { s = D; vel = 0; }
  const u = dir * (s - end);
  // Round the north end of the island (as city.js routes its own crossers).
  const v = lane + Math.max(0, REFUGE.back + .34 - lane) * (1 - ease((Math.abs(u) - 1.7) / 5));
  // Facing: the way he walks; arrived, he turns over a second to face back across the avenue.
  let a = dir > 0 ? 0 : Math.PI;
  if (t >= T) a += Math.PI * ease((t - T) / 1.2) * (k % 2 ? 1 : -1);
  return { u, v, fu: Math.cos(a), fv: Math.sin(a), amp: clamp(vel / 1.1), gait: TAU * s / 1.5 + k };
}
/** Moves a person standing at (u, v) out of the way of a camera standing at (cu, cv): never
 * nearer than half the radius R, smoothly as either moves. (No push can be both continuous and
 * keep everyone out of a disc, so one whose path runs within a few centimetres of the camera's
 * exact spot swings round it quickly; the routes here keep 0.5 m or more from where the camera
 * stands at 2 m and closer.) */
export function clearOfCamera(u, v, cu, cv, R = 1.4) {
  const du = u - cu, dv = v - cv, d = Math.hypot(du, dv);
  if (d >= R) return [u, v];
  const to = d + (R - d) ** 2 / (2 * R), k = d > 1e-6 ? to / d : 0;
  return d > 1e-6 ? [cu + du * k, cv + dv * k] : [cu + to, cv];
}

// ── the steam, as puffs from a cycle ───────────────────────────────────────────────────────────
const PUFFS = 16, LIFE = 6.2;
/** The plume's puffs at a time: [u, v, z, radius (m), opacity, turn, tint]. Each is born small and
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
    const r = .22 + 1.05 * a ** .75 * (.8 + .4 * hash(seed, 5)), o = .5 * ease(a / .16) * (1 - a) ** 1.6 * (.75 + .5 * hash(seed, 6));
    out.push([u, v, z, r, o, hash(seed, 7) * TAU + a * 1.2, Math.floor(hash(seed, 8) * 4)]);
  }
  // The boil at the cover: a low, wide, steady layer with a slow wobble.
  out.push([STEAM.u + .05, STEAM.v, .12, .62 + .05 * Math.sin(time * .9), .26 + .05 * Math.sin(time * 1.7), time * .1, 0]);
  return out;
}
// A soft, lumpy puff (seven overlapping blobs) on a small canvas, one per tint: 96 px each.
const SPRITES = new Map();
function sprite(ink) {
  let c = SPRITES.get(ink);
  if (c !== undefined) return c;
  c = null;
  if (typeof document !== 'undefined') {
    c = document.createElement('canvas'); c.width = c.height = 96;
    const g = c.getContext('2d');
    if (g) for (const [x, y, r, a] of [[48, 50, 36, .42], [34, 44, 24, .4], [61, 39, 22, .38], [52, 63, 20, .32], [30, 60, 16, .3], [66, 58, 18, .3], [45, 30, 17, .3]]) {
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, ink + Math.round(a * 255).toString(16).padStart(2, '0')); gr.addColorStop(.55, ink + Math.round(a * 110).toString(16).padStart(2, '0')); gr.addColorStop(1, ink + '00');
      g.fillStyle = gr; g.fillRect(0, 0, 96, 96);
    } else c = null;
  }
  SPRITES.set(ink, c);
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
    texture(ctx, ISLAND, TOP + .0004, .4, .55 * (.55 + .45 * night));
    // Joints: a groove and the tooled edge either side.
    if (seen(c, .006) > .25) {
      ctx.beginPath(); for (const [a, b] of JOINTS) g.segment(at(a[0], a[1], TOP + .001), at(b[0], b[1], TOP + .001));
      apply(ctx, .55); ctx.strokeStyle = g.thingInk('#3d403c', lit); ctx.lineWidth = Math.max(.6, .008 * F / c[2]); ctx.stroke();
    }
    curb(ctx, lit);
    ctx.restore();
    litter(ctx, TOP);
  };
  // Lays the grain on a ground polygon: one tile per `tile` metres, fitted at the polygon's point
  // nearest the middle of the frame.
  function texture(ctx, poly, z, tile, a) {
    const img = grain(); if (!img || !ctx.createPattern) return;
    const pat = ctx.createPattern(img, 'repeat'); if (!pat || !pat.setTransform || typeof DOMMatrix === 'undefined') return;
    // The ground point under the middle of the frame, kept on the polygon's box.
    let u0 = Infinity, v0 = 0, best = Infinity;
    for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) {
      const u = -1.3 + 2.95 * i / 8, v = -10.12 + 4.04 * j / 8, p = at(u, v, z); if (p[2] <= NEAR * 3) continue;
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
    const tints = night > .02 ? NIGHT_TINTS.map(sprite) : null, white = day > .02 ? sprite('#f4f6f7') : null;
    if (!white && !tints) return;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [u, v, z, r, o, turn, tint] of steamPuffs(g.time)) {
      const p = at(u, v, z); if (p[2] <= NEAR * 2) continue;
      const Rp = r * F / p[2] * 1.25; if (Rp < .8) continue;
      const [x, y] = scr(p); if (x < -Rp || x > w + Rp || y < -Rp || y > h + Rp) continue;
      // Up close a puff thins out, as a cloud does when you are inside it.
      const thin = 1 - ease((Rp / Math.min(w, h) - .6) / .6);
      ctx.translate(x, y); ctx.rotate(turn);
      if (white) { apply(ctx, o * day * .9 * thin); ctx.drawImage(white, -Rp, -Rp, 2 * Rp, 2 * Rp); }
      if (tints && tints[tint]) { apply(ctx, o * night * thin); ctx.drawImage(tints[tint], -Rp, -Rp, 2 * Rp, 2 * Rp); }
      ctx.rotate(-turn); ctx.translate(-x, -y);
      x0 = Math.min(x0, x - Rp * .6); y0 = Math.min(y0, y - Rp * .6); x1 = Math.max(x1, x + Rp * .6); y1 = Math.max(y1, y + Rp * .6);
    }
    if (x1 > x0) g.mark(x0, y0, x1, y1, NAMES.steam);
    const top = at(STEAM.u + .3, STEAM.v - .2, 2.3), px = 2.3 * F / Math.max(NEAR, top[2]);
    g.label(top, NAMES.steam, ease((px - 50) / 40) * (1 - ease((px / h - .9) / .3)) * (1 - g.below(g.W, .9, 1.6)), true);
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
    const feet = at(t.u, t.v, 0); if (feet[2] <= NEAR * 2) return true;
    const k = F / feet[2], tall = 1.72 * k;
    if (tall < 26) return false;
    const [fx0, fy0] = scr(feet), headP = at(t.u, t.v, 1.75);
    if (headP[2] <= NEAR) return true;
    const [hx0, hy0] = scr(headP);
    if (Math.max(fx0, hx0) < -tall * .3 || Math.min(fx0, hx0) > w + tall * .3 || Math.max(fy0, hy0) < 0 || Math.min(fy0, hy0) > h + tall * .1) return true;
    figure(ctx, t, k, tall);
    return true;
  };
  function figure(ctx, t, k, tall) {
    const style = t.style || styleOf(t.id ?? 0), lit = t.sunlit ?? 1, tone = ink => g.thingInk(ink, lit);
    const fu = t.fu ?? 1, fv = t.fv ?? 0, su = fv, sv = -fu;                  // facing, and his right
    const [ru, rv] = g.right, amp = t.amp ?? (t.walking ? 1 : 0), ph = t.gait ?? 0;
    const P = (x, y, z) => at(t.u + fu * x + su * y, t.v + fv * x + sv * y, z);     // x ahead, y to his right
    const S = p => scr(p);
    // The silhouette's half width at a level: an ellipse a across and b front to back, seen across.
    const sr = Math.abs(su * ru + sv * rv), fr = Math.abs(fu * ru + fv * rv);
    const half = (a, b) => Math.sqrt((a * sr) ** 2 + (b * fr) ** 2);
    const level = (z, a, b, lean = 0) => { const c = P(lean, 0, z), hw = half(a, b); return [at(t.u + fu * lean - ru * hw, t.v + fv * lean - rv * hw, z), at(t.u + fu * lean + ru * hw, t.v + fv * lean + rv * hw, z), c]; };
    const opacity = t.opacity ?? 1;
    ctx.save(); ctx.globalAlpha = g.alpha * opacity; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // A soft contact shadow.
    ctx.fillStyle = '#000000'; ctx.globalAlpha = g.alpha * opacity * .22; ctx.beginPath(); g.path(disc(t.u, t.v, .3, 10).map(([u, v]) => at(u, v, .002))); ctx.fill();
    ctx.globalAlpha = g.alpha * opacity;
    // Legs and arms, from the gait: each leg swings from the hip, the shin trailing in the swing.
    const leg = side => {
      const p = ph + (side > 0 ? Math.PI : 0), th = amp * .36 * Math.sin(p), sh = th - amp * .5 * Math.max(0, Math.sin(p - .7));
      const hip = [0, side * .09, .9], knee = [hip[0] + Math.sin(th) * .45, side * .095, hip[2] - Math.cos(th) * .45], foot = [knee[0] + Math.sin(sh) * .44, side * .1, Math.max(.05, knee[2] - Math.cos(sh) * .44)];
      return { hip, knee, foot, toe: [foot[0] + .17, side * .1, .04] };
    };
    const arm = (side, hold) => {
      const S0 = [0, side * .2, 1.4];
      if (hold === 'phone') return { S0, E: [.06, side * .16, 1.1], H: [.27, side * .05, 1.16] };
      if (hold === 'cup') return { S0, E: [.02, side * .21, 1.1], H: [.28, side * .17, 1.04] };
      const sw = -side * 0 + amp * .3 * Math.sin(ph + (side > 0 ? 0 : Math.PI)) * (hold === 'bag' ? .4 : 1);
      const E = [Math.sin(sw) * .3, side * .21, 1.4 - Math.cos(sw) * .3], H = [E[0] + Math.sin(sw + .25) * .27, side * .2, E[2] - Math.cos(sw + .25) * .27];
      return { S0, E, H };
    };
    const holds = { [-1]: style.phone ? 'phone' : null, [1]: style.cup ? 'cup' : style.bag ? 'bag' : null };
    const near = side => P(0, side * .2, 1.2)[2];
    const farSide = near(-1) > near(1) ? -1 : 1;
    const pants = tone(style.pants || '#1f2229'), coat = tone(t.coat || '#2c2c34'), coatDark = mixHex(coat, '#000000', .3);
    const stroke = (pts, width, ink) => { ctx.strokeStyle = ink; ctx.lineWidth = Math.max(.8, width * k); ctx.beginPath(); for (let i = 0; i < pts.length; i++) { const [x, y] = S(P(...pts[i])); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); };
    const drawLeg = (side, shade) => { const L2 = leg(side); stroke([L2.hip, L2.knee, L2.foot], .13, shade ? mixHex(pants, '#000000', .25) : pants); stroke([L2.foot, L2.toe], .095, tone('#141414')); };
    const drawArm = (side, shade) => {
      const A = arm(side, holds[side]), ink = shade ? coatDark : mixHex(coat, '#000000', .12);
      stroke([A.S0, A.E, A.H], .105, ink);
      const [x, y] = S(P(...A.H)); ctx.fillStyle = tone(style.gloves || '#2a2522'); ctx.beginPath(); ctx.arc(x, y, Math.max(.7, .045 * k), 0, TAU); ctx.fill();
      carry(ctx, holds[side], A.H, k, tone);
    };
    const carry = (ctx2, what, H, kk, tn) => {
      if (what === 'bag') {
        const top = [H[0], H[1], H[2] - .06], hw = half(.06, .17);
        const L3 = (p, o) => S(at(t.u + fu * H[0] + su * H[1] + ru * o, t.v + fv * H[0] + sv * H[1] + rv * o, p));
        const A = L3(top[2], -hw), B = L3(top[2], hw), C = L3(top[2] - .4, hw * 1.05), D2 = L3(top[2] - .4, -hw * 1.05);
        ctx2.fillStyle = tn(style.bag); ctx2.beginPath(); ctx2.moveTo(...A); ctx2.lineTo(...B); ctx2.lineTo(...C); ctx2.lineTo(...D2); ctx2.closePath(); ctx2.fill();
        if (kk > 60) { ctx2.strokeStyle = mixHex(tn(style.bag), '#000000', .35); ctx2.lineWidth = Math.max(.6, .008 * kk); const [hx, hy] = S(P(...H)); ctx2.beginPath(); ctx2.moveTo(A[0] * .7 + B[0] * .3, A[1]); ctx2.lineTo(hx, hy); ctx2.lineTo(A[0] * .3 + B[0] * .7, B[1]); ctx2.stroke(); }
      } else if (what === 'cup') {
        const [x0, y0] = S(P(H[0] + .01, H[1], H[2] - .06)), [x1, y1] = S(P(H[0] + .01, H[1], H[2] + .09)), r0 = .04 * kk, r1 = .047 * kk;
        ctx2.fillStyle = tn('#ece9e1'); ctx2.beginPath(); ctx2.moveTo(x0 - r0, y0); ctx2.lineTo(x1 - r1, y1); ctx2.lineTo(x1 + r1, y1); ctx2.lineTo(x0 + r0, y0); ctx2.closePath(); ctx2.fill();
        if (kk > 50) { ctx2.fillStyle = tn('#8d6040'); const ym = (y0 + y1) / 2; ctx2.fillRect(x0 - r0 * 1.05, ym - .02 * kk, (r0 + r1) * 1.05, .04 * kk); ctx2.fillStyle = tn('#2a2826'); ctx2.fillRect(x1 - r1, y1 - .012 * kk, 2 * r1, .014 * kk); }
      } else if (what === 'phone') {
        const [x, y] = S(P(H[0] + .02, H[1], H[2] + .05));
        ctx2.fillStyle = '#101214'; ctx2.fillRect(x - .035 * kk, y - .07 * kk, .07 * kk, .14 * kk);
        if (fu * g.view[0] + fv * g.view[1] < .2 && night > .1) { ctx2.globalAlpha *= .9; ctx2.fillStyle = '#cfe4ff'; ctx2.fillRect(x - .028 * kk, y - .06 * kk, .056 * kk, .12 * kk); ctx2.globalAlpha = g.alpha * opacity; }
      }
    };
    // Back to front: the far arm and leg, the near leg, the coat, the near arm, the head.
    if (tall > 45) drawArm(farSide, true);
    drawLeg(farSide, true); drawLeg(-farSide, false);
    const long = style.long, hem = long ? .56 : .8;
    const rows = [level(1.47, .1, .08), level(1.41, .21, .12), level(1.22, .19, .13, .01), level(1.0, .18, .13), level(hem, long ? .24 : .19, long ? .16 : .13)];
    const outline = [...rows.map(r => r[0]), ...rows.slice().reverse().map(r => r[1])].map(S);
    let fill = coat;
    if (tall > 70) {
      // Lit from the side toward the light (the Sun by day, the avenue's screens at night).
      const [x0] = outline[2], [x1] = outline[outline.length - 3], gr = ctx.createLinearGradient(x0, 0, x1, 0), lightLeft = g.lightLeft;
      gr.addColorStop(0, lightLeft ? mixHex(coat, '#ffffff', .12) : coatDark); gr.addColorStop(.55, coat); gr.addColorStop(1, lightLeft ? coatDark : mixHex(coat, '#ffffff', .12));
      fill = gr;
    }
    ctx.fillStyle = fill; ctx.beginPath(); outline.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.fill();
    // Toward the camera: the coat's front edge and a scarf; from behind, just the collar.
    const facing = fu * g.view[0] + fv * g.view[1] < 0;                          // facing the camera
    if (tall > 60) {
      if (facing) { stroke([[.13, 0, 1.38], [.15, 0, hem + .02]], .012, coatDark); }
      const scarf = style.scarf || (style.hat || '#5a5f66');
      stroke([[0, -.08, 1.47], [.03, 0, 1.45], [0, .08, 1.47]], .07, tone(scarf));
    }
    if (tall > 45) drawArm(-farSide, false);
    // The head.
    const H0 = P(0, 0, 1.6), [hx, hy] = S(H0), hr = .095 * k, hv = .118 * k;
    ctx.fillStyle = tone(style.skin || SKINS[(t.id ?? 0) % SKINS.length]); ctx.beginPath(); ctx.ellipse(hx, hy, Math.max(.7, hr), Math.max(.8, hv), 0, 0, TAU); ctx.fill();
    const hair = tone(style.hair || '#241a14');
    if (!facing) { ctx.fillStyle = hair; ctx.beginPath(); ctx.ellipse(hx, hy + hv * .05, hr * 1.02, hv * .95, 0, 0, TAU); ctx.fill(); }
    if (style.hat) { ctx.fillStyle = tone(style.hat); ctx.beginPath(); ctx.ellipse(hx, hy - hv * .38, hr * 1.06, hv * .7, 0, Math.PI, TAU); ctx.lineTo(hx + hr * 1.06, hy - hv * .15); ctx.lineTo(hx - hr * 1.06, hy - hv * .15); ctx.fill(); }
    else if (facing) { ctx.fillStyle = hair; ctx.beginPath(); ctx.ellipse(hx, hy - hv * .3, hr * 1.04, hv * .72, 0, Math.PI * 1.02, TAU * .99); ctx.fill(); }
    // Breath on a cold evening.
    if (g.breath > .02 && tall > 60) breath(ctx, [t.u + fu * .12, t.v + fv * .12, 1.56], [fu, fv], (t.id ?? 0) * 1.7);
    ctx.restore();
    const [, fy] = S(P(0, 0, 0));
    g.mark(hx - .3 * k, hy - hv * 1.2, hx + .3 * k, fy, NAMES.pedestrian);
  }
  // A breath: a small cloud from the mouth every 3.6 s (about 16 breaths a minute), carried
  // forward a little and gone in under two seconds.
  function breath(ctx, [mu, mv, mz], [fu, fv], seed) {
    const img = sprite(night > .5 ? '#d9dde2' : '#f2f4f5');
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
  D.breath = breath;
  // Timing, for tuning (tests and the coordinator's frame-time check): set globalThis.__sdTime = { ms: 0 }.
  const T = globalThis.__sdTime;
  if (T) for (const key of Object.keys(D)) { const f = D[key]; D[key] = (...a) => { const t0 = performance.now(); try { return f(...a); } finally { T.ms += performance.now() - t0; } }; }
  return D;
}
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
