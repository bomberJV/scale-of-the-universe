// The Earth's lights at night, lit by the real Sun (sun.js), from the globe down to the city.
//
// Measured: NASA Earth Observatory's Black Marble 2016 (VIIRS Day/Night Band on Suomi NPP), a
// composite of cloud-free nights in 2016, processed by tools/night_lights.py into
// data/night-lights/: the whole Earth at 4096 and 8192 pixels round (equirectangular, longitude
// -180..180, latitude 90..-90), and New York's region at about 1 km and 500 m a pixel. All four
// share one brightness scale (the 500 m map averaged to the global map's pixels gives the global
// map's values to within 2%), so they blend without a seam. Drawn: the tint (a warm sodium and LED
// color), the tone curve, and the twilight curves below.
//
// The globe is one quad: each pixel of the disc is turned back into a place on the Earth (an
// orthographic view of a sphere), lit by the Sun's direction there, and given that place's lights.
// The regional chart is one ground quad in the chart's own camera (city.js `view`), so the lights
// sit on the same meters east and north of Times Square as the state and borough outlines. Without
// WebGL, or after the context is lost, a small canvas is painted on the processor instead.
//
// Closer than about 200 km the satellite's pixels (about 750 m across, and saturated over the whole
// metro) can no longer show what a photograph from the Space Station shows: lit street grids, with the
// rivers, the bays, the parks and the airports' fields dark between them. So below 200 km the
// satellite map is turned down to a dim glow, kept to the land and to where there are roads, and the
// streets themselves become the light: the Census Bureau's TIGER/Line roads (tools/street_lights.py,
// data/street-lights/), each as bright as the satellite measured at that place times a weight for its
// class, on the night side only, with the same twilight. In Manhattan the streets are the city's own
// grid (city.js), so they meet its streets when the city takes over.
//
// How a frame is drawn (Safari on old iPhones stopped responding when the canvas was drawn into
// again after the frame had copied it): every layer the frame needs (the chart's darkening, its
// lights under the distant buildings and over them, the globe's night side) is planned first, then
// all of them are rendered at once into their own bands of one canvas, stacked top to bottom, and
// only then copied into the frame, each at its place in the painter's order. Nothing is rendered
// into that canvas after it has been copied in the same frame, and nothing at all when the ground in
// view is in daylight. The maps go to the graphics card one a frame, ahead of being needed. A
// watchdog lowers the lights' cost step by step if frames get slow (see `watch`).
import { now, sunDirection } from './sun.js';
import { boroughMapImage, BOROUGH_MAP_EXTENT as BM } from './boroughs.js';

// Where each image comes from. A bundled host may override a map with SCALE_ASSETS,
// e.g. { 'earth-lights-4096': 'data:image/webp;base64,...' }, before the scripts run.
const FILES = {
  'earth-lights-4096': '../data/night-lights/earth-lights-4096.webp',
  'earth-lights-8192': '../data/night-lights/earth-lights-8192.webp',
  'ny-lights-1km': '../data/night-lights/ny-lights-1km.webp',
  'ny-lights-500m': '../data/night-lights/ny-lights-500m.webp',
  'ny-streets-16m': '../data/street-lights/ny-streets-16m.webp',
  'ny-streets-64m': '../data/street-lights/ny-streets-64m.webp',
  'ny-land-500m': '../data/street-lights/ny-land-500m.webp',
};
export const ASSET_NAMES = Object.keys(FILES);
export const assetURL = name => (globalThis.SCALE_ASSETS && globalThis.SCALE_ASSETS[name]) || FILES[name];
// Extents [west, east, south, north] in degrees and size in pixels (data/night-lights/night-lights.json).
const NY1 = { name: 'ny-lights-1km', box: [-82, -66, 35, 47], size: [1920, 1440] };
const NY5 = { name: 'ny-lights-500m', box: [-80, -68, 37, 45], size: [2880, 1920] };
const EARTH = 'earth-lights-4096', EARTH_HI = 'earth-lights-8192';
// The chart's ground: meters east and north of Times Square (tools/scale_boundaries.py).
const HERE = { lat: 40.758, lon: -73.9855 }, M_LAT = 111200, M_LON = 111320 * Math.cos(HERE.lat * Math.PI / 180);
// The street maps (data/street-lights/street-lights.json): squares centered on Times Square, half
// their width in meters. The 64 m map holds its values doubled (MID_GAIN); the land map is red for
// land and green where the roads are known.
const S16 = { name: 'ny-streets-16m', half: 16384 }, S64 = { name: 'ny-streets-64m', half: 65536, gain: 2 }, AREA = { name: 'ny-land-500m', half: 262144 };
// The ground quad's half width in meters.
const PLANE = 9e6;

const RAD = Math.PI / 180;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const smooth = (a, b, x) => ease((x - a) / (b - a));
const below = (W, a, b) => 1 - ease(Math.log(W / a) / Math.log(b / a));
// Old or small phones (the same test as the walker's QUALITY, dog-walker.js) draw at three
// quarters of a device pixel per point and never decode the 8192 map (128 MB while it decodes).
// Safari does not report memory, so a touch screen that does not say it has 4 GB or more keeps to
// the 4096 map too.
const NAV = typeof navigator !== 'undefined' ? navigator : {};
const LOW = (NAV.deviceMemory ?? 4) < 3 || (NAV.hardwareConcurrency ?? 4) < 4;
const COARSE = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const BIG_OK = !LOW && (NAV.deviceMemory !== undefined ? NAV.deviceMemory >= 4 : !COARSE);
// The lights' canvas: at most one device pixel per point (three quarters on old phones).
const RESOLUTION = LOW ? .75 : 1;
// For testing: ?slowlights=MS waits that long inside each frame's lights render (the watchdog's
// test); ?watchdog=off keeps the full look whatever the frame times (to compare screenshots taken
// on a software renderer, where the lights really are slow).
const QUERY = (() => { try { return new URLSearchParams(globalThis.location?.search || ''); } catch { return new URLSearchParams(); } })();
const SLOW = clamp(+QUERY.get('slowlights') || 0, 0, 2000), WATCH = QUERY.get('watchdog') !== 'off';
const clock = () => performance.now();

// Twilight, as the sine of the Sun's height: the ground darkens from 2° above the horizon to 6°
// below (civil twilight) and the last of the sky's light goes by 18° below (astronomical); lights
// show through from 1° below and are at full strength by 12° below.
const SIN = d => Math.sin(d * RAD);
const TWI = { dayHi: SIN(25), dayLo: SIN(2), civil: SIN(-6), astro: SIN(-18), litLo: SIN(-1), litHi: SIN(-12) };
// The city below about 20 km across (daylight.js) uses these same two curves at Times Square, so
// its windows, street lamps and headlights come on with the streets' lights here, and its walls
// darken with the chart's veil: the hand-over between them holds at every hour.
export function darkness(s) { return 1 - (.82 * smooth(TWI.civil, TWI.dayLo, s) + .18 * smooth(TWI.astro, TWI.civil, s)); }
export function lightsShow(s) { return smooth(TWI.litLo, TWI.litHi, s); }

// ---- Images: fetched lazily and decoded once. On the graphics card each fades in over 0.7 s from
// when it is uploaded (on the processor, from when its small copy is made), so nothing pops.
const images = {};
let wake = () => {};
export function onLightsReady(fn) { wake = fn; }
function want(name) {
  let e = images[name];
  if (e) return e.state === 'ready' ? e : null;
  e = images[name] = { state: 'loading', img: null };
  const img = new Image(); img.decoding = 'async';
  // A preview CDN can redirect a same-origin URL to its asset host. Request CORS
  // before src so both WebGL uploads and the CPU fallback keep an origin-clean image.
  img.crossOrigin = 'anonymous';
  img.onload = () => { if (images[name] !== e) return; e.state = 'ready'; e.img = img; wake(); };
  img.onerror = () => { if (images[name] === e) e.state = 'failed'; };
  img.src = assetURL(name);
  return null;
}
const fade = at => at ? ease((clock() - at) / 700) : 0;
/** Ask for the small maps once the page has started (they are under 400 kB each). */
export function prefetchLights() { for (const n of [EARTH, NY1.name, NY5.name]) want(n); }
/** True while a map is fading in or the watchdog is easing a step in, so the frame keeps drawing. */
export function lightsBusy() {
  const t = clock(), recent = at => at && t - at < 750;
  if (gl && Object.values(gl.at).some(recent)) return true;
  if (Object.values(lums).some(m => recent(m.at))) return true;
  return easing();
}

// ---- The watchdog. If frames with the lights in them are slow three times running, the lights
// get cheaper by one step, each eased in over about a second: 1, a coarser canvas; 2, no 16 m
// street map; 3, no street maps (the satellite's glow alone, as from orbit); 4, the small canvas
// painted on the processor. The step is kept for the rest of the visit (sessionStorage). A frame
// is slow when it takes over 120 ms from its first lights call to the next animation frame and the
// lights' own calls took a good part of that (50 ms, or a third), so a phone that is only slow at
// drawing the buildings keeps its lights; or over a second whatever took it (a stall whose time
// the page cannot see).
const STEP_KEY = 'night-lights-step', SLOW_FRAME = 120, STUCK_FRAME = 1000;
const goal = step => ({ scale: step >= 1 ? .6 : 1, fine: step >= 2 ? 0 : 1, streets: step >= 3 ? 0 : 1, cpu: step >= 4 ? 1 : 0 });
const watch = { step: 0, slow: 0, since: 0, renders: 0, late: 0, hiddenAt: 0, eased: 0, last: null };
try { watch.step = clamp(Math.round(+globalThis.sessionStorage?.getItem(STEP_KEY) || 0), 0, 4); } catch {}
Object.assign(watch, goal(watch.step));
globalThis.__lightsWatch = watch;
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { watch.hiddenAt = clock(); watch.slow = 0; });
function stepDown() {
  watch.step = Math.min(4, watch.step + 1); watch.slow = 0; watch.since = clock();
  try { globalThis.sessionStorage?.setItem(STEP_KEY, String(watch.step)); } catch {}
  wake();
}
// A frame's time, from its first lights call to the next animation frame, and the lights' share.
// A map uploaded in the frame, or the context made in it, does not count against it (they are
// one a frame, and over soon).
function probe(t0, cost, upload) {
  if (!WATCH || typeof requestAnimationFrame !== 'function') return;
  requestAnimationFrame(() => {
    const t = clock(), dt = t - t0 - upload;
    cost -= upload;
    if ((typeof document !== 'undefined' && document.hidden) || watch.hiddenAt > t0) return;
    watch.last = [Math.round(dt), Math.round(cost)];
    watch.slow = (dt > SLOW_FRAME && (cost > 50 || cost > dt / 3)) || dt > STUCK_FRAME ? watch.slow + 1 : 0;
    if (watch.slow >= 3 && watch.step < 4 && t - watch.since > 1000) stepDown();
  });
}
function easing() {
  const g = goal(watch.step);
  return watch.scale !== g.scale || watch.fine !== g.fine || watch.streets !== g.streets || watch.cpu !== g.cpu;
}
function settle(t) {
  const dt = clamp((t - (watch.eased || t)) / 1000, 0, .5), g = goal(watch.step), to = (x, y, rate) => x < y ? Math.min(y, x + rate * dt) : Math.max(y, x - rate * dt);
  watch.eased = t;
  watch.scale = to(watch.scale, g.scale, .4);
  watch.fine = to(watch.fine, g.fine, 1);
  watch.streets = to(watch.streets, g.streets, 1);
  // The processor's maps are made before it takes over, so it does not start dark.
  if (g.cpu > watch.cpu && lum(EARTH, 1024) && lum(NY1.name, 960)) watch.cpu = to(watch.cpu, 1, 1.5);
}
// The canvas's scale steps in tenths, so it is resized a few times while it eases, not every frame.
const scale = () => Math.round(watch.scale * 10) / 10;

// ---- WebGL.
const LIGHT_GLSL = `
uniform float gain, gamma, warm;
vec3 glow(float v) {
  float L = gain * pow(max(v, 0.), gamma);
  return mix(vec3(1., .46, .12), vec3(1., .84, .6), smoothstep(.3, 1., v) * smoothstep(.15, .9, L) * (1. - .65 * warm)) * min(L, 1.);
}
float darkness(float s) { return 1. - (.82 * smoothstep(${TWI.civil.toFixed(5)}, ${TWI.dayLo.toFixed(5)}, s) + .18 * smoothstep(${TWI.astro.toFixed(5)}, ${TWI.civil.toFixed(5)}, s)); }
float shows(float s) { return 1. - smoothstep(${TWI.litHi.toFixed(5)}, ${TWI.litLo.toFixed(5)}, s); }
`;
const QUAD_VS = `attribute vec2 corner; void main() { gl_Position = vec4(corner, 0., 1.); }`;
// Maps are read only where they can add something: not on the day side, and not where their
// weight is zero (branches on uniforms, so every pixel of a block takes the same one).
const globeFS = precision => `precision ${precision} float;
uniform mat3 M;
uniform vec3 sun, disc, box;
uniform sampler2D lo, hi;
uniform float hiMix, lit, veil, low;
${LIGHT_GLSL}
void main() {
  vec2 css = vec2(box.x + gl_FragCoord.x * box.z, box.y - gl_FragCoord.y * box.z);
  vec2 p = (css - disc.xy) / disc.z;
  float rr = dot(p, p);
  if (rr >= 1.) { gl_FragColor = vec4(0.); return; }
  float edge = clamp((1. - sqrt(rr)) * disc.z / box.z, 0., 1.);
  vec3 e = M * vec3(p, -sqrt(1. - rr));
  float s = dot(e, sun);
  // Full day: neither the night nor the low Sun's dimming.
  if (s > ${TWI.dayHi.toFixed(5)}) { gl_FragColor = vec4(0.); return; }
  // The day side keeps the chart's own colors, a little dimmer where the Sun is low.
  float dark = darkness(s), a = veil * dark + low * (1. - dark) * (1. - smoothstep(${TWI.dayLo.toFixed(5)}, ${TWI.dayHi.toFixed(5)}, s));
  float show = shows(s) * lit;
  vec3 L = vec3(0.);
  if (show > .002) {
    vec2 uv = vec2(atan(e.y, e.x) * .15915494 + .5, .5 - asin(clamp(e.z, -1., 1.)) * .31830989);
    float v = texture2D(lo, uv).r;
    if (hiMix > 0.) v = mix(v, texture2D(hi, uv).r, hiMix);
    L = glow(v) * show;
  }
  vec3 c = vec3(.012, .02, .035) * a + min(L, vec3(a * .96));
  gl_FragColor = vec4(c, a) * edge;
}`;
const GROUND_VS = `attribute vec2 corner;
uniform mat3 V;
uniform vec3 T;
uniform vec2 lens;
uniform float depth, near;
varying vec2 en;
void main() {
  vec3 c = V * vec3(corner.x - T.x, T.y - corner.y, T.z) + vec3(0., 0., depth);
  gl_Position = vec4(c.x * lens.x, -c.y * lens.y, c.z - 2. * near, c.z);
  en = corner;
}`;
const groundFS = (precision, derivatives) => `${derivatives ? '#extension GL_OES_standard_derivatives : enable\n' : ''}precision ${precision} float;
varying vec2 en;
uniform vec4 geo;
uniform vec3 sun;
uniform sampler2D globe, globeHi, ny1, ny5, land, s16, s64, area, grid;
uniform vec4 use, look, landBox, gridBox;
uniform float hiMix, pass, veil, lit, far, onLand, mpp, towers, plain;
uniform vec2 eye, turn;
${LIGHT_GLSL}
float inside(vec2 u) { return smoothstep(0., .04, u.x) * smoothstep(0., .04, 1. - u.x) * smoothstep(0., .05, u.y) * smoothstep(0., .05, 1. - u.y); }
float within(vec2 u, float m) { vec2 a = smoothstep(0., m, u) * smoothstep(0., m, 1. - u); return a.x * a.y; }
// The regional maps repeat many of their pixels in pairs and carry the compression's blocks;
// four taps two pixels apart smooth those steps out (the sensor's own footprint is about 750 m).
float soft(sampler2D t, vec2 u, vec2 size) {
  vec2 d = 2. / size;
  return .2 * texture2D(t, u).r + .2 * (texture2D(t, u + d).r + texture2D(t, u - d).r + texture2D(t, u + vec2(d.x, -d.y)).r + texture2D(t, u + vec2(-d.x, d.y)).r);
}
// f: the map's pixels a screen pixel spans (fwidth of its coordinates times its size).
float sharp(vec2 f, float jsWeight) {
${derivatives ? '  return jsWeight * (1. - smoothstep(1.3, 2.6, max(f.x, f.y)));' : '  return jsWeight;'}
}
// The share of a pixel px meters wide covered by lines hw meters either side of every multiple of gap,
// x meters along; once a pixel spans the gap, the lines' average share.
float lines(float x, float gap, float hw, float px) {
  float d = abs(fract(x / gap + .5) - .5) * gap, h = .5 * px;
  float a = clamp((min(d + h, hw) - max(d - h, -hw)) / px, 0., 1.) + clamp((min(gap - d + h, hw) - max(gap - d - h, -hw)) / px, 0., 1.);
  return mix(min(a, 1.), 2. * hw / gap, smoothstep(.3 * gap, gap, px));
}
void main() {
  // The ground's meters across a pixel, taken before any branch (every coordinate below is a
  // linear function of en, so its fwidth follows from these).
${derivatives ? '  vec2 ex = dFdx(en), ey = dFdy(en), fw = abs(ex) + abs(ey);' : '  vec2 fw = vec2(0.);'}
  float lon = geo.x + en.x * geo.z, lat = geo.y + en.y * geo.w;
  float cl = cos(lat * ${RAD}), s = dot(vec3(cl * cos(lon * ${RAD}), cl * sin(lon * ${RAD}), sin(lat * ${RAD})), sun);
  if (pass < .5) { float a = veil * darkness(s); gl_FragColor = vec4(vec3(.01, .016, .03) * a, a); return; }
  float night = shows(s) * lit;
  if (night < .002) { gl_FragColor = vec4(0.); return; }
  vec2 ug = vec2((lon + 180.) / 360., (90. - lat) / 180.);
  float v = texture2D(globe, ug).r;
  if (hiMix > 0.) v = mix(v, texture2D(globeHi, ug).r, hiMix);
  vec2 u1 = vec2((lon + 82.) / 16., (47. - lat) / 12.), u5 = vec2((lon + 80.) / 12., (45. - lat) / 8.);
  vec2 dlon = vec2(geo.z, geo.w);
  if (use.x > 0.) v = mix(v, soft(ny1, clamp(u1, 0., 1.), vec2(1920., 1440.)), inside(u1) * sharp(fw * dlon / vec2(16., 12.) * vec2(1920., 1440.), use.x));
  if (use.y > 0.) v = mix(v, soft(ny5, clamp(u5, 0., 1.), vec2(2880., 1920.)), inside(u5) * sharp(fw * dlon / vec2(12., 8.) * vec2(2880., 1920.), use.y));
  float haze = 1. - smoothstep(.7, 1., distance(en, eye) / far);
  // Close in, the glow the sensor spread over the rivers and the harbor is kept to the land.
  float shore = 1.;
  if (onLand > 0.) {
    vec2 ul = vec2((en.x - landBox.x) * landBox.z, (landBox.y - en.y) * landBox.w);
    vec2 edge = smoothstep(0., .12, ul) * smoothstep(0., .12, 1. - ul);
    shore = mix(1., smoothstep(.12, .55, texture2D(land, clamp(ul, 0., 1.)).r), onLand * edge.x * edge.y);
  }
  vec3 c = glow(v) * look.x * shore;
  // Without the street maps (the watchdog's third step), the processor's look: the dimmed glow.
  if (plain > 0.) c += vec3(1., .47, .14) * plain * pow(v, 1.6);
  if (look.x < .999 || look.z > 0.) {
    // Below 200 km: a dim glow on the land where there are roads, and the streets as the light.
    vec2 ua = vec2(en.x / ${(2 * AREA.half).toFixed(1)} + .5, .5 - en.y / ${(2 * AREA.half).toFixed(1)});
    vec2 u64 = vec2(en.x / ${(2 * S64.half).toFixed(1)} + .5, .5 - en.y / ${(2 * S64.half).toFixed(1)});
    vec2 u16 = vec2(en.x / ${(2 * S16.half).toFixed(1)} + .5, .5 - en.y / ${(2 * S16.half).toFixed(1)});
    vec3 A = texture2D(area, ua).rgb;
    float known = A.g * within(u64, .12) * use.w;
    float dense = texture2D(s64, u64, 2.5).r * ${(1 / S64.gain).toFixed(3)};
    float ground = mix(A.r, smoothstep(.008, .09, dense), known) * shore;
    float r = texture2D(s64, u64).r * ${(1 / S64.gain).toFixed(3)};
    float halo = texture2D(s64, u64, 1.5).r * ${(1 / S64.gain).toFixed(3)};
    if (use.z > 0.) {
      float k16 = within(u16, .06) * use.z;
      r = mix(r, texture2D(s16, u16).r, k16); halo = mix(halo, texture2D(s16, u16, 2.).r, k16);
    }
    // Manhattan: the city's grid, 29 degrees from north, avenues 280 m apart, streets 80 m.
    vec2 g = vec2(en.x * turn.x - en.y * turn.y, en.x * turn.y + en.y * turn.x);
    float island = 0.;
    if (look.w > 0. || towers > 0.) { vec2 ug2 = (g - gridBox.xy) * gridBox.zw; island = texture2D(grid, clamp(ug2, 0., 1.)).r * within(ug2, .01); }
    float gm = island * look.w;
    if (gm > .002) {
${derivatives ? '      float px = max(max(abs(ex.x * turn.x - ex.y * turn.y) + abs(ey.x * turn.x - ey.y * turn.y), abs(ex.x * turn.y + ex.y * turn.x) + abs(ey.x * turn.y + ey.y * turn.x)), .5);' : '      float px = mpp;'}
      float gr = max(.72 * lines(g.x, 280., 11., px), .42 * lines(g.y, 80., 7., px));
      r = mix(r, gr, gm); halo = mix(halo, mix(gr, .72 * 22. / 280. + .42 * 14. / 80., .7), gm);
    }
    float lamp = pow(v, .6) * look.z;
    // A power above one keeps the blocks between the streets dark where the map averages them.
    float L = lamp * (pow(r, 1.5) + .06 * halo) * known;
    // Where the roads are not known, the dimmed satellite carries on with their average light.
    float base = look.y * pow(v, 1.6) * ground + lamp * .055 * (1. - known) * A.r * shore;
    vec3 street = mix(vec3(1., .5, .16), vec3(1., .86, .66), smoothstep(.6, 1.8, L)) * (1. - exp(-1.4 * L));
    // From high above, Manhattan's lit windows (the city's own, city.js) add up to a glow over the
    // island; it hands over to the windows themselves as they come in.
    street += vec3(1., .8, .55) * .16 * towers * island * pow(v, .6);
    c += vec3(1., .47, .14) * base * (1. - look.x) + street;
  }
  c *= night * haze;
  gl_FragColor = vec4(c, max(c.r, max(c.g, c.b)));
}`;

// The one context, made once. A lost context is given back by the browser (Safari does under
// memory pressure); its programs are rebuilt and its maps uploaded again one a frame. After a third
// loss the lights stay on the processor for the visit, so a context that keeps failing never loops.
let gl = null, failed = false, losses = 0;
function make() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1;
  const g = canvas.getContext('webgl', { alpha: true, antialias: false, depth: false, stencil: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'low-power' });
  if (!g) return null;
  const state = { canvas, g, textures: {}, at: {}, lost: false };
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lose(state); });
  canvas.addEventListener('webglcontextrestored', () => restore(state));
  build(state);
  return state;
}
function build(state) {
  const g = state.g;
  const hp = g.getShaderPrecisionFormat(g.FRAGMENT_SHADER, g.HIGH_FLOAT), precision = hp && hp.precision > 0 ? 'highp' : 'mediump';
  const derivatives = !!g.getExtension('OES_standard_derivatives');
  const compile = (kind, source) => { const s = g.createShader(kind); g.shaderSource(s, source); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw Error('Night lights shader: ' + g.getShaderInfoLog(s)); return s; };
  const program = (vs, fs, names) => {
    const p = g.createProgram(); g.attachShader(p, compile(g.VERTEX_SHADER, vs)); g.attachShader(p, compile(g.FRAGMENT_SHADER, fs)); g.linkProgram(p);
    if (!g.getProgramParameter(p, g.LINK_STATUS)) throw Error('Night lights program did not link');
    return { p, corner: g.getAttribLocation(p, 'corner'), u: Object.fromEntries(names.map(n => [n, g.getUniformLocation(p, n)])) };
  };
  const globe = program(QUAD_VS, globeFS(precision), ['M', 'sun', 'disc', 'box', 'lo', 'hi', 'hiMix', 'lit', 'veil', 'low', 'gain', 'gamma', 'warm']);
  const ground = program(GROUND_VS, groundFS(precision, derivatives), ['V', 'T', 'lens', 'depth', 'near', 'geo', 'sun', 'globe', 'globeHi', 'ny1', 'ny5', 'use', 'hiMix', 'pass', 'veil', 'lit', 'far', 'eye', 'gain', 'gamma', 'warm', 'land', 'landBox', 'onLand', 's16', 's64', 'area', 'grid', 'look', 'gridBox', 'mpp', 'turn', 'towers', 'plain']);
  const quad = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, quad); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW);
  const R = PLANE, plane = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, plane); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-R, -R, R, -R, -R, R, R, R]), g.STATIC_DRAW);
  // A black one-pixel map stands in for any map not yet uploaded, so every sampler has a texture.
  const blank = g.createTexture(); g.bindTexture(g.TEXTURE_2D, blank);
  g.texImage2D(g.TEXTURE_2D, 0, g.LUMINANCE, 1, 1, 0, g.LUMINANCE, g.UNSIGNED_BYTE, new Uint8Array([0]));
  for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.NEAREST], [g.TEXTURE_MAG_FILTER, g.NEAREST], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v);
  g.disable(g.DEPTH_TEST); g.disable(g.BLEND); g.disable(g.SCISSOR_TEST); g.clearColor(0, 0, 0, 0);
  Object.assign(state, { globe, ground, quad, plane, blank, maxSize: g.getParameter(g.MAX_TEXTURE_SIZE), units: g.getParameter(g.MAX_TEXTURE_IMAGE_UNITS) });
}
function lose(state) {
  if (state.lost) return;
  state.lost = true; losses++;
  // Every map on the card is gone; those whose pictures were let go are fetched again when wanted.
  for (const name in state.textures) if (images[name] && !images[name].img) delete images[name];
  state.textures = {}; state.at = {}; delete state.gridBox;
  try { state.canvas.width = state.canvas.height = 1; } catch {}
}
function restore(state) {
  if (losses > 2) { failed = true; return; }
  try { build(state); state.lost = false; } catch { failed = true; }
  wake();
}
function ready() {
  if (failed) return false;
  if (gl) return !gl.lost && !gl.g.isContextLost();
  // Making the context compiles the shaders: like an upload, it does not count against the frame.
  const t0 = clock();
  try { gl = make(); } catch { gl = null; }
  if (frame) frame.upload += clock() - t0;
  if (!gl) failed = true;
  return !!gl;
}

// ---- The maps on the card: queued, and uploaded one a frame before the frame's lights are
// rendered (or when the page is idle), ahead of when they are needed. Kept while the frame is
// within about 5,000 km of New York; given back a minute after they were last used, and all of
// them once the frame is out past the Moon.
const KEEP = 5e6, FAR_OUT = 2e9, UNUSED = 60000;
const GENERATED = new Set(['land', 'grid']);
const uploads = new Map(), lastUse = {};
// A map for this frame: the card's copy if it is there, else none (it is queued, and fades in).
function tex(name, priority = 0) {
  lastUse[name] = clock();
  if (gl.textures[name]) return gl.textures[name];
  soon(name, priority);
  return null;
}
function soon(name, priority) {
  lastUse[name] = clock();
  if (gl && gl.textures[name]) return;
  const p = uploads.get(name);
  if (p === undefined || priority < p) uploads.set(name, priority);
  if (!GENERATED.has(name)) want(name);
}
const glLevel = name => gl ? fade(gl.at[name]) : 0;
function available(name) {
  if (name === 'land') return !!boroughMapImage();
  if (name === 'grid') return !!streetGrid;
  const e = images[name];
  if (!e) { want(name); return false; }
  if (e.state === 'failed') { uploads.delete(name); return false; }
  if (e.state === 'ready' && !e.img) { delete images[name]; want(name); return false; }
  return e.state === 'ready';
}
let pumped = 0;
/** Upload the most wanted queued map whose picture is here; true if one was. */
function pump() {
  if (!gl || gl.lost || !uploads.size) return false;
  let best = null, bp = Infinity;
  for (const [name, p] of uploads) {
    if (gl.textures[name]) { uploads.delete(name); continue; }
    if (p < bp && available(name)) { best = name; bp = p; }
  }
  if (!best) return false;
  uploads.delete(best);
  let t = null;
  try { t = best === 'land' ? landTexture() : best === 'grid' ? gridTexture() : imageTexture(best); } catch { t = null; }
  if (!t) return false;
  gl.textures[best] = t; gl.at[best] = pumped = clock();
  return true;
}
// Idle uploads, while no frame is being drawn.
let idle = false;
function idlePump() {
  if (idle || !gl || gl.lost || ![...uploads.keys()].some(available)) return;
  idle = true;
  const run = () => {
    idle = false;
    if (clock() - pumped < 50 || clock() - lastFrame < 50) { idlePump(); return; }
    const before = new Set(Object.keys(gl?.textures || {}));
    if (pump()) {
      const name = Object.keys(gl.textures).find(n => !before.has(n));
      if (name && clock() - (lastDrawn[name] || 0) < 1500) wake();
    }
    idlePump();
  };
  if (typeof requestIdleCallback === 'function') requestIdleCallback(run, { timeout: 400 }); else setTimeout(run, 80);
}
function imageTexture(name) {
  const e = images[name], img = e.img, g = gl.g, t = g.createTexture();
  const pot = !(img.width & (img.width - 1)) && !(img.height & (img.height - 1)), f = name === AREA.name ? g.RGB : g.LUMINANCE;
  // Mipmaps where a map is seen smaller than its pixels; not on the 8192 map, which is only used
  // once its pixels are about a screen pixel each, nor on the two regional maps (not a power of two).
  const mip = pot && name !== EARTH_HI;
  g.bindTexture(g.TEXTURE_2D, t);
  g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  g.texImage2D(g.TEXTURE_2D, 0, f, f, g.UNSIGNED_BYTE, img);
  g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR);
  if (mip) g.generateMipmap(g.TEXTURE_2D);
  g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, mip ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR);
  g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, pot && name.startsWith('earth') ? g.REPEAT : g.CLAMP_TO_EDGE);
  g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
  // The decoded picture is no longer needed once the card holds it.
  img.onload = img.onerror = null; e.img = null;
  return t;
}
// The land under the borough map: its alpha, 1024 pixels across (about 50 m each).
function landTexture() {
  const img = boroughMapImage(); if (!img) return null;
  const cw = 1024, ch = Math.round(img.height * cw / img.width), c = document.createElement('canvas');
  c.width = cw; c.height = ch; const g2 = c.getContext('2d', { willReadFrequently: true }); g2.drawImage(img, 0, 0, cw, ch);
  const rgba = g2.getImageData(0, 0, cw, ch).data, alpha = new Uint8Array(cw * ch);
  for (let i = 0; i < alpha.length; i++) alpha[i] = rgba[i * 4 + 3];
  c.width = c.height = 0;
  const g = gl.g, t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t);
  g.pixelStorei(g.UNPACK_ALIGNMENT, 1);
  g.texImage2D(g.TEXTURE_2D, 0, g.LUMINANCE, cw, ch, 0, g.LUMINANCE, g.UNSIGNED_BYTE, alpha);
  for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v);
  return t;
}
// Manhattan's grid as city.js lays it out: the island (less Central Park) as a mask in the grid's
// own axes, u across the avenues and v up them, about 30 m a pixel.
let streetGrid = null;
/** city.js: { rings: [Float64Array of east, north, ...], angle (radians from north), park: [u0, v0, u1, v1] }. */
export function setStreetGrid(grid) { streetGrid = grid; }
function gridTexture() {
  if (!streetGrid || typeof document === 'undefined') return null;
  const { rings, angle, park } = streetGrid, c = Math.cos(angle), sn = Math.sin(angle);
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (const r of rings) for (let i = 0; i < r.length; i += 2) {
    const u = r[i] * c - r[i + 1] * sn, v = r[i] * sn + r[i + 1] * c;
    u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
  }
  u0 -= 300; u1 += 300; v0 -= 300; v1 += 300;
  const cw = 256, ch = 1024, k = document.createElement('canvas'); k.width = cw; k.height = ch;
  const g2 = k.getContext('2d', { willReadFrequently: true }), sx = cw / (u1 - u0), sy = ch / (v1 - v0);
  g2.fillStyle = '#fff'; g2.beginPath();
  for (const r of rings) for (let i = 0; i < r.length; i += 2) {
    const x = (r[i] * c - r[i + 1] * sn - u0) * sx, y = (r[i] * sn + r[i + 1] * c - v0) * sy;
    i ? g2.lineTo(x, y) : g2.moveTo(x, y);
  }
  g2.fill('evenodd');
  g2.fillStyle = '#000'; g2.fillRect((park[0] - u0) * sx, (park[1] - v0) * sy, (park[2] - park[0]) * sx, (park[3] - park[1]) * sy);
  const rgba = g2.getImageData(0, 0, cw, ch).data, mask = new Uint8Array(cw * ch);
  for (let i = 0; i < mask.length; i++) mask[i] = rgba[i * 4];
  k.width = k.height = 0;
  const g = gl.g, t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t);
  g.pixelStorei(g.UNPACK_ALIGNMENT, 1);
  g.texImage2D(g.TEXTURE_2D, 0, g.LUMINANCE, cw, ch, 0, g.LUMINANCE, g.UNSIGNED_BYTE, mask);
  for (const [a, b] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, a, b);
  gl.gridBox = [u0, v0, 1 / (u1 - u0), 1 / (v1 - v0)];
  return t;
}
function drop(name) {
  gl.g.deleteTexture(gl.textures[name]); delete gl.textures[name]; delete gl.at[name];
  if (!GENERATED.has(name)) delete images[name];
}
// Which maps the frames ahead will want, so they are on the card before then: from the frame's
// width W, as it zooms in from orbit.
let hiSoon = false;
function anticipate(W) {
  if (failed || !(W < FAR_OUT) || watch.cpu >= 1) return;
  if (!gl) {
    // The context is made ahead only where night can be in view.
    const s = dot(sunDirection(now()), normal(HERE.lon, HERE.lat));
    if (!(W > 800 && (W > 1e6 || s < SIN(10)))) return;
  }
  if (!ready()) return;
  soon(EARTH, 1);
  if (W < 8e6) { soon(NY1.name, 2); soon(NY5.name, 2); }
  if (W < 2e6 && watch.step < 3) { soon(S64.name, 3); soon(AREA.name, 3); soon('land', 3); soon('grid', 4); }
  if (W < 4e5 && !LOW && watch.step < 2) soon(S16.name, 4);
  if (hiSoon) soon(EARTH_HI, 5);
}
// Housekeeping for the card, done only where it cannot follow a copy of the canvas in the frame:
// before the frame's render, or in a frame that rendered nothing.
function upkeep(W) {
  if (!gl || gl.lost) return false;
  const t = clock();
  for (const name in gl.textures) {
    const out = W >= FAR_OUT || (!(W <= KEEP) && t - (lastUse[name] || 0) > UNUSED)
      || (name === S16.name && watch.fine === 0) || ((name === S64.name || name === AREA.name || name === S16.name) && watch.streets === 0);
    if (out) drop(name);
  }
  return pump();
}
let lastW = NaN, lastFrame = 0, lastRender = 0;
const lastDrawn = {};
/** End of a frame (app.js): the watchdog, the maps' queue, and the canvas given back when unused. */
export function endLightsFrame(W = lastW) {
  const t = clock(), f = frame;
  frame = null;
  if (Number.isFinite(W)) lastW = W;
  lastFrame = t;
  settle(t);
  anticipate(W);
  if (f && f.rendered) { lastRender = t; probe(f.t0, f.cost, f.upload); }
  else if (gl && !gl.lost) {
    upkeep(W);
    // Safari counts the canvas's memory until it is resized: give it back when no lights are drawn.
    if (gl.canvas.width > 1 && t - lastRender > 500) gl.canvas.width = gl.canvas.height = 1;
  }
  idlePump();
}

// ---- One frame's lights: planned, rendered once, then copied.
let frame = null;
function current() {
  if (!frame) {
    const f = frame = { t0: clock(), cost: 0, ground: null, globe: null, rendered: false, regions: {}, upload: 0 };
    // A frame is one task: whatever is drawn after it is another frame (endLightsFrame ends it too).
    queueMicrotask(() => { if (frame === f) frame = null; });
  }
  return frame;
}
const normal = (lon, lat) => { const cl = Math.cos(lat * RAD); return [cl * Math.cos(lon * RAD), cl * Math.sin(lon * RAD), Math.sin(lat * RAD)]; };
const dprOf = (ctx, w) => ctx.canvas.width / w || 1;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// The lowest the Sun's sine can be anywhere in a box of the chart's ground (meters east and north):
// sampled, less how far it can fall between samples (it changes by at most one per radian of
// latitude or longitude).
function lowestSun(e0, e1, n0, n1, sun) {
  const N = 12, a0 = HERE.lon + e0 / M_LON, a1 = HERE.lon + e1 / M_LON, b0 = HERE.lat + n0 / M_LAT, b1 = HERE.lat + n1 / M_LAT;
  let m = Infinity;
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) m = Math.min(m, dot(normal(a0 + (a1 - a0) * i / N, b0 + (b1 - b0) * j / N), sun));
  return m - .5 * ((a1 - a0) + (b1 - b0)) / N * RAD;
}
// How dark, and how lit, the ground the camera sees can be at most: from the ground under the
// frame's edges (all of the ground if the frame shows the horizon), and, for the lights, the part
// within their haze.
function groundView(w, h, W, cam, sun) {
  const V = cam.V, cx = w / 2, cy = h / 2, qx = -cam.d * V[2][0], qy = -cam.d * V[2][1], qz = -cam.d * V[2][2];
  const eye = [cam.Te + qx, cam.Tn - qy], far = Math.max(3 * W, 6000);
  let e0 = Infinity, e1 = -Infinity, n0 = Infinity, n1 = -Infinity, sky = false;
  const N = 8;
  for (let i = 0; i <= 4 * N; i++) {
    const side = Math.floor(i / N) % 4, t = (i % N) / N;
    const X = i === 4 * N ? cx : [t * w, w, w - t * w, 0][side], Y = i === 4 * N ? cy : [0, t * h, h, h - t * h][side];
    const rx = X - cx, ry = Y - cy, rz = cam.F;
    const dx = V[0][0] * rx + V[1][0] * ry + V[2][0] * rz, dy = V[0][1] * rx + V[1][1] * ry + V[2][1] * rz, dq = V[0][2] * rx + V[1][2] * ry + V[2][2] * rz;
    if (dq <= 1e-9) { sky = true; continue; }
    const k = (cam.Tz - qz) / dq, e = cam.Te + qx + dx * k, n = cam.Tn - (qy + dy * k);
    e0 = Math.min(e0, e); e1 = Math.max(e1, e); n0 = Math.min(n0, n); n1 = Math.max(n1, n);
  }
  if (sky) { e0 = n0 = -PLANE; e1 = n1 = PLANE; }
  e0 = Math.max(e0, -PLANE); n0 = Math.max(n0, -PLANE); e1 = Math.min(e1, PLANE); n1 = Math.min(n1, PLANE);
  if (!(e1 >= e0 && n1 >= n0)) return { dark: 0, show: 0, eye, far };
  const dark = darkness(lowestSun(e0, e1, n0, n1, sun));
  const l0 = Math.max(e0, eye[0] - far), l1 = Math.min(e1, eye[0] + far), m0 = Math.max(n0, eye[1] - far), m1 = Math.min(n1, eye[1] + far);
  const show = l1 >= l0 && m1 >= m0 ? lightsShow(lowestSun(l0, l1, m0, m1, sun)) : 0;
  return { dark, show, eye, far };
}
const sameCam = (a, b) => a === b || (a.Te === b.Te && a.Tn === b.Tn && a.Tz === b.Tz && a.d === b.d && a.F === b.F && a.near === b.near && a.V.every((row, i) => row.every((x, j) => x === b.V[i][j])));
const same = (a, b) => (!a && !b) || (a && b && Math.abs(a[0] - b[0]) < 1e-9 && Math.abs(a[1] - b[1]) < 1e-9);

/**
 * Plan the chart's lights for this frame before any of them is drawn: under and over are
 * [veil, lit] for the layer under the distant buildings and the one over them (or null). city.js
 * plans them (app.js does too, before the globe, where both are in the frame).
 */
export function planGroundLights(w, h, W, cam, under, over = null) {
  const f = current();
  if (f.ground) return;
  const sun = sunDirection(now());
  f.ground = { w, h, W, cam, under, over, sun, ...groundView(w, h, W, cam, sun), rendered: false };
}

/**
 * The lights on the regional chart's ground, in its camera: cam = { V, Te, Tn, Tz, d, F, near }
 * as city.js builds them. veil darkens the chart on the night side; lit scales the lights; towers,
 * the layer over the distant buildings.
 */
export function drawGroundLights(ctx, w, h, W, cam, veil, lit, towers = 0) {
  if (veil < .005 && lit < .005) return;
  const f = current(), c0 = clock();
  try { groundLights(f, ctx, w, h, W, cam, veil, lit, towers); } finally { f.cost += clock() - c0; }
}
function groundLights(f, ctx, w, h, W, cam, veil, lit, towers) {
  if (!f.ground) planGroundLights(w, h, W, cam, towers ? null : [veil, lit], towers ? [veil, lit] : null);
  let G = f.ground;
  const layer = [veil, lit];
  const planned = G.w === w && G.h === h && G.W === W && sameCam(G.cam, cam) && same(towers ? G.over : G.under, layer);
  if (!planned && !f.rendered) { f.ground = null; planGroundLights(w, h, W, cam, towers ? null : layer, towers ? layer : null); G = f.ground; }
  // Nothing can show: no work, and not a call to the graphics card.
  const showVeil = veil >= .005 && veil * G.dark >= .002, showLit = lit >= .005 && lit * G.show >= .002;
  if (!showVeil && !showLit) return;
  const t = tone(1000 * w / W), k = watch.cpu;
  let done = false;
  if (k < 1 && ready()) {
    if (f.rendered && (!G.rendered || !planned)) watch.late++;   // planned too late: the processor draws it
    else {
      render(f, ctx, ctx.canvas.width / w);
      const rv = f.regions.veil, rl = f.regions[towers ? 'lights1' : 'lights0'], a = 1 - k;
      ctx.save();
      const base = ctx.globalAlpha;
      if (showVeil && rv) { ctx.globalAlpha = base * veil * a; ctx.globalCompositeOperation = 'source-over'; ctx.drawImage(gl.canvas, rv.sx, rv.sy, rv.cw, rv.ch, 0, 0, w, h); }
      if (showLit && rl) { ctx.globalAlpha = base * a; ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(gl.canvas, rl.sx, rl.sy, rl.cw, rl.ch, 0, 0, w, h); }
      ctx.restore();
      done = true;
    }
  }
  if (!done || k > 0) {
    const share = done ? k : 1;
    cpuGround(ctx, w, h, cam, G.sun, showVeil ? veil * share : 0, showLit ? lit * share : 0, t, G.eye, G.far, looks(W, W / w));
  }
}

/**
 * The night side of the globe and its lights, over a disc already painted at x, y with radius r.
 * P turns the Earth's axes (as sun.js's earthVector) into the frame's (right, down, away).
 */
export function drawNightSide(ctx, w, h, x, y, r, P, alpha = 1) {
  if (alpha < .01 || r < 3) return;
  const sun = sunDirection(now());
  const x0 = Math.max(0, Math.floor(x - r - 1)), y0 = Math.max(0, Math.floor(y - r - 1)), x1 = Math.min(w, Math.ceil(x + r + 1)), y1 = Math.min(h, Math.ceil(y + r + 1));
  if (x1 <= x0 || y1 <= y0) return;
  // All in full day (no night and no low Sun anywhere in view): nothing to draw.
  const reach = Math.hypot(Math.max(x, w - x), Math.max(y, h - y)), cap = reach < r ? Math.asin(reach / r) : Math.PI / 2;
  const middle = [-P[2][0], -P[2][1], -P[2][2]], from = Math.acos(clamp(dot(middle, sun), -1, 1));
  if (Math.cos(Math.min(Math.PI, from + cap + .01)) > TWI.dayHi) return;
  const f = current(), c0 = clock();
  try { nightSide(f, ctx, w, h, x, y, r, P, alpha, sun, x0, y0, x1, y1); } finally { f.cost += clock() - c0; }
}
function nightSide(f, ctx, w, h, x, y, r, P, alpha, sun, x0, y0, x1, y1) {
  const ppd = r * Math.PI / 180 * Math.min(2, ctx.canvas.width / w || 1), t = tone(r / 6378), k = watch.cpu;
  let done = false;
  if (k < 1 && ready()) {
    if (!f.globe && !f.rendered) f.globe = { x, y, r, P, sun, ppd, t, box: [x0, y0, x1, y1], rendered: false };
    const G = f.globe;
    if (!G || !G.rendered && f.rendered || G.x !== x || G.y !== y || G.r !== r || G.P !== P) watch.late++;
    else {
      render(f, ctx, ctx.canvas.width / w);
      const rg = f.regions.globe;
      if (rg) {
        ctx.save(); ctx.globalAlpha = alpha * (1 - k);
        ctx.drawImage(gl.canvas, rg.sx, rg.sy, rg.cw, rg.ch, rg.px / rg.s, rg.py / rg.s, rg.cw / rg.s, rg.ch / rg.s);
        ctx.restore();
      }
      done = true;
    }
  }
  if (!done || k > 0) cpuGlobe(ctx, x, y, r, x0, y0, x1, y1, P, sun, alpha * (done ? k : 1), t);
}

// The global map: the 8192 one where the frame would magnify the 4096 one and the device can hold
// it, faded in from 10 to 16 of its own pixels a degree (it has no mipmaps).
function globalMaps(pixelsPerDegree) {
  const lo = tex(EARTH);
  const canHi = BIG_OK && gl.maxSize >= 8192;
  hiSoon = canHi && pixelsPerDegree > 10;
  const hi = hiSoon ? tex(EARTH_HI, 5) : null;
  return { lo, hi, hiMix: hi ? glLevel(EARTH_HI) * smooth(10, 16, pixelsPerDegree) : 0 };
}
// The tone curve: from space the lights glow (gamma near 1); closer in, the curve steepens so the
// saturated core of New York keeps its edges, the rivers, the Sound and the roads out of it.
// From space a pixel averages many small towns, so the curve lifts the faint ones there.
// Over the city itself (a few points a kilometer) the whole frame is inside New York's saturated
// core, so the curve brings it down to a glow the streets and buildings show through.
const tone = pixelsPerKm => {
  const x = Math.log(Math.max(1e-6, pixelsPerKm)), k = smooth(Math.log(.02), Math.log(.6), x), c = smooth(Math.log(.3), Math.log(12), x);
  return { gain: (3 - 1.9 * k) * (1 - .72 * c), gamma: .85 + 1.15 * k + .4 * c, warm: c };
};

// Below about 200 km the satellite's saturated glow gives way to the near look: far is the share of
// the satellite's own glow (all of it above 400 km, none under 80 km); base the gain of the dim glow
// that stays on the land between the streets (.125 at 200 km, .04 at 25 km, .015 at 3 km); roads the
// streets' gain, coming in from 350 km, which grows with the meters a pixel spans (a pixel holds
// more dark ground between lit streets the farther it is, as an exposure would); inner the share of
// the 16 m street map (under 40 km); grid the share of the city's own Manhattan grid (under 7 km).
const GRID_TURN = 29 * RAD;
function looks(W, mpp) {
  return {
    far: 1 - below(W, 8e4, 4e5),
    base: .015 + .11 * Math.pow(clamp(Math.log(W / 3e3) / Math.log(2e5 / 3e3)), 1.6),
    roads: below(W, 1e5, 3.5e5) * clamp(1.1 * Math.pow(mpp / 8, .5), 1.1, 4.5),
    inner: below(W, 4e4, 7e4),
    grid: below(W, 7e3, 1.4e4),
    on: below(W, 1e5, 3.5e5),
  };
}

// The frame's render: every planned layer into its own band of the canvas, one after another, and
// nothing after. Each band has two pixels of margin drawn beyond the frame's edge, so a copy that
// is smoothed as it is scaled up never takes in the band next to it.
const MARGIN = 2;
function render(f, ctx, dpr) {
  if (f.rendered) return;
  f.rendered = true;
  const g = gl.g;
  const u0 = clock();
  if (upkeep(lastW)) f.upload += clock() - u0;
  let s = Math.min(RESOLUTION * scale(), dpr || 1);
  const bands = [], G = f.ground, B = f.globe;
  if (G) {
    G.rendered = true;
    const vmax = Math.max(G.under ? G.under[0] : 0, G.over ? G.over[0] : 0);
    if (vmax >= .005 && vmax * G.dark >= .002) bands.push({ key: 'veil', pass: 0, veil: 1, lit: 0, towers: 0 });
    const earth = glLevel(EARTH);
    for (const [key, layer, towers] of [['lights0', G.under, 0], ['lights1', G.over, 1]]) {
      if (layer && layer[1] >= .005 && layer[1] * G.show * earth >= .002) bands.push({ key, pass: 1, veil: 0, lit: layer[1], towers });
    }
  }
  // The globe last: its program and maps replace the chart's.
  if (B) { B.rendered = true; bands.push({ key: 'globe' }); }
  if (!bands.length) return;
  // Lay the bands out; if the browser gives a smaller canvas than asked for, at a lower scale.
  let Wd = 0, H = 0;
  for (let attempt = 0; attempt < 3; attempt++) {
    Wd = H = 0;
    for (const b of bands) {
      if (b.key === 'globe') { b.px = Math.floor(B.box[0] * s); b.py = Math.floor(B.box[1] * s); b.cw = Math.max(1, Math.ceil(B.box[2] * s) - b.px); b.ch = Math.max(1, Math.ceil(B.box[3] * s) - b.py); }
      else { b.cw = Math.max(1, Math.round(G.w * s)); b.ch = Math.max(1, Math.round(G.h * s)); }
      b.s = s; b.rw = b.cw + 2 * MARGIN; b.rh = b.ch + 2 * MARGIN; b.oy = H; b.sx = MARGIN; b.sy = H + MARGIN;
      H += b.rh; Wd = Math.max(Wd, b.rw);
    }
    if (gl.canvas.width !== Wd || gl.canvas.height !== H) { gl.canvas.width = Wd; gl.canvas.height = H; }
    if (g.drawingBufferWidth >= Wd && g.drawingBufferHeight >= H) break;
    s *= Math.min(g.drawingBufferWidth / Wd, g.drawingBufferHeight / H) * .98;
  }
  if (SLOW) { const t = clock(); while (clock() - t < SLOW) { /* ?slowlights: the watchdog's test */ } }
  g.viewport(0, 0, Wd, H); g.clear(g.COLOR_BUFFER_BIT);
  const ground = G ? groundSetup(G, ctx, s) : null;
  for (const b of bands) {
    g.viewport(0, H - b.oy - b.rh, b.rw, b.rh);
    if (b.key === 'globe') drawGlobe(B, b, H); else drawGround(G, ground, b);
    f.regions[b.key] = b;
  }
  watch.renders++;
}
function drawGlobe(B, b, H) {
  const g = gl.g, s = b.s, { lo, hi, hiMix } = globalMaps(B.ppd);
  const { p, u, corner } = gl.globe; g.useProgram(p);
  g.uniformMatrix3fv(u.M, false, new Float32Array(B.P.flat()));
  g.uniform3fv(u.sun, B.sun); g.uniform3f(u.disc, B.x, B.y, B.r);
  // gl_FragCoord counts device pixels from the canvas's bottom left; the band's inside starts at
  // the frame's point (px, py) / s.
  g.uniform3f(u.box, (b.px - MARGIN) / s, (H - b.oy - MARGIN + b.py) / s, 1 / s);
  bind(0, u.lo, lo); bind(1, u.hi, hi); g.uniform1f(u.hiMix, hiMix);
  g.uniform1f(u.lit, glLevel(EARTH)); g.uniform1f(u.veil, .86); g.uniform1f(u.low, .22);
  g.uniform1f(u.gain, B.t.gain); g.uniform1f(u.gamma, B.t.gamma); g.uniform1f(u.warm, B.t.warm);
  g.bindBuffer(g.ARRAY_BUFFER, gl.quad); g.enableVertexAttribArray(corner); g.vertexAttribPointer(corner, 2, g.FLOAT, false, 0, 0);
  g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
}
function bind(unit, uniform, t) { const g = gl.g; g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(g.TEXTURE_2D, t || gl.blank); g.uniform1i(uniform, unit); }
// What the chart's bands share: the maps, bound once a frame, and the looks.
function groundSetup(G, ctx, s) {
  const { w, h, W, cam } = G, pxPerKm = 1000 * w / W;
  // The sharper maps take over once their pixels are at least about one screen point.
  const dpr = Math.min(2, ctx.canvas.width / w || 1), k1 = smooth(.35, .8, .927 * pxPerKm * dpr), k5 = smooth(.35, .8, .46 * pxPerKm * dpr);
  const { lo, hi, hiMix } = globalMaps(pxPerKm * 111 * dpr);
  const n1 = k1 > 0 ? tex(NY1.name) : null, n5 = k5 > 0 ? tex(NY5.name) : null;
  const onLand = below(W, 2.5e4, 9e4), land = onLand > 0 ? tex('land', 3) : null;
  // Below 400 km, the streets (see looks()), as far as the watchdog keeps them.
  // The streets' gain (looks) is set by the meters a point spans at the canvas's full resolution
  // (one and a half device pixels a point, as the look was tuned), so a coarser canvas, on an old
  // phone or from the watchdog, only softens them and does not brighten them.
  const mpp = W / (w * s), k = looks(W, W / (w * Math.min(LOW ? 1 : 1.5, dprOf(ctx, w)))), near = W < 4e5, streets = watch.streets, fine = watch.fine;
  const m64 = near && streets > 0 ? tex(S64.name) : null, area = near && streets > 0 ? tex(AREA.name) : null;
  const m16 = W < 8e4 && !LOW && fine > 0 && streets > 0 ? tex(S16.name) : null;
  const towers = !!(G.over && G.over[1] >= .005);
  const grid = near && streets > 0 && (k.grid > 0 || towers) ? tex('grid', 4) : null, gridIn = grid ? glLevel('grid') : 0;
  const on = m64 && area ? Math.min(glLevel(S64.name), glLevel(AREA.name)) * streets : 0;
  for (const n of [EARTH, EARTH_HI, NY1.name, NY5.name, S16.name, S64.name, AREA.name, 'land', 'grid']) if (gl.textures[n]) lastDrawn[n] = clock();
  const t = tone(pxPerKm), eye = G.eye, far = G.far;
  const g = gl.g, { p, u, corner } = gl.ground; g.useProgram(p);
  const V = cam.V;
  g.uniformMatrix3fv(u.V, false, new Float32Array([V[0][0], V[1][0], V[2][0], V[0][1], V[1][1], V[2][1], V[0][2], V[1][2], V[2][2]]));
  g.uniform3f(u.T, cam.Te, cam.Tn, cam.Tz);
  g.uniform1f(u.depth, cam.d); g.uniform1f(u.near, cam.near);
  g.uniform4f(u.geo, HERE.lon, HERE.lat, 1 / M_LON, 1 / M_LAT); g.uniform3fv(u.sun, G.sun);
  // A phone with only the 8 texture units WebGL promises reads the global map once.
  const few = gl.units < 9;
  bind(0, u.globe, lo); if (few) g.uniform1i(u.globeHi, 0); else bind(8, u.globeHi, hi);
  bind(1, u.grid, grid); bind(2, u.ny1, n1); bind(3, u.ny5, n5); bind(4, u.land, land);
  bind(5, u.s16, m16); bind(6, u.s64, m64); bind(7, u.area, area);
  g.uniform4f(u.landBox, BM.WEST, BM.NORTH, 1 / BM.WIDTH, 1 / BM.HEIGHT); g.uniform1f(u.onLand, land ? onLand * glLevel('land') : 0);
  g.uniform4f(u.use, k1 * glLevel(NY1.name), k5 * glLevel(NY5.name), m16 ? k.inner * glLevel(S16.name) * fine : 0, 1); g.uniform1f(u.hiMix, few ? 0 : hiMix);
  // As the watchdog takes the street maps away, the look eases to the processor's (cpuGround).
  g.uniform4f(u.look, 1 - (1 - k.far) * Math.min(1, on + 1 - streets), k.base, k.roads * on, grid ? k.grid * gridIn : 0);
  g.uniform1f(u.plain, (1 - k.far) * k.base * 1.6 * (1 - streets));
  const gb = gl.gridBox || [0, 0, 1, 1]; g.uniform4f(u.gridBox, gb[0], gb[1], gb[2], gb[3]);
  const turn = streetGrid ? streetGrid.angle : GRID_TURN; g.uniform2f(u.turn, Math.cos(turn), Math.sin(turn)); g.uniform1f(u.mpp, mpp);
  g.uniform1f(u.far, far); g.uniform2f(u.eye, eye[0], eye[1]);
  g.uniform1f(u.gain, t.gain); g.uniform1f(u.gamma, t.gamma); g.uniform1f(u.warm, t.warm);
  g.bindBuffer(g.ARRAY_BUFFER, gl.plane); g.enableVertexAttribArray(corner); g.vertexAttribPointer(corner, 2, g.FLOAT, false, 0, 0);
  return { towersOn: grid ? k.on * gridIn * streets : 0, earth: glLevel(EARTH) };
}
function drawGround(G, S, b) {
  const g = gl.g, u = gl.ground.u, { w, h, cam } = G;
  // The band's margin widens the lens's field by the same pixels on each side.
  g.uniform2f(u.lens, 2 * cam.F / (w * (1 + 2 * MARGIN / b.cw)), 2 * cam.F / (h * (1 + 2 * MARGIN / b.ch)));
  g.uniform1f(u.pass, b.pass); g.uniform1f(u.veil, b.veil); g.uniform1f(u.lit, b.lit * S.earth);
  g.uniform1f(u.towers, b.towers * S.towersOn);
  g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
}

// ---- Without WebGL: the same arithmetic on a small canvas, smoothed up to size.
const SHADE = [3, 5, 9];
const lums = {};
// A map's brightness as bytes, at most `most` pixels wide; made only when the processor draws.
function lum(name, most) {
  if (lums[name]) return lums[name];
  const e = want(name);
  if (!e) return null;
  if (!e.img) { delete images[name]; want(name); return null; }
  const cw = Math.min(most, e.img.width), ch = Math.round(e.img.height * cw / e.img.width), c = document.createElement('canvas');
  c.width = cw; c.height = ch; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(e.img, 0, 0, cw, ch);
  const rgba = g.getImageData(0, 0, cw, ch).data, data = new Uint8Array(cw * ch);
  for (let i = 0; i < data.length; i++) data[i] = rgba[i * 4];
  c.width = c.height = 0;
  // The card has its own copy: the decoded picture can go (it is fetched again if the card is lost).
  if (gl && gl.textures[name]) { e.img.onload = e.img.onerror = null; e.img = null; }
  return lums[name] = { data, w: cw, h: ch, at: clock() };
}
const cpuLevel = name => lums[name] ? fade(lums[name].at) : 0;
const sample = (m, u, v) => { if (!m || u < 0 || u >= 1 || v < 0 || v >= 1) return 0; return m.data[Math.floor(v * m.h) * m.w + Math.floor(u * m.w)] / 255; };
function glowRGB(v, t) {
  const L = t.gain * Math.pow(Math.max(v, 0), t.gamma), k = smooth(.3, 1, v) * smooth(.15, .9, L) * (1 - .65 * t.warm), m = Math.min(L, 1);
  return [m, (.46 + .38 * k) * m, (.12 + .48 * k) * m];
}
let scratch = null;
function paint(cw, ch, fill) {
  scratch ??= document.createElement('canvas');
  if (scratch.width !== cw || scratch.height !== ch) { scratch.width = cw; scratch.height = ch; }
  const g = scratch.getContext('2d'), img = g.createImageData(cw, ch); fill(img.data); g.putImageData(img, 0, 0);
  return scratch;
}
function cpuGlobe(ctx, x, y, r, x0, y0, x1, y1, P, sun, alpha, t) {
  if (alpha < .005) return;
  const map = lum(EARTH, 1024), lit = map ? cpuLevel(EARTH) : 0;
  const step = Math.max(2, Math.max(x1 - x0, y1 - y0) / 140), cw = Math.ceil((x1 - x0) / step), ch = Math.ceil((y1 - y0) / step);
  const c = paint(cw, ch, d => {
    for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
      const px = (x0 + (i + .5) * step - x) / r, py = (y0 + (j + .5) * step - y) / r, rr = px * px + py * py;
      if (rr >= 1) continue;
      const pz = -Math.sqrt(1 - rr), ex = P[0][0] * px + P[1][0] * py + P[2][0] * pz, ey = P[0][1] * px + P[1][1] * py + P[2][1] * pz, ez = P[0][2] * px + P[1][2] * py + P[2][2] * pz;
      const s = ex * sun[0] + ey * sun[1] + ez * sun[2], dark = darkness(s), a = .86 * dark + .22 * (1 - dark) * (1 - smooth(TWI.dayLo, TWI.dayHi, s));
      const L = lit ? glowRGB(sample(map, Math.atan2(ey, ex) / (2 * Math.PI) + .5, .5 - Math.asin(clamp(ez, -1, 1)) / Math.PI), t) : [0, 0, 0], show = lightsShow(s) * lit, k = (j * cw + i) * 4;
      for (let q = 0; q < 3; q++) d[k + q] = 255 * Math.min(a * .96, SHADE[q] / 255 * a + L[q] * show) / Math.max(a, 1e-3);
      d[k + 3] = 255 * a;
    }
  });
  ctx.save(); ctx.globalAlpha = alpha; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  ctx.imageSmoothingEnabled = true; ctx.drawImage(c, 0, 0, cw, ch, x0, y0, cw * step, ch * step); ctx.restore();
}
// Without WebGL the streets are left out; below 200 km the satellite is dimmed as on the GPU.
function cpuGround(ctx, w, h, cam, sun, veil, lit, t, eye, far, look) {
  if (veil < .005 && lit < .005) return;
  const map = lum(EARTH, 1024), ny = lum(NY1.name, 960), on = map ? cpuLevel(EARTH) : 0;
  const step = Math.max(3, w / 130), cw = Math.ceil(w / step), ch = Math.ceil(h / step), V = cam.V, cx = w / 2, cy = h / 2;
  const camQ = [-cam.d * V[2][0], -cam.d * V[2][1], -cam.d * V[2][2]];
  const veils = new Float32Array(cw * ch), glows = new Float32Array(cw * ch * 3);
  for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
    const rx = (i + .5) * step - cx, ry = (j + .5) * step - cy, rz = cam.F;
    const dx = V[0][0] * rx + V[1][0] * ry + V[2][0] * rz, dy = V[0][1] * rx + V[1][1] * ry + V[2][1] * rz, dq = V[0][2] * rx + V[1][2] * ry + V[2][2] * rz;
    if (dq <= 1e-9) continue;                                     // looks at the sky
    const k = (cam.Tz - camQ[2]) / dq, e = cam.Te + camQ[0] + dx * k, n = cam.Tn - (camQ[1] + dy * k);
    const lon = HERE.lon + e / M_LON, lat = HERE.lat + n / M_LAT, cl = Math.cos(lat * RAD);
    const s = cl * Math.cos(lon * RAD) * sun[0] + cl * Math.sin(lon * RAD) * sun[1] + Math.sin(lat * RAD) * sun[2], at = j * cw + i;
    veils[at] = veil * darkness(s);
    if (lit * on < .005) continue;
    const u1 = (lon + 82) / 16, v1 = (47 - lat) / 12, inNY = ny && u1 > .02 && u1 < .98 && v1 > .02 && v1 < .98;
    const v = inNY ? sample(ny, u1, v1) : sample(map, (lon + 180) / 360, (90 - lat) / 180);
    const haze = 1 - smooth(.7, 1, Math.hypot(e - eye[0], n - eye[1]) / far), L = glowRGB(v, t), f = lightsShow(s) * lit * on * haze;
    const b = (1 - look.far) * look.base * 1.6 * Math.pow(v, 1.6);
    glows[at * 3] = (L[0] * look.far + b) * f; glows[at * 3 + 1] = (L[1] * look.far + .47 * b) * f; glows[at * 3 + 2] = (L[2] * look.far + .14 * b) * f;
  }
  ctx.save(); ctx.imageSmoothingEnabled = true;
  if (veil >= .005) { const c = paint(cw, ch, d => { for (let i = 0; i < veils.length; i++) { d.set(SHADE, i * 4); d[i * 4 + 3] = 255 * veils[i]; } }); ctx.drawImage(c, 0, 0, cw, ch, 0, 0, cw * step, ch * step); }
  if (lit * on >= .005) {
    const c = paint(cw, ch, d => { for (let i = 0; i < veils.length; i++) { for (let q = 0; q < 3; q++) d[i * 4 + q] = 255 * Math.min(1, glows[i * 3 + q]); d[i * 4 + 3] = 255; } });
    ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(c, 0, 0, cw, ch, 0, 0, cw * step, ch * step);
  }
  ctx.restore();
}
// For the browser tests and the watchdog's: the lights' state.
globalThis.__lightsDebug = () => ({ failed, losses, gl: !!gl, lost: gl?.lost, textures: Object.keys(gl?.textures || {}), at: gl?.at, uploads: [...uploads], images: Object.fromEntries(Object.entries(images).map(([k, e]) => [k, e.state + (e.img ? '+img' : '')])), canvas: gl && [gl.canvas.width, gl.canvas.height], lastW });
