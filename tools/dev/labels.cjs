// node labels.cjs URL out.json from to step [pc]: sweeps the slider and records every fillText (text, alpha, x, y) per step
const { chromium, devices } = require('playwright'); const fs = require('fs');
(async () => { const [url, out, from, to, step, dev] = process.argv.slice(2);
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage(dev === 'pc' ? { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.5, reducedMotion: 'reduce' } : { ...devices['iPhone 13'], reducedMotion: 'reduce' });
  await p.addInitScript(() => {
    globalThis.__t = [];
    { const real = performance.now.bind(performance); let v = null; performance.now = () => v === null ? real() : v; globalThis.__vt = dt => { if (v === null) v = real(); v += dt; }; }
    { const P = CanvasRenderingContext2D.prototype, cr = P.clearRect, fr = P.fillRect;
      P.clearRect = function (x, y, w, h) { if (this.canvas.id === 'view' && x === 0 && y === 0 && w > 250 && h > 250 && Math.abs(w * (this.canvas.width / this.canvas.getBoundingClientRect().width) - this.canvas.width) < 3) globalThis.__t.push(['|']); return cr.apply(this, arguments); };
      P.fillRect = function (x, y, w, h) { if (this.canvas.id === 'view' && x === 0 && y === 0 && w > 250 && h > 250 && this.fillStyle === '#0c1512' && Math.abs(w * (this.canvas.width / this.canvas.getBoundingClientRect().width) - this.canvas.width) < 3) globalThis.__t.push(['|']); return fr.apply(this, arguments); }; }
    for (const k of ['fillText', 'strokeText']) { const o = CanvasRenderingContext2D.prototype[k];
      CanvasRenderingContext2D.prototype[k] = function (t, x, y, m) { if (this.canvas.id === 'view') { const m2 = this.getTransform(); globalThis.__t.push([k[0], String(t), Math.round((m2.a * x + m2.c * y + m2.e) / (this.canvas.width / this.canvas.getBoundingClientRect().width)), Math.round((m2.b * x + m2.d * y + m2.f) / (this.canvas.width / this.canvas.getBoundingClientRect().width)), +this.globalAlpha.toFixed(3)]); } return o.call(this, t, x, y, m); }; }
  });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(url); await p.waitForFunction(() => document.querySelector('#here')?.textContent === 'Times Square', null, { timeout: 120000 });
  const set = v => p.locator('#scale').evaluate((el, x) => { el.step = 'any'; el.value = x; el.dispatchEvent(new Event('input', { bubbles: true })); }, v);
  await set(+from); await p.waitForTimeout(3000);
  const res = {};
  for (let v = +from, i = 0; (+step > 0 ? v <= +to + 1e-9 : v >= +to - 1e-9); v = +from + (++i) * +step) {
    await p.evaluate(() => { globalThis.__t.length = 0; });
    await p.evaluate(() => globalThis.__vt(+(globalThis.STEPMS || 16.7))); await set(v); await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))); await p.waitForTimeout(+(process.env.WAIT || 60));
    res[v.toFixed(2)] = await p.evaluate(() => { const a = globalThis.__t; let i = a.length - 1; while (i >= 0 && a[i][0] !== '|') i--; const o = a.slice(i + 1); globalThis.__t.length = 0; return o; });
    if (i % 50 === 0) fs.writeFileSync(out, JSON.stringify(res));
  }
  fs.writeFileSync(out, JSON.stringify(res)); console.log('errors', errs.slice(0, 3)); await b.close(); })();
