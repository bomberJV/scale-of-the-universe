// Run against the served module to exercise native media playback and a
// delayed Web Audio unlock. Native media may bypass request interception.
const assert = require('node:assert/strict');
const { webkit, chromium, devices } = require('playwright');

async function run() {
  const isWebKit = process.argv.includes('--webkit');
  const browser = await (isWebKit ? webkit : chromium).launch(
    !isWebKit && process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {}
  );
  try {
    const page = await browser.newPage({ ...devices['iPhone 13'], reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => {
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function (...args) {
        window.testPlayer = this;
        return play.apply(this, args);
      };
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      // Present a genuinely stuck resume promise while the initial gesture
      // is available. Then allow the real context to take over.
      window.AudioContext = class extends Context {
        constructor() {
          super();
          window.recoverGraph = async () => {
            this.recovered = true;
            await super.resume();
            this.dispatchEvent(new Event('statechange'));
          };
        }
        get state() { return this.recovered ? super.state : 'suspended'; }
        resume() { return this.recovered ? super.resume() : new Promise(() => {}); }
      };
      const connect = AudioNode.prototype.connect;
      AudioNode.prototype.connect = function (target, ...ports) {
        const result = connect.call(this, target, ...ports);
        if (this instanceof DynamicsCompressorNode && target === this.context.destination) {
          const probe = this.context.createAnalyser(); probe.fftSize = 2048;
          connect.call(this, probe);
          window.graphLevel = () => {
            const samples = new Float32Array(probe.fftSize);
            probe.getFloatTimeDomainData(samples);
            return Math.sqrt(samples.reduce((sum, x) => sum + x*x, 0) / samples.length);
          };
        }
        return result;
      };
    });
    await page.goto(process.env.SCALE_TEST_URL || 'http://127.0.0.1:4173/scale/');
    if ((await page.title()).includes('External Content Notice')) {
      await page.getByText('Open the page', { exact: true }).tap();
    }
    await page.waitForFunction(() => document.querySelector('#here')?.textContent === 'Times Square');
    const control = page.locator('#sound');
    assert.equal(await page.evaluate(() => Boolean(window.testPlayer)), false);
    await control.tap();
    const playing = () => page.waitForFunction(() => {
      const audio = window.testPlayer;
      return audio && !audio.paused && audio.readyState >= 2 && audio.currentTime > .15 &&
        document.querySelector('#sound').getAttribute('aria-pressed') === 'true';
    });
    await playing();
    const city = await page.evaluate(() => testPlayer.currentSrc);
    assert.equal(await page.evaluate(() => window.graphLevel?.() || 0), 0);
    await page.getByRole('button', { name: 'Nearest stars', exact: true }).tap();
    await page.waitForFunction(() => document.querySelector('#here').textContent === 'Nearest stars');
    await page.waitForFunction(previous => testPlayer.currentSrc !== previous && testPlayer.readyState >= 2, city);
    await playing();
    await page.getByRole('button', { name: 'Times Square', exact: true }).tap();
    await page.waitForFunction(() => document.querySelector('#here').textContent === 'Times Square');
    await playing();
    await page.evaluate(() => dispatchEvent(new Event('pagehide')));
    await page.waitForFunction(() => testPlayer.paused);
    await page.evaluate(() => dispatchEvent(new Event('pageshow')));
    await playing();
    await control.tap();
    await page.waitForFunction(() => testPlayer.paused && document.querySelector('#sound span').textContent === 'Sound off');
    await control.tap();
    await playing();
    if (await page.evaluate(() => Boolean(window.recoverGraph))) {
      await page.evaluate(() => addEventListener('click', window.recoverGraph, { once: true, capture: true }));
      await page.getByRole('button', { name: 'Times Square', exact: true }).tap();
      await page.waitForFunction(() => testPlayer.paused && window.graphLevel() > .012);
    }
    assert.deepEqual(errors, []);
    console.log('Passed mobile audio activation, scene changes, mute and foreground playback.');
  } finally { await browser.close(); }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
