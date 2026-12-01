import { MATERIALS, storeyVertices, solidTones, crownGeometry, crownInks } from './architecture.js';
import { albedoOf, GLASS_DAY, HAZE_M, hexRgb } from './daylight.js';
import { BAYS, ROWS, LIT_CUT, wallPhase, lampStep, windowTexels } from './windows.js';

const wallRows=MATERIALS.length*5, paletteRows=wallRows+crownInks.length;
// The palette's columns: 25 distance tones of the night palette, then the material's daylight
// color (daylight.js), with the share of the wall its windows take in the alpha; then its three
// lamps (architecture.js MATERIALS lamps; the first one's alpha says whether it is lit like a home,
// windows.js LIT_CUT), and the size of its panes in a bay and a storey.
const COLUMNS=30, LAMPS=26, PANE=29;
const LAMP_MEAN=[0,1,2].map(i=>[1,3,5].map(j=>(MATERIALS.reduce((t,m)=>t+parseInt(m.lamps[i].slice(j,j+2),16),0)/MATERIALS.length/255).toFixed(3)).join(','));

// Regional views contain thousands of visible masonry and glass lots. A single
// depth-tested mesh draws their positions, heights and setbacks on the city grid.
// Near lots are left to the detailed painter, while distant walls keep the
// same silhouette and material. The CPU painter takes over after context loss.
// Each vertex also carries its lot (its footprint, to leave the lots the painter draws to it) and
// its place among the wall's windows (windows.js): bays along the wall from its first corner,
// storeys up from the foot of its setback, then packed whole numbers, the tile's phase across and
// up, the lot's lamp step and its height; and the wall's bays and the storeys that have windows.
const vertexSource = `
attribute vec4 parcel, lot, win;
uniform vec3 U,V,Z,origin;
uniform vec2 lens, eye;
uniform float near, focal, horizon, cut;
varying lowp vec3 tint;
varying lowp float haze;
varying highp float height;
varying mediump float storeyPx, wall;
varying lowp vec3 albedo, light, shade;
varying lowp float nearness;
varying highp vec4 cell;
varying mediump vec4 lim;
varying lowp vec4 lamp;
varying mediump vec2 panes;
uniform sampler2D palette;
uniform float hazeRange, hazeShare;
uniform vec3 faceLight[5], faceShade[5];
void main() {
  float top=floor(win.z/2048.);
  // The lot's nearest corner: nearer than the cut, the painter draws it (city.js).
  float closest=origin.z+U.z*lot.x+V.z*lot.y+min(0.,U.z*lot.z)+min(0.,V.z*lot.w)+min(0.,Z.z*top);
  if(closest<=cut){gl_Position=vec4(2.,2.,2.,1.);return;}
  vec3 p=origin + U*parcel.x + V*parcel.y + Z*parcel.z;
  gl_Position=vec4(p.x*lens.x,p.y*-lens.y,p.z-2.*near,p.z);
  float floorPx=3.6*focal/max(near,p.z);
  float tone=(min(24.,floor(floorPx*(24./3.6)+.5))+.5)/25.;
  float material=parcel.w<0. ? -1.-parcel.w : parcel.w;
  float side=mod(material,5.);
  wall=material<${MATERIALS.length * 5}. && side<3.5 ? 1. : 0.;
  height=parcel.z;
  cell=vec4(win.xy,mod(win.z,8.),mod(floor(win.z/8.),16.));
  lim=vec4(mod(win.w,256.),floor(win.w/65536.),mod(floor(win.w/256.),256.),.5+.5*mod(floor(win.z/128.),16.)/7.);
  storeyPx=floorPx;
  float row=(material+.5)/${paletteRows}.;
  tint=texture2D(palette,vec2(tone*25./${COLUMNS}.,row)).rgb;
  albedo=texture2D(palette,vec2(25.5/${COLUMNS}.,row)).rgb;
  lamp=texture2D(palette,vec2(${LAMPS}.5/${COLUMNS}.,row));
  panes=texture2D(palette,vec2(${PANE}.5/${COLUMNS}.,row)).rg;
  // The Sun and the sky on this face (daylight.js); a crown's facets take the walls' average.
  light=material<${MATERIALS.length * 5}. ? (side<.5 ? faceLight[0] : side<1.5 ? faceLight[1] : side<2.5 ? faceLight[2] : side<3.5 ? faceLight[3] : faceLight[4])
    : .25*(faceLight[0]+faceLight[1]+faceLight[2]+faceLight[3]);
  shade=material<${MATERIALS.length * 5}. ? (side<.5 ? faceShade[0] : side<1.5 ? faceShade[1] : side<2.5 ? faceShade[2] : side<3.5 ? faceShade[3] : faceShade[4]) : light;
  // How much of the material shows against the haze, as the painter's palette has it (36 m in pixels).
  // The air's haze by distance (daylight.js haze).
  nearness=.85*(1.-exp(-length(p)*hazeShare/hazeRange));
  haze=parcel.w<0. ? 1. : 1.-smoothstep(.80,1.04,distance(parcel.xy,eye)/horizon);
}`;
// By day each face is its material lit by the Sun and the sky (daylight.js, faceLight), its windows
// dark glass holding the sky, with the air's haze over the far ones; at night the walls darken to
// about two-fifths of the palette and the windows carry the light; in twilight the two add.
//
// The city's own lights are the painter's (windows.js): the same windows lit, in the same lamps
// and panes, so a lot looks the same when it passes between this mesh and the painter (at 5.5 px a
// storey). Each pane is covered over the pixel (a box filter over the windows it touches), so its
// edges do not crawl. Where a window is under a pixel its light is the mipmapped tile's average over the pixel, the
// share of each lamp there: still each lot and patch of wall its own, so the field of windows
// sparkles a little out to the horizon instead of turning to a flat tint, and the total light
// stays the same as the windows shrink. Lit glass far smaller than a pixel outshines its share of
// it (glare in the eye or the camera), so below a few pixels a storey the light is drawn up to
// twice its area's worth. glow fades them with the zoom and the twilight (city.js).
const fragmentSource = derivatives => `${derivatives ? '#extension GL_OES_standard_derivatives : enable' : ''}
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying lowp vec3 tint;
varying lowp float haze;
varying float height;
varying float storeyPx, wall;
varying lowp vec3 albedo, light, shade;
varying lowp float nearness;
varying vec4 cell, lim;
varying lowp vec4 lamp;
varying vec2 panes;
uniform float glow, day, dpr;
uniform vec3 nightK, hazeColor, glass;
uniform vec2 canyon;
uniform sampler2D windows, cells;
void main() {
  // The lower floors are out of the Sun in the streets' canyons (daylight.js canyonSun).
  vec3 sun=wall>.5 ? mix(shade,light,smoothstep(canyon.x,canyon.x+canyon.y,height)) : light;
  vec3 lit=albedo*sun;
  if(wall>.5) lit=mix(lit,glass*sun,.75*panes.x*panes.y*smoothstep(1.2,3.6,storeyPx));
  vec3 color=mix(lit,hazeColor,nearness)+tint*nightK;
  if(glow>0. && wall>.5 && lim.x>.5 && lim.z>lim.y) {
    vec2 c=cell.xy;
    ${derivatives ? 'vec2 fw=max(fwidth(c),vec2(.001));' : 'vec2 fw=vec2(.9,1.)/max(.01,storeyPx*dpr);'}
    // Whole bays along the wall, and the storeys with windows (not the shops'), over the pixel.
    float inside=clamp(min(c.x,lim.x-c.x)/fw.x+.5,0.,1.)*clamp(min(c.y-lim.y,lim.z-c.y)/fw.y+.5,0.,1.);
    if(inside>0.) {
      vec2 pw=panes, tile=vec2(${BAYS}.,${ROWS}.);
      float px=1./max(fw.x,fw.y);
      // Down to a pixel a window: the panes of the (at most) two by two windows the pixel touches,
      // each its own lamp, by how much of the pixel each pane covers.
      vec4 share=vec4(0.);
      if(px>.8) {
        vec2 a=c-.5*fw, k=floor(a), e=.5-.5*pw;
        vec2 w0=max(min(a+fw,k+e+pw)-max(a,k+e),0.)/fw, w1=max(min(a+fw,k+1.+e+pw)-max(a,k+1.+e),0.)/fw;
        vec2 at=(k+cell.zw+.5)/tile, dx=vec2(1./tile.x,0.), dy=vec2(0.,1./tile.y);
        share=texture2D(cells,at)*w0.x*w0.y+texture2D(cells,at+dx)*w1.x*w0.y
          +texture2D(cells,at+dy)*w0.x*w1.y+texture2D(cells,at+dx+dy)*w1.x*w1.y;
      }
      // Smaller: the windows' average over the pixel, from the tile's mipmaps.
      if(px<1.25) share=mix(texture2D(windows,(c+cell.zw)/tile)*pw.x*pw.y,share,smoothstep(.8,1.25,px));
      // The warm lamp is the material's own (its alpha: lit like a home); the others are much the
      // same in every material (architecture.js MATERIALS lamps), so their average.
      float warm=share.b+lamp.a*share.a;
      vec3 emit=lamp.rgb*warm+vec3(${LAMP_MEAN[1]})*share.g+vec3(${LAMP_MEAN[2]})*share.r;
      float g=glow*lim.w*inside*(1.-.6*nearness);
      color=color*(1.-g*(warm+share.g+share.r))+g*(2.-smoothstep(1.,4.,px))*emit;
    }
  }
  gl_FragColor=vec4(color*haze,haze);
}
`;
const rgb = hex => [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
const GLASS = new Float32Array(hexRgb(GLASS_DAY));
// A small color table preserves the exact CPU material and the site's active
// theme without rebuilding any geometry when the palette changes.
let themeRevision=0;
if(typeof pageTheme!=='undefined')pageTheme.onChange(()=>themeRevision++);
function uploadPalette(gl,texture) {
  const values=new Uint8Array(COLUMNS*paletteRows*4);
  for(let style=0;style<MATERIALS.length;style++)for(let bin=0;bin<25;bin++){
    const tones=solidTones({style},36*bin/24);
    for(let face=0;face<5;face++){
      const offset=4*((style*5+face)*COLUMNS+bin);
      const ink=typeof pageTheme==='undefined'?tones[face]:pageTheme.tint(tones[face]);
      values.set(rgb(ink),offset);values[offset+3]=255;
      if(bin===0){
        const day=4*((style*5+face)*COLUMNS+25), pane=MATERIALS[style].pane;
        values.set(albedoOf(style,face).map(c=>Math.round(c*255)),day);values[day+3]=Math.round(255*pane[0]*pane[1]);
        MATERIALS[style].lamps.forEach((lamp,i)=>{const at=4*((style*5+face)*COLUMNS+LAMPS+i);values.set(rgb(lamp),at);values[at+3]=i||LIT_CUT[style]>.5?0:255;});
        const at=4*((style*5+face)*COLUMNS+PANE);values.set([Math.round(255*pane[0]),Math.round(255*pane[1]),0,255],at);
      }
    }
  }
  crownInks.forEach((ink,i)=>{
    const color=rgb(typeof pageTheme==='undefined'?ink:pageTheme.tint(ink));
    for(let bin=0;bin<COLUMNS;bin++)values.set([...color,bin===25?0:255],4*((wallRows+i)*COLUMNS+bin));
  });
  gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,COLUMNS,paletteRows,0,gl.RGBA,gl.UNSIGNED_BYTE,values);
}
let state, failed=false;
function make() {
  const canvas=document.createElement('canvas');
  const gl=canvas.getContext('webgl',{alpha:true,antialias:true,depth:true,premultipliedAlpha:true,
    preserveDrawingBuffer:false,powerPreference:'low-power'});
  if (!gl) return null;
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();failed=true;state=null;canvas.width=canvas.height=0;});
  function shader(kind,source) {
    const object=gl.createShader(kind); gl.shaderSource(object,source); gl.compileShader(object);
    if (!gl.getShaderParameter(object,gl.COMPILE_STATUS)) throw Error('Building shader did not compile');
    return object;
  }
  // Pixel footprints for the panes' edges; every phone's WebGL has them, and without them the
  // storey's size on screen stands in.
  const derivatives=Boolean(gl.getExtension('OES_standard_derivatives'));
  const program=gl.createProgram();
  gl.attachShader(program,shader(gl.VERTEX_SHADER,vertexSource)); gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragmentSource(derivatives)));
  gl.linkProgram(program); if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error('Building program did not link');
  gl.useProgram(program);
  const attributes=['parcel','lot','win'].map(n=>gl.getAttribLocation(program,n));
  for(const a of attributes)if(a>=0)gl.enableVertexAttribArray(a);
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clearColor(0,0,0,0);
  const uniforms=Object.fromEntries(['U','V','Z','origin','near','focal','lens','eye','horizon','cut','dpr','glow','day','nightK','hazeColor','glass','faceLight','faceShade','canyon','hazeRange','hazeShare'].map(n=>[n,gl.getUniformLocation(program,n)]));
  gl.uniform1i(gl.getUniformLocation(program,'palette'),0);
  gl.uniform1i(gl.getUniformLocation(program,'windows'),1);
  gl.uniform1i(gl.getUniformLocation(program,'cells'),2);
  // The window tile (windows.js), 8 by 16 texels: once with its mipmaps, for the average, and
  // once read texel by texel, for each window. Under 2 kB in all.
  const tile=(unit,filter)=>{
    gl.activeTexture(unit);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,BAYS,ROWS,0,gl.RGBA,gl.UNSIGNED_BYTE,windowTexels());
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filter?gl.LINEAR:gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter?gl.LINEAR_MIPMAP_LINEAR:gl.NEAREST);
  };
  tile(gl.TEXTURE2,false);
  tile(gl.TEXTURE1,true);
  gl.generateMipmap(gl.TEXTURE_2D);
  // Walls are mostly seen at a slant: average along the slant, not over a square as wide, so the
  // far windows keep their sparkle where the device can (most can, phones included).
  const aniso=gl.getExtension('EXT_texture_filter_anisotropic')||gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
  if(aniso)gl.texParameterf(gl.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  gl.activeTexture(gl.TEXTURE0);
  return {canvas,gl,uniforms,attributes,texture:gl.createTexture(),revision:-1,chunks:new Map()};
}
function upload(gl,blocks) {
  const faces=[];
  for(const block of blocks)for(const lot of block.plots) {
    const height=Math.ceil(lot.tip||lot.top), box=[lot.u,lot.v,lot.bw,lot.bh], step=lampStep(lot.key);
    // win for a face without windows: only the lot's height, for the cut.
    const bare=Array.from({length:16},(_,i)=>i%4===2?2048*height:0);
    function face(points,material,windows=bare) {
      if(points.length===3)points=[...points,points[2]];
      faces.push({points,ink:lot.name ? -1-material : material,box,windows});
    }
    // Each wall's windows as the painter lays them (city.js facade and upperWindows).
    let tier=0;
    storeyVertices(lot,(side,...points)=>{
      if(side===4){face(points,lot.style*5+side);tier++;return;}
      const z0=points[0][2], z1=points[2][2], length=Math.hypot(points[1][0]-points[0][0],points[1][1]-points[0][1]);
      const [across,up]=wallPhase(lot.key,side), storeys=(z1-z0)/3.6;
      const bays=tier ? Math.floor(length/4) : Math.max(1,Math.floor(length/4));
      const first=tier ? 0 : 1, last=tier ? (z1-z0>4 ? Math.floor(storeys) : 0) : Math.floor(z1/3.6);
      const packed=across+8*((up+(tier ? Math.floor(z0/3.6) : 0))%16)+128*step+2048*height, limits=bays+256*last+65536*first;
      const along=[0,length/4,length/4,0], rise=[0,0,storeys,storeys];
      face(points,lot.style*5+side,along.flatMap((s,i)=>[s,rise[i],packed,limits]));
    });
    if(!lot.name)continue;
    const antenna=crownGeometry(lot,(u,v,z)=>[u,v,z],(points,ink)=>face(points,wallRows+crownInks.indexOf(ink)));
    if(lot.tip>antenna) {
      const u=lot.u+lot.bw/2,v=lot.v+lot.bh/2,r=1.1;
      const base=[[u-r,v-r],[u+r,v-r],[u+r,v+r],[u-r,v+r]];
      for(let i=0;i<4;i++){
        const a=base[i], b=base[(i+1)%4];
        face([[...a,antenna],[...b,antenna],[...b,lot.tip],[...a,lot.tip]],paletteRows-1);
      }
    }
  }
  const vertices=new Float32Array(faces.length*4*12),indices=new Uint16Array(faces.length*6);
  for(let i=0;i<faces.length;i++){
    const {points,ink,box,windows}=faces[i], first=i*4;
    for(let j=0;j<4;j++){
      const offset=(first+j)*12;
      vertices.set(points[j],offset);vertices[offset+3]=ink;
      vertices.set(box,offset+4);vertices.set(windows.slice(4*j,4*j+4),offset+8);
    }
    indices.set([first,first+1,first+2,first,first+2,first+3],i*6);
  }
  const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
  const index=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
  return {buffer,index,count:indices.length};
}

// Each section holds four by four blocks. A section is uploaded once; chunks
// at a shoreline have the same reserved footprints as their near counterparts.
// Diagnostic switch: ?off=field leaves the WebGL distant blocks out (the painter draws them).
const OFF = typeof location !== 'undefined' ? new Set((new URLSearchParams(location.search).get('off') || '').split(',')) : new Set();
export function drawBuildingField(ctx,w,h,frame,regions,alpha) {
  if(OFF.has('field'))return false;
  if(failed || !regions.length || alpha<.001)return false;
  try {
    state ??= make();
    if(!state || state.gl.isContextLost()){failed=true;return false;}
    drawRegions(ctx,w,h,frame,regions,alpha);
    return true;
  } catch {
    failed=true;
    return false;
  }
}
function drawRegions(ctx,w,h,frame,regions,alpha) {
  const {canvas,gl,uniforms,attributes,texture,chunks}=state;
  const dpr=Math.min(1.5,ctx.canvas.width/w),width=Math.max(1,Math.round(w*dpr)),height=Math.max(1,Math.round(h*dpr));
  // Render and copy only the part of the frame the mesh's lots cover. Copying a whole frame of
  // WebGL into the 2D canvas every frame was half the street's frame time, and a browser reads
  // back the whole WebGL canvas however little of it is drawn, so the canvas itself is cut to
  // that part (sizes rounded up to 64 pixels, so it is rarely reallocated) and the full frame's
  // viewport is shifted onto it.
  const box=coverage(frame,regions,w,h);
  if(!box)return;
  const sx=Math.max(0,Math.floor(box[0]*dpr)),sy=Math.max(0,Math.floor(box[1]*dpr)),ex=Math.min(width,Math.ceil(box[2]*dpr)),ey=Math.min(height,Math.ceil(box[3]*dpr));
  if(ex<=sx||ey<=sy)return;
  const up=n=>Math.min(Math.ceil(n/64)*64,4096),cw=up(ex-sx),ch=up(ey-sy);
  if(canvas.width<cw||canvas.height<ch||canvas.width*canvas.height>2.2*cw*ch){canvas.width=cw;canvas.height=ch;}
  if(state.revision!==themeRevision){ uploadPalette(gl,texture);state.revision=themeRevision; }
  gl.viewport(-sx,canvas.height-(height-sy),width,height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.uniform3fv(uniforms.U,frame.gridU); gl.uniform3fv(uniforms.V,frame.gridV); gl.uniform3fv(uniforms.Z,frame.gridZ); gl.uniform3fv(uniforms.origin,frame.origin);
  gl.uniform2f(uniforms.lens,2*frame.focal/w,2*frame.focal/h); gl.uniform1f(uniforms.near,frame.near);
  gl.uniform1f(uniforms.cut,frame.cut??0);gl.uniform1f(uniforms.dpr,dpr);
  gl.uniform1f(uniforms.focal,frame.focal);gl.uniform1f(uniforms.horizon,frame.horizon);gl.uniform1f(uniforms.glow,frame.glow??0);gl.uniform2f(uniforms.eye,frame.eye[0],frame.eye[1]);
  // The light now (daylight.js), as city.js passes it.
  const L=frame.light;
  gl.uniform1f(uniforms.day,L.day);gl.uniform3fv(uniforms.nightK,L.nightK);gl.uniform3fv(uniforms.hazeColor,L.haze);
  gl.uniform3fv(uniforms.glass,GLASS);gl.uniform3fv(uniforms.faceLight,L.faces);gl.uniform3fv(uniforms.faceShade,L.shadeFaces);gl.uniform2f(uniforms.canyon,L.canyon[0],L.canyon[1]);gl.uniform1f(uniforms.hazeRange,HAZE_M);gl.uniform1f(uniforms.hazeShare,frame.hazeShare??1);
  for(const region of regions){
    let mesh=chunks.get(region.key);
    if(!mesh){mesh=upload(gl,region.blocks);chunks.set(region.key,mesh);}
    gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffer);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh.index);
    attributes.forEach((a,i)=>{if(a>=0)gl.vertexAttribPointer(a,4,gl.FLOAT,false,48,16*i);});
    gl.drawElements(gl.TRIANGLES,mesh.count,gl.UNSIGNED_SHORT,0);
  }
  ctx.save();
  try {ctx.globalAlpha=alpha;ctx.drawImage(canvas,0,0,ex-sx,ey-sy,sx/dpr,sy/dpr,(ex-sx)/dpr,(ey-sy)/dpr);}
  finally {ctx.restore();}
}
// The screen rectangle (CSS pixels, with a margin) that the lots beyond the cut project into, the
// same test the vertex shader makes; null when nothing is in front. A lot reaching the near plane
// widens the box to the whole frame.
function coverage(frame,regions,w,h) {
  const {gridU:U,gridV:V,gridZ:Z,origin:O,focal:F,near}=frame,cut=frame.cut??0;
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity,full=false;
  const corner=(u,v,z)=>{
    const px=O[0]+U[0]*u+V[0]*v+Z[0]*z,py=O[1]+U[1]*u+V[1]*v+Z[1]*z,pz=O[2]+U[2]*u+V[2]*v+Z[2]*z;
    if(pz<=near){full=true;return;}
    const x=w/2+px*F/pz,y=h/2+py*F/pz;
    if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
  };
  for(const region of regions){
    for(const block of region.blocks)for(const q of block.plots){
      const top=Math.ceil(q.tip||q.top||0),bw=q.bw??0,bh=q.bh??0;
      const closest=O[2]+U[2]*q.u+V[2]*q.v+Math.min(0,U[2]*bw)+Math.min(0,V[2]*bh)+Math.min(0,Z[2]*top);
      if(closest<=cut)continue;
      for(let k=0;k<8;k++)corner(q.u+(k&1?bw:0),q.v+(k&2?bh:0),k&4?top:0);
      if(full)return [0,0,w,h];
    }
  }
  if(x1<x0)return null;
  const m=3;return [Math.max(0,x0-m),Math.max(0,y0-m),Math.min(w,x1+m),Math.min(h,y1+m)];
}
