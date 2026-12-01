// A litter basket on the pedestrian island, behind the walker: the green steel-mesh kind the
// Sanitation Department set on New York's corners for decades (it began replacing them with a
// closed design in 2023; many still stand). About 84 cm tall and 58 cm across, holding 48 gallons
// (a 33 by 23 inch mesh basket, Witt Industries' catalogue), lined with a black plastic bag whose
// top is folded over the rim. Drawn with the walker's painter and lights (dog-walker.js).
import { REFUGE, PERCH } from './pigeon.js';
import { Painter, grid, tube, tubeMesh, drawOn, detailFor, cut, rgb } from './dog-walker.js';

export const BASKET = Object.freeze({ u: .22, v: PERCH.v + 2.95, z: REFUGE.height, height: .84 });
const TAU = Math.PI * 2, H = BASKET.height, R0 = .25, R1 = .29;
const radius = z => R0 + (R1 - R0) * (z / H);
const GREEN = rgb('#2f5a3e'), GREEN_DARK = rgb('#1f3d2a'), BAG = rgb('#1c1e21'), BAG_IN = rgb('#0d0e0f');
const STEEL = { wrap: [.2, .2, .2], spec: .25, gloss: 22, rim: .14, glow: .02 };
const PLASTIC = { wrap: [.15, .15, .15], spec: .45, gloss: 30, rim: .1, glow: .0, inner: BAG_IN };
const ring = (z, r) => Array.from({ length: 25 }, (_, q) => { const a = q / 24 * TAU; return [r * Math.cos(a), r * Math.sin(a), z]; });
const cache = new Map();
function parts(k) {
  if (cache.has(k)) return cache.get(k);
  // The bag fills the mesh; seen through the wires, the basket reads dark green from afar.
  const nS = cut(10, k, 3), nT = cut(28, k, 10);
  const bag = grid((s, t) => { const z = .03 + s * (H - .03), r = radius(z) - .006, a = t * TAU, wob = .004 * Math.sin(a * 5 + z * 9) * Math.sin(z * 14);
    return [(r + wob) * Math.cos(a), (r + wob) * Math.sin(a), z]; }, nS, nT, true, (s, t, p) => { const mesh = .45 * (1 - Math.exp(-(((p[2] - H) / .03) ** 2))); return [BAG[0] + (GREEN[0] - BAG[0]) * mesh, BAG[1] + (GREEN[1] - BAG[1]) * mesh, BAG[2] + (GREEN[2] - BAG[2]) * mesh]; },
    { A: Float64Array.from({ length: (nS + 1) * 3 }, (_, q) => q % 3 === 2 ? .03 + Math.floor(q / 3) / nS * (H - .03) : 0) });
  // The bag's top, folded down over the rim.
  const fold = grid((s, t) => { const a = t * TAU, r = R1 + .012 + .006 * Math.sin(a * 7), z = H + .015 - s * .07 + .012 * Math.sin(a * 3 + 1);
    return [r * Math.cos(a), r * Math.sin(a), z]; }, 2, nT, true, () => BAG, { A: Float64Array.from({ length: 9 }, (_, q) => q % 3 === 2 ? H : 0) });
  const rims = [[H, .011], [H * .5, .007], [.06, .009]].map(([z, th]) => { const r = radius(z) + .004, tb = tube(ring(z, r), ring(z, r).map(() => [th, th]), [0, 0, 1], { capStart: false, capEnd: false, fillet: .2, samples: 40 });
    return tubeMesh(tb, cut(32, k, 20), cut(6, k, 4), () => GREEN); });
  // The bottom: a steel disc on a ring that stands on the pavement.
  const base = grid((s, t) => { const a = t * TAU, r = (R0 + .004) * (1 - s * .95); return [r * Math.cos(a), r * Math.sin(a), .035 - .035 * (1 - s) ** 2]; }, 2, cut(24, k, 12), true, () => GREEN_DARK, { A: new Float64Array(9) });
  const out = { bag, fold, rims, base };
  cache.set(k, out);
  return out;
}
// Draws the basket; returns its box on screen, or null when it is out of view.
export function drawBasket(ctx, at, near, F, w, h, alpha) {
  const pt = new Painter(at, w, h, F, near), fr = pt.frame([BASKET.u, BASKET.v, BASKET.z], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  const mid = pt.cam(fr, [0, 0, H / 2]), px = pt.px(mid, H);
  if (px < 2) return null;
  { const r = .6, far = mid[2] + r; if (far <= near || Math.abs(mid[0]) > pt.cx / F * far + r * 1.5 || Math.abs(mid[1]) > pt.cy / F * far + r * 1.5) return null; }
  const P = parts(detailFor(px * 2));
  pt.mesh(fr, P.bag, PLASTIC); pt.mesh(fr, P.fold, PLASTIC, 0, .004);
  for (const m of P.rims) pt.mesh(fr, m, STEEL, 0, .006);
  pt.mesh(fr, P.base, STEEL);
  // The wires: flat vertical bars, and the diamond mesh between them once it can be seen.
  const show = Math.min(1, (px - 14) / 30);
  if (show > 0) {
    const width = m => z => m * F / z;
    for (let q = 0; q < 24; q++) drawOn(pt, P.bag, [[.04, q / 24], [.5, q / 24], [.97, q / 24]], { ink: '#3a6b4b', alpha: .9 * show, width: width(.008) });
    const fine = Math.min(1, (px - 60) / 80);
    if (fine > 0) for (let q = 0; q < 40; q++) for (const dir of [-1, 1]) {
      const path = []; for (let r = 0; r <= 8; r++) path.push([.04 + r / 8 * .92, q / 40 + dir * r / 8 * .18]);
      drawOn(pt, P.bag, path, { ink: '#3f7352', alpha: .7 * fine, width: width(.003) });
    }
  }
  if (!pt.items.length) return null;
  pt.flush(ctx, alpha);
  const b = pt.box;
  return b[2] > 0 && b[3] > 0 && b[0] < w && b[1] < h ? b : null;
}
