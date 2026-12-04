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
      // The same world-space furrows go on the curved mesh before the microscope
      // takes over. Encode the relief around neutral gray so the mesh
      // retains its own lighting. This conversion happens only in this build.
      const level = 2, count = 2 ** level, side = 192, size = side * count;
      const material = canvasOf(size,size), m = material.getContext('2d');
      for (let j = 0; j < count; j++) for (let i = 0; i < count; i++) {
        const tile = startTile(level, i - count/2, j - count/2);
        for (const _ of tile.gen) { /* paint this part of the back of the hand */ }
        m.drawImage(tile.c, GUT,GUT,TILE,TILE,i*side,j*side,side,side);
        tile.c.width = tile.c.height = 1;
      }
      const pixels = m.getImageData(0,0,size,size), d = pixels.data;
      const average = (.299*SKIN_TONE[0] + .587*SKIN_TONE[1] + .114*SKIN_TONE[2]) / 255;
      for (let i = 0; i < d.length; i += 4) {
        const light = (.299*d[i] + .587*d[i+1] + .114*d[i+2]) / 255;
        // Invert Canvas soft-light at the surface's reference luminance.
        const reach = light < average ? average*(1-average) : Math.sqrt(average)-average;
        d[i] = d[i+1] = d[i+2] = 127.5 * (1 + (light-average)/reach);
      }
      m.putImageData(pixels,0,0);
      return { 'skin-relief': atlas.toDataURL('image/webp',.88), 'hand-furrows': material.toDataURL('image/webp',.84) };
    },
` + exportPoint) });
    const images = await page.evaluate(() => redSizes.bakeSkinRelief());
    for (const [name,url] of Object.entries(images)) {
      fs.writeFileSync(path.join(root, 'scale/stills', name + '.webp'), Buffer.from(url.split(',')[1], 'base64'));
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
