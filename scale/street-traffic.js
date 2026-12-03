import { cityActivity } from './city-activity.js';

const clamp = x => Math.max(0, Math.min(1, x));
const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const mod = (n, d) => (n % d + d) % d;
function seed(a, b) {
  let bits = Math.imul(a ^ b, 0x45d9f3b);
  bits = Math.imul(bits ^ (bits >>> 16), 0x45d9f3b);
  return ((bits ^ (bits >>> 16)) >>> 0) / 4294967296;
}
export const signalPhase = time => mod(time + 17, 60);
// An avenue platoon travels one short block during its green. Crosstown traffic
// uses the longer green and the longer block. Position and speed match at both ends.
function progress(phase, avenue, slot) {
  const green = avenue ? 40 : 0;
  const duration = avenue ? 16 : 33;
  const t = clamp((phase - green - 1 - slot * .34) / duration);
  return [t * t * (3-2*t), 6*t*(1-t)/duration];
}
// Keep vehicle IDs attached to their trip. At the end of a signal cycle the
// same car occupies the next block, so no car is rewound in a visible street.
export function streetVehicles(time, level, bounds, emit) {
  const turns = Math.floor((time + 17) / 60), phase = signalPhase(time);
  for (const avenue of [true, false]) {
    const spacing = avenue ? 280 : 80, distance = avenue ? 80 : 280;
    const [acrossMin, acrossMax, roadMin, roadMax] = avenue ?
      [bounds.umin,bounds.umax,bounds.vmin,bounds.vmax] : [bounds.vmin,bounds.vmax,bounds.umin,bounds.umax];
    const roadLimit = avenue ? 4 : 16;
    const lo = Math.max(-roadLimit, Math.ceil((acrossMin - 8)/spacing));
    const hi = Math.min(roadLimit, Math.floor((acrossMax + 8)/spacing));
    const cellLimit = avenue ? 18 : 5;
    const start = Math.max(-cellLimit, Math.floor(roadMin/distance)-1);
    const end = Math.min(cellLimit, Math.ceil(roadMax/distance)+1);
    const slots = avenue ? 3 : 5;
    const travel = Array.from({length:slots}, (_, k) => progress(phase, avenue, k));
    for (let road=lo; road<=hi; road++) {
      const dir = mod(road,2) ? 1 : -1;
      const lanes = avenue ? (road===0 ? [-6.6,-3.1,3.1,6.6] : [-4.8,4.8]) : [-2.2,2.2];
      for (let lane=0; lane<lanes.length; lane++) {
        const route = (avenue ? 100 : 200) + road;
        const lateral = road * spacing + lanes[lane];
        for (let cell=start; cell<=end; cell++) for (let k=0; k<slots; k++) {
          const origin = cell - dir * turns, id = route * 100000000 + lane * 10000000 + origin * 8 + k;
          const rank = seed(origin * 53 + k, route * 101 + lane * 41);
          // Progressively reveal independent trips as demand rises. Existing
          // drivers keep their speed and position through a change of hour.
          const presence = ease((.10 + .90*level - rank)/.08);
          if (!presence) continue;
          const [fraction, velocity] = travel[k];
          const tail = avenue ? 18 + k*19.5 : 21 + k*27;
          const along = cell * distance + dir * (distance*fraction - tail);
          if (along < roadMin-12 || along > roadMax+12) continue;
          const u = avenue ? lateral : along, v = avenue ? along : lateral;
          const edge = ease((1350 - Math.abs(u))/280) * ease((1400 - Math.abs(v))/240);
          if (edge <= .001) continue;
          emit({id,u,v,dir,along:avenue?'v':'u',speed:dir*distance*velocity,stopped:velocity<.001,
            opacity:presence*edge, model:seed(origin * 29 + k * 7,route*37+lane*131),
            paint:seed(origin * 97 + k * 5,route*11+lane*17)});
        }
      }
    }
  }
}

// Crossing on the avenue's red, then waiting on the sidewalk. Alternating
// directions preserves the walker's place when a new signal cycle begins.
export function crosswalk(time) {
  const phase = signalPhase(time), turn = Math.floor((time + 17) / 60);
  const dir = mod(turn,2) ? -1 : 1;
  const f = clamp((phase - 1) / 32);
  return {u:dir*(ease(f)*21 - 10.5), dir, walking:f > 0 && f < 1};
}

const roadMetrics = new WeakMap();
function metrics(route) {
  let entry = roadMetrics.get(route);
  if (entry) return entry;
  const line = route.points, cumulative = [0];
  let minE = line[0][0], maxE = minE, minN = line[0][1], maxN = minN;
  for (let i=1; i<line.length; i++) {
    const [e,n] = line[i];
    minE=Math.min(minE,e);maxE=Math.max(maxE,e);minN=Math.min(minN,n);maxN=Math.max(maxN,n);
    cumulative.push(cumulative[i-1]+Math.hypot(e-line[i-1][0],n-line[i-1][1]));
  }
  entry = {cumulative,length:cumulative.at(-1),east:(minE+maxE)/2,north:(minN+maxN)/2,
    radius:Math.hypot(maxE-minE,maxN-minN)/2+70};
  roadMetrics.set(route,entry);
  return entry;
}
// At borough scale each light represents a small stream of vehicles. Their
// spacing stays fixed on the map and routes fade out at their physical ends.
// lights: the city's lights' share now (daylight.js); by day the streams are the cars themselves,
// grey and fainter, not their headlights and tail lights.
export function drawRouteTraffic(ctx,routes,view,scr,near,F,w,h,W,time,alpha,lights=1) {
  const blend = ease((W - 1200)/2400) * (1-ease((W-75000)/60000)) * alpha;
  if (blend < .003) return;
  const {boroughs} = cityActivity();
  const tween=(a,b)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-lights)+parseInt(b.slice(i,i+2),16)*lights).toString(16).padStart(2,'0')).join('');
  const inks=[tween('#b9b6aa','#ffe4a0'),tween('#a89a92','#ed806c')];
  ctx.save(); ctx.lineCap='round'; ctx.lineWidth = Math.min(1.8,Math.max(.8,w/850));
  for (const [index,route] of routes.entries()) {
    if (!route.points || route.points.length < 2) continue;
    const {cumulative,length,east,north,radius} = metrics(route);
    const [rx,ry,rz] = view(east,north,1), far = rz+radius;
    if (far<near || (Math.abs(rx)-radius)*F>w/2*far || (Math.abs(ry)-radius)*F>h/2*far) continue;
    const activity = boroughs[route.borough] ?? boroughs.Manhattan;
    const spacing = 440, speed = 12+seed(index,13)*9;
    for (const dir of [-1,1]) {
      ctx.strokeStyle=dir>0?inks[0]:inks[1];
      const offset=seed(index,dir*109)*spacing+dir*time*speed;
      const first=Math.ceil(-offset/spacing), last=Math.floor((length-offset)/spacing);
      let segment=0;
      for(let k=first;k<=last;k++) {
        const d = offset+k*spacing;
        const opacity = ease((activity+.1-seed(k, index*97+dir))/.12) * ease(Math.min(d,length-d)/160);
        if (!opacity) continue;
        while(segment+1<cumulative.length-1 && cumulative[segment+1]<d) segment++;
        const a=route.points[segment], b=route.points[segment+1], span=cumulative[segment+1]-cumulative[segment];
        if(span<1) continue;
        const dx=(b[0]-a[0])/span,dy=(b[1]-a[1])/span;
        const east=a[0]+dx*(d-cumulative[segment])+dy*dir*4, north=a[1]+dy*(d-cumulative[segment])-dx*dir*4;
        const p=view(east,north,1); if(p[2]<=near) continue;
        const [x,y]=scr(p); if(x<-3 || x>w+3 || y<-3 || y>h+3) continue;
        const tail=Math.min(65,Math.max(5,1.8*p[2]/F));
        const q=view(east-dx*dir*tail,north-dy*dir*tail,1); if(q[2]<=near) continue;
        const [ex,ey]=scr(q);
        ctx.globalAlpha=blend*opacity*.68*(.4+.6*lights);
        ctx.beginPath();ctx.moveTo(ex,ey);ctx.lineTo(x,y);ctx.stroke();
      }
    }
  }
  ctx.restore();
}
