import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cityActivity } from '../scale/city-activity.js';
import { streetVehicles, signalPhase, crosswalk, drawRouteTraffic } from '../scale/street-traffic.js';
import { BOROUGH_ROUTES } from '../scale/borough-roads.js';

const visit = iso => cityActivity(new Date(iso));

test('the model uses the Eastern clock through DST and day boundaries', () => {
  assert.equal(visit('2026-03-08T06:59Z').hour, 1);
  assert.equal(visit('2026-03-08T07:00Z').hour, 3);
  assert.deepEqual(visit('2026-11-01T05:20Z'), visit('2026-11-01T06:20Z'));
  assert.equal(visit('2026-12-01T04:59Z').weekday, 'Mon');
  assert.equal(visit('2026-12-01T05:00Z').weekday, 'Tue');
  const friday = visit('2026-12-05T04:59Z'), saturday = visit('2026-12-05T05:00Z');
  assert.ok(Math.abs(friday.vehicles - saturday.vehicles) < .01);
});

test('morning traffic, weekend arrivals and Times Square footfall follow different daily curves', () => {
  const predawn = visit('2026-12-02T08:30Z'), rush = visit('2026-12-02T13:30Z');
  const weekendRush = visit('2026-12-05T13:30Z'), midday = visit('2026-12-02T17:30Z');
  assert.ok(rush.vehicles > predawn.vehicles * 5);
  assert.ok(weekendRush.vehicles < rush.vehicles * .85);
  assert.ok(midday.pedestrians > rush.pedestrians && midday.pedestrians > 5 * predawn.pedestrians);
  assert.ok(predawn.boroughs.Queens > 2 * predawn.boroughs['Staten Island']);
  assert.ok(rush.boroughs.Queens > predawn.boroughs.Queens * 3);
});

const bounds = {umin:-340, umax:340, vmin:-280, vmax:280};
function cars(t, level = 1) {
  const result = new Map();
  streetVehicles(t, level, bounds, c => { assert.ok(!result.has(c.id)); result.set(c.id,c); });
  return result;
}
test('trips keep their model, position and forward velocity through block and signal boundaries', () => {
  for (const t of [0,7,26,42.97,43,44,59.95,96,103]) {
    const before = cars(t), after = cars(t + .06);
    for (const c of before.values()) {
      if (Math.abs(c.u) >= 325 || Math.abs(c.v) >= 265) continue;
      const d = after.get(c.id);
      assert.ok(d, 'interior trip disappeared');
      const diff = c.along === 'u' ? d.u - c.u : d.v - c.v;
      assert.ok(diff * c.dir >= -1e-8 && Math.abs(diff) < 1);
      assert.equal(d.model, c.model); assert.equal(d.paint, c.paint);
      assert.equal(Math.sign(c.speed) || 0, c.stopped && c.speed === 0 ? 0 : c.dir);
    }
  }
  const night = cars(7,.16), busy = cars(7);
  assert.ok(night.size > 0 && busy.size > 3 * night.size);
  for (const id of night.keys()) assert.ok(busy.has(id));
  assert.ok([...busy.values()].some(c => Math.abs(c.u)>260 && c.along==='v'));
  assert.ok([...busy.values()].some(c => Math.abs(c.v)>150 && c.along==='u'));
});

test('the walker waits outside the roadway whenever the avenue has green', () => {
  for (let t=0;t<128;t+=.25) {
    const walker=crosswalk(t);
    if(signalPhase(t) >= 40) {
      assert.equal(walker.walking,false);
      assert.ok(Math.abs(walker.u)>9);
    }
    assert.ok(Math.abs(crosswalk(t+.05).u-walker.u)<.09);
  }
});

test('traffic remains on mapped routes in Queens and Staten Island and thins before dawn', () => {
  const originalNow=Date.now;
  function paint(borough, iso, time) {
    Date.now=()=>Date.parse(iso);
    const strokes=[];
    let end;
    const ctx={save(){},restore(){},beginPath(){},moveTo(){},lineTo(x,y){end=[x,y];},
      stroke(){strokes.push(end);}};
    const routes=BOROUGH_ROUTES.filter(r=>r.borough===borough);
    const [east,north]=routes[0].points[0];
    const view=(e,n)=>[e-east,n-north,55000];
    const scr=([x,y,z])=>[500+600*x/z,400-600*y/z];
    drawRouteTraffic(ctx,routes,view,scr,.1,600,1000,800,55000,time,1);
    return strokes;
  }
  try {
    for(const borough of ['Queens','Staten Island']){
      const night=paint(borough,'2026-12-02T08:30Z',0);
      const day=paint(borough,'2026-12-02T13:30Z',0);
      const later=paint(borough,'2026-12-02T13:30Z',1);
      assert.ok(night.length>0 && day.length>night.length*2);
      assert.notDeepEqual(day,later);
      assert.ok(later.every(([x,y])=>Number.isFinite(x+y)));
    }
  } finally { Date.now=originalNow; }
});
