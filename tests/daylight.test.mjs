import test from 'node:test';
import assert from 'node:assert/strict';
import { daylight, sunOverSquare, canyonSun } from '../scale/daylight.js';
import { lightsShow, darkness } from '../scale/night-lights.js';
import { cityActivity } from '../scale/city-activity.js';

const at = iso => Date.parse(iso);

test('noon on 1 December is daylight over Times Square, midnight is night', () => {
  const noon = daylight(at('2026-12-01T17:00:00Z'));
  // NOAA's calculator: about 27.3 degrees at local noon, the Sun just west of due south.
  assert.ok(Math.abs(noon.elevation - 27.3) < .3, noon.elevation);
  assert.ok(noon.azimuth > 175 && noon.azimuth < 190, noon.azimuth);
  assert.equal(noon.day, 1); assert.equal(noon.lights, 0); assert.ok(noon.sun > .95);
  const night = daylight(at('2026-12-01T05:00:00Z'));
  assert.equal(night.day, 0); assert.equal(night.lights, 1); assert.equal(night.sun, 0);
});

test('the Sun sets over Times Square at about 4:29 pm on 1 December', () => {
  // Sunset is the upper limb at -0.833 degrees (refraction and the Sun's radius).
  assert.ok(sunOverSquare(at('2026-12-01T21:27:00Z')).elevation > -.833);
  assert.ok(sunOverSquare(at('2026-12-01T21:32:00Z')).elevation < -.833);
});

test('the city and the lights seen from orbit share one twilight curve', () => {
  for (let m = 0; m < 90; m += 7) {
    const L = daylight(at('2026-12-01T21:00:00Z') + m * 60000), s = Math.sin(L.elevation * Math.PI / 180);
    assert.ok(Math.abs(L.lights - lightsShow(s)) < 1e-12);
    assert.ok(Math.abs(L.day - (1 - darkness(s))) < 1e-12);
  }
});

test('dusk changes the light a little each minute, never in a jump', () => {
  let last = null;
  for (let m = 0; m <= 120; m++) {
    const L = daylight(at('2026-12-01T21:00:00Z') + m * 60000), now = [L.day, L.lights, ...L.direct, ...L.face.flat(), ...L.sky.flat()];
    if (last) now.forEach((v, i) => assert.ok(Math.abs(v - last[i]) < .06, `minute ${m}, term ${i}: ${last[i]} -> ${v}`));
    last = now;
  }
});

test('the canyon shades the lower floors more when the Sun is low', () => {
  daylight(at('2026-12-01T17:00:00Z'));
  const high = canyonSun(30);
  daylight(at('2026-12-01T20:45:00Z'));
  assert.ok(canyonSun(30) < high);
});

test('traffic and people follow the same clock as the light', () => {
  globalThis.SCALE_TIME = '2026-12-01T17:30:00Z';
  try { const a = cityActivity(); assert.equal(a.hour, 12); assert.equal(a.minute, 30); }
  finally { delete globalThis.SCALE_TIME; }
});
