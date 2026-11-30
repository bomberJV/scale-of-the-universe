import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeBlock, writeBuildings, parcelView, profileFor, storeyVertices, orderStreetScene, crownGeometry, crownInks } from '../scale/architecture.js';

const height = (x, y, seed) => 22 + Math.round(170 * seed);
const make = (overlaps = () => false) => makeBlock(1, -3, 0, 0, 250, 62, height, overlaps);
function atResolution(block, pixels) {
  const actors = [];
  writeBuildings(block, pixels, 1, actors);
  return actors.map(t => ({ ...t }));
}
function roofAt(actors, x, y) {
  return actors.find(t => t.u <= x && t.u+t.bw > x && t.v <= y && t.v+t.bh > y)?.top;
}

test('a wide facade occludes the next lot along a sightline from either sidewalk', () => {
  for (const side of [-1, 1]) {
    const near = {kind:'tower', u:side > 0 ? 15 : -35, v:0, bw:20, bh:60, order:35};
    const far = {kind:'tower', u:side > 0 ? 38 : -68, v:8, bw:30, bh:17, order:30};
    const car = {kind:'car', u:side*12, v:9, halfU:1, halfV:2.5, order:12};
    assert.deepEqual(orderStreetScene([near, far, car], 0, -1), [far, near, car]);
    assert.deepEqual(orderStreetScene([near, far, car], side*100, 50), [car, near, far]);
  }
});

test('distant landmark meshes retain the painted crown faces and antenna heights', () => {
  for (const name of ['One World Trade Center', 'Chrysler Building']) {
    let count = 0;
    const antenna = crownGeometry({name,u:0,v:0,bw:60,bh:60,top:300,tip:350},
      (u,v,z) => [u,v,z], (points,ink) => {
        assert.ok(crownInks.includes(ink));
        assert.ok(points.length === 3 || points.length === 4);
        assert.ok(points.flat().every(Number.isFinite));
        count++;
      });
    assert.ok(count > 0);
    assert.ok(antenna >= 300 && antenna < 350);
  }
});

test('every resolved lot keeps its height, footprint and material from the street to the neighborhood', () => {
  const block = make(), points = block.plots.map(t => [t.u+t.bw/2, t.v+t.bh/2]);
  const close = atResolution(block, 60);
  for (const resolution of [.55,1.2,5.39,5.41,16,26]) {
    const far = atResolution(block, resolution);
    assert.equal(far.length, close.length);
    for (const p of points) assert.equal(roofAt(far,...p),roofAt(close,...p));
    const identity=t=>[t.key,t.u,t.v,t.bw,t.bh,t.style];
    assert.deepEqual(far.map(identity),close.map(identity));
  }
  assert.equal(close.length, 14);
  assert.ok(new Set(close.map(t => t.style)).size >= 4);
  atResolution(block, 1);
  assert.deepEqual(atResolution(block, 60), close);
});

test('a regional mesh contains the detailed painter’s roof at every setback', () => {
  for (const t of make().plots) {
    const roofs=[];
    storeyVertices(t,(side,...points)=>{if(side===4)roofs.push(points);});
    const tiers=profileFor(t);
    assert.deepEqual(roofs.map(r=>r[0][2]),tiers.map(tier=>t.top*tier[0]));
    for(let i=0;i<roofs.length;i++){
      const [a,b,c,d]=roofs[i], [,left,right,front,back]=tiers[i];
      assert.equal(a[0],t.u+t.bw*left);assert.equal(a[1],t.v+t.bh*front);
      assert.ok(Math.abs(c[0]-t.u-t.bw*(1-right))<1e-9);
      assert.ok(Math.abs(c[1]-t.v-t.bh*(1-back))<1e-9);
      assert.equal(a[2],d[2]);assert.equal(b[2],c[2]);
    }
  }
});

test('parcels that cross the near plane or expose only a roof still enter the frustum', () => {
  const visible=parcelView([0,-9,10],1,200,100,100,[1,0,0],[0,0,1],[0,1,0]);
  assert.ok(visible(-5,-11,10,7,8),'the back of this parcel reaches into the near frustum');
  assert.ok(visible(8,4,1,1,3),'its roof is visible above an off-screen base');
  assert.equal(visible(50,-1,4,12,20),false);
  assert.equal(visible(-2,-41,4,3,12),false);
});

test('a footprint reserved for a named landmark stays empty at every level of detail', () => {
  const intersects = (x, y, w, h) => x < 62 && x+w > 31 && y < 40 && y+h > 26;
  const block = make(intersects);
  for (const pixels of [1.2, 4, 8, 13, 23, 50]) {
    const actors = atResolution(block, pixels);
    assert.ok(actors.length > 1);
    assert.ok(actors.every(t => !intersects(t.u,t.v,t.bw,t.bh)));
  }
});
