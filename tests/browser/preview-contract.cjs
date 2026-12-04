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
  const output = process.env.PREVIEW_OUTPUT;
  if (output) fs.mkdirSync(output, { recursive: true });
  const results = [];
  try {
    for (const mode of ['default', 'full', 'off', 'webgl1']) {
      const page = await browser.newPage({ ...devices['iPhone 13 Pro Max'], reducedMotion: 'reduce' });
      page.setDefaultTimeout(90000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.addInitScript(old => {
        const original = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, options) {
          if (type === 'webgl2' && old) return null;
          // Only permit software rendering in this correctness fixture; the
          // application's own switches and Safari policy remain in force.
          if (/^(webgl2?|experimental-webgl)$/.test(type)) {
            options = { ...options }; delete options.failIfMajorPerformanceCaveat;
          }
          return original.call(this, type, options);
        };
      }, mode === 'webgl1');
      const url = new URL(base);
      url.searchParams.delete('gpu'); url.searchParams.delete('full');
      if (mode !== 'default') url.searchParams.set('full', 'all');
      if (mode === 'off') url.searchParams.set('gpu', 'off');
      url.searchParams.set('time', '2026-12-04T17:00:00Z');
      await page.goto(url.href);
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
      if (mode === 'off' || mode === 'webgl1') assert.ok(state.density <= 1.655, `${mode} keeps the 2D cap: ${state.density}`);
      if (mode === 'off') assert.ok(state.surfaces.every(line => !/\bcard on\b/.test(line)), 'gpu=off disables all registered card surfaces');
      const stops = mode === 'full' ? ['Dividing cell', 'Chromosome', 'Earth', 'Milky Way', 'Local Group', 'Everything we can see'] : ['Earth'];
      for (const name of stops) {
        await page.getByRole('button', { name, exact: true }).evaluate(button => button.click());
        await page.waitForFunction(text => document.querySelector('#here')?.textContent === text, name);
        await page.waitForTimeout(400);
        assert.ok(await page.locator('#stage').evaluate(el => el.classList.contains('has-frame')), `${name} renders`);
        if (output && mode === 'full' && ['Dividing cell', 'Milky Way', 'Local Group'].includes(name)) {
          await page.locator('.scene-window').screenshot({ path: path.join(output, name.toLowerCase().replaceAll(' ', '-') + '.png') });
        }
      }
      assert.deepEqual(errors, [], mode + ' has no runtime errors');
      results.push({ mode, ...state, stops, errors });
      await page.close();
    }
    console.log(JSON.stringify({ browser: browser.version(), apple, results }, null, 2));
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
