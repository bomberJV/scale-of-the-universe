// Records the walker in WebKit (iPhone 13) over time at several zooms, with console errors.
const { webkit, devices } = require('playwright');
const fs = require('fs');
async function run(tag, url) {
  const b = await webkit.launch();
  const p = await b.newPage({ ...devices['iPhone 13'] });
  const log = [];
  p.on('pageerror', e => log.push('pageerror ' + e.message + '\n' + (e.stack || '')));
  p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') log.push(m.type() + ' ' + m.text()); });
  await p.goto(url);
  if ((await p.title()).includes('External Content Notice')) await p.getByText('Open the page', { exact: true }).tap();
  await p.waitForFunction(() => document.querySelector('#here')?.textContent === 'Times Square', null, { timeout: 90000 });
  await p.getByRole('button', { name: 'Man walking the puppy', exact: true }).first().evaluate(e => e.click()); await p.waitForTimeout(3000);
  const v0 = +(await p.locator('#scale').inputValue());
  fs.mkdirSync('shots', { recursive: true });
  for (const d of [-5, -13, -17, -21]) {
    await p.locator('#scale').evaluate((el, x) => { el.value = x; el.dispatchEvent(new Event('input', { bubbles: true })); }, v0 + d);
    await p.waitForTimeout(900);
    for (let k = 0; k < 20; k++) { await p.locator('#view').screenshot({ path: `shots/${tag}-d${-d}-${String(k).padStart(2, '0')}.png` }); await p.waitForTimeout(60); }
  }
  fs.writeFileSync(`shots/${tag}-log.txt`, log.join('\n') || 'no errors');
  await b.close();
}
(async () => { await run('gl', process.env.URL); await run('nogl', process.env.URL + '?nogl'); })();
