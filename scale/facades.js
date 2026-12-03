// Facade elevations are painted in bay and storey coordinates. A brick sill,
// storefront doorway or display cabinet stays put as the camera passes it.
import { LIT_CUT } from './windows.js'; // how many offices and homes are lit at night, as the far windows (windows.js)
const smooth = x => { x = Math.max(0, Math.min(1, x)); return x*x*(3-2*x); };
const BAY = 40, STOREY = 32;
const artCache = new Map();
const patterns = new WeakMap();
const smaller = new WeakMap();
const compactTextures = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
if(typeof pageTheme!=='undefined')pageTheme.onChange(()=>artCache.clear());
const TINT = [
  ['#344d57','#627c83','#364b53','#91a7a9'], // curtain wall
  ['#795849','#987161','#504d42','#b7a491'], // brick and terracotta
  ['#827f6e','#a39d85','#56584f','#c0b79e'], // limestone
  ['#54646a','#849294','#45565d','#a7b4b0'], // steel office
  ['#674a44','#896251','#4c4840','#9e8976'], // industrial loft
  ['#686e69','#8f968b','#49544e','#acb1a1'], // concrete
];
function seed(key, a, b=0) {
  let x=Math.imul(key|0,0x27d4eb2d)^Math.imul(a+13,0x165667b1)^Math.imul(b+71,0x45d9f3b);
  x=Math.imul(x^(x>>>15),0x85ebca6b);
  return ((x^(x>>>13))>>>0)/4294967296;
}
function rect(g, ink, x, y, w, h) { g.fillStyle=ink;g.fillRect(x,y,w,h); }
function gradient(g,x0,y0,x1,y1,stops) {
  const fill=g.createLinearGradient(x0,y0,x1,y1);
  for(const [position,ink] of stops)fill.addColorStop(position,ink);
  return fill;
}
function polygon(g,ink,points) {
  g.fillStyle=ink;g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill();
}
function lettering(g,label,font,x,y,width,ink) {
  g.font=font;g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle';g.fillText(label,x,y,width);
}
function makeArt(w,h) {
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  return canvas;
}

// Two versions of each wall: at night its walls darken and the occupied offices are lit; by day
// every window is glass holding the sky, a little of the room behind it showing (city.js lays the
// day one over the night one as the Sun rises, and lights it by the Sun's direction).
function elevation(style,variant,shaded,day) {
  const canvas=makeArt(8*BAY,10*STOREY), g=canvas.getContext('2d'), w=canvas.width, h=canvas.height;
  if (!g) return null;
  const [base,light,joint,pale]=TINT[style], masonry=style===1||style===4;
  rect(g,base,0,0,w,h);
  if(masonry){
    // A restrained running bond. Individual courses fall below a pixel long before the sills do.
    for(let row=0;row<h/4;row++){
      rect(g,'#c2a69345',0,row*4,w,.65);
      for(let x=(row%2)*5-10;x<w;x+=10){
        rect(g,'#322d2a47',x,row*4+1,.8,3);
        if(seed(variant,row,x)>.72)rect(g,'#a487731c',x+1,row*4+1,8,2.7);
      }
    }
  }
  const glazed=style===0||style===3;
  if(glazed){
    // Reflections cross several panes so the glazing reads as a continuous surface.
    const sky=gradient(g,0,0,w,0,[[0,'#567785'],[.18,'#6d8c97'],[.39,'#839fa8'],[.53,'#56717e'],[.76,'#435d6a'],[1,'#567785']]);
    rect(g,sky,0,0,w,h);
    for(let i=0;i<8;i++){
      const x=i*55-70, roof=(1+seed(variant,i,64)*6)*STOREY;
      const ghost=gradient(g,0,roof-2,0,h,[[0,i%2?'#283d478c':'#b2c4c750'],[.6,i%2?'#2f44505c':'#a4bcc233'],[1,'#60808a00']]);
      polygon(g,ghost,[[x,roof+13],[x+18,roof-1],[x+35,roof-2],[x+38,h],[x-15,h]]);
    }
  }
  if(!day)rect(g,glazed?'#0a1218b8':'#0a1116a0',0,0,w,h);
  for(let row=0;row<10;row++){
    const y=row*STOREY;
    if(glazed){
      const band=style===3?9:3;
      rect(g,joint,0,y,w,band);rect(g,light,0,y+band,w,1.35);
      rect(g,'#20313c',0,y+30,w,2);
    }else if(style===2||style===5){
      rect(g,joint,0,y+31,w,1);
      if(style===2)rect(g,'#c4bba642',0,y+1,w,1.4);
    }
    for(let col=0;col<8;col++){
      const x=col*BAY, group=Math.floor(col/2);
      // Adjacent offices share their light and blinds. The floor above has its own tenant.
      const occupied=seed(variant,row,group)>LIT_CUT[style]&&!day, lamp=occupied?(seed(variant,group,row+10)>.62?'#cfb789':'#ad9f7f'):day?(seed(variant,group,row+10)>.5?'#41596a':'#4b6676'):'#496571';
      if(glazed){
        if(occupied){
          const top=style===3?10:5;
          rect(g,style===0?'#d7c0968a':'#c8b891b0',x+2,y+top,37,30-top);
          rect(g,'#d8d6b584',x+4,y+top+2,32,1);
          rect(g,'#60666381',x+4,y+25,31,1.6);
          if(seed(row,variant,col)>.45){rect(g,'#5b656870',x+10,y+20,7,5);rect(g,'#5b656870',x+25,y+21,4,4);}
        }else if(day&&seed(variant,row,group)>.64){
          rect(g,'#2a3d4a55',x+2,y+5,37,25);rect(g,'#9db3bd2e',x+4,y+7,32,1);
        }else if(seed(col,variant,row)>.76){
          rect(g,'#aeb6ad60',x+3,y+5,35,5);rect(g,'#66797d',x+3,y+10,35,1);
        }
        rect(g,'#283d47',x,y,2,STOREY);rect(g,'#91a7a8',x+2,y,1,STOREY);
        rect(g,'#3c515b',x+20,y+(style===3?10:3),1,28);
        if(occupied)rect(g,'#60706d',x+3,y+11,36,1);
        continue;
      }
      // Reveal at the head and jamb, stepped stone sill, and divided sash.
      const wx=x+(style===2?9:style===4?3:7), wy=y+(style===2?3:5);
      const ww=style===2?21:style===4?33:26, wh=style===2?25:22;
      rect(g,joint,wx-2,wy-1,ww+4,wh+3);rect(g,'#242f31',wx,wy,ww,wh);
      const pane=occupied?lamp:style===5?'#485958':'#43565a';
      rect(g,pane,wx+2,wy+2,ww-4,wh-4);
      rect(g,occupied?'#eddebd':'#9bafb043',wx+3,wy+2,ww-6,2);
      const blind=seed(variant,row+42,group);
      if(blind>.62)rect(g,occupied?'#867e69':'#74807d',wx+2,wy+2,ww-4,3+7*blind);
      rect(g,'#344144',wx+ww*.50,wy+1,1.5,wh-2);
      rect(g,'#374143',wx+1,wy+wh*(style===4?.38:.55),ww-2,1.5);
      if(style===4){rect(g,'#354244',wx+ww*.25,wy+1,1,wh-2);rect(g,'#354244',wx+ww*.75,wy+1,1,wh-2);}
      if(style===1||style===4){
        rect(g,pale,wx-2,wy-2,ww+4,2);
        rect(g,'#453b35',wx-3,wy+wh+2,ww+6,2);rect(g,light,wx-3,wy+wh,ww+6,2);
      }else if(style===2){
        rect(g,light,x+1,y,4,STOREY);rect(g,pale,x+1,y,1.2,STOREY);
        rect(g,joint,x+5,y,1.25,STOREY);rect(g,'#444c49',wx,wy+wh+1,ww,3);
      }else{
        rect(g,light,x+1,y,1.5,STOREY);rect(g,pale,wx,wy+wh,ww,2);
      }
    }
  }
  if(shaded)rect(g,'#14232930',0,0,w,h);
  return canvas;
}

// Each tenant has a shop window, a recessed door and a fascia. Interior fittings
// sit behind the reflections and the steel or timber mullions.
const SHOPS=[
  ['DELI','#314e45','#c7ad76'],['BOOKS','#663d36','#cab58e'],['COFFEE','#354b50','#b09b7c'],
  ['MARKET','#385b45','#b9a876'],['THEATRE','#584337','#bca064'],['PIZZA','#773d38','#d0b485'],
  ['FLORIST','#41554a','#adc3a2'],['RECORDS','#44475a','#baad90'],
];
function storefront(style,tenant,bays,shadow) {
  const canvas=makeArt(bays*120,120),g=canvas.getContext('2d'),w=canvas.width;
  if (!g) return null;
  const [label,fascia,warm]=SHOPS[tenant], frame=style===1||style===4?'#58483b':'#4e5b58';
  rect(g,frame,0,0,w,120);
  rect(g,'#9b9482',0,0,w,4);rect(g,'#222b2a',0,4,w,4);
  rect(g,fascia,4,8,w-8,22);rect(g,warm,6,9,w-12,1);
  rect(g,'#b8a484',3,30,w-6,2);rect(g,'#263235',3,32,w-6,4);
  lettering(g,label,'bold 16px '+(tenant===1||tenant===4?'Georgia':'Arial'),w/2,20,w*.72,'#ede0bd');
  const door=(tenant+bays)%bays;
  for(let bay=0;bay<bays;bay++){
    const x=bay*120, left=x+7, width=106;
    rect(g,'#252e2c',x+2,36,116,78);
    const glass=gradient(g,x,36,x+85,118,[[0,'#57727b'],[.36,'#9ca9a1'],[.65,warm],[1,'#68614f']]);
    rect(g,glass,left,37,width,68);
    if(bay===door){
      rect(g,'#293533',left,37,width,5);
      polygon(g,'#414e46',[[left,42],[left+11,48],[left+11,100],[left,108]]);
      polygon(g,'#79735b',[[left+width,42],[left+width-12,48],[left+width-12,100],[left+width,108]]);
      rect(g,'#273534',left+12,46,width-24,56);
      rect(g,'#647a77',left+15,48,width-30,49);
      rect(g,'#b6b3a1',left+15,48,width-30,6);
      rect(g,frame,left+width*.5-2,47,4,54);rect(g,'#d9c6a6',left+width*.56,70,2.5,13);
      rect(g,'#a59f8b',left+9,103,width-18,4);rect(g,'#66695f',left+3,108,width-6,4);
    }else{
      // Warm ceiling coves, merchandise and counters give the glass a back wall.
      rect(g,'#464b40',left+2,43,width-4,5);rect(g,'#f4d9a5',left+9,48,width-18,2);
      if(tenant===0||tenant===1||tenant===3||tenant===5||tenant===7){
        for(let shelf=0;shelf<2;shelf++){
          const y=72+12*shelf;
          for(let n=0;n<8;n++){
            const ht=3+6*seed(tenant,bay,n+6*shelf);
            rect(g,n%3?'#987858':'#6f7668',left+9+n*11,y-ht,6,ht);
          }
          rect(g,'#524c3d',left+5,y,width-10,2.5);
        }
      }else if(tenant===6){
        for(let n=0;n<7;n++){
          const px=left+10+n*14,py=83-7*seed(tenant,bay,n);
          g.fillStyle=n%2?'#51684f':'#657554';g.beginPath();g.ellipse(px,py,6,10,-.3,0,Math.PI*2);g.fill();
          rect(g,'#8d745c',px-4,88,8,6);
        }
      }else{
        rect(g,'#6c6554',left+9,82,width-18,3);rect(g,'#857860',left+14,85,width-28,9);
      }
      polygon(g,'#bbd4dc3b',[[left,38],[left+52,38],[left+26,101],[left,101]]);
      polygon(g,'#dae7e32c',[[left+57,38],[left+70,38],[left+45,101],[left+34,101]]);
      rect(g,frame,left+width*.56,37,3,66);rect(g,frame,left,57,width,3);
      rect(g,'#52615c',left,103,width,6);rect(g,'#303b36',left,108,width,5);
    }
    rect(g,'#ac9c82',x+2,36,2,77);rect(g,'#39463e',x+115,36,4,78);
  }
  rect(g,'#a19884',0,114,w,3);rect(g,'#51534a',0,117,w,3);
  if(shadow)rect(g,'#192a2a22',0,0,w,120);
  return canvas;
}

// Original artwork inside the Times Square sign frames.
function display(kind){
  const c=makeArt(224,288),g=c.getContext('2d');
  if (!g) return null;
  if(kind===0){
    rect(g,gradient(g,0,0,190,288,[[0,'#16486a'],[.55,'#217d91'],[1,'#19344a']]),0,0,224,288);
    const disc=gradient(g,39,54,154,175,[[0,'#ffc589'],[.6,'#e97e63'],[1,'#bf5a69']]);
    g.fillStyle=disc;g.beginPath();g.arc(107,125,67,0,Math.PI*2);g.fill();
    // A trumpet over the disc: flared bell, three valves and loop of tubing.
    g.save();g.translate(104,134);g.rotate(-.31);
    polygon(g,'#253c54',[[-74,-5],[-9,-5],[41,-11],[65,-27],[65,20],[41,7],[-9,1],[-74,1]]);
    g.strokeStyle='#253c54';g.lineWidth=8;g.beginPath();g.moveTo(-43,0);g.bezierCurveTo(-54,35,19,40,16,6);g.stroke();
    for(let i=0;i<3;i++){rect(g,'#253c54',-28+i*13,-17,5,29);rect(g,'#253c54',-31+i*13,-20,11,4);}
    g.restore();lettering(g,'JAZZ','bold 42px Georgia',112,235,175,'#f3e3bd');
  }else if(kind===1){
    rect(g,gradient(g,0,0,200,288,[[0,'#542b49'],[.38,'#9d5457'],[1,'#562f43']]),0,0,224,288);
    for(let i=0;i<5;i++){
      g.strokeStyle=i%2?'#b88c67':'#e3bf83';g.lineWidth=i%2?1.5:3;
      g.beginPath();g.moveTo(14+i*8,278);g.lineTo(14+i*8,110+i*3);g.bezierCurveTo(14+i*8,89,76,81,112,25+i*8);g.bezierCurveTo(148,81,210-i*8,89,210-i*8,110+i*3);g.lineTo(210-i*8,278);g.stroke();
    }
    lettering(g,'42','bold 104px Georgia',112,154,140,'#f5dba4');
    lettering(g,'BROADWAY','bold 16px Arial',112,217,145,'#edd7b0');
  }else{
    rect(g,gradient(g,0,0,224,288,[[0,'#142e41'],[.64,'#346078'],[1,'#9ab2b2']]),0,0,224,288);
    const beams=['#dca36a','#82b8b8','#e6c69a','#a56f83'];
    for(let i=0;i<4;i++)polygon(g,beams[i],[[0,225+i*12],[224,20+i*23],[224,42+i*23],[0,244+i*12]]);
    lettering(g,'CINEMA','bold 31px Arial',112,243,188,'#f4e7cd');
  }
  rect(g,'#0c1a21',0,0,224,3);rect(g,'#36454b',0,285,224,3);
  return c;
}

function escape() {
  const c=makeArt(96,64),g=c.getContext('2d'),steel='#393934';
  if (!g) return null;
  rect(g,steel,0,52,96,4);rect(g,'#8d8576',0,51,96,1.5);
  rect(g,steel,0,38,96,2);
  for(let i=1;i<96;i+=11)rect(g,steel,i,39,1.6,14);
  g.strokeStyle=steel;g.lineWidth=2.4;
  for(const dx of [-5,5]){g.beginPath();g.moveTo(22+dx,53);g.lineTo(57+dx,-1);g.stroke();}
  g.lineWidth=1.7;
  for(let n=0;n<7;n++){const x=22+5*n,y=52-7.7*n;g.beginPath();g.moveTo(x-4,y);g.lineTo(x+5,y);g.stroke();}
  return c;
}

function tileFor(a){
  if(artCache.has(a.key))return artCache.get(a.key);
  let tile;
  if(a.kind==='wall')tile=elevation(a.style,a.variant,a.shade,a.day);
  else if(a.kind==='shop')tile=storefront(a.style,a.variant,a.bays,a.shade);
  else if(a.kind==='display')tile=display(a.variant);
  else tile=escape();
  if(artCache.size>=110)artCache.delete(artCache.keys().next().value);
  artCache.set(a.key,tile);
  return tile;
}
function cachedPattern(ctx,tile) {
  let cache=patterns.get(ctx);
  if(!cache){cache=new WeakMap();patterns.set(ctx,cache);}
  let pattern=cache.get(tile);
  if(!pattern){pattern=ctx.createPattern(tile,'repeat');cache.set(tile,pattern);}
  return pattern;
}
// Canvas patterns can alias when a face is nearly edge-on. Prefilter each tile
// once at half sizes, preserving shop lettering along the better-resolved axis.
function filtered(tile,scale){
  // On touch screens use a single smaller tile per source. This avoids
  // allocating a chain of canvas contexts for every distant shop and wall.
  if(compactTextures){
    if(scale>=.45 || tile.width<24 || tile.height<24)return tile;
    let thumbnail=smaller.get(tile);
    if(!thumbnail){
      thumbnail=makeArt(Math.ceil(tile.width/4),Math.ceil(tile.height/4));
      const g=thumbnail.getContext('2d');
      if(g)g.drawImage(tile,0,0,thumbnail.width,thumbnail.height);
      else thumbnail=tile;
      smaller.set(tile,thumbnail);
    }
    return thumbnail;
  }
  while(scale<.65&&tile.width>=24&&tile.height>=24){
    let half=smaller.get(tile);
    if(!half){
      half=makeArt(Math.max(1,Math.round(tile.width/2)),Math.max(1,Math.round(tile.height/2)));
      const g=half.getContext('2d');if(!g)return tile;
      g.imageSmoothingQuality='high';g.drawImage(tile,0,0,half.width,half.height);
      smaller.set(tile,half);
    }
    tile=half;scale*=2;
  }
  return tile;
}

// Phase is measured from the street, so courses continue at the same elevation
// around setbacks and across the different renderers for near and far walls.
export function elevationArt(t,side,length,bottom,top,day=false){
  const style=t.style,variant=Math.floor(seed(t.key,87,side)*3),shade=!day&&(side===2||side===3)?1:0;
  return {kind:'wall',key:`w${style}.${variant}.${shade}${day?'d':''}`,style,variant,shade,day,
    across:length/(4*8),down:(top-bottom)/(3.6*10),phase:-top/(3.6*10)};
}

export function dressFacade(t,side,length,top,pixels,time,panel){
  const upper=smooth((pixels-6)/11)*t.shape;
  if(upper<.01||length<3||top<4.3)return;
  const front=Boolean(t.front&(1<<side)), shade=side===2||side===3?1:0;
  const style=t.style;
  const base=front?4.15:0, wallTop=top-.22;
  panel.art(0,1,base,wallTop,elevationArt(t,side,length,base,wallTop),upper);
  const close=smooth((pixels-9)/11)*t.shape;
  if(close<.015)return;
  const [,light,joint,pale]=TINT[style];
  panel(0,1,top-.51,top-.27,joint,close);panel(0,1,top-.27,top,pale,close*.85);
  if(style===1||style===2){
    const belt=Math.min(14.4,top*.68);
    panel(0,1,belt,belt+.16,joint,close);panel(0,1,belt+.16,belt+.40,light,close);
  }
  if(!front)return;
  const shops=Math.min(3,Math.max(1,Math.round(length/14)));
  const bays=Math.max(1,Math.min(4,Math.round(length/shops/3.7)));
  let awning;
  for(let i=0;i<shops;i++){
    const mix=seed(t.key,side,i+71),tenant=Math.min(7,Math.floor(mix*8)),s0=(i+.018)/shops,s1=(i+.982)/shops;
    panel.art(s0,s1,.06,base,{kind:'shop',key:`s${style===1||style===4?1:0}.${tenant}.${bays}.${shade}`,style,variant:tenant,bays,shade,across:1,down:1},close);
    if(i===0 && (style===1||style===4||tenant===2) && pixels>16)
      awning=[s0+.012,s1-.012,3.12,2.78,.91,.14,SHOPS[tenant][1],SHOPS[tenant][2],smooth((pixels-16)/8)*t.shape];
  }
  panel(0,1,base-.12,base+.11,pale,close*.83);
  if(style===4&&top>13&&seed(t.key,12,side)>.38){
    const width=Math.min(.22,3.4/length),s=.49+seed(t.key,side,41)*.18;
    panel.art(s,s+width,5.0,top-.8,{kind:'escape',key:'iron stair',across:1,down:(top-5.8)/3.6,phase:-(top-5.8)/3.6},close*.93);
  }
  const east=t.u+t.bw*.5,north=t.v+t.bh*.5;
  if(Math.abs(east)<155&&north>-144&&north<132&&(style===0||style===3||style===5||t.name==='One Times Square')){
    const s=seed(t.key,40,side);
    if(s>.26 && top>12){
      const s0=.07+.08*s,s1=Math.min(.95,s0+Math.min(.79,13.6/length)),low=5.5,high=Math.min(top-.9,low+(s1-s0)*length*(.88+.46*s));
      panel(s0-.012,s1+.012,low-.23,high+.23,'#1a272b',close);
      const design=Math.floor(seed(t.key,side,77)*3);
      panel.art(s0,s1,low,high,{kind:'display',key:'poster'+design,variant:design,across:1,down:1},close);
      panel(s0-.012,s1+.012,high+.04,high+.17,'#9b9f92',close*.9);
    }
  }
  if(awning && panel.canopy)panel.canopy(...awning);
}

// Clip in wall coordinates first. Even if one end of the building is behind the
// observer, only the part visible through the lens is subdivided and sampled.
function cut(poly, a, b, c) {
  let from=poly[poly.length-1], d=c+a*from[0]+b*from[1], out=[];
  for(const to of poly){
    const e=c+a*to[0]+b*to[1];
    if((d>=0)!==(e>=0)){
      const t=d/(d-e);
      out.push([from[0]+(to[0]-from[0])*t,from[1]+(to[1]-from[1])*t]);
    }
    if(e>=0)out.push(to);
    from=to;d=e;
  }
  return out;
}
export function paintFacadeArt(ctx,corners,art,w,h,f,near,alpha){
  if(alpha<.01)return;
  const [bl,,tr,tl]=corners;
  const dx=tr[0]-tl[0],dy=tr[1]-tl[1],dz=tr[2]-tl[2],vx=bl[0]-tl[0],vy=bl[1]-tl[1],vz=bl[2]-tl[2];
  const planes=[
    [dz,vz,tl[2]-near],
    [f*dx+w/2*dz,f*vx+w/2*vz,f*tl[0]+w/2*tl[2]],
    [w/2*dz-f*dx,w/2*vz-f*vx,w/2*tl[2]-f*tl[0]],
    [f*dy+h/2*dz,f*vy+h/2*vz,f*tl[1]+h/2*tl[2]],
    [h/2*dz-f*dy,h/2*vz-f*vy,h/2*tl[2]-f*tl[1]],
  ];
  let poly=[[0,0],[1,0],[1,1],[0,1]];
  for(const [a,b,c] of planes){
    if(c>=0&&c+a>=0&&c+b>=0&&c+a+b>=0)continue;
    poly=cut(poly,a,b,c);if(poly.length<3)return;
  }
  const screen=(s,t)=>{
    const z=tl[2]+dz*s+vz*t, k=f/Math.max(near,z);
    return [w/2+k*(tl[0]+dx*s+vx*t),h/2+k*(tl[1]+dy*s+vy*t),z];
  };
  const projected=poly.map(([s,t])=>screen(s,t));
  let area=0;for(let j=0,i=poly.length-1;j<poly.length;i=j++)area+=projected[i][0]*projected[j][1]-projected[i][1]*projected[j][0];
  if(Math.abs(area)<4)return;
  const ss=poly.map(p=>p[0]),tt=poly.map(p=>p[1]);
  const s0=Math.min(...ss),s1=Math.max(...ss),t0=Math.min(...tt),t1=Math.max(...tt);
  let tile=tileFor(art);
  if(!tile)return;
  const mid=screen((s0+s1)/2,(t0+t1)/2),zc=Math.max(near,mid[2]);
  const ux=(f*dx-(mid[0]-w/2)*dz)/(zc*tile.width*art.across),uy=(f*dy-(mid[1]-h/2)*dz)/(zc*tile.width*art.across);
  const wx=(f*vx-(mid[0]-w/2)*vz)/(zc*tile.height*art.down),wy=(f*vy-(mid[1]-h/2)*vz)/(zc*tile.height*art.down);
  const major=Math.max(Math.hypot(ux,uy),Math.hypot(wx,wy)),minor=Math.abs(ux*wy-uy*wx)/Math.max(.001,major);
  tile=filtered(tile,Math.max(major*.28,minor)*ctx.canvas.width/w);
  const width=tile.width*art.across,height=tile.height*art.down,offset=(art.phase||0)*tile.height;
  const pattern=cachedPattern(ctx,tile);
  if(!pattern)return;
  ctx.save();ctx.globalAlpha=alpha;ctx.beginPath();
  for(let i=0;i<projected.length;i++){const p=projected[i];if(i)ctx.lineTo(p[0],p[1]);else ctx.moveTo(p[0],p[1]);}
  ctx.closePath();ctx.clip();ctx.fillStyle=pattern;
  // Canvas patterns are affine. Split where perspective moves a midpoint or
  // corner by more than a pixel, keeping signs readable at an oblique angle.
  function paint(s0,s1,t0,t1,level) {
    const a=screen(s0,t0),b=screen(s1,t0),c=screen(s1,t1),d=screen(s0,t1);
    if(Math.max(a[2],b[2],c[2],d[2])<=near ||
       Math.max(a[0],b[0],c[0],d[0])<0 || Math.min(a[0],b[0],c[0],d[0])>w ||
       Math.max(a[1],b[1],c[1],d[1])<0 || Math.min(a[1],b[1],c[1],d[1])>h)return;
    const ds=s1-s0,dt=t1-t0;
    const u0=b[0]-a[0],u1=b[1]-a[1],v0=d[0]-a[0],v1=d[1]-a[1];
    const skewX=c[0]-d[0]-u0,skewY=c[1]-d[1]-u1;
    const eu=Math.hypot(u0,u1)*Math.abs(ds*dz)/Math.max(near,a[2]+b[2]);
    const ev=Math.hypot(v0,v1)*Math.abs(dt*vz)/Math.max(near,a[2]+d[2]);
    if(level<7 && (eu>2.2||ev>2.2||Math.abs(skewX)+Math.abs(skewY)>3)){
      if(eu>ev){const mid=(s0+s1)/2;paint(s0,mid,t0,t1,level+1);paint(mid,s1,t0,t1,level+1);}
      else {const mid=(t0+t1)/2;paint(s0,s1,t0,mid,level+1);paint(s0,s1,mid,t1,level+1);}
      return;
    }
    const uw=ds*width,vh=dt*height;
    const ux=(u0+skewX*.5)/uw,uy=(u1+skewY*.5)/uw,wx=(v0+skewX*.5)/vh,wy=(v1+skewY*.5)/vh;
    const det=Math.abs(ux*wy-uy*wx);if(det<1e-9)return;
    const u=s0*width,v=t0*height+offset;
    const padU=Math.min(uw*.09,1.2*Math.hypot(wx,wy)/det),padV=Math.min(vh*.09,1.2*Math.hypot(ux,uy)/det);
    ctx.save();ctx.transform(ux,uy,wx,wy,a[0]-skewX*.25-ux*u-wx*v,a[1]-skewY*.25-uy*u-wy*v);
    ctx.fillRect(u-padU,v-padV,uw+2*padU,vh+2*padV);ctx.restore();
  }
  paint(s0,s1,t0,t1,0);ctx.restore();
}
