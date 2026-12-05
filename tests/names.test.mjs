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
  location: { search: '', hash: '', href: 'http://localhost/scale/' },
});
{ const d = globalThis.document; globalThis.document = new Proxy({}, { get: (_, k) => (k === 'currentScript' ? null : d[k]) }); }  // home/journey.js reads currentScript.src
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

test('the zoom centers one valence quark, crosses its marker, then exposes the separate radius bound', () => {
  const inks = ['#ff966e', '#63efb4', '#79acff'];
  sizes.layout({chrome:0, press:true});
  const quarkStop = sizes.explorerStops.find(s=>s.key==='quark');
  const boundStop = sizes.explorerStops.find(s=>s.key==='quark-bound');
  assert.equal(quarkStop.title,'Up quark');
  assert.equal(boundStop.title,'Quark radius bound');
  for (const [w,h] of [[370,468],[940,640]]) {
    const render = (span, time, turn) => {
      const markers = [], particles = [];
      const ctx = new Proxy({}, {get(obj,key) {
        if (key === 'createRadialGradient') return (_x,_y,_r,x,y,r) => ({
          addColorStop(_stop,color) {
            if (inks.includes(color)) this.marker = {x,y,r,color};
          },
        });
        if (key === 'fill') return () => {
          const marker = obj.fillStyle?.marker;
          if (inks.includes(marker?.color)) markers.push({...marker,alpha:obj.globalAlpha});
        };
        return obj[key] ?? any();
      }});
      ink.begin();
      sizes.zoom(ctx,w,h,span*w/sizes.short(w,h),time,turn,{explorer:true,particles});
      return {markers,particles};
    };
    for (const time of [0,2.7,43]) {
      const {markers,particles} = render(3.2e-15,time,null);
      assert.deepEqual(markers.map(p=>p.color),inks);
      assert.deepEqual(particles.map(p=>p.id),[0,1,2]);
      const [a,b,c] = markers;
      const area = Math.abs((b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x))/2;
      assert.ok(area > .012*Math.min(w,h)**2, 'valence markers collapsed in the starting view');
      for (const [i,p] of markers.entries()) {
        assert.equal(sizes.pick(p.x,p.y),i===2 ? 'Down quark' : 'Up quark');
        assert.ok(Math.abs(particles[i].pan - (2*p.x/w-1)) < 1e-7);
      }
      for (const turn of [null, [0,0,1,0,1,0,-1,0,0]]) {
        const sample = span => {
          const coral = render(span,time,turn).markers.filter(p=>p.color===inks[0]);
          assert.ok(coral.length<=1,'selected marker drawn twice');
          if (coral.length) assert.ok(Math.hypot(coral[0].x-w/2,coral[0].y-h/2)<1e-6,'off-axis passage');
          return {r:coral[0]?.r,alpha:coral[0]?.alpha,hit:sizes.pick(w/2,h/2)};
        };
        const spans = [7.5e-16,quarkStop.span,4.1e-16,3e-16,2e-16,1.8e-16,1e-16,boundStop.span];
        const inward = spans.map(sample);
        assert.deepEqual(spans.toReversed().map(sample).reverse(),inward);
        assert.match(inward[1].hit,/^Up quark/);
        assert.equal(inward[1].alpha,1);
        for (let i=2;i<=4;i++) {
          assert.ok(inward[i].r>inward[i-1].r,'marker did not open out');
          assert.ok(inward[i].alpha<inward[i-1].alpha,'core stayed bright through focus');
        }
        for (const past of inward.slice(5)) {
          assert.equal(past.r,undefined,'quark marker followed the camera past its plane');
          assert.doesNotMatch(past.hit??'',/^Up quark/);
        }
      }
    }
  }
});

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

test('the proton sea fluctuates in pairs at fixed magnification and retraces at a fixed clock', () => {
  const w=386, h=500, inks=new Set(['#d5a9dc','#9bd5d4','#e8bd91']);
  sizes.layout({chrome:0});
  function frame(time, span=1.75e-15, turn=null) {
    const filled=[], hollow=[];
    let circle=null;
    const ctx=new Proxy({globalAlpha:1}, {get(obj,key) {
      if (key==='beginPath') return () => { circle=null; };
      if (key==='arc') return (x,y) => { circle=[x,y]; };
      if (key==='fill' || key==='stroke') return () => {
        const ink=key==='fill' ? obj.fillStyle : obj.strokeStyle;
        if (circle && inks.has(ink)) (key==='fill' ? filled : hollow).push([...circle,obj.globalAlpha]);
      };
      return obj[key] ?? any();
    }});
    ink.begin();
    sizes.zoom(ctx,w,h,span*w/sizes.short(w,h),time,turn,{explorer:true});
    assert.equal(filled.length,hollow.length);
    return filled.map((p,i)=>({p,q:hollow[i]}));
  }
  const times=Array.from({length:23},(_,i)=>43+i*.16);
  const frames=times.map(t=>frame(t));
  assert.ok(new Set(frames.map(pairs=>pairs.length)).size>2, 'the same pairs were drawn throughout');
  for (const pairs of frames) {
    assert.ok(pairs.some(({p,q})=>p[2]>.45 && Math.hypot(p[0]-q[0],p[1]-q[1])>8));
    assert.ok(pairs.every(({p,q})=>p[2]===q[2]), 'only one member of a pair faded');
  }
  const close=frame(43,.8e-15);
  assert.equal(frame(43,2.5e-18).length,0);
  assert.deepEqual(frame(43,.8e-15),close);
  assert.deepEqual(frame(43),frames[0]);
  const turned=frame(43,1.75e-15,[0,0,1,0,1,0,-1,0,0]);
  assert.deepEqual(turned.map(({p})=>p[2]),frames[0].map(({p})=>p[2]));
  assert.notDeepEqual(turned[0].p.slice(0,2),frames[0][0].p.slice(0,2));
});

test('an unlabeled dust particle retains its hit area without a floating marker in the explorer', () => {
  const w = 386, h = 500;
  const markers = [];
  const ctx = new Proxy({}, { get(obj,key) {
    if (key === 'arc') return (x,y,r) => {
      if (r === 4.5 && obj.fillStyle === ink.PLATE) markers.push([x,y]);
    };
    return obj[key] ?? any();
  }});
  sizes.layout({ chrome: 0, press: true });
  ink.begin();
  sizes.zoom(ctx,w,h,.0014,43,null,{explorer:true});
  assert.deepEqual(markers,[]);
  const hits = [];
  for (let x = 0; x < w; x += 4) for (let y = 0; y < h; y += 4) {
    if (sizes.pick(x,y)?.startsWith('Fine dust')) hits.push([x,y]);
  }
  assert.ok(hits.length > 0);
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

test('the explorer draws no sparrow and leaves the pigeon to the street camera', () => {
  for (const width of [24, 20, 12, 4, 1.4, .6, .3]) {
    assert.equal(subject('sparrow', width).fill, 0);
    assert.equal(subject('pigeon', width).fill, 0);
  }
  assert.ok(!sizes.explorerStops.some(s => s.key === 'sparrow'), 'no sparrow stop in the explorer');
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

test('the leaf, bee and mosquito can be seen as soon as their silhouettes resolve', () => {
  for (const [key, width] of [['leaf',2.4], ['bee',.72], ['mosquito',.25]]) {
    assert.ok(subject(key,width).fill > .1, key + ' missing at ' + width + ' m');
  }
});

test('the louse and tick resolve on approach and can each be pressed at their stop', () => {
  const ctx = any();
  for (const [key, title] of [['tick', 'Blacklegged tick'], ['louse', 'Head louse']]) {
    assert.equal(subject(key, 12).fill, 0);
    assert.ok(subject(key, .25).fill > .1, title + ' missing on approach');
    assert.equal(subject(key, 35e-6).fill, 0, title + ' still visible inside skin');
    const stop = sizes.explorerStops.find(s => s.key === key);
    assert.equal(stop.title, title);
    for (const [w, h] of [[920, 610], [350, 520]]) {
      sizes.layout({ chrome: 0, press: true });
      ink.begin();
      sizes.zoom(ctx, w, h, stop.span * w / sizes.short(w,h), 43, null, { explorer:true });
      let hit;
      for (let x = 6; x < w && !hit; x += 8) for (let y = 6; y < h && !hit; y += 8) {
        const label = sizes.pick(x, y);
        if (label?.startsWith(title)) hit = label;
      }
      assert.ok(hit, title + ' has no visible tap target at ' + w + ' px');
      assert.equal(noteFor(hit, []).title, title);
      assert.ok(noteFor(title, []).body.length, 'stop also opens the specimen note');
    }
  }
});

test('the main path follows chromosome 2 and the pore is a separate view at the same width', () => {
  const sequence = sizes.explorerStops.map(s => s.key);
  assert.deepEqual(sequence.slice(sequence.indexOf('mitosis'), sequence.indexOf('dna') + 1),
    ['mitosis','chromosome','chromatid','loop','pore','chromatin','nucleosome','dna']);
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
    assert.ok(sizes.named().includes('Chromosome 2 · metaphase'));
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

test('the size spheres share a center and the closed string shows one Planck length to scale', async () => {
  const { drawTheory, THEORY_RADII, THEORY_STOPS } = await import('../scale/theory.js');
  const spheres = (width, w = 386, h = 443, turn = null) => {
    const fills = [];
    const ctx = new Proxy({}, { get(obj,key) {
      if (key === 'createRadialGradient') return (x0,y0,r0,x,y,r) => {
        if (Math.abs(r0 - r * .05) < 1e-8 && r > 3) fills.push([x,y,r]);
        return {addColorStop() {}};
      };
      return obj[key] ?? any();
    }});
    ink.begin();
    sizes.zoom(ctx,w,h,width,0,turn,{explorer:true,drawTheory,theoryRadii:THEORY_RADII});
    for (const [x,y] of fills) assert.deepEqual([x,y],[w/2,h/2]);
    return fills.map(s => s[2]);
  };
  for (const [width, radius] of [[2.5e-18,1e-18], [4.4e-24,1e-24], [1.1e-29,THEORY_RADII[1].size],
    [4e-26,1e-26], [9.7e-32,sizes.SIZES.gut], [4.2e-35,sizes.SIZES.planck]]) {
    assert.ok(spheres(width).some(px => Math.abs(px - radius * 386 / width) < 1e-7), 'missing sphere at ' + width);
  }
  const loopSpan = THEORY_STOPS.find(stop => stop.key === 'string').span;
  const loopRadius = THEORY_RADII.find(mark => mark.comparePlanck).size;
  for (const [w,h] of [[350,520],[920,610]]) {
    const side = sizes.short(w,h);
    for (const turn of [null,[0,0,1, 0,1,0, -1,0,0]]) {
      const quarkSpan = 2.5e-18, bound = sizes.SIZES.quark * side / quarkSpan;
      spheres(quarkSpan*w/side,w,h,turn);
      assert.match(sizes.pick(w/2,h/2),/radius bound/);
      assert.match(sizes.pick(w/2+bound*.72,h/2),/radius bound/);
      assert.match(sizes.pick(w/2+bound*1.45,h/2),/^Reference radius/);
      for (const span of [loopSpan,4.5e-34]) {
        const radii = spheres(span*w/side,w,h,turn);
        assert.equal(radii.length,2);
        assert.ok(Math.abs(radii[0] - loopRadius*side/span) < 1e-7);
        assert.ok(Math.abs(radii[1] - sizes.SIZES.planck*side/span) < 1e-7);
        assert.ok(sizes.named().includes('Planck length'));
        assert.equal(sizes.pick(w/2 + radii[1]/2,h/2),'Planck length');
        assert.match(sizes.pick(w/2 + radii[0]*.8,h/2),/^Closed string/);
      }
      const [planck,...others] = spheres(4.2e-35*w/side,w,h,turn);
      assert.ok(Math.abs(planck - sizes.SIZES.planck*side/4.2e-35) < 1e-7);
      assert.equal(others.length,0);
    }
  }
});

test('the visible neighboring histone cores keep their material through the DNA approach', () => {
  sizes.layout({ chrome: 0 });
  const sample = width => {
    const alphas = [];
    const ctx = new Proxy({ globalAlpha: 1 }, { get(obj,key) {
      if (key === 'createRadialGradient') return () => ({
        addColorStop(stop, color) {
          if (stop === .55 && color === '#b3896a') alphas.push(obj.globalAlpha);
        },
      });
      return obj[key] ?? any();
    }});
    ink.begin();
    sizes.zoom(ctx,386,443,width,0,null,{explorer:true,only:['nucleosome'],measured:[]});
    return alphas.filter(alpha => alpha >= .95).length;
  };
  const widths = [77e-9, 44e-9, 22e-9];
  const counts = widths.map(sample);
  assert.deepEqual(widths.toReversed().map(sample).reverse(), counts);
  for (const [i,count] of counts.entries()) {
    assert.ok(count >= 2, 'only ' + count + ' solid histone cores at ' + widths[i] + ' m');
  }
});

test('packed chromatin surrounds the chosen loop and recedes at the DNA scale', () => {
  const w=386, h=443;
  sizes.layout({chrome:0});
  function field(nm, turn) {
    let x, y;
    const quadrants=[0,0,0,0];
    const ctx=new Proxy({globalAlpha:1}, {get(obj,key) {
      if (key==='translate') return (px,py) => { x=px; y=py; };
      if (key==='createRadialGradient') return () => ({addColorStop(stop,color) {
        if (stop===.55 && color==='#79655c' && obj.globalAlpha>.15 &&
            x>=0 && x<=w && y>=0 && y<=h) quadrants[Number(x>w/2)+2*Number(y>h/2)]++;
      }});
      return obj[key]??any();
    }});
    ink.begin();
    sizes.zoom(ctx,w,h,nm*1e-9*w/sizes.short(w,h),0,turn,{explorer:true,only:['nucleosome'],measured:[]});
    return quadrants;
  }
  for (const turn of [null,[0,0,1,0,1,0,-1,0,0]]) {
    const widths=[145,105,77,43,24,9], seen=widths.map(nm=>field(nm,turn));
    assert.deepEqual([...widths].reverse().map(nm=>field(nm,turn)).reverse(),seen);
    // On the exposed face, neighbors reach into every quadrant. Seen edge-on,
    // they cluster on the side where the chromatid continues behind the locus.
    for (const counts of seen.slice(0,3)) assert.ok(counts.filter(n=>n>0).length >= (turn ? 2 : 4));
    assert.ok(seen[3].some(n=>n>0), 'the histones lost their immediate neighbors');
    assert.equal(seen.at(-1).reduce((a,b)=>a+b),0);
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

test('chromosome 2 and the spindle stay inside the dividing cell through zoom and rotation', () => {
  sizes.layout({chrome:0});
  for (const [w,h] of [[920,610],[350,520]]) {
    for (const turn of [null,[0,0,1,0,1,0,-1,0,0],[1,0,0,0,0,-1,0,1,0]]) {
      function sample(span) {
        let cell = null, caps = [];
        const outline = [];
        // The cell's outline (a circle stroked in the membrane's colour), the discs of every
        // chromatid's outline (filled in the chromatids' rim tones: chromosome 2's sisters and
        // the others) and the two round ends of every rod drawn (the centrioles).
        const RIMS = ['#24121f','#2c1626','#4a2f1f','#5b3313'];
        const ctx = new Proxy({}, {
          get:(obj,k)=>{
            if (k==='beginPath') return ()=>{caps=[];};
            if (k==='arc') return (x,y,r)=>{ caps.push([x,y,r]); };
            if (k==='stroke') return ()=>{ if (obj.strokeStyle==='#f0c8d6' && caps.length===1) cell=caps[0]; };
            if (k==='fill') return ()=>{ if (RIMS.includes(obj.fillStyle)) outline.push(...caps); };
            if (k==='createLinearGradient') return ()=>({addColorStop:at=>{ if (at===.42 && caps.length===2) outline.push(...caps); }});
            return obj[k]??any();
          }});
        const width=span*w/sizes.short(w,h);
        ink.begin(); sizes.zoom(ctx,w,h,width,0,turn,{explorer:true,only:['mitosis','nucleosome'],measured:[]});
        assert.ok(cell,'missing dividing cell at '+span);
        assert.ok(outline.length>=40,'missing chromosomes at '+span);
        for (const [x,y,r] of outline) assert.ok(Math.hypot(x-cell[0],y-cell[1])+r<cell[2]*1.02,'a chromosome left the cell at '+span);
        return [(outline[0][0]-cell[0])/cell[2],(outline[0][1]-cell[1])/cell[2]];
      }
      const spans=[24e-6,16e-6,11e-6,8.2e-6,6.4e-6];
      const inward=spans.map(s=>sample(s)), outward=spans.toReversed().map(s=>sample(s)).reverse();
      assert.deepEqual(inward,outward);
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

// What a stop is for is in its frame and can be pressed, with the things beside it, on a wide
// frame and a narrow one, whether or not its name has room to be written (Brandon, 2026-11-25:
// "the nuclear pore and the virus are unlabelled with no info to open").
test('the things at the nuclear pore and the grain of sand stops can be pressed', () => {
  const ctx = any();
  sizes.layout({ chrome: 0, press: true }); ink.fit(40, 40);              // as app.js sets them
  const pressable = (key, w, h) => {
    const { span } = sizes.explorerStops.find((s) => s.key === key), found = new Set();
    for (const time of [0, 2, 5]) {
      ink.begin(); sizes.zoom(ctx, w, h, span * w / sizes.short(w, h), time, null, { explorer: true, poreFocus: key === 'pore' ? 1 : 0 });
      for (let x = 0; x < w; x += 6) for (let y = 0; y < h; y += 6) { const t = sizes.pick(x, y); if (t) found.add(t.split(' · ')[0]); }
    }
    return found;
  };
  const has = (found, names, where) => { for (const n of names) assert.ok(found.has(n), `${where}: ${n} cannot be pressed; found ${[...found].join(', ')}`); };
  for (const [w, h] of [[920, 610], [350, 520]]) {
    has(pressable('pore', w, h), ['Nuclear pore', 'Adenovirus', 'Influenza virus', 'SARS-CoV-2', 'Rhinovirus'], `pore, ${w} px`);
    has(pressable('sand', w, h), ['Grain of sand', 'Human hair', 'Grain of table salt'], `sand, ${w} px`);
  }
  has(pressable('sand', 920, 610), ['Poppy seed'], 'sand, 920 px');
  ink.fit(84, 64);
});

test('Read more opens a note at every stop', async () => {
  const { STOP_NOTES, NOTES } = await import(pathToFileURL(path.join(page, 'notes.js')));
  const app = fs.readFileSync(path.join(page, 'app.js'), 'utf8');
  const wide = [...app.matchAll(/\["([^"]+)", (?:null|\d[^,\]]*), "/g)].map((m) => m[1]);
  assert.ok(wide.length > 15, `only ${wide.length} stops found in app.js`);
  // As app.js looks it up: the stop's own entry, else its name.
  for (const title of sizes.explorerStops.filter((s) => s.title).map((s) => s.title).concat(wide)) {
    assert.ok(NOTES[STOP_NOTES[title] || title.toLowerCase()], `${title}: Read more opens nothing`);
  }
});
