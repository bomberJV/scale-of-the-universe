// The distant blocks' geometry as the card takes it (building-field.js), without any drawing, so
// it can be tested in node.
//
// A lot is drawn as boxes, one for each tier of its profile (architecture.js storeyVertices: the
// main mass, then each setback). The card is given one record for each tier, INSTANCE numbers
// long, and the vertex shader raises the tier's four walls and its roof from it, 20 vertices a
// record: a wall of 4 floats' worth of corners and windows per vertex and nothing else. That is
// about a tenth of the bytes of a quad's four vertices a face (Manhattan's lots were 65 MB). The
// named towers' crowns and antennas are not boxes and keep their faces (looseFaces).
//
// Every number a wall's windows need (where its tile starts, how many bays and stories it has) is
// worked out here, as the painter works it out (city.js facade and upperWindows), and the shader
// only places them: the same windows are lit in the same places whichever of them draws a wall.
import { MATERIALS, storeyVertices, crownGeometry, crownInks } from './architecture.js';
import { wallPhase, lampStep } from './windows.js';

export const wallRows = MATERIALS.length * 5, paletteRows = wallRows + crownInks.length;
/** Numbers in a tier's record. */
export const INSTANCE = 24;

// A tier's record:
//   0-3   the lot's footprint (u, v, width, depth): the cut that leaves the near lots to the painter
//   4-7   the tier's corners: u0, v0, u1, v1
//   8-11  z0, z1, the windows' bays along a wall that runs along u, along one that runs along v
//         (a quarter of its length, 4 m a bay)
//   12-15 the tier's stories (its height over 3.6 m), the lot's first palette row (style * 5),
//         its height (rounded up, to its tip), its lamp step (windows.js lampStep)
//   16-19 each wall's window phase: the tile's bays across and floors up (wallPhase, the floors
//         counted from the ground), as across + 8 * up
//   20-23 each wall's limits: its whole bays, the highest storey with windows and 1 where the
//         ground floor has none (the shops' floor), as bays + 256 * last + 65536 * first
/** Appends the records of an unnamed lot's tiers to `out` (a plain array of numbers). */
export function addInstances(lot, out) {
  const height = Math.ceil(lot.tip || lot.top), step = lampStep(lot.key);
  let tier = 0, z0 = 0;
  const phase = [0, 0, 0, 0], limits = [0, 0, 0, 0], corners = [], length = [0, 0, 0, 0], z = [0, 0];
  storeyVertices(lot, (side, ...points) => {
    if (side === 4) {
      // The roof closes the tier: every number of the tier is known now.
      const [u0, v0] = corners[0], [u1, v1] = corners[2];
      out.push(lot.u, lot.v, lot.bw, lot.bh, u0, v0, u1, v1, z[0], z[1], length[0] / 4, length[1] / 4,
        (z[1] - z[0]) / 3.6, lot.style * 5, height, step, ...phase, ...limits);
      tier++;
      return;
    }
    const a = points[0], b = points[1], zLow = points[0][2], zHigh = points[2][2], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [across, up] = wallPhase(lot.key, side), storeys = (zHigh - zLow) / 3.6;
    const bays = tier ? Math.floor(len / 4) : Math.max(1, Math.floor(len / 4));
    const first = tier ? 0 : 1, last = tier ? (zHigh - zLow > 4 ? Math.floor(storeys) : 0) : Math.floor(zHigh / 3.6);
    phase[side] = across + 8 * ((up + (tier ? Math.floor(zLow / 3.6) : 0)) % 16);
    limits[side] = bays + 256 * last + 65536 * first;
    length[side] = len; corners[side] = [a[0], a[1]];
    z[0] = zLow; z[1] = zHigh;
  });
  return out;
}

// What the vertex shader makes of a tier's record, as the same arithmetic in numbers: face f of
// the tier (0-3 its walls, south, east, north, west; 4 its roof), vertex j of that face's four.
// Returns the vertex attributes the quad's vertex would have carried: the point, the palette row,
// the lot's footprint, and the window numbers (the distance along the wall in bays, the height
// up it in stories, the tile's phase with the lamp step and height, the limits).
export function expandVertex(r, o, f, j) {
  const [lu, lv, lw, lh, u0, v0, u1, v1, z0, z1, alongU, alongV, storeys, base, height, step] = r.slice(o, o + 16);
  const lot = [lu, lv, lw, lh];
  if (f === 4) {
    const corner = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]][j];
    return { point: [...corner, z1], ink: base + 4, lot, win: [0, 0, 2048 * height, 0] };
  }
  const xs = [u0, u1, u1, u0], ys = [v0, v0, v1, v1];
  const a = f, b = (f + 1) % 4, at = j === 0 || j === 3 ? a : b, up = j >= 2;
  const along = f % 2 ? alongV : alongU;
  return {
    point: [xs[at], ys[at], up ? z1 : z0], ink: base + f, lot,
    win: [j === 1 || j === 2 ? along : 0, up ? storeys : 0, r[o + 16 + f] + 128 * step + 2048 * height, r[o + 20 + f]],
  };
}

/** A lot's faces one by one: each {points, ink, box, windows}, four points (three for a crown's
 * triangle, which repeats the last) and the sixteen window numbers that go with them. */
export function looseFaces(lot, faces = []) {
  const height = Math.ceil(lot.tip || lot.top), box = [lot.u, lot.v, lot.bw, lot.bh], step = lampStep(lot.key);
  // win for a face without windows: only the lot's height, for the cut.
  const bare = Array.from({ length: 16 }, (_, i) => i % 4 === 2 ? 2048 * height : 0);
  function face(points, material, windows = bare) {
    if (points.length === 3) points = [...points, points[2]];
    faces.push({ points, ink: lot.name ? -1 - material : material, box, windows });
  }
  // Each wall's windows as the painter lays them (city.js facade and upperWindows).
  let tier = 0;
  storeyVertices(lot, (side, ...points) => {
    if (side === 4) { face(points, lot.style * 5 + side); tier++; return; }
    const z0 = points[0][2], z1 = points[2][2], length = Math.hypot(points[1][0] - points[0][0], points[1][1] - points[0][1]);
    const [across, up] = wallPhase(lot.key, side), storeys = (z1 - z0) / 3.6;
    const bays = tier ? Math.floor(length / 4) : Math.max(1, Math.floor(length / 4));
    const first = tier ? 0 : 1, last = tier ? (z1 - z0 > 4 ? Math.floor(storeys) : 0) : Math.floor(z1 / 3.6);
    const packed = across + 8 * ((up + (tier ? Math.floor(z0 / 3.6) : 0)) % 16) + 128 * step + 2048 * height, limits = bays + 256 * last + 65536 * first;
    const along = [0, length / 4, length / 4, 0], rise = [0, 0, storeys, storeys];
    face(points, lot.style * 5 + side, along.flatMap((s, i) => [s, rise[i], packed, limits]));
  });
  if (!lot.name) return faces;
  const antenna = crownGeometry(lot, (u, v, z) => [u, v, z], (points, ink) => face(points, wallRows + crownInks.indexOf(ink)));
  if (lot.tip > antenna) {
    const u = lot.u + lot.bw / 2, v = lot.v + lot.bh / 2, r = 1.1;
    const base = [[u - r, v - r], [u + r, v - r], [u + r, v + r], [u - r, v + r]];
    for (let i = 0; i < 4; i++) {
      const a = base[i], b = base[(i + 1) % 4];
      face([[...a, antenna], [...b, antenna], [...b, lot.tip], [...a, lot.tip]], paletteRows - 1);
    }
  }
  return faces;
}
