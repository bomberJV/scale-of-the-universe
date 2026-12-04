// A same-origin raster URL can redirect to a different CDN origin. Exercise the
// real loaders and CPU night-light readback with normal browser CORS enforcement.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium, webkit } = require('playwright');
const root = path.resolve(__dirname, '../..');
const listen = server => new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(`http://127.0.0.1:${server.address().port}`)));
const close = server => new Promise(resolve => server.close(resolve));

(async () => {
  const requests = [];
  let cors = true;
  const assets = http.createServer((req, res) => {
    const name = new URL(req.url, 'http://localhost').pathname;
    requests.push({ name, origin: req.headers.origin, cors });
    res.writeHead(200, { 'Content-Type': 'image/webp', ...(cors ? { 'Access-Control-Allow-Origin': '*' } : {}) });
    fs.createReadStream(path.join(root, name)).pipe(res);
  });
  const assetOrigin = await listen(assets);
  const source = http.createServer((req, res) => {
    const name = new URL(req.url, 'http://localhost').pathname;
    if (name === '/') { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end('<!doctype html><title>Raster redirect fixture</title>'); }
    if (name.endsWith('.webp')) { res.writeHead(302, { Location: assetOrigin + name }); return res.end(); }
    const file = path.resolve(root, '.' + name);
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': 'text/javascript' });
    fs.createReadStream(file).pipe(res);
  });
  const sourceOrigin = await listen(source);
  const apple = process.argv.includes('--webkit');
  let browser;
  try {
    browser = await (apple ? webkit : chromium).launch(apple ? {} : {
      ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {})
    });
    const results = [];
    for (const permitted of [true, false]) {
      cors = permitted;
      const start = requests.length;
      const page = await browser.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.addInitScript(() => {
        const getContext = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, options) {
          return /webgl/.test(type) ? null : getContext.call(this, type, options);
        };
        window.rasterCopies = [];
        const drawImage = CanvasRenderingContext2D.prototype.drawImage;
        CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
          if (image instanceof HTMLImageElement) window.rasterCopies.push(image.src);
          return drawImage.call(this, image, ...args);
        };
        window.rasterLoads = [];
        const NativeImage = window.Image;
        window.Image = function (...args) {
          const image = new NativeImage(...args);
          for (const event of ['load', 'error']) image.addEventListener(event, () => window.rasterLoads.push({ src: image.src, event }));
          return image;
        };
      });
      await page.goto(sourceOrigin + '/?time=2026-12-04T05:00:00Z');
      await page.evaluate(async () => {
        window.lights = await import('/scale/night-lights.js');
        window.boroughs = await import('/scale/boroughs.js');
        lights.prefetchLights(); boroughs.prepareBoroughMap(() => {});
      });
      await page.waitForFunction(() => rasterLoads.length === 4);
      const result = await page.evaluate(() => {
        const canvas = document.createElement('canvas'); canvas.width = canvas.height = 120;
        const ctx = canvas.getContext('2d');
        // The full globe always includes a night side. CPU rendering decodes the
        // global map with getImageData before drawing the shaded disc.
        lights.drawNightSide(ctx, 120, 120, 60, 60, 52, [[1, 0, 0], [0, 1, 0], [0, 0, 1]]);
        lights.endLightsFrame();
        const map = boroughs.boroughMapImage();
        if (map) ctx.drawImage(map, 0, 0, 120, 120);
        const pixels = ctx.getImageData(0, 0, 120, 120).data;
        return { loads: rasterLoads, copies: rasterCopies, mapReady: !!map, drawn: pixels.some(value => value !== 0) };
      });
      assert.deepEqual(errors, []);
      assert.equal(requests.length - start, 4, 'all four real raster loaders follow the redirect');
      assert.ok(requests.slice(start).every(request => request.origin), 'redirected images use CORS requests');
      assert.equal(result.mapReady, permitted);
      assert.ok(result.drawn, 'night shading still renders without an available light map');
      if (permitted) {
        assert.ok(result.loads.every(load => load.event === 'load'));
        assert.ok(result.copies.some(url => url.endsWith('/earth-lights-4096.webp')), 'CPU map readback ran');
      } else {
        assert.ok(result.loads.every(load => load.event === 'error'), 'a host that denies CORS fails the image load safely');
        assert.equal(result.copies.length, 0);
      }
      results.push({ permitted, ...result });
      await page.close();
    }
    console.log(JSON.stringify({ browser: browser.version(), apple, results }, null, 2));
  } finally {
    if (browser) await browser.close();
    await Promise.all([close(source), close(assets)]);
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
