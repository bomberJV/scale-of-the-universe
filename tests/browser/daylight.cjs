// The street follows the real Sun over Times Square (daylight.js): bright by day with no lit
// windows, dark at night with them, and the debug clock moves it. Run against a served page:
// SCALE_TEST_URL=http://127.0.0.1:4173/scale/ node tests/browser/daylight.cjs [--phone]
const assert = require('node:assert/strict');
const { chromium, devices } = require('playwright');

(async () => {
  const phone = process.argv.includes('--phone');
  const browser = await chromium.launch(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {});
  try {
    const page = await browser.newPage({ ...(phone ? devices['iPhone 13'] : { viewport: { width: 1160, height: 860 } }), reducedMotion: 'reduce' });
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => { globalThis.SCALE_TIME = '2026-12-01T17:00:00Z'; });
    await page.goto(process.env.SCALE_TEST_URL || 'http://127.0.0.1:4173/scale/');
    await page.waitForFunction(() => document.querySelector('#here')?.textContent === 'Times Square');
    await page.waitForTimeout(1500);
    // The frame at a moment: its mean brightness, and the share of warm, bright pixels (lit windows and lamps).
    const look = time => page.evaluate(async time => {
      globalThis.SCALE_TIME = time;
      const s = document.querySelector('#scale'); s.dispatchEvent(new Event('input', { bubbles: true }));
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const v = document.querySelector('#view'), c = document.createElement('canvas'); c.width = 160; c.height = Math.round(160 * v.height / v.width);
      const g = c.getContext('2d'); g.drawImage(v, 0, 0, c.width, c.height);
      const d = g.getImageData(0, 0, c.width, c.height).data; let sum = 0, warm = 0;
      for (let i = 0; i < d.length; i += 4) { sum += .3 * d[i] + .59 * d[i + 1] + .11 * d[i + 2]; if (d[i] > 170 && d[i + 1] > 120 && d[i + 2] < .75 * d[i]) warm++; }
      const n = d.length / 4; c.width = c.height = 0;
      return { mean: sum / n, warm: warm / n, clock: document.querySelector('#city-time').textContent };
    }, time);
    const noon = await look('2026-12-01T17:00:00Z'), dusk = await look('2026-12-01T21:45:00Z'), night = await look('2026-12-01T05:00:00Z');
    console.log(JSON.stringify({ phone, noon, dusk, night }));
    assert.ok(noon.mean > night.mean * 1.2, 'the street is brighter by day than at night');
    assert.ok(dusk.mean < noon.mean && dusk.mean > night.mean * .9, 'dusk lies between');
    assert.ok(night.warm > noon.warm, 'the windows and lamps are lit at night, not by day');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
