// Beyond the Milky Way: the Local Group, the galaxy clusters around it, and the edge of what can
// be seen. Everything is placed by its direction in the sky and its distance, and drawn from far
// off with no perspective, so sizes and separations can be compared across the frame.
//
// Measured: the Local Group and the nearby galaxies (the homepage's list in journey.js, which names
// its sources). The clusters are placed from J2000 right ascension and declination, checked on
// 2026-11-18 against Wikipedia's list of Abell clusters. Their distances are the ones NED's
// entries give, as quoted on each cluster's Wikipedia page, rounded to 10 million light-years.
// Sources disagree by 5 to 20 percent this close in: a distance from redshift alone, with the
// Sun's own motion left in, comes out shorter (Hydra 158 against 190, Centaurus 142 against 170).
// The far galaxies sit where they are now (comoving distance, Planck 2018 cosmology), not how
// long their light has travelled: 3C 273 at z = 0.158, JADES-GS-z14-0 at z = 14.18 (ALMA) and
// MoM-z14 at z = 14.44 (Naidu et al. 2025), the farthest confirmed galaxy. The edge is drawn at
// 46.5 billion light-years, the usual figure; the same cosmology gives 45.2.
//
// Past about 100 million light-years the frame fills with the galaxies of two redshift surveys,
// each a dot at its measured place (galaxies.js, written by tools/build_galaxies.py, which says
// how a place is worked out): the 2MASS Redshift Survey over the whole sky out to about 850
// million light-years, and a ninth of the Sloan survey's main sample over a third of the sky
// out to 2.2 billion. Superclusters, walls and voids are those galaxies; they were bands and
// lines here at first (Brandon, 2026-11-25: "why are there just lines instead of super clusters
// of galaxies"). Their names stand where their papers put them (see STRUCTURES).
// Drawn, not measured: the detail inside each galaxy, each cluster's soft glow, Laniakea's edge
// as a sphere and the Boötes Void's as a circle.
import { parseFull, decodePositions, createGalaxyCard } from './far-gl.js';
import { viaCard } from './pullback.js';
const Z = cosmicZoom, RAD = Math.PI / 180, TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = v => { const n = Math.hypot(...v) || 1; return v.map(c => c / n); };
const pointing = (l, b, r = 1) => [r * Math.cos(b * RAD) * Math.cos(l * RAD), r * Math.cos(b * RAD) * Math.sin(l * RAD), r * Math.sin(b * RAD)];
const FONT = '10px ui-monospace, Consolas, monospace';
const between = (size, small, large) => ease((size - small) / (small * 1.4)) * (1 - ease((size - large) / (large * .5)));
// J2000 right ascension and declination to a galactic direction.
const T = [[-.0548755604, -.8734370902, -.4838350155], [.4941094279, -.4448296300, .7469822445], [-.8676661490, -.1980763734, .4559837762]];
const fromSky = (ra, dec, r) => { const v = [Math.cos(dec * RAD) * Math.cos(ra * RAD), Math.cos(dec * RAD) * Math.sin(ra * RAD), Math.sin(dec * RAD)]; return T.map(row => dot(row, v) * r); };

export const AU = 1.495978707e11, LY = AU * Z.auPerLightYear, EDGE = 46.5e9;
const [S0, S1, S2] = Z.view, CENTRE = Z.centre;
const galaxies = Z.galaxies, andromeda = galaxies.find(g => g.name === 'Andromeda'), triangulum = galaxies.find(g => g.name === 'Triangulum');
const NAMED = new Set(['M32', 'M110', 'M87']);
// Clusters of galaxies: J2000 right ascension and declination [deg] of the Abell catalogue's
// positions (Wikipedia, List of Abell clusters), distance [million light-years], and a rough
// radius. Distances looked up on 2026-11-18: Virgo 54, Centaurus 170, Hydra 190 (58.3 Mpc), Norma
// 221, Perseus 240, Coma 321, Leo about 330, Shapley 650. Fornax, Ophiuchus and Hercules were
// checked against NED the same day in a second pass (commit 19ac38c).
const CLUSTERS = [
  ['Virgo Cluster', 187.706, 12.391, 54, 7], ['Fornax Cluster', 54.621, -35.45, 62, 3], ['Centaurus Cluster', 192.216, -41.306, 170, 5], ['Hydra Cluster', 159.214, -27.526, 190, 5],
  ['Norma Cluster', 243.887, -60.908, 220, 6], ['Perseus Cluster', 49.652, 41.515, 240, 7], ['Leo Cluster', 176.123, 19.839, 330, 5], ['Coma Cluster', 194.953, 27.981, 320, 8],
  ['Ophiuchus Cluster', 258.108, -23.376, 410, 6], ['Hercules Cluster', 241.313, 17.749, 510, 6], ['Shapley Supercluster', 201.978, -31.492, 650, 30],
].map(([name, ra, dec, d, r]) => ({ name, d: d * 1e6, r: r * 1e6, at: fromSky(ra, dec, d * 1e6) }));
// Structures larger than clusters, from where their papers and catalogues put them (looked up on
// 2026-11-19): Laniakea, our supercluster, 520 million ly across with its middle at J2000 10h 32m,
// −46°, 250 million ly away (Tully et al. 2014); its edge is drawn as a sphere, though the real
// one is uneven. The Perseus–Pisces Supercluster, about 300 million ly long, its middle at 1h 50m,
// +36° and 250 million ly, drawn as a band toward the Perseus Cluster at one end. The CfA2 Great
// Wall (Geller and Huchra 1989), drawn through the clusters it holds: Leo, Coma and Hercules. The
// Sloan Great Wall (Gott et al. 2005), 1.37 billion ly long about a billion ly away, along the
// celestial equator from 8.7h to 13.7h. The Boötes Void, 62 Mpc (about 200 million ly) in radius,
// its middle at 14h 50m, +46° and 700 million ly. Structures whose reality is still argued over
// (the Hercules–Corona Borealis Great Wall, the Giant Arc) are left out.
const along = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const STRUCTURES = (() => {
  const cluster = name => CLUSTERS.find(c => c.name === name).at;
  const pp = fromSky(27.5, 36, 250e6), toward = unit(cluster('Perseus Cluster').map((v, i) => v - pp[i]));
  return {
    laniakea: { name: 'Laniakea Supercluster · 520 million ly across', short: 'Laniakea Supercluster', at: fromSky(158, -46, 250e6), r: 260e6 },
    walls: [
      { name: 'Perseus–Pisces Supercluster · about 300 million ly long', short: 'Perseus–Pisces', path: [pp.map((v, i) => v - toward[i] * 150e6), pp, pp.map((v, i) => v + toward[i] * 150e6)], wide: 40e6 },
      { name: 'CfA2 Great Wall · about 500 million ly long', short: 'CfA2 Great Wall', path: [cluster('Leo Cluster'), cluster('Coma Cluster'), cluster('Hercules Cluster')], wide: 60e6 },
      { name: 'Sloan Great Wall · 1.37 billion ly long', short: 'Sloan Great Wall', path: [fromSky(130.5, 0, 1e9), fromSky(168, 0, 1e9), fromSky(205.5, 0, 1e9)], wide: 90e6 },
    ],
    voids: [{ name: 'Boötes Void · about 400 million ly across, almost empty', short: 'Boötes Void', at: fromSky(222.5, 46, 700e6), r: 200e6 }],
  };
})();
// J2000 position and where the thing is now, worked out from its redshift with the Planck 2018
// cosmology: 3C 273 at z = 0.158; JADES-GS-z14-0 at z = 14.1796 (ALMA; Schouws et al. 2025), 290
// million years after the Big Bang; MoM-z14 at z = 14.44 (Naidu et al. 2025), 280 million.
const DISTANT = [
  { name: 'Quasar 3C 273 · 2.2 billion ly', at: fromSky(187.278, 2.052, 2.2e9) },
  { name: 'JADES-GS-z14-0 · seen 290 million years after the Big Bang', short: 'JADES-GS-z14-0', at: fromSky(53.083, -27.856, 33.7e9) },
  { name: 'MoM-z14 · farthest confirmed galaxy, seen 280 million years after the Big Bang', short: 'MoM-z14 · farthest confirmed', at: fromSky(150.093, 2.273, 33.9e9) },
];
const RINGS = [[1e6, '1 million light-years'], [1e7, '10 million light-years'], [1e8, '100 million light-years'], [1e9, '1 billion light-years'], [1e10, '10 billion light-years']];
const lightYears = d => d >= 1e9 ? (Math.round(d / 1e8) / 10) + ' billion ly' : d >= 1e6 ? (d >= 1e8 ? Math.round(d / 1e6) : Math.round(d / 1e5) / 10) + ' million ly' : Math.round(d).toLocaleString('en-US') + ' ly';

// The view turns, as one rotation, from the homepage's view of the Milky Way to one that looks
// across the line from the Milky Way to Andromeda, from halfway between the two discs' axes, so
// both discs show open; that line runs along the frame's longer side.
const apart = unit(andromeda.at.map((v, i) => v - CENTRE[i])), flatten = v => unit(v.map((c, i) => c - dot(v, apart) * apart[i]));
let cached = null;
function swing(w, h) {
  const wide = w >= h;
  if (cached?.wide === wide) return cached;
  const milky = flatten([0, 0, 1]); let other = flatten(cross(andromeda.major, andromeda.minor));
  if (dot(milky, other) < 0) other = other.map(v => -v);
  let into = unit(milky.map((v, i) => v + other[i])); if (dot(into, S2) < 0) into = into.map(v => -v);
  const angle = wide ? Math.PI - .3 : Math.PI / 2 + .42, u = cross(into, apart), c = Math.cos(angle), s = Math.sin(angle);
  const R = apart.map((v, i) => c * v - s * u[i]), D = apart.map((v, i) => s * v + c * u[i]);
  const Q = [0, 1, 2].map(i => [0, 1, 2].map(j => S0[j] * R[i] + S1[j] * D[i] + S2[j] * into[i]));
  const turn = Math.acos(clamp((Q[0][0] + Q[1][1] + Q[2][2] - 1) / 2, -1, 1)), axis = unit([Q[2][1] - Q[1][2], Q[0][2] - Q[2][0], Q[1][0] - Q[0][1]]);
  // Where the box round the Milky Way, Andromeda and Triangulum has its middle, from the Milky Way.
  const pts = [CENTRE, andromeda.at, triangulum.at].map(v => [dot(v, R), dot(v, D)]), xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const box = [(Math.min(...xs) + Math.max(...xs)) / 2 - pts[0][0], (Math.min(...ys) + Math.max(...ys)) / 2 - pts[0][1]];
  // A second turn, made between 1.6 and 3.6 billion light-years: to look straight down on the
  // plane of the celestial equator, with the middle of the Sloan Great Wall (11.2h on the
  // equator) up the frame. The Sloan survey looked out from the north of the Milky Way's disc,
  // so its galaxies fan out across that plane and the wall lies in it; seen from the first view
  // the fan points at the viewer and the wall is lost in it.
  const R1 = rotated(S0, axis, turn), D1 = rotated(S1, axis, turn), I1 = cross(R1, D1);
  let R2 = unit(fromSky(258, 0, 1)); const D2 = unit(fromSky(168, 0, 1)).map(v => -v); let I2 = cross(R2, D2);
  if (dot(I2, I1) < 0) { R2 = R2.map(v => -v); I2 = I2.map(v => -v); }
  const Q2 = [0, 1, 2].map(i => [0, 1, 2].map(j => R1[j] * R2[i] + D1[j] * D2[i] + I1[j] * I2[i]));
  const turn2 = Math.acos(clamp((Q2[0][0] + Q2[1][1] + Q2[2][2] - 1) / 2, -1, 1)), axis2 = unit([Q2[2][1] - Q2[1][2], Q2[0][2] - Q2[2][0], Q2[1][0] - Q2[0][1]]);
  return cached = { wide, turn, axis, box, turn2, axis2 };
}
function rotated(v, axis, angle) { const c = Math.cos(angle), s = Math.sin(angle), k = cross(axis, v), along = dot(axis, v) * (1 - c); return v.map((x, i) => x * c + k[i] * s + axis[i] * along); }

/** The frame's width [light-years] at which this module takes over from the pull back. */
export const start = (w, h) => Z.span(w, h, 1) / Z.auPerLightYear;
/** The widest frame: the observable universe with room round it. */
export const widest = (w, h) => 2 * EDGE / .82 * Math.max(1, w / h);

// ── the surveys' galaxies ──────────────────────────────────────────────────────────────────
// Fetched once, when the frame first heads out past the Earth: null until then, false if the
// file could not be had (the superstructures are then drawn as bands, as they were at first).
let web = null, asked = false, wake = null;
// Preview switches (?full=galaxies,splat,ceiling,glow,positions, or ?full=all): each removes one of
// the 2D picture's compromises on the card. Off by default; the 2D drawing ignores them (far-gl.js).
const FULL = parseFull();
const cardWanted = () => typeof studioCard !== 'undefined' && studioCard.wanted('galaxies');
/** Fetch the surveys' galaxies; `then` is called when they are ready to draw. */
export function load(then) {
  // The small Milky Way drawn once the model is too small is a picture of the model's stars;
  // it is built in the background so the zoom out does not stop to make it.
  Z.prewarm?.('Milky Way');
  if (asked) return; asked = true; wake = then;
  // `positions`: 32-bit positions (scale/galaxies32.js, written by tools/build_galaxies.py) in place
  // of the 16-bit ones. The file is fetched only under the switch; where it is missing the 16-bit ones stay.
  const finer = FULL.has('positions') && onCard() ? import('./galaxies32.js').catch(() => null) : null;
  Promise.all([import('./galaxies.js'), finer]).then(([m, m32]) => {
    web = m.GALAXIES.surveys.map(s => {
      const fine = m32?.GALAXIES32?.surveys?.find(f => f.key === s.key && f.count === s.count);
      const at = decodePositions(fine || s), n = s.count;
      // Each galaxy's light and colour (see tools/build_galaxies.py), where the file has them.
      const look = s.look ? Uint8Array.from(atob(s.look), c => c.charCodeAt(0)) : null;
      return { key: s.key, name: s.name, count: n, at, look, bits: fine ? 32 : 16 };
    });
    // The card's programs are built and the galaxies sent to it now, while the frame is still out past the Earth.
    const c = cardWanted() ? onCard() : null;
    if (c && !uploaded) { for (const set of web) c.upload(set); uploaded = true; }
    then && then();
  }).catch(() => { web = false; then && then(); });
}
// The dots are added up in a grid of the frame's pixels and the sums turned into light, so a
// hundred thousand cost a few milliseconds and crowded places glow instead of clipping. The
// picture is kept until the view changes.
// Seen through, a ball of galaxies is a blur: every wall has a crowd in front of it and behind.
// So the galaxies near the plane through the Milky Way that faces the viewer are drawn at full
// strength and the rest fainter the farther they are in front of it or behind, the way a slice
// of a redshift survey is plotted. Turning the view turns the slice, and walls come and go.
// Each galaxy is drawn at its own brightness and in its own colour, as the surveys measured them:
// a galaxy ten times as luminous as a typical one (L*) gives about three times the light here and
// one much fainter half, so the giants stand out and the faint ones still show; ellipticals
// and red galaxies are drawn gold, spirals and blue galaxies blue, and only the most crowded
// places run to white. Where galaxies crowd, in clusters and along the walls, their light also
// spreads into a soft glow, as a long exposure shows it. Brandon, 2026-11-29: the surveys'
// galaxies looked bad beside the new Milky Way.
let pane = null, paneKey = '', sums = null, tints = null, image = null, bloom = null, glow = null, glowTint = null, glowImage = null, spare = null, around = null;
const Q = 4;   // the glow is worked out on a grid a quarter as fine, and smoothed when it is drawn
function blur(a, w, h, r, tmp) {
  // Two box blurs each way come close to a Gaussian about r cells across.
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < h; y++) {
      let acc = 0; const o = y * w;
      for (let x = -r; x <= r; x++) acc += a[o + clamp(x, 0, w - 1)];
      for (let x = 0; x < w; x++) { tmp[o + x] = acc / (2 * r + 1); acc += a[o + Math.min(w - 1, x + r + 1)] - a[o + Math.max(0, x - r)]; }
    }
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let y = -r; y <= r; y++) acc += tmp[clamp(y, 0, h - 1) * w + x];
      for (let y = 0; y < h; y++) { a[y * w + x] = acc / (2 * r + 1); acc += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x]; }
    }
  }
}
const TONES = new Float32Array(2049);
// On the card (far-gl.js) the same sums are made by instanced points into a float framebuffer; the
// picture is copied once into `pane`, the 2D canvas the frame draws from, whenever the view changes.
// (The galaxies cannot be a canvas of their own stacked under or over the page's: the frame draws the
// Milky Way's small picture and its field below them and the rings, clusters, labels and the edge
// above, all on one canvas.) Nothing is read back; a lost context leaves `pane` as it was.
let rested = false, gpu = null, tried = false, uploaded = false, pacer = null, restDue = 0, lastDensity = 0, why = '', cardSize = '';
const NONE = new Set(), STEPS = ['three quarters of the pixels', 'every second galaxy'];
function onCard() {
  if (tried) return gpu && !gpu.dead ? gpu : null;
  tried = true;
  if (typeof studioCard === 'undefined') why = 'no card module';
  else if (!studioCard.wanted('galaxies')) why = 'switched off';
  // Safari: the copy from the card to the 2D canvas is a synchronous read there, and it is not measured on an iPhone yet.
  else if (/AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium|Edg/.test(navigator.userAgent) && !studioCard.forced('galaxies')) why = 'Safari: 2D unless ?galaxies=gpu';
  else {
    gpu = createGalaxyCard(document.createElement('canvas'), { onRestored: () => { paneKey = ''; cardSize = ''; wake && wake(); } });
    if (!gpu) why = 'no WebGL 2, or software WebGL';
    else pacer = studioCard.pacer({ steps: STEPS, onStep: () => { paneKey = ''; wake && wake(); } });
  }
  if (typeof studioCard !== 'undefined') studioCard.surface('galaxies', () => ({ on: !!gpu && !gpu.dead, why: why || (gpu?.dead ? 'context lost' : ''), level: pacer ? pacer.level : 0, step: pacer && pacer.step,
    typical: pacer ? pacer.info.typical : 0, ms: gpu ? gpu.ms : null, density: lastDensity }));
  return gpu;
}
/** For tests: whether the galaxies are on the card, the weak-card level (pin(n) fixes it) and the bits of the positions. */
export const galaxyCard = {
  get on() { onCard(); return !!gpu && !gpu.dead; }, get why() { return why; }, get switches() { return [...FULL]; },
  get bits() { return web ? web.map(s => s.bits) : []; }, get precision() { return gpu ? gpu.info.precision : ''; }, get density() { return lastDensity; },
  pin(level) { onCard(); if (pacer) pacer.pin(level); }, get canvas() { return gpu ? gpu.canvas : null; },
};
// The card's memory and the pictures' are given back once the frame has been away from the galaxies a while.
function rest() {
  if (performance.now() < restDue) { setTimeout(rest, restDue - performance.now() + 50); return; }
  gpu?.release(); if (pane) pane.width = pane.height = 0; if (bloom) bloom.width = bloom.height = 0;
  paneKey = ''; cardSize = ''; sums = tints = glow = glowTint = spare = around = image = glowImage = null;
}
function dots(ctx, w, h, right, down, px, ox, oy, W, alpha) {
  const card = onCard(), full = card ? FULL : NONE, level = card && pacer ? (pacer.take(), pacer.level) : 0;
  // Today's picture: at most 1.65 pixels a pixel and 1.4 million pixels. `galaxies`: the device's own density.
  const today = Math.min(1.65, ctx.getTransform().a || 1, Math.sqrt(1.4e6 / (w * h)));
  let s = full.has('galaxies') ? studioCard.density(w, h) : today;
  // The glow is a wide, soft thing: its grid keeps its size on the screen when the picture gets finer.
  const cell = full.has('galaxies') ? Math.max(Q, Math.round(Q * s / today)) : Q;
  if (level >= 1) s *= .75;
  const bw = Math.max(2, Math.round(w * s)), bh = Math.max(2, Math.round(h * s));
  lastDensity = s;
  pane ??= document.createElement('canvas');
  // The dots' two colors, faint and crowded, as the page's theme turns them: the site's theme
  // changes every colour a canvas is given (in light mode the sky is pale and the galaxies dark),
  // but these pixels are written directly, so the colours are passed through a context first.
  const pen = pane.getContext('2d'), inked = c => { pen.fillStyle = c; const v = String(pen.fillStyle); return /^#[0-9a-f]{6}$/i.test(v) ? v : c; };
  const blue = inked('#94afff'), plain = inked('#e9ecf8'), gold = inked('#ffc67e'), crowded = inked('#fff8ee'), rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const key = [bw, bh, px, ox, oy, right, down, blue, plain, gold, crowded, card ? 'card' + level + [...full].join('+') : 'cpu'].join();
  let rebuilt = false;
  if (key !== paneKey) {
    paneKey = key;
    // A galaxy is a soft dot about three pixels across while there are few enough light-years to
    // a pixel to tell them apart, and a single pixel's worth of light once they crowd.
    const wide = clamp(1 - Math.log(1 / px / 5e5) / Math.log(6), 0, 1), side = .5 * wide, corner = .18 * wide * wide, k = px * s;
    const ax = right[0] * k, ay = right[1] * k, az = right[2] * k, bx = down[0] * k, by = down[1] * k, bz = down[2] * k, x0 = ox * s, y0 = oy * s;
    const into = cross(right, down), thick = 1 / (.11 * W * clamp(w / 900, .45, 1)) ** 2, FAINT = .1;   // a narrow frame crowds sooner: a thinner slice
    // The near survey holds every galaxy it found and the far one a ninth of its own, so from
    // far out the near one would be a white ball in the middle: it is turned down as the frame widens.
    const lumOf = set => set.key === '2mrs' ? 1 - .62 * ease(Math.log(W / 1.2e9) / Math.log(3.5)) : 1;
    let drawn = false;
    if (card) {
      // A changed camera needs another picture, not new card buffers. Ignore only allocation
      // and upload frames; ignoring every changed picture kept the pacer blind during zooms.
      const sizeKey = [bw, bh, cell, full.has('glow')].join();
      rebuilt = sizeKey !== cardSize || !uploaded; cardSize = sizeKey;
      if (!uploaded) { for (const set of web) card.upload(set); uploaded = true; }
      if (pane.width !== bw || pane.height !== bh) { pane.width = bw; pane.height = bh; }
      const out = card.render({ bw, bh, A: [ax, ay, az], B: [bx, by, bz], O: [x0, y0], into, thick, wide, side, corner, Q: cell, density: s, ref: full.has('galaxies') ? today : s, stride: level >= 2 ? 2 : 1,
        colors: { blue: rgb(blue).map(v => v / 255), plain: rgb(plain).map(v => v / 255), gold: rgb(gold).map(v => v / 255), hi: rgb(crowded).map(v => v / 255) },
        sets: web.map(set => ({ set, lum: lumOf(set) })), full: { splat: full.has('splat'), ceiling: full.has('ceiling'), glow: full.has('glow') } });
      if (out) { pen.clearRect(0, 0, bw, bh); pen.drawImage(out, 0, 0); drawn = true; }
    }
    if (!drawn) {
    const gw = Math.ceil(bw / Q), gh = Math.ceil(bh / Q);
    if (pane.width !== bw || pane.height !== bh || !sums) {
      pane.width = bw; pane.height = bh; sums = new Float32Array(bw * bh); tints = new Float32Array(bw * bh); image = pane.getContext('2d').createImageData(bw, bh);
      bloom ??= document.createElement('canvas'); bloom.width = gw; bloom.height = gh;
      glow = new Float32Array(gw * gh); glowTint = new Float32Array(gw * gh); spare = new Float32Array(gw * gh); glowImage = bloom.getContext('2d').createImageData(gw, gh); around = new Float32Array(gw * gh);
    }
    sums.fill(0); tints.fill(0); glow.fill(0); glowTint.fill(0);
    for (const set of web) {
      const a = set.at, look = set.look, lum = lumOf(set);
      for (let i = 0; i < a.length; i += 3) {
        const x = x0 + a[i] * ax + a[i + 1] * ay + a[i + 2] * az, y = y0 + a[i] * bx + a[i + 1] * by + a[i + 2] * bz;
        if (x < 1 || y < 1 || x >= bw - 2 || y >= bh - 2) continue;
        const g = i / 3, L = look ? Math.pow(10, .8 * (look[2 * g] / 80 - 2)) : 1, red = look ? look[2 * g + 1] / 255 : .5;
        const deep = a[i] * into[0] + a[i + 1] * into[1] + a[i + 2] * into[2], q = lum * clamp(.5 + .5 * L, .5, 5) * (FAINT + (1 - FAINT) * Math.exp(-deep * deep * thick));
        const xi = x | 0, yi = y | 0, fx = x - xi, fy = y - yi, o = yi * bw + xi;
        // The dot's light is shared between the four pixels round its place, so it does not jump as the view turns.
        const q00 = q * (1 - fx) * (1 - fy), q10 = q * fx * (1 - fy), q01 = q * (1 - fx) * fy, q11 = q * fx * fy;
        sums[o] += q00; sums[o + 1] += q10; sums[o + bw] += q01; sums[o + bw + 1] += q11;
        tints[o] += q00 * red; tints[o + 1] += q10 * red; tints[o + bw] += q01 * red; tints[o + bw + 1] += q11 * red;
        const G = (y / Q | 0) * gw + (x / Q | 0); glow[G] += q; glowTint[G] += q * red;
        // A soft dot about three pixels across while the galaxies can be told apart, wider for the brightest.
        const spread = side + (L > 2 ? .15 * Math.min(1, L / 5) * Math.max(wide, .35) : 0);
        if (spread > .02) {
          const c = (fx < .5 ? o : o + 1) + (fy < .5 ? 0 : bw), e = q * spread, n = q * (corner + (spread - side) * .5);
          sums[c - 1] += e; sums[c + 1] += e; sums[c - bw] += e; sums[c + bw] += e;
          sums[c - bw - 1] += n; sums[c - bw + 1] += n; sums[c + bw - 1] += n; sums[c + bw + 1] += n;
          const er = e * red, nr = n * red;
          tints[c - 1] += er; tints[c + 1] += er; tints[c - bw] += er; tints[c + bw] += er;
          tints[c - bw - 1] += nr; tints[c - bw + 1] += nr; tints[c + bw - 1] += nr; tints[c + bw + 1] += nr;
        }
      }
    }
    // From sums to light: faint where there is one galaxy, bright and warmer where there are many.
    // How bright a sum is depends on how crowded the picture is (a phone's frame holds the same
    // galaxies in a seventh of the pixels): a pixel with the usual sum comes out at about two-fifths.
    let lit = 0, total = 0;
    for (let i = 0; i < sums.length; i++) { const v = sums[i]; if (v > 0) { lit++; total += v; } }
    const gain = clamp(.6 / Math.pow(total / (lit || 1), .8), .05, 2), out = new Uint32Array(image.data.buffer);
    // (A table from sum to strength, 64 steps to a galaxy's worth of light, saves working it out for every pixel.)
    // Colour runs from blue (spirals, the blue cloud) through near-white (no type known) to gold
    // (ellipticals, the red sequence).
    const b = rgb(blue), m = rgb(plain), o = rgb(gold), hi = rgb(crowded);
    const hue = (red, c) => red < .5 ? b[c] + (m[c] - b[c]) * red * 2 : m[c] + (o[c] - m[c]) * (red * 2 - 1);
    for (let n = 1; n < TONES.length; n++) TONES[n] = 1 - Math.exp(-Math.pow(n / 64, .9) * gain);
    for (let i = 0; i < sums.length; i++) {
      const v = sums[i]; if (!(v > 0)) { out[i] = 0; continue; }
      const t = TONES[Math.min(TONES.length - 1, (v * 64 + 1) | 0)], red = tints[i] / v, white = t > .6 ? ((t - .6) / .4) ** 2 : 0;
      const r = hue(red, 0), g = hue(red, 1), bl = hue(red, 2);
      out[i] = (255 * t) << 24 | (bl + (hi[2] - bl) * white) << 16 | (g + (hi[1] - g) * white) << 8 | (r + (hi[0] - r) * white);
    }
    pen.putImageData(image, 0, 0);
    // The glow: the galaxies' light smoothed over about fifteen pixels, kept only where it stands
    // well above what is round it (smoothed over about sixty), so the clusters and the walls'
    // densest knots shine and the voids and the evenly crowded middle do not fog over.
    blur(glow, gw, gh, 2, spare); blur(glowTint, gw, gh, 2, spare);
    around.set(glow); blur(around, gw, gh, 8, spare);
    let mean = 0; for (let i = 0; i < glow.length; i++) mean += glow[i]; mean /= glow.length || 1;
    const gout = new Uint32Array(glowImage.data.buffer);
    for (let i = 0; i < glow.length; i++) {
      // (A few galaxies close together are not a cluster: the glow also needs about fifty within it.)
      const v = glow[i], over = Math.min(v / (around[i] + .5 * mean || 1) - 1.25, v / Math.max(2 * mean, .4) - 1);
      if (!(over > 0)) { gout[i] = 0; continue; }
      const t = .5 * (1 - Math.exp(-over * .9)), red = glowTint[i] / v;
      gout[i] = (255 * t) << 24 | hue(red, 2) << 16 | hue(red, 1) << 8 | hue(red, 0);
    }
    bloom.getContext('2d').putImageData(glowImage, 0, 0);
    pen.save(); pen.globalCompositeOperation = 'destination-over'; pen.imageSmoothingEnabled = true; pen.drawImage(bloom, 0, 0, gw * Q, gh * Q); pen.restore();
    }
  }
  ctx.save(); ctx.globalAlpha = alpha; ctx.drawImage(pane, 0, 0, w, h); ctx.restore();
  if (card && pacer) pacer.frame(rebuilt);
  restDue = performance.now() + 15000; if (!rested) { rested = true; setTimeout(() => { rested = false; rest(); }, 15000); }
}

const SIDE = new Map();
// A ring's name stays on its ring. It stands at a place of its own along the circle (a fraction of the way between two of
// the 120 points) and slides along the circle toward the best place (the point farthest toward the upper right that is
// in the frame), at most about 1,500 px a second, however big the circle: the best place can pass from one part of a
// large circle to another between two frames, and the name used to be carried across the frame in a few of them. It
// fades over the 30 px before the frame's edge. Where it has run out of sight, the old name fades out there and a new
// one comes up at the new place. The two ends of the visible arc can score nearly the same: the name keeps its place
// while that is within thirty points of the best.
const RING_NAME = new Map();
let ringSliding = false, ringGen = 0;
function ringName(name, path, w, h, spent) {
  const n = path.length - 1, now = performance.now();
  const at = u => { const i = Math.floor(u), t = u - i, a = path[(i % n + n) % n], b = path[((i + 1) % n + n) % n]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
  const zones = [x => x > 70 && x < w - 70, y => y > 60 && y < h - 90], wide = [x => x > 40 && x < w - 40, y => y > 30 && y < h - 60];
  let here = null, best = null, bestU = -1;
  for (const [okX, okY] of [zones, wide]) {
    here = p => okX(p[0]) && okY(p[1]) ? p : null;
    for (let i = 0; i < n; i++) { const p = here(path[i]); if (p && (!best || p[0] - p[1] * .4 > best[0] - best[1] * .4)) { best = p; bestU = i; } }
    if (best) {
      const centre = bestU;
      for (const side of [-1, 1]) for (let k = 1; k < 8; k++) { const u = centre + side * k / 8, p = here(at(u)); if (p && p[0] - p[1] * .4 > best[0] - best[1] * .4) { best = p; bestU = u; } }
      break;
    }
  }
  let on = RING_NAME.get(name);
  if (best && on && now - on.t <= 400) { const c = here(at(on.u)); if (c && c[0] - c[1] * .4 > best[0] - best[1] * .4 - 30) { best = c; bestU = on.u; } }
  if (!on || now - on.t > 400) { if (!best) { RING_NAME.delete(name); return null; } on = { u: bestU, t: now, gen: ++ringGen }; RING_NAME.set(name, on); }
  const edge = u => { const [x, y] = at(u); return [x, y, ease(Math.min(x - 40, w - 40 - x, y - 30, h - 60 - y) / 30)]; };
  if (best && edge(on.u)[2] < .005) { on.u = bestU; on.gen = ++ringGen; }
  else if (best) {
    let d = bestU - on.u; d -= n * Math.round(d / n);
    if (spent > 0) {
      const [x0, y0] = at(on.u), [x1, y1] = at(on.u + Math.sign(d || 1)), pixels = Math.hypot(x1 - x0, y1 - y0) || 1, most = 330 * spent / pixels;
      on.u += Math.max(-most, Math.min(most, d * Math.min(1, spent * 1.9)));
    }
    if (Math.abs(d) > .02) ringSliding = true;
  }
  on.t = now;
  const [x, y, inside] = edge(on.u);
  return { key: name + '\u0002' + on.gen, x, y, inside };
}
// Each name keeps how far it has faded in (p) and where it was last written, so one that finds no
// room, or leaves the places it may be written, fades out where it was over a fifth of a second
// instead of vanishing in a frame; and one that comes back fades in again. Clock in milliseconds.
const NAMES = new Map(), NAME_FADE = 220;
let nameAt = 0, namesBusy = false;
/** Whether names are still fading, so the page draws another frame. */
export const busy = () => namesBusy;
export function draw(ctx, w, h, W, R = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], onSource = null) {
  const W1 = start(w, h), px = w / W, largest = Math.max(w, h), home = Z.finished(w, h), sw = swing(w, h);
  // The turn and the move to the Local Group's middle are done by 1.6 million light-years across.
  const t = ease(Math.log(W / W1) / Math.log(1.6e6 / W1)), t2 = web ? ease(Math.log(W / 1.6e9) / Math.log(2.25)) : 0;
  let r0 = rotated(S0, sw.axis, sw.turn * t), d0 = rotated(S1, sw.axis, sw.turn * t);
  if (t2 > 0) { r0 = rotated(r0, sw.axis2, sw.turn2 * t2); d0 = rotated(d0, sw.axis2, sw.turn2 * t2); }
  const i0 = cross(r0, d0);
  // The visitor's own turn comes last, about the Milky Way.
  const right = r0.map((v, i) => R[0][0] * v + R[0][1] * d0[i] + R[0][2] * i0[i]), down = r0.map((v, i) => R[1][0] * v + R[1][1] * d0[i] + R[1][2] * i0[i]);
  // The Milky Way moves toward its place in the Local Group's frame only as fast as the frame
  // widens, so it stays in view all the way out.
  const move = ease(clamp(.3 * w / (Math.hypot(...sw.box) * px))) * ease(Math.log(W / W1) / Math.log(1.6));
  const mx = w / 2 - sw.box[0] * px * move, my = h / 2 - sw.box[1] * px * move;
  const at = v => [mx + (dot(v, right) - dot(CENTRE, right)) * px, my + (dot(v, down) - dot(CENTRE, down)) * px];
  const disc = 50000 * px, notes = ease(Math.log(W / W1) / Math.log(4)), boxes = [[0, h - 40, w, h], [0, 0, w, 24], [0, 0, 190, 78]], labels = [];
  Z.beyond(ease(Math.log(W / W1) / Math.log(1.8)));

  // The Milky Way: the homepage's model while it is large enough to show, then one small picture.
  const model = ease((disc - 22) / 30);
  if (model > 0) viaCard(ctx, c => Z.draw(c, w, h, 0, 1, null, 0, 1, 0, { x: mx, y: my, r: home.poseRadius * disc / home.discRadius, normal: Z.axis, fit: 1 }, [[dot(right, S0), dot(right, S1), dot(right, S2)], [dot(down, S0), dot(down, S1), dot(down, S2)]], 1, model > .5 ? onSource : null));
  if (model < 1) {
    ctx.save(); ctx.globalAlpha = 1 - model; studioScenes.field(ctx, w, h, '#10121c');
    const r = Math.max(disc, 1.6), glow = ctx.createRadialGradient(mx, my, 0, mx, my, Math.max(r * .4, 2.4));
    glow.addColorStop(0, '#fff4dc'); glow.addColorStop(.35, '#ffe2b49a'); glow.addColorStop(1, '#d8dcf000'); ctx.fillStyle = glow; ctx.fillRect(mx - r, my - r, 2 * r, 2 * r);
    if (disc > 2) { ctx.transform(right[0] * disc, down[0] * disc, right[1] * disc, down[1] * disc, mx, my); ctx.drawImage(Z.picture('spiral', 'Milky Way'), -1, -1, 2, 2); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (1 - model) * .55; ctx.drawImage(Z.picture('spiral', 'Milky Way'), -1, -1, 2, 2); }
    ctx.restore();
  }
  boxes.push([mx - Math.max(8, disc * 1.1), my - Math.max(8, disc * 1.1), mx + Math.max(8, disc * 1.1), my + Math.max(8, disc * 1.1)]);

  // The surveys' galaxies, from where the nearest of them come into the frame.
  const mapped = web ? ease(Math.log(W / 5e7) / Math.log(3)) : 0;
  if (mapped > .01) dots(ctx, w, h, right, down, px, mx - dot(CENTRE, right) * px, my - dot(CENTRE, down) * px, W, mapped);

  // Circles of fixed radius around the Milky Way, in its plane.
  ctx.save(); ctx.lineWidth = .8; ctx.strokeStyle = '#9fb3c8';
  const spent = nameAt ? clamp((performance.now() - nameAt) / NAME_FADE, 0, .34) : .34; ringSliding = false;
  for (const [r, name] of RINGS) {
    const alpha = between(r * px, 34, 1.25 * largest) * notes; if (alpha < .02) { RING_NAME.delete(name); continue; }
    ctx.globalAlpha = alpha * .3; ctx.setLineDash([2, 5]); ctx.beginPath(); const path = [];
    for (let i = 0; i <= 120; i++) { const p = at(pointing(i * 3, 0, r).map((c, j) => c + CENTRE[j])); path.push(p); if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }
    ctx.stroke(); ctx.setLineDash([]);
    const spot = ringName(name, path, w, h, spent);
    if (spot) labels.push({ text: name, key: spot.key, x: spot.x, y: spot.y - 9, alpha: alpha * .8 * spot.inside, ink: '#aebfd2', gap: 6, rank: 5 });
  }
  ctx.restore();

  // The galaxies. Once a galaxy is within a few pixels of the Milky Way it is part of the same dot.
  const own = typeof studioCanvas2D !== 'undefined' && studioCanvas2D.full('galaxies');
  // While the view turns toward the Local Group's plane, a galaxy tens of millions of light-years out along the line of
  // sight sweeps across the frame in a few steps of the zoom (the Pinwheel Galaxy, at 640,000 light-years across): the
  // frame shows only what lies within a few frame widths in depth of the Milky Way, and the rest fades in as it widens.
  const into = cross(right, down);
  for (const g of galaxies) {
    const [x, y] = at(g.at), radius = g.size / 2 * px, depth = Math.abs(dot(into, g.at) - dot(into, CENTRE)) / W, merged = ease((Math.hypot(x - mx, y - my) - 3) / 6) * (1 - ease((depth - 6) / 10));
    if (merged < .01 || x < -radius - 4 || x > w + radius + 4 || y < -radius - 4 || y > h + radius + 4) continue;
    if (onSource) onSource(g.name, x, y, g.d / (g.d + W * .5), merged * (g.big ? 1 : .35));
    ctx.save(); ctx.globalAlpha = merged;
    // A galaxy a pixel or two across is a soft dot; as it grows the dot hands over to its own picture
    // through a crossfade (it used to switch at a radius of 2 pixels: the dot's glow shrank and the picture came in whole).
    const grown = ease((radius - 1.2) / 2), spiral = g.kind === 'spiral';
    if (grown < 1) {
      const r = Math.max(1.3, radius * 1.3), f = ctx.createRadialGradient(x, y, 0, x, y, r * 1.8);
      f.addColorStop(0, '#f6efdf'); f.addColorStop(.35, '#e8dfcc90'); f.addColorStop(1, '#e8dfcc00'); ctx.globalAlpha = merged * (1 - grown); ctx.fillStyle = f; ctx.fillRect(x - r * 1.8, y - r * 1.8, r * 3.6, r * 3.6);
    }
    if (grown > 0) {
      ctx.globalAlpha = merged * grown;
      const r = Math.max(2.2, radius * (spiral ? .34 : .4)), f = ctx.createRadialGradient(x, y, 0, x, y, r);
      f.addColorStop(0, spiral ? '#fff4dc' : '#eef0ff'); f.addColorStop(.3, spiral ? '#ffe2b49a' : '#dde2fa80'); f.addColorStop(1, '#d8dcf000'); ctx.fillStyle = f; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
      let ux = dot(g.major, right), uy = dot(g.major, down), vx = dot(g.minor, right), vy = dot(g.minor, down);
      if (!spiral) { const n = Math.hypot(ux, uy) || 1, f = g.kind === 'cloud' ? .72 : 1; [ux, uy] = [ux / n, uy / n]; [vx, vy] = [-uy * f, ux * f]; }
      // ?full=galaxies (the homepage's row): each galaxy its own picture, at about its size on the screen.
      const t = ctx.getTransform(), pictures = Z.galaxyPictures(g.name, g.kind, g.name, 2 * radius * Math.hypot(t.a, t.b), own), a0 = ctx.globalAlpha;
      ctx.transform(ux * radius, uy * radius, vx * radius, vy * radius, x, y);
      for (const [image, k] of pictures) { ctx.globalAlpha = a0 * k; ctx.drawImage(image, -1, -1, 2, 2); }
      if (spiral && radius < 90) { ctx.globalCompositeOperation = 'lighter'; for (const [image, k] of pictures) { ctx.globalAlpha = merged * grown * .55 * k; ctx.drawImage(image, -1, -1, 2, 2); } }
      if (radius > 4) boxes.push([x - radius * .8, y - radius * .8, x + radius * .8, y + radius * .8]);
    }
    ctx.restore();
    if (g.big || NAMED.has(g.name)) labels.push({ text: g.name + ' · ' + lightYears(g.d), x, y, alpha: notes * merged * ease((Math.hypot(x - mx, y - my) - 60) / 30) * (g.big ? 1 : .72) * (1 - ease(Math.log(W / 6e7) / Math.log(2.5))), ink: g.big ? '#d9e2f0' : '#a9b8cc', gap: Math.max(radius, 3) + 6, rank: g.big ? 1 : 3 });
  }

  // Clusters of galaxies, each as one soft patch of its rough size.
  const clustered = ease(Math.log(W / 4e7) / Math.log(3));
  if (clustered > .01) for (const c of CLUSTERS) {
    const [x, y] = at(c.at), r = Math.max(3, c.r * px), merged = ease((Math.hypot(x - mx, y - my) - 6) / 10);
    if (x < -r || x > w + r || y < -r || y > h + r || merged < .01) continue;
    if (onSource) onSource(c.name, x, y, c.d / (c.d + W * .5), clustered * merged);
    const f = ctx.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, '#f3e6d0d0'); f.addColorStop(.4, '#d9c8e860'); f.addColorStop(1, '#b9b4e000');
    // Among its own galaxies a cluster needs only a faint glow to be found by.
    ctx.save(); ctx.globalAlpha = clustered * merged * (web ? .4 : 1); ctx.fillStyle = f; ctx.fillRect(x - r, y - r, 2 * r, 2 * r); ctx.restore();
    labels.push({ text: c.name + ' · ' + lightYears(c.d), x, y, alpha: clustered * merged * ease((Math.hypot(x - mx, y - my) - 40) / 30), ink: '#e4d6ee', gap: Math.min(r, 14) + 5, rank: 2 });
  }
  // Superclusters, great walls and voids, from about 300 million light-years across to 20 billion.
  const huge = ease(Math.log(W / 1.5e8) / Math.log(3)) * (1 - ease(Math.log(W / 2e10) / Math.log(2.5)));
  if (huge > .01) {
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const L = STRUCTURES.laniakea, [lx, ly] = at(L.at), lr = L.r * px;
    const sphere = ease((lr - 10) / 20);                              // fades in as it grows: it used to appear whole at 20 pixels
    if (sphere > .01) {
      const f = ctx.createRadialGradient(lx, ly, 0, lx, ly, lr); f.addColorStop(0, '#c4fa7910'); f.addColorStop(1, '#c4fa7904');
      ctx.globalAlpha = huge * sphere; ctx.fillStyle = f; ctx.beginPath(); ctx.arc(lx, ly, lr, 0, TAU); ctx.fill();
      ctx.globalAlpha = huge * sphere * (web ? .45 : .7); ctx.strokeStyle = '#c4fa79'; ctx.lineWidth = 1; ctx.setLineDash([6, 5]); ctx.stroke(); ctx.setLineDash([]);
      labels.push({ text: w < 600 ? L.short : L.name, x: lx + lr * .7071, y: ly - lr * .7071, alpha: huge * sphere, ink: '#d8f7b8', gap: 6, rank: 1 });
    }
    for (const v of STRUCTURES.voids) {
      const [x, y] = at(v.at), r = v.r * px, vis = ease((r - 3) / 6); if (vis < .01) continue;
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
      if (!web) { ctx.globalAlpha = huge * vis * .35; ctx.fillStyle = '#05060a'; ctx.fill(); }
      ctx.globalAlpha = huge * vis * (web ? .4 : .6); ctx.strokeStyle = '#8a93b8'; ctx.lineWidth = 1; ctx.setLineDash([2, 4]); ctx.stroke(); ctx.setLineDash([]);
      labels.push({ text: w < 600 ? v.short : v.name, x, y, alpha: huge * vis, ink: '#b8c0dc', gap: 4, rank: 2 });
    }
    for (const s of STRUCTURES.walls) {
      const pts = []; for (let i = 0; i < s.path.length - 1; i++) for (let k = 0; k < 12; k++) pts.push(at(along(s.path[i], s.path[i + 1], k / 12)));
      pts.push(at(s.path[s.path.length - 1]));
      const wide = Math.max(3, s.wide * px);
      // With the galaxies in the frame a wall is its galaxies, and only its name is written.
      if (!web) for (const [lw, a, ink] of [[wide, .1, '#d9c8e8'], [Math.max(1.2, wide * .45), .14, '#e4d6ee'], [Math.max(1, wide * .12), .4, '#f3e6d0']]) {
        ctx.globalAlpha = huge * a; ctx.strokeStyle = ink; ctx.lineWidth = lw; ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
      }
      const [x, y] = pts[Math.floor(pts.length / 2)];
      labels.push({ text: w < 600 ? s.short : s.name, x, y, alpha: huge, ink: '#e8dcf4', gap: (web ? Math.min(wide, 24) : wide) / 2 + 6, rank: 1 });
    }
    ctx.restore();
  }
  const deep = ease(Math.log(W / 1.5e9) / Math.log(3));
  if (deep > .01) for (const d of DISTANT) {
    const [x, y] = at(d.at), merged = ease((Math.hypot(x - mx, y - my) - 6) / 10); if (merged < .01) continue;
    if (onSource) { const distance = Math.hypot(...d.at); onSource(d.name, x, y, distance / (distance + W * .5), deep * merged); }
    ctx.save(); ctx.globalAlpha = deep * merged; ctx.strokeStyle = '#e9c79a'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y - 4.5); ctx.lineTo(x + 4.5, y); ctx.lineTo(x, y + 4.5); ctx.lineTo(x - 4.5, y); ctx.closePath(); ctx.stroke(); ctx.restore();
    labels.push({ text: w < 600 && d.short ? d.short : d.name, x, y, alpha: deep * merged * ease((Math.hypot(x - mx, y - my) - 40) / 30), ink: '#ecd3ae', gap: 10, rank: 2 });
  }

  // The edge of the observable universe: a sphere around us, so a circle from any side.
  const edge = EDGE * px, seen = ease((edge - 30) / 60);
  if (seen > .01 && edge < 3 * largest) {
    ctx.save(); ctx.globalAlpha = seen; ctx.strokeStyle = '#e9c79a'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(mx, my, edge, 0, TAU); ctx.stroke();
    // Beyond it nothing can be seen yet: the frame is darker there.
    ctx.globalAlpha = seen * .55; ctx.fillStyle = '#07080d'; ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.arc(mx, my, edge, 0, TAU, true); ctx.fill('evenodd'); ctx.restore();
    const a = -Math.PI * (w >= h ? .25 : .5);
    labels.push({ text: w < 600 ? 'Edge of the observable universe' : 'Edge of the observable universe · 46.5 billion ly away', x: mx + Math.cos(a) * edge, y: my + Math.sin(a) * edge, alpha: seen, ink: '#ecd3ae', gap: 8, rank: 0 });
  }
  labels.push({ text: W > 3e8 ? 'You are here' : 'Milky Way · you are here', x: mx, y: my, alpha: notes, ink: '#ecd3ae', gap: Math.max(disc, 4) + 6, rank: 0, free: true });

  // Names, the most important first, each on whichever side of its mark is free.
  ctx.save(); ctx.font = FONT; ctx.textBaseline = 'middle';
  // What the dots are, in the frame's lower corner; pressing it opens the note that says how they were mapped.
  const captioned = ease((mapped - .1) / .4);
  if (captioned > .01) {
    // (On a narrow frame the ruler has the lower edge, so it goes in the upper corner.)
    const text = w < 600 ? 'Each dot · one galaxy' : 'Each dot · one galaxy, where two surveys measured it', tw = ctx.measureText(text).width, ty = w < 600 ? 14 : h - 17;
    ctx.globalAlpha = captioned * .7; ctx.fillStyle = '#0b0d15'; ctx.fillRect(w - 21 - tw, ty - 8, tw + 10, 16);
    ctx.globalAlpha = captioned * .9; ctx.lineWidth = 2.6; ctx.strokeStyle = '#12121ca8'; ctx.strokeText(text, w - 16 - tw, ty); ctx.fillStyle = '#c9d3e6'; ctx.fillText(text, w - 16 - tw, ty);
  }
  const clock = performance.now(); if (clock - nameAt > 1500) NAMES.clear();
  const dt = nameAt ? clamp((clock - nameAt) / NAME_FADE, 0, .34) : .34; nameAt = clock; namesBusy = ringSliding;   // (never more than a third of the fade in one frame: a slow frame does not make it a jump)
  const written = new Set();
  const write = (text, e) => {
    if (e.a < .01) return;
    // Among the dots a name needs a plate under it to be read.
    if (e.plate > .05) { ctx.globalAlpha = e.a * e.plate * .7; ctx.fillStyle = '#0b0d15'; ctx.fillRect(e.bx - 3, e.by, e.width + 6, 14); }
    ctx.globalAlpha = e.a; ctx.lineWidth = 2.6; ctx.strokeStyle = '#12121ca8'; ctx.strokeText(text, e.bx + 2, e.by + 7); ctx.fillStyle = e.ink; ctx.fillText(text, e.bx + 2, e.by + 7);
  };
  for (const l of labels.sort((a, b) => a.rank - b.rank)) {
    // A name does not appear whole where its mark comes within reach of the frame's edge: it fades in over the last 30 pixels.
    const edge = ease(Math.min(l.x - 4, w - 4 - l.x, l.y - 4, h - 4 - l.y) / 30), alpha = l.alpha * edge;
    if (alpha < .03) continue;
    // The side it had last frame first, so names do not jump from side to side.
    const key = l.key || l.text, width = ctx.measureText(l.text).width + 4, g = l.gap, from = SIDE.get(key) || 0;
    const sides = [[g, 0], [-g - width, 0], [g * .6, 13], [g * .6, -13], [-g * .6 - width, 13], [-g * .6 - width, -13], [-width / 2, g + 9], [-width / 2, -g - 9]];
    for (let n = 0; n < sides.length; n++) {
      const k = (from + n) % sides.length, [dx, dy] = sides[k], b = [l.x + dx - 2, l.y + dy - 7, l.x + dx + width, l.y + dy + 7];
      if (b[2] > w - 6 || b[0] < 6 || b[1] < 6 || b[3] > h - 6 || boxes.some((o, i) => !(l.free && i === 3) && b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])) continue;
      SIDE.set(key, k); boxes.push(b);
      let e = NAMES.get(key); if (!e) { e = { a: 0, ox: dx, oy: dy, text: l.text }; NAMES.set(key, e); }
      // A name that changes sides glides to the new one, and one that fades does so at a pace of a fifth of a second
      // from nothing to full, so neither a jump of place nor a jump of strength shows (back from a fade-out, from the level it had).
      // (A mark that itself jumps, as a ring's name does where the ring leaves the places a name may stand, keeps its name where it was and glides it over.)
      if (e.mx !== undefined && Math.hypot(l.x - e.mx, l.y - e.my) > 30) { e.ox += e.mx - l.x; e.oy += e.my - l.y; }
      e.mx = l.x; e.my = l.y;
      // (At most about 1,500 px a second: a name that crosses its mark, from the right of a big disc to its left, used to cover a third of the way in its first frame.)
      const glide = Math.min(1, dt * 3.2); let mx = (dx - e.ox) * glide, my = (dy - e.oy) * glide; const run = Math.hypot(mx, my), most = 330 * dt; if (run > most) { mx *= most / run; my *= most / run; }
      e.ox += mx; e.oy += my;
      e.a += clamp(alpha - e.a, -dt, dt); e.bx = l.x + e.ox - 2; e.by = l.y + e.oy - 7; e.width = width; e.ink = l.ink; e.plate = mapped;
      written.add(key); write(l.text, e); if (Math.abs(alpha - e.a) > .005 || Math.hypot(dx - e.ox, dy - e.oy) > .5) namesBusy = true; break;
    }
  }
  // Names not written this frame fade out where they were.
  for (const [key, e] of NAMES) {
    if (written.has(key)) continue;
    e.a -= dt; if (e.a <= .005) { NAMES.delete(key); continue; }
    write(e.text, e); namesBusy = true;
  }
  ctx.restore();
}
