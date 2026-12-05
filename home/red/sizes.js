// The zoom from a street in New York down to the Planck length, shared by red's homepage (after
// the street, red/story.js) and the scale-of-the-universe app (below a few meters,
// projects/play/scale/small.js). One file, so both show the same things the same way.
//
// The way down: a man walking a beagle puppy past on the sidewalk, a honey bee flying past and a
// hair drifting past (the zoom goes by them, never into them), into a droplet from a cough with ragweed pollen and dust beside it, a cheek cell inside the droplet
// with the bacteria of a mouth on it, the cell's nucleus, the nuclear envelope with its pores and
// viruses waiting at them, DNA wound round histones under the envelope, the double helix, one
// adenine–thymine base pair with water round it, adenine's N1 nitrogen atom, the empty space in
// that atom, its nitrogen-14 nucleus, one proton and its quarks, and then one quark, below which
// no object has been measured, only lengths: the smallest change LIGO detects, the smallest
// length a collider has reached, a neutrino's target, the wavelength of the most energetic
// cosmic ray, where theory puts grand unification (dashed), then the Planck length. No objects
// are drawn there in the homepage film. The explorer adds independent theory illustrations, and
// in place of the droplet and the cheek cell it goes into the walker's hand: the skin, its
// layers one focal plane at a time, and a basal cell in metaphase (see SKIN).
//
// Measured: every figure on a dimension line, each in SIZES with where it was looked up (also in
// tools/homepage/RED.md and the scale app's notes), and how many molecules a cubic meter of water
// holds (3.34 × 10²⁸, from 1,000 kg/m³ and 18.015 g/mol). Worked out from measurements: the weak
// force's reach and the reference length for a 13.6 TeV collision. The explorer supplies its
// hypothesis diagrams from scale/theory.js. Shapes, colours, motion and placement are drawn.
//
// Everything is built in meters from simple solids (ellipsoids, tapered rods, flat plates and
// lines) and seen in perspective from an eye 3.02 m from the middle of the frame, so the whole
// scene turns in 3D: `turn` is a 3×3 row-major rotation (the identity when absent) applied on
// top of the zoom's own view. Words and dimension lines are red/ink.js's.
const redSizes = (() => {
  'use strict';
  const TAU = Math.PI * 2;
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
  const mix = (a, b, t) => a + (b - a) * t;
  const seeded = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const hash = (a, b = 0, c = 0) => { const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return v - Math.floor(v); };
  // Words on the drawing are red/ink.js's; these are its lines, made once.
  const lineMemo = new Map(), linesOf = text => { let l = lineMemo.get(text); if (!l) { l = [text]; lineMemo.set(text, l); } return l; };
  const EMPTY_WIDE = ['Empty space', 'The nucleus is about 60,000 times narrower than the atom'], EMPTY_NARROW = ['Empty space', 'The atom is 60,000 times wider', 'than its nucleus'];
  const QUARKS = ['Up', 'Up', 'Down'];

  // ── small 3D kit ─────────────────────────────────────────────────────────────────────────
  const I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const mul = (a, b) => { const r = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r.push(a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]); return r; };
  const apply = (m, p) => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2], m[3] * p[0] + m[4] * p[1] + m[5] * p[2], m[6] * p[0] + m[7] * p[1] + m[8] * p[2]];
  const rotX = t => { const c = Math.cos(t), s = Math.sin(t); return [1, 0, 0, 0, c, -s, 0, s, c]; };
  const rotY = t => { const c = Math.cos(t), s = Math.sin(t); return [c, 0, s, 0, 1, 0, -s, 0, c]; };
  const rotZ = t => { const c = Math.cos(t), s = Math.sin(t); return [c, -s, 0, s, c, 0, 0, 0, 1]; };
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const times = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => times(a, 1 / (Math.hypot(...a) || 1));
  const flat = m => !m ? I3 : Array.isArray(m[0]) ? [...m[0], ...m[1], ...m[2]] : m;
  const T3 = m => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
  const columns = (x, y, z) => [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]];
  // A frame with `out` as its z and `up` (made square to it) as its y.
  const frameOf = (up, out) => { const z = unit(out), y = unit(sub(up, times(z, dot(up, z)))); return columns(cross(y, z), y, z); };
  // Rotations as unit quaternions [w, x, y, z], to ease from one view to another.
  function quatOf(m) {
    const [a, b, c, d, e, f, g, h, i] = m, tr = a + e + i;
    if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; return [s / 4, (h - f) / s, (c - g) / s, (d - b) / s]; }
    if (a > e && a > i) { const s = Math.sqrt(1 + a - e - i) * 2; return [(h - f) / s, s / 4, (b + d) / s, (c + g) / s]; }
    if (e > i) { const s = Math.sqrt(1 + e - a - i) * 2; return [(c - g) / s, (b + d) / s, s / 4, (f + h) / s]; }
    const s = Math.sqrt(1 + i - a - e) * 2; return [(d - b) / s, (c + g) / s, (f + h) / s, s / 4];
  }
  const fromQuat = ([w, x, y, z]) => [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y), 2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x),
    2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)];
  function slerp(a, b, t) {
    let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
    if (d < 0) { b = b.map(c => -c); d = -d; }
    if (d > .9995) { const q = a.map((c, i) => c + (b[i] - c) * t), n = Math.hypot(...q); return q.map(c => c / n); }
    const angle = Math.acos(d), s = Math.sin(angle);
    return a.map((c, i) => c * Math.sin((1 - t) * angle) / s + b[i] * Math.sin(t * angle) / s);
  }
  // Light comes from the upper left of the screen and a little in front.
  const LIGHT = [-.55, -.83], LIGHT3 = unit([-.45, .62, .64]);

  // Tones of a colour, made once each (a canvas colour passes through the theme, which caches).
  const tones = new Map();
  function tone(hex, k) {
    k = Math.round(k * 20) / 20; const key = hex + k; let t = tones.get(key); if (t) return t;
    const n = parseInt(hex.slice(1, 7), 16);
    t = '#' + [n >> 16, n >> 8 & 255, n & 255].map(c => Math.round(k > 0 ? c + (255 - c) * k : c * (1 + k)).toString(16).padStart(2, '0')).join('');
    tones.set(key, t); return t;
  }

  // ── sizes ────────────────────────────────────────────────────────────────────────────────
  // Meters, with where each was looked up (links in tools/homepage/RED.md and the scale app):
  // a beagle puppy, drawn 28 cm at the shoulder (adult beagles are 13 to 15 in, AKC). A worker
  // honey bee is 12 to 15 mm long (PBS Nature), drawn 13 mm. A human hair is about 100 µm across
  // (Microbe Online). Ragweed pollen is about 20 µm. Fine dust is PM2.5 by definition. Coughs throw
  // droplets from under 5 µm to over 100 µm; drawn 140 µm. A cheek (buccal) cell is 47 to 73 µm
  // across with a nucleus of 7 to 9 µm (cytomorphometry of buccal smears, J. Cytology). E. coli is
  // about 2 µm long; Staphylococcus and Streptococcus cells about 1 µm (Microbe Online). A nuclear
  // pore complex is 120 nm across in vertebrates (BioNumbers 103695). Adenovirus is about 90 nm
  // (J. Virol. 2015); influenza and SARS-CoV-2 about 100 nm; rhinovirus about 30 nm; a ribosome
  // about 25 nm. A nucleosome is about 11 × 11 × 6 nm (Suau et al. 1977), its DNA wrapped 1.65
  // turns (Luger et al., Nature 1997). B-DNA is 2 nm across, 3.4 nm a turn (Rotel, Genetics).
  // The A–T pair's atoms follow the standard base geometry (Olson et al., J. Mol. Biol. 313, 2001,
  // as used by 3DNA), set so that adenine's N1 is 2.88 Å from thymine's N3, the ideal B-DNA
  // figure 3DNA gives. Water: O–H 95.7 pm, H–O–H 104.5° (Britannica). Van der Waals radii:
  // nitrogen 155 pm, oxygen 152 pm, hydrogen 120 pm (Bondi 1964). Nitrogen-14's charge radius,
  // 2.5582 fm (Angeli and Marinova 2013); the proton's, 0.84075 fm (CODATA 2022). A quark has
  // shown no size down to 0.43 × 10⁻¹⁸ m (ZEUS, Phys. Lett. B 757, 2016). The Planck length,
  // 1.616255 × 10⁻³⁵ m (CODATA 2018).
  const SIZES = { dog: .28, bee: 13e-3, hair: 100e-6, pollen: 20e-6, dust: 2.5e-6, droplet: 140e-6, cell: 55e-6, nucleus: 8.5e-6, ecoli: 2e-6, coccus: 1e-6,
    pore: 120e-9, adeno: 90e-9, flu: 100e-9, rhino: 30e-9, ribosome: 25e-9, nucleosome: 11e-9, dna: 2e-9, turn: 3.4e-9, hbond: .288e-9, oh: 95.7e-12, angle: 104.5,
    nitrogen: 155e-12, oxygen: 152e-12, hydrogen: 120e-12, nucleus14: 2.5582e-15, proton: .84075e-15, quark: .43e-18, weak: 2.5e-18, ligo: 1e-19, collider: 1.5e-20, neutrino: 4.7e-22, cosmic: 6.2e-28, gut: 2e-32, planck: 1.616255e-35 };
  const WATER = 3.34e28;                                            // molecules a cubic meter of liquid water
  // The street's framing as it hands over (red/street.js APPROACH): an eye 1.05 m up, 2.6 m from
  // a point 0.7 m over the sidewalk, where a 1.75 m figure would fill 70% of the frame's height.
  const HAND = { eye: 1.05, distance: 2.6, aim: .7 };
  const EYE = Math.hypot(HAND.distance, HAND.eye - HAND.aim), PITCH = Math.atan2(HAND.eye - HAND.aim, HAND.distance);
  // How much of the frame's height a 1.75 m figure fills at the street's last framing: 70% on a
  // wide screen; less on a tall one, so that the frame is never under about 2.4 m across and
  // the bicycle fits on a phone (Brandon, 2026-11-21, tests on his phone). red/street.js frames
  // the street by the same rule (`fill`).
  const fillOf = (w, h) => Math.min(.7, .742 * w / h);
  const FRAMING = (() => { const c = Math.cos(PITCH), s = Math.sin(PITCH), D = HAND.distance, E = HAND.eye, at = z => (D * s + (z - E) * c) / (D * c - (z - E) * s); return 1 / (at(1.75) - at(0)); })();

  // ── one frame's view ─────────────────────────────────────────────────────────────────────
  // A placed thing: local points (in its own units, `k` meters each, turned by `rot`) to the screen.
  function placed(view, pos, rot, k) {
    const N = mul(view.R, rot), A = N.map(x => x * k), o = apply(view.R, sub(pos, view.C));
    const v = p => [o[0] + A[0] * p[0] + A[1] * p[1] + A[2] * p[2], o[1] + A[3] * p[0] + A[4] * p[1] + A[5] * p[2], o[2] + A[6] * p[0] + A[7] * p[1] + A[8] * p[2]];
    const s = p => view.screen(v(p));
    // A point of the scene in this thing's own units.
    const local = q => times(apply(T3(rot), sub(q, pos)), 1 / k);
    // Where the line of sight through the middle of the frame meets this thing's plane z = 0.
    const middle = () => { const c = local(view.C), e = apply(T3(N), [0, 0, 1]); return Math.abs(e[2]) < .05 ? c : sub(c, times(e, c[2] / e[2])); };
    return { A, N, o, k, px: view.px * k, v, s, local, middle, view, rot, pos };
  }

  // The builder each thing draws itself with. Shapes go into `items`, painted far to near.
  // On the graphics card (red/sizes-gl.js, ?full=sizes, #531) the solids are recorded in `GLZ`
  // instead and drawn there with depth and lighting, and FULL lifts the counts and detail that
  // were cut for the 2D drawing's speed. The 2D drawing is unchanged without it.
  let SIZE = 0, GLZ = null, FULL = false;
  // The most runs of solids laid onto the 2D canvas in one frame (each is one copy of the card's picture).
  const RUNS = 8;                                                       // the span of the thing being built, for `fewest`
  // An electron cloud's dots on the card, made once for each seed: a direction and how far out
  // (a share of the cloud's radius) for each, and room for where they are this frame.
  const clouds = new Map();
  function cloudDots(seed, n) {
    let c = clouds.get(seed); if (c && c.n === n) return c;
    const unit = new Float32Array(n * 4), rnd = seeded(seed);
    for (let i = 0; i < n; i++) { const z = 2 * rnd() - 1, t = rnd() * TAU, ring = Math.sqrt(1 - z * z); unit[i * 4] = Math.cos(t) * ring; unit[i * 4 + 1] = Math.sin(t) * ring; unit[i * 4 + 2] = z; unit[i * 4 + 3] = -Math.log(1 - rnd() * .97) * .38; }
    clouds.set(seed, c = { n, unit, pts: new Float32Array(n * 4) }); return c;
  }
  function builder(pl, items, dims, names, alpha, focus, time) {
    const { A, px } = pl, P = pl.view.px;
    const B = { pl, time, alpha, focus, px };
    B.as = a => builder(pl, items, dims, names, a, focus, time);
    // The same items, from a frame at `at` (local) turned by `rot` within this one.
    B.child = (at, rot) => builder(placed(pl.view, add(pl.pos, apply(pl.rot, times(at, pl.k))), mul(pl.rot, rot), pl.k), items, dims, names, alpha, focus, time);
    // The same items, from a frame of its own: at `pos` (meters), turned by `rot`, `k` meters a unit.
    B.frame = (pos, rot, k, f = focus) => builder(placed(pl.view, pos, rot, k), items, dims, names, alpha, f, time);
    // A local point in meters, and a local turn as a turn of the scene.
    B.world = p => add(pl.pos, apply(pl.rot, times(p, pl.k)));
    B.turned = r => mul(pl.rot, r);
    // The way to the eye, in local axes.
    B.eye = () => apply(T3(pl.N), [0, 0, 1]);
    // An ellipsoid: centre, semi-axes, colour; o.q turns it in its own frame.
    B.e = (c, r, ink, o = {}) => {
      const M = o.q ? mul(A, o.q) : A, s = pl.s(c), f = s[3] * P;
      const b0 = [M[0] * r[0], M[1] * r[1], M[2] * r[2]].map(x => x * f), b1 = [M[3] * r[0], M[4] * r[1], M[5] * r[2]].map(x => -x * f);
      const xx = dot(b0, b0), xy = dot(b0, b1), yy = dot(b1, b1), m = (xx + yy) / 2, d = Math.sqrt(((xx - yy) / 2) ** 2 + xy * xy);
      const r1 = Math.sqrt(m + d), r2 = Math.sqrt(Math.max(0, m - d)), th = .5 * Math.atan2(2 * xy, xx - yy);
      if (r1 < .3 || (s[0] + r1 < -40 || s[0] - r1 > pl.view.w + 40 || s[1] + r1 < -40 || s[1] - r1 > pl.view.h + 40)) return;
      const a = alpha * (o.alpha ?? 1); if (a < .005) return;
      if (GLZ) { items.push({ z: s[2] + (o.bias || 0) * pl.k, g: GLZ.ellipsoid(pl.v(c), M, r, P, ink, a, r1) }); return; }
      items.push({ z: s[2] + (o.bias || 0) * pl.k, draw: ctx => blob(ctx, s[0], s[1], r1, Math.max(r2, .35), th, ink, a, o.flat) });
    };
    // A rod tapering from radius ra at a to rb at b, with round ends.
    B.k = (a, ra, b, rb, ink, o = {}) => {
      const p = pl.s(a), q = pl.s(b), r1 = ra * px * p[3], r2 = rb * px * q[3], R = Math.max(r1, r2); if (R < .25) return;
      if (Math.max(p[0], q[0]) + R < -40 || Math.min(p[0], q[0]) - R > pl.view.w + 40 || Math.max(p[1], q[1]) + R < -40 || Math.min(p[1], q[1]) - R > pl.view.h + 40) return;
      const al = alpha * (o.alpha ?? 1); if (al < .005) return;
      if (GLZ) { items.push({ z: (p[2] + q[2]) / 2 + (o.bias || 0) * pl.k, g: GLZ.rod(pl.v(a), Math.max(ra * px, .4), pl.v(b), Math.max(rb * px, .4), P, ink, al, R) }); return; }
      items.push({ z: (p[2] + q[2]) / 2 + (o.bias || 0) * pl.k, draw: ctx => rod(ctx, p[0], p[1], Math.max(r1, .3), q[0], q[1], Math.max(r2, .3), ink, al) });
    };
    // Rods along a path, radii at each point.
    B.chain = (pts, radii, ink, o) => { for (let i = 1; i < pts.length; i++) B.k(pts[i - 1], radii[i - 1], pts[i], radii[i], ink, o); };
    // A flat plate; lit by the way it faces.
    B.p = (pts, ink, o = {}) => {
      const a = alpha * (o.alpha ?? 1); if (a < .005) return;
      const s = pts.map(pl.s), v = pts.slice(0, 3).map(pl.v), n = unit(cross(sub(v[1], v[0]), sub(v[2], v[0])));
      const lit = Math.abs(dot(n, LIGHT3)), fill = o.plain ? ink : tone(ink, -.3 + .45 * lit), z = s.reduce((t, p) => t + p[2], 0) / s.length + (o.bias || 0) * pl.k;
      if (GLZ) {
        const V = pts.map(q => times(pl.v(q), P));
        items.push({ z, g: GLZ.plate(V, fill, a) });
        if (o.edge) items.push({ z, g: GLZ.line([...V, V[0]], o.edgeWidth ?? .8, o.edge, a * (o.edgeAlpha ?? .6)) });
        return;
      }
      items.push({ z, draw: ctx => { ctx.globalAlpha = a; ctx.fillStyle = fill; ctx.beginPath(); s.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fill();
        if (o.edge) { ctx.globalAlpha = a * (o.edgeAlpha ?? .6); ctx.strokeStyle = o.edge; ctx.lineWidth = o.edgeWidth ?? .8; ctx.stroke(); } } });
    };
    // A line through points, `wid` wide (local units), never thinner than o.min pixels.
    B.l = (pts, wid, ink, o = {}) => {
      const a = alpha * (o.alpha ?? 1); if (a < .005 || pts.length < 2) return;
      const s = pts.map(pl.s), lw = Math.max(o.min ?? .7, wid * px * s[0][3]), z = s.reduce((t, p) => t + p[2], 0) / s.length + (o.bias || 0) * pl.k;
      if (GLZ && !o.dash) { items.push({ z, g: GLZ.line(pts.map(q => times(pl.v(q), P)), lw, ink, a) }); return; }
      items.push({ z, draw: ctx => { ctx.globalAlpha = a; ctx.strokeStyle = ink; ctx.lineWidth = lw; ctx.lineCap = ctx.lineJoin = 'round'; if (o.dash) ctx.setLineDash(o.dash); ctx.beginPath(); s.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke(); if (o.dash) ctx.setLineDash([]); } });
    };
    // A flat disc (a circle in the plane of e1, e2) as a filled ellipse, painted by `paint`.
    B.disc = (c, e1, e2, radius, paint, z) => {
      const s = pl.s(c), a1 = pl.s(add(c, times(e1, radius))), a2 = pl.s(add(c, times(e2, radius)));
      const m = [a1[0] - s[0], a1[1] - s[1], a2[0] - s[0], a2[1] - s[1]];
      if (Math.abs(m[0] * m[3] - m[1] * m[2]) < .01) return;
      items.push({ z: z ?? s[2], draw: ctx => { ctx.save(); ctx.translate(s[0], s[1]); ctx.transform(m[0], m[1], m[2], m[3], 0, 0); paint(ctx); ctx.restore(); } });
    };
    // A soft shadow on the ground under a thing standing at local (x, 0, z).
    B.shadow = (x, z, rx, rz) => {
      const s = pl.s([x, 0, z]), a1 = pl.s([x + rx, 0, z]), a2 = pl.s([x, 0, z + rz]), m = [a1[0] - s[0], a1[1] - s[1], a2[0] - s[0], a2[1] - s[1]];
      if (Math.max(rx, rz) * px < 2 || Math.abs(m[0] * m[3] - m[1] * m[2]) < .01) return;
      items.push({ z: -1e30, draw: ctx => { ctx.save(); ctx.globalAlpha = alpha * .55; ctx.translate(s[0], s[1]); ctx.transform(m[0], m[1], m[2], m[3], 0, 0);
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, '#020504'); g.addColorStop(1, '#02050400'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fill(); ctx.restore(); } });
    };
    // Anything else, drawn at the depth of a local point.
    B.f = (c, draw, bias = 0) => { const s = pl.s(c), item = { z: s[2] + bias * pl.k, draw: ctx => draw(ctx, s) }; items.push(item); return item; };
    // An electron cloud round the local point c, r local units in radius (cloud(), below). On
    // the card its dots are spread through the sphere in depth, twelve times as many and fainter.
    B.cloud = (c, r, a, seed, time, ink, wash, dots, bias = 0) => {
      const s = pl.s(c), R = r * px;
      if (!GLZ) { items.push({ z: s[2] + bias * pl.k, draw: ctx => cloud(ctx, s[0], s[1], R * s[3], a, seed, time, ink, wash, dots) }); return; }
      const C = times(pl.v(c), P), n = dots * 12, { unit: U, pts } = cloudDots(seed, n);
      for (let i = 0, k = 0; i < n; i++, k += 4) {
        const d = (U[k + 3] + Math.sin(time * 3 + i) * .02) * R;
        pts[k] = C[0] + U[k] * d; pts[k + 1] = C[1] + U[k + 1] * d; pts[k + 2] = C[2] + U[k + 2] * d; pts[k + 3] = -.6;
      }
      items.push({ z: s[2] + bias * pl.k - 1e-9 * pl.k, g: GLZ.glow(C, R * 1.25, ink, a * .69 * .55 * wash) });
      items.push({ z: s[2] + bias * pl.k, g: GLZ.glows(pts, n, '#e6f3ff', a * .7 * .42, 0) });
    };
    // A dimension: feature points a and b, measured along the line between them, set out in
    // the direction `dir` to where dot(point, dir) = at. Text is the measured figure.
    B.dim = (a, b, dir, at, text, o = {}) => {
      const f = o.focus ?? focus; if (f < .02) return;
      const A2 = add(a, times(dir, at - dot(a, dir))), B2 = add(b, times(dir, at - dot(b, dir)));
      dims.push({ a: pl.s(a), b: pl.s(b), A: pl.s(A2), B: pl.s(B2), text, alpha: alpha * f, radius: o.radius, short: o.short, size: o.size ?? SIZE });
    };
    // A radius: from the centre c out to the edge point e.
    B.radius = (c, e, text, f = focus) => { if (f > .02) { const p = pl.s(c), q = pl.s(e); dims.push({ a: p, b: q, A: p, B: q, text, alpha: alpha * f, radius: true, size: SIZE }); } };
    B.name = (c, text, o = {}) => { const f = o.focus ?? focus; if (f > .02) names.push({ at: pl.s(c), lines: linesOf(text), alpha: alpha * f, leader: o.leader, size: o.size ?? SIZE, priority: o.priority, hitRadius: o.hitRadius, pickOnly: o.pickOnly, caption: o.caption ?? 1, body: o.body && pl.s(o.body) }); };
    return B;
  }
  // A shaded ellipse.
  function blob(ctx, x, y, r1, r2, th, ink, alpha, plain) {
    ctx.globalAlpha = alpha;
    if (plain || r1 < 1.5) { ctx.fillStyle = ink; ctx.beginPath(); ctx.ellipse(x, y, r1, r2, th, 0, TAU); ctx.fill(); return; }
    ctx.save(); ctx.translate(x, y); ctx.rotate(th); ctx.scale(r1, r2);
    const c = Math.cos(th), s = Math.sin(th), lx = LIGHT[0] * c + LIGHT[1] * s, ly = -LIGHT[0] * s + LIGHT[1] * c;
    const g = ctx.createRadialGradient(lx * .42, ly * .42, 0, 0, 0, 1);
    g.addColorStop(0, tone(ink, .26)); g.addColorStop(.55, ink); g.addColorStop(1, tone(ink, -.4));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fill(); ctx.restore();
  }
  // A rod: the outline round two circles, shaded across.
  function rod(ctx, x1, y1, r1, x2, y2, r2, ink, alpha) {
    const dx = x2 - x1, dy = y2 - y1, d = Math.hypot(dx, dy);
    if (d <= Math.abs(r1 - r2) + .01) { const big = r1 > r2; blob(ctx, big ? x1 : x2, big ? y1 : y2, Math.max(r1, r2), Math.max(r1, r2), 0, ink, alpha); return; }
    const a = Math.atan2(dy, dx), al = Math.acos(clamp((r1 - r2) / d, -1, 1));
    ctx.globalAlpha = alpha; ctx.beginPath(); ctx.arc(x1, y1, r1, a + al, a + TAU - al); ctx.arc(x2, y2, r2, a - al, a + al); ctx.closePath();
    const R = Math.max(r1, r2);
    if (R < 2.5) { ctx.fillStyle = ink; ctx.fill(); return; }
    let nx = -dy / d, ny = dx / d; if (nx * LIGHT[0] + ny * LIGHT[1] < 0) { nx = -nx; ny = -ny; }
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, g = ctx.createLinearGradient(mx + nx * R, my + ny * R, mx - nx * R, my - ny * R);
    g.addColorStop(0, tone(ink, .26)); g.addColorStop(.42, ink); g.addColorStop(1, tone(ink, -.4));
    ctx.fillStyle = g; ctx.fill();
  }
  const glow = (ctx, x, y, r, inner, alpha) => { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, inner); g.addColorStop(1, inner.slice(0, 7) + '00'); ctx.globalAlpha = alpha; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); };
  const ring = (ctx, x, y, r, alpha) => { ctx.globalAlpha = alpha; ctx.strokeStyle = '#c4fa79'; ctx.lineWidth = 1; ctx.setLineDash([3, 5]); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); ctx.setLineDash([]); };
  const fib = n => Array.from({ length: n }, (_, i) => { const z = 1 - 2 * (i + .5) / n, r = Math.sqrt(1 - z * z), t = i * 2.39996; return [Math.cos(t) * r, z, Math.sin(t) * r]; });
  const SIDES = [-1, 1];
  // How strongly a thing of `size` shows on a frame S meters across its shorter side.
  const presence = (size, S, out = [6, 14]) => { const f = size / S; return ease(Math.log(f / .004) / Math.log(4)) * (1 - ease(Math.log(f / out[0]) / Math.log(out[1] / out[0]))); };
  // 0 → 1 as the frame narrows from `from` to `to` meters.
  const narrowing = (S, from, to) => ease(Math.log(from / S) / Math.log(from / to));
  // In as the frame narrows from a to b, out from c to d.
  const between = (S, a, b, c, d) => narrowing(S, a, b) * (1 - narrowing(S, c, d));
  // An icosahedron's corners and faces (a virus's shell).
  const ICO = (() => {
    const p = (1 + Math.sqrt(5)) / 2, v = [[-1, p, 0], [1, p, 0], [-1, -p, 0], [1, -p, 0], [0, -1, p], [0, 1, p], [0, -1, -p], [0, 1, -p], [p, 0, -1], [p, 0, 1], [-p, 0, -1], [-p, 0, 1]].map(unit);
    const f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    return { v, f };
  })();
  function icosa(B, c, r, ink, turn, o = {}) {
    const V = ICO.v.map(p => add(c, times(apply(turn, p), r)));
    for (const [a, b, d] of ICO.f) B.p([V[a], V[b], V[d]], ink, { alpha: o.alpha, edge: tone(ink, .4), edgeAlpha: .5, edgeWidth: .6 });
    return V;
  }

  // ── the street: a man walking a beagle puppy past ───────────────────────────────────────
  // World meters: the frame's middle is 0.7 m over the sidewalk, 2.6 m from the eye. A man
  // walks his puppy past, right to left: where they are follows the scroll (the film's mark),
  // and their legs follow the ground they cover, so they stop when the visitor stops. The man is a meter further off than the puppy and a step ahead,
  // on a leash.
  const DOG = { tan: '#c98a4a', black: '#1e1a17', white: '#f2ece0', ear: '#7a4a26', collar: '#e0473c' };
  const MAN = { coat: '#34465f', trousers: '#2f3236', shoe: '#17181a', skin: '#c99a7a', hat: '#8a3a2e' };
  function street(B, t, view) {
    const S = view.S, show = 1 - narrowing(S, .8, .38); if (show < .01) return;
    // In the order of their size (Brandon, 2026-11-21: "bus ... then car bike human dog etc"; the
    // bus and the car are named in the street before the camera comes down, red/story.js): a
    // cyclist rides across first, then the man walks the puppy across, each at its own pace in
    // marks of the film; the birds come after them (`arrive`).
    const A = B.as(B.alpha * show);
    const bike = -(view.at - STREET.bike) / 16 * 4.6;
    if (Math.abs(bike) < 6) {
      const C = A.child([bike, 0, -1.7], rotY(Math.PI)), inFrame = 1 - ease((Math.abs(bike) / (S * view.hx) - .55) / .4);
      A.shadow(bike, -1.7, .95, .2);
      cyclist(C, (6 - bike) / .68, show * inFrame);
    }
    const x = -(view.at - STREET.walk) / 16 * 1.9, man = x - .95;
    if (x < -3.2 || x > 4.2) return;
    const seen = 1 - ease((Math.abs(x) / (S * view.hx) - .5) / .4);
    A.shadow(x, .3, .3, .14); A.shadow(man, -.7, .35, .25);
    const D = A.child([x, 0, .3], rotY(Math.PI)), M = A.child([man, 0, -.7], rotY(Math.PI));
    const hand = walker(M, (3.6 - man) / 1.5 * TAU);
    M.name([.16, 1.36, 0], 'Man walking the puppy · about 1.75 m tall', { size: 3, focus: show * (1 - ease((Math.abs(man) / (S * view.hx) - .5) / .4)), leader: true });
    puppy(D, t, (3.6 - x) / .5 * TAU, show * seen);              // named while it is in the frame
    // The leash, from his hand to the collar, sagging a little.
    const from = B.pl.local(M.world(hand)), to = B.pl.local(D.world([.19, .28, 0])), pts = [];
    for (let k = 0; k <= 12; k++) { const f = k / 12; pts.push([mix(from[0], to[0], f), mix(from[1], to[1], f) - Math.sin(f * Math.PI) * .1, mix(from[2], to[2], f)]); }
    A.l(pts, .012, DOG.collar, { min: 1 });
  }
  // When, in marks from the start of the zoom, the cyclist and the walkers are in the middle of
  // the frame, and when the birds and the rest in the air arrive: after the puppy.
  const STREET = { bike: 14, walk: 36, arrive: 42 };
  // A bicycle about 1.75 m long with 700c wheels (68 cm across with their tyres) and its rider,
  // in the bike's own axes (x ahead, y up). `roll`: how far the wheels have turned, radians.
  // The frame's shape and the rider are drawn.
  function cyclist(B, roll, focus) {
    const R = .34, ink = '#c9372c', dark = '#1b1d20', steel = '#9aa3a8', rear = [-.52, R, 0], front = [.52, R, 0], bb = [-.08, .3, 0], seat = [-.2, .84, 0], head = [.36, .88, 0];
    for (const c of [rear, front]) {
      const rim = []; for (let k = 0; k <= 28; k++) { const a = k / 28 * TAU; rim.push([c[0] + Math.cos(a) * R, c[1] + Math.sin(a) * R, 0]); }
      B.l(rim, .034, dark, { min: 1 });
      for (let k = 0; k < 6; k++) { const a = roll + k / 6 * Math.PI; B.l([[c[0] - Math.cos(a) * R * .93, c[1] - Math.sin(a) * R * .93, 0], [c[0] + Math.cos(a) * R * .93, c[1] + Math.sin(a) * R * .93, 0]], .006, steel, { min: .5, alpha: .7 }); }
    }
    for (const [a, b] of [[rear, bb], [bb, seat], [seat, head], [bb, [.34, .78, 0]], [rear, seat], [head, front]]) B.k(a, .017, b, .017, ink);
    B.k(head, .014, [.34, 1.02, 0], .014, dark); B.k([.34, 1.02, -.21], .013, [.34, 1.02, .21], .013, dark);
    B.k(seat, .014, [-.22, .95, 0], .014, dark); B.e([-.23, .97, 0], [.12, .028, .06], dark);
    // The rider: hips on the saddle, leaning to the bars, feet on the pedals half a turn apart.
    const hip = [-.2, 1.04, 0], shoulder = [.1, 1.47, 0], crank = roll * .45;
    for (const sd of SIDES) {
      const ph = crank + (sd > 0 ? 0 : Math.PI), foot = [bb[0] + Math.cos(ph) * .17, bb[1] + Math.sin(ph) * .17, sd * .1], h = [hip[0], hip[1], sd * .09];
      const dx = foot[0] - h[0], dy = foot[1] - h[1], d = Math.min(.89, Math.hypot(dx, dy)), a = Math.atan2(dy, dx) + Math.acos(d / .9), knee = [h[0] + Math.cos(a) * .45, h[1] + Math.sin(a) * .45, sd * .1];
      B.k(h, .08, knee, .062, MAN.trousers); B.k(knee, .058, foot, .044, MAN.trousers); B.e(add(foot, [.05, -.02, 0]), [.13, .045, .05], MAN.shoe);
      B.k([shoulder[0], shoulder[1], sd * .17], .05, [.34, 1.04, sd * .2], .036, '#2f6f8f');
    }
    B.k(hip, .15, shoulder, .16, '#2f6f8f');
    B.k(shoulder, .055, [.17, 1.58, 0], .05, MAN.skin); B.e([.2, 1.67, 0], [.1, .115, .09], MAN.skin); B.e([.19, 1.72, 0], [.125, .085, .105], '#e8e4d8', { bias: .02 });
    B.dim([-.86, 0, 0], [.86, 0, 0], [0, -1, 0], .12, '1.75 m', { size: 3, focus });
    B.name([.4, 1.0, 0], 'Bicycle · about 1.75 m long', { size: 3, focus, leader: true });
  }
  // A man 1.75 m tall in his own axes (x ahead, y up, z to his left), walking: one stride is
  // a cycle of `gait`. Gives back where his right hand is, holding the leash.
  function walker(B, gait) {
    const { coat, trousers, shoe, skin, hat } = MAN, bob = Math.abs(Math.cos(gait)) * .018;
    for (const side of SIDES) {
      const ph = side > 0 ? 0 : Math.PI, a = Math.sin(gait + ph) * .4, bend = Math.max(0, -Math.cos(gait + ph)) * .75;
      const hip = [0, .93 + bob, side * .09], knee = add(hip, [Math.sin(a) * .45, -Math.cos(a) * .45, 0]), k2 = a - bend, ankle = add(knee, [Math.sin(k2) * .43, -Math.cos(k2) * .43, 0]);
      B.k(hip, .082, knee, .064, trousers); B.k(knee, .06, ankle, .045, trousers);
      B.e(add(ankle, [.06, -.04, 0]), [.135, .048, .055], shoe, { q: rotZ(Math.max(0, k2) * -.4) });
    }
    B.e([0, 1.0 + bob, 0], [.12, .12, .17], trousers);
    B.e([.0, 1.25 + bob, 0], [.14, .29, .2], coat);
    B.e([.0, 1.04 + bob, 0], [.15, .13, .2], coat, { bias: .01 });                 // the coat's skirt
    B.k([0, 1.43 + bob, -.19], .07, [0, 1.43 + bob, .19], .07, coat);
    B.k([0, 1.45 + bob, 0], .055, [.01, 1.55 + bob, 0], .05, skin);
    B.e([.02, 1.64 + bob, 0], [.1, .115, .09], skin);
    B.e([0, 1.705 + bob, 0], [.104, .068, .094], hat, { bias: .02 });
    B.e([.118, 1.632 + bob, 0], [.02, .026, .016], tone(skin, -.12), { bias: .02 });
    for (const sd of SIDES) { B.e([.093, 1.665 + bob, sd * .036], [.008, .009, .008], '#1d1410', { bias: .03 }); B.e([.0, 1.64 + bob, sd * .09], [.024, .034, .012], skin); }
    let held = null;
    for (const side of SIDES) {
      const leash = side < 0, b = leash ? -.25 : -Math.sin(gait + (side > 0 ? 0 : Math.PI)) * .35, sh = [0, 1.41 + bob, side * .21];
      const elbow = add(sh, [Math.sin(b) * .3, -Math.cos(b) * .3, side * .02]), fb = b + (leash ? .9 : .25), hand = add(elbow, [Math.sin(fb) * .27, -Math.cos(fb) * .27, 0]);
      B.k(sh, .055, elbow, .048, coat); B.k(elbow, .046, hand, .04, coat); B.e(hand, [.045, .05, .035], skin);
      if (leash) held = hand;
    }
    return held;
  }
  // In his own axes: x ahead, y up, z to his left; meters. 28 cm at the shoulder.
  function puppy(B, t, gait, f) {
    const { tan, black, white } = DOG, bob = Math.abs(Math.sin(gait)) * .012;
    for (const [x, z, ph] of [[.13, .055, 0], [.13, -.055, Math.PI], [-.13, .055, Math.PI], [-.13, -.055, 0]]) {
      const s = Math.sin(gait + ph), lift = Math.max(0, -Math.cos(gait + ph)) * .03;
      const hip = [x, .19 + bob, z], knee = [x + s * .03 - (x < 0 ? .02 : 0), .1 + lift * .5, z], paw = [x + s * .07, .022 + lift, z];
      B.k(hip, .034, knee, .024, x > 0 ? white : tan); B.k(knee, .024, paw, .02, white);
      B.e(add(paw, [.012, -.008, 0]), [.03, .016, .022], white);
    }
    B.e([0, .2 + bob, 0], [.19, .085, .08], tan);
    B.e([-.02, .214 + bob, 0], [.14, .068, .078], black, { bias: .012, alpha: .92 }); // the saddle
    B.e([.13, .19 + bob, 0], [.07, .08, .07], white, { bias: .006 });               // the chest
    B.k([.15, .25 + bob, 0], .05, [.22, .31 + bob, 0], .045, tan);                    // the neck
    const ring = []; for (let k = 0; k <= 16; k++) { const a = k / 16 * TAU; ring.push([.19, .28 + bob + Math.sin(a) * .05, Math.cos(a) * .05]); }
    B.l(ring, .012, DOG.collar, { bias: .02 });
    B.e([.205, .225 + bob, 0], [.008, .012, .004], '#e8c46a', { bias: .06 });       // the tag
    B.e([.25, .335 + bob, 0], [.07, .064, .06], tan);                                 // the head
    B.e([.32, .312 + bob, 0], [.055, .034, .037], white, { bias: .01 });             // the muzzle
    B.e([.286, .37 + bob, 0], [.05, .012, .015], white, { bias: .03 });              // the blaze
    B.e([.374, .318 + bob, 0], [.014, .011, .013], '#2a1d17', { bias: .02 });        // the nose
    for (const s of SIDES) {
      B.e([.3, .35 + bob, s * .034], [.009, .009, .006], '#1d1410', { bias: .03 });
      B.e([.235, .29 + bob, s * .062], [.03, .072, .012], DOG.ear, { q: rotZ(.25), bias: .01 });
    }
    const wag = Math.sin(t * 14) * .07;
    B.k([-.18, .24 + bob, 0], .02, [-.25, .33 + bob, wag * .6], .015, tan); B.k([-.25, .33 + bob, wag * .6], .015, [-.29, .4 + bob, wag], .013, white);
    B.dim([-.06, 0, .08], [-.06, .285, .08], [-1, 0, 0], .42, '28 cm', { focus: f });
    B.name([.05, .48, 0], 'Beagle puppy · about 28 cm at the shoulder', { focus: f, leader: true });
  }

  // ── a pigeon and a sparrow circling, an oak leaf and an acorn falling ──────────────────────────
  // Meters, a bird's own axes: x ahead, y up, z to its left; L is its length, beak to tail.
  // Rock pigeon 30 to 36 cm long with wings 50 to 67 cm across; house sparrow 14 to 16 cm,
  // wings 19 to 25 cm (Cornell Lab, All About Birds). Their shapes and colours are drawn.
  const PIGEON = { L: .32, span: .6, flap: 9, body: '#8d96a2', breast: '#9aa1ab', wing: '#a4acb5', tip: '#3a3d42', bar: '#2b2c30', neck: '#5e8a70', head: '#7d8692', tail: '#7f8894', tailTip: '#2e3034', beak: '#2f2f2f', eye: '#e0892a', head_r: .085 };
  const SPARROW = { L: .16, span: .22, flap: 13, body: '#8c6a4a', breast: '#bcb5aa', wing: '#7a5236', tip: '#3b2a1e', bar: '#efe9df', neck: '#8d8d8d', head: '#8d8d8d', tail: '#5e4430', tailTip: '#4a3526', beak: '#3a3530', eye: '#1a1410', head_r: .1, bib: '#26221e' };
  function flier(B, t, K, a, f, name) {
    const L = K.L, H = B.as(B.alpha * a), q = x => times(x, L);
    const detail = ease((K.span * B.px - 13) / 53);
    H.e(q([-.015, 0, 0]), q([.275, .13, .12]), K.body);
    H.e(q([.11, -.028, 0]), q([.17, .115, .115]), K.breast);
    H.e(q([-.082, .052, 0]), q([.18, .092, .105]), tone(K.body, -.10));
    H.k(q([.08, .025, 0]), .099 * L, q([.286, .077, 0]), .071 * L, K.neck);
    H.e(q([.332, .081, 0]), q([K.head_r * 1.09, K.head_r, K.head_r * .95]), K.head);
    if (K.bib) H.e(q([.274, .007, 0]), q([.049, .052, .068]), K.bib);
    H.k(q([.397, .074, 0]), .022 * L, q([.496, .056, 0]), .002 * L, K.beak);
    for (const sd of SIDES) {
      H.e(q([.356, .099, sd * .073]), q([.017, .016, .011]), K.eye);
      if (detail > .01) {
        H.e(q([.359, .101, sd * .081]), q([.009, .009, .006]), '#1c1c1d', { alpha: detail });
        H.e(q([.364, .105, sd * .085]), q([.004, .003, .003]), '#d7e7e5', { alpha: detail });
        if (K === PIGEON) {
          H.e(q([.405, .083, sd * .010]), q([.027, .013, .015]), '#c4bab4', { alpha: detail });
          H.e(q([.232, .058, sd * .060]), q([.068, .049, .031]), '#547f79', { alpha: detail * .84 });
          H.l([q([.207, .016, sd * .078]), q([.240, .031, sd * .080]), q([.272, .053, sd * .066])],
            .014 * L, '#8a718b', { min: .35, bias: .01 * L, alpha: detail * .85 });
        }
        H.l([q([-.045, -.092, sd * .052]), q([-.158, -.126, sd * .064]), q([-.195, -.115, sd * .052])], .009 * L, '#9a6d61', { min: .4, alpha: detail });
      }
    }
    // The tail fans from one narrow root; the dark terminal band stays on each feather.
    for (let k = -3; k <= 3; k++) {
      const z = k * .027, tip = -.54 + Math.abs(k) * .012, y = -.008 - Math.abs(k) * .003;
      H.p([q([-.16, y, z * .35 - .016]), q([tip + .025, y, z - .019]), q([tip, y, z - .011]),
        q([tip + .004, y, z + .014]), q([tip + .032, y, z + .019]), q([-.15, y, z * .38 + .018])], tone(K.tail, k % 2 ? .02 : -.035));
      H.p([q([tip + .066, y + .002, z - .017]), q([tip + .014, y + .002, z - .015]),
        q([tip + .006, y + .002, z + .012]), q([tip + .063, y + .002, z + .017])], K.tailTip, { bias: .004 * L, alpha: .8 });
    }
    const phase = t * K.flap + (K === PIGEON ? .78 : 1.6), glide = ease((Math.sin(t * .89 + K.L * 12) + .2) / .85);
    const beat = Math.sin(phase) * (.87 - .50 * glide) + glide * .11, half = K.span / (2 * L);
    for (const sd of SIDES) {
      const fold = Math.sin(phase - .68) * (.50 - .25 * glide);
      const P = (x, u, rise = 0) => {
        const z = .062 + (half - .062) * u, angle = beat + fold * ease((u - .38) / .62);
        return q([x, z * Math.sin(angle) + .048 * Math.sin(Math.PI * u) + rise, sd * z * Math.cos(angle)]);
      };
      H.p([P(.115, 0), P(.20, .24), P(.18, .42), P(.10, .58), P(-.045, .66),
        P(-.194, .61), P(-.254, .43), P(-.245, .27), P(-.195, .11), P(-.14, 0)], K.wing);
      // Outer primaries sweep backwards. Rounded secondaries overlap from root to wrist.
      for (let k = 0; k < 8; k++) {
        const u = k / 7, start = .31 + .29 * u, end = .52 + .48 * u, tip = -.256 + .16 * u;
        const feather = [P(.107 - .04 * u, start), P(-.02, (start + end) / 2 + .035), P(tip + .042, end + .008),
          P(tip, end), P(tip + .014, end - .038), P(-.076, (start + end) / 2 - .035)];
        H.p(feather, tone(K.tip, .03 + (k % 3) * .065), { alpha: .87, bias: .006 * L });
      }
      if (detail > .01) {
        for (let k = 0; k < 7; k++) {
          const u = .04 + k * .058;
          H.p([P(.104, u), P(.078, u + .078), P(-.151, u + .138), P(-.204, u + .102), P(-.171, u + .065)],
            tone(K.wing, -.05 + .065 * (k % 3)), { bias: .011 * L, alpha: detail * .82 });
        }
        H.l([P(.034, .14, .007), P(.016, .29, .011), P(-.023, .45, .008)], .022 * L, K.bar, { min: .4, alpha: detail * .92, bias: .02 * L });
        H.l([P(-.065, .16, .007), P(-.084, .31, .011), P(-.124, .46, .008)], .026 * L, K.bar, { min: .4, alpha: detail * .94, bias: .02 * L });
      }
    }
    H.dim(q([-.55, -.22, 0]), q([.48, -.22, 0]), [0, -1, 0], -.3 * L, Math.round(L * 100) + ' cm', { focus: f });
    // The explorer also picks the bird by this point and diameter. Use its body centre and
    // real wingspan there so tapping the nearby pigeon cannot select empty air around a sparrow.
    const street = H.pl.view.explorer;
    H.name(q(street ? [0, .06, 0] : [.1, .5, 0]), name, { focus: f, leader: true, size: street ? K.span : undefined });
  }
  function pigeon(B, t, view) {
    // The explorer draws its pigeon in the street camera, perched on the barrier.
    if (view.explorer) return;
    const a = between(view.S, 7, 4, .78, .58); if (a > .01) flier(B, t, PIGEON, a, B.focus, 'Rock pigeon · about 32 cm, wings 60 cm across'); }
  function sparrow(B, t, view) {
    // The explorer has no sparrow (Brandon, 2026-11-30: "remove the other bird").
    if (view.explorer) return;
    const a = between(view.S, 3, 1.8, .36, .27); if (a > .01) flier(B, t, SPARROW, a, B.focus, 'House sparrow · about 16 cm long'); }
  // How the things in the air move (Brandon, 2026-11-21: "how things come in and where they are
  // placed like the birds flying in and the mosquito it feels kinda clunky"). None crosses the
  // frame with the scroll any more. Each has its own place in the street's air, round the point
  // the zoom closes on, and moves by the clock: the birds circle it, the smaller the closer, the
  // leaf spirals down, the bee and the mosquito hover beside it. So all of them are there
  // together from the start, each is whole in the frame at its own stop, and the frame leaves
  // each behind as it narrows. Their paths and speeds are drawn (the birds fly far slower than
  // birds do). Each gives where it is (meters from that point: x right, y up, z toward the eye),
  // its axes, and how much it shows.
  const heading = (v, bank) => { const X = unit(v), Z = unit(cross(X, [0, 1, 0])), Y = cross(Z, X); return mul([X[0], Y[0], Z[0], X[1], Y[1], Z[1], X[2], Y[2], Z[2]], rotX(bank)); };
  const circling = ({ r, y = 0, period, phase = 0, tilt = .16, dir = 1, bank = .3 }) => time => {
    const th = dir * time / period * TAU + phase, c = Math.cos(th), sn = Math.sin(th), st = Math.sin(tilt), ct = Math.cos(tilt);
    return { at: [r * c, y - r * sn * st + Math.sin(time * .9 + phase) * r * .04, r * sn * ct], rot: heading([-sn * dir, -c * st * dir, c * ct * dir], -bank * dir), show: 1 };
  };
  const FLY = {
    pigeon: circling({ r: .42, y: .05, period: 11, phase: .6 }),
    sparrow: circling({ r: .19, y: -.02, period: 7, phase: 3.4, dir: -1 }),
    // The leaf comes down a slow spiral, turning, and starts again from the top.
    leaf: time => {
      const u = (time / 18) % 1, th = time / 9 * TAU, r = .11;
      return { at: [r * Math.cos(th), .09 - u * .18, r * Math.sin(th) * .8], rot: mul(mul(rotY(-th), rotX(-.6 + .3 * Math.sin(time * 1.3))), rotZ(.5 * Math.sin(time * .8))), show: ease(u / .08) * (1 - ease((u - .92) / .08)) };
    },
    // The acorn drops beside it, slowly, tumbling, and starts again from the top.
    acorn: time => { const u = (time / 7 + .4) % 1; return { at: [-.034, .05 - u * .1, .01], rot: mul(rotZ(.5 + time * .9), rotX(time * .6)), show: ease(u / .1) * (1 - ease((u - .9) / .1)) }; },
    // The dandelion seed drifts where it is, swaying.
    dandelion: time => ({ at: [-.0085 + Math.sin(time * .4) * .0016, .0115 + Math.sin(time * .63) * .001, Math.cos(time * .5) * .001], rot: rotZ(Math.sin(time * .7) * .16), show: 1 }),
    // The bee and the mosquito hover beside the point, heads toward it, drifting a little.
    bee: time => ({ at: [.0098 + Math.sin(time * .7) * .0012, .0046 + Math.sin(time * 1.1) * .0008, .001 + Math.cos(time * .5) * .001], rot: mul(rotY(Math.PI - .45), rotZ(Math.sin(time * .8) * .06)), show: 1 }),
    mosquito: time => ({ at: [-.0082 + Math.sin(time * 1.3) * .0005, -.0066 + Math.sin(time * 2.3) * .0004, .0015 + Math.sin(time * 1.9) * .0004], rot: mul(rotY(.5), rotZ(.1 + Math.sin(time * 1.7) * .06)), show: 1 }),
  };
  // An oak leaf (Brandon, 2026-11-21: "who the fuck knows what a ginkgo leaf is just make it oak
  // or something normal"): about 12 cm long, with rounded lobes, in its autumn brown, turning
  // as it falls. Oaks are among New York's commonest street trees. The outline is drawn: four
  // lobes a side.
  const OAK = (() => {
    const L = .12, side = [];
    for (let k = 0; k <= 44; k++) { const u = k / 44, half = L * .3 * Math.sin(Math.PI * Math.min(1, u * 1.04) ** .85) ** .6 * (.42 + .58 * Math.abs(Math.sin(u * Math.PI * 4.5 + .2)) ** .7); side.push([half, u * L]); }
    return { L, out: [...side, ...side.slice().reverse().map(([x, y]) => [-x, y])] };
  })();
  // In the explorer the camera can pass a flier at any angle. Its silhouette
  // resolves from its actual screen size and leaves through the viewport or
  // the focal depth, independently of when its caption has room.
  function flierOpacity(B, length) {
    const center = B.pl.s([0, 0, 0]), pixels = length * B.px * center[3];
    const depth = Math.abs(center[2]) / B.pl.view.W;
    return ease((pixels - .35) / 3.2) * (1 - ease((depth - 1.2) / 1.8));
  }
  const OAK_NAME = 'Oak leaf · about 12 cm long';
  // The blade is a tilted sheet. Keep its real outline, veins and camera-space depth
  // together, including when another specimen crosses only one lobe.
  function leaf(B, t, view) {
    const { pl } = B, L = OAK.L, center = pl.s([0, 0, 0]);
    const a = B.alpha * (view.explorer ? ease((L * B.px * center[3] - .35) / 3.2) : between(view.S, 2, 1.2, .14, .1));
    if (a < .005 || !inView(view, center[0], center[1], L * 1.15 * B.px * center[3])) return;
    const blade = OAK.out.map(([x, y]) => pl.s([x, y, 0])), veins = [];
    function vein(a, b, width, ink, opacity, min) {
      const p = pl.s([...a, 0]), q = pl.s([...b, 0]);
      veins.push({ p, q, width: Math.max(min, width * B.px * p[3]), ink, opacity });
    }
    vein([0, -.025], [0, L * .97], .0014, '#7c4718', 1, .6);
    for (let k = 0; k < 4; k++) for (const side of SIDES) {
      const y = L * (.16 + k * .2);
      vein([0, y], [side * L * .2, y + L * .09], .0007, '#8f5520', .8, .5);
    }
    const normal = [pl.N[2], pl.N[5], pl.N[8]], plane = dot(normal, pl.o);
    const color = tone('#b9722c', -.3 + .45 * Math.abs(dot(normal, LIGHT3)));
    const handNormal = apply(view.R, SKIN.U), handOrigin = apply(view.R, sub(SKIN.P0, view.C));
    const handSide = p => dot(handNormal, sub(p, handOrigin));
    const corners = [[-.05,-.029],[.05,-.029],[.05,.124],[-.05,.124]].map(([x,y]) => pl.v([x,y,0]));
    const points = [...blade, veins[0].p], low = Math.min(...points.map(p => p[2])), high = Math.max(...points.map(p => p[2]));
    // As the close focus physically passes the leaf, the near limit cuts across its
    // tilted blade. Only this narrow moving edge fades; the interior still blocks light.
    const near = view.explorer ? 4.25 * view.S : Infinity, transition = .24 * view.S;
    if (low >= near) return;
    const exposure = z => 1 - ease((z - (near - transition)) / transition);
    const bounds = [Math.min(...points.map(p => p[0])), Math.min(...points.map(p => p[1])), Math.max(...points.map(p => p[0])), Math.max(...points.map(p => p[1]))];
    if (bounds[2] < -2 || bounds[0] > view.w + 2 || bounds[3] < -2 || bounds[1] > view.h + 2) return;
    function bladeDepth(x, y) {
      const xy = (normal[0] * (x - view.cx) + normal[1] * (view.cy - y)) / view.px;
      return (plane - xy) / (normal[2] - xy / view.D);
    }
    function handHides(x, y, z = bladeDepth(x,y)) {
      if (!view.handCovers) return false;
      const unit = (1 - z / view.D) / view.px;
      return handSide([(x-view.cx)*unit,(view.cy-y)*unit,z]) < 0 && view.handCovers(x,y);
    }
    function coverage(x, y, z) {
      if (x < bounds[0] || y < bounds[1] || x > bounds[2] || y > bounds[3] || z >= high) return 0;
      const depth = bladeDepth(x,y);
      if (!Number.isFinite(depth) || depth <= z + 1e-7 || depth >= near) return 0;
      let inside = false, distance = Infinity;
      for (let j = 0, i = blade.length - 1; j < blade.length; i = j++) {
        const p = blade[i], q = blade[j], dx = q[0] - p[0], dy = q[1] - p[1];
        if ((p[1] > y) !== (q[1] > y) && x < p[0] + dx * (y - p[1]) / dy) inside = !inside;
        const u = clamp(((x - p[0]) * dx + (y - p[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1);
        distance = Math.min(distance, (x - p[0] - u * dx) ** 2 + (y - p[1] - u * dy) ** 2);
      }
      return inside && !handHides(x,y,depth) ? a * exposure(depth) * ease(Math.sqrt(distance) / 2) : 0;
    }
    function draw(ctx, opacity) {
      ctx.globalAlpha = opacity; ctx.fillStyle = color; ctx.beginPath();
      blade.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
      ctx.closePath(); ctx.fill(); ctx.globalAlpha = opacity * .8;
      ctx.strokeStyle = '#7c4718'; ctx.lineWidth = 1; ctx.stroke(); ctx.lineCap = ctx.lineJoin = 'round';
      for (const v of veins) {
        ctx.globalAlpha = opacity * v.opacity; ctx.strokeStyle = v.ink; ctx.lineWidth = v.width;
        ctx.beginPath(); ctx.moveTo(v.p[0], v.p[1]); ctx.lineTo(v.q[0], v.q[1]); ctx.stroke();
      }
    }
    view.leaf = { coverage, handHides, low, high, near, transition, exposure, corners, draw, a, handSide };
    const H = B.as(a * exposure(center[2]));
    H.dim([0, 0, 0], [0, L, 0], [1, 0, 0], L * .42, '12 cm', { focus: B.focus });
    H.name([0, L * 1.05, 0], OAK_NAME, { focus: B.focus, leader: true });
  }
  // Clip a plane in camera coordinates before projecting it, so the same mask applies
  // to the solid silhouette, its outline and all its veins on both renderers.
  function clipLeaf(polygon, distance) {
    const result = [];
    for (let j = 0, i = polygon.length - 1; j < polygon.length; i = j++) {
      const a = polygon[i], b = polygon[j], da = distance(a), db = distance(b);
      if ((da >= 0) !== (db >= 0)) result.push(add(a, times(sub(b,a), da / (da-db))));
      if (db >= 0) result.push(b);
    }
    return result;
  }
  function paintLeaf(items, view, behindHand = false) {
    const leaf = view.leaf;
    if (!leaf) return;
    const { low, high, near, transition } = leaf;
    let corners = leaf.corners, handCut = false;
    if (view.drawHand) {
      const outside = p => (behindHand ? -1 : 1) * leaf.handSide(p);
      if (!corners.every(p => outside(p) >= 0)) {
        corners = clipLeaf(corners, outside);
        if (corners.length < 3) return;
        handCut = true;
      }
    }
    const end = Math.min(high, near);
    const crossed = items.filter(it => it.z > low && it.z < end).map(it => it.z).sort((a,b) => a-b);
    const cuts = [low];
    // Group neighboring primitive depths to subpixel precision. Limit the number of
    // Canvas/WebGL crossings when thousands of hairs occupy the same narrow band.
    if (crossed.length) {
      const step = Math.max(.00005 * view.S, (crossed[crossed.length-1] - crossed[0]) / 20);
      for (const z of crossed) if (z - cuts[cuts.length-1] > step) cuts.push(z);
    }
    if (near - transition < end) for (let i = 0; i < 6; i++) {
      const z = near - transition + i * transition / 6;
      if (z > low && z < end) cuts.push(z);
    }
    cuts.push(end); cuts.sort((a,b) => a-b);
    for (let i = 1; i < cuts.length; i++) {
      const lo = cuts[i-1], hi = cuts[i], z = (lo+hi)/2, a = leaf.a * leaf.exposure(z);
      if (a < .005) continue;
      let clip = null;
      if (handCut || lo > low || hi < high) {
        let polygon = lo > low ? clipLeaf(corners,p => p[2]-lo) : corners;
        if (hi < high) polygon = clipLeaf(polygon,p => hi-p[2]);
        if (polygon.length < 3) continue;
        clip = polygon.map(view.screen);
      }
      items.push({ z, barrier: true, draw: ctx => {
        if (clip) {
          ctx.save(); ctx.beginPath();
          clip.forEach((p,i) => i ? ctx.lineTo(p[0],p[1]) : ctx.moveTo(p[0],p[1]));
          ctx.closePath(); ctx.clip();
        }
        leaf.draw(ctx,a);
        if (clip) ctx.restore();
      } });
    }
  }
  // An acorn, the oak's seed: about 2.5 cm long, in millimeters, its cup uppermost, falling.
  function acorn(B, t, view) {
    const a = view.explorer ? flierOpacity(B, 25) : between(view.S, .5, .3, .03, .022); if (a < .01) return;
    const H = B.as(B.alpha * a);
    H.e([0, -3, 0], [8, 11, 8], '#9a6a32'); H.e([0, -13.4, 0], [1.2, 1.6, 1.2], '#6e4a22');
    H.e([0, 5.5, 0], [9, 5.2, 9], '#6b5234', { bias: .5 }); H.k([0, 9, 0], 1, [.6, 13.5, 0], .8, '#5a4428');
    H.dim([0, -14.5, 0], [0, 11, 0], [1, 0, 0], 13, '2.5 cm', { focus: B.focus });
    H.name([0, 14, 0], 'Acorn · an oak’s seed, about 2.5 cm', { focus: B.focus, leader: true });
  }
  // A dandelion seed, in millimeters: the seed itself about 3 mm, hanging from a parachute of
  // about a hundred bristles some 12 mm across (40 are drawn), drifting.
  const PAPPUS = fib(80).filter(d => d[1] > .12 && d[1] < .75).slice(0, 40);
  // All of its about 100 bristles, on the card (FULL).
  const PAPPUS_ALL = fib(320).filter(d => d[1] > .12 && d[1] < .75).slice(0, 100);
  function dandelion(B, t, view) {
    // In the explorer it leaves the frame as the zoom passes it, at about 2 cm, rather than fading.
    const a = view.explorer ? flierOpacity(B, 12) : between(view.S, .25, .13, 9e-3, 6e-3); if (a < .01) return;
    const H = B.as(B.alpha * a);
    for (const d of FULL ? PAPPUS_ALL : PAPPUS) H.l([[0, 0, 0], times(unit([d[0], d[1] * .6, d[2]]), 6.2)], .05, '#f4f1e6', { min: .5, alpha: .75 });
    H.l([[0, 0, 0], [0, -8.2, 0]], .09, '#d9d2b8', { min: .6 });
    H.k([0, -8, 0], .35, [0, -11, 0], .5, '#8a6a3c');
    H.dim([-6, 3.4, 0], [6, 3.4, 0], [0, 1, 0], 6.5, '12 mm', { focus: B.focus });
    H.name([0, -9.5, 0], 'Dandelion seed · 3 mm, under its parachute', { focus: B.focus, leader: true, body: [0, -9, 0] });
  }

  // ── a honey bee ──────────────────────────────────────────────────────────────────────────
  // Millimeters, the bee's own axes: x ahead, y up, z to its side. 13 mm from the sting to the
  // front of the head. Hovering, its wings a blur of four positions.
  const FUZZ = fib(90);
  function bee(B, t, view) {
    // The explorer's bee is drawn close (beeNear), and leaves the frame rather than fading.
    if (view.explorer) return beeNear(B, t, view);
    const S = view.S, a = between(S, .6, .3, 1.3e-2, 9e-3); if (a < .01) return;
    const H = B.as(B.alpha * a);
    const leg = '#2a2016', amber = '#d8962e', dark = '#2a1f14';
    for (const s of SIDES) for (let k = 0; k < 3; k++) {
      const hip = [2.2 - k * .8, -1.3, s * .7], knee = [2.6 - k * 1.5, -2.6, s * 2.1], foot = [3.1 - k * 2.4, -3.7 - (k === 2 ? .4 : 0), s * 2.5 + Math.sin(t * 2 + k) * .1];
      H.k(hip, .22, knee, k === 2 ? .3 : .17, leg); H.k(knee, k === 2 ? .3 : .15, foot, .08, leg);
    }
    H.e([-3.3, -.2, 0], [3.4, 2.15, 2.15], amber);
    for (let k = 0; k < 4; k++) { const x = -1.3 - k * 1.25, r = 2.15 * Math.sqrt(Math.max(.05, 1 - ((x + 3.3) / 3.4) ** 2)) + .06; H.e([x, -.2, 0], [.36, r, r], dark, { bias: .3 }); }
    H.e([-6.1, -.3, 0], [.8, .95, .95], dark, { bias: .2 });
    H.k([-6.6, -.4, 0], .14, [-7.2, -.55, 0], .03, dark);
    H.k([-.1, -.1, 0], .5, [.5, 0, 0], .6, '#3a2a18');
    H.e([1.8, .1, 0], [2.0, 1.9, 1.9], '#7d5426');
    const hairDetail = ease((B.px * .1 - .36) / .9);
    if (hairDetail > .01) for (const d of FUZZ) { const c = [1.8, .1, 0]; H.l([add(c, times(d, 1.8)), add(c, times(add(d, [0, .15, 0]), 2.25))], .03, '#d8b06a', { alpha: .45 * hairDetail, min: .5, bias: .1 }); }
    H.e([4.5, 0, 0], [1.2, 1.55, 1.75], '#2c2118');
    for (const s of SIDES) {
      H.e([4.6, .35, s * 1.35], [.95, 1.2, .45], '#14100c', { bias: .2 });
      H.chain([[5.3, .9, s * .4], [6.2, 2.3, s * .8], [7.3, 1.9, s * 1.4]], [.12, .1, .08], leg);
      // The wings: fore and hind, a blur of four strokes.
      for (const [root, len, wide] of [[[1.9, 1.5, s * .9], 9, 3], [[1.0, 1.4, s * .8], 6.2, 2.1]]) for (let n = 0; n < 4; n++) {
        const up = Math.sin(t * 41 + n * 1.6) * .6 + (n - 1.5) * .25, span = unit([-.82, .2 + up * .5, s * .6]), chord = unit(cross([0, 1, 0], span)), outline = [];
        for (let j = 0; j < 14; j++) { const th = j / 14 * TAU, u = len / 2 + len / 2 * Math.cos(th), v = wide / 2 * Math.sin(th) * (1 - .25 * Math.cos(th)); outline.push(add(root, add(times(span, u), times(chord, v)))); }
        H.p(outline, '#e4f1ff', { alpha: .1, plain: true, edge: '#9aa59a', edgeAlpha: .22, edgeWidth: .5, bias: 2 });
      }
    }
    H.dim([-7.2, -.55, 0], [5.7, 0, 0], [0, -1, 0], 5.4, '13 mm', { focus: B.focus });
    H.name([.5, 4.3, 0], 'Western honey bee worker · 12 to 15 mm', { focus: B.focus, leader: true, body: [1.75, .22, 0] });
  }

  // ── a mosquito, hovering by the bee ────────────────────────────────────────────────────
  // Millimeters along local x: Culex pipiens, about 5 mm from head to the tip of the abdomen,
  // legs longer than the body, two narrow wings (drawn as a blur).
  function mosquito(B, t, view) {
    if (view.explorer) return mosquitoNear(B, t, view);
    const S = view.S, a = between(S, .2, .1, 7e-3, 4.5e-3); if (a < .01) return;
    const H = B.as(B.alpha * a), body = '#8a7a62', dark = '#4a3f30';
    H.k([-3.6, -.1, 0], .22, [-.3, .05, 0], .38, body);                 // abdomen
    H.e([.4, .15, 0], [.75, .6, .55], dark);                              // thorax
    H.e([1.35, .05, 0], [.32, .3, .3], dark);                             // head
    H.k([1.6, 0, 0], .06, [3.2, -.35, 0], .02, dark);                     // proboscis
    for (const s of SIDES) {
      for (let k = 0; k < 3; k++) { const hip = [.6 - k * .35, -.2, s * .3], knee = [1.6 - k * 2.2, -1.6, s * 2.2], foot = [2.6 - k * 4.2, -4.2, s * 3.2]; H.k(hip, .05, knee, .04, dark); H.k(knee, .04, foot, .02, dark); }
      for (let n = 0; n < 3; n++) {
        const up = Math.sin(t * 60 + n * 2.1) * .5, root = [.5, .5, s * .2], span = unit([-.9, .25 + up, s * .5]), chord = unit(cross([0, 1, 0], span)), outline = [];
        for (let j = 0; j < 12; j++) { const th = j / 12 * TAU, u = 1.6 + 1.6 * Math.cos(th), v = .4 * Math.sin(th); outline.push(add(root, add(times(span, u), times(chord, v)))); }
        H.p(outline, '#e4f1ff', { alpha: .1, plain: true, edge: '#9aa59a', edgeAlpha: .2, edgeWidth: .5, bias: 1 });
      }
    }
    H.dim([-3.6, -.1, 0], [1.6, 0, 0], [0, 1, 0], 1.6, '5 mm', { focus: B.focus });
    H.name([-1.5, 1.2, 0], 'Mosquito · about 5 mm long', { focus: B.focus, leader: true });
  }

  // ── the explorer: the air over the walker's hand, from the bee down to the skin ─────────────
  // Brandon, 2026-12-01: "the mosquito fades away while the size remains and it seems a little
  // empty going into the bee". The fliers used to sit in the street's axes round a point 0.7 mm
  // over the skin, and in those axes the mosquito was 3.5 mm inside the hand: the skin, fading in
  // over it, hid it while its name and measure (drawn over everything) stayed. In the explorer
  // they now sit in the axes of the air over the skin (AIR_ROT: x to the right of the frame, y up
  // it, z out of the skin toward the eye), each at its own height above the skin, and none fades
  // out as the frame narrows: each leaves the frame as the zoom passes it.
  // `at` is meters from the point 0.7 mm over the skin where the zoom goes in; `rot`, in AIR_ROT.
  // The leaf and the acorn, in the street's axes as in the film, but without fading while in the
  // frame: the leaf comes down its spiral and is lifted back up by an eddy of the wind between the
  // buildings, and the acorn drops at the speed a dropped acorn falls (it falls a meter in about
  // half a second), starting and ending its drop out of the frame.
  const settle = u => u < .72 ? ease(u / .72) : 1 - ease((u - .72) / .28);
  const FLY_EXPLORER = {
    leaf: time => {
      const u = (time / 18) % 1, th = time / 9 * TAU, r = .11;
      return { at: [r * Math.cos(th), .09 - settle(u) * .18, r * Math.sin(th) * .8], rot: mul(mul(rotY(-th), rotX(-.6 + .3 * Math.sin(time * 1.3))), rotZ(.5 * Math.sin(time * .8))), show: 1 };
    },
    acorn: time => { const s = ((time / 9 + .4) % 1) * 9, fall = Math.min(1, .5 * 9.8 * s * s / 1.1); return { at: [-.034, .55 - fall * 1.1, .01], rot: mul(rotZ(.5 + time * 6), rotX(time * 4)), show: 1 }; },
  };
  // A pose in those axes: heading in the frame, nose up toward the eye by `pitch`, rolled by `roll`.
  function poseX(heading, pitch, roll) {
    const cp = Math.cos(pitch), sp = Math.sin(pitch), x = [Math.cos(heading) * cp, Math.sin(heading) * cp, sp];
    const y = unit(sub([0, 0, 1], times(x, sp))), z = cross(x, y), c = Math.cos(roll), s = Math.sin(roll), y2 = add(times(y, c), times(z, s));
    return columns(x, y2, cross(x, y2));
  }
  const NEAR = {
    // The bee hovers 5 mm over the skin, facing left, its head about 3 mm up and to the right of
    // the point the zoom goes into and turned a little so that the eye nearer that point faces
    // the camera: the zoom passes close by its head, which fills much of the frame from about
    // 2 cm down to 5 mm, and leaves it at about 3.5 mm. It drifts a fraction of a millimeter, as
    // a hovering bee does.
    bee: time => ({ at: [.0073 + Math.sin(time * .83) * 1.6e-4 + Math.sin(time * 2.1) * 4e-5, .0047 + Math.sin(time * 1.21 + 1) * 1.3e-4, .0044 + Math.sin(time * .67) * 1.5e-4],
      rot: poseX(Math.PI * 1.11 + Math.sin(time * .57) * .04, .16 + Math.sin(time * 1.07) * .02, .62 + Math.sin(time * .79) * .03), show: 1 }),
    mosquito: time => ({ at: [-.0066 + Math.sin(time * 1.3) * 3e-4, -.0057 + Math.sin(time * 2.3) * 2.5e-4, .0025 + Math.sin(time * 1.9) * 2e-4],
      rot: poseX(.72 + Math.sin(time * 1.7) * .06, .2, -.35), show: 1 }),
    dandelion: time => ({ at: [-.0105 + Math.sin(time * .4) * 6e-4, .0062 + Math.sin(time * .63) * 4e-4, .0033], rot: rotZ(Math.sin(time * .7) * .16), show: 1 }),
  };
  // The convex hull of screen points (monotone chain).
  function hullOf(pts) {
    const P = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], hi = [];
    for (const p of P) { while (lo.length > 1 && turn(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
    for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; while (hi.length > 1 && turn(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p); }
    return lo.slice(0, -1).concat(hi.slice(0, -1));
  }
  // A colour lit or shaded by k (-1 to 1), in finer steps than `tone`, so a mesh shades smoothly.
  const shades = new Map();
  function shade(hex, k) {
    k = Math.round(clamp(k, -.9, .9) * 64) / 64; const key = hex + k; let c = shades.get(key); if (c) return c;
    const n = parseInt(hex.slice(1, 7), 16);
    c = '#' + [n >> 16, n >> 8 & 255, n & 255].map(v => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)).toString(16).padStart(2, '0')).join('');
    if (shades.size < 4000) shades.set(key, c); return c;
  }
  // The screen ellipse of an ellipsoid (centre c, semi-axes r, turned by q in its frame).
  function ellipseOf(pl, c, r, q) {
    const M = q ? mul(pl.A, q) : pl.A, s = pl.s(c), f = s[3] * pl.view.px;
    const b0 = [M[0] * r[0], M[1] * r[1], M[2] * r[2]].map(x => x * f), b1 = [M[3] * r[0], M[4] * r[1], M[5] * r[2]].map(x => -x * f);
    const xx = dot(b0, b0), xy = dot(b0, b1), yy = dot(b1, b1), m = (xx + yy) / 2, d = Math.sqrt(((xx - yy) / 2) ** 2 + xy * xy);
    return { x: s[0], y: s[1], z: s[2], r1: Math.sqrt(m + d), r2: Math.sqrt(Math.max(0, m - d)), th: .5 * Math.atan2(2 * xy, xx - yy) };
  }
  const inView = (view, x, y, r) => x + r > -20 && x - r < view.w + 20 && y + r > -20 && y - r < view.h + 20;
  // Whether the box on the screen round a thing's outermost points (local), `pad` pixels wider, meets the frame.
  function reachShows(pl, view, pts, pad) {
    const P = projector(pl), q = [0, 0, 0, 0]; let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of pts) { P(p[0], p[1], p[2], q); if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; }
    return x1 + pad > 0 && x0 - pad < view.w && y1 + pad > 0 && y0 - pad < view.h;
  }
  // A closed surface drawn as a lit mesh of the quads that face the eye (in one item, so the
  // painter cannot cross them): P(u, v) for u, v in 0..1, `ink(u, v)` its colour.
  function shell(B, P, nu, nv, ink, bias, o = {}) {
    const pl = B.pl, N = pl.N, V = [], S = [], C = [];
    for (let i = 0; i <= nu; i++) for (let j = 0; j < nv; j++) { const p = P(i / nu, j / nv); V.push(p); S.push(pl.s(p)); }
    const at = (i, j) => i * nv + ((j % nv) + nv) % nv, H = unit([LIGHT3[0], LIGHT3[1], LIGHT3[2] + 1]);
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const a = V[at(i, j)], b = V[at(i + 1, j)], c = V[at(i + 1, j + 1)], d = V[at(i, j + 1)];
      let n = unit(cross(sub(c, a), sub(b, d)));
      const mid = times(add(add(a, b), add(c, d)), .25);
      if (o.centre && dot(n, sub(mid, o.centre(i / nu))) < 0) n = times(n, -1);
      const nv3 = apply(N, n); if (nv3[2] < -.02) continue;
      const lit = Math.max(0, dot(nv3, LIGHT3)), spec = Math.max(0, dot(nv3, H)) ** 22;
      const p = S[at(i, j)], q = S[at(i + 1, j + 1)]; if (!inView(pl.view, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]))) continue;
      C.push([p, S[at(i + 1, j)], q, S[at(i, j + 1)], shade(ink((i + .5) / nu, (j + .5) / nv), -.42 + .5 * lit + (o.gloss ?? .5) * spec + .12 * nv3[2])]);
    }
    const c0 = P(.5, 0);
    B.f(o.at || c0, ctx => {
      ctx.globalAlpha = B.alpha * (o.alpha ?? 1);
      for (const [p, q, r, s, ink] of C) {
        const cx = (p[0] + q[0] + r[0] + s[0]) / 4, cy = (p[1] + q[1] + r[1] + s[1]) / 4, g = v => { const dx = v[0] - cx, dy = v[1] - cy, d = Math.hypot(dx, dy) || 1; return [v[0] + dx / d * .55, v[1] + dy / d * .55]; };
        const [a, b, c, d] = [g(p), g(q), g(r), g(s)];
        ctx.fillStyle = ink; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.closePath(); ctx.fill();
      }
    }, bias);
  }

  // ── a honey bee worker, close ──
  // Millimeters, the bee's own axes: x ahead, y up (its back), z to its side. Measured: a worker
  // 12 to 15 mm long (drawn 13); its compound eye 2.4 mm long with about 5,400 facets, each
  // 25 µm across, and ocelli 0.28 to 0.30 mm across (Streinzer and others, PLoS ONE 2013, for
  // Apis mellifera workers); a span of 2.9 mm between the wing bases (the same); the forewing
  // about 9 mm and the hind wing about 6.5 mm long; the wings beat about 230 times a second
  // through about 90° when it hovers (Altshuler and others, PNAS 2005). The antenna is elbowed:
  // a long scape, then the pedicel and ten flagellomeres in a worker. Pollen is carried home
  // packed into the basket (corbicula) on the outside of each hind tibia, and caught in the
  // branched (plumose) hairs that cover the body. Each leg ends in five tarsal segments, a pair
  // of claws and a pad (the arolium). The colours are those of an Italian worker (amber bands),
  // drawn; the vein pattern follows the honey bee's forewing (marginal cell, three submarginal
  // cells), drawn from photographs.
  const BEE = { hair: '#c7a46c', hairDark: '#5e4429', cuticle: '#241b14', leg: '#2a1f16', eye: '#4e4136', pollen: '#e3a73c', vein: '#4d3a26', mandible: '#7a4f22', amber: '#c98a33', band: '#2b1d12', pale: '#d2bb8e', dark: '#3a2818' };
  const BEE_HAIRS = (() => { const r = seeded(808); return Array.from({ length: 2600 }, () => { const y = 2 * r() - 1, a = r() * TAU, s = Math.sqrt(1 - y * y); return [Math.cos(a) * s, y, Math.sin(a) * s, r(), r()]; }); })();
  const HEAD_HAIRS = (() => { const r = seeded(809); const out = []; while (out.length < 320) { const y = 2 * r() - 1, a = r() * TAU, s = Math.sqrt(1 - y * y), d = [Math.cos(a) * s, y, Math.sin(a) * s];
    if (Math.abs(d[2]) > .5 && d[1] > -.75 && d[1] < .8) continue; out.push([...d, r(), r()]); } return out; })();
  // The forewing and hind wing, in millimeters: u along the span from the root, v across it, the
  // leading edge at v = 0. Outlines, then veins.
  const FOREWING = {
    out: [[0, .08], [1, .3], [3, .38], [5.4, .33], [7.4, .08], [8.6, -.4], [9.05, -1.0], [8.85, -1.62], [8.15, -2.2], [7, -2.68], [5.5, -2.96], [4, -2.86], [2.8, -2.42], [2, -2.0], [1.3, -1.42], [.6, -.72], [0, -.22]],
    veins: [[[0, .1], [1.2, .3], [3, .36], [4.6, .33]], [[0, 0], [1.5, .06], [3.2, .11], [4.45, .14]], [[4.45, .14], [4.7, .3]],
      [[4.6, .32], [6, .22], [7.35, .02]], [[4.45, .14], [4.6, -.25], [5.45, -.44], [6.4, -.36], [7.35, .02]],
      [[0, -.22], [1.2, -.52], [2.5, -.72]], [[2.5, -.72], [3.2, .11]], [[3.35, .1], [3.45, -.58], [4.6, -.25]],
      [[3.45, -.58], [5.3, -1.0], [6.0, -1.2], [6.6, -1.42], [7.25, -1.66]], [[5.45, -.44], [5.3, -1.0]], [[6.12, -.39], [6.0, -1.2]], [[7.0, -.16], [6.8, -.8], [6.6, -1.42]],
      [[2.5, -.72], [3.6, -1.2], [4.8, -1.42], [6.0, -1.65], [6.9, -1.98]], [[4.6, -.86], [4.8, -1.42]], [[5.8, -1.13], [6.0, -1.65]], [[4.8, -1.42], [5.3, -2.3]],
      [[.2, -.4], [1.8, -1.25], [3.2, -1.9]], [[1.4, -.62], [1.6, -1.0]]],
  };
  const HINDWING = {
    out: [[0, .05], [2, .16], [4.2, .14], [5.6, -.1], [6.4, -.6], [6.3, -1.2], [5.5, -1.7], [4, -1.92], [2.6, -1.8], [1.6, -1.4], [.9, -1.6], [.3, -1.0], [0, -.3]],
    veins: [[[0, .02], [2, .1], [3.85, .1]], [[0, -.3], [1.2, -.5], [2.3, -.62]], [[2.3, -.62], [3.5, -.82], [5, -.95]], [[2.3, -.62], [3.6, -1.22]], [[2.3, -.62], [2.6, .05]], [[.2, -.5], [1.2, -1.2]]],
  };
  // Hooks (hamuli) on the hind wing's leading edge, where it hooks to the forewing.
  const LOAD_DOTS = fib(46);
  const HAMULI = Array.from({ length: 20 }, (_, k) => 3.85 + k * .03);
  // The bee's outermost points: sting, mandibles, antennae, feet and knees, the widest of the abdomen,
  // thorax (with its hairs) and head, and the wings' outlines through their stroke.
  const BEE_REACH = (() => { const pts = [[-7.32, -.74, 0], [5.66, -1.9, 0], [-3.7, 1.7, 0], [-3.7, -2.5, 0], [1.75, 2.7, 0], [4.72, 2.2, 0]];
    for (const s of SIDES) { pts.push([7.55, .95, s * 1.3], [6.95, 1.35, s * .95], [5.35, -3.45, s * 2.3], [.15, -4.45, s * 3.9], [-4.35, -3.85, s * 3.5], [4.8, -3.25, s * 2.2], [2.25, -2.75, s * 2.35], [1.35, -3.75, s * 3.3], [-2.4, -3.45, s * 3.15], [-3.7, -.4, s * 2.3], [1.75, .22, s * 2.6], [4.72, .12, s * 2.3]);
      for (const phi of [.5, .9, 1.3, 1.7, 2.11]) { const span = [-Math.cos(phi), .1, s * Math.sin(phi)], chord = [Math.sin(phi), 0, s * Math.cos(phi)];
        for (const [W, root] of [[FOREWING, [2.45, 1.42, s * 1.32]], [HINDWING, [1.6, 1.32, s * 1.2]]]) for (const [u, v] of W.out) pts.push(add(root, add(times(span, u), times(chord, v)))); } }
    return pts; })();
  function beeNear(B, t, view) {
    let H = B.as(B.alpha * flierOpacity(B, 13)); if (H.alpha < .01) return;
    const pl = B.pl, k = B.px, o = pl.s([0, 0, 0]), sizePx = 13 * k * o[3];
    {
      const pan = 2 * o[0] / view.w - 1, vert = 2 * o[1] / view.h - 1;
      const level = H.alpha * narrowing(view.S, .6, .3) * (1 - ease((Math.max(Math.abs(pan), Math.abs(vert)) - .76) / .38)) * (1 - ease((sizePx / Math.min(view.w, view.h) - 9) / 9));
      if (level > .008) view.bee = { pan: clamp(pan, -1, 1), depth: 1 - ease(Math.log(sizePx / Math.min(view.w, view.h) / .022) / Math.log(16)), level };
    }
    // Nothing of it in the frame: nothing to draw (every part is within 10 mm of its middle; close
    // in, where that says little, by the box round its outermost points).
    if (!inView(view, o[0], o[1], 10 * k * o[3])) return;
    if (20 * k * o[3] > Math.min(view.w, view.h) && !reachShows(pl, view, BEE_REACH, .9 * k * o[3] + 6)) return;
    if (sizePx < 10) {
      const far = H.as(H.alpha * (1 - ease((sizePx - 3) / 7)));
      far.e([-3.4,-.3,0], [3.65,1.95,1.95], BEE.amber);
      far.e([1.9,.2,0], [2.3,1.9,1.9], '#705029');
      far.e([4.7,.1,0], [1,1.65,1.85], BEE.cuticle);
      H = H.as(H.alpha * ease((sizePx - 3) / 7));
      if (H.alpha < .005) return;
    }
    const N = pl.N, facing = n => apply(N, n)[2];
    // Close in, most of it is off the frame: whether the part within r mm of c shows at all.
    const shows = (c, r) => { const q = pl.s(c); return inView(view, q[0], q[1], r * k * q[3]); };
    // ── the abdomen: six tergites, amber in front, dark behind, each with a dark rear margin and
    // the front ones with a pale band of short hair. A mesh, lit, so the bands follow its curve.
    const TB = [0, .1, .26, .42, .58, .73, .87, 1.001];
    const abdInk = u => { let g = 0; while (u > TB[g + 1]) g++; const w = (u - TB[g]) / (TB[g + 1] - TB[g]);
      if (w < .06 && g) return BEE.band; if (w > .8) return g < 4 ? BEE.band : '#1a120c'; if (w < .2 && g >= 2 && g <= 4) return BEE.pale; return g < 3 ? BEE.amber : g === 3 ? '#8e5a24' : BEE.dark; };
    const prof = u => .3 + 1.88 * Math.sin(Math.PI * Math.min(1, Math.pow(u, .72) * .97 + .015)) ** .8;
    const abdX = u => mix(-.45, -7.05, u), abdY = u => -.12 - .62 * u * u;
    const abdPx = 6.6 * k * o[3], qa = clamp(Math.round(abdPx / 4.5), 10, 34);
    if (shows([-3.75, -.4, 0], 3.9)) shell(H, (u, v) => { const r = prof(u), th = v * TAU; return [abdX(u), abdY(u) + r * .86 * Math.cos(th), r * Math.sin(th)]; }, qa, Math.min(40, Math.round(qa * 1.2)), (u) => abdInk(u), 0,
      { centre: u => [abdX(u), abdY(u), 0], gloss: .35 });
    H.k([-6.95, -.66, 0], .12, [-7.32, -.74, 0], .025, '#1a120c');                         // the sting's tip
    H.k([-.05, -.05, 0], .33, [-.6, -.12, 0], .38, BEE.cuticle);                            // the waist (petiole)
    // ── the thorax: dark cuticle under a dense coat of tawny branched hairs.
    const TC = [1.75, .22, 0], TR = [2.1, 1.82, 1.92];
    H.e(TC, TR, '#6e5030');
    H.k([3.55, .05, 0], .5, [3.95, .05, 0], .45, BEE.cuticle);                            // the neck
    // ── the head: flat front to back, broad, its face to +x; compound eyes on its sides.
    const HC = [4.72, .12, 0];
    H.e(HC, [.82, 1.7, 1.92], BEE.cuticle, { bias: .1 });
    H.e([5.02, -.92, 0], [.7, .92, 1.12], '#2c2118', { bias: .15 });
    // Hairs: thorax, then head (fewer, paler on the face). Branches show once a hair is long
    // enough to see them; pollen grains, caught in the branches, once a grain is a pixel across.
    const hairs = (C, R, list, count, len, ink, back, bias) => {
      const rp = Math.max(R[0], R[1], R[2]) * k * o[3]; if (rp < 5) return;
      const n = Math.min(list.length, Math.round(count * clamp(rp * rp / 5000, .03, 1))), Lpx = len * k * o[3], seen = ease((rp - 5) / 10);
      const base = [], tips = [], barbs = [], grains = [];
      for (let i = 0; i < n; i++) {
        const [dx, dy, dz, r1, r2] = list[i], nrm = unit([dx / R[0], dy / R[1], dz / R[2]]), fc = facing(nrm); if (fc < -.25) continue;
        // Round the outline they stand out against the skin and make it soft; elsewhere most point at the eye and look short.
        const p = add(C, [dx * R[0], dy * R[1], dz * R[2]]), L = len * (.75 + .5 * r1) * (fc < .35 ? 1.35 : 1), dir = unit(add(nrm, [back + (r2 - .5) * .7, .1, (r1 - .5) * .7]));
        const q = add(p, times(dir, L)), sp = pl.s(p), sq = pl.s(q); if (!inView(view, sp[0], sp[1], Lpx * 1.5)) continue;
        base.push(sp, sq);
        if (Lpx > 18) for (let b = 0; b < 3; b++) { const f = .35 + b * .2, x = mix(sp[0], sq[0], f), y = mix(sp[1], sq[1], f), ang = (b % 2 ? .55 : -.55), dxs = (sq[0] - sp[0]) * .22, dys = (sq[1] - sp[1]) * .22, c = Math.cos(ang), s = Math.sin(ang);
          barbs.push(x, y, x + dxs * c - dys * s, y + dxs * s + dys * c); }
        if (i % 6 === 0 && r2 < .55) grains.push(mix(sp[0], sq[0], .8), mix(sp[1], sq[1], .8), r1);
      }
      const w = Math.max(.5, .009 * k * o[3]), gr = .014 * k * o[3], ga = ease((gr - .45) / .8);
      H.f(C, ctx => {
        ctx.lineCap = 'round'; ctx.globalAlpha = H.alpha * .55 * seen; ctx.strokeStyle = BEE.hairDark; ctx.lineWidth = w * 1.8; ctx.beginPath();
        for (let i = 0; i < base.length; i += 2) { ctx.moveTo(base[i][0], base[i][1]); ctx.lineTo(mix(base[i][0], base[i + 1][0], .6), mix(base[i][1], base[i + 1][1], .6)); } ctx.stroke();
        for (const [from, inkK] of [[0, ink], [2, tone(ink, .2)]]) { ctx.globalAlpha = H.alpha * .85 * seen; ctx.strokeStyle = inkK; ctx.lineWidth = w; ctx.beginPath();
          for (let i = from; i < base.length; i += 4) { ctx.moveTo(base[i][0], base[i][1]); ctx.lineTo(base[i + 1][0], base[i + 1][1]); } ctx.stroke(); }
        ctx.strokeStyle = ink; ctx.beginPath();
        for (let i = 0; i < barbs.length; i += 4) { ctx.moveTo(barbs[i], barbs[i + 1]); ctx.lineTo(barbs[i + 2], barbs[i + 3]); }
        ctx.stroke();
        if (ga > .01) { ctx.globalAlpha = H.alpha * ga; ctx.fillStyle = BEE.pollen; ctx.beginPath(); for (let i = 0; i < grains.length; i += 3) { const r = gr * (.8 + .5 * grains[i + 2]); ctx.moveTo(grains[i] + r, grains[i + 1]); ctx.arc(grains[i], grains[i + 1], r, 0, TAU); } ctx.fill();
          if (gr > 2) { ctx.globalAlpha = H.alpha * ga * .6; ctx.fillStyle = '#fff2c4'; ctx.beginPath(); for (let i = 0; i < grains.length; i += 3) { const r = gr * .3; ctx.moveTo(grains[i] - gr * .3 + r, grains[i + 1] - gr * .3); ctx.arc(grains[i] - gr * .3, grains[i + 1] - gr * .3, r, 0, TAU); } ctx.fill(); } }
      }, bias);
      return { n: base.length / 2, Lpx };
    };
    const coat = shows(TC, 3) ? hairs(TC, TR, BEE_HAIRS, 1800, .42, BEE.hair, -.6, 2.3) : null;
    if (shows(HC, 2.5)) hairs(HC, [.82, 1.7, 1.92], HEAD_HAIRS, 320, .3, '#d6bd8c', .1, 1.2);
    // ── the compound eyes, with their facets: a pattern of hexagons laid on the eye, 25 µm across.
    for (const s of SIDES) {
      const c = [4.88, .32, s * 1.5], r = [.6, 1.2, .52]; if (!shows(c, 1.5)) continue;
      const q = rotX(s * -.12), E = ellipseOf(pl, c, r, q);
      if (E.r1 < .4) continue;
      const outN = apply(q, [0, 0, s]), outer = add(c, times(outN, r[2] * .7)), toEye = facing(outN), facetPx = .025 * k * o[3];
      const s0 = pl.s(outer), su = pl.s(add(outer, apply(q, [.001, 0, 0]))), sv = pl.s(add(outer, apply(q, [0, .001, 0])));
      const M = [su[0] - s0[0], su[1] - s0[1], sv[0] - s0[0], sv[1] - s0[1], s0[0], s0[1]];
      H.f(c, ctx => {
        blob(ctx, E.x, E.y, E.r1, Math.max(E.r2, .35), E.th, BEE.eye, H.alpha);
        if (E.r1 < 3) return;
        ctx.save(); ctx.beginPath(); ctx.ellipse(E.x, E.y, E.r1, Math.max(E.r2, .35), E.th, 0, TAU); ctx.clip();
        const dev = facetPx * Math.hypot(ctx.getTransform().a, ctx.getTransform().b), pat = dev > 1.2 && toEye > .05 ? facetPattern(ctx) : null;
        if (pat) { ctx.globalAlpha = H.alpha * ease((dev - 1.2) / 2) * ease(toEye / .35); ctx.transform(...M); ctx.scale(25 / 34.64, 25 / 34.64); ctx.fillStyle = pat; ctx.fillRect(-2400, -2400, 4800, 4800); }
        ctx.restore(); ctx.save();
        // The eye's curve: darker toward its rim, and the sky caught on it.
        ctx.translate(E.x, E.y); ctx.rotate(E.th); ctx.scale(E.r1, Math.max(E.r2, .35));
        const g = ctx.createRadialGradient(0, 0, .35, 0, 0, 1); g.addColorStop(0, 'rgba(10,8,6,0)'); g.addColorStop(1, 'rgba(10,8,6,.65)'); ctx.globalAlpha = H.alpha; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fill();
        const L = [LIGHT[0] * Math.cos(E.th) + LIGHT[1] * Math.sin(E.th), -LIGHT[0] * Math.sin(E.th) + LIGHT[1] * Math.cos(E.th)], h = ctx.createRadialGradient(L[0] * .45, L[1] * .45, 0, L[0] * .45, L[1] * .45, .45);
        h.addColorStop(0, 'rgba(220,232,240,.24)'); h.addColorStop(1, 'rgba(220,232,240,0)'); ctx.fillStyle = h; ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fill();
        ctx.restore();
      }, .25);
      // Fine hairs stand between the facets of a honey bee's eye.
      if (facetPx > 2.5) { const hp = []; for (let i = 0; i < 70; i++) { const a = hash(i, s, 41) * TAU, rr = Math.sqrt(hash(i, s, 42)) * .92, p = add(c, apply(q, [Math.cos(a) * r[0] * rr, Math.sin(a) * r[1] * rr, s * r[2] * Math.sqrt(1 - rr * rr)])); hp.push([p, add(p, times(apply(q, [.02, .03, s]), .09))]); }
        H.f(c, ctx => { ctx.globalAlpha = H.alpha * ease((facetPx - 2.5) / 3) * .6; ctx.strokeStyle = '#cdbb96'; ctx.lineWidth = Math.max(.4, .004 * k * o[3]); ctx.beginPath(); for (const [a, b] of hp) { const p = pl.s(a), q2 = pl.s(b); ctx.moveTo(p[0], p[1]); ctx.lineTo(q2[0], q2[1]); } ctx.stroke(); }, .3); }
      if (facing([0, 0, s]) > 0) H.name(outer, 'Compound eye · about 5,400 facets', { focus: B.alpha * ease((E.r1 * 2 - 50) / 40) * (1 - ease((E.r1 * 2 - 700) / 300)), leader: true, size: 2.4e-3 * clamp(E.r1 * 2 / 120, .5, 3) });
    }
    // The three ocelli on the top of the head, the middle one in front.
    const ocPx = .3 * k * o[3];
    for (const [c, r] of [[[4.86, 1.58, 0], .15], [[4.5, 1.76, .36], .14], [[4.5, 1.76, -.36], .14]]) {
      H.e(c, [r * .8, r, r], '#120d0a', { bias: .45 });
      if (ocPx > 3) H.e(add(c, [.03, .07, .03]), [.035, .035, .035], '#e6eef4', { bias: .5, alpha: .8 * ease((ocPx - 3) / 4), flat: true });
    }
    H.name([4.6, 1.85, 0], 'Ocelli · three simple eyes', { focus: B.alpha * ease((ocPx - 7) / 8) * (1 - ease((ocPx - 160) / 80)), leader: true, size: 1.5e-3 * clamp(ocPx / 20, .5, 3) });
    // Antennae: scape to the elbow, then the pedicel and ten flagellomeres.
    for (const s of SIDES) {
      const so = [5.38, .3, s * .28], el = [6.25, .98, s * .58];
      H.k(so, .085, el, .07, BEE.leg, { bias: .3 });
      const ctrl = [6.95, 1.35, s * .95], tip = [7.55, .95, s * 1.3], at = u => add(add(times(el, (1 - u) ** 2), times(ctrl, 2 * u * (1 - u))), times(tip, u * u));
      let prev = el;
      for (let j = 1; j <= 11; j++) { const u = j === 1 ? .07 : .07 + (j - 1) / 10 * .93, p = at(u); H.k(prev, j === 1 ? .075 : .068, p, j === 1 ? .07 : .062, j === 1 ? '#33261a' : BEE.leg, { bias: .3 }); prev = p; }
    }
    // Mandibles (smooth, spoon-shaped in a worker) and the labrum between them.
    H.e([5.5, -1.38, 0], [.13, .17, .32], '#2a1d13', { bias: .2 });
    for (const s of SIDES) { H.k([5.3, -1.45, s * .55], .2, [5.62, -1.76, s * .13], .12, BEE.mandible, { bias: .25 }); H.e([5.63, -1.77, s * .12], [.09, .07, .1], '#3a2414', { bias: .3 }); }
    // ── legs: coxa, femur, tibia, the long first tarsal segment, four small ones, two claws.
    const claws = (a, b, s) => { const d = unit(sub(b, a)), side = unit(cross(d, [0, 1, 0])); H.e(b, [.06, .045, .06], '#c9b48a', { bias: .05 });
      for (const sg of [-1, 1]) H.l([b, add(b, add(times(d, .1), times(side, sg * .07))), add(b, add(times(d, .13), add(times(side, sg * .1), [0, -.06, 0])))], .025, '#140e09', { min: .4 }); };
    const legs = [
      [[3.0, -1.15, .55], [3.6, -2.2, 1.5], [4.3, -2.9, 2.0], [4.8, -3.25, 2.2], [5.35, -3.45, 2.3]],
      [[1.9, -1.45, .8], [2.25, -2.75, 2.35], [1.35, -3.75, 3.3], [.75, -4.2, 3.7], [.15, -4.45, 3.9]],
      [[1.0, -1.45, .7], [.25, -2.75, 2.3], [-2.4, -3.45, 3.15], [-3.55, -3.7, 3.4], [-4.35, -3.85, 3.5]]];
    for (const s of SIDES) for (const [g, [hip, knee, ankle, tar, end]] of legs.entries()) {
      const P = p => [p[0], p[1], s * p[2]], hind = g === 2;
      // (A leg off the frame, with its claws, fur and pollen basket: all within this of its knee.)
      if (!shows(P(knee), hind ? 6.2 : 3.6)) continue;
      H.k(P(hip), .3, P(knee), .2, '#2e2218', { bias: -.2 });
      H.k(P(knee), .19, P(ankle), hind ? .34 : .16, '#2e2218', { bias: -.15 });
      H.k(P(ankle), hind ? .3 : .12, P(tar), hind ? .26 : .1, BEE.leg, { bias: -.1 });
      if (.2 * k * o[3] > 5) { const fur = ease((.2 * k * o[3] - 5) / 6), list = [];
        for (const [a, b] of [[P(hip), P(knee)], [P(knee), P(ankle)]]) { const d = unit(sub(b, a)), n1 = unit(cross(d, [0, 0, 1])), n2 = cross(d, n1);
          for (let m = 0; m < 16; m++) { const u = (m + .5) / 16, th = hash(m, g, s) * TAU, rad = add(times(n1, Math.cos(th)), times(n2, Math.sin(th))), root = add(add(a, times(sub(b, a), u)), times(rad, .17)); list.push([root, add(root, add(times(rad, .22), times(d, .14)))]); } }
        H.f(P(knee), ctx => { ctx.globalAlpha = H.alpha * fur * .8; ctx.strokeStyle = '#8f7350'; ctx.lineWidth = Math.max(.5, .01 * k * o[3]); ctx.lineCap = 'round'; ctx.beginPath(); for (const [a, b] of list) { const p = pl.s(a), q2 = pl.s(b); ctx.moveTo(p[0], p[1]); ctx.lineTo(q2[0], q2[1]); } ctx.stroke(); }, -.08); }
      const segs = [0, .27, .5, .7, .86, 1].map(u => add(P(tar), times(sub(P(end), P(tar)), u)));
      for (let j = 1; j < segs.length; j++) H.k(segs[j - 1], .075, segs[j], .065, '#33271b', { bias: -.05 });
      claws(segs[4], segs[5], s);
      if (hind) {
        // The pollen basket: the hollow outer face of the hind tibia, fringed with long curved
        // hairs, holding a pellet of pollen packed with nectar.
        const d = unit(sub(P(ankle), P(knee))), n1 = unit(cross(d, [0, 1, 0])), n2 = cross(d, n1), q = columns(d, n2, times(n1, s > 0 ? 1 : -1));
        const out = times(n1, s > 0 ? 1 : -1), c = add(add(P(knee), times(sub(P(ankle), P(knee)), .58)), times(out, .32));
        H.e(c, [1.0, .62, .5], BEE.pollen, { q, bias: .1 });
        const lp = 2 * k * o[3];
        if (lp > 40) { const dots = []; for (const f of LOAD_DOTS) { const p = add(c, apply(q, [f[0] * 1.0, f[1] * .62, f[2] * .5])); if (dot(apply(N, apply(q, [f[0] / 1.0, f[1] / .62, f[2] / .5])), [0, 0, 1]) > .1) dots.push(p); }
          H.f(c, ctx => { ctx.globalAlpha = H.alpha * ease((lp - 40) / 40) * .5; ctx.fillStyle = '#f6cf6a'; ctx.beginPath(); for (const p of dots) { const sp = pl.s(p), r = .06 * k * o[3]; ctx.moveTo(sp[0] + r, sp[1]); ctx.arc(sp[0], sp[1], r, 0, TAU); } ctx.fill(); }, .15); }
        if (lp > 25) for (let i = 0; i < 9; i++) for (const sg of [-1, 1]) {
          const u = .25 + i * .08, root = add(add(P(knee), times(sub(P(ankle), P(knee)), u)), times(n2, sg * .28));
          H.l([root, add(root, add(times(n2, sg * .32), times(out, .25))), add(root, add(times(n2, sg * .2), times(out, .62)))], .012, '#b28a55', { min: .4, alpha: .8 * ease((lp - 25) / 30), bias: .12 });
        }
        if (facing([0, 0, s]) > 0) H.name(c, 'Pollen basket · a load of pollen', { focus: B.alpha * ease((lp - 30) / 30) * (1 - ease((lp - 600) / 300)), leader: true, size: 2e-3 * clamp(lp / 80, .5, 3) });
      }
    }
    // The tegulae, small plates over the wing bases.
    for (const s of SIDES) H.e([2.45, 1.32, s * 1.38], [.3, .12, .22], '#6b4a26', { bias: .6 });
    // ── the wings: hovering, they beat about 230 times a second through about 90°, far faster
    // than a frame, so they show as a blur over the stroke, clearest where each stroke turns.
    const wing = (root, W, phi, s, alpha, veins, bias) => {
      const span = [-Math.cos(phi), .1, s * Math.sin(phi)], chord = [Math.sin(phi), 0, s * Math.cos(phi)];
      const at = ([u, v]) => add(root, add(times(span, u), times(chord, v)));
      const out = W.out.map(at); H.p(out, '#e6eef6', { alpha, plain: true, edge: BEE.vein, edgeAlpha: veins ? .55 : .12, edgeWidth: .5, bias });
      if (!veins) return;
      const lines = W.veins.map(l => l.map(at));
      H.f(root, ctx => { ctx.globalAlpha = H.alpha * veins; ctx.strokeStyle = BEE.vein; ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(.5, .035 * k * o[3]); ctx.beginPath();
        for (const l of lines) l.forEach((p, i) => { const sp = pl.s(p); i ? ctx.lineTo(sp[0], sp[1]) : ctx.moveTo(sp[0], sp[1]); }); ctx.stroke(); }, bias + .01);
    };
    const flick = Math.sin(t * 9.3) * .02;
    for (const s of SIDES) {
      // The blur: the area the wings sweep, one soft sheet each, brighter toward the turns.
      const sweep = [], hind = [];
      for (let j = 0; j <= 6; j++) { const phi = .52 + j / 6 * 1.57 + flick, span = [-Math.cos(phi), .1, s * Math.sin(phi)], chord = [Math.sin(phi), 0, s * Math.cos(phi)];
        for (const [W, root, list] of [[FOREWING, [2.45, 1.42, s * 1.32], sweep], [HINDWING, [1.6, 1.32, s * 1.2], hind]]) for (const [u, v] of W.out) { const sp = pl.s(add(root, add(times(span, u), times(chord, v)))); list.push([sp[0], sp[1]]); } }
      for (const [list, a, z] of [[hind, .05, 2.9], [sweep, .07, 3]]) { const hull = hullOf(list); H.f([2, 1.4, s * 3], ctx => { ctx.globalAlpha = H.alpha * a; ctx.fillStyle = '#e3ecf4'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#e3ecf4'; ctx.beginPath(); hull.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = H.alpha * a * .5; ctx.lineWidth = Math.max(1, .25 * k * o[3]); ctx.stroke(); }, z); }
      for (const phi of [.52 + flick, 2.09 + flick]) { wing([1.6, 1.32, s * 1.2], HINDWING, phi, s, .05, .2, 2.95); wing([2.45, 1.42, s * 1.32], FOREWING, phi, s, .06, .28, 3.05); }
    }
    H.dim([-7.32, -.74, 0], [5.66, -1.76, 0], [0, -1, 0], 5.2, '13 mm', { focus: B.focus });
    H.name([.5, 3.2, 0], 'Western honey bee worker · 12 to 15 mm', { focus: B.focus, leader: true, body: [1.75, .22, 0] });
    if (coat && coat.Lpx > 12) H.name(add(TC, [.4, TR[1] + .3, -.6]), 'Branched hairs · they catch pollen', { focus: B.alpha * ease((coat.Lpx - 16) / 14) * (1 - ease((coat.Lpx - 260) / 160)), leader: true, size: 1.2e-3 * clamp(coat.Lpx / 30, .5, 3) });
  }
  // The facets as a repeating tile: flat-topped hexagons 20 px a side (34.64 px across), three
  // columns and three rows to a 60 × 104 px tile; small, made once.
  let FACETS = null;
  function facetPattern(ctx) {
    if (FACETS || !PAINT) return FACETS;
    const c = canvasOf(60, 104), g = c.getContext('2d'), a = 20, h = Math.sqrt(3) * a;
    for (let i = -1; i <= 4; i++) for (let j = -1; j <= 4; j++) {
      const x = i * 1.5 * a, y = j * h + (i & 1 ? h / 2 : 0);
      const gr = g.createRadialGradient(x - 4, y - 5, 1, x, y, a); gr.addColorStop(0, 'rgba(176,164,148,.6)'); gr.addColorStop(.6, 'rgba(84,72,60,.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.beginPath(); for (let m = 0; m < 6; m++) { const th = m * Math.PI / 3; g[m ? 'lineTo' : 'moveTo'](x + a * Math.cos(th), y + a * Math.sin(th)); } g.closePath(); g.fill();
      g.strokeStyle = 'rgba(8,6,4,.95)'; g.lineWidth = 4.2; g.stroke();
    }
    FACETS = ctx.createPattern(c, 'repeat'); return FACETS;
  }

  // ── a mosquito (Culex pipiens), close ──
  // Millimeters, its own axes: about 5 mm from the head to the tip of the abdomen; the proboscis
  // about 2 mm more; legs longer than the body; two narrow scaled wings, beating far faster than a
  // frame (a blur); a pale band at the front of each segment of the abdomen. Drawn.
  // The mosquito's outermost points: proboscis, abdomen, antennae, knees and feet, the wings through their stroke.
  const MOSQUITO_REACH = (() => { const pts = [[3.4, -.5, 0], [-3.6, -.1, 0], [.55, .85, 0], [-1.8, .4, 0], [-1.8, -.5, 0]];
    for (const s of SIDES) { pts.push([3.0, .25, s * .45], [1.8, -1.0, s * 1.4], [.2, -1.3, s * 1.9], [-1.4, -.9, s * 1.6], [3.2, -2.2, s * 2.2], [-.6, -3.0, s * 3.2], [-3.4, -2.2, s * 2.6], [4.4, -3.1, s * 2.6], [-1.6, -4.4, s * 3.8], [-5.2, -3.0, s * 3.0], [.45, .18, s * .6]);
      for (const phi of [.5, .9, 1.25, 1.6, 2.0]) { const span = [-Math.cos(phi), .1, s * Math.sin(phi)], chord = [Math.sin(phi), 0, s * Math.cos(phi)];
        for (const [u, v] of [[3.2, 0], [2.4, .4], [2.4, -.4], [.8, .4], [.8, -.4]]) pts.push(add([.6, .55, s * .2], add(times(span, u), times(chord, v)))); } }
    return pts; })();
  function mosquitoNear(B, t, view) {
    const H = B.as(B.alpha * flierOpacity(B, 5)); if (H.alpha < .01) return;
    const pl = B.pl, k = B.px, o = pl.s([0, 0, 0]); if (!inView(view, o[0], o[1], 7 * k * o[3])) return;
    if (14 * k * o[3] > Math.min(view.w, view.h) && !reachShows(pl, view, MOSQUITO_REACH, .5 * k * o[3] + 6)) return;
    const brown = '#7a6448', dark = '#3e3326', pale = '#d9ccb0';
    const px = 3.3 * k * o[3], q = clamp(Math.round(px / 10), 6, 18);
    shell(H, (u, v) => { const x = mix(-.25, -3.6, u), r = .06 + .36 * Math.sin(Math.PI * Math.min(1, u * .95 + .04)) ** .7, th = v * TAU; return [x, -.08 * u + r * .85 * Math.cos(th), r * Math.sin(th)]; }, q, Math.max(8, q),
      u => { const w = (u * 7.5) % 1; return w < .22 ? pale : u > .9 ? dark : brown; }, 0, { centre: u => [mix(-.25, -3.6, u), -.08 * u, 0], gloss: .3 });
    H.e([.45, .18, 0], [.78, .62, .55], '#8a6c45');                                        // the thorax, its golden scales
    H.e([.55, .55, 0], [.55, .22, .4], '#a8875a', { bias: .1, alpha: .7 });
    H.e([1.38, .02, 0], [.3, .3, .3], dark, { bias: .05 });                                   // the head
    for (const s of SIDES) H.e([1.45, .06, s * .16], [.18, .22, .14], '#1b1612', { bias: .1 });
    H.k([1.62, -.04, 0], .05, [3.4, -.5, 0], .022, dark, { bias: .1 });                        // the proboscis
    for (const s of SIDES) {
      H.k([1.6, .02, s * .05], .03, [2.05, -.1, s * .08], .025, dark, { bias: .12 });           // palps
      H.l([[1.6, .1, s * .1], [2.3, .3, s * .3], [3.0, .25, s * .45]], .03, dark, { min: .5, bias: .1 });   // antennae
      for (let g = 0; g < 3; g++) {
        const hip = [.7 - g * .3, -.25, s * .25], knee = [[1.8, -1.0, s * 1.4], [.2, -1.3, s * 1.9], [-1.4, -.9, s * 1.6]][g], ank = [[3.2, -2.2, s * 2.2], [-.6, -3.0, s * 3.2], [-3.4, -2.2, s * 2.6]][g], end = [[4.4, -3.1, s * 2.6], [-1.6, -4.4, s * 3.8], [-5.2, -3.0, s * 3.0]][g];
        H.k(hip, .07, knee, .05, dark); H.k(knee, .045, ank, .03, dark); H.k(ank, .028, end, .016, dark);
        H.e(knee, [.06, .06, .06], pale, { bias: .02 });
      }
      for (let j = 0; j < 6; j++) {
        const phi = .4 + (j + .5) / 6 * 1.7 + Math.sin(t * 13) * .03, span = [-Math.cos(phi), .1, s * Math.sin(phi)], chord = [Math.sin(phi), 0, s * Math.cos(phi)], out = [];
        for (let m = 0; m < 12; m++) { const th = m / 12 * TAU, u = 1.6 + 1.6 * Math.cos(th), v = .36 * Math.sin(th) * (1 - .2 * Math.cos(th)); out.push(add([.6, .55, s * .2], add(times(span, u), times(chord, v)))); }
        H.p(out, '#e4eef6', { alpha: j === 0 || j === 5 ? .09 : .045, plain: true, edge: '#8a8070', edgeAlpha: j === 0 || j === 5 ? .35 : .08, edgeWidth: .5, bias: 1 });
      }
    }
    H.dim([-3.6, -.1, 0], [1.6, 0, 0], [0, 1, 0], 1.6, '5 mm', { focus: B.focus });
    H.name([-1.5, 1.2, 0], 'Mosquito · about 5 mm long', { focus: B.focus, leader: true });
  }

  // ── on the skin and just over it, as the zoom closes in ──
  // Micrometers in AIR_ROT, from the point 0.7 mm over the skin (the skin is at z = -700).
  // Measured: a house dust mite 0.2 to 0.3 mm long with a striated cuticle (Wikipedia: House dust
  // mite); a cotton fiber about 20 µm wide (12 to 38), a flat ribbon with 50 to 100 twists to the
  // inch (University of Melbourne, Grimwade Centre; Cotton Incorporated); corneocytes 30 to 40 µm
  // across (Wikipedia: Corneocyte), a flake of a few hundred of them; rock salt, the city's
  // de-icing salt, halite, which breaks along three faces at right angles (Wikipedia: Halite;
  // NYC Department of Design and Construction). Where each lies and their shapes are drawn.
  const SKIN_Z = -700;
  const FIBER = (() => { const ctl = [[-7400, 400, 0], [-4800, -250, 0], [-2700, -950, 0], [-1150, -1580, 0], [250, -1960, 0], [1250, -2080, 25], [1750, -2200, 150], [2050, -2420, 330]], out = [];
    for (let i = 0; i < ctl.length - 1; i++) { const p0 = ctl[Math.max(0, i - 1)], p1 = ctl[i], p2 = ctl[i + 1], p3 = ctl[Math.min(ctl.length - 1, i + 2)];
      for (let m = 0; m < 10; m++) { const u = m / 10, u2 = u * u, u3 = u2 * u; out.push([0, 1, 2].map(a => .5 * (2 * p1[a] + (-p0[a] + p2[a]) * u + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * u2 + (-p0[a] + 3 * p1[a] - 3 * p2[a] + p3[a]) * u3))); } }
    out.push(ctl[ctl.length - 1]); return out.map(([x, y, z]) => [x, y, SKIN_Z + 10 + z]); })();
  const FIBER_S = FIBER.reduce((acc, p, i) => { acc.push(i ? acc[i - 1] + Math.hypot(p[0] - FIBER[i - 1][0], p[1] - FIBER[i - 1][1], p[2] - FIBER[i - 1][2]) : 0); return acc; }, []);
  const FIBER_NAMED = FIBER.reduce((b, p) => Math.hypot(p[0], p[1]) < Math.hypot(b[0], b[1]) ? p : b);
  const FLAKE_OUT = Array.from({ length: 15 }, (_, i) => { const a = i / 15 * TAU, r = 190 + 70 * hash(i, 501) - 30 * Math.cos(a * 2); return [Math.cos(a) * r * 1.15, Math.sin(a) * r * .8]; });
  const SALT = (() => { const r = seeded(77), h = [650, 500, 380], c = []; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) c.push([x * h[0] * (1 + (r() - .5) * .14), y * h[1] * (1 + (r() - .5) * .14), z * h[2] * (1 + (r() - .5) * .1)]);
    c[7] = times(c[7], .82); return c; })();
  const SALT_FACES = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]];
  function nearHand(B, t, view) {
    // All of it is over a millimeter from the middle: nothing is left in a frame under 0.4 mm.
    const S = view.S, k = B.px; if (S > .3 || S < 4e-4) return;
    const sizeOn = (um, lo, hi) => ease((um * k - lo) / lo) * (1 - ease((um * k - hi) / hi));
    // A cotton fiber off his sleeve, dyed navy, lying across the skin, its end lifting.
    const wpx = 20 * k;
    if (wpx > .08) {
      const L = light2(), on = ease((wpx - .08) / .4), pts = FIBER.map(p => B.pl.s(p)), sh = FIBER.map(p => B.pl.s([p[0] - L[0] * (p[2] - SKIN_Z) * .8, p[1] - L[1] * (p[2] - SKIN_Z) * .8, SKIN_Z + 1]));
      B.f([0, -1500, SKIN_Z + 5], ctx => {
        ctx.lineCap = ctx.lineJoin = 'round';
        ctx.globalAlpha = B.alpha * on * .25; ctx.strokeStyle = '#4a2416'; ctx.lineWidth = Math.max(.6, wpx * 1.1); ctx.beginPath(); sh.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke();
        if (wpx < 3.5) { ctx.globalAlpha = B.alpha * on * .9; ctx.strokeStyle = '#2d3c66'; ctx.lineWidth = Math.max(.55, wpx); ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke(); return; }
        // Close, a flat ribbon twisting: narrow where it shows its edge, a highlight where it turns.
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1], b = pts[i], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / len, ny = (b[0] - a[0]) / len;
          if (!inView(view, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, len / 2 + wpx)) continue;
          const steps = Math.min(400, Math.max(1, Math.round(len / 3)));
          for (let m = 0; m < steps; m++) {
            const u0 = m / steps, u1 = (m + 1) / steps, tw = .4 + .6 * Math.abs(Math.cos(mix(FIBER_S[i - 1], FIBER_S[i], u0) / 340 * Math.PI));
            const x0 = mix(a[0], b[0], u0), y0 = mix(a[1], b[1], u0), x1 = mix(a[0], b[0], u1), y1 = mix(a[1], b[1], u1), half = wpx / 2 * tw;
            ctx.globalAlpha = B.alpha; ctx.fillStyle = ctx.strokeStyle = tone('#2d3c66', -.25 + .4 * tw); ctx.lineWidth = .6; ctx.beginPath(); ctx.moveTo(x0 + nx * half, y0 + ny * half); ctx.lineTo(x1 + nx * half, y1 + ny * half); ctx.lineTo(x1 - nx * half, y1 - ny * half); ctx.lineTo(x0 - nx * half, y0 - ny * half); ctx.closePath(); ctx.fill(); ctx.stroke();
            if (tw < .55) { ctx.globalAlpha = B.alpha * .45; ctx.fillStyle = '#9fb0d6'; ctx.beginPath(); ctx.arc(x0, y0, Math.max(.6, half * .5), 0, TAU); ctx.fill(); }
          }
        }
      }, 0);
      B.name(FIBER_NAMED, 'Cotton fiber · about 20 µm wide', { focus: ease((wpx - .7) / .9) * (1 - ease((wpx - 40) / 40)), leader: true, size: 1.2e-3 });
    }
    // A house dust mite, carried out on clothing, crawling slowly on the skin.
    {
      const a = t * TAU / 70, c = [-760 + Math.cos(a) * 55, -1300 + Math.sin(a) * 40, SKIN_Z], head = a + Math.PI / 2 + .2, M = B.child(c, rotZ(head)), body = 300 * k;
      if (body > .6) {
        const pace = t * 2.2, on = ease((body - .6) / 1.5), K = M.as(M.alpha * on), cream = '#e7dcc2';
        K.e([0, 0, 2], [175, 130, 2], '#5a2c1c', { alpha: .18, flat: true });                           // its shade
        for (const s of SIDES) for (let g = 0; g < 4; g++) {
          const x = [95, 55, -40, -85][g], dir = g < 2 ? 1 : -1, ph = pace + g * 1.6 + (s > 0 ? Math.PI : 0), lift = Math.max(0, Math.sin(ph)) * 10, sw = Math.cos(ph) * 14 * dir;
          const hip = [x, s * 85, 45], knee = [x + dir * 45 + sw * .5, s * 165, 50 + lift], foot = [x + dir * 95 + sw, s * 205, 6 + lift * .4];
          K.k(hip, 13, knee, 9, '#d9c69e'); K.k(knee, 9, foot, 5, '#cdb88f'); K.k(foot, 5, add(foot, [dir * 22, s * 8, -4]), 2.5, '#b8a27a');
        }
        K.e([0, 0, 62], [150, 108, 58], cream, { alpha: .94 });
        K.e([168, 0, 42], [38, 30, 22], '#d5bf94', { bias: 2 });
        for (const s of SIDES) K.l([[-120, s * 40, 70], [-230, s * 70, 90], [-310, s * 95, 80]], 1.8, '#d8c9a8', { min: .4, alpha: .8 });
        for (const s of SIDES) K.l([[20, s * 100, 80], [60, s * 170, 110]], 1.5, '#d8c9a8', { min: .4, alpha: .7 });
        // Its cuticle's fine ridges, like a fingerprint.
        if (body > 45) { const lines = []; for (let m = -6; m <= 6; m++) { const l = []; for (let x = -135; x <= 135; x += 15) { const y = m * 15 + 5 * Math.sin(x / 28 + m), e = 1 - (x / 150) ** 2 - (y / 108) ** 2; if (e > .03) l.push([x, y, 62 + 58 * Math.sqrt(e) + .5]); } if (l.length > 1) lines.push(l); }
          for (const l of lines) K.l(l, 1.1, '#9d8e72', { min: .4, alpha: .45 * ease((body - 45) / 40), bias: 2 }); }
        K.dim([-150, -140, 62], [190, -140, 62], [0, -1, 0], 170, '0.3 mm', { focus: sizeOn(300, 16, 300), short: true });
        K.name([0, 0, 125], 'House dust mite · about 0.3 mm', { focus: sizeOn(300, 14, 320), leader: true, size: 6e-4 });
      }
    }
    // A flake of dead skin, a few hundred corneocytes stuck together, lifting at one edge.
    {
      const c = [-1900, 320, SKIN_Z], F = B.child(c, rotZ(.5)), sz = 420 * k;
      if (sz > .8) {
        const on = ease((sz - .8) / 2), lift = ([x, y]) => [x, y, 3 + 45 * ease((x + 120) / 330) ** 2], out = FLAKE_OUT.map(lift), L = light2();
        F.p(out.map(p => [p[0] - L[0] * p[2] * .9, p[1] - L[1] * p[2] * .9, 1]), '#5a2c1c', { alpha: .22 * on, plain: true });
        F.p(out, '#efe5d8', { alpha: .82 * on, plain: true, edge: '#fff8ee', edgeAlpha: .7, edgeWidth: .8 });
        if (sz > 60) { const cells = []; for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) { const x = i * 35 + (j & 1) * 17 + (hash(i, j, 520) - .5) * 8, y = j * 30 + (hash(j, i, 521) - .5) * 8;
            if ((x / 220) ** 2 + (y / 160) ** 2 > .85) continue; const p = []; for (let m = 0; m < 6; m++) { const th = m * Math.PI / 3 + .3; p.push(lift([x + Math.cos(th) * 19, y + Math.sin(th) * 17])); } cells.push(p); }
          for (const p of cells) F.l([...p, p[0]], 1.2, '#c9b8a2', { min: .4, alpha: .5 * ease((sz - 60) / 60), bias: 1 }); }
        F.name([60, 0, 30], 'Flake of dead skin · about 0.4 mm', { focus: sizeOn(420, 18, 420), leader: true, size: 9e-4 });
      }
    }
    // A grain of rock salt, spread on the city's sidewalks in winter: halite, broken along its
    // cleavage, cloudy, with a little grime.
    {
      const c = [-2700, -3150, SKIN_Z + 380], G = B.child(c, mul(rotZ(.35), rotX(.12))), sz = 1300 * k;
      if (sz > .7) {
        const on = ease((sz - .7) / 2), V = SALT;
        G.e([60, -80, -376], [760, 600, 2], '#5a2c1c', { alpha: .22 * on, flat: true });
        for (const [fi, f] of SALT_FACES.entries()) G.p(f.map(i => V[i]), ['#d9d1c4', '#e6dfd4', '#cfc6b8', '#ddd5c9', '#d4ccbf', '#e9e3d9'][fi], { alpha: .93 * on, edge: '#ffffff', edgeAlpha: .55, edgeWidth: .8 });
        if (sz > 50) { const top = [V[1], V[5], V[7], V[3]]; for (let m = 1; m < 4; m++) { const u = m / 4.2; G.l([add(times(top[0], 1 - u), times(top[1], u)), add(times(top[3], 1 - u), times(top[2], u))].map(p => add(p, [0, 0, 3])), 3, '#ffffff', { min: .4, alpha: .35 * on, bias: 400 }); }
          for (let m = 0; m < 9; m++) G.e([(hash(m, 530) - .5) * 900, (hash(m, 531) - .5) * 700, 400], [18 + 30 * hash(m, 532), 14 + 20 * hash(m, 533), 2], '#7a6e60', { alpha: .5 * on, flat: true, bias: 2 }); }
        G.dim([-650, -560, -380], [650, -560, -380], [0, -1, 0], 700, '1.3 mm', { focus: sizeOn(1300, 22, 500) });
        G.name([0, 200, 420], 'Road salt · rock salt, about 1.3 mm', { focus: sizeOn(1300, 18, 520), leader: true, size: 2.2e-3 });
      }
    }
  }

  // ── a hair ───────────────────────────────────────────────────────────────────────────────
  // Micrometers: one hair 100 µm across along local x, curving gently; once it is wide enough,
  // the cuticle's scales, overlapping like tiles, every 6 µm (drawn).
  const HAIR_INK = '#6b4a2e';

  // Two millimeter-scale specimens beside the hand. Their supports have finite ends and
  // move out of the frame with their occupants as the camera approaches the skin.
  function specimen(B, length, reach) {
    const q = B.pl.s([0, 0, 0]), mm = B.px * q[3], a = flierOpacity(B, length);
    if (a < .005 || !inView(B.pl.view, q[0], q[1], reach * mm)) return null;
    return { M:B.as(B.alpha * a), pixels:length * mm };
  }
  function specimenName(M, name, length, pixels, at, body) {
    const caption = ease((pixels - 13) / 17);
    M.name(at, name, { focus:ease((pixels - 4) / 7), caption, size:length * 1e-3,
      body, hitRadius:clamp(pixels * .28, 13, 54),
      leader:{ rise:clamp(pixels * .52, 26, 74), reach:clamp(pixels * .36, 18, 70) } });
  }

  // An adult head louse, 2.6 mm from the back of its abdomen to the tip of the head.
  // One side grips a separate loose hair. The opposing thumb and hooked claw on each
  // short tibia are particularly conspicuous when seen from above.
  const LOUSE_SEGMENTS = [[-1.19,.18],[-1.02,.32],[-.82,.41],[-.62,.45],[-.42,.46],[-.22,.43],[-.035,.355]];
  const louseBack = (x,y) => [x,y,.275+.15*Math.sqrt(Math.max(0,1-((x+.58)/.81)**2-(y/.439)**2))+.009];
  function headLouse(B, t) {
    const pass = specimen(B, 2.6, 4.3); if (!pass) return;
    const {M, pixels} = pass, detail = ease((pixels - 14) / 30);
    const shaft = x => [x, -.62 + .022 * x * x, .06 + .014 * x];
    const strand = [-3.7,-2.8,-1.8,-.85,0,.9,1.9,2.95].map(shaft);
    M.chain(strand, [.043,.044,.043,.042,.041,.04,.039,.036], HAIR_INK);
    for (const s of SIDES) {
      for (let pair = 0; pair < 3; pair++) {
        const x = [.56,.29,.07][pair], rake = [.20,.015,-.25][pair];
        const wrist = x + rake, target = shaft(wrist), y = s * (s < 0 ? -target[1] : .62 + pair * .035);
        const z = target[2] + (s > 0 ? .09 : 0), joint = [wrist-.06, y+s*.09, z+.055];
        M.chain([[x,s*.18,.19],[x+rake*.3,s*.42,.24],joint], [.077,.065,.05], '#b89660');
        M.k(joint,.052,[wrist+.055,y+s*.018,z+.042],.034,'#aa8054');
        M.k(joint,.033,[wrist-.02,y-s*.035,z+.035],.012,'#76583e');
        M.chain([[wrist+.055,y+s*.018,z+.042],[wrist+.075,y-s*.065,z+.01],[wrist+.01,y-s*.09,z-.028],[wrist-.025,y-s*.047,z-.036]], [.031,.022,.014,.005], '#75573b');
      }
    }
    // Continuous pale cuticle over the scalloped abdomen, with amber edges and a
    // narrow darker gut visible through it. Spiracles sit just inside its margin.
    M.e([-.58,0,.275],[.81,.439,.15],'#cfba94');
    M.e([-.55,0,.39],[.62,.115,.039],'#a88c71',{ alpha:.63 * detail });
    for (const [x,w] of LOUSE_SEGMENTS) for (const s of SIDES) {
      M.e([x,s*w*.82,.265],[.142,w*.23,.094],'#b99b70');
      M.l([louseBack(x-.10,s*w*.81),louseBack(x-.078,s*w*.56),louseBack(x-.13,s*w*.15)],.014,'#8b7657',{ min:.28,alpha:.69*detail });
      M.e(louseBack(x,s*w*.85),[.033,.022,.015],'#6b5239',{ alpha:detail });
      M.l([[x-.03,s*w,.31],[x-.11,s*(w+.075),.33]],.009,'#8b7858',{ min:.25,alpha:.68*detail });
    }
    M.e([.34,0,.295],[.38,.32,.16],'#c8a674');
    M.e([.34,0,.426],[.25,.13,.034],'#e0c799',{ alpha:.74 * detail });
    M.e([.77,0,.25],[.18,.15,.10],'#a68861');
    M.e([.98,0,.29],[.23,.212,.13],'#c2a372');
    for (const s of SIDES) {
      M.e([.935,s*.184,.345],[.045,.03,.033],'#453a31');
      const antenna = [[1.075,s*.14,.34],[1.13,s*.25,.36],[1.2,s*.34,.37],[1.3,s*.408,.375],[1.405,s*(.435+.025*Math.sin(t*1.6+s)),.385]];
      M.chain(antenna,[.038,.032,.026,.021,.012],'#9a7953');
    }
    specimenName(M, 'Head louse · 2.6 mm', 2.6, pixels, [.93,.16,.37], [-.45,0,.43]);
  }

  // Female blacklegged tick, 3.3 mm including the forward-projecting mouthparts.
  // The hind legs hold the grass while the first pair samples the air (questing).
  const TICK_LEGS = [[.76,.98,1.51,2.02,.85],[.58,.72,1.06,.78,1.10],[.36,.15,-.12,-.40,1.17],[.15,-.32,-.89,-1.28,1.03]];
  const tickBack = (x,y) => [x,y,.26+.245*Math.sqrt(Math.max(0,1-((x+.26)/1.42)**2-(y/.86)**2))+.012];
  const TICK_SHIELD = (() => {
    const side = [[-.30,0],[-.20,.23],[.01,.44],[.30,.60],[.56,.65],[.79,.57],[.95,.41],[1.055,.22],[1.07,0]];
    const outline = [...side,...side.slice(1,-1).reverse().map(([x,y])=>[x,-y])];
    const middle = tickBack(.53,0);
    return outline.map(([x,y],i) => [middle,tickBack(x,y),tickBack(...outline[(i+1)%outline.length])]);
  })();
  function blackleggedTick(B, t) {
    const pass = specimen(B, 3.3, 6); if (!pass) return;
    const {M, pixels} = pass, detail = ease((pixels - 15) / 34);
    // A grass blade folds along its midrib and narrows to a point beside her head.
    const x = [-5.4,-4.9,-3.6,-1.8,-.1,1.3], widths = [.85,1.03,.98,.85,.60,0];
    const blade = (i,side) => [x[i]+(i === 0 ? .30*side : 0), side*widths[i]-.035*x[i]*x[i], -.115+.012*x[i]*x[i]-Math.abs(side)*.105*widths[i]];
    for (let i = 1; i < x.length; i++) for (const s of SIDES) {
      M.p([blade(i-1,0),blade(i-1,s),blade(i,s),blade(i,0)],s < 0 ? '#78804a' : '#909457');
      for (const fraction of [.27,.57,.84]) {
        M.l([blade(i-1,s*fraction),blade(i,s*fraction)].map(p=>add(p,[0,0,.009])),.016,'#bbc188',{ min:.35,alpha:detail*.73 });
      }
    }
    M.chain(x.map((_,i)=>add(blade(i,0),[0,0,.01])),[.035,.032,.028,.021,.012,.001],'#9ca365');
    for (const s of SIDES) for (const [i,[hip,knee,ankle,tip,spread]] of TICK_LEGS.entries()) {
      const lift = i ? 0 : .12 * Math.sin(t * 1.45 + s), y = i ? .47 - tip * .16 : 1.08 + lift;
      const foot = [tip, s*y, i ? -.06 : .48+lift];
      M.chain([[hip,s*.43,.16],[knee,s*.85,.29],[ankle,s*spread,.255+lift],foot], [.095,.073,.054,.030], '#4c3b32');
      M.k(foot,.03,[tip+.10,s*(y-.065),foot[2]-.04],.012,'#685747');
    }
    // The unfed idiosoma is flattened and unsegmented. A dark anterior dorsal
    // shield covers the copper cuticle at the shoulders, leaving the rear exposed.
    M.e([-.26,0,.22],[1.42,.89,.26],'#894532');
    M.e([-.26,0,.26],[1.42,.86,.245],'#b96647');
    for (const panel of TICK_SHIELD) M.p(panel,'#483a31',{ bias:.15 });
    for (const s of SIDES) {
      M.l([tickBack(-1.42,s*.20),tickBack(-1.13,s*.38),tickBack(-.72,s*.45),tickBack(-.44,s*.44)],.019,'#934f39',{ min:.28,alpha:.70*detail });
      M.l([tickBack(.30,s*.28),tickBack(.53,s*.35),tickBack(.79,s*.27)].map(p=>add(p,[0,0,.014])),.022,'#786455',{ min:.35,alpha:.74*detail,bias:.17 });
      for (let i = 0; i < 12; i++) {
        const x = .50+(hash(i,s,879)-.5)*.91, y = s*(.035+hash(i,s,880)*.34);
        M.e(add(tickBack(x,y),[0,0,.012]),[.020,.015,.009],'#302820',{ alpha:detail*.84,bias:.17 });
      }
    }
    M.e([1.12,0,.27],[.25,.252,.115],'#60483b');
    M.k([1.23,0,.27],.081,[1.62,0,.234],.032,'#815c43');
    for (const s of SIDES) M.k([1.19,s*.16,.29],.087,[1.56,s*.104,.269],.042,'#70513e');
    specimenName(M, 'Blacklegged tick · 3.3 mm', 3.3, pixels, [.58,.25,.50], [-.25,0,.51]);
  }
  function hair(B, t, view) {
    const S = view.S, a = between(S, 4e-2, 1.8e-2, 1.6e-4, 1e-4); if (a < .01) return;
    const H = B.as(B.alpha * a), x0 = B.pl.local(view.C)[0], reach = 2.2 * view.W / 1e-6 + 300, n = 36, step = 2 * reach / n, R = 50;
    const at = x => [x, 6e-6 * x * x, 0];
    for (let i = 0; i < n; i++) { const xa = x0 - reach + i * step; H.k(at(xa), R, at(xa + step), R, HAIR_INK); }
    const e = B.eye(), across = unit(cross([1, 0, 0], e)), fine = ease((R * B.px - 25) / 30);
    if (fine > .01) {
      const phi = Math.atan2(e[2], e[1]), spacing = 6;
      for (let x = Math.round((x0 - reach * .6) / spacing) * spacing; x < x0 + reach * .6; x += spacing) {
        const c = at(x), on = B.pl.s(c), pts = []; if (!inView(view, on[0], on[1], R * B.px * 1.3)) continue;
        for (let k = 0; k <= 10; k++) { const th = phi - 1.45 + k * .29; pts.push([c[0] + Math.sin(x * .7 + k) * 1.2 + 1.5 * Math.cos(k * .6), c[1] + Math.cos(th) * R * 1.01, c[2] + Math.sin(th) * R * 1.01]); }
        H.l(pts, .5, tone(HAIR_INK, .3), { alpha: fine * .55, bias: R * 1.2 });
      }
    }
    const c = at(x0 + 40);
    H.dim(add(c, times(across, R)), add(c, times(across, -R)), [1, 0, 0], x0 + 40, '100 µm');
    // Named along it from the point nearest the frame's middle on the screen. The point nearest the
    // frame's centre in depth is off the frame where the hair passes far behind (at the grain of sand).
    const qa = B.pl.s(at(x0 - reach / 2)), qb = B.pl.s(at(x0 + reach / 2)), ux = qb[0] - qa[0], uy = qb[1] - qa[1];
    const xn = x0 + reach * (clamp(((view.w / 2 - qa[0]) * ux + (view.h / 2 - qa[1]) * uy) / (ux * ux + uy * uy || 1)) - .5);
    H.name(add(at(xn + 300), times(across, R * 1.7)), 'Human hair · about 100 µm across', { leader: true, body: at(xn + 300) });
  }

  // ── the air: a droplet from a cough, pollen and dust ─────────────────────────────────────
  // Micrometers round the droplet's middle, in the street's own axes.
  const DROP_R = 70;
  const GRAINS = (() => { const r = seeded(11); return Array.from({ length: 7 }, (_, i) => { const a = r() * TAU, d = i ? 140 + r() * 320 : 118, z = (r() - .5) * 160; return [Math.cos(a) * d, Math.sin(a) * d * .7 - (i ? 0 : 30), z, .85 + r() * .3]; }); })();
  const DUST = (() => { const r = seeded(7); return Array.from({ length: 70 }, () => [(r() - .5) * 1800, (r() - .5) * 1200, (r() - .5) * 900, .3 + r() * 1.3, r(), r()]); })();
  const SPINES = fib(46);
  // Surface relief belongs to the seed or grain. Only the visible side is
  // projected, and the fine edges resolve continuously as the object passes.
  function coatPits(count, radius, sides) {
    return fib(count).map((normal, i) => {
      const u = unit(cross(normal, Math.abs(normal[1]) < .85 ? [0, 1, 0] : [1, 0, 0]));
      const v = cross(normal, u);
      const ring = Array.from({length:sides}, (_, j) => {
        const a = TAU * (j + hash(i, 515)) / sides;
        const r = radius * (.82 + .28 * hash(i, j, 516));
        return unit(add(normal, add(times(u, r * Math.cos(a)), times(v, r * Math.sin(a)))));
      });
      return { normal, ring };
    });
  }
  const POPPY_COAT = coatPits(96, .19, 6), POLLEN_COAT = coatPits(72, .075, 7);
  function drawCoat(B, radii, pits, shadow, rim) {
    const origin = B.pl.s([0, 0, 0]), r = Math.max(...radii) * B.px * origin[3];
    const amount = ease((r - 6) / 16);
    if (!amount || !inView(B.pl.view, origin[0], origin[1], r)) return;
    const eye = B.eye().map((x, i) => x / radii[i]), lift = Math.min(1.5, r * .015);
    B.f([0, 0, 0], ctx => {
      ctx.beginPath();
      for (const {normal, ring} of pits) {
        if (dot(eye, normal) <= 0) continue;
        for (let i = 0; i < ring.length; i++) {
          const v = ring[i], q = B.pl.s([v[0] * radii[0], v[1] * radii[1], v[2] * radii[2]]);
          if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]);
        }
        ctx.closePath();
      }
      ctx.globalAlpha = B.alpha * amount * .38; ctx.strokeStyle = shadow;
      ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(.75, lift * 1.8); ctx.stroke();
      ctx.globalAlpha = B.alpha * amount * .55; ctx.strokeStyle = rim;
      ctx.lineWidth = Math.max(.45, lift * .65); ctx.stroke();
    }, .01);
  }
  function air(B, t, view) {
    const S = view.S;
    // Fine dust, as soft specks, never smaller than a pixel.
    const dust = between(S, 5e-3, 2e-3, 1.5e-5, 7e-6);
    if (dust > .01) for (const [i, [x, y, z, r, p, q]] of DUST.entries()) {
      const c = [x + Math.sin(t * .3 + p * 9) * 18, y + Math.cos(t * .27 + q * 9) * 14, z];
      B.f(c, (ctx, s) => { const rr = Math.max(.9, r * B.px * s[3]); glow(ctx, s[0], s[1], rr * 2.2, '#d9efd7cc', B.alpha * dust * (.35 + q * .5)); });
      if (i === 3) B.name(c, 'Fine dust, PM2.5 · under 2.5 µm', { size: 4.5e-6, focus: dust * focusOf(index.droplet, S), leader: true });
    }
    // Seeds, grains and spores, each at its own size (Brandon, 2026-11-21: "add seeds and spores
    // and grain sizes"): a poppy seed about 1 mm; a grain of sand, 0.5 mm (sand is 0.06 to 2 mm
    // by the Wentworth scale); a grain of table salt, a cube about 0.3 mm; a grain of silt, 30 µm
    // (silt is 4 to 62 µm); a mushroom spore about 10 µm; a mould spore about 3 µm. Wind carries
    // all of them but the poppy seed and the salt, which are here for their size. Each is named
    // from when the frame is about its size until it is some twenty times that. The grain of sand
    // sits by the middle of the frame where the zoom stops for it (the stop has no build of its own),
    // in front of the skin of the walker's hand where the explorer dives into it.
    const near = size => (1 - ease((-Math.log(S / size) - .4) / .4)) * (1 - ease((Math.log(S / size) - 2.9) / .6));
    const speck = (c, radii, ink, size, name, figure, o = {}) => {
      const a = between(S, size * 60, size * 30, size * .8, size * .5); if (a < .01) return;
      const G = B.as(B.alpha * a), d = [c[0] + Math.sin(t * .31 + size * 1e5) * radii[0] * .25, c[1] + Math.cos(t * .27 + size * 1e5) * radii[0] * .2, c[2]];
      if (o.cube) { const h = radii[0], C = G.child(d, mul(rotY(.6), rotX(.35))), q = (pts, k) => C.p(pts, tone(ink, k), { plain: true, edge: '#ffffff', edgeAlpha: .25, edgeWidth: .6 });
        for (const [ax, sg, k] of [[2, 1, 0], [2, -1, -.2], [0, 1, -.14], [0, -1, -.24], [1, 1, .1], [1, -1, -.3]]) {       // six faces; the nearer are painted last
          const u = (ax + 1) % 3, v = (ax + 2) % 3, pt = (a, b) => { const o = [0, 0, 0]; o[ax] = sg * h; o[u] = a * h; o[v] = b * h; return o; };
          q([pt(-1, -1), pt(1, -1), pt(1, 1), pt(-1, 1)], k);
        } }
      else { G.e(d, radii, ink, { q: rotZ(o.turn || 0) }); if (o.lump) G.e(add(d, o.lump), times(radii, .62), tone(ink, -.06)); }
      if (view.explorer && o.coat) drawCoat(G.child(d, rotZ(o.turn)), radii, POPPY_COAT, '#172532', '#9a9ba4');
      const f = near(size);
      G.dim([d[0] - radii[0], d[1], d[2]], [d[0] + radii[0], d[1], d[2]], [0, -1, 0], -(d[1] - radii[1] * 1.5), figure, { size: size * 1.6, focus: f });
      G.name([d[0] + radii[0] * .7, d[1] + radii[1] * 1.1, d[2]], name, { size: size * 1.6, focus: f, leader: true, body: d });
    };
    speck([2100, -1500, 300], [520, 400, 360], '#59616e', 1e-3, 'Poppy seed · about 1 mm', '1 mm', { turn: .4, coat: true });
    speck([-560, -1010, 150], [255, 205, 190], '#d8c49a', 5e-4, 'Grain of sand · about 0.5 mm', '0.5 mm', { turn: -.3, lump: [70, -40, 60] });
    speck([760, -900, 150], [150, 150, 150], '#eef1f4', 3e-4, 'Grain of table salt · a cube about 0.3 mm', '0.3 mm', { cube: true });
    speck([172, -124, 40], [15, 12, 11], '#b7a488', 3e-5, 'Grain of silt · about 30 µm', '30 µm', { turn: .5, lump: [4, 3, 3] });
    speck([-131, 96, 20], [5, 3.6, 3.6], '#8a6248', 1e-5, 'Mushroom spore · about 10 µm', '10 µm', { turn: .7 });
    speck([101, 99, -10], [1.5, 1.5, 1.5], '#86a37e', 3e-6, 'Mold spore · about 3 µm', '3 µm');
    // Ragweed pollen: a ball about 20 µm across, covered in short spines.
    const pollen = between(S, 3.5e-3, 1.2e-3, 2.5e-5, 1.2e-5);
    if (pollen > .01) for (const [i, [x, y, z, k]] of GRAINS.entries()) {
      const r = 9.5 * k, c = [x, y, z], P = B.as(B.alpha * pollen);
      P.e(c, [r, r, r], '#d9c46a');
      if (view.explorer) drawCoat(P.child(c, I3), [r, r, r], POLLEN_COAT, '#75612b', '#f4e4a4');
      const spines = ease((r * B.px - 2.5) / 6);
      if (spines > .01) for (const d of SPINES) P.k(add(c, times(d, r * .96)), r * .11, add(c, times(d, r * 1.24)), r * .02, '#efe0a0', { alpha: spines });
      if (!i) { P.dim([x - r, y, z], [x + r, y, z], [0, -1, 0], -(y - r - 9), '20 µm', { size: 3.6e-5 }); P.name([x + r * .8, y + r * 1.3, z], 'Ragweed pollen · about 20 µm', { size: 3.6e-5, leader: true, body: c }); }
    }
    // The droplet: a ball of water from a cough, 140 µm across; inside it, a faint tint.
    const drop = view.explorer ? 0 : narrowing(S, 4e-3, 1.5e-3) * (1 - narrowing(S, 2.5e-6, 1.2e-6)); if (drop < .01) return;
    const inside = Math.hypot(...B.pl.local(view.C)) < DROP_R, diag = Math.hypot(view.w, view.h);
    B.f([0, 0, 0], (ctx, s) => {
      const r = DROP_R * B.px * s[3];
      if (r > diag * 2.5) { if (inside) { ctx.globalAlpha = B.alpha * drop * .2; ctx.fillStyle = '#1d4a60'; ctx.fillRect(0, 0, view.w, view.h); } return; }
      const g = ctx.createRadialGradient(s[0] - r * .3, s[1] - r * .35, r * .05, s[0], s[1], r);
      g.addColorStop(0, '#bfe6ff2a'); g.addColorStop(.7, '#5aa0c814'); g.addColorStop(.95, '#9fd6ff38'); g.addColorStop(1, '#e8f6ff66');
      ctx.globalAlpha = B.alpha * drop; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s[0], s[1], r, 0, TAU); ctx.fill();
    }, -DROP_R * 3);
    B.f([0, 0, 0], (ctx, s) => {
      const r = DROP_R * B.px * s[3]; if (r > diag * 2.5) return;
      ctx.globalAlpha = B.alpha * drop * .55; ctx.strokeStyle = '#d8f0ff'; ctx.lineWidth = Math.max(1, r * .008); ctx.beginPath(); ctx.arc(s[0], s[1], r, 0, TAU); ctx.stroke();
      ctx.globalAlpha = B.alpha * drop * .5; ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(s[0] - r * .38, s[1] - r * .45, r * .15, r * .07, -.6, 0, TAU); ctx.fill();
      ctx.globalAlpha = B.alpha * drop * .3; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(1, r * .022); ctx.beginPath(); ctx.arc(s[0], s[1], r * .9, Math.PI * .15, Math.PI * .55); ctx.stroke();
    }, DROP_R * 3);
    const f = focusOf(index.droplet, S);
    B.dim([-DROP_R, 0, 0], [DROP_R, 0, 0], [0, -1, 0], DROP_R + 22, '140 µm', { focus: f });
    B.name([DROP_R * .55, DROP_R * 1.05, 0], 'Droplet from a cough · about 140 µm', { focus: f, leader: true, body: [0, 0, 0] });
  }

  // ── a cheek cell ─────────────────────────────────────────────────────────────────────────
  // Micrometers, in the cell's axes: it lies flat in x, y, about 2 µm thick, 55 µm across, its
  // nucleus bulging above it. Organelles round the nucleus; bacteria from the mouth on top.
  const CELL_R = 27, NUC = { c: [4.2, 0, .3], r: [4.3, 4.3, 2.2] }, NUCLEOLUS = { c: [5.4, -1.2, .6], r: [1.1, 1.1, .85] };
  const CELL_EDGE = Array.from({ length: 48 }, (_, i) => { const t = i / 48 * TAU; return [Math.cos(t) * CELL_R * (1 + .12 * Math.sin(3 * t + 1) + .07 * Math.sin(7 * t)) + 3, Math.sin(t) * CELL_R * (.86 + .1 * Math.cos(2 * t) + .06 * Math.sin(5 * t + 2))]; });
  const MITO = Array.from({ length: 24 }, (_, i) => { const a = hash(i, 1) * TAU, d = 6 + hash(i, 2) * 13, len = 1 + hash(i, 3), ang = hash(i, 5) * TAU, c = [NUC.c[0] + Math.cos(a) * d, NUC.c[1] + Math.sin(a) * d * .85, (hash(i, 4) - .5) * .5]; return { a: add(c, [Math.cos(ang) * len / 2, Math.sin(ang) * len / 2, 0]), b: add(c, [-Math.cos(ang) * len / 2, -Math.sin(ang) * len / 2, 0]), c }; });
  const VESICLES = Array.from({ length: 46 }, (_, i) => { const a = hash(i, 11) * TAU, d = 5.6 + hash(i, 12) * 15; return [NUC.c[0] + Math.cos(a) * d, NUC.c[1] + Math.sin(a) * d * .85, (hash(i, 13) - .5) * .6, .12 + hash(i, 14) * .3]; });
  const GRANULES = Array.from({ length: 380 }, (_, i) => { const a = hash(i, 51) * TAU, d = Math.sqrt(hash(i, 52)) * CELL_R * .9; return [Math.cos(a) * d + 3, Math.sin(a) * d * .86, -.95]; });
  const STREP = Array.from({ length: 10 }, (_, i) => [-12 + i * .92, 6.5 + Math.sin(i * .6) * .6, 1.5]);
  const STAPH = Array.from({ length: 14 }, (_, i) => { const a = i * 2.4, d = Math.sqrt(i) * .62; return [13 + Math.cos(a) * d, -5 + Math.sin(a) * d, 1.55 + (i % 3) * .3]; });
  const ECOLI = [[-4.5, -7.6, .4], [11.5, 6.6, 2.1], [-15, -12, 1.2]];
  // More of what a cheek cell holds: bundles of keratin filaments (a cheek cell is a lining
  // cell full of them) running across it; the microridges in its surface, fingerprint-like and
  // about 0.3 µm wide (Uehara and others on buccal epithelium); a centrosome by the nucleus with
  // microtubules spreading from it; and lysosomes. Where and how many are drawn.
  const KERATIN = Array.from({ length: 34 }, (_, i) => { const a = hash(i, 61) * Math.PI, y0 = (hash(i, 62) - .5) * CELL_R * 1.5, pts = [];
    for (let s = -12; s <= 12; s++) { const x = s * 2.3, y = y0 + Math.sin(s * .45 + i) * 1.4 + hash(i, s, 63) * .5; const p = [Math.cos(a) * x - Math.sin(a) * y + 3, Math.sin(a) * x + Math.cos(a) * y, -.5 + hash(i, 64) * .6]; if (Math.hypot((p[0] - 3) / CELL_R, p[1] / (CELL_R * .86)) < .9) pts.push(p); }
    return pts; }).filter(p => p.length > 3);
  const RIDGES = Array.from({ length: 26 }, (_, i) => { const c = [hash(i, 71) * 40 - 17, (hash(i, 72) - .5) * 36], a = hash(i, 73) * TAU, pts = [];
    for (let s = 0; s <= 14; s++) { const u = s / 14, ang = a + Math.sin(u * 3 + i) * .9; pts.push([c[0] + Math.cos(ang) * (u * 5 - 2.5) + Math.sin(u * 5) * .6, c[1] + Math.sin(ang) * (u * 5 - 2.5), 1.02]); }
    return pts; }).filter(p => p.every(q => Math.hypot((q[0] - 3) / CELL_R, q[1] / (CELL_R * .86)) < .85));
  const CENTROSOME = [NUC.c[0] - 6.4, NUC.c[1] + 2.2, .2];
  const TUBULES = Array.from({ length: 22 }, (_, i) => { const a = i / 22 * TAU + hash(i, 81) * .2, len = 9 + hash(i, 82) * 12, pts = [];
    for (let s = 0; s <= 10; s++) { const u = s / 10; pts.push([CENTROSOME[0] + Math.cos(a + Math.sin(u * 2 + i) * .15) * len * u, CENTROSOME[1] + Math.sin(a + Math.sin(u * 2 + i) * .15) * len * u * .86, .2 - u * .3]); }
    return pts; });
  const LYSOSOMES = Array.from({ length: 14 }, (_, i) => { const a = hash(i, 91) * TAU, d = 7 + hash(i, 92) * 12; return [NUC.c[0] + Math.cos(a) * d, NUC.c[1] + Math.sin(a) * d * .85, (hash(i, 93) - .5) * .5, .25 + hash(i, 94) * .2]; });
  const stainSprites = new Map();
  if (typeof pageTheme !== 'undefined') pageTheme.onChange(() => stainSprites.clear());
  function stain(B,p,r,ink,alpha,bias=0) {
    // An unresolved concentration of dye: a soft point, cached by colour. Draw
    // it at its projected size, without a hard outline or a shaded sphere.
    B.f(p,(ctx,q)=>{
      let sprite=stainSprites.get(ink);
      if(!sprite) {
        sprite=document.createElement('canvas'); sprite.width=sprite.height=64;
        const pen=sprite.getContext('2d'), g=pen.createRadialGradient(32,32,0,32,32,32);
        g.addColorStop(0,ink); g.addColorStop(.42,ink+'df'); g.addColorStop(.75,ink+'57'); g.addColorStop(1,ink+'00');
        pen.fillStyle=g; pen.fillRect(0,0,64,64); stainSprites.set(ink,sprite);
      }
      const radius=r*B.px*q[3];
      ctx.globalAlpha=alpha*B.alpha;
      ctx.drawImage(sprite,q[0]-radius,q[1]-radius,2*radius,2*radius);
    },bias);
  }
  const nuclearStain = (() => {
    const out=[], random=seeded(5240), offsets=fib(101);
    for(const [i,d] of fib(82).entries()) {
      const shell=.48+.33*random();
      const centre=NUC.c.map((v,j)=>v+d[j]*NUC.r[j]*shell);
      const r=.17+.25*random();
      out.push({p:centre,r:r*1.23,a:.12+.16*random()});
      for(let j=0;j<5;j++) {
        const off=offsets[(i*5+j*11)%offsets.length];
        const radius=r*(.13+.34*random());
        out.push({p:add(centre,times(off,r*(.4+.5*random()))),r:radius,a:.16+.16*random()});
      }
    }
    return out;
  })();
  function cell(B, t, view) {
    const S = view.S;
    const whole = between(S,1.2e-3,4e-4,1.4e-6,6e-7)*(view.explorer ? (1-narrowing(S,4.5e-6,1.8e-6))*(1-view.poreFocus) : 1);
    if (whole < .01) return;
    const C = B.as(B.alpha * whole), cellF = focusOf(index.cell, S), nucF = focusOf(index.nucleus, S);
    // An optical section through the nucleus. The cytoplasm and its surface
    // ridges leave the focal plane before the chromosome-paint signal is resolved.
    const nuclearSection = view.explorer ? narrowing(S,53e-6,17e-6) : 0;
    const cytoplasm = 1-nuclearSection;
    if(nuclearSection>.001) C.f(NUC.c,ctx=>{
      ctx.globalAlpha=C.alpha*nuclearSection*.98; ctx.fillStyle='#101822';
      ctx.fillRect(0,0,view.w,view.h);
    },-100);
    // The floor of the cell, under everything in it, and the membrane over it (faint).
    C.p(CELL_EDGE.map(([x, y]) => [x, y, -1]), '#4a2a42', { alpha: .85*cytoplasm, edge: '#e3a9c4', edgeAlpha: .55, edgeWidth: 1.2, plain: true });
    const granuleDetail = ease((B.px * CELL_R - 32) / 65) * between(S, 3e-4, 1.2e-4, 3e-6, 1.6e-6)*cytoplasm;
    if (granuleDetail > .01) for (const p of GRANULES) C.f(p, (ctx, s) => { ctx.globalAlpha = C.alpha * granuleDetail * .4; ctx.fillStyle = '#c995b0'; ctx.fillRect(s[0], s[1], 1.2, 1.2); });
    const fibres = between(S, 3e-4, 1.4e-4, 3e-6, 1.6e-6)*cytoplasm;
    if (fibres > .01) {
      for (const k of KERATIN) C.l(k, .09, '#e9b9a0', { alpha: fibres * .45, min: .5 });
      for (const k of RIDGES) C.l(k, .3, '#ffd8ea', { alpha: fibres * .3, min: .5, bias: 1.2 });
    }
    C.p(CELL_EDGE.map(([x, y]) => [x, y, 1]), '#7a4a6a', { alpha: .18*cytoplasm, edge: '#ffd8ea', edgeAlpha: .4, edgeWidth: .8, plain: true, bias: 1 });
    // The nucleus, the membrane over it, the nucleolus seen through it.
    const nuc = between(S, 5e-4, 1.6e-4, 1.8e-6, 9e-7);
    const prophase = view.explorer ? divisionView(S) : 0;
    C.e(NUC.c, NUC.r, view.explorer ? '#514c77' : '#5d4c9c', { alpha: nuc * (view.explorer ? .58+.37*nuclearSection : .95), bias: -6*nuclearSection });
    if (nuclearSection>.008) {
      // Fixed concentrations of nuclear stain mottle the section. Its texture
      // stays inside the nuclear boundary under a turn.
      const section = C.as(C.alpha*nuc*nuclearSection*(1-.88*prophase));
      for (const g of nuclearStain) stain(section,g.p,g.r,'#a79bbd',g.a,1.8);
    }
    C.e(NUCLEOLUS.c, NUCLEOLUS.r, '#8a6fd6', { alpha: nuc * .45*(1-prophase), bias: 2.4 });
    C.e(NUC.c, [5.2, 5.2, 2.9], '#7a4a6a', { alpha: nuc * .14*cytoplasm, bias: .8 });
    // Organelles: mitochondria with their folds, vesicles, the rough ER round the nucleus, the Golgi.
    const org = between(S, 2.2e-4, 8e-5, 2.6e-6, 1.3e-6)*cytoplasm, O = C.as(C.alpha * org);
    if (org > .01) {
      for (const m of MITO) {
        O.k(m.a, .28, m.b, .28, '#c4644a');
        if (.28 * B.px > 6) { const d = unit(sub(m.b, m.a)), n = [-d[1], d[0], 0]; for (let k = 1; k < 7; k++) { const p = add(m.a, times(sub(m.b, m.a), k / 7)); O.l([add(p, times(n, (k % 2 ? .22 : -.22))), add(add(p, times(d, .05)), times(n, k % 2 ? -.04 : .04))], .03, '#ffb08f', { alpha: .8, bias: .4 }); } }
      }
      for (const [x, y, z, r] of VESICLES) O.e([x, y, z], [r, r, r * .8], hash(x, y) > .7 ? '#5a2e4a' : '#e6a1d0', { alpha: .8 });
      for (const [x, y, z, r] of LYSOSOMES) O.e([x, y, z], [r, r, r * .9], '#3d2440', { alpha: .9 });
      for (const tb of TUBULES) O.l(tb, .025, '#9fd8c8', { alpha: .5, min: .5 });
      for (const sd of [-1, 1]) O.k(add(CENTROSOME, [sd * .12, -.2, 0]), .1, add(CENTROSOME, [sd * .12 + (sd > 0 ? .4 : 0), .2, sd > 0 ? .3 : 0]), .1, '#bff0e0');
      for (let k = 0; k < 6; k++) { const rr = 5.1 + k * .32, pts = []; for (let s = 0; s <= 50; s++) { const a = Math.PI * (.55 + s / 50 * .9), wob = Math.sin(s * .9 + k * 2) * .06; pts.push([NUC.c[0] + Math.cos(a) * (rr + wob), NUC.c[1] + Math.sin(a) * (rr + wob), -.1]); } O.l(pts, .06, '#c98fb0', { alpha: .7, min: .5 }); }
      for (let k = 0; k < 5; k++) { const pts = []; for (let s = 0; s <= 16; s++) { const a = Math.PI * (1.12 + s / 16 * .7); pts.push([-4.5 + Math.cos(a) * (1.3 - k * .08), 7 + k * .32 + Math.sin(a) * (1.3 - k * .08), .1]); } O.l(pts, .18, '#e6a1d0', { alpha: .8 }); }
      const m0 = MITO.reduce((a, m) => Math.hypot(...sub(m.c, NUC.c)) < Math.hypot(...sub(a.c, NUC.c)) ? m : a);
      O.name(m0.c, 'Mitochondrion · about 1 to 2 µm', { size: 2.7e-6, focus: nucF, leader: true });
      O.name([-4.5, 8.6, .1], 'Golgi apparatus', { size: 5e-6, focus: nucF, leader: true });
      O.name(CENTROSOME, 'Centrosome · microtubules spread from it', { size: 5e-6, focus: nucF, leader: true });
      O.name(LYSOSOMES[2].slice(0, 3), 'Lysosome · about 0.5 µm', { size: 9e-7, focus: nucF, leader: true });
      O.name(KERATIN[4][Math.floor(KERATIN[4].length / 2)], 'Keratin filaments · 10 nm thick, in bundles', { focus: cellF * fibres, leader: true });
    }
    // Bacteria from the mouth on the cell: a chain of streptococci, a cluster of staphylococci,
    // E. coli with their flagella (two with bacteriophages landed on them).
    const bug = between(S, 2.4e-4, 9e-5, 1.6e-6, 8e-7)*cytoplasm, G = C.as(C.alpha * bug);
    if (bug > .01) {
      for (const [i, p] of STREP.entries()) G.e(p, [.5, .43, .43], '#8f78d8', { q: rotZ(Math.sin(i * .6) * .4) });
      for (const p of STAPH) G.e(p, [.5, .5, .5], '#e8c46a');
      for (const [n, [x, y, ang]] of ECOLI.entries()) {
        const d = [Math.cos(ang + t * .02), Math.sin(ang + t * .02), 0], a = add([x, y, 1.5], times(d, -.8)), b = add([x, y, 1.5], times(d, .8));
        for (let f = 0; f < 4; f++) { const pts = []; for (let s = 0; s <= 24; s++) { const u = s / 24; pts.push(add(add(a, times(d, -u * 5)), [-d[1] * ((f - 1.5) * .25 + Math.sin(u * 14 - t * 5 + f) * .35 * u), d[0] * ((f - 1.5) * .25 + Math.sin(u * 14 - t * 5 + f) * .35 * u), .1 * f])); } G.l(pts, .025, '#b5ee62', { alpha: .7, min: .5 }); }
        G.k(a, .45, b, .45, '#7fae4a');
        if (n < 2) for (let p = 0; p < 3; p++) {
          const foot = add([x,y,1.95],times(d,-.5+p*.5));
          phage(G,foot,(p-1)*.35,d);
          if (view.explorer) G.name(add(foot,[0,0,.15]), 'Bacteriophage T4', {
            focus: ease((G.px*.23-2)/7), size: 230e-9, hitRadius: G.px*.12, pickOnly: p!==1, leader: true
          });
        }
        if (!n) { G.dim(a, b, [0, -1, 0], -(y - 1.1), '2 µm', { focus: nucF, short: true, size: 3.6e-6 }); G.name(add(b, [.5, .8, 0]), 'E. coli · about 2 µm long', { size: 3.6e-6, focus: nucF, leader: true }); }
      }
      G.name(STREP[6], 'Streptococcus · about 1 µm each, in chains', { size: 4e-6, focus: nucF, leader: true });
      G.name(STAPH[0], 'Staphylococcus aureus · about 1 µm each', { size: 2.5e-6, focus: nucF, leader: true });
    }
    C.dim([-CELL_R + 3, 0, -1], [CELL_R + 3, 0, -1], [0, -1, 0], CELL_R * 1.05, '55 µm', { focus: cellF });
    C.name([-14, 20, 1], 'Cheek cell · from the inside of a mouth', { focus: cellF, leader: true });
    C.dim([NUC.c[0] - NUC.r[0], NUC.c[1], NUC.c[2]], [NUC.c[0] + NUC.r[0], NUC.c[1], NUC.c[2]], [0, -1, 0], -(NUC.c[1] - NUC.r[1] - 1.4), '8.5 µm', { focus: nucF * nuc });
    C.name([NUC.c[0] + 2.4, NUC.c[1] + 3.7, 1.0], 'Cell nucleus · about 8.5 µm', { size: 1.5e-5, focus: nucF * nuc, leader: true });
  }
  // A bacteriophage T4 on a surface (micrometers): a head about 120 × 86 nm on a 140 nm tail, legs splayed.
  function phage(B, foot, lean, d) {
    const up = unit([Math.sin(lean) * d[0], Math.sin(lean) * d[1], 1]), base = add(foot, times(up, .02)), top = add(base, times(up, .14));
    B.k(base, .011, top, .011, '#8fa0e0'); B.e(add(top, times(up, .06)), [.043, .043, .06], '#b9c8ff', { q: frameOf([1, 0, 0], up) });
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU, o = [Math.cos(a) * .09, Math.sin(a) * .09, -.02]; B.l([base, add(base, add(o, times(up, .04))), add(foot, times(o, 1.4))], .006, '#a8b6f0', { min: .4 }); }
  }

  // ── at the nucleus: its envelope, the pores in it, viruses waiting ──────────────────────
  // Nanometers, on the top of the nucleus: the envelope as a sheet, nuclear pores 120 nm across
  // in it (how many and where, drawn), each a ring of eight with a plug in its middle. An
  // adenovirus docks at the one under the middle of the frame; influenza, SARS-CoV-2 and
  // rhinoviruses wait nearby with ribosomes.
  const PORES = (() => { const out = [[0, 0]]; for (let j = -7; j <= 7; j++) for (let i = -7; i <= 7; i++) { if (!i && !j) continue; out.push([(i + (j & 1) * .5) * 430 + (hash(i, j, 11) - .5) * 160, j * 372 + (hash(i, j, 12) - .5) * 160]); } return out; })();
  const ADENO = (() => { const p = PORES.reduce((a, q) => Math.hypot(q[0] + 380, q[1] - 300) < Math.hypot(a[0] + 380, a[1] - 300) ? q : a); return [p[0], p[1], 74]; })();
  const VIRUSES = [['flu', [-680, -170, 150]], ['covid', [300, -200, 170]], ['flu', [560, 330, 260]], ['rhino', [150, 260, 70]], ['rhino', [188, 236, 78]], ['rhino', [170, 292, 92]], ['covid', [-420, -330, 210]]];
  const RIBOSOMES = (() => { const r = seeded(29), out = []; while (out.length < 34) { const p = [(r() - .5) * 1700, (r() - .5) * 1300, 30 + r() * 200]; if (Math.hypot(p[0], p[1]) > 120 && Math.hypot(...sub(p, ADENO)) > 110 && VIRUSES.every(([, c]) => Math.hypot(...sub(p, c)) > 90)) out.push(p); } return out; })();
  const FLU_SPIKES = fib(64), COVID_SPIKES = fib(28);
  const nearbyComparisons = [['flu',[-126,-114,75]],['covid',[155,110,86]],['rhino',[92,-110,52]]];
  // Subtle variations in the drawn membrane help the eye track the same patch while zooming.
  const membraneGrain = (() => {
    const random = seeded(314);
    return Array.from({ length: 490 }, () => {
      const x = (random() - .5) * 3300, y = (random() - .5) * 3300;
      const angle = .38 * Math.sin(y / 270) + (random() - .5) * .85, len = 14 + 58 * random();
      const dx = Math.cos(angle) * len, dy = Math.sin(angle) * len;
      return { x, y, stroke: [[x - dx, y - dy, -6], [x, y + dx * .11, -6], [x + dx, y + dy, -6]], bright: random() > .55 };
    });
  })();
  function envelope(B, t, view) {
    const S = view.S;
    // In the explorer the envelope is the neighbouring cell's, shown when the pore is visited.
    const coverage = view.explorer ? view.poreFocus : 1;
    const a = coverage * (view.explorer ? between(S,42e-6,3.2e-6,390e-9,123e-9) : between(S,1.8e-5,3.2e-6,260e-9,78e-9));
    const vir = coverage * between(S,4.8e-6,1.2e-6,view.explorer?340e-9:110e-9,view.explorer?155e-9:55e-9);
    if (a < .006 && vir < .006) return;
    const here = B.pl.middle(), R = Math.min(.62 * Math.hypot(view.W, view.W * view.h / view.w) / 1e-9, 1600), sheet = '#7f6aa8', pore = '#b9a6e0';
    if (a > .01) {
      const E = B.as(B.alpha * a), backing = view.explorer ? narrowing(S, 3e-6, .65e-6)*.76 : narrowing(S, 8e-6, 2.7e-6);
      E.disc([here[0], here[1], 0], [1, 0, 0], [0, 1, 0], R, ctx => { const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, sheet + 'e0'); g.addColorStop(.75, sheet + 'c0'); g.addColorStop(1, sheet + '00'); ctx.globalAlpha = E.alpha * backing; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fill(); }, E.pl.s([0, 0, -30])[2]);
      // On the card every pore has its ring of subunits once it is a few pixels across.
      const detail = FULL ? ease((B.px * 120 - 2) / 4) : ease((B.px * 120 - 9) / 36);
      const relief = ease((E.px * 20 - 1.5) / 9) * backing;
      if (relief > .01) for (const g of membraneGrain) {
        const near = 1 - ease((Math.hypot(g.x - here[0], g.y - here[1]) / R - .67) / .37);
        if (near > .01) E.l(g.stroke, 1.8, g.bright ? '#ccbbe0' : '#443958', { min: .48, alpha: relief * near * .21 });
      }
      if (view.explorer) drawSurfacePores(E, view, detail, pore);
      else for (const [x, y] of PORES) {
        const far = Math.hypot(x - here[0], y - here[1]) / R;
        if (far >= .95) continue;
        const P = E.as(E.alpha * (1 - ease((far - .64) / .31)));
        // The aperture and rim stay in the plane of the envelope at every resolution.
        P.disc([x, y, 0], [1, 0, 0], [0, 1, 0], 60, ctx => {
          ctx.globalAlpha = P.alpha * .85;
          const well = ctx.createRadialGradient(-.16, -.10, .03, 0, 0, .8);
          well.addColorStop(0, '#423b60'); well.addColorStop(.64, '#514369'); well.addColorStop(1, '#8975a6');
          ctx.fillStyle = well; ctx.beginPath(); ctx.arc(0, 0, .77, 0, TAU); ctx.fill();
          ctx.globalAlpha = P.alpha * (.94 - .47 * detail);
          ctx.strokeStyle = pore; ctx.lineWidth = .26; ctx.stroke();
        });
        if (detail < .005) continue;
        const D = P.as(P.alpha * detail);
        for (let k = 0; k < 8; k++) {
          const u = k / 8 * TAU + .2, dx = Math.cos(u), dy = Math.sin(u);
          const base = [x + dx * 46, y + dy * 46, 8];
          D.e(base, [14, 14, 10], pore);
          const next = u + TAU / 8;
          D.l([base, [x + Math.cos(next) * 46, y + Math.sin(next) * 46, 8]], 4.8, '#9c8ab9', { min: .45, bias: -3, alpha: .76 });
          D.l([base, [x + dx * 62, y + dy * 62, 50]], 3, tone(pore, .2), { alpha: .6, min: .5 });
        }
        D.e([x, y, 2], [17, 17, 9], tone(sheet, -.45));
      }
      E.dim([-60, 0, 10], [60, 0, 10], [0, -1, 0], -92, '120 nm');
      E.name([33, -33, 12], 'Nuclear pore · in the nucleus’s envelope', { size: 2.2e-7, leader: true });
      E.name([-420, 260, 0], 'Nuclear envelope · two membranes round the DNA', { leader: true });
      // A microtubule over the envelope, 25 nm across, and a kinesin walking along it with a
      // vesicle: two heads stepping 8 nm at a time on a stalk about 80 nm long (Vale 2003).
      // Where they are is drawn.
      const MT = 230, kin = ((t * 16) % 560) - 300, step = (t * 2) % 2, lead = step < 1 ? 1 : 0, Y = view.explorer ? -340 : -150;
      E.k([-1600, Y, MT], 12.5, [1600, Y, MT], 12.5, '#7fc8b4', { alpha: .9 });
      const subunits = ease((E.px * 8 - 1.5) / 3.5);
      for (let x = -1600; x < 1600; x += 8) if (Math.abs(x - kin) < 400 && subunits > .01) E.f([x, Y, MT + 12.5], (ctx, s) => { ctx.globalAlpha = E.alpha * subunits * .35; ctx.fillStyle = '#c9f0e4'; ctx.fillRect(s[0] - .5, s[1] - .5, 1, 1); });
      const h1 = [kin - 4 + lead * 8, Y, MT + 16], h2 = [kin + 4 - lead * 8, Y, MT + 16 + Math.sin(step * Math.PI) * 6], hip = [kin, Y, MT + 32];
      E.e(h1, [5, 3, 3.5], '#ffcf6a'); E.e(h2, [5, 3, 3.5], '#ffcf6a'); E.k(h1, 1.4, hip, 1.4, '#ffcf6a'); E.k(h2, 1.4, hip, 1.4, '#ffcf6a');
      E.k(hip, 1.6, [kin, Y, MT + 105], 1.6, '#f1b45a'); E.e([kin, Y, MT + 155], [50, 50, 50], '#e6a1d0', { alpha: .85 });
      E.name([kin + 30, Y, MT + 60], 'Kinesin · walking a vesicle along a microtubule, 8 nm a step', { size: 1.8e-7, leader: true });
    }
    if (vir < .01) return;
    const V = B.as(B.alpha * vir), spin = t * .05;
    // The adenovirus over the pore: its shell, with a fibre and knob at each corner.
    const ac = view.explorer ? [-132,82,78] : ADENO, corners = icosa(V, ac, 45, '#6fbf8a', mul(rotZ(.3 + spin), rotX(.55)));
    for (const v of corners) { const d = unit(sub(v, ac)), end = add(v, times(d, 28)); V.k(v, 1.3, end, 1.1, '#b8f0c8'); V.e(end, [4.5, 4.5, 4.5], '#b8f0c8'); }
    V.dim([ac[0] - 45, ac[1], ac[2]], [ac[0] + 45, ac[1], ac[2]], [0, 1, 0], ac[1] + 110, '90 nm');
    if (view.explorer) V.name(ac, 'Adenovirus', { focus: ease((B.px*90-1)/4), caption: ease((B.px*90-11)/10), size: 90e-9, hitRadius: 55*B.px, leader: true, priority: true });
    else V.name([ac[0] - 20, ac[1] + 30, ac[2] + 30], 'Adenovirus · about 90 nm, docking at a pore', { size: 1.6e-7, leader: true });
    // Of several alike (two influenza viruses, three rhinoviruses, the ribosomes), the one named is
    // the one nearest the middle of the frame: naming the first in the list left the one in view
    // without a name whenever the first was outside the frame.
    const off = p => { const q = V.pl.s(p); return Math.max(Math.abs(q[0] - view.w / 2) / view.w, Math.abs(q[1] - view.h / 2) / view.h); };   // as a share of the frame, so one inside it wins
    const nearest = {};
    for (const [n, [kind, c0]] of VIRUSES.entries()) if (nearest[kind] === undefined || off(c0) < off(VIRUSES[nearest[kind]][1])) nearest[kind] = n;
    for (const [n, [kind, c0]] of (view.explorer ? nearbyComparisons : VIRUSES).entries()) {
      const c = add(c0, [Math.sin(t * .4 + n) * 4, Math.cos(t * .3 + n) * 4, 0]), q = mul(rotZ(n + spin), rotX(n * .7));
      if (kind === 'flu') { V.e(c, [50, 50, 50], '#5f8fbf'); FLU_SPIKES.forEach((d0, k) => { const d = apply(q, d0); V.k(add(c, times(d, 48)), 2.4, add(c, times(d, 62)), 2.8, k % 6 ? '#9fd0ff' : '#ffd36a'); }); }
      else if (kind === 'covid') { V.e(c, [45, 45, 45], '#b85a4a'); COVID_SPIKES.forEach(d0 => { const d = apply(q, d0); V.k(add(c, times(d, 43)), 1.7, add(c, times(d, 55)), 1.7, '#ff8f7a'); V.e(add(c, times(d, 59)), [5, 5, 5], '#ff8f7a'); }); }
      else icosa(V, c, 15, '#ffd36a', q);
      if (view.explorer) {
        const diameter = kind === 'rhino' ? 30 : 100;
        V.name(c, {flu:'Influenza virus',covid:'SARS-CoV-2',rhino:'Rhinovirus'}[kind], { focus: ease((B.px*diameter-1)/4), caption: ease((B.px*diameter-11)/10), leader: true, size: diameter*1e-9, hitRadius: B.px*diameter*.58, priority: true });
      } else if (nearest[kind] === n) V.name(add(c, [0, kind === 'rhino' ? 6 : 20, 0]), { flu: 'Influenza virus · about 100 nm', covid: 'SARS-CoV-2 · about 100 nm', rhino: 'Rhinovirus · about 30 nm' }[kind], { leader: true, size: kind === 'rhino' ? 5.4e-8 : 1.8e-7 });
    }
    const ribosomes = view.explorer ? RIBOSOMES.filter((_,i)=>i%5===0) : RIBOSOMES;
    const ribosome = ribosomes.reduce((a, p) => off(p) < off(a) ? p : a);
    for (const p of ribosomes) {
      V.e(p,[12.5,12.5,12.5],view.explorer?'#bb9fa6':'#f2d27a');
      V.e(add(p,[5,4,5]),[8,8,8],view.explorer?'#897d92':'#c9a240',{bias:2});
      if (view.explorer || p===ribosome) V.name(p, 'Ribosome · about 25 nm', {focus: view.explorer ? ease((B.px*25-3)/10) : B.focus, leader: true, size: 4.5e-8, hitRadius: B.px*13, pickOnly: p!==ribosome});
    }
  }

  // ── the frames things are drawn in ───────────────────────────────────────────────────────
  const BEE_ROT = mul(rotY(Math.PI + .2), rotZ(.06)), HAIR_ROT = mul(rotZ(.62), rotY(.35)), CELL_ROT = mul(rotX(-.55), rotY(.25));
  // On the top of the nucleus, a little to one side: the point the zoom goes through its envelope.
  const T_ENV = (() => { const u = NUC.c[0] - 1, v = NUC.c[1] - .6; return [u, v, NUC.c[2] + NUC.r[2] * Math.sqrt(1 - ((u - NUC.c[0]) / NUC.r[0]) ** 2 - ((v - NUC.c[1]) / NUC.r[1]) ** 2)]; })();
  const ENV_N = unit([(T_ENV[0] - NUC.c[0]) / NUC.r[0] ** 2, (T_ENV[1] - NUC.c[1]) / NUC.r[1] ** 2, (T_ENV[2] - NUC.c[2]) / NUC.r[2] ** 2]);
  const ENV_ROT = mul(mul(CELL_ROT, frameOf([0, 1, 0], ENV_N)), rotZ(.18)), CHAIN_ROT = mul(ENV_ROT, rotZ(-.3));
  // Put the pores directly on the same ellipsoid used for the whole nucleus. Tangent
  // coordinates at the selected pore map the close-up onto its original surface patch.
  const surfacePores = (() => {
    const toCell = mul(T3(CELL_ROT), ENV_ROT), toEnvelope = T3(toCell);
    const relative = sub(T_ENV, NUC.c);
    function locate(point, selected) {
      const c = times(apply(toEnvelope, sub(point, relative)), 1000);
      const normal = unit(apply(toEnvelope, point.map((v,j) => v / NUC.r[j]**2)));
      const axis = Math.abs(normal[1]) < .9 ? [0,1,0] : [1,0,0];
      const x = unit(cross(axis,normal)), y = cross(normal,x);
      return { c, normal, x, y, selected };
    }
    const patch = PORES.filter(([x,y])=>Math.hypot(x,y)<1850).map(([x,y])=>{
      const ray = add(relative,apply(toCell,[x*.001,y*.001,0]));
      const p = times(ray,1 / Math.hypot(...ray.map((a,i)=>a/NUC.r[i])));
      return locate(p, x===0 && y===0);
    });
    const tangentPatch = patch.slice();
    for (const d of fib(1050)) {
      const p = locate(d.map((v,i)=>v*NUC.r[i]),false);
      if (!tangentPatch.some(q=>Math.hypot(...sub(q.c,p.c))<208)) patch.push(p);
    }
    return patch;
  })();
  function drawSurfacePores(E, view, detail, poreInk) {
    const radius = E.px*60, eye = E.eye(), zoom = narrowing(view.S, 3e-6, 750e-9);
    if (radius < .32) return;
    for (const {c,normal,x,y,selected} of surfacePores) {
      const facing = dot(normal,eye);
      if (facing<=0) continue;
      const at = E.pl.s(c), pad = radius*1.5;
      if (at[0]<-pad || at[0]>view.w+pad || at[1]<-pad || at[1]>view.h+pad) continue;
      const opacity = E.alpha*ease(radius/.9)*ease(facing/.35)*
        (selected ? 1 : (.16+.46*zoom));
      if (opacity<.008) continue;
      const D = E.as(opacity);
      D.disc(c,x,y,60,ctx=>{
        ctx.globalAlpha=opacity*.82; ctx.fillStyle='#302744';
        ctx.beginPath();ctx.arc(0,0,.74,0,TAU);ctx.fill();
        ctx.globalAlpha=opacity*(.92-.38*detail);
        ctx.strokeStyle=poreInk;ctx.lineWidth=.24;ctx.stroke();
      });
      if (detail<.01) continue;
      // Eight repeating subunits, cytoplasmic ring and nuclear basket. The original
      // aperture remains visible as this detail resolves.
      const rim = [];
      for (let i=0;i<8;i++) {
        const a=TAU*i/8+.2, spoke=add(times(x,Math.cos(a)),times(y,Math.sin(a)));
        const outer=add(c,add(times(spoke,47),times(normal,8)));
        rim.push(outer);
        D.e(outer,[13,13,9],poreInk,{alpha:detail});
        if (selected) {
          D.l([outer,add(c,add(times(spoke,58),times(normal,39)))],3,'#d1b6d6',{alpha:detail*.7,min:.45});
          D.l([add(c,times(spoke,45)),add(c,add(times(spoke,19),times(normal,-55)))],2,'#9f91b3',{alpha:detail*.58,min:.45});
        }
      }
      D.l([...rim,rim[0]],4.6,'#ad96bc',{alpha:detail*.76,min:.45});
    }
  }
  // The view the zoom settles into inside the droplet: a three-quarter look onto the cell, from a
  // little above. What lies under the envelope is placed along that line of sight, so that going
  // down into it the frame stays over the same place.
  const DEEP = mul(mul(rotX(.3), rotY(-.36)), T3(CELL_ROT)), TOWARD_EYE = apply(T3(DEEP), [0, 0, 1]), OUT = apply(ENV_ROT, [0, 0, 1]);
  const under = depth => times(TOWARD_EYE, -depth / dot(TOWARD_EYE, OUT));

  // ── DNA wound round histones ─────────────────────────────────────────────────────────────
  // Nanometers, inside the nucleus under the pore: a string of nucleosomes, each a core of
  // histones with DNA wound 1.65 turns round it in a left-handed coil (radius 4.18 nm and pitch
  // 2.39 nm, drawn), about 11 nm across and 6 thick; the DNA between them straight. The DNA the
  // zoom goes into runs from (−6.8, 0, 0) to (6.8, 0, 0): four turns of 3.4 nm.
  const COIL = { R: 4.18, pitch: -2.39, turns: 1.65 }, LINKER = 6.8;
  const CHAIN = (() => {
    const { R, pitch, turns } = COIL, half = turns * Math.PI, rise = pitch / TAU;
    const coilAt = (c, th, mid) => add(c, [R * Math.cos(th), R * Math.sin(th), rise * (th - mid)]);
    const tangentAt = th => unit([-R * Math.sin(th), R * Math.cos(th), rise]);
    // A nucleosome whose coil leaves at `exit` heading `dir`, or arrives at `entry` heading `dir`.
    const fromExit = (exit, dir) => { const th = Math.atan2(-dir[0], dir[1]), mid = th - half; return { c: sub(exit, [R * Math.cos(th), R * Math.sin(th), rise * half]), from: th - 2 * half, to: th, mid }; };
    const fromEntry = (entry, dir) => { const th = Math.atan2(-dir[0], dir[1]), mid = th + half; return { c: sub(entry, [R * Math.cos(th), R * Math.sin(th), -rise * half]), from: th, to: th + 2 * half, mid }; };
    const entryOf = n => coilAt(n.c, n.from, n.mid), exitOf = n => coilAt(n.c, n.to, n.mid);
    const n1 = fromExit([-LINKER, 0, 0], [1, 0, 0]), n2 = fromEntry([LINKER, 0, 0], [1, 0, 0]);
    const n0 = fromExit(sub(entryOf(n1), times(tangentAt(n1.from), 14)), tangentAt(n1.from)), n3 = fromEntry(add(exitOf(n2), times(tangentAt(n2.to), 30)), tangentAt(n2.to));
    // More of the string either way: linkers 12 to 24 nm, bending as they go (drawn).
    // Each one further from the eye than the last, so the string falls away behind the DNA the
    // zoom goes into rather than across it.
    const r = seeded(13), turn = (d, a) => unit([d[0] * Math.cos(a) - d[1] * Math.sin(a), d[0] * Math.sin(a) + d[1] * Math.cos(a), 0]);
    const away = apply(T3(CHAIN_ROT), TOWARD_EYE), back = (n, k) => { n.c = sub(n.c, times(away, 9 + 7 * k)); };
    const before = [], after = [];
    let first = n0; for (let k = 0; k < 4; k++) { const d = turn(tangentAt(first.from), (r() - .5) * 1.1), n = fromExit(sub(entryOf(first), times(d, 16 + r() * 10)), d); back(n, k); before.unshift(n); first = n; }
    let last = n3; for (let k = 0; k < 4; k++) { const d = turn(tangentAt(last.to), (r() - .5) * 1.1), n = fromEntry(add(exitOf(last), times(d, 16 + r() * 10)), d); back(n, k); after.push(n); last = n; }
    const nucleosomes = [...before, n0, n1, n2, n3, ...after], target = before.length + 1;
    // The DNA's path, every base pair (0.34 nm): its points and the axes round it.
    const path = [];
    const coil = n => { const step = .34 / Math.hypot(R, rise); for (let th = n.from; th <= n.to + 1e-9; th += step) { const p = coilAt(n.c, th, n.mid), t = tangentAt(th), out = unit(sub(p, add(n.c, [0, 0, rise * (th - n.mid)]))); path.push({ p, t, a: out, b: cross(t, out) }); } };
    const line = (p, q, mine) => { const t = unit(sub(q, p)), last = path[path.length - 1].a, a = unit(sub(last, times(t, dot(last, t)))), b = cross(t, a), n = Math.round(Math.hypot(...sub(q, p)) / .34); for (let i = 1; i < n; i++) path.push({ p: add(p, times(sub(q, p), i / n)), t, a, b, mine }); };
    nucleosomes.forEach((n, k) => { coil(n); if (k < nucleosomes.length - 1) line(k === target ? [-LINKER, 0, 0] : exitOf(n), k === target ? [LINKER, 0, 0] : entryOf(nucleosomes[k + 1]), k === target); });
    const rr = seeded(5); path.forEach((s, i) => {
      s.s=i*.34; s.base=Math.floor(rr()*4);
    });
    // The pair the zoom goes into: the base pair at the middle of the measured stretch.
    let middle = 0; path.forEach((s, i) => { if (s.mine && Math.abs(s.p[0]) < Math.abs(path[middle].p[0]) + (path[middle].mine ? 0 : 1e9)) middle = i; });
    path[middle].base = 0;                                             // adenine on the first strand
    return { nucleosomes, path, middle, cores: [n1, n2].map(n => n.c) };
  })();
  const BASE_INKS = ['#ffcf6a', '#7fe3c2', '#ff9d8a', '#b8a6ff'];
  // Chromosome 2 in two cell-cycle states. Isolate its interphase territory first,
  // then show a division-stage chromosome at the same site. The selected fold of
  // its long arm ends in the molecular model's coordinates (nanometers).
  const divisionView = S => narrowing(S,21e-6,7.2e-6);
  const chromosome = (() => {
    const axes = mul(T3(mul(DEEP,CHAIN_ROT)),mul(rotZ(-.24),rotX(-.39)));
    const axis = (side,u) => {
      const d = Math.abs(u);
      // Metaphase: the sisters lie side by side, pressed together along their arms and
      // pinched in at the centromere. Chromosome 2 is about 4.9 µm long (chromosome 1, the
      // longest, is about 5 µm in mitosis; Rotel, Genetics); each chromatid about 0.55 µm
      // thick and the pair about 1.1 µm across (Booth and others, Mol. Cell 2016). Its
      // centromere is 93.9 of its 242 million base pairs along, so the short arm is 0.39 of it.
      return [side*(150+130*d+40*Math.sin(d*Math.PI))+40*Math.sin(u*3),
        -u*(u<0 ? 1910 : 2990), 120*u+40*Math.sin(u*4+side)+side*26];
    };
    const radius = u => (132+132*ease(Math.abs(u)/.32))*(1+.07*Math.sin(u*16+.9));
    function surface(side,u,angle,r=radius(u)) {
      const tangent = unit(sub(axis(side,u+.001),axis(side,u-.001)));
      const across = unit(cross([0,0,1],tangent)), front = cross(tangent,across);
      return add(axis(side,u),add(times(across,r*Math.cos(angle)),times(front,r*Math.sin(angle))));
    }
    const locus = .48, face = 1.12, anchor = surface(1,locus,face);
    const local = p => apply(axes,sub(p,anchor)), arms = [];
    const middle = local([0,-90,0]), centromere = local([0,0,0]);
    for (const side of [-1,1]) {
      const sections = [];
      for (let i=0;i<=36;i++) {
        const u = i/18-1;
        sections.push({p:local(axis(side,u)),radius:radius(u)});
      }
      arms.push({side,sections});
    }
    // The exposed loop leaves and returns to the same arm. Between these two
    // curves is the measured nucleosome geometry, joined at both ends.
    const rim = u => local(surface(1,u,face));
    const a = CHAIN.path[0], b = CHAIN.path[CHAIN.path.length-1];
    const enter = unit(sub(CHAIN.path[1].p,a.p)), leave = unit(sub(b.p,CHAIN.path[CHAIN.path.length-2].p));
    const smooth = knots => {
      const pts = [];
      for(let i=0;i<knots.length-1;i++) {
        const a=knots[Math.max(0,i-1)], b=knots[i], c=knots[i+1], d=knots[Math.min(knots.length-1,i+2)];
        for(let j=0;j<8;j++) {
          const t=j/8, t2=t*t, t3=t2*t;
          pts.push(b.map((v,k)=>.5*(2*v+(c[k]-a[k])*t+(2*a[k]-5*v+4*c[k]-d[k])*t2+(3*v-a[k]-3*c[k]+d[k])*t3)));
        }
      }
      return [...pts,knots[knots.length-1]];
    };
    const rootA = rim(locus-.083), rootB = rim(locus+.084);
    const approach = smooth([rootA,add(rootA,apply(axes,[12,-30,52])),apply(axes,[-115,122,90]),sub(a.p,times(enter,34)),a.p]);
    const departure = smooth([b.p,add(b.p,times(leave,33)),apply(axes,[119,-62,110]),add(rootB,apply(axes,[36,62,50])),rootB]);
    const flanks = [];
    for(const [i,theta] of [.14,.54,1.74,2.12,2.55].entries()) {
      const u=locus+(i%2-.5)*.13, base=radius(u);
      const pts=[];
      for(let j=0;j<=28;j++) {
        const t=j/28, bend=Math.sin(Math.PI*t);
        const pos=u+(t-.5)*.145+bend*.023*Math.cos(i+t*5);
        pts.push(local(surface(1,pos,theta+.19*bend*Math.sin(i+t*5),base+(64+i*9)*bend)));
      }
      flanks.push(pts);
    }
    // Two returns on this face of the chromatid fold back past the chosen locus.
    // Their root and return stay on the same arm as the micron-scale loops.
    // These coordinates describe the fold once, in nanometers, in its own frame.
    const localFold = T3(mul(DEEP, CHAIN_ROT));
    const bendTo = (index, points) => {
      const original = flanks[index];
      flanks[index] = smooth([original[0], ...points.map(p => apply(localFold, p)), original.at(-1)]);
    };
    bendTo(1, [[75,4,-80], [45,28,-47], [23,19,-27], [0,20,-31],
      [-28,29,-47], [-49,6,-61], [-41,-54,-57], [18,-201,-18]]);
    bendTo(2, [[-96,230,-93], [-68,83,-76], [-47,15,-53], [-25,-8,-39],
      [-16,-22,-30], [11,-24,-26], [27,-9,-24], [41,19,-41], [-30,68,-24]]);
    // Folded chains behind the exposed locus. Each one leaves and rejoins the long
    // arm. Their depth, turn radius and points of contact vary along the chromosome.
    // Human metaphase microscopy shows irregular packing (Nishino et al., 2012).
    const packed = [
      [.13,-.046,.11, [[-140,139,-98],[-78,84,-65],[-66,39,-31],[-42,12,-27],[-11,10,-17],
        [-1,21,-23],[17,42,-43],[28,82,-54],[12,119,-64],[34,150,-72]]],
      [1.88,-.11,.027, [[104,-125,-92],[60,-86,-75],[32,-54,-45],[21,-25,-21],[5,-11,-19],
        [-9,-26,-22],[-40,-42,-33],[-74,-29,-63],[-82,3,-76],[-61,55,-86]]],
      [.74,-.095,.077, [[-135,96,-81],[-112,56,-81],[-81,45,-52],[-41,67,-43],[-14,68,-51],
        [7,39,-65],[12,5,-45],[39,-15,-49],[79,-7,-54],[112,32,-88],[133,78,-104]]],
      [2.33,-.061,.105, [[154,-76,-118],[98,-99,-94],[65,-89,-70],[60,-57,-47],[82,-33,-51],
        [77,-4,-62],[51,20,-49],[20,7,-40],[-16,2,-48],[-50,34,-79],[-74,87,-101]]],
      [.39,-.12,.051, [[-166,-81,-128],[-119,-67,-106],[-91,-26,-82],[-111,8,-73],[-93,54,-84],
        [-70,60,-78],[-34,39,-68],[-44,1,-49],[-30,-27,-53],[8,-64,-74],[64,-85,-102]]],
      [2.76,-.048,.131, [[150,133,-145],[118,91,-106],[128,44,-87],[99,20,-78],[59,38,-82],
        [37,76,-72],[6,82,-63],[-34,63,-74],[-60,77,-94],[-54,134,-120]]],
      [1.49,-.14,.12, [[-180,-130,-146],[-135,-122,-112],[-96,-153,-94],[-42,-141,-77],[-23,-103,-58],
        [-49,-77,-65],[-57,-46,-74],[-29,-26,-83],[7,-43,-92],[49,-91,-116],[108,-121,-136]]]
    ].map(([theta, start, end, knots]) => smooth([
      local(surface(1,locus+start,theta)), ...knots.map(p=>apply(localFold,p)), local(surface(1,locus+end,theta+.16))
    ]));
    // Resolve each chain into cores, their DNA windings and the intervening linkers.
    // Only the selected stretch carries individual base pairs.
    const beads = [], linkers = [], packedRuns = [];
    for(const pts of [approach,departure,...flanks,...packed]) {
      const neighbor = packed.includes(pts), flank = neighbor || flanks.includes(pts);
      const firstBead=beads.length, firstLink=linkers.length;
      let next=12, previous = pts[0];
      for(let i=1;i<pts.length;i++) {
        const d=sub(pts[i],pts[i-1]), length=Math.hypot(...d), along=unit(d);
        while(next<length) {
          const c=add(pts[i-1],times(along,next));
          let normal=along, x=unit(cross(along,Math.abs(along[2])<.85 ? [0,0,1] : [1,0,0])), y=cross(along,x);
          if (neighbor) {
            // Tilt consecutive cores about different axes inside a folded chain.
            const turn=TAU*hash(beads.length,34), tilt=.35+hash(beads.length,86);
            normal=unit(add(along,add(times(x,tilt*Math.cos(turn)),times(y,tilt*Math.sin(turn)))));
            x=unit(cross(y,normal)); y=cross(normal,x);
          }
          const wrap=[];
          const steps=neighbor?24:40;
          for(let j=0;j<=steps;j++) {
            // x, y and normal are right-handed. Positive rise and decreasing
            // angle give the same left-handed superhelix as the selected core.
            const t=j/steps, angle=-t*TAU*COIL.turns;
            wrap.push(add(c,add(times(normal,(t-.5)*4),add(times(x,4.3*Math.cos(angle)),times(y,4.3*Math.sin(angle))))));
          }
          const lobes = Array.from({length:8}, (_, j) => {
            const a = (j % 4) * TAU / 4 + (j < 4 ? 0 : .59);
            return add(c, add(times(normal, j < 4 ? -.9 : .9), add(times(x, 1.7 * Math.cos(a)), times(y, 1.7 * Math.sin(a)))));
          });
          // Short arcs can sort in front of or behind their own core. Cache the
          // short polylines for the more numerous, optically recessed neighbors.
          const arcs = neighbor ? Array.from({length:6},(_,j)=>wrap.slice(j*4,j*4+5)) : null;
          beads.push({c,wrap,lobes,flank,arcs});
          linkers.push({p:previous, q:wrap[0], flank});
          previous = wrap.at(-1);
          next += neighbor ? 13 + 7*hash(i,beads.length) : 18 + 5*hash(i,beads.length);
        }
        next-=length;
      }
      linkers.push({p:previous, q:pts.at(-1), flank});
      if (neighbor) for (let start=firstBead;start<beads.length;start+=4) {
        const end=Math.min(start+4,beads.length), first=firstLink+start-firstBead;
        const group=beads.slice(start,end), path=[linkers[first].p];
        const axis=[start===firstBead ? pts[0] : beads[start-1].c,...group.map(b=>b.c)];
        for (const bead of group) {
          for (let i=0;i<bead.wrap.length;i+=3) path.push(bead.wrap[i]);
        }
        if (end===beads.length) { path.push(pts.at(-1)); axis.push(pts.at(-1)); }
        const center=group[group.length>>1].c;
        const radius=Math.max(...path.map(p=>Math.hypot(...sub(p,center))))+5;
        const run={path,axis,center,radius,resolved:0};
        // Distant windings and their intervening linkers are one stroke. The
        // close view resolves the very same stretch into individually lit cores.
        for (let i=0;i<group.length;i++) {
          group[i].run=run; linkers[first+i].run=run;
        }
        if (end===beads.length) linkers.at(-1).run=run;
        packedRuns.push(run);
      }
    }
    const backbone = CHAIN.path.filter((_,i)=>i%3===0 || i===CHAIN.path.length-1).map(p=>p.p);
    // Each sister's kinetochore sits on its outer face at the centromere, facing a pole.
    const kinetochores = [-1,1].map(side => local(surface(side,0,side>0 ? 0 : Math.PI)));
    return {middle,centromere,arms,approach,departure,flanks,packedRuns,beads,linkers,backbone,kinetochores,
      armCentre:local(axis(1,.31)),loopCentre:apply(axes,[10,8,24])};
  })();
  const TERRITORY_CENTRE = chromosome.middle;
  // Interphase in a chromosome-paint view: the signal fills a contiguous,
  // irregular territory. At this scale individual strands cannot be resolved.
  const territory = (() => {
    const random=seeded(1902), directions=fib(31);
    return [[-680,-165,-55,340],[-450,105,-30,370],[-260,325,-160,290],[30,295,-35,305],
      [210,130,65,330],[140,-100,45,310],[-75,-250,25,310],[-360,-235,-35,235],
      [440,120,-65,250],[590,-45,10,240]].map(([x,y,z,r])=>{
      const c=add(TERRITORY_CENTRE,[x,y,z]);
      const grain=directions.map(d=>{
        const p=add(c,d.map((v,i)=>v*r*[.87,.76,.60][i]*(.52+.4*random())));
        return {p,r:r*(.07+.14*random()),a:.25+.36*random()};
      });
      return {c,r,grain};
    });
  })();

  // ── condensed chromatin: soft tubes with a granular surface ──────────────────────────────
  // A metaphase chromatid is not a smooth rod. Electron microscopy of whole human metaphase
  // chromosomes shows a fuzzy, granular surface of packed chromatin, the two sisters pressed
  // together, a primary constriction at the centromere and a thin periphery layer round both
  // (Booth and others, Mol. Cell 2016). Each chromatid here is a tube along its axis (points and
  // radii in its frame's units) with granules set on its surface, lit as a fluorescent dye
  // lights it: brightest where it is thickest. How many granules are drawn, and how big, follows
  // their size on the screen; their places are fixed, so they stay put under a turn.
  // How much detail the device can take: fewer granules and microtubules where the browser
  // says the device has under 4 GB of memory (Chrome on Android does; Safari says nothing, and
  // core counts are reported too unevenly to go by).
  const DETAIL = (() => { const m = typeof navigator !== 'undefined' && navigator.deviceMemory; return m ? clamp(m / 4, .5, 1) : 1; })();
  const R2A = .7548776662, R2B = .5698402910;          // the R2 sequence: any first n are spread evenly
  function makeTube(pts, radii, count, seed) {
    const n = pts.length, len = [0];
    for (let i = 1; i < n; i++) len.push(len[i - 1] + Math.hypot(...sub(pts[i], pts[i - 1])));
    const L = len[n - 1], tan = pts.map((_, i) => unit(sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)])));
    // A frame carried along the axis without twisting.
    let nr = unit(cross(tan[0], Math.abs(tan[0][2]) < .9 ? [0, 0, 1] : [1, 0, 0]));
    const nor = [], bin = [];
    for (let i = 0; i < n; i++) { nr = unit(sub(nr, times(tan[i], dot(nr, tan[i])))); nor.push(nr); bin.push(cross(tan[i], nr)); }
    const r0 = radii[0], r1 = radii[n - 1], span = L + r0 + r1, grain = new Float32Array(count * 7);
    let area = 0; for (let i = 1; i < n; i++) area += TAU * (radii[i] + radii[i - 1]) / 2 * (len[i] - len[i - 1]);
    area += TAU * (r0 * r0 + r1 * r1);
    for (let j = 0; j < count; j++) {
      const h = hash(j, seed, 3), s = ((.5 + j * R2A + (hash(seed, j, 5) - .5) * 1.4 / count) % 1 + 1) % 1 * span - r0, a = ((.5 + j * R2B) % 1 + (hash(j, seed, 9) - .5) * .5) * TAU;
      let c, d;
      if (s < 0 || s > L) {                                 // over the rounded ends (equal heights, equal areas)
        const k = s < 0 ? 0 : n - 1, out = s < 0 ? times(tan[0], -1) : tan[n - 1], f = Math.min(1, (s < 0 ? -s : s - L) / radii[k]);
        d = add(times(out, f), times(add(times(nor[k], Math.cos(a)), times(bin[k], Math.sin(a))), Math.sqrt(1 - f * f)));
        c = add(pts[k], times(d, radii[k] * (.95 + .1 * h)));
      } else {
        let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (len[m] <= s) lo = m; else hi = m; }
        const t = (s - len[lo]) / ((len[hi] - len[lo]) || 1), lerp = (A, B) => add(times(A[lo], 1 - t), times(B[hi], t));
        d = unit(add(times(lerp(nor, nor), Math.cos(a)), times(lerp(bin, bin), Math.sin(a))));
        c = add(lerp(pts, pts), times(d, (radii[lo] * (1 - t) + radii[hi] * t) * (.95 + .1 * h)));
      }
      grain.set([c[0], c[1], c[2], d[0], d[1], d[2], hash(seed, j, 7)], j * 7);
    }
    return { pts, radii, grain, count, area, mid: pts[n >> 1] };
  }
  const grainSprites = new Map();
  if (typeof pageTheme !== 'undefined') pageTheme.onChange(() => grainSprites.clear());
  function grainSprite(ink) {
    let sprite = grainSprites.get(ink); if (sprite) return sprite;
    sprite = document.createElement('canvas'); sprite.width = sprite.height = 32;
    const pen = sprite.getContext('2d'), g = pen.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, ink); g.addColorStop(.5, ink + 'e0'); g.addColorStop(.8, ink + '48'); g.addColorStop(1, ink + '00');
    pen.fillStyle = g; pen.fillRect(0, 0, 32, 32); grainSprites.set(ink, sprite); return sprite;
  }
  // Once a patch of packed chromatin spans several pixels, show fixed folds in
  // it. Drawing a translucent radial halo here made the whole arm look defocused.
  function packedGrain(ink, orientation) {
    const key = ink + ':' + orientation;
    let tile = grainSprites.get(key);
    if (tile) return tile;
    tile = document.createElement('canvas'); tile.width = tile.height = 32;
    const c = tile.getContext('2d');
    c.translate(16,16); c.rotate(orientation*Math.PI*.37);
    const rnd = seeded(77+orientation), points = [];
    for (let i=0;i<9;i++) {
      const a = i*TAU/9, r = 10+4*rnd();
      points.push([r*Math.cos(a),.8*r*Math.sin(a)]);
    }
    const neutral = hexMix(ink,'#554a43',.70);
    const light = c.createLinearGradient(-5,-9,5,11);
    light.addColorStop(0,tone(neutral,.10)); light.addColorStop(.6,neutral);
    light.addColorStop(1,tone(neutral,-.22));
    const last = points[points.length-1], first = points[0];
    c.beginPath(); c.moveTo((last[0]+first[0])/2,(last[1]+first[1])/2);
    for (let i=0;i<points.length;i++) {
      const a = points[i], b = points[(i+1)%points.length];
      c.quadraticCurveTo(a[0],a[1],(a[0]+b[0])/2,(a[1]+b[1])/2);
    }
    c.fillStyle = light; c.fill(); c.clip();
    // Fine surface markings break up the density without assigning separate
    // particles or a repeated ring shape to the otherwise unresolved packing.
    c.lineCap = 'round'; c.lineWidth = 1.4;
    for (let i=0;i<14;i++) {
      const x = 23*rnd()-11, y = 20*rnd()-10;
      c.strokeStyle = tone(neutral,i%2 ? -.15 : .13);
      c.beginPath(); c.moveTo(x,y);
      c.quadraticCurveTo(x+2,y-2,x+3+rnd()*2,y-1); c.stroke();
    }
    grainSprites.set(key,tile);
    return tile;
  }
  // A tile of mottled chromatin: soft granules of four tones, about 9 px apart, wrapping round
  // its edges, for the chromatids too many and too far to cover in granules of their own.
  const mottles = new Map();
  if (typeof pageTheme !== 'undefined') pageTheme.onChange(() => mottles.clear());
  function mottle(ctx, pal) {
    let m = mottles.get(pal); if (m) return m;
    const tile = document.createElement('canvas'); tile.width = tile.height = 96;
    const pen = tile.getContext('2d'), random = seeded(1212), inks = pal.grain.map(grainSprite);
    for (let k = 0; k < 150; k++) {
      const x = random() * 96, y = random() * 96, r = 4 + 4 * random(), ink = inks[Math.min(3, Math.floor(random() * 4.2))];
      pen.globalAlpha = .55 + .4 * random();
      for (const dx of [-96, 0, 96]) for (const dy of [-96, 0, 96]) pen.drawImage(ink, x + dx - r, y + dy - r, 2 * r, 2 * r);
    }
    m = ctx.createPattern(tile, 'repeat'); mottles.set(pal, m); return m;
  }
  // The outline of a tube `k` times as thick, moved (ox, oy) on the screen, from its points on the
  // screen (T.sx, T.sy) and its radii there (T.sr).
  // As one closed line, where the tube allows it (T.plain: it neither turns sharply on the screen
  // nor is seen nearly end on): along one side, back along the other, with a disc at each end.
  // That fills four times as fast as the general way, which any other tube gets: a disc at every
  // `every`th point and at both ends, and the band joining each point to the next (a little
  // longer than its piece where the discs are sparse, so the bands overlap). Either way all of
  // it is wound the same way, so that filling it fills the union (seen end on, the discs still
  // make it round).
  const GON = Array.from({ length: 10 }, (_, i) => [Math.cos(i * TAU / 10), Math.sin(i * TAU / 10)]);
  function tubeTrace(ctx, T, k, ox, oy, every) {
    const X = T.sx, Y = T.sy, R = T.sr, n = X.length;
    if (T.plain && every > 0) {
      const NX = T.nx, NY = T.ny, l = n - 1;
      ctx.moveTo(X[0] + ox - NX[0] * R[0] * k, Y[0] + oy - NY[0] * R[0] * k);
      for (let i = 1; i < n; i++) ctx.lineTo(X[i] + ox - NX[i] * R[i] * k, Y[i] + oy - NY[i] * R[i] * k);
      for (let i = l; i >= 0; i--) ctx.lineTo(X[i] + ox + NX[i] * R[i] * k, Y[i] + oy + NY[i] * R[i] * k);
      ctx.closePath();
      ctx.moveTo(X[0] + ox + R[0] * k, Y[0] + oy); ctx.arc(X[0] + ox, Y[0] + oy, R[0] * k, 0, TAU); ctx.moveTo(X[l] + ox + R[l] * k, Y[l] + oy); ctx.arc(X[l] + ox, Y[l] + oy, R[l] * k, 0, TAU);
      return;
    }
    every = Math.abs(every); const e = every > 1 ? .3 : 0;
    // (True circles at the two ends; between them ten-sided ones, no different once the bands lie over them.)
    for (let i = 0; i < n; i++) if (i % every === 0 || i === n - 1) { const r = R[i] * k, x = X[i] + ox, y = Y[i] + oy;
      if (i === 0 || i === n - 1 || every === 1) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); } else { ctx.moveTo(x + r, y); for (let m = 1; m < 10; m++) ctx.lineTo(x + GON[m][0] * r, y + GON[m][1] * r); ctx.closePath(); } }
    for (let i = 1; i < n; i++) {
      const dx = X[i] - X[i - 1], dy = Y[i] - Y[i - 1], d = Math.hypot(dx, dy); if (d < .01) continue;
      const ux = dx / d, uy = dy / d, ra = R[i - 1] * k, rb = R[i] * k, ax = X[i - 1] + ox - ux * ra * e, ay = Y[i - 1] + oy - uy * ra * e, bx = X[i] + ox + ux * rb * e, by = Y[i] + oy + uy * rb * e;
      ctx.moveTo(ax + uy * ra, ay - ux * ra); ctx.lineTo(bx + uy * rb, by - ux * rb); ctx.lineTo(bx - uy * rb, by + ux * rb); ctx.lineTo(ax - uy * ra, ay + ux * ra); ctx.closePath();
    }
  }
  // A placed thing's projection without making arrays: local (x, y, z) to `out` [x, y, depth, scale].
  const projector = pl => { const { o, A } = pl, V = pl.view, px = V.px, D = V.D;
    return (x, y, z, out) => { const X = o[0] + A[0] * x + A[1] * y + A[2] * z, Y = o[1] + A[3] * x + A[4] * y + A[5] * z, Z = o[2] + A[6] * x + A[7] * y + A[8] * z, f = D / Math.max(D * .1, D - Z);
      out[0] = V.cx + X * px * f; out[1] = V.cy - Y * px * f; out[2] = Z; out[3] = f; return out; }; };
  // The same frame moved `by` (its units) straight toward the eye: it draws the same on the
  // screen (the eye is meters away) but is painted after anything that close behind it. The
  // dividing cell's contents are painted after its own cytoplasm this way, so that the tissue
  // round the cell is painted behind or over the cell as a whole.
  const lifted = (B, view, by) => B.frame(add(B.pl.pos, times(apply(T3(view.R), [0, 0, 1]), by * B.pl.k)), B.pl.rot, B.pl.k);
  // How much of a tube is in the frame (0 to 1), from its axis on the screen.
  function tubeSeen(B, T) {
    const v = B.pl.view, P = T.pts, step = Math.max(1, P.length >> 3), q = [0, 0, 0, 0], at = projector(B.pl); let n = 0, k = 0;
    for (let i = 0; i < P.length; i += step) { at(P[i][0], P[i][1], P[i][2], q); const r = T.radii[i] * B.px * q[3]; k++; if (q[0] > -r && q[0] < v.w + r && q[1] > -r && q[1] < v.h + r) n++; }
    return n / k;
  }
  // A placed thing's projector, made once for the frame.
  const Q4 = [0, 0, 0, 0], atOf = pl => pl.at ||= projector(pl);
  // Where a tube is on the screen: its points and radii there (kept on the tube and written over
  // each frame, so nothing is made anew), its widest and mean radius; false when it is off the frame.
  // outline: also work out whether it can be drawn as one outline (see tubeTrace).
  function tubeSeen2(T, pl, outline) {
    const n = T.pts.length, at = atOf(pl), px = pl.px, v = pl.view, q = Q4;
    if (!T.sx) { T.sx = new Float32Array(n); T.sy = new Float32Array(n); T.sr = new Float32Array(n); }
    const X = T.sx, Y = T.sy, R = T.sr; let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, rm = 0, rs = 0;
    for (let i = 0; i < n; i++) { const p = T.pts[i]; at(p[0], p[1], p[2], q); const r = T.radii[i] * px * q[3]; X[i] = q[0]; Y[i] = q[1]; R[i] = r; if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; if (r > rm) rm = r; rs += r; }
    T.rm = rm; T.ra = rs / n;
    if (x1 + rm * 1.3 < 0 || x0 - rm * 1.3 > v.w || y1 + rm * 1.3 < 0 || y0 - rm * 1.3 > v.h) return false;
    if (!outline) { T.plain = false; return true; }
    // Across the tube at each point (square to the way from the point before to the one after),
    // and whether it can be drawn as one outline: no piece shorter on the screen than half its
    // radius (seen nearly end on), no turn of over about fifty degrees.
    if (!T.nx) { T.nx = new Float32Array(n); T.ny = new Float32Array(n); }
    let plain = true, px0 = 0, py0 = 0;
    for (let i = 0; i < n; i++) {
      const a = i ? i - 1 : 0, b = i < n - 1 ? i + 1 : i, dx = X[b] - X[a], dy = Y[b] - Y[a], d = Math.hypot(dx, dy) || 1; T.nx[i] = -dy / d; T.ny[i] = dx / d;
      if (i) { const sx = X[i] - X[i - 1], sy = Y[i] - Y[i - 1], sl = Math.hypot(sx, sy); if (sl < .5 * R[i] || (i > 1 && sx * px0 + sy * py0 < .64 * sl * Math.hypot(px0, py0))) plain = false; px0 = sx; py0 = sy; }
    }
    T.plain = plain; return true;
  }
  // The granules of a chromatid by tone, [x, y, radius] each, written over each frame.
  const TUBE_GRAINS = [0, 1, 2, 3].map(() => new Float32Array(3 * 4096)), TUBE_GRAIN_N = [0, 0, 0, 0], GRAIN_ROUNDS = [[0, 1, 2, 3], [3, 1, 0, 2], [2, 3, 1, 0]];
  // One chromatid, as tubeSeen2 found it on the screen. pal: halo, rim, body, core and four tones
  // of granule; o.solid and o.grains: how strongly each shows; o.g: granule spacing; o.every: a
  // disc at every so many points of its outline where it is not drawn as one line (none given:
  // a disc at every point, always, as chromosome 2 is drawn); o.plain: its rim and body only
  // (as it is drawn anyway while it is a few pixels thick: its mottle and core are too fine to see).
  function tubeDraw(ctx, T, pl, pal, o, a) {
    const X = T.sx, Y = T.sy, rm = T.rm, ra = T.ra, px = pl.px, solid = o.solid ?? 1, grains = o.grains ?? 1, every = o.every || -1;
    ctx.globalAlpha = a * solid;
    // A few pixels thick, a line will do. The line gives way to the drawn tube over a stretch of thickness (1.2 to 2 px), one fading out as the other comes in, not at one thickness.
    const tubeK = ease((rm - 1.2) / .8);
    if (rm < 2) {
      ctx.globalAlpha = a * solid * (1 - tubeK); ctx.strokeStyle = pal.body; ctx.lineWidth = Math.max(.7, 2 * ra); ctx.lineCap = ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(X[0], Y[0]); for (let i = 1; i < X.length; i++) ctx.lineTo(X[i], Y[i]); ctx.stroke();
      if (tubeK < .01) return;
      a *= tubeK; ctx.globalAlpha = a * solid;
    }
    const lx = LIGHT[0] * ra, ly = LIGHT[1] * ra;
    if (solid > .005) {
      if (rm > 3 && !o.mottle) { ctx.globalAlpha = a * solid * .2; ctx.fillStyle = pal.halo; ctx.beginPath(); tubeTrace(ctx, T, 1.28, 0, 0, every); ctx.fill(); }
      // While it fades, its dark rim goes first, so that it does not show through as an outline.
      ctx.globalAlpha = a * solid * ease((a * solid - .45) / .45); ctx.fillStyle = pal.rim; ctx.beginPath(); tubeTrace(ctx, T, 1, 0, 0, every); ctx.fill();
      ctx.globalAlpha = a * solid;
      ctx.fillStyle = pal.body; ctx.beginPath(); tubeTrace(ctx, T, .8, lx * .1, ly * .1, every); ctx.fill();
      if (o.plain || (o.mottle !== undefined && (ra < 3.2 || o.mottle < .04))) return;
      if (o.mottle && rm > 3) {
        // The mottle, fixed to the chromatid's middle and turned along it, its granules about
        // o.g across (never under 3 px).
        const fine = ease((ra - 3.6) / 4), n = X.length, m = n >> 1, k = Math.max(.33, o.g * px / 9);
        if (fine * o.mottle > .05) {
          ctx.save(); ctx.globalAlpha = a * solid * .8 * fine * o.mottle; ctx.fillStyle = mottle(ctx, pal); ctx.beginPath(); tubeTrace(ctx, T, .97, 0, 0, every);
          ctx.translate(X[m], Y[m]); ctx.rotate(Math.atan2(Y[n - 1] - Y[0], X[n - 1] - X[0])); ctx.scale(k, k); ctx.fill(); ctx.restore();
        }
        // Its core, lighter along its axis: one line as wide (a fill of the core's own outline costs twice as much, for the same look this small).
        ctx.globalAlpha = a * solid * .3 * o.mottle * ease((ra - 3.2) / 1.2); ctx.strokeStyle = pal.core; ctx.lineWidth = .9 * ra; ctx.lineCap = ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(X[0] + lx * .22, Y[0] + ly * .22); for (let i = 1; i < n; i++) ctx.lineTo(X[i] + lx * .22, Y[i] + ly * .22); ctx.stroke();
      } else { ctx.globalAlpha = a * solid * .85; ctx.fillStyle = pal.core; ctx.beginPath(); tubeTrace(ctx, T, .42, lx * .24, ly * .24, every); ctx.fill(); }
    }
    if (o.mottle !== undefined) return;
    // Granules never wider than about a fifth of the chromatid: while they are spaced wider
    // than that they read as speckles in it, not lumps on it.
    const fine = ease((ra - 2.2) / 3), count = o.g > 0 && rm > 2.2 ? Math.min(T.count, Math.round(T.area / (o.g * o.g))) : 0, sr = Math.min(o.g * px * .95, ra * .42);
    if (!count || grains * fine < .005 || sr < .6) return;
    const at = atOf(pl), q = Q4, G = T.grain, v = pl.view, w = v.w, h = v.h, eye = apply(T3(pl.N), [0, 0, 1]), light = apply(T3(pl.N), LIGHT3);
    TUBE_GRAIN_N[0] = TUBE_GRAIN_N[1] = TUBE_GRAIN_N[2] = TUBE_GRAIN_N[3] = 0;
    for (let j = 0, k = 0; j < count; j++, k += 7) {
      const f = G[k + 3] * eye[0] + G[k + 4] * eye[1] + G[k + 5] * eye[2]; if (f < -.08) continue;
      at(G[k], G[k + 1], G[k + 2], q); const r = sr * q[3];
      if (q[0] < -r || q[0] > w + r || q[1] < -r || q[1] > h + r) continue;
      const shade = .28 + .42 * f + .3 * (G[k + 3] * light[0] + G[k + 4] * light[1] + G[k + 5] * light[2]) + .38 * (G[k + 6] - .5), tone = shade < .3 ? 0 : shade < .58 ? 1 : shade < .86 ? 2 : 3;
      const m = TUBE_GRAIN_N[tone]; if (m >= 4096) continue; const list = TUBE_GRAINS[tone]; list[m * 3] = q[0]; list[m * 3 + 1] = q[1]; list[m * 3 + 2] = r; TUBE_GRAIN_N[tone] = m + 1;
    }
    // Below four pixels a granule is a small disc. As a patch resolves, replace
    // that disc with its surface texture, keeping the same position and tone.
    const fineSurface = ease((sr - 4.2) / 1.6), inks = fineSurface > .01 ? pal.grain.map(packedGrain) : null;
    for (let round = 0; round < 3; round++) for (let n = 0; n < 4; n++) {
      const tone = GRAIN_ROUNDS[round][n], list = TUBE_GRAINS[tone], m = TUBE_GRAIN_N[tone];
      if (fineSurface < .99) { ctx.globalAlpha = a * grains * fine * .86 * (1 - fineSurface); ctx.fillStyle = pal.grain[tone];
        for (let j = round; j < m; j += 3) { const x = list[j * 3], y = list[j * 3 + 1], r = list[j * 3 + 2] * .64; if (r < 1.1) ctx.fillRect(x - r * .9, y - r * .9, r * 1.8, r * 1.8); else { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); } } }
      if (inks) { ctx.globalAlpha = a * grains * fine * fineSurface; const ink = inks[tone];
        for (let j = round; j < m; j += 3) { const r = list[j * 3 + 2]; ctx.drawImage(ink, list[j * 3] - r, list[j * 3 + 1] - r, 2 * r, 2 * r); } }
    }
  }
  // One chromatid, drawn as one shape at the depth of its middle.
  function drawTube(B, T, pal, o) {
    const pl = B.pl, a = B.alpha; if (a < .005 || !tubeSeen2(T, pl)) return;
    B.f(T.mid, ctx => tubeDraw(ctx, T, pl, pal, o, a), o.bias || 0);
  }
  // Condensed chromatin as it is, unstained: dense, dark and a little purplish against the
  // cytoplasm. Chromosome 2 looks like the others in the cell; closing on it, below the reach of
  // light (molecularAt), its two sisters warm by degrees into the gold tones of the loop and the
  // DNA it leads into, the sister carrying the loop the brighter. The rim tones are fixed
  // (tests/names.test.mjs finds the chromatids by them).
  const DNA_INK = { halo: '#6a4a66', rim: '#24121f', body: '#3e2238', core: '#5a3854', grain: ['#22101e', '#3a1f36', '#5a3a54', '#7e5c78'] };
  const NATURAL_INK = [DNA_INK,
    { halo: '#7a5876', rim: '#2c1626', body: '#4a2a44', core: '#6a4664', grain: ['#2a1426', '#462844', '#6a4864', '#906e8a'] }];
  const PAINT_INK = [
    { halo: '#c97a3c', rim: '#4a2f1f', body: '#7f4e2b', core: '#b07444', grain: ['#553220', '#8f5a34', '#c98d55', '#efc08a'] },
    { halo: '#e39a42', rim: '#5b3313', body: '#9b5b22', core: '#d4903f', grain: ['#673814', '#ad6b2b', '#e7a64f', '#ffdb9b'] }];
  const CHROMATID_RIMS = [DNA_INK.rim, ...PAINT_INK.map(p => p.rim)];
  const hexMix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(mix(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), t)).toString(16).padStart(2, '0')).join('');
  // Chromosome 2's two palettes at a frame S wide, in 16 steps (each step's granule sprites are
  // made once; a step is too small a change to see).
  // Closing on the dividing cell the view becomes a fluorescence microscope's (fluoAt, see
  // mitosis): the chromosomes' DNA glows blue, as a DNA dye shows it, and chromosome 2 gold, as a
  // chromosome paint (a probe that binds that one chromosome's DNA) shows it. The outline keeps its
  // dark rim until the molecular scale (the tests find the chromatids by it).
  const CHR2_INKS = new Map();
  const chr2Inks = S => { const n = Math.round(molecularAt(S) * 16), f = Math.round(fluoAt(S) * 16), key = n * 17 + f; let p = CHR2_INKS.get(key); if (p) return p;
    const t = Math.max(n, f) / 16, m = (a, b) => hexMix(a, b, t), r = (a, b) => hexMix(a, b, n / 16);
    p = NATURAL_INK.map((A, i) => { const Z = PAINT_INK[i]; return { halo: m(A.halo, Z.halo), rim: r(A.rim, Z.rim), body: m(A.body, Z.body), core: m(A.core, Z.core), grain: A.grain.map((g, j) => m(g, Z.grain[j])) }; });
    CHR2_INKS.set(key, p); return p; };
  const FLUO_DNA = { halo: '#4a78ff', body: '#2a54d8', core: '#5d8cff', grain: ['#13308f', '#2f5fe6', '#6a98ff', '#b4ccff'] };
  const DNA_INKS = new Map();
  const dnaInk = S => { const f = Math.round(fluoAt(S) * 16); let p = DNA_INKS.get(f); if (p) return p;
    const t = f / 16, m = (a, b) => hexMix(a, b, t);
    p = { halo: m(DNA_INK.halo, FLUO_DNA.halo), rim: DNA_INK.rim, body: m(DNA_INK.body, FLUO_DNA.body), core: m(DNA_INK.core, FLUO_DNA.core), grain: DNA_INK.grain.map((g, j) => m(g, FLUO_DNA.grain[j])) };
    DNA_INKS.set(f, p); return p; };
  const CHR2 = chromosome.arms.map(({ side, sections }) => makeTube(sections.map(s => s.p), sections.map(s => s.radius), 14000, side > 0 ? 2057 : 701));

  function condensedChromosome(B,view) {
    // In metaphase the chromosome is condensed from the start: it shows with the rest of the
    // plate, once the dividing cell is some tens of pixels across.
    // (It shows with the other chromosomes, as the plane in focus reaches the dividing cell: see mitosis.)
    const S = view.S, focal = depthOf(view.C), stage = narrowing(S,90e-6,40e-6)*plateShows(focal,B.px*6250);
    if (stage<.008 || S<4e-9) return;
    B = lifted(B,view,plateLift(S)*1e3);
    // Closing on the loop, the chromatid's solid body goes first and leaves its granules, the
    // packed chromatin, which thin out round the loop as the frame reaches it.
    const solid = stage*(1-narrowing(S,1.4e-6,370e-9)), grains = stage*(1-narrowing(S,780e-9,160e-9));
    if (grains>.009) {
      const C = B.as(1), names = between(S,12.3e-6,9.4e-6,3.1e-6,1.65e-6);
      // Granules a few pixels apart, down to about 20 nm (packed nucleosome fibres) close in,
      // about 4000 in the frame at most.
      const seen = CHR2.reduce((t,T) => t+T.area*tubeSeen(C,T),0), g = Math.max(20, 4/B.px, Math.sqrt(seen/(4000*DETAIL)));
      const inks = chr2Inks(S); CHR2.forEach((T,i) => drawTube(C,T,inks[i],{solid,grains,g}));
      for (const {sections} of chromosome.arms) for (let i=3;i<sections.length;i+=3)
        C.name(sections[i].p,'Chromosome',{focus:names,hitRadius:sections[i].radius*B.px,pickOnly:true});
      const centre = chromosome.centromere;
      C.name(chromosome.middle,'Chromosome',{focus:names,hitRadius:B.px*170,pickOnly:true});
      // Written while the whole chromosome is in view; closer in, its arm and loop take over.
      const whole = between(S,12.3e-6,9.4e-6,4.4e-6,2.9e-6);
      C.name(centre,'Centromere',{focus:whole*.92*narrowing(S,10e-6,7.4e-6),size:.6e-6,leader:true});
      C.name(chromosome.arms[0].sections[7].p,'Chromosome 2 · metaphase',
        {focus:whole,leader:true,priority:true,size:3.2e-6});
      C.name(chromosome.armCentre,'Sister chromatid · long arm',
        {focus:between(S,8.4e-6,5.4e-6,.95e-6,.48e-6),size:1.4e-6,leader:true});
    }
    const F = B.as(stage*(1-narrowing(S,13e-9,4e-9)));
    const detail = narrowing(S,2.3e-6,450e-9);
    const loopWidth=1-narrowing(S,660e-9,150e-9);
    const individual = narrowing(S,240e-9,80e-9);
    const windingInk = hexMix('#e9c399','#a6bcd1',individual);
    const linkerInk = hexMix('#ffe0a7','#acc9de',individual);
    const packedInk = hexMix('#ad9691','#889ba8',individual);
    const packing = detail*narrowing(S,1.8e-6,420e-9);
    // A long flank can cross the screen in projection while lying well beyond the
    // current slice of the chromosome. Section its individual segments in depth.
    const nm = S / 1e-9;
    const halfDepth = nm*mix(1.65,.57,narrowing(S,85e-9,27e-9));
    const inSlab = z => 1-ease((Math.abs(z)-halfDepth)/(nm*.45));
    const backgroundShade = z => -.10-.36*ease(-z/Math.max(48,nm*.45));
    const slice = narrowing(S,350e-9,180e-9);
    const envelope=packing*(1-narrowing(S,850e-9,320e-9));
    for (const run of chromosome.packedRuns) {
      run.resolved=0;
      if (packing<.005) continue;
      const [x,y,z,perspective]=F.pl.s(run.center), depth=z*1e9;
      if (!inView(view,x,y,2*run.radius*F.px*perspective) ||
          (slice===1 && Math.abs(depth)-run.radius>halfDepth+nm*.45)) continue;
      run.resolved=ease((7*F.px*perspective-14)/7);
      const slab=mix(1,inSlab(depth),slice), distant=packing*(1-run.resolved)*slab;
      const shade=backgroundShade(depth);
      if (envelope*slab>.005) F.l(run.axis,3.1+5.2*loopWidth,tone('#827477',shade),{alpha:envelope*slab,min:.75});
      if (distant>.005) F.l(run.path,2.3,tone(packedInk,shade),{alpha:distant,min:.65});
    }
    function loopStroke(pts, width, color, alpha, min) {
      if (nm >= 350) { F.l(pts,width,color,{alpha,min}); return; }
      let z0 = F.pl.v(pts[0])[2]*1e9;
      for (let i=1;i<pts.length;i++) {
        const z1 = F.pl.v(pts[i])[2]*1e9;
        const strength = alpha*mix(1,inSlab((z0+z1)*.5),slice);
        z0 = z1;
        if (strength > .005) F.l([pts[i-1],pts[i]],width,color,{alpha:strength,min});
      }
    }
    if (individual < .995) {
      for (const pts of chromosome.flanks) {
        loopStroke(pts,6+9*loopWidth,'#ae7857',detail*.68*(1-individual),1.2);
        loopStroke(pts,2+3*loopWidth,'#e1b689',detail*(1-individual),.85);
      }
      for (const pts of [chromosome.approach,chromosome.departure]) {
        loopStroke(pts,6+11*loopWidth,'#d68b50',.28*(1-individual),1.4);
        loopStroke(pts,2.3+3.2*loopWidth,'#ffce82',1-individual,1.1);
      }
    }
    // Follow DNA from the exit of one wrap to the entry of the next. At close
    // range there is no extra centerline through the middle of the histones.
    if (individual > .005 || packing > .005) for (const {p,q,flank,run} of chromosome.linkers) {
      const strength=run ? packing*run.resolved : individual;
      if (strength<.005) continue;
      const a = F.pl.s(p), b = F.pl.s(q), pad = 2 * F.px;
      if (Math.max(a[0],b[0]) < -pad || Math.min(a[0],b[0]) > view.w+pad ||
          Math.max(a[1],b[1]) < -pad || Math.min(a[1],b[1]) > view.h+pad) continue;
      const depth=(a[2]+b[2])*5e8, alpha=strength*inSlab(depth);
      if (alpha > .005) F.k(p,.9,q,.9,run ? tone(packedInk,backgroundShade(depth)) : flank ? windingInk : linkerInk,{alpha});
    }
    if(detail>.015) for(const {c,wrap,lobes,flank,arcs,run} of chromosome.beads) {
      if (run && run.resolved<.005) continue;
      const [x,y,z,perspective] = F.pl.s(c), pad = 7*F.px*perspective;
      if (x < -pad || y < -pad || x > view.w+pad || y > view.h+pad) continue;
      const alpha=detail*mix(1,inSlab(z*1e9),slice);
      if (alpha < .005) continue;
      if (arcs) {
        // A shaded core and a single winding read together at a distance. Split
        // the turns in depth and reveal subunits as the core resolves on screen.
        const density=alpha*packing*run.resolved, relief=ease((pad-10)/12), subunits=ease((pad-23)/12);
        if (density < .005) continue;
        const shade=backgroundShade(z*1e9), fiberInk=tone(packedInk,shade);
        F.e(c,[3.6,3.6,3],'#79655c',{alpha:density*(1-.28*subunits)});
        if (relief < 1) F.l(wrap,1.75,fiberInk,{alpha:density*(1-relief),min:.55});
        if (relief > 0) for (const arc of arcs) F.l(arc,1.75,fiberInk,{alpha:density*relief,min:.55});
        if (subunits > 0) {
          const lobeInk=tone('#a88978',shade);
          for (const lobe of lobes) F.e(lobe,[1.6,1.6,1.45],lobeInk,{alpha:density*subunits});
        }
        continue;
      }
      const resolved = ease((pad - 5) / 10);
      F.e(c,[3.5,3.5,3],flank?'#9f7159':'#af7e66',{alpha:alpha*(1-.65*resolved)});
      if (resolved > .005) {
        for (let j = 0; j < lobes.length; j++) {
          F.e(lobes[j], [1.6,1.6,1.45], HISTONE_INKS[j % 4], {alpha:alpha * resolved});
        }
      }
      // Depth-sort successive arcs around the core so the rear winding goes
      // behind the proteins and the front winding crosses them.
      const fiberInk = flank ? windingInk : linkerInk;
      if (resolved < .995) F.l(wrap,1.75,fiberInk,{alpha:alpha * (1 - resolved),min:.65});
      const round = ease((F.px * perspective * 1.75 - 3) / 3);
      if (resolved > .005 && round < 1) for (let i = 0; i < wrap.length - 1; i += 4) {
        F.l(wrap.slice(i, i + 5),1.75,fiberInk,{alpha:alpha * resolved * (1-round),min:.65});
      }
      if (round > 0) for (let i = 2; i < wrap.length; i += 2) {
        F.k(wrap[i-2],.875,wrap[i],.875,fiberInk,{alpha:alpha * resolved * round});
      }
    }
    const coarse = 1-narrowing(S,370e-9,92e-9);
    if(coarse>.008) F.l(chromosome.backbone,3.1,'#ffdd97',{alpha:coarse,min:1.25});
    F.name(chromosome.departure[Math.floor(chromosome.departure.length*.5)],'Chromatin loop · on the long arm',
      {focus:between(S,4.9e-6,2.4e-6,200e-9,90e-9),priority:true,size:390e-9,leader:true});
    if(detail>.04) F.name(chromosome.loopCentre,'Chromatin loop',
      {focus:detail*(1-narrowing(S,240e-9,150e-9)),hitRadius:82*B.px,pickOnly:true});
  }
  const strandAt = (s, k) => { const u = s.s / 3.4 * TAU + k * 2.4; return add(s.p, add(times(s.a, Math.cos(u) * .95), times(s.b, Math.sin(u) * .95))); };
  const HISTONE_INKS = ['#d1a888','#c89472','#dbc199','#b6806e'];
  function chromatin(B, t, view) {
    if (view.explorer) condensedChromosome(B,view);
    const S = view.S, a = narrowing(S,view.explorer ? 550e-9 : 330e-9,view.explorer ? 220e-9 : 140e-9)*(view.explorer ? 1-view.poreFocus : 1);
    if (a < .01) return;
    // On the card (FULL) every base pair is a shaded rod as soon as it is half a pixel long.
    const cores = a * presence(SIZES.nucleosome, S, [12, 30]), strands = a * presence(SIZES.dna, S, [1, 3]), detail = FULL ? ease((B.px * .34 - .3) / .4) : ease((B.px - 6) / 6);
    if (cores < .005 && strands < .005) return;
    // At the selected base pair the atomic geometry takes over from the simple rung.
    const pairness = narrowing(S, 5e-9, 2.6e-9), Sn = S / 1e-9;
    const rest = (1 - .86 * narrowing(S, 24e-9, 11e-9)) * (1 - narrowing(S, 4e-9, 2.2e-9)), atoms = narrowing(S, 5e-9, 3e-9);
    // As the camera turns down the helix, section the material in front of the selected
    // pair. The section is measured in camera space and turns with the visitor. Intact
    // neighbors within it retain their color, right up to the edge of the frame.
    const front = mix(1.5*Sn, .16, pairness), edge = mix(.45*Sn, .16, pairness);
    const section = (p, radius = 0) => {
      const z = (B.pl.o[2] + B.pl.A[6]*p[0] + B.pl.A[7]*p[1] + B.pl.A[8]*p[2]) / B.pl.k;
      return (1-ease((z-radius-front)/edge)) * (1-ease((-z-radius-1.5*Sn)/(.6*Sn)));
    };
    const alphaOf = s => view.explorer ? section(s.p) :
      s.mine ? 1 : rest*(1-ease((Math.hypot(...s.p)-2.4*Sn)/(1.6*Sn)));
    const strandContext = view.explorer ? 1 : 1-.72*pairness;
    for (const n of CHAIN.nucleosomes) {
      const coreAlpha=cores*(view.explorer ? section(n.c, 3.3) : rest);
      if (coreAlpha < .005) continue;
      B.e(n.c, [3.3, 3.3, 2.9], view.explorer ? '#b3896a' : '#7d9cc4', { alpha: coreAlpha });
      if (view.explorer && coreAlpha>.04 && B.px>1) {
        const subunit = ease((B.px-1)/4);
        for (let j=0;j<8;j++) {
          const a=(j%4)*TAU/4+(j<4?0:.59);
          B.e(add(n.c,[1.65*Math.cos(a),1.65*Math.sin(a),j<4?-.85:.85]),[1.55,1.5,1.35],
            HISTONE_INKS[j%4], {alpha: coreAlpha*subunit});
        }
      }
    }
    const { path } = CHAIN, w = view.w, h = view.h, on = s => { const q = B.pl.s(s.p); return q[0] > -60 && q[0] < w + 60 && q[1] > -60 && q[1] < h + 60; };
    if (detail < 1) for (let i = 3; i < path.length; i += 3) if (on(path[i])) B.as(B.alpha * strands * (1 - detail) * alphaOf(path[i])).k(path[i - 3].p, 1, path[i].p, 1, '#9fc2e6');
    // Until a nanometer is 40 px, the strands go as short lines four base pairs long and each
    // base as a thin line, flat: a rod for every base pair of everything in the frame is
    // thousands of shaded shapes a frame, too many for a phone.
    // (The two do not swap at one width: the rods come in over the short lines between 24 and 46 px a nanometer.)
    const rods = FULL ? 1 : ease((B.px - 24) / 22), flat = FULL ? 0 : 1 - ease((B.px - 34) / 22);
    if (detail > 0 && flat > .01) {
      const bases = ease((B.px * .14 - .6) / .6);
      for (let i = 4; i < path.length; i += 4) {
        const s = path[i]; if (!on(s) && !on(path[i - 4])) continue;
        const k = alphaOf(s) * strandContext; if (k < .01) continue;
        const al = B.alpha * strands * detail * k * flat, A = [], Z = [], ink = [];
        for (let j = i - 4; j <= i; j++) { A.push(B.pl.s(strandAt(path[j], 0))); Z.push(B.pl.s(strandAt(path[j], 1))); ink.push(path[j].base); }
        const lw = Math.max(.8, .36 * B.px), bw = Math.max(.5, .14 * B.px);
        // One shape for the run: the bases first, then both strands over them.
        B.f(s.p, ctx => {
          ctx.globalAlpha = al; ctx.lineCap = ctx.lineJoin = 'round';
          if (bases > .01) { ctx.globalAlpha = al * bases; ctx.lineWidth = bw; for (let n = 1; n < 5; n++) { const a = A[n], z = Z[n], mx = (a[0] + z[0]) / 2, my = (a[1] + z[1]) / 2; ctx.strokeStyle = BASE_INKS[ink[n]]; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(mx, my); ctx.stroke(); ctx.strokeStyle = BASE_INKS[3 - ink[n]]; ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(z[0], z[1]); ctx.stroke(); } ctx.globalAlpha = al; }
          ctx.lineWidth = lw;
          for (const [pts, colour] of [[A, '#9fd0ff'], [Z, '#ff9d8a']]) { ctx.strokeStyle = colour; ctx.beginPath(); pts.forEach((q, n) => n ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.stroke(); }
        });
      }
    }
    if (detail > 0 && rods > .01) {
      for (let i = 1; i < path.length; i++) {
        const s = path[i]; if (!on(s)) continue;
        const own = i === CHAIN.middle;
        const backing = view.explorer ? 1 : own ? 1-narrowing(S,9e-10,5e-10) : strandContext*(1-narrowing(S,2.6e-9,1.6e-9));
        const k = alphaOf(s) * backing * rods; if (k < .01) continue;
        const D = B.as(B.alpha * strands * detail * k), pa = strandAt(path[i - 1], 0), qa = strandAt(s, 0), pb = strandAt(path[i - 1], 1), qb = strandAt(s, 1), m = times(add(qa, qb), .5);
        // Keep the draw count bounded on phones. Both paths use the same widths and opacity.
        const rod = (p, q, radius, ink, alpha = 1) => {
          if (s.mine || FULL) D.k(p,radius,q,radius,ink,{alpha});
          else D.l([p,q],2*radius,ink,{min:.6,alpha});
        };
        const skeletal = view.explorer ? atoms : 0;
        const backboneRadius = mix(.18,.077,skeletal);
        rod(pa,qa,backboneRadius,'#9fd0ff'); rod(pb,qb,backboneRadius,'#ff9d8a');
        // The selected rung resolves into its measured atomic model. Adjacent rungs stay.
        if (!own && skeletal > .005) {
          for (const ring of baseRings(s)) D.l(ring,.031,'#73868b',{min:.6,alpha:skeletal});
        }
        const rung = own ? 1-atoms : view.explorer ? 1-skeletal : 1-pairness;
        if (rung < .01) continue;
        rod(qa,m,.07,BASE_INKS[s.base],rung);
        rod(m,qb,.07,BASE_INKS[3-s.base],rung);
      }
    }
    const n2 = CHAIN.cores[1];
    B.dim(sub(n2, [5.5, 0, 0]), add(n2, [5.5, 0, 0]), [0, 1, 0], n2[1] + 7.2, '11 nm');
    B.name(add(n2, [0, 9.6, 0]), 'Nucleosome · DNA wound round histones');
    B.name(n2, 'Histone core · eight proteins', { size: 1.2e-8, leader: true });
    const n0 = CHAIN.nucleosomes[2].c;
    B.name(n0, 'Chromatin · DNA on its histones', { focus: between(S, 400e-9, 200e-9, 70e-9, 45e-9) * a, leader: true });
    if(view.explorer) B.name(times(add(...CHAIN.cores),.5),'Chromatin',{
      focus:between(S,300e-9,175e-9,84e-9,48e-9)*a,hitRadius:20*B.px,pickOnly:true
    });
  }
  // The DNA itself, measured: 2 nm across, 3.4 nm a turn.
  function dnaMarks(B) {
    B.dim([-3.4, 1, 0], [-3.4, -1, 0], [-1, 0, 0], 5.4, '2 nm');
    B.dim([-1.7, -1, 0], [1.7, -1, 0], [0, -1, 0], 2.5, '3.4 nm a turn');
    B.name([0, -3.9, 0], 'DNA · its double helix');
    B.name([-3.4, 1, 0], 'Sugar–phosphate backbone', { leader: true });
    B.name([.6, 0, 0], 'Base pairs · about 10 a turn', { leader: true });
  }

  // ── one base pair, atom by atom ──────────────────────────────────────────────────────────
  // Ångströms in the pair's own frame (Olson et al. 2001): adenine as given; thymine turned
  // half round its x axis, as the second base of a pair is, and set 0.08 Å nearer so that
  // adenine's N1 is 2.88 Å from thymine's N3. Hydrogens drawn only where they bond across.
  const ADENINE = [['C', -2.479, 5.346, "C1'"], ['N', -1.291, 4.498, 'N9'], ['C', .024, 4.897, 'C8'], ['N', .877, 3.902, 'N7'], ['C', .071, 2.771, 'C5'], ['C', .369, 1.398, 'C6'], ['N', 1.611, .909, 'N6'], ['N', -.668, .532, 'N1'], ['C', -1.912, 1.023, 'C2'], ['N', -2.32, 2.29, 'N3'], ['C', -1.267, 3.124, 'C4']];
  const THYMINE = [["C1'", -2.481, 5.354, 'C'], ['N1', -1.284, 4.5, 'N'], ['C2', -1.462, 3.135, 'C'], ['O2', -2.562, 2.608, 'O'], ['N3', -.298, 2.407, 'N'], ['C4', .994, 2.897, 'C'], ['O4', 1.944, 2.119, 'O'], ['C5', 1.106, 4.338, 'C'], ['C7', 2.466, 4.961, 'C'], ['C6', -.024, 5.057, 'C']].map(([name, x, y, el]) => [el, x, -y + .083, name]);
  const ATOM_OF = name => [...ADENINE, ...THYMINE].find(a => a[3] === name);
  const N1A = ADENINE[7], N3T = THYMINE[4], N6A = ADENINE[6], O4T = THYMINE[6];
  const toward = (a, b, d) => { const v = [b[1] - a[1], b[2] - a[2]], k = d / Math.hypot(...v); return ['H', a[1] + v[0] * k, a[2] + v[1] * k]; };
  const H3 = toward(N3T, N1A, 1.01), H61 = toward(N6A, O4T, 1.01);
  const CPK = { N: ['#6a8cff', 1.55], C: ['#9aa3ad', 1.7], O: ['#ff5a4a', 1.52], H: ['#f2f2f2', 1.2] };
  const BONDS = (() => { const out = []; for (const base of [ADENINE, THYMINE]) for (let i = 0; i < base.length; i++) for (let j = i + 1; j < base.length; j++) if (Math.hypot(base[i][1] - base[j][1], base[i][2] - base[j][2]) < 1.62) out.push([base[i], base[j]]); out.push([N3T, H3], [N6A, H61]); return out; })();
  // The pair's frame in the chain's nanometers: y toward adenine's backbone, x toward the
  // major groove, z along the helix; its origin on the helix's axis.
  function baseFrame(s) {
    const P1 = strandAt(s, 0), P2 = strandAt(s, 1), M = times(add(P1, P2), .5);
    let Y = sub(P1, P2); Y = unit(sub(Y, times(s.t, dot(Y, s.t))));
    let X = sub(s.p, M); X = unit(sub(sub(X, times(s.t, dot(X, s.t))), times(Y, dot(X, Y))));
    const rot = columns(X, Y, cross(X, Y)), at = ([, x, y], z = 0) => add(s.p, apply(rot, [x * .1, y * .1, z * .1]));
    return { s, P1, P2, rot, at, X, Y };
  }
  const PAIR = baseFrame(CHAIN.path[CHAIN.middle]);
  // The neighboring bases resolve into their common purine and pyrimidine ring
  // skeletons. Only the selected A–T pair has its substituents and atoms annotated.
  function baseRings(s) {
    if (s.rings) return s.rings;
    const frame = baseFrame(s), sign = s.base < 2 ? 1 : -1;
    const ring = (atoms,order) => order.map(i => frame.at(['',atoms[i][1],sign*atoms[i][2]]));
    s.rings = [
      ring(ADENINE,[1,2,3,4,10,1]), ring(ADENINE,[4,5,7,8,9,10]),
      ring(THYMINE,[1,2,4,5,7,9,1]),
    ];
    return s.rings;
  }
  // A water molecule beside the pair, in the major groove near adenine's N7 (drawn), in the pair's Å.
  const WATER_AT = [5.2, -1.6, 1.2];
  function pair(B, t, view) {
    const S = view.S, show = between(S, 5e-9, 3e-9, 6e-10, 3.5e-10); if (show < .01) return;
    const P = B.as(B.alpha * show), at = a => PAIR.at(a);
    // The sugars between the backbone and each base.
    P.k(PAIR.P1, .05, at(ADENINE[0]), .04, '#9fd0ff'); P.k(PAIR.P2, .05, at(THYMINE[0]), .04, '#ff9d8a');
    for (const [a, b] of BONDS) P.k(at(a), .018, at(b), .018, '#c9d2dc');
    for (const a of [...ADENINE, ...THYMINE, H3, H61]) { const [ink, r] = CPK[a[0]]; P.e(at(a), [r * .036, r * .036, r * .036], ink, { bias: .02 }); }
    // The two hydrogen bonds that hold A to T, as dashes.
    for (const [h, to] of [[H3, N1A], [H61, O4T]]) P.l([at(h), at(to)], .012, '#9fe0ff', { dash: [3, 4], alpha: .9, min: 1.6, bias: .05 });
    const f = B.focus;
    P.dim(at(N1A), at(N3T), times(PAIR.X, -1), dot(at(N1A), times(PAIR.X, -1)) + .4, '0.29 nm', { short: true });
    P.name(at(['', -.5, 5.6]), 'Adenine · C₅H₅N₅', { leader: true });
    P.name(at(['', -.5, -5.2]), 'Thymine · C₅H₆N₂O₂', { leader: true });
    P.name(at(['', -2.6, -.9]), 'Hydrogen bonds · two, A to T', { leader: true, focus: f * .9 });
    // The water molecule beside it, measured.
    const wpos = B.world(PAIR.at(['', WATER_AT[0], WATER_AT[1]], WATER_AT[2])), wrot = B.turned(mul(PAIR.rot, mul(rotY(.5), rotZ(2.1))));
    water(B.frame(wpos, wrot, 1e-12, f), t, view);
  }
  // In picometers: the oxygen at the middle, the hydrogens 95.7 pm from it at 104.5°, each
  // atom drawn to its van der Waals radius as a cloud of its electrons.
  const HALF = SIZES.angle / 2 * Math.PI / 180, OH = SIZES.oh / 1e-12, H_AT = SIDES.map(s => [s * OH * Math.sin(HALF), -OH * Math.cos(HALF), 0]);
  // wash: how strongly the glow fills in (less once the cloud is wider than the frame).
  function cloud(ctx, x, y, r, alpha, seed, time, ink = '#9fd0ff', wash = 1, dots = 360) {
    glow(ctx, x, y, r * 1.25, ink + 'b0', alpha * .55 * wash);
    const rnd = seeded(seed); ctx.fillStyle = '#e6f3ff'; ctx.globalAlpha = alpha * .7;
    for (let i = 0; i < dots; i++) { const t = rnd() * TAU, s = -Math.log(1 - rnd() * .97) * r * .38, wob = Math.sin(time * 3 + i) * .02 * r; ctx.fillRect(x + Math.cos(t) * (s + wob), y + Math.sin(t) * (s + wob), 1.1, 1.1); }
  }
  function water(B, t, view) {
    const S = view.S, show = narrowing(S, view.explorer ? 5e-9 : 3e-9, view.explorer ? 2.8e-9 : 1.8e-9) * presence(SIZES.oxygen * 2, S, [3, 14]); if (show < .01) return;
    const rO = SIZES.oxygen / 1e-12 * B.px, rH = SIZES.hydrogen / 1e-12 * B.px, wash = 1 - .7 * ease((rO * 1.25 - view.w) / view.w);
    B.cloud([0, 0, 0], rO / B.px, B.alpha * show, 70, t, '#9fd0ff', wash, 360);
    H_AT.forEach((p, k) => B.cloud(p, rH / B.px, B.alpha * show * .8, 80 + k, t, '#ffd0c4', wash, 360, -40));
    for (const p of H_AT) B.l([[0, 0, 0], p], 6, '#f2f1e7', { alpha: show * .35 * Math.max(B.focus, .3) * (1 - ease((6 * B.px - 4) / 8)), min: .8, bias: 200 });
    for (const [p, ink] of [[[0, 0, 0], '#ffd9a0'], ...H_AT.map(p => [p, '#ffb09a'])]) B.f(p, (ctx, s) => glow(ctx, s[0], s[1], 4, ink + 'ff', B.alpha * show), 210);
    if (B.focus > .02) {
      B.dim([0, 0, 0], H_AT[1], unit([Math.cos(HALF), Math.sin(HALF), 0]), 60, '95.7 pm');
      B.f([0, 0, 0], (ctx, s) => {
        const p = H_AT.map(B.pl.s), a0 = Math.atan2(p[0][1] - s[1], p[0][0] - s[0]), a1 = Math.atan2(p[1][1] - s[1], p[1][0] - s[0]), r = 38 * B.px * s[3];
        let lo = Math.min(a0, a1), hi = Math.max(a0, a1); if (hi - lo > Math.PI) [lo, hi] = [hi, lo + TAU];
        ctx.globalAlpha = B.alpha * B.focus * show * .9; ctx.strokeStyle = '#c4fa79'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(s[0], s[1], r, lo, hi); ctx.stroke();
      }, 220);
      B.name([0, -78, 0], '104.5°', { focus: B.focus * show });
      B.name([0, 210, 0], 'Water molecule · H₂O', { focus: B.focus * show });
    }
  }
  // A 0.31 nm slab of water around the helix. Its oxygen positions are fixed in the
  // base pair's frame, so pushing the camera closer crops the same molecules.
  const hydration = (() => {
    const molecules = [], step = 1e12 / Math.sqrt(WATER * 310e-12), rnd = seeded(41);
    const water = WATER_AT.map(x => x * 100);
    for (let i = -16; i <= 16; i++) for (let j = -16; j <= 16; j++) {
      const p = [(i + .65*(rnd()-.5))*step, (j + .65*(rnd()-.5))*step, (rnd()-.5)*310];
      if (Math.hypot(p[0],p[1]) < 1200 || Math.hypot(...sub(p,water)) < 330) continue;
      molecules.push({p,spin:rnd()*TAU,tilt:rnd()*Math.PI,speed:(rnd()-.5)*.8});
    }
    return molecules;
  })();
  function liquid(items, view, time) {
    const S = view.S, show = between(S,4.2e-9,2.4e-9,2.4e-10,1.4e-10);
    if (show < .01) return;
    const P = THINGS[index.pair], pos = add(P.pos,apply(P.rot,times(PAIR.s.p,1e-9)));
    const pl = placed(view,pos,mul(P.rot,PAIR.rot),1e-12);
    const rO = SIZES.oxygen / 1e-12 * pl.px, rH = SIZES.hydrogen / 1e-12 * pl.px;
    for (const {p,spin,tilt,speed} of hydration) {
      const [x,y,,f] = pl.s(p), margin = 250 * pl.px * f;
      if (x < -margin || x > view.w+margin || y < -margin || y > view.h+margin) continue;
      const q = mul(rotY(spin+time*speed),rotX(tilt));
      const atoms = [[p,rO,'#9fd0ff'], ...H_AT.map(h => [add(p,apply(q,h)),rH,'#ffd0c4'])];
      for (const [c,rad,ink] of atoms) {
        const s = pl.s(c);
        if (GLZ) items.push({z:s[2],g:GLZ.glow(times(pl.v(c),view.px),rad*1.15,ink,show*.5*0x90/255)});
        else items.push({z:s[2],draw:ctx => glow(ctx,s[0],s[1],rad*s[3]*1.15,ink+'90',show*.5)});
      }
    }
  }

  // ── adenine's N1: the nitrogen atom ──────────────────────────────────────────────────────
  // Picometers round N1, in the pair's frame: its seven electrons as a cloud 155 pm in radius,
  // its neighbours' clouds overlapping it.
  const NEIGHBOURS = [...ADENINE, ...THYMINE, H3, H61].filter(a => a !== N1A && Math.hypot(a[1] - N1A[1], a[2] - N1A[2]) < 6).map((a, i) => [[(a[1] - N1A[1]) * 100, (a[2] - N1A[2]) * 100, 0], CPK[a[0]][1] * 100, a[0] === 'H' ? '#ffd0c4' : a[0] === 'O' ? '#ffb4a8' : '#9fd0ff', 90 + i]);
  // Two of them named: the nearest carbon, bonded to N1, and thymine's hydrogen across the
  // hydrogen bond.
  const NEAR_C = (() => { const c = ADENINE.filter(a => a[0] === 'C').reduce((b, a) => Math.hypot(a[1] - N1A[1], a[2] - N1A[2]) < Math.hypot(b[1] - N1A[1], b[2] - N1A[2]) ? a : b); return { at: [(c[1] - N1A[1]) * 100, (c[2] - N1A[2]) * 100, 0], d: Math.hypot(c[1] - N1A[1], c[2] - N1A[2]) * 100 }; })();
  const ACROSS = [(H3[1] - N1A[1]) * 100, (H3[2] - N1A[2]) * 100, 0];
  function atom(B, t, view) {
    const S = view.S, show = narrowing(S, 1.3e-9, 6.5e-10) * presence(SIZES.nitrogen * 2, S, [3, 14]); if (show < .01) return;
    const rN = SIZES.nitrogen / 1e-12 * B.px, wash = 1 - .7 * ease((rN * 1.25 - view.w) / view.w);
    for (const [p, r, ink, seed] of NEIGHBOURS) B.cloud(p, r, B.alpha * show * .42, seed, t, ink, wash, 180, -30);
    B.cloud([0, 0, 0], rN / B.px, B.alpha * show, 71, t, '#9fd0ff', wash, 420);
    B.f([0, 0, 0], (ctx, s) => glow(ctx, s[0], s[1], 4, '#ffd9a0ff', B.alpha * show), 210);
    if (B.focus > .02) {
      B.f([0, 0, 0], (ctx, s) => ring(ctx, s[0], s[1], rN * s[3], B.alpha * show * .5 * B.focus), 230);
      B.radius([0, 0, 0], [-SIZES.nitrogen / 1e-12 * .707, SIZES.nitrogen / 1e-12 * .707, 0], '155 pm radius');
      B.name([0, 210, 0], 'Nitrogen atom · N1 of adenine, 7 electrons');
      B.name(NEAR_C.at, 'Carbon atom · bonded to it, ' + Math.round(NEAR_C.d) + ' pm away', { size: 4e-10, leader: true });
      B.name(ACROSS, 'Hydrogen atom · thymine’s, across the hydrogen bond', { size: 3e-10, leader: true });
    }
  }

  // ── one electron ─────────────────────────────────────────────────────────────────────────
  // Picometers. An electron has shown no size (under 10⁻¹⁸ m in collisions), so it is drawn as
  // a point; in the atom it is not at one place but spread through the cloud, and where the
  // point sits, 55 pm from the nucleus, is drawn.
  function electron(B, t, view) {
    const S = view.S, show = narrowing(S, 5e-10, 2.4e-10) * (1 - narrowing(S, 2.5e-11, 1.2e-11)); if (show < .01) return;
    const r = clamp(Math.min(view.w, view.h) * .012, 4, 9), pulse = 1 + .12 * Math.sin(t * 2.2);
    B.f([0, 0, 0], (ctx, s) => { glow(ctx, s[0], s[1], r * 6 * pulse, '#9fd0ff50', B.alpha * show); glow(ctx, s[0], s[1], r * 1.6, '#e6f4ffff', B.alpha * show); }, 240);
    const ends = view.end === 'electron' ? ease(Math.log(1.6e-10 / S) / Math.log(2)) : 0, f = Math.max(B.focus, ends);
    const narrow = view.w < 600;
    B.name([0, 0, 0], narrow ? 'Electron · no size found' : 'Electron · drawn as a point; it has shown no size', { focus: f, size: 4e-11, leader: true });
    if (ends > .02) {
      if (!narrow) B.dim([0, 0, 0], [-38, -40, 0], [.7071, -.7071, 0], 9, '55 pm to the nucleus', { focus: ends, size: 3e-11 });
      B.name([-38, -40, 0], narrow ? 'Nucleus · 55 pm that way' : 'Nitrogen nucleus · 20,000 times smaller than this frame', { focus: ends, size: 3e-11, leader: true });
      B.name([24, -16, 0], narrow ? 'Electron cloud' : 'Electron cloud · where the atom’s seven are likely to be', { focus: ends, size: 3e-11, leader: true });
    }
  }

  // ── the nucleus, a proton ────────────────────────────────────────────────────────────────
  // In femtometers: nitrogen-14's seven protons and seven neutrons, each drawn 0.84 fm in
  // radius; 2.56 fm the nucleus's charge radius. Then one proton and its three quarks.
  const NUCLEONS = (() => { const r = seeded(91), pts = fib(12).map(p => times(p, 1.7)); pts.push([.36, .3, .2], [-.34, -.32, -.24]); return pts.map((p, i) => [p, i % 2 === 0 ? 'p' : 'n', r()]); })();
  let PROTON = NUCLEONS[0], NEUTRON = NUCLEONS[1];
  const PLANE = mul(rotX(.5), rotZ(.3));
  // Where the proton's quarks are at `t`, round its middle, in femtometers.
  const quarks = t => [0, 1, 2].map(i => { const a = i / 3 * TAU + t * .35 + Math.sin(t * 1.7 + i) * .3, r = .84; return apply(PLANE, [Math.cos(a) * r * .45, Math.sin(a) * r * .45, Math.sin(t + i) * r * .12]); });
  // Illustrative valence positions in femtometers. Each fluctuates independently.
  const VALENCE = [[-.27,.28,.14],[-.2,-.35,-.16],[.39,.06,.04]];
  const QUARK_INKS = ['#ff966e','#63efb4','#79acff'];
  const quarkRadius = (w,h) => clamp(Math.min(w,h)*.038,14,23);
  // These are camera framings on the short axis. The luminous point marks a position.
  const QUARK_CENTER_SPAN = 7.5e-16, QUARK_STOP_SPAN = 5.5e-16, QUARK_PASS_SPAN = 1.8e-16;
  const valenceAt = (i,t) => {
    const [x,y,z] = VALENCE[i], p = i * 2.2;
    return [x+.072*Math.sin(t*(.49+i*.07)+p)+.025*Math.sin(t*1.3-p),
      y+.085*Math.cos(t*(.39+i*.05)-p), z+.11*Math.sin(t*.59+p)];
  };
  // Sample the volume of the proton. Each site's clock is independent of the camera.
  const PROTON_SEA = fib(42).map((v,i) => {
    const angle=TAU*hash(i,8), tilt=hash(i,11)*1.5-.75, lateral=Math.sqrt(1-tilt*tilt);
    return {
      p:times(v,.16+.57*Math.cbrt(hash(i,17))), phase:hash(i,4),
      axis:[lateral*Math.cos(angle),lateral*Math.sin(angle),tilt],
      bend:[-Math.sin(angle),Math.cos(angle),0], spread:.058+.064*hash(i,9),
      period:3.6+2.7*hash(i,15), lifetime:1.25+.74*hash(i,14),
      ink:['#d5a9dc','#9bd5d4','#e8bd91'][i%3],
    };
  });
  function quarkMarker(ctx,x,y,r,i,t,alpha,depth=1) {
    const ink=QUARK_INKS[i];
    // Broaden the marker as its focal plane approaches; the wisps peel away to either side.
    // Its central light loses contrast before crossing. The measured guides retain their own scale.
    const focus=ease(depth), coreAlpha=alpha*focus*focus;
    r /= mix(.12,1,depth);
    glow(ctx,x,y,r*3.5,ink+'bc',coreAlpha*.74);
    ctx.save(); ctx.translate(x,y); ctx.rotate(i*2.2+.32*Math.sin(t*.58+i));
    for (let side=0;side<2;side++) {
      ctx.save(); ctx.translate(r*(1-depth)*2.8,0);
      const tip=r*(2.55+.29*Math.sin(t*.94+i+side)), bend=r*(.94+.22*Math.cos(t*1.07-i-side));
      const plume=ctx.createLinearGradient(0,0,tip,0);
      plume.addColorStop(0,ink+'32'); plume.addColorStop(.32,ink+'b9'); plume.addColorStop(.7,ink+'57'); plume.addColorStop(1,ink+'00');
      ctx.beginPath(); ctx.moveTo(-r*.43,-r*.38);
      ctx.bezierCurveTo(r*.08,-r*1.45,r*1.03,-r*1.56,tip,-bend*.4);
      ctx.bezierCurveTo(r*1.42,-bend,r*1.03,-r*.77,r*.37,r*.27);
      ctx.fillStyle=plume; ctx.globalAlpha=alpha*focus*(side ? .52 : .78); ctx.fill();
      ctx.beginPath(); ctx.moveTo(r*.12,-r*.65);
      ctx.bezierCurveTo(r*.7,-r*1.25,r*1.43,-bend*1.2,tip,-bend*.39);
      ctx.strokeStyle=plume; ctx.lineWidth=clamp(r*.072,.55,1.5); ctx.globalAlpha=alpha*focus; ctx.stroke();
      ctx.restore();
      ctx.rotate(2.75);
    }
    ctx.restore();
    const light = ctx.createRadialGradient(x-r*.19,y-r*.24,0,x,y,r);
    light.addColorStop(0,'#fffbee'); light.addColorStop(.18,'#fff6df');
    light.addColorStop(.43,hexMix(ink,'#fff3da',.62)); light.addColorStop(.71,ink);
    light.addColorStop(.91,tone(ink,-.24)); light.addColorStop(1,ink+'00');
    ctx.globalAlpha=coreAlpha; ctx.fillStyle=light; ctx.beginPath(); ctx.arc(x,y,r,0,TAU); ctx.fill();
  }
  function protonField(B,c,q,t,opacity,view) {
    const P=placed(view,B.world(c),PROTON_AXES,B.pl.k);
    const sq=q.map(P.s), R=P.px, alpha=B.alpha*opacity;
    B.f(c,(ctx,s)=>{
      glow(ctx,s[0],s[1],R*.91,'#38253eff',alpha*.93);
      ctx.lineCap='round';
      for (const {p,phase,axis,bend,spread,period,lifetime,ink} of PROTON_SEA) {
        const angle=TAU*phase;
        const center=add(p,[.045*Math.sin(t*.62+angle),.044*Math.cos(t*.49-angle),.054*Math.sin(t*.42+angle)]);
        const mid=P.s(center);
        glow(ctx,mid[0],mid[1],Math.min(R*(.25+.035*Math.sin(t*.84+angle)),210),ink+'a0',alpha*.12);

        // A field fluctuation separates into two marks and closes again. Its time and
        // path are illustrative. Zooming or reversing the camera never restarts it.
        const cycle=t/period+phase, age=(cycle-Math.floor(cycle))*period/lifetime;
        if (age >= 1) continue;
        const open=Math.sin(Math.PI*age), gap=spread*open;
        const light=alpha*ease(age/.22)*ease((1-age)/.25);
        const offset=add(times(axis,gap),times(bend,gap*.45*Math.sin(TAU*age+angle)));
        const a=P.s(sub(center,offset)), b=P.s(add(center,offset));
        const arc=P.s(add(center,times(bend,open*spread*.53)));
        const radius=clamp(R*.014,1.15,3.9);
        ctx.strokeStyle=ink; ctx.lineWidth=clamp(R*.004,.66,1.5); ctx.globalAlpha=light*.4;
        ctx.beginPath(); ctx.moveTo(a[0],a[1]); ctx.quadraticCurveTo(arc[0],arc[1],b[0],b[1]); ctx.stroke();
        glow(ctx,a[0],a[1],radius*3.4,ink+'ef',light*.64);
        glow(ctx,b[0],b[1],radius*2.7,ink+'a8',light*.47);
        // A filled point and a fine ring keep the pair legible beside the larger valence markers.
        ctx.globalAlpha=light*.94; ctx.fillStyle=ink; ctx.strokeStyle=ink;
        ctx.beginPath(); ctx.arc(a[0],a[1],radius*.75,0,TAU); ctx.fill();
        ctx.lineWidth=clamp(radius*.41,.7,1.4);
        ctx.beginPath(); ctx.arc(b[0],b[1],radius*.85,0,TAU); ctx.stroke();
      }
      // Bundles of open field contours exchange light between the markers. Depth,
      // phase and width vary across each bundle, so the visitor can turn through it.
      for (let i=0;i<3;i++) {
        const j=(i+1)%3, delta=sub(q[j],q[i]), axis=unit(delta), normal=unit(cross([0,0,1],axis)), binormal=cross(axis,normal);
        const grad=ctx.createLinearGradient(sq[i][0],sq[i][1],sq[j][0],sq[j][1]);
        const crest=.5+.24*Math.sin(t*.87+i*2), phase=.68*Math.sin(t*.83+i);
        grad.addColorStop(0,QUARK_INKS[i]); grad.addColorStop(crest-.16,hexMix(QUARK_INKS[i],'#dbc1d7',.48));
        grad.addColorStop(crest,'#ffe0bc'); grad.addColorStop(crest+.17,hexMix(QUARK_INKS[j],'#caaad9',.5)); grad.addColorStop(1,QUARK_INKS[j]);
        for (let strand=0;strand<6;strand++) {
          const phi=strand*2.4+i*.86, sweep=.12+.085*(1+Math.sin(phi)), steps=36;
          ctx.beginPath();
          for (let k=0;k<=steps;k++) {
            const u=k/steps, envelope=Math.sin(Math.PI*u);
            const angle=TAU*u*.87+phi+phase+.28*Math.sin(2*TAU*u-t*1.36+phi);
            const curl=envelope*(sweep+.024*Math.sin(2*TAU*u-t*1.5+phi));
            const offset=curl*Math.sin(angle)+envelope*.12, depth=curl*Math.cos(angle);
            const p=q[i].map((v,n)=>v+delta[n]*u+normal[n]*offset+binormal[n]*depth);
            const a=P.s(p); if (k) ctx.lineTo(a[0],a[1]); else ctx.moveTo(a[0],a[1]);
          }
          ctx.strokeStyle=grad; ctx.globalAlpha=alpha*.075; ctx.lineWidth=clamp(R*.065,2.4,24); ctx.stroke();
          ctx.globalAlpha=alpha*(strand%3===0?.77:.30); ctx.lineWidth=clamp(R*(strand%3===0?.010:.004),.55,2.8); ctx.stroke();
        }
      }
      const r=clamp(R*.071,2.8,quarkRadius(view.w,view.h));
      for (const [i,a] of sq.entries()) {
        if (i || view.S > QUARK_CENTER_SPAN) quarkMarker(ctx,a[0],a[1],r,i,t,alpha);
      }
    },3);
    return sq;
  }
  function nucleus(B, t, view) {
    const S = view.S, show = presence(SIZES.nucleus14 * 2, S, [3, 8]), held = THINGS[index.nucleus14].span * HOLD_RATE, into = ease(Math.log(held / S) / Math.log(held / THINGS[index.proton].span)), pFocus = focusOf(index.proton, S);
    const gone = 1 - narrowing(S, 5e-16, 1.2e-16);                      // past the proton, the quark's field takes over
    if ((show < .01 && pFocus < .01 && into < .01) || gone < .01) return;
    B.f([0, 0, 0], (ctx, s) => glow(ctx, s[0], s[1], 2.56 * 1.6 * B.px * s[3], '#ffd9a0aa', B.alpha * show * .35), -10);
    for (const [p, kind, ph] of NUCLEONS) {
      const own = p === PROTON[0], c = own ? p : add(p, times([Math.sin(t * 2 + ph * 9), Math.cos(t * 2.3 + ph * 7), Math.sin(t * 1.7 + ph * 5)], .05));
      const a = own ? Math.max(show, into) * (1 - into * (view.explorer ? 1 : .8)) : show * (1 - into);
      if (a > .01) B.e(c, [.84, .84, .84], kind === 'p' ? '#ef8f78' : '#c9cbbf', { alpha: a });
    }
    if (B.focus > .02) {
      B.f([0, 0, 0], (ctx, s) => ring(ctx, s[0], s[1], 2.56 * B.px * s[3], B.alpha * B.focus * .5), 10);
      B.radius([0, 0, 0], [-2.56, 0, 0], '2.56 fm charge radius');
      B.name([0, 3.7, 0], 'Nitrogen-14 nucleus · 7 protons, 7 neutrons');
      B.name(add(PROTON[0], [0, .9, 0]), 'Proton · about 1.7 fm across', { size: 3e-15, focus: B.focus * (1 - into), leader: true });
      B.name(add(NEUTRON[0], [0, -.9, 0]), 'Neutron · no charge, as heavy as a proton', { size: 3e-15, focus: B.focus * (1 - into), leader: true });
    }
    // The proton: its quarks and the gluon field between them.
    if (into > .01) {
      const c = PROTON[0], r = .84, k = into * gone;
      const q = view.explorer ? VALENCE.map((_,i)=>valenceAt(i,t)) : quarks(t);
      const qs = q.map(p=>add(c,view.explorer ? apply(PROTON_AXES,p) : p)), R = r * B.px;
      const sq = view.explorer ? protonField(B,c,q,t,k,view) : qs.map(B.pl.s);
      if (!view.explorer) B.f(c, (ctx, s) => glow(ctx, s[0], s[1], r * 1.3 * B.px * s[3], '#ffb09ab0', B.alpha * k * .5), 2);
      if (view.particles) sq.forEach(([x, y, z], id) => {
        const pan = 2 * x / view.w - 1, vert = 2 * y / view.h - 1;
        const level = B.alpha * k * (1 - ease((Math.max(Math.abs(pan), Math.abs(vert)) - .85) / .3));
        if (level > .02) view.particles.push({ id, pan: clamp(pan, -1, 1), depth: clamp(.4 - z / view.W), level });
      });
      if (view.explorer) {
        const caption=clamp((into-.2)*2.5)*gone*(1-narrowing(S,7e-16,3e-16));
        B.f(c,ctx=>{
          for (const [i,a] of sq.entries()) {
            const label = i ? caption : caption*(1-narrowing(S,QUARK_CENTER_SPAN,QUARK_STOP_SPAN));
            redInk.note(ctx,QUARKS[i]+' quark',a[0],a[1]+clamp(R*.15,14,29),B.alpha*label,'center',redInk.INK,true);
          }
        },3.1);
        for (const [i,q] of qs.entries()) {
          if (i || S > QUARK_CENTER_SPAN) B.name(q,QUARKS[i]+' quark',{focus:k,hitRadius:clamp(R*.12,14,27),pickOnly:true});
        }
        B.name(add(c,apply(PROTON_AXES,[.10,.66,.03])),'Gluon field',{focus:clamp((into-.3)*2)*gone,body:c,hitRadius:18});
      } else B.f(c, ctx => {
        ctx.globalAlpha = B.alpha * k * .8; ctx.strokeStyle = '#ffe3a8'; ctx.lineWidth = Math.max(1, Math.min(R * .02, 6));
        // The field between them as lattice QCD computes it for three quarks: one Y-shaped tube
        // that meets at a junction, drawn as a soft band (Takahashi et al. 2004).
        const J = [(sq[0][0] + sq[1][0] + sq[2][0]) / 3, (sq[0][1] + sq[1][1] + sq[2][1]) / 3];
        ctx.lineCap = 'round';
        for (const [lw, a] of [[Math.max(4, Math.min(R * .16, 90)), .18], [Math.max(1.5, Math.min(R * .05, 24)), .35]]) {
          ctx.globalAlpha = B.alpha * k * a; ctx.lineWidth = lw; ctx.beginPath();
          for (const q of sq) { ctx.moveTo(J[0], J[1]); ctx.lineTo(q[0], q[1]); }
          ctx.stroke();
        }
        sq.forEach(q => glow(ctx, q[0], q[1], Math.max(3, Math.min(R * .1, 60)), '#fff1d8ff', B.alpha * k));
        if (into > .2) for (let i = 0; i < 3; i++) redInk.note(ctx, QUARKS[i] + ' quark', sq[i][0], sq[i][1] + Math.max(14, Math.min(R * .16, 40)), B.alpha * clamp((into - .2) * 2.5) * gone, 'center', redInk.INK, true);
      }, 3);
      if (!view.explorer) B.name(times(add(add(qs[0], qs[1]), qs[2]), 1 / 3), 'Gluon field · holds the three quarks together', { focus: clamp((into - .3) * 2) * gone, leader: true });
      if (pFocus > .02) {
        B.f(c, (ctx, s) => ring(ctx, s[0], s[1], R * s[3], B.alpha * pFocus * .5), 4);
        B.radius(c, add(c, [r, 0, 0]), '0.84 fm charge radius', pFocus);
        B.name(add(c, [0, r * 1.35, 0]), 'Proton · two up quarks, one down', { focus: pFocus });
      }
    }
  }

  // ── below the proton ─────────────────────────────────────────────────────────────────────
  // One quark, which has shown no size, and the lengths measured or worked out from measurements
  // that mark the way down, as solid rings round it: the weak force's reach, the quark's upper
  // bound, the smallest change LIGO detects in its arms (about a ten-thousandth of a proton's
  // width), the smallest length a collider has reached, a neutrino's target at 1 GeV (its
  // cross-section, about 0.7 × 10⁻³⁸ cm² a nucleon, as a disc), the reduced wavelength ħc/E of
  // the most energetic particle seen (the Fly's Eye cosmic ray of 1991, 3.2 × 10²⁰ eV), where
  // grand unified theories put the forces' meeting (about 10¹⁶ GeV; theory, dashed), and the
  // Planck length, built from measured constants. The explorer centers each reference at its physical
  // scale. The compact dimension and the standing wave have their own geometry.
  const MARKS = [
    [SIZES.weak, 'Reach of the weak force', 'about 2.5 × 10⁻¹⁸ m', 'm'],
    [SIZES.quark, 'ZEUS quark radius bound', 'under 0.43 × 10⁻¹⁸ m', 'm'],
    [SIZES.ligo, 'Smallest change LIGO detects in its 4 km arms', 'about 10⁻¹⁹ m', 'm'],
    [SIZES.collider, 'Collider energy scale', 'ħc/E ≈ 1.5 × 10⁻²⁰ m', 'm'],
    [SIZES.neutrino, 'A neutrino’s target at 1 GeV · its cross-section, as a disc', 'radius about 5 × 10⁻²² m', 'm'],
    [SIZES.cosmic, '1991 cosmic ray · reduced wavelength', 'ħc/E ≈ 6 × 10⁻²⁸ m', 'm'],
    [SIZES.gut, 'Where the forces may unite · theory, not measured', 'about 2 × 10⁻³² m', 't'],
    [SIZES.planck, 'Planck length', '1.6 × 10⁻³⁵ m', 'p'],
  ].map(([size, name, figure, kind]) => ({ size, name: [name], figure, kind }));
  const planckMark = MARKS.find(m => m.size === SIZES.planck);
  // In the long gaps between experimental and model-dependent scales, a radius of exactly
  // one power of ten is a ruler. Each sphere grows in meters under the camera before the
  // next becomes visible. Omit a decade if a named radius already lies close to it.
  let rulerMarks = null, rulerModels = null;
  function explorerMarks(models) {
    if (models === rulerModels && rulerMarks) return rulerMarks;
    rulerModels = models;
    const marks = [...MARKS, ...models], radii = marks.map(m => Math.log10(m.size));
    for (let power = -16; power >= -35; power--) {
      if (radii.some(log => Math.abs(log - power) < .23)) continue;
      const exponent = String(-power).replace(/\d/g, d => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]);
      marks.push({ size: 10 ** power, kind: 'r', figure: '10⁻' + exponent + ' m', name: ['Reference radius'] });
    }
    marks.sort((a,b) => b.size-a.size).forEach((m, i) => { m.alt = i & 1; });   // neighbours in size take turns: two names at once get different keys, so neither teleports to the other's place
    return rulerMarks = marks;
  }
  const sphereMeridian = Array.from({length:73}, (_,i) => {
    const angle = i/72*TAU, y = Math.sin(angle);
    return [Math.cos(angle), y*.34, y*.94];
  });
  function sphereAlpha(fraction, side) {
    return ease((fraction*side-3)/Math.max(9,side*.032)) * (1-ease((fraction-.52)/.32));
  }
  // The highlighted reference and its dimension use the same selection.
  function referenceAt(span, models, side = 480) { return referencesAt(span, models, side)[0]?.m ?? null; }
  // Every mark that is within a factor of two of the best one, with its share. The one in front
  // keeps all of it until another comes within a fifth of its score; from there their shares change
  // together, through equal halves where they meet, so the radius line and the names of one fade
  // out as the other's fade in (the winner used to swap in one step).
  function referencesAt(span, models, side = 480) {
    const found = []; let best = 0;
    for (const m of models ? explorerMarks(models) : MARKS) {
      const fraction = m.size/span, alpha = sphereAlpha(fraction,side);
      if (alpha < .012) continue;
      const score = alpha * Math.exp(-Math.abs(Math.log(fraction/.23))*.67) * (m.kind === 'r' ? .58 : 1);
      found.push({ m, score }); if (score > best) best = score;
    }
    for (const e of found) e.w = ease((e.score / best - .2) / .8);
    const shown = found.filter(e => e.w > .004).sort((a, b) => b.score - a.score), total = shown.reduce((t, e) => t + e.w, 0);
    return shown.map(e => ({ m: e.m, w: e.w / total }));
  }
  // What the frame says, by width: [from, to, words].
  const CAPTIONS = [
    [2e-22, 1e-26, ['Below every collider', 'Only lengths are known here, from particles’ energies · no objects']],
    [1e-28, 6e-31, ['Nothing measured', 'No experiment reaches this far down']],
    [9e-35, 1e-36, ['The Planck length', 'Built from G, ħ and c · no tested theory describes shorter lengths']],
  ];
  const INNER = ['Innermost electrons · most likely about 8 pm out'];
  const NUCLEUS_HERE = ['Nitrogen-14 nucleus · here, 5 fm across, too small to see'], NUCLEUS_HERE_NARROW = ['Nitrogen-14 nucleus', 'Here, too small to see'];
  const INSIDE = ['Inside the proton · 1.7 fm across, two up quarks and a down'], INSIDE_NARROW = ['Inside the proton', '1.7 fm across'];
  const QUARK_NAME = ['Up quark · drawn as a ball; no size has been found'], QUARK_NAME_NARROW = ['Up quark', 'A ball: no size has been found'];
  const KIND_INK = { q: '#f0a070', l: '#8fd0ff', b: '#c4fa79', h: '#ffd86a', p: '#b79cff' };
  // A ball with light on it, for a particle: r pixels.
  function ball(ctx, x, y, r, ink, alpha, hollow) {
    ctx.globalAlpha = alpha;
    if (hollow) { ctx.strokeStyle = ink; ctx.lineWidth = 1.2; ctx.setLineDash([2.5, 2.5]); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = alpha * .25; }
    const g = ctx.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r); g.addColorStop(0, '#ffffff'); g.addColorStop(.35, ink); g.addColorStop(1, tone(ink, -.55));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  }
  function deeper(ctx, view, time, dims, names, drawTheory, visitorTurn, models) {
    const { w, h, W, px, R, S } = view;
    const centered = view.explorer && S <= QUARK_CENTER_SPAN;
    const show = view.explorer ? narrowing(S,QUARK_CENTER_SPAN,1.1e-16) : ease(Math.log(SIZES.proton * .9 / W) / Math.log(3));
    if (show < .01 && !centered) return;
    const cx = w / 2, cy = h / 2, largest = Math.max(w, h);
    // A direction in the scene to the screen (y down).
    const turn = v => [R[0] * v[0] + R[1] * v[1] + R[2] * v[2], -(R[3] * v[0] + R[4] * v[1] + R[5] * v[2]), R[6] * v[0] + R[7] * v[1] + R[8] * v[2]];
    ctx.save();
    // A deep field behind it all.
    const field = ctx.createRadialGradient(cx, cy, 0, cx, cy, largest * .75);
    field.addColorStop(0, '#1f1622'); field.addColorStop(.55, '#0f1019'); field.addColorStop(1, '#090b10');
    ctx.globalAlpha = show; ctx.fillStyle = field; ctx.fillRect(0, 0, w, h);
    const depth = clamp((S-QUARK_PASS_SPAN)/(QUARK_STOP_SPAN-QUARK_PASS_SPAN));
    const quark = view.explorer ? ease(depth)**2 : show * (1 - ease(Math.log(2e-19 / (drawTheory ? S : W)) / Math.log(3)));
    const glyph = drawTheory ? quark : show;
    const qr = view.explorer ? quarkRadius(w,h) : clamp(Math.min(w, h) * .03, 12, 26);
    if (!view.explorer && glyph > .01) { glow(ctx, cx, cy, qr * 3.2, '#ffe6c840', glyph); ball(ctx, cx, cy, qr, KIND_INK.q, glyph); }
    const shortSide = view.S * px, marks = models ? explorerMarks(models) : MARKS;
    const subjects = referencesAt(view.S, models, shortSide);
    // Ground the illustrative loop radius in the same Planck ruler used at the next stop.
    const loop = subjects.find(entry => entry.m.comparePlanck);
    if (loop) {
      const planck = subjects.find(entry => entry.m === planckMark);
      if (planck) planck.w += loop.w;
      else subjects.push({ m: planckMark, w: loop.w });
    }
    for (const m of marks) {
      const r = m.size * px, mx = cx, my = cy;
      const alpha = show * sphereAlpha(r / shortSide, shortSide);
      if (alpha < .012) continue;
      const ink = m.kind === 'p' ? '#e9c79a' : m.kind === 't' ? '#9fc3ff' : m.kind === 'r' ? '#88a9b3' : '#c4fa79';
      const faint = m.kind === 't', ruler = m.kind === 'r';
      const body = ctx.createRadialGradient(mx - r * .35, my - r * .4, r * .05, mx, my, r);
      body.addColorStop(0, ink + (ruler ? '1a' : '28')); body.addColorStop(.82, ink + (ruler ? '09' : '11')); body.addColorStop(1, ink + (ruler ? '2a' : '40'));
      ctx.globalAlpha = alpha; ctx.fillStyle = body; ctx.beginPath(); ctx.arc(mx, my, r, 0, TAU); ctx.fill();
      ctx.globalAlpha = alpha * (ruler ? .58 : .9); ctx.strokeStyle = ink; ctx.lineWidth = m.kind === 'p' ? 1.5 : faint ? 1.35 : 1; ctx.setLineDash(faint ? [6,4] : ruler ? [2,3] : []);
      ctx.beginPath(); ctx.arc(mx, my, r, 0, TAU); ctx.stroke();
      ctx.globalAlpha *= .58; ctx.setLineDash([2,5]); ctx.beginPath();
      for (const [i,v] of sphereMeridian.entries()) { const q = turn(v); i ? ctx.lineTo(mx+q[0]*r,my+q[1]*r) : ctx.moveTo(mx+q[0]*r,my+q[1]*r); }
      ctx.stroke(); ctx.setLineDash([]);
    }
    for (const { m, w: share } of subjects) {
      const r = m.size*px, mx = cx, my = cy;
      const alpha = show * sphereAlpha(r/shortSide,shortSide) * share;
      let edge = [mx + r * .7071, my - r * .7071];
      let anchor = [mx - r * .7071, my + r * .7071];
      if (drawTheory && m.size <= SIZES.collider) {
        const model = drawTheory(ctx, { ...view, cx, cy }, time, visitorTurn, m, alpha);
        if (model) {
          edge = model.edge; anchor = model.anchor;
        }
      }
      dims.push({ a:[mx,my], b:edge, A:[mx,my], B:edge, text:m.figure, alpha, radius:true });
      const label = m.kind === 't' && m.size === SIZES.gut && models ? ['Grand unification · model scale'] : m.kind === 'r' && m.alt ? [m.name[0] + '\u200a', ...m.name.slice(1)] : m.name;
      // Let both leaders clear the loop while the two reference radii are being compared.
      const comparison = loop && (m === planckMark || m === loop.m);
      const clearance = comparison ? Math.max(0, Math.min(loop.m.size*px, shortSide*.3) - Math.abs(anchor[1]-my)) * loop.w : 0;
      names.push({ at:anchor, lines:label, alpha, leader:clearance ? {rise:24+clearance} : true });
      // Keep the center of the size guide open to the visible up quark.
      names.push({ at:[mx,my], lines:label, alpha, hitRadius:r, innerRadius:view.explorer && quark > .15 ? qr*1.5 : 0, pickOnly:true, guide:true });
    }
    // Draw the tracked marker once, above the field and its rulers, until its plane is behind the camera.
    if (centered && depth > .001) quarkMarker(ctx,cx,cy,qr,0,time,1,depth);
    // Inside the proton, on the way down to one of its quarks: say where the frame is.
    const inside = show * ease(Math.log(THINGS[index.proton].span / 2 / W) / Math.log(2)) * (1 - ease(Math.log(THINGS[index.quark].span * 12 / W) / Math.log(3)));
    if (inside > .02) names.push({ at: [w / 2, redInk.room.top + 40], lines: w < 600 ? INSIDE_NARROW : INSIDE, alpha: inside, leader: false });
    if (quark > .02) {
      if (view.explorer) {
        const narrow=w<600;
        names.push({at:[cx,narrow ? cy+clamp(shortSide*.24,76,104) : cy],body:[cx,cy],hitRadius:Math.max(16,qr*1.5),
          lines:linesOf('Up quark · radius unresolved'),alpha:quark,caption:narrowing(S,QUARK_CENTER_SPAN,QUARK_STOP_SPAN),leader:!narrow});
      } else names.push({at:[cx,cy],lines:w<600 ? QUARK_NAME_NARROW : QUARK_NAME,alpha:quark,leader:true});
    }
    if (!drawTheory) for (const [from, to, words] of CAPTIONS) {
      redInk.caption(ctx, w, h, words, show * ease(Math.log(from / W) / Math.log(2.2)) * (1 - ease(Math.log(to * 2.2 / W) / Math.log(2.2))));
    }
    ctx.restore();
  }

  // ── the things ───────────────────────────────────────────────────────────────────────────
  // Each: `span` (the frame's shorter side when the zoom stops at it; the street's is the
  // street's framing, worked out for the screen), `travel` and `hold` (film marks to get there
  // and to stay, on red's homepage), `unit` (meters a local unit), `c` (the middle of its
  // drawing, local), `d` (where it sits, meters, from the one before), `rot` (its axes in the
  // street's: x to the right, y up, z toward the eye), `title` and `note` (the scale app's list
  // of stops), and `build`, which draws it and fades it in and out itself.
  const PAIR_ROT = mul(CHAIN_ROT, PAIR.rot), N1_AT = PAIR.at(N1A);
  const THINGS = [
    { key: 'street', span: null, travel: 10, hold: 44, unit: 1, c: [0, HAND.aim, 0], d: [0, 0, 0], rot: I3, build: street, street: true },
    { key: 'pigeon', title: 'Rock pigeon', note: 'About 32 cm long, wings 60 cm across', span: 1.1, travel: 14, hold: 8, unit: 1, c: [0, 0, 0], d: [0, 0, 0], rot: I3, build: pigeon, aside: true, fly: FLY.pigeon },
    { key: 'sparrow', title: 'House sparrow', note: 'About 16 cm long', span: .5, travel: 12, hold: 8, unit: 1, c: [0, 0, 0], d: [0, 0, 0], rot: I3, build: sparrow, aside: true, fly: FLY.sparrow, streetOffset: [.12, -.035, .008] },
    { key: 'leaf', title: 'Oak leaf', note: 'About 12 cm long', span: .3, travel: 12, hold: 8, unit: 1, c: [0, 0, 0], d: [0, 0, 0], rot: I3, build: leaf, aside: true, fly: FLY.leaf, flyE: FLY_EXPLORER.leaf, streetOffset: [.058, -.028, -.015] },
    { key: 'bee', title: 'Honey bee', note: 'A worker, 12 to 15 millimeters', span: 3.4e-2, travel: 14, unit: 1e-3, c: [0, 0, 0], d: [.004, HAND.aim + .012, .04], rot: BEE_ROT, build: bee, aside: true, fly: FLY.bee, flyX: NEAR.bee },
    // A stop with nothing of its own to build: the grain is drawn with the droplet's air.
    { key: 'sand', title: 'Grain of sand', note: 'About half a millimeter', span: 3e-3, travel: 12, unit: 1e-6, c: [0, 0, 0], d: [0, 0, 0], rot: I3, build: null, aside: true },
    { key: 'hair', title: 'Human hair', note: 'About 100 micrometers across', span: 5e-4, travel: 14, unit: 1e-6, c: [0, 0, 0], d: [-2.6e-3, -1.8e-3, -5e-3], rot: HAIR_ROT, build: hair, aside: true },
    { key: 'droplet', title: 'Cough droplet', note: 'With ragweed pollen and dust beside it', span: 3.4e-4, travel: 10, unit: 1e-6, c: [0, 0, 0], d: [230e-6, 120e-6, 160e-6], rot: I3, build: air },
    { key: 'cell', title: 'Cheek cell', note: 'With the bacteria of a mouth', span: 9e-5, travel: 14, unit: 1e-6, c: [3, 0, 0], d: [-14e-6, 9e-6, 6e-6], rot: CELL_ROT, build: cell },
    { key: 'nucleus', title: 'Cell nucleus', note: 'About 8.5 micrometers', span: 1.6e-5, travel: 14, unit: 1e-6, c: NUC.c, d: [0, 0, 0], rot: CELL_ROT, build: null },
    { key: 'pore', title: 'Nuclear pore', note: 'Viruses waiting at the nucleus', span: 5e-7, travel: 18, unit: 1e-9, c: [0, 0, 0], d: apply(CELL_ROT, times(T_ENV, 1e-6)), rot: ENV_ROT, build: envelope },
    { key: 'nucleosome', title: 'Nucleosome', note: 'DNA wound round eight histones', span: 3.6e-8, travel: 14, unit: 1e-9, c: [0, COIL.R, 0], d: under(60e-9), rot: CHAIN_ROT, build: chromatin },
    { key: 'dna', title: 'DNA', note: 'The double helix, 2 nm wide', span: 9e-9, travel: 10, unit: 1e-9, c: [0, 0, 0], d: [0, 0, 0], rot: CHAIN_ROT, build: dnaMarks },
    { key: 'pair', title: 'Base pair', note: 'Adenine held to thymine', span: 1.6e-9, travel: 10, unit: 1e-9, c: PAIR.s.p, d: [0, 0, 0], rot: CHAIN_ROT, build: pair },
    { key: 'atom', title: 'Nitrogen atom', note: 'N1 of the adenine', span: 4.5e-10, travel: 9, unit: 1e-12, c: [0, 0, 0], d: apply(CHAIN_ROT, times(N1_AT, 1e-9)), rot: PAIR_ROT, build: atom },
    // One of the atom's electrons, 55 pm from the nucleus (about where nitrogen's outer electrons
    // are most likely to be found), where red's homepage ends its zoom (`end`); the scale app
    // passes it on the way to the nucleus. `off`: where it is from the atom's middle, picometers.
    { key: 'electron', span: 6e-11, travel: 12, hold: 16, unit: 1e-12, c: [0, 0, 0], d: [0, 0, 0], off: [38, 40, 0], rot: PAIR_ROT, build: electron, aside: true },
    { key: 'empty', title: 'Empty space', note: 'Between its electrons and its nucleus', span: 1e-11, travel: 12, unit: 1e-12, c: [0, 0, 0], d: [0, 0, 0], rot: PAIR_ROT, build: null },
    { key: 'nucleus14', title: 'Nitrogen-14 nucleus', note: 'Seven protons, seven neutrons', span: 1.3e-14, travel: 12, unit: 1e-15, c: [0, 0, 0], d: [0, 0, 0], rot: I3, build: nucleus },
    { key: 'proton', title: 'Proton', note: 'Two up quarks and a down', span: 3.2e-15, travel: 10, unit: 1e-15, c: [0, 0, 0], d: null, rot: I3, build: null },
    { key: 'quark', title: 'Up quark', note: 'No size found: under 0.43 × 10⁻¹⁸ meters', span: 2.5e-18, travel: 12, hold: 16, unit: 1e-15, c: [0, 0, 0], d: [0, 0, 0], rot: I3, build: null },
    { key: 'ligo', title: 'LIGO’s smallest change', note: 'About 10⁻¹⁹ meters', span: 4e-19, travel: 8, unit: 1e-15, c: [0, 0, 0], d: [0, 0, 0], rot: I3, build: null },
    { key: 'collider', title: 'Collider energy scale', note: 'A reference length from the LHC’s 13.6 TeV collision energy', span: 6e-20, travel: 8, unit: 1e-15, c: [0, 0, 0], d: [0, 0, 0], rot: I3, build: null },
    { key: 'neutrino', title: 'A neutrino’s target', note: 'About 5 × 10⁻²² meters', span: 1.9e-21, travel: 8, unit: 1e-15, c: [0, 0, 0], d: [0, 0, 0], rot: I3, build: null },
    { key: 'cosmic', title: 'Most energetic particle', note: 'Reduced wavelength, about 6 × 10⁻²⁸ meters', span: 2.4e-27, travel: 12, unit: 1e-15, c: [0, 0, 0], d: [0, 0, 0], rot: I3, build: null },
    { key: 'gut', title: 'Grand unification', note: 'Hypothesis · Do the three gauge interactions have a common strength at high energy?', span: 8e-32, travel: 10, unit: 1e-15, c: [0, 0, 0], d: [0, 0, 0], rot: I3, build: null },
    { key: 'planck', title: 'Planck length', note: '1.6 × 10⁻³⁵ meters', span: 4.2e-35, travel: 16, unit: 1e-15, c: [0, 0, 0], d: [0, 0, 0], rot: I3, build: null },
    // In the air with no stop of their own.
    { key: 'acorn', span: .07, unit: 1e-3, c: [0, 0, 0], d: [0, 0, 0], rot: I3, build: acorn, aside: true, fly: FLY.acorn, flyE: FLY_EXPLORER.acorn, stop: false },
    { key: 'dandelion', span: 3e-2, unit: 1e-3, c: [0, 0, 0], d: [0, 0, 0], rot: I3, build: dandelion, aside: true, fly: FLY.dandelion, flyX: NEAR.dandelion, stop: false },
    { key: 'mosquito', span: 1.2e-2, unit: 1e-3, c: [0, 0, 0], d: [0, 0, 0], rot: I3, build: mosquito, aside: true, fly: FLY.mosquito, flyX: NEAR.mosquito, stop: false },
  ];
  const HOLD = 5, HOLD_RATE = .85;
  const index = Object.fromEntries(THINGS.map((t, i) => [t.key, i]));
  // The proton is the nucleus's proton nearest the eye in the deep view.
  const PAIR_VIEW = mul(rotX(.32), T3(PAIR_ROT)), Q_STREET = quatOf(rotX(PITCH)), Q_DEEP = quatOf(DEEP), Q_PAIR = quatOf(PAIR_VIEW), Q_DIVE = slerp(Q_STREET, Q_DEEP, .5), PAIR_EYE = apply(T3(PAIR_VIEW), [0, 0, 1]);
  const PROTON_AXES = T3(PAIR_VIEW);
  {
    PROTON = NUCLEONS.reduce((best, n) => n[1] === 'p' && dot(n[0], PAIR_EYE) > dot(best[0], PAIR_EYE) ? n : best, NUCLEONS[0]);
    THINGS[index.proton].d = times(PROTON[0], 1e-15);
    NEUTRON = NUCLEONS.reduce((best, n) => n[1] === 'n' && dot(n[0], PAIR_EYE) > dot(best[0], PAIR_EYE) ? n : best, NUCLEONS[1]);
  }
  // Where each sits, worked out back from the proton (at 0) so the smallest stay precise.
  (() => {
    let p = [0, 0, 0];
    for (let i = THINGS.length - 1; i >= index.proton; i--) THINGS[i].pos = [0, 0, 0];
    p = sub(p, THINGS[index.proton].d);
    for (let i = index.proton - 1; i >= 0; i--) { THINGS[i].pos = p; p = sub(p, THINGS[i].d); }
    for (const t of THINGS) if (t.off) t.pos = add(THINGS[index.atom].pos, times(apply(t.rot, t.off), t.unit));
    for (const t of THINGS) t.centre = add(t.pos, times(apply(t.rot, t.c), t.unit));
  })();
  const STOPS = THINGS.filter(t => t.stop !== false).map(({ key, span, travel, hold, title, note }) => ({ key, span, travel, hold: hold ?? HOLD, title, note }));
  // The exploratory stops use the existing cell and molecular coordinate frames.
  // Red's timed homepage keeps its original stops and timing.
  const molecularPoint = p => add(THINGS[index.nucleosome].pos,apply(CHAIN_ROT,times(p,1e-9)));
  const focusAt = (span, S) => { const d = Math.log(S / (span * .92)); return (1 - ease((-d - .25) / .35)) * (1 - ease((d - 2.1) / .6)); };
  // ── the back of a hand, down to a dividing cell (the explorer) ─────────────────────────────
  // Cells divide only in living tissue, so the explorer goes into the walker's hand instead of
  // the cough droplet (Brandon, 2026-11-30: "any part of any person in the background whos close
  // like the guy walking the dog can be zoomed into"), and the cell it reaches is caught in
  // metaphase, the moment chromosomes have the shape people know (his pick, the same day).
  // Living skin is seen the way a microscope focusing down through it sees it: the plane in
  // focus moves down from the surface through the layers to the basal layer, and whatever lies
  // above or below it is out of focus, soft and faint, never gone at a step.
  // Measured: the stratum corneum about 18 µm thick and the living epidermis about 57 µm on
  // dorsal skin (Sandby-Møller and others, Acta Derm. Venereol. 2003); corneocytes about 30 µm
  // across and 1 µm thick; basal cells 6 to 10 µm (Atlas of Plant and Animal Histology); a
  // keratinocyte rounded up about 12.5 µm (BioNumbers 108894); the furrows of the skin's
  // microrelief 30 to 100 µm deep; Staphylococcus about 1 µm (Microbe Online); a red blood cell
  // about 7.5 µm; a microtubule 25 nm; human chromosome lengths in base pairs (GRCh38). Where
  // each cell sits, the shapes of the tessellation, the spindle's fibres and the colours are drawn.
  const SKIN = (() => {
    const A = unit(apply(CHAIN_ROT, sub(chromosome.arms[1].sections[30].p, chromosome.arms[0].sections[30].p)));
    // The skin faces the eye in the street's view and in the deep one alike.
    const Es = apply(T3(rotX(PITCH)), [0, 0, 1]), Ed = apply(T3(DEEP), [0, 0, 1]);
    const U = unit(add(Es, Ed)), T1 = unit(sub(A, times(U, dot(A, U)))), T2 = cross(U, T1);
    const X0 = molecularPoint(chromosome.centromere), across = unit(cross(A, U));
    // The cell's middle: chromosome 2 lies 2.6 µm from it, at the edge of the metaphase plate
    // nearest the eye, so the plate seen side on does not hide it.
    const toEye = unit(sub(Ed, times(A, dot(Ed, A)))), M = add(X0, add(times(toEye, -2.6e-6), times(across, -.6e-6)));
    const ZS = unit(sub(U, times(A, dot(U, A))));
    return { A, U, T1, T2, rot: columns(T1, T2, U), X0, M, P0: add(M, times(U, 71e-6)),
      spindle: columns(A, cross(ZS, A), ZS), neighbour: add(M, times(T2, 12e-6)) };
  })();
  // How far below the surface a point is, in micrometers, and the plane in focus.
  const depthOf = p => dot(sub(SKIN.P0, p), SKIN.U) / 1e-6;
  const depthPoint = (d, x = 0, y = 0) => add(SKIN.P0, add(times(SKIN.U, -d * 1e-6), add(times(SKIN.T1, x * 1e-6), times(SKIN.T2, y * 1e-6))));
  // ── how the skin is drawn ──
  // The surface is painted once into small tiles (cached, finer ones as the zoom closes in) and
  // laid on its plane; what stands off it (hairs, lifting flakes, bacteria) is drawn in 3D. The
  // living layers below are seen the way a microscope focusing down through living skin sees
  // them: the surface goes out of focus and a single moving section intersects the living cells
  // at successively greater depths. Each cut is painted whole, in the tissue's own translucent
  // tones (no stain, no fluorescence); nuclei a little darker than the cytoplasm, melanin dark
  // brown, the dermis paler. The colors are drawn, close to the living tissue's.
  const PAINT = typeof document !== 'undefined' && typeof HTMLCanvasElement !== 'undefined';
  const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const rgb = (c, k = 1) => `rgb(${Math.round(Math.min(255, c[0] * k))},${Math.round(Math.min(255, c[1] * k))},${Math.round(Math.min(255, c[2] * k))})`;
  const rgba = (c, a) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
  const vnoise = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = hash(i, j, s), b = hash(i + 1, j, s), c = hash(i, j + 1, s), d = hash(i + 1, j + 1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
  // The plane z (local µm) as a map from its (x, y) to the screen, [a, b, c, d, e, f] as for
  // ctx.transform (the frame is micrometers across seen from meters away: no perspective to speak of).
  function planeMap(B, z) { const o = B.pl.s([0, 0, z]), X = B.pl.s([1, 0, z]), Y = B.pl.s([0, 1, z]); return [X[0] - o[0], X[1] - o[1], Y[0] - o[0], Y[1] - o[1], o[0], o[1]]; }
  const unmap = (M, x, y) => { const det = M[0] * M[3] - M[1] * M[2] || 1e-12, X = x - M[4], Y = y - M[5]; return [(M[3] * X - M[2] * Y) / det, (M[0] * Y - M[1] * X) / det]; };
  // The part of the plane the frame shows, as a box in (x, y), kept within `cap` of where the line of sight meets it.
  function planeBox(M, view, sight, cap) {
    const m = 8, pts = [[-m, -m], [view.w + m, -m], [-m, view.h + m], [view.w + m, view.h + m]].map(([x, y]) => unmap(M, x, y));
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    return [Math.max(Math.min(...xs), sight.x - cap), Math.max(Math.min(...ys), sight.y - cap), Math.min(Math.max(...xs), sight.x + cap), Math.min(Math.max(...ys), sight.y + cap)];
  }
  // Light, as a direction in the skin's plane: the one that comes from the upper left of the
  // screen in the zoom's own view half way down the surface (tiles are painted once, so it is fixed).
  let LIGHT2 = null;
  function light2() {
    if (LIGHT2) return LIGHT2;
    const R = baseView(6e-4, true), X = apply(R, SKIN.T1), Y = apply(R, SKIN.T2), a = X[0], b = -X[1], c = Y[0], d = -Y[1], det = a * d - b * c || 1;
    const u = (-.55 * d + .83 * c) / det, v = (-.83 * a + .55 * b) / det, n = Math.hypot(u, v) || 1;
    return (LIGHT2 = [u / n, v / n]);
  }
  // Where the line of sight through the frame's middle meets the plane z = z0 (local), and how
  // far round it the frame reaches.
  function sightAt(B, view, z0) {
    const c = B.pl.local(view.C), e = B.eye(), k = Math.abs(e[2]) < .05 ? 0 : (c[2] - z0) / e[2];
    return { x: c[0] - e[0] * k, y: c[1] - e[1] * k, R: .62 * Math.hypot(view.W, view.W * view.h / view.w) / B.pl.k / Math.max(.45, Math.abs(e[2])) };
  }
  // At centimeter widths the actual hand supplies the silhouette, lighting and furrows.
  // Resolve the central patch into microscopic relief only as the field shrinks to millimeters.
  const ARRIVE = [.033, .019, .006];
  // How opaque the surface is at its middle: coming in over the hand, and out as the focus goes under it.
  // It thins out over the whole of the stratum corneum, so the cells under it come through gradually.
  // It goes out of focus as the plane in focus sinks under it (see skinSurface), so it does not
  // change look at any one step: over the whole stratum corneum and into the granular layer.
  const surfaceOn = (S, focal) => narrowing(S, ARRIVE[0], ARRIVE[2]) * (1 - ease((focal - 3) / 23));
  // The patch for a frame S meters across: whole within r1 µm of the plane's origin, nothing past
  // r2; null once it covers everything. cover: how far the frame reaches when the patch fills it.
  function patchAt(S, cover) {
    if (!(S > ARRIVE[2])) return null;
    const u = clamp(Math.log(ARRIVE[0] / S) / Math.log(ARRIVE[0] / ARRIVE[1])), t = smooth(clamp(Math.log(ARRIVE[1] / S) / Math.log(ARRIVE[1] / ARRIVE[2])));
    // The focal point sits well inside the back of the hand. Blend over that
    // anatomical area from the outset, including the margins of a phone frame.
    const a1 = mix(7500, 11000, u), a2 = mix(13000, 16400, u);
    return { r1: a1 * (Math.max(cover, a1) / a1) ** t, r2: a2 * (Math.max(cover * 1.6, a2) / a2) ** t };
  }
  // How blurred the surface is, in pixels, with the plane in focus `focal` µm under it.
  const surfaceBlur = (focal, k) => focal * k * .3;

  // ── the surface: the microrelief of the back of a hand ──
  // Measured: the skin's surface is cut into polygonal plateaus by crossing furrows, the primary
  // ones 20 to 100 µm deep (up to 200), the secondary shallower (Piérard and others, "From skin
  // microrelief to wrinkles", Skin Res. Technol. 2007); on the back of the hand mostly rhombs and
  // triangles a few tenths of a millimeter across, with hairs leaving at the crossings of the
  // primary lines. Vellus hairs are under 30 µm thick (Wikipedia: Vellus hair, after Blume and
  // others); hair follicles on the forearm about 18 to the square centimeter (Otberg and others,
  // J. Invest. Dermatol. 2004); eccrine sweat glands on the back of the hand some 150 to 200 to the
  // square centimeter (Taylor and Machado-Moreira, Extreme Physiol. Med. 2013). Corneocytes are
  // 30 to 40 µm across and under 1 µm thick (Wikipedia: Corneocyte). The lattice, its jitter, the
  // furrows' widths and the colors are drawn.
  const RELIEF = (() => {
    const s = 560, t1 = .85, t2 = t1 + 1.15, a1 = [Math.cos(t1) * s, Math.sin(t1) * s], a2 = [Math.cos(t2) * s * .9, Math.sin(t2) * s * .9];
    const det = a1[0] * a2[1] - a1[1] * a2[0];
    const raw = (i, j) => [i * a1[0] + j * a2[0] + (hash(i, j, 61) - .5) * .26 * s, i * a1[1] + j * a2[1] + (hash(j, i, 62) - .5) * .26 * s];
    // The middle of the frame lies on a plateau, a little off its center, so a furrow passes near.
    const c0 = [raw(0, 0), raw(1, 0), raw(1, 1)].reduce((t, p) => [t[0] + p[0] / 3, t[1] + p[1] / 3], [0, 0]), O = [c0[0] - 10, c0[1] + 10];
    const node = (i, j) => { const p = raw(i, j); return [p[0] - O[0], p[1] - O[1]]; };
    const toLat = (x, y) => { x += O[0]; y += O[1]; return [(x * a2[1] - y * a2[0]) / det, (a1[0] * y - a1[1] * x) / det]; };
    // Which diagonal splits each lattice cell into triangles (none leaves a rhomb).
    const diag = (i, j) => i === 0 && j === 0 ? 1 : (h => h < .32 ? 1 : h < .5 ? 2 : 0)(hash(i, j, 63));
    // How deep each furrow is, 0 to 1: lines in the two main directions keep their depth for a
    // while, so they read as long primary lines; the diagonals and short lines are secondary.
    const row = (i, j) => (.18 + .62 * hash(j, 71) ** 1.3) * (.55 + .45 * Math.sin(i * .45 + hash(j, 72) * 6.3));
    const col = (i, j) => (.18 + .62 * hash(i, 73) ** 1.3) * (.55 + .45 * Math.sin(j * .5 + hash(i, 74) * 6.3));
    const cross = (i, j) => .05 + .2 * hash(i, j, 75);
    const bent = (a, b, key) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, k = (hash(key, 77) - .5) * .08 * l; return [(a[0] + b[0]) / 2 + (a[1] - b[1]) / l * k, (a[1] + b[1]) / 2 + (b[0] - a[0]) / l * k]; };
    // Every furrow in lattice cells i0..i1, j0..j1: [from, middle, to, depth 0 to 1].
    function furrows(i0, i1, j0, j1) {
      const out = [], memo = new Map(), at = (i, j) => { const k = i * 8192 + j; let p = memo.get(k); if (!p) memo.set(k, p = node(i, j)); return p; };
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
        const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), dg = diag(i, j);
        out.push([a, bent(a, b, i * 7.3 + j * 13.1), b, row(i, j)], [a, bent(a, c, i * 11.7 + j * 5.3), c, col(i, j)]);
        if (dg === 1) { const d = at(i + 1, j + 1); out.push([a, bent(a, d, i * 3.1 + j * 17.9), d, cross(i, j)]); }
        if (dg === 2) out.push([b, bent(b, c, i * 19.3 + j * 3.7), c, cross(i, j)]);
        if (hash(i, j, 76) < .4) { const u = .3 + .4 * hash(i, j, 78), e = [b[0] + (c[0] - b[0]) * u, b[1] + (c[1] - b[1]) * u], v = .3 + .35 * hash(j, i, 79), f = [e[0] + (a[0] - e[0]) * v, e[1] + (a[1] - e[1]) * v];
          out.push([e, [(e[0] + f[0]) / 2, (e[1] + f[1]) / 2], f, .04 + .07 * hash(i, j, 80)]); }
      }
      return out;
    }
    // The same furrows as numbers, seven each (from, middle, to, depth), with no array made for any:
    // rows i0..i1 of the lattice added to `out` from index n (the new count is returned). `within`
    // [x0, y0, x1, y1]: cells whose corner is outside it are left out.
    const nodeInto = (i, j, o, k) => { o[k] = i * a1[0] + j * a2[0] + (hash(i, j, 61) - .5) * .26 * s - O[0]; o[k + 1] = i * a1[1] + j * a2[1] + (hash(j, i, 62) - .5) * .26 * s - O[1]; };
    const put = (out, n, ax, ay, bx, by, key, depth) => { const l = Math.hypot(bx - ax, by - ay) || 1, k = (hash(key, 77) - .5) * .08 * l;
      out[n] = ax; out[n + 1] = ay; out[n + 2] = (ax + bx) / 2 + (ay - by) / l * k; out[n + 3] = (ay + by) / 2 + (bx - ax) / l * k; out[n + 4] = bx; out[n + 5] = by; out[n + 6] = depth; return n + 7; };
    function rows(i0, i1, j0, j1, out, n, within) {
      const W = j1 - j0 + 2; let A = new Float64Array(2 * W), Bn = new Float64Array(2 * W);
      for (let j = 0; j < W; j++) nodeInto(i0, j0 + j, A, 2 * j);
      for (let i = i0; i <= i1; i++) {
        for (let j = 0; j < W; j++) nodeInto(i + 1, j0 + j, Bn, 2 * j);
        for (let j = j0; j <= j1; j++) {
          const q = 2 * (j - j0), ax = A[q], ay = A[q + 1]; if (within && (ax < within[0] || ay < within[1] || ax > within[2] || ay > within[3])) continue;
          const bx = Bn[q], by = Bn[q + 1], cx = A[q + 2], cy = A[q + 3], dg = diag(i, j);
          n = put(out, n, ax, ay, bx, by, i * 7.3 + j * 13.1, row(i, j)); n = put(out, n, ax, ay, cx, cy, i * 11.7 + j * 5.3, col(i, j));
          if (dg === 1) n = put(out, n, ax, ay, Bn[q + 2], Bn[q + 3], i * 3.1 + j * 17.9, cross(i, j));
          if (dg === 2) n = put(out, n, bx, by, cx, cy, i * 19.3 + j * 3.7, cross(i, j));
          if (hash(i, j, 76) < .4) { const u = .3 + .4 * hash(i, j, 78), ex = bx + (cx - bx) * u, ey = by + (cy - by) * u, v = .3 + .35 * hash(j, i, 79), fx = ex + (ax - ex) * v, fy = ey + (ay - ey) * v;
            out[n] = ex; out[n + 1] = ey; out[n + 2] = (ex + fx) / 2; out[n + 3] = (ey + fy) / 2; out[n + 4] = fx; out[n + 5] = fy; out[n + 6] = .04 + .07 * hash(i, j, 80); n += 7; }
        }
        const swap = A; A = Bn; Bn = swap;
      }
      return n;
    }
    const HERO = (() => { let best = null; for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) { const p = node(i, j), d = Math.hypot(p[0] + 820, p[1] - 420); if (!best || d < best[2]) best = [i, j, d]; } return best; })();
    const hairAt = (i, j) => (i === HERO[0] && j === HERO[1]) || (hash(i, j, 91) < .3 && Math.hypot(...node(i, j)) > 650);
    const poreAt = (i, j) => hash(i, j, 81) < .4 ? (() => { const u = .25 + .5 * hash(i, j, 82), v = .25 + .5 * hash(i, j, 83), a = node(i, j), b = node(i + 1, j), c = node(i, j + 1), d = node(i + 1, j + 1);
      return [a[0] * (1 - u) * (1 - v) + b[0] * u * (1 - v) + c[0] * (1 - u) * v + d[0] * u * v, a[1] * (1 - u) * (1 - v) + b[1] * u * (1 - v) + c[1] * (1 - u) * v + d[1] * u * v]; })() : null;
    // The pore and the furrow that are named: near the middle, where the zoom passes.
    const near = (f, at) => { let best = null; for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) { const p = f(i, j); if (!p) continue; const d = Math.hypot(p[0] - at[0], p[1] - at[1]); if (!best || d < best[1]) best = [p, d]; } return best[0]; };
    const PORE = near(poreAt, [420, -300]);
    const FURROW = near((i, j) => row(i, j) > .55 ? bent(node(i, j), node(i + 1, j), i * 7.3 + j * 13.1) : null, [-300, -500]);
    return { s, node, toLat, furrows, rows, hairAt, poreAt, HERO, PORE, FURROW };
  })();
  // The skin's color: a little lighter and darker, warmer and cooler, over millimeters, and a few faint freckles.
  function skinColor(x, y) {
    const n = vnoise(x / 2400, y / 2400, 1) * .6 + vnoise(x / 800, y / 800, 2) * .4 - .5, warm = vnoise(x / 6500, y / 6500, 3) - .5;
    let f = 0; const fi = Math.floor(x / 3000), fj = Math.floor(y / 3000);
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      const a = fi + di, b = fj + dj; if (hash(a, b, 9) > .2) continue;
      const cx = (a + hash(a, b, 10)) * 3000, cy = (b + hash(a, b, 11)) * 3000, r = 260 + 520 * hash(a, b, 12), d2 = ((x - cx) ** 2 + (y - cy) ** 2) / (r * r);
      if (d2 < 1) f += (1 - d2) ** 2 * (.45 + .55 * hash(a, b, 13));
    }
    const L = 1 + n * .09 - f * .09;
    return [(212 + warm * 6 - f * 6) * L, (163 - warm * 4 - f * 15) * L, (131 - warm * 3 - f * 17) * L];
  }
  // How a bit of skin facing `n` is lit, 1 where it faces straight out; and its sheen.
  const EL = .72, lit3 = () => { const L = light2(); return [L[0] * Math.cos(EL), L[1] * Math.cos(EL), Math.sin(EL)]; };
  const shadeOf = (n, L3) => (.42 + .58 * Math.max(0, n[0] * L3[0] + n[1] * L3[1] + n[2] * L3[2])) / (.42 + .58 * L3[2]);
  // Corneocytes: a jittered hexagonal tessellation (each corner shared by three flakes, so they
  // fit), each flake then a little larger than its share, so they overlap like shingles, laid in an
  // order of their own. A few near the middle are lifting off.
  const FLAKE = 36, FLAKE_ROW = FLAKE * .866, FLAKE_R = FLAKE / Math.sqrt(3), LIFT_R = 150;
  const flakeCorner = (x, y) => { const kx = Math.round(x * 4 / FLAKE_R), ky = Math.round(y * 4 / FLAKE_R); return [x + (hash(kx, ky, 211) - .5) * .72 * FLAKE_R, y + (hash(ky, kx, 212) - .5) * .72 * FLAKE_R]; };
  const FLAKES = new Map();
  function flakeAt(i, j) { const key = i * 65536 + j; let f = FLAKES.get(key); if (!f) { if (FLAKES.size > 4000) FLAKES.clear(); FLAKES.set(key, f = flakeOf(i, j)); } return f; }
  function flakeOf(i, j) {
    const x = i * FLAKE + (j & 1) * FLAKE / 2, y = j * FLAKE_ROW, cell = [];
    for (let k = 0; k < 6; k++) { const a = (30 + 60 * k) * Math.PI / 180; cell.push(flakeCorner(x + FLAKE_R * Math.cos(a), y + FLAKE_R * Math.sin(a))); }
    const cx = cell.reduce((t, p) => t + p[0], 0) / 6, cy = cell.reduce((t, p) => t + p[1], 0) / 6, grow = 2.2 + 1.6 * hash(i, j, 208);
    const out = cell.map(([px, py]) => { const l = Math.hypot(px - cx, py - cy) || 1; return [px + (px - cx) / l * grow, py + (py - cy) / l * grow]; }), pts = [];
    // Their edges are not quite straight.
    for (let k = 0; k < 6; k++) { const a = out[k], b = out[(k + 1) % 6], ex = b[0] - a[0], ey = b[1] - a[1], l = Math.hypot(ex, ey) || 1;
      pts.push(a); for (const u of [.33, .67]) { const o = (hash(Math.round((a[0] + b[0]) * 3), Math.round((a[1] + b[1]) * 3), u * 9) - .5) * .9; pts.push([a[0] + ex * u - ey / l * o, a[1] + ey * u + ex / l * o]); } }
    return { i, j, x: cx, y: cy, cell, pts, order: hash(i, j, 205), lifted: hash(i, j, 206) < .07 && cx * cx + cy * cy < LIFT_R * LIFT_R, tilt: hash(i, j, 207) - .5 };
  }
  function flakesIn(x0, y0, x1, y1) {
    const out = [], j0 = Math.floor((y0 - FLAKE) / FLAKE_ROW), j1 = Math.ceil((y1 + FLAKE) / FLAKE_ROW);
    for (let j = j0; j <= j1; j++) for (let i = Math.floor((x0 - FLAKE) / FLAKE) - 1, i1 = Math.ceil((x1 + FLAKE) / FLAKE); i <= i1; i++) out.push(flakeAt(i, j));
    return out.sort((a, b) => a.order - b.order);
  }
  // Grain on the flakes' faces, close in.
  let GRAIN = null;
  const grainOf = g => { if (!GRAIN) { const N = 128, c = canvasOf(N, N), x = c.getContext('2d'), im = x.createImageData(N, N), r = seeded(77); for (let k = 0; k < N * N; k++) { const v = 128 + (r() + r() - 1) * 70; im.data[k * 4] = im.data[k * 4 + 1] = im.data[k * 4 + 2] = v; im.data[k * 4 + 3] = 255; } x.putImageData(im, 0, 0); GRAIN = c; } return g.createPattern(GRAIN, 'repeat'); };
  // The skin's mean tone as it is drawn, from the frame's first sight of it down: every level of
  // tiles is brought to it (TONE_GAIN), so the picture neither darkens nor reddens as coarser tiles
  // give way to finer ones, and the surface arrives over the walker's hand as this plain tone
  // before its relief resolves (scale/dog-walker.js brings the hand's own tone to it by 6 cm:
  // redSizes.skinTone). Measured: the mean of the surface as this file draws it, alone, over a phone's
  // frame 2 cm across (206.7, 159.2, 128.5; within a level and a half of that from 2.4 cm to 1 cm).
  // The page's vignette comes after and darkens the hand and the skin alike.
  const SKIN_TONE = [207, 159, 128], TONE_INK = rgb(SKIN_TONE);
  // Coarse tiles blur the furrows wider than they are, which darkened and reddened them; by level.
  const TONE_GAIN = [null, [1.0135, 1.025, 1.0244], [1.0395, 1.0643, 1.0598], [1.012, 1.0208, 1.0196]], NO_GAIN = [1, 1, 1];
  // A tile is painted a little at a time, so that no frame waits for it (tileWork): `spent` says
  // when this frame's time for painting is up, and the painter stops where it is until the next.
  let DEADLINE = Infinity;
  const spent = () => performance.now() >= DEADLINE;
  // A tile of the surface, `size` µm square from (x0, y0), `texel` µm a pixel. The relief is a
  // height field (furrows as troughs of their depth, pores and follicles as pits, plateaus domed
  // at their edges), worked out on a coarse grid, lit, and laid under crisp lines where the grid
  // is too coarse for them.
  const SCRATCH = {};
  // Chrome only records what is drawn on a canvas and rasterizes it when the canvas is first used, so
  // tiles painted ahead would all be rasterized in the one frame that first lays them: drawing one
  // pixel of the tile onto itself makes it do that work now, in the painter's own time.
  const rasterNow = g => { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.drawImage(g.canvas, 0, 0, 1, 1, 0, 0, 1, 1); g.restore(); };
  // e^−x for x from 0 to 8, by table (4096 steps, blended): the troughs' profile is asked for a hundred thousand times a tile.
  const EXPN = (() => { const t = new Float64Array(4098); for (let n = 0; n < 4098; n++) t[n] = Math.exp(-n / 512); return t; })();
  const expn = x => { const u = x * 512, n = u | 0; return n >= 4096 ? Math.exp(-x) : EXPN[n] + (EXPN[n + 1] - EXPN[n]) * (u - n); };
  const CREASE = [.17, .25, .23], SHEEN = [255, 245, 235];
  function* paintRelief(g, x0, y0, size, texel, level = 9) {
    // The coarsest level is level 2 seen at half the size: the same grid spacing on the skin (so twice
    // the points across), and the same blur. With a tile 16 mm wide that is far too many troughs to go
    // to each from every point: they are laid down as lines and spread out all at once (below).
    const far = level <= 1, N = far ? 192 : 96, step = size / N, x1 = x0 + size, y1 = y0 + size, L = light2(), L3 = lit3(), H = unit([L3[0], L3[1], L3[2] + 1]);
    const blur = step * 1.35, domeOn = !far, reach = 3 * Math.hypot(45, blur) + 40;
    const q = [[x0 - reach, y0 - reach], [x1 + reach, y0 - reach], [x0 - reach, y1 + reach], [x1 + reach, y1 + reach]].map(p => RELIEF.toLat(...p));
    const i0 = Math.floor(Math.min(...q.map(p => p[0]))) - 1, i1 = Math.ceil(Math.max(...q.map(p => p[0]))), j0 = Math.floor(Math.min(...q.map(p => p[1]))) - 1, j1 = Math.ceil(Math.max(...q.map(p => p[1])));
    // The furrows [from, middle, to, depth 0 to 1], a few rows of the lattice at a time; then the
    // pores and follicles [x, y, width of the pit].
    const F = new Float64Array((i1 - i0 + 1) * (j1 - j0 + 1) * 28), rim = reach + 2.6 * RELIEF.s, within = [x0 - rim, y0 - rim, x1 + rim, y1 + rim]; let nf = 0;
    for (let i = i0; i <= i1; i += 4) { nf = RELIEF.rows(i, Math.min(i1, i + 3), j0, j1, F, nf, within); if (spent()) yield; }
    const pits = [];
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) { const p = RELIEF.poreAt(i, j); if (p) pits.push(p[0], p[1], 9); if (RELIEF.hairAt(i, j)) { const n = RELIEF.node(i, j); pits.push(n[0], n[1], 20); } }
      if (spent()) yield;
    }
    const M = N + 3, hgt = new Float32Array(M * M), crease = new Float32Array(M * M);
    if (far) {
      // Each trough's volume goes into the grid where it lies, and the grid is then blurred to the
      // troughs' width (less what laying it in the grid has spread it already): the same field as
      // summing every trough at every point, but for where two meet.
      const pad = 4, GW = M + 2 * pad, dens = new Float32Array(GW * GW), gx = x0 - (1 + pad) * step, gy = y0 - (1 + pad) * step, cell = 1 / (step * step);
      const drop = (x, y, v) => { const u = (x - gx) / step, w = (y - gy) / step, a = Math.floor(u), b = Math.floor(w); if (a < 0 || b < 0 || a >= GW - 1 || b >= GW - 1) return;
        const fu = u - a, fw = w - b, o = b * GW + a; dens[o] += v * (1 - fu) * (1 - fw); dens[o + 1] += v * fu * (1 - fw); dens[o + GW] += v * (1 - fu) * fw; dens[o + GW + 1] += v * fu * fw; };
      for (let n = 0; n < nf; n += 7) {
        const st = F[n + 6], w = 9 + 36 * st, we = Math.hypot(w, blur), lam = (6 + 52 * st) * Math.sqrt(w * we) * 1.7725 * cell;
        for (let half = 0; half < 2; half++) {
          const ax = F[n + 2 * half], ay = F[n + 2 * half + 1], ex = F[n + 2 * half + 2] - ax, ey = F[n + 2 * half + 3] - ay, len = Math.hypot(ex, ey), ns = Math.max(1, Math.ceil(len / (step * .5)));
          for (let s = 0; s < ns; s++) drop(ax + ex * (s + .5) / ns, ay + ey * (s + .5) / ns, lam * len / ns);
        }
        if (n % 3500 === 0 && spent()) yield;
      }
      for (let n = 0; n < pits.length; n += 3) { const w = pits[n + 2], we = Math.hypot(w, blur); drop(pits[n], pits[n + 1], (w === 9 ? 14 * 9 : 30 * 20) / we * Math.PI * we * we * cell); }
      const we = Math.sqrt(27 * 27 + blur * blur - step * step / 3), K = Math.ceil(2.3 * we / step), wt = []; let sum = 0;
      for (let n = -K; n <= K; n++) { const v = Math.exp(-((n * step / we) ** 2)); wt.push(v); sum += v; }
      const tmp = new Float32Array(GW * GW);
      for (let b = 0; b < GW; b++) { for (let a = K; a < GW - K; a++) { let v = 0; for (let n = -K; n <= K; n++) v += dens[b * GW + a + n] * wt[n + K]; tmp[b * GW + a] = v / sum; } if (b % 32 === 31 && spent()) yield; }
      for (let b = 0; b < M; b++) { for (let a = 0; a < M; a++) { let v = 0; for (let n = -K; n <= K; n++) v += tmp[(b + pad + n) * GW + a + pad] * wt[n + K]; const h = -80 * (1 - Math.exp(-v / sum / 80)); crease[b * M + a] = hgt[b * M + a] = h; } if (b % 32 === 31 && spent()) yield; }
    } else {
      // Troughs as segments, widened to the grid's spacing: [ax, ay, ex, ey, length², depth, width², strength]
      // and the box each reaches.
      const NS = 2 * nf / 7 + pits.length / 3, sa = new Float64Array(NS * 12); let ns = 0;
      const seg = (ax, ay, bx, by, D, we, st) => { const o = ns++ * 12, ex = bx - ax, ey = by - ay, r = Math.max(we * 2.7, domeOn && st > .1 ? 3.5 * (40 + 40 * st) : 0);
        sa[o] = ax; sa[o + 1] = ay; sa[o + 2] = ex; sa[o + 3] = ey; sa[o + 4] = ex * ex + ey * ey; sa[o + 5] = D; sa[o + 6] = we * we; sa[o + 7] = st;
        sa[o + 8] = Math.min(ax, bx) - r; sa[o + 9] = Math.max(ax, bx) + r; sa[o + 10] = Math.min(ay, by) - r; sa[o + 11] = Math.max(ay, by) + r; };
      for (let n = 0; n < nf; n += 7) { const st = F[n + 6], w = 9 + 36 * st, we = Math.hypot(w, blur), D = (6 + 52 * st) * Math.sqrt(w / we); seg(F[n], F[n + 1], F[n + 2], F[n + 3], D, we, st); seg(F[n + 2], F[n + 3], F[n + 4], F[n + 5], D, we, st); }
      for (let n = 0; n < pits.length; n += 3) { const w = pits[n + 2], we = Math.hypot(w, blur); seg(pits[n], pits[n + 1], pits[n], pits[n + 1], (w === 9 ? 14 * 9 : 30 * 20) / we, we, -1); }
      if (spent()) yield;
      // Buckets, so each point of the grid looks only at the troughs near it (counted, then filled, in the troughs' order).
      const NB = clamp(Math.round(size / 250), 8, 48), bw = (size + 2 * step) / NB, start = new Int32Array(NB * NB + 1), span = new Int16Array(NS * 4);
      for (let n = 0; n < NS; n++) {
        const o = n * 12, bx0 = Math.max(0, Math.floor((sa[o + 8] - x0 + step) / bw)), bx1 = Math.min(NB - 1, Math.floor((sa[o + 9] - x0 + step) / bw)), by0 = Math.max(0, Math.floor((sa[o + 10] - y0 + step) / bw)), by1 = Math.min(NB - 1, Math.floor((sa[o + 11] - y0 + step) / bw));
        span[n * 4] = bx0; span[n * 4 + 1] = bx1; span[n * 4 + 2] = by0; span[n * 4 + 3] = by1;
        for (let by = by0; by <= by1; by++) for (let bx = bx0; bx <= bx1; bx++) start[by * NB + bx + 1]++;
      }
      for (let n = 0; n < NB * NB; n++) start[n + 1] += start[n];
      const items = new Int32Array(start[NB * NB]), fill = start.slice(0, NB * NB);
      for (let n = 0; n < NS; n++) for (let by = span[n * 4 + 2]; by <= span[n * 4 + 3]; by++) for (let bx = span[n * 4]; bx <= span[n * 4 + 1]; bx++) items[fill[by * NB + bx]++] = n;
      if (spent()) yield;
      for (let b = 0; b < M; b++) {
        const y = y0 + (b - 1) * step, row = clamp(Math.floor((y - y0 + step) / bw), 0, NB - 1) * NB;
        for (let a = 0; a < M; a++) {
          const x = x0 + (a - 1) * step, bk = row + clamp(Math.floor((x - x0 + step) / bw), 0, NB - 1);
          let h = 0, near = 0;
          for (let n = start[bk], end = start[bk + 1]; n < end; n++) {
            const o = items[n] * 12;
            if (x < sa[o + 8] || x > sa[o + 9] || y < sa[o + 10] || y > sa[o + 11]) continue;      // out of its reach: nothing to add
            const ax = sa[o], ay = sa[o + 1], ex = sa[o + 2], ey = sa[o + 3], l2 = sa[o + 4], w2 = sa[o + 6], st = sa[o + 7];
            let t = l2 > 0 ? ((x - ax) * ex + (y - ay) * ey) / l2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
            const dx = x - ax - ex * t, dy = y - ay - ey * t, d2 = dx * dx + dy * dy;
            if (d2 < w2 * 6.8) h -= sa[o + 5] * expn(d2 / w2);
            if (domeOn && st > .1) { const lam = 40 + 40 * st, reach = 3.5 * lam; if (d2 < reach * reach) { const d = Math.sqrt(d2), v = d / reach; near += expn(d / lam) * (.3 + st) * (1 - v * v * (3 - 2 * v)); } }
          }
          h = -80 * (1 - Math.exp(h / 80));
          crease[b * M + a] = h;
          hgt[b * M + a] = h - 10 * (1 - Math.exp(-near * 1.6));
        }
        if (spent()) yield;
      }
    }
    // The color changes slowly: worked out on a coarse grid and blended between.
    const CG = far ? 16 : 8, col = new Float32Array((CG + 1) * (CG + 1) * 3);
    for (let b = 0; b <= CG; b++) for (let a = 0; a <= CG; a++) { const c = skinColor(x0 + a * size / CG, y0 + b * size / CG), o = (b * (CG + 1) + a) * 3; col[o] = c[0]; col[o + 1] = c[1]; col[o + 2] = c[2]; }
    if (spent()) yield;
    const scratch = SCRATCH[N] ??= { c: canvasOf(N + 1, N + 1), im: null };
    const sc = scratch.c.getContext('2d'), im = scratch.im ??= sc.createImageData(N + 1, N + 1), dd = im.data, i2s = 1 / (2 * step), amb = .55, dif = .45, norm = 1 / (amb + dif * L3[2]), gain = TONE_GAIN[level] || NO_GAIN;
    for (let b = 0; b <= N; b++) {
      const fy = b / N * CG, cy = Math.min(CG - 1, Math.floor(fy)), ty = fy - cy;
      for (let a = 0; a <= N; a++) {
        const k = (b + 1) * M + a + 1, gx = (hgt[k + 1] - hgt[k - 1]) * i2s, gy = (hgt[k + M] - hgt[k - M]) * i2s, inv = 1 / Math.sqrt(gx * gx + gy * gy + 1), nx = -gx * inv, ny = -gy * inv, nz = inv;
        const ld = nx * L3[0] + ny * L3[1] + nz * L3[2], sh = (amb + dif * (ld > 0 ? ld : 0)) * norm, hd = nx * H[0] + ny * H[1] + nz * H[2], sp = hd > 0 ? .09 * hd ** 28 : 0;
        let f = -crease[k] / 38; f = f > 1 ? 1 : f;
        const fx = a / N * CG, cx = Math.min(CG - 1, Math.floor(fx)), tx = fx - cx, o0 = (cy * (CG + 1) + cx) * 3, o1 = o0 + (CG + 1) * 3, o = (b * (N + 1) + a) * 4;
        for (let ch = 0; ch < 3; ch++) {
          const c = (col[o0 + ch] * (1 - tx) + col[o0 + 3 + ch] * tx) * (1 - ty) + (col[o1 + ch] * (1 - tx) + col[o1 + 3 + ch] * tx) * ty;
          dd[o + ch] = (c * sh * (1 - CREASE[ch] * f) + SHEEN[ch] * sp) * gain[ch];
        }
        dd[o + 3] = 255;
      }
      if (b % 8 === 7 && spent()) yield;
    }
    sc.putImageData(im, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(scratch.c, .5, .5, N, N, x0, y0, size, size);
    g.lineCap = 'round'; g.lineJoin = 'round'; rasterNow(g);
    if (spent()) yield;
    // Corneocytes, once they are a few pixels across.
    const fp = FLAKE / texel;
    if (fp > 2.5) {
      const fl = [], fj0 = Math.floor((y0 - FLAKE) / FLAKE_ROW), fj1 = Math.ceil((y1 + FLAKE) / FLAKE_ROW), edgeA = ease((fp - 2.5) / 10), full = ease((fp - 12) / 24);
      for (let j = fj0; j <= fj1; j++) for (let i = Math.floor((x0 - FLAKE) / FLAKE) - 1, i1 = Math.ceil((x1 + FLAKE) / FLAKE); i <= i1; i++) { fl.push(flakeAt(i, j)); if (fl.length % 8 === 0 && spent()) yield; }
      fl.sort((a, b) => a.order - b.order);
      if (full < 1) {
        // Their outlines: each flake owns three of its six sides.
        const p = new Path2D(); for (const f of fl) { p.moveTo(f.cell[5][0], f.cell[5][1]); for (let k = 0; k < 3; k++) p.lineTo(f.cell[k][0], f.cell[k][1]); }
        g.lineWidth = Math.max(.5, texel * .7);
        g.strokeStyle = `rgba(105,58,40,${(.17 * edgeA * (1 - full)).toFixed(3)})`; g.stroke(p);
        g.save(); g.translate(L[0] * texel * .8, L[1] * texel * .8); g.strokeStyle = `rgba(255,238,224,${(.07 * edgeA * (1 - full)).toFixed(3)})`; g.stroke(p); g.restore(); rasterNow(g);
        if (spent()) yield;
      }
      if (full > 0) {
        const lit = new Path2D(), dark = new Path2D(), cast = new Path2D();
        for (const f of fl) {
          if (f.lifted && fp > 16) continue;
          const n = f.pts.length;
          for (let k = 0; k < n; k++) {
            const a = f.pts[k], b = f.pts[(k + 1) % n], nx = b[1] - a[1], ny = a[0] - b[0], l = Math.hypot(nx, ny) || 1, out = nx * ((a[0] + b[0]) / 2 - f.x) + ny * ((a[1] + b[1]) / 2 - f.y) > 0 ? 1 : -1;
            if ((nx * L[0] + ny * L[1]) * out > 0) { lit.moveTo(a[0], a[1]); lit.lineTo(b[0], b[1]); }
            else { dark.moveTo(a[0], a[1]); dark.lineTo(b[0], b[1]); const ox = nx / l * out * 1.1, oy = ny / l * out * 1.1; cast.moveTo(a[0] + ox, a[1] + oy); cast.lineTo(b[0] + ox, b[1] + oy); }
          }
        }
        if (spent()) yield;
        g.lineWidth = 3.6; g.strokeStyle = `rgba(70,30,18,${(.05 * full).toFixed(3)})`; g.stroke(cast);
        g.lineWidth = 1.5; g.strokeStyle = `rgba(70,30,18,${(.08 * full).toFixed(3)})`; g.stroke(cast); rasterNow(g);
        if (spent()) yield;
        // Each flake tilted and cupped a little its own way: lighter toward the light at its raised
        // rim, darker away from it, over whatever lies under it.
        // (A few at a time, fewer the larger they are on the tile.)
        let done = 0; const few = Math.max(1, Math.round(6000 / (fp * fp))); g.globalCompositeOperation = 'soft-light';
        for (const f of fl) {
          if (f.lifted && fp > 16) continue;
          const v = 128 + f.tilt * 36, r = FLAKE * .55, gr = g.createLinearGradient(f.x + L[0] * r, f.y + L[1] * r, f.x - L[0] * r, f.y - L[1] * r);
          gr.addColorStop(0, `rgb(${Math.round(v + 22)},${Math.round(v + 22)},${Math.round(v + 22)})`); gr.addColorStop(.35, `rgb(${Math.round(v)},${Math.round(v)},${Math.round(v)})`); gr.addColorStop(1, `rgb(${Math.round(v - 20)},${Math.round(v - 20)},${Math.round(v - 20)})`);
          g.globalAlpha = full * .7; g.fillStyle = gr; g.beginPath(); for (let k = 0; k < f.pts.length; k++) k ? g.lineTo(f.pts[k][0], f.pts[k][1]) : g.moveTo(f.pts[k][0], f.pts[k][1]); g.closePath(); g.fill();
          if (++done % few === 0) { rasterNow(g); g.globalCompositeOperation = 'soft-light'; if (spent()) yield; }
        }
        if (fp > 50) { const pat = grainOf(g); pat.setTransform?.(new DOMMatrix().scale(.35)); g.globalAlpha = .55 * ease((fp - 50) / 60); g.fillStyle = pat; g.fillRect(x0, y0, size, size); }
        g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
        g.lineWidth = Math.max(.3, texel * .8); g.strokeStyle = `rgba(100,52,34,${(.26 * full).toFixed(3)})`; g.stroke(dark);
        g.lineWidth = Math.max(.38, texel * .9); g.strokeStyle = `rgba(255,243,232,${(.22 * full).toFixed(3)})`; g.stroke(lit); rasterNow(g);
        if (spent()) yield;
      }
    }
    // Where the grid is too coarse for a furrow, its floor is drawn as a line.
    const bands = Array.from({ length: 6 }, () => new Path2D()), used = new Set();
    for (let n = 0; n < nf; n += 7) {
      const st = F[n + 6], w = 9 + 36 * st; if (w > step * .9) continue;
      const k = Math.min(5, Math.floor(st * 6)); bands[k].moveTo(F[n], F[n + 1]); bands[k].lineTo(F[n + 2], F[n + 3]); bands[k].moveTo(F[n + 2], F[n + 3]); bands[k].lineTo(F[n + 4], F[n + 5]); used.add(k);
    }
    for (const k of used) { const st = (k + .5) / 6, w = 9 + 36 * st; g.lineWidth = Math.max(texel * .8, w * .55); g.strokeStyle = `rgba(96,48,32,${((.04 + .16 * st) * Math.min(1, w * .55 / texel) * (1 - ease((w / step - .3) / .6))).toFixed(3)})`; g.stroke(bands[k]); rasterNow(g); if (spent()) yield; }
    // The openings of pores and follicles, when they are big enough to see into.
    for (let n = 0; n < pits.length; n += 3) {
      const cx = pits[n], cy = pits[n + 1], r = pits[n + 2] === 9 ? 4.5 : 11;
      if (r > texel * .6 && cx > x0 - 30 && cx < x1 + 30 && cy > y0 - 30 && cy < y1 + 30) {
        const gr = g.createRadialGradient(cx + L[0] * r * .3, cy + L[1] * r * .3, 0, cx, cy, r * 1.6);
        gr.addColorStop(0, 'rgba(48,18,12,.75)'); gr.addColorStop(.55, 'rgba(70,30,20,.4)'); gr.addColorStop(1, 'rgba(90,45,30,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, r * 1.6, 0, TAU); g.fill();
      }
    }
    rasterNow(g);
  }
  // ── the tiles ──
  // Level L is 2^L tiles across 32.8 mm, each 256 pixels with a gutter; level 1 is the coarsest.
  // They are painted ahead of need, a couple of milliseconds a frame (tileWork), nearest the middle
  // first: the four coarsest round the point the zoom goes to as soon as the frame is in the
  // street, then each level before the frame is narrow enough to want it. A tile not painted in
  // time never pops in: a coarser one stands in for it, and it is blended in over a few frames.
  const TILE = 256, GUT = 3, T0 = 32768, TILES = new Map(), POOL = [];
  let tileFrame = 0, JOB = null, WANT = [], MISSING = [], lacking = 0, FADING = false, FADE_STEP = .1, tileClock = 0;
  // Device pixels to a CSS pixel on the frame's canvas: the page's cap until the first frame drawn says.
  let DEVPX = Math.min(1.65, (typeof devicePixelRatio === 'number' && devicePixelRatio) || 1);
  const TILE_STATS = { painted: 0, turns: 0, long: 0, worst: 0, bare: 0 };
  const tileKey = (L, i, j) => L * 1e8 + (i + 5000) * 1e4 + (j + 5000), LEAD = 1;
  // Four world-aligned tiles at each of these scales share one decoded image.
  // A fast or cold approach therefore already has the skin's own furrows and
  // corneocyte boundaries under the live tiles, including at the frame edges.
  const RELIEF_LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9], bakedTiles = new Map();
  const reliefImage = PAINT ? document.getElementById('skin-relief') : null;
  const tileAt = key => TILES.get(key) ?? bakedTiles.get(key);
  function prepareRelief() {
    if (!reliefImage?.complete || bakedTiles.size) return;
    const stride = TILE + 2 * GUT;
    if (reliefImage.naturalWidth !== 2 * stride || reliefImage.naturalHeight !== 2 * stride * RELIEF_LEVELS.length) return;
    for (const [row, L] of RELIEF_LEVELS.entries()) {
      for (let j = -1; j <= 0; j++) for (let i = -1; i <= 0; i++) {
        bakedTiles.set(tileKey(L, i, j), { c:reliefImage, sx:(i + 1) * stride, sy:(2 * row + j + 1) * stride,
          fade:0, used:0, seen:-1, planned:0 });
      }
    }
  }
  // Safari counts every canvas against a small memory budget and frees one only when it is
  // resized: no more tiles than this are kept, a few spare canvases are reused, the rest emptied at once.
  const tileCap = () => innerWidth < 700 ? 64 : 150;
  // Room for one more: the tile longest undrawn goes, of those not planned for in the last second or
  // so (so a zoom that wavers does not paint the same tiles over and over); a tile the frame lacks
  // now (`urgent`) may also take the place of one only planned for, never of one being drawn.
  function makeRoom(urgent) {
    if (TILES.size < tileCap()) return true;
    let old = null, least = Infinity;
    for (const t of TILES.values()) { if (t.pin || t.used >= tileFrame - 2) continue; const planned = t.planned >= tileFrame - 50; if (planned && !urgent) continue;
      const score = t.used + (planned ? 1e9 : 0); if (score < least) { least = score; old = t; } }
    if (!old) return false;
    TILES.delete(tileKey(old.L, old.i, old.j)); if (POOL.length < 6) POOL.push(old.c); else old.c.width = old.c.height = 0;
    return true;
  }
  function startTile(L, i, j) {
    const T = T0 / 2 ** L, sc = TILE / T, c = POOL.pop() || canvasOf(TILE + 2 * GUT, TILE + 2 * GUT), g = c.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = TONE_INK; g.fillRect(0, 0, c.width, c.height);
    g.setTransform(sc, 0, 0, sc, GUT - i * T * sc, GUT - j * T * sc);
    return { L, i, j, T, c, gen: paintRelief(g, i * T - GUT / sc, j * T - GUT / sc, T + 2 * GUT / sc, 1 / sc, L) };
  }
  // Paint for up to `ms`: the tile under way, then the most wanted of those not yet painted.
  function tileWork(ms) {
    const t0 = performance.now(); DEADLINE = t0 + ms; let stalled = false;
    for (let turn = 0; turn < 500; turn++) {
      if (!JOB) {
        let next = null, at = 0; for (; at < WANT.length; at++) { const w = WANT[at]; if (!tileAt(tileKey(w[0], w[1], w[2]))) { next = w; break; } }
        if (!next) break;
        if (!makeRoom(at < lacking)) { stalled = true; break; }
        JOB = startTile(next[0], next[1], next[2]);
      }
      if (JOB.gen.next().done) {
        const { L, i, j, T, c } = JOB; JOB = null; TILE_STATS.painted++;
        // The four coarsest round the middle are kept: they stand in wherever nothing finer is ready.
        TILES.set(tileKey(L, i, j), { c, L, i, j, T, fade: 0, used: tileFrame, planned: tileFrame, seen: 0, pin: L === 1 && i >= -1 && i <= 0 && j >= -1 && j <= 0 });
      }
      if (spent()) break;
    }
    DEADLINE = Infinity;
    lastTurn = performance.now(); const took = lastTurn - t0; TILE_STATS.turns++; if (took > 8) TILE_STATS.long++; if (took > TILE_STATS.worst) TILE_STATS.worst = took;
    return stalled;
  }
  // Whether a square of the plane mapped by M (from (x, y), T wide) shows at all in the part of the
  // screen within (hw, hh) of (sx, sy): the plane is turned in the frame, so many squares of the box
  // that holds the frame's corners lie outside the frame.
  function squareShows(M, x, y, T, sx, sy, hw, hh) {
    let l = 0, r = 0, u = 0, d = 0;
    for (let c = 0; c < 4; c++) { const px = c & 1 ? x + T : x, py = c & 2 ? y + T : y, qx = M[0] * px + M[2] * py + M[4] - sx, qy = M[1] * px + M[3] * py + M[5] - sy; if (qx < -hw) l++; if (qx > hw) r++; if (qy < -hh) u++; if (qy > hh) d++; }
    return l < 4 && r < 4 && u < 4 && d < 4;
  }
  // The tiles of level L over a box of the plane that will show in the part of the screen `seen`
  // [x, y, half width, half height], nearest (cx, cy) first: those painted are kept, the others asked for.
  function askFor(L, x0, y0, x1, y1, cx, cy, M, seen, R) {
    const T = T0 / 2 ** L, a0 = Math.floor(x0 / T), a1 = Math.floor(x1 / T), b0 = Math.floor(y0 / T), b1 = Math.floor(y1 / T), ask = [];
    if (!((a1 - a0 + 1) * (b1 - b0 + 1) <= 144)) return;
    for (let i = a0; i <= a1; i++) for (let j = b0; j <= b1; j++) {
      const d = Math.hypot((i + .5) * T - cx, (j + .5) * T - cy);
      if (seen ? !squareShows(M, i * T, j * T, T, seen[0], seen[1], seen[2], seen[3]) : d > R + T * .71) continue;
      const t = tileAt(tileKey(L, i, j)); if (t) t.planned = tileFrame; else ask.push([L, i, j, d]);
    }
    ask.sort((a, b) => a[3] - b[3]); for (const a of ask) WANT.push(a);
  }
  // What to paint next, for a frame S meters across showing `kd` device pixels to the micrometer:
  // what the last frame drawn lacked, the four coarsest tiles round the middle, then this level
  // and, as the frame narrows, the finer ones over what it will show of them when it wants them
  // (none finer than the last the surface is sharp at); as it widens, the coarser one over twice
  // what it shows now. Showing, the frame reaches (hx, hy) µm on the plane either side of (cx, cy)
  // and M maps the plane to it; still on its way, it is taken to come to the plane's origin
  // facing it, turned any way, reaching `half` µm to its corners.
  let wasS = 0, widening = 0, outward = false;
  function planTiles(S, kd, cx, cy, hx, hy, half, cover, M, w, h, showing) {
    WANT.length = 0;
    for (const w of MISSING) WANT.push(w);
    lacking = WANT.length;
    // (Which way: the last few frames' change of width, so a pause does not turn the plan round.)
    if (wasS) widening = clamp(widening * .9 + Math.log(S / wasS) * 4, -1, 1); wasS = S;
    outward = widening > (outward ? 0 : .12);
    const x = Math.log2(T0 * kd / TILE) + LEAD, now = clamp(Math.ceil(x - .45), 1, 16), last = Math.max(now, Math.ceil(x + Math.log2(Math.max(1, S / 2.7e-4)) - .45));
    askFor(1, -1, -1, 1, 1, 0, 0);
    const out = showing && outward && now > 1;
    for (let L = now; L <= Math.min(16, last, now + (out ? 0 : showing ? 2 : 1)); L++) {
      // Level L serves frames from 2^(x − L + .55) times this one's width down to half that; the
      // patch the surface arrives in (patchAt) is smaller than the frame at first.
      const widest = Math.min(1, 2 ** (x - L + .55)); let nx = 0, ny = 0, nr = 0;
      for (let n = 0; n <= 4; n++) { const f = widest * 2 ** (-n / 4), p = patchAt(S * f, cover), r = p ? p.r2 : Infinity; nx = Math.max(nx, Math.min(hx * f, r)); ny = Math.max(ny, Math.min(hy * f, r)); nr = Math.max(nr, Math.min(half * f, r)); }
      if (showing) askFor(L, cx - nx, cy - ny, cx + nx, cy + ny, cx, cy, M, [w / 2, h / 2, (w / 2 + 8) * widest, (h / 2 + 8) * widest]);
      else askFor(L, -nr, -nr, nr, nr, 0, 0, null, null, nr);
    }
    if (out) { const p = patchAt(S * 2, cover), r = p ? p.r2 : Infinity, nx = Math.min(hx * 2, r), ny = Math.min(hy * 2, r); askFor(now - 1, cx - nx, cy - ny, cx + nx, cy + ny, cx, cy, M, [w / 2, h / 2, w + 16, h + 16]); }
  }
  // Once a frame, before the surface is drawn or while the frame is still on its way to it. kd: device
  // pixels to the micrometer as the surface is drawn (fewer when it is drawn small, out of focus).
  function tilesFrame(S, kd, sight, box, cover, showing, M, w, h, k) {
    prepareRelief();
    const t = performance.now(), dt = clamp(t - tileClock, 4, 100); tileClock = t; tileFrame++;
    FADE_STEP = Math.min(.25, dt / 220);
    planTiles(S, kd, sight.x, sight.y, (box[2] - box[0]) / 2, (box[3] - box[1]) / 2, .53 * Math.hypot(w, h) / k, cover, M, w, h, showing);
    MISSING.length = 0;
    // About a seventh of the frame's time, and less while the skin is still far off.
    PACE = showing || S < .5 ? 1 : .6;
    const stalled = tileWork(clamp(dt * .15, 1.2, 2.5) * PACE);
    FADING = !!JOB || (!stalled && WANT.some(w => !tileAt(tileKey(w[0], w[1], w[2]))));
    if (FADING && !pump) pump = setTimeout(pumpTiles, 16);
  }
  // Where frames are slow (an old phone, a busy street), a turn each frame would paint next to
  // nothing: between frames too, then, the same couple of milliseconds, never within 12 ms of the last.
  let pump = 0, PACE = 1, lastTurn = 0;
  function pumpTiles() {
    pump = 0; const t = performance.now();
    if (t - tileClock > 400) return;                                    // the zoom has left: nothing more is wanted
    const stalled = t - lastTurn >= 12 ? tileWork(2.5 * PACE) : false;
    if (!stalled && (JOB || WANT.some(w => !tileAt(tileKey(w[0], w[1], w[2]))))) pump = setTimeout(pumpTiles, 16);
  }
  const smooth = u => { u = u < 0 ? 0 : u > 1 ? 1 : u; return u * u * (3 - 2 * u); };
  // Lay the tiles that cover `box` on the plane mapped by M onto ctx, at `alpha`. patch: the round
  // part of the plane it has reached ({ r1, r2 } µm from the plane's origin: whole within r1,
  // nothing past r2), or null for all of it. On the frame's own canvas (`main`) the skin is put
  // under a hole cut in what is drawn already, so that no layer the size of the frame is needed
  // for it to come in softly.
  function surfaceMask(ctx, patch, alpha, x, y, w, h) {
    if (patch) { const gr = ctx.createRadialGradient(0, 0, patch.r1, 0, 0, patch.r2); for (let n = 0; n <= 8; n++) gr.addColorStop(n / 8, `rgba(0,0,0,${(alpha * (1 - smooth(n / 8))).toFixed(4)})`); ctx.fillStyle = gr; ctx.globalAlpha = 1; }
    else { ctx.fillStyle = '#000'; ctx.globalAlpha = alpha; }
    ctx.fillRect(x, y, w, h);
  }
  const OPS = [], CHILD_BACKING = new Map();
  function drawSurface(ctx, M, box, sight, w, h, alpha, patch = null, main = false, cut = false, surfaceLayer = null, density = DEVPX) {
    if (!PAINT) return;
    const m = ctx.getTransform(), dev = Math.hypot(m.a, m.b) || 1, k = Math.max(Math.hypot(M[0], M[1]), Math.hypot(M[2], M[3]));
    if (main) DEVPX = dev;
    let [x0, y0, x1, y1] = box;
    if (patch) { x0 = Math.max(x0, -patch.r2); y0 = Math.max(y0, -patch.r2); x1 = Math.min(x1, patch.r2); y1 = Math.min(y1, patch.r2); }
    if (x0 >= x1 || y0 >= y1) return;
    // Seen far turned, the frame reaches further over the plane than tiles are laid (`box` stops at a
    // distance from the middle): past them it is the skin's plain tone, to the frame's last corner.
    const far = !patch && cut, f0 = far ? -1e8 : x0, f1 = far ? -1e8 : y0, fw = far ? 2e8 : x1 - x0, fh = far ? 2e8 : y1 - y0;
    const under = main && (patch || alpha < .995);
    // With a separately composited background, destination-over cannot fill the
    // transparent main canvas. Build the exact same tile stack in the caller-owned
    // layer, mask it there, then source-over it: (1-mask)*old + mask*skin.
    if (under && surfaceLayer) {
      surfaceLayer.paint(ctx, layer => {
        drawSurface(layer, M, box, sight, w, h, alpha, patch, true, cut, null, density);
        layer.save();
        try {
          layer.transform(M[0], M[1], M[2], M[3], M[4], M[5]);
          layer.globalCompositeOperation = 'destination-in';
          surfaceMask(layer, patch, alpha, f0, f1, fw, fh);
        } finally { layer.restore(); }
        ctx.save();
        try { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.drawImage(layer.canvas, 0, 0); }
        finally { ctx.restore(); }
      });
      return;
    }
    const fine = Math.log2(T0 * k * density / TILE) - .45 + LEAD; let L = clamp(Math.ceil(fine), 1, 16);
    const span = L => { const T = T0 / 2 ** L; return [Math.floor(x0 / T), Math.floor(y0 / T), Math.floor(x1 / T), Math.floor(y1 / T)]; };
    while (L > 1) { const s = span(L); if ((s[2] - s[0] + 1) * (s[3] - s[1] + 1) <= 90) break; L--; }
    // Blend adjacent levels throughout a full doubling of magnification in either direction.
    const coming = L === Math.ceil(fine) ? smooth((fine - (L - 1)) / LEAD) : 1;
    ctx.save(); ctx.transform(M[0], M[1], M[2], M[3], M[4], M[5]); ctx.imageSmoothingEnabled = true;
    const T = T0 / 2 ** L, [a0, b0, a1, b1] = span(L), cx = sight.x, cy = sight.y;
    // What to draw in each square of this level: its own tile, and under it while that blends in,
    // or in its place, the nearest coarser one painted; failing that (the frame widening faster
    // than the coarser level is painted), the four finer ones the last frames showed there.
    OPS.length = 0; let bare = false, moving = false;
    // Remember only the last frame's backing choices, so reversing a gesture while
    // a coarse tile arrives cannot discard the children still showing beneath it.
    for (const [key, frame] of CHILD_BACKING) if (frame < tileFrame - 1) CHILD_BACKING.delete(key);
    const put = (t, sx, sy, sw, x, y, w, a, rank) => { t.used = tileFrame; OPS.push(t, sx, sy, sw, x, y, w, a, rank); };
    const fading = t => { if (t.seen !== tileFrame) { t.fade = Math.min(1, t.fade + FADE_STEP); t.seen = tileFrame; } if (t.fade < 1) moving = true; return t.fade; };
    const childrenAt = (i, j) => {
      const children = [];
      for (let c = 0; c < 4; c++) { const q = tileAt(tileKey(L + 1, 2 * i + (c & 1), 2 * j + (c >> 1))); if (!q || q.fade < 1) return null; children.push(q); }
      return children;
    };
    const putChildren = (children, i, j, rank) => { for (let c = 0; c < 4; c++) put(children[c], 0, 0, TILE, (2 * i + (c & 1)) * T / 2, (2 * j + (c >> 1)) * T / 2, T / 2, 1, rank); };
    // Fade a whole front-to-back stack over its previous picture. Scaling each
    // layer's alpha alone would compound the fades and expose a distant ancestor.
    const fadeStack = (from, fade) => {
      let remaining = 1, fadedRemaining = 1;
      for (let o = from; o < OPS.length; o += 9) {
        const weight = remaining * OPS[o + 7], visible = fade * weight;
        OPS[o + 7] = fadedRemaining > 0 ? Math.min(1, Math.max(0, visible / fadedRemaining)) : 0;
        remaining = Math.max(0, remaining - weight); fadedRemaining = Math.max(0, fadedRemaining - visible);
      }
    };
    for (let i = a0; i <= a1; i++) for (let j = b0; j <= b1; j++) {
      if (!squareShows(M, i * T, j * T, T, w / 2, h / 2, w / 2 + 8, h / 2 + 8)) continue;
      const key = tileKey(L, i, j), t = tileAt(key), f = t ? fading(t) : 0;
      const children = f < 1 && (outward || CHILD_BACKING.get(key) === tileFrame - 1) ? childrenAt(i, j) : null, first = OPS.length;
      let rank = 0, covered = false, parentAlpha = null;
      if (t) {
        const from = children ? 1 : f, parent = coming < 1 && L > 1 ? tileAt(tileKey(L - 1, i >> 1, j >> 1)) : null;
        const pf = parent ? fading(parent) : 0, goal = Math.min(from, coming);
        // A newly painted parent must arrive by its fade, not by its mere presence.
        // Normalize its alpha beneath the fine tile so no third, coarser level flashes in.
        const a = parent ? (pf >= 1 ? goal : from - (from - goal) * pf) : from;
        if (parent) parentAlpha = pf >= 1 || (from === 1 && pf > 0) ? 1 : a < 1 ? Math.min(1, Math.max(0, pf * (1 - goal) / (1 - a))) : 0;
        put(t, 0, 0, TILE, i * T, j * T, T, a, rank++); covered = a >= 1;
      }
      else MISSING.push([L, i, j, Math.hypot((i + .5) * T - cx, (j + .5) * T - cy)]);
      for (let up = 1; (!children || t) && !covered && L - up >= 1 && rank < 3; up++) {
        const A = tileAt(tileKey(L - up, i >> up, j >> up)); if (!A) continue;
        const n = 2 ** up, sw = TILE / n, a = up === 1 && parentAlpha !== null ? parentAlpha : fading(A); put(A, (i - (i >> up) * n) * sw, (j - (j >> up) * n) * sw, sw, i * T, j * T, T, a, rank++); covered = a >= 1;
      }
      if (children) { fadeStack(first, f); putChildren(children, i, j, rank); CHILD_BACKING.set(key, tileFrame); covered = true; }
      else if (!covered && !t) { const fallback = childrenAt(i, j); if (fallback) { putChildren(fallback, i, j, rank); CHILD_BACKING.set(key, tileFrame); covered = true; } }
      if (!covered) { bare = true; TILE_STATS.bare++; }
    }
    if (MISSING.length > 1) MISSING.sort((a, b) => a[3] - b[3]);
    const blit = (o, a) => { const t = OPS[o], sx = OPS[o + 1], sy = OPS[o + 2], sw = OPS[o + 3], x = OPS[o + 4], y = OPS[o + 5], w = OPS[o + 6], e = sw / TILE * .8;
      ctx.globalAlpha = a; ctx.drawImage(t.c, (t.sx || 0) + GUT + sx - e, (t.sy || 0) + GUT + sy - e, sw + 2 * e, sw + 2 * e, x - w * e / sw, y - w * e / sw, w + 2 * w * e / sw, w + 2 * w * e / sw); };
    if (under) {
      // Under the softly masked patch, lay the finest available tiles first,
      // then fill any missing area with the hand's base tone.
      ctx.globalCompositeOperation = 'destination-out';
      surfaceMask(ctx, patch, alpha, f0, f1, fw, fh);
      ctx.globalCompositeOperation = 'destination-over'; ctx.fillStyle = TONE_INK;
      for (let rank = 0; rank <= 3; rank++) for (let o = 0; o < OPS.length; o += 9) if (OPS[o + 8] === rank) blit(o, OPS[o + 7]);
      ctx.globalAlpha = 1; ctx.fillRect(f0, f1, fw, fh);
    } else {
      if (bare || far) { ctx.globalAlpha = 1; ctx.fillStyle = TONE_INK; ctx.fillRect(f0, f1, fw, fh); }
      for (let rank = 3; rank >= 0; rank--) for (let o = 0; o < OPS.length; o += 9) if (OPS[o + 8] === rank) blit(o, OPS[o + 7]);
    }
    ctx.restore();
    if (moving) FADING = true;
  }
  // Tiles being painted or blended in keep the frame drawing (while the zoom is anywhere near them).
  const busy = () => FADING && performance.now() - tileClock < 500;

  // Fine (vellus) hairs, from the follicles at the crossings of the primary lines. They rise at a
  // low angle and arch over; each casts a soft shadow.
  function hairOf(i, j) {
    const p = RELIEF.node(i, j), hero = i === RELIEF.HERO[0] && j === RELIEF.HERO[1];
    const a = 2.5 + (hash(i, j, 92) - .5) * .8, len = hero ? 2100 : 900 + 1400 * hash(i, j, 93), w = hero ? 26 : 16 + 13 * hash(i, j, 94), rise = .36 + .22 * hash(i, j, 95), bend = (hash(i, j, 96) - .5) * .5;
    const pts = []; for (let k = 0; k <= 9; k++) { const t = k / 9, along = len * t, side = len * bend * Math.sin(Math.PI * t) * .3, z = -12 + len * t * Math.tan(rise) * (1 - .62 * t);
      pts.push([p[0] + Math.cos(a) * along - Math.sin(a) * side, p[1] + Math.sin(a) * along + Math.cos(a) * side, z]); }
    return { pts, w, hero };
  }
  // Each hair's shape is worked out once and kept, by blocks of the lattice: ten points [x, y, z]
  // and its width, 31 numbers a hair.
  const HAIR_REC = 31, HAIR_BLOCK = 8, HAIR_BLOCKS = new Map();
  // (No more than a few new blocks a frame: the first frame that shows hairs has some two hundred
  // blocks of them in it, which made it the longest frame of the dive. Blocks start to be made
  // before the hairs show, and a hair is far too faint to see where it first could.)
  let hairBlocksLeft = 0;
  function hairBlock(bi, bj) {
    const key = (bi + 2048) * 4096 + bj + 2048; let blk = HAIR_BLOCKS.get(key); if (blk) return blk;
    if (hairBlocksLeft-- <= 0) return null;
    const list = [];
    for (let i = bi * HAIR_BLOCK; i < (bi + 1) * HAIR_BLOCK; i++) for (let j = bj * HAIR_BLOCK; j < (bj + 1) * HAIR_BLOCK; j++) if (RELIEF.hairAt(i, j)) { const h = hairOf(i, j); for (const p of h.pts) list.push(p[0], p[1], p[2]); list.push(h.w); }
    if (HAIR_BLOCKS.size > 1500) HAIR_BLOCKS.clear();
    HAIR_BLOCKS.set(key, blk = Float64Array.from(list)); return blk;
  }
  // Where this frame's hairs are on the screen: for each, its ten points and its shadow's ten
  // [x, y], kept from frame to frame (no arrays are made while the zoom moves).
  let HAIR_AT = new Float32Array(40 * 256), HAIR_SHADE = new Float32Array(256), HAIR_SRC = [];
  // How much of the surface is there r µm from the plane's origin while it arrives (see patchAt).
  const patchShows = (patch, r) => !patch ? 1 : r <= patch.r1 ? 1 : r >= patch.r2 ? 0 : 1 - smooth((r - patch.r1) / (patch.r2 - patch.r1));
  function drawHairs(B, K, box, S, fade, patch) {
    const k = B.px, wpx = 22 * k, a = fade * ease((wpx - .12) / .6);
    // (Under a thirtieth of their strength they change no pixel by a whole level: not drawn, but
    // from a little before that their shapes are being made.)
    const shown = K.alpha * a >= .03; if (!shown && !(wpx > .09 && fade > 0)) return;
    const m = 2600; hairBlocksLeft = 8;
    // (While the surface is still a patch, only the hairs on it.)
    if (patch) box = [Math.max(box[0], -patch.r2), Math.max(box[1], -patch.r2), Math.min(box[2], patch.r2), Math.min(box[3], patch.r2)];
    const q = [[box[0] - m, box[1] - m], [box[2] + m, box[1] - m], [box[0] - m, box[3] + m], [box[2] + m, box[3] + m]].map(p => RELIEF.toLat(...p));
    const i0 = Math.floor(Math.min(...q.map(p => p[0]))), i1 = Math.ceil(Math.max(...q.map(p => p[0]))), j0 = Math.floor(Math.min(...q.map(p => p[1]))), j1 = Math.ceil(Math.max(...q.map(p => p[1])));
    if ((i1 - i0) * (j1 - j0) > 40000) return;
    if (!shown) { for (let bi = Math.floor(i0 / HAIR_BLOCK); bi <= Math.floor(i1 / HAIR_BLOCK) && hairBlocksLeft > 0; bi++) for (let bj = Math.floor(j0 / HAIR_BLOCK); bj <= Math.floor(j1 / HAIR_BLOCK) && hairBlocksLeft > 0; bj++) hairBlock(bi, bj); return; }
    const L = light2(), sx = -L[0] * .8, sy = -L[1] * .8, P = projector(K.pl), o4 = [0, 0, 0, 0], thin = wpx < 1.4, view = K.pl.view, pad = 26 * k * 2 + 4;
    const reach = patch ? patch.r2 + m : Infinity; let n = 0; HAIR_SRC.length = 0;
    for (let bi = Math.floor(i0 / HAIR_BLOCK); bi <= Math.floor(i1 / HAIR_BLOCK); bi++) for (let bj = Math.floor(j0 / HAIR_BLOCK); bj <= Math.floor(j1 / HAIR_BLOCK); bj++) {
      const blk = hairBlock(bi, bj); if (!blk) continue;
      for (let h = 0; h < blk.length; h += HAIR_REC) {
        const x = blk[h], y = blk[h + 1];
        if (x < box[0] - m || x > box[2] + m || y < box[1] - m || y > box[3] + m) continue;
        const shows = patch ? patchShows(patch, Math.hypot(x, y)) : 1; if (shows < .02) continue;
        if (n * 40 + 40 > HAIR_AT.length) { const more = new Float32Array(HAIR_AT.length * 2); more.set(HAIR_AT); HAIR_AT = more; const sh = new Float32Array(HAIR_SHADE.length * 2); sh.set(HAIR_SHADE); HAIR_SHADE = sh; }
        const o = n * 40; let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
        for (let p = 0; p < 10; p++) {
          const px = blk[h + p * 3], py = blk[h + p * 3 + 1], pz = blk[h + p * 3 + 2];
          P(px, py, pz, o4); HAIR_AT[o + p * 2] = o4[0]; HAIR_AT[o + p * 2 + 1] = o4[1];
          if (o4[0] < x0) x0 = o4[0]; if (o4[0] > x1) x1 = o4[0]; if (o4[1] < y0) y0 = o4[1]; if (o4[1] > y1) y1 = o4[1];
          if (thin && p > 1) continue;                      // a thin hair's shadow is drawn only where it leaves the skin
          P(px + pz * sx, py + pz * sy, .5, o4); HAIR_AT[o + 20 + p * 2] = o4[0]; HAIR_AT[o + 21 + p * 2] = o4[1];
          if (o4[0] < x0) x0 = o4[0]; if (o4[0] > x1) x1 = o4[0]; if (o4[1] < y0) y0 = o4[1]; if (o4[1] > y1) y1 = o4[1];
        }
        // Off the frame, hair and shadow: nothing of it to draw.
        if (x1 < -pad || x0 > view.w + pad || y1 < -pad || y0 > view.h + pad) continue;
        HAIR_SHADE[n] = shows; HAIR_SRC.push(blk, h); n++;
      }
    }
    if (!n) return;
    if (thin) {
      // Thin hairs, all in one stroke each for their shadows and for themselves (in a few strokes
      // while the surface is still arriving: fainter toward the edge of what is there).
      const steps = patch ? [.25, .5, .75, .97, 2] : [2], at = HAIR_AT, sh = HAIR_SHADE;
      const each = (ctx, alpha, trace) => { let lo = 0; for (const hi of steps) { let any = false; ctx.beginPath(); for (let h = 0; h < n; h++) if (sh[h] >= lo && sh[h] < hi) { trace(ctx, h * 40); any = true; } if (any) { ctx.globalAlpha = alpha * (hi > 1 ? 1 : (lo + hi) / 2); ctx.stroke(); } lo = hi; } };
      const line = (from, to) => (ctx, o) => { ctx.moveTo(at[o + from * 2], at[o + from * 2 + 1]); for (let p = from + 1; p <= to; p++) ctx.lineTo(at[o + p * 2], at[o + p * 2 + 1]); };
      const shade = line(10, 11), shaft = line(0, 7), tip = line(6, 9);
      K.f([box[0], box[1], .5], ctx => { ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#4a2416'; ctx.lineWidth = Math.max(.5, wpx * 1.4); each(ctx, K.alpha * a * .2, shade); });
      K.f([box[0], box[1], 60], ctx => { ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#cdb38f'; ctx.lineWidth = Math.max(.35, wpx); each(ctx, K.alpha * a * .75, shaft);
        ctx.lineWidth = Math.max(.3, wpx * .6); each(ctx, K.alpha * a * .75, tip); });
      return;
    }
    for (let h = 0; h < n; h++) {
      const blk = HAIR_SRC[h * 2], src = HAIR_SRC[h * 2 + 1], o = h * 40, hw = blk[src + 30], W = hw * k, at = HAIR_AT, al = K.alpha * a * HAIR_SHADE[h];
      // The shadow lies on the skin; the hair is drawn above it, at its own height.
      // Under skylight the shadow is sharp only where the hair is close to the skin: it widens and fades as the hair rises.
      K.f([blk[src], blk[src + 1], .5], ctx => { ctx.strokeStyle = '#4a2416'; ctx.lineCap = 'round';
        for (let p = 1; p < 10; p++) { const z = Math.max(0, (blk[src + p * 3 + 2] + blk[src + p * 3 - 1]) / 2), sa = .22 * Math.exp(-z / hw); if (sa < .015) break;
          ctx.globalAlpha = al * sa; ctx.lineWidth = Math.max(.6, W * (1.2 + z / hw * .3)); ctx.beginPath(); ctx.moveTo(at[o + 18 + p * 2], at[o + 19 + p * 2]); ctx.lineTo(at[o + 20 + p * 2], at[o + 21 + p * 2]); ctx.stroke(); } });
      K.f([blk[src + 15], blk[src + 16], blk[src + 17]], ctx => {
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        const seg = (from, to, wk, ink, sa) => { ctx.globalAlpha = al * sa; ctx.strokeStyle = ink; ctx.lineWidth = Math.max(.35, W * wk); ctx.beginPath(); ctx.moveTo(at[o + from * 2], at[o + from * 2 + 1]); for (let p = from + 1; p <= to; p++) ctx.lineTo(at[o + p * 2], at[o + p * 2 + 1]); ctx.stroke(); };
        // Dark edges, the shaft, and a highlight along the side toward the light; thinner to the tip.
        seg(0, 6, 1, '#8a6a4c', .55); seg(0, 6, .72, '#d8c09c', .8); seg(6, 8, .72, '#8a6a4c', .55); seg(6, 8, .72 * .72, '#d8c09c', .8); seg(8, 9, .4, '#8a6a4c', .55); seg(8, 9, .4 * .72, '#d8c09c', .8);
        if (W > 2.5) { ctx.save(); ctx.translate(L[0] * W * .18, L[1] * W * .18); seg(0, 7, .2, '#fff4e2', .5 * ease((W - 2.5) / 4)); ctx.restore(); }
        // Close in, the overlapping scales of the cuticle, about 6 µm apart.
        if (W > 14) { ctx.save(); ctx.setLineDash([.8 * k, 5.6 * k]); seg(0, 8, .8, '#6d5038', .22 * ease((W - 14) / 14)); ctx.restore(); }
      }, hw * 2);
    }
  }
  // Staphylococcus epidermidis: cocci 0.5 to 1.5 µm (Microbe Online) in grape-like heaps on the
  // flakes, most near their edges. Each heap grows by cells settling against the ones before.
  const SKIN_STAPH = (() => { const out = [], random = seeded(4242);
    for (const [cx, cy, n] of [[-12, 7, 24], [15, -11, 14], [-24, -18, 9], [28, 16, 18], [4, 26, 7], [-33, 21, 12], [38, -24, 10], [-6, -31, 16], [22, 36, 6]]) {
      const cl = [[cx, cy, .5, .5]];
      for (let k = 1; k < n; k++) for (let tries = 0; tries < 30; tries++) {
        const b = cl[Math.floor(random() * cl.length)], r = .42 + .12 * random(), a = random() * TAU, u = .2 + .8 * random(), d = b[3] + r;
        const p = [b[0] + Math.cos(a) * Math.sqrt(1 - u * u) * d, b[1] + Math.sin(a) * Math.sqrt(1 - u * u) * d, b[2] + u * d * .7];
        if (p[2] - r < -.05 || cl.some(c => Math.hypot(c[0] - p[0], c[1] - p[1], c[2] - p[2]) < (c[3] + r) * .93)) continue;
        if (p[2] - r > .2 && cl.filter(c => Math.hypot(c[0] - p[0], c[1] - p[1]) < c[3] + r && c[2] < p[2]).length < 1) continue;
        cl.push([...p, r]); break;
      }
      out.push(cl);
    }
    return out; })();
  // A few flakes near the middle lifting from one edge and curling a little.
  function liftedFlake(f) {
    const n = f.pts.length, side = Math.floor(hash(f.i, f.j, 230) * n), A = f.pts[side], Bv = f.pts[(side + 1) % n], h = 2.5 + 4.5 * hash(f.i, f.j, 231);
    const ax = Bv[0] - A[0], ay = Bv[1] - A[1], al = Math.hypot(ax, ay), nx = -ay / al, ny = ax / al, far = Math.max(...f.pts.map(p => Math.abs((p[0] - A[0]) * nx + (p[1] - A[1]) * ny))) || 1;
    return f.pts.map(p => { const t = Math.abs((p[0] - A[0]) * nx + (p[1] - A[1]) * ny) / far, pull = .1 * t * t; return [p[0] + (f.x - p[0]) * pull, p[1] + (f.y - p[1]) * pull, .3 + h * t ** 1.7]; });
  }

  // The few flakes near the middle that lift, each with its lifted outline: worked out once.
  let LIFTED = null;
  const liftedFlakes = () => LIFTED ??= flakesIn(-LIFT_R, -LIFT_R, LIFT_R, LIFT_R).filter(f => f.lifted).map(f => { const v = liftedFlake(f);
    return { f, v, hi: v.reduce((m, p, n) => p[2] > v[m][2] ? n : m, 0), lo: v.reduce((m, p, n) => p[2] < v[m][2] ? n : m, 0) }; });

  function skinSurface(B, t, view) {
    const S = view.S, focal = depthOf(view.C), on = surfaceOn(S, focal), M = planeMap(B, 0), k = B.px;
    FADING = false;
    const sight = sightAt(B, view, 0), cap = sight.R * 2.4, box = planeBox(M, view, sight, cap), whole = planeBox(M, view, sight, Infinity);
    const cut = whole[0] < box[0] - 1 || whole[1] < box[1] - 1 || whole[2] > box[2] + 1 || whole[3] > box[3] + 1;
    // While it arrives over the walker's hand it is a round patch that grows (patchAt); `cover` is
    // how far the frame will reach over the plane when the patch has to cover it.
    const cover = sight.R * ARRIVE[2] / S, patch = patchAt(S, cover);
    // Above the plane in focus it is out of focus: drawn small and spread out (a true blur, and cheaper).
    const blur = surfaceBlur(focal, k);
    // Both the sharp and downsampled draws use the same optical resolution.
    // Entering the blur buffer must not switch instantly to a different tile level.
    const density = 1 / Math.hypot(1 / DEVPX, Math.min(18, Math.max(0, blur)));
    // Its tiles are painted ahead from the street down, a little every frame (see tilesFrame), until the focus has left the surface.
    if (PAINT && S < 30 && (on >= .01 || S > DIVE[0])) tilesFrame(S, k * (on < .01 ? DEVPX : density), sight, box, cover, on >= .01, M, view.w, view.h, k);
    if (on < .01) return;
    let K = B.as(B.alpha * on);
    const surfaceAlpha = K.alpha;
    view.skinPaint = B.f([sight.x, sight.y, 0], ctx => {
      const soft = ease((blur - 1.1) / 2.2);
      if (soft < 1) {
        const sharpAlpha = surfaceAlpha * (1 - soft) / (1 - surfaceAlpha * soft);
        drawSurface(ctx, M, box, sight, view.w, view.h, sharpAlpha, patch, true, cut, view.surfaceLayer, density);
      }
      if (soft > 0) {
        const m = ctx.getTransform(), dev = Math.hypot(m.a, m.b) || 1;
        // Composite one surface at the requested overall opacity as it moves out of focus.
        blurred(ctx, dev / density, g => drawSurface(g, M, box, sight, view.w, view.h, 1, null, false, cut, null, density), 'source-over', surfaceAlpha * soft);
      }
    }, -.2);
    view.skinPaint.barrier = true;
    // What stands off the surface (hairs, lifting flakes, bacteria) blurs away with it, a little sooner.
    { const crisp = 1 - ease((blur - 1.5) / 6); if (crisp < 1) K = K.as(K.alpha * crisp); }
    // How strongly something `size` µm across shows: from `lo` pixels up, until it is `hi` pixels.
    const lens = (size, lo, hi = 1e5) => ease((size * k - lo) / lo) * (1 - ease((size * k - hi) / hi));
    drawHairs(B, K, box, S, 1, patch);
    const hero = HERO_HAIR ??= hairOf(...RELIEF.HERO);
    K.name(hero.pts[6], 'Vellus hair · fine body hair', { focus: lens(26, 1.2, 400) * focusAt(4e-3, S), leader: true, size: 2e-3 });
    K.name([...RELIEF.FURROW, -10], 'Skin furrow · 20 to 100 µm deep', { focus: lens(60, 2, 800) * focusAt(3e-3, S), leader: true, size: 1.5e-3 });
    K.name([...RELIEF.PORE, 0], 'Sweat pore', { focus: lens(40, 2.5, 600) * focusAt(2e-3, S), leader: true, size: 1e-3 });
    // Flakes lifting off near the middle, in 3D, each with its shadow.
    const fp = FLAKE * k, lift = ease((fp - 6) / 10);
    if (lift > .01 && PAINT) {
      const L = light2();
      for (const { f, v, hi, lo } of liftedFlakes()) {
        const sv = v.map(p => K.pl.s([p[0] - L[0] * p[2] * .9, p[1] - L[1] * p[2] * .9, .05])), pv = v.map(K.pl.s);
        K.f([f.x, f.y, .1], ctx => { ctx.globalAlpha = K.alpha * lift * .3; ctx.fillStyle = '#5a2c1c'; ctx.beginPath(); sv.forEach((p, n) => n ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fill(); });
        K.f([f.x, f.y, 2], ctx => {
          const c = skinColor(f.x, f.y), gr = ctx.createLinearGradient(pv[lo][0], pv[lo][1], pv[hi][0], pv[hi][1]);
          gr.addColorStop(0, rgb(c, .93)); gr.addColorStop(.7, rgb(c, 1)); gr.addColorStop(1, rgb(c, 1.08));
          ctx.globalAlpha = K.alpha * lift * .8; ctx.fillStyle = gr; ctx.beginPath(); pv.forEach((p, n) => n ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fill();
          ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(.8, .9 * k); ctx.strokeStyle = '#fff1e2'; ctx.globalAlpha = K.alpha * lift * .7; ctx.beginPath();
          // The raised edges catch the light.
          for (let n = 0; n < v.length; n++) { const a = v[n], b = v[(n + 1) % v.length]; if (a[2] + b[2] > 1.2) { ctx.moveTo(pv[n][0], pv[n][1]); ctx.lineTo(pv[(n + 1) % v.length][0], pv[(n + 1) % v.length][1]); } }
          ctx.stroke();
          ctx.lineWidth = Math.max(.6, .5 * k); ctx.strokeStyle = '#8d5a40'; ctx.globalAlpha = K.alpha * lift * .45; ctx.beginPath(); pv.forEach((p, n) => n ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.stroke();
        });
      }
    }
    const named = flakeAt(0, -1);
    K.name([named.x, named.y, 1], 'Corneocytes · dead skin cells, about 35 µm', { focus: lens(36, 18, 1200) * focusAt(1.6e-4, S), leader: true, size: 8e-5 });
    K.dim([named.x - 18, named.y + 22, .5], [named.x + 18, named.y + 22, .5], [0, 1, 0], named.y + 34, '36 µm', { focus: lens(36, 40, 900) * focusAt(1.2e-4, S) });
    // Staphylococcus epidermidis, each heap with the shade it casts.
    const bugs = lens(1, 1.4, 500);
    if (bugs > .01) for (const [n, cl] of SKIN_STAPH.entries()) {
      const L = light2();
      for (const [x, y, z, r] of cl) K.e([x - L[0] * (z + r) * .7, y - L[1] * (z + r) * .7, .02], [r * 1.15, r * 1.05, .05], '#6a3422', { alpha: bugs * .22 / (1 + z), flat: true });
      for (const [x, y, z, r] of cl) K.e([x, y, z], [r, r * (1 + .25 * hash(x, y)), r], '#eee5d2', { alpha: bugs });
      if (!n) K.name(add(cl[0], [0, 0, 1.4]), 'Staphylococcus epidermidis · about 1 µm', { focus: bugs * focusAt(8e-5, S), leader: true, size: 1.2e-5, priority: true });
    }
  }
  let HERO_HAIR = null;

  // Dermal papillae: the nearest a cell's width from the dividing cell (so the dividing cell has
  // basal cells all round it), the others about 60 to 90 µm off.
  const PAPILLAE = [[-31, 2, 20], [-58, -46, 18], [-44, 54, 21], [74, 42, 19]];
  const papillaAt = (p, d) => d < 62 ? 0 : p[2] * Math.sqrt(Math.min(1, (d - 62) / 18));
  // The capillary loop in each papilla: up one limb, over and down the other, 7 µm across inside.
  const loopOf = (p, n) => { const pts = [], a = hash(n, 41) * TAU, ux = Math.cos(a), uy = Math.sin(a);
    for (let k = 0; k <= 32; k++) { const t = k / 32, th = Math.PI * t, x = Math.cos(th) * 4.6, z = -98 + 30 * Math.sin(th) ** .55;
      pts.push([p[0] + ux * x + Math.sin(t * 9 + n) * .5, p[1] + uy * x + Math.cos(t * 7 + n) * .5, z]); } return pts; };
  const LOOPS = PAPILLAE.map(loopOf), LOOP = LOOPS[0];
  // The melanocyte among the basal cells, beside the dividing one.
  const MELANOCYTE = [12, -9];
  // The neighbor's nucleus as it lies over the basal plane: its outline seen straight down.
  const NEIGHBOR_NUCLEUS = (() => { const R = mul(T3(SKIN.rot), CELL_ROT), ax = [0, 1, 2].map(i => [R[i] * NUC.r[i], R[3 + i] * NUC.r[i]]);
    const xx = ax.reduce((t, v) => t + v[0] * v[0], 0), xy = ax.reduce((t, v) => t + v[0] * v[1], 0), yy = ax.reduce((t, v) => t + v[1] * v[1], 0), m = (xx + yy) / 2, d = Math.sqrt(((xx - yy) / 2) ** 2 + xy * xy);
    const c = times(apply(T3(SKIN.rot), sub(SKIN.neighbour, SKIN.P0)), 1e6);
    return { x: c[0], y: c[1], r: Math.sqrt(m + d), e: Math.sqrt(Math.max(0, m - d)) / Math.sqrt(m + d), a: .5 * Math.atan2(2 * xy, xx - yy) }; })();
  // Its dendrites: points [x, y, width] in the basal plane.
  const MELANOCYTE_ARMS = (() => { const out = [], random = seeded(5151);
    const grow = (x, y, a, w, l, depth) => { const pts = [[x, y, w]]; for (let m = 1; m <= 8; m++) { a += (random() - .5) * .45; x += Math.cos(a) * l / 8; y += Math.sin(a) * l / 8; pts.push([x, y, w * (1 - m / 9.5)]); if (depth && m === 4 && random() < .7) grow(x, y, a + (random() < .5 ? -1 : 1) * (.5 + .4 * random()), w * .5, l * .55, depth - 1); } out.push(pts); };
    for (let n = 0; n < 5; n++) { const a = n * 1.27 + .5 + (random() - .5) * .5; grow(MELANOCYTE[0] + Math.cos(a) * 3, MELANOCYTE[1] + Math.sin(a) * 2.4, a, .55, 13 + 9 * random(), 1); }
    return out; })();
  // ── the living layers below it: one focus pull from the surface to the dividing cell ──
  // Measured: the stratum corneum about 18 µm and the living epidermis about 57 µm thick on the
  // back of the forearm (Sandby-Møller and others 2003); 15 to 20 layers of corneocytes, each
  // under 1 µm thick, often stacked in columns (Christophers, J. Invest. Dermatol. 1971). Seen en
  // face by in-vivo confocal and multiphoton microscopy, granular cells are 25 to 35 µm across,
  // spinous cells 15 to 25 µm and basal cells 7 to 12 µm, the basal ones bright with melanin and
  // ringing the dark dermal papillae (Rajadhyaksha and others, J. Invest. Dermatol. 1999;
  // Calzavara-Pinton and others, Photochem. Photobiol. 2008).
  // The depth in focus against the frame's shorter side, [meters, µm down]: the surface until the
  // frame is 460 µm, the granular layer at 220 µm, the spinous layer at 90 µm (its stop), the
  // basal layer from 43 µm on (in focus from about 50): each layer is in focus where about five of its cells span the
  // frame, so each reads as a tissue of cells. That is four and a half to five steps of the
  // slider from each layer to the next, the focus moving all the way and slowing a little as it
  // passes each (DWELL: the pace through a layer as a share of the mean pace), so each layer
  // comes into focus over those steps while the one before goes out (Brandon, 2026-12-01: "it
  // needs to be film style level high framerate stuff"; 2026-11-30: "the shift into the skin cell
  // is not smooth at all").
  const DIVE_KNOTS = [[4.6e-4, 0], [2.2e-4, 24], [9e-5, 48], [4.3e-5, 71]], DWELL = .5;
  // [where the dive begins, the frame from which the path itself stays in the basal layer (its stop), its depth]
  const DIVE = [DIVE_KNOTS[0][0], 4e-5, 71];
  // Below about 2 µm the zoom passes the reach of light: the warm tissue and cytoplasm give way,
  // gradually over some ten steps of the slider, to the dark ground the molecules are drawn on.
  const molecularAt = S => narrowing(S, 2.4e-6, 6e-7);
  // The metaphase plate and its selected chromosome occupy one optical layer.
  // Release their ordering above the tissue together as the view reaches its DNA.
  const plateLift = S => (MCELL + .5) * (1 - narrowing(S, 1.6e-6, 700e-9));
  // How far the view has become a fluorescence microscope's: none while the dividing cell is one
  // of many in the basal layer (55 µm across), all of it once the cell fills the frame (14 µm).
  const fluoAt = S => narrowing(S, 5.5e-5, 1.4e-5);
  let FLUO_CAPTION = 0;
  const diveDepth = S => {
    const K = DIVE_KNOTS, n = K.length; if (S >= K[0][0]) return K[0][1]; if (S <= K[n - 1][0]) return K[n - 1][1];
    let i = 0; while (S < K[i + 1][0]) i++;
    // A cubic through the knots in the logarithm of the width, level at both ends.
    const x = j => Math.log(K[0][0] / K[j][0]), slope = j => j === 0 || j === n - 1 ? 0 : DWELL * (K[j + 1][1] - K[j - 1][1]) / (x(j + 1) - x(j - 1));
    const h = x(i + 1) - x(i), u = (Math.log(K[0][0] / S) - x(i)) / h, u2 = u * u, u3 = u2 * u;
    return K[i][1] + (3 * u2 - 2 * u3) * (K[i + 1][1] - K[i][1]) + (u3 - 2 * u2 + u) * slope(i) * h + (u3 - u2) * slope(i + 1) * h;
  };
  const SHARP_PX = .95, SEAM_MOST = 3;
  // The developing metaphase image comes into focus as the section enters the basal cell.
  const basalSharp = (focal, k) => {
    const off = Math.max(0, 71 - focal - MCELL) * Math.max(.38, .068 * k);
    return 1 - ease((off - .4) / 1.8);
  };
  // The tissue is a solid: the living cells are the 3D Voronoi cells of jittered seeds (each layer
  // of seeds [depth, spacing, flattening]), so the cut through them at a plane is a power diagram
  // (a seed d µm off the plane counts as if (flattening × d)² nearer to every other): big cells
  // cut through their middles with their nuclei, and between them the tops and bottoms of the
  // cells above and below. The top layer of granular cells lies under the corneocytes' columns.
  const LIVING = [[19.5, 29, 4.5], [24.5, 27, 3.4], [29.5, 24.5, 2.2], [35, 21.5, 1.4], [41.5, 19.5, 1.15], [48, 17.5, 1.05], [54.5, 16, 1], [60.5, 14.5, 1], [66, 12.5, .95], [71.4, 9.6, .62]]
    .map(([z, s, lam], m, all) => ({ m, z, s, lam, jz: m === all.length - 1 ? .8 : .3 * Math.min(z - (m ? all[m - 1][0] : z - 6), (m < all.length - 1 ? all[m + 1][0] : z + 6) - z), reach: .7 * s / lam }));
  const CORNEUM = Array.from({ length: 16 }, (_, m) => { let dx = 0, dy = 0; for (let n = 0; n < m; n++) { const a = .6 + .45 * n + (hash(n, 401) - .5); dx += 2.4 * Math.cos(a); dy += 2.4 * Math.sin(a); } return { z: .3 + m * 1.15, k: 1 - .13 * m / 15, dx, dy }; });
  // What no epidermal cell fills: the dividing cell (rounded up, 12.5 µm), its neighbor and the melanocyte (cells of their own), the papillae.
  const blocked = (x, y, z, s) => Math.hypot(x, y, z - 71) < MCELL + .35 * s || Math.hypot(x, y - 12, z - 71) < 7.5 + .3 * s
    || Math.hypot(x - MELANOCYTE[0], y - MELANOCYTE[1], (z - 71.4) * 1.2) < 4.4 + .3 * s || (z > 60 && PAPILLAE.some(p => Math.hypot(x - p[0], y - p[1]) < papillaAt(p, z) + .3 * s));
  // The colors: living skin as it is, translucent and warm (no stain, no fluorescence): the
  // cytoplasm lighter than the seams between cells, brightest round the nucleus, where the
  // mitochondria crowd; nuclei a little darker; keratohyalin granules catching the light; melanin
  // brown; the dermis in the papillae paler and pinker: one palette and one light all the way
  // down. The colors are drawn, close to the living tissue's.
  // (Their mean is the lit surface's own, so the frame keeps its tone as the focus goes under it.)
  const TISSUE = { wall: [166, 124, 110], body: [216, 171, 149], nucleus: [166, 131, 130], rim: [147, 111, 108], nucleolus: [122, 87, 88], granule: [244, 208, 164], bridge: [240, 198, 164],
    dermis: [222, 172, 153], fiber: [240, 206, 188], melanin: [100, 60, 38], vessel: [188, 127, 116], lumen: [148, 82, 77], blood: [164, 62, 57], furrow: [90, 60, 47] };
  const BANDS = [.93, 1, 1.045];
  const tissueInk = Object.fromEntries(Object.entries(TISSUE).map(([name, color]) => [name, rgb(color)]));
  tissueInk.mean = rgb(TISSUE.body);
  tissueInk.body = BANDS.map(b => rgb(TISSUE.body, b));
  tissueInk.pale = rgb(TISSUE.body, 1.08);
  let opticalCut = null;
  // The dividing cell's cytoplasm, a little clearer than its flat neighbors'; closing on its
  // chromosomes the frame leaves the light of the tissue behind, by degrees.
  const CELL_INK = [219, 170, 139], CELL_DEEP = [186, 142, 116];
  const cellInk = S => { const t = clamp(Math.log(1e-5 / S) / Math.log(1e-5 / 2.4e-6)); return CELL_INK.map((v, j) => v + (CELL_DEEP[j] - v) * t); };
  // What each cell carries, by the depth of its middle: keratohyalin granules in the granular
  // layer, a cap of melanin over each basal nucleus.
  const granuleW = z => ease((z - 17) / 3) * (1 - ease((z - 27) / 5));
  // The seeds of one layer in a box, lazily from a jittered lattice (so the tissue has no edge).
  function seedsOf(L, x0, y0, x1, y1, out) {
    if (L.m === 0) {
      // Under the corneocytes' columns: the deepest layer's flakes, one granular cell each.
      const c = CORNEUM[CORNEUM.length - 1], fx0 = (x0 - c.dx) / c.k, fy0 = (y0 - c.dy) / c.k, fx1 = (x1 - c.dx) / c.k, fy1 = (y1 - c.dy) / c.k;
      for (let j = Math.floor(fy0 / FLAKE_ROW) - 1; j <= Math.ceil(fy1 / FLAKE_ROW) + 1; j++) for (let i = Math.floor(fx0 / FLAKE) - 2; i <= Math.ceil(fx1 / FLAKE) + 1; i++) {
        const x = i * FLAKE + (j & 1) * FLAKE / 2 + (hash(i, j, 299) - .5) * 4, y = j * FLAKE_ROW + (hash(j, i, 298) - .5) * 4, X = c.dx + c.k * x, Y = c.dy + c.k * y;
        if (X < x0 || X > x1 || Y < y0 || Y > y1) continue;
        out.push(seedOf(L, i, j, X, Y, L.z + (hash(i, j, 350) - .5) * 2 * L.jz));
      }
      return;
    }
    const s = L.s, row = s * .866, ox = hash(L.m, 301) * s, oy = hash(L.m, 302) * row;
    for (let j = Math.floor((y0 - oy) / row) - 1; j <= Math.ceil((y1 - oy) / row) + 1; j++) for (let i = Math.floor((x0 - ox) / s) - 2; i <= Math.ceil((x1 - ox) / s) + 1; i++) {
      const x = ox + i * s + (j & 1) * s / 2 + (hash(i, j, 310 + L.m) - .5) * .5 * s, y = oy + j * row + (hash(j, i, 330 + L.m) - .5) * .5 * row, z = L.z + (hash(i, j, 350 + L.m) - .5) * 2 * L.jz;
      if (x < x0 || x > x1 || y < y0 || y > y1 || blocked(x, y, z, s)) continue;
      out.push(seedOf(L, i, j, x, y, z));
    }
  }
  function seedOf(L, i, j, x, y, z) {
    const h = hash(i, j, 370 + L.m), h2 = hash(j, i, 390 + L.m), s = L.s, rn = s * (L.m === LIVING.length - 1 ? .3 : L.m < 2 ? .17 : .22);
    return { x, y, z, s, lam: L.lam, W: 0, m: L.m, h, h2, nuc: { x: x + (h - .5) * .24 * s, y: y + (h2 - .5) * .24 * s, z: z + (h - .5) * .2 * L.jz, r: rn * (.82 + .33 * h), rz: Math.min(rn, .3 * s / L.lam), e: .64 + .31 * h2, a: h * Math.PI } };
  }
  // The basal cell beside the dividing one, its nucleus the one the explorer's side trip to the
  // nuclear pore goes into; and the melanocyte, a cell among the basal cells like any other.
  const NEIGHBOR = (() => { const q = NEIGHBOR_NUCLEUS;
    return { x: 0, y: 12, z: 71, s: 11, lam: .62, W: 30, m: 9, h: .6, h2: .3, neighbor: true, nuc: { x: q.x, y: q.y, z: 71, r: q.r, rz: 3.6, e: q.e, a: q.a } }; })();
  const PIGMENT_CELL = { x: MELANOCYTE[0], y: MELANOCYTE[1], z: 71.2, s: 8.6, lam: .62, W: 4, m: 9, h: .5, h2: .7, melanocyte: true, nuc: { x: MELANOCYTE[0] + .5, y: MELANOCYTE[1] - .3, z: 71.2, r: 1.9, rz: 1.9, e: .86, a: .6 } };
  // The cut through the tissue at depth z over a box of the plane: its cells, each with its outline
  // (x, y, x, y, …), middle, the radius of the circle it holds, and the cut through its nucleus.
  const RINGS = [];
  // Grid offsets out to r, nearest first (a cell that is cut away by its nearest neighbors is dropped early).
  const ringTo = r => RINGS[r] ??= (() => { const o = []; for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) o.push([a, b]); return o.sort((p, q) => p[0] ** 2 + p[1] ** 2 - q[0] ** 2 - q[1] ** 2); })();
  function sectionAt(z, bx, layers) {
    const seeds = []; let smax = 0;
    for (const m of layers) { const L = LIVING[m]; smax = Math.max(smax, L.s); seedsOf(L, bx[0] - 1.6 * L.s, bx[1] - 1.6 * L.s, bx[2] + 1.6 * L.s, bx[3] + 1.6 * L.s, seeds); }
    if (Math.abs(z - 71) < 9) seeds.push(NEIGHBOR, PIGMENT_CELL);
    const G = 12, grid = new Map(), key = (a, b) => (a + 4096) * 8192 + b + 4096;
    for (const q of seeds) { const d = (z - q.z) * q.lam; q.w = q.W - d * d; const k = key(Math.floor(q.x / G), Math.floor(q.y / G)); let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(q); }
    const cells = [];
    for (const p of seeds) {
      if (p.x < bx[0] - .7 * p.s || p.x > bx[2] + .7 * p.s || p.y < bx[1] - .7 * p.s || p.y > bx[3] + .7 * p.s) continue;
      const R0 = 1.4 * p.s, reach = Math.ceil(1.7 * Math.max(p.s, .75 * smax) / G), gx = Math.floor(p.x / G), gy = Math.floor(p.y / G), pp = p.x * p.x + p.y * p.y - p.w;
      let poly = [[p.x - R0, p.y - R0], [p.x + R0, p.y - R0], [p.x + R0, p.y + R0], [p.x - R0, p.y + R0]];
      for (const [a, b] of ringTo(reach)) {
        if (poly.length < 3) break;
        const list = grid.get(key(gx + a, gy + b)); if (!list) continue;
        for (const q of list) {
          if (q === p) continue;
          // Keep x where |x − p|² − wp ≤ |x − q|² − wq.
          const nx = q.x - p.x, ny = q.y - p.y, c = (q.x * q.x + q.y * q.y - q.w - pp) / 2; let any = false;
          for (const A of poly) if (A[0] * nx + A[1] * ny - c > 0) { any = true; break; }
          if (!any) continue;
          const out = [];
          for (let k = 0; k < poly.length; k++) {
            const A = poly[k], Bp = poly[(k + 1) % poly.length], fa = A[0] * nx + A[1] * ny - c, fb = Bp[0] * nx + Bp[1] * ny - c;
            if (fa <= 0) out.push(A);
            if ((fa <= 0) !== (fb <= 0)) { const t = fa / (fa - fb); out.push([A[0] + (Bp[0] - A[0]) * t, A[1] + (Bp[1] - A[1]) * t]); }
          }
          poly = out; if (poly.length < 3) break;
        }
      }
      if (poly.length < 3) continue;
      let ax = 0, ay = 0, area = 0, edge = 0;
      for (let k = 0; k < poly.length; k++) { const A = poly[k], Bp = poly[(k + 1) % poly.length], cr = A[0] * Bp[1] - Bp[0] * A[1]; area += cr; ax += (A[0] + Bp[0]) * cr; ay += (A[1] + Bp[1]) * cr; edge += Math.hypot(Bp[0] - A[0], Bp[1] - A[1]); }
      if (Math.abs(area) < 1) continue;
      const cx = ax / (3 * area), cy = ay / (3 * area);
      const inr = Math.min(...poly.map((A, k) => { const Bp = poly[(k + 1) % poly.length], ex = Bp[0] - A[0], ey = Bp[1] - A[1]; return Math.abs((cx - A[0]) * ey - (cy - A[1]) * ex) / (Math.hypot(ex, ey) || 1); }));
      // The nucleus kept inside the cut through its cell.
      const n = p.nuc, dn = (z - n.z) / n.rz, nx = p.neighbor ? n.x : cx + (n.x - p.x) * .5, ny = p.neighbor ? n.y : cy + (n.y - p.y) * .5;
      // A thin optical slice includes the near and far shoulders of the nucleus.
      // Integrate its cross-sectional area so individual nuclei grow into focus.
      const disk = d => Math.max(0, 1 - d * d);
      const dz = 1.1 / n.rz;
      const areaFraction = p.neighbor ? disk(dn) : (disk(dn - dz) + 2 * disk(dn) + disk(dn + dz)) / 4;
      const nr = Math.min(n.r * Math.sqrt(areaFraction), (p.neighbor ? 1 : .85) * inr - Math.hypot(nx - cx, ny - cy));
      cells.push({ p: Float32Array.from(poly.flat()), cx, cy, area: Math.abs(area) / 2, edge, out: Math.max(...poly.map(A => Math.hypot(A[0] - cx, A[1] - cy))), inr, q: p, band: Math.min(2, Math.floor(p.h * 3)),
        nuc: nr > .3 ? { x: nx, y: ny, r: nr, ry: nr * n.e, a: n.a, ux: Math.cos(n.a) * nr, uy: Math.sin(n.a) * nr } : null, dots: null, cap: null });
    }
    return cells;
  }
  // Both cells trace the same cubic edge in opposite directions. The displacement field
  // is sampled in tissue coordinates, independent of which seed owns an edge or how it is cut.
  function edgeBend(x, y, nx, ny, length) {
    return Math.min(1.8, length * .20) * (nx * Math.sin(.58 * y + .24 * x)
      + ny * Math.sin(.47 * x - .35 * y));
  }
  function cutOf(z, box) {
    const c = opticalCut, bw = box[2] - box[0], bh = box[3] - box[1];
    if (c && c.z === z && box[0] >= c.box[0] && box[1] >= c.box[1] && box[2] <= c.box[2] && box[3] <= c.box[3] && (c.cells.length < 240 || (c.box[2] - c.box[0]) * (c.box[3] - c.box[1]) < 6 * bw * bh)) return c;
    const grow = Math.min(12, .15 * Math.max(bw, bh)), bx = [box[0] - grow, box[1] - grow, box[2] + grow, box[3] + grow];
    const layers = LIVING.filter(L => Math.abs(z - L.z) <= L.reach + L.jz + 2.5).map(L => L.m);
    const cells = sectionAt(z, bx, layers);
    for (const cl of cells) {
      const q = cl.q, n = cl.nuc, random = seeded(Math.round(q.h * 1e6 + q.h2 * 1e3) >>> 0), out = [];
      cl.bends = new Float32Array(2 * cl.p.length);
      const bridges = [];
      for (let i = 0; i < cl.p.length; i += 2) {
        const j = (i + 2) % cl.p.length, ax = cl.p[i], ay = cl.p[i + 1];
        const dx = cl.p[j] - ax, dy = cl.p[j + 1] - ay, length = Math.hypot(dx, dy) || 1;
        const nx = -dy / length, ny = dx / length;
        const b = 2 * i;
        for (let v = 0; v < 2; v++) {
          const t = (v + 1) / 3, x = ax + t * dx, y = ay + t * dy, bend = edgeBend(x, y, nx, ny, length);
          cl.bends[b + 2 * v] = x + nx * bend; cl.bends[b + 2 * v + 1] = y + ny * bend;
        }
        // One set of intercellular bridges per shared face, laid across the actual curved seam.
        if (q.m < 2 || q.m > 8 || dx < 0 || (!dx && dy < 0)) continue;
        const count = Math.floor(length / .92);
        for (let h = 0; h < count; h++) {
          const t = (h + .5 + .35 * (2 * hash(h, i, q.h) - 1)) / count, u = 1 - t;
          const x = u*u*u*ax + 3*u*u*t*cl.bends[b] + 3*u*t*t*cl.bends[b+2] + t*t*t*cl.p[j];
          const y = u*u*u*ay + 3*u*u*t*cl.bends[b+1] + 3*u*t*t*cl.bends[b+3] + t*t*t*cl.p[j+1];
          const half = .16 + .23 * hash(h, q.h2, 89);
          bridges.push(x - nx * half, y - ny * half, x + nx * half, y + ny * half);
        }
      }
      cl.bridges = bridges;
      // Keratin bundles curve around the nucleus and converge on a few junctions. Keep
      // the bundle direction and the nucleus tied to the seed while the section moves.
      const fibers = [], x = n ? n.x : cl.cx, y = n ? n.y : cl.cy;
      for (let i = 0; i < cl.p.length; i += 2) {
        const j = (i + 2) % cl.p.length, b = 2 * i, t = .25 + .5 * hash(i, 7, q.h2), u = 1 - t;
        const px = u*u*u*cl.p[i] + 3*u*u*t*cl.bends[b] + 3*u*t*t*cl.bends[b + 2] + t*t*t*cl.p[j];
        const py = u*u*u*cl.p[i+1] + 3*u*u*t*cl.bends[b+1] + 3*u*t*t*cl.bends[b + 3] + t*t*t*cl.p[j+1];
        const dx = px - x, dy = py - y, turn = (q.h - .5) * 1.5 + .28 * Math.sin(i + q.h2);
        const threads = q.m < 3 ? 2 : q.m < 9 ? 4 : 3;
        for (let h = 0; h < threads; h++) {
          const side = (h - (threads - 1) / 2) * .076, start = .24 + .21 * hash(i, h, q.h);
          const curl = turn * (.45 + .2 * hash(h, i, q.h2));
          fibers.push(x + dx * start - dy * (curl + side), y + dy * start + dx * (curl + side),
            x + .54 * dx - dy * (curl + side * .6), y + .54 * dy + dx * (curl + side * .6),
            x + .96 * dx - dy * side * .16, y + .96 * dy + dx * side * .16);
        }
      }
      cl.fibers = Float32Array.from(fibers);
      if (n) {
        const dots = [], count = 7 + Math.round(q.h * 15), ca = Math.cos(n.a), sa = Math.sin(n.a);
        for (let i = 0; i < count; i++) {
          const t = i * 2.4 + q.h2 * TAU, rho = .8 * Math.sqrt((i + .35) / count);
          const x = Math.cos(t) * rho * n.r, y = Math.sin(t) * rho * n.ry;
          dots.push(n.x + ca * x - sa * y, n.y + sa * x + ca * y, n.r * (.035 + .055 * hash(i, q.h, 18)));
        }
        cl.chromatin = Float32Array.from(dots);
      }
      if (q.m <= 2) {
        // Keratohyalin granules, each where the plane passes through it: [x, y, radius].
        const g = granuleW(q.z), lim = (cl.inr * .95) ** 2;
        if (g > .05) for (let k = 0; k < 130; k++) { const a = random() * TAU, r = Math.sqrt(random()) * .44 * q.s, x = q.x + Math.cos(a) * r, y = q.y + Math.sin(a) * r, d = (z - q.z - (random() - .5) * 1.4 * q.s / q.lam) / .8, r0 = .25 + .5 * random() ** 2;
          if (d * d >= 1 || (x - cl.cx) ** 2 + (y - cl.cy) ** 2 > lim || (n && Math.hypot((x - n.x) / n.r, (y - n.y) / n.ry) < 1.15)) continue;
          out.push(x, y, r0 * Math.sqrt(1 - d * d) * g); }
      } else if (q.m === 9 && n && !q.neighbor && !q.melanocyte) {
        // The melanin over the nucleus, on its side toward the surface: a cap, and its granules.
        const a = q.h2 * TAU, ox = Math.cos(a) * n.r * .28, oy = Math.sin(a) * n.r * .28;
        cl.cap = { x: n.x + ox, y: n.y + oy, r: n.r * .86, ry: n.ry * .8, a: n.a };
        for (let k = 0; k < 16; k++) { const u = random() * TAU, r = Math.sqrt(random()) * n.r * .85; out.push(n.x + ox + Math.cos(u) * r, n.y + oy + Math.sin(u) * r * .85, .07 + .07 * random()); }
      }
      if (out.length) cl.dots = Float32Array.from(out);
    }
    // The furrows of the surface that reach down to this plane are air: [from, bend, to, half width, how far past the plane].
    const furrows = [];
    if (z < 50) {
      const q = [[bx[0], bx[1]], [bx[2], bx[1]], [bx[0], bx[3]], [bx[2], bx[3]]].map(p => RELIEF.toLat(...p));
      const i0 = Math.floor(Math.min(...q.map(p => p[0]))) - 1, i1 = Math.ceil(Math.max(...q.map(p => p[0]))), j0 = Math.floor(Math.min(...q.map(p => p[1]))) - 1, j1 = Math.ceil(Math.max(...q.map(p => p[1])));
      if ((i1 - i0) * (j1 - j0) < 4000) for (const [A, m, Bp, st] of RELIEF.furrows(i0, i1, j0, j1)) {
        const D = 80 * (1 - Math.exp(-(6 + 52 * st) / 80)), w = 9 + 36 * st; if (D <= z + .5) continue;
        furrows.push([A[0], A[1], 2 * m[0] - (A[0] + Bp[0]) / 2, 2 * m[1] - (A[1] + Bp[1]) / 2, Bp[0], Bp[1], w * Math.sqrt(Math.log(D / z)), ease((D - z) / 6)]);
      }
    }
    return (opticalCut = { z, box: bx, cells, furrows });
  }
  let SPECK_FILL = null;
  // Sparse bright specks, tinted a little, to add as grain: the cytoplasm is grainy (mitochondria, keratin bundles).
  let SPECKS = null;
  const specks = () => { if (!SPECKS) { const N = 128, c = canvasOf(N, N), x = c.getContext('2d'), im = x.createImageData(N, N), r = seeded(313); for (let k = 0; k < N * N; k++) { const v = r() ** 4 * 170; im.data[k * 4] = v; im.data[k * 4 + 1] = v * .8; im.data[k * 4 + 2] = v * .62; im.data[k * 4 + 3] = 255; } x.putImageData(im, 0, 0); SPECKS = c; } return SPECKS; };
  const speckFill = g => { if (!SPECK_FILL) { SPECK_FILL = g.createPattern(specks(), 'repeat'); SPECK_FILL.setTransform?.(new DOMMatrix().scale(.12)); } return SPECK_FILL; };
  function tissueOutline(g, cell) {
    const p = cell.p;
    g.moveTo(p[0], p[1]);
    for (let i = 0; i < p.length; i += 2) {
      const j = (i + 2) % p.length;
      const b = i * 2;
      g.bezierCurveTo(cell.bends[b], cell.bends[b + 1], cell.bends[b + 2], cell.bends[b + 3], p[j], p[j + 1]);
    }
    g.closePath();
  }
  // Cytoplasm and nuclei use a soft optical section, with depth and local variation
  // inside the membrane. The same section and highlights follow the tissue as it turns.
  function cellRelief(g, cl, ink, k, alpha, nuclearContrast) {
    const { cx, cy, out, nuc: n } = cl;
    const amount = ease((cl.inr * k - 3) / 9);
    if (!amount) return;
    g.globalAlpha = alpha * amount;
    const light = g.createRadialGradient(n ? n.x - .6 * n.r : cx - .38 * cl.inr, n ? n.y + .75 * n.ry : cy + .24 * cl.inr, 0, cx, cy, out);
    light.addColorStop(0, 'rgba(255,239,215,.46)');
    light.addColorStop(.45, 'rgba(250,206,174,.12)');
    light.addColorStop(1, 'rgba(96,57,50,.32)');
    g.fillStyle = light; g.beginPath(); tissueOutline(g, cl); g.fill();
    const bundles = amount * ease((cl.inr * k - 5) / 14);
    if (bundles > .01) {
      g.beginPath();
      const fibers = cl.fibers;
      for (let i = 0; i < fibers.length; i += 6) {
        g.moveTo(fibers[i], fibers[i + 1]); g.quadraticCurveTo(fibers[i + 2], fibers[i + 3], fibers[i + 4], fibers[i + 5]);
      }
      g.globalAlpha = .39 * bundles * alpha; g.strokeStyle = '#ad7562';
      g.lineWidth = Math.max(.8 / k, .23); g.stroke();
      g.globalAlpha = .70 * bundles * alpha; g.strokeStyle = '#f5d3b5';
      g.lineWidth = Math.max(.55 / k, .11); g.stroke();
    }
    if (!n || !nuclearContrast || n.r * k < 1) return;
    g.globalAlpha = alpha * amount * nuclearContrast * ease((n.r * k - 1) / 2);
    g.beginPath(); nuclearOutline(g, cl);
    const nucleus = g.createRadialGradient(n.x - .26 * n.r, n.y + .2 * n.ry, 0, n.x, n.y, n.r);
    nucleus.addColorStop(0, 'rgba(247,218,207,.48)');
    nucleus.addColorStop(.58, 'rgba(175,141,131,.19)');
    nucleus.addColorStop(.88, 'rgba(95,59,64,.34)');
    nucleus.addColorStop(1, 'rgba(219,187,171,.35)');
    g.fillStyle = nucleus; g.fill();
    const micro = ease((n.r * k - 6) / 10);
    if (!micro) return;
    g.globalAlpha = alpha * amount * nuclearContrast * micro * .49;
    g.fillStyle = ink.nucleolus; g.beginPath();
    for (let i = 0; i < cl.chromatin.length; i += 3) {
      const x = cl.chromatin[i], y = cl.chromatin[i + 1], r = cl.chromatin[i + 2];
      g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU);
    }
    g.fill();
  }
  // Asymmetric nuclear contours follow the same axes as the ellipsoid cut. The side-trip
  // nucleus retains its exact projected ellipse so the microscope and 3D views register.
  function nuclearOutline(g, cl) {
    const n = cl.nuc;
    if (cl.q.neighbor) { g.moveTo(n.x + n.ux, n.y + n.uy); g.ellipse(n.x, n.y, n.r, n.ry, n.a, 0, TAU); return; }
    const vx = -n.uy * n.ry / n.r, vy = n.ux * n.ry / n.r;
    const x = (u, v) => n.x + u * n.ux + v * vx, y = (u, v) => n.y + u * n.uy + v * vy;
    const dent = .22 + .56 * cl.q.h2;
    g.moveTo(x(.98, 0), y(.98, 0));
    g.bezierCurveTo(x(1, .58), y(1, .58), x(.42, 1.05), y(.42, 1.05), x(-.14, .96), y(-.14, .96));
    g.bezierCurveTo(x(-.72, .88), y(-.72, .88), x(-1.04, .51), y(-1.04, .51), x(-.97, -.07), y(-.97, -.07));
    g.bezierCurveTo(x(-.92, -.66), y(-.92, -.66), x(-.47, -1.12), y(-.47, -1.12), x(.05, -.94), y(.05, -.94));
    g.bezierCurveTo(x(.56, -dent), y(.56, -dent), x(.91, -.70), y(.91, -.70), x(.98, 0), y(.98, 0)); g.closePath();
  }
  const SEEN = [];
  function drawSection(g, c, M, box, k, a, cell, nuclearContrast) {
    const z = c.z, I = tissueInk, [x0, y0, x1, y1] = box;
    const seam = .32 - .10 * ease((z - 55) / 16);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = a;
    // (The plane's mean under it, over the whole canvas: far turned, a plane does not reach every corner of the frame.)
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = I.mean; g.fillRect(0, 0, g.canvas.width, g.canvas.height); g.restore();
    g.save(); g.transform(M[0], M[1], M[2], M[3], M[4], M[5]); g.lineJoin = 'round'; g.lineCap = 'round';
    g.fillStyle = I.wall; g.fillRect(x0, y0, x1 - x0, y1 - y0);
    SEEN.length = 0; for (const cl of c.cells) if (cl.cx + cl.out > x0 && cl.cx - cl.out < x1 && cl.cy + cl.out > y0 && cl.cy - cl.out < y1) SEEN.push(cl);
    for (let band = 0; band < 3; band++) { g.fillStyle = I.body[band]; g.beginPath(); for (const cl of SEEN) if (cl.band === band && !cl.q.melanocyte) tissueOutline(g, cl); g.fill(); }
    if (z > 62) { g.fillStyle = I.pale; g.beginPath(); for (const cl of SEEN) if (cl.q.melanocyte) tissueOutline(g, cl); g.fill(); }
    {
      // The cytoplasm's grain, once a speck is a pixel or so.
      const grain = ease((k - 2) / 4);
      if (grain > .02) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = a * .17 * grain; g.fillStyle = speckFill(g); g.fillRect(x0, y0, x1 - x0, y1 - y0); g.globalCompositeOperation = 'source-over'; }
    }
    g.globalAlpha = a * nuclearContrast; g.fillStyle = I.nucleus; g.beginPath(); for (const cl of SEEN) if (cl.nuc) nuclearOutline(g, cl); g.fill();
    {
      for (const cl of SEEN) cellRelief(g, cl, I, k, a, nuclearContrast);
      // In focus: each nucleus's envelope, a nucleolus or two, and what the cells of this layer carry.
      g.globalAlpha = a * nuclearContrast * .65; g.strokeStyle = I.rim; g.lineWidth = Math.max(1 / k, .12); g.beginPath(); for (const cl of SEEN) if (cl.nuc) nuclearOutline(g, cl); g.stroke();
      const fine = ease((k - 2) / 4);
      if (fine > .02) { g.globalAlpha = a * nuclearContrast * fine * .85; g.fillStyle = I.nucleolus; g.beginPath();
        for (const cl of SEEN) { const n = cl.nuc; if (!n || cl.q.melanocyte) continue; for (let m = 0; m < 1 + (cl.q.h > .5); m++) { const u = (cl.q.h2 + m * .4) * TAU, x = n.x + Math.cos(u) * n.r * .35, y = n.y + Math.sin(u) * n.r * .3, r = n.r * (m ? .075 : .10 + .032 * cl.q.h); g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); } }
        g.fill(); }
      if (z < 37) {
        // Keratohyalin granules: squares while they are under a pixel and a half (far cheaper, and no different to the eye).
        const dots = ease((k - 1.2) / 1.6);
        if (dots > .02) { g.globalAlpha = a * dots * .7; g.fillStyle = I.granule; g.beginPath();
          for (const cl of SEEN) { const d = cl.dots; if (!d || cl.cap) continue; for (let i = 0; i < d.length; i += 3) { const r = d[i + 2]; if (r * k < .5) continue; if (r * k < 1.5) g.rect(d[i] - r * .9, d[i + 1] - r * .9, r * 1.8, r * 1.8); else { g.moveTo(d[i] + r, d[i + 1]); g.arc(d[i], d[i + 1], r, 0, TAU); } } }
          g.fill(); }
      }
      if (z > 62) {
        g.globalAlpha = a * .3; g.fillStyle = I.melanin; g.beginPath(); for (const cl of SEEN) { const m = cl.cap; if (m) { g.moveTo(m.x + Math.cos(m.a) * m.r, m.y + Math.sin(m.a) * m.r); g.ellipse(m.x, m.y, m.r, m.ry, m.a, 0, TAU); } } g.fill();
        const dots = ease((k - 7) / 9);
        if (dots > .02) { g.globalAlpha = a * dots * .75; g.beginPath(); for (const cl of SEEN) { const d = cl.dots; if (!d || !cl.cap) continue; for (let i = 0; i < d.length; i += 3) { const r = d[i + 2]; if (r * k < 1.5) g.rect(d[i] - r * .9, d[i + 1] - r * .9, r * 1.8, r * 1.8); else { g.moveTo(d[i] + r, d[i + 1]); g.arc(d[i], d[i + 1], r, 0, TAU); } } } g.fill(); }
      }
    }
    // The seams between the cells: as wide as they are, and never drawn under a pixel wide
    // (fainter instead, so a seam weighs the same in the picture at every width) nor, close in,
    // over a few pixels (two membranes and the gap between them are far finer than that).
    const wide = seam * k;
    g.globalAlpha = a * Math.min(1, wide / SHARP_PX) * .65; g.strokeStyle = I.wall; g.lineWidth = clamp(wide, SHARP_PX, SEAM_MOST) / k;
    g.beginPath(); for (const cl of SEEN) tissueOutline(g, cl); g.stroke();
    const joined = ease((k * .8 - 1.35) / 1.4);
    if (joined > .01) {
      g.globalAlpha = a * joined * .59; g.strokeStyle = I.bridge; g.lineWidth = Math.max(.16, .82 / k); g.beginPath();
      for (const cl of SEEN) {
        const b = cl.bridges;
        for (let i = 0; i < b.length; i += 4) { g.moveTo(b[i], b[i + 1]); g.lineTo(b[i + 2], b[i + 3]); }
      }
      g.stroke();
    }
    for (const f of c.furrows) {
      if (Math.min(f[0], f[2], f[4]) - f[6] > x1 || Math.max(f[0], f[2], f[4]) + f[6] < x0 || Math.min(f[1], f[3], f[5]) - f[6] > y1 || Math.max(f[1], f[3], f[5]) + f[6] < y0) continue;
      g.strokeStyle = I.furrow;
      for (let n = 0; n < 2; n++) { g.globalAlpha = a * (n ? .8 : .35) * f[7]; g.lineWidth = 2 * f[6] * (n ? .85 : 1.25); g.beginPath(); g.moveTo(f[0], f[1]); g.quadraticCurveTo(f[2], f[3], f[4], f[5]); g.stroke(); }
    }
    if (z > 62) {
      // The papillary dermis where the plane cuts the papillae: loose connective tissue, paler and
      // pinker than the cells that ring it, and in each the top of its capillary loop.
      g.globalAlpha = a;
      for (let n = 0; n < PAPILLAE.length; n++) {
        const p = PAPILLAE[n], r = papillaAt(p, z); if (p[0] + r < x0 || p[0] - r > x1 || p[1] + r < y0 || p[1] - r > y1) continue;
        g.fillStyle = I.dermis; g.beginPath(); g.arc(p[0], p[1], r, 0, TAU); g.fill();
        g.save(); g.clip(); g.globalAlpha = a * .45; g.strokeStyle = I.fiber; g.lineWidth = Math.max(.8 / k, .22); g.beginPath();
          for (const f of FIBERS) if (f.n === n) { g.moveTo(f.p[0], f.p[1]); for (let i = 2; i < f.p.length; i += 2) g.lineTo(f.p[i], f.p[i + 1]); }
          g.stroke(); g.globalAlpha = a;
        // The loop's top, within a few micrometers of the plane: the vessel's wall, its lumen, red blood cells in single file, seen edge on.
        const loop = LOOPS[n]; g.strokeStyle = I.vessel; g.lineWidth = 8.4; g.beginPath(); for (let i = 9; i <= 23; i++) i === 9 ? g.moveTo(loop[i][0], loop[i][1]) : g.lineTo(loop[i][0], loop[i][1]); g.stroke();
        g.strokeStyle = I.lumen; g.lineWidth = 7; g.stroke();
        g.strokeStyle = I.blood; g.lineWidth = 2.1; g.beginPath(); for (const i of [11, 16, 21]) { const q = loop[i], dx = loop[i + 1][0] - loop[i - 1][0], dy = loop[i + 1][1] - loop[i - 1][1], l = Math.hypot(dx, dy) || 1; g.moveTo(q[0] - dy / l * 2.6, q[1] + dx / l * 2.6); g.lineTo(q[0] + dy / l * 2.6, q[1] - dx / l * 2.6); } g.stroke(); g.restore();
      }
      if (z > 66 && MELANOCYTE[0] + 26 > x0 && MELANOCYTE[0] - 26 < x1 && MELANOCYTE[1] + 26 > y0 && MELANOCYTE[1] - 26 < y1) {
        // The melanocyte's dendrites: thin, tapering, forking once or twice, carrying melanin out between the basal cells.
        g.strokeStyle = I.melanin;
        for (let w = 0; w < 3; w++) { g.globalAlpha = a * ease((z - 66) / 5) * .4; g.lineWidth = Math.max(1 / k, [.34, .22, .12][w]); g.beginPath();
          for (const arm of MELANOCYTE_ARMS) for (let m = 1; m < arm.length; m++) { const wd = arm[m][2]; if ((wd > .4 ? 0 : wd > .2 ? 1 : 2) !== w) continue; g.moveTo(arm[m - 1][0], arm[m - 1][1]); g.lineTo(arm[m][0], arm[m][1]); }
          g.stroke(); }
      }
    }
    g.restore();
    // The dividing cell, rounded up among the basal cells: round on the screen however the view is turned.
    if (cell.r > .4) drawCell(g, cell, a);
  }
  // The dividing cell's body: its cytoplasm a little clearer than its neighbors', its rim catching
  // the light; and, until the plane is sharp enough for the chromosomes themselves (see mitosis),
  // the metaphase plate as the dark band it is from here.
  function drawCell(g, cell, a) {
    const { x, y, r, ink } = cell;
    g.globalAlpha = a;
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, rgb(ink)); gr.addColorStop(.86, rgb(ink, .985)); gr.addColorStop(.975, rgb(ink, 1.07)); gr.addColorStop(1, rgb(ink, .95)); g.fillStyle = gr;
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    // (and the seam between it and its neighbors, as between any two cells)
    g.strokeStyle = cell.seam; g.lineWidth = clamp(cell.wide, SHARP_PX, SEAM_MOST); g.globalAlpha = a * Math.min(1, cell.wide / SHARP_PX); g.stroke();
    if (cell.plate > .01) {
      g.fillStyle = PLATE_INK;
      for (const [grow, al] of [[1.25, .3], [.9, .5]]) { g.globalAlpha = a * cell.plate * al; g.beginPath(); g.ellipse(cell.px, cell.py, cell.r1 * grow, Math.max(cell.r2, r * .06) * grow, cell.th, 0, TAU); g.fill(); }
    }
  }
  const PLATE_INK = '#4a2a42';
  // A blurred picture is drawn small and enlarged smoothly (a true blur in every browser: Safari
  // has no canvas filter), in steps of at most three times, so that it spreads round and shows no
  // squares. `draw` gets a context that maps as ctx does, f times smaller. Two small canvases are
  // kept and reused, each never over half the frame each way, and given back to the browser in a
  // frame that did not use them.
  let HAZE = null, HAZE2 = null, hazeUsed = false, haze2Used = false;
  const hazeFit = (c, W, H) => { if (c.width < W || c.height < H) { c.width = Math.max(c.width, W); c.height = Math.max(c.height, H); } return c.getContext('2d'); };
  function blurred(ctx, f, draw, op = 'lighter', alpha = 1) {
    if (alpha < .004) return;
    f = Math.max(2, f);
    const m = ctx.getTransform(), cw = ctx.canvas.width, ch = ctx.canvas.height, n = f <= 3.2 ? 1 : f <= 10 ? 2 : 3, e = f ** (1 / n);
    HAZE ??= canvasOf(1, 1); hazeUsed = true; if (n > 1) { HAZE2 ??= canvasOf(1, 1); haze2Used = true; }
    // The canvases take turns, so that the last step is always out of HAZE.
    let from = n === 2 ? HAZE2 : HAZE, s = f, W = Math.ceil(cw / s) + 1, H = Math.ceil(ch / s) + 1;
    const g = hazeFit(from, W, H); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, W, H);
    g.beginPath(); g.rect(0, 0, W, H); g.clip(); g.setTransform(m.a / s, m.b / s, m.c / s, m.d / s, m.e / s, m.f / s); draw(g); g.restore();
    for (let step = 1; step < n; step++) {
      const to = from === HAZE ? HAZE2 : HAZE, s2 = s / e, W2 = Math.ceil(cw / s2) + 1, H2 = Math.ceil(ch / s2) + 1, t = hazeFit(to, W2, H2);
      t.setTransform(1, 0, 0, 1, 0, 0); t.globalCompositeOperation = 'copy'; t.globalAlpha = 1; t.imageSmoothingEnabled = true; t.imageSmoothingQuality = 'low';
      t.drawImage(from, 0, 0, W, H, 0, 0, W * e, H * e); t.globalCompositeOperation = 'source-over';
      from = to; s = s2; W = W2; H = H2;
    }
    // (Plain smoothing: enlarged in steps it is as smooth as the costlier kinds, which take three times as long to draw and which Safari does not have.)
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = op; ctx.globalAlpha = alpha; ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'low';
    ctx.drawImage(from, 0, 0, W, H, 0, 0, W * s, H * s); ctx.restore();
  }
  // Collagen in the papillae: fine, loose fibers, [papilla, points x, y, …] in the basal plane.
  const FIBERS = (() => { const random = seeded(9191), out = [];
    for (const [n, p] of PAPILLAE.entries()) for (let k = 0; k < 22; k++) { const a = random() * Math.PI, r = random() * 11, c = random() * TAU, x = p[0] + Math.cos(c) * r, y = p[1] + Math.sin(c) * r, l = 6 + 12 * random(), pts = [];
      for (let m = 0; m <= 12; m++) { const t = m / 12 - .5, X = x + Math.cos(a) * l * t + Math.sin(t * 5 + k + n) * .8, Y = y + Math.sin(a) * l * t + Math.cos(t * 4 + k) * .8; if (Math.hypot(X - p[0], Y - p[1]) < papillaAt(p, 71) - .6) pts.push(X, Y); }
      if (pts.length > 4) out.push({ n, p: pts }); }
    return out; })();

  // Follow the columns of dead, flattened cells between the exposed flakes and
  // the first living layer. Interpolating adjacent layers keeps their shared
  // boundaries registered while the focus moves through a cell's thickness.
  function drawCorneumSection(g, B, view, focal, alpha) {
    const layer = clamp((focal - CORNEUM[0].z) / 1.15, 0, CORNEUM.length - 1);
    const i = Math.floor(layer), a = CORNEUM[i], b = CORNEUM[Math.min(i + 1, CORNEUM.length - 1)], t = layer - i;
    const dx = mix(a.dx,b.dx,t), dy = mix(a.dy,b.dy,t), scale = mix(a.k,b.k,t);
    const z = -mix(a.z,b.z,t), M = planeMap(B,z), sight = sightAt(B,view,z);
    const box = planeBox(M,view,sight,sight.R * 2.6);
    const flakes = flakesIn((box[0]-dx)/scale, (box[1]-dy)/scale, (box[2]-dx)/scale, (box[3]-dy)/scale);
    g.save();
    g.globalCompositeOperation = 'source-over';
    g.transform(...M); g.translate(dx,dy); g.scale(scale,scale); g.lineJoin = 'round';
    const k = B.px * scale;
    for (const f of flakes) {
      g.beginPath();
      for (const [j, pt] of f.cell.entries()) {
        if (j) g.lineTo(pt[0],pt[1]); else g.moveTo(pt[0],pt[1]);
      }
      g.closePath();
      g.fillStyle = f.tilt > 0 ? '#ecd3b8' : '#8d5e48';
      g.globalAlpha = alpha * (.07 + .16 * Math.abs(f.tilt)); g.fill();
      g.strokeStyle = '#845d47'; g.lineWidth = Math.max(.38,.75 / k);
      g.globalAlpha = alpha * .30; g.stroke();
    }
    g.restore();
  }

  function epidermis(B, t, view) {
    if (HAZE2 && !haze2Used && HAZE2.width > 1) HAZE2.width = HAZE2.height = 1;
    haze2Used = false;
    // The tissue stays round the dividing cell for as long as any of it is in the frame (no dark
    // void round the cell); it gives way only below the reach of light, where the molecules take over.
    const S = view.S, focal = depthOf(view.C), show = 1 - molecularAt(S), cover = surfaceOn(S, focal);
    // (Only once the dive has begun: further out the frame's middle is not on the hand at all.)
    if (show < .01 || cover > .995 || focal < .3 || S > DIVE[0] * 1.3) return;
    const mid = B.pl.local(SKIN.M), k = B.px, cs = B.pl.s(mid), A0 = show * B.alpha, sharpB = basalSharp(focal, k);
    // Once the dividing cell covers the whole frame, none of the tissue round it can be seen.
    const cr = MCELL * k * cs[3], hidden = Math.hypot(Math.max(cs[0], view.w - cs[0]), Math.max(cs[1], view.h - cs[1])) < cr * .97;
    // Move the section through the solid tissue. At intermediate depths each cell is the
    // actual intersection of its 3D body and this plane, so every border belongs to two cells.
    // Reach the top of the granular layer before crossing any of its nuclei.
    // Above it the first section is a background of cell outlines under the corneocytes.
    const z = Math.round(clamp(focal, 17, 71) * 32) / 32;
    // The dividing cell, as the basal plane draws it: where it is on the screen, its color, and its plate seen from here.
    const N = mul(view.R, SKIN.spindle), kk = k * cs[3], plate = [.8, 3.9, 3.9], bx = [N[0] * plate[0] * kk, N[1] * plate[1] * kk, N[2] * plate[2] * kk], by = [-N[3] * plate[0] * kk, -N[4] * plate[1] * kk, -N[5] * plate[2] * kk];
    const xx = dot(bx, bx), xy = dot(bx, by), yy = dot(by, by), mm = (xx + yy) / 2, dd = Math.sqrt(((xx - yy) / 2) ** 2 + xy * xy);
    const cell = { x: cs[0], y: cs[1], r: cr * Math.sqrt(Math.max(0, 1 - ((71 - z) / MCELL) ** 2)), ink: cellInk(S), seam: tissueInk.wall, wide: .3 * kk, px: cs[0], py: cs[1], r1: Math.sqrt(mm + dd), r2: Math.sqrt(Math.max(0, mm - dd)), th: .5 * Math.atan2(2 * xy, xx - yy), plate: (1 - plateShows(focal, cr)) * narrowing(S, 1.4e-4, 6e-5) };
    const cornified = 1 - ease((focal - 9) / 13);
    B.f(mid, ctx => {
      if (!PAINT) return;
      if (hidden) { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = A0; ctx.fillStyle = rgb(cell.ink); ctx.fillRect(0, 0, view.w, view.h); return; }
      if (cornified < .999) {
        const M = planeMap(B, -z), sight = sightAt(B, view, -z), box = planeBox(M, view, sight, sight.R * 2.6);
        drawSection(ctx, cutOf(z, box), M, box, k, A0, cell, ease((focal - 17) / 4.5));
      }
      if (cornified > .001) {
        ctx.globalAlpha = A0 * cornified; ctx.fillStyle = TONE_INK; ctx.fillRect(0,0,view.w,view.h);
      }
      ctx.globalAlpha = 1;
    });
    // The outer relief can be out of focus while the cell edges immediately
    // beneath it are sharp. Composite those edges over the blurred surface at
    // its own depth, still behind the raised flakes and the objects in the air.
    const edgeFocus = cornified * ease((focal - .3) / 7);
    if (edgeFocus > .002) {
      const sight = sightAt(B,view,0);
      B.f([sight.x,sight.y,0], ctx => {
        if (PAINT) drawCorneumSection(ctx, B, view, focal, A0 * edgeFocus);
      }, -.1);
    }
    // Each layer named at a fixed point of its own while the focus is in it.
    const within = { corneum: ease((focal - 2) / 3) * (1 - ease((focal - 14) / 4)), granular: ease((focal - 15) / 4) * (1 - ease((focal - 31) / 5)),
      spinous: ease((focal - 38) / 5) * (1 - ease((focal - 57) / 5)), basal: ease((focal - 63) / 4) * (1 - narrowing(S, 1.7e-5, 1.2e-5)) };
    for (const [kind, at, text, size] of [['corneum', [-14, 10, -12], 'Stratum corneum · dead cells, about 18 µm deep', 1.2e-4], ['granular', [10, -9, -24], 'Granular layer · cells filling with keratin', 8e-5],
      ['spinous', [9, -7, -48], 'Spinous layer · cells joined by desmosomes', 5e-5], ['basal', [mid[0] - 9, mid[1] - 8, -71], 'Basal layer · where new skin cells are made', 2.4e-5]])
      if (within[kind] > .02) B.name(at, text, { focus: within[kind] * show * (1 - cover), leader: true, size, priority: kind === 'basal' });
    if (sharpB > .02) {
      const M2 = B.as(B.alpha * show * sharpB);
      // A melanocyte among the basal cells, its branches reaching between them; the neighbor, a
      // basal cell between divisions, whose nucleus the side trip to the nuclear pore goes into;
      // and the capillary loop in the papilla beside them.
      M2.name([...MELANOCYTE, -71], 'Melanocyte · makes the skin’s pigment', { focus: focusAt(2.4e-5, S), leader: true, size: 1.2e-5 });
      M2.name([NEIGHBOR_NUCLEUS.x + 1.5, NEIGHBOR_NUCLEUS.y + 1.2, -71], 'Neighboring basal cell · not dividing', { focus: focusAt(1.5e-5, S), leader: true, size: 1e-5 });
      const far = 1 - narrowing(S, 2.2e-5, 1.4e-5);
      M2.name([LOOP[16][0], LOOP[16][1], -71], 'Capillary loop in a dermal papilla', { focus: focusAt(2.4e-5, S) * far, leader: true, size: 1.6e-5 });
      M2.name([LOOP[11][0], LOOP[11][1], -71], 'Red blood cell · about 7.5 µm', { focus: focusAt(1.5e-5, S) * far, leader: true, size: 9e-6 });
    }
  }
  // ── the dividing cell: metaphase ──
  // Seen as it is, unstained (see mitosis): rounded up among its neighbors in the basal layer, no
  // nuclear envelope, the chromosomes dense and dark on the plate, the spindle faint. Measured: the cell rounded up
  // to about 12.5 µm (BioNumbers 108894); the spindle 9.0 ± 1.7 µm from pole to pole in human
  // (HeLa) cells, about 9 microtubules in each kinetochore fibre, compact at the kinetochore and
  // broader toward the pole, about half of them reaching the pole, the others ending on the way,
  // and sister kinetochores about 1.1 µm apart (Kiewisz and others, eLife 2022); a microtubule
  // 25 nm across; centrioles about 250 nm across and 500 nm long, a pair at right angles in each
  // centrosome (Winey and O'Toole, Phil. Trans. R. Soc. B 2014); mitochondria cut into short
  // pieces in mitosis (Taguchi and others, J. Biol. Chem. 2007) and the endoplasmic reticulum a
  // continuous network of short branched tubules (Puhka and others, J. Cell Biol. 2007); in
  // prometaphase rosettes, smaller chromosomes nearer the middle (Bolzer and others, PLoS Biol. 2005). Where each chromosome lies and how it bends, and every fibre, is drawn.
  // The other 45 chromosomes of a man (22 pairs, X and Y; one chromosome 2 is the detailed
  // model): GRCh38 lengths in millions of base pairs, and the centromere's place as a fraction
  // of the length from the short arm's end (from the standard karyotype, rounded).
  const KARYOTYPE = [[248.9,.48],[242.2,.39],[198.3,.47],[190.2,.27],[181.5,.27],[170.8,.38],[159.3,.38],[145.1,.32],[138.4,.33],[133.8,.31],[135.1,.39],[133.3,.27],
    [114.4,.15],[107.0,.16],[102.0,.17],[90.3,.41],[83.3,.31],[80.4,.27],[58.6,.45],[64.4,.43],[46.7,.24],[50.8,.25]];
  const MCELL = 6.25, POLE = 4.5, AXIS_X = [1, 0, 0];
  // A point of the chromosome model (nanometers) in the spindle's frame (micrometers): x along
  // the spindle, the plate in y and z.
  const toSpindle = p => times(apply(T3(SKIN.spindle), sub(molecularPoint(p), SKIN.M)), 1e6);
  const METAPHASE = (() => {
    const list = [];
    KARYOTYPE.forEach(([bp, cen], n) => { for (let copy = 0; copy < 2; copy++) if (!(n === 1 && copy === 0)) list.push({ n: n + 1, bp, cen }); });
    list.push({ n: 'X', bp: 156.0, cen: .39 }, { n: 'Y', bp: 57.2, cen: .29 });
    // Lengths in micrometers: chromosome 1 is about 5 µm in mitosis.
    for (const c of list) c.len = 5 * c.bp / 248.9;
    const random = seeded(4646);
    // Chromosome 2: the middle of its pair along its length, its centromere and its kinetochores.
    const pair2 = chromosome.arms[0].sections.map((s, i) => times(add(toSpindle(s.p), toSpindle(chromosome.arms[1].sections[i].p)), .5));
    const cen2 = toSpindle(chromosome.centromere), face2 = chromosome.kinetochores.map(toSpindle);
    const kin2 = face2.map(f => add(f, times(unit(sub(f, cen2)), .24)));
    // What is already in the plate, in squares of 0.6 µm: room is the distance to the nearest,
    // counting half of it along the spindle (the sisters of a pair lie that way).
    const grid = new Map(), G = .6, at = (y, z) => (Math.floor(y / G) + 64) * 256 + Math.floor(z / G) + 64;
    const occupy = p => { const k = at(p[1], p[2]); let b = grid.get(k); if (!b) grid.set(k, b = []); b.push(p); };
    const room = p => { let m = 9; const gy = Math.floor(p[1] / G) + 64, gz = Math.floor(p[2] / G) + 64;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of grid.get((gy + a) * 256 + gz + b) || []) m = Math.min(m, Math.hypot((p[0] - q[0]) * .5, p[1] - q[1], p[2] - q[2]));
      return m; };
    pair2.forEach(occupy);
    // None stands between chromosome 2 and the eye in the view the zoom arrives with.
    const eye = unit(apply(T3(SKIN.spindle), apply(T3(DEEP), [0, 0, 1])));
    // An arm grows out from the centromere through the plate, bending as it goes; where it
    // reaches the edge of the spindle it bends toward a pole, and it stays inside the cell.
    const grow = (c0, phi, l, bend, lift, sgn) => {
      const pts = [c0], steps = Math.max(2, Math.ceil(l / .2)), ds = l / steps;
      let p = c0, d = [0, Math.cos(phi), Math.sin(phi)];
      for (let k = 0; k < steps; k++) {
        const c = Math.cos(bend * ds), s = Math.sin(bend * ds);
        d = [d[0] + lift * ds, d[1] * c - d[2] * s, d[1] * s + d[2] * c];
        const rr = Math.hypot(p[1], p[2]);
        if (rr > 4.2) { const out = [0, p[1] / rr, p[2] / rr], o = dot(d, out); if (o > 0) d = add(sub(d, times(out, o * .7)), [sgn * o * .7, 0, 0]); }
        d = unit(d); p = add(p, times(d, ds));
        const m = Math.hypot(...p); if (m > 5.35) p = times(p, 5.35 / m);
        pts.push(p);
      }
      return pts;
    };
    const placed = [];
    list.sort((a, b) => b.len - a.len);
    for (const c of list) {
      const lq = c.len * c.cen, ll = c.len - lq;
      let best = null;
      for (let tries = 0; tries < 80; tries++) {
        const rc = .3 + 3.2 * Math.sqrt(random()) * (.45 + .55 * c.len / 5), th = random() * TAU;
        const c0 = [(random() - .5) * .45, Math.cos(th) * rc, Math.sin(th) * rc];
        const sgn = random() < .5 ? -1 : 1, bend = (random() - .5) * .7, lift = (random() - .5) * .5;
        let pl, ps;
        // Most stand as a V, both arms out from the middle of the spindle; some lie across it.
        if (random() < .62 || c.cen < .2) { const v = c.cen < .2 ? .15 + .25 * random() : .3 + .55 * random(), turn = (random() - .5) * .9; pl = th + turn + v; ps = th + turn - v; }
        else { pl = th + (random() < .5 ? 1 : -1) * Math.PI / 2 + (random() - .5) * .8; ps = pl + Math.PI; }
        const long = grow(c0, pl, ll, bend, lift, sgn), short = grow(c0, ps, lq, -bend, lift, sgn), pts = [...short.slice(1).reverse(), ...long];
        let near = 9, front = 0;
        for (const p of pts) {
          near = Math.min(near, room(p));
          for (let i = 0; i < pair2.length; i += 3) { const d = sub(p, pair2[i]), al = dot(d, eye); if (al > 0) { const lat = Math.hypot(...sub(d, times(eye, al))); if (lat < .85) front = Math.max(front, .85 - lat); } }
        }
        const score = Math.min(near, .62) - front * 3;
        if (!best || score > best.score) best = { score, pts, ci: short.length - 1 };
        if (near >= .62 && !front) break;
      }
      best.pts.forEach(occupy);
      // Its two sisters, either side of the pair's axis across the plate (toward each pole),
      // pressed together and pinched in at the centromere, as chromosome 2 is.
      // Points about 0.4 µm apart are enough: the bands between them keep the outline exact.
      const keep = best.pts.map((_, i) => i).filter(i => i % 2 === best.ci % 2 || i === 0 || i === best.pts.length - 1);
      const pts = keep.map(i => best.pts[i]), ci = keep.indexOf(best.ci), n = pts.length, arc = [0];
      for (let i = 1; i < n; i++) arc.push(arc[i - 1] + Math.hypot(...sub(pts[i], pts[i - 1])));
      const offs = pts.map((_, i) => { const t = unit(sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)])); return unit(sub(AXIS_X, times(t, dot(AXIS_X, t)))); });
      const seed = placed.length * 31 + 5;
      const sisters = [-1, 1].map(side => {
        const P = [], R = [];
        pts.forEach((p, i) => { const f = ease(Math.abs(arc[i] - arc[ci]) / .55); P.push(add(p, times(offs[i], side * (.15 + .12 * f)))); R.push((.135 + .135 * f) * (1 + .06 * Math.sin(i * 1.7 + side + seed))); });
        const T = makeTube(P, R, 1, seed + side);
        return makeTube(P, R, Math.min(1100, Math.round(T.area / .01)), seed + side);
      });
      const cen = pts[ci], kin = [-1, 1].map(side => add(cen, times(offs[ci], side * .53)));
      placed.push({ ...c, pts, ci, cen, sisters, kin, face: [-1, 1].map(side => add(cen, times(offs[ci], side * .28))) });
    }
    return { list: placed, kin2, face2, cen2 };
  })();
  // The spindle's microtubules, as curves in the spindle's frame (micrometers).
  const SPINDLE = (() => {
    const random = seeded(77), poles = [[-POLE, 0, 0], [POLE, 0, 0]];
    const jit = r => { const d = unit([random() - .5, random() - .5, random() - .5]); return times(d, r * Math.sqrt(random())); };
    // Quadratic curves, each with a slight waviness of its own (their tortuosity is about 1.1).
    const curve = (a, c, b, upto = 1, n = 8) => { const w = jit(.06), ph = random() * TAU;
      return Array.from({ length: n + 1 }, (_, k) => { const t = upto * k / n, u = 1 - t, e = Math.sin(t * 9 + ph) * Math.sin(Math.PI * t); return add(add(add(times(a, u * u), times(c, 2 * u * t)), times(b, t * t)), times(w, e)); }); };
    const outward = p => { const r = Math.hypot(p[1], p[2]); return r > .01 ? [0, p[1] / r, p[2] / r] : [0, 1, 0]; };
    // A fibre from every kinetochore to its pole, bowed out as the spindle is barrel-shaped.
    const fibres = [];
    const kinetochores = [...METAPHASE.list.flatMap(m => m.kin.map((k, i) => ({ k, side: i }))), ...METAPHASE.kin2.map((k, i) => ({ k, side: i, mine: true }))];
    for (const { k, side, mine } of kinetochores) {
      const pole = poles[side], rr = Math.hypot(k[1], k[2]), ctrl = add(add(times(k, .55), times(pole, .45)), times(outward(k), .12 + .1 * rr));
      const strands = [];
      for (let j = 0; j < 9; j++) strands.push(curve(add(k, jit(.07)), add(ctrl, jit(.2)), add(pole, jit(.4)), j % 2 ? .5 + .45 * random() : 1));
      fibres.push({ k, side, mine, axis: curve(k, ctrl, pole), strands });
    }
    // Others from each pole reach past the plate and overlap with the other pole's.
    const overlap = [];
    for (const side of [-1, 1]) for (let j = 0; j < 44; j++) {
      const r = .3 + 3.6 * Math.sqrt(random()), a = random() * TAU, end = [-side * (.3 + 1.4 * random()), Math.cos(a) * r, Math.sin(a) * r];
      const pole = poles[side === -1 ? 0 : 1], start = add(pole, jit(.35)), ctrl = add(times(add(start, end), .5), times(outward(end), .1 + .12 * r));
      overlap.push(curve(start, ctrl, end));
    }
    // Astral ones from each pole out toward the cell's surface, many reaching it.
    const astral = [];
    for (const side of [-1, 1]) { const pole = poles[side === -1 ? 0 : 1];
      for (const d of fib(110)) {
        const dir = [d[0] * side, d[1], d[2]]; if (dir[0] * side < .02) continue;
        const pd = dot(pole, dir), reach = -pd + Math.sqrt(pd * pd - dot(pole, pole) + 6.05 * 6.05), len = reach * (.5 + .5 * random());
        const end = add(pole, times(dir, len)), ctrl = add(add(pole, times(dir, len * .5)), jit(.25 * len));
        astral.push(curve(add(pole, jit(.3)), ctrl, end, 1, 6));
      }
    }
    return { poles, fibres, overlap, astral };
  })();
  // In the cytoplasm round the spindle: short mitochondria and pieces of the tubular endoplasmic reticulum.
  const CYTO = (() => {
    const random = seeded(909), inSpindle = p => { const u = p[0] / (POLE + .8), r = Math.hypot(p[1], p[2]); return Math.abs(u) < 1 && r < 4.9 * Math.sqrt(1 - u * u); };
    const inside = (lo, hi) => { for (;;) { const p = [random() * 2 - 1, random() * 2 - 1, random() * 2 - 1].map(v => v * hi), m = Math.hypot(...p); if (m < hi && m > lo && !inSpindle(p)) return p; } };
    const mito = [], er = [];
    while (mito.length < 90) { const p = inside(2, 5.8), d = unit([random() - .5, random() - .5, random() - .5]), l = random() < .4 ? .05 : .2 + .6 * random(); mito.push({ a: sub(p, times(d, l / 2)), b: add(p, times(d, l / 2)), w: .2 + .1 * random() }); }
    while (er.length < 45) {
      const p = inside(4.2, 5.9), r = Math.hypot(...p), out = times(p, 1 / r), t = unit(cross(out, [random() - .5, random() - .5, random() - .5])), l = .8 + 1.4 * random(), bend = (random() - .5) * 1.2, pts = [];
      for (let k = 0; k <= 6; k++) { const s = (k / 6 - .5) * l, q = add(add(p, times(t, s)), times(cross(out, t), bend * s * s)); pts.push(times(q, Math.min(5.95, r) / Math.hypot(...q))); }
      er.push(pts);
    }
    return { mito, er };
  })();
  const EXPLORER_AIR = add(SKIN.P0, times(SKIN.U, 7e-4)), EXPLORER_HAIR = add(SKIN.P0, add(times(SKIN.U, 1.6e-3), times(SKIN.T2, -4e-4)));
  // The air over the hand in the explorer (see NEAR): x to the right of the frame and y up it as
  // the zoom looks into the skin, z out of the skin toward the eye.
  const AIR_ROT = (() => { const R = fromQuat(Q_DIVE), Z = SKIN.U, r = [R[0], R[1], R[2]], X = unit(sub(r, times(Z, dot(r, Z)))); return columns(X, cross(Z, X), Z); })();
  // Skin-plane coordinates of the neutral camera's right and up vectors.
  // The hand mesh and the optical section share the same origin and orientation.
  const handTextureBasis = mul(T3(SKIN.rot), AIR_ROT);
  const EXPLORER_SCENES = [
    ['nearhand', EXPLORER_AIR, AIR_ROT, nearHand, 4e-3, 1e-6, true],
    ['tick', add(EXPLORER_AIR, apply(AIR_ROT, [-.0043,.00215,.00025])), mul(AIR_ROT, rotZ(.65)), blackleggedTick, .018, 1e-3, true],
    ['louse', add(EXPLORER_AIR, apply(AIR_ROT, [.00155,-.00272,.0005])), mul(AIR_ROT, rotZ(.27)), headLouse, .01, 1e-3, true],
    ['skin', SKIN.P0, SKIN.rot, skinSurface, 4e-3], ['epidermis', SKIN.P0, SKIN.rot, epidermis, 4e-5], ['mitosis', SKIN.M, SKIN.spindle, mitosis, 1.5e-5]
  ];
  // The dividing cell is drawn as it is, unstained, in the tissue's own colors (no fluorescence):
  // its cytoplasm added as light like the cells round it, a little brighter and more even (a
  // rounded-up mitotic cell is clearer than its flat neighbors, its rim catching the light); the
  // chromosomes dense, dark and purplish; the spindle's fibres faint lines a little brighter than
  // the cytoplasm round them (as they show by polarized-light and DIC microscopy).
  // (Painted over, not added, so where hundreds of them meet at a pole they do not add up to a glare.)
  const SPINDLE_INK = '#e8d0b8', FIBRE_INK = '#f1dcc6', KINETOCHORE_INK = '#8a5a6c';
  // The same, as a fluorescence microscope shows them (fluoAt): the field dark, the spindle's
  // tubulin green, the kinetochores red (antibody stains), the centrosomes bright at the poles.
  const FLUO = { spindle: '#2fd68a', fibre: '#5cf5ae', kinetochore: '#ff3d62', pole: '#7dffc4', centriole: '#e6fff2', field: '#04070b' };
  const FLUO_INKS = new Map();
  const fluoInks = S => { const f = Math.round(fluoAt(S) * 16); let p = FLUO_INKS.get(f); if (p) return p;
    const t = f / 16, m = (a, b) => hexMix(a, b, t);
    p = { t, spindle: m(SPINDLE_INK, FLUO.spindle), fibre: m(FIBRE_INK, FLUO.fibre), kinetochore: m(KINETOCHORE_INK, FLUO.kinetochore),
      pole: m('#1e1814', FLUO.pole) + 'ff', poleCore: m('#2a221c', '#d8fff0') + 'ff', centriole: m('#b8a690', FLUO.centriole), centriole2: m('#ad9a84', FLUO.centriole) };
    FLUO_INKS.set(f, p); return p; };
  // The plate shows as the plane in focus reaches the cell, once the cell is some tens of pixels across.
  // (Until then the basal plane draws the plate as the dark band it is from above, out of focus with its cell: see drawCell.)
  const plateShows = (focal, cellPx) => basalSharp(focal, cellPx / MCELL) * ease((cellPx - 30) / 40);
  function glowAt(B, c, r, inner, alpha, bias = 0) {
    B.f(c, (ctx, s) => { const R = r * B.px * s[3]; if (R < .5) return; ctx.globalCompositeOperation = 'lighter'; glow(ctx, s[0], s[1], R, inner, B.alpha * alpha); ctx.globalCompositeOperation = 'source-over'; }, bias);
  }
  function mitosis(B, t, view) {
    const S = view.S, focal = depthOf(view.C), show = narrowing(S, 1.4e-4, 6e-5) * (1 - molecularAt(S));
    if (show < .01) return;
    // The cell's body is the basal plane's to draw (drawCell), out of focus while the plane is and
    // sharp with it (reveal); then its chromosomes and spindle show inside it (detail), named once
    // it fills more of the frame (inner).
    const C = B.as(B.alpha * show), cellPx = B.px * MCELL, reveal = basalSharp(focal, B.px), detail = plateShows(focal, cellPx), inner = ease((cellPx - 90) / 50);
    const f = focusAt(1.5e-5, S);
    // Its membrane: a fine line, faintly brighter, once the plane in focus cuts the cell.
    const L = lifted(C, view, plateLift(S));
    L.f([0, 0, 0], (ctx, s) => {
      const r = MCELL * C.px * s[3], a = C.alpha * reveal;
      ctx.lineWidth = Math.max(1, r * .012); ctx.strokeStyle = '#f0c8d6'; ctx.globalAlpha = a * .22; ctx.beginPath(); ctx.arc(s[0], s[1], r * .995, 0, TAU); ctx.stroke();
    }, MCELL + 1);
    { const e = C.eye(), side = unit(Math.abs(e[0]) < .9 ? sub(AXIS_X, times(e, e[0])) : cross(e, [0, 1, 0])), across = unit(cross(e, side));
      C.dim(times(across, -MCELL), times(across, MCELL), side, MCELL + 1.2, '12.5 µm', { focus: f * reveal }); }
    C.name([1.6, 4.6, 3.9], 'Dividing skin cell · metaphase', { focus: f * reveal, leader: true, priority: true, size: 1.4e-5 });
    // The fluorescence view: the field goes dark by degrees over everything behind the cell's
    // contents (the tissue round it shows only faintly, as unstained tissue does), and a caption
    // says what the colors are.
    const fl = fluoAt(S), FI = fluoInks(S), veil = fl * show;
    if (veil > .01) L.f([0, 0, 0], ctx => { ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = .86 * veil; ctx.fillStyle = FLUO.field; ctx.fillRect(-view.w, -view.h, 3 * view.w, 3 * view.h); ctx.restore(); }, -MCELL - .3);
    FLUO_CAPTION = veil * reveal;
    if (detail < .01) return;
    // What is inside the cell is drawn in a few passes, each stroke and fill straight from the
    // models' own points (nothing is made anew for a frame): the spindle's clear region and the
    // cytoplasm's organelles first, then the chromosomes from the farthest to the nearest, nine at
    // a time, each with its two kinetochore fibres, its sisters and its kinetochores.
    // The shared lift puts the plate above the cytoplasm at cell scale and subsides
    // as the tissue leaves the optical section.
    const D = L.as(C.alpha * detail), px = D.px, pl = L.pl, at = atOf(pl), q = Q4, w = view.w, h = view.h, A = D.alpha;
    const curve = (ctx, pts, upto) => { at(pts[0][0], pts[0][1], pts[0][2], q); ctx.moveTo(q[0], q[1]); for (let i = 1; i < upto; i++) { const p = pts[i]; at(p[0], p[1], p[2], q); ctx.lineTo(q[0], q[1]); } };
    // (Whether a curve from a to b can be in the frame at all: not when both ends are off it on one side, with room for its bow.)
    const off = (a, b, m) => { at(a[0], a[1], a[2], q); const x = q[0], y = q[1]; at(b[0], b[1], b[2], q); return (x < -m && q[0] < -m) || (x > w + m && q[0] > w + m) || (y < -m && q[1] < -m) || (y > h + m && q[1] > h + m); };
    const organelles = ease((cellPx - 60) / 140) * (1 - .85 * fl);
    // The spindle's region is clear of organelles, so a little brighter (light added to the cytoplasm).
    const clear = ctx => {
      at(-POLE, 0, 0, q); const x0 = q[0], y0 = q[1]; at(POLE, 0, 0, q); const x1 = q[0], y1 = q[1], half = Math.hypot(x1 - x0, y1 - y0) / 2 + .9 * px, across = 4.2 * px;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate((x0 + x1) / 2, (y0 + y1) / 2); ctx.rotate(Math.atan2(y1 - y0, x1 - x0)); ctx.scale(Math.max(half, across * .7), across);
      const glowing = ctx.createRadialGradient(0, 0, 0, 0, 0, 1); glowing.addColorStop(0, 'rgb(16,13,11)'); glowing.addColorStop(.6, 'rgb(10,8,7)'); glowing.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = A; ctx.fillStyle = glowing; ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fill(); ctx.restore();
    };
    const back = ctx => {
      if (organelles < .01) return;
      // The cytoplasm: mitochondria, cut short for division (in three widths, one stroke each),
      // and the endoplasmic reticulum's tubules.
      ctx.lineCap = ctx.lineJoin = 'round';
      for (let n = 0; n < 3; n++) {
        const wide = (.2 + (n + .5) / 30) * px; ctx.strokeStyle = '#7d5446'; ctx.globalAlpha = A * organelles * .42; ctx.lineWidth = Math.max(.8, wide); ctx.beginPath();
        for (const m of CYTO.mito) if (Math.min(2, Math.floor((m.w - .2) * 30)) === n && !off(m.a, m.b, wide)) { at(m.a[0], m.a[1], m.a[2], q); ctx.moveTo(q[0], q[1]); at(m.b[0], m.b[1], m.b[2], q); ctx.lineTo(q[0], q[1]); }
        ctx.stroke();
        if (wide > 6.5) { ctx.strokeStyle = '#a57a67'; ctx.globalAlpha = A * organelles * .35 * ease((wide - 6.5) / 2); ctx.lineWidth = Math.max(.6, wide * .45); ctx.stroke(); }
      }
      ctx.strokeStyle = '#efd9c3'; ctx.globalAlpha = A * organelles * .34; ctx.lineWidth = Math.max(.5, .07 * px); ctx.beginPath();
      for (const pts of CYTO.er) if (!off(pts[0], pts[6], 2 * px)) curve(ctx, pts, 7);
      ctx.stroke();
    };
    if (organelles > .01) D.as(A * organelles).name(CYTO.mito[7].a, 'Mitochondrion · cut short for division', { focus: f * organelles, hitRadius: Math.max(8, .5 * px), pickOnly: true });
    // The spindle. Each kinetochore fibre is a bundle of about nine microtubules; it shows as one
    // line while its tubes are too close to tell apart.
    const each = Math.max(.6, .025 * px), tubes = clamp(Math.round(.34 * px / 3.4), 1, Math.round(9 * DETAIL));
    // Closing on chromosome 2 the spindle falls out of the plane in focus first.
    const spindle = A * (1 - .6 * narrowing(S, 5e-6, 2.2e-6)), strandA = clamp(.22 - .013 * tubes, .1, .2), bow = 1.2 * px;
    // (Painted over, each fibre a stroke of its own, so that where hundreds of them meet at a pole they build up.)
    const fibre = (ctx, fb) => {
      if (off(fb.k, SPINDLE.poles[fb.side], bow)) return;
      ctx.strokeStyle = FI.fibre; ctx.lineWidth = each; ctx.globalAlpha = spindle * strandA * (1 + 1.4 * FI.t); ctx.beginPath(); for (let j = 0; j < tubes; j++) curve(ctx, fb.strands[j], 9); ctx.stroke();
    };
    // Those from each pole that reach past the plate and overlap, and the astral ones out to the cell's surface: behind the chromosomes.
    const web = ctx => {
      ctx.lineCap = ctx.lineJoin = 'round'; ctx.strokeStyle = FI.spindle;
      // Each kinetochore fibre as one soft band under its microtubules, six to a stroke (toward the poles the strokes build up).
      ctx.lineWidth = Math.max(1.2, .3 * px); ctx.globalAlpha = spindle * .1 * (1 + 1.5 * FI.t);
      for (let i = 0; i < SPINDLE.fibres.length; i += 6) { ctx.beginPath(); for (let j = i; j < Math.min(SPINDLE.fibres.length, i + 6); j++) { const fb = SPINDLE.fibres[j]; if (!off(fb.k, SPINDLE.poles[fb.side], bow)) curve(ctx, fb.axis, 9); } ctx.stroke(); }
      ctx.lineWidth = each; ctx.globalAlpha = spindle * .2 * (1 + 1.2 * FI.t);
      for (let i = 0; i < SPINDLE.overlap.length; i += 4) { ctx.beginPath(); for (let j = i; j < i + 4; j++) { const pts = SPINDLE.overlap[j]; if (!off(pts[0], pts[8], bow)) curve(ctx, pts, 9); } ctx.stroke(); }
      ctx.lineWidth = each * .9; ctx.globalAlpha = spindle * .16 * (1 + 1.2 * FI.t);
      for (let i = 0; i < SPINDLE.astral.length; i += 5) { ctx.beginPath(); for (let j = i; j < Math.min(SPINDLE.astral.length, i + 5); j++) { const pts = SPINDLE.astral[j]; if (!off(pts[0], pts[6], bow)) curve(ctx, pts, 7); } ctx.stroke(); }
    };
    // Paint every visible sister at canvas resolution. Depth sorting handles occlusion;
    // the granular surface is anchored to its chromatid as the camera turns.
    const list = METAPHASE.list, opts = PLATE_TUBE;
    opts.every = .27 * px > 4.2 ? 1 : .27 * px > 2.6 ? 2 : 4;
    for (let i = 0; i < list.length; i++) {
      const m = list[i], c = m.cen;
      at(c[0], c[1], c[2], q);
      PLATE_DEPTH[i] = q[2];
      m.on0 = tubeSeen2(m.sisters[0], pl, true);
      m.on1 = tubeSeen2(m.sisters[1], pl, true);
    }
    PLATE_ORDER.sort((a, b) => PLATE_DEPTH[a] - PLATE_DEPTH[b]);
    const kr = Math.max(.35, .11 * px), kw = Math.max(.6, .16 * px), DI = dnaInk(S);
    const group = (ctx, from, to) => {
      ctx.lineCap = ctx.lineJoin = 'round';
      for (let n = from; n < to; n++) {
        const i = PLATE_ORDER[n], m = list[i];
        fibre(ctx, SPINDLE.fibres[2 * i]); fibre(ctx, SPINDLE.fibres[2 * i + 1]);
        if (m.on0) tubeDraw(ctx, m.sisters[0], pl, DI, opts, A);
        if (m.on1) tubeDraw(ctx, m.sisters[1], pl, DI, opts, A);
        if (!m.on0 && !m.on1) continue;
        // Its kinetochores, each on the stretched chromatin of the centromere.
        ctx.lineCap = 'round'; ctx.strokeStyle = DI.body; ctx.lineWidth = kw; ctx.globalAlpha = A * .8; ctx.beginPath();
        for (let j = 0; j < 2; j++) { const a = m.face[j], b = m.kin[j]; at(a[0], a[1], a[2], q); ctx.moveTo(q[0], q[1]); at(b[0], b[1], b[2], q); ctx.lineTo(q[0], q[1]); }
        ctx.stroke();
        ctx.fillStyle = FI.kinetochore; ctx.globalAlpha = A * (.75 + .25 * FI.t); ctx.beginPath();
        for (let j = 0; j < 2; j++) { const b = m.kin[j]; at(b[0], b[1], b[2], q); ctx.moveTo(q[0] + kr, q[1]); ctx.arc(q[0], q[1], kr, 0, TAU); }
        ctx.fill();
      }
    };
    // At each pole a centrosome: two centrioles at right angles in a cloud of pericentriolar
    // material, where the microtubules start.
    // (Centrioles are about 0.25 µm across: drawn only once they are a few pixels wide.)
    const cen = ease((px * .25 - 2.5) / 5);
    L.f([0, 0, 0], ctx => { clear(ctx); back(ctx); }, -MCELL); L.f([0, 0, 0], web, .2 - MCELL);
    for (let from = 0; from < list.length; from += 9) { const to = Math.min(list.length, from + 9); L.f(list[PLATE_ORDER[(from + to) >> 1]].cen, ctx => group(ctx, from, to)); }
    for (const [i, pole] of SPINDLE.poles.entries()) {
      const side = i ? 1 : -1;
      glowAt(D, pole, 1.1, FI.pole, .5); glowAt(D, pole, .45, FI.poleCore, .5, .3);
      D.k(add(pole, [side * .05, -.22, -.05]), .12, add(pole, [side * .05, .23, -.05]), .12, FI.centriole, { bias: .5, alpha: cen });
      D.k(add(pole, [side * .2, .02, .03]), .12, add(pole, [side * .2, .07, .48]), .12, FI.centriole2, { bias: .5, alpha: cen });
    }
    // Chromosome 2's own two fibres, at its depth.
    for (const fb of SPINDLE.fibres) if (fb.mine) L.f(fb.axis[4], ctx => { ctx.lineCap = ctx.lineJoin = 'round'; fibre(ctx, fb); });
    for (const [i, pole] of SPINDLE.poles.entries()) D.name(pole, 'Spindle pole · a centrosome', { focus: f * inner * (i ? 1 : 0), leader: true, size: 4e-6 });
    D.name(SPINDLE.fibres[3].axis[5], 'Spindle microtubules · 25 nm across', { focus: f * inner, leader: true, size: 4e-6 });
    for (const m of list) D.name(m.cen, 'Metaphase chromosome', { focus: f, hitRadius: m.len * .4 * px, pickOnly: true });
    // Chromosome 2's kinetochores, on the stretched chromatin of its centromere.
    const K2 = L.as(C.alpha * detail * (1 - narrowing(S, 2.3e-6, 700e-9))), inks = chr2Inks(S);
    METAPHASE.kin2.forEach((k, i) => { K2.k(METAPHASE.face2[i], .09, k, .07, inks[i].body); K2.e(k, [.11, .11, .11], FI.kinetochore, { flat: px * .11 < 3 }); });
    K2.name(METAPHASE.kin2[1], 'Kinetochore · where the spindle holds it', { focus: between(S, 9e-6, 6.5e-6, 3e-6, 2.2e-6), hitRadius: Math.max(10, .3 * px), pickOnly: true });
    D.name([0, -4.4, 1.2], 'Metaphase plate · 46 chromosomes', { focus: f * inner, leader: true, size: 6e-6 });
  }
  // The plate's chromosomes in the order they are painted this frame (farthest first), and how they are drawn.
  const PLATE_ORDER = METAPHASE.list.map((_, i) => i), PLATE_DEPTH = new Float32Array(METAPHASE.list.length), PLATE_TUBE = { g: .08, mottle: 1, every: 4 };
  // The original film follows an envelope pore. The explorer follows a chromosome in a dividing
  // skin cell instead; its pore is on the nucleus of the basal cell next to it.
  const cellShift = sub(SKIN.neighbour, THINGS[index.nucleus].centre);
  const chromosomeStop = { key:'chromosome',title:'Chromosome',span:6.4e-6,
    note:'Chromosome 2 on the metaphase plate: two sister chromatids joined at the centromere.',
    centre:molecularPoint(chromosome.middle) };
  const chromatidStop = { key:'chromatid',title:'Sister chromatid',span:2.15e-6,
    note:'The gold fold belongs to the long arm of the brighter of the two sister chromatids.',
    centre:molecularPoint(chromosome.armCentre) };
  const loopStop = { key:'loop',title:'Chromatin loop',span:THINGS[index.pore].span,
    note:'Follow the gold loop from this arm into a string of nucleosomes.',
    centre:molecularPoint(chromosome.loopCentre) };
  const chromatinStop = { key: 'chromatin', title: 'Chromatin', span: 145e-9,
    note: 'Along the same fold, DNA wraps around clusters of histone proteins.',
    centre:molecularPoint(times(add(...CHAIN.cores),.5)) };
  const insertChromosomes = list => list.flatMap(s => s.key==='nucleus' ? [s,chromosomeStop,chromatidStop] :
    s.key==='pore' ? [loopStop,s,chromatinStop] : [s]);
  // The explorer's way in: the walker's hand, its skin, down through the layers to a basal cell
  // in metaphase, then into chromosome 2.
  const HAND_STOPS = [
    { key:'hand', title:'His hand', note:'The back of the walker’s hand, holding the lead', span:.1, travel:12, hold:HOLD, centre:SKIN.P0 },
    { key:'skin', title:'Skin', note:'Furrows, fine hairs and sweat pores on the back of his hand', span:4e-3, travel:12, hold:HOLD, centre:SKIN.P0 },
    { key:'tick', title:'Blacklegged tick', note:'An unfed adult female reaching from a blade of grass', span:.018 },
    { key:'louse', title:'Head louse', note:'A six-legged insect gripping a loose hair', span:.01 },
    { key:'surface', title:'Skin surface', note:'Dead, flattened cells, overlapping like shingles', span:3.2e-4, travel:12, hold:HOLD, centre:depthPoint(diveDepth(3.2e-4), -3, 2) },
    // A stop on the existing camera path, at the granular layer's focal width.
    { key:'granular', title:'Granular layer', note:'Nuclei and keratohyalin granules are visible in the living cells beneath the surface.', span:DIVE_KNOTS[1][0] },
    { key:'spinous', title:'Spinous layer', note:'Living skin cells, joined to each other by desmosomes', span:9e-5, travel:12, hold:HOLD, centre:depthPoint(diveDepth(9e-5), -2, 3) },
    { key:'basal', title:'Basal layer', note:'Where new skin cells are made', span:DIVE[1], travel:12, hold:HOLD, centre:add(depthPoint(71), times(SKIN.T2, 5e-6)) },
    { key:'mitosis', title:'Dividing cell', note:'A basal cell in metaphase: rounded up, its nucleus gone, its 46 chromosomes lined up on the spindle', span:1.5e-5, travel:12, hold:HOLD, centre:SKIN.M },
  ];
  const explorerStops = STOPS.flatMap(s => s.key==='droplet' ? HAND_STOPS : s.key==='cell' || s.key==='sparrow' ? [] : s.key==='pigeon' ? [{ ...s, span: 2.6 }] : s.key==='nucleus' ? [chromosomeStop, chromatidStop]
    : s.key==='quark' ? [{...s,span:QUARK_STOP_SPAN,note:'One up quark in the proton. Its radius is unresolved.',
      past:{span:QUARK_PASS_SPAN,name:'Reference radius',note:'Past the quark marker, the circles compare distances inside the proton.'}},
      {key:'quark-bound',title:'Quark radius bound',span:s.span,note:'Scattering puts an upper bound of 0.43 attometers on the effective quark radius.'}]
    : s.key==='pore' ? [loopStop,{...s,note:'A channel in the nuclear envelope of the cell next door, with viruses alongside for scale.'},chromatinStop] : [s]);
  // Red's film in marks from the start of the zoom (red/story.js keeps the same schedule): each
  // stop's travel, eased in log width, to its span, then its hold, narrowing by 15%. `centre`
  // is the middle of each stop's hold, where whatever passes by crosses the middle of the frame.
  const SCHEDULE = (() => {
    const knots = [[0, null]], centre = []; let m = 0;
    for (const [i, t] of THINGS.entries()) { if (t.stop === false) continue; const hold = t.hold ?? HOLD; m += t.travel; knots.push([m, t.span, 1]); centre[i] = m + hold / 2; m += hold; knots.push([m, t.span, HOLD_RATE]); }
    return { knots, centre };
  })();
  // Where the film is, for a frame S wide: the schedule run backwards (the scale app, which
  // has no marks of its own, moves its passers-by with this).
  function marksAt(S) {
    const K = SCHEDULE.knots, at = k => (K[k][1] ?? THINGS[0].span) * (K[k][2] ?? 1);
    if (S >= at(0)) return K[1][0];
    for (let k = 1; k < K.length; k++) {
      const a = at(k - 1), b = at(k); if (S < b || a === b) continue;
      const t = clamp(Math.log(S / a) / Math.log(b / a)), u = .5 - Math.sin(Math.asin(1 - 2 * t) / 3);
      return K[k - 1][0] + u * (K[k][0] - K[k - 1][0]);
    }
    return K[K.length - 1][0];
  }
  // Where the frame's middle is when the zoom has closed on the proton's first quark, which moves.
  const quarkAt = (t,explorer) => add(THINGS[index.proton].pos, times(explorer ? apply(PROTON_AXES,valenceAt(0,t)) : quarks(t)[0], 1e-15));

  // The frame's usable shorter side, in pixels: the screen less what covers it (on red's
  // homepage, the header and the rail; layout() sets it for a page without them).
  let CHROME = 120;
  // press: the page opens a note when a named thing is pressed (see pick), so more names are
  // written where there is room and the named things left without one are marked with a dot.
  let PRESS = false;
  const layout = ({ chrome = 120, press = false } = {}) => { CHROME = chrome; PRESS = press; };
  const short = (w, h) => Math.max(160, Math.min(w, h - CHROME));
  // The street's last framing, as a shorter side: a 1.75 m figure would fill `fillOf` of the frame's height.
  const first = (w, h) => EYE * short(w, h) / (FRAMING * fillOf(w, h) * h);
  // The middle of the frame for a frame `S` meters on its shorter side: at a thing while the
  // zoom stays there, moving to the next as the frame narrows to it.
  // Things beside the way (the birds, the bee, the hair, the electron) are not on it: the zoom
  // goes past them. `end`: the path stops at that thing after the last one before it (red's
  // homepage ends on the electron).
  const PATH = THINGS.filter(t => !t.aside), ENDS = new Map();
  const explorerPath = [PATH[0], ...HAND_STOPS.filter(stop => stop.centre), chromosomeStop, chromatidStop, loopStop, chromatinStop,
    ...PATH.slice(PATH.findIndex(s => s.key === 'nucleosome')).map(s => s.key === 'nucleosome' ? {...s,centre:molecularPoint(CHAIN.cores[1])} : s)];
  const pathTo = end => { if (!end) return PATH; if (!ENDS.has(end)) ENDS.set(end, THINGS.slice(0, index[end]).filter(t => !t.aside).concat(THINGS[index[end]])); return ENDS.get(end); };
  function centreAt(S, PATH = pathTo()) {
    if (S >= PATH[0].span) return PATH[0].centre;
    for (let i = 0; i < PATH.length - 1; i++) {
      const a = PATH[i], b = PATH[i + 1], hi = a.span * HOLD_RATE;
      if (S >= hi) return a.centre;
      if (S > b.span) { const t = ease(Math.log(S / hi) / Math.log(b.span / hi)); return add(a.centre, times(sub(b.centre, a.centre), t)); }
    }
    return PATH[PATH.length - 1].centre;
  }
  // How much thing i is named and measured: from when it is about one and a half times the
  // frame until it is a tenth of it, so the next thing down is named while this one still is
  // and each can be seen against the other (Brandon, 2026-11-20: "there should always be
  // multiple labled objects in frame"), and no longer than that (2026-11-21: "those lables
  // linger a litter weirdly").
  const focusOf = (i, S) => { const span = THINGS[i].span; if (!span) return 0; const d = Math.log(S / (span * .92)); return (1 - ease((-d - .25) / .35)) * (1 - ease((d - 2.1) / .6)); };
  // The zoom's own view: the street's, a little down, until the droplet; then it eases round to
  // the three-quarter view onto the cell.
  // From the DNA to the base pair it turns again, to look down the helix onto the pair.
  // In the explorer it turns while the skin's surface fills the frame, which faces the eye in both views.
  // In the explorer the view does not turn over the skin or through it (Brandon, 2026-11-30: "why do
  // we rotate around the entire skin"): it turns half way while the frame is still a meter or two wide (the
  // things near the hand hardly move on the screen then), well before the skin is drawn, looks straight into the skin along one line all the way down
  // to the dividing cell (Q_DIVE, which faces the skin), and turns the other half inside the
  // cell, from the 'Dividing cell' stop to the 'Chromosome' one.
  const baseView = (S, explorer) => S > THINGS[index.dna].span ? fromQuat(explorer ? (S > 1.5e-5 ? slerp(Q_STREET, Q_DIVE, narrowing(S, 2, .4)) : slerp(Q_DIVE, Q_DEEP, narrowing(S, 1.5e-5, 6.4e-6)))
    : slerp(Q_STREET, Q_DEEP, narrowing(S, THINGS[index.droplet].span, THINGS[index.cell].span)))
    : fromQuat(slerp(Q_DEEP, Q_PAIR, narrowing(S, THINGS[index.dna].span, THINGS[index.pair].span * 1.2)));

  // ── the ground ───────────────────────────────────────────────────────────────────────────
  // The sidewalk under the frame's middle, as a measuring grid in powers of ten.
  function ground(ctx, view) {
    const S = view.S, show = 1 - narrowing(S, .55, .25); if (show < .01) return null;
    const k = Math.log10(S / 1.2), g = 10 ** Math.floor(k), fine = 1 - (k - Math.floor(k)), C = view.C, y0 = THINGS[0].pos[1], Rg = Math.min(view.W * .95, 2.4);
    const at = (x, z) => view.screen(apply(view.R, [x - C[0], y0 - C[1], z - C[2]]));
    const P = THINGS[0].pos;
    ctx.save();
    { const o = at(P[0], P[2]), a = at(P[0] + Rg, P[2]), b = at(P[0], P[2] + Rg); ctx.translate(o[0], o[1]); ctx.transform(a[0] - o[0], a[1] - o[1], b[0] - o[0], b[1] - o[1], 0, 0);
      const fill = ctx.createRadialGradient(0, 0, 0, 0, 0, 1); fill.addColorStop(0, '#16201b'); fill.addColorStop(1, '#16201b00'); ctx.globalAlpha = show * .55; ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fill(); }
    ctx.restore(); ctx.save();
    ctx.lineWidth = 1;
    for (const [step, weight] of [[g, .26 * fine], [g * 10, .38]]) {
      if (weight < .01) continue;
      for (const axis of [0, 1]) {
        const c0 = axis ? P[2] : P[0], c1 = axis ? P[0] : P[2];
        for (let u = Math.ceil((c0 - Rg) / step) * step; u <= c0 + Rg; u += step) {
          if (step === g && Math.abs(Math.round(u / (g * 10)) * g * 10 - u) < g * .01) continue;        // under a heavier line
          const off = u - c0, half = Math.sqrt(Math.max(0, Rg * Rg - off * off)); if (half <= 0) continue;
          const p = axis ? at(c1 - half, u) : at(u, c1 - half), q = axis ? at(c1 + half, u) : at(u, c1 + half), peak = weight * show * (1 - (off / Rg) ** 2);
          const line = ctx.createLinearGradient(p[0], p[1], q[0], q[1]); line.addColorStop(0, '#a9b7ae00'); line.addColorStop(.5, '#a9b7ae' + Math.round(clamp(peak) * 255).toString(16).padStart(2, '0')); line.addColorStop(1, '#a9b7ae00');
          ctx.strokeStyle = line; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
        }
      }
    }
    ctx.restore();
    return { show, step: fine > .15 ? g : g * 10 };
  }
  const lengthName = m => { const [s, n] = [[1, 'm'], [1e-2, 'cm'], [1e-3, 'mm']].find(([s]) => m >= s * .999) || [1e-3, 'mm']; return Math.round(m / s * 100) / 100 + ' ' + n; };

  // ── the marks ────────────────────────────────────────────────────────────────────────────
  let bounds = [84, 58];                                            // labels stay below the header and above the rail
  // How much of a measure shows: it goes with its line, fading as the line's middle nears the
  // frame's edge and gone once that has left (its figure used to be held at the edge), and
  // fading as the line gets too short to read.
  function dimShows(d, w, h) {
    const lx = d.B[0] - d.A[0], ly = d.B[1] - d.A[1], len = Math.hypot(lx, ly), mx = (d.A[0] + d.B[0]) / 2, my = (d.A[1] + d.B[1]) / 2;
    return (1 - ease((Math.max(Math.abs(mx - w / 2) / (w / 2), Math.abs(my - h / 2) / (h / 2)) - .86) / .14)) * (d.short ? ease((len - 3) / 12) : ease((len - 8) / 44));   // a measure grows into view over more than twice the length it did (it came up in two or three steps)
  }
  // How much of a name shows: it goes with its point, fading as the point nears the edge of the
  // frame's free height and gone once the point has left (it used to be held at the edge,
  // pointing off the frame).
  const nameShows = (n, w, h) => 1 - ease((Math.max(Math.abs(n.at[0] - w / 2) / (w / 2), Math.abs(n.at[1] - (bounds[0] + h - bounds[1]) / 2) / ((h - bounds[0] - bounds[1]) / 2)) - .84) / .16);
  function dimension(ctx, d, w, h) {
    const { a, b, A, B: E } = d, lx = E[0] - A[0], ly = E[1] - A[1], len = Math.hypot(lx, ly);
    // A measure goes with its line: it fades as the line's middle nears the frame's edge and is
    // not drawn once that has left (its figure used to be held at the edge).
    const show = d.alpha; if (show < .02) return;                  // zoom() has already faded it toward the frame's edge
    const ux = lx / len, uy = ly / len;
    ctx.save(); ctx.globalAlpha = show * .9; ctx.strokeStyle = redInk.ACCENT; ctx.lineWidth = 1; ctx.lineCap = 'butt'; ctx.beginPath();
    for (const [f, e] of [[a, A], [b, E]]) { const ex = e[0] - f[0], ey = e[1] - f[1], el = Math.hypot(ex, ey); if (el < 6) continue; const nx = ex / el, ny = ey / el; ctx.moveTo(f[0] + nx * 4, f[1] + ny * 4); ctx.lineTo(e[0] + nx * 5, e[1] + ny * 5); }
    ctx.moveTo(A[0] - ux * 4, A[1] - uy * 4); ctx.lineTo(E[0] + ux * 4, E[1] + uy * 4);
    const tx = (ux - uy) * 3.6, ty = (uy + ux) * 3.6;
    for (const e of d.radius ? [A] : [A, E]) { ctx.moveTo(e[0] - tx, e[1] - ty); ctx.lineTo(e[0] + tx, e[1] + ty); }
    ctx.stroke();
    if (d.radius) { ctx.fillStyle = redInk.ACCENT; ctx.beginPath(); ctx.moveTo(E[0], E[1]); ctx.lineTo(E[0] - ux * 8 - uy * 3, E[1] - uy * 8 + ux * 3); ctx.lineTo(E[0] - ux * 8 + uy * 3, E[1] - uy * 8 - ux * 3); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.arc(A[0], A[1], 2, 0, TAU); ctx.fill(); }
    // The figure (red/ink.js): on the line where it fits, beside it where it does not.
    const I = redInk, tw = I.figureWidth(ctx, d.text) - 2 * I.PX; let x = (A[0] + E[0]) / 2, y = (A[1] + E[1]) / 2;
    if (len < tw + 18 || d.radius) { let nx = -uy, ny = ux; if (ny > 0) { nx = -nx; ny = -ny; } x += nx * (tw / 2 * Math.abs(ux) + 14); y += ny * 13; if (d.radius) { x = E[0] + ux * (tw / 2 + 12) + nx * 6; y = E[1] + uy * 10 + ny * 10; } }
    x = clamp(x, tw / 2 + 8 + I.PX, w - tw / 2 - 8 - I.PX); y = clamp(y, bounds[0], h - bounds[1]);
    ctx.restore();
    I.figure(ctx, d.text, x, y, show, w);
  }
  // A thing's name (red/ink.js): on a leader where it is set beside the thing, else centred
  // over it, moved up or down off words already written.
  const steps = new Map();
  function label(ctx, n, w, h) {
    if (n.alpha < .03) return false;
    const I = redInk;
    const alpha = n.alpha;                                          // zoom() has already faded it toward the frame's edge
    if (n.leader) return I.tag(ctx, n.lines, n.at[0], n.at[1], w, h, alpha, n.leader === true ? undefined : n.leader);
    // Above the point, then higher or lower in steps; the step that worked last frame first, and
    // nowhere at all rather than over other words.
    const x = clamp(n.at[0], 10, w - 10), y0 = clamp(n.at[1] - 10, bounds[0], h - bounds[1]), key = n.lines[0], from = steps.get(key) || 0;
    for (let i = 0; i < 6; i++) { const k = (from + i) % 6, y = clamp(y0 + [0, -24, 24, -48, 48, -72][k], bounds[0], h - bounds[1]); if (I.block(ctx, n.lines, x, y, alpha, { align: 'center', avoid: true, within: w })) { steps.set(key, k); return true; } }
    return false;
  }

  // ── a frame ──────────────────────────────────────────────────────────────────────────────
  // W: the frame's width in meters. turn: the viewer's turn, 3×3 row-major. o.street draws the
  // street's own things (the puppy and the grid on the sidewalk; red's homepage has no other
  // street up close). o.centre, o.only (keys drawn) and o.measured (keys measured, all drawn
  // ones when absent) are for the still.
  // No more than a few names and measures at once (Brandon, 2026-11-20: "the labels get busy
  // by the dna atom"): those most in view, of things about the frame's size or a few times
  // smaller, kept a little longer once shown so that they do not swap back and forth.
  // One that loses its place fades out over a fifth of a second instead of vanishing.
  const lastShown = new Map(), nameSize = new Map(); let fadeAt = 0, fadeStep = 0;
  function fewest(list, most, S, key) {
    if (lastShown.size > 400) lastShown.clear();
    const score = x => x.alpha * (1 - .1 * Math.abs(Math.log(S * .4 / (x.size || S * .4)))) + ((lastShown.get(key(x)) || 0) > .5 ? .3 : 0);
    const kept = list.length <= most ? list : list.map(x => [score(x), x]).sort((a, b) => b[0] - a[0]).slice(0, most).map(e => e[1]);
    const out = [];
    for (const x of list) {
      const k = key(x), on = kept.includes(x), was = lastShown.get(k) ?? (on ? 1 : 0), now = on ? Math.min(1, was + fadeStep * 1.5) : Math.max(0, was - fadeStep);
      lastShown.set(k, now);
      if (now > .02) { if (now < 1) x.alpha *= now; out.push(x); }
    }
    return out;
  }
  function zoom(ctx, w, h, W, time, turn, o = {}) {
    GLZ = o.gl && !o.gl.lost ? o.gl : null; FULL = !!GLZ;
    if (GLZ) GLZ.begin(ctx, w, h);
    try { return zoomOnce(ctx, w, h, W, time, turn, o); } finally { if (GLZ) last = GLZ.end(); GLZ = null; FULL = false; }
  }
  let last = null;
  function zoomOnce(ctx, w, h, W, time, turn, o) {
    const S = W * short(w, h) / w, S0 = first(w, h); THINGS[0].span = S0;
    { const t = performance.now(); fadeStep = Math.min(.5, Math.max(0, (t - fadeAt) / 200)); fadeAt = t; }
    let C = o.centre || centreAt(S, o.explorer && !o.end ? explorerPath : pathTo(o.end));
    const poreFocus = o.explorer && !o.centre ? (o.poreFocus || 0)*between(S,8e-6,5.1e-6,130e-9,70e-9) : 0;
    if (poreFocus>0) C = add(C,times(sub(add(THINGS[index.pore].centre,cellShift),C),poreFocus));
    // Through the skin the plane in focus goes down with the frame at its own steady pace (diveDepth).
    if (o.explorer && !o.centre && !o.end && S < HAND_STOPS[1].span * HOLD_RATE && S > DIVE[1]) C = add(C, times(SKIN.U, (depthOf(C) - diveDepth(S)) * 1e-6));
    // Line up with the moving quark before passing its position on the viewing axis.
    const closing = o.centre ? 0 : narrowing(S, THINGS[index.proton].span * HOLD_RATE, o.explorer ? QUARK_CENTER_SPAN : THINGS[index.quark].span);
    if (closing > 0) C = add(C,times(sub(quarkAt(time,o.explorer),C),closing));
    const base = baseView(S, o.explorer && !o.end), hx = .5 * w / short(w, h), hy = .5 * h / short(w, h);
    const visitorTurn = flat(turn);
    let R = mul(visitorTurn, base);
    if (o.handTurn) {
      // Both renderers use the same bounded tilt relative to the outward normal.
      // AIR_ROT has x right, y up and z out of the tissue; street screen y and z
      // run oppositely. Release the viewpoint only once the focus is inside a cell.
      const F = [1, -1, -1], local = flat(o.handTurn).map((v, i) => F[Math.floor(i / 3)] * v * F[i % 3]);
      const tissue = mul(local, T3(AIR_ROT));
      const wHand = narrowing(W, .65, .12) * (1 - narrowing(W, 22e-6, 7e-6));
      if (wHand > 0) R = wHand >= 1 ? tissue : fromQuat(slerp(quatOf(R), quatOf(tissue), wHand));
    }
    const view = { R, px: w / W, cx: w / 2, cy: h / 2, C, w, h, W, S, D: EYE, hx, hy, at: o.at ?? marksAt(S), end: o.end, explorer: o.explorer, bee: null };
    view.particles = o.particles; view.poreFocus = poreFocus; view.surfaceLayer = o.surfaceLayer; view.drawHand = o.drawHand;
    view.screen = q => { const f = view.D / Math.max(view.D * .1, view.D - q[2]); return [view.cx + q[0] * view.px * f, view.cy - q[1] * view.px * f, q[2], f]; };
    // What is in the air sits round the point the zoom closes on (the droplet), moving by the
    // clock; it is named while it is inside the frame.
    const seen = [], HUB = o.explorer ? EXPLORER_AIR : THINGS[index.droplet].pos;
    for (const [i, t] of THINGS.entries()) if (t.fly) {
      const near = o.explorer && t.flyX, f = (near ? t.flyX : o.explorer && t.flyE ? t.flyE : t.fly)(time), arrived = o.explorer ? narrowing(W, 24, 8) : ease((view.at - STREET.arrive) / 10);
      // Give the little fliers their own patch of air beside the barrier where the pigeon rests.
      const home = o.explorer && t.streetOffset ? add(HUB, t.streetOffset) : HUB;
      if (near) { t.pos = add(home, apply(AIR_ROT, f.at)); t.rot = mul(AIR_ROT, f.rot); } else { t.pos = add(home, f.at); t.rot = f.rot; }
      t.shows = f.show * arrived;
      f.show *= arrived;
      const q = view.screen(apply(view.R, sub(t.pos, C)));
      seen[i] = f.show * (1 - ease((Math.max(Math.abs(q[0] - w / 2) / (w / 2), Math.abs(q[1] - h / 2) / (h / 2)) - .7) / .3)) * (1 - ease((-Math.log(S / t.span) - .5) / .4)) * (1 - ease((Math.log(S / t.span) - 2.6) / .7));
    }
    const items = [], dims = [], names = [], overSkin = [];
    bounds = o.only ? [16, 16] : [redInk.room.top + 12, redInk.room.bottom + 14];
    const grid = o.street ? ground(ctx, view) : null;
    for (const [i, thing] of THINGS.entries()) {
      if (!thing.build || (thing.street && !o.street) || (o.only && !o.only.includes(thing.key))) continue;
      // The explorer has no cheek cell; its air and hair are in front of the walker's hand.
      if (o.explorer && i === index.cell) continue;
      const pos = !o.explorer ? thing.pos : i === index.pore ? add(thing.pos,cellShift) : i === index.droplet ? EXPLORER_AIR : i === index.hair ? EXPLORER_HAIR : thing.pos;
      const pl = placed(view, pos, thing.rot, thing.unit), focus = o.only ? ((o.measured || o.only).includes(thing.key) ? 1 : 0) : thing.fly ? seen[i] : focusOf(i, S);
      const from = items.length;
      // What flies over the hand goes out of focus as the plane in focus sinks into the skin (as the
      // skin's own surface does), so a turned view deep in the skin never shows it over the cells.
      // (So do the dust and the pollen in the air over it: 700 µm over the skin they are far out of focus by then.)
      const overhead = o.explorer && (thing.flyX || i === index.leaf || i === index.droplet) && S < 5e-3 ? 1 - ease((depthOf(C) - 2) / 12) : 1;
      if (overhead < .01) continue;
      SIZE = thing.span; thing.build(builder(pl, items, dims, names, thing.fly ? thing.shows * overhead : overhead, focus, time), time, view); SIZE = 0;
      if (o.explorer && thing.flyX) overSkin.push([from, items.length]);
    }
    if (o.explorer) for (const [key, pos, rot, build, span, unit = 1e-6, aboveSkin] of EXPLORER_SCENES) {
      if (o.only && !o.only.includes(key)) continue;
      const pl = placed(view, pos, rot, unit), focus = o.only ? ((o.measured || o.only).includes(key) ? 1 : 0) : focusAt(span, S), from = items.length;
      SIZE = span; build(builder(pl, items, dims, names, 1, focus, time), time, view); SIZE = 0;
      if (aboveSkin) overSkin.push([from, items.length]);
    }
    // The hand is one opaque paint operation. Place it behind its surface residents
    // without moving any flyer's physical depth relative to the drifting leaf.
    if (view.skinPaint) for (const [from, to] of overSkin)
      for (let i = from; i < to; i++) view.skinPaint.z = Math.min(view.skinPaint.z, items[i].z - 2e-7);
    liquid(items, view, time);
    // Draw the part behind the tangent to the hand first. The street's actual
    // opaque hand mesh covers it only where the fingers or palm cross the leaf.
    if (view.drawHand) {
      const farLeaf = [];
      paintLeaf(farLeaf, view, true);
      ctx.save();
      for (const it of farLeaf) it.draw(ctx);
      ctx.restore();
      const handHit = farLeaf.length ? {} : null;
      view.drawHand(ctx, handHit);
      view.handCovers = handHit?.covers;
    }
    paintLeaf(items, view);
    items.sort((a, b) => a.z - b.z);
    if (GLZ) {
      // Each unbroken run of solids is drawn on the card and laid on before the next 2D item.
      // Each run costs a full picture laid onto the canvas, so past eight runs the two separated
      // by the fewest 2D items are joined, drawn after those items (the solids still hide each
      // other by depth; only those few 2D items go under solids they were over).
      GLZ.depth(view.D * view.px);
      const parts = [];
      for (const it of items) {
        const gl = !!it.g, top = parts[parts.length - 1];
        if (top && top.gl === gl) top.list.push(gl ? it.g : it); else parts.push({ gl, list: [gl ? it.g : it] });
      }
      while (parts.filter(p => p.gl).length > (o.runs ?? RUNS)) {
        let best = -1;
        for (let i = 1; i + 1 < parts.length; i++) if (!parts[i].gl && !parts[i].list.some(it => it.barrier) && parts[i - 1].gl && parts[i + 1].gl && (best < 0 || parts[i].list.length < parts[best].list.length)) best = i;
        if (best < 0) break;
        const [a, flat, b] = parts.splice(best - 1, 3);
        parts.splice(best - 1, 0, flat, { gl: true, list: a.list.concat(b.list) });
        for (let i = parts.length - 1; i > 0; i--) if (parts[i].gl === parts[i - 1].gl) { parts[i - 1].list.push(...parts[i].list); parts.splice(i, 1); }
      }
      for (const part of parts) {
        if (part.gl) GLZ.run(part.list);
        else { ctx.save(); for (const it of part.list) it.draw(ctx); ctx.restore(); }
      }
    } else { ctx.save(); for (const it of items) it.draw(ctx); ctx.restore(); }
    ctx.globalAlpha = 1;
    // Between the atom's electrons and its nucleus there is nothing to draw.
    const empty = o.end ? 0 : ease(Math.log(1.2e-10 / S) / Math.log(3)) * (1 - ease(Math.log(2.5e-13 / S) / Math.log(3)));
    if (empty > .02) {
      // The nucleus is there, at the middle, far too small to see: a point marks it.
      const n = placed(view, THINGS[index.nucleus14].pos, I3, 1e-15).s([0, 0, 0]);
      ctx.save(); ctx.globalAlpha = empty; ctx.fillStyle = '#ffd9a0'; ctx.beginPath(); ctx.arc(n[0], n[1], 1.5, 0, TAU); ctx.fill(); ctx.restore();
      names.push({ at: [n[0], n[1]], lines: w < 600 ? NUCLEUS_HERE_NARROW : NUCLEUS_HERE, alpha: empty, leader: true });
      // N's two innermost electrons are most likely about 8 pm out (a₀ over its screened charge, 6.7).
      const k = empty * ease(Math.log(S / 3e-12) / Math.log(2));
      if (k > .02) names.push({ at: [n[0] + 8e-12 * view.px * .7, n[1] - 8e-12 * view.px * .7], lines: INNER, alpha: k, leader: true });
      redInk.block(ctx, w < 520 ? EMPTY_NARROW : EMPTY_WIDE, w / 2, h / 2 + 70, empty, { align: 'center' });
    }
    deeper(ctx, view, time, dims, names, o.drawTheory, visitorTurn, o.theoryRadii);
    // Names and measures scale with their thing as it shows on screen (Brandon, 2026-11-20: "The
    // labels need to scale with the objects"): the usual size for a thing about a quarter of the
    // frame across, up to 1.5 times for one filling it, down to 0.85 for a speck.
    // A name keeps its type size from frame to frame and moves toward the one it now wants at a
    // limited pace, so that it never changes size in one step (a name with no size of its own
    // used to jump to one with, and back, as the zoom passed from one thing to the next).
    const sized = x => {
      const want = x.size ? clamp(Math.pow(x.size * view.px / (Math.min(w, h) * .6), .3), .85, 1.5) : 1, key = x.lines ? x.lines.join('|') : x.text;
      let have = key === undefined ? undefined : nameSize.get(key);
      if (have === undefined) { if (nameSize.size > 400) nameSize.clear(); have = want; }
      else if (have !== want) have += clamp(want - have, -fadeStep * .5, fadeStep * .5);
      if (key !== undefined) nameSize.set(key, have);
      return redInk.scale(have);
    };
    // Only what is in the frame is a candidate. The few written used to be chosen before this was
    // known, so names of things outside the frame took the places and the thing in the middle
    // went unnamed (Brandon, 2026-11-25: "things like the nuclear pore and the virus are
    // unlabled").
    all = names.map(n => n.lines[0]);
    lastLeaf = view.leaf || null;
    for (const d of dims) {
      if (lastLeaf) {
        const mid = times(add(d.a, d.b), .5);
        d.alpha *= d.text === '12 cm' ? Number(!lastLeaf.handHides(...mid)) : 1-lastLeaf.coverage(...mid);
      }
      d.alpha *= dimShows(d,w,h);
    }
    for (const n of names) {
      const [x,y] = n.at, onScreen = x >= 0 && x <= w && y >= 0 && y <= h;
      if (lastLeaf && n.lines[0] === OAK_NAME) {
        if (lastLeaf.handHides(...n.at)) n.alpha = 0;
      } else if (lastLeaf) {
        const p = n.body || n.at;
        n.alpha *= 1 - Math.max(lastLeaf.coverage(...p), lastLeaf.coverage(...n.at));
      }
      n.strength = n.alpha;                                         // the thing's own, before its name fades at the frame's edge
      n.bodyVisible = n.hitRadius && n.alpha>.12 && x+n.hitRadius>=0 && x-n.hitRadius<=w && y+n.hitRadius>=0 && y-n.hitRadius<=h;
      if (!(n.priority && onScreen)) n.alpha *= nameShows(n, w, h);
    }
    // Every named thing in the frame can be pressed, whether or not its name is among the few written.
    // That goes by the thing, not by its name: a name fades as its point nears the frame's edge, where
    // it has no room, but the thing is still there (the grain of sand's hair and poppy seed, at its
    // edges). A thing without a hit radius of its own is in the frame while a point inside it lies
    // within about a third of its size of its middle (`body`; else the point its name starts from).
    // The press, and the dot of one whose name is not written, go on the part of it inside the frame.
    picks = [];
    for (const n of names) {
      const caption = n.caption ?? 1;
      if (!o.only && redInk.opens(n.lines[0])) {
        const at = n.body || n.at, reach = n.hitRadius || (n.size || S * .15) * view.px * (at[3] || 1) * .3;
        const x = clamp(at[0], 12, w - 12), y = clamp(at[1], bounds[0] - 16, h - bounds[1] + 16), off = Math.hypot(x - at[0], y - at[1]) / reach;
        if (n.bodyVisible || n.alpha > .15 || (!n.hitRadius && n.strength > .15 && off <= 1)) {
          const r = n.hitRadius ? Math.max(12,n.hitRadius) : clamp((n.size || S*.15)*view.px*.5,16,64);
          const marker = (n.pickOnly ? 0 : caption) * (n.hitRadius ? 1 : ease((n.strength - .15) / .3)) * (1 - ease((off - .6) / .4));
          picks.push({ x, y, r, innerRadius:n.innerRadius || 0, text: n.lines[0], marker, at, reach, guide:n.guide });
        }
      }
      n.alpha *= caption;
    }
    if (FLUO_CAPTION > .02 && !o.only) redInk.caption(ctx, w, h, ['Fluorescence view', 'DNA blue · chromosome 2 gold · spindle green · kinetochores red'], FLUO_CAPTION, { strong: 1 });
    FLUO_CAPTION = 0;
    for (const d of o.only ? dims : fewest(dims, w < 600 ? 2 : 3, S, d => d.text)) { sized(d); dimension(ctx, d, w, h); }
    const written = new Set();
    const priority = names.filter(n=>n.priority && n.alpha>.035);
    const candidates = names.filter(n=>!n.pickOnly && !n.priority);
    const captions = o.only ? names.filter(n=>!n.pickOnly) : priority.concat(fewest(candidates, w < 600 ? 3 : PRESS ? 5 : 4, S, n => n.lines[0]));
    for (const n of captions) { sized(n); if (label(ctx, n, w, h)) written.add(n.lines[0]); }
    redInk.scale(1);
    // Scale keeps invisible hit areas on the objects and draws dots only on caption leaders.
    // The homepage can also mark a named thing whose caption did not fit.
    // (With a dark edge, so it shows on a thing of its own colour.) Off the words written, toward the frame's middle,
    // while that is still on the thing.
    if (!o.explorer) for (const p of picks) if (p.marker > .04 && !written.has(p.text)) for (let k = 0, fx = p.x, fy = p.y; k < 12 && !redInk.free(fx - 7, fy - 7, 14, 14); k++) {
      const dx = w / 2 - fx, dy = h / 2 - fy, d = Math.hypot(dx, dy); if (d < 12) break;
      fx += dx / d * 12; fy += dy / d * 12;
      if (Math.hypot(fx - p.at[0], fy - p.at[1]) > p.reach) break;
      if (redInk.free(fx - 7, fy - 7, 14, 14)) { p.x = fx; p.y = fy; }
    }
    if (PRESS && !o.explorer) { ctx.save(); for (const p of picks) if (p.marker>.04 && !written.has(p.text)) { ctx.globalAlpha = .75*p.marker; ctx.fillStyle = redInk.PLATE; ctx.beginPath(); ctx.arc(p.x, p.y, 4.5, 0, TAU); ctx.fill(); redInk.dot(ctx, p.x, p.y, .9*p.marker); } ctx.restore(); }
    // The grid's square, in the corner.
    if (grid && grid.show > .05 && !o.only) redInk.note(ctx, 'Grid ' + lengthName(grid.step), w - redInk.margin(w), redInk.room.top + 10, grid.show * .8, 'right', redInk.DIM);
    if (HAZE && !hazeUsed && HAZE.width > 1) HAZE.width = HAZE.height = 1;
    hazeUsed = false;
    return view.bee;
  }
  // The named thing at a point of the last frame drawn (the name as written, for its note), or null.
  let picks = [], all = [], lastLeaf = null;
  function pick(x, y) {
    let best = null, least = 1, innerGuide = null, guideCount = 0;
    for (const p of picks) {
      const distance = Math.hypot(x - p.x, y - p.y), d = distance / p.r;
      if (distance < p.innerRadius || d >= 1) continue;
      if (lastLeaf && (p.text === OAK_NAME ? lastLeaf.handHides(x,y) : lastLeaf.coverage(x,y,p.at[2]) > .5)) continue;
      if (p.guide) {
        guideCount++;
        if (!innerGuide || p.r < innerGuide.r) innerGuide = p;
      }
      if (d < least) { least = d; best = p; }
    }
    // Several centered disks can cover one point. Choose the innermost disk that covers the tap.
    if (lastLeaf && lastLeaf.coverage(x,y,-Infinity) > .5 && (!best || best.text === OAK_NAME)) return OAK_NAME;
    return (guideCount > 1 ? innerGuide : best)?.text ?? null;
  }
  // Every name the last frame had, in view or not (for the check that each has a note).
  const named = () => all.slice();
  // Without motion: the DNA, one base pair atom by atom and a water molecule beside it, measured.
  function still(ctx, w, h) {
    const P = THINGS[index.pair], W = P.span * w / short(w, h);
    zoom(ctx, w, h, W, 2.2, null, { centre: P.centre, only: ['pair', 'nucleosome'], measured: ['pair'] });
  }

  return { zoom, get drawn() { return last; }, still, layout, short, first, pick, named, referenceAt, referencesAt, STOPS, explorerStops, handTextureBasis, SIZES, THINGS, centreAt, busy, skinTone: SKIN_TONE.slice(),
    // For the tests: how the skin's tiles stand (kept; lacking in the last frame drawn; asked for and not yet painted; painted so far;
    // the turns of painting, those over 8 ms and the longest; squares drawn with no tile).
    skinTiles: () => ({ kept: TILES.size, lacking, waiting: WANT.filter(w => !tileAt(tileKey(w[0], w[1], w[2]))).length, painting: !!JOB, ...TILE_STATS }) };
})();
// (A classic script's `const` is not a property of the global object: scale/city.js looks for the skin's tone there.)
if (typeof globalThis !== 'undefined' && !globalThis.redSizes) globalThis.redSizes = redSizes;
