import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { drawTheory, THEORY_STOPS, THEORY_RADII, theoryCompanion, theoryFigure } from '../scale/theory.js';
import { noteFor } from '../scale/notes.js';

const source = readFileSync(new URL('../home/red/sizes.js',import.meta.url),'utf8');
const sizes = vm.runInNewContext(source + '\nredSizes');
globalThis.redSizes = sizes;
const identity = [1,0,0, 0,1,0, 0,0,1], turned = [.8,0,.6, 0,1,0, -.6,0,.8];
function drawing() {
  const pen = {
    strokes: [], arcs: [], text: [], points: [], backgrounds: 0,
    save() {}, restore() {}, closePath() {}, fill() {}, clip() {}, setLineDash() {}, setTransform() {},
    fillRect() { this.backgrounds++; },
    measureText(value) { return {width:value.length*8.5}; },
    fillText(value) { this.text.push(value); },
    createLinearGradient() { return { addColorStop() {} }; },
    beginPath() { this.points = []; },
    moveTo(x,y) { this.points.push([x,y]); }, lineTo(x,y) { this.points.push([x,y]); },
    stroke() { this.strokes.push(this.points); }, arc(x,y,r) { this.arcs.push([x,y,r]); },
  };
  return pen;
}
function draw(span, mark, time = .25, orientation = identity) {
  const w = 800, h = 520, ctx = drawing();
  ctx.model = drawTheory(ctx, { S:span, W:span*w/h, w, h, px:h/span, cx:w/2, cy:h/2 },time,orientation,mark,1);
  return ctx;
}

test('a fixed, visible reference radius spans every interval from the quark bound to the Planck length', () => {
  for (const side of [260, 348, 520, 880]) {
    const path = [];
    for (let power=-17.6; power >= -34.40; power-=.02) {
      const span=10**power, mark=sizes.referenceAt(span,THEORY_RADII,side);
      assert.ok(mark, 'missing radius at '+span);
      const fraction=mark.size/span;
      assert.ok(fraction > .022 && fraction < .83, span+' selects a radius '+fraction+' of the short side');
      if (mark.kind==='r') assert.ok(Number.isInteger(Math.log10(mark.size)));
      path.push([span,mark]);
    }
    for (const [s,mark] of path.reverse()) assert.equal(sizes.referenceAt(s,THEORY_RADII,side),mark);
    for (const {title,span} of [...THEORY_STOPS, {title:'Grand unification',span:8e-32}]) {
      const mark = sizes.referenceAt(span,THEORY_RADII,side);
      assert.equal(mark.kind,'t'); assert.match(noteFor(title).kind,/^Hypothesis/);
      if (title==='Seesaw neutrino') assert.equal(theoryCompanion(span,side),'seesaw neutrino');
      else if (title==='Grand unification') assert.equal(theoryCompanion(span,side),'where the forces may unite');
      else assert.equal(theoryCompanion(span,side),null);
    }
    assert.equal(sizes.referenceAt(4.2e-35,THEORY_RADII,side).kind,'p');
    assert.equal(sizes.referenceAt(6e-20,THEORY_RADII,side).size,sizes.SIZES.collider);
  }
});

test('only spatial models have geometry, centered on the projected radius and label anchors', () => {
  const [compact,seesaw,string] = THEORY_RADII;
  assert.equal(draw(4*seesaw.size,seesaw).strokes.length,0);
  assert.equal(draw(8e-32,sizes.referenceAt(8e-32,THEORY_RADII)).strokes.length,0);
  assert.ok(draw(6.4e-24,compact).strokes.length>5);
  const span=5.5e-34, a=draw(span,string,.25,turned), b=draw(span,string,1,turned);
  assert.equal(a.arcs.length,6); // six stationary nodes
  assert.deepEqual(a.arcs,b.arcs);
  assert.notDeepEqual(a.strokes,b.strokes);
  const closer=draw(span/1.5,string,.25,turned);
  for (const [i,[x,y]] of a.arcs.entries()) {
    assert.ok(Math.abs(closer.arcs[i][0]-400 - 1.5*(x-400))<1e-9);
    assert.ok(Math.abs(closer.arcs[i][1]-260 - 1.5*(y-260))<1e-9);
  }
  for (const model of [compact,string]) for (const orientation of [identity,turned]) {
    const { edge,anchor }=draw(5.5*model.size,model,0,orientation).model;
    assert.ok(Math.abs((edge[0]+anchor[0])/2-400)<1e-9);
    assert.ok(Math.abs((edge[1]+anchor[1])/2-260)<1e-9);
    if (model===string) {
      const { arcs }=draw(5.5*model.size,model,0,orientation);
      assert.ok(Math.hypot(edge[0]-arcs[4][0],edge[1]-arcs[4][1])<1e-9);
      assert.ok(Math.hypot(anchor[0]-arcs[1][0],anchor[1]-arcs[1][1])<1e-9);
    }
  }
});

test('wave and force figures track the frame width without replacing their canvas', () => {
  globalThis.document = {createElement(tag) {
    const pen = drawing();
    return {tag, style:{}, textContent:'', children:[], pen, getContext:()=>pen, setAttribute(){}, append(...nodes){this.children.push(...nodes);}};
  }};
  try {
    assert.equal(theoryFigure('closed string',4e-34),null);
    const wave = theoryFigure('probe wavelength',1.5e-24), canvas = wave.children[0], caption = wave.children[1];
    const initial = caption.textContent;
    wave.updateWidth(3e-24);
    assert.notEqual(caption.textContent,initial); assert.equal(wave.children[0],canvas);
    assert.equal(canvas.pen.backgrounds,1);
    wave.redraw();
    assert.equal(canvas.pen.backgrounds,2);
    const chart = theoryFigure('where the forces may unite',8e-32), pen=chart.children[0].pen;
    const initialX=pen.arcs.at(-1)[0];
    chart.updateWidth(4e-32);
    assert.ok(pen.arcs.at(-1)[0]>initialX);
    const seesaw=theoryFigure('seesaw neutrino',8e-30);
    assert.ok(seesaw.children[0].pen.text.includes('heavy N'));
  } finally { delete globalThis.document; }
});

test('the reference radius hands over to the next one through shares that change a little at a time', () => {
  for (const side of [260, 348, 520, 880]) {
    let before = null;
    for (let power=-17.6; power >= -34.40; power-=.0155) {         // one quarter of a slider unit
      const now = sizes.referencesAt(10**power,THEORY_RADII,side), total = now.reduce((t,e) => t+e.w, 0);
      assert.ok(Math.abs(total-1) < 1e-9 && now.every(e => e.w > 0), "shares at 10^"+power.toFixed(3)+" side "+side+": "+JSON.stringify(now.map(e => e.w)));
      if (before) {
        const keys = new Set([...before,...now].map(e => e.m));
        for (const m of keys) {
          const a = before.find(e => e.m===m)?.w ?? 0, b = now.find(e => e.m===m)?.w ?? 0;
          assert.ok(Math.abs(a-b) < .3, 'the share of '+m.figure+' changes by '+(b-a).toFixed(2)+' at 10^'+power.toFixed(3)+' (side '+side+')');
        }
      }
      before = now;
    }
  }
});
