import test from 'node:test';
import assert from 'node:assert/strict';
import { createSkinLayer } from '../scale/skin-layer.js';

function fixture({ missing = false, blank = false, throwing = false, themed = false } = {}) {
  const made = [], view = { width: 1044, height: 1076 }; let redraws = 0;
  const makeCanvas = () => {
    if (throwing) throw Error('no memory');
    const events = new Map(), canvas = { width: 0, height: 0, events,
      addEventListener: (name, fn) => events.set(name, fn), removeEventListener: name => events.delete(name),
      getContext: () => missing ? null : context };
    const context = { canvas, reads: 0, lost: false, isContextLost() { return this.lost; },
      setTransform() {}, clearRect() {}, fillRect() {},
      getImageData() { this.reads++; return { data: blank ? [0, 0, 0, 0] : themed ? [42, 64, 75, 255] : [8, 16, 24, 255] }; } };
    made.push({ canvas, context }); return canvas;
  };
  const layer = createSkinLayer({ view, makeCanvas, redraw: () => redraws++ });
  const output = { getTransform: () => ({ a: 3, b: 0, c: 0, d: 3, e: 0, f: 0 }) };
  return { layer, view, made, output, redraws: () => redraws };
}

test('one frame-sized allocation is checked once and reused without per-frame reads', () => {
  const { layer, view, made, output } = fixture();
  assert.equal(made.length, 0);
  assert.equal(layer.prepare(), true);
  assert.equal(layer.status().pixels, view.width * view.height);
  for (let i = 0; i < 10; i++) { assert.equal(layer.prepare(), true); assert.equal(layer.paint(output, () => {}), true); }
  assert.equal(made.length, 1);
  assert.equal(made[0].context.reads, 1, 'the backing-store check is not repeated during animation');
});

test('release and resize give back old stores; reentry stays within the current main frame', () => {
  const { layer, view, made } = fixture(); layer.prepare();
  layer.release();
  assert.deepEqual([made[0].canvas.width, made[0].canvas.height], [1, 1]);
  assert.equal(made[0].canvas.events.size, 0);
  assert.equal(layer.status().allocated, false);
  layer.prepare(); view.width = 720; view.height = 960; layer.prepare();
  assert.deepEqual([made[1].canvas.width, made[1].canvas.height], [1, 1]);
  assert.equal(layer.status().pixels, 720 * 960);
  layer.dispose(); assert.equal(layer.prepare(), false); assert.equal(made.length, 3);
});

test('a theme can change probe RGB without making an opaque working layer unavailable', () => {
  const { layer } = fixture({ themed: true });
  assert.equal(layer.prepare(), true); assert.equal(layer.failed, false);
});

for (const failure of ['missing', 'blank', 'throwing']) test(`${failure} backing store chooses a sticky fallback without repeated allocation attempts`, () => {
  const { layer, made, redraws } = fixture({ [failure]: true });
  assert.equal(layer.prepare(), false); const count = made.length;
  assert.equal(layer.failed, true); assert.equal(layer.status().allocated, false);
  for (let i = 0; i < 5; i++) assert.equal(layer.prepare(), false);
  assert.equal(made.length, count); assert.equal(redraws(), 1);
});

test('loss event or a loss detected before use releases the layer and asks for fallback', () => {
  for (const signal of ['event', 'check']) {
    const { layer, made, output, redraws } = fixture(); layer.prepare();
    if (signal === 'event') made[0].canvas.events.get('contextlost')();
    else { made[0].context.lost = true; assert.equal(layer.paint(output, () => assert.fail('lost layer must not paint')), false); }
    assert.equal(layer.failed, true); assert.equal(layer.status().allocated, false);
    assert.equal(made[0].canvas.width, 1); assert.equal(redraws(), 1);
  }
});

test('a draw exception or loss during painting is contained and leaves no retained buffer', () => {
  for (const kind of ['throw', 'lost']) {
    const { layer, made, output, redraws } = fixture(); layer.prepare();
    assert.equal(layer.paint(output, () => { if (kind === 'throw') throw Error('allocation failed on use'); made[0].context.lost = true; }), false);
    assert.equal(layer.failed, true); assert.equal(layer.status().pixels, 0); assert.equal(redraws(), 1);
  }
});
