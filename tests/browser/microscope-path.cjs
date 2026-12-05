const assert = require('node:assert/strict');

module.exports = async function checkMicroscopePath(page, stop) {
  const slider = page.locator('#scale'), more = page.locator('#here-more'), note = page.locator('#note');
  const companion = page.locator('#theory-companion');
  async function read(title, kind, button = more, withFigure = false) {
    await button.click();
    await note.waitFor({ state: 'visible' });
    assert.equal(await page.locator('#note-title').textContent(), title);
    if (kind) assert.match(await page.locator('#note-kind').textContent(), kind);
    if (withFigure) assert.ok(await note.locator('.theory-figure canvas').isVisible());
    await page.locator('#note-close').click();
    await note.waitFor({ state: 'hidden' });
  }
  async function setScale(value) {
    await slider.evaluate((control, position) => {
      control.value = position;
      control.dispatchEvent(new Event('input', { bubbles: true }));
    }, value);
  }

  await stop('Skin surface');
  await stop('Granular layer');
  await read('Granular layer');
  await stop('Spinous layer');
  await stop('Granular layer');
  await stop('Chromosome');
  await read('Chromosome 2');
  await stop('Nuclear pore');
  await read('Nuclear pore complex');
  const scale = await slider.inputValue(), width = await page.locator('#width').textContent();
  await stop('Chromatin loop');
  assert.equal(await page.locator('#width').textContent(), width);
  await read('Chromatin loop');
  // On the long arm, the blue chromosomes of the plate must stay behind the gold
  // sister while its folded surface comes into focus, including on the way back.
  await stop('Sister chromatid');
  const arm = Number(await slider.inputValue()), view = page.locator('#view');
  await view.scrollIntoViewIfNeeded();
  for (const part of [.45, .65, .8, .65, .45]) {
    await setScale(Math.round(arm + (Number(scale) - arm) * part));
    const counts = await view.evaluate(async canvas => {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const sample = document.createElement('canvas');
      sample.width = sample.height = 32;
      const pen = sample.getContext('2d');
      pen.drawImage(canvas, canvas.width*.3, canvas.height*.3, canvas.width*.4, canvas.height*.4, 0, 0, 32, 32);
      const { data } = pen.getImageData(0, 0, 32, 32);
      let gold = 0, blue = 0;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i], g = data[i+1], b = data[i+2];
        if (r > g + 8 && g > b + 5) gold++;
        if (b > r + 25 && b > g + 12) blue++;
      }
      return { gold, blue };
    });
    assert.ok(counts.gold > 200 && counts.blue < 250, 'the gold arm was obscured by the plate: ' + JSON.stringify(counts));
  }
  // Free zoom at that same scale should follow the long arm of the chromosome.
  await stop('Dividing cell');
  await setScale(scale);
  await page.waitForFunction(() => document.querySelector('#here').textContent === 'Chromatin loop');
  let compactPosition;
  for (const title of ['Compact dimension', 'Seesaw neutrino', 'Grand unification', 'Closed string']) {
    await stop(title);
    if (title === 'Compact dimension') compactPosition = Number(await slider.inputValue());
    const hasDiagram = title === 'Seesaw neutrino' || title === 'Grand unification';
    assert.equal(await companion.isVisible(), hasDiagram, title);
    await read(title, /HYPOTHESIS/, more, hasDiagram);
  }
  // On a ruler-only stretch, the probe wave follows the slider beside or below the scene.
  await stop('Most energetic particle');
  const rulerPosition = Math.round((compactPosition + Number(await slider.inputValue())) / 2);
  await setScale(rulerPosition);
  const caption = companion.locator('figcaption');
  await page.waitForFunction(() => document.querySelector('#theory-companion figcaption')?.textContent.includes('Photon energy'));
  const before = await caption.textContent();
  const chart = await companion.locator('canvas').boundingBox(), stage = await page.locator('#view').boundingBox();
  assert.ok(chart.x >= stage.x + stage.width - 1 || chart.y >= stage.y + stage.height - 1, 'diagram overlaps the zoom view');
  await setScale(rulerPosition + 1);
  await page.waitForFunction(s => document.querySelector('#theory-companion figcaption')?.textContent !== s, before);
  await read('Probe wavelength', /THOUGHT EXPERIMENT/, companion.getByRole('button'), true);
};
