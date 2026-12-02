// Open a few notes and report whether their Wikimedia photo loads, with every Wikimedia response.
const { chromium, webkit, devices } = require('playwright');
const WEBKIT = process.argv.includes('--webkit'), url = process.env.SCALE_TEST_URL;
(async () => {
  const browser = await (WEBKIT ? webkit : chromium).launch();
  for (const dev of ['iPhone 13', 'Desktop Safari']) {
    const ctx = await browser.newContext({ ...devices[dev] }); const page = await ctx.newPage();
    page.on('response', r => { if (/wikipedia|wikimedia/.test(r.url())) console.log(dev, r.status(), r.url().slice(0, 170)); });
    page.on('requestfailed', r => { if (/wikipedia|wikimedia/.test(r.url())) console.log(dev, 'FAILED', r.failure()?.errorText, r.url().slice(0, 170)); });
    page.on('console', m => /error|warn/.test(m.type()) && console.log(dev, 'CONSOLE', m.text().slice(0, 200)));
    await page.goto(url); await page.waitForFunction(() => document.querySelector('#here')?.textContent === 'Times Square', null, { timeout: 90000 });
    for (const stop of ['Times Square', 'Earth', 'Honey bee']) {
      await page.getByRole('button', { name: stop, exact: true }).first().evaluate(e => e.click()); await page.waitForTimeout(3000);
      await page.locator('#here-more').evaluate(e => e.click()); await page.waitForTimeout(6000);
      const s = await page.evaluate(() => { const f = document.querySelector('#note-photo'), img = f?.querySelector('img'); return { title: document.querySelector('#note-title').textContent, figHidden: f?.hidden, img: img && { src: img.src.slice(0, 110), w: img.naturalWidth, complete: img.complete } }; });
      console.log(dev, 'NOTE', JSON.stringify(s));
      await page.locator('#note-close').evaluate(e => e.click()).catch(() => {});
    }
    await ctx.close();
  }
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
