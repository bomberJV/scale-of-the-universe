// Giant stars, set where the Sun is, for scale (Brandon, 2026-11-21: "a giant star in space").
// None of them is there: each is drawn as a faint ball about the Sun, at its real size, to be
// seen against the planets' orbits. Radii in solar radii (6.957 × 10⁸ m): Rigel about 74
// (Shultz et al. 2014); Betelgeuse about 764 (Joyce et al. 2020); Stephenson 2-18 about 2,150
// (Fok et al. 2012), the largest estimate for any star and an uncertain one, so its edge is dashed.
const AU = 1.495978707e11, SUN = 6.957e8, TAU = Math.PI * 2;
const ease = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const GIANTS = [
  { name: 'Rigel', radius: 74, words: 'Rigel · set where the Sun is, it would nearly reach Mercury', short: 'Rigel · would nearly reach Mercury', core: '#dfe9ff', rim: '#8fb4ff' },
  { name: 'Betelgeuse', radius: 764, words: 'Betelgeuse · set where the Sun is, it would reach past Mars', short: 'Betelgeuse · would reach past Mars', core: '#ffd9a8', rim: '#ff8a4a' },
  { name: 'Stephenson 2-18', radius: 2150, words: 'Stephenson 2-18 · the largest star known would reach past Saturn', short: 'Stephenson 2-18 · would reach past Saturn', core: '#ffc0a0', rim: '#e0563a', unsure: true },
];
const textures = new Map();
function photosphere(g) {
  if (textures.has(g)) return textures.get(g);
  // A fixed, illustrated surface for each comparison. The smaller hot star has finer
  // mottling; broad patches show through the two red discs. The orbits stay visible.
  const canvas = document.createElement('canvas'), n = 224;
  canvas.width = canvas.height = n;
  const ctx = canvas.getContext('2d'), pixels = ctx.createImageData(n, n);
  const noise = new Float32Array(64 * 64);
  let seed = g.radius;
  for (let i = 0; i < noise.length; i++) { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; noise[i] = seed / 4294967296; }
  const sample = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), u = ease(x - i), v = ease(y - j);
    const a = (j & 63) * 64, b = ((j + 1) & 63) * 64, k = i & 63, l = (i + 1) & 63;
    return (noise[a + k] * (1 - u) + noise[a + l] * u) * (1 - v) + (noise[b + k] * (1 - u) + noise[b + l] * u) * v;
  };
  const channels = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const cold = channels(g.rim), hot = channels(g.core), freq = g.radius < 100 ? 19 : g.unsure ? 6.3 : 4.8;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = (2 * x + 1) / n - 1, dy = (2 * y + 1) / n - 1, rr = dx * dx + dy * dy;
    if (rr > 1) continue;
    const mu = Math.sqrt(1 - rr);
    const u = Math.atan2(dx, mu) * freq + 27, v = Math.asin(dy) * freq + 32;
    const broad = sample(u + 1.2 * sample(v * .7, u * .5), v + sample(u * .8, v * .7));
    const fine = sample(u * 2.8 + broad * 2, v * 2.8 - broad);
    const grain = .59 * broad + .28 * fine + .13 * sample(u * 8.3 + fine, v * 8.3);
    const warmth = ease(.12 + .50 * grain + .17 * mu), index = (y * n + x) * 4;
    for (let c = 0; c < 3; c++) pixels.data[index + c] = cold[c] + (hot[c] - cold[c]) * warmth;
    pixels.data[index + 3] = 255 * (.036 + mu * .14 + (.050 + .082 * mu) * ease((grain - .30) / .52));
  }
  ctx.putImageData(pixels, 0, 0); textures.set(g, canvas); return canvas;
}
// For a frame W metres wide in which the Sun is at the middle (from about 6 AU up).
export function giants(ctx, w, h, W) {
  const centred = ease((W / AU - 6.5) / 3); if (centred < .01) return;
  const cx = w / 2, cy = h / 2, shown = [];
  for (const g of GIANTS) {
    const r = g.radius * SUN / W * w, a = centred * ease((r - 10) / 14) * (1 - ease((r - w * .75) / (w * .5)));
    if (a > .01) shown.push([g, r, a]);
  }
  ctx.save();
  // The largest first, so the smaller show inside them.
  for (const [g, r, a] of shown.reverse()) {
    const halo = ctx.createRadialGradient(cx, cy, r * .94, cx, cy, r * 1.066);
    halo.addColorStop(0, g.rim + '00'); halo.addColorStop(.44, g.rim + '25'); halo.addColorStop(1, g.rim + '00');
    ctx.globalAlpha = a; ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(cx, cy, r * 1.066, 0, TAU); ctx.fill();
    ctx.drawImage(photosphere(g), cx - r, cy - r, r * 2, r * 2);
    ctx.globalAlpha = a * .8; ctx.strokeStyle = g.rim; ctx.lineWidth = 1.2; ctx.setLineDash(g.unsure ? [6, 6] : []); ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    const k = g.name === 'Betelgeuse' ? -.9 : g.name === 'Rigel' ? -2.2 : -.45;       // where on the rim the name hangs
    redInk.tag(ctx, [w < 600 ? g.short : g.words], cx + r * Math.cos(k), cy + r * Math.sin(k), w, h, a);
  }
  ctx.restore();
}
