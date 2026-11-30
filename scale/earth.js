// The Earth as a globe centred on New York, and the label style every scene uses. The city itself
// is in city.js. Measured: the coastlines (Natural Earth 1:110m).
const RAD = Math.PI / 180, TAU = Math.PI * 2, IDENTITY = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
// 1 below `a`, 0 above `b`, on a logarithmic scale.
export const below = (W, a, b) => 1 - ease(Math.log(W / a) / Math.log(b / a));

// The globe turns so that Times Square (Broadway at 45th Street) faces the viewer.
export const HERE = { lat: 40.758, lon: -73.9855 };

// Names are written as red's homepage writes them (/home/red/ink.js): a dot on the thing, a
// leader, and the words on a dark plate, kept off words already in the frame where there is room.
const lines = new Map();
function tag(ctx, x, y, text, alpha, w) {
  if (alpha < .03) return;
  let l = lines.get(text); if (!l) { if (lines.size > 800) lines.clear(); l = [text]; lines.set(text, l); }
  const h = ctx.canvas.height / (ctx.getTransform().d || 1);
  redInk.tag(ctx, l, x, y, w, h, alpha);
}
export { tag };

// Every coastline point as a unit vector, turned so that Times Square faces the viewer:
// x east, y north, z toward the viewer.
const sin0 = Math.sin(HERE.lat * RAD), cos0 = Math.cos(HERE.lat * RAD);
const turned = (lon, lat) => {
  const p = lat * RAD, l = (lon - HERE.lon) * RAD, x = Math.cos(p) * Math.sin(l), y = Math.sin(p), z = Math.cos(p) * Math.cos(l);
  return [x, y * cos0 - z * sin0, y * sin0 + z * cos0];
};
const LAND = atlasLand.map(polygon => polygon.map(ring => {
  const pts = new Float32Array(ring.length * 3); let cx = 0, cy = 0, cz = 0;
  ring.forEach(([lon, lat], i) => { const v = turned(lon, lat); pts.set(v, i * 3); cx += v[0]; cy += v[1]; cz += v[2]; });
  const n = Math.hypot(cx, cy, cz) || 1; cx /= n; cy /= n; cz /= n; let far = 1;
  for (let i = 0; i < pts.length; i += 3) far = Math.min(far, pts[i] * cx + pts[i + 1] * cy + pts[i + 2] * cz);
  // Which way round the ring runs about its own middle: the sign of its vector area along the middle.
  let ax = 0, ay = 0, az = 0;
  for (let i = 0; i < pts.length; i += 3) { const j = (i + 3) % pts.length; ax += pts[i + 1] * pts[j + 2] - pts[i + 2] * pts[j + 1]; ay += pts[i + 2] * pts[j] - pts[i] * pts[j + 2]; az += pts[i] * pts[j + 1] - pts[i + 1] * pts[j]; }
  return { pts, centre: [cx, cy, cz], radius: Math.acos(clamp(far, -1, 1)), sense: Math.sign(ax * cx + ay * cy + az * cz) };
}));
const FLIP = 1;
const GRATICULE = (() => {
  const lines = [];
  for (let lon = -180; lon < 180; lon += 30) lines.push(Array.from({ length: 61 }, (_, i) => turned(lon, -90 + i * 3)));
  for (let lat = -60; lat <= 60; lat += 30) lines.push(Array.from({ length: 121 }, (_, i) => turned(-180 + i * 3, lat)));
  return lines;
})();

// NASA's May 2004 Blue Marble relief map includes ocean depths. Its illustrated cloud
// cover is fixed to the surface. See tools/build_earth_surface.py and the Earth note.
let texture, loading = false, refreshGlobe, revealed = -Infinity;
export function prepareGlobe(refresh) {
  if (loading) return;
  loading = true; refreshGlobe = refresh;
  const image = new Image();
  image.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0);
    try { texture = ctx.getImageData(0, 0, canvas.width, canvas.height); }
    catch { return; }   // The vector atlas is also available from a file origin.
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { refresh(); return; }
    revealed = performance.now();
    const reveal = () => { refresh(); if (performance.now() - revealed < 250) requestAnimationFrame(reveal); };
    reveal();
  };
  image.src = new URL('./earth-surface.webp', import.meta.url).href;
}

const disc = { image: null, pose: null, changed: -Infinity, turning: -Infinity, timer: 0 };
const lightMaps = new Map();
function lighting(n) {
  if (lightMaps.has(n)) return lightMaps.get(n);
  // These quantities depend on the light and disc geometry, never on the rotation.
  const field = new Float32Array(n * n * 4);
  for (let j = 0; j < n; j++) {
    const sy = (2 * j + 1) / n - 1;
    for (let i = 0; i < n; i++) {
      const sx = (2 * i + 1) / n - 1, zz = 1 - sx * sx - sy * sy;
      if (zz <= 0) continue;
      const z = Math.sqrt(zz), sunlight = -.57 * sx - .44 * sy + .695 * z;
      const light = .31 + .76 * ease((sunlight + .18) / 1.16);
      const haze = (1 - z) ** 3 * (.10 + .52 * ease((sunlight + .25) / .95));
      const d = (j * n + i) * 4;
      field[d] = z; field[d + 1] = light * (1 - haze); field[d + 2] = haze;
      field[d + 3] = Math.max(0, -.310 * sx - .239 * sy + .920 * z) ** 76;
    }
  }
  if (lightMaps.size >= 2) lightMaps.delete(lightMaps.keys().next().value);
  lightMaps.set(n, field);
  return field;
}
function surfaceDisc(A, radius) {
  const now = performance.now();
  const changed = !disc.pose || A.some((row, i) => row.some((v, j) => Math.abs(v - disc.pose[i][j]) > .00085));
  if (changed) {
    if (now - disc.changed < 150) {
      disc.turning = now;
      clearTimeout(disc.timer); disc.timer = setTimeout(refreshGlobe, 170);
    }
    disc.changed = now;
  }
  // Reuse the hemisphere throughout a zoom. While turning, sample fewer pixels
  // and refine once the camera rests. The map uses Canvas 2D on every device.
  const n = radius < 24 ? 72 : radius < 68 ? 160 : now - disc.turning < 150 ? 208 : radius < 145 ? 344 : 512;
  if (!changed && disc.image && disc.image.width === n) return disc.image;
  disc.pose = A.map(row => row.slice());
  disc.image ??= document.createElement('canvas');
  if (disc.image.width !== n) { disc.image.width = n; disc.image.height = n; }
  const ctx = disc.image.getContext('2d');
  if (!disc.frame || disc.frame.width !== n) disc.frame = ctx.createImageData(n, n);
  const dst = disc.frame.data, src = texture.data, W = texture.width, H = texture.height, light = lighting(n);
  const meridian = (.5 + HERE.lon / 360) * W, invPi = 1 / Math.PI;
  // Invert the view and the New York-centred frame to obtain Earth longitude and latitude.
  const north = A.map(row => cos0 * row[1] + sin0 * row[2]);
  const front = A.map(row => cos0 * row[2] - sin0 * row[1]);
  for (let j = 0; j < n; j++) {
    const sy = (2 * j + 1) / n - 1, extent = Math.sqrt(1 - sy * sy);
    const start = Math.max(0, Math.ceil((1 - extent) * n / 2 - .5));
    const end = Math.min(n - 1, Math.floor((1 + extent) * n / 2 - .5));
    for (let i = start; i <= end; i++) {
      const d = (j * n + i) * 4, sx = (2 * i + 1) / n - 1, z = light[d];
      const east = A[0][0] * sx + A[1][0] * sy - A[2][0] * z;
      const fwd = front[0] * sx + front[1] * sy - front[2] * z;
      const up = north[0] * sx + north[1] * sy - north[2] * z;
      let u = meridian + Math.atan2(east, fwd) * W * .5 * invPi;
      u -= Math.floor(u / W) * W;
      const v = clamp((.5 - Math.asin(clamp(up, -1, 1)) * invPi) * H - .5, 0, H - 1);
      const ix = Math.floor(u), iy = Math.floor(v), tx = u - ix, ty = v - iy;
      const a = (iy * W + ix) * 4, b = ix + 1 < W ? a + 4 : a - (W - 1) * 4;
      const row = iy + 1 < H ? W * 4 : 0;
      // Water catches a compact glint between the Sun direction and the eye.
      const water = clamp((src[a + 2] - src[a]) / 65) * clamp((src[a + 2] - src[a + 1]) / 32);
      const shine = water * light[d + 3];
      for (let k = 0; k < 3; k++) {
        const top = src[a + k] + (src[b + k] - src[a + k]) * tx;
        const bottom = src[a + row + k] + (src[b + row + k] - src[a + row + k]) * tx;
        const scatter = k === 0 ? 80 : k === 1 ? 160 : 224;
        dst[d + k] = (top + (bottom - top) * ty + water * k * 4) * light[d + 1] + scatter * light[d + 2] + shine * (46 + k * 6);
      }
      dst[d + 3] = Math.min(1, z * z * n * .65) * 255;
    }
  }
  ctx.putImageData(disc.frame, 0, 0);
  return disc.image;
}

/** The Earth as a disc of radius r pixels at x, y. */
export function globe(ctx, w, h, x, y, r, alpha = 1, R = IDENTITY) {
  // A point of the sphere (east, north, toward the viewer) in the frame's axes (right, down, away), turned by R.
  const A = [[R[0][0], -R[0][1], -R[0][2]], [R[1][0], -R[1][1], -R[1][2]], [R[2][0], -R[2][1], -R[2][2]]];
  if (alpha < .01 || r < .5) return;
  ctx.save(); ctx.globalAlpha = alpha;
  if (r < 3) { ctx.fillStyle = '#83bedb'; ctx.beginPath(); ctx.arc(x, y, Math.max(1, r), 0, TAU); ctx.fill(); ctx.restore(); return; }
  const covers = r > Math.hypot(w, h);
  // The part of the sphere on screen, as an angle from its middle, when the globe is larger than the frame.
  const reach = Math.hypot(Math.max(x, w - x), Math.max(y, h - y)), cap = reach < r ? Math.asin(reach / r) + .02 : Math.PI;
  const shell = Math.max(1.6, Math.min(25, r * .074));
  const rim = 1 - ease((r / Math.max(w, h) - .80) / 1.15);
  if (rim > .002) {
    const halo = ctx.createRadialGradient(x, y, r - .7, x, y, r + shell);
    halo.addColorStop(0, '#a4e5ffda'); halo.addColorStop(.17, '#6ebbee77');
    halo.addColorStop(.44, '#4b90de30'); halo.addColorStop(1, '#326dba00');
    ctx.globalAlpha = alpha * rim; ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(x, y, r + shell, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = alpha; ctx.fillStyle = '#12354b'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip();
  const map = texture ? (1 - ease((r / Math.max(w, h) - .85) / 2.65)) * ease((performance.now() - revealed) / 240) : 0;
  if (map < .999) vectorSurface(ctx, x, y, r, alpha, A, covers, cap);
  if (map > .001) {
    ctx.globalAlpha = alpha * map;
    ctx.drawImage(surfaceDisc(A, r), x - r, y - r, 2 * r, 2 * r);
  }
  if (rim > .002) {
    const edge = ctx.createLinearGradient(x - r * .8, y - r * .6, x + r * .8, y + r * .6);
    edge.addColorStop(0, '#d8f5fff0'); edge.addColorStop(.47, '#81bbeb8a'); edge.addColorStop(1, '#22437716');
    ctx.globalAlpha = alpha * rim; ctx.strokeStyle = edge; ctx.lineWidth = Math.max(.9, Math.min(4.5, r * .014));
    ctx.beginPath(); ctx.arc(x, y, r - ctx.lineWidth * .5, 0, TAU); ctx.stroke();
  }
  ctx.restore(); ctx.restore();
}

// At regional scale the vector coast stays crisp as the satellite pixels get larger.
function vectorSurface(ctx, x, y, r, alpha, A, covers, cap) {
  if (r > 40) {
    ctx.strokeStyle = '#2b4a3f'; ctx.lineWidth = .7; ctx.globalAlpha = alpha * .6; ctx.beginPath();
    for (const line of GRATICULE) { let pen = false; for (const v of line) { if (A[2][0] * v[0] + A[2][1] * v[1] + A[2][2] * v[2] > 0) { pen = false; continue; } const sx = x + (A[0][0] * v[0] + A[0][1] * v[1] + A[0][2] * v[2]) * r, sy = y + (A[1][0] * v[0] + A[1][1] * v[1] + A[1][2] * v[2]) * r; if (pen) ctx.lineTo(sx, sy); else ctx.moveTo(sx, sy); pen = true; } }
    ctx.stroke(); ctx.globalAlpha = alpha;
  }
  ctx.fillStyle = '#3f7350'; ctx.strokeStyle = '#86b98f'; ctx.lineWidth = .8; ctx.beginPath();
  for (const polygon of LAND) for (const ring of polygon) {
    const c = ring.centre, away = Math.acos(clamp(-(A[2][0] * c[0] + A[2][1] * c[1] + A[2][2] * c[2]), -1, 1));
    if (away - ring.radius > Math.min(cap, Math.PI / 2 + .05)) continue;
    const p = ring.pts; let was = false, from = 0, first = null, swept = 0;
    const step = (sx, sy, behind, start) => {
      // A point on the far side is held at the limb. Two such points in a row are joined round the
      // limb, the short way, so a shape that passes behind the Earth never cuts a chord across it.
      const angle = Math.atan2(sy, sx);
      if (!start) { const d = ((angle - from) % TAU + TAU) % TAU; swept += d > Math.PI ? d - TAU : d; }
      if (behind) { const n = Math.hypot(sx, sy) || 1; sx /= n; sy /= n; }
      if (start) ctx.moveTo(x + sx * r, y + sy * r);
      else if (behind && was) ctx.arc(x, y, r, from, angle, ((angle - from) % TAU + TAU) % TAU > Math.PI);
      else ctx.lineTo(x + sx * r, y + sy * r);
      was = behind; from = angle;
    };
    for (let i = 0; i < p.length; i += 3) {
      const sx = A[0][0] * p[i] + A[0][1] * p[i + 1] + A[0][2] * p[i + 2], sy = A[1][0] * p[i] + A[1][1] * p[i + 1] + A[1][2] * p[i + 2], behind = A[2][0] * p[i] + A[2][1] * p[i + 1] + A[2][2] * p[i + 2] > 0;
      if (!i) first = [sx, sy, behind];
      step(sx, sy, behind, !i);
    }
    if (first) step(first[0], first[1], first[2], false);
    ctx.closePath();
    // A ring that runs right round the middle of the disc holds either the point facing the viewer
    // or the point opposite it. Round the opposite point, the ring drawn flat fills the wrong side,
    // so the whole disc is added once to turn it back.
    if (Math.round(swept / TAU) * ring.sense === FLIP) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); ctx.closePath(); }
  }
  ctx.fill('evenodd'); if (r > 120) { ctx.globalAlpha = alpha * .5; ctx.stroke(); ctx.globalAlpha = alpha; }
  if (!covers) {
    // Daylight from the upper left, and a darker limb.
    const light = ctx.createRadialGradient(x - r * .45, y - r * .5, r * .1, x, y, r * 1.02);
    light.addColorStop(0, '#ffffff22'); light.addColorStop(.55, '#00000000'); light.addColorStop(1, '#000000a0');
    ctx.fillStyle = light; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
}
