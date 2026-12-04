// New York from one person on a crossing to the five boroughs, through a camera with perspective.
//
// The starting view looks at a point 1.3 m above Seventh Avenue beside the Times Square crossing.
// Far above the roofs a drag orbits that point. At street level the camera can travel across the
// avenue and turn its lens toward the storefronts while its eye stays outside the building lots.
//
// Measured: the borough outlines (NYC Department of City Planning, as used on the red homepage),
// Manhattan's grid (turned 29° from north, 80 m between streets, 280 m between avenues) and Central
// Park's place on it. Drawn, not measured: the buildings (heights between 20 and 245 m, Midtown's
// tallest are about this), carrying the grid over the whole island, the lit windows and screens, and
// the traffic and people, which are only the right size. The light is the real Sun's over Times
// Square at this moment (daylight.js, from sun.js): daylight, twilight or night, the buildings'
// lit and shaded faces and the shadows they cast on the street.
import { tag } from "./earth.js";
import { streetAim } from "./surface-camera.js";
import { BOUNDARIES } from "./boundaries.js";
import { BOROUGH_ROUTES, drawBoroughMap } from "./boroughs.js";
import { PERCH, REFUGE, createPigeon, drawRefuge, drawPerch, drawPigeon } from "./pigeon.js";
import { dogWalk, drawWalker, drawDog, handPoint, handFrame, setStreetLight, mouthPoint } from "./dog-walker.js";
import { streetDetail, passerAt, PASSERS, clearOfCamera, styleOf, coatOf, breathShows, breathCloud, saltSeason, leafSeason } from "./street-detail.js";
import { BASKET, drawBasket } from "./litter-basket.js";
import { MATERIALS, wallTones, solidTones, landmarkMaterial, profileFor, makeBlock, writeBuildings, drawCrown, parcelView, roofEquipment, orderStreetScene, inkInfo } from "./architecture.js";
import * as facadeArt from "./facades.js";
import { drawBuildingField, fieldUsable } from "./building-field.js";
import { fullOn } from "./full.js";
import { BAYS, ROWS, windowLight, tileRow, lampOf, wallPhase, lotLamp } from "./windows.js";
import { cityActivity } from "./city-activity.js";
import { streetVehicles, crosswalk, signalPhase, drawRouteTraffic } from "./street-traffic.js";
import { drawGroundLights, planGroundLights, setStreetGrid } from "./night-lights.js";
import { now as sunNow } from "./sun.js";
import { daylight, buildingInks, thingInks, thingInk, groundInk, skyInks, shadowFill, faceTint, canyonSun, canyonMean, hazeShare, GLASS_DAY, rgbHex } from "./daylight.js";

const RAD = Math.PI / 180, TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const below = (W, a, b) => 1 - ease(Math.log(W / a) / Math.log(b / a));
const mixInk = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
const hash = (a, b, c = 0) => { const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return v - Math.floor(v); };

const HERE = { lat: 40.758, lon: -73.9855 };
const U = newYork.unit, M_LAT = 111200, M_LON = 111320 * Math.cos(newYork.origin[0] * RAD);
const E0 = (HERE.lon - newYork.origin[1]) * M_LON, N0 = (HERE.lat - newYork.origin[0]) * M_LAT;
// Grid axes as east, north: u runs across the avenues, v up them.
const GRID = 29 * RAD, UX = Math.cos(GRID), UY = -Math.sin(GRID), VX = Math.sin(GRID), VY = Math.cos(GRID);
const AVENUE = 280, STREET = 80, ROAD = 9, WALK = 15, CROSS = 5, CURB = 9;
const PARK = [-280 + WALK, 1120 + CURB, 560 - WALK, 5200 - CURB];
const en = (u, v) => [u * UX + v * VX, u * UY + v * VY];
const uv = (e, n) => [e * UX + n * UY, e * VX + n * VY];
export const TARGET = [0, -9.5, 1.3];
const pigeonAt = createPigeon();
const LAT0 = 40.758, LON0 = -73.9855, LONM = 111320 * Math.cos(LAT0 * RAD);
const fromLonLat = (lat, lon) => [(lon - LON0) * LONM, (lat - LAT0) * 111200];
// Centers of the named 2020 NYC Planning neighborhood / park polygons. The Greenbelt
// spans several areas, so use its Nature Center at Rockland and Brielle avenues.
const DISTRICT_LABELS = [
  ['Flushing Meadows–Corona Park', 40.74052,-73.84085], ['Staten Island Greenbelt', 40.58839,-74.13908],
  ['Jamaica', 40.70383,-73.79555], ['St. George',40.64238,-74.08560], ['Astoria',40.76418,-73.92317],
  ['Great Kills Park',40.54569,-74.12840], ['Freshkills Park',40.56807,-74.19776]
].map(([name,lat,lon]) => ({name, point:fromLonLat(lat,lon)}));
const crossing = en(TARGET[0], TARGET[1]);
export const cityViews = {
  midtown: { centre: crossing, width: 90 },
  queens: { centre: fromLonLat(40.728, -73.848), width: 27000, name: 'Queens', note: 'Flushing Meadows between LaGuardia and Jamaica Bay' },
  staten: { centre: fromLonLat(40.579, -74.148), width: 24000, name: 'Staten Island', note: 'From the North Shore through the Greenbelt to the South Shore' },
};

// States and counties from the Census Bureau's 2023 outlines (boundaries.js), as meters east and
// north of Times Square.
const decode = rings => rings.map(r => { const out = new Float64Array(r.length); let x = 0, y = 0; for (let i = 0; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; out[i] = x * BOUNDARIES.unit; out[i + 1] = y * BOUNDARIES.unit; } return out; });
const STATES = BOUNDARIES.states.map(s => ({ ...s, rings: decode(s.rings) }));
// The counties Brandon works in, as he listed them on 2026-11-19: New York City's five, Westchester
// and Orange in New York; Bergen, Essex, Hudson, Middlesex, Monmouth, Morris, Passaic, Somerset,
// Sussex and Union in New Jersey.
export const WORK = new Set(['NJ Bergen County', 'NJ Essex County', 'NJ Hudson County', 'NJ Middlesex County', 'NJ Monmouth County', 'NJ Morris County', 'NJ Passaic County', 'NJ Somerset County', 'NJ Sussex County', 'NJ Union County', 'NY New York County', 'NY Kings County', 'NY Queens County', 'NY Bronx County', 'NY Richmond County', 'NY Westchester County', 'NY Rockland County', 'NY Orange County']);
const COUNTIES = BOUNDARIES.counties.map(c => {
  const rings = decode(c.rings), big = rings.reduce((a, r) => r.length > a.length ? r : a); let e = 0, n = 0, A = 0;
  // Area-weighted centre of the largest ring, for the label.
  for (let i = 0, j = big.length - 2; i < big.length; j = i, i += 2) { const f = big[j] * big[i + 1] - big[i] * big[j + 1]; A += f; e += (big[j] + big[i]) * f; n += (big[j + 1] + big[i + 1]) * f; }
  return { ...c, rings, work: WORK.has(c.state + ' ' + c.name), centre: [e / (3 * A), n / (3 * A)] };
});
// A name on the map, only where no words are written yet (redInk keeps this frame's boxes).
function put(ctx, text, x, y, align, lead = 0, mark = null) {
  if (redInk.put) return redInk.put(ctx, text, x, y, align, lead, mark);     // fades in and out (red/ink.js)
  const tw = ctx.measureText(text).width, left = align === 'center' ? x - tw / 2 : x, box = [left - 4 - lead, y - 8, tw + 8 + lead, 16];
  if (!redInk.free(...box)) return false;
  redInk.take(...box); ctx.fillText(text, x, y); return true;
}
function within(rings, e, n) {
  let odd = false;
  for (const r of rings) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > n) !== (r[j + 1] > n) && e < (r[j] - r[i]) * (n - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) odd = !odd;
  return odd;
}
// Names on the map: [text, lat, lon, from, to (frame widths in meters), kind].
const PLACES = [
  ['New Jersey', 40.25, -74.62, 1.2e5, 3e6, 'state'], ['New York', 42.1, -75.0, 2.5e5, 3e6, 'state'], ['New York', 41.25, -74.1, 1.2e5, 2.5e5, 'state'],
  ['Pennsylvania', 40.62, -75.75, 1.4e5, 3e6, 'state'], ['Connecticut', 41.62, -72.75, 1.4e5, 3e6, 'state'], ['Delaware', 39.0, -75.5, 3e5, 3e6, 'state'],
  ['Massachusetts', 42.35, -72.0, 4e5, 3e6, 'state'], ['Rhode Island', 41.65, -71.55, 4e5, 3e6, 'state'], ['Vermont', 44.0, -72.7, 6e5, 3e6, 'state'],
  ['New Hampshire', 43.7, -71.6, 6e5, 3e6, 'state'], ['Maryland', 39.4, -76.75, 5e5, 3e6, 'state'],
  ['Long Island', 40.82, -73.05, 6e4, 6e5, 'land'], ['Jersey Shore', 39.75, -74.13, 1.2e5, 5e5, 'land'],
  ['Atlantic Ocean', 39.9, -72.9, 8e4, 2e6, 'water'], ['Long Island Sound', 41.08, -73.0, 6e4, 5e5, 'water'], ['Hudson River', 40.93, -73.93, 2e4, 2.5e5, 'water'],
  ['New York Harbor', 40.665, -74.045, 1.2e4, 8e4, 'water'], ['Raritan Bay', 40.48, -74.17, 3e4, 2e5, 'water'], ['Delaware River', 40.42, -74.96, 1e5, 6e5, 'water'],
  ['Newark', 40.7357, -74.1724, 2.5e4, 2e5, 'city'], ['Jersey City', 40.7178, -74.0431, 1.5e4, 6e4, 'city'], ['Long Branch', 40.3043, -73.9924, 4e4, 6e5, 'city'],
  ['Trenton', 40.2206, -74.7597, 1e5, 8e5, 'city'], ['Philadelphia', 39.9526, -75.1652, 1.5e5, 1.5e6, 'city'], ['New Haven', 41.3083, -72.9279, 1.5e5, 1e6, 'city'],
  ['White Plains', 41.034, -73.7629, 5e4, 3e5, 'city'], ['Sandy Hook', 40.44, -74.0, 4e4, 3e5, 'land'],
];
// Landmarks, from general reference to about 100 m: [name, lat, lon, from, to, height in m (for the tall ones)].
const LANDMARKS = [
  ['Empire State Building', 40.7484, -73.9857, 400, 4.5e4, 443], ['One World Trade Center', 40.7127, -74.0134, 400, 4.5e4, 541],
  ['Statue of Liberty', 40.6892, -74.0445, 600, 4.5e4, 93], ['Ellis Island', 40.6995, -74.0396, 1500, 1.5e4], ['Brooklyn Bridge', 40.7061, -73.9969, 800, 2.5e4],
  ['Chrysler Building', 40.7516, -73.9755, 400, 1.2e4, 319], ['Grand Central Terminal', 40.7527, -73.9772, 400, 6e3], ['George Washington Bridge', 40.8517, -73.9527, 2e3, 4e4],
  ['Verrazzano-Narrows Bridge', 40.6066, -74.0447, 2e3, 5e4], ['Yankee Stadium', 40.8296, -73.9262, 1e3, 2.5e4], ['Coney Island', 40.5749, -73.9859, 2e3, 4e4],
  ['JFK Airport', 40.6413, -73.7781, 3e3, 7e4], ['LaGuardia Airport', 40.7769, -73.874, 2e3, 4e4], ['Newark Airport', 40.6895, -74.1745, 3e3, 6e4],
  ['MetLife Stadium', 40.8135, -74.0745, 3e3, 4e4],
  // Midtown's tallest (Council on Tall Buildings and Urban Habitat): height to the tip.
  ['Central Park Tower', 40.7663, -73.9809, 350, 9e3, 472], ['111 West 57th Street', 40.7648, -73.9776, 350, 6e3, 435], ['One Vanderbilt', 40.7530, -73.9785, 350, 6e3, 427],
  ['432 Park Avenue', 40.7616, -73.9719, 350, 6e3, 426], ['Bank of America Tower', 40.7553, -73.9843, 250, 6e3, 366], ['30 Rockefeller Plaza', 40.7590, -73.9794, 250, 6e3, 259],
  ['One Times Square', 40.7565, -73.9864, 120, 2500, 111],
].map(([name, lat, lon, from, to, tall]) => { const [e, n] = fromLonLat(lat, lon); return { name, e, n, from, to, tall }; });
// The two tallest stand at their real heights in the skyline: [name, footprint across, along, roof, tip].
const SKYLINE = [['Empire State Building', 120, 57, 381, 443], ['One World Trade Center', 61, 61, 417, 541], ['Chrysler Building', 60, 60, 282, 319], ['Central Park Tower', 40, 55, 472, 472],
  ['111 West 57th Street', 18, 24, 435, 435], ['One Vanderbilt', 60, 60, 397, 427], ['432 Park Avenue', 28, 28, 426, 426], ['Bank of America Tower', 60, 70, 288, 366], ['30 Rockefeller Plaza', 30, 100, 259, 259],
  ['One Times Square', 17, 40, 111, 111]].map(([name, a, b, roof, tip], i) => {
  const L = LANDMARKS.find(l => l.name === name), [u, v] = uv(L.e, L.n);
  const style=landmarkMaterial(name);
  return {name, u:u-a/2, v:v-b/2, bw:a, bh:b, top:roof, tip, kind:'tower',
    key:9e8+i, s:.9, style, fromStyle:style, reveal:1, shape:1, front:15};
});
// The Titanic, set down in Seventh Avenue north of the crossing, for scale (Brandon, 2026-11-21:
// "shit like the fucking titanic and buildings"): 269.1 m long, 28.2 m in the beam, 53.3 m from
// keel to funnel tops, 10.5 m of it below her waterline (Encyclopedia Titanica); the avenue is
// 30 m between its buildings, so she just fits, bow toward the crossing. Her shape is drawn in
// blocks: [from, to (meters from the bow), half-width, base, top, ink].
const SHIP = (() => {
  const v0 = 38, L = 269.1, B = 14.1, parts = [], RED = '#7d2b22', BLACK = '#15181b', WHITE = '#e9e5d8', BUFF = '#d8a544', DECK = '#b79a6c';
  const half = t => B * (t < .2 ? Math.sin(t / .2 * Math.PI / 2) ** .8 : t > .82 ? 1 - .5 * ((t - .82) / .18) ** 2 : 1);
  const N = 22;
  for (let k = 0; k < N; k++) {
    const a = k / N, b = (k + 1) / N, hw = Math.max(1.2, half((a + b) / 2)), top = a < .15 || a > .86 ? 22.6 : 20.2;
    parts.push([a * L, b * L, hw, 0, 10.5, RED], [a * L, b * L, hw, 10.5, top, BLACK]);
  }
  parts.push([.2 * L, .8 * L, B - 1.2, 20.2, 28.9, WHITE], [.215 * L, .26 * L, B - 3, 28.9, 31.7, WHITE]);
  for (const f of [86, 123, 160, 197]) parts.push([f - 3.7, f + 3.7, 2.95, 28.9, 48.5, BUFF], [f - 3.7, f + 3.7, 2.95, 48.5, 53.3, BLACK]);
  return { v0, v1: v0 + L, L, B, parts, masts: [[36, 22.6, 62], [228, 22.6, 60]], inks: c => [mixInk(c, '#000000', .12), mixInk(c, '#ffffff', .07), mixInk(c, '#000000', .22), mixInk(c, '#000000', .3), c === BLACK || c === RED ? DECK : mixInk(c, '#ffffff', .12)] };
})();
const underSkyline = (u, v, bw, bh) => SKYLINE.some(t => u < t.u + t.bw + 4 && u + bw > t.u - 4 && v < t.v + t.bh + 4 && v + bh > t.v - 4);
const blockPlans = new Map(), noLandmark = () => false;

// The boroughs in meters east and north of Times Square.
const BOROUGHS = newYork.boroughs.map(b => ({
  name: b.name,
  rings: b.rings.map(r => { const out = new Float64Array(r.length); for (let i = 0; i < r.length; i += 2) { out[i] = r[i] * U - E0; out[i + 1] = r[i + 1] * U - N0; } return out; }),
}));
const MANHATTAN = BOROUGHS[0].rings;
// The night lights (night-lights.js) light this same grid's streets from orbit down to the city.
setStreetGrid({ rings: MANHATTAN, angle: GRID, park: PARK });
const CENTRES = BOROUGHS.map(b => {
  const r = b.rings.reduce((a, x) => x.length > a.length ? x : a); let e = 0, n = 0;
  for (let i = 0; i < r.length; i += 2) { e += r[i]; n += r[i + 1]; }
  return [e / (r.length / 2), n / (r.length / 2)];
});
const inside = new Map();
function onIsland(u, v) {
  const key = u * 1e5 + v; if (inside.has(key)) return inside.get(key);
  const [e, n] = en(u, v); let odd = false;
  for (const r of MANHATTAN) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2)
    if ((r[i + 1] > n) !== (r[j + 1] > n) && e < (r[j] - r[i]) * (n - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) odd = !odd;
  inside.set(key, odd); return odd;
}

// A parcel is surveyed once. The regional renderer and the detailed painter
// both read this inventory, including every opening reserved for a landmark.
function blockAt(i,j) {
  const key = i*1000+j, known = blockPlans.get(key);
  if (known !== undefined) return known;
  const u=i*AVENUE+WALK,v=j*STREET+CURB,bw=AVENUE-2*WALK,bh=STREET-2*CURB;
  let plan=null;
  if (!(u+bw > PARK[0]-1 && u < PARK[2]+1 && v+bh > PARK[1]-1 && v < PARK[3]+1) && onIsland(u+bw/2,v+bh/2)) {
    const skyline=underSkyline(u,v,bw,bh)?underSkyline:noLandmark;
    const crossesShore=(a,b,width,depth)=>!onIsland(a,b) || !onIsland(a+width,b) ||
      !onIsland(a+width,b+depth) || !onIsland(a,b+depth);
    const collision=crossesShore(u,v,bw,bh)?(a,b,width,depth)=>crossesShore(a,b,width,depth)||skyline(a,b,width,depth):skyline;
    plan=makeBlock(i,j,u+.7,v+.7,bw-1.4,bh-1.4,height,collision,skyline===noLandmark);
  }
  blockPlans.set(key,plan);
  return plan;
}

const regionPlans=new Map();
function buildingRegion(i0,j0) {
  const key=i0*1000+j0;
  if(regionPlans.has(key))return regionPlans.get(key);
  const blocks=[];
  for(let i=i0;i<i0+2;i++)for(let j=j0;j<j0+4;j++){
    const plan=blockAt(i,j);if(plan)blocks.push(plan);
  }
  const region={key,blocks};
  regionPlans.set(key,region);return region;
}

// Heights: taller towards Times Square and the blocks south of the park.
function height(u, v, s) {
  const mid = Math.exp(-((u / 900) ** 2 + ((v - 400) / 1500) ** 2));
  return 20 + (s ** 1.7) * (110 + 115 * mid);
}

// ---- The Sun's shadows. Each lot is a stack of boxes (its setbacks, architecture.js profileFor);
// a point in the street is in shadow when the line from it toward the Sun (daylight.js) passes
// through one. The edge is softened over the width the Sun's half-degree disc gives a shadow at
// that distance. Remembered for the second the Sun holds still, at a quarter meter (grain 4) or a
// meter (grain 1, for the people and the traffic, who move).
const DISC = .0093;
const sunlitMemo = new Map(); let sunlitFor = -1;
function occlusion(q, pu, pv, pz, soft) {
  let occ = 0;
  for (const [hf, l, r, f, b] of profileFor(q)) {
    const top = q.top * hf; if (top <= pz - soft) continue;
    const into = Math.min(pu - (q.u + l * q.bw), q.u + q.bw * (1 - r) - pu, pv - (q.v + f * q.bh), q.v + q.bh * (1 - b) - pv);
    if (into <= -soft) continue;
    occ = Math.max(occ, ease((into + soft) / (2 * soft)) * ease((top - pz + soft) / (2 * soft)));
  }
  return occ;
}
function sunlitAt(u, v, z, L, grain = 4) {
  if (L.sun < .002 || L.dir[2] <= .002) return 0;
  if (sunlitFor !== L.version || sunlitMemo.size > 6000) { sunlitMemo.clear(); sunlitFor = L.version; }
  const key = Math.round(u * grain) + ',' + Math.round(v * grain) + ',' + Math.round(z * 4);
  let lit = sunlitMemo.get(key); if (lit !== undefined) return lit;
  const hl = Math.hypot(L.dir[0], L.dir[1]) || 1e-9, du = L.dir[0] / hl, dv = L.dir[1] / hl, rise = L.dir[2] / hl;
  const reach = Math.min(1500, Math.max(0, (480 - z) / rise));       // the tallest tower is 472 m
  lit = 1;
  for (let d = .3; d < reach && lit > .003; d += Math.max(.5, d * .05)) {
    const pu = u + du * d, pv = v + dv * d, pz = z + rise * d, soft = .12 + DISC * d / 2;
    if (pz < 260) {
      const plan = blockAt(Math.floor(pu / AVENUE), Math.floor(pv / STREET));
      if (plan) for (const q of plan.plots) if (pu > q.u - soft && pu < q.u + q.bw + soft && pv > q.v - soft && pv < q.v + q.bh + soft) lit *= 1 - occlusion(q, pu, pv, pz, soft);
    }
    for (const t of SKYLINE) if (pu > t.u - soft && pu < t.u + t.bw + soft && pv > t.v - soft && pv < t.v + t.bh + soft) lit *= 1 - occlusion(t, pu, pv, pz, soft);
  }
  sunlitMemo.set(key, lit); return lit;
}
// A lot's shadow on the ground: each of its boxes swept away from the Sun (by ou, ov), as one
// outline: the box's corners, those on its sides facing away from the Sun moved along.
const BOX_NORMALS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
function sweptBox(u0, v0, u1, v1, ou, ov, out) {
  const c = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], away = BOX_NORMALS.map(n => n[0] * ou + n[1] * ov > 0), poly = [];
  for (let i = 0; i < 4; i++) {
    const before = away[(i + 3) % 4], after = away[i], p = c[i], q = [p[0] + ou, p[1] + ov];
    if (before && after) poly.push(q); else if (!before && !after) poly.push(p); else if (before) poly.push(q, p); else poly.push(p, q);
  }
  out.push(poly);
}

// Vehicles at real models' sizes, shared with red's street: red/vehicles.js.
const VEHICLES = redVehicles.KINDS;
const INKS = { glass: '#1c2a33', dark: '#1d2422', light: '#f4e7a1', stripe: '#2f63b0' };
const CAR_INKS = ['#d4d9d6', '#7d8a85', '#2a3431', '#a8443a', '#3d5f8f', '#c9ccc8', '#1f2a2f'];
// People on the pavements and two crosswalks: [u, v, speed along, along u?, coat].
const COATS = ['#3b5a78', '#8a3b3b', '#2c2c34', '#6b6f3a', '#9a7b54', '#4a6b5a', '#c9b48a', '#5a4a72'];
const PEOPLE = (() => {
  const out = [];
  for (let k = 0; k < 120; k++) {
    const side = k % 4, s = (hash(k, 31) - .5) * 1.6;
    if (side < 2) out.push([(side ? 1 : -1) * (ROAD + 1.2 + hash(k, 33) * 4.4), (hash(k, 35) - .5) * 300, s || .6, false, COATS[k % COATS.length]]);
    else out.push([(hash(k, 37) - .5) * 520, (side === 2 ? 1 : -1) * (CROSS + .8 + hash(k, 39) * 2.6), s || .6, true, COATS[(k + 3) % COATS.length]]);
  }
  for (let k = 0; k < 9; k++) out.push([-ROAD + hash(k, 41) * 2 * ROAD, 7 + (hash(k, 43) - .5) * 2.4, (k % 2 ? 1 : -1) * (1 + hash(k, 45) * .5), true, COATS[(k + 5) % COATS.length]]);
  return out;
})();
function walkLine(start, speed, time, limit) {
  const cycle = 4 * limit;
  const phase = ((start + limit + speed * time) % cycle + cycle) % cycle;
  return limit - Math.abs(phase - 2 * limit);
}

// What stands on the street, as red's homepage builds it from NYC's data for a real street
// (/home/red/street.js `things`): here placed by hand round the crossing, at the same sizes.
// Measured or published: LinkNYC's Link at 2.9 m (CityBridge). Drawn, not measured: every other
// size and where each stands. [kind, u, v, a turn or size].
const FURNITURE = (() => {
  const out = [];
  for (const side of [-1, 1]) {
    for (let v = -300; v <= 300; v += 32) if (Math.abs(v) > 12) out.push(['lamp', side * 9.7, v + side * 6]);
    for (let v = -290; v <= 290; v += 71) if (Math.abs(v) > 14) out.push(['hydrant', side * 9.85, v + side * 11]);
    for (let v = -300; v <= 300; v += 9) if (Math.abs(v) > 130) out.push(['tree', side * 10.3, v + side * 3, 18 + hash(v, side) * 22]);
    for (let u = 22; u < 270; u += 8.5) out.push(['tree', side * u, side * 7.4, 15 + hash(u, side, 3) * 25]);
    for (const v of [-150, -40, 60, 130]) out.push(['kiosk', side * 10.4, v + side * 9]);
    for (const v of [12, 34]) out.push(['bench', side * 13, v + side * 4]);
  }
  for (const [u, v] of [[9.8, -5.8], [-9.8, -5.8], [9.8, 5.8], [-9.8, 5.8]]) out.push(['signal', u, v]);
  out.push(['newsstand', 12.4, 28], ['cart', -10.7, 19], ['cart', 10.9, -62], ['shelter', 11, -96], ['subway', -12.3, -47], ['bikes', 38, -7.6]);
  return out;
})();
// The day version of a painted wall (facades.js elevationArt): every window glass, no baked shade.
const dayArt = a => ({ key: 'w' + a.style + '.' + a.variant + '.0d', shade: 0, day: true });
const FURNITURE_NAMES = { lamp: 'Street lamp', hydrant: 'Fire hydrant', tree: 'Street tree', kiosk: 'LinkNYC kiosk', bench: 'Bench', signal: 'Traffic signal', newsstand: 'Newsstand', cart: 'Hot dog cart', shelter: 'Bus shelter', subway: 'Subway entrance', bikes: 'Citi Bike station' };

// Lit windows: a tile of 8 bays (4 m) by 16 storeys (3.6 m) (windows.js, which the distant blocks
// on the GPU read too), at 2, 8 or 24 pixels a storey. Near walls get every window drawn in
// perspective; farther ones get this tile laid on the wall in patches (wallWindows), which is
// cheaper and looks the same.
const TILES = {};
if(typeof pageTheme!=='undefined')pageTheme.onChange(()=>{for(const key of Object.keys(TILES))delete TILES[key];});
// Three tiles for each material: the lit windows, the unlit ones at night, and by day every
// window as glass holding the sky (daylight.js GLASS_DAY).
const TILE_KINDS = ['lamp', 'dim', 'glass'];
function tile(ctx, cell, style, kind = 'lamp') {
  const key = (cell * MATERIALS.length + style) * 3 + TILE_KINDS.indexOf(kind);
  if (TILES[key]) return TILES[key];
  const material = MATERIALS[style], [wide,tall] = material.pane;
  const c = document.createElement('canvas'); c.width = BAYS * cell; c.height = ROWS * cell; const g = c.getContext('2d');
  if (!g) return material.dim;
  for (let i = 0; i < BAYS; i++) for (let j = 0; j < ROWS; j++) {
    const r = windowLight[j][i], lamp = lampOf(r, style);
    if (kind === 'glass') g.fillStyle = r > .7 ? '#41586a' : GLASS_DAY;
    else if (kind === 'lamp') { if (lamp >= 0) g.fillStyle = material.lamps[lamp]; else continue; }
    else if (r > .25 && lamp < 0) g.fillStyle = material.dim+'cc'; else continue;
    g.fillRect((i + (1-wide)/2)*cell,(j + (1-tall)/2)*cell,wide*cell,tall*cell);
  }
  return TILES[key] = ctx.createPattern(c, 'repeat');
}
// Lays the window tile on one wall. `p(s, z)` gives the screen point at a fraction s along the wall
// and z up it. A flat tile cannot follow perspective over a whole wall, so the wall is split into
// patches until a flat fit is within about a pixel at each patch's corners; each patch is filled in the
// tile's own coordinates through ctx.transform (no pattern transforms, which phones handle
// unevenly). Where storeys shrink to a pixel or so the windows fade into the wall's glow rather
// than flicker.
function wallWindows(ctx, w, h, p, L, top, off, lift, layers, style) {
  const patch = (s0, s1, q0, q1, n) => {
    const A = p(s0, q0), B = p(s1, q0), D = p(s0, q1), C = p(s1, q1);
    const xs = [A[0], B[0], C[0], D[0]], ys = [A[1], B[1], C[1], D[1]];
    if (Math.max(...xs) < 0 || Math.min(...xs) > w || Math.max(...ys) < 0 || Math.min(...ys) > h) return;
    const dS = (s1 - s0) * L, dZ = (q1 - q0) * top;
    if (Math.max(Math.hypot(D[0] - A[0], D[1] - A[1]), Math.hypot(C[0] - B[0], C[1] - B[1])) / dZ * 3.6 < 1) return;
    if (Math.hypot(C[0] - B[0] - D[0] + A[0], C[1] - B[1] - D[1] + A[1]) > 1.2 && n < 8) {
      if (Math.hypot(B[0] - A[0], B[1] - A[1]) > Math.hypot(D[0] - A[0], D[1] - A[1])) { const m = (s0 + s1) / 2; patch(s0, m, q0, q1, n + 1); patch(m, s1, q0, q1, n + 1); }
      else { const m = (q0 + q1) / 2; patch(s0, s1, q0, m, n + 1); patch(s0, s1, m, q1, n + 1); }
      return;
    }
    const storey = Math.min(Math.hypot(D[0] - A[0], D[1] - A[1]), Math.hypot(C[0] - B[0], C[1] - B[1])) / dZ * 3.6;
    // The far end of a tall wall the painter draws can have storeys of a pixel or two: its windows
    // stay, from a small tile (2 px a storey) that the canvas need not shrink much, as the mesh
    // beyond has them (building-field.js).
    const k = ease((storey - 1) / 1.5); if (k < .02) return;
    const cell = storey > 9 ? 24 : storey > 3 ? 8 : 2, kx = cell / 4, ky = cell / 3.6;
    // Tile pixel (tx, ty) ↔ wall meters: tx = (S + off)·kx, ty = −(Z + lift)·ky.
    const ux = (B[0] - A[0]) / (dS * kx), uy = (B[1] - A[1]) / (dS * kx), vx = -(D[0] - A[0]) / (dZ * ky), vy = -(D[1] - A[1]) / (dZ * ky);
    if (Math.abs(ux * vy - uy * vx) < 1e-7) return;
    const tx0 = (s0 * L + off) * kx, ty0 = -(q0 * top + lift) * ky;
    ctx.save(); ctx.transform(ux, uy, vx, vy, A[0] - tx0 * ux - ty0 * vx, A[1] - tx0 * uy - ty0 * vy);
    for (const [kind, a0] of layers) if (a0 * k >= .02) { ctx.globalAlpha = a0 * k; ctx.fillStyle = tile(ctx, cell, style, kind); ctx.fillRect(tx0, ty0 - dZ * ky, dS * kx, dZ * ky); }
    ctx.restore();
  };
  // Whole bays and whole storeys only, as the drawn windows have them.
  const bays = Math.floor(L / 4) * 4 / L, floors = Math.floor(top / 3.6) * 3.6 / top;
  if (bays > 0 && floors > 3.6 / top && layers.some(l => l[1] >= .02)) patch(0, bays, 3.6 / top, floors, 0);
}
// One ink of a thing in the street for the light now (daylight.js thingInk), kept here by ink and
// by eighths of the Sun reaching it for as long as the light holds: a frame asks about a thousand
// times, and daylight.js builds a key for its own memory on every call.
const litTones = new Map(); let litTonesFor = -1;
function litInk(ink, sunlit = 1) {
  const q = Math.round(clamp(sunlit) * 8);
  let row = litTones.get(ink);
  if (!row) { if (litTones.size > 2000) litTones.clear(); litTones.set(ink, row = new Array(9)); }
  return row[q] || (row[q] = thingInk(ink, sunlit));
}
// Street furniture's faces: south, east, north, west (darker round the sides), then the top.
const METAL = ['#2f3d37', '#35443d', '#2a3732', '#26322d', '#3a4a42'];
const solids = new Map();
const solid = (ink, k = 1) => { const key = ink + k; let v = solids.get(key); if (!v) { v = [0, 1, 2, 3, 4].map(i => mixInk(ink, i === 4 ? '#ffffff' : '#000000', i === 4 ? .12 : [.1, 0, .25, .35][i] * k)); if (solids.size < 400) solids.set(key, v); } return v; };

// The lens for a frame W meters across at the point looked at: the frame's middle, the focal
// length, the camera's distance, the point it aims at (east, north, up), its height and the plane
// just in front of it. On a tall screen the lens is set by the height as well, so the view up and
// down is never much wider than across; the camera stands back to keep W meters across the width.
function lensFor(w, h, W, V, lock, centre) {
  const cx = w / 2, cy = h / 2, fov = (30 + 32 * lock) * RAD, F = Math.max(w, h * .8) / 2 / Math.tan(fov / 2), d = W / 2 * F / (w / 2);
  const Tz = centre[2] ?? TARGET[2], [Te, Tn] = streetAim(centre, V, d, Tz);
  // The eye can turn meters from a tall facade even when the target is blocks away.
  // Increase the near distance for distant views only after clearing the skyline.
  const altitude = Tz + V[2][2] * d;
  const NEAR = Math.max(Math.min(.05, d * .2), Math.min(d * .03, .25 + Math.max(0, altitude - 550) * .1));
  return { cx, cy, F, d, Te, Tn, Tz, altitude, NEAR };
}
// The walker, his dog and the basket in the street's light, and how far the walker has settled
// to the skin's own tone. The explorer goes on into the back of his hand, where the shared zoom
// (home/red/sizes.js) draws the skin in an even light of one tone at every hour (redSizes.skinTone;
// about 172, 130, 105 where it is not given). So as the frame closes on the hand its exposure
// settles on that tone, as a camera's does on a subject filling its frame (`gain`: from 70 cm
// across, where the lens begins to hold the hand, to 6 cm, evenly, so no step of the zoom changes
// the hand's tone by much), and the shading across the back of the hand evens out from the middle
// (`flat`, from 30 cm to 6 cm): at 6 cm the hand in the frame is the skin's tone, and the skin's
// own drawing comes in over it without a change of brightness or hue. The widths are the frame's
// shorter side, as the shared zoom measures its own (a wide window is settled while still wider
// than 6 cm). The hand's own painted furrows give way between 10 and 6 cm (`plain`), where the
// shared zoom brings the skin's texture up, so from 6 cm down the hand is one plain tone under it.
// The tone is read every frame: sizes.js may give it after this module has run. Returns the
// setter: how much Sun reaches them.
const closing = (W, to, from) => clamp(Math.log(from / W) / Math.log(from / to));
function streetLightFor(L, W, w, h) {
  const tone = (globalThis.redSizes && globalThis.redSizes.skinTone) || [172, 130, 105], short = W * Math.min(1, h / w);
  const even = { gain: closing(short, .06, .7), flat: closing(short, .06, .3), plain: closing(short, .06, .1), tone: [tone[0] / 255, tone[1] / 255, tone[2] / 255] };
  return sunlit => setStreetLight({ night: L.night, sun: L.dir, sunInk: L.direct.map(c => c * sunlit * .62), sky: L.skyLight.map(c => c * .5), ground: L.ground.map(c => c * .2), even });
}
// Names to write over the scene, kept until everything is drawn: [x, y, text, opacity].
function labelsFor(scr, NEAR, w, h) {
  const labels = [];
  const label = (p, text, a, first = false) => {
    if (a <= .02 || p[2] <= NEAR) return;
    const [x, y] = scr(p);
    if (x < -40 || x > w + 40 || y < -40 || y > h + 40) return;
    const entry = [x, y, text, a];
    if (first) labels.unshift(entry); else labels.push(entry);
  };
  return { labels, label };
}
// The walker and his puppy, drawn the same whether with the whole street or alone over it (S: the
// frame's camera, light and lists; see city() and pairAlone()).
function paintWalker(ctx, t, S) {
  const { at, scr, NEAR, F, w, h, W, L, alpha, detail, quiet } = S;
  S.streetLight(L.sun > .002 ? sunlitAt(t.u, t.v, 1.2, L) : 0);
  const box = drawWalker(ctx, t, at, scr, NEAR, F, w, h, alpha * detail);
  if (!box) return;
  S.objects.push([...box, 'Man walking the puppy']);
  if (!quiet && box[2]-box[0] > 12) redInk.take(box[0]-2,box[1]-2,box[2]-box[0]+4,box[3]-box[1]+4);
  const name = w < 520 ? 'Man walking the puppy' : 'Man walking the puppy · 178 cm';
  S.label(at(t.u, t.v, t.z + 1.8), name, below(W, 12, 28) * detail, true);
  // His breath, on a cold evening.
  if (S.breath && box[3] - box[1] > 60) { const m = mouthPoint(t); ctx.save(); ctx.globalAlpha = alpha * detail; S.breath(ctx, m.at, m.face, 0); ctx.restore(); }
}
// A beagle puppy 28 cm tall at the shoulder (dog-walker.js), drawn from points in the street,
// so he is the right size and in the right place however the camera leans. His lead is drawn
// with the walker's hand.
function paintDog(ctx, t, S) {
  const { at, NEAR, F, w, h, W, L, alpha, detail, quiet, bark } = S;
  t.bark = bark; t.time = S.time;
  S.streetLight(L.sun > .002 ? sunlitAt(t.u, t.v, .3, L) : 0);
  const d = drawDog(ctx, t, at, NEAR, F, w, h, alpha * detail);
  if (!d) return;
  const x0 = Math.max(-w, d.box[0]), y0 = Math.max(-h, d.box[1]), x1 = Math.min(2 * w, d.box[2]), y1 = Math.min(2 * h, d.box[3]);
  if (x1 < 0 || y1 < 0 || x0 > w || y0 > h) return;
  // Barking.
  if (bark > .02 && d.k * .3 > 10 && !quiet && d.nose) {
    ctx.save(); ctx.globalAlpha = alpha * detail * bark; ctx.font = `700 ${Math.round(Math.min(14, 6 + d.k * .02))}px ui-monospace, Consolas, monospace`; ctx.fillStyle = '#fbf6ea'; ctx.textAlign = 'center';
    ctx.fillText('WOOF', d.nose[0], d.nose[1] - .14 * d.k); ctx.restore();
  }
  S.found.puppy = [(x0 + x1) / 2, (y0 + y1) / 2, Math.max(x1 - x0, y1 - y0) * .63];
  S.objects.push([x0, y0, x1, y1, 'Beagle puppy']);
  if (!quiet && x1 - x0 > 12) redInk.take(x0 - 2, y0 - 2, x1 - x0 + 4, y1 - y0 + 4);
  S.label(at(t.u + t.way * .13, t.v + t.side * .13, t.z + .43), w < 520 ? 'Beagle puppy' : 'Beagle puppy · 28 cm at the shoulder', below(W, 8, 19) * detail, true);
}
/** The walker and his dog alone (layer 'pair'), sharp over a street drawn out of focus: the camera
 * and the light as city() has them for the same arguments, the two placed, culled and drawn, the
 * farther first, and what a press on them finds. Nothing else of the street is worked out: no
 * buildings, traffic, furniture, people or shadows (theirs lie on the pavement, so they are drawn
 * with the street). In every view tried the street's own ordering (architecture.js
 * orderStreetScene, which sorts them among the towers and the traffic) has the two farthest
 * first as well. */
function pairAlone(ctx, w, h, W, time, alpha, V, lock, bark, quiet, centre) {
  const found = { puppy: null }, objects = found.objects = [];
  found.pick = (x, y) => { for (let i = objects.length - 1; i >= 0; i--) { const o = objects[i]; if (x >= o[0] && x <= o[2] && y >= o[1] && y <= o[3]) return o[4]; } return null; };
  const detail = below(W, 500, 1100), near = below(W, 150, 350);
  if (detail <= .01) return found;
  const L = daylight(sunNow());
  const { cx, cy, F, d, Te, Tn, Tz, NEAR } = lensFor(w, h, W, V, lock, centre);
  const view = (e, n, z) => { const x = e - Te, y = Tn - n, q = Tz - z; return [V[0][0] * x + V[0][1] * y + V[0][2] * q, V[1][0] * x + V[1][1] * y + V[1][2] * q, V[2][0] * x + V[2][1] * y + V[2][2] * q + d]; };
  const at = (u, v, z = 0) => view(u * UX + v * VX, u * UY + v * VY, z);
  const scr = p => [cx + p[0] * F / p[2], cy + p[1] * F / p[2]];
  const gridU = V.map(row => row[0] * UX - row[1] * UY), gridV = V.map(row => row[0] * VX - row[1] * VY), gridZ = V.map(row => -row[2]);
  const visibleParcel = parcelView(at(0, 0, 0), NEAR, w, h, F, gridU, gridV, gridZ);
  const { labels, label } = labelsFor(scr, NEAR, w, h);
  // His breath shows where the street's detail does (street-detail.js).
  const air = near > .001 && globalThis.SCALE_STREET_DETAIL !== false ? { at, scr, NEAR, F, time, night: L.night, breath: breathShows(sunNow()) } : null;
  const S = { at, scr, NEAR, F, w, h, W, L, time, alpha, detail, quiet, bark, found, objects, label, streetLight: streetLightFor(L, W, w, h),
    breath: air && ((c, mouth, face, seed) => breathCloud(c, air, mouth, face, seed)) };
  // Each within its box on the ground (the walker 1.1 m square, the puppy and his lead 4 m), 2 m tall.
  const pair = dogWalk(time), seen = [];
  for (const [t, half] of [[pair.walker, .55], [pair.dog, 2]]) {
    t.order = at(t.u, t.v, t.z || 0)[2];
    if (visibleParcel(t.u - half, t.v - half, 2 * half, 2 * half, (t.z || 0) + 2)) seen.push(t);
  }
  seen.sort((a, b) => b.order - a.order);
  ctx.save(); ctx.globalAlpha = alpha;
  for (const t of seen) if (t.kind === 'walker') paintWalker(ctx, t, S); else paintDog(ctx, t, S);
  ctx.restore();
  if (!quiet) for (const l of labels) tag(ctx, l[0], l[1], l[2], l[3] * alpha, w);
  return found;
}
// The middle of the back of the walker's hand, east, north and up: where the explorer goes in.
export function handTarget(time) { const [u, v, z] = handPoint(dogWalk(time).walker), [e, n] = en(u, v); return [e, n, z]; }
// The way the back of his hand faces, east, north and up.
export function handFacing(time) { const { n } = handFrame(dogWalk(time).walker), [e, no] = en(n[0], n[1]); return [e, no, n[2]]; }

/**
 * The Earth's lights at night (night-lights.js) on the chart's ground for a frame drawn by city()
 * with these arguments: their camera (the same one city() works out below) and the two layers,
 * [veil, lit] under the distant buildings and over them (or null). They come in with the chart as
 * the globe hands over to it (2,000 to 4,500 km across); below 200 km the streets carry them, and
 * they give way to the city's own windows, lamps and traffic between 5 km and 1.5 km. The night
 * side of the chart is dimmed under them so they read (more once the streets carry them, as in a
 * photograph from orbit). Above 12 km the night (its dimming and its lights) is laid over the
 * distant buildings too: from that high their roofs are a pixel or less, and Manhattan is the
 * brightest place in the frame, not a grey block. Between 12 and 6 km it moves back down into the
 * streets between them. Planned with night-lights.js before anything is drawn; app.js calls this
 * too, before the globe, where the globe's night side and the chart are in one frame.
 */
export function planCityLights(w, h, W, alpha, V, lock, centre = crossing, layer = null) {
  if (layer === 'pair' || alpha < .01) return null;
  const chart = below(W, 2e6, 4.5e6), satellite = chart * (1 - below(W, 1500, 5000));
  const overMesh = (1 - below(W, 6000, 12000)) * below(W, 35000, 85000);
  const veil = alpha * satellite * (.5 + .3 * below(W, 1e5, 3.5e5)), lit = alpha * satellite;
  if (veil < .005 && lit < .005) return null;
  // As in city(): the lens, the distance, the aim and the near plane.
  const fov = (30 + 32 * lock) * RAD, F = Math.max(w, h * .8) / 2 / Math.tan(fov / 2), d = W / 2 * F / (w / 2);
  const Tz = centre[2] ?? TARGET[2], [Te, Tn] = streetAim(centre, V, d, Tz);
  const altitude = Tz + V[2][2] * d;
  const near = Math.max(Math.min(.05, d * .2), Math.min(d * .03, .25 + Math.max(0, altitude - 550) * .1));
  const cam = { V, Te, Tn, Tz, d, F, near };
  const under = [veil * (1 - overMesh), lit * (1 - overMesh)], over = overMesh > .002 ? [veil * overMesh, lit * overMesh] : null;
  planGroundLights(w, h, W, cam, under, over);
  return { cam, under, over };
}

/** The city, W meters across the frame at the point the camera looks at. centre: east, north
 * and, optionally, the height looked at. layer: 'pair' draws only the walker and his dog (sharp,
 * over a blurred street close up); 'nopair' leaves them out. */
export function city(ctx, w, h, W, time, alpha, V, lock, bark = 0, quiet = false, centre = crossing, layer = null) {
  const found = { puppy: null };
  if (alpha < .01) return found;
  if (layer === 'pair') return pairAlone(ctx, w, h, W, time, alpha, V, lock, bark, quiet, centre);
  // The light now (daylight.js): the Sun over Times Square, the sky, and how much the city's own
  // lights show; the same curves as the lights seen from orbit (night-lights.js).
  const L = daylight(sunNow()), lightsOn = L.lights;
  if (litTonesFor !== L.version) { litTones.clear(); litTonesFor = L.version; }
  // By day every window is glass holding the sky, at night the unlit ones are dark: one gives way
  // to the other through the middle of civil twilight, so at most a short while draws both.
  const glassW = ease((L.day - .15) / .45), darkW = 1 - glassW;
  // How much of the Sun reaches a box being drawn (the traffic and the furniture set it).
  let boxSun = 1;
  // (The haze counts only the low air a line of sight crosses: daylight.js hazeShare, by the eye's height.)
  const lightInks = (inks, distance = 0, sunlit = boxSun) => { const info = inkInfo.get(inks); return info ? buildingInks(inks, info.style, distance * hazeShare(altitude), info.windows) : thingInks(inks, sunlit); };
  // The walker, his dog and the basket in the same light.
  const streetLight = streetLightFor(L, W, w, h);
  // Every drawn object, with its box on screen, so a press on it can name it.
  let pick = null;
  const objects = found.objects = [];
  const mark = name => (x0, y0, x1, y1) => objects.push([x0, y0, x1, y1, name]);
  const { cx, cy, F, d, Te, Tn, Tz, altitude, NEAR } = lensFor(w, h, W, V, lock, centre);
  // A point east, north and up, in the camera's axes (right, down, ahead).
  const view = (e, n, z) => { const x = e - Te, y = Tn - n, q = Tz - z; return [V[0][0] * x + V[0][1] * y + V[0][2] * q, V[1][0] * x + V[1][1] * y + V[1][2] * q, V[2][0] * x + V[2][1] * y + V[2][2] * q + d]; };
  const at = (u, v, z = 0) => { const [e, n] = en(u, v); return view(e, n, z); };
  const scr = p => [cx + p[0] * F / p[2], cy + p[1] * F / p[2]];
  // Orthogonal building axes in this camera. Distant parcels all share them.
  const gridU=V.map(row=>row[0]*UX-row[1]*UY), gridV=V.map(row=>row[0]*VX-row[1]*VY), gridZ=V.map(row=>-row[2]);
  const visibleParcel = parcelView(at(0,0,0), NEAR, w, h, F, gridU, gridV, gridZ);
  const projectedX=new Float64Array(8), projectedY=new Float64Array(8);
  // Positive inside each edge of the camera's view. Keep a two-pixel margin for antialiasing.
  const windowPlanes = ([x, y, z]) => [z - NEAR,
    (cx + 2) * z + F * x, (cx + 2) * z - F * x, (cy + 2) * z + F * y, (cy + 2) * z - F * y];
  // The camera, east, north and up, and where it stands on the grid.
  const ahead = [V[2][0], -V[2][1], -V[2][2]], cam = [Te - ahead[0] * d, Tn - ahead[1] * d, Tz - ahead[2] * d], [cu, cv] = uv(cam[0], cam[1]);
  // Sutherland–Hodgman against the plane just in front of the camera; returns the kept points.
  function clip(points) {
    const out = [];
    for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[(i + 1) % points.length], ia = a[2] > NEAR, ib = b[2] > NEAR;
      if (ia) out.push(a);
      if (ia !== ib) { const t = (NEAR - a[2]) / (b[2] - a[2]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, NEAR]); }
    }
    return out;
  }
  function path(points, close = true) {
    // Sutherland–Hodgman against the plane just in front of the camera.
    const out = [];
    for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[(i + 1) % points.length], ia = a[2] > NEAR, ib = b[2] > NEAR;
      if (ia) out.push(a);
      if (ia !== ib) { const t = (NEAR - a[2]) / (b[2] - a[2]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, NEAR]); }
    }
    if (out.length < 3) return false;
    for (let i = 0; i < out.length; i++) { const [x, y] = scr(out[i]); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
    if (close) ctx.closePath(); return true;
  }
  function segment(a, b) {
    if (a[2] <= NEAR && b[2] <= NEAR) return;
    if (a[2] <= NEAR) { const t = (NEAR - a[2]) / (b[2] - a[2]); a = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, NEAR]; }
    if (b[2] <= NEAR) { const t = (NEAR - b[2]) / (a[2] - b[2]); b = [b[0] + (a[0] - b[0]) * t, b[1] + (a[1] - b[1]) * t, NEAR]; }
    const p = scr(a), q = scr(b); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]);
  }
  const { labels, label } = labelsFor(scr, NEAR, w, h);

  ctx.save(); ctx.globalAlpha = alpha;
  // Where the screen sees ground and where it sees sky: the sign of each ray's fall.
  const fall = (X, Y) => V[0][2] * (X - cx) + V[1][2] * (Y - cy) + V[2][2] * F;
  const corners = [[0, 0], [w, 0], [w, h], [0, h]];
  const half = sign => { const out = []; for (let i = 0; i < 4; i++) { const a = corners[i], b = corners[(i + 1) % 4], fa = fall(...a) * sign, fb = fall(...b) * sign; if (fa > 0) out.push(a); if ((fa > 0) !== (fb > 0)) { const t = fa / (fa - fb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } return out; };
  const sky = half(-1);
  if (sky.length > 2 && lock > .01) {
    // The horizon's height on screen, for the glow over the city.
    const hy = Math.max(...sky.map(p => p[1])), g = ctx.createLinearGradient(0, hy - h * .6, 0, hy), [zenith, mid, low] = skyInks();
    g.addColorStop(0, zenith); g.addColorStop(.7, mid); g.addColorStop(1, low);
    ctx.globalAlpha = alpha * lock; ctx.fillStyle = g; ctx.beginPath(); sky.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.fill();
    // The Sun, where it is, with the glow round it: wide and warm near the horizon, at sunset and
    // in twilight, small and white when it is high. Its disc is half a degree across.
    const sunE = L.dir[0] * UX + L.dir[1] * VX, sunN = L.dir[0] * UY + L.dir[1] * VY, sunZ = L.dir[2];
    const sc = [V[0][0] * sunE - V[0][1] * sunN - V[0][2] * sunZ, V[1][0] * sunE - V[1][1] * sunN - V[1][2] * sunZ, V[2][0] * sunE - V[2][1] * sunN - V[2][2] * sunZ];
    const elev = L.elevation, warm = ease((elev + 7) / 6) * (1 - ease((elev - 4) / 16)), white = ease((elev - 2) / 10) * L.sun;
    if (sc[2] > .05 && (warm > .01 || white > .01)) {
      const sx = cx + sc[0] * F / sc[2], sy = cy + sc[1] * F / sc[2], R = Math.max(w, h);
      ctx.save(); ctx.beginPath(); sky.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.clip();
      const tone = L.sunColor, peak = Math.max(...tone), glowInk = rgbHex(tone.map(c => .35 + .65 * c / peak));
      if (warm > .01) { const r = ctx.createRadialGradient(sx, Math.max(sy, hy - 4), 0, sx, Math.max(sy, hy - 4), R * .7); r.addColorStop(0, glowInk + 'b0'); r.addColorStop(.35, glowInk + '40'); r.addColorStop(1, glowInk + '00'); ctx.globalAlpha = alpha * lock * warm * .8; ctx.fillStyle = r; ctx.fillRect(0, 0, w, h); }
      if (white > .01) { const r = ctx.createRadialGradient(sx, sy, 0, sx, sy, R * .25); r.addColorStop(0, '#fffdf2d0'); r.addColorStop(.2, '#fff8e040'); r.addColorStop(1, '#fff8e000'); ctx.globalAlpha = alpha * lock * white * .9; ctx.fillStyle = r; ctx.fillRect(0, 0, w, h); }
      const disc = Math.max(1.6, F * Math.tan(.267 * RAD));
      if (L.sun > .01) { ctx.globalAlpha = alpha * lock * L.sun; ctx.fillStyle = rgbHex(tone.map(c => .75 + .25 * c / peak)); ctx.beginPath(); ctx.arc(sx, sy, disc, 0, TAU); ctx.fill(); }
      ctx.restore();
    }
    ctx.globalAlpha = alpha;
  }
  const ground = half(1);
  const water = below(W, 6e4, 2e5);
  if (ground.length > 2 && water > .01) {
    ctx.globalAlpha = alpha * water; ctx.fillStyle = '#0a1724'; ctx.beginPath(); ground.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.fill(); ctx.globalAlpha = alpha;
  }

  // The region: sea, then the states, the county lines, and the counties Brandon works in.
  const region = (1 - below(W, 2.2e4, 5e4)) * below(W, 2e6, 4.5e6);
  if (region > .01) {
    const shape = r => { const pts = []; for (let i = 0; i < r.length; i += 2) pts.push(view(r[i], r[i + 1], 0)); return pts; };
    ctx.globalAlpha = alpha * region; ctx.fillStyle = '#0a1724'; ctx.fillRect(0, 0, w, h);
    ctx.beginPath(); for (const st of STATES) for (const r of st.rings) path(shape(r)); ctx.fillStyle = '#17281f'; ctx.fill('evenodd');
    const lines = ease(Math.log(4e6 / W) / Math.log(3));
    ctx.beginPath(); for (const c of COUNTIES) if (!c.work) for (const r of c.rings) path(shape(r));
    ctx.globalAlpha = alpha * region * lines * .35; ctx.strokeStyle = '#6f9a7a'; ctx.lineWidth = .7; ctx.stroke();
    ctx.beginPath(); for (const c of COUNTIES) if (c.work) for (const r of c.rings) path(shape(r));
    ctx.globalAlpha = alpha * region * .24; ctx.fillStyle = '#c4fa79'; ctx.fill('evenodd');
    ctx.globalAlpha = alpha * region * .85; ctx.strokeStyle = '#c4fa79'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.beginPath(); for (const st of STATES) for (const r of st.rings) path(shape(r));
    ctx.globalAlpha = alpha * region * .7; ctx.strokeStyle = '#a9cdb2'; ctx.lineWidth = 1.3; ctx.setLineDash([5, 4]); ctx.stroke(); ctx.setLineDash([]);
    ctx.globalAlpha = alpha;
  }
  // The five boroughs.
  const outline = below(W, 3e5, 2.5e6) * (1 - region * .85);
  const ring = r => { const pts = []; for (let i = 0; i < r.length; i += 2) pts.push(view(r[i], r[i + 1], 0)); return pts; };
  ctx.beginPath(); for (const b of BOROUGHS) for (const r of b.rings) path(ring(r));
  ctx.globalAlpha = alpha * outline; ctx.fillStyle = '#1b3125'; ctx.fill('evenodd');
  ctx.globalAlpha = alpha * outline * .7; ctx.strokeStyle = '#5f8f6c'; ctx.lineWidth = 1; ctx.stroke(); ctx.globalAlpha = alpha;
  const mapInk = (1 - below(W, 1800, 6500)) * below(W, 100000, 240000);
  if (mapInk > .005) {
    drawBoroughMap(ctx, view, scr, NEAR, F, w, h, alpha * mapInk);
    drawRouteTraffic(ctx, BOROUGH_ROUTES, view, scr, NEAR, F, w, h, W, time, alpha * mapInk, lightsOn);
  }

  // The ground the camera can see, on the grid, with room for tall buildings standing just outside it.
  const hit = (X, Y) => {
    const r = [X - cx, Y - cy, F], e = V[0][0] * r[0] + V[1][0] * r[1] + V[2][0] * r[2], n = -(V[0][1] * r[0] + V[1][1] * r[1] + V[2][1] * r[2]), z = -(V[0][2] * r[0] + V[1][2] * r[1] + V[2][2] * r[2]);
    const far = Math.max(2.4 * W, 2000), flat = Math.hypot(e, n) || 1e-9;
    const t = z < -1e-9 ? Math.min(-cam[2] / z, far / flat) : far / flat;
    return [cam[0] + e * t, cam[1] + n * t];
  };
  const seen = [[0, 0], [w, 0], [w, h], [0, h], [cx, 0], [cx, h], [0, cy], [w, cy]].map(([X, Y]) => uv(...hit(X, Y)));
  seen.push([cu, cv]);
  const pad = 260, umin = Math.min(...seen.map(p => p[0])) - pad, umax = Math.max(...seen.map(p => p[0])) + pad, vmin = Math.min(...seen.map(p => p[1])) - pad, vmax = Math.max(...seen.map(p => p[1])) + pad;
  const i0 = Math.max(Math.floor(umin / AVENUE), -12), i1 = Math.min(Math.ceil(umax / AVENUE), 12), j0 = Math.max(Math.floor(vmin / STREET), -150), j1 = Math.min(Math.ceil(vmax / STREET), 150);

  const avenues = below(W, 2.2e4, 4.5e4), streets = below(W, 7e3, 1.4e4), blocks = below(W, 1.2e4, 2.6e4), paving = below(W, 2400, 5200), detail = below(W, 500, 1100), near = below(W, 150, 350);
  // Vehicles stay until they are a pixel or two long.
  const traffic = below(W, 2300, 8500), activity = cityActivity(sunNow());
  const ship = below(W, 9e3, 1.8e4) * (1 - below(W, 130, 310));      // the whole crossing is open at street level
  let things = [];
  // Set once the distant blocks are drawn on the GPU (building-field.js): from there on the painter
  // draws only the lots whose nearest corner is within meshCut (a storey 5.5 px or more), and the
  // GPU every lot beyond it, each lot on its own (not a whole region at once), with its windows.
  let meshDrawn = false, meshCut = Infinity;
  // How much of a vehicle shows past the buildings between the eye and it (set with the traffic).
  let clearView = null;
  const pigeon = pigeonAt(time);
  // What stands, lies and walks round the walker at arm's length (street-detail.js): the island's
  // litter and wear, the roadway's manholes and steam, the plazas' furniture, people crossing.
  // (globalThis.SCALE_STREET_DETAIL = false turns it all off, to measure what it costs.)
  let SD = null;
  if (near > .001 && globalThis.SCALE_STREET_DETAIL !== false) {
    const toUV = (e, n) => { const a = e * UX + n * UY, b = e * VX + n * VY, l = Math.hypot(a, b) || 1; return [a / l, b / l]; };
    const right = toUV(V[0][0], -V[0][1]), ahead = toUV(V[2][0], -V[2][1]), ms = sunNow();
    const key = L.sun > .002 ? L.dir : [-.35, -.6, .72];
    SD = streetDetail({ at, scr, path, segment, NEAR, F, w, h, W, time, L, cu, cv, camZ: cam[2], right, view: ahead, alpha, near, quiet, below,
      lightLeft: key[0] * right[0] + key[1] * right[1] < 0, breath: breathShows(ms), salt: saltSeason(ms), leaves: leafSeason(ms),
      thingInk: litInk, groundInk, sunlitAt: (u, v, z) => L.sun > .002 ? sunlitAt(u, v, z, L, 1) : 1, box: (...a) => box(...a),
      label, mark: (x0, y0, x1, y1, name) => { if (x1 > 0 && y1 > 0 && x0 < w && y0 < h) objects.push([x0, y0, x1, y1, name]); } });
  }
  if (near > .001) {
    things.push({ kind: 'perch', u: (PERCH.left + PERCH.right) / 2, v: PERCH.v, z: PERCH.top * .58 });
    things.push({ kind: 'pigeon', ...pigeon });
    things.push({ kind: 'basket', u: BASKET.u, v: BASKET.v, z: BASKET.z + .4 });
  }
  // The Earth's lights at night (night-lights.js) on this same ground, lit by the real Sun (see
  // planCityLights); the names stay on top of the dimming.
  // The city's own lit windows: from 13 km across, where the night is laid over the buildings and
  // the streets' lights from orbit stand for them too, they come up to full by 4.5 km, both in the
  // distant mesh (building-field.js) and in the painted blocks, and stay from there to the street,
  // so Midtown is a field of lit windows from any height, and no block's lights switch on at one step.
  const windowGlow = below(W, 4500, 13000);
  // Both layers of the lights (under the distant buildings, and over them from 12 km up) are
  // planned before either is drawn, so night-lights.js renders them together, once a frame.
  const lights = planCityLights(w, h, W, alpha, V, lock, centre, layer);
  let lightsDrawn = layer === 'pair';
  const groundLights = () => {
    if (lightsDrawn) return; lightsDrawn = true;
    if (lights) drawGroundLights(ctx, w, h, W, lights.cam, lights.under[0], lights.under[1]);
  };
  if (!(avenues > .001 || below(W,35000,85000) > .001)) groundLights();
  if (avenues > .001 || below(W,35000,85000) > .001) {
    ctx.save(); ctx.beginPath(); for (const r of MANHATTAN) path(ring(r)); ctx.clip('evenodd');
    if (paving > .04) {
      ctx.globalAlpha = alpha * paving; ctx.fillStyle = groundInk('#111a17', 'asphalt'); ctx.fillRect(0, 0, w, h);
      // Pavements and the plots, block by block.
      ctx.beginPath();
      const bw = AVENUE - 2 * ROAD, bh = STREET - 2 * CROSS;
      const origin = at(0,0), along = at(bw,0), up = at(0,bh);
      const du = along.map((n,k) => n-origin[k]), dv = up.map((n,k) => n-origin[k]);
      const frustum = p => [p[2], (cx+1)*p[2]+F*p[0], (cx+1)*p[2]-F*p[0], (cy+1)*p[2]+F*p[1], (cy+1)*p[2]-F*p[1]];
      const U = frustum(du), V = frustum(dv);
      const pad = U.map((n,k) => Math.max(0,n) + Math.max(0,V[k])); pad[0] -= NEAR;
      const raised = [];
      for (let i = i0; i < i1; i++) for (let j = j0; j < j1; j++) {
        const u = i * AVENUE + ROAD, v = j * STREET + CROSS, a = at(u,v);
        if (frustum(a).some((n,k) => n + pad[k] < 0)) continue;
        const b = a.map((n,k) => n+du[k]), d0 = a.map((n,k) => n+dv[k]);
        path([a,b,b.map((n,k) => n+dv[k]),d0], false);
        if (W < 360 && Math.abs(v - cv) < 310 && Math.min(Math.abs(u-cu),Math.abs(u+bw-cu)) < 110) raised.push([u,v]);
      }
      ctx.fillStyle = groundInk('#393e3e', 'concrete'); ctx.fill();
      if (raised.length) {
        ctx.beginPath(); ctx.lineWidth = .7; ctx.strokeStyle = groundInk('#202c30', 'asphalt'); ctx.globalAlpha = alpha * below(W, 160, 360) * .8;
        for (const [u,v] of raised) for (const edge of [u,u+bw]) {
          const inner = edge === u ? edge+5 : edge-5;
          for (let y = v+2; y < v+bh; y += 3.8) segment(at(edge,y), at(inner,y));
        }
        ctx.stroke();
      }
    }
    ctx.globalAlpha = alpha * avenues * (1 - paving * .85); ctx.strokeStyle = '#3d5a47'; ctx.lineWidth = 1; ctx.beginPath();
    for (let i = i0; i <= i1; i++) segment(at(i * AVENUE, vmin), at(i * AVENUE, vmax));
    ctx.stroke();
    if (streets > .01) { ctx.globalAlpha = alpha * streets * (1 - paving * .85) * .6; ctx.beginPath(); for (let j = j0; j <= j1; j++) segment(at(umin, j * STREET), at(umax, j * STREET)); ctx.stroke(); }
    // Central Park.
    ctx.globalAlpha = alpha * avenues; ctx.fillStyle = litInk('#24492f'); ctx.beginPath(); path([at(PARK[0], PARK[1]), at(PARK[2], PARK[1]), at(PARK[2], PARK[3]), at(PARK[0], PARK[3])]); ctx.fill();
    if (blocks > .01) {
      // Trees in the park, as soft dots, once they would show.
      ctx.globalAlpha = alpha * blocks * .55; ctx.fillStyle = litInk('#2f6a3c'); ctx.beginPath();
      for (let k = 0; k < 700; k++) { const p = at(PARK[0] + hash(k, 1) * (PARK[2] - PARK[0]), PARK[1] + hash(k, 2) * (PARK[3] - PARK[1])); if (p[2] < NEAR) continue; const [x, y] = scr(p), r = (5 + hash(k, 3) * 6) * F / p[2]; if (r < .6 || x < -r || x > w + r || y < -r || y > h + r) continue; ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); }
      ctx.fill();
    }
    if (detail > .01) {
      // Repeat the crossing and its approach markings on each visible Midtown block.
      // All dashes are measured from their intersection, even while the camera moves.
      const stripe = (u0,v0,u1,v1) => path([at(u0,v0),at(u1,v0),at(u1,v1),at(u0,v1)],false);
      ctx.globalAlpha = alpha * detail * .65; ctx.fillStyle = groundInk('#d7d9ce', 'paint'); ctx.beginPath();
      for (let i=Math.max(-4,i0); i<=Math.min(4,i1); i++) for (let j=Math.max(-17,j0); j<=Math.min(17,j1); j++) {
        const u=i*AVENUE, v=j*STREET, p=at(u,v);
        // The north and east dashes extend into the next block.
        if (p[2]<-AVENUE || (p[2]>NEAR && .65*F/p[2]<.38)) continue;
        if (Math.abs(p[0])>(cx/F)*Math.max(0,p[2])+AVENUE || Math.abs(p[1])>(cy/F)*Math.max(0,p[2])+AVENUE) continue;
        if (!onIsland(u,v) || (u>PARK[0] && u<PARK[2] && v>PARK[1] && v<PARK[3])) continue;
        for (const side of [-1,1]) {
          for (let k=-8;k<8;k++) stripe(u+k*1.1+.1,v+side*7-1.5,u+k*1.1+.65,v+side*7+1.5);
          for (let k=-4;k<4;k++) stripe(u+side*12-1.5,v+k*1.1+.1,u+side*12+1.5,v+k*1.1+.65);
        }
        const avenueStop=v+(i%2===0?10.5:-10.5), streetStop=u+(j%2===0?15:-15);
        stripe(u-ROAD,avenueStop,u+ROAD,avenueStop+.32);
        stripe(streetStop,v-CROSS,streetStop+.32,v+CROSS);
        if (p[2] > NEAR && .18*F/p[2] < .19) continue;
        for (const divider of [-4.8,0,4.8]) for (let dv=15;dv<STREET-12;dv+=10)
          stripe(u+divider-.09,v+dv,u+divider+.09,v+dv+3);
        for (let du=20;du<AVENUE-16;du+=12) stripe(u+du,v-.08,u+du+3,v+.08);
      }
      ctx.fill();
      // Outline the pedestrian island nose on the approach to the rail.
      ctx.globalAlpha=alpha*detail*.78; ctx.strokeStyle=groundInk('#dfbd71', 'paint');
      ctx.beginPath(); segment(at(-1.2,-10.5),at(0,-17.2)); segment(at(0,-17.2),at(1.2,-10.5));
      ctx.lineWidth=1;ctx.stroke();
    }
    if (near > .001) {
      if (SD) SD.road(ctx);
      ctx.globalAlpha = alpha * near;
      drawRefuge(ctx, at, path, ink => litInk(ink, sunlitAt(0, -7.5, .3, L)));
      if (SD) SD.island(ctx);
    }
    // The buildings' shadows on the street: every lot near enough to throw one into the frame,
    // swept away from the Sun, filled as one shape so where shadows overlap they are no darker.
    const shade = L.sun * below(W, 2500, 4800) * paving;
    if (shade > .01 && L.dir[2] > .01) {
      const hl = Math.hypot(L.dir[0], L.dir[1]) || 1e-9, run = hl / L.dir[2], su = -L.dir[0] / hl, sv = -L.dir[1] / hl;
      const reach = Math.min(1500, 260 * run), polys = [];
      const a0 = Math.floor((umin - Math.max(0, su) * reach) / AVENUE), a1 = Math.ceil((umax - Math.min(0, su) * reach) / AVENUE);
      const b0 = Math.floor((vmin - Math.max(0, sv) * reach) / STREET), b1 = Math.ceil((vmax - Math.min(0, sv) * reach) / STREET);
      // Can the shadow of a box this tall fall in the frame?
      const falls = (q, tall) => {
        const len = tall * run;
        const su0 = q.u + Math.min(0, su * len), sv0 = q.v + Math.min(0, sv * len), su1 = q.u + q.bw + Math.max(0, su * len), sv1 = q.v + q.bh + Math.max(0, sv * len);
        return !(su1 < umin || su0 > umax || sv1 < vmin || sv0 > vmax || !visibleParcel(su0, sv0, su1 - su0, sv1 - sv0, 0));
      };
      const cast = q => { if (falls(q, q.top)) for (const [hf, l, r, f, b] of profileFor(q)) { const z = q.top * hf * run; sweptBox(q.u + l * q.bw, q.v + f * q.bh, q.u + q.bw * (1 - r), q.v + q.bh * (1 - b), su * z, sv * z, polys); } };
      // A block whose tallest lot could not throw one from anywhere in it is passed over whole.
      if ((a1 - a0) * (b1 - b0) < 2400) for (let i = Math.max(-12, a0); i <= Math.min(12, a1); i++) for (let j = Math.max(-150, b0); j <= Math.min(150, b1); j++) {
        const plan = blockAt(i, j); if (!plan) continue;
        if (plan.tall === undefined) { plan.tall = 0; for (const q of plan.plots) if (q.top > plan.tall) plan.tall = q.top; }
        if (falls(plan, plan.tall)) for (const q of plan.plots) cast(q);
      }
      for (const q of SKYLINE) cast(q);
      const { alpha: dark, ink } = shadowFill();
      ctx.globalAlpha = alpha * shade * dark; ctx.fillStyle = ink; ctx.beginPath();
      // Left open: fill closes each outline, and closing thousands of them one by one is slow.
      for (const poly of polys) path(poly.map(([u, v]) => at(u, v, .02)), false);
      ctx.fill('nonzero');
    }
    ctx.restore();
    groundLights();

    // Cull the whole block, including the tallest ordinary roof, before queuing its lots.
    // Its roof still projects correctly when the visitor is looking straight down.
    // Lots stop being drawn, fading into the haze, at 2.4 frame widths (2 km at least). ?full=lod
    // draws every lot out to the island's end (12 km), where the card has them: its boxes cost a
    // tenth of what the quads did. The painter's own fallback keeps the short horizon.
    const horizon = Math.max(2.4 * W, fullOn('lod') && fieldUsable() ? 12000 : 2000);
    // At city scale the 3D stock dissolves into the mapped streets only after
    // individual frontages approach a pixel. The closest buildings stay solid.
    const localBuildings = below(W, 35000, 85000);
    if (localBuildings > .002) {
      // Ground intersections alone miss roofs near the horizon or behind the
      // camera's foot. Test the real extent of every block inside the haze.
      const farEnd = horizon * 1.05, maxU = farEnd + AVENUE, maxV = farEnd + STREET;
      const firstU=Math.max(-12,Math.floor((cu-maxU)/AVENUE)), lastU=Math.min(12,Math.ceil((cu+maxU)/AVENUE));
      const firstV=Math.max(-150,Math.floor((cv-maxV)/STREET)), lastV=Math.min(150,Math.ceil((cv+maxV)/STREET));
      const nearBlocks=[], regions=[], farBlocks=[], meshDepth=3.6*F/5.5;
      meshCut=Math.max(NEAR,meshDepth);
      for(let i=Math.floor(firstU/2)*2;i<lastU;i+=2)for(let j=Math.floor(firstV/4)*4;j<lastV;j+=4) {
        const u=i*AVENUE,v=j*STREET,bw=2*AVENUE,bh=4*STREET;
        if(!visibleParcel(u,v,bw,bh,253))continue;
        const dx=clamp(cu,u,u+bw)-cu,dy=clamp(cv,v,v+bh)-cv;
        if(Math.hypot(dx,dy)>horizon*1.04)continue;
        const region=buildingRegion(i,j);
        if(!region.blocks.length)continue;
        const closest=at(u+(gridU[2]<0?bw:0),v+(gridV[2]<0?bh:0),gridZ[2]<0?253:0)[2];
        // Every region goes to the mesh, which leaves out each lot nearer than meshCut; the
        // painter gets the regions that have such lots, and draws only those lots.
        regions.push(region);
        if(closest>meshCut)farBlocks.push(...region.blocks);
        else nearBlocks.push(...region.blocks);
      }
      for (const tower of SKYLINE) {
        if(!visibleParcel(tower.u,tower.v,tower.bw,tower.bh,tower.tip)) continue;
        const t={...tower,shade:localBuildings};
        things.push(t);
        regions.push({key:t.name,blocks:[{plots:[t]}], landmark:true});
      }
      if(regions.length) {
        // The mesh draws only lots beyond meshCut (a little nearer, so that no lot is left out by
        // rounding: the painter's lot is drawn over it). Give their depth buffer the precision of
        // a distant near plane even at street level.
        const frame={gridU,gridV,gridZ,origin:at(0,0,0),focal:F,near:Math.max(NEAR,meshDepth*.5),cut:meshCut*.97,eye:[cu,cv],horizon,glow:windowGlow*lightsOn,light:L.mesh,hazeShare:hazeShare(altitude)};
        meshDrawn=drawBuildingField(ctx,w,h,frame,regions,alpha*localBuildings,meshCut);
        if(!meshDrawn) nearBlocks.push(...farBlocks);
      }
      for(const plan of nearBlocks){
        const x=plan.u+plan.bw/2,y=plan.v+plan.bh/2;
        if(!visibleParcel(plan.u,plan.v,plan.bw,plan.bh,253))continue;
        const distance=Math.hypot(x-cu,y-cv), haze=1-ease((distance/horizon-.8)/.24);
        const pixels=36*F/Math.max(NEAR,at(x,y,40)[2]);
        writeBuildings(plan,pixels,localBuildings*haze,things,visibleParcel);
      }
    }
    if (lights && lights.over && layer !== 'pair') drawGroundLights(ctx, w, h, W, lights.cam, lights.over[0], lights.over[1], 1);
    if (localBuildings > .002) {
      // The Statue of Liberty on its island: pedestal, then the figure.
      const lib = LANDMARKS.find(l => l.name === 'Statue of Liberty'), [lu, lv] = uv(lib.e, lib.n);
      things.push({ kind: 'statue', u: lu - 14, v: lv - 14, bw: 28, bh: 28, name: 'Statue of Liberty' });
    }
    // The Titanic: each block of her stands like a building, nearest last.
    if (ship > .01) for (const [a, b, hw, z0, top, ink] of SHIP.parts) things.push({ kind: 'solid', u: -hw, v: SHIP.v0 + a, bw: 2 * hw, bh: b - a, z0, top, inks: SHIP.inks(ink), shade: ship, name: 'Titanic' });
    const hullCover = (u, v) => ship * ease((v - SHIP.v0 + 4) / 8) *
      ease((SHIP.v1 + 4 - v) / 8) * ease((SHIP.B + 2 - Math.abs(u)) / 4);
    // Distant cars are drawn over the buildings' WebGL picture, and the ground the camera sees
    // ends at a set distance. So each car farther than the painter can sort fades out as the
    // line from the eye to it passes into a building, and fades in towards the far edge of the
    // ground instead of appearing there (Brandon: "the lights of the cars peeks through the
    // buildings and their lights pop in out of nowhere").
    const groundFar = Math.max(2.4 * W, 2000), sortedDepth = 3.6 * F / 5.5 * .6;
    clearView = (u, v) => {
      const du = u - cu, dv = v - cv, dist = Math.hypot(du, dv);
      let seen = 1 - ease((dist - .78 * groundFar) / (.2 * groundFar));
      if (seen <= .002 || localBuildings < .002 || at(u, v, 1)[2] < sortedDepth) return seen;
      const n = Math.min(48, Math.ceil(dist / 14));
      for (let k = 1; k < n && seen > .002; k++) {
        const t = k / n, pu = cu + du * t, pv = cv + dv * t, pz = cam[2] + (1 - cam[2]) * t;
        if (pz > 420) continue;
        const i = Math.floor(pu / AVENUE), j = Math.floor(pv / STREET), plan = blockAt(i, j);
        if (!plan) continue;
        for (const q of plan.plots) {
          const into = Math.min(pu - q.u, q.u + q.bw - pu, pv - q.v, q.v + q.bh - pv);
          if (into > 0) { seen *= 1 - localBuildings * ease(into / 2.5) * ease((q.top - pz) / 4); break; }
        }
      }
      return seen;
    };
    if (traffic > .006) {
      const named = new Set();
      streetVehicles(time, activity.vehicles, {umin,umax,vmin,vmax}, car => {
        const {u, v} = car;
        if (v > PARK[1] && u > PARK[0] && u < PARK[2]) return;
        // Street blocks (fixed keys) bound the island lookup cache while actors move.
        if (!onIsland(Math.round(u/40)*40, Math.round(v/40)*40)) return;
        const cover = 1 - hullCover(u,v);
        if (car.opacity * cover < .002) return;
        const type = redVehicles.pick(car.model);
        // Whether buildings stand between the eye and the car (clearView walks the line to it)
        // is worked out now only for a car that may be in the frame or may be named; for one
        // that can only be heard, when the sound asks (found.listen). The Sun on it, when drawn.
        const [length, width, height] = VEHICLES[type].size, halfU = (car.along === 'u' ? length : width) / 2, halfV = (car.along === 'u' ? width : length) / 2;
        const veiled = !(Math.abs(u) < 65 && Math.abs(v) < 60) && !visibleParcel(u - halfU, v - halfV, 2 * halfU, 2 * halfV, height);
        if (!veiled) { car.opacity *= cover * clearView(u, v); if (car.opacity < .002) return; }
        // Out of the frame and out of earshot (the sound takes vehicles within 420 m): nothing asks for it.
        else if (Math.hypot(u - cu, v - cv, cam[2]) > 421) return;
        const ink = CAR_INKS[Math.floor(car.paint * CAR_INKS.length)];
        const first = Math.abs(u) < 65 && Math.abs(v) < 60 && car.opacity > .6 && !named.has(type);
        if (first) named.add(type);
        things.push({ ...car, kind:'car', type, ink, label:first ? VEHICLES[type].name : null, veiled, cover });
      });
    }
    if (detail > .01) {
      for (const [id, [u, v, speed, across, coat]] of PEOPLE.entries()) {
        const opacity = ease((activity.pedestrians - hash(id, 71)) / .09);
        if (opacity <= .001) continue;
        let pu = u, pv = v, walking = true, way = 1;
        if (id >= 120) {
          const step = crosswalk(time + speed * 2);
          pu = step.u; walking = step.walking; way = step.dir;
        } else if (across) { pu = walkLine(u, speed, time, 260); way = Math.sign(walkLine(u, speed, time + .05, 260) - pu) || 1; }
        else { pv = walkLine(v, speed, time, 150); way = Math.sign(walkLine(v, speed, time + .05, 150) - pv) || 1; }
        if (Math.abs(pu) < ROAD && pv < -9) continue;
        // Walk around the end of the refuge where it meets the south crosswalk.
        if (across && pv < 0) pv += Math.max(0, REFUGE.back + .34 - pv) * (1 - ease((Math.abs(pu) - 1.6) / 3));
        // Nobody walks through the camera when it stands in the street: they step round it.
        if (cam[2] < 3) [pu, pv] = clearOfCamera(pu, pv, cu, cv);
        const visible = opacity * (1 - hullCover(pu, pv));
        const along = id >= 120 || across;
        if (visible > .001) things.push({kind:'person',id,u:pu,v:pv,phase:hash(u,v)*TAU,walking,opacity:visible,
          fu: along ? way : 0, fv: along ? 0 : way, amp: walking ? 1 : 0, gait: TAU * (along ? pu : pv) * way / 1.5 + id, style: styleOf(id), coat: coatOf(id)});
      }
      // A few more crossing close behind the walker with the walk signal (street-detail.js).
      if (SD) for (let k = 0; k < PASSERS.length; k++) {
        const opacity = ease((activity.pedestrians - .06 - k * .07) / .09);
        if (opacity <= .001) continue;
        const p = passerAt(k, time);
        const [pu, pv] = cam[2] < 3 ? clearOfCamera(p.u, p.v, cu, cv) : [p.u, p.v];
        things.push({ kind: 'person', id: 1000 + k, u: pu, v: pv, z: p.z, fu: p.fu, fv: p.fv, amp: p.amp, gait: p.gait, walking: p.amp > .05, coat: PASSERS[k][4], style: PASSERS[k][5], opacity,
          phase: k });
      }
      const pair = dogWalk(time);
      // Their shadows lie on the pavement, so they stay with the street when the pair is drawn apart.
      if (near > .01) {
        // Under them, the shade of the sky they hide; in sunlight, their shadows cast away from the
        // Sun as long as their height makes them (1.78 m and 0.4 m tall).
        ctx.save();
        const hl = Math.hypot(L.dir[0], L.dir[1]) || 1e-9, run = Math.min(8, hl / Math.max(.05, L.dir[2])), su = -L.dir[0] / hl, sv = -L.dir[1] / hl;
        for (const [t, ru, rv, tall] of [[pair.walker,.25,.21,1.78],[pair.dog,.29,.13,.4]]) {
          const lit = L.sun * sunlitAt(t.u, t.v, tall * .6, L), shadow = [], cast = [];
          for (let i=0;i<16;i++) {
            const x = ru * Math.cos(i * TAU / 16), y = rv * Math.sin(i * TAU / 16);
            const du = t.kind === 'dog' ? t.way*x - t.side*y : x, dv = t.kind === 'dog' ? t.side*x + t.way*y : y;
            shadow.push(at(t.u + du, t.v + dv, t.z + .001));
            // The cast shadow: the same outline, narrowed across and drawn out along the Sun's line.
            const a = i * TAU / 16, along = (Math.cos(a) + 1) / 2 * tall * run, across = Math.sin(a) * Math.min(ru, rv) * .9;
            cast.push(at(t.u + su * along - sv * across, t.v + sv * along + su * across, t.z + .001));
          }
          ctx.globalAlpha = near * alpha * (1 - .55 * lit); ctx.fillStyle = '#20272452';
          ctx.beginPath(); if (path(shadow)) ctx.fill();
          if (lit > .01) { const { alpha: dark, ink } = shadowFill(); ctx.globalAlpha = near * alpha * lit * dark; ctx.fillStyle = ink; ctx.beginPath(); if (path(cast)) ctx.fill(); }
        }
        ctx.restore();
      }
      if (layer !== 'nopair') things.push(pair.walker, pair.dog);
    }
    if (near > .01) for (const [what, u, v, k] of FURNITURE) things.push({ kind: 'furniture', what, u, v, k });
    if (near > .01 && SD) SD.things(t => things.push(t));
  }

  // Everything that stands up, farthest first.
  const paint = [], streetActors = [];
  for (const t of things) {
    const u = t.kind==='tower' ? clamp(cu,t.u,t.u+t.bw) : t.u+(t.bw||0)/2;
    const v = t.kind==='tower' ? clamp(cv,t.v,t.v+t.bh) : t.v+(t.bh||0)/2;
    const c = at(u,v,t.z||0);
    t.order = c[2]; t.depth = Math.hypot(c[0],c[1],c[2]);
    if (t.bw !== undefined) { paint.push(t); continue; }
    streetActors.push(t);
    // Protect each actor's silhouette when choosing a gap to paint through.
    let halfU = .55, halfV = .55, top = 2;
    if (t.kind === 'car') {
      const [length, width, height] = VEHICLES[t.type].size;
      halfU = (t.along === 'u' ? length : width) / 2;
      halfV = (t.along === 'u' ? width : length) / 2;
      top = height;
    } else if (t.kind === 'furniture') {
      halfU = t.what === 'bikes' ? 9.5 : 3.5;
      halfV = 3.5;
      top = 12;
    } else if (t.kind === 'perch' || t.kind === 'dog') {
      halfU = halfV = 2;
    } else if (t.kind === 'basket') {
      halfU = halfV = .4;
    } else if (t.kind === 'detail') {
      halfU = t.halfU; halfV = t.halfV; top = t.top;
    }
    t.halfU = halfU; t.halfV = halfV;
    if (visibleParcel(t.u-halfU,t.v-halfV,2*halfU,2*halfV,(t.z || 0)+top)) paint.push(t);
  }
  things = orderStreetScene(paint, cu, cv);
  // Reuse this frame's camera and street actors, including sources behind the lens.
  // The mixer asks for positions at its own rate and only within earshot.
  let audibleActors;
  if (W < 2000) found.listen = () => {
    const vehicles = [], people = [], crowds = [];
    const scene = { avenue: at(0, 5, 1.5), vehicles, people, crowds, activity,
      siren: at(115 * Math.sin(time * .083), -2 * STREET, 1.2) };
    // Rank by distance to the listener before allocating the limited voices.
    // A car far behind the camera can be first in paint order and last in earshot.
    audibleActors ??= streetActors.filter(t => (t.kind === 'car' && t.depth < 420) ||
      (t.kind === 'person' && t.walking) || t.kind === 'dog' || t.kind === 'furniture')
      .sort((a, b) => a.depth - b.depth);
    for (const t of audibleActors) {
      if (t.kind === 'car' && vehicles.length < 32) {
        if (t.veiled) { t.veiled = false; t.opacity *= t.cover * clearView(t.u, t.v); }
        if (t.opacity < .002) continue;
        const p = at(t.u, t.v, .8);
        let radial = 0;
        if (t.speed) {
          const next = at(t.u + (t.along === 'u' ? t.speed : 0), t.v + (t.along === 'v' ? t.speed : 0), .8);
          radial = p.reduce((dot, x, j) => dot + x * (next[j] - x), 0) / Math.max(1, Math.hypot(...p));
        }
        vehicles.push({ id: t.id, p, radial, type: t.type, moving: !t.stopped, presence:t.opacity });
      } else if (t.kind === 'person' && people.length < 4) {
        people.push({ id: t.id, p: at(t.u, t.v, .1) });
      } else if (t.kind === 'dog') {
        scene.dog = at(t.u, t.v, t.z + .3);
      } else if (t.kind === 'furniture') {
        if (t.what === 'subway' && !scene.subway) scene.subway = at(t.u, t.v, -2);
        if (t.what === 'cart' || t.what === 'newsstand') crowds.push({ id: t.u, p: at(t.u, t.v, 1.6) });
      }
    }
    return scene;
  };
  const actorScene = { at, scr, NEAR, F, w, h, W, L, time, alpha, detail, quiet, bark, found, objects, label, streetLight, breath: SD && SD.breath };
  for (const t of things) {
    if (t.kind === 'walker') { paintWalker(ctx, t, actorScene); continue; }
    if (t.kind === 'perch') {
      ctx.globalAlpha = alpha * near;
      const lit = sunlitAt(PERCH.u, PERCH.v, PERCH.top, L);
      drawPerch(ctx, at, scr, NEAR, F, w, h, ink => litInk(ink, lit));
      continue;
    }
    if (t.kind === 'pigeon') {
      // It stays perched and is never faded: a bird near the lens is cut by the near plane
      // like everything else in the street.
      ctx.globalAlpha = alpha * near;
      const lit = sunlitAt(t.u, t.v, t.z, L);
      const box = drawPigeon(ctx, t, at, scr, NEAR, F, w, h, ink => litInk(ink, lit));
      if (box) {
        objects.push([...box, 'Rock pigeon']);
        const [x0, y0, x1, y1] = box, span = x1 - x0;
        if (!quiet && span > 26 && span < w * .5) redInk.take(x0 - 3, y0 - 4, span + 6, y1 - y0 + 12);
        const anchor = at(t.u, t.v, t.z + .105);
        const name = w < 480 ? 'Rock pigeon' : 'Rock pigeon · about 32 cm, wings 60 cm across';
        if (anchor[2] > NEAR) label(anchor, name, ease((.32 * F / anchor[2] - 13) / 29) * (1 - ease((span / w - .3) / .15)), true);
      }
      continue;
    }
    if (t.kind === 'basket') {
      ctx.globalAlpha = alpha * near;
      streetLight(L.sun > .002 ? sunlitAt(BASKET.u, BASKET.v, BASKET.z + .5, L) : 0);
      const box = drawBasket(ctx, at, NEAR, F, w, h, alpha * near);
      if (box) {
        objects.push([...box, 'Litter basket']);
        const [x0, y0, x1, y1] = box, span = x1 - x0;
        if (!quiet && span > 20 && span < w * .5) redInk.take(x0 - 3, y0 - 4, span + 6, y1 - y0 + 8);
        const anchor = at(BASKET.u, BASKET.v, BASKET.z + BASKET.height + .06), name = w < 480 ? 'Litter basket' : 'Litter basket · about 84 cm tall';
        // Once the camera has closed on the hand the basket is background: no name.
        if (anchor[2] > NEAR) label(anchor, name, ease((.6 * F / anchor[2] - 20) / 30) * (1 - ease((span / w - .3) / .15)) * (1 - below(W, .8, 1.4)), true);
      }
      continue;
    }
    if (t.kind === 'tower') tower(t); else if (t.kind === 'solid') { pick = mark(t.name); box(t.u, t.v, t.bw, t.bh, t.top, t.inks, t.shade, t.z0); pick = null; } else if (t.kind === 'statue') statue(t); else if (t.kind === 'car') { boxSun = t.sunlit = L.sun > .002 && W < 1500 ? sunlitAt(t.u, t.v, 1.2, L, 1) : 1; car(t); boxSun = 1; } else if (t.kind === 'dog') paintDog(ctx, t, actorScene); else if (t.kind === 'furniture') { boxSun = t.sunlit = L.sun > .002 ? sunlitAt(t.u, t.v, 2, L, 1) : 1; furniture(t); boxSun = 1; } else if (t.kind === 'detail') { if (SD) SD.draw(ctx, t); } else { t.sunlit = L.sun > .002 ? sunlitAt(t.u, t.v, 1.2, L, 1) : 1; person(t); }
  }

  function box(u, v, bw, bh, top, inks, shade = 1, z0 = 0) {
    // Corners at the ground and at the top, in the camera's axes. A wall that passes behind the
    // camera is cut at the plane just in front of it, never dropped whole.
    const c = [[u, v], [u + bw, v], [u + bw, v + bh], [u, v + bh]], base = c.map(([a, b]) => at(a, b, z0)), roof = c.map(([a, b]) => at(a, b, top));
    const all = base.concat(roof);
    if (all.every(p => p[2] < NEAR)) return null;
    const front = all.every(p => p[2] > NEAR);
    let pb = null, pr = null;
    if (front) {
      pb = base.map(scr); pr = roof.map(scr); const xs = pb.concat(pr).map(p => p[0]), ys = pb.concat(pr).map(p => p[1]);
      if (Math.max(...xs) < 0 || Math.min(...xs) > w || Math.max(...ys) < 0 || Math.min(...ys) > h) return null;
    }
    // Which walls face the camera: south, east, north, west.
    const faces = [cv < v, cu > u + bw, cv > v + bh, cu < u];
    inks = lightInks(inks, (base[0][2] + roof[2][2]) / 2);
    ctx.globalAlpha = alpha * shade;
    if (front) {
      // Wholly in front of the camera: the corners on screen are enough.
      const quad = (A, B, C, D) => { ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.lineTo(C[0], C[1]); ctx.lineTo(D[0], D[1]); ctx.closePath(); };
      for (let k = 0; k < 4; k++) if (faces[k]) { const j = (k + 1) % 4; quad(pb[k], pb[j], pr[j], pr[k]); ctx.fillStyle = wallSun(inks, k, z0, top, pb[k], pb[j], pr[j], pr[k]); ctx.fill(); }
      if (cam[2] > top) { quad(pr[0], pr[1], pr[2], pr[3]); ctx.fillStyle = inks[4]; ctx.fill(); }
      if (pick) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const q of pb) { if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; } for (const q of pr) { if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; } pick(x0, y0, x1, y1); }
    } else {
      for (let k = 0; k < 4; k++) if (faces[k]) { const j = (k + 1) % 4; ctx.beginPath(); if (path([base[k], base[j], roof[j], roof[k]])) { ctx.fillStyle = wallSun(inks, k, z0, top); ctx.fill(); } }
      if (cam[2] > top) { ctx.beginPath(); if (path(roof)) { ctx.fillStyle = inks[4]; ctx.fill(); } }
    }
    return { base, roof, faces, pb, pr, front };
  }

  // A building's wall in the Sun: lit from the height the Sun clears the street's canyon
  // (daylight.js canyonSun), shaded below, as a gradient up the wall; a flat mean where the wall
  // is small or cut by the camera's near plane. A, B at its foot and C, D at its top, on screen.
  function wallSun(inks, k, low, high, A, B, C, D) {
    if (!inks.shade || !(inks.lam[k] > .01) || L.sun < .002) return inks[k];
    return canyonFill(inks.shade[k], inks[k], low, high, A, B, C, D);
  }
  function canyonFill(dark, bright, low, high, A, B, C, D) {
    const [z0, span] = L.canyon;
    if (high <= z0) return dark;
    if (low >= z0 + span) return bright;
    if (!A) return mixInk(dark, bright, canyonMean(low, high));
    const za = Math.max(low, z0), zb = Math.min(high, z0 + span), fa = (za - low) / (high - low), fb = (zb - low) / (high - low);
    const fx = f => ((A[0] + B[0]) * (1 - f) + (D[0] + C[0]) * f) / 2, fy = f => ((A[1] + B[1]) * (1 - f) + (D[1] + C[1]) * f) / 2;
    const xa = fx(fa), ya = fy(fa), xb = fx(fb), yb = fy(fb);
    if (Math.hypot(xb - xa, yb - ya) < 3) return mixInk(dark, bright, canyonMean(low, high));
    const g = ctx.createLinearGradient(xa, ya, xb, yb);
    for (const t of [0, .25, .5, .75, 1]) g.addColorStop(t, mixInk(dark, bright, canyonSun(za + (zb - za) * t)));
    return g;
  }
  function statue(t) {
    pick = mark(t.name);
    box(t.u, t.v, t.bw, t.bh, 47, ['#9a967f', '#a7a38c', '#8a8670', '#7f7b66', '#b3af97'], blocks);
    box(t.u + 9, t.v + 9, 10, 10, 93, ['#4f9a84', '#5aa98f', '#468a76', '#3f7d6b', '#62b39a'], blocks, 1, 47);
    pick = null;
    const torch = at(t.u + 16, t.v + 12, 96); if (torch[2] > NEAR) { const [x, y] = scr(torch); ctx.globalAlpha = alpha * blocks; ctx.fillStyle = '#ffd56a'; ctx.beginPath(); ctx.arc(x, y, Math.max(1.5, 3 * F / torch[2]), 0, TAU); ctx.fill(); }
  }
  function tower(t) {
    // Lot culling already tested all six sides, including the rooftop furniture.
    const mid=at(t.u+t.bw/2,t.v+t.bh/2,t.top/2), radius=Math.hypot(t.bw,t.bh,t.tip || t.top)*.5;
    const scale=F/Math.max(NEAR,mid[2]), profile=profileFor(t), material=MATERIALS[t.style], portion=t.shape;
    const floorPx=3.6*F/Math.max(NEAR,mid[2]-radius), detail=ease((floorPx-5.5)/3.5);
    const tones=floorPx < 5.5 ? solidTones(t,36*scale) : wallTones(t,36*scale);
    const top=t.top*(1-(1-profile[0][0])*portion), boundary=mark(t.name || 'Midtown office tower');
    // The mesh has every lot whose nearest corner is beyond meshCut (building-field.js, the same test).
    const nearest=at(t.u,t.v,0)[2]+Math.min(0,gridU[2]*t.bw)+Math.min(0,gridV[2]*t.bh)+Math.min(0,gridZ[2]*Math.ceil(t.tip||t.top));
    if (meshDrawn && nearest>meshCut) {
      if (!t.name) {
        // Its outline for the names, as distantBox gives it.
        const tier=profile[0], height=t.top*tier[0];
        if (floorPx>.4) distantBox(t.u,t.v,t.bw,t.bh,0,height,tones,t.shade,boundary,false);
        return;
      }
      // The depth buffer painted the skyline. Preserve its selectable setbacks.
      let base=0;
      for (const [height,left,right,front,back] of profile) {
        const roof=height*t.top, points=[];
        for(const u of [t.u+left*t.bw,t.u+(1-right)*t.bw])
          for(const v of [t.v+front*t.bh,t.v+(1-back)*t.bh])
            for(const z of [base,roof])points.push(scr(at(u,v,z)));
        boundary(Math.min(...points.map(p=>p[0])), Math.min(...points.map(p=>p[1])),
          Math.max(...points.map(p=>p[0])), Math.max(...points.map(p=>p[1])));
        base=roof;
      }
      return;
    }
    if(!t.name && !meshDrawn && mid[2]-radius>NEAR && floorPx<5.5) {
      // All corners are in front of the camera, and even the closest floor is
      // below the window threshold. Project these exact solids directly.
      let left=t.u,front=t.v,width=t.bw,depth=t.bh,last=0;
      for(let i=0;i<(portion ? profile.length : 1);i++) {
        const tier=profile[i], height=t.top*(1-(1-tier[0])*portion);
        if(i) {left=t.u+tier[1]*t.bw*portion;front=t.v+tier[3]*t.bh*portion;width=t.bw*(1-(tier[1]+tier[2])*portion);depth=t.bh*(1-(tier[3]+tier[4])*portion);}
        distantBox(left,front,width,depth,last,height,tones,t.shade,i===0 ? boundary : null);last=height;
      }
      return;
    }
    pick=boundary;
    const main=box(t.u,t.v,t.bw,t.bh,top,tones,t.shade);
    pick=null;
    if (main && (detail>.005 || meshDrawn)) facade(t,main,top,material,detail);
    if (!portion) return;
    let last=top, site={u:t.u,v:t.v,w:t.bw,h:t.bh};
    for(let i=1;i<profile.length;i++) {
      const [height,left,right,front,back]=profile[i];
      const z=t.top*(1-(1-height)*portion);
      site={u:t.u+left*t.bw*portion,v:t.v+front*t.bh*portion,w:t.bw*(1-(left+right)*portion),h:t.bh*(1-(front+back)*portion)};
      pick=boundary; const tier=box(site.u,site.v,site.w,site.h,z,tones,t.shade,last);pick=null;
      if(tier && z-last>4) {
        const cp=at(site.u+site.w/2,site.v+site.h/2,(last+z)/2), sharpness=ease((4*F/Math.max(NEAR,cp[2])-1.2)/3)*t.shade, clarity=sharpness*detail;
        // With the mesh beyond, the lit windows stay to the handover (the mesh has them past it).
        if(clarity>.035 || (meshDrawn && sharpness>.035)) upperWindows(t,tier,site,last,z);
        if(clarity>.025) {
          // Upper storeys continue around the setbacks; this band stays attached to its floor.
          ctx.globalAlpha=alpha*clarity*.6;ctx.fillStyle=litInk(material.frame);
          for(let k=0;k<4;k++) if(tier.faces[k]) {
            const j=(k+1)%4, a=tier.base[k], b=tier.base[j], qa=tier.roof[k], qb=tier.roof[j];
            const along=(p,q,f)=>p.map((n,o)=>n+(q[o]-n)*f);
            ctx.beginPath();if(path([along(a,qa,.72),along(b,qb,.72),along(b,qb,.78),along(a,qa,.78)]))ctx.fill();
          }
        }
      }
      last=z;
    }
    const antenna=drawCrown(ctx,t,at,path,alpha*t.shade,ink=>litInk(ink));
    if(t.tip>antenna) {
      ctx.globalAlpha=alpha*t.shade;ctx.strokeStyle=litInk('#c6d2cb');ctx.lineWidth=Math.max(.4,2.2*F/Math.max(NEAR,mid[2]));
      ctx.beginPath();segment(at(t.u+t.bw/2,t.v+t.bh/2,antenna),at(t.u+t.bw/2,t.v+t.bh/2,t.tip));ctx.stroke();
    }
    if(t.name)return;
    const x=site.u+site.w*.50,y=site.v+site.h*.55,roofPoint=at(x,y,t.top);
    if(roofPoint[2]<NEAR)return;
    const [rx,ry]=scr(roofPoint), roofScale=F/roofPoint[2];
    const clear=ease((3.5*roofScale-.65)/2.5)*detail*t.shade*portion;
    if(clear<.012 || rx<-site.w*roofScale || rx>w+site.w*roofScale || ry<-site.h*roofScale || ry>h+site.h*roofScale)return;
    // A bulkhead and the occasional water tank break the flat silhouette of a low roof.
    if((t.style===1 || t.style===4) && t.s<.62 && t.top<115) {
      const r=Math.min(2.45,site.w*.14,site.h*.14), tank=at(x,y,t.top+4), hat=at(x,y,t.top+6.35);
      if(tank[2]>NEAR && hat[2]>NEAR) {
        const ring=(z,rad)=>Array.from({length:8},(_,i)=>at(x+rad*Math.cos(i*TAU/8),y+rad*Math.sin(i*TAU/8),z));
        const low=ring(t.top+1.4,r), high=ring(t.top+4.85,r);
        ctx.globalAlpha=alpha*clear;
        for(let i=0;i<8;i++) {const j=(i+1)%8, vx=Math.cos((i+.5)*TAU/8), vy=Math.sin((i+.5)*TAU/8);
          if(vx*(cu-x)+vy*(cv-y)<0)continue;
          ctx.fillStyle=litInk(i%3===0?'#78614a':'#695644');ctx.beginPath();if(path([low[i],low[j],high[j],high[i]]))ctx.fill();
          ctx.fillStyle=litInk('#444c48');ctx.beginPath();if(path([high[i],high[j],hat]))ctx.fill();
        }
        ctx.strokeStyle=litInk('#4f5550');ctx.lineWidth=Math.max(.45,.16*roofScale);ctx.beginPath();
        for(const side of [-1,1])segment(at(x+side*r*.65,y,t.top),at(x+side*r*.65,y,t.top+1.4));ctx.stroke();
      }
    }
    const equipment=roofEquipment(t,site);
    for(const unit of equipment) {
      const {u,v,w:width,h:depth,z}=unit, top=t.top+z;
      const r=box(u,v,width,depth,top,unit.tones,clear,t.top);
      if(!r || cam[2]<=top || unit.type!=='fan' || roofScale*.94<1.5)continue;
      ctx.globalAlpha=alpha*clear*ease((roofScale*.94-1.5)/3);ctx.fillStyle=litInk('#454e4e');
      for(const offset of [.26,.72]){
        const cy=v+depth*offset, cx=u+width/2, vent=[];
        for(let n=0;n<8;n++)vent.push(at(cx+.84*Math.cos(n*TAU/8),cy+.84*Math.sin(n*TAU/8),top+.014));
        ctx.beginPath();if(path(vent))ctx.fill();
      }
    }
    if(roofScale>1.3 && cam[2]>t.top) {
      // A coping runs along the actual parapet and stays on the roof as it recedes.
      const outline=[[site.u+.26,site.v+.26],[site.u+site.w-.26,site.v+.26],
        [site.u+site.w-.26,site.v+site.h-.26],[site.u+.26,site.v+site.h-.26]];
      ctx.globalAlpha=alpha*clear*ease((roofScale-1.3)/2)*.7;ctx.strokeStyle=litInk(material.frame);
      ctx.lineWidth=Math.min(2.6,Math.max(.45,roofScale*.19));ctx.beginPath();
      outline.forEach(([u,v],i)=>{const n=outline[(i+1)%4];segment(at(u,v,t.top+.09),at(n[0],n[1],t.top+.09));});ctx.stroke();
    }
  }
  function distantBox(u,v,bw,bh,low,top,tones,shade,bounds,paint=true) {
    const origin=at(u,v,low), height=top-low;
    if(paint)tones=lightInks(tones,Math.hypot(origin[0],origin[1],origin[2]));
    let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
    for(let i=0;i<8;i++) {
      const k=i&3, x=k===1 || k===2 ? bw : 0, y=k>=2 ? bh : 0, z=i>=4 ? height : 0;
      const mag=F/(origin[2]+gridU[2]*x+gridV[2]*y+gridZ[2]*z);
      const px=cx+(origin[0]+gridU[0]*x+gridV[0]*y+gridZ[0]*z)*mag, py=cy+(origin[1]+gridU[1]*x+gridV[1]*y+gridZ[1]*z)*mag;
      projectedX[i]=px;projectedY[i]=py;
      minX=Math.min(minX,px);maxX=Math.max(maxX,px);minY=Math.min(minY,py);maxY=Math.max(maxY,py);
    }
    if(maxX<0 || maxY<0 || minX>w || minY>h)return;
    if(!paint){if(bounds && maxX-minX>2 && maxY-minY>2)bounds(minX,minY,maxX,maxY);return;}
    const rise=Math.max(Math.abs(projectedX[4]-projectedX[0]),Math.abs(projectedY[4]-projectedY[0]),
      Math.abs(projectedX[6]-projectedX[2]),Math.abs(projectedY[6]-projectedY[2]));
    if(rise>.25) {
      ctx.globalAlpha=alpha*shade*ease((rise-.25)/1.05);
      const face=(k,a,b,c,d)=>wallSun(tones,k,low,top,[projectedX[a],projectedY[a]],[projectedX[b],projectedY[b]],[projectedX[c],projectedY[c]],[projectedX[d],projectedY[d]]);
      if(cv<v) paintFace(0,1,5,4,face(0,0,1,5,4)); else if(cv>v+bh) paintFace(2,3,7,6,face(2,2,3,7,6));
      if(cu>u+bw) paintFace(1,2,6,5,face(1,1,2,6,5)); else if(cu<u) paintFace(3,0,4,7,face(3,3,0,4,7));
    }
    if(cam[2]>top) {ctx.globalAlpha=alpha*shade;paintFace(4,5,6,7,tones[4]);}
    if(bounds && maxX-minX>2 && maxY-minY>2)bounds(minX,minY,maxX,maxY);
  }
  function paintFace(a,b,c,d,ink) {
    ctx.fillStyle=ink;ctx.beginPath();ctx.moveTo(projectedX[a],projectedY[a]);ctx.lineTo(projectedX[b],projectedY[b]);
    ctx.lineTo(projectedX[c],projectedY[c]);ctx.lineTo(projectedX[d],projectedY[d]);ctx.fill();
  }
  function upperWindows(t,tier,site,bottom,top) {
    const height=top-bottom;
    for(let k=0;k<4;k++) {
      if(!tier.faces[k]) continue;
      const j=(k+1)%4, a=tier.base[k], b=tier.base[j], c=tier.roof[k];
      const localFloor=3.6*F/Math.max(NEAR,Math.min(a[2],b[2],c[2],tier.roof[j][2]));
      if(localFloor<3 && !meshDrawn)continue;
      const finish=ease((localFloor-6)/11)*t.shape;
      const point=(s,z)=>[a[0]+(b[0]-a[0])*s+(c[0]-a[0])*z,a[1]+(b[1]-a[1])*s+(c[1]-a[1])*z,a[2]+(b[2]-a[2])*s+(c[2]-a[2])*z];
      const length=k%2 ? site.h : site.w;
      const [bayPhase,floorPhase]=wallPhase(t.key,k), offset=bayPhase*4, glow=windowGlow*lightsOn*lotLamp(t.key);
      const lift=(Math.floor(bottom/3.6)+floorPhase)*3.6;
      if(tier.front && finish<.995){
        const a=alpha*t.shade*(1-finish);
        wallWindows(ctx,w,h,(s,z)=>scr(point(s,z)),length,height,offset,lift,[['glass',a*glassW],['dim',a*windowGlow*darkW],['lamp',a*glow]],t.style);
      }
      // A high setback can cross the eye plane while several of its windows
      // still occupy the screen. Clip its panes instead of removing the wall.
      if(!tier.front && finish<.995) {
      const material=MATERIALS[t.style], panes=[new Path2D(),new Path2D(),new Path2D(),new Path2D(),new Path2D()], glazing=glassW>.003;
      for(let row=0;row<Math.floor(height/3.6);row++)for(let bay=0;bay<Math.floor(length/4);bay++) {
        const lamp=tileRow(row+Math.round(lift/3.6))[(bay+offset/4)%BAYS], kind=lampOf(lamp,t.style);
        if(lamp<.25 && !glazing)continue;
        const x=(bay+(1-material.pane[0])/2)*4/length,y=(row+(1-material.pane[1])/2)*3.6/height;
        const x1=x+4*material.pane[0]/length,y1=y+3.6*material.pane[1]/height;
        const pane=clip([point(x,y),point(x1,y),point(x1,y1),point(x,y1)]);
        const layer=panes[lamp<.25?4:kind<0?3:kind];
        for(let n=0;n<pane.length;n++){const [px,py]=scr(pane[n]);if(n)layer.lineTo(px,py);else layer.moveTo(px,py);}
      }
      // By day every pane is glass; at night the unlit ones are dark and the lit ones glow.
      const a=alpha*t.shade*(1-finish);
      if(glazing){ctx.globalAlpha=a*glassW;ctx.fillStyle=GLASS_DAY;panes.forEach(layer=>ctx.fill(layer));}
      panes.forEach((layer,i)=>{if(i===4 || (i===3&&darkW<.003))return;ctx.globalAlpha=a*(i===3?darkW:glow);ctx.fillStyle=i===3?material.dim:material.lamps[i];ctx.fill(layer);});
      }
      if(finish>.008) facadeArt.paintFacadeArt(ctx,[a,b,tier.roof[j],c],facadeArt.elevationArt(t,k,length,bottom,top),w,h,F,NEAR,alpha*t.shade*finish);
    }
  }
  function facade(t,b,top,material,detail) {
    const {base,roof,faces}=b;
    const storey=3.6*F/Math.max(NEAR,Math.min(...base.map(p=>p[2]),...roof.map(p=>p[2])));
    if(storey<3 && !meshDrawn)return;
    // The lit windows: as bright as the mesh has them where it takes the lot over (building-field.js).
    const lampGlow=windowGlow*lightsOn*lotLamp(t.key), lampFade=meshDrawn ? t.shade : ease((storey-3)/3)*t.shade*detail;
    // Where the mesh beyond has them at every size: every window of a lot the painter
    // draws is drawn as itself (no repeating tile, no 3-pixel cut), as strong as the mesh's.
    const everyWindow=meshDrawn;
    const fade=ease((storey-3)/3)*t.shade*detail, winFade=everyWindow ? t.shade : fade, paths=[new Path2D(),new Path2D(),new Path2D()], dim=new Path2D(), unlit=new Path2D(), signs=[], glazing=glassW>.003, walls=[];
    for (let k = 0; k < 4; k++) {
      if (!faces[k]) continue;
      const j = (k + 1) % 4, A = base[k], S = base[j], T = roof[k], Lw = k % 2 ? t.bh : t.bw, nb = Math.max(1, Math.floor(Lw / 4)), nf = Math.floor(top / 3.6);
      const q = (s, z) => [A[0] + (S[0] - A[0]) * s + (T[0] - A[0]) * z, A[1] + (S[1] - A[1]) * s + (T[1] - A[1]) * z, A[2] + (S[2] - A[2]) * s + (T[2] - A[2]) * z], p = (s, z) => scr(q(s, z));
      // A wall that passes behind the camera has each window cut at the near plane.
      const inFront = [A, S, T, roof[j]].every(c => c[2] > NEAR);
      const win = (path, s0, s1, z0, z1) => {
        let pts = [q(s0, z0), q(s1, z0), q(s1, z1), q(s0, z1)];
        if (!inFront) { if (pts.every(c => c[2] <= NEAR)) return; pts = clip(pts); if (pts.length < 3) return; }
        // These panes are filled. Canvas closes each subpath when filling the batch.
        pts.forEach((c, i) => { const [x, y] = scr(c); i ? path.lineTo(x, y) : path.moveTo(x, y); });
      };
      // How big a storey is at this wall's nearest corner decides how its windows are drawn.
      const close = 3.6 * F / Math.max(NEAR, Math.min(A[2], S[2], T[2], roof[j][2]));
      if (close < 16 && inFront && close * nb * nf / 3 >= 60 && !everyWindow) {
        const [bayPhase, floorPhase] = wallPhase(t.key, k), off = bayPhase * 4, lift = floorPhase * 3.6;
        const a = alpha * t.shade;
        wallWindows(ctx, w, h, p, Lw, top, off, lift, [['glass', a * glassW], ['dim', a * windowGlow * darkW], ['lamp', a * lampGlow]], t.style);
      } else if (close < 17 || !t.shape || top < 4.3) {
        // Every window drawn, lit or not exactly as the tile has it on this wall, so a wall looks
        // the same whichever way it is drawn as the view turns.
        const [off, lift] = wallPhase(t.key, k);
        const origin = windowPlanes(A), across = windowPlanes(S), up = windowPlanes(T);
        const planes = origin.map((base, i) => [base, across[i] - base, up[i] - base]);
        for (let f = 1; f < nf; f++) {
          const z0 = (f + (1-material.pane[1])/2)*3.6/top, z1 = (f + (1+material.pane[1])/2)*3.6/top;
          let low = 0, high = 1;
          // A floor can cross the near plane. Bound its visible bays in wall coordinates
          // before projecting any panes, even when a corner is behind the camera.
          for (const [base, ds, dz] of planes) {
            const bound = base + dz * (dz > 0 ? z1 : z0);
            if (ds > 0) low = Math.max(low, -bound / ds);
            else if (ds < 0) high = Math.min(high, -bound / ds);
            else if (bound < 0) high = -1;
            if (low >= high) break;
          }
          if (low >= high) continue;
          const lights = tileRow(f + lift);
          const end = Math.min(Math.floor(Lw / 4), Math.ceil(high * Lw / 4));
          for (let n = Math.floor(low * Lw / 4); n < end; n++) {
            const r = lights[(n + off) % BAYS], lamp = lampOf(r, t.style), s0=(n+(1-material.pane[0])/2)*4/Lw, s1=(n+(1+material.pane[0])/2)*4/Lw;
            if (lamp >= 0) win(paths[lamp], s0, s1, z0, z1); else if (r > .25) win(dim, s0, s1, z0, z1); else if (glazing) win(unlit, s0, s1, z0, z1);
          }
        }
      }
      const surface=(s0,s1,z0,z1)=>[q(s0,z0/top),q(s1,z0/top),q(s1,z1/top),q(s0,z1/top)];
      const offscreen=corners=>corners.every(c=>c[2]<NEAR) || corners.every(c=>F*c[0]<-cx*c[2]) || corners.every(c=>F*c[0]>cx*c[2]) ||
        corners.every(c=>F*c[1]<-cy*c[2]) || corners.every(c=>F*c[1]>cy*c[2]);
      const panel=(s0,s1,z0,z1,ink,strength,oval)=>{
        if(z0>=z1 || s0>=s1)return;
        const corners=surface(s0,s1,z0,z1);
        if(offscreen(corners))return;
        const inkPath=new Path2D();
        if (oval) {
          let points=Array.from({length:12},(_,i)=>q((s0+s1)/2+(s1-s0)/2*Math.cos(i*TAU/12),((z0+z1)/2+(z1-z0)/2*Math.sin(i*TAU/12))/top));
          if(!inFront)points=clip(points);
          points.map(scr).forEach(([x,y],i)=>i?inkPath.lineTo(x,y):inkPath.moveTo(x,y));
        } else win(inkPath,s0,s1,z0/top,z1/top);
        signs.push({inkPath,ink,strength});
      };
      panel.art=(s0,s1,z0,z1,art,strength)=>{
        const corners=surface(s0,s1,z0,z1);
        if(!offscreen(corners))signs.push({corners,art,strength});
      };
      panel.canopy=(s0,s1,wallZ,noseZ,depth,lip,roofInk,edgeInk,strength)=>{
        const dir=k%2?gridU:gridV, sign=k===0||k===3?-1:1;
        const out=(s,z)=>q(s,z/top).map((v,i)=>v+dir[i]*depth*sign);
        const a=q(s0,wallZ/top),b=q(s1,wallZ/top),c=out(s1,noseZ),d=out(s0,noseZ),e=out(s0,noseZ-lip),f=out(s1,noseZ-lip);
        for(const [corners,ink] of [[[a,b,c,d],roofInk],[[d,c,f,e],edgeInk],[[a,d,e],edgeInk],[[b,c,f],edgeInk]]){
          if(offscreen(corners))continue;
          signs.push({corners,ink,strength});
        }
      };
      facadeArt.dressFacade(t,k,Lw,top,close,time,panel);
      walls.push([k, [A, S, roof[j], T], ease((close-6)/11)*t.shape]);
    }
    // By day every pane is glass holding the sky; at night the unlit ones are dark and the lit ones glow.
    if(glazing){ctx.globalAlpha=alpha*winFade*glassW;ctx.fillStyle=GLASS_DAY;ctx.fill(unlit);ctx.fill(dim);paths.forEach(p=>ctx.fill(p));}
    if(darkW>.003){ctx.globalAlpha=alpha*winFade*.8*darkW;ctx.fillStyle=material.dim;ctx.fill(dim);}
    paths.forEach((path,i)=>{ctx.globalAlpha=alpha*lampFade*lampGlow;ctx.fillStyle=material.lamps[i];ctx.fill(path);});
    // The painted walls (facades.js): the night version, the day one over it as the Sun comes up;
    // then the daylight on each wall, from the Sun's direction; then the screens, which make their
    // own light and so stay as bright by day, only less so against the daylit street.
    const glowing=[];
    for(const patch of signs) {
      const opacity=alpha*fade*patch.strength;
      if(patch.art?.kind==='display'){glowing.push(patch);continue;}
      if(patch.art) {
        if(patch.art.kind==='wall'){
          if(glassW<.997) facadeArt.paintFacadeArt(ctx,patch.corners,patch.art,w,h,F,NEAR,opacity);
          if(glassW>.003) facadeArt.paintFacadeArt(ctx,patch.corners,{...patch.art,...dayArt(patch.art)},w,h,F,NEAR,opacity*(glassW<.997?glassW:1));
        } else facadeArt.paintFacadeArt(ctx,patch.corners,patch.art,w,h,F,NEAR,opacity);
      }
      else {
        ctx.globalAlpha=opacity;ctx.fillStyle=patch.ink;
        if(patch.inkPath)ctx.fill(patch.inkPath);
        else {ctx.beginPath();if(path(patch.corners))ctx.fill();}
      }
    }
    if(L.day>.003 && signs.length) {
      ctx.save();ctx.globalCompositeOperation='multiply';
      for(const [k,corners,upper] of walls) if(upper>.01){
        const inFront=corners.every(c=>c[2]>NEAR), [a,b,c,d]=inFront?corners.map(scr):[];
        ctx.globalAlpha=alpha*fade*upper*L.day;ctx.fillStyle=L.lams[k]>.01&&L.sun>.002?canyonFill(faceTint(k,true),faceTint(k),0,top,a,b,c,d):faceTint(k,true);
        ctx.beginPath();if(path(corners))ctx.fill();
      }
      ctx.restore();
    }
    for(const patch of glowing) facadeArt.paintFacadeArt(ctx,patch.corners,patch.art,w,h,F,NEAR,alpha*fade*patch.strength);
  }

  // A vehicle: its boxes, then the bands painted on its sides, then its rear lights.
  function car(t) {
    const T = VEHICLES[t.type], [L, Wd, H] = T.size, ink = T.ink || t.ink, along = t.along === 'v', d = t.dir;
    const opacity = traffic * t.opacity, pixelLength = L * F / Math.max(NEAR, t.depth);
    if (pixelLength < .45) return;
    if (pixelLength < 12) {
      const p = at(t.u, t.v, H*.65);
      if (p[2] <= NEAR) return;
      const [x,y] = scr(p);
      if (x < -12 || x > w+12 || y < -12 || y > h+12) return;
      const q = at(t.u + (along ? 0 : d*L*.4), t.v + (along ? d*L*.4 : 0), H*.65);
      if (q[2] <= NEAR) return;
      const [ex,ey] = scr(q);
      ctx.save(); ctx.globalAlpha = alpha * opacity * ease((pixelLength-.45)/1.15);
      ctx.lineWidth = Math.max(.8, Wd*F/p[2]); ctx.lineCap='round'; ctx.strokeStyle=litInk(T.ink || ink, t.sunlit);
      ctx.beginPath(); ctx.moveTo(2*x-ex,2*y-ey); ctx.lineTo(ex,ey); ctx.stroke();
      // Its lamps: the brake lights when it waits, the headlights after dark (dim running lights by day).
      ctx.fillStyle=t.stopped?'#ed6554':'#edcf91'; ctx.globalAlpha = alpha * opacity * ease((pixelLength-.45)/1.15) * (t.stopped ? 1 : .2 + .8 * lightsOn); ctx.fillRect(t.stopped?2*x-ex:ex,t.stopped?2*y-ey:ey,.9,.9);
      ctx.restore(); return;
    }
    const rear = (along ? t.v : t.u) - d * L / 2;
    const span = (x0, x1, inset) => { const a = rear + d * x0 * L, b = rear + d * x1 * L, lo = Math.min(a, b), len = Math.abs(b - a), c = (along ? t.u : t.v) - Wd / 2 + inset * Wd, wd = Wd * (1 - 2 * inset); return along ? [c, lo, wd, len] : [lo, c, len, wd]; };
    const tone = k => k === 'body' ? ink : k === 'cab' ? (T.cab || ink) : INKS[k];
    pick = mark(T.name.split(' · ')[0]);
    let main = null;
    for (const [x0, x1, inset, z0, z1, side, top] of T.parts) {
      const [u, v, bw, bh] = span(x0, x1, inset), inks = solid(tone(side)); inks[4] = solid(tone(top))[4];
      const b = box(u, v, bw, bh, z1 * H, inks, opacity, z0 * H); if (!main && b) main = b;
    }
    // (Each quad is cut where it passes behind the lens, so a car whose body crosses the near plane keeps its glass and lights.)
    if (T.bands && main) for (const [x0, x1, z0, z1, k] of T.bands) {
      const [u, v, bw, bh] = span(x0, x1, -.004), c = [[u, v], [u + bw, v], [u + bw, v + bh], [u, v + bh]], faces = [cv < v, cu > u + bw, cv > v + bh, cu < u];
      ctx.globalAlpha = alpha * opacity; ctx.fillStyle = litInk(tone(k), t.sunlit);
      for (let f = 0; f < 4; f++) if (faces[f]) { const g = (f + 1) % 4, q = [at(...c[f], z0 * H), at(...c[g], z0 * H), at(...c[g], z1 * H), at(...c[f], z1 * H)]; ctx.beginPath(); if (path(q)) ctx.fill(); }
    }
    pick = null;
    // Rear lights, bright when waiting at the light.
    const [u, v, bw, bh] = span(0, 1, 0), corners = [[u, v], [u + bw, v], [u + bw, v + bh], [u, v + bh]], back = along ? (d > 0 ? 0 : 2) : (d > 0 ? 3 : 1), faces = [cv < v, cu > u + bw, cv > v + bh, cu < u];
    if (faces[back] && main) {
      const A = corners[back], B = corners[(back + 1) % 4], r = Math.max(.8, .12 * F / Math.max(NEAR, main.base[back][2]));
      // Tail lights on after dark (by day the lens's own red), brake lights whenever it waits.
      ctx.fillStyle = t.stopped ? '#ff3b30' : mixInk(litInk('#7a2622', t.sunlit), '#a8302a', lightsOn);
      for (const s of [.12, .88]) { const p = at(A[0] + (B[0] - A[0]) * s, A[1] + (B[1] - A[1]) * s, H * .3); if (p[2] < NEAR) continue; const [x, y] = scr(p); ctx.globalAlpha = alpha * opacity; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); if (t.stopped) { ctx.globalAlpha = alpha * opacity * (.1 + .15 * lightsOn); ctx.beginPath(); ctx.arc(x, y, r * 4, 0, TAU); ctx.fill(); } }
    }
    // Out of the picture once the street behind the hand is blurred (below about 65 cm).
    if (t.label) label(at(t.u, t.v, H * 1.05), t.label, ease(Math.log(L * 9 / W) / Math.log(2.2)) * opacity * (1 - below(W, .7, 1.3)));
  }

  // Street furniture: boxes for the solid things, round poles and lit globes for the rest.
  function pole(u, v, z0, z1, r, ink, a = 1) {
    const p = at(u, v, z0), q = at(u, v, z1); if (p[2] < NEAR && q[2] < NEAR) return null;
    const k = F / Math.max(NEAR, Math.min(p[2], q[2]));
    ctx.globalAlpha = alpha * near * a; ctx.strokeStyle = litInk(ink, boxSun); ctx.lineWidth = Math.max(.6, 2 * r * k); ctx.lineCap = 'round'; ctx.beginPath(); segment(p, q); ctx.stroke();
    return p[2] > NEAR && q[2] > NEAR ? [scr(p), scr(q)] : null;
  }
  function ball(u, v, z, r, ink, a = 1, flat = 1) {
    const p = at(u, v, z); if (p[2] < NEAR) return null;
    const [x, y] = scr(p), R = r * F / p[2]; if (R < .5 || x < -R || x > w + R || y < -R || y > h + R) return null;
    ink = litInk(ink, boxSun);
    const g = ctx.createRadialGradient(x - R * .35, y - R * .35, R * .05, x, y, R); g.addColorStop(0, mixInk(ink, '#ffffff', .25)); g.addColorStop(.6, ink); g.addColorStop(1, mixInk(ink, '#000000', .45));
    ctx.globalAlpha = alpha * near * a; ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, R, R * flat, 0, 0, TAU); ctx.fill();
    return [x, y, R];
  }
  // A lamp: its glass, and its glow, which shows against the dark (glow: how much it has now).
  function lit(u, v, z, r, ink, a = 1, glow = 1) {
    const p = at(u, v, z); if (p[2] < NEAR) return;
    const [x, y] = scr(p), R = Math.max(1, r * F / p[2]);
    ctx.globalAlpha = alpha * near * a; ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill();
    if (glow < .01) return;
    ctx.globalAlpha = alpha * near * a * glow;
    const g = ctx.createRadialGradient(x, y, 0, x, y, R * 5); g.addColorStop(0, ink + '70'); g.addColorStop(1, ink + '00'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R * 5, 0, TAU); ctx.fill();
  }
  function furniture(t) {
    const { what, u, v } = t, base = at(u, v, 0); if (base[2] < NEAR * 2) return;
    const k = F / base[2]; if (k < 1.2) return;
    pick = mark(FURNITURE_NAMES[what]);
    const s = u > 0 ? 1 : -1;                                                     // the side of the avenue; toward the road is -s
    if (what === 'lamp') { pole(u, v, 0, 8.6, .09, '#3a4842'); pole(u, v, 8.5, 8.5, .05, '#3a4842'); const p = at(u, v, 8.6), q = at(u - s * 1.6, v, 8.55); ctx.lineWidth = Math.max(.6, .1 * k); ctx.beginPath(); segment(p, q); ctx.stroke(); lit(u - s * 1.6, v, 8.4, .18, mixInk(litInk('#b9b8ae', boxSun), '#ffd59a', lightsOn), .95, lightsOn); }
    else if (what === 'tree') { const h = 5 + t.k * .28, cr = 1.6 + t.k * .08; pole(u, v, 0, h * .45, .03 + t.k * .004, '#3b2e22'); for (const [du, dv, dz, f] of [[0, 0, .72, 1], [.6, .3, .62, .7], [-.5, .4, .66, .72], [.2, -.6, .82, .62]]) ball(u + du * cr * .6, v + dv * cr * .6, h * dz, cr * f, '#2f5f3a', .92); }
    else if (what === 'hydrant') { box(u - .11, v - .11, .22, .22, .62, solid('#b8362c'), near); ball(u, v, .66, .13, '#c94236'); pole(u - .2, v, .48, .48, .05, '#b8362c'); }
    else if (what === 'kiosk') { box(u - .15, v - .43, .3, .86, 2.9, solid('#1c2622'), near); const p = at(u - s * .16, v, 1.65); if (p[2] > NEAR) { const S1 = scr(at(u - s * .16, v - .36, .95)), S2 = scr(at(u - s * .16, v + .36, 2.35)); ctx.globalAlpha = alpha * near * .9; ctx.fillStyle = mixInk('#5aa6d0', '#7fd0ff', lightsOn); ctx.fillRect(Math.min(S1[0], S2[0]), Math.min(S1[1], S2[1]), Math.abs(S2[0] - S1[0]) + 1, Math.abs(S2[1] - S1[1])); } }
    else if (what === 'bench') { box(u - .24, v - .9, .48, 1.8, .47, METAL, near); box(u + s * .2, v - .9, .06, 1.8, .86, METAL, near); }
    else if (what === 'signal') {
      pole(u, v, 0, 3.4, .07, '#3a4842'); box(u - .17, v - .17, .34, .34, 4.3, solid('#2c2b20'), near, 3.3);
      const red = signalPhase(time) < 40, face = v > 0 ? -1 : 1;                       // the avenue waits; the cross street goes
      for (const [z, ink, on] of [[4.05, '#ff3b30', red], [3.8, '#ffcc33', false], [3.55, '#3dff8a', !red]]) lit(u, v + face * .18, z, .08, on ? ink : '#2a2a22', on ? 1 : .8, on ? .35 + .65 * lightsOn : 0);
    }
    else if (what === 'newsstand') { box(u - .72, v - 1.7, 1.44, 3.4, 2.45, solid('#2e5a44'), near); box(u - .9, v - 1.85, 1.8, 3.7, 2.58, METAL, near, 2.45); }
    else if (what === 'cart') { box(u - .45, v - .8, .9, 1.6, .95, solid('#c8ccc6'), near, .25); pole(u, v, .95, 2.2, .03, '#555'); ball(u, v, 2.25, 1.1, (Math.floor(time) % 2 ? '#e8b31d' : '#d9472f'), .95, .38); ball(u - .3, v + .7, .25, .25, '#1a1a1a'); }
    else if (what === 'shelter') { for (const [du, dv] of [[-.7, -2.6], [.7, -2.6], [-.7, 2.6], [.7, 2.6]]) pole(u + du, v + dv, 0, 2.55, .04, '#3a4842'); box(u - .82, v - 2.7, 1.64, 5.4, 2.68, METAL, near, 2.55); box(u + s * .7, v - 2.6, .04, 5.2, 2.4, solid('#6f9fb0', .4).map(c => c), near * .45, .15); }
    else if (what === 'subway') { for (const dv of [-3, -1.5, 0, 1.5, 3]) for (const du of [-.85, .85]) pole(u + du, v + dv, 0, 1.05, .025, '#2e5a44'); for (const du of [-.85, .85]) pole(u + du, v, 1.05, 1.05, .03, '#2e5a44'); for (const du of [-.95, .95]) { pole(u + du, v - 3.1, 0, 2.15, .04, '#2e5a44'); lit(u + du, v - 3.1, 2.3, .17, '#5dfc9b', 1, .3 + .7 * lightsOn); } }
    else if (what === 'bikes') { box(u - 9, v - .22, 18, .44, .05, METAL, near); box(u - 9.3, v - .25, .25, .5, 1.9, solid('#2a7ac0'), near); for (let n = 0; n < 22; n++) { const du = -8.4 + n * .78; pole(u + du, v, .05, .8, .05, '#55605a'); if (hash(n, 4) < .6) { ball(u + du, v + .35, .33, .33, '#1a1d1c', .9); ball(u + du, v + 1.45, .33, .33, '#1a1d1c', .9); pole(u + du, v + .45, .4, 1.0, .03, '#2a7ac0'); pole(u + du, v + 1.2, .4, .95, .03, '#2a7ac0'); } } }
    pick = null;
    // A box round it on screen, for pressing it.
    const foot = scr(base), head = scr(at(u, v, what === 'lamp' ? 8.6 : what === 'tree' ? 9 : what === 'signal' ? 4.3 : 2.4)), r = Math.max(6, 1.2 * k);
    objects.push([Math.min(foot[0], head[0]) - r, Math.min(foot[1], head[1]) - r, Math.max(foot[0], head[0]) + r, Math.max(foot[1], head[1]) + r, FURNITURE_NAMES[what]]);
  }

  function person(t) {
    if (SD && SD.person(ctx, t)) return;
    const feet = at(t.u, t.v, 0); if (feet[2] < NEAR * 2) return;
    const k = F / feet[2]; if (k * 1.7 < 1.2) return;
    const P = z => scr(at(t.u, t.v, z)), [fx, fy] = P(0), [hx, hy] = P(.9), [sx, sy] = P(1.45), [nx, ny] = P(1.62);
    if (fx < -20 || fx > w + 20 || ny > h + 20 || fy < -20) return;
    const step = t.walking ? Math.sin(time * 6 + t.phase) * .16 * k : 0;
    ctx.globalAlpha = alpha * detail * (t.opacity ?? 1); ctx.lineCap = 'round';
    const tone = ink => litInk(ink, t.sunlit ?? 1);
    ctx.strokeStyle = tone('#1d1f24'); ctx.lineWidth = Math.max(.8, .14 * k); ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(fx - step, fy); ctx.moveTo(hx, hy); ctx.lineTo(fx + step, fy); ctx.stroke();
    ctx.strokeStyle = tone(t.coat); ctx.lineWidth = Math.max(1, .42 * k); ctx.beginPath(); ctx.moveTo(hx, hy - .05 * k); ctx.lineTo(sx, sy); ctx.stroke();
    ctx.fillStyle = tone('#c99c7a'); ctx.beginPath(); ctx.arc(nx, ny, Math.max(.6, .11 * k), 0, TAU); ctx.fill();
    if (k * 1.7 > 30) { ctx.fillStyle = tone('#2a2118'); ctx.beginPath(); ctx.arc(nx, ny - .03 * k, .1 * k, Math.PI, TAU); ctx.fill(); }
    objects.push([Math.min(fx, nx) - .2 * k, ny - .15 * k, Math.max(fx, nx) + .2 * k, fy, 'Pedestrian']);
  }

  // Names.
  const names = below(W, 1.2e5, 2.2e5) * (1 - below(W, 9e3, 1.8e4));
  if (names > .01) {
    ctx.save(); ctx.font = '10px ui-monospace, Consolas, monospace'; ctx.textAlign = 'center'; ctx.fillStyle = '#d9efd7'; if ('letterSpacing' in ctx) ctx.letterSpacing = '1.4px';
    BOROUGHS.forEach((b, i) => { const p = view(CENTRES[i][0], CENTRES[i][1], 0); if (p[2] > NEAR) { ctx.globalAlpha = alpha * names * .9; put(ctx, b.name.toUpperCase(), ...scr(p), 'center'); } });
    ctx.restore();
  }
  // Places, counties and landmarks.
  const band = (from, to) => (1 - below(W, from / 1.6, from)) * below(W, to, to * 1.6);
  if (region > .01) {
    ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const ink = { state: '#e6f1e2', land: '#cfe6c9', water: '#8fb8e6', city: '#d9efd7' };
    for (const [text, lat, lon, from, to, kind] of PLACES) {
      const a = band(from, to) * region; if (a < .02) continue;
      const p = view(...fromLonLat(lat, lon), 0); if (p[2] < NEAR) continue;
      const [x, y] = scr(p); if (x < -80 || x > w + 80 || y < -20 || y > h + 20) continue;
      ctx.globalAlpha = alpha * a * (kind === 'state' ? .9 : .8); ctx.fillStyle = ink[kind];
      ctx.font = kind === 'state' ? '600 11px ui-monospace, Consolas, monospace' : kind === 'water' ? 'italic 11px Georgia, serif' : '10px ui-monospace, Consolas, monospace';
      if ('letterSpacing' in ctx) ctx.letterSpacing = kind === 'state' ? '3px' : kind === 'water' ? '.5px' : '1.2px';
      if (kind === 'city') { ctx.textAlign = 'left'; if (put(ctx, text.toUpperCase(), x + 7, y, 'left', 9, [-7, 2.2]) && !redInk.put) { ctx.beginPath(); ctx.arc(x, y, 2.2, 0, TAU); ctx.fill(); } ctx.textAlign = 'center'; }
      else put(ctx, kind === 'water' ? text : text.toUpperCase(), x, y, 'center');
    }
    // The counties Brandon works in, named outside New York City (whose boroughs are named already).
    const names = band(3e4, 5e5) * region;
    if (names > .02) {
      ctx.font = '600 9px ui-monospace, Consolas, monospace'; if ('letterSpacing' in ctx) ctx.letterSpacing = '1.6px'; ctx.fillStyle = '#e8ffc0';
      for (const c of COUNTIES) { if (!c.work || ['Kings County', 'Queens County', 'Bronx County', 'Richmond County', 'New York County'].includes(c.name)) continue; const p = view(c.centre[0], c.centre[1], 0); if (p[2] < NEAR) continue; ctx.globalAlpha = alpha * names * .9; put(ctx, c.name.replace(' County', '').toUpperCase(), ...scr(p), 'center'); }
    }
    ctx.restore();
    // The key.
    const key = region * ease((W - 2e4) / 2e4);
    if (key > .02 && !quiet) { ctx.save(); ctx.globalAlpha = alpha * key; ctx.fillStyle = '#c4fa7940'; ctx.strokeStyle = '#c4fa79'; ctx.fillRect(16, h - 48, 12, 12); ctx.strokeRect(16.5, h - 47.5, 11, 11); ctx.font = '10px ui-monospace, Consolas, monospace'; if ('letterSpacing' in ctx) ctx.letterSpacing = '1.2px'; ctx.fillStyle = '#e8ffc0'; ctx.textBaseline = 'middle'; ctx.fillText('COUNTIES I WORK IN', 36, h - 42); ctx.restore(); }
  }
  const districts = band(4500,31000) * mapInk;
  if (districts > .03 && Math.hypot(Te,Tn) > 7000) for (const {name,point} of DISTRICT_LABELS) {
    const p = view(...point,0);
    if (p[2] <= NEAR) continue;
    const [x,y] = scr(p);
    const inside = ease(Math.min(x - 4, w - 4 - x, y - 4, h - 4 - y) / 16);     // the dot fades in over the frame's last 16 pixels (it used to appear whole at the edge)
    if (inside < .02) continue;
    ctx.save(); ctx.globalAlpha = alpha*districts*inside; ctx.fillStyle = '#f4dea5';
    ctx.beginPath(); ctx.arc(x,y,2,0,TAU); ctx.fill(); ctx.restore();
    objects.push([x-9,y-9,x+9,y+9,name]); label(p,name,districts);
  }
  for (const L of LANDMARKS) {
    const a = band(L.from, L.to); if (a < .02) continue;
    const top = view(L.e, L.n, (L.tall || 0) * below(W, 4e3, 9e3));   // the dot comes down from the roof to the ground over a stretch of zoom (it used to jump at 6 km)
    if (top[2] < NEAR) continue;
    const [x, y] = scr(top); if (x < -40 || x > w + 40 || y < -40 || y > h + 40) continue;
    ctx.save(); ctx.globalAlpha = alpha * a; ctx.strokeStyle = '#c4fa79'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(x, y, 3.2, 0, TAU); ctx.stroke(); ctx.restore();
    objects.push([x - 9, y - 9, x + 9, y + 9, L.name]);
    labels.push([x, y, L.name, a]);
  }
  if (ship > .01) {
    // Her masts and their stays, and her name.
    ctx.save(); ctx.globalAlpha = alpha * ship * .9; ctx.strokeStyle = '#c9b48a'; ctx.lineWidth = 1; ctx.beginPath();
    for (const [m, z0, z1] of SHIP.masts) { segment(at(0, SHIP.v0 + m, z0), at(0, SHIP.v0 + m, z1)); }
    segment(at(0, SHIP.v0 + 36, 62), at(0, SHIP.v0 + 228, 60)); segment(at(0, SHIP.v0 + 36, 62), at(0, SHIP.v0 + 2, 22.6));
    ctx.stroke(); ctx.restore();
    label(at(0, SHIP.v0 + 60, 34), w < 600 ? 'Titanic · 269 m long, for scale' : 'Titanic · 269 m long, set down on Seventh Avenue for scale', ship);
  }
  label(at(0, 0, 0), 'Times Square', below(W, 2600, 5200) * (1 - below(W, 140, 300)));
  label(at(140, 3160, 0), 'Central Park · 4 km long', below(W, 3.2e4, 6e4) * (1 - below(W, 2600, 5200)));
  const dot = (1 - below(W, 2e5, 4e5)) * below(W, 6e6, 1.2e7);
  if (dot > .01) { const [x, y] = scr(at(0, 0, 0)); ctx.globalAlpha = alpha * dot; ctx.fillStyle = '#c4fa79'; ctx.beginPath(); ctx.arc(x, y, 2.4, 0, TAU); ctx.fill(); label(at(0, 0, 0), 'New York City', dot); }
  ctx.restore();
  if (!quiet) for (const l of labels) tag(ctx, l[0], l[1], l[2], l[3] * alpha, w);
  // What is under a point of the frame: a drawn object, else the county or state on the ground.
  found.pick = (x, y) => {
    for (let i = objects.length - 1; i >= 0; i--) { const o = objects[i]; if (x >= o[0] && x <= o[2] && y >= o[1] && y <= o[3]) return o[4]; }
    if (fall(x, y) <= 0) return null;
    const [e, n] = hit(x, y);
    if(W>=1200 && W<=8e3 && fall(x,y)>.0001){
      // A distant roof may be batched into the regional mesh. Intersect its
      // actual lot on request, so its note remains reachable either side of
      // that rendering transition without allocating a hit box for every roof.
      const [groundU,groundV]=uv(e,n), rayU=groundU-cu, rayV=groundV-cv;
      const roofT=Math.max(0,1-253/cam[2]), roofU=cu+rayU*roofT, roofV=cv+rayV*roofT;
      const loU=Math.max(-12,Math.floor(Math.min(groundU,roofU)/AVENUE)), hiU=Math.min(11,Math.floor(Math.max(groundU,roofU)/AVENUE));
      const loV=Math.max(-150,Math.floor(Math.min(groundV,roofV)/STREET)), hiV=Math.min(149,Math.floor(Math.max(groundV,roofV)/STREET));
      let nearest=Infinity;
      for(let i=loU;i<=hiU;i++)for(let j=loV;j<=hiV;j++) {
        const block=blockPlans.get(i*1000+j);
        if(!block)continue;
        for(const t of block.plots){
          const frac=1-t.top/cam[2];if(frac<=0 || frac>=nearest)continue;
          const u=cu+rayU*frac,v=cv+rayV*frac,roof=profileFor(t).at(-1);
          if(u>=t.u+t.bw*roof[1] && u<=t.u+t.bw*(1-roof[2]) && v>=t.v+t.bh*roof[3] && v<=t.v+t.bh*(1-roof[4]))nearest=frac;
        }
      }
      if(Number.isFinite(nearest))return 'Midtown office tower';
    }
    if (W > 8e3) { for (const c of COUNTIES) if (within(c.rings, e, n)) return c.name + ', ' + c.state; for (const st of STATES) if (within(st.rings, e, n)) return st.name; }
    return null;
  };
  return found;
}
