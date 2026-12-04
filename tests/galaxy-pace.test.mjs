// Exercise the survey drawing's real pacing call with a card/2D paint stand-in. Camera changes
// redraw the survey but do not allocate buffers. They must count toward the weak-card decision.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const far = fs.readFileSync(new URL('../scale/far.js', import.meta.url), 'utf8');
const drawing = far.slice(far.indexOf('function dots('), far.indexOf('\nconst SIDE ='));
const cardSource = fs.readFileSync(new URL('../gpu/card.js', import.meta.url), 'utf8');

function scene() {
  let now = 0;
  const document = { visibilityState: 'visible', createElement: () => ({ width: 0, height: 0, getContext: () => pen }) };
  const context = {
    location: { search: '' }, sessionStorage: { getItem: () => null }, document,
    performance: { now: () => now }, devicePixelRatio: 1.5,
  };
  vm.runInNewContext(cardSource + '\n;globalThis.card = studioCard;', context);
  const pacer = context.card.pacer({ steps: ['three quarters of the pixels', 'every second galaxy'] });
  const skipped = [];
  const frame = pacer.frame;
  pacer.frame = rebuilt => { skipped.push(rebuilt); frame(rebuilt); };
  const pen = { fillStyle: '', clearRect() {}, drawImage() {} };
  const ctx = { getTransform: () => ({ a: 1.5 }), save() {}, restore() {}, drawImage() {} };
  const gl = { upload() {}, render: () => ({}) };
  const env = {
    document, performance: context.performance, Math, Map, Set, Float32Array, Uint32Array,
    onCard: () => gl, FULL: new Set(['galaxies', 'glow']), NONE: new Set(),
    studioCard: { density: () => 1.5 }, pacer, Q: 4, pane: null, paneKey: '', cardSize: '',
    lastDensity: 0, uploaded: true, web: [], restDue: 0, rested: true,
    clamp: (n, a = 0, b = 1) => Math.max(a, Math.min(b, n)), ease: n => n,
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  };
  vm.runInNewContext(drawing + '\n;globalThis.draw = dots;', env);
  function draw(i, gap = 50, width = 853) {
    now += gap;
    // Small changes in both zoom and position; canvas dimensions stay the same.
    env.draw(ctx, width, 533, [1, 0, 0], [0, 1, 0], 1e-6 + i * 1e-9, 400 + i * .01, 266, 1e9, 1);
  }
  return { draw, skipped, pacer };
}

test('ordinary zoom frames are sampled; allocation frames alone are skipped', () => {
  const s = scene();
  for (let i = 0; i < 8; i++) s.draw(i);
  assert.deepEqual(s.skipped, [true, false, false, false, false, false, false, false]);
  s.draw(9, 50, 900);
  assert.equal(s.skipped.at(-1), true, 'changing canvas dimensions reallocates buffers');
});

test('a slow continuous survey zoom tries a weak-card step and can undo an unhelpful step', () => {
  const s = scene();
  for (let i = 0; i < 65; i++) s.draw(i);
  assert.equal(s.pacer.level, 1, 'the slow zoom triggers a step even though every picture changes');
  for (let i = 65; i < 150; i++) s.draw(i);
  assert.equal(s.pacer.level, 0, 'an unchanged 50 ms gap causes the ineffective step to be undone');
  assert.equal(s.pacer.info.done, true);
});

test('a smooth continuous survey zoom stays at full detail', () => {
  const s = scene();
  for (let i = 0; i < 100; i++) s.draw(i, 16.7);
  assert.equal(s.pacer.level, 0);
  assert.equal(s.pacer.info.done, true);
});
