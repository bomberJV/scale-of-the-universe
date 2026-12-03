// A stable inventory of Manhattan parcels, from the front door to the skyline.
// Each lot keeps its roofline, footprint and material throughout the zoom.
const ease = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const mix = (a, b, t) => a + (b - a) * t;
const hash = (a, b, c = 0) => { const n = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return n - Math.floor(n); };

// The four walls face south, east, north and west. In order: curtain glass,
// brick and terracotta, limestone, steel-framed offices, dark brick, concrete.
export const MATERIALS = [
  { faces: ['#263c48','#345361','#243843','#1b303a','#4e6469'], pane: [.77,.60], dim: '#294954', lamps: ['#c3d9dc','#efd9af','#9ac9d7'], frame: '#58717a', shop: '#a59b78' },
  { faces: ['#4b3933','#60473a','#40332e','#382e2b','#655b50'], pane: [.46,.58], dim: '#26302e', lamps: ['#e3b477','#f5d497','#aec4ba'], frame: '#8a7560', shop: '#bd9267' },
  { faces: ['#57594f','#66675b','#4c514a','#404740','#77776a'], pane: [.43,.69], dim: '#293436', lamps: ['#e1bd85','#efe0ab','#adcad0'], frame: '#949284', shop: '#c2ad7d' },
  { faces: ['#33434a','#40575e','#2e3c41','#29363b','#556367'], pane: [.80,.44], dim: '#2d4247', lamps: ['#d1cfaf','#e8d6a6','#a5cbd4'], frame: '#718184', shop: '#b0aa81' },
  { faces: ['#493738','#584144','#403235','#352d30','#645855'], pane: [.52,.51], dim: '#263134', lamps: ['#d8a779','#f4cf9e','#abbdce'], frame: '#876b64', shop: '#b5856c' },
  { faces: ['#444b46','#555e55','#39423d','#343b37','#6b7265'], pane: [.59,.53], dim: '#293431', lamps: ['#c7c0a2','#e8d5a5','#a5c3bf'], frame: '#858a7c', shop: '#afa582' },
];
const blendInk = (a,b,t) => '#' + [1,3,5].map(i => Math.round(mix(parseInt(a.slice(i,i+2),16),parseInt(b.slice(i,i+2),16),t)).toString(16).padStart(2,'0')).join('');
export const distanceInk = ['#313d39','#424c45','#2f3935','#293430','#5b6259'];
export const averageWindows = MATERIALS.map(m=>m.faces.map((ink,i)=>i===4?ink:
  blendInk(ink,blendInk(m.dim,m.lamps[0],.3),.75*m.pane[0]*m.pane[1])));
const tones = Array.from({length:65}, (_,step) => MATERIALS.map(m =>
  m.faces.map((ink, i) => blendInk(distanceInk[i],ink,.44+.56*step/64))));
// What each palette entry stands for, so daylight.js can light the same lot in the same place:
// its material, how much of the material shows against the distance's tone, and how much of the
// wall is its windows' average.
export const inkInfo = new WeakMap();
tones.forEach((row,step)=>row.forEach((inks,style)=>inkInfo.set(inks,{style,near:(.44+.56*step/64-.44)/.56,windows:0})));
export const wallTones = (t, pixels) => tones[Math.round(64*ease((pixels-1)/28))][t.style];
const lowTones=Array.from({length:25},(_,step)=>MATERIALS.map((m,style)=>m.faces.map((ink,side)=>{
  const pixels=36*step/24, material=blendInk(ink,averageWindows[style][side],ease((pixels/10-1.2)/2.4));
  return blendInk(distanceInk[side],material,.44+.56*ease((pixels-1)/28));
})));
lowTones.forEach((row,step)=>row.forEach((inks,style)=>{const pixels=36*step/24;
  inkInfo.set(inks,{style,near:ease((pixels-1)/28),windows:.75*MATERIALS[style].pane[0]*MATERIALS[style].pane[1]*ease((pixels/10-1.2)/2.4)});}));
averageWindows.forEach((inks,style)=>inkInfo.set(inks,{style,near:1,windows:.75*MATERIALS[style].pane[0]*MATERIALS[style].pane[1]}));
// The same, with the windows' average over every wall at every size (?full=windows): the walls
// do not give up their windows as they shrink, only the distance's own tone comes in.
const fullLowTones=Array.from({length:25},(_,step)=>MATERIALS.map((m,style)=>m.faces.map((ink,side)=>{
  const pixels=36*step/24;
  return blendInk(distanceInk[side],blendInk(ink,averageWindows[style][side],1),.44+.56*ease((pixels-1)/28));
})));
export function fullWindowTones(t,pixels) {
  return pixels < 36 ? fullLowTones[Math.max(0,Math.min(24,Math.round(24*pixels/36)))][t.style] : averageWindows[t.style];
}
export function solidTones(t,pixels) {
  return pixels < 36 ? lowTones[Math.max(0,Math.min(24,Math.round(24*pixels/36)))][t.style] : averageWindows[t.style];
}

// A wide facade has no single depth. Split on streets or gaps between lots:
// a ray from the eye must cross the nearer half before reaching the far half.
// Keeping actors in the same traversal puts them on the correct side of a wall.
export function orderStreetScene(things, eyeU, eyeV) {
  const byDepth = (a, b) => b.order - a.order;
  const result = [], blocks = new Map(), items = [];
  for (const t of things) {
    if (!t.block) { items.push(t); continue; }
    let group = blocks.get(t.block);
    if (!group) {
      group = {...t.block, kind:'tower', lots:[], order:t.order};
      blocks.set(t.block, group); items.push(group);
    }
    group.lots.push(t);
    group.order = Math.max(group.order, t.order);
  }
  function emit(item) {
    if (!item.lots) { result.push(item); return; }
    // Each block contains two rows, divided by a single rear property line.
    // Within a row the frontages are disjoint intervals along the avenue axis.
    const direction = eyeV < item.midV ? 1 : -1;
    const distance = t => Math.max(0, t.u - eyeU, eyeU - t.u - t.bw);
    item.lots.sort((a, b) => direction * (b.row - a.row) || distance(b) - distance(a));
    for (const lot of item.lots) result.push(lot);
  }
  function visit(items, alongU = true, actorBounds = true, triedOther = false) {
    if (items.length < 2 || !items.some(t => t.kind === 'tower')) {
      for (const item of items.sort(byDepth)) emit(item);
      return;
    }
    const axis = alongU ? 'u' : 'v', extent = alongU ? 'bw' : 'bh';
    const radius = alongU ? 'halfU' : 'halfV', eye = alongU ? eyeU : eyeV;
    const start = t => t[axis] - (actorBounds ? t[radius] || 0 : 0);
    const end = t => t[axis] + (t[extent] ?? (actorBounds ? t[radius] || 0 : 0));
    items.sort((a, b) => start(a) - start(b));
    // Take every empty street on this axis in one sweep. A rectangular city
    // then needs just its avenue pass and a street pass inside each avenue.
    const slabs = [];
    let first = 0, limit = end(items[0]);
    for (let i = 1; i < items.length; i++) {
      if (start(items[i]) > limit) {
        slabs.push({first, last:i, limit});
        first = i;
        limit = end(items[i]);
      } else limit = Math.max(limit, end(items[i]));
    }
    if (!slabs.length) {
      if (!triedOther) return visit(items, !alongU, actorBounds, true);
      // A long vehicle can span the only gap between two towers. Its centre
      // places it on the road while the two actual facades still separate.
      if (actorBounds && items.some(t => t.halfU)) return visit(items, true, false);
      for (const item of items.sort(byDepth)) emit(item);
      return;
    }
    slabs.push({first, last:items.length, limit});
    function draw(slab) {
      if (slab.last === slab.first + 1) emit(items[slab.first]);
      else visit(items.slice(slab.first, slab.last), !alongU, actorBounds);
    }
    let i = 0;
    while (i < slabs.length && slabs[i].limit < eye) draw(slabs[i++]);
    for (let j = slabs.length - 1; j >= i; j--) draw(slabs[j]);
  }
  visit(items);
  return result;
}

// Plane coefficients in the city's orthonormal street grid. The nearest corner
// may be behind the viewer even while the side of a tower fills the canvas.
// Reject an entire parcel only when its furthest corner is outside one plane.
export function parcelView(origin, near, width, height, focal, gridU, gridV, gridZ) {
  const all = p => [p[2], (width/2+2)/focal*p[2]+p[0], (width/2+2)/focal*p[2]-p[0],
    (height/2+2)/focal*p[2]+p[1], (height/2+2)/focal*p[2]-p[1]];
  const us=all(gridU), vs=all(gridV), zs=all(gridZ), base=all(origin);
  base[0]-=near;
  return (u,v,w,h,z) => {
    for (let i=0; i<5; i++) {
      const x=us[i], y=vs[i], up=zs[i];
      if (base[i]+x*(x>0 ? u+w : u)+y*(y>0 ? v+h : v)+(up>0 ? up*z : 0)<0) return false;
    }
    return true;
  };
}

// Sections are [height fraction, inset on the west/east/south/north as fractions
// of the footprint]. Coordinates and tip heights for named towers come from city.js.
const GLASS = [[.86,0,0,0,0],[1,.10,.16,.10,.12]];
const BRICK = [[.78,0,0,0,0],[.94,.08,.13,.10,.10],[1,.22,.22,.21,.15]];
const STONE = [[.67,0,0,0,0],[.88,.10,.12,.08,.11],[1,.22,.24,.19,.19]];
const SLAB = [[.94,0,0,0,0],[1,.20,.12,.13,.18]];
const FLAT = [[1,0,0,0,0]];
const profiles = [GLASS,BRICK,STONE,SLAB,FLAT,SLAB];
const named = {
  'Empire State Building': [2,[[.22,0,0,0,0],[.36,.075,.075,.07,.07],[.79,.19,.19,.14,.14],[.92,.31,.31,.24,.24],[1,.40,.40,.32,.32]]],
  'One World Trade Center': [0,[[.20,0,0,0,0]],'facets'],
  'Chrysler Building': [2,[[.21,0,0,0,0],[.78,.12,.12,.09,.09],[1,.23,.23,.18,.18]],'chrysler'],
  'Central Park Tower': [0,[[.12,0,0,0,0],[.79,.13,0,.13,.08],[1,.23,.07,.21,.14]]],
  '111 West 57th Street': [2,[[.46,0,0,0,0],[.66,0,.05,.03,.13],[.83,.03,.08,.05,.25],[.95,.09,.10,.08,.37],[1,.16,.15,.12,.50]]],
  'One Vanderbilt': [0,[[.63,0,0,0,0],[.83,.06,.12,.06,.11],[.94,.11,.27,.10,.23],[1,.18,.39,.14,.31]]],
  '432 Park Avenue': [5,FLAT],
  'Bank of America Tower': [0,[[.66,0,0,0,0],[.86,.02,.10,.04,.08],[1,.08,.27,.09,.20]]],
  '30 Rockefeller Plaza': [2,[[.31,0,0,0,0],[.68,.08,.06,.08,.08],[.91,.14,.12,.15,.15],[1,.21,.18,.20,.20]]],
  'One Times Square': [3,[[.78,0,0,0,0],[.94,.06,.06,.08,.08],[1,.15,.15,.14,.16]]],
};
export const landmarkMaterial = name => named[name]?.[0] ?? 2;
export const profileFor = t => named[t.name]?.[1] || profiles[t.style];
export const crownFor = name => named[name]?.[2];
const cooling=['#677474','#758081','#56615f','#4b5a5b','#939c96'], machine=['#585f5d','#757b75','#515954','#454f4b','#8a8e80'];
export function roofEquipment(t,site) {
  if(t.equipment)return t.equipment;
  const w=site.w,h=site.h, u=site.u,v=site.v,rank=hash(t.key,62);
  const units=[];
  if(Math.min(w,h)<7.4)return t.equipment=units;
  if(t.style===0 || t.style===3 || t.style===5) {
    const towers=Math.floor(Math.min(w/5.4,1+rank*3));
    for(let i=0;i<towers;i++)units.push({u:u+w*.14+i*3.05,v:v+h*.24,w:2.55,h:4.1,z:1.05,type:'fan',tones:cooling});
    units.push({u:u+w*.46,v:v+h*.57,w:Math.min(6.2,w*.3),h:Math.min(3.8,h*.27),z:1.85,type:'shaft',tones:machine});
  } else {
    if(w>9 && h>8)units.push({u:u+w*.57,v:v+h*.66,w:Math.min(3,w*.21),h:2.3,z:2.46,type:'stairs',tones:machine});
    if(t.style===1 || t.style===4)for(let i=0;i<2;i++)units.push({u:u+w*.24+i*1.25,v:v+h*.71,w:.62,h:.92,z:1.05+rank*.53,type:'stack',tones:MATERIALS[t.style].faces});
  }
  return t.equipment=units;
}

// The wide city still consists of the same lots and setbacks. Batch the faces
// on the GPU instead of substituting a new block shape. A 2D painter reuses
// these exact vertices if the device cannot create a graphics context.
export function storeyVertices(site, emit) {
  let z0=0;
  const profile=profileFor(site);
  for (const [height,left,right,front,back] of profile) {
    const u=site.u+site.bw*left,v=site.v+site.bh*front,w=site.bw*(1-left-right),h=site.bh*(1-front-back);
    const z1=site.top*height;
    const points=[[u,v],[u+w,v],[u+w,v+h],[u,v+h]];
    for(let side=0;side<4;side++) {
      const a=points[side], b=points[(side+1)%4];
      emit(side,[...a,z0],[...b,z0],[...b,z1],[...a,z1]);
    }
    emit(4,[...points[0],z1],[...points[1],z1],[...points[2],z1],[...points[3],z1]);
    z0=z1;
  }
}

// A twisted glass shaft and a tiered metal crown give the two spired landmarks
// distinct outlines. Their roofs and antennas terminate at the catalogued heights.
const glass=['#597582','#46717e','#3d5968','#354c59'];
const metal=['#c1c6ba','#9ea9a0','#84968d','#a9b6ab','#8e9f96','#bec7b9','#9fab9f','#85958e'];
export const crownInks = [...glass, ...metal, '#82939a', '#c6d2cb'];

export function crownGeometry(t,at,face) {
  const kind = crownFor(t.name);
  if(!kind)return t.top;
  const x=t.u+t.bw/2,y=t.v+t.bh/2;
  function ring(z,rx,ry,angle,n) {
    return Array.from({length:n},(_,i)=>{const a=angle+i*2*Math.PI/n;return at(x+rx*Math.cos(a),y+ry*Math.sin(a),z);});
  }
  let antenna=t.top;
  if(kind==='facets') {
    const bottom=ring(t.top*.2,t.bw/Math.SQRT2,t.bh/Math.SQRT2,Math.PI/4,4), cap=ring(t.top,t.bw*.49,t.bh*.49,Math.PI/2,4);
    for(let i=0;i<4;i++) {const j=(i+1)%4;face([bottom[i],bottom[j],cap[i]],glass[i]);face([bottom[j],cap[j],cap[i]],glass[j]);}
    face(cap,'#82939a');
  } else {
    const h=t.tip-t.top;
    let last=ring(t.top,t.bw*.29,t.bh*.32,Math.PI/8,8);
    for(let level=1;level<=4;level++) {
      const f=level/4, radius=(1-f*.88), z=t.top+h*f*.76, next=ring(z,t.bw*.29*radius,t.bh*.32*radius,Math.PI/8,8);
      for(let i=0;i<8;i++) {const j=(i+1)%8;face([last[i],last[j],next[j],next[i]],metal[(i+level)%8]);}
      last=next; antenna=z;
    }
  }
  return antenna;
}

export function drawCrown(ctx,t,at,path,shade,tone=ink=>ink) {
  const faces=[];
  const antenna = crownGeometry(t, at, (points,ink) => {
    faces.push({points,ink,z:points.reduce((v,p)=>v+p[2],0)/points.length});
  });
  if (!faces.length) return antenna;
  ctx.globalAlpha=shade;
  faces.sort((a,b)=>b.z-a.z);
  for(const f of faces){ctx.beginPath();if(path(f.points)){ctx.fillStyle=tone(f.ink);ctx.fill();}}
  return antenna;
}

// The cache stores dimensions and materials. Only visible parcels are submitted to
// the depth sorter; the camera never changes any plot's seed or underlying footprint.
export function makeBlock(i, j, u, v, w, h, heightAt, landmark, groupLots = true) {
  const plots = [], seed = (i * 1000 + j) * 20;
  const midline = h * (.46 + .08 * hash(i,j,44));
  // Blocks intersecting a named landmark sort individual lots around its footprint.
  const block = groupLots ? {u,v,bw:w,bh:h,midV:v+midline} : null;
  for (let row = 0; row < 2; row++) {
    const cuts = [0];
    for (let col = 1; col < 7; col++) cuts.push(w * (col + (hash(seed,col,row+9) - .5) * .72) / 7);
    cuts.push(w);
    const y = v + (row ? midline : 0), depth = row ? h - midline : midline;
    for (let col = 0; col < 7; col++) {
      const x = u + cuts[col], width = cuts[col+1]-cuts[col];
      if (landmark(x,y,width,depth)) continue;
      const key = seed + col * 2 + row, s = hash(i*7+col,j*2+row);
      const style = Math.floor(hash(key,38,2)*MATERIALS.length);
      // Older masonry lots interrupt the avenue's newer office slabs. The
      // projected silhouette and the party-wall gap exist at every distance.
      const low = style === 1 || style === 4;
      const top = low ? 14 + (style === 1 ? 58 : 27) * hash(key,21,14)
        : heightAt(x+width/2,y+depth/2,s);
      const gap = low ? .20 : .45;
      const front = (row ? 4 : 1) | (col===0 ? 8 : col===6 ? 2 : 0);
      plots.push({ kind:'tower',u:x+gap,v:y+gap,bw:width-2*gap,bh:depth-2*gap,top,key,s,style,block,row,
        fromStyle:style, front,shape:1,reveal:1,shade:1,depth:0 });
    }
  }
  return {u,v,bw:w,bh:h,plots};
}

export function writeBuildings(block, pixels, opacity, things, visible) {
  // Coverage is expressed in pixels of a frontage. Every resolved footprint
  // projects from the same vertices at all widths, including the wide city map.
  const shade = opacity * ease((pixels - .18) / .95);
  if (shade < .003) return;
  for (const lot of block.plots) {
    if (visible && !visible(lot.u,lot.v,lot.bw,lot.bh,lot.top+7)) continue;
    lot.shade = shade; things.push(lot);
  }
}
