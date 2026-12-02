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
// sit on the same metres east and north of Times Square as the state and borough outlines. Without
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
import { now, sunDirection } from './sun.js';
import { boroughMapImage, BOROUGH_MAP_EXTENT as BM } from './boroughs.js';

// Where each image comes from. The single-file phone build sets globalThis.SCALE_ASSETS, e.g.
// { 'earth-lights-4096': 'data:image/webp;base64,...' }, before the page's scripts run.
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
// The chart's ground: metres east and north of Times Square (tools/scale_boundaries.py).
const HERE = { lat: 40.758, lon: -73.9855 }, M_LAT = 111200, M_LON = 111320 * Math.cos(HERE.lat * Math.PI / 180);
// The street maps (data/street-lights/street-lights.json): squares centered on Times Square, half
// their width in metres. The 64 m map holds its values doubled (MID_GAIN); the land map is red for
// land and green where the roads are known.
const S16 = { name: 'ny-streets-16m', half: 16384 }, S64 = { name: 'ny-streets-64m', half: 65536, gain: 2 }, AREA = { name: 'ny-land-500m', half: 262144 };
const STREET_MAPS = [S16.name, S64.name, AREA.name];

const RAD = Math.PI / 180;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const smooth = (a, b, x) => ease((x - a) / (b - a));
const below = (W, a, b) => 1 - ease(Math.log(W / a) / Math.log(b / a));
// Old or small phones (the same test as the walker's QUALITY, dog-walker.js) draw at one pixel per
// point and never decode the 8192 map (128 MB while it decodes). Safari does not report memory, so
// a touch screen that does not say it has 4 GB or more keeps to the 4096 map too.
// Diagnostic switch: ?off=lights leaves the night lights out (to find a freeze on a phone).
const OFF = typeof location !== 'undefined' ? new Set((new URLSearchParams(location.search).get('off') || '').split(',')) : new Set();
const NAV = typeof navigator !== 'undefined' ? navigator : {};
const LOW = (NAV.deviceMemory ?? 4) < 3 || (NAV.hardwareConcurrency ?? 4) < 4;
const COARSE = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const BIG_OK = !LOW && (NAV.deviceMemory !== undefined ? NAV.deviceMemory >= 4 : !COARSE);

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

// ---- Images: fetched lazily, decoded once, faded in over 0.7 s so nothing pops when one arrives.
const images = {};
let wake = () => {};
export function onLightsReady(fn) { wake = fn; }
function want(name) {
  let e = images[name];
  if (e) return e.state === 'ready' ? e : null;
  e = images[name] = { state: 'loading', img: null, at: 0 };
  const img = new Image(); img.decoding = 'async';
  img.onload = () => { e.state = 'ready'; e.img = img; e.at = performance.now(); wake(); };
  img.onerror = () => { e.state = 'failed'; };
  img.src = assetURL(name);
  return null;
}
const level = name => { const e = images[name]; return e && e.state === 'ready' ? ease((performance.now() - e.at) / 700) : 0; };
/** Ask for the small maps once the page has started (they are under 400 kB each). */
export function prefetchLights() { for (const n of ['earth-lights-4096', 'ny-lights-1km', 'ny-lights-500m']) want(n); }
/** True while a map is fading in, so the frame keeps drawing. */
export function lightsBusy() { const t = performance.now(); return Object.values(images).some(e => e.state === 'ready' && t - e.at < 750); }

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
  vec2 uv = vec2(atan(e.y, e.x) * .15915494 + .5, .5 - asin(clamp(e.z, -1., 1.)) * .31830989);
  float v = mix(texture2D(lo, uv).r, texture2D(hi, uv).r, hiMix);
  // The day side keeps the chart's own colors, a little dimmer where the Sun is low.
  float dark = darkness(s), a = veil * dark + low * (1. - dark) * (1. - smoothstep(${TWI.dayLo.toFixed(5)}, ${TWI.dayHi.toFixed(5)}, s));
  vec3 c = vec3(.012, .02, .035) * a + min(glow(v) * shows(s) * lit, vec3(a * .96));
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
uniform float hiMix, pass, veil, lit, far, onLand, mpp, towers;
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
float sharp(vec2 u, vec2 size, float jsWeight) {
${derivatives ? '  vec2 f = fwidth(u) * size; return jsWeight * (1. - smoothstep(1.3, 2.6, max(f.x, f.y)));' : '  return jsWeight;'}
}
// The share of a pixel px metres wide covered by lines hw metres either side of every multiple of gap,
// x metres along; once a pixel spans the gap, the lines' average share.
float lines(float x, float gap, float hw, float px) {
  float d = abs(fract(x / gap + .5) - .5) * gap, h = .5 * px;
  float a = clamp((min(d + h, hw) - max(d - h, -hw)) / px, 0., 1.) + clamp((min(gap - d + h, hw) - max(gap - d - h, -hw)) / px, 0., 1.);
  return mix(min(a, 1.), 2. * hw / gap, smoothstep(.3 * gap, gap, px));
}
void main() {
  float lon = geo.x + en.x * geo.z, lat = geo.y + en.y * geo.w;
  float cl = cos(lat * ${RAD}), s = dot(vec3(cl * cos(lon * ${RAD}), cl * sin(lon * ${RAD}), sin(lat * ${RAD})), sun);
  if (pass < .5) { float a = veil * darkness(s); gl_FragColor = vec4(vec3(.01, .016, .03) * a, a); return; }
  float night = shows(s) * lit;
  if (night < .002) { gl_FragColor = vec4(0.); return; }
  vec2 ug = vec2((lon + 180.) / 360., (90. - lat) / 180.);
  float v = mix(texture2D(globe, ug).r, texture2D(globeHi, ug).r, hiMix);
  vec2 u1 = vec2((lon + 82.) / 16., (47. - lat) / 12.), u5 = vec2((lon + 80.) / 12., (45. - lat) / 8.);
  v = mix(v, soft(ny1, clamp(u1, 0., 1.), vec2(1920., 1440.)), inside(u1) * sharp(u1, vec2(1920., 1440.), use.x));
  v = mix(v, soft(ny5, clamp(u5, 0., 1.), vec2(2880., 1920.)), inside(u5) * sharp(u5, vec2(2880., 1920.), use.y));
  float haze = 1. - smoothstep(.7, 1., distance(en, eye) / far);
  // Close in, the glow the sensor spread over the rivers and the harbor is kept to the land.
  vec2 ul = vec2((en.x - landBox.x) * landBox.z, (landBox.y - en.y) * landBox.w);
  vec2 edge = smoothstep(0., .12, ul) * smoothstep(0., .12, 1. - ul);
  float shore = mix(1., smoothstep(.12, .55, texture2D(land, clamp(ul, 0., 1.)).r), onLand * edge.x * edge.y);
  vec3 c = glow(v) * look.x * shore;
  if (look.x < .999 || look.z > 0.) {
    // Below 200 km: a dim glow on the land where there are roads, and the streets as the light.
    vec2 ua = vec2(en.x / ${(2 * AREA.half).toFixed(1)} + .5, .5 - en.y / ${(2 * AREA.half).toFixed(1)});
    vec2 u64 = vec2(en.x / ${(2 * S64.half).toFixed(1)} + .5, .5 - en.y / ${(2 * S64.half).toFixed(1)});
    vec2 u16 = vec2(en.x / ${(2 * S16.half).toFixed(1)} + .5, .5 - en.y / ${(2 * S16.half).toFixed(1)});
    vec3 A = texture2D(area, ua).rgb;
    float known = A.g * within(u64, .12) * use.w, k16 = within(u16, .06) * use.z;
    float dense = texture2D(s64, u64, 2.5).r * ${(1 / S64.gain).toFixed(3)};
    float ground = mix(A.r, smoothstep(.008, .09, dense), known) * shore;
    float r = mix(texture2D(s64, u64).r * ${(1 / S64.gain).toFixed(3)}, texture2D(s16, u16).r, k16);
    float halo = mix(texture2D(s64, u64, 1.5).r * ${(1 / S64.gain).toFixed(3)}, texture2D(s16, u16, 2.).r, k16);
    // Manhattan: the city's grid, 29 degrees from north, avenues 280 m apart, streets 80 m.
    vec2 g = vec2(en.x * turn.x - en.y * turn.y, en.x * turn.y + en.y * turn.x);
    vec2 ug2 = (g - gridBox.xy) * gridBox.zw;
    float island = texture2D(grid, clamp(ug2, 0., 1.)).r * within(ug2, .01), gm = island * look.w;
    if (gm > .002) {
${derivatives ? '      float px = max(max(fwidth(g.x), fwidth(g.y)), .5);' : '      float px = mpp;'}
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

let gl = null, failed = false, used = false;
function make() {
  const canvas = document.createElement('canvas');
  const g = canvas.getContext('webgl', { alpha: true, antialias: false, depth: false, stencil: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'low-power' });
  if (!g) return null;
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); failed = true; gl = null; canvas.width = canvas.height = 0; for (const k in images) if (images[k].state === 'ready' && !images[k].img) delete images[k]; });
  const hp = g.getShaderPrecisionFormat(g.FRAGMENT_SHADER, g.HIGH_FLOAT), precision = hp && hp.precision > 0 ? 'highp' : 'mediump';
  const derivatives = !!g.getExtension('OES_standard_derivatives');
  const compile = (kind, source) => { const s = g.createShader(kind); g.shaderSource(s, source); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw Error('Night lights shader: ' + g.getShaderInfoLog(s)); return s; };
  const program = (vs, fs, names) => {
    const p = g.createProgram(); g.attachShader(p, compile(g.VERTEX_SHADER, vs)); g.attachShader(p, compile(g.FRAGMENT_SHADER, fs)); g.linkProgram(p);
    if (!g.getProgramParameter(p, g.LINK_STATUS)) throw Error('Night lights program did not link');
    return { p, corner: g.getAttribLocation(p, 'corner'), u: Object.fromEntries(names.map(n => [n, g.getUniformLocation(p, n)])) };
  };
  const globe = program(QUAD_VS, globeFS(precision), ['M', 'sun', 'disc', 'box', 'lo', 'hi', 'hiMix', 'lit', 'veil', 'low', 'gain', 'gamma', 'warm']);
  const ground = program(GROUND_VS, groundFS(precision, derivatives), ['V', 'T', 'lens', 'depth', 'near', 'geo', 'sun', 'globe', 'globeHi', 'ny1', 'ny5', 'use', 'hiMix', 'pass', 'veil', 'lit', 'far', 'eye', 'gain', 'gamma', 'warm', 'land', 'landBox', 'onLand', 's16', 's64', 'area', 'grid', 'look', 'gridBox', 'mpp', 'turn', 'towers']);
  const quad = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, quad); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW);
  const R = 9e6, plane = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, plane); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-R, -R, R, -R, -R, R, R, R]), g.STATIC_DRAW);
  // A black one-pixel map stands in for any map not yet loaded.
  const blank = g.createTexture(); g.bindTexture(g.TEXTURE_2D, blank); g.texImage2D(g.TEXTURE_2D, 0, g.LUMINANCE, 1, 1, 0, g.LUMINANCE, g.UNSIGNED_BYTE, new Uint8Array([0]));
  g.disable(g.DEPTH_TEST); g.disable(g.BLEND); g.clearColor(0, 0, 0, 0);
  return { canvas, g, globe, ground, quad, plane, blank, textures: {}, maxSize: g.getParameter(g.MAX_TEXTURE_SIZE), units: g.getParameter(g.MAX_TEXTURE_IMAGE_UNITS) };
}
function texture(name, rgb = false) {
  if (gl.textures[name]) return gl.textures[name];
  const e = want(name); if (!e || !e.img) return null;
  const g = gl.g, t = g.createTexture(), img = e.img, pot = !(img.width & (img.width - 1)) && !(img.height & (img.height - 1)), f = rgb ? g.RGB : g.LUMINANCE;
  g.bindTexture(g.TEXTURE_2D, t);
  g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  g.texImage2D(g.TEXTURE_2D, 0, f, f, g.UNSIGNED_BYTE, img);
  g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR);
  if (pot) { g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, name.startsWith('earth') ? g.REPEAT : g.CLAMP_TO_EDGE); }
  else { g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); }
  g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
  // The decoded picture is no longer needed once the card holds it.
  img.onload = img.onerror = null; e.img = null;
  return gl.textures[name] = t;
}
// The land under the borough map: its alpha, 1024 pixels across (about 50 m each).
function landTexture() {
  if (gl.textures.land) return gl.textures.land;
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
  return gl.textures.land = t;
}
function bind(unit, uniform, t) { const g = gl.g; g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(g.TEXTURE_2D, t || gl.blank); g.uniform1i(uniform, unit); }
function ready() {
  if (failed) return false;
  if (gl) return !gl.g.isContextLost() || (failed = true, gl = null, false);
  try { gl = make(); } catch { gl = null; }
  if (!gl) failed = true;
  return !!gl;
}
// The drawing canvas covers the frame at no more than 1.5 device pixels a point (1 on old phones).
function size(ctx, w, h) {
  const s = (OFF.has('half') ? .5 : 1) * Math.min(LOW ? 1 : 1.5, ctx.canvas.width / w || 1), cw = Math.max(1, Math.round(w * s)), ch = Math.max(1, Math.round(h * s));
  if (gl.canvas.width !== cw || gl.canvas.height !== ch) { gl.canvas.width = cw; gl.canvas.height = ch; }
  return s;
}
/** Give the drawing canvas's memory back when a frame drew no lights (Safari counts it). */
export function endLightsFrame() {
  if (!used && gl && gl.canvas.width > 1) { gl.canvas.width = gl.canvas.height = 1; }
  used = false; releaseStreets();
}

// Manhattan's grid as city.js lays it out: the island (less Central Park) as a mask in the grid's
// own axes, u across the avenues and v up them, about 30 m a pixel.
let streetGrid = null;
/** city.js: { rings: [Float64Array of east, north, ...], angle (radians from north), park: [u0, v0, u1, v1] }. */
export function setStreetGrid(grid) { streetGrid = grid; }
function gridTexture() {
  if (gl.textures.grid) return gl.textures.grid;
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
  return gl.textures.grid = t;
}
// The street maps are drawn only while the frame is under 400 km (the 16 m one under 80 km, and never
// on old phones), fetched from 2,000 km (400 km), and given back after 8 s unused: about 17 MB of the graphics memory with
// their mipmaps, 11 MB without the 16 m map.
const lastUse = {};
function streetMap(name, wanted, rgb = false) {
  if (!wanted) return null;
  lastUse[name] = performance.now();
  return texture(name, rgb);
}
function releaseStreets() {
  if (!gl) return;
  const t = performance.now();
  for (const name of STREET_MAPS) if (gl.textures[name] && t - (lastUse[name] || 0) > 8000) {
    gl.g.deleteTexture(gl.textures[name]); delete gl.textures[name]; delete images[name];
  }
}

// The global map: the 8192 one where the frame would magnify the 4096 one and the device can hold it.
function globalMaps(pixelsPerDegree) {
  const lo = texture('earth-lights-4096');
  let hi = null, hiMix = 0;
  const wantHi = BIG_OK && gl.maxSize >= 8192 && pixelsPerDegree > 16;
  if (wantHi || gl.textures['earth-lights-8192']) { hi = texture('earth-lights-8192'); hiMix = hi ? level('earth-lights-8192') : 0; }
  if (!wantHi && hi && pixelsPerDegree < 8) { gl.g.deleteTexture(hi); delete gl.textures['earth-lights-8192']; delete images['earth-lights-8192']; hi = null; hiMix = 0; }
  return { lo, hi, hiMix };
}
// The tone curve: from space the lights glow (gamma near 1); closer in, the curve steepens so the
// saturated core of New York keeps its edges, the rivers, the Sound and the roads out of it.
// From space a pixel averages many small towns, so the curve lifts the faint ones there.
// Over the city itself (a few points a kilometre) the whole frame is inside New York's saturated
// core, so the curve brings it down to a glow the streets and buildings show through.
const tone = pixelsPerKm => {
  const x = Math.log(Math.max(1e-6, pixelsPerKm)), k = smooth(Math.log(.02), Math.log(.6), x), c = smooth(Math.log(.3), Math.log(12), x);
  return { gain: (3 - 1.9 * k) * (1 - .72 * c), gamma: .85 + 1.15 * k + .4 * c, warm: c };
};

/**
 * The night side of the globe and its lights, over a disc already painted at x, y with radius r.
 * P turns the Earth's axes (as sun.js's earthVector) into the frame's (right, down, away).
 */
export function drawNightSide(ctx, w, h, x, y, r, P, alpha = 1) {
  if (OFF.has('lights') || OFF.has('globe')) return;
  if (alpha < .01 || r < 3) return;
  const sun = sunDirection(now());
  const x0 = Math.max(0, Math.floor(x - r - 1)), y0 = Math.max(0, Math.floor(y - r - 1)), x1 = Math.min(w, Math.ceil(x + r + 1)), y1 = Math.min(h, Math.ceil(y + r + 1));
  if (x1 <= x0 || y1 <= y0) return;
  const ppd = r * Math.PI / 180 * Math.min(2, ctx.canvas.width / w || 1), t = tone(r / 6378);
  if (ready()) {
    try {
      used = true;
      const g = gl.g, s = size(ctx, w, h), { lo, hi, hiMix } = globalMaps(ppd);
      const px = Math.floor(x0 * s), py = Math.floor(y0 * s), pw = Math.ceil(x1 * s) - px, ph = Math.ceil(y1 * s) - py;
      g.viewport(px, gl.canvas.height - py - ph, pw, ph);
      g.enable(g.SCISSOR_TEST); g.scissor(px, gl.canvas.height - py - ph, pw, ph); g.clear(g.COLOR_BUFFER_BIT); g.disable(g.SCISSOR_TEST);
      const { p, u, corner } = gl.globe; g.useProgram(p);
      g.uniformMatrix3fv(u.M, false, new Float32Array(P.flat()));
      g.uniform3fv(u.sun, sun); g.uniform3f(u.disc, x, y, r);
      // gl_FragCoord counts device pixels from the drawing canvas's bottom left (not the viewport's).
      g.uniform3f(u.box, 0, gl.canvas.height / s, 1 / s);
      bind(0, u.lo, lo); bind(1, u.hi, hi); g.uniform1f(u.hiMix, hiMix);
      g.uniform1f(u.lit, level('earth-lights-4096')); g.uniform1f(u.veil, .86); g.uniform1f(u.low, .22);
      g.uniform1f(u.gain, t.gain); g.uniform1f(u.gamma, t.gamma); g.uniform1f(u.warm, t.warm);
      g.bindBuffer(g.ARRAY_BUFFER, gl.quad); g.enableVertexAttribArray(corner); g.vertexAttribPointer(corner, 2, g.FLOAT, false, 0, 0);
      g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
      ctx.save(); ctx.globalAlpha = alpha;
      ctx.drawImage(gl.canvas, px, py, pw, ph, px / s, py / s, pw / s, ph / s);
      ctx.restore();
      return;
    } catch { failed = true; gl = null; }
  }
  cpuGlobe(ctx, x, y, r, x0, y0, x1, y1, P, sun, alpha, t);
}

// Below about 200 km the satellite's saturated glow gives way to the near look: far is the share of
// the satellite's own glow (all of it above 400 km, none under 80 km); base the gain of the dim glow
// that stays on the land between the streets (.125 at 200 km, .04 at 25 km, .015 at 3 km); roads the
// streets' gain, coming in from 350 km, which grows with the metres a pixel spans (a pixel holds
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

/**
 * The lights on the regional chart's ground, in its camera: cam = { V, Te, Tn, Tz, d, F, near }
 * as city.js builds them. veil darkens the chart on the night side; lit scales the lights.
 */
export function drawGroundLights(ctx, w, h, W, cam, veil, lit, towers = 0) {
  if (OFF.has('lights') || OFF.has('ground') || (towers && OFF.has('over'))) return;
  if (veil < .005 && lit < .005) return;
  const sun = sunDirection(now()), pxPerKm = 1000 * w / W, t = tone(pxPerKm);
  // The sharper maps take over once their pixels are at least about one screen point.
  const dpr = Math.min(2, ctx.canvas.width / w || 1), k1 = smooth(.35, .8, .927 * pxPerKm * dpr), k5 = smooth(.35, .8, .46 * pxPerKm * dpr);
  const eye = [cam.Te - cam.V[2][0] * cam.d, cam.Tn + cam.V[2][1] * cam.d], far = Math.max(3 * W, 6000);
  if (ready()) {
    try {
      used = true;
      const g = gl.g, s = size(ctx, w, h), { lo, hi, hiMix } = globalMaps(pxPerKm * 111 * dpr);
      const n1 = k1 > 0 ? texture(NY1.name) : null, n5 = k5 > 0 ? texture(NY5.name) : null;
      g.viewport(0, 0, gl.canvas.width, gl.canvas.height);
      const { p, u, corner } = gl.ground; g.useProgram(p);
      const V = cam.V;
      g.uniformMatrix3fv(u.V, false, new Float32Array([V[0][0], V[1][0], V[2][0], V[0][1], V[1][1], V[2][1], V[0][2], V[1][2], V[2][2]]));
      g.uniform3f(u.T, cam.Te, cam.Tn, cam.Tz); g.uniform2f(u.lens, 2 * cam.F / w, 2 * cam.F / h);
      g.uniform1f(u.depth, cam.d); g.uniform1f(u.near, cam.near);
      g.uniform4f(u.geo, HERE.lon, HERE.lat, 1 / M_LON, 1 / M_LAT); g.uniform3fv(u.sun, sun);
      const onLand = below(W, 2.5e4, 9e4), land = onLand > 0 ? landTexture() : null;
      // Below 400 km, the streets (see looks()).
      const k = looks(W, W / (w * s)), near = W < 4e5;
      // Fetched a little ahead, so they have arrived by the time they are wanted.
      if (W < 2e6 && !OFF.has('streets')) { want(S64.name); want(AREA.name); }
      if (W < 4e5 && !LOW && !OFF.has('streets')) want(S16.name);
      const noStreets = OFF.has('streets'), m64 = noStreets ? null : streetMap(S64.name, near), area = noStreets ? null : streetMap(AREA.name, near, true), m16 = noStreets ? null : streetMap(S16.name, W < 8e4 && !LOW);
      const grid = near && (k.grid > 0 || towers > 0) ? gridTexture() : null, on = m64 && area ? Math.min(level(S64.name), level(AREA.name)) : 0;
      // A phone with only the 8 texture units WebGL promises reads the global map once.
      const few = gl.units < 9;
      bind(0, u.globe, lo); if (few) g.uniform1i(u.globeHi, 0); else bind(8, u.globeHi, hi);
      bind(1, u.grid, grid); bind(2, u.ny1, n1); bind(3, u.ny5, n5); bind(4, u.land, land);
      bind(5, u.s16, m16); bind(6, u.s64, m64); bind(7, u.area, area);
      g.uniform4f(u.landBox, BM.WEST, BM.NORTH, 1 / BM.WIDTH, 1 / BM.HEIGHT); g.uniform1f(u.onLand, land ? onLand : 0);
      g.uniform4f(u.use, k1 * level(NY1.name), k5 * level(NY5.name), m16 ? k.inner * level(S16.name) : 0, 1); g.uniform1f(u.hiMix, few ? 0 : hiMix);
      g.uniform4f(u.look, 1 - (1 - k.far) * on, k.base, k.roads * on, grid ? k.grid : 0);
      const gb = gl.gridBox || [0, 0, 1, 1]; g.uniform4f(u.gridBox, gb[0], gb[1], gb[2], gb[3]);
      const turn = streetGrid ? streetGrid.angle : GRID_TURN; g.uniform2f(u.turn, Math.cos(turn), Math.sin(turn)); g.uniform1f(u.mpp, W / (w * s)); g.uniform1f(u.towers, grid ? towers * k.on : 0);
      g.uniform1f(u.lit, lit * level('earth-lights-4096')); g.uniform1f(u.veil, veil); g.uniform1f(u.far, far); g.uniform2f(u.eye, eye[0], eye[1]);
      g.uniform1f(u.gain, t.gain); g.uniform1f(u.gamma, t.gamma); g.uniform1f(u.warm, t.warm);
      g.bindBuffer(g.ARRAY_BUFFER, gl.plane); g.enableVertexAttribArray(corner); g.vertexAttribPointer(corner, 2, g.FLOAT, false, 0, 0);
      for (const pass of [0, 1]) {
        if (pass === 0 ? veil < .005 : lit < .005) continue;
        g.clear(g.COLOR_BUFFER_BIT); g.uniform1f(u.pass, pass); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
        ctx.save(); ctx.globalCompositeOperation = pass ? 'lighter' : 'source-over';
        ctx.drawImage(gl.canvas, 0, 0, w, h); ctx.restore();
      }
      return;
    } catch { failed = true; gl = null; }
  }
  cpuGround(ctx, w, h, cam, sun, veil, lit, t, eye, far, looks(W, W / w));
}

// ---- Without WebGL: the same arithmetic on a small canvas, smoothed up to size.
const SHADE = [3, 5, 9];
const lums = {};
// A map's brightness as bytes, at most `most` pixels wide; made only when WebGL is unavailable.
function lum(name, most) {
  if (lums[name]) return lums[name];
  let e = want(name);
  if (!e) return null;
  if (!e.img) { delete images[name]; want(name); return null; }
  const cw = Math.min(most, e.img.width), ch = Math.round(e.img.height * cw / e.img.width), c = document.createElement('canvas');
  c.width = cw; c.height = ch; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(e.img, 0, 0, cw, ch);
  const rgba = g.getImageData(0, 0, cw, ch).data, data = new Uint8Array(cw * ch);
  for (let i = 0; i < data.length; i++) data[i] = rgba[i * 4];
  c.width = c.height = 0;
  return lums[name] = { data, w: cw, h: ch };
}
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
  const map = lum('earth-lights-4096', 1024), lit = map ? level('earth-lights-4096') : 0;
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
  const map = lum('earth-lights-4096', 1024), ny = lum(NY1.name, 960), on = map ? level('earth-lights-4096') : 0;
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
