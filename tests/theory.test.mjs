import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawTheory, THEORY_STOPS } from '../scale/theory.js';
import { noteFor } from '../scale/notes.js';

const identity = [1,0,0, 0,1,0, 0,0,1];
const turned = [.8,0,.6, 0,1,0, -.6,0,.8];
globalThis.redInk = { caption() {} };

function render(span, w = 800, h = 520, time = .25, orientation = identity) {
  const W = span*w/Math.min(w,h), names = [], arcs = [], strokes = [];
  let points = [];
  const ctx = {
    save() {}, restore() {}, closePath() {}, fill() {}, fillText() {}, setLineDash() {},
    createLinearGradient() { return { addColorStop() {} }; },
    beginPath() { points = []; },
    moveTo(x,y) { points.push([x,y]); }, lineTo(x,y) { points.push([x,y]); },
    stroke() { strokes.push(points); }, arc(x,y,r) { arcs.push([x,y,r]); },
  };
  const weight = drawTheory(ctx, {S:span, W, w, h, px:w/W, cx:w/2, cy:h/2}, time, names, orientation);
  return { weight, names: names.map(n => n.lines[0]), arcs, strokes };
}

test('each speculative station has its own drawing and sourced hypothesis at both aspect ratios', () => {
  const stops = [...THEORY_STOPS, {title:'Grand unification', span:8e-32}];
  const pathSizes = new Set();
  for (const {title,span} of stops) {
    const note = noteFor(title);
    assert.match(note.kind, /^Hypothesis/);
    assert.ok(note.read.some(([label,url]) => label && url.startsWith('https://')));
    for (const [w,h] of [[800,520], [350,470]]) {
      const drawing = render(span,w,h);
      assert.equal(drawing.weight,1);
      assert.deepEqual(drawing.names,[title]);
      assert.ok(drawing.strokes.length >= 5);
      pathSizes.add(drawing.strokes.length);
    }
  }
  assert.equal(pathSizes.size,4);
  const planck = render(4.2e-35);
  assert.equal(planck.weight,0);
  assert.deepEqual(planck.names,[]);
  const bound = noteFor('ZEUS quark radius bound');
  assert.equal(bound.kind,'Experimental upper bound');
  assert.equal(noteFor('Probe wavelength').kind,'Thought experiment');
});

test('a closed string oscillates about stationary nodes and keeps its scale on a rotated return trip', () => {
  const span = THEORY_STOPS.find(s => s.key === 'string').span;
  const start = render(span,800,520,.25,turned);
  const later = render(span,800,520,1,turned);
  assert.equal(start.arcs.length,6);
  assert.deepEqual(later.arcs,start.arcs);
  assert.notDeepEqual(later.strokes,start.strokes);
  const closer = render(span/1.5,800,520,.25,turned);
  for (const [i,[x,y]] of start.arcs.entries()) {
    assert.ok(Math.abs(closer.arcs[i][0]-400 - 1.5*(x-400)) < 1e-9);
    assert.ok(Math.abs(closer.arcs[i][1]-260 - 1.5*(y-260)) < 1e-9);
  }
  assert.deepEqual(render(span,800,520,.25,turned), start);
});
