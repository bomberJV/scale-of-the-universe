// film.cjs <url> <fromSlider> <toSlider> <frames> <outPrefix> [device]: a filmstrip at fractional slider
// values (a continuous zoom), waiting for the glide to arrive before each shot.
const { chromium, devices } = require('playwright');
const [url, a, b, n, out, dev] = [process.argv[2], +process.argv[3], +process.argv[4], +process.argv[5], process.argv[6], process.argv[7] || 'iPhone 13'];
(async () => {
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  const p = await br.newPage(dev === 'desktop' ? { viewport: { width: 1400, height: 900 } } : { ...devices[dev] });
  p.on('pageerror', e => console.log('PAGEERROR', e.message.slice(0, 200)));
  await p.goto(url); await p.waitForFunction(() => document.querySelector('#here')?.textContent === 'Times Square', null, { timeout: 60000 });
  await p.locator('#scale').evaluate(el => { el.step = 'any'; });
  for (let i = 0; i < n; i++) {
    const v = a + (b - a) * i / (n - 1);
    await p.locator('#scale').evaluate((el, x) => { el.value = x; el.dispatchEvent(new Event('input', { bubbles: true })); }, v);
    await p.waitForTimeout(i ? 900 : 3500);
    await p.locator('#view').screenshot({ path: `${out}-${String(i).padStart(3, '0')}.png` });
    if (i % 6 === 0) console.log(i, v.toFixed(2), await p.locator('#width').textContent());
  }
  await br.close();
})();
