// The light over Times Square for this moment: the real Sun (sun.js) seen from 40.758° N,
// 73.9855° W, and what it does to the city below about 20 km across (city.js, building-field.js,
// facades.js, dog-walker.js, pigeon.js).
//
// Measured: the Sun's place (sun.js, good to about 0.01°), and from it its height and bearing
// over the square. Sunlight's color comes from the air it crosses: Kasten and Young's (1989) air
// mass for the Sun's height and a clear-day extinction that takes more blue than red, so a low
// Sun is golden and a setting one red. The twilight curves are the same ones the globe and the
// regional chart use (night-lights.js `darkness` and `lightsShow`), so the city's lights come on
// with the streets' lights seen from orbit and hand over to them without a seam at any hour.
// Drawn, not measured: the colors of the sky, the buildings and the street, and how strong the
// sunlight, the skylight and the city's own lights are against each other (a camera's exposure,
// not a light meter's).
import { now, sunDirection, earthVector } from './sun.js';
import { darkness, lightsShow } from './night-lights.js';

const RAD = Math.PI / 180;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const smooth = (a, b, x) => ease((x - a) / (b - a));
const lerp = (a, b, k) => a + (b - a) * k;
const mix3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const hex = c => '#' + c.map(x => Math.round(clamp(x) * 255).toString(16).padStart(2, '0')).join('');
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

// Times Square, and its east, north and up in the Earth's axes (sun.js earthVector).
export const HERE = { lat: 40.758, lon: -73.9855 };
const UP = earthVector(HERE.lat, HERE.lon), L = HERE.lon * RAD, P = HERE.lat * RAD;
const EAST = [-Math.sin(L), Math.cos(L), 0], NORTH = [-Math.sin(P) * Math.cos(L), -Math.sin(P) * Math.sin(L), Math.cos(P)];
// Manhattan's grid (city.js): u across the avenues, v up them, turned 29° from north.
const GRID = 29 * RAD, UX = Math.cos(GRID), UY = -Math.sin(GRID), VX = Math.sin(GRID), VY = Math.cos(GRID);

/** The Sun over Times Square: height above the horizon and bearing from north (degrees, true,
 * without refraction), and its direction as east, north, up. */
export function sunOverSquare(ms = now()) {
  const s = sunDirection(ms), e = s[0] * EAST[0] + s[1] * EAST[1] + s[2] * EAST[2], n = s[0] * NORTH[0] + s[1] * NORTH[1] + s[2] * NORTH[2], up = s[0] * UP[0] + s[1] * UP[1] + s[2] * UP[2];
  return { elevation: Math.asin(clamp(up, -1, 1)) / RAD, azimuth: (Math.atan2(e, n) / RAD + 360) % 360, e, n, up };
}

// Air mass (Kasten and Young 1989) and a clear winter day's extinction in red, green and blue
// (optical depths, Rayleigh and a little aerosol), scaled so the Sun overhead is white.
const TAU = [.07, .12, .22];
function sunColor(h) {
  const m = 1 / (Math.sin(Math.max(h, -1) * RAD) + .50572 * Math.pow(Math.max(h, -1) + 6.07995, -1.6364));
  return TAU.map(t => Math.exp(-t * Math.max(1, m)) / Math.exp(-t));
}

// The sky: [Sun's height, zenith, partway up, horizon]. From the city's own night glow (the
// colors the street had before), through astronomical, nautical and civil twilight (the blue hour),
// the warm horizon of sunset, to a winter day's blue with haze low down.
const SKY = [
  [-18, '#070b14', '#102028', '#2c3c34'],
  [-12, '#080e1c', '#122330', '#2d3a3c'],
  [-9, '#0c1630', '#1a2d4c', '#363f57'],
  [-6, '#16244d', '#2b4274', '#5a5d7e'],
  [-3, '#24396f', '#4c6496', '#a8818a'],
  [-.5, '#3b5788', '#7f8eae', '#e49e72'],
  [2, '#4a6c9e', '#90a7c4', '#eec193'],
  [7, '#4c76ad', '#8fb0d2', '#d9dcd6'],
  [15, '#4b7ab6', '#86acd6', '#c9d8e2'],
  [30, '#4778b6', '#7ea7d6', '#c2d4e2'],
].map(([h, ...c]) => [h, ...c.map(rgb)]);
function skyAt(h) {
  let i = 0; while (i < SKY.length - 2 && h > SKY[i + 1][0]) i++;
  const [a, ...A] = SKY[i], [b, ...B] = SKY[i + 1], k = ease((h - a) / (b - a));
  return A.map((c, j) => mix3(c, B[j], k));
}

// Building materials as they look in daylight (city.js and architecture.js MATERIALS, same order):
// curtain glass, brick and terracotta, limestone, steel-framed offices, dark brick, concrete.
// Close to the art the facades paint (facades.js TINT), so the near walls and the far ones match.
export const DAY_ALBEDO = ['#5a6c76', '#85685e', '#9d988b', '#6c767a', '#715a55', '#8a8c86'].map(rgb);
/** A material's daylight color for face k (south, east, north, west, top): roofs are mostly tar and gravel. */
export const albedoOf = (style, k) => k === 4 ? mix3(DAY_ALBEDO[style], ROOF, .7) : DAY_ALBEDO[style];
// Window glass by day: dark, holding the sky's blue.
export const GLASS_DAY = '#4b6376';
// The street by day: asphalt, the pavements' concrete, and the painted lines.
const ASPHALT = rgb('#5b5f60'), CONCRETE = rgb('#8f8d85'), ROOF = rgb('#4f4e4a');
// Faces: south, east, north, west, top in the grid (u, v, up); the shading the night palette has
// baked in for those faces (architecture.js, city.js `solid`), to take back out.
const NORMALS = [[0, -1, 0], [1, 0, 0], [0, 1, 0], [-1, 0, 0], [0, 0, 1]];
const BAKED = [.9, 1, .75, .65, 1.12];
// How strongly the direct Sun lights a face squarely toward it, against the sky's light.
const SUN_K = .74;

let cache = { s: NaN }, version = 0;
/**
 * The light for a moment (cached for each second). day: the daylight's share (1 - the globe's
 * darkness), lights: the city's lights' share (the globe's and the streets' curve), sun: the
 * direct sunlight's strength (0 once the Sun's disc has set), sunColor, sky (zenith, mid,
 * horizon), dir: the Sun's direction in the grid (u, v, up), and face light for each face.
 */
export function daylight(ms = now()) {
  const sec = Math.floor(ms / 1000);
  if (cache.s === sec) return cache;
  const o = sunOverSquare(ms), h = o.elevation, s = Math.sin(h * RAD);
  // A new light empties the inks' memory, and filling it again makes one slow frame: so the light
  // is worked out afresh only when the Sun has moved enough to show (a twentieth of a degree up or
  // down, a tenth round: ten seconds or more apart), not every second, and at night not at all.
  if (cache.elevation !== undefined && Math.abs(h - cache.elevation) < .05 && Math.abs(((o.azimuth - cache.azimuth + 540) % 360) - 180) < .1) { cache.s = sec; return cache; }
  const day = 1 - darkness(s), lights = lightsShow(s);
  // The disc sets from about 1.5° above to 1.2° below (true height): refraction lifts it about half a
// degree at the horizon, and its light fades through the thick air as it goes.
  const sun = smooth(-1.2, 1.5, h) * (.55 + .45 * smooth(1.5, 12, h));
  const sc = sunColor(h), direct = sc.map(c => c * sun);
  const dir = [o.e * UX + o.n * UY, o.e * VX + o.n * VY, o.up];
  const sky = skyAt(h);
  // Skylight: the sky's own color, brighter while the Sun is high, all of it gone at night.
  const skyLight = mix3(sky[1], [.84, .86, .9], .7).map(c => c * day * (1.12 + .12 * smooth(0, 25, h)));
  // Light on each face (as multipliers of the material's daylight color): sky from the half of the
  // sky a wall sees (more for a roof), the Sun by Lambert's law, and a little bounce off the street.
  const lams = NORMALS.map(nrm => Math.max(0, nrm[0] * dir[0] + nrm[1] * dir[1] + nrm[2] * dir[2]));
  const shadeFace = NORMALS.map((nrm, k) => [0, 1, 2].map(i => skyLight[i] * (k === 4 ? .7 : .6) + (k === 4 ? 0 : .12 * day * (direct[i] * Math.max(0, dir[2]) + .3))));
  const face = shadeFace.map((c, k) => c.map((x, i) => x + direct[i] * lams[k] * SUN_K));
  // In the streets' canyons the lower floors see the Sun only when it is high enough to clear the
  // buildings across the street (about 25 m away, 45 m tall): the Sun reaches a wall from z0 up,
  // fully from z0 + span. (The street itself has the real shadows, city.js.)
  const canyon = [Math.max(0, 45 - 25 * Math.tan(Math.max(1, h) * RAD)) - 10, 45];
  const ground = [0, 1, 2].map(i => skyLight[i] * .86 + direct[i] * Math.max(0, dir[2]) * 1.15);
  const shadowGround = skyLight.map(c => c * .86);
  version++;
  // For the WebGL program (building-field.js): the same terms as buildingInks.
  const mesh = { canyon, shadeFaces: new Float32Array(shadeFace.flat()), day, nightK: new Float32Array(NIGHT_WALL.map(c => c * (1 - day))), haze: new Float32Array(sky[2].map(c => c * day * .95)), faces: new Float32Array(face.flat()) };
  return cache = { mesh, canyon, shadeFace, lams, s: sec, ms, version, elevation: h, azimuth: o.azimuth, day, lights, sun, sunColor: sc, direct, dir, sky, skyLight, face, ground, shadowGround, night: 1 - day };
}

/** Times for tests and the notes. */
export const lightVersion = () => current().version;

// ---- Colors for the painters, cached for the second the light holds.
const memo = new Map();
let memoFor = -1;
// The light the frame was last drawn in (city.js asks for the moment first), else now's.
const current = () => Number.isFinite(cache.s) ? cache : daylight();
function memoized(key, make) {
  const L = current();
  if (memoFor !== L.version || memo.size > 3000) { memo.clear(); memoFor = L.version; }
  let v = memo.get(key); if (v === undefined) { v = make(L); memo.set(key, v); }
  return v;
}
// Night: the walls keep about two-fifths of their color, a little bluer: the street's lamps,
// the screens and the sky's glow, with the lit windows carrying the light.
const NIGHT_WALL = [.36, .38, .44], NIGHT_THING = [.56, .55, .6];
/** A building's five face inks (south, east, north, west, top) for the light now. style is its
 * material, near (0..1) how much of the material shows against the distance's tone (as the
 * night palette mixes it), windows how much of the wall is its windows' average. */
export function buildingInks(inks, style, distance = 0, windows = 0) {
  const q = Math.round(haze(distance) * 40);
  return memoized(q ? inks.join() + q : inks, L => shadeOf(inks, inks.map((ink, k) => {
    const c = rgb(ink), a = k === 4 ? albedoOf(style, 4) : mix3(DAY_ALBEDO[style], rgb(GLASS_DAY), windows);
    const lit = a.map((x, i) => x * L.face[k][i]);
    // Far off, the air's haze (the horizon's color) comes over the walls.
    const hazed = mix3(lit, L.sky[2].map(x => x * L.day * .95), q / 40);
    return hex(hazed.map((x, i) => x + c[i] * NIGHT_WALL[i] * L.night));
  }), style, q, windows));
}
/** The same walls out of the Sun (the canyon's lower floors): buildingInks(...).shade. */
function shadeOf(inks, out, style, q, windows) {
  out.shade = memoized(out, L => inks.map((ink, k) => {
    const c = rgb(ink), a = k === 4 ? albedoOf(style, 4) : mix3(DAY_ALBEDO[style], rgb(GLASS_DAY), windows);
    const lit = a.map((x, i) => x * L.shadeFace[k][i]);
    const hazed = mix3(lit, L.sky[2].map(x => x * L.day * .95), q / 40);
    return hex(hazed.map((x, i) => x + c[i] * NIGHT_WALL[i] * L.night));
  }));
  out.lam = current().lams;
  return out;
}
/** How much of the Sun reaches a wall at height z (the canyon, above). */
export function canyonSun(z) { const [z0, span] = current().canyon; return ease((z - z0) / span); }
/** Its average over a wall from z0 to z1. */
export function canyonMean(a, b) {
  if (b - a < .5) return canyonSun((a + b) / 2);
  let t = 0; for (let i = 0; i < 6; i++) t += canyonSun(a + (b - a) * (i + .5) / 6); return t / 6;
}
// The share of the haze at a distance (m): a clear winter day, seeing 25 km or so.
export const HAZE_M = 14000;
export const haze = d => .85 * (1 - Math.exp(-Math.max(0, d) / HAZE_M));
// Most of the haze lies in the lowest kilometer and a half of air: a line of sight from high above
// crosses only that much of it (the share of a distance that counts, for an eye at this height).
export const HAZE_LAYER = 1500;
export const hazeShare = altitude => Math.min(1, HAZE_LAYER / Math.max(1, altitude));
/** Inks of a thing in the street (cars, furniture, the ship): the same faces lit by the Sun,
 * from inks with the night palette's shading baked in. sunlit: 0 in a building's shadow. */
export function thingInks(inks, sunlit = 1) {
  const q = Math.round(clamp(sunlit) * 8);
  return memoized(inks.join() + q, L => inks.map((ink, k) => {
    const c = rgb(ink), f = L.face[Math.min(k, 4)], sh = q / 8;
    return hex(c.map((x, i) => x / BAKED[Math.min(k, 4)] * (f[i] - L.direct[i] * SUN_K * (1 - sh) * lamOf(L, k)) * 1.05 + x * NIGHT_THING[i] * L.night));
  }));
}
const lamOf = (L, k) => { const n = NORMALS[Math.min(k, 4)]; return Math.max(0, n[0] * L.dir[0] + n[1] * L.dir[1] + n[2] * L.dir[2]); };
/** One ink for a thing lit from above and the sky (people, the refuge, the pigeon). */
export function thingInk(ink, sunlit = 1) {
  const q = Math.round(clamp(sunlit) * 8);
  return memoized(ink + '|' + q, L => {
    const c = rgb(ink), up = Math.max(.25, L.dir[2]);
    return hex(c.map((x, i) => x * (L.skyLight[i] * .62 + L.direct[i] * (q / 8) * (.27 + .45 * up)) + x * NIGHT_THING[i] * L.night)) + ink.slice(7);
  });
}
/** The facades' painted walls (facades.js) under the light of face k, as a multiply layer. */
export function faceTint(k, shaded = false) {
  return memoized('tint' + k + shaded, L => hex((shaded ? L.shadeFace : L.face)[k].map(c => Math.min(1, c * 1.25))));
}
/** The street's surfaces: the night ink mixed toward daylit asphalt or concrete. */
export function groundInk(nightInk, kind = 'asphalt') {
  return memoized('g' + nightInk + kind, L => {
    const c = rgb(nightInk), a = kind === 'asphalt' ? ASPHALT : kind === 'concrete' ? CONCRETE : c;
    return hex(a.map((x, i) => x * L.ground[i] + c[i] * L.night * (kind === 'paint' ? .85 : .9)));
  });
}
/** The sky's three colors as CSS. */
export function skyInks() { return memoized('sky', L => L.sky.map(hex)); }
/** The shadows' fill: what the Sun no longer adds, as a dark layer over the lit street. */
export function shadowFill() {
  return memoized('shadow', L => {
    const lit = L.ground, sh = L.shadowGround, a = clamp(1 - (sh[0] + sh[1] + sh[2]) / Math.max(1e-3, lit[0] + lit[1] + lit[2]));
    return { alpha: a * .92, ink: '#0d1726' };
  });
}
export { hex as rgbHex, rgb as hexRgb };
