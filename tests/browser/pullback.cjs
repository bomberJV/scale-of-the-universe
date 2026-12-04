// The pull back drawn on the card (scale/pullback.js). Run against the served page, with WebGL in
// software allowed (?gpu=on):  SCALE_TEST_URL=http://127.0.0.1:4173/scale/ node tests/browser/pullback.cjs
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const base = process.env.SCALE_TEST_URL || 'http://127.0.0.1:4173/scale/';
  const errors = [];
  async function visit(query, then) {
    const page = await (await browser.newContext({ viewport: { width: 1100, height: 760 }, reducedMotion: 'reduce' })).newPage();
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(base + query);
    await page.waitForFunction(() => document.querySelector('#here')?.textContent === 'Times Square', null, { timeout: 60000 });
    try { return await then(page); } finally { await page.context().close(); }
  }
  const report = page => page.evaluate(() => studioCard.report().join('\n'));
  const stop = async (page, name) => { await page.getByRole('button', { name, exact: true }).first().evaluate(e => e.click()); await page.waitForFunction(n => document.querySelector('#here').textContent === n, name); };

  // On the card by default, and the homepage's approved rows are on.
  await visit('?gpu=on', async page => {
    await stop(page, 'Milky Way');
    await page.waitForFunction(() => /pullback card on/.test(studioCard.report().join('\n')));
    assert.deepEqual(await page.evaluate(() => ['milkyway', 'haze', 'starcolor', 'lanes', 'core', 'galaxies', 'stars'].map(n => studioCanvas2D.full(n))), [true, true, true, false, false, false, false]);
  });
  // ?full=all turns on every row of the homepage that applies here, but lanes (seams in the
  // outer arms; data-full-not-in-all); naming it turns it on.
  await visit('?gpu=on&full=all', async page => {
    assert.deepEqual(await page.evaluate(() => ['haze', 'starcolor', 'lanes', 'core', 'galaxies'].map(n => studioCanvas2D.full(n))), [true, true, false, true, true]);
    assert.equal(await page.evaluate(() => new URL(location.href).searchParams.get('full')), 'all', 'the device tier leaves a typed list alone');
  });
  await visit('?gpu=on&full=lanes', async page => {
    assert.equal(await page.evaluate(() => studioCanvas2D.full('lanes')), true);
  });
  // ?pullback=2d and ?gpu=off keep the 2D drawing.
  for (const query of ['?gpu=on&pullback=2d', '?gpu=off']) {
    await visit(query, async page => {
      await stop(page, 'Milky Way'); await page.waitForTimeout(500);
      assert.ok(!/pullback card on/.test(await report(page)), query);
    });
  }
  await browser.close();
  assert.deepEqual(errors, []);
  console.log('pullback: ok');
})().catch(e => { console.error(e); process.exit(1); });
