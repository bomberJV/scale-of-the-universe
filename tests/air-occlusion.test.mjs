import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// The neutral explorer camera at measured crossings of the leaf, bee and seed.
// Record the actual blade paint, leader and dimension calls and press the body.
const identity = [1,0,0,0,1,0,0,0,1];
function visitor() {
  const noop = () => {};
  const gradient = {addColorStop: noop};
  let line = [], fills, labels, measures, clock = 0;
  const ctx = new Proxy({
    beginPath() {line = [];},
    moveTo(x,y) {line.push([x,y]);}, lineTo(x,y) {line.push([x,y]);},
    fill() {if (line.length === 90) fills.push({points: line, alpha: this.globalAlpha});},
    createRadialGradient: () => gradient, createLinearGradient: () => gradient,
    measureText: text => ({width: text.length * 6}), getTransform: () => ({a:1,b:0}),
  }, {get: (obj,key) => key in obj ? obj[key] : noop});
  const redInk = {
    room:{top:0,bottom:0}, PX:8, scale:noop, free:()=>true, opens:()=>true, margin:()=>12,
    figureWidth:()=>30, figure(_ctx,text) {measures.push(text);},
    tag(_ctx,lines) {labels.push(lines[0]);return true;}, block:()=>true, note:noop, dot:noop, caption:noop,
  };
  const realm=vm.createContext({location:{search:''},performance:{now:()=>clock},redInk});
  const src=readFileSync(new URL('../home/red/sizes.js',import.meta.url),'utf8');
  const sizes=vm.runInContext(src+'\nredSizes',realm);
  sizes.layout({chrome:0,press:true});
  return (width,time,x,y,turn=identity,drawHand=null) => {
    fills=[];labels=[];measures=[];clock+=300;
    sizes.zoom(ctx,386,500,width,time,turn,{explorer:true,handTurn:turn,drawHand});
    const blade=fills.find(({points})=>{
      let inside=false;
      for(let i=0,j=points.length-1;i<points.length;j=i++) {
        const a=points[i], b=points[j];
        if((a[1]>y)!==(b[1]>y) && x < (b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]) inside=!inside;
      }
      return inside;
    });
    return {blade,labels,measures,pick:sizes.pick(x,y),pickAt:sizes.pick};
  };
}

test('an opaque oak lobe hides the farther bee body, note and ruler on approach and retreat', () => {
  const draw=visitor();
  for(const [width,x,y] of [[.1,211,237],[.04,238,219],[.1,211,237]]) {
    const {blade,labels,measures,pick}=draw(width,20.475,x,y);
    assert.ok(blade && blade.alpha>.99,'blade faded over the bee at '+width+' m');
    assert.match(pick,/Oak leaf/);
    assert.ok(!labels.some(text=>/honey bee/i.test(text)));
    assert.ok(!measures.includes('13 mm'));
  }
  const front=draw(.1,32.925,215,234);
  assert.ok(front.blade,'the foreground bee and leaf must really overlap');
  assert.match(front.pick,/honey bee/i);
  assert.ok(front.labels.some(text=>/honey bee/i.test(text)));
  assert.ok(front.measures.includes('13 mm'));
});

test('seed dimensions follow the parachute and taps follow the visible seed and leaf', () => {
  const draw=visitor();
  const behind=draw(.1,20.625,161,259);
  assert.ok(behind.blade);
  assert.match(behind.pick,/Oak leaf/);
  assert.ok(!behind.measures.includes('12 mm'));
  const near=draw(.1,14.65,147,260);
  assert.ok(near.blade,'the foreground seed and leaf must really overlap');
  assert.match(near.pick,/Dandelion seed/);
  assert.ok(near.measures.includes('12 mm'));
});

test('the explorer press opens an exposed leaf beyond the hand, and the walker on the covered blade', () => {
  // Exercise the page's body hit resolver, including its broad street-object box.
  const app=readFileSync(new URL('../scale/app.js',import.meta.url),'utf8');
  const resolver=app.match(/^function thingAt\(x, y\) \{[\s\S]*?^\}/m)[0];
  const walker='Man walking the puppy';
  const state=vm.createContext({lw:-1,textAt:()=>null,cityFound:{pick:()=>walker},redSizes:{}});
  const press=vm.runInContext(resolver+'\nthingAt',state);
  const draw=visitor(), time=32.925;
  const noHand=draw(.1,time,215,234), blade=[];
  for(let y=40;y<460;y+=4) for(let x=12;x<374;x+=4) {
    if(noHand.pickAt(x,y)?.startsWith('Oak leaf')) blade.push([x,y]);
  }
  assert.ok(blade.length>20,'the drifting leaf crosses the hand');
  // The opaque hand mesh returns coverage in instance pixels. Supply an edge
  // through the visible blade to test both routes from precisely the same frame.
  const edge=blade.map(p=>p[0]).sort((a,b)=>a-b)[Math.floor(blade.length/2)];
  const hand=(ctx,hit)=>{if(hit)hit.covers=(x,y)=>x>edge;};
  const frame=draw(.1,time,215,234,identity,hand);
  state.redSizes.pick=frame.pickAt;
  const exposed=blade.find(p=>p[0]<edge && frame.pickAt(...p)?.startsWith('Oak leaf'));
  const hidden=blade.find(p=>p[0]>edge && frame.pickAt(...p)===null);
  assert.ok(exposed && hidden,'the hand covers one part of the blade and leaves another exposed');
  assert.match(press(...exposed),/Oak leaf/);
  assert.equal(press(...hidden),walker);
  state.lw=0;
  assert.equal(press(...exposed),walker,'the distant street still prioritizes its walker');
});
