// A continuous zoom from 7 m down to 2.5 cm (the approach to the walker's hand), the frame a little
// narrower every frame as in a pinch, with the time each frame's street took recorded.
//
//   SCALE_TEST_URL=http://127.0.0.1:4173/scale/ node tests/browser/dive-frames.cjs [--phone] [--noon] [--field] [--frames=600]
//
// The time is JavaScript wall time inside city() for the frame (the street, or the blurred street
// and the walker and his dog), less every drawImage and the WebGL building field, which are GPU
// work: in a headless browser they run in software and say nothing about a phone. By default the
// building field is not rendered at all (it reports that it was), so frames come at the full rate
// and the JavaScript is timed warm; --field renders it. Prints the median, the worst frames and
// where they fell, by band of width, and fails if a pass is far over its budget.
const assert = require('node:assert/strict');
const { chromium, devices } = require('playwright');

const args = process.argv.slice(2), has = name => args.includes('--' + name);
const frames = +(args.find(a => a.startsWith('--frames=')) || '').slice(9) || 600;
const wrap = (file, body) => `import * as M from './${file}?orig';\nexport * from './${file}?orig';\nconst T = globalThis.__dive;\n${body}`;
const WRAPS = {
  'city.js': wrap('city.js', `export function city(...a) {
    const f0 = T.field, i0 = T.img, w0 = T.walker, t0 = performance.now();
    const r = M.city(...a);
    if (T.on) T.calls.push([T.frame, a[11] || 'full', performance.now() - t0 - (T.field - f0) - (T.img - i0), a[3], T.walker - w0]);
    return r;
  }`),
  'building-field.js': wrap('building-field.js', `export function drawBuildingField(...a) { if (T.stub) return true; const t0 = performance.now(), i0 = T.img; try { return M.drawBuildingField(...a); } finally { T.field += performance.now() - t0 - (T.img - i0); } }`),
  'dog-walker.js': wrap('dog-walker.js', `export function drawWalker(...a) { const t0 = performance.now(); try { return M.drawWalker(...a); } finally { T.walker += performance.now() - t0; } }`),
};
const stats = xs => { const s = [...xs].sort((a, b) => a - b), q = p => s[Math.min(s.length - 1, Math.floor(p * s.length))]; return { n: s.length, low: q(.2), med: q(.5), p95: q(.95), max: s[s.length - 1] }; };
const width = W => W < 1 ? (W * 100).toPrecision(2) + ' cm' : W.toPrecision(2) + ' m';

(async () => {
  const browser = await chromium.launch(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {});
  try {
    const context = await browser.newContext(has('phone') ? { ...devices['iPhone 13'] } : { viewport: { width: 1400, height: 900 } });
    await context.addInitScript(stub => {
      const T = globalThis.__dive = { field: 0, img: 0, walker: 0, calls: [], frame: 0, on: false, stub, each: null };
      const P = CanvasRenderingContext2D.prototype, draw = P.drawImage;
      P.drawImage = function (...a) { const t0 = performance.now(); try { return draw.apply(this, a); } finally { T.img += performance.now() - t0; } };
      const tick = () => { T.frame++; if (T.each) T.each(); requestAnimationFrame(tick); }; requestAnimationFrame(tick);
    }, !has('field'));
    for (const [file, body] of Object.entries(WRAPS)) await context.route(u => u.pathname.endsWith('/scale/' + file), route => new URL(route.request().url()).searchParams.has('orig') ? route.continue() : route.fulfill({ contentType: 'text/javascript', body }));
    const page = await context.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const base = process.env.SCALE_TEST_URL || 'http://127.0.0.1:4173/scale/';
    await page.goto(`${base}?time=${has('noon') ? '2026-12-01T17:00:00Z' : '2026-12-02T03:30:00Z'}&watchdog=off`);
    await page.waitForFunction(() => document.querySelector('#here')?.textContent === 'Times Square', null, { timeout: 60000 });
    // The slider's value for a width: two readings give its scale (it is even in the logarithm).
    const slider = page.locator('#scale');
    await slider.evaluate(el => { el.step = 'any'; });
    const set = v => slider.evaluate((el, x) => { el.value = x; el.dispatchEvent(new Event('input', { bubbles: true })); }, v);
    const widthAt = async v => { await page.evaluate(() => { globalThis.__dive.calls = []; globalThis.__dive.on = true; }); await set(v); await page.waitForTimeout(2500); return page.evaluate(() => { const T = globalThis.__dive; T.on = false; return T.calls.at(-1)[3]; }); };
    const wa = await widthAt(570), wb = await widthAt(540), per = Math.log10(wa / wb) / 30, valueFor = W => 540 + Math.log10(W / wb) / per;
    const from = valueFor(7), to = valueFor(.025);
    await set(from); await page.waitForTimeout(3000);
    await page.evaluate(([from, to, n]) => new Promise(done => {
      const T = globalThis.__dive, el = document.querySelector('#scale'); T.calls = []; T.on = true; let k = 0;
      T.each = () => { el.value = from + (to - from) * Math.min(1, k / n); el.dispatchEvent(new Event('input', { bubbles: true })); if (k++ > n + 40) { T.on = false; T.each = null; done(); } };
    }), [from, to, frames]);
    const calls = await page.evaluate(() => globalThis.__dive.calls);
    assert.deepEqual(errors, [], 'no errors while zooming');
    // One row for each frame drawn: the street's JavaScript, the width, and which passes ran.
    const byFrame = new Map();
    for (const [frame, layer, ms, W, walker] of calls) { const e = byFrame.get(frame) || { ms: 0, W, passes: [], walker: 0 }; e.ms += ms; e.passes.push(layer); e.walker += walker; byFrame.set(frame, e); }
    const rows = [...byFrame.values()], all = stats(rows.map(r => r.ms));
    console.log(`${has('phone') ? 'phone' : 'desktop'}, ${has('noon') ? 'noon' : 'night'}: ${rows.length} frames from ${width(rows[0].W)} to ${width(rows.at(-1).W)}`);
    console.log(`street JavaScript a frame: median ${all.med.toFixed(1)} ms, 95th percentile ${all.p95.toFixed(1)}, worst ${all.max.toFixed(1)} (${(all.max / all.med).toFixed(1)} times the median)`);
    const bands = [[3, 9], [1, 3], [.54, 1], [.2, .54], [.06, .2], [.02, .06]], report = [];
    for (const [lo, hi] of bands) {
      const in_ = rows.filter(r => r.W >= lo && r.W < hi); if (!in_.length) continue;
      const s = stats(in_.map(r => r.ms)), over = in_.filter(r => r.ms > 2 * s.med), pass = l => { const xs = calls.filter(c => c[1] === l && c[3] >= lo && c[3] < hi).map(c => c[2]); return xs.length ? stats(xs) : null; };
      const full = pass('full'), back = pass('nopair'), pair = pass('pair'), walker = stats(in_.filter(r => r.walker > 0).map(r => r.walker).concat(0));
      console.log(`  ${String(lo).padStart(4)} to ${String(hi).padEnd(4)} m: ${String(s.n).padStart(4)} frames, median ${s.med.toFixed(1).padStart(5)} ms, worst ${s.max.toFixed(1).padStart(6)}, over twice the median: ${String(over.length).padStart(3)}` +
        (full ? ` | whole street ${full.med.toFixed(1)}` : '') + (back ? ` | blurred street ${back.med.toFixed(1)} (drawn in ${back.n} of ${pair ? pair.n : 0} frames)` : '') + (pair ? ` | walker and dog alone ${pair.med.toFixed(1)}` : '') + ` | walker ${walker.med.toFixed(1)}`);
      report.push({ lo, hi, s, full, back, pair, over: over.length });
    }
    const worst = [...rows].sort((a, b) => b.ms - a.ms).slice(0, 8).map(r => `${r.ms.toFixed(0)} ms at ${width(r.W)} (${r.passes.join('+')})`);
    console.log('  slowest frames: ' + worst.join(', '));
    // Budgets, loose enough for a shared machine: the pass that draws the walker and his dog alone
    // must stay cheap, and the whole street close in must not creep back up.
    for (const r of report) {
      // (A band the pass only just reaches has a frame or two, its first and slowest: no median to hold to a budget.)
      if (r.pair && r.pair.n >= 5) assert.ok(r.pair.med < 12, `the walker and dog alone take ${r.pair.med.toFixed(1)} ms between ${r.lo} and ${r.hi} m (budget 12)`);
      if (r.full && r.hi <= 3) assert.ok(r.full.med < 45, `the whole street takes ${r.full.med.toFixed(1)} ms between ${r.lo} and ${r.hi} m (budget 45)`);
    }
    await context.close();
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
