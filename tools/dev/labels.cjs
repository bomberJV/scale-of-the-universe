// node labels.cjs URL out.json from to step [pc]
// Records text on both the native canvas and the graphics-card stand-in. CHROME_BIN is
// optional; without it use Playwright's installed Chromium. Software rendering is for
// correctness only. A sidecar out.meta.json records the actual frame size and coverage.
const { chromium, devices } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

async function run() {
  const [url, out, rawFrom, rawTo, rawStep, dev] = process.argv.slice(2);
  const from = Number(rawFrom), to = Number(rawTo), step = Number(rawStep);
  if (!url || !out || ![from, to, step].every(Number.isFinite) || step === 0 || (to - from) * step < 0) {
    throw Error('Usage: node labels.cjs URL out.json from to step [pc] (step must move toward to)');
  }
  const waitMs = Number(process.env.WAIT || 60), stepMs = Number(process.env.STEPMS || 16.7);
  const capture = process.env.CAPTURE, captureFrom = Number(process.env.CAPTURE_FROM ?? Math.min(from, to)), captureTo = Number(process.env.CAPTURE_TO ?? Math.max(from, to));
  if (!Number.isFinite(waitMs) || waitMs < 0 || !Number.isFinite(stepMs) || stepMs <= 0) throw Error('WAIT and STEPMS must be finite positive durations');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  if (capture) fs.mkdirSync(capture, { recursive: true });
  const metaPath = out.replace(/\.json$/i, '') + '.meta.json';
  const viewport = dev === 'pc'
    ? { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.5, reducedMotion: 'reduce' }
    : { ...devices['iPhone 13'], reducedMotion: 'reduce' };
  const meta = { url, from, to, step, device: dev === 'pc' ? 'pc' : 'phone', waitMs, stepMs, sourceCommit: process.env.SCALE_SOURCE_SHA || null, completed: false, samples: 0, errors: [] };
  const res = {};
  let browser, page;
  const save = () => {
    fs.writeFileSync(out, JSON.stringify(res));
    fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2) + '\n');
  };
  try {
    browser = await chromium.launch({
      ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {}),
      args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
    });
    meta.browser = browser.version();
    page = await browser.newPage(viewport);
    page.on('pageerror', error => meta.errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error' && message.text().includes('Scale scene could not draw')) meta.errors.push(message.text()); });
    // Freezing animation time must not freeze the renderer's work budgets: otherwise a
    // two-millisecond skin-tile job or six-millisecond galaxy job runs its whole queue
    // in one frame. Only deadline checks use the preserved real clock in this harness.
    meta.realTimeBudgets = [];
    meta.headlessCorrectnessShim = true;
    await page.route(/\/gpu\/card\.js(?:\?|$)/, async route => {
      const response = await route.fetch();
      const source = await response.text();
      // The pacer starts at level zero; stop its software-renderer timing experiment
      // without invoking onStep during a surface's initialization.
      await route.fulfill({ response, body: source + '\n{ const makePacer = studioCard.pacer; studioCard.pacer = function (...args) { const p = makePacer.apply(this, args); p.pace.done = true; return p; }; }\n' });
    });
    await page.route(/\/home\/(?:red\/sizes|journey|galaxy)\.js(?:\?|$)/, async route => {
      const response = await route.fetch();
      let source = await response.text(), patched = source;
      if (/\/red\/sizes\.js(?:\?|$)/.test(route.request().url())) {
        patched = patched.replace('const spent = () => performance.now() >= DEADLINE;', 'const spent = () => globalThis.__labelRealNow() >= DEADLINE;')
          .replace('DEADLINE = t0 + ms;', 'DEADLINE = globalThis.__labelRealNow() + ms;');
      } else {
        patched = patched.replaceAll('const until=performance.now()', 'const until=globalThis.__labelRealNow()')
          .replaceAll('performance.now()<until', 'globalThis.__labelRealNow()<until');
      }
      if (patched !== source) meta.realTimeBudgets.push(new URL(route.request().url()).pathname);
      await route.fulfill({ response, body: patched });
    });
    await page.addInitScript(() => {
      const context = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, options) {
        if (/^(webgl2?|experimental-webgl)$/.test(kind)) { options = { ...options }; delete options.failIfMajorPerformanceCaveat; }
        return context.call(this, kind, options);
      };
      globalThis.__t = [];
      globalThis.__labelFrames = 0;
      // `card` counts calls through the card facade, including text it deliberately
      // delegates to Canvas2D (for example, slightly unequal x/y pixel scales).
      globalThis.__labelCounts = { native: 0, card: 0, cardAtlas: 0, cardFallback: 0 };
      globalThis.__labelFacadeDepth = 0;
      const real = performance.now.bind(performance); let virtual = null;
      globalThis.__labelRealNow = real;
      performance.now = () => virtual === null ? real() : virtual;
      globalThis.__vt = dt => { if (virtual === null) virtual = real(); virtual += dt; };
      globalThis.__labelRecord = (ctx, kind, text, x, y, source) => {
        if (ctx.canvas.id !== 'view') return;
        const m = ctx.getTransform(), rect = ctx.canvas.getBoundingClientRect();
        const dx = ctx.canvas.width / rect.width, dy = ctx.canvas.height / rect.height;
        globalThis.__t.push([kind, String(text), Math.round((m.a * x + m.c * y + m.e) / dx), Math.round((m.b * x + m.d * y + m.f) / dy), +ctx.globalAlpha.toFixed(3)]);
        globalThis.__labelCounts[source]++;
      };
      const P = CanvasRenderingContext2D.prototype;
      for (const method of ['clearRect', 'fillRect']) {
        const original = P[method];
        P[method] = function (x, y, w, h) {
          if (this.canvas.id === 'view' && x === 0 && y === 0 && w > 250 && h > 250
              && (method === 'clearRect' || this.fillStyle === '#0c1512')
              && Math.abs(w - this.canvas.getBoundingClientRect().width) < 3) {
            globalThis.__t.push(['|']); globalThis.__labelFrames++;
          }
          return original.apply(this, arguments);
        };
      }
      for (const method of ['fillText', 'strokeText']) {
        const original = P[method];
        P[method] = function (text, x, y) {
          if (globalThis.__labelFacadeDepth && this.canvas.id === 'view') globalThis.__labelCounts.cardFallback++;
          else globalThis.__labelRecord(this, method[0], text, x, y, 'native');
          return original.apply(this, arguments);
        };
      }
    });
    await page.goto(url);
    await page.waitForFunction(() => document.querySelector('#here')?.textContent === 'Times Square' && document.querySelector('#stage')?.classList.contains('has-frame'), null, { timeout: 120000 });
    // pullback.js creates its surface on the first cosmic view, after the initial street.
    // Record facade calls before its atlas-or-native decision. The atlas hook alone is
    // insufficient: rounded backing dimensions can give a slightly anisotropic transform,
    // which sends every label through native text. Keep those paths as separate counts.
    meta.coverageMethod = 'native canvas plus card facade; cardAtlas and cardFallback identify the facade text path';
    meta.cardHook = await page.evaluate(() => {
      if (typeof studioCanvas2D === 'undefined') return false;
      const create = studioCanvas2D.surface, wrapped = new WeakSet(), apis = new WeakSet();
      studioCanvas2D.surface = function (...args) {
        const surface = create.apply(this, args);
        if (!surface || wrapped.has(surface)) return surface;
        wrapped.add(surface);
        const begin = surface.begin;
        surface.begin = function (ctx, hooks = {}) {
          if (ctx.canvas.id !== 'view') return begin.call(this, ctx, hooks);
          const api = begin.call(this, ctx, { ...hooks, text(c, text, x, y, maxWidth) {
            globalThis.__labelCounts.cardAtlas++;
            hooks.text?.(c, text, x, y, maxWidth);
          } });
          if (!apis.has(api)) {
            apis.add(api);
            for (const method of ['fillText', 'strokeText']) {
              const original = api[method];
              api[method] = function (text, x, y) {
                globalThis.__labelRecord(this, method[0], text, x, y, 'card');
                globalThis.__labelFacadeDepth++;
                try { return original.apply(this, arguments); }
                finally { globalThis.__labelFacadeDepth--; }
              };
            }
          }
          return api;
        };
        return surface;
      };
      return true;
    });
    meta.frame = await page.locator('#view').evaluate(canvas => {
      const r = canvas.getBoundingClientRect();
      return { width: r.width, height: r.height, pixels: [canvas.width, canvas.height], devicePixelRatio };
    });
    const set = value => page.locator('#scale').evaluate((el, x) => { el.step = 'any'; el.value = x; el.dispatchEvent(new Event('input', { bubbles: true })); }, value);
    await set(from); await page.waitForTimeout(3000);
    for (let value = from, i = 0; step > 0 ? value <= to + 1e-9 : value >= to - 1e-9; value = from + (++i) * step) {
      const previous = await page.evaluate(dt => { globalThis.__t.length = 0; globalThis.__vt(dt); return globalThis.__labelFrames; }, stepMs);
      await set(value);
      await page.waitForFunction(n => globalThis.__labelFrames > n, previous, { timeout: 30000 });
      if (waitMs) await page.waitForTimeout(waitMs);
      res[value.toFixed(2)] = await page.evaluate(() => {
        const a = globalThis.__t; let i = a.length - 1;
        while (i >= 0 && a[i][0] !== '|') i--;
        const out = a.slice(i + 1); globalThis.__t.length = 0; return out;
      });
      meta.samples++;
      if (capture && value >= captureFrom && value <= captureTo) {
        const clip = await page.locator('#view').evaluate(canvas => { const r = canvas.getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height }; });
        await page.screenshot({ path: path.join(capture, value.toFixed(2) + '.png'), clip });
      }
      if (i % 25 === 0) save();
    }
    meta.coverage = await page.evaluate(() => ({ ...globalThis.__labelCounts, frames: globalThis.__labelFrames, surfaces: typeof studioCard === 'undefined' ? [] : studioCard.report() }));
    // Require facade coverage, not atlas coverage: a valid facade can draw all its text
    // through the native fallback. The path counts make that distinction reviewable.
    if (process.env.EXPECT_CARD_TEXT === '1' && !meta.coverage.card) throw Error('Expected card-facade text was not observed; this run does not cover pullback labels');
    if (meta.errors.length) throw Error(meta.errors.slice(0, 3).join('; '));
    meta.completed = true;
    console.log(JSON.stringify({ samples: meta.samples, frame: meta.frame, coverage: meta.coverage, errors: meta.errors }));
  } catch (error) {
    meta.errors.push(error.message);
    throw error;
  } finally {
    save();
    await browser?.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
