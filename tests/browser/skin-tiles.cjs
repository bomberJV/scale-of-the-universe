// The dive into the walker's hand, zoomed continuously the way a pinch does (the width changes a
// little on every frame): the skin's tiles are painted a little at a time and ahead of need, the
// skin covers the frame from 2.2 cm down, and nothing fails on the way.
//   SCALE_TEST_URL=http://127.0.0.1:4173/scale/ CHROME_BIN=/usr/bin/google-chrome node tests/browser/skin-tiles.cjs [--phone]
// It prints, for each stretch of the zoom, the longest and the mean time a frame spent inside the
// shared zoom (wall clock: on a busy machine these say more about the machine than about the code).
const assert = require('node:assert/strict');
const { chromium, devices } = require('playwright');

async function run() {
  const mobile = process.argv.includes('--phone');
  const browser = await chromium.launch(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {});
  try {
    const page = await browser.newPage(mobile ? devices['iPhone 13'] : { viewport: { width: 1160, height: 860 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const base = process.env.SCALE_TEST_URL || 'http://127.0.0.1:4173/scale/';
    // (?void paints magenta wherever nothing is drawn behind the skin once the street is no longer drawn.)
    await page.goto(base + (base.includes('?') ? '&' : '?') + 'void&watchdog=off');
    await page.waitForFunction(() => document.querySelector('#here')?.textContent === 'Times Square');
    const tone = await page.evaluate(() => redSizes.skinTone);
    assert.ok(Array.isArray(tone) && tone.length === 3 && tone.every(v => v >= 0 && v <= 255), 'redSizes.skinTone is a color');

    // The slider's place for a stop: where the flight to it comes to rest.
    const value = async title => {
      await page.getByRole('button', { name: title, exact: true }).first().evaluate(b => b.click());
      let was = NaN, same = 0;
      for (let n = 0; n < 120 && same < 3; n++) { await page.waitForTimeout(250); const now = Number(await page.locator('#scale').inputValue()); same = now === was ? same + 1 : 0; was = now; }
      return was;
    };
    const to = await value('Skin'), from = await value('Man walking the puppy');
    // From the walker (7 m) to 1 mm: about 60 steps of the slider over 360 frames.
    const end = to - 9, frames = 360;
    const record = await page.evaluate(([from, end, frames]) => new Promise(done => {
      const slider = document.querySelector('#scale'), width = document.querySelector('#width'), zoom = redSizes.zoom, rows = []; let spent = 0, n = 0;
      slider.step = 'any';
      redSizes.zoom = function () { const t = performance.now(), r = zoom.apply(this, arguments); spent += performance.now() - t; return r; };
      const step = () => {
        rows.push({ width: width.textContent, at: Number(slider.value), zoom: spent, tiles: redSizes.skinTiles() }); spent = 0;
        if (n > frames + 30) { redSizes.zoom = zoom; done(rows); return; }
        slider.value = from + (end - from) * Math.min(1, n++ / frames); slider.dispatchEvent(new Event('input', { bubbles: true }));
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }), [from, end, frames]);
    assert.deepEqual(errors, [], 'no errors on the way in');

    const cap = await page.evaluate(() => (innerWidth < 700 ? 64 : 150));
    const last = record.at(-1), most = Math.max(...record.map(r => r.tiles.kept));
    assert.ok(last.tiles.painted > 20, `tiles were painted on the way in (${last.tiles.painted})`);
    assert.ok(most <= cap, `no more tiles are kept than the cap (${most} of ${cap})`);
    // Painting is a turn of a couple of milliseconds at a time, never a burst: nearly every turn ends
    // within 8 ms (by the wall clock; the few that do not, on a busy machine, were interrupted).
    assert.ok(last.tiles.turns > 100 && last.tiles.long < last.tiles.turns * .25, `${last.tiles.long} of ${last.tiles.turns} turns of painting took over 8 ms`);
    const meters = text => { const [n, unit] = text.split(' '); return Number(n) * ({ meters: 1, meter: 1, centimeters: 1e-2, centimeter: 1e-2, millimeters: 1e-3, millimeter: 1e-3, micrometers: 1e-6 })[unit]; };

    // Once the zoom rests, the tiles it wants are painted and the frame stops asking for more.
    // (More may be asked for ahead than the cache holds: what counts is that the frame lacks none.)
    await page.waitForFunction(() => { const t = redSizes.skinTiles(); return !t.painting && !t.lacking && !redSizes.busy(); }, null, { timeout: 20000 });

    // The skin covers the frame from 2.2 cm down: no magenta at the frame's middle, edges or corners.
    const under = record.filter(r => meters(r.width) <= .022);
    assert.ok(under.length > 20, `the zoom went below 2.2 cm (it ended at ${record.at(-1).width}; ${[...new Set(record.map(r => r.width))].slice(0, 6).join(', ')} ...)`);
    for (const r of [under[0], under[Math.floor(under.length / 3)], under.at(-1)]) {
      await page.locator('#scale').evaluate((el, at) => { el.value = at; el.dispatchEvent(new Event('input', { bubbles: true })); }, r.at);
      await page.waitForTimeout(900);
      const seen = await page.evaluate(() => { const c = document.querySelector('#view'), g = c.getContext('2d'), w = c.width, h = c.height; let m = 0;
        for (const [x, y] of [[.5, .5], [.04, .04], [.96, .04], [.04, .96], [.96, .96], [.5, .04], [.04, .5], [.96, .5], [.5, .93]]) { const p = g.getImageData(Math.round(x * (w - 1)), Math.round(y * (h - 1)), 1, 1).data; if (p[0] > 200 && p[2] > 200 && p[1] < 90) m++; }
        return { magenta: m, width: document.querySelector('#width').textContent }; });
      assert.equal(seen.magenta, 0, `nothing shows behind the skin at ${seen.width}`);
    }

    // At an oblique angle the street may still show around a knuckle. The
    // distant scene and hand must meet there on the way out as well as in.
    const atWidth = (width) => under.reduce((best, row) =>
      Math.abs(Math.log(meters(row.width) / width)) < Math.abs(Math.log(meters(best.width) / width)) ? row : best).at;
    const canvas = page.locator('#view');
    await canvas.scrollIntoViewIfNeeded();
    const box = await canvas.boundingBox(), x = box.x + box.width / 2, y = box.y + box.height / 2;
    for (const direction of [1, -1]) {
      for (const width of direction > 0 ? [.013, .001] : [.001, .013]) {
        await page.locator('#scale').evaluate((el, at) => { el.value = at; el.dispatchEvent(new Event('input', { bubbles: true })); }, atWidth(width));
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + direction * 180, y - direction * 160, { steps: 5 });
        await page.mouse.up();
        await page.waitForTimeout(150);
        const voidVisible = await canvas.evaluate(c => {
          const p = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
          for (let i = 0; i < p.length; i += 16) if (p[i] > 200 && p[i + 1] < 70 && p[i + 2] > 200) return true;
          return false;
        });
        assert.equal(voidVisible, false, `oblique hand has a complete background at ${width} m`);
      }
    }

    const bands = new Map();
    for (const r of record) { const m = meters(r.width), k = m > .1 ? 'over 10 cm' : m > .022 ? '10 cm to 2.2 cm' : m > .002 ? '2.2 cm to 2 mm' : 'under 2 mm'; const b = bands.get(k) || { n: 0, sum: 0, worst: 0 }; b.n++; b.sum += r.zoom; b.worst = Math.max(b.worst, r.zoom); bands.set(k, b); }
    for (const [k, b] of bands) console.log(`${k.padEnd(16)} ${String(b.n).padStart(4)} frames  zoom mean ${(b.sum / b.n).toFixed(1).padStart(5)} ms  worst ${b.worst.toFixed(1).padStart(6)} ms`);
    console.log(`tiles painted ${last.tiles.painted}, kept at most ${most}; ${last.tiles.turns} turns of painting, ${last.tiles.long} over 8 ms, the longest ${last.tiles.worst.toFixed(1)} ms`);
    console.log('skin tiles: ok');
  } finally {
    await browser.close();
  }
}
run().catch(error => { console.error(error); process.exit(1); });
