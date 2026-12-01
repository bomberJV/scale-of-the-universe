// Records the walker in WebKit (iPhone 13) by reading the canvas back after each frame finishes,
// so asynchronous replay cannot show a half-drawn frame. Also logs frame times.
const { webkit, devices } = require('playwright');
const fs = require('fs');
(async () => {
  const b = await webkit.launch();
  const p = await b.newPage({ ...devices['iPhone 13'] });
  const log = [];
  p.on('pageerror', e => log.push('pageerror ' + e.message + '\n' + (e.stack || '')));
  p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') log.push(m.type() + ' ' + m.text()); });
  await p.goto(process.env.URL);
  await p.waitForFunction(() => document.querySelector('#here')?.textContent === 'Times Square', null, { timeout: 90000 });
  await p.getByRole('button', { name: 'Man walking the puppy', exact: true }).first().evaluate(e => e.click()); await p.waitForTimeout(3000);
  const v0 = +(await p.locator('#scale').inputValue());
  fs.mkdirSync('shots', { recursive: true });
  for (const d of [-5, -13, -17, -21, -25]) {
    await p.locator('#scale').evaluate((el, x) => { el.value = x; el.dispatchEvent(new Event('input', { bubbles: true })); }, v0 + d);
    await p.waitForTimeout(900);
    const times = await p.evaluate(() => new Promise(done => { const t = []; let last = performance.now(); const tick = now => { t.push(Math.round(now - last)); last = now; if (t.length < 30) requestAnimationFrame(tick); else done(t); }; requestAnimationFrame(tick); }));
    log.push(`d${-d} ${await p.locator('#width').textContent()} frame gaps ms: ${times.join(' ')}`);
    for (let k = 0; k < 16; k++) {
      const url = await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(document.querySelector('#view').toDataURL('image/png'))))));
      fs.writeFileSync(`shots/rb-d${-d}-${String(k).padStart(2, '0')}.png`, Buffer.from(url.split(',')[1], 'base64'));
      await p.waitForTimeout(50);
    }
  }
  fs.writeFileSync('shots/log.txt', log.join('\n') || 'no errors');
  await b.close();
})();
