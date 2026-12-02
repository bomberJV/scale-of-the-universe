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
      const play = HTMLMediaElement.prototype.play, L = window.__log = [], T0 = performance.now();
      const st = a => `paused=${a.paused} rs=${a.readyState} ns=${a.networkState} t=${a.currentTime.toFixed(2)} muted=${a.muted} vol=${a.volume.toFixed(2)} err=${a.error ? a.error.code : 0} src=${String(a.currentSrc).slice(-28)}`;
      const log = m => L.push(`${(performance.now() - T0).toFixed(0).padStart(6)} f${window.__frames} ${m}`);
      window.__frames = 0; const raf = window.requestAnimationFrame; window.requestAnimationFrame = f => raf(t => { window.__frames++; f(t); });
      window.__state = () => (window.testPlayer ? st(window.testPlayer) : 'no player') + ' pressed=' + document.querySelector('#sound')?.getAttribute('aria-pressed') + ' hidden=' + document.hidden + ' frames=' + window.__frames;
      HTMLMediaElement.prototype.play = function (...args) {
        if (!window.testPlayer) for (const e of ['play', 'playing', 'pause', 'waiting', 'stalled', 'suspend', 'emptied', 'abort', 'error', 'canplay', 'loadeddata', 'loadstart', 'ended']) this.addEventListener(e, () => log(`event ${e}: ${st(this)}`), true);
        window.testPlayer = this;
        log(`play() called: ${st(this)}`);
        const r = play.apply(this, args);
        r?.then(() => log(`play() resolved: ${st(this)}`), err => log(`play() REJECTED ${err && err.name}: ${st(this)}`));
        return r;
      };
      addEventListener('click', e => log(`click on ${e.target.textContent.trim().slice(0, 24)}`), true);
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
    let step = 0;
    const playing = async () => { step++; try { await page.waitForFunction(() => {
      const audio = window.testPlayer;
      return audio && !audio.paused && audio.readyState >= 2 && audio.currentTime > .15 &&
        document.querySelector('#sound').getAttribute('aria-pressed') === 'true';
    }, null, { timeout: 12000 }); } catch (e) {
      console.log(`STUCK at playing() number ${step}: ` + await page.evaluate(() => window.__state()));
      console.log((await page.evaluate(() => window.__log.slice(-45))).join('\n'));
      await page.waitForTimeout(3000); console.log('3 s later: ' + await page.evaluate(() => window.__state()));
      throw e; } };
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
