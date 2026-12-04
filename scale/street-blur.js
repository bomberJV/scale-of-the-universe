// The street out of focus, on the graphics card (hub #533, part "street blur"; parent #523).
//
// Behind small things (the frame under 65 cm wide, down to the walker's hand) app.js draws the
// street small, lays it down five times half a small pixel apart and enlarges it smoothly. This
// module does that enlarging on the card, through the site's shared module (gpu/card.js,
// `studioCard`, surface name `streetblur`; `?streetblur=2d` keeps the 2D drawing).
//
// Where the result goes. The walker and his dog, the veil, the vignette and the skin of his hand
// are drawn in 2D on #view, so the blurred street is a WebGL canvas stacked UNDER #view, and #view
// is left transparent where the street shows. Nothing is read back: the browser lays the two
// canvases over each other. The one place this cannot work is where the skin of the hand arrives
// (the frame's shorter side under about 10 cm): sizes.js cuts a hole in what #view holds and
// paints the skin under the rest, and over a transparent #view it would paint the skin across the
// whole frame. There the 2D drawing stays (it costs little there: the street is drawn at a tenth
// of the frame's resolution), unless the preview switch `blur` asks for the street at full
// resolution, which is then copied into #view once a frame (a read-back; a preview only).
//
// Preview switches, all under one address parameter, `?full=dpr,blur` (`?full=all` is every one):
//   dpr   the frame and the waves' strip at the device's own density instead of 1.65
//   blur  the street drawn at full resolution, held never, and blurred on the card with a disc
//         whose radius follows the focus (instead of small-and-enlarge)
// None is on by default.

export const FULL_NAMES = ['dpr', 'blur'];

// `?full=a,b` or `?full=all`. Any name this part does not know is left to the parts that do.
export function fullSwitches(search = '') {
  const found = new Set();
  const q = /[?&]full=([^&#]*)/.exec(search || '');
  if (q) for (const name of decodeURIComponent(q[1]).toLowerCase().split(/[\s,+]+/)) if (name) found.add(name);
  const all = found.has('all');
  return { dpr: all || found.has('dpr'), blur: all || found.has('blur'), names: [...found] };
}

// The frame's pixels per CSS pixel. Today 1.65 at most. With `dpr`, the device's own, limited by
// the largest drawing buffer the card allows (`largest`, studioCard.density does that) and, on a
// touch device, to 3 and to 2.4 million pixels for the frame (an iPhone 13 at its own 3 is 1.6
// million, a Pro Max 1.9 million, so phones get all of it; a big tablet is held back).
export const CAP_TODAY = 1.65, CAP_TOUCH_DPR = 3, CAP_TOUCH_PIXELS = 2.4e6;
// The native-density preview belongs to a working card path. Merely loading card.js does not
// make WebGL available: the off switch, old phones and software-only browsers keep the 2D cap.
// Reuse the street's context when possible. If only that surface is switched off, a short-lived
// probe checks the frame's own capability without tying its density to the street-blur switch.
export function fullFrameAvailable(card, street = null) {
  if (!card || !card.wanted('scaledensity')) return false;
  if (street?.ok) return true;
  let canvas = null;
  try {
    canvas = document.createElement('canvas');
    const gl = card.context(canvas, { name: 'scaledensity', smooth: false });
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch { return false; }
  finally { if (canvas) canvas.width = canvas.height = 1; }
}
export function frameDensity({ dpr = 1, width = 1, height = 1, full = false, largest = 4096, touch = false } = {}) {
  dpr = dpr > 0 ? dpr : 1;
  if (!full) return Math.min(CAP_TODAY, dpr);
  let d = Math.min(dpr, largest / Math.max(1, width), largest / Math.max(1, height));
  if (touch) d = Math.min(d, CAP_TOUCH_DPR, Math.sqrt(CAP_TOUCH_PIXELS / Math.max(1, width * height)));
  return Math.max(1 / 8, d);
}

// How out of focus the street is at frame width W (meters): 0 at 65 cm, up to 14 at 1 mm-ish.
export const STREET_FOCUS = .65, SOFT_FROM = .35, UNDER_SKIN = .022, SKIN_FROM = .105;
export const softFor = W => W < STREET_FOCUS ? Math.max(0, Math.min(14, Math.log10(STREET_FOCUS / W) * 4.5)) : 0;

// Where the blurred street is drawn at frame width W, for a frame w wide whose shorter side the
// shared zoom counts as `short`: 'under' (a canvas under #view), 'copy' (drawn on the card and
// copied into #view, only with `blur`), or null (the 2D drawing).
export function placement(W, w, short, { blur = false } = {}) {
  if (!(W < STREET_FOCUS) || W <= UNDER_SKIN || softFor(W) < SOFT_FROM) return null;
  const side = W * short / w;                       // the frame's shorter side, meters: how far the skin has come
  if (side >= SKIN_FROM) return 'under';
  return blur ? 'copy' : null;
}

// What the 2D drawing's `spread` does, as the card does it: the picture is laid down five times,
// the first where it is and four a half small pixel off, each over the last at 1, 1/2, 1/3, 1/4 and
// 1/5, which is a plain mean of the five. (Offset o in destination pixels, both ways.)
export const SPREAD_TAPS = [[0, 0], [1, 1], [-1, -1], [-1, 1], [1, -1]];
export const spreadWeights = n => Array.from({ length: n }, (_, k) => k === 0 ? 1 : 1 / (k + 1));
export function spreadMean(values) {
  let acc = values[0];
  for (let k = 1; k < values.length; k++) acc += (values[k] - acc) / (k + 1);
  return acc;
}

// Stage 1: the 2D drawing's sizes. q: the small street's pixels per CSS pixel; up: the middle
// canvas's; the middle step is taken when the small picture is under 0.43 of the frame's density.
export function enlargePlan(dpr, q, w, h, backWidth) {
  const up = Math.min(dpr * .6, q * 2.6), middle = up > q * 1.4;
  const mw = Math.max(1, Math.round(w * up)), mh = Math.max(1, Math.round(h * up)), gw = middle ? mw : w, gh = middle ? mh : h;
  // The spread's half small pixel, in the picture's own units (0..1) across and down.
  return { up, middle, mw, mh, offset: [.5 / backWidth, .5 * gw / (backWidth * gh)] };
}

// The preview's lens: the radius of the disc, in CSS pixels, at a focus `soft`. Today's small
// picture enlarged by (1 + soft / .7) blurs by about that many pixels at the frame's density, so
// the disc follows it, in CSS pixels so it looks the same on every screen.
export const blurRadius = soft => Math.max(0, soft) * 1.5;

const VERT = `#version 300 es
uniform float uTop;
out vec2 vUv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2. - 1., 0., 1.);
  vUv = vec2(p.x, mix(p.y, 1. - p.y, uTop));
}`;
// The small street five times, half a small pixel apart (mean), under the camera's held growth.
const SPREAD = `#version 300 es
precision highp float;
uniform sampler2D uBack; uniform vec2 uOff; uniform float uGrow;
in vec2 vUv; out vec4 o;
vec3 spread(vec2 uv) {
  return .2 * (texture(uBack, uv).rgb + texture(uBack, uv + uOff).rgb + texture(uBack, uv - uOff).rgb
    + texture(uBack, uv + vec2(-uOff.x, uOff.y)).rgb + texture(uBack, uv + vec2(uOff.x, -uOff.y)).rgb);
}
void main() {
  vec3 c = spread(vUv);
  if (uGrow != 1.) {
    vec2 g = .5 + (vUv - .5) / uGrow;
    if (uGrow > 1. || (g.x >= 0. && g.x <= 1. && g.y >= 0. && g.y <= 1.)) c = spread(g);
  }
  o = vec4(c, 1.);
}`;
const ENLARGE = `#version 300 es
precision highp float;
uniform sampler2D uSrc; uniform float uGrow;
in vec2 vUv; out vec4 o;
void main() {
  vec3 c = texture(uSrc, vUv).rgb;
  if (uGrow != 1.) {
    vec2 g = .5 + (vUv - .5) / uGrow;
    if (uGrow > 1. || (g.x >= 0. && g.x <= 1. && g.y >= 0. && g.y <= 1.)) c = texture(uSrc, g).rgb;
  }
  o = vec4(c, 1.);
}`;
// A lens: a disc of taps (a golden-angle spiral), each read from the mip level whose pixels are
// about as far apart as the taps, so a wide disc stays smooth with 48 reads; lights are weighted
// up a little, as a lens spreads them into discs.
const DISC = `#version 300 es
precision highp float;
uniform sampler2D uSrc; uniform vec2 uPx; uniform float uR; uniform float uBoost;
in vec2 vUv; out vec4 o;
const int N = 48;
void main() {
  float lod = max(0., log2(max(uR, 1.) * sqrt(3.14159265 / float(N)) * 1.15));
  vec3 sum = vec3(0.); float total = 0.;
  for (int i = 0; i < N; i++) {
    float r = sqrt((float(i) + .5) / float(N)), a = float(i) * 2.39996323;
    vec3 c = textureLod(uSrc, vUv + vec2(cos(a), sin(a)) * r * uR * uPx, lod).rgb;
    float l = dot(c, vec3(.299, .587, .114)), k = 1. + uBoost * l * l * l;
    sum += c * k; total += k;
  }
  o = vec4(sum / total, 1.);
}`;

// The card's side of it. view: #view; opts.redraw asks for a frame. Returns null where there is
// no card (no studioCard, no WebGL 2, software WebGL, ?gpu=off, ?streetblur=2d).
export function createStreetBlur({ view, redraw = () => {}, full = { blur: false } } = {}) {
  if (typeof studioCard === 'undefined' || !view || !view.parentElement) return null;
  const glc = document.createElement('canvas');
  let gl = null, ok = false, why = '', parts = null, drawn = 0, uploaded = -1, releaseTimer = 0, shown = false, stats = { calls: 0, ms: 0, last: 0 };
  const pacer = studioCard.pacer({ steps: ['half resolution'], slow: 24, frames: 30, onStep: () => { size = [0, 0]; redraw(); } });
  let size = [0, 0];
  const status = () => ({ on: ok, why, level: pacer.level, step: pacer.step, typical: pacer.info.typical, ms: timer && timer.ms, density: size[0] && view.clientWidth ? size[0] / view.clientWidth : 0 });

  function compile(type, source) {
    const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  function program(frag, names) {
    const p = gl.createProgram(); gl.attachShader(p, compile(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, compile(gl.FRAGMENT_SHADER, frag)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = { uTop: gl.getUniformLocation(p, 'uTop') };
    for (const n of names) u[n] = gl.getUniformLocation(p, n);
    return { p, u };
  }
  function texture(filter) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  function build() {
    parts = {
      spread: program(SPREAD, ['uBack', 'uOff', 'uGrow']), enlarge: program(ENLARGE, ['uSrc', 'uGrow']), disc: program(DISC, ['uSrc', 'uPx', 'uR', 'uBoost']),
      vao: gl.createVertexArray(), src: texture(gl.LINEAR), mip: texture(gl.LINEAR_MIPMAP_LINEAR), mid: texture(gl.LINEAR), fbo: gl.createFramebuffer(), midSize: [0, 0],
    };
    uploaded = -1;
  }
  let timer = null;
  function start() {
    gl = studioCard.context(glc, { name: 'streetblur', smooth: false, options: { alpha: false, premultipliedAlpha: false },
      lost() { ok = false; why = 'context lost'; parts = null; gl = null; show(false); redraw(); },
      restored() { try { gl = glc.getContext('webgl2'); build(); ok = true; why = ''; } catch (e) { ok = false; why = String(e.message || e).slice(0, 60); } size = [0, 0]; redraw(); } });
    if (!gl) return false;
    try { build(); } catch (e) { why = String(e.message || e).slice(0, 80); gl = null; return false; }
    timer = studioCard.timer(gl);
    return true;
  }
  const attach = () => {
    glc.setAttribute('aria-hidden', 'true');
    glc.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;display:none';
    view.style.position = 'relative';
    view.parentElement.insertBefore(glc, view);
  };
  ok = start();
  if (!ok) { studioCard.surface('streetblur', () => ({ on: false, why: why || 'no card' })); return null; }
  attach();
  studioCard.surface('streetblur', status);

  function show(on) {
    if (on === shown) return;
    shown = on; glc.style.display = on ? '' : 'none';
    clearTimeout(releaseTimer);
    // Safari keeps a canvas's memory until it is resized: a buffer not shown for a while is given back.
    if (!on) releaseTimer = setTimeout(() => { if (!shown) { glc.width = glc.height = 1; size = [0, 0]; if (gl && parts) { for (const t of [parts.src, parts.mip, parts.mid]) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); } uploaded = -1; parts.midSize = [0, 0]; } } }, 2500);
  }
  // The card's drawing buffer, as large as #view's own pixels (half of it at the weak card's step).
  function resize(width, height) {
    const k = pacer.level >= 1 ? .5 : 1, W = Math.max(1, Math.round(width * k)), H = Math.max(1, Math.round(height * k));
    if (size[0] === W && size[1] === H) return;
    glc.width = W; glc.height = H; size = [W, H];
  }
  function upload(src, version, mips) {
    const target = mips ? parts.mip : parts.src;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, target);
    if (uploaded !== version + (mips ? .5 : 0)) {
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      if (mips) gl.generateMipmap(gl.TEXTURE_2D);
      uploaded = version + (mips ? .5 : 0);
    }
  }
  function begin(width, height) { pacer.take(); resize(width, height); timer && timer.begin(); stats.last = performance.now(); gl.bindVertexArray(parts.vao); gl.disable(gl.BLEND); }
  function end(rebuilt) { timer && timer.end(); const dt = performance.now() - stats.last; stats.calls++; stats.ms += dt; drawn++; pacer.frame(rebuilt); }

  // Stage 1: the small street (`src`, a canvas) enlarged as the 2D drawing does, onto the card.
  // plan: enlargePlan(); grow: the held picture's growth (app.js).
  function enlarge(src, version, plan, grow, canvasWidth, canvasHeight, rebuilt) {
    begin(canvasWidth, canvasHeight);
    upload(src, version, false);
    const off = plan.offset;
    gl.useProgram(parts.spread.p); gl.uniform1i(parts.spread.u.uBack, 0);
    if (plan.middle) {
      const { mw, mh } = plan;
      if (parts.midSize[0] !== mw || parts.midSize[1] !== mh) {
        gl.bindTexture(gl.TEXTURE_2D, parts.mid); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, mw, mh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); parts.midSize = [mw, mh];
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, parts.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, parts.mid, 0);
      gl.viewport(0, 0, mw, mh);
      gl.uniform1f(parts.spread.u.uTop, 0); gl.uniform2f(parts.spread.u.uOff, off[0], off[1]); gl.uniform1f(parts.spread.u.uGrow, 1);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, parts.src);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, size[0], size[1]);
      gl.useProgram(parts.enlarge.p); gl.uniform1i(parts.enlarge.u.uSrc, 0); gl.uniform1f(parts.enlarge.u.uTop, 1); gl.uniform1f(parts.enlarge.u.uGrow, grow);
      gl.bindTexture(gl.TEXTURE_2D, parts.mid);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    } else {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, size[0], size[1]);
      gl.uniform1f(parts.spread.u.uTop, 1); gl.uniform2f(parts.spread.u.uOff, off[0], off[1]); gl.uniform1f(parts.spread.u.uGrow, grow);
      gl.bindTexture(gl.TEXTURE_2D, parts.src);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    end(rebuilt);
  }

  // The preview: the street at full resolution, blurred by a disc of `radius` CSS pixels.
  function blur(src, version, radiusCss, canvasWidth, canvasHeight, rebuilt) {
    begin(canvasWidth, canvasHeight);
    upload(src, version, true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, size[0], size[1]);
    gl.useProgram(parts.disc.p); gl.uniform1i(parts.disc.u.uSrc, 0); gl.uniform1f(parts.disc.u.uTop, 1);
    gl.uniform2f(parts.disc.u.uPx, 1 / src.width, 1 / src.height); gl.uniform1f(parts.disc.u.uR, radiusCss * src.width / (view.clientWidth || src.width)); gl.uniform1f(parts.disc.u.uBoost, 1.5);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, parts.mip);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    end(rebuilt);
  }

  return {
    get ok() { return ok; },
    canvas: glc,
    show, enlarge, blur, pacer, stats,
    // After a failure mid-frame: the 2D drawing from the next frame.
    fail() { ok = false; why = 'failed'; show(false); },
    // Copy what the card drew into a 2D context (the preview's near-skin frames only; a read-back).
    copyTo(ctx, w, h) { ctx.drawImage(glc, 0, 0, w, h); },
    get frames() { return drawn; },
  };
}
