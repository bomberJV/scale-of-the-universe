const assert = require('node:assert/strict');

module.exports = async function checkMobileStart(page) {
  await page.addInitScript(() => {
    const context = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      if (type === 'webgl' || (type === '2d' && this.width === 320 && this.height === 320)) return null;
      return context.call(this, type, ...rest);
    };
  });
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.reload();
  await page.locator('#stage.has-frame').waitFor();
  const sound = await page.locator('#sound').boundingBox(), view = await page.locator('#view').boundingBox();
  assert.ok(sound && view && sound.y >= view.y && sound.y + sound.height <= view.y + view.height,
    'the phone sound control is reachable directly in the street view');
  const colors = await page.locator('#view').evaluate(c => {
    const pixels = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    const sample = new Set();
    for(let i=0;i<pixels.length;i+=508) sample.add((pixels[i]<<16) | (pixels[i+1]<<8) | pixels[i+2]);
    return sample.size;
  });
  assert.ok(colors > 100, 'Times Square painted with restricted canvas contexts');
  await page.route('**/scale/app.js*', r => r.abort());
  await page.reload();
  const stills = page.locator('#scene-start');
  await stills.waitFor();
  await stills.locator('img').first().evaluate(img=>img.decode());
  const gallery=stills.locator('.scene-stills');
  await gallery.evaluate(el=>el.scrollTo({left:el.clientWidth,behavior:'instant'}));
  await stills.getByAltText(/^Earth at a frame width/).evaluate(img=>img.decode());
  assert.ok(await gallery.evaluate(el=>el.scrollLeft >= el.clientWidth*.9));
};
