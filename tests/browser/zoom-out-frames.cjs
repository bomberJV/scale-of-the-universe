// From Times Square, step the slider out to Earth and log the frame time at each step (WebKit or Chromium).
const { chromium, webkit, devices } = require('playwright');
const WEBKIT = process.argv.includes('--webkit'), url = process.env.SCALE_TEST_URL;
(async () => {
  const browser = await (WEBKIT ? webkit : chromium).launch(WEBKIT ? {} : { executablePath: process.env.CHROME || undefined });
  const page = await browser.newPage({ ...devices['iPhone 13'] });
  page.on('pageerror', e => console.log('PAGEERROR', e.message.slice(0, 300)));
  page.on('crash', () => console.log('PAGE CRASHED'));
  await page.goto(url + (process.env.SCALE_TIME ? (url.includes('?') ? '&' : '?') + 'time=' + process.env.SCALE_TIME : ''));
  await page.waitForFunction(() => document.querySelector('#here')?.textContent === 'Times Square', null, { timeout: 90000 });
  const slider = page.locator('#scale');
  const v0 = +(await slider.inputValue());
  const frames = () => page.evaluate(() => new Promise(r => { const t = []; let last = performance.now(); const f = n => { t.push(n - last); last = n; if (t.length < 16) requestAnimationFrame(f); else { t.sort((a, b) => a - b); r([Math.round(t[8]), Math.round(t[14])]); } }; requestAnimationFrame(f); }));
  for (let d = -40; d <= 90; d += 6) {
    const t0 = Date.now();
    await slider.evaluate((el, x) => { el.value = x; el.dispatchEvent(new Event('input', { bubbles: true })); }, v0 + d);
    const [med, hi] = await frames();
    const s = await page.evaluate(() => ({ here: document.querySelector('#here').textContent, w: document.querySelector('#width')?.textContent }));
    console.log(String(d).padStart(4), String(med).padStart(5), 'ms median', String(hi).padStart(5), 'ms high', String(Date.now() - t0).padStart(6), 'ms step', JSON.stringify(s));
  }
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
