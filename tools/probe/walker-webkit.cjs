// Records the walker in WebKit (iPhone 13) over time at several zooms, with console errors.
const { webkit, devices } = require('playwright');
const fs = require('fs');
(async () => {
  const b = await webkit.launch();
  const p = await b.newPage({ ...devices['iPhone 13'] });
  const log = [];
  p.on('pageerror', e => log.push('pageerror ' + e.message + '\n' + (e.stack || '')));
  p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') log.push(m.type() + ' ' + m.text()); });
  await p.goto(process.env.URL);
  if ((await p.title()).includes('External Content Notice')) await p.getByText('Open the page', { exact: true }).tap();
  await p.waitForFunction(() => document.querySelector('#here')?.textContent === 'Times Square', null, { timeout: 90000 });
  await p.getByRole('button', { name: 'Man walking the puppy', exact: true }).first().evaluate(e => e.click()); await p.waitForTimeout(3000);
  const v0 = +(await p.locator('#scale').inputValue());
  fs.mkdirSync('shots', { recursive: true });
  for (const d of [0, -5, -9, -13, -17, -21, -25, -29]) {
    await p.locator('#scale').evaluate((el, x) => { el.value = x; el.dispatchEvent(new Event('input', { bubbles: true })); }, v0 + d);
    await p.waitForTimeout(900);
    for (let k = 0; k < 12; k++) { await p.locator('#view').screenshot({ path: `shots/d${-d}-${String(k).padStart(2, '0')}.png` }); await p.waitForTimeout(80); }
  }
  fs.writeFileSync('shots/log.txt', log.join('\n') || 'no errors');
  await b.close();
})();
