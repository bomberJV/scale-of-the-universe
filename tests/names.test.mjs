// Every name the zoom below 24 m writes, and every wave in the strip, must open a note when
// pressed: a thing with a name and nothing behind it reads as broken (Brandon, 2026-11-25:
// "things like the nuclear pore and the virus are unlabled and have no info").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const page = path.join(root, 'scale');
const html = fs.readFileSync(path.join(page, 'index.html'), 'utf8');
const classic = [...html.matchAll(/<script src="([^"]+)" defer><\/script>/g)].map((m) => m[1]);

const any = () => new Proxy(function () {}, {
  get: (_, key) => (key === Symbol.toPrimitive ? () => 0 : any()),
  apply: () => any(),
  construct: () => any(),
});
const storage = { getItem: () => null, setItem() {}, removeItem() {} };
Object.assign(globalThis, {
  window: globalThis, document: any(), matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  requestAnimationFrame: () => 0, cancelAnimationFrame() {}, addEventListener() {}, removeEventListener() {}, localStorage: storage, sessionStorage: storage,
});
for (const src of classic) vm.runInThisContext(fs.readFileSync(path.join(page, src), 'utf8'), { filename: src });
const sizes = vm.runInThisContext('redSizes'), ink = vm.runInThisContext('redInk');
const { noteFor } = await import(pathToFileURL(path.join(page, 'notes.js')));
const { waveNote } = await import(pathToFileURL(path.join(page, 'waves.js')));
// What app.js tells the lettering opens a note.
const opens = (t) => { const n = waveNote(t) || noteFor(t, []); return !!(n && n.body && n.body.length); };
ink.links(opens);

// Every name the zoom has at any width, on a wide frame and a narrow one, at a few moments.
function names() {
  const seen = new Set(), ctx = any();
  sizes.layout({ chrome: 0, press: true });
  for (const [w, h] of [[920, 610], [350, 520]]) {
    for (let l = Math.log10(24); l > -34.8; l -= .04) {
      for (const time of [0,3.7,11.3]) {
        for (const poreFocus of l < -5 && l > -8 ? [0,1] : [0]) {
          ink.begin(); sizes.zoom(ctx,w,h,10**l,time,null,{explorer:true,poreFocus});
          for (const n of sizes.named()) seen.add(n);
        }
      }
    }
  }
  return [...seen];
}

test('every name in the zoom below 24 m opens a note', () => {
  const all = names();
  assert.ok(all.length > 60, `only ${all.length} names found`);
  for (const must of ['Nuclear pore', 'Adenovirus', 'Influenza virus', 'SARS-CoV-2', 'Rhinovirus', 'Ribosome']) assert.ok(all.some((n) => n.startsWith(must)), `${must} is never named`);
  // A figure written like a name (an angle on a molecule) opens nothing and is not offered to press.
  const figure = (n) => !/[A-Za-z]{3}/.test(n);
  const without = all.filter((n) => !figure(n) && !opens(n));
  assert.deepEqual(without, [], 'names without a note');
});

test('a named thing in the frame can be pressed, whether or not its name is written', () => {
  const ctx = any();
  sizes.layout({ chrome: 0, press: true });
  const found = new Set();
  for (const W of [1.4e-6, 9.5e-7, 6e-7]) {
    ink.begin(); sizes.zoom(ctx, 920, 610, W, 2, null);
    for (let x = 0; x < 920; x += 8) for (let y = 0; y < 610; y += 8) { const t = sizes.pick(x, y); if (t) found.add(t.split(' · ')[0]); }
  }
  assert.ok(found.has('Nuclear pore'), `the nuclear pore cannot be pressed; found ${[...found].join(', ')}`);
  assert.ok([...found].some((n) => /virus|SARS/.test(n)), `no virus can be pressed; found ${[...found].join(', ')}`);
  assert.ok(found.size >= 4, `only ${[...found].join(', ')} can be pressed`);
  assert.ok(![...found].some((n) => !/[A-Za-z]{3}/.test(n)), 'a bare figure is offered to press');
  assert.equal(sizes.pick(-500, -500), null);
});

// Draw one subject at a time with the real projection and materials but no labels.
function subject(key, width, turn = null) {
  const data = { fill: 0, rim: 0 };
  let aperture = false;
  const ctx = new Proxy({ globalAlpha: 1 }, {
    get: (obj, k) => {
      if (k === 'beginPath') return () => { aperture = false; };
      if (k === 'arc') return (x, y, r) => { aperture = x === 0 && y === 0 && r > .45 && r < 1; };
      if (k === 'fill') return () => { data.fill = Math.max(data.fill, obj.globalAlpha); };
      if (k === 'stroke') return () => { if (aperture) data.rim = Math.max(data.rim, obj.globalAlpha); };
      return obj[k] ?? any();
    }
  });
  sizes.layout({ chrome: 0 }); ink.begin();
  data.bee = sizes.zoom(ctx, 920, 610, width, 0, turn, { explorer: true, only: [key], measured: [], poreFocus:key==='pore'?1:0 });
  return data;
}

test('the sparrow enters from street scale and the close-up leaves the pigeon to the street camera', () => {
  assert.equal(subject('sparrow', 24).fill, 0);
  const early = subject('sparrow', 20).fill, nearer = subject('sparrow', 12).fill;
  assert.ok(early > 0 && early < .3);
  assert.ok(nearer > .6 && nearer > early);
  for (const width of [20, 4, 1.4, .6]) assert.equal(subject('pigeon', width).fill, 0);
});

test('the projected pore rim persists as individual subunits resolve', () => {
  let previous = null;
  for (let pixels = 16; pixels <= 38; pixels += 2) {
    const rim = subject('pore', 920 * 120e-9 / pixels).rim;
    assert.ok(rim > .2, 'missing aperture at ' + pixels + ' px');
    if (previous !== null) assert.ok(Math.abs(rim - previous) < .14, 'abrupt rim change at ' + pixels + ' px');
    previous = rim;
  }
});

test('the main path follows chromosome 2 and the pore is a separate view at the same width', () => {
  const sequence = sizes.explorerStops.map(s => s.key);
  assert.deepEqual(sequence.slice(sequence.indexOf('nucleus'), sequence.indexOf('dna') + 1),
    ['nucleus','chromosome','chromatid','loop','pore','chromatin','nucleosome','dna']);
  assert.ok(!sizes.STOPS.some(s => s.key === 'chromosome' || s.key === 'chromatin'));
  const ctx = any();
  sizes.layout({ chrome: 0, press: true });
  for (const [w,h] of [[920,610],[350,520]]) {
    const atStop = (key,poreFocus=0) => {
      const {span} = sizes.explorerStops.find(s => s.key === key);
      ink.begin(); sizes.zoom(ctx,w,h,span*w/sizes.short(w,h),0,null,{explorer:true,poreFocus});
    };
    atStop('chromosome');
    assert.equal(noteFor(sizes.pick(w/2,h/2),[]).key,'chromosome');
    assert.ok(sizes.named().includes('Chromosome 2 · early prophase'));
    atStop('chromatid');
    assert.equal(noteFor(sizes.pick(w/2,h/2),[]).key,'sister chromatid');
    atStop('loop');
    assert.equal(noteFor(sizes.pick(w/2,h/2),[]).key,'chromatin loop');
    assert.ok(!sizes.named().some(n => n.startsWith('Nuclear pore')));
    atStop('pore',1);
    const picked = new Set();
    for(let x=6;x<w;x+=6)for(let y=6;y<h;y+=6)picked.add(sizes.pick(x,y)?.split(' · ')[0]);
    for (const name of ['Adenovirus','Influenza virus','SARS-CoV-2','Rhinovirus']) {
      assert.ok(picked.has(name),name+' body cannot be pressed at '+w+' px');
      assert.ok(opens(name));
    }
    atStop('chromatin');
    assert.ok(sizes.named().some(n => n.startsWith('Chromatin')));
    assert.equal(noteFor(sizes.pick(w/2,h/2),[]).key,'chromatin');
    atStop('nucleosome');
    assert.equal(noteFor(sizes.pick(w/2,h/2),[]).key,'nucleosome');
  }
});

test('both ends of the selected chromosome loop meet its molecular chain through zoom and rotation', () => {
  const distance = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1]);
  for (const [w,h,turn] of [[920,610,null],[350,520,[0,0,1,0,1,0,-1,0,0]]]) {
    const sample = span => {
      let path = [];
      const joins = [], chains = [];
      const ctx = new Proxy({}, {get:(obj,k) => {
        if(k==='beginPath') return () => {path=[];};
        if(k==='moveTo' || k==='lineTo') return (x,y) => path.push([x,y]);
        if(k==='stroke') return () => {
          if(obj.strokeStyle==='#ffce82') joins.push(path);
          if(obj.strokeStyle==='#ffdd97') chains.push(path);
        };
        return obj[k]??any();
      }});
      ink.begin(); sizes.zoom(ctx,w,h,span*w/sizes.short(w,h),0,turn,{explorer:true});
      assert.equal(joins.length,2);
      assert.equal(chains.length,1);
      const chain=chains[0], ends=[joins[0][0],joins[0].at(-1),joins[1][0],joins[1].at(-1)];
      for(const p of [chain[0],chain.at(-1)]) assert.ok(ends.some(e=>distance(p,e)<.0001),'a loop end moved away from its DNA');
      return chain[0];
    };
    const widths=Array.from({length:22},(_,i)=>1.7e-6*.93**i);
    const out=widths.map(sample), back=widths.toReversed().map(sample);
    for(let i=0;i<out.length;i++) {
      assert.ok(distance(out[i],back[out.length-i-1])<.0001);
      if(i) assert.ok(distance(out[i],out[i-1])<Math.min(w,h)*.065,'the tracked loop jumped while zooming');
    }
  }
});

test('the two sister chromatids stay inside the projected nucleus through zoom and rotation', () => {
  sizes.layout({chrome:0});
  for (const [w,h] of [[920,610],[350,520]]) {
    for (const turn of [null,[0,0,1,0,1,0,-1,0,0],[1,0,0,0,0,-1,0,1,0]]) {
      function sample(span, paintOnly=false) {
        let ellipse, origin, tilt, axes, caps = [], chromatin = false;
        const outline = [], paint = [];
        // Collect the actual nuclear ellipse and the two round ends of each rendered
        // arm segment. Both are in canvas pixels after the visitor's camera turn.
        const ctx = new Proxy({}, {get:(obj,k)=>{
          if (k==='translate') return (x,y)=>{origin=[x,y];};
          if (k==='rotate') return angle=>{tilt=angle;};
          if (k==='scale') return (x,y)=>{axes=[x,y];};
          if (k==='beginPath') return ()=>{caps=[];};
          if (k==='arc') return (x,y,r)=>{caps.push([x,y,r]);};
          // The condensing paint is drawn as soft sprites; keep their centres.
          if (k==='drawImage') return (img,x,y,dw)=>{if(chromatin && dw>2) paint.push([x+dw/2,y+dw/2,dw/2]);};
          if (k==='createRadialGradient') return ()=>({addColorStop:(at,ink)=>{
            if (at===.55 && ink==='#514c77') ellipse={origin,tilt,axes};
          }});
          if (k==='createLinearGradient') return ()=>({addColorStop:at=>{
            if (at===.42 && caps.length===2) outline.push(...caps);
          }});
          return obj[k]??any();
        }});
        const width=span*w/sizes.short(w,h);
        ink.begin(); sizes.zoom(ctx,w,h,width,0,turn,{explorer:true,only:['cell'],measured:[]});
        chromatin = true;
        ink.begin(); sizes.zoom(ctx,w,h,width,0,turn,{explorer:true,only:['nucleosome'],measured:[]});
        assert.ok(ellipse,'missing nuclear envelope at '+span);
        if (paintOnly) {
          assert.ok(paint.length>=60,'missing chromosome paint at '+span);
          const [cx,cy]=ellipse.origin, [rx,ry]=ellipse.axes, c=Math.cos(ellipse.tilt), s=Math.sin(ellipse.tilt);
          for (const [x,y,r] of paint) {
            const d=Math.hypot((c*(x-cx)+s*(y-cy))/rx,(-s*(x-cx)+c*(y-cy))/ry);
            assert.ok(d<1,'chromosome paint left the nucleus at '+span);
          }
          return;
        }
        assert.ok(outline.length>=120,'missing sister chromatids at '+span);
        const [cx,cy]=ellipse.origin, [rx,ry]=ellipse.axes;
        const c=Math.cos(ellipse.tilt), s=Math.sin(ellipse.tilt);
        const normalized=(x,y)=>[(c*(x-cx)+s*(y-cy))/rx,(-s*(x-cx)+c*(y-cy))/ry];
        for (const [x,y,r] of outline) {
          for(let i=0;i<16;i++) {
            const angle=i*Math.PI/8;
            const distance=Math.hypot(...normalized(x+r*Math.cos(angle),y+r*Math.sin(angle)));
            assert.ok(distance<1,'a chromosome arm crossed the envelope at '+span);
          }
        }
        return normalized(outline[0][0],outline[0][1]);
      }
      // From the painted territory the paint condenses into the two sisters,
      // which become solid from about 11 µm.
      for (const span of [24e-6,20e-6,16e-6,13e-6,12e-6,11e-6]) sample(span,true);
      const spans=[11e-6,10e-6,8.2e-6,7.2e-6,6.4e-6];
      const inward=spans.map(s=>sample(s)), outward=spans.toReversed().map(s=>sample(s)).reverse();
      assert.deepEqual(inward,outward);
      for(const [x,y] of inward) assert.ok(Math.hypot(x-inward[0][0],y-inward[0][1])<.01,
        'the chromosome moved relative to the nuclear outline during zoom');
    }
  }
});

test('the bee sound source follows the visible model through zoom and rotation', () => {
  const bee = subject('bee', .06).bee, far = subject('bee', .3).bee;
  const reversed = subject('bee', .06, [-1, 0, 0, 0, 1, 0, 0, 0, -1]).bee;
  assert.ok(bee.level > .8 && bee.pan > .1);
  assert.ok(far.depth > bee.depth && Math.abs(far.pan) < Math.abs(bee.pan));
  assert.ok(reversed.pan < -.1);
  assert.equal(subject('bee', 2).bee, null);
});
