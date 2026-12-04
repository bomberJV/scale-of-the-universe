// Where the Sun is for the present moment, shared by the globe (earth.js), the regional chart and
// the city (night-lights.js) and the pull back's Earth (app.js). The Sun's place is the Astronomical
// Almanac's low-precision formula, the one NOAA's solar calculator uses: good to about 0.01° from
// 1950 to 2050. The Earth's turn is Greenwich mean sidereal time (IAU 1982, as the Almanac gives
// it). Precession since J2000 (about 0.36° by 2026) and nutation are left out of the turn into the
// galaxy's axes; that is far below what any frame can show.
const RAD = Math.PI / 180;

// Debug only, never set for visitors: `?time=2026-12-01T05:00:00Z` on the page's address, or
// globalThis.SCALE_TIME (a date string or milliseconds) set from the console or a test, holds the
// clock at that moment. home/journey.js reads the same address parameter for the planets.
const fixed = (() => {
  try { const t = new URLSearchParams(globalThis.location?.search || '').get('time'); const ms = t && Date.parse(t); return Number.isFinite(ms) ? ms : null; }
  catch { return null; }
})();
export function now() {
  const o = globalThis.SCALE_TIME;
  if (o != null) { const ms = typeof o === 'number' ? o : Date.parse(o); if (Number.isFinite(ms)) return ms; }
  return fixed ?? Date.now();
}

/** The Sun at a moment (ms since 1970): right ascension and declination (radians, of date),
 * Greenwich mean sidereal time (radians) and the subsolar point (degrees). */
export function sunPlace(ms = now()) {
  const n = ms / 864e5 + 2440587.5 - 2451545;                 // days from J2000.0
  const L = 280.460 + .9856474 * n, g = (357.528 + .9856003 * n) * RAD;
  const lambda = (L + 1.915 * Math.sin(g) + .020 * Math.sin(2 * g)) * RAD, eps = (23.439 - 4e-7 * n) * RAD;
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda)), dec = Math.asin(Math.sin(eps) * Math.sin(lambda));
  const gmst = (((280.46061837 + 360.98564736629 * n) % 360 + 360) % 360) * RAD;
  const lon = (((ra - gmst) / RAD) % 360 + 540) % 360 - 180;
  return { ra, dec, gmst, lat: dec / RAD, lon };
}

/** A place on the Earth (degrees) as a unit vector: x toward 0° 0°, y toward 90° E, z north. */
export const earthVector = (lat, lon) => { const p = lat * RAD, l = lon * RAD; return [Math.cos(p) * Math.cos(l), Math.cos(p) * Math.sin(l), Math.sin(p)]; };

// Each frame asks for the Sun; it is worked out again when the second changes.
let cache = { ms: NaN };
/** The direction of the Sun from the Earth's center, in the Earth's own axes (as earthVector). */
export function sunDirection(ms = now()) {
  const s = Math.floor(ms / 1000);
  if (cache.ms !== s) { const p = sunPlace(ms); cache = { ms: s, place: p, v: earthVector(p.lat, p.lon) }; }
  return cache.v;
}

// J2000 equatorial to galactic (Hipparcos and Tycho Catalogues, vol. 1, eq. 1.5.11), as journey.js has it.
const TO_GALACTIC = [[-.0548755604, -.8734370902, -.4838350155], [.4941094279, -.4448296300, .7469822445], [-.8676661490, -.1980763734, .4559837762]];
/** The Earth's own axes in the galaxy's (journey.js): rows are galactic x, y, z. */
export function earthInGalaxy(ms = now()) {
  const { gmst } = sunPlace(ms), c = Math.cos(gmst), s = Math.sin(gmst);
  const turn = [[c, -s, 0], [s, c, 0], [0, 0, 1]];               // Earth's axes to equatorial
  return TO_GALACTIC.map(row => [0, 1, 2].map(j => row[0] * turn[0][j] + row[1] * turn[1][j] + row[2] * turn[2][j]));
}
