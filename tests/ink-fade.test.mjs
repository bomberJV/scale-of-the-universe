// Names written through red/ink.js do not pop: one that finds no room, or is no longer written, fades
// out where it was over a fifth of a second; one that is written again goes on from the level it had;
// and none fades in faster than a third of its fade a frame (hub #533, "nothing pops").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = fs.readFileSync(path.join(root, 'home/red/ink.js'), 'utf8');

function load() {
  const box = { t: 0 };
  const sandbox = { performance: { now: () => box.t }, console, Math, Map, Set, Float32Array, WeakMap, String, Number };
  vm.createContext(sandbox);
  vm.runInContext(source + '\n;globalThis.redInk = redInk;', sandbox);
  return { ink: sandbox.redInk, box };
}
// A canvas that remembers the opacity each word was written with.
function canvas() {
  const written = [];
  const ctx = new Proxy({ globalAlpha: 1, font: '', textAlign: 'left', textBaseline: 'alphabetic', fillStyle: '#000', canvas: { width: 400, height: 400 } }, {
    get(target, key) {
      if (key in target) return target[key];
      if (key === 'measureText') return text => ({ width: String(text).length * 6 });
      if (key === 'fillText') return (text, x, y) => { written.push({ text, x, y, alpha: target.globalAlpha }); };
      return () => {};
    },
    set(target, key, value) { target[key] = value; return true; },
  });
  return { ctx, written };
}
const frame = (ink, box, ctx, ms, draw) => { box.t += ms; ink.begin(); draw(); ink.ghosts(ctx); };
const alphaOf = (written, text) => { const found = written.filter(x => x.text === text); return found.length ? found[found.length - 1].alpha : 0; };

test('a name no longer written fades out where it was instead of vanishing', () => {
  const { ink, box } = load(), { ctx, written } = canvas();
  ink.links(() => true);
  for (let i = 0; i < 40; i++) frame(ink, box, ctx, 16.7, () => ink.tag(ctx, ['Empire State Building'], 200, 200, 400, 400, 1));
  const full = alphaOf(written, 'EMPIRE STATE BUILDING');
  assert.ok(full > .9, 'fully shown: ' + full);
  const levels = [];
  for (let i = 0; i < 20; i++) { written.length = 0; frame(ink, box, ctx, 16.7, () => {}); levels.push(alphaOf(written, 'EMPIRE STATE BUILDING')); }
  assert.ok(levels[0] > .85 * full, 'the first frame without it is nearly as strong: ' + levels[0]);
  for (let i = 1; i < levels.length; i++) assert.ok(levels[i] <= levels[i - 1] + 1e-9, 'never brighter again');
  for (let i = 1; i < levels.length; i++) assert.ok(levels[i - 1] - levels[i] < .3, 'no step larger than a third: ' + (levels[i - 1] - levels[i]));
  assert.equal(levels[levels.length - 1], 0, 'gone after a fifth of a second');
});

test('a name written again while it fades goes on from its level, without a jump', () => {
  const { ink, box } = load(), { ctx, written } = canvas();
  ink.links(() => true);
  for (let i = 0; i < 40; i++) frame(ink, box, ctx, 16.7, () => ink.tag(ctx, ['Chrysler Building'], 100, 150, 400, 400, 1));
  for (let i = 0; i < 4; i++) frame(ink, box, ctx, 16.7, () => {});
  written.length = 0; frame(ink, box, ctx, 16.7, () => ink.tag(ctx, ['Chrysler Building'], 100, 150, 400, 400, 1));
  const back = alphaOf(written, 'CHRYSLER BUILDING');
  assert.ok(back > .6, 'comes back near the level it had reached, not from nothing: ' + back);
  let last = back;
  for (let i = 0; i < 30; i++) { written.length = 0; frame(ink, box, ctx, 16.7, () => ink.tag(ctx, ['Chrysler Building'], 100, 150, 400, 400, 1)); const a = alphaOf(written, 'CHRYSLER BUILDING'); assert.ok(Math.abs(a - last) < .36, 'steps stay small'); last = a; }
  assert.ok(last > .98);
});

test('a name fades in over several frames, and a slow frame does not make it a jump', () => {
  const { ink, box } = load(), { ctx, written } = canvas();
  ink.links(() => true);
  const levels = [];
  for (let i = 0; i < 12; i++) { written.length = 0; frame(ink, box, ctx, 400, () => ink.tag(ctx, ['Times Square'], 200, 200, 400, 400, 1)); levels.push(alphaOf(written, 'TIMES SQUARE')); }
  assert.ok(levels[0] < .3, 'starts faint: ' + levels[0]);
  for (let i = 1; i < levels.length; i++) assert.ok(levels[i] - levels[i - 1] < .35, 'a frame of 400 ms still adds at most a third');
  assert.ok(levels[levels.length - 1] > .99);
});

test('a map name written with put() fades in and out, with its dot', () => {
  const { ink, box } = load(), { ctx, written } = canvas();
  const levels = [];
  for (let i = 0; i < 25; i++) { written.length = 0; frame(ink, box, ctx, 16.7, () => { ctx.globalAlpha = .9; ink.put(ctx, 'NEWARK', 50, 60, 'left', 9, [-7, 2.2]); ctx.globalAlpha = 1; }); levels.push(alphaOf(written, 'NEWARK')); }
  assert.ok(levels[0] < .25 && levels[levels.length - 1] > .85);
  const out = [];
  for (let i = 0; i < 16; i++) { written.length = 0; frame(ink, box, ctx, 16.7, () => {}); out.push(alphaOf(written, 'NEWARK')); }
  assert.ok(out[0] > .8 && out[out.length - 1] === 0);
});

test('a gentle label returning while its ghost is visible keeps its position and opacity continuous', () => {
  for (const kind of ['tag', 'block']) {
    const { ink, box } = load(), { ctx, written } = canvas();
    ink.gentle(true);
    const draw = (x, alpha) => kind === 'tag'
      ? ink.tag(ctx, ['Chewing gum'], x, 200, 900, 544, alpha)
      : ink.block(ctx, ['Chewing gum'], x, 200, alpha, { avoid: true, within: 900 });
    for (let i = 0; i < 40; i++) frame(ink, box, ctx, 16.7, () => draw(200, .3));
    // Several frames without a placement, but less than the ghost's 220 ms life.
    for (let i = 0; i < 4; i++) { written.length = 0; frame(ink, box, ctx, 16.7, () => {}); }
    const ghost = written.at(-1);
    assert.ok(ghost.alpha > .1, kind + ' still has a visible ghost');
    written.length = 0;
    frame(ink, box, ctx, 16.7, () => draw(500, .9));
    const returning = written.at(-1);
    assert.ok(Math.hypot(returning.x - ghost.x, returning.y - ghost.y) < 70, kind + ' glides from its visible ghost instead of jumping to the new anchor');
    assert.ok(Math.abs(returning.alpha - ghost.alpha) < .1, kind + ' continues near the ghost opacity when the requested brightness changes');
  }
});
