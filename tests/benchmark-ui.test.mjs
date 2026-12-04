// The interactive runner with a fake device API. These samples test orchestration and cleanup;
// they are deliberately invented fixture values and are never hardware-performance evidence.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../tools/dev/benchmark.js', import.meta.url), 'utf8');

function fixture({ changeViewport = false } = {}) {
  const elements = new Map();
  const element = () => ({ value: '', hidden: false, disabled: false, textContent: '', children: [], events: {},
    addEventListener(event, callback) { this.events[event] = callback; },
    replaceChildren(...children) { this.children = children; }, append(...children) { this.children.push(...children); }, focus() {}, select() {},
  });
  const get = id => { if (!elements.has(id)) elements.set(id, element()); return elements.get(id); };
  get('entry').value = 'index';
  const memory = new Map([['studio-gpu', 'off'], ['card-galaxies', '2d'], ['studio-tier-drop', '1'], ['unrelated-key', 'keep']]);
  const before = new Map(memory), loaded = [], widths = [];
  let now = 0, sampleCount = 0;
  const env = {
    URL, URLSearchParams, Blob, Date, Map, Error, JSON, Math, Promise,
    location: { href: 'https://example.test/tools/dev/benchmark.html?entry=phone', search: '?entry=phone' },
    navigator: { userAgent: 'Benchmark unit-test fixture' }, innerWidth: 1280, innerHeight: 800, devicePixelRatio: 1.5,
    performance: { now: () => now }, setTimeout, clearTimeout,
    requestAnimationFrame(callback) { queueMicrotask(() => { now += 200; callback(now); }); },
    sessionStorage: { getItem: key => memory.get(key) ?? null, setItem: (key, value) => memory.set(key, String(value)), removeItem: key => memory.delete(key) },
    document: { visibilityState: 'visible', getElementById: get,
      createElement(name) {
        if (name !== 'canvas') return element();
        return { getContext: () => ({ RENDERER: 1, VENDOR: 2,
          getParameter: p => p === 1 ? 'Fixture renderer' : 'Fixture vendor',
          getExtension: name => name === 'WEBGL_lose_context' ? { loseContext() {} } : null,
        }) };
      },
    },
  };
  Object.defineProperty(get('frame'), 'src', { set(url) {
    if (url === 'about:blank') return;
    loaded.push(new URL(url));
    const api = {
      setWidth(width) { widths.push(width); },
      warm() { return { ready: true }; },
      sample() { sampleCount++; if (changeViewport && sampleCount === 2) env.innerWidth = 1000; return { scriptMs: 3, finishedMs: 5 }; },
      resume() {},
    };
    get('frame').contentWindow = { scaleBenchmark: api, focus() {} };
    queueMicrotask(() => get('frame').onload?.());
  } });
  vm.runInNewContext(source, env);
  return { get, env, loaded, widths, memory, before };
}

test('benchmark compares all six widths in both mode orders and restores visit settings', async () => {
  const f = fixture();
  assert.equal(f.get('entry').value, 'phone', '?entry=phone selects the self-contained preview');
  await f.get('start').events.click();
  const result = JSON.parse(f.get('json').value);
  assert.equal(result.complete, true);
  assert.equal(result.runs.length, 36);
  assert.equal(result.runs.reduce((n, run) => n + run.samples.length, 0), 720);
  assert.deepEqual(f.loaded.map(u => u.searchParams.get('gpu') + ':' + (u.searchParams.get('full') || 'default')), ['auto:default', 'auto:all', 'off:default', 'off:default', 'auto:all', 'auto:default']);
  assert.ok(f.loaded.every(u => u.pathname === '/scale/phone.html' && u.searchParams.has('benchmark')));
  assert.equal(new Set(f.widths).size, 6);
  assert.deepEqual(f.memory, f.before, 'only the temporary benchmark mode settings are restored');
  assert.equal(f.get('rows').children.length, 18);
  assert.equal(f.get('frame').hidden, true);
  assert.equal(f.get('start').disabled, false);
});

test('a changed viewport rejects the run and still restores settings', async () => {
  const f = fixture({ changeViewport: true });
  await f.get('start').events.click();
  const result = JSON.parse(f.get('json').value);
  assert.equal(result.complete, false);
  assert.match(result.error, /window size or pixel density changed/);
  assert.deepEqual(f.memory, f.before);
  assert.equal(f.get('frame').hidden, true);
  assert.equal(f.get('start').disabled, false);
});
