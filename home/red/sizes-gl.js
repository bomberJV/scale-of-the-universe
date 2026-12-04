// Red's size zoom (red/sizes.js) on the graphics card, with a depth buffer and lighting (#531).
// Shown only under the preview switch ?full=sizes (red/gl.js) while it waits on Brandon's OK; the
// 2D drawing stays the zoom everywhere else and is the fallback: without WebGL 2, where the
// browser would draw WebGL in software, under ?gpu=off and under ?redzoom=2d (public/gpu/card.js).
//
// red/sizes.js builds each thing from ellipsoids, tapered rods, flat plates and lines. With this
// renderer it records those as solids in the view's own space (pixels across, up and toward the
// eye from the middle of the frame) instead of painting them as shaded 2D shapes far to near:
//   - ellipsoids and the rods' round ends: one sphere mesh, drawn once per copy (instanced),
//     with 8 to 64 segments chosen by the size each shows on the screen;
//   - rods: one cone mesh, instanced the same way;
//   - plates: triangles; lines: quads a set number of CSS pixels wide, with round joins;
//   - glows and the dots of an electron cloud: round sprites with a soft falloff.
// Everything else red/sizes.js draws (stains, tubes of chromatin, the words) stays on its 2D
// canvas. The 2D items and the solids keep red/sizes.js's order, far to near: each unbroken run
// of solids is drawn on the card and laid onto the 2D canvas before the next 2D item, and the
// depth buffer is kept across the runs of one frame, so a solid drawn later still goes behind
// a nearer one drawn earlier.
//
// The perspective is red/sizes.js's own: an eye D meters from the middle of the frame, px CSS
// pixels a meter there, a point at depth z (toward the eye) drawn D / (D − z) times larger.
const redSizesGL = (() => {
  'use strict';
  const card = typeof studioCard !== 'undefined' ? studioCard : null;

  const SOLID_VERTEX = `#version 300 es
    precision highp float;
    layout(location = 0) in vec3 aPos;            // the mesh: a unit sphere, or a cone along z from 0 to 1 (aPos.z) round radius 1
    layout(location = 1) in vec3 aNor;
    layout(location = 2) in vec3 aC;              // sphere: its center; cone: its first end
    layout(location = 3) in vec3 aX;              // sphere: its three semi-axes; cone: its second end, then both radii
    layout(location = 4) in vec3 aY;
    layout(location = 5) in vec3 aZ;
    layout(location = 6) in vec4 aInk;            // rgb, alpha
    uniform vec2 uHalf;                           // half the frame, CSS pixels
    uniform vec3 uDepth;                          // D in pixels; the nearest and farthest depth drawn
    uniform float uCone;
    out vec3 vN, vV; out vec4 vInk;
    vec4 project(vec3 p) {
      float w = max(.1, (uDepth.x - p.z) / uDepth.x);
      float z = 1. - 2. * clamp((p.z - uDepth.y) / (uDepth.z - uDepth.y), 0., 1.);
      return vec4(p.x / uHalf.x, p.y / uHalf.y, z * w, w);
    }
    void main() {
      vec3 p, n;
      if (uCone > .5) {
        vec3 a = aC, b = aX, ax = b - a; float L = length(ax); vec3 t = ax / max(L, 1e-6);
        vec3 u = normalize(cross(t, abs(t.z) < .9 ? vec3(0., 0., 1.) : vec3(1., 0., 0.))), v = cross(t, u);
        float r = mix(aY.x, aY.y, aPos.z);
        p = a + ax * aPos.z + (u * aPos.x + v * aPos.y) * r;
        // The side of a cone leans by the change of radius along it.
        n = normalize((u * aNor.x + v * aNor.y) * L + t * (aY.x - aY.y));
      } else {
        mat3 M = mat3(aX, aY, aZ);
        p = aC + M * aPos;
        n = normalize(transpose(inverse(M)) * aNor);
      }
      vN = n; vInk = aInk;
      vV = normalize(vec3(-p.xy / uDepth.x, 1.));
      gl_Position = project(p);
    }`;
  const SOLID_FRAGMENT = `#version 300 es
    precision highp float;
    in vec3 vN, vV; in vec4 vInk;
    uniform vec3 uLight;
    out vec4 color;
    // red/sizes.js tone(): toward white by k over 0, toward black by k under it.
    vec3 tone(vec3 c, float k) { return k > 0. ? c + (1. - c) * k : c * (1. + k); }
    void main() {
      vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
      // The 2D shapes went from a quarter lighter where the light meets them to 40% darker at
      // the edge; the same tones, now from the surface's own facing, with a small glint.
      float lam = dot(n, uLight), edge = 1. - max(dot(n, vV), 0.);
      float k = mix(-.36, .26, smoothstep(-.55, .95, lam)) - .14 * edge * edge;
      vec3 r = reflect(-uLight, n);
      vec3 c = tone(vInk.rgb, k) + vec3(.16) * pow(max(dot(r, vV), 0.), 28.) * smoothstep(0., .3, lam);
      float a = vInk.a;
      color = vec4(min(c, vec3(1.)) * a, a);
    }`;
  // Plates (lit by their facing, as before) and lines (quads, flat).
  const FLAT_VERTEX = `#version 300 es
    precision highp float;
    layout(location = 0) in vec3 aPos;
    layout(location = 1) in vec3 aOff;            // a line's corner: across (CSS pixels) as xy; a plate's facing in z, lit
    layout(location = 2) in vec4 aInk;
    uniform vec2 uHalf; uniform vec3 uDepth;
    out vec4 vInk;
    void main() {
      float w = max(.1, (uDepth.x - aPos.z) / uDepth.x);
      float z = 1. - 2. * clamp((aPos.z - uDepth.y) / (uDepth.z - uDepth.y), 0., 1.);
      gl_Position = vec4((aPos.x / w + aOff.x) / uHalf.x * w, (aPos.y / w + aOff.y) / uHalf.y * w, z * w, w);
      vInk = aInk;
    }`;
  const FLAT_FRAGMENT = `#version 300 es
    precision highp float;
    in vec4 vInk; out vec4 color;
    void main() { color = vec4(vInk.rgb * vInk.a, vInk.a); }`;
  // Round sprites facing the eye: glows (a falloff to the edge) and discs (a round end of a line).
  const SPRITE_VERTEX = `#version 300 es
    precision highp float;
    layout(location = 0) in vec2 aCorner;
    layout(location = 1) in vec4 aAt;             // center (view pixels) and radius (view pixels, or CSS pixels if negative)
    layout(location = 2) in vec4 aInk;
    layout(location = 3) in float aSoft;          // 0 a hard disc … 1 a glow fading to its edge
    uniform vec2 uHalf; uniform vec3 uDepth;
    out vec2 vAt; out vec4 vInk; out float vSoft, vR;
    void main() {
      float w = max(.1, (uDepth.x - aAt.z) / uDepth.x), r = aAt.w < 0. ? -aAt.w : aAt.w / w;
      float z = 1. - 2. * clamp((aAt.z - uDepth.y) / (uDepth.z - uDepth.y), 0., 1.);
      vec2 s = aAt.xy / w + aCorner * (r + .75);
      gl_Position = vec4(s.x / uHalf.x * w, s.y / uHalf.y * w, z * w, w);
      vInk = aInk; vSoft = aSoft;
      vAt = aCorner * (r + .75); vR = r;
    }`;
  const SPRITE_FRAGMENT = `#version 300 es
    precision highp float;
    in vec2 vAt; in vec4 vInk; in float vSoft, vR;
    out vec4 color;
    void main() {
      float d = length(vAt), r = vR;
      float hard = clamp(r + .5 - d, 0., 1.), soft = clamp(1. - d / max(r, 1e-3), 0., 1.);
      float a = vInk.a * mix(hard, soft, vSoft);
      if (a < .002) discard;
      color = vec4(vInk.rgb * a, a);
    }`;

  // Meshes: a sphere of n segments round and n/2 from pole to pole, a cone of n round.
  function sphere(n) {
    const p = [], idx = [], rows = n >> 1;
    for (let j = 0; j <= rows; j++) { const v = j / rows * Math.PI; for (let i = 0; i <= n; i++) { const u = i / n * Math.PI * 2; p.push(Math.sin(v) * Math.cos(u), Math.cos(v), Math.sin(v) * Math.sin(u)); } }
    for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const f = new Float32Array(p); return { p: f, n: f, i: new Uint16Array(idx) };
  }
  function cone(n) {
    const p = [], q = [], idx = [];
    for (let i = 0; i <= n; i++) { const u = i / n * Math.PI * 2, c = Math.cos(u), s = Math.sin(u); p.push(c, s, 0, c, s, 1); q.push(c, s, 0, c, s, 0); }
    for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    return { p: new Float32Array(p), n: new Float32Array(q), i: new Uint16Array(idx) };
  }
  const LODS = [8, 16, 32, 64];
  // Segments for a solid r CSS pixels across its widest: about one every 2 to 3 pixels of its
  // outline, from 8 to 64.
  const lodOf = r => r < 4 ? 0 : r < 14 ? 1 : r < 45 ? 2 : 3;

  // Colors as the page's theme shows them (a 2D canvas applies the theme itself).
  const inks = new Map();
  function ink(hex) {
    let c = inks.get(hex); if (c) return c;
    const t = typeof pageTheme !== 'undefined' && pageTheme.tint ? pageTheme.tint(hex) : hex, n = parseInt(t.slice(1, 7), 16);
    c = [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; inks.set(hex, c); return c;
  }
  if (typeof pageTheme !== 'undefined' && pageTheme.onChange) pageTheme.onChange(() => inks.clear());

  function create() {
    const canvas = document.createElement('canvas');
    const gl = card ? card.context(canvas, { name: 'redzoom', options: { depth: true, antialias: true, alpha: true, premultipliedAlpha: true }, lost: () => { lost = true; }, restored: () => { lost = false; setup(); } }) : null;
    if (!gl) return null;
    let lost = false, solid, flat, sprite, meshes, buffers, ready = false;
    function program(vs, fs, names) {
      const p = gl.createProgram();
      for (const [type, source] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
        const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('shader: ' + gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('program: ' + gl.getProgramInfoLog(p));
      const u = {}; for (const name of names) u[name] = gl.getUniformLocation(p, name);
      return { p, u };
    }
    function mesh(m) {
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      const pos = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, pos); gl.bufferData(gl.ARRAY_BUFFER, m.p, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      const nor = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, nor); gl.bufferData(gl.ARRAY_BUFFER, m.n, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
      const idx = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.i, gl.STATIC_DRAW);
      // Per copy: center, three axes, color (16 floats).
      const inst = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, inst);
      for (let k = 0; k < 4; k++) { gl.enableVertexAttribArray(2 + k); gl.vertexAttribPointer(2 + k, 3, gl.FLOAT, false, 64, k * 12); gl.vertexAttribDivisor(2 + k, 1); }
      gl.enableVertexAttribArray(6); gl.vertexAttribPointer(6, 4, gl.FLOAT, false, 64, 48); gl.vertexAttribDivisor(6, 1);
      gl.bindVertexArray(null);
      return { vao, inst, count: m.i.length };
    }
    function setup() {
      solid = program(SOLID_VERTEX, SOLID_FRAGMENT, ['uHalf', 'uDepth', 'uCone', 'uLight']);
      flat = program(FLAT_VERTEX, FLAT_FRAGMENT, ['uHalf', 'uDepth']);
      sprite = program(SPRITE_VERTEX, SPRITE_FRAGMENT, ['uHalf', 'uDepth']);
      meshes = { sphere: LODS.map(n => mesh(sphere(n))), cone: LODS.map(n => mesh(cone(n))) };
      // Flat triangles and line quads: position, offset, color (10 floats a corner).
      const fv = gl.createVertexArray(); gl.bindVertexArray(fv);
      const fb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, fb);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 40, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 40, 12);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 40, 24);
      // Sprites: a quad's corners, then per copy center and radius, color, softness (9 floats).
      const sv = gl.createVertexArray(); gl.bindVertexArray(sv);
      const corners = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, corners); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      const sb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, sb);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 36, 0); gl.vertexAttribDivisor(1, 1);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 36, 16); gl.vertexAttribDivisor(2, 1);
      gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 36, 32); gl.vertexAttribDivisor(3, 1);
      gl.bindVertexArray(null);
      buffers = { fv, fb, sv, sb };
      ready = true;
    }
    try { setup(); } catch (e) { return null; }

    // ── one frame ─────────────────────────────────────────────────────────────────────────
    // Records in the view's pixels: x right, y up, z toward the eye, from the frame's middle.
    let frame = null;
    const LIGHT = (() => { const l = [-.45, .62, .64], k = Math.hypot(...l); return l.map(x => x / k); })();
    // Before anything is recorded; `depth` (D in pixels) once the view is known.
    // Instances are written straight into one pool for each kind of mesh, level of detail and
    // whether they are faded (16 floats each: center or first end, three axes or second end and
    // radii, color, alpha), kept from frame to frame, so a frame makes no garbage for them. A
    // run that holds every solid of the frame draws the pools as they are.
    const pools = Array.from({ length: 16 }, (_, key) => ({ key, clear: key >= 8, kind: (key >> 2) & 1, lod: key & 3, n: 0, data: new Float32Array(1024) }));
    const runPools = Array.from({ length: 16 }, () => ({ n: 0, data: new Float32Array(1024) }));
    function slot(pool) {
      if (pool.data.length < (pool.n + 1) * 16) { const d = new Float32Array(pool.data.length * 2); d.set(pool.data); pool.data = d; }
      return pool.n++ * 16;
    }
    function begin(ctx, w, h) {
      const cw = ctx.canvas.width, ch = ctx.canvas.height;
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
      for (const p of pools) p.n = 0;
      frame = { ctx, w, h, Dpx: 1, z0: Infinity, z1: -Infinity, cleared: false, runs: 0, solids: 0, sprites: 0, records: 0 };
    }
    function depth(Dpx) { frame.Dpx = Dpx; }
    const seen = z => { if (z < frame.z0) frame.z0 = z; if (z > frame.z1) frame.z1 = z; };
    // An ellipsoid: center c and its three semi-axes as columns (x, y, z, each a vector).
    // c: its center (view meters), M: its axes (a 3 × 3 by rows, view meters a unit), r: its
    // semi-axes (units), P: pixels a meter.
    const ellipsoid = (c, M, r, P, hex, alpha, rpx) => {
      const pool = pools[(alpha < .98 ? 8 : 0) + lodOf(rpx)], o = slot(pool), d = pool.data, rgb = ink(hex);
      d[o] = c[0] * P; d[o + 1] = c[1] * P; d[o + 2] = c[2] * P;
      let reach = 0;
      for (let j = 0; j < 3; j++) { const k = r[j] * P, x = M[j] * k, y = M[3 + j] * k, z = M[6 + j] * k; d[o + 3 + j * 3] = x; d[o + 4 + j * 3] = y; d[o + 5 + j * 3] = z; reach += Math.hypot(x, y, z); }
      d[o + 12] = rgb[0]; d[o + 13] = rgb[1]; d[o + 14] = rgb[2]; d[o + 15] = alpha;
      seen(d[o + 2] - reach); seen(d[o + 2] + reach); frame.records++;
      return { t: 0, pool, at: o };
    };
    const sphereAt = (pool, x, y, z, r, rgb, alpha) => { const o = slot(pool), d = pool.data; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = r; d[o + 4] = 0; d[o + 5] = 0; d[o + 6] = 0; d[o + 7] = r; d[o + 8] = 0; d[o + 9] = 0; d[o + 10] = 0; d[o + 11] = r; d[o + 12] = rgb[0]; d[o + 13] = rgb[1]; d[o + 14] = rgb[2]; d[o + 15] = alpha; return o; };
    // A rod from a (radius ra) to b (radius rb), round at both ends.
    // a, b: its ends (view meters), ra, rb: their radii (pixels), P: pixels a meter.
    const rod = (a, ra, b, rb, P, hex, alpha, rpx) => {
      const lod = lodOf(rpx), clear = alpha < .98 ? 8 : 0, cone = pools[clear + 4 + lod], ends = pools[clear + lod], rgb = ink(hex);
      const ax = a[0] * P, ay = a[1] * P, az = a[2] * P, bx = b[0] * P, by = b[1] * P, bz = b[2] * P;
      const o = slot(cone), d = cone.data;
      d[o] = ax; d[o + 1] = ay; d[o + 2] = az; d[o + 3] = bx; d[o + 4] = by; d[o + 5] = bz; d[o + 6] = ra; d[o + 7] = rb; d[o + 8] = 0; d[o + 9] = 0; d[o + 10] = 0; d[o + 11] = 1;
      d[o + 12] = rgb[0]; d[o + 13] = rgb[1]; d[o + 14] = rgb[2]; d[o + 15] = alpha;
      const e1 = sphereAt(ends, ax, ay, az, ra, rgb, alpha), e2 = sphereAt(ends, bx, by, bz, rb, rgb, alpha);
      seen(Math.min(az - ra, bz - rb)); seen(Math.max(az + ra, bz + rb)); frame.records++;
      return { t: 1, pool: cone, at: o, ends, e1, e2 };
    };
    // A plate's corners (a fan), and how strongly it is lit (red/sizes.js works it out as before).
    const plate = (pts, hex, alpha) => { for (const p of pts) seen(p[2]); return { t: 2, pts, rgb: ink(hex), alpha }; };
    // A line through points, wid CSS pixels wide, round at its joins and ends.
    const line = (pts, wid, hex, alpha) => { for (const p of pts) seen(p[2]); return { t: 3, pts, wid, rgb: ink(hex), alpha }; };
    // Round sprites: c, r (view pixels; negative for CSS pixels whatever the depth), soft 0 … 1.
    const glow = (c, r, hex, alpha, soft = 1) => { seen(c[2]); return { t: 4, c, r, rgb: ink(hex), alpha, soft }; };
    // Many sprites of one color at once: a Float32Array of x, y, z, r.
    const glows = (pts, count, hex, alpha, soft) => { for (let i = 0; i < count; i++) seen(pts[i * 4 + 2]); return { t: 5, pts, count, rgb: ink(hex), alpha, soft }; };

    const grow = (a, n) => a.length >= n ? a : new Float32Array(Math.max(n, a.length * 2));
    let flatData = new Float32Array(4096), spriteData = new Float32Array(4096);
    // Draws one run of recorded solids and lays it onto the 2D canvas.
    function run(list) {
      if (!ready || lost || !list.length) return;
      const { ctx, w, h, Dpx } = frame;
      gl.viewport(0, 0, canvas.width, canvas.height);
      if (!frame.cleared) {
        gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); frame.cleared = true;
        // The depth range of the whole frame, so runs share one depth buffer.
        const pad = (frame.z1 - frame.z0) * .01 + 1;
        frame.zr = [Math.max(frame.z0 - pad, -Dpx * 1e3), Math.min(frame.z1 + pad, Dpx * .95)];
      } else { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.frontFace(gl.CCW);
      const uniforms = u => { gl.uniform2f(u.uHalf, w / 2, h / 2); gl.uniform3f(u.uDepth, Dpx, frame.zr[0], frame.zr[1]); };
      // Solids, far to near (the list is), each kind and size of mesh one draw.
      gl.useProgram(solid.p); uniforms(solid.u); gl.uniform3fv(solid.u.uLight, LIGHT);
      // Solid ones first, writing depth. Then the faded ones: their depth first, then their
      // color where they are nearest, so a faded thing never shows its own far side or the
      // joins between its parts (a chain of rods would show beads where they overlap).
      let solids = 0; for (const it of list) if (it.t <= 1) solids++;
      let use = pools;
      if (solids && solids !== frame.records) {
        // Only some of the frame's solids: copy theirs out of the pools.
        for (const q of runPools) q.n = 0;
        const copy = (from, at) => { const q = runPools[from.key]; if (q.data.length < (q.n + 1) * 16) { const d = new Float32Array(q.data.length * 2); d.set(q.data); q.data = d; } const o = q.n++ * 16; q.data.set(from.data.subarray(at, at + 16), o); };
        for (const it of list) if (it.t === 0) copy(it.pool, it.at); else if (it.t === 1) { copy(it.pool, it.at); copy(it.ends, it.e1); copy(it.ends, it.e2); }
        use = runPools.map((q, key) => ({ key, clear: pools[key].clear, kind: pools[key].kind, lod: pools[key].lod, n: q.n, data: q.data }));
      }
      const draw = (clear, again = false) => {
        if (!solids) return;
        for (const g of use) {
          if (!g.n || g.clear !== clear) continue;
          gl.uniform1f(solid.u.uCone, g.kind);
          const m = (g.kind ? meshes.cone : meshes.sphere)[g.lod];
          gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.inst);
          if (m.uploaded !== g.data || m.size !== g.n) { gl.bufferData(gl.ARRAY_BUFFER, g.data.subarray(0, g.n * 16), gl.STREAM_DRAW); m.uploaded = g.data; m.size = g.n; }
          gl.drawElementsInstanced(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0, g.n);
          if (!again) frame.solids += g.n;
        }
      };
      // Each pool is uploaded once a run (the faded ones are drawn twice from the same upload).
      for (const m of [...meshes.sphere, ...meshes.cone]) m.uploaded = null;
      gl.depthMask(true); draw(false);
      gl.colorMask(false, false, false, false); draw(true);
      gl.colorMask(true, true, true, true); gl.depthMask(false); draw(true, true);
      gl.bindVertexArray(null);
      // Plates and lines.
      let f = 0;
      const corner = (p, ox, oy, rgb, a) => { flatData = grow(flatData, f + 10); flatData.set(p, f); flatData[f + 3] = ox; flatData[f + 4] = oy; flatData[f + 5] = 0; flatData.set(rgb, f + 6); flatData[f + 9] = a; f += 10; };
      const discs = [];
      for (const s of list) {
        if (s.t === 2) { for (let i = 1; i + 1 < s.pts.length; i++) for (const p of [s.pts[0], s.pts[i], s.pts[i + 1]]) corner(p, 0, 0, s.rgb, s.alpha); }
        else if (s.t === 3) {
          const hw = s.wid / 2;
          for (let i = 1; i < s.pts.length; i++) {
            const p = s.pts[i - 1], q = s.pts[i], fp = Dpx / Math.max(Dpx * .1, Dpx - p[2]), fq = Dpx / Math.max(Dpx * .1, Dpx - q[2]);
            let dx = q[0] * fq - p[0] * fp, dy = q[1] * fq - p[1] * fp; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
            const nx = -dy * hw, ny = dx * hw;
            corner(p, nx, ny, s.rgb, s.alpha); corner(p, -nx, -ny, s.rgb, s.alpha); corner(q, nx, ny, s.rgb, s.alpha);
            corner(q, nx, ny, s.rgb, s.alpha); corner(p, -nx, -ny, s.rgb, s.alpha); corner(q, -nx, -ny, s.rgb, s.alpha);
          }
          if (hw > .6) for (const p of s.pts) discs.push({ t: 4, c: p, r: -hw, rgb: s.rgb, alpha: s.alpha, soft: 0 });
        }
      }
      gl.disable(gl.CULL_FACE);
      if (f) {
        gl.useProgram(flat.p); uniforms(flat.u); gl.depthMask(false);
        gl.bindVertexArray(buffers.fv); gl.bindBuffer(gl.ARRAY_BUFFER, buffers.fb); gl.bufferData(gl.ARRAY_BUFFER, flatData.subarray(0, f), gl.STREAM_DRAW);
        gl.drawArrays(gl.TRIANGLES, 0, f / 10);
      }
      // Sprites: glows and the round ends of lines, tested against the solids but not hiding them.
      let g = 0;
      const put = (x, y, z, r, rgb, a, soft) => { spriteData = grow(spriteData, g + 9); spriteData[g] = x; spriteData[g + 1] = y; spriteData[g + 2] = z; spriteData[g + 3] = r; spriteData.set(rgb, g + 4); spriteData[g + 7] = a; spriteData[g + 8] = soft; g += 9; };
      for (const s of list.concat(discs)) {
        if (s.t === 4) put(s.c[0], s.c[1], s.c[2], s.r, s.rgb, s.alpha, s.soft);
        else if (s.t === 5) for (let i = 0; i < s.count; i++) put(s.pts[i * 4], s.pts[i * 4 + 1], s.pts[i * 4 + 2], s.pts[i * 4 + 3], s.rgb, s.alpha, s.soft);
      }
      if (g) {
        gl.useProgram(sprite.p); uniforms(sprite.u); gl.depthMask(false);
        gl.bindVertexArray(buffers.sv); gl.bindBuffer(gl.ARRAY_BUFFER, buffers.sb); gl.bufferData(gl.ARRAY_BUFFER, spriteData.subarray(0, g), gl.STREAM_DRAW);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, g / 9);
        frame.sprites += g / 9;
      }
      gl.bindVertexArray(null); gl.depthMask(true);
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(canvas, 0, 0); ctx.restore();
      frame.runs++;
    }
    // getError waits for the card, so it is read only when a test asks (window.__redDebug).
    function end() { const f = frame; frame = null; return f ? { runs: f.runs, solids: f.solids, sprites: f.sprites, ...(window.__redDebug ? { error: gl.getError() } : {}) } : null; }
    return { begin, depth, end, run, ellipsoid, rod, plate, line, glow, glows, get lost() { return lost; }, canvas, gl };
  }
  // One renderer for the page, made when the zoom first asks for it (null without the card).
  let shared;
  const get = () => shared === undefined ? (shared = create()) : shared;
  return { get, lodOf };
})();
