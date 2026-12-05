// Correctness only: software Chromium does not provide device performance evidence.
const assert = require('node:assert/strict');
const { chromium, webkit, devices } = require('playwright');

(async () => {
  const apple = process.argv.includes('--webkit');
  const browser = await (apple ? webkit : chromium).launch(apple ? {} : { ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const base = process.env.SCALE_TEST_URL || 'http://127.0.0.1:4173/scale/';
  const errors = [];
  async function visit(mode, work) {
    const context = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1, reducedMotion: 'reduce' });
    const page = await context.newPage(); page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (/Scale scene could not draw/.test(message.text())) errors.push(message.text()); });
    await page.addInitScript(mode => {
      window.skinCanvases = []; window.skinCopies = 0; window.skinProbes = 0;
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(kind, options) {
        // Software Chromium is used only for correctness. Keep real surface policy
        // (?gpu=auto, including Safari restrictions), allowing just its GL context.
        if (kind === 'webgl2' && mode === 'no-gl') return null;
        if (kind === 'webgl' || kind === 'webgl2' || kind === 'experimental-webgl') {
          options = { ...(options || {}) }; delete options.failIfMajorPerformanceCaveat;
        }
        const skin = kind === '2d' && options?.alpha === true && options?.willReadFrequently === false;
        if (skin) { window.skinCanvases.push(this); if (mode === 'deny') return null; }
        const ctx = get.call(this, kind, options);
        if (skin && ctx) {
          const read = ctx.getImageData.bind(ctx), clear = ctx.clearRect.bind(ctx);
          ctx.getImageData = (...args) => { window.skinProbes++; return read(...args); };
          ctx.clearRect = (...args) => { if (window.failSkinPaint) { window.failSkinPaint = false; throw Error('injected skin-layer failure'); } return clear(...args); };
        }
        return ctx;
      };
      const draw = CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage = function(source, ...args) {
        if (source === window.streetBlur?.canvas && this.canvas.id === 'view') window.skinCopies++;
        return draw.call(this, source, ...args);
      };
    }, mode);
    try {
      const address = new URL(base);
      for (const [key, value] of Object.entries({ benchmark: '1', full: 'all', gpu: mode === 'off' ? 'off' : 'auto', tier: 'off', clock: '43', time: '2026-12-04T17:00:00Z' })) address.searchParams.set(key, value);
      await page.goto(address.href);
      await page.waitForFunction(() => globalThis.scaleBenchmark && document.querySelector('#here')?.textContent === 'Times Square', null, { timeout: 60000 });
      await work(page);
    } finally { await context.close(); }
  }
  try {
    await visit('good', async page => {
      for (const width of [.14, .104, .07, .04, .0221]) {
        const info = await page.evaluate(width => { scaleBenchmark.setWidth(width); for (let i = 0; i < 3; i++) scaleBenchmark.warm(); return { status: scaleBenchmark.status(), copies: skinCopies, probes: skinProbes }; }, width);
        assert.equal(info.status.streetLayer, 'WebGL underlay'); assert.equal(info.status.skinLayer.allocated, true);
        assert.equal(info.copies, 0, 'ordinary near-skin frames never copy the GL street into the main 2D canvas');
        assert.equal(info.probes, 1, 'repeated frames do not re-probe or reallocate the skin buffer');
      }
      const hidden = await page.evaluate(() => {
        Object.defineProperty(document, 'hidden', { configurable: true, value: true });
        document.dispatchEvent(new Event('visibilitychange'));
        const released = scaleBenchmark.status().skinLayer.allocated === false;
        delete document.hidden; document.dispatchEvent(new Event('visibilitychange'));
        scaleBenchmark.setWidth(.07);
        return { released, restored: scaleBenchmark.status().skinLayer.allocated };
      });
      assert.equal(hidden.released, true); assert.equal(hidden.restored, true);
      let info = await page.evaluate(() => { scaleBenchmark.setWidth(.0219); return { status: scaleBenchmark.status(), sizes: skinCanvases.map(c => [c.width, c.height]) }; });
      assert.equal(info.status.skinLayer.allocated, false); assert.ok(info.sizes.every(([w, h]) => w === 1 && h === 1));
      info = await page.evaluate(() => { scaleBenchmark.setWidth(.07); skinCanvases.at(-1).dispatchEvent(new Event('contextlost')); scaleBenchmark.warm(); return scaleBenchmark.status(); });
      assert.equal(info.skinLayer.failed, true); assert.equal(info.skinLayer.allocated, false); assert.equal(info.streetLayer, 'in main canvas');
      assert.equal(await page.evaluate(() => skinCopies), 0);
    });
    await visit('deny', async page => {
      const info = await page.evaluate(() => { scaleBenchmark.setWidth(.07); scaleBenchmark.warm(); return scaleBenchmark.status(); });
      assert.equal(info.skinLayer.failed, true); assert.equal(info.streetLayer, 'in main canvas');
      assert.equal(await page.evaluate(() => skinCopies), 0);
    });
    await visit('paint', async page => {
      const info = await page.evaluate(() => { scaleBenchmark.setWidth(.027); window.failSkinPaint = true; scaleBenchmark.warm(); return scaleBenchmark.status(); });
      assert.equal(info.skinLayer.failed, true); assert.equal(info.streetLayer, 'in main canvas');
      assert.equal(info.skinLayer.allocated, false); assert.equal(await page.evaluate(() => skinCopies), 0);
    });
    for (const mode of ['off', 'no-gl']) await visit(mode, async page => {
      const info = await page.evaluate(() => { scaleBenchmark.setWidth(.07); return { status: scaleBenchmark.status(), allocated: skinCanvases.length }; });
      assert.equal(info.allocated, 0); assert.equal(info.status.skinLayer.allocated, false);
    });
    assert.deepEqual(errors, []);
    console.log('skin layer: lifecycle, fallback and zero per-frame GL-to-main copies verified (correctness only)');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
