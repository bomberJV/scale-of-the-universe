const assert = require('node:assert/strict');

module.exports = async function checkMicroscopePath(page, stop) {
  const slider = page.locator('#scale'), more = page.locator('#here-more'), note = page.locator('#note');
  async function read(title, kind) {
    await more.click();
    await note.waitFor({ state: 'visible' });
    assert.equal(await page.locator('#note-title').textContent(), title);
    if (kind) assert.match(await page.locator('#note-kind').textContent(), kind);
    await page.locator('#note-close').click();
    await note.waitFor({ state: 'hidden' });
  }

  await stop('Chromosome');
  await read('Chromosome 2');
  await stop('Nuclear pore');
  await read('Nuclear pore complex');
  const scale = await slider.inputValue(), width = await page.locator('#width').textContent();
  await stop('Chromatin loop');
  assert.equal(await page.locator('#width').textContent(), width);
  await read('Chromatin loop');
  // Free zoom at that same scale should follow the long arm of the chromosome.
  await stop('Cell nucleus');
  await slider.evaluate((control, value) => {
    control.value = value;
    control.dispatchEvent(new Event('input', { bubbles: true }));
  }, scale);
  await page.waitForFunction(() => document.querySelector('#here').textContent === 'Chromatin loop');
  for (const title of ['Compact dimension', 'Seesaw neutrino', 'Grand unification', 'Closed string']) {
    await stop(title);
    await read(title, /HYPOTHESIS/);
  }
};
