// Run against the standalone page or the copy served by the website.
const assert = require('node:assert/strict');
const { chromium, webkit, devices } = require('playwright');

async function run() {
  const useWebKit = process.argv.includes('--webkit');
  const mobile = useWebKit || process.argv.includes('--phone');
  const browser = await (useWebKit ? webkit : chromium).launch(
    process.env.CHROME_BIN && !useWebKit ? { executablePath: process.env.CHROME_BIN } : {}
  );
  try {
    const page = await browser.newPage({
      ...(mobile ? devices['iPhone 13'] : { viewport: { width: 1160, height: 860 } }),
      reducedMotion: 'reduce'
    });
    const errors = [], samples = new Set();
    page.on('pageerror', error => errors.push(error.message));
    page.on('response', response => {
      if (/\/audio\/[^/]+\.mp3$/.test(response.url())) {
        if (response.ok()) samples.add(new URL(response.url()).pathname.split('/').at(-1));
        else errors.push(response.status() + ' ' + response.url());
      }
    });
    await page.addInitScript(() => {
      window.startedTones = 0;
      const start = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function (...args) {
        window.startedTones++;
        return start.apply(this, args);
      };
      const connect = AudioNode.prototype.connect;
      AudioNode.prototype.connect = function (target, ...ports) {
        const result = connect.call(this, target, ...ports);
        if (this instanceof DynamicsCompressorNode && target === this.context.destination) {
          const ctx = this.context, splitter = ctx.createChannelSplitter(2);
          connect.call(this, splitter);
          const probes = [0, 1].map(channel => {
            const probe = ctx.createAnalyser(); probe.fftSize = 2048;
            splitter.connect(probe, channel);
            return probe;
          });
          window.output = () => probes.map(probe => {
            const data = new Float32Array(probe.fftSize);
            probe.getFloatTimeDomainData(data);
            return Math.sqrt(data.reduce((sum, v) => sum + v * v, 0) / data.length);
          });
          window.audioState = () => ctx.state;
        }
        return result;
      };
    });
    const url = process.env.SCALE_TEST_URL || 'http://127.0.0.1:4173/scale/';
    await page.goto(url);
    await page.waitForFunction(() => document.querySelector('#here')?.textContent === 'Times Square');
    if (mobile) {
      await page.waitForFunction(() => {
        const list = document.querySelector('#stops'), selected = list.querySelector('[aria-current]');
        if (!selected || list.scrollWidth <= list.clientWidth) return false;
        const rect = selected.getBoundingClientRect(), rail = list.getBoundingClientRect();
        return rect.left >= rail.left && rect.right <= rail.right;
      });
    }
    assert.equal(samples.size, 0);
    const control = page.locator('#sound');
    if (mobile) await control.tap(); else await control.click();
    await page.waitForFunction(() => document.querySelector('#sound').getAttribute('aria-pressed') === 'true');
    await page.waitForFunction(() => window.output?.().every(level => level > .012), null, { timeout: 15000 });
    const tones = await page.evaluate(() => window.startedTones);
    const stop = async name => {
      const button = page.getByRole('button', { name, exact: true });
      if (mobile) await button.tap(); else await button.click();
      await page.waitForFunction(n => document.querySelector('#here').textContent === n, name);
    };
    async function level() {
      return page.evaluate(async () => {
        const levels = [];
        for (let i = 0; i < 9; i++) {
          await new Promise(resolve => setTimeout(resolve, 65));
          levels.push(...window.output());
        }
        return levels.reduce((a, b) => a + b, 0) / levels.length;
      });
    }
    await stop('Cars');
    await page.waitForTimeout(400);
    const curb = await level();
    await stop('Midtown\u2019s towers');
    await page.waitForTimeout(850);
    const roofs = await level();
    assert.ok(curb > roofs * 2, 'the street should fall away above the roofs: ' + [curb, roofs]);
    await stop('Moon'); await stop('Nearest stars');
    await page.waitForTimeout(1100);
    const stars = await level();
    assert.ok(stars > .003, 'the stellar field should remain audible at rest');
    await stop('Earth');
    await page.waitForFunction(() => ['shore.mp3', 'wind.mp3'].every(file =>
      performance.getEntriesByType('resource').some(r => r.name.endsWith('/audio/' + file))));
    await page.waitForFunction(() => window.output().some(v => v > .006));
    assert.equal(await page.evaluate(() => window.startedTones), tones);
    await stop('Honey bee'); await stop('Dividing cell');
    await stop('Times Square');
    await page.waitForFunction(() => window.output().every(v => v > .012));
    assert.ok(samples.has('shore.mp3') && samples.has('wind.mp3'), 'Earth loads surf and wind');
    assert.equal(samples.size, 17);
    await control.click();
    await page.waitForFunction(() => window.audioState() === 'suspended');
    await page.reload();
    assert.equal(await control.textContent(), 'Sound off');
    // Jump there with a fresh model. Its first finished frame should appear without another gesture.
    await page.evaluate(() => {
      const draw = cosmicZoom.draw;
      cosmicZoom.draw = function (...args) {
        if (milkyWay.ready) window.drewReadyGalaxy = true;
        return draw.apply(this, args);
      };
    });
    await stop('Milky Way');
    await page.waitForFunction(() => window.drewReadyGalaxy === true);
    await require('./galaxy-camera.cjs')(page);
    await require('./street-figures.cjs')(page, mobile, stop);
    await require('./microscope-path.cjs')(page, stop);
    await stop('Cars');
    assert.equal(await page.evaluate(() => typeof window.output), 'undefined');
    if (mobile) await control.tap(); else await control.click();
    await page.waitForFunction(() => window.output?.().every(v => v > .012));
    if (!mobile) {
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.reload();
      await page.waitForFunction(() => document.querySelector('#here').textContent === 'Times Square');
      const widths = await page.evaluate(async () => {
        const canvas = document.querySelector('#view'), values = [];
        canvas.dispatchEvent(new WheelEvent('wheel', { deltaMode: 1, deltaY: 6, cancelable: true }));
        const until = performance.now() + 1100;
        do {
          await new Promise(requestAnimationFrame);
          values.push(parseFloat(document.querySelector('#width').textContent));
        } while (performance.now() < until);
        return values;
      });
      assert.ok(widths.some(w => w > 90 && w < 125), 'a wheel notch should move through intermediate widths');
      assert.equal(widths.at(-1), 130, 'six wheel lines have the same travel as 96 pixels');
      await page.locator('#view').hover();
      await page.mouse.wheel(0, 120);
      await page.mouse.wheel(0, 120);
      await page.waitForFunction(() => parseFloat(document.querySelector('#width').textContent) >= 160);
      const retreat = await page.evaluate(async () => {
        const canvas = document.querySelector('#view');
        const width = () => parseFloat(document.querySelector('#width').textContent);
        const values = [width()];
        canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: -120, cancelable: true }));
        const until = performance.now() + 950;
        do { await new Promise(requestAnimationFrame); values.push(width()); } while (performance.now() < until);
        return values;
      });
      assert.ok(retreat.every((v, i) => !i || v <= retreat[i - 1]), 'reversing the mouse wheel stops outward travel');
      assert.ok(retreat.at(-1) < retreat[0] * .72, 'the inward notch is fully delivered');
    }
    if (mobile) await require('./mobile-start.cjs')(page);
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ browser: browser.version(), mobile, curb, roofs, stars, recordings: samples.size }));
  } finally { await browser.close(); }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
