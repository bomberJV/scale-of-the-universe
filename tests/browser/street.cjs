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
        if (response.ok()) samples.add(response.url());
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
    await stop('Moon'); await stop('Nearest stars'); await stop('Earth');
    await page.waitForTimeout(400);
    assert.equal(await page.evaluate(() => window.startedTones), tones);
    await stop('Times Square');
    await page.waitForFunction(() => window.output().every(v => v > .012));
    assert.equal(samples.size, 15);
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
    await stop('Cars');
    assert.equal(await page.evaluate(() => typeof window.output), 'undefined');
    if (mobile) await control.tap(); else await control.click();
    await page.waitForFunction(() => window.output?.().every(v => v > .012));
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ browser: browser.version(), mobile, curb, roofs, recordings: samples.size }));
  } finally { await browser.close(); }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
