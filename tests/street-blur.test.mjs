// The street blur on the card (scale/street-blur.js): what needs no browser. The switch's parsing,
// the frame's density, where the blurred street is drawn, and the 2D drawing's `spread` as a plain mean.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fullSwitches, fullFrameAvailable, frameDensity, softFor, placement, spreadMean, spreadWeights, SPREAD_TAPS, enlargePlan, blurRadius } from '../scale/street-blur.js';

test('?full= names turn on this part\'s previews, ?full=all every one, nothing by default', () => {
  assert.deepEqual([fullSwitches('').dpr, fullSwitches('').blur], [false, false]);
  assert.deepEqual([fullSwitches('?perf').dpr, fullSwitches('?perf').blur], [false, false]);
  assert.equal(fullSwitches('?full=dpr').dpr, true);
  assert.equal(fullSwitches('?full=dpr').blur, false);
  const both = fullSwitches('?x=1&full=galaxies,Blur%2Cdpr&y=2');
  assert.deepEqual([both.dpr, both.blur], [true, true]);
  assert.deepEqual(both.names, ['galaxies', 'blur', 'dpr']);
  const all = fullSwitches('?full=all#top');
  assert.deepEqual([all.dpr, all.blur], [true, true]);
  assert.equal(fullSwitches('?full=galaxies,splat').blur, false, 'another part\'s names change nothing here');
  assert.equal(fullSwitches('?fullscreen=dpr').dpr, false);
});

test('the frame\'s density: 1.65 at most today, the device\'s own with dpr, a phone held to 3 and 2.4 million pixels', () => {
  assert.equal(frameDensity({ dpr: 3, width: 390, height: 456 }), 1.65);
  assert.equal(frameDensity({ dpr: 1.5, width: 921, height: 544 }), 1.5);
  assert.equal(frameDensity({ dpr: 3, width: 390, height: 456, full: true }), 3);
  assert.equal(frameDensity({ dpr: 3, width: 390, height: 456, full: true, touch: true }), 3, 'an iPhone 13 at 3 is 1.6 million pixels');
  assert.equal(frameDensity({ dpr: 3, width: 430, height: 503, full: true, touch: true }), 3, 'a Pro Max is 1.9 million');
  const pad = frameDensity({ dpr: 2, width: 1000, height: 800, full: true, touch: true });
  assert.ok(pad < 2 && Math.round(1000 * pad) * Math.round(800 * pad) <= 2.4e6 + 5000, 'a tablet is held to 2.4 million pixels');
  assert.equal(frameDensity({ dpr: 4, width: 390, height: 456, full: true, touch: true }), 3, 'a touch screen never goes past 3');
  assert.equal(frameDensity({ dpr: 2, width: 3000, height: 700, full: true, largest: 4096 }), 4096 / 3000, 'the card\'s largest buffer limits any device');
  assert.equal(frameDensity({ dpr: 0, width: 100, height: 100 }), 1);
});

test('native frame density requires an available card, including when street blur alone is off', () => {
  const originalDocument = globalThis.document;
  let probes = 0, releases = 0, canvas;
  globalThis.document = { createElement() { canvas = { width: 300, height: 150 }; return canvas; } };
  const available = { wanted: () => true, context() { probes++; return { getExtension: () => ({ loseContext() { releases++; } }) }; } };
  const pixels = card => frameDensity({ dpr: 3, width: 390, height: 456, full: fullFrameAvailable(card), touch: true });
  try {
    assert.equal(pixels(null), 1.65, 'no shared module keeps the 2D cap');
    assert.equal(pixels({ wanted: () => false, context() { throw Error('off must not ask'); } }), 1.65, '?gpu=off keeps the 2D cap');
    assert.equal(pixels({ wanted: () => true, context: () => null }), 1.65, 'WebGL 1 or software-only fallback keeps the cap');
    assert.equal(fullFrameAvailable(available, { ok: true }), true, 'an existing working surface suffices');
    assert.equal(probes, 0, 'the working context is reused');
    assert.equal(pixels(available), 3, 'streetblur=2d does not disable density on working hardware');
    assert.equal(probes, 1); assert.equal(releases, 1, 'the extra probe releases its context');
    assert.deepEqual([canvas.width, canvas.height], [1, 1]);
    assert.equal(pixels({ wanted: () => true, context() { throw Error('context creation failed'); } }), 1.65);
  } finally {
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
  }
});

test('the street is out of focus from 54 cm down, and the card draws it until the skin arrives', () => {
  assert.equal(softFor(1), 0);
  assert.ok(Math.abs(softFor(.65 / 10 ** (.35 / 4.5)) - .35) < 1e-9);
  assert.equal(softFor(1e-9), 14);
  // A 1280 × 800 frame: the shorter side is 800 of its 1280 (sizes.js short), so the skin (10.5 cm) is at 16.8 cm wide.
  const at = (W, o) => placement(W, 1280, 800, o);
  assert.equal(at(.8), null, 'sharp street');
  assert.equal(at(.6), null, 'not yet soft enough to switch');
  assert.equal(at(.5), 'under');
  assert.equal(at(.2), 'under');
  assert.equal(at(.1), null, 'the skin is cutting its hole: 2D');
  assert.equal(at(.1, { blur: true }), 'skin', 'the preview keeps the card under the masked skin');
  assert.equal(at(.03, { blur: true }), 'skin');
  assert.equal(at(.02, { blur: true }), null, 'under 2.2 cm there is no street');
  // A phone in portrait: the frame is as wide as its shorter side, so the skin comes at 10.5 cm.
  assert.equal(placement(.12, 348, 348), 'under');
  assert.equal(placement(.1, 348, 348), null);
});

test('spread is the plain mean of five pictures, as laying them down at 1, 1/2, 1/3, 1/4, 1/5 gives', () => {
  assert.deepEqual(spreadWeights(5), [1, 1 / 2, 1 / 3, 1 / 4, 1 / 5]);
  const v = [10, 20, 40, 80, 160];
  assert.ok(Math.abs(spreadMean(v) - 62) < 1e-9);
  assert.equal(SPREAD_TAPS.length, 5);
  assert.deepEqual(SPREAD_TAPS.reduce((a, t) => [a[0] + t[0], a[1] + t[1]], [0, 0]), [0, 0], 'the taps balance round the centre');
});

test('the enlarging plan follows app.js: a middle canvas below 0.43 of the density, offsets half a small pixel', () => {
  const sharp = enlargePlan(1.5, 1.5, 921, 544, 1381);
  assert.equal(sharp.middle, false);
  const soft = enlargePlan(1.5, .5, 921, 544, 461);
  assert.equal(soft.middle, true);
  assert.equal(soft.mw, Math.round(921 * Math.min(.9, 1.3)));
  assert.ok(Math.abs(soft.offset[0] - .5 / 461) < 1e-12);
  assert.ok(Math.abs(soft.offset[1] - .5 * soft.mw / (461 * soft.mh)) < 1e-12);
});

test('the preview lens grows with the focus and is nil where the street is sharp', () => {
  assert.equal(blurRadius(0), 0);
  assert.equal(blurRadius(-1), 0);
  let was = 0;
  for (let s = .35; s <= 14; s += .35) { const r = blurRadius(s); assert.ok(r > was); was = r; }
});
