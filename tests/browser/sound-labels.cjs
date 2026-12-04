// The phone sound control must leave both reported cosmic captions readable (#533).
// SCALE_TEST_URL accepts the served scale/ directory or a built phone.html preview.
// Run with --webkit for Apple's preview check; CHROME_BIN can select Chromium.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium, webkit } = require('playwright');

async function run() {
  const apple = process.argv.includes('--webkit'), engine = apple ? webkit : chromium;
  const browser = await engine.launch(apple ? {} : {
    ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {}),
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  const output = path.resolve(process.env.SOUND_LABEL_OUT || 'test-results/sound-labels');
  await fs.mkdir(output, { recursive: true });
  const report = { browser: apple ? 'webkit' : 'chromium', cases: [], errors: [] };
  try {
    const page = await browser.newPage({ viewport: { width: 428, height: 926 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
    page.on('pageerror', e => report.errors.push(e.message));
    page.on('console', m => { if (m.text().includes('Scale scene could not draw')) report.errors.push(m.text()); });
    await page.addInitScript(() => {
      // Software WebGL is useful for correctness, while the page keeps its Safari policy.
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, options) {
        if (/^webgl/.test(kind)) { options = { ...options }; delete options.failIfMajorPerformanceCaveat; }
        return get.call(this, kind, options);
      };
      window.soundLabelRectReads = 0;
      const bounds = Element.prototype.getBoundingClientRect;
      Element.prototype.getBoundingClientRect = function () {
        if (this.id === 'sound' || this.id === 'view') window.soundLabelRectReads++;
        return bounds.call(this);
      };
    });
    const url = new URL(process.env.SCALE_TEST_URL || 'http://127.0.0.1:4173/scale/');
    url.searchParams.set('full', 'all');
    await page.goto(url.href);
    if ((await page.title()).includes('External Content Notice')) await page.getByText('Open the page', { exact: true }).tap();
    await page.waitForFunction(() => document.querySelector('#stage')?.classList.contains('has-frame'), null, { timeout: 120000 });
    await page.evaluate(() => {
      const original = cosmicZoom.draw;
      window.soundLabelOriginal = original;
      window.soundLabelFrames = [];
      cosmicZoom.draw = function (ctx, w, h, ...args) {
        const frame = { time: performance.now(), slider: Number(document.querySelector('#scale').value), size: [w, h], reserved: args[11] || [], labels: [] };
        const fill = ctx.fillText;
        ctx.fillText = function (text, x, y, ...rest) {
          if (text === 'Sagittarius arm' || text === '10,000 light-years') {
            const m = this.measureText(text), t = this.getTransform();
            const sx = document.querySelector('#view').width / w, sy = document.querySelector('#view').height / h;
            const points = [[x - m.actualBoundingBoxLeft, y - m.actualBoundingBoxAscent], [x + m.actualBoundingBoxRight, y + m.actualBoundingBoxDescent]]
              .map(([px, py]) => [(t.a * px + t.c * py + t.e) / sx, (t.b * px + t.d * py + t.f) / sy]);
            frame.labels.push({ text, alpha: this.globalAlpha, x, y,
              box: [points[0][0] - 1.3, points[0][1] - 1.3, points[1][0] + 1.3, points[1][1] + 1.3] });
          }
          return fill.call(this, text, x, y, ...rest);
        };
        try { return original.call(this, ctx, w, h, ...args); }
        finally { ctx.fillText = fill; window.soundLabelFrames.push(frame); }
      };
      document.querySelector('#scale').step = 'any';
      window.soundLabelTick = async (value, count = 1) => {
        const slider = document.querySelector('#scale');
        const target = value === null ? Number(slider.value) : value;
        for (let i = 0; i < count; i++) {
          // readout() rounds the visible slider; keep this exact test width on each redraw.
          slider.value = String(target);
          slider.dispatchEvent(new Event('input', { bubbles: true }));
          await new Promise(requestAnimationFrame);
        }
      };
      document.querySelector('#stage').scrollIntoView({ block: 'start' });
    });
    const intersects = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
    async function inspect(value, state, wanted) {
      await page.evaluate(value => soundLabelTick(value, 12), value);
      const result = await page.evaluate(() => {
        const c = document.querySelector('#view').getBoundingClientRect(), b = document.querySelector('#sound').getBoundingClientRect();
        return { frame: soundLabelFrames.at(-1), button: [b.left - c.left, b.top - c.top, b.right - c.left, b.bottom - c.top],
          buttonText: document.querySelector('#sound').textContent, pressed: document.querySelector('#sound').getAttribute('aria-pressed') };
      });
      const [w, h] = result.frame.size;
      const label = result.frame.labels.find(l => l.text === wanted && l.alpha > .2 && l.box.every(Number.isFinite) &&
        l.box[2] > l.box[0] && l.box[3] > l.box[1] && l.box[0] >= 0 && l.box[1] >= 0 && l.box[2] <= w && l.box[3] <= h);
      assert.equal(result.frame.slider, value, 'the captured frame uses the exact requested slider value');
      result.wanted = wanted; result.visible = !!label; result.overlap = !!label && intersects(label.box, result.button);
      report.cases.push({ value, state, ...result });
      await fs.writeFile(path.join(output, 'report.json'), JSON.stringify(report, null, 2) + '\n');
      console.log('sound label sample', JSON.stringify({ value, state, visible: result.visible, overlap: result.overlap, label, button: result.button }));
      await page.screenshot({ path: path.join(output, `${state}-${value}.png`), timeout: 45000 });
      return result;
    }
    const inactive882 = await inspect(882, 'inactive', 'Sagittarius arm');
    assert.equal(inactive882.buttonText, 'Enable sound');
    assert.equal(inactive882.pressed, 'false');
    await page.evaluate(() => { window.soundLabelTransitionStart = soundLabelFrames.length; });
    // Small steps exercise the existing glides between the two reported widths.
    for (const value of [882.25, 882.5, 882.75, 883, 883.25, 883.5, 883.75, 884, 884.25, 884.5, 884.75, 885, 885.1]) await page.evaluate(value => soundLabelTick(value, 2), value);
    await inspect(885.1, 'inactive', '10,000 light-years');
    report.transition = await page.evaluate(() => soundLabelFrames.slice(soundLabelTransitionStart));
    report.transitionOverlaps = report.transition.flatMap(frame => frame.labels.filter(l => l.alpha > .1 && intersects(l.box, inactive882.button)).map(label => ({ slider: frame.slider, time: frame.time, ...label })));

    await page.locator('#sound').tap();
    await page.waitForFunction(() => document.querySelector('#sound').getAttribute('aria-pressed') === 'true', null, { timeout: 30000 });
    await inspect(885.1, 'active', '10,000 light-years');
    await inspect(882, 'active', 'Sagittarius arm');
    const reads = await page.evaluate(() => soundLabelRectReads);
    await page.evaluate(() => soundLabelTick(null, 8));
    report.stableFrameLayoutReads = await page.evaluate(before => soundLabelRectReads - before, reads);

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.evaluate(() => document.querySelector('#stage').scrollIntoView({ block: 'start' }));
    await page.evaluate(() => soundLabelTick(882, 12));
    report.desktop = await page.evaluate(() => {
      const c = document.querySelector('#view').getBoundingClientRect(), b = document.querySelector('#sound').getBoundingClientRect();
      return { reserved: soundLabelFrames.at(-1).reserved, overlapsCanvas: b.left < c.right && b.right > c.left && b.top < c.bottom && b.bottom > c.top };
    });
    // The homepage's original argument list remains valid and still paints a scene.
    report.originalCaller = await page.evaluate(() => {
      const canvas = document.createElement('canvas'); canvas.width = 640; canvas.height = 400;
      const ctx = canvas.getContext('2d');
      const width = soundLabelOriginal(ctx, 640, 400, 0, .7, null, 0, 1, 0, null, null, 1);
      const pixels = ctx.getImageData(0, 0, 640, 400).data;
      return { width, painted: pixels.some((v, i) => i % 4 === 3 && v > 0) };
    });
    await fs.writeFile(path.join(output, 'report.json'), JSON.stringify(report, null, 2) + '\n');
    assert.deepEqual(report.errors, []);
    assert.ok(report.cases.every(c => c.visible && !c.overlap), JSON.stringify(report.cases));
    assert.deepEqual(report.transitionOverlaps, [], 'painted intermediate captions stay clear of the sound control');
    assert.equal(report.stableFrameLayoutReads, 0, 'ordinary drawing does not read the control/canvas layout');
    assert.equal(report.desktop.overlapsCanvas, false);
    assert.deepEqual(report.desktop.reserved, []);
    assert.equal(typeof report.originalCaller.width, 'string');
    assert.equal(report.originalCaller.painted, true);
    console.log('sound labels: ok', JSON.stringify(report.cases.map(c => ({ value: c.value, state: c.state, label: c.frame.labels.find(l => l.text === c.wanted), button: c.button }))));
  } finally { await browser.close(); }
}
run().catch(error => { console.error(error); process.exit(1); });
