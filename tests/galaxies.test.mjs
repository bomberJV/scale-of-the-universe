// The surveys' galaxies (scale/galaxies.js, written by tools/build_galaxies.py): the file reads
// as far.js reads it, the galaxies are where the clusters far.js names are, and the counts the
// page and the note give are the file's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const page = path.join(root, 'scale');
const { GALAXIES } = await import(pathToFileURL(path.join(page, 'galaxies.js')));
const { GALAXIES32 } = await import(pathToFileURL(path.join(page, 'galaxies32.js')));
const { FULL, parseFull, decodePositions } = await import(pathToFileURL(path.join(page, 'far-gl.js')));

const RAD = Math.PI / 180;
const T = [[-.0548755604, -.8734370902, -.4838350155], [.4941094279, -.4448296300, .7469822445], [-.8676661490, -.1980763734, .4559837762]];
const fromSky = (ra, dec, r) => { const v = [Math.cos(dec * RAD) * Math.cos(ra * RAD), Math.cos(dec * RAD) * Math.sin(ra * RAD), Math.sin(dec * RAD)]; return T.map((row) => (row[0] * v[0] + row[1] * v[1] + row[2] * v[2]) * r); };
function read(s) {
  const bin = Buffer.from(s.data, 'base64'), n = bin.length / 6, at = new Float64Array(n * 3);
  for (let i = 0; i < n * 3; i++) at[i] = bin.readInt16LE(2 * i) * s.unit;
  return at;
}
const within = (at, centre, r) => { let n = 0; for (let i = 0; i < at.length; i += 3) if (Math.hypot(at[i] - centre[0], at[i + 1] - centre[1], at[i + 2] - centre[2]) < r) n++; return n; };
const survey = (key) => GALAXIES.surveys.find((s) => s.key === key);

test('each survey has as many galaxies as it says, all within its reach', () => {
  assert.deepEqual(GALAXIES.surveys.map((s) => s.key), ['2mrs', 'sdss']);
  for (const s of GALAXIES.surveys) {
    const at = read(s);
    assert.equal(at.length / 3, s.count);
    assert.ok(s.count > 30000 && s.count < 140000, `${s.key}: ${s.count} galaxies`);
    let far = 0; for (let i = 0; i < at.length; i += 3) far = Math.max(far, Math.hypot(at[i], at[i + 1], at[i + 2]));
    assert.ok(far <= s.reach + 2 * s.unit, `${s.key}: a galaxy at ${far} ly, past ${s.reach}`);
  }
});

test('the galaxies are where the named clusters are', () => {
  const near = read(survey('2mrs')), deep = read(survey('sdss'));
  // Right ascension, declination and distance as far.js has them.
  for (const [name, ra, dec, d, least] of [['Coma', 194.953, 27.981, 320e6, 120], ['Perseus', 49.652, 41.515, 240e6, 150], ['Hydra', 159.214, -27.526, 190e6, 80], ['Norma', 243.887, -60.908, 220e6, 80]]) {
    const n = within(near, fromSky(ra, dec, d), 40e6);
    assert.ok(n >= least, `${name}: ${n} galaxies within 40 million ly`);
    // Not a uniform haze: the same sphere on the far side of the sky holds far fewer.
    const opposite = within(near, fromSky(ra, dec, -d), 40e6);
    assert.ok(n > 1.5 * opposite, `${name}: ${n} against ${opposite} opposite`);
  }
  assert.ok(within(deep, fromSky(195, 0, 1.03e9), 120e6) >= 120, 'the Sloan Great Wall');
});

test('the page and the note give the counts in the file', () => {
  const said = (n) => n.toLocaleString('en-US');
  const html = fs.readFileSync(path.join(page, 'index.html'), 'utf8'), notes = fs.readFileSync(path.join(page, 'notes.js'), 'utf8');
  for (const s of GALAXIES.surveys) {
    assert.ok(html.includes(said(s.count)), `index.html does not say ${said(s.count)}`);
    assert.ok(notes.includes(said(s.count)), `notes.js does not say ${said(s.count)}`);
  }
});

test('each galaxy has a brightness and a colour, and they spread as the surveys measured them', () => {
  for (const s of GALAXIES.surveys) {
    assert.ok(s.look, `${s.key}: no look`);
    const look = Buffer.from(s.look, 'base64');
    assert.equal(look.length, 2 * s.count, `${s.key}: ${look.length / 2} looks for ${s.count} galaxies`);
    // Brightness: log10(L/L*) as (x + 2) * 80. Most within a factor of ten of a typical galaxy; colours both blue and red.
    let typical = 0, blue = 0, red = 0;
    for (let i = 0; i < look.length; i += 2) {
      const x = look[i] / 80 - 2;
      if (x > -1 && x < 1) typical++;
      if (look[i + 1] < 100) blue++;
      if (look[i + 1] > 200) red++;
    }
    assert.ok(typical > .9 * s.count, `${s.key}: only ${typical} of ${s.count} within ten times L*`);
    assert.ok(blue > .05 * s.count && red > .1 * s.count, `${s.key}: ${blue} blue, ${red} red`);
  }
});

test('the preview switches in the address: ?full= names, "all", and nothing else', () => {
  assert.deepEqual([...parseFull('')], []);
  assert.deepEqual([...parseFull('?gpu=on')], []);
  assert.deepEqual([...parseFull('?full=galaxies,splat')].sort(), ['galaxies', 'splat']);
  assert.deepEqual([...parseFull('?x=1&full=Ceiling+glow&y=2')].sort(), ['ceiling', 'glow']);
  assert.deepEqual([...parseFull('?full=all')].sort(), [...FULL].sort());
  assert.deepEqual([...parseFull('?full=galaxies,nonsense,positions%2Csplat')].sort(), ['galaxies', 'positions', 'splat']);
  assert.deepEqual([...parseFull('?full=')], []);
  assert.deepEqual(FULL, ['galaxies', 'splat', 'ceiling', 'glow', 'positions']);
});

test('the page reads the 16-bit file as these tests do', () => {
  for (const s of GALAXIES.surveys) {
    const mine = read(s), page16 = decodePositions(s);
    assert.equal(page16.length, mine.length);
    for (let i = 0; i < mine.length; i++) assert.ok(Math.abs(page16[i] - mine[i]) <= Math.abs(mine[i]) * 1e-7, `${s.key}: ${i}`);
  }
});

test('32-bit positions read back exactly, in the order they were written', () => {
  const want = [[1.5e6, -2.5e8, 3.3e9], [-5, 7, 9], [849882667, 0, -123456789]];
  const buf = Buffer.alloc(12 * want.length);
  want.flat().forEach((v, i) => buf.writeFloatLE(v, 4 * i));
  const at = decodePositions({ float32: true, data: buf.toString('base64') });
  assert.equal(at.length, 9);
  want.flat().forEach((v, i) => assert.equal(at[i], Math.fround(v)));
});

// tools/build_galaxies.py's pack() and pack32() on the same points: the same galaxies in the same
// order, the 32-bit places within half a step of the 16-bit ones. (Skipped where python is missing.)
test('pack32 writes the places pack writes, finer, in the same order', (t) => {
  const code = `
import sys, json, random; sys.path.insert(0, ${JSON.stringify(path.join(root, 'tools'))})
import build_galaxies as b
random.seed(7)
pts = [(random.uniform(-8e8, 8e8), random.uniform(-8e8, 8e8), random.uniform(-8e8, 8e8), random.randrange(256), random.randrange(256)) for _ in range(500)]
unit, data, look = b.pack(pts)
print(json.dumps({"unit": unit, "data": data, "look": look, "data32": b.pack32(pts), "sorted": sorted(pts)}))`;
  const run = spawnSync('python3', ['-I', '-c', code], { encoding: 'utf8' });
  if (run.error || run.status !== 0) return t.skip('python3 is not available: ' + (run.error?.message || run.stderr.slice(-200)));
  const out = JSON.parse(run.stdout);
  const coarse = decodePositions({ unit: out.unit, data: out.data }), fine = decodePositions({ float32: true, data: out.data32 });
  assert.equal(coarse.length, 1500); assert.equal(fine.length, 1500);
  out.sorted.forEach((p, g) => {
    for (let k = 0; k < 3; k++) {
      assert.ok(Math.abs(fine[3 * g + k] - p[k]) <= Math.abs(p[k]) * 6e-8 + 1, `galaxy ${g} axis ${k}: ${fine[3 * g + k]} for ${p[k]}`);
      assert.ok(Math.abs(coarse[3 * g + k] - p[k]) <= out.unit / 2 + 300, `galaxy ${g} axis ${k} (16-bit)`);
    }
  });
  // Finer: most 32-bit places are not on the 16-bit grid.
  let off = 0; for (let i = 0; i < fine.length; i++) if (Math.abs(fine[i] - coarse[i]) > out.unit / 20) off++;
  assert.ok(off > .8 * fine.length, `${off} of ${fine.length} places differ from the grid`);
});

test('scale/galaxies32.js contains both surveys with genuinely finer positions', () => {
  assert.ok(Array.isArray(GALAXIES32.surveys));
  assert.deepEqual(GALAXIES32.surveys.map(s => s.key), GALAXIES.surveys.map(s => s.key), 'an empty or partial placeholder cannot pass');
  for (const f of GALAXIES32.surveys) {
    const s = survey(f.key);
    assert.ok(s, `${f.key} is not a survey of galaxies.js`);
    assert.equal(f.count, s.count);
    assert.equal(f.float32, true);
    const fine = decodePositions(f), coarse = read(s);
    assert.equal(fine.length, coarse.length);
    for (let i = 0; i < coarse.length; i++) // (within half a 16-bit step, and a float's own spacing, 256 ly at 2.2 billion)
    assert.ok(Math.abs(fine[i] - coarse[i]) <= s.unit / 2 + 300, `${f.key} galaxy ${Math.floor(i / 3)}: ${fine[i]} against ${coarse[i]}`);
    let finer = 0;
    for (let i = 0; i < fine.length; i++) if (Math.abs(fine[i] - coarse[i]) > s.unit / 20) finer++;
    assert.ok(finer > .8 * fine.length, `${f.key}: only ${finer} of ${fine.length} coordinates are off the coarse grid`);
  }
});
