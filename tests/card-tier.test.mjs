import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// gpu/card.js's device tier writes the approved `full=` rows a device can afford into the address.
// This page's own previews (galaxies, splat, ceiling, glow, positions, windows, lod, dpr, blur) are
// off by default and must survive being typed. The module runs here on a stand-in for the browser.
const source = fs.readFileSync(new URL('../gpu/card.js', import.meta.url), 'utf8') + '\n;globalThis.studioCard = studioCard;';
const HOME = 'milkyway,haze,starcolor';

function run(search, { fullDefault = HOME, renderer = 'Intel(R) Iris(R) Xe Graphics', ua = 'Mozilla/5.0 Chrome/130', memory = 8, phone = false } = {}) {
  let url = 'https://example.test/scale/index.html' + search;
  const location = { get href() { return url; }, get search() { return new URL(url).search; } };
  const store = new Map();
  const gl = { getExtension: n => n === 'WEBGL_debug_renderer_info' ? { UNMASKED_RENDERER_WEBGL: 1 } : null, getParameter: () => renderer };
  const sandbox = {
    location, URL, URLSearchParams, RegExp, Map, Set, console,
    history: { state: null, replaceState: (s, t, u) => { url = new URL(u, url).href; } },
    sessionStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) },
    navigator: { userAgent: ua, deviceMemory: memory, maxTouchPoints: phone ? 5 : 0 },
    screen: { width: phone ? 390 : 1920, height: phone ? 844 : 1080 },
    matchMedia: () => ({ matches: phone }),
    document: { documentElement: { dataset: { fullDefault } }, createElement: () => ({ getContext: () => gl }), visibilityState: 'visible' },
    performance: { now: () => 0 }, devicePixelRatio: 1.5,
  };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(source, sandbox);
  return { url: new URL(url), card: sandbox.studioCard };
}
const rows = u => (u.searchParams.get('full') || '').split(',').filter(Boolean);

test('by default the tier writes only the page\'s approved rows, never this page\'s own previews', () => {
  for (const device of [{}, { renderer: 'NVIDIA GeForce RTX 4070' }, { memory: 2 }, { ua: 'Mozilla/5.0 (iPhone) AppleWebKit/605 Version/17 Safari/604', phone: true, renderer: 'Apple GPU' }]) {
    const { url } = run('', device);
    for (const own of ['galaxies', 'splat', 'ceiling', 'glow', 'positions', 'windows', 'lod', 'dpr', 'blur', 'sizes', 'lanes', 'core', 'stars'])
      assert.ok(!rows(url).includes(own), own + ' stays off by default, got ' + url.search);
  }
});
test('the homepage rows this page declares are kept where the device can afford them', () => {
  assert.ok(['milkyway', 'haze', 'starcolor'].every(r => rows(run('').url).includes(r)));
  // A device without a hardware card keeps only the rows that pace themselves.
  const low = rows(run('', { memory: 2 }).url);
  assert.ok(low.includes('milkyway') && !low.includes('haze') && !low.includes('starcolor'), low.join());
});
test('?full= typed in the address is kept as typed, on every tier', () => {
  for (const typed of ['all', 'galaxies,splat', 'lod,windows,dpr,blur', 'galaxies,splat,ceiling,glow,positions,sizes', 'off']) {
    for (const tier of ['high', 'medium', 'low']) {
      const { url } = run('?full=' + typed + '&tier=' + tier);
      assert.equal(url.searchParams.get('full'), typed, typed + ' on ' + tier);
    }
    assert.equal(run('?full=' + typed, { memory: 2 }).url.searchParams.get('full'), typed);
    assert.equal(run('?full=' + typed, { ua: 'Mozilla/5.0 (iPhone) AppleWebKit/605 Version/17 Safari/604', phone: true, renderer: 'Apple GPU' }).url.searchParams.get('full'), typed);
  }
});
test('?approve=all (the demonstration of a tier) is the only way the tier adds this page\'s own rows', () => {
  const demo = rows(run('?approve=all&tier=high').url);
  assert.ok(demo.includes('galaxies'), 'it adds galaxies');
  assert.ok(!demo.includes('splat') && !demo.includes('ceiling') && !demo.includes('lod'), 'rows the module does not list stay off');
});
