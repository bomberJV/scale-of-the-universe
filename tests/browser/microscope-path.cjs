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
