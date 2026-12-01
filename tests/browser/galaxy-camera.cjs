const assert = require('node:assert/strict');

// Start at the Milky Way stop with reduced motion. Sample the actual star projection
// at the same widths on the way out and back, including a manually rotated view.
module.exports = async function checkGalaxyCamera(page) {
  const runs = await page.evaluate(async () => {
    const canvas = document.querySelector('#view'), dots = cosmicZoom.dots, draw = dots.draw;
    let landmarks;
    dots.draw = function (ctx, w, h, x, y, rx, ry, rz, dx, dy, ...rest) {
      const centre = cosmicZoom.centre[0];
      landmarks = { sun: [x, y], core: [x + centre * rx, y + centre * dx], width: w, height: h };
      return draw.call(this, ctx, w, h, x, y, rx, ry, rz, dx, dy, ...rest);
    };
    const frame = () => new Promise(requestAnimationFrame);
    const key = k => canvas.dispatchEvent(new KeyboardEvent('keydown', { key: k, cancelable: true }));
    async function wheel(delta) {
      landmarks = null;
      canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: delta, cancelable: true }));
      await frame();
      if (!landmarks) throw Error('The galaxy did not render after a zoom step');
      return landmarks;
    }
    const runs = [];
    try {
      for (const rotation of ['', 'ddww']) {
        for (const k of rotation) key(k);
        // The middle three samples straddle the exact renderer boundary.
        const path = [];
        for (const delta of [-60, 59, 1, 1, 59, -59, -1, -1, -59]) path.push(await wheel(delta));
        runs.push(path);
        await wheel(60);
      }
    } finally { dots.draw = draw; key('0'); }
    return runs;
  });
  const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  for (const run of runs) {
    const [inside, before, seam, after] = run;
    for (const name of ['core', 'sun']) {
      for (let i = 0; i < 4; i++) {
        assert.ok(distance(run[i][name], run[8 - i][name]) < .03, name + ' returns along the same path');
      }
      const next = seam[name].map((x, i) => 2 * x - before[name][i]);
      assert.ok(distance(after[name], next) < .2, name + ' changes speed at the seam');
    }
    const middle = [seam.width / 2, seam.height / 2];
    assert.ok(distance(seam.core, middle) < .05, 'the handoff keeps the galactic core centered');
    assert.ok(distance(inside.core, middle) < Math.min(seam.width, seam.height) * .04, 'the core settles gradually');
  }
  return runs;
};
