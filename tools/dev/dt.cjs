// Frame intervals during a glide of the zoom (no capture work in the page).
const { chromium, devices } = require('playwright');
(async () => { const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' }); const p = await b.newPage({ ...devices['iPhone 13'] });
  await p.goto(process.argv[2]); await p.waitForFunction(() => document.querySelector('#here')?.textContent === 'Times Square', null, { timeout: 60000 });
  const from = +process.argv[3], to = +process.argv[4], N = +(process.argv[5] || 120);
  await p.locator('#scale').evaluate((el, x) => { el.step = 'any'; el.value = x; el.dispatchEvent(new Event('input', { bubbles: true })); }, from); await p.waitForTimeout(4000);
  const r = await p.evaluate(({ from, to, N }) => new Promise(done => { const el = document.querySelector('#scale'); let n = 0, last = performance.now(); const out = [];
    const f = t => { const x = from + (to - from) * Math.min(1, n / N); el.value = x; el.dispatchEvent(new Event('input', { bubbles: true })); const nowT = performance.now(); out.push(Math.round(nowT - last)); last = nowT; n++; n < N + 10 ? requestAnimationFrame(f) : done(out); };
    requestAnimationFrame(f); }), { from, to, N });
  const s = [...r].sort((a, b) => a - b); console.log(r.join(' ')); console.log('median', s[s.length >> 1], 'p90', s[Math.floor(s.length * .9)], 'max', s[s.length - 1]); await b.close(); })();
