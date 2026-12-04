// The survey galaxies on the graphics card (hub #533, parent #523). far.js's dots() adds the
// galaxies up in a grid of pixels on the processor; this module does the same sums on the card
// and hands back a canvas holding the same picture:
//
//   1. every galaxy is an instanced point that adds its light (and its light times its colour)
//      to the pixels round it, into a float framebuffer: the same four-pixel share and the same
//      3x3 cross as far.js draws, the same brightness weights;
//   2. the glow's grid (a quarter as fine) takes each galaxy's light too; it is smoothed with the
//      same box blurs and kept only where it stands over what is round it;
//   3. a reduction finds the picture's mean light per lit pixel, which sets the gain as in far.js;
//   4. one pass turns sums into light (the same table: 64 steps to a galaxy, saturating at 32 a
//      pixel), colors them and lays the glow under them.
//
// Nothing is read back: the numbers the tone needs stay on the card in 1x1 textures.
//
// Preview switches, off by default and named in the address, `?full=galaxies,splat` or `?full=all`
// (the 2D drawing ignores them all). They are listed in FULL below.
//
// This file has no browser calls at load time, so the tests can import it.

/** The preview switches this module knows. */
export const FULL = ['galaxies', 'splat', 'ceiling', 'glow', 'positions'];

/**
 * The preview switches in an address: `?full=galaxies,splat`, or `?full=all` for every one.
 * Unknown names are ignored. Returns a Set.
 */
export function parseFull(search = (typeof location !== 'undefined' ? location.search : '')) {
  const out = new Set();
  for (const m of String(search).matchAll(/[?&]full=([^&#]*)/g)) {
    for (const name of decodeURIComponent(m[1]).toLowerCase().split(/[,+\s]+/)) {
      if (name === 'all') FULL.forEach(n => out.add(n));
      else if (FULL.includes(name)) out.add(name);
    }
  }
  return out;
}

/**
 * A survey's galaxy positions as a Float32Array of x, y, z in light-years.
 * `entry.data` is base64 of three little-endian numbers a galaxy: 16-bit whole numbers of
 * `entry.unit` light-years (scale/galaxies.js), or, when `entry.float32` is set, 32-bit floats
 * in light-years (scale/galaxies32.js).
 */
export function decodePositions(entry) {
  const bin = atob(entry.data);
  if (entry.float32) {
    const n = bin.length / 12, bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const view = new DataView(bytes.buffer), at = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i++) at[i] = view.getFloat32(4 * i, true);
    return at;
  }
  const n = bin.length / 6, at = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i++) { const v = bin.charCodeAt(2 * i) | bin.charCodeAt(2 * i + 1) << 8; at[i] = (v > 32767 ? v - 65536 : v) * entry.unit; }
  return at;
}

// ── shaders ────────────────────────────────────────────────────────────────────────────────
const HEAD = '#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\n';
const SCREEN = HEAD + 'void main() { vec2 p = vec2(float((gl_VertexID & 1) << 2), float((gl_VertexID & 2) << 1)); gl_Position = vec4(p - 1., 0., 1.); }';

// One instance a galaxy. vertex 0-3: the four pixels round its place, shared as far.js shares
// them; 4-7 and 8-11: the cross's sides and corners. The `splat` preview draws one vertex: a soft
// dot whose size follows the galaxy's brightness, as a point sprite integrated over each pixel.
const POINTS_VERT = HEAD + `
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec2 aLook;                     // log10(L/L*) as (x + 2) * 80, colour 0..255
uniform vec3 uA, uB, uInto;          // pixels per light-year along the frame's right and down, and the view's depth axis
uniform vec2 uO, uSize, uGrid;       // the frame's origin, the picture's size, the glow grid's size
uniform float uLum, uThick, uWide, uSide, uCorner, uCell, uWeight, uBoost, uDensity, uRef;
uniform int uPass, uSplat;
uniform float uMaxPoint;
out vec2 vVal;
out vec2 vMu;
out float vSigma;
void main() {
  gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 1.; vVal = vec2(0.); vMu = vec2(0.); vSigma = 1.;
  float x = uO.x + dot(aPos, uA), y = uO.y + dot(aPos, uB);
  if (x < 1. || y < 1. || x >= uSize.x - 2. || y >= uSize.y - 2.) return;
  float L = exp2(3.321928 * .8 * (aLook.x / 80. - 2.)), red = aLook.y / 255.;
  float deep = dot(aPos, uInto) * uThick;
  float q = uBoost * uLum * clamp(.5 + .5 * L, .5, 5.) * (.1 + .9 * exp(-deep * deep));
  if (uPass == 1) {                  // the glow grid: one cell takes the galaxy's light
    vec2 cell = floor(vec2(x, y) / uCell);
    gl_Position = vec4((cell + .5) / uGrid * 2. - 1., 0., 1.);
    vVal = vec2(q, q * red) * uWeight; return;
  }
  if (uSplat == 1) {
    // A soft dot, as bright in all as the splat and cross are at this zoom, wider for a more luminous
    // galaxy. Its size is set in CSS pixels (sigma, in CSS pixels, times the picture's pixels to a CSS pixel), so it keeps its size when the picture's density changes.
    float lit = clamp((log2(max(L, .01)) / 3.321928 + 1.) / 2., 0., 1.);
    float sigma = max(.4, (.32 + .3 * lit + .2 * uWide) * uDensity);
    float total = q * (1. + 2. * uWide + .72 * uWide * uWide);
    float size = 2. * ceil(3.2 * sigma) + 2.;
    if (size > uMaxPoint) { sigma *= uMaxPoint / size; size = uMaxPoint; }
    gl_PointSize = size; vMu = vec2(x, y); vSigma = sigma;
    gl_Position = vec4(vec2(x, y) / uSize * 2. - 1., 0., 1.);
    vVal = vec2(total, total * red); return;
  }
  if (uSplat == 2) {
    // The default picture's footprint (the four-pixel share and the cross) as a soft dot of the same light and the
    // same size on the screen, however fine the picture is: only its edges get crisper.
    float spread = uSide + (L > 2. ? .15 * min(1., L / 5.) * max(uWide, .35) : 0.);
    float e = spread > .02 ? q * spread : 0., n = spread > .02 ? q * (uCorner + (spread - uSide) * .5) : 0.;
    float total = q + 4. * e + 4. * n;
    float sigma = max(.4, sqrt((q / 6. + 2. * e + 4. * n) / total) * uDensity / uRef);
    float size = 2. * ceil(3.2 * sigma) + 2.;
    if (size > uMaxPoint) { sigma *= uMaxPoint / size; size = uMaxPoint; }
    gl_PointSize = size; vMu = vec2(x, y); vSigma = sigma;
    gl_Position = vec4(vec2(x, y) / uSize * 2. - 1., 0., 1.);
    vVal = vec2(total, total * red); return;
  }
  float xi = floor(x), yi = floor(y), fx = x - xi, fy = y - yi, w, px, py;
  int id = gl_VertexID;
  if (id < 4) {
    float dx = float(id & 1), dy = float(id >> 1);
    w = q * (dx > .5 ? fx : 1. - fx) * (dy > .5 ? fy : 1. - fy); px = xi + dx; py = yi + dy;
  } else {
    float spread = uSide + (L > 2. ? .15 * min(1., L / 5.) * max(uWide, .35) : 0.);
    if (spread <= .02) return;
    float cx = fx < .5 ? xi : xi + 1., cy = fy < .5 ? yi : yi + 1.;
    if (id < 8) {
      int k = id - 4;
      px = cx + (k == 0 ? -1. : k == 1 ? 1. : 0.); py = cy + (k == 2 ? -1. : k == 3 ? 1. : 0.);
      w = q * spread;
    } else {
      int k = id - 8;
      px = cx + ((k & 1) == 0 ? -1. : 1.); py = cy + (k < 2 ? -1. : 1.);
      w = q * (uCorner + (spread - uSide) * .5);
    }
  }
  gl_Position = vec4((vec2(px, py) + .5) / uSize * 2. - 1., 0., 1.);
  vVal = vec2(w, w * red);
}`;
const POINTS_FRAG = HEAD + `
in vec2 vVal; in vec2 vMu; in float vSigma;
uniform int uPass, uSplat;
out vec4 o;
// The integral of a unit Gaussian from -infinity to x (Abramowitz and Stegun 7.1.26).
float erfp(float x) { float s = sign(x), a = abs(x), t = 1. / (1. + .3275911 * a);
  return s * (1. - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - .284496736) * t + .254829592) * t * exp(-a * a)); }
void main() {
  float k = 1.;
  if (uSplat >= 1 && uPass == 0) {
    // This pixel's share of a Gaussian centred on the galaxy: the integral over the pixel, so the
    // dot gives the same light however it sits on the pixels and does not flicker as the view turns.
    vec2 lo = floor(gl_FragCoord.xy) - vMu, s = vec2(1.41421356 * vSigma);
    float ax = erfp((lo.x + 1.) / s.x) - erfp(lo.x / s.x), ay = erfp((lo.y + 1.) / s.y) - erfp(lo.y / s.y);
    k = .25 * ax * ay;
  }
  o = vec4(vVal * k, 0., 0.);
}`;

// Sums over 16 x 16 blocks, as means, one pass; chained until one texel is left.
const REDUCE_FRAG = HEAD + `
uniform sampler2D uIn; uniform int uMode; uniform float uLitMin;
out vec4 o;
void main() {
  ivec2 base = ivec2(gl_FragCoord.xy) * 16, sz = textureSize(uIn, 0); vec2 acc = vec2(0.);
  for (int j = 0; j < 16; j++) for (int i = 0; i < 16; i++) {
    ivec2 p = base + ivec2(i, j); if (p.x >= sz.x || p.y >= sz.y) continue;
    vec2 t = texelFetch(uIn, p, 0).rg;
    if (uMode == 0) acc += t.r > uLitMin ? vec2(t.r, 1.) : vec2(0.);    // a picture's sums: light, and a count of the lit pixels
    else if (uMode == 1) acc += t;
    else acc += vec2(t.r, 0.);                                       // the glow's light
  }
  o = vec4(acc / 256., 0., 0.);
}`;

// A box blur one way, the edge repeated as far.js's blur repeats it.
const BLUR_FRAG = HEAD + `
uniform sampler2D uIn; uniform ivec2 uDir; uniform int uR;
out vec4 o;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy), hi = textureSize(uIn, 0) - 1; vec4 acc = vec4(0.);
  for (int k = -uR; k <= uR; k++) acc += texelFetch(uIn, clamp(p + uDir * k, ivec2(0), hi), 0);
  o = acc / float(2 * uR + 1);
}`;
// A box average of Q x Q cells, to bring the full-resolution glow down to the grid its surround is worked out on.
const SHRINK_FRAG = HEAD + `
uniform sampler2D uIn; uniform int uFactor;
out vec4 o;
void main() {
  ivec2 base = ivec2(gl_FragCoord.xy) * uFactor, sz = textureSize(uIn, 0); vec4 acc = vec4(0.);
  for (int j = 0; j < uFactor; j++) for (int i = 0; i < uFactor; i++) acc += texelFetch(uIn, clamp(base + ivec2(i, j), ivec2(0), sz - 1), 0);
  o = acc / float(uFactor * uFactor);
}`;

const HUE = `
uniform vec3 uBlue, uPlain, uGold, uHi;
vec3 hue(float red) { return red < .5 ? mix(uBlue, uPlain, red * 2.) : mix(uPlain, uGold, red * 2. - 1.); }
float bilinear(sampler2D t, vec2 at) {                      // at: in texels, cell centres at .5; the edge repeated
  ivec2 sz = textureSize(t, 0); vec2 f = at - .5; ivec2 i0 = ivec2(floor(f)); vec2 u = f - vec2(i0);
  ivec2 a = clamp(i0, ivec2(0), sz - 1), b = clamp(i0 + 1, ivec2(0), sz - 1);
  return mix(mix(texelFetch(t, ivec2(a.x, a.y), 0).r, texelFetch(t, ivec2(b.x, a.y), 0).r, u.x),
             mix(texelFetch(t, ivec2(a.x, b.y), 0).r, texelFetch(t, ivec2(b.x, b.y), 0).r, u.x), u.y);
}`;

// The glow: where the smoothed light stands well above what is round it (and about fifty galaxies
// in the grid cell), as far.js works it out; premultiplied, to be drawn smoothed under the dots.
const GLOW_FRAG = HEAD + HUE + `
uniform sampler2D uGlow, uAround, uMean; uniform float uMeanScale, uRatio;
out vec4 o;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy); vec2 g = texelFetch(uGlow, p, 0).rg; float v = g.x;
  float mean = texelFetch(uMean, ivec2(0), 0).r * uMeanScale;
  float around = bilinear(uAround, (vec2(p) + .5) * uRatio);
  float den = around + .5 * mean; if (!(den != 0.)) den = 1.;
  float over = min(v / den - 1.25, v / max(2. * mean, .4) - 1.);
  if (!(over > 0.)) { o = vec4(0.); return; }
  float t = .5 * (1. - exp(-over * .9));
  o = vec4(hue(g.y / v) * t, t);
}`;

// From sums to light, with the glow under it (far.js's destination-over).
const FINAL_FRAG = HEAD + HUE + `
uniform sampler2D uSums, uStats, uGlow; uniform vec2 uSize, uGlowSize; uniform float uStatsScale, uCell, uLitMin, uV; uniform int uNoCeil, uSmooth;
out vec4 o;
void main() {
  ivec2 p = ivec2(floor(gl_FragCoord.x), int(uSize.y) - 1 - int(floor(gl_FragCoord.y)));   // the canvas's rows run down
  vec2 s = texelFetch(uSums, p, 0).rg, st = texelFetch(uStats, ivec2(0), 0).rg * uStatsScale;
  float gain = clamp(.6 / pow(uV * st.x / max(st.y, 1.), .8), .05, 2.);   // (uV: light per pixel of the default picture)
  vec4 dots = vec4(0.);
  if (s.x > uLitMin) {
    // The table steps in 64ths of a galaxy's light and starts at one step; the previews that draw soft dots use the exact value.
    float v = s.x * uV, n = uSmooth == 1 ? v * 64. : floor(v * 64. + 1.); if (uNoCeil == 0) n = min(n, 2048.);
    float t = 1. - exp(-pow(n / 64., .9) * gain), white = t > .6 ? pow((t - .6) / .4, 2.) : 0.;
    dots = vec4(mix(hue(s.y / s.x), uHi, white) * t, t);
  }
  vec2 at = (vec2(p) + .5) / uCell;
  vec4 glow = texture(uGlow, at / uGlowSize);
  o = dots + glow * (1. - dots.a);
}`;

/**
 * The card's half of far.js's dots(). `canvas` is a canvas of its own (the page keeps it out of
 * the DOM). Returns null when this device cannot do it (no WebGL 2, software WebGL, the surface
 * switched off, no float framebuffers), and far.js then draws on the processor as before.
 */
export function createGalaxyCard(canvas, { onLost = null, onRestored = null } = {}) {
  if (typeof studioCard === 'undefined') return null;
  const card = { dead: false, ready: false };
  const gl = studioCard.context(canvas, { name: 'galaxies', smooth: false,
    lost() { card.dead = true; card.ready = false; onLost && onLost(); },
    restored() { card.dead = false; try { build(); } catch (e) { card.dead = true; } onRestored && onRestored(); } });
  if (!gl) return null;
  let P, buffers = new Map(), targets = null, timer = null, info = { precision: '' };

  // ── set-up ──
  function program(vs, fs) {
    const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); return s; };
    const p = gl.createProgram(); gl.attachShader(p, make(gl.VERTEX_SHADER, vs)); gl.attachShader(p, make(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i).name; u[name] = gl.getUniformLocation(p, name); }
    return { p, u };
  }
  let accumulate = 'RG32F', work = 'RG32F';
  function build() {
    const full = !!gl.getExtension('EXT_color_buffer_float'), blend = full && !!gl.getExtension('EXT_float_blend'), half = full || !!gl.getExtension('EXT_color_buffer_half_float');
    if (!half) throw Error('no float framebuffers');
    accumulate = blend ? 'RG32F' : 'RG16F'; work = full ? 'RG32F' : 'RG16F';
    info.precision = blend ? '32-bit sums' : '16-bit sums';
    P = { points: program(POINTS_VERT, POINTS_FRAG), reduce: program(SCREEN, REDUCE_FRAG), blur: program(SCREEN, BLUR_FRAG), shrink: program(SCREEN, SHRINK_FRAG), glow: program(SCREEN, GLOW_FRAG), final: program(SCREEN, FINAL_FRAG) };
    gl.disable(gl.DITHER); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    P.empty = gl.createVertexArray();
    P.limit = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)[1];
    targets = null; buffers = new Map();
    for (const s of card.pending || []) upload(s);
    timer = studioCard.timer(gl);
    // A trial: a float target of each kind the picture needs must be complete.
    const t = make(2, 2, accumulate); const ok = complete(t); free(t);
    const t2 = make(2, 2, work); const ok2 = complete(t2); free(t2);
    const t3 = make(2, 2, 'RGBA16F'); const ok3 = complete(t3); free(t3);
    if (!ok || !ok2 || !ok3) throw Error('float framebuffer incomplete');
    card.ready = true;
  }

  // ── targets: a texture and the framebuffer that draws into it ──
  const FORMATS = { RG32F: [gl.RG32F, gl.RG, gl.FLOAT], RG16F: [gl.RG16F, gl.RG, gl.HALF_FLOAT], RGBA16F: [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT] };
  function make(w, h, format, linear = false) {
    const [internal, base, type] = FORMATS[format], texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, base, type, null);
    const f = linear ? gl.LINEAR : gl.NEAREST;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    return { texture, fb, w, h };
  }
  const complete = t => { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); return gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; };
  const free = t => { if (!t) return; gl.deleteTexture(t.texture); gl.deleteFramebuffer(t.fb); };

  // The galaxies, once: positions and looks stay on the card.
  function upload(set) {
    if (!card.pending) card.pending = [];
    if (!card.pending.includes(set)) card.pending.push(set);
    if (!gl || card.dead) return;
    const pos = gl.createBuffer(), look = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, pos); gl.bufferData(gl.ARRAY_BUFFER, set.at, gl.STATIC_DRAW);
    if (set.look) { gl.bindBuffer(gl.ARRAY_BUFFER, look); gl.bufferData(gl.ARRAY_BUFFER, set.look, gl.STATIC_DRAW); }
    buffers.set(set, { pos, look: set.look ? look : null, n: set.count });
  }

  function size(bw, bh, gw, gh, ow, oh) {
    const key = [bw, bh, gw, gh, ow, oh].join();
    if (targets && targets.key === key) return targets;
    drop();
    const chain = (w, h) => { const out = []; while (true) { w = Math.ceil(w / 16); h = Math.ceil(h / 16); out.push(make(w, h, work)); if (w === 1 && h === 1) break; } return out; };
    targets = { key, sums: make(bw, bh, accumulate), glowSum: make(gw, gh, accumulate), glowA: make(gw, gh, work), glowB: make(gw, gh, work),
      aroundA: make(ow, oh, work), aroundB: make(ow, oh, work), glowOut: make(gw, gh, 'RGBA16F', true), sumsChain: chain(bw, bh), glowChain: chain(gw, gh) };
    return targets;
  }
  function drop() {
    if (!targets) return;
    for (const k in targets) { const v = targets[k]; if (Array.isArray(v)) v.forEach(free); else if (v && v.texture) free(v); }
    targets = null;
  }

  const bind = (t, unit) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t.texture); };
  const into = t => { gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fb : null); gl.viewport(0, 0, t ? t.w : canvas.width, t ? t.h : canvas.height); };
  const screen = () => { gl.bindVertexArray(P.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  function blur(src, dst, r, passes) {                        // `passes` box blurs each way; ends in `src`
    gl.useProgram(P.blur.p); gl.uniform1i(P.blur.u.uIn, 0); gl.uniform1i(P.blur.u.uR, r);
    for (let i = 0; i < passes; i++) {
      for (const dir of [[1, 0], [0, 1]]) { into(dst); bind(src, 0); gl.uniform2i(P.blur.u.uDir, dir[0], dir[1]); screen(); [src, dst] = [dst, src]; }
    }
    return src;
  }
  function reduce(source, chain, mode, litMin = 0) {
    gl.useProgram(P.reduce.p); gl.uniform1i(P.reduce.u.uIn, 0); gl.uniform1f(P.reduce.u.uLitMin, litMin);
    let from = source;
    chain.forEach((t, i) => { into(t); bind(from, 0); gl.uniform1i(P.reduce.u.uMode, i === 0 ? mode : 1); screen(); from = t; });
    return { texture: from.texture, scale: Math.pow(256, chain.length) };
  }

  /**
   * Draws the picture of `args` and returns the canvas it is on (width bw, height bh).
   * args: bw, bh, A, B (pixels per light-year, right and down), O (origin), into (depth axis),
   * thick (1 / the slice's width), wide, side, corner, Q (glow cell, in pixels), density (picture
   * pixels to a CSS pixel), ref (the same in the default look: a finer picture keeps its size and brightness), stride (draw every nth galaxy, n times as bright), colors
   * {blue, plain, gold, hi} as [r, g, b] 0..1, sets [{set, lum}], full {splat, ceiling, glow}.
   */
  function render(args) {
    if (card.dead || !card.ready) return null;
    const { bw, bh, full = {}, colors } = args;
    // `ref`: the picture's density in the default look. A finer picture keeps the default's size on the screen
    // and brightness: the dots, the glow's cells and blurs, and the light per pixel are scaled by `k` and `dens`.
    const ref = args.ref || args.density || 1.17, dens = (args.density || ref) / ref, fine = !!full.glow;
    const Qa = args.Q, Q = fine ? 1 : Qa, k = (4 / ref) / (Q / (args.density || ref)), cellWeight = k * k;
    const gw = Math.ceil(bw / Q), gh = Math.ceil(bh / Q), cw = Math.ceil(bw / Qa), ch = Math.ceil(bh / Qa);
    if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
    const T = size(bw, bh, gw, gh, cw, ch);
    timer && timer.begin();
    // 1. the galaxies' light, into the pixels and into the glow's grid
    gl.useProgram(P.points.p); const u = P.points.u;
    gl.uniform3fv(u.uA, args.A); gl.uniform3fv(u.uB, args.B); gl.uniform3fv(u.uInto, args.into); gl.uniform2fv(u.uO, args.O); gl.uniform2f(u.uSize, bw, bh);
    gl.uniform2f(u.uGrid, gw, gh); gl.uniform1f(u.uThick, Math.sqrt(args.thick)); gl.uniform1f(u.uWide, args.wide); gl.uniform1f(u.uSide, args.side); gl.uniform1f(u.uCorner, args.corner);
    gl.uniform1f(u.uCell, Q); gl.uniform1f(u.uWeight, cellWeight); gl.uniform1f(u.uMaxPoint, Math.min(P.limit, 33));
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    const splat = !!full.splat && P.limit >= 9, mode = splat ? 1 : dens !== 1 && P.limit >= 9 ? 2 : 0, soft = mode > 0, stride = args.stride || 1;
    for (const [pass, target] of [[0, T.sums], [1, T.glowSum]]) {
      into(target); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1i(u.uPass, pass); gl.uniform1i(u.uSplat, mode); gl.uniform1f(u.uBoost, stride); gl.uniform1f(u.uDensity, args.density || 1.17); gl.uniform1f(u.uRef, ref);
      for (const { set, lum } of args.sets) {
        const b = buffers.get(set); if (!b) continue;
        gl.uniform1f(u.uLum, lum);
        gl.bindBuffer(gl.ARRAY_BUFFER, b.pos); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12 * stride, 0); gl.vertexAttribDivisor(0, 1);
        if (b.look) { gl.bindBuffer(gl.ARRAY_BUFFER, b.look); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.UNSIGNED_BYTE, false, 2 * stride, 0); }
        else { gl.disableVertexAttribArray(1); gl.vertexAttrib2f(1, 160, 127.5); }
        gl.vertexAttribDivisor(1, 1);
        const per = pass === 1 || soft ? 1 : 12;      // (a bright galaxy has its cross even where the dots are far apart)
        gl.drawArraysInstanced(gl.POINTS, 0, per, Math.floor(b.n / stride));
      }
    }
    gl.disable(gl.BLEND);
    // 2. the picture's mean light per lit pixel, kept on the card
    const stats = reduce(T.sums, T.sumsChain, 0, soft ? 1 / 64 / (dens * dens) : 0);
    // 3. the glow: smoothed twice over about five cells, and its surround over about seventeen on a grid a quarter as fine as the picture
    const r1 = Math.max(1, Math.round(2 * k));
    const r2 = Math.max(1, Math.round(8 * (4 / ref) / (Qa / (args.density || ref))));
    let glow = blur(T.glowSum, T.glowA, r1, 2);
    let around;
    if (fine) {
      gl.useProgram(P.shrink.p); gl.uniform1i(P.shrink.u.uIn, 0); gl.uniform1i(P.shrink.u.uFactor, Qa); into(T.aroundA); bind(glow, 0); screen();
      around = blur(T.aroundA, T.aroundB, r2, 2);
    } else {
      // The surround's grid is the glow's own; the blur is made on a copy so the glow itself is kept.
      into(T.aroundA); gl.useProgram(P.blur.p); gl.uniform1i(P.blur.u.uIn, 0); gl.uniform1i(P.blur.u.uR, 0); gl.uniform2i(P.blur.u.uDir, 1, 0); bind(glow, 0); screen();
      around = blur(T.aroundA, T.aroundB, r2, 2);
    }
    const mean = reduce(glow, T.glowChain, 2);
    gl.useProgram(P.glow.p); const g = P.glow.u;
    gl.uniform1i(g.uGlow, 0); gl.uniform1i(g.uAround, 1); gl.uniform1i(g.uMean, 2); gl.uniform1f(g.uRatio, cw / gw); gl.uniform1f(g.uMeanScale, mean.scale / (gw * gh));
    for (const k of ['uBlue', 'uPlain', 'uGold', 'uHi']) gl.uniform3fv(g[k], colors[k.slice(1).toLowerCase()]);
    into(T.glowOut); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); bind(glow, 0); bind(around, 1); bind(mean, 2); screen();
    // 4. sums to light, the glow under it
    gl.useProgram(P.final.p); const f = P.final.u;
    gl.uniform1i(f.uSums, 0); gl.uniform1i(f.uStats, 1); gl.uniform1i(f.uGlow, 2);
    gl.uniform2f(f.uSize, bw, bh); gl.uniform2f(f.uGlowSize, gw, gh); gl.uniform1f(f.uCell, Q); gl.uniform1f(f.uStatsScale, stats.scale); gl.uniform1i(f.uNoCeil, full.ceiling ? 1 : 0); gl.uniform1i(f.uSmooth, soft ? 1 : 0); gl.uniform1f(f.uLitMin, soft ? 1 / 64 / (dens * dens) : 0); gl.uniform1f(f.uV, dens * dens);
    for (const k of ['uBlue', 'uPlain', 'uGold', 'uHi']) gl.uniform3fv(f[k], colors[k.slice(1).toLowerCase()]);
    into(null); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); bind(T.sums, 0); bind(stats, 1); bind(T.glowOut, 2); screen();
    timer && timer.end();
    return canvas;
  }

  // Gives the card's memory up (the pictures stay as the page kept them).
  function release() { if (!gl || card.dead) return; drop(); canvas.width = canvas.height = 0; }

  try { build(); } catch (e) { return null; }
  Object.assign(card, { render, upload, release, info, get ms() { return timer ? timer.ms : null; }, get timer() { return timer; }, get canvas() { return canvas; } });
  return card;
}
