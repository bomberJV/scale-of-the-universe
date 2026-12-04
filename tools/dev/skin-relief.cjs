// Regenerate the explorer's initial skin relief with its own deterministic tile painter.
// NODE_PATH may supply Playwright. Set CHROME_BIN to use an installed Chromium.
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '../..');

(async () => {
  const browser = await chromium.launch(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {});
  try {
    const page = await browser.newPage();
    const source = fs.readFileSync(path.join(root, 'home/red/sizes.js'), 'utf8');
    // Expose the painter only in this offline build, keeping the explorer's public API small.
    const exportPoint = '    skinTiles: () =>';
    if (!source.includes(exportPoint)) throw Error('Cannot locate the tile painter');
    await page.addScriptTag({ content: source.replace(exportPoint, `
    bakeSkinRelief() {
      const stride = TILE + 2 * GUT;
      const atlas = canvasOf(2 * stride, 2 * stride * RELIEF_LEVELS.length);
      const g = atlas.getContext('2d');
      for (const [row, level] of RELIEF_LEVELS.entries()) {
        for (let j = -1; j <= 0; j++) for (let i = -1; i <= 0; i++) {
          const job = startTile(level, i, j);
          for (const _ of job.gen) { /* finish every incremental painting pass */ }
          g.drawImage(job.c, (i + 1) * stride, (2 * row + j + 1) * stride);
          job.c.width = job.c.height = 1;
        }
      }
      return atlas.toDataURL('image/webp', .88);
    },
` + exportPoint) });
    const url = await page.evaluate(() => redSizes.bakeSkinRelief());
    fs.writeFileSync(path.join(root, 'scale/stills/skin-relief.webp'), Buffer.from(url.split(',')[1], 'base64'));
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
