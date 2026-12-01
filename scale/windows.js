// The city's lit windows at night, shared by the detailed painter (city.js), the painted walls
// (facades.js) and the distant blocks on the GPU (building-field.js), so a wall shows the same
// windows lit, in the same places and as bright, whichever of them draws it.
//
// Measured: none of it is a count of real windows. What it follows: a Midtown office tower at
// midnight keeps roughly a third to a half of its floors' lights on (cleaners, security, night
// shifts, lights left on), and the apartment blocks more, so the masonry lots (brick, limestone,
// lofts, concrete) are lit at about 55 in 100 windows and the glass and steel offices at about 40.
// Most lamps are warm (fluorescent and LED behind blinds), a few cooler (screens, daylight LED).
const hash = (a, b, c = 0) => { const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return v - Math.floor(v); };

/** The tile of windows: BAYS across (4 m each) and ROWS up (3.6 m each), repeating. */
export const BAYS = 8, ROWS = 16;
/** Each window's draw (0..1): lit above the material's cut, its lamp's color by how high. */
export const windowLight = Array.from({ length: ROWS }, (_, floor) =>
  Array.from({ length: BAYS }, (_, bay) => hash(bay, floor, 7)));
// Office glass and steel (curtain wall, steel office) against the masonry blocks (architecture.js
// MATERIALS order): a window is lit when its draw is above this.
const OFFICE_CUT = .6, HOME_CUT = .45;
export const LIT_CUT = [OFFICE_CUT, HOME_CUT, HOME_CUT, OFFICE_CUT, HOME_CUT, HOME_CUT];
/** Which of the material's three lamps (architecture.js MATERIALS lamps) a lit window has; -1 if it is dark. */
export const lampOf = (r, style) => r > .96 ? 2 : r > .86 ? 1 : r > LIT_CUT[style] ? 0 : -1;
/** The row of the tile for floor f of a wall raised by lift floors (the painter's tile is drawn top down). */
export const tileRow = n => windowLight[ROWS - 1 - ((n % ROWS) + ROWS) % ROWS];

/** Where a lot's wall k starts in the tile: bays across and floors up. */
export const wallPhase = (key, k) => [Math.floor(hash(key, k, 5) * BAYS), Math.floor(hash(k, key, 6) * ROWS)];
/** How bright a lot's lit windows are against the others, as one of eight steps (lotLamp). */
export const lampStep = key => Math.floor(hash(key, 3, 9) * 8);
/** How bright a lot's lit windows are against the others (0.5 to 1): blinds, tinted glass and
 * dimmer lamps make some buildings much darker than the next. */
export const lotLamp = key => .5 + .5 * lampStep(key) / 7;

/**
 * The tile for the GPU: one texel a window, BAYS by ROWS, rows bottom up (texel row n is the floor
 * whose index in the tile is n). Channels: the coolest lamp, the middle one, the warm one in an
 * office, and the warm ones only a home has. Averaged by the GPU's mipmaps, it gives the share of
 * each lamp over any patch of wall, so a window smaller than a pixel still adds its light.
 */
export function windowTexels() {
  const out = new Uint8Array(BAYS * ROWS * 4);
  for (let n = 0; n < ROWS; n++) for (let bay = 0; bay < BAYS; bay++) {
    const r = tileRow(n)[bay], o = 4 * (n * BAYS + bay);
    out[o] = r > .96 ? 255 : 0;
    out[o + 1] = r > .86 && r <= .96 ? 255 : 0;
    out[o + 2] = r > OFFICE_CUT && r <= .86 ? 255 : 0;
    out[o + 3] = r > HOME_CUT && r <= OFFICE_CUT ? 255 : 0;
  }
  return out;
}
