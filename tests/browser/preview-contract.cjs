// The generated phone preview must keep the real page's flags, render its stops,
// and honor the 2D fallback on old devices. Rendering here is correctness only.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium, webkit, devices } = require('playwright');

(async () => {
  const apple = process.argv.includes('--webkit');
  const browser = await (apple ? webkit : chromium).launch(apple ? {} : {
    ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {}),
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  const base = process.env.SCALE_TEST_URL || 'http://127.0.0.1:4173/scale/phone.html';
  const published = process.argv.includes('--published');
  const output = process.env.PREVIEW_OUTPUT;
  if (output) fs.mkdirSync(output, { recursive: true });
  const results = [];
  try {
    for (const mode of (published ? ['full', 'cpu-night'] : ['default', 'full', 'off', 'webgl1', 'cpu-night'])) {
      const page = await browser.newPage({ ...devices['iPhone 13 Pro Max'], reducedMotion: 'reduce' });
      page.setDefaultTimeout(90000);
      const errors = [], hostingNoticeErrors = [];
      page.on('pageerror', error => {
        // The preview host's external-content notice has its own ad beacon.
        // Keep that exact third-party access-control failure in the evidence;
        // it is unrelated to the app. All other page/render errors stay fatal.
        const noticeBeacon = published && new URL(base).hostname === 'rawcdn.githack.com' &&
          /^(?:https?:)?\/{1,2}srv\.carbonads\.net\/ads\/viewable\/\S+ due to access control checks\.$/.test(error.message);
        (noticeBeacon ? hostingNoticeErrors : errors).push(error.message);
      });
      page.on('console', message => {
        if (message.type() === 'error' && /Scale scene could not draw|SecurityError|tainted by cross-origin/.test(message.text())) errors.push(message.text());
      });
      await page.addInitScript(mode => {
        globalThis.__previewRasterReadbacks = new Set();
        const raster = new WeakMap(), proto = CanvasRenderingContext2D.prototype;
        const drawImage = proto.drawImage, getImageData = proto.getImageData;
        proto.drawImage = function (image, ...args) {
          if (image instanceof HTMLImageElement && /earth-lights-4096\.webp$/.test(image.src)) raster.set(this.canvas, image.src);
          return drawImage.call(this, image, ...args);
        };
        proto.getImageData = function (...args) {
          const result = getImageData.apply(this, args);
          if (raster.has(this.canvas)) __previewRasterReadbacks.add(raster.get(this.canvas));
          return result;
        };
        const original = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, options) {
          if ((mode === 'webgl1' && type === 'webgl2') || (mode === 'cpu-night' && /^(webgl2?|experimental-webgl)$/.test(type))) return null;
          // Only permit software rendering in this correctness fixture; the
          // application's own switches and Safari policy remain in force.
          if (/^(webgl2?|experimental-webgl)$/.test(type)) {
            options = { ...options }; delete options.failIfMajorPerformanceCaveat;
          }
          return original.call(this, type, options);
        };
      }, mode);
      const url = new URL(base);
      url.searchParams.delete('gpu'); url.searchParams.delete('full');
      if (mode !== 'default') url.searchParams.set('full', 'all');
      if (mode === 'off' || mode === 'cpu-night') url.searchParams.set('gpu', 'off');
      url.searchParams.set('time', mode === 'cpu-night' ? '2026-12-04T05:00:00Z' : '2026-12-04T17:00:00Z');
      await page.goto(url.href);
      // The public preview host may show its external-content notice first.
      const notice = page.getByRole('button', { name: 'Open the page', exact: true });
      if (await notice.isVisible()) await notice.click();
      await page.waitForFunction(() => document.querySelector('#here')?.textContent === 'Times Square' && document.querySelector('#stage')?.classList.contains('has-frame'));
      const state = await page.evaluate(() => {
        const c = document.querySelector('#view'), r = c.getBoundingClientRect();
        return {
          defaults: document.documentElement.getAttribute('data-full-default'),
          exclusions: document.documentElement.getAttribute('data-full-not-in-all'),
          milkyway: studioCanvas2D.full('milkyway'), haze: studioCanvas2D.full('haze'),
          starcolor: studioCanvas2D.full('starcolor'), lanes: studioCanvas2D.full('lanes'),
          density: c.width / r.width, surfaces: studioCard.report()
        };
      });
      assert.equal(state.defaults, 'milkyway,haze,starcolor');
      assert.equal(state.exclusions, 'lanes');
      assert.equal(state.lanes, false, 'the excluded lane preview cannot slip into all');
      assert.ok(state.milkyway && state.haze && state.starcolor, 'homepage defaults survive bundling');
      if (mode === 'off' || mode === 'webgl1' || mode === 'cpu-night') assert.ok(state.density <= 1.655, `${mode} keeps the 2D cap: ${state.density}`);
      if (mode === 'off') assert.ok(state.surfaces.every(line => !/\bcard on\b/.test(line)), 'gpu=off disables all registered card surfaces');
      const stops = mode === 'full' ? ['Dividing cell', 'Chromosome', 'Earth', 'Milky Way', 'Local Group', 'Everything we can see'] : mode === 'cpu-night' ? ['Earth', 'Milky Way'] : ['Earth'];
      for (const name of stops) {
        await page.getByRole('button', { name, exact: true }).evaluate(button => button.click());
        await page.waitForFunction(text => document.querySelector('#here')?.textContent === text, name);
        await page.waitForTimeout(mode === 'cpu-night' ? 1800 : 400);
        if (mode === 'cpu-night' && name === 'Earth') {
          await page.waitForFunction(() => __previewRasterReadbacks.size > 0, null, { timeout: 60000 });
        }
        assert.ok(await page.locator('#stage').evaluate(el => el.classList.contains('has-frame')), `${name} renders`);
        // A caught render exception can leave has-frame on a stale scene. Read a
        // pixel too: redirected raster assets must never taint the main canvas.
        await page.locator('#view').evaluate(canvas => canvas.getContext('2d').getImageData(0, 0, 1, 1));
        if (output && mode === 'full' && ['Dividing cell', 'Milky Way', 'Local Group'].includes(name)) {
          await page.locator('.scene-window').screenshot({ path: path.join(output, name.toLowerCase().replaceAll(' ', '-') + '.png') });
        }
      }
      assert.deepEqual(errors, [], mode + ' has no runtime errors');
      const rasterReadbacks = await page.evaluate(() => [...__previewRasterReadbacks]);
      results.push({ mode, ...state, stops, rasterReadbacks, errors, hostingNoticeErrors });
      await page.close();
    }
    console.log(JSON.stringify({ browser: browser.version(), apple, results }, null, 2));
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
