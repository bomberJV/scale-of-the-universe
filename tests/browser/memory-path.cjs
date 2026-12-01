// Follow a visitor's path (Times Square → out to Earth → back down → the honey bee and into it)
// in a phone-sized page and log, at each step, errors, crashes and the browser's memory.
// Usage: SCALE_TEST_URL=... node tests/browser/memory-path.cjs [--webkit]
const { chromium, webkit, devices } = require('playwright');
const { execSync } = require('child_process');
const WEBKIT = process.argv.includes('--webkit'), url = process.env.SCALE_TEST_URL;
const rss = () => {
  try {
    const rows = execSync('ps -axo rss=,args=', { encoding: 'utf8', maxBuffer: 1e7 }).trim().split('\n').map(l => l.trim().split(/\s+(.+)/));
    const pick = rows.filter(([, c]) => /WebContent|WebProcess|GPUProcess|--type=(renderer|gpu-process)/i.test(c || ''));
    return pick.reduce((n, [k]) => n + +k, 0) / 1024 | 0;
  } catch { return -1; }
};
const top = () => { try { return execSync('ps -axo rss=,args= | sort -rn | head -6 | cut -c1-110', { encoding: 'utf8' }).trim().replace(/\n/g, ' | '); } catch { return ''; } };
(async () => {
  const browser = await (WEBKIT ? webkit : chromium).launch(WEBKIT ? {} : { executablePath: process.env.CHROME || undefined });
  const page = await browser.newPage({ ...devices['iPhone 13'] });
  let crashed = false; const errors = [];
  page.on('crash', () => { crashed = true; console.log('PAGE CRASHED'); });
  page.on('pageerror', e => errors.push(e.message.slice(0, 300)));
  await page.goto(url + (url.includes('?') ? '&' : '?') + 'time=2026-12-01T09:20:00Z');
  await page.waitForFunction(() => document.querySelector('#here')?.textContent === 'Times Square', null, { timeout: 90000 });
  const slider = page.locator('#scale');
  const set = v => slider.evaluate((el, x) => { el.value = x; el.dispatchEvent(new Event('input', { bubbles: true })); }, v);
  const stop = async name => { await page.getByRole('button', { name, exact: true }).first().evaluate(e => e.click()); await page.waitForTimeout(3500); return +(await slider.inputValue()); };
  const log = async label => {
    const s = crashed ? {} : await page.evaluate(() => ({ here: document.querySelector('#here')?.textContent })).catch(() => ({ dead: true }));
    console.log(label.padEnd(26), 'rss', String(rss()).padStart(5), 'MB', JSON.stringify(s), errors.length ? 'errors: ' + errors.splice(0).join(' / ') : '');
  };
  await log('start');
  const ts = await stop('Times Square'); await log('Times Square');
  const earth = await stop('Earth'); await log('Earth');
  for (let v = earth; v >= ts && !crashed; v -= 6) { await set(v); await page.waitForTimeout(450); }
  await log('down to Times Square');
  const bee = await stop('Honey bee'); await log('Honey bee');
  for (let i = 1; i <= 40 && !crashed; i++) { await set(bee - i); await page.waitForTimeout(450); if (i % 5 === 0) await log('bee -' + i); }
  console.log('top processes:', top());
  await browser.close();
  if (crashed) process.exit(1);
})().catch(e => { console.error(e); process.exit(1); });
