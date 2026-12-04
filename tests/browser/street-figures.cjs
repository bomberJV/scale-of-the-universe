const assert = require('node:assert/strict');

// With reduced motion the live street stays at t=0. Also render later crossing
// phases into a spare canvas to catch the pair moving out of the close view.
module.exports = async function checkStreetFigures(page, mobile, stop) {
  const view = page.locator('#view');
  for (const [name, width] of [['Man walking the puppy', 7], ['Beagle puppy', 3.6]]) {
    await stop(name);
    const spot = await page.evaluate(async ({ name, width }) => {
      const { city } = await import('./city.js');
      const { SurfaceCamera } = await import('./surface-camera.js');
      const {width:w, height:h} = document.querySelector('#view').getBoundingClientRect();
      const canvas = document.createElement('canvas'); canvas.width = Math.ceil(w); canvas.height = Math.ceil(h);
      const ctx = canvas.getContext('2d'), camera = new SurfaceCamera().view(width);
      let tap;
      for (const t of [0, 8, 26, 50, 84]) {
        const scene = city(ctx,w,h,width,t,1,camera,1,0,true);
        const { vehicles, people, crowds } = scene.listen();
        if (!vehicles.length) throw Error('No vehicle within earshot');
        for (const sources of [vehicles, people, crowds]) {
          const distances = sources.map(source => Math.hypot(...source.p));
          if (distances.some((distance, i) => i > 0 && distance < distances[i-1] - .01)) {
            throw Error('Sound sources must be ordered by distance to the listener');
          }
        }
        for (const target of ['Man walking the puppy', 'Beagle puppy']) {
          const box = scene.objects.find(b => b[4] === target);
          if (!box || box[0]<0 || box[2]>w || box[1]<0 || box[3]>h) throw Error(target + ' left the frame at ' + t);
          const x = (box[0]+box[2])/2, y = box[1] + (box[3]-box[1]) * (target.startsWith('Man') ? .36 : .5);
          if (scene.pick(x,y) !== target) throw Error(target + ' cannot be picked at ' + t);
          if (t === 0 && target === name) tap = {x,y};
        }
      }
      return tap;
    }, {name,width});
    await page.locator('#here-more').click();
    await page.locator('#note.open').waitFor();
    assert.equal(await page.locator('#note-title').textContent(), name);
    await page.locator('#note-close').click();
    if (name === 'Beagle puppy') {
      await page.evaluate(() => {
        const ctx = document.querySelector('#view').getContext('2d'), fill = ctx.fillText;
        window.barkDraws = 0;
        window.restoreBarkProbe = () => { ctx.fillText = fill; };
        ctx.fillText = function(text,...args) {
          if (text === 'WOOF') window.barkDraws++;
          return fill.call(this,text,...args);
        };
      });
    }
    if (mobile) await view.tap({position:spot}); else await view.click({position:spot});
    await page.locator('#note.open').waitFor();
    assert.equal(await page.locator('#note-title').textContent(), name);
    if (name === 'Beagle puppy') await page.waitForFunction(() => window.barkDraws > 0);
    await page.locator('#note-close').click();
    if (name === 'Beagle puppy') {
      await page.waitForTimeout(600); // let the pointer-triggered bark expire
      const previous = await page.evaluate(() => window.barkDraws);
      await view.press('b');
      await page.waitForFunction(n => window.barkDraws > n, previous);
      await page.evaluate(() => { window.restoreBarkProbe(); delete window.restoreBarkProbe; delete window.barkDraws; });
    }
  }
  // A projected rectangle around the walker overlaps the perched bird on a phone.
  // Follow the lettering itself so this catches a missing label as well as a misdirected press.
  await page.evaluate(() => {
    const ctx = document.querySelector('#view').getContext('2d'), fill = ctx.fillText;
    ctx.fillText = function (text, x, y, ...rest) {
      if (/^ROCK PIGEON\b/.test(text) && this.globalAlpha > .6 && document.querySelector('#here').textContent === 'Rock pigeon') {
        window.pigeonCaption = { x: x + 10, y };
        ctx.fillText = fill;
      }
      return fill.call(this, text, x, y, ...rest);
    };
  });
  await stop('Rock pigeon');
  const caption = await (await page.waitForFunction(() => window.pigeonCaption)).jsonValue();
  if (mobile) await view.tap({ position: caption }); else await view.click({ position: caption });
  await page.locator('#note.open').waitFor();
  assert.equal(await page.locator('#note-title').textContent(), 'Rock pigeon');
  await page.locator('#note-close').click();
};
