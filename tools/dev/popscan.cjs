// node popscan.cjs URL outdir from to step [phone|pc] [day|night]
// Screenshots of the composed scene, including the WebGL street layer beneath #view.
// A stepped scan finds frames to inspect; it cannot prove an animation is smooth.
const { chromium, devices } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

async function run() {
  const [input, out, first, last, increment, device = 'phone', light = 'day'] = process.argv.slice(2);
  const from = Number(first), to = Number(last), step = Number(increment);
  if (!input || !out || ![from, to, step].every(Number.isFinite) || !step ||
      from < 0 || from > 1000 || to < 0 || to > 1000 || (to - from) * step < 0 ||
      !['phone', 'pc'].includes(device) || !['day', 'night'].includes(light)) {
    throw new Error('Usage: node popscan.cjs URL outdir from to step [phone|pc] [day|night]');
  }
  fs.mkdirSync(out, { recursive: true });
  const url = new URL(input);
  // The same date, at local noon or midnight in New York. Respect an explicit ?time=.
  if (!url.searchParams.has('time')) url.searchParams.set('time', light === 'day' ? '2026-12-04T17:00:00Z' : '2026-12-04T05:00:00Z');
  if (!url.searchParams.has('clock')) url.searchParams.set('clock', '43');
  const executablePath = process.env.CHROME_BIN || process.env.CHROME_PATH;
  const virtualClock = process.env.POP_VIRTUAL === '1';
  const browser = await chromium.launch({
    ...(executablePath ? { executablePath } : {}),
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
  });
  const report = {
    url: url.href, device, light, from, to, step,
    sourceCommit: process.env.SCALE_SOURCE_SHA || null,
    renderer: 'Chromium / SwiftShader (correctness only; no hardware performance claim)',
    softwareOverride: 'getContext ignores failIfMajorPerformanceCaveat; URL surface/fallback policy preserved',
    pacing: 'level 0 pinned in test harness', reducedMotion: true,
    clockMode: virtualClock ? 'virtual fades; real background work budgets' : 'real rendering clock; fixed sun/street; reduced motion',
    virtualStepMs: virtualClock ? Number(process.env.POP_STEP_MS || Math.abs(step) * 66.7) : null,
    waitMs: Number(process.env.WAIT || 60), warmMs: Number(process.env.POP_WARM_MS || 6000),
    settleMs: Number(process.env.POP_SETTLE_MS || 2000), samples: [], errors: [], failedRequests: []
  };
  const save = () => fs.writeFileSync(path.join(out, 'scan.json'), JSON.stringify(report, null, 2));
  const stage = name => { report.stage = name; save(); console.log(`${device} ${light}: ${name}`); };
  try {
    const page = await browser.newPage(device === 'pc' ? {
      viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.5, reducedMotion: 'reduce'
    } : { ...devices['iPhone 13'], reducedMotion: 'reduce' });
    page.setDefaultTimeout(120000);
    page.on('pageerror', error => report.errors.push({ kind: 'pageerror', message: error.message }));
    page.on('console', message => {
      if (message.type() === 'error') report.errors.push({ kind: 'console', message: message.text() });
    });
    page.on('requestfailed', request => report.failedRequests.push({ url: request.url(), error: request.failure()?.errorText }));
    page.on('response', response => {
      if (response.status() >= 400) report.failedRequests.push({ url: response.url(), status: response.status() });
    });
    // Software rendering must not lower quality during a correctness scan.
    // Wrap every new pacer before any surface is created; production files stay unchanged.
    await page.route('**/gpu/card.js*', async route => {
      const response = await route.fetch();
      const body = await response.text();
      // The initial level is already zero. pin(0) would call onStep before the
      // surface's construction has finished (some callbacks use later locals).
      await route.fulfill({ response, body: body + '\n;(() => { const make = studioCard.pacer; studioCard.pacer = options => { const p = make(options); p.pace.done = true; return p; }; })();\n' });
    });
    // Visual fades use a stepped clock, but background builders must retain their
    // real time budgets. Freezing their deadline clock would drain whole queues.
    if (virtualClock) await page.route(/\/home\/(?:red\/sizes|journey|galaxy)\.js(?:\?.*)?$/, async route => {
      const response = await route.fetch();
      let body = await response.text();
      if (/\/red\/sizes\.js(?:\?|$)/.test(route.request().url())) {
        body = body.replace('const spent = () => performance.now() >= DEADLINE;', 'const spent = () => globalThis.__popRealNow() >= DEADLINE;')
          .replace('DEADLINE = t0 + ms;', 'DEADLINE = globalThis.__popRealNow() + ms;');
      } else {
        body = body.replaceAll('const until=performance.now()', 'const until=globalThis.__popRealNow()')
          .replaceAll('performance.now()<until', 'globalThis.__popRealNow()<until');
      }
      await route.fulfill({ response, body });
    });
    await page.addInitScript(({ virtualClock }) => {
      const real = performance.now.bind(performance);
      globalThis.__popRealNow = real;
      let virtual = null;
      if (virtualClock) performance.now = () => virtual === null ? real() : virtual;
      globalThis.__popTick = dt => { if (!virtualClock) return; if (virtual === null) virtual = real(); virtual += dt; };
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, options) {
        if (kind === 'webgl' || kind === 'webgl2' || kind === 'experimental-webgl') {
          options = { ...(options || {}) }; delete options.failIfMajorPerformanceCaveat;
        }
        return get.call(this, kind, options);
      };
    }, { virtualClock });
    stage('loading page');
    await page.goto(url.href);
    stage('waiting for initial view');
    await page.waitForFunction(() => document.querySelector('#here')?.textContent === 'Times Square');
    await page.locator('.scene-window').scrollIntoViewIfNeeded();
    // The width is recorded in scan.json. Its DOM digits are not scene pop-in.
    await page.addStyleTag({ content: '.stage .hud, .column .sound { visibility: hidden !important; }' });
    const set = value => page.locator('#scale').evaluate((el, v) => {
      el.step = 'any'; el.value = String(v); el.dispatchEvent(new Event('input', { bubbles: true }));
    }, value);
    // Load the far surveys and let deferred galaxy pictures start before scanning.
    stage('warming far view');
    await set(1000);
    await page.waitForTimeout(report.warmMs);
    stage('settling first scan width');
    await set(from);
    await page.waitForTimeout(report.settleMs);
    report.viewport = page.viewportSize();
    report.scene = await page.locator('.scene-window').boundingBox();
    report.cardAtStart = await page.evaluate(() => typeof studioCard === 'undefined' ? [] : studioCard.report());
    stage('scanning');
    for (let i = 0; ; i++) {
      const value = from + i * step;
      if (step > 0 ? value > to + 1e-8 : value < to - 1e-8) break;
      const started = Date.now();
      await page.evaluate(dt => globalThis.__popTick(dt), report.virtualStepMs);
      await set(value);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      if (report.waitMs > 0) await page.waitForTimeout(report.waitMs);
      const drew = Date.now();
      const state = await page.evaluate(() => ({
        width: document.querySelector('#width')?.textContent,
        here: document.querySelector('#here')?.textContent,
        hasFrame: document.querySelector('#stage')?.classList.contains('has-frame'),
        skinTiles: typeof redSizes === 'undefined' ? null : redSizes.skinTiles?.(),
        card: typeof studioCard === 'undefined' ? [] : studioCard.report()
      }));
      const filename = `${String(i).padStart(5, '0')}-${value.toFixed(3)}.jpg`;
      // The window's bounds are fixed for this viewport. Page capture avoids a
      // locator's extra layout-stability frames while preserving all canvas layers.
      await page.screenshot({ path: path.join(out, filename), clip: report.scene, type: 'jpeg', quality: 88, scale: 'css' });
      const finished = Date.now();
      report.samples.push({ value, file: filename, ...state, harnessMs: { renderWait: drew - started, capture: finished - drew } });
      if (process.env.POP_TRACE) console.log(`${value}: wait ${drew - started}ms, capture ${finished - drew}ms`);
      if (!state.hasFrame) report.errors.push({ kind: 'missing-frame', value });
      if (i % 50 === 0) { save(); console.log(`${device} ${light}: ${value.toFixed(2)} / ${to}: ${state.width}`); }
    }
    report.complete = true;
    save();
    console.log(JSON.stringify({ samples: report.samples.length, errors: report.errors.length, failedRequests: report.failedRequests.length, out }));
    if (report.errors.some(e => e.kind !== 'console' || /Scale scene could not draw/.test(e.message))) process.exitCode = 1;
  } catch (error) {
    report.errors.push({ kind: 'harness', message: String(error.stack || error) });
    save();
    throw error;
  } finally {
    await browser.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
