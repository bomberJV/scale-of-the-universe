// Correctness of the dev-only benchmark, never speed evidence. Serve the repository and set
// SCALE_TEST_URL=http://127.0.0.1:PORT/scale/; CHROME_BIN can select an installed Chromium.
const assert = require('node:assert/strict');
const { chromium, devices } = require('playwright');

(async () => {
  const browser = await chromium.launch({ ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const base = process.env.SCALE_TEST_URL || 'http://127.0.0.1:4173/scale/';
  const errors = [];
  async function visit(query, work, init) {
    const context = await browser.newContext({ ...devices['iPhone 13'], reducedMotion: 'reduce' });
    const page = await context.newPage(); page.on('pageerror', e => errors.push(e.message));
    if (init) await page.addInitScript(init);
    try {
      await page.goto(base + query);
      await page.waitForFunction(() => document.querySelector('#here')?.textContent === 'Times Square', null, { timeout: 60000 });
      await work(page);
    } finally { await context.close(); }
  }
  await visit('?gpu=off', async page => assert.equal(await page.evaluate(() => typeof scaleBenchmark), 'undefined', 'normal visits have no benchmark API'));
  for (const noGL of [false, true]) {
    await visit('?full=all&gpu=' + (noGL ? 'on' : 'off'), async page => {
      const ratio = await page.locator('#view').evaluate(c => c.width / c.getBoundingClientRect().width);
      assert.ok(ratio <= 1.652, '2D fallback retains its density cap');
      const requests = []; page.on('request', r => requests.push(r.url()));
      await page.getByRole('button', { name: 'Virgo Cluster', exact: true }).first().evaluate(b => b.click());
      await page.waitForFunction(async () => (await import('./far.js')).galaxyCard.bits.length === 2, null, { timeout: 60000 });
      assert.deepEqual(await page.evaluate(async () => (await import('./far.js')).galaxyCard.bits), [16, 16]);
      assert.ok(!requests.some(u => /galaxies32\.js/.test(u)), 'unused fine positions are not downloaded by the 2D fallback');
    }, noGL ? () => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(type, options) { return type === 'webgl2' ? null : original.call(this, type, options); };
    } : undefined);
  }
  await visit('?benchmark=1&full=all&gpu=on&tier=off&clock=43&time=2026-12-04T17:00:00Z', async page => {
    for (const width of [.5, .2]) {
      const checked = await page.evaluate(width => {
        const info = scaleBenchmark.setWidth(width); const before = window.benchmarkGLReads || 0;
        const sample = scaleBenchmark.sample();
        return { info, sample, reads: (window.benchmarkGLReads || 0) - before };
      }, width);
      assert.equal(checked.info.streetLayer, 'WebGL underlay');
      assert.ok(checked.reads >= 1, 'the independent street layer is included in finished-buffer timing');
      assert.ok(Number.isFinite(checked.sample.scriptMs) && checked.sample.scriptMs >= 0);
      assert.ok(Number.isFinite(checked.sample.finishedMs) && checked.sample.finishedMs >= checked.sample.scriptMs);
    }
  }, () => {
    const read = WebGL2RenderingContext.prototype.readPixels;
    WebGL2RenderingContext.prototype.readPixels = function(...args) { window.benchmarkGLReads = (window.benchmarkGLReads || 0) + 1; return read.apply(this, args); };
  });
  const page = await browser.newPage();
  await page.addInitScript(() => {
    // Let the harness inspect SwiftShader's renderer name, then verify that it refuses it.
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(type, options) {
      if (type === 'webgl2') { options = { ...options }; delete options.failIfMajorPerformanceCaveat; }
      return original.call(this, type, options);
    };
  });
  await page.goto(new URL('../tools/dev/benchmark.html', base).href);
  await page.getByRole('button', { name: 'Run all comparisons' }).click();
  await page.waitForFunction(() => /Software renderer detected/.test(document.querySelector('#status').textContent));
  assert.equal(await page.locator('#copy').isDisabled(), true, 'software timings cannot be copied as device-performance results');
  await browser.close();
  assert.deepEqual(errors, []);
  console.log('benchmark correctness: ok (no hardware timings claimed)');
})().catch(e => { console.error(e); process.exit(1); });
