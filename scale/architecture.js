// The streetwall is divided into the same real-space lots at every zoom. When a
// frontage is only a few pixels across its lots share an envelope; as they resolve,
// their roof heights, setbacks and alleys separate continuously from that envelope.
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
const distanceInk = ['#313d39','#424c45','#2f3935','#293430','#5b6259'];
const tones = Array.from({length:6}, (_,clear) => MATERIALS.map(from => MATERIALS.map(to => Array.from({length:13}, (_, k) =>
  from.faces.map((ink, i) => blendInk(distanceInk[i],blendInk(ink,to.faces[i],k/12),.28+.72*clear/5))))));
export const wallTones = (t, pixels) => tones[Math.round(5*ease((pixels-4)/28))][t.fromStyle][t.style][Math.round(t.reveal*12)];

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

const NEON = ['#d65a78','#4badd2','#e4bd62','#947ccc','#dc865a','#61b2a0'];
// Lamplit shops occupy the street-facing ground floors, below the office windows.
// The panel painter clips against the same camera planes as the windows.
export function dressFront(t, side, length, top, pixels, time, panel) {
  if (!(t.front & (1 << side)) || !t.shape) return;
  const near = ease((pixels-3.4)/7.5)*t.shape;
  if (near < .015) return;
  const m = MATERIALS[t.style], shop = Math.max(2,Math.min(8,Math.round(length/6.5)));
  panel(0,1,3.76,4.30,m.frame,near*.82);
  for (let i=0;i<shop;i++) {
    const a=(i+.09)/shop, b=(i+.91)/shop, center=(a+b)/2;
    const warm=hash(t.key,side,i)>.30;
    panel(a,b,.25,3.62,warm ? m.shop : '#54747a',near*.87);
    panel(a,b,2.94,3.13,'#394a46',near);
    panel(center-.025/shop,center+.025/shop,.25,2.94,'#31423e',near);
    if ((i+side)%3===0) panel(center+.04/shop,b,.25,2.7,'#435551',near*.8);
  }
  // Limestone piers, broad glass ribbons, or a masonry stringcourse on upper floors.
  if (t.style===2 || t.style===0) {
    for(let n=2;n*4<length-.3;n+=t.style===2?2:3) panel((n*4-.25)/length,(n*4+.25)/length,4.3,top-.28,m.frame,near*.54);
  } else {
    panel(0,1,Math.min(top*.78,14.4),Math.min(top*.78,14.4)+.48,m.frame,near*.55);
  }
  const cx=t.u+t.bw/2, cy=t.v+t.bh/2;
  if (Math.abs(cx)>158 || cy < -145 || cy >130) return;
  const seed=hash(t.key,side,16), signs=seed>.72?2:seed>.24?1:0;
  for (let n=0;n<signs;n++) {
    const a=.055+n*.47, b=Math.min(.96,a+(signs===1?.59:.38)), dx=b-a;
    const low=5+hash(t.key,n,3)*2.5, high=Math.min(top-.8,low+5+hash(n,t.key,12)*12), dy=high-low;
    if(dy<2)continue;
    const i=Math.floor(hash(t.key,side,n+5)*NEON.length), ink=NEON[i];
    panel(a-.012,b+.012,low-.32,high+.32,'#162027',near);
    panel(a,b,low,high,ink,near);
    // Stable artwork and restrained moving light, rather than a flat rectangle
    // switching colour across the entire building at once.
    panel(a,a+dx*.20,low,high,NEON[(i+2)%NEON.length],near*.82);
    if (hash(t.key,n,26) < .28) {
      // A paw-print billboard, drawn on the face of the screen in perspective.
      const pad=(x,y,rx,ry)=>panel(a+(x-rx)*dx,a+(x+rx)*dx,low+(y-ry)*dy,low+(y+ry)*dy,'#f3e7cd',near*.94,true);
      pad(.61,.42,.14,.13); pad(.43,.57,.048,.071); pad(.54,.68,.053,.074);
      pad(.67,.68,.053,.074); pad(.79,.58,.048,.069);
    } else {
      panel(a+dx*.25,b-dx*.07,low+dy*.67,low+dy*.78,'#f3e7cd',near*.92);
      panel(a+dx*.25,b-dx*.21,low+dy*.49,low+dy*.55,'#f3e7cd',near*.78);
    }
    panel(a,b,low+dy*.06,low+dy*.12,'#f4daa5',near*(.46+.20*Math.sin(time*.7+seed*6.28)));
  }
}

// A twisted glass shaft and a tiered metal crown give the two spired landmarks
// distinct outlines. Their roofs and antennas terminate at the catalogued heights.
export function drawCrown(ctx,t,at,path,shade) {
  const kind = crownFor(t.name);
  if(!kind)return t.top;
  const x=t.u+t.bw/2,y=t.v+t.bh/2,faces=[];
  function ring(z,rx,ry,angle,n) {
    return Array.from({length:n},(_,i)=>{const a=angle+i*2*Math.PI/n;return at(x+rx*Math.cos(a),y+ry*Math.sin(a),z);});
  }
  function face(points,ink) { faces.push({points,ink,z:points.reduce((v,p)=>v+p[2],0)/points.length}); }
  let antenna=t.top;
  if(kind==='facets') {
    const bottom=ring(t.top*.2,t.bw/Math.SQRT2,t.bh/Math.SQRT2,Math.PI/4,4), cap=ring(t.top,t.bw*.49,t.bh*.49,Math.PI/2,4);
    const glass=['#597582','#46717e','#3d5968','#354c59'];
    for(let i=0;i<4;i++) {const j=(i+1)%4;face([bottom[i],bottom[j],cap[i]],glass[i]);face([bottom[j],cap[j],cap[i]],glass[j]);}
    face(cap,'#82939a');
  } else {
    const h=t.tip-t.top, colors=['#c1c6ba','#9ea9a0','#84968d','#a9b6ab','#8e9f96','#bec7b9','#9fab9f','#85958e'];
    let last=ring(t.top,t.bw*.29,t.bh*.32,Math.PI/8,8);
    for(let level=1;level<=4;level++) {
      const f=level/4, radius=(1-f*.88), z=t.top+h*f*.76, next=ring(z,t.bw*.29*radius,t.bh*.32*radius,Math.PI/8,8);
      for(let i=0;i<8;i++) {const j=(i+1)%8;face([last[i],last[j],next[j],next[i]],colors[(i+level)%8]);}
      last=next; antenna=z;
    }
  }
  ctx.globalAlpha=shade;
  faces.sort((a,b)=>b.z-a.z);
  for(const f of faces){ctx.beginPath();if(path(f.points)){ctx.fillStyle=f.ink;ctx.fill();}}
  return antenna;
}

// The cache stores dimensions and materials. Only visible parcels are submitted to
// the depth sorter; the camera never changes any plot's seed or underlying footprint.
export function makeBlock(i, j, u, v, w, h, heightAt, landmark) {
  const plots = [], sections = [], seed = (i * 1000 + j) * 20;
  const midline = h * (.46 + .08 * hash(i,j,44));
  const rootStyle = Math.floor(hash(i,j,39) * MATERIALS.length);
  let sum = 0, square = 0, holes = false;
  for (let row = 0; row < 2; row++) {
    const cuts = [0];
    for (let k = 1; k < 7; k++) cuts.push(w * (k + (hash(seed,k,row+9) - .5) * .56) / 7);
    cuts.push(w);
    const y = v + (row ? midline : 0), depth = row ? h - midline : midline;
    for (const [a,b] of [[0,3],[3,7]]) {
      const members = [];
      let weighted = 0, area = 0;
      for (let col = a; col < b; col++) {
        const x = u+cuts[col], width = cuts[col+1]-cuts[col], size=width*depth;
        const key=seed+col*2+row, s=hash(i*7+col,j*2+row);
        const top=heightAt(x+width/2,y+depth/2,s), built=!landmark(x,y,width,depth);
        const style=Math.floor(hash(key,38,2)*MATERIALS.length);
        const front=(row ? 4 : 1) | (col===0 ? 8 : col===6 ? 2 : 0);
        const lot={kind:'tower',u:x,v:y,bw:width,bh:depth,top,key,s,style,front};
        if (built) { plots.push(lot);members.push(lot);weighted+=top*size;area+=size; }
        else holes=true;
      }
      if (!area) continue;
      sum+=weighted; square+=area;
      // Break a frontage only at an actual unbuilt lot. Adjacent occupied parcels
      // can still share an envelope on the waterfront or next to a landmark.
      for(let first=0;first<members.length;) {
        let last=first;
        while(last+1<members.length && Math.abs(members[last].u+members[last].bw-members[last+1].u)<.01)last++;
        const rowLots=members.slice(first,last+1), left=rowLots[0].u, end=members[last];
        const width=end.u+end.bw-left;
        const top=rowLots.reduce((total,lot)=>total+lot.bw*lot.top,0)/width;
        sections.push({u:left,v:y,bw:width,bh:depth,top,style:rowLots[Math.floor(rowLots.length/2)].style,members:rowLots});
        first=last+1;
      }
    }
  }
  return {u,v,bw:w,bh:h,top:square ? sum/square : 0,style:rootStyle,key:seed+18,sections,plots,holes};
}

export function writeBuildings(block, pixels, opacity, things) {
  if (!block.plots.length || pixels <= .65 || opacity <= .005) return;
  const shade = opacity * ease((pixels - .65) / 1.25);
  if (shade < .002) return;
  const groups = ease((pixels-5.4)/5), detail = ease((pixels-16)/12);
  if (!groups && !block.holes) {
    const actor=block.actor ||= envelope(block,block.key,block.style);
    actor.shade=shade;things.push(actor);
    return;
  }
  for (const [index,section] of block.sections.entries()) {
    const sectionTop = mix(block.top,section.top,groups);
    if (!detail) {
      const actor=section.actor ||= envelope(section,block.key+index+100000,block.style);
      actor.top=sectionTop;actor.reveal=groups;actor.shade=shade;things.push(actor);
      continue;
    }
    for (const lot of section.members) {
      const reveal = detail, gap=.68*reveal;
      const actor=lot.actor ||= envelope(lot,lot.key,section.style);
      actor.u=lot.u+gap;actor.v=lot.v+gap;actor.bw=lot.bw-2*gap;actor.bh=lot.bh-2*gap;
      actor.top=mix(sectionTop,lot.top,reveal);actor.shade=shade;actor.shape=actor.reveal=reveal;
      things.push(actor);
    }
  }
}
function envelope(site,key,fromStyle) {
  return {kind:'tower',u:site.u,v:site.v,bw:site.bw,bh:site.bh,top:site.top,s:site.s ?? .5,key,
    style:site.style,fromStyle,front:site.front || 0,reveal:0,shape:0,shade:1,depth:0};
}
