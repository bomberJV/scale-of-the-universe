// node popscan.cjs URL outdir from to step  -- stepped zoom, one JPEG per step (phone, css scale)
const { chromium, devices } = require('playwright'); const fs = require('fs');
(async () => { const [url, out, from, to, step] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ ...devices['iPhone 13'], reducedMotion: 'reduce' });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(url); await p.waitForFunction(() => document.querySelector('#here')?.textContent === 'Times Square', null, { timeout: 90000 });
  const set = v => p.locator('#scale').evaluate((el, x) => { el.step = 'any'; el.value = x; el.dispatchEvent(new Event('input', { bubbles: true })); }, v);
  await set(+from); await p.waitForTimeout(4000);
  const log = [];
  for (let v = +from, i = 0; (+step > 0 ? v <= +to : v >= +to); v += +step, i++) {
    await set(v); await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))); await p.waitForTimeout(250);
    const name = `${out}/${v.toFixed(2).padStart(7, '0')}.jpg`;
    await p.screenshot({ path: name, type: 'jpeg', quality: 80, scale: 'css' });
    if (i % 40 === 0) { log.push(`${v.toFixed(2)} ${await p.locator('#width').textContent()}`); fs.writeFileSync(out + '/widths.txt', log.join('\n')); }
  }
  fs.writeFileSync(out + '/errors.txt', errs.join('\n')); await b.close(); })();
