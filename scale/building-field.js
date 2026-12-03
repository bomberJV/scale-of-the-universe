import { MATERIALS, solidTones, fullWindowTones, crownInks } from './architecture.js';
import { wallRows, paletteRows, INSTANCE, addInstances, looseFaces } from './building-pack.js';
import { albedoOf, GLASS_DAY, HAZE_M, hexRgb } from './daylight.js';
import { fullOn } from './full.js';
import { BAYS, ROWS, LIT_CUT, windowTexels } from './windows.js';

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
// Two ways in to the same vertex shader. A named tower's faces come as quads with a vertex each
// (parcel: x, y, z and the palette row, negative for a named tower; lot: its footprint; win: the
// distance along the wall in bays, the height up it in storeys, the packed phase, and the limits).
// Every other lot comes as a record a tier (building-pack.js, INSTANCE numbers), and the 20
// vertices of the tier's four walls and roof are worked out here: face f, vertex j of its four.
const looseInputs = `layout(location=0) in vec4 parcel_in;
layout(location=1) in vec4 lot_in;
layout(location=2) in vec4 win_in;`;
const looseMain = `void main() { place(parcel_in, lot_in, win_in); }`;
const instanceInputs = `layout(location=0) in vec4 footprint;
layout(location=1) in vec4 rect;
layout(location=2) in vec4 span;
layout(location=3) in vec4 tier;
layout(location=4) in vec4 phase;
layout(location=5) in vec4 limit;`;
const instanceMain = `void main() {
  int f=gl_VertexID/4, j=gl_VertexID-4*f;
  vec4 parcel, win;
  if(f==4) {
    parcel=vec4((j==1||j==2)?rect.z:rect.x,j>1?rect.w:rect.y,span.y,tier.y+4.);
    win=vec4(0.,0.,2048.*tier.z,0.);
  } else {
    int c=(j==0||j==3)?f:(f+1)%4;
    bool up=j>=2;
    float ph=f==0?phase.x:f==1?phase.y:f==2?phase.z:phase.w, lm=f==0?limit.x:f==1?limit.y:f==2?limit.z:limit.w;
    parcel=vec4((c==1||c==2)?rect.z:rect.x,c>1?rect.w:rect.y,up?span.y:span.x,tier.y+float(f));
    win=vec4((j==1||j==2)?((f%2==1)?span.w:span.z):0.,up?tier.x:0.,ph+128.*tier.w+2048.*tier.z,lm);
  }
  place(parcel,footprint,win);
}`;
const vertexSource = instanced => `#version 300 es
${instanced ? instanceInputs : looseInputs}
uniform vec3 U,V,Z,origin;
uniform vec2 lens, eye;
uniform float near, focal, horizon, cut;
out lowp vec3 tint;
out lowp float haze;
out highp float height;
out mediump float storeyPx, wall;
out lowp vec3 albedo, light, shade;
out lowp float nearness;
out highp vec4 cell;
out mediump vec4 lim;
out lowp vec4 lamp;
out mediump vec2 panes;
uniform sampler2D palette;
uniform float hazeRange, hazeShare;
uniform vec3 faceLight[5], faceShade[5];
void place(vec4 parcel, vec4 lot, vec4 win) {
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
  tint=texture(palette,vec2(tone*25./${COLUMNS}.,row)).rgb;
  albedo=texture(palette,vec2(25.5/${COLUMNS}.,row)).rgb;
  lamp=texture(palette,vec2(${LAMPS}.5/${COLUMNS}.,row));
  panes=texture(palette,vec2(${PANE}.5/${COLUMNS}.,row)).rg;
  // The Sun and the sky on this face (daylight.js); a crown's facets take the walls' average.
  light=material<${MATERIALS.length * 5}. ? (side<.5 ? faceLight[0] : side<1.5 ? faceLight[1] : side<2.5 ? faceLight[2] : side<3.5 ? faceLight[3] : faceLight[4])
    : .25*(faceLight[0]+faceLight[1]+faceLight[2]+faceLight[3]);
  shade=material<${MATERIALS.length * 5}. ? (side<.5 ? faceShade[0] : side<1.5 ? faceShade[1] : side<2.5 ? faceShade[2] : side<3.5 ? faceShade[3] : faceShade[4]) : light;
  // How much of the material shows against the haze, as the painter's palette has it (36 m in pixels).
  // The air's haze by distance (daylight.js haze).
  nearness=.85*(1.-exp(-length(p)*hazeShare/hazeRange));
  haze=parcel.w<0. ? 1. : 1.-smoothstep(.80,1.04,distance(parcel.xy,eye)/horizon);
}
${instanced ? instanceMain : looseMain}`;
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
const fragmentSource = `#version 300 es
precision highp float;
in lowp vec3 tint;
in lowp float haze;
in float height;
in float storeyPx, wall;
in lowp vec3 albedo, light, shade;
in lowp float nearness;
in vec4 cell, lim;
in lowp vec4 lamp;
in vec2 panes;
uniform float glow, day, dpr, every;
uniform vec3 nightK, hazeColor, glass;
uniform vec2 canyon;
uniform sampler2D windows, cells;
out vec4 fragColor;
void main() {
  // The lower floors are out of the Sun in the streets' canyons (daylight.js canyonSun).
  vec3 sun=wall>.5 ? mix(shade,light,smoothstep(canyon.x,canyon.x+canyon.y,height)) : light;
  vec3 lit=albedo*sun;
  // A wall's windows over this pixel: the share of it each lamp covers (at night), and the share
  // all the panes cover (by day, with ?full=windows), whole bays along the wall and the storeys
  // with windows (not the shops') only.
  vec2 c=cell.xy, fw=vec2(.001), pw=panes;
  float inside=0., px=1., cover=0.;
  vec4 share=vec4(0.);
  bool windowed=wall>.5 && lim.x>.5 && lim.z>lim.y && (glow>0. || every>.5);
  if(windowed) {
    fw=max(fwidth(c),vec2(.001));
    inside=clamp(min(c.x,lim.x-c.x)/fw.x+.5,0.,1.)*clamp(min(c.y-lim.y,lim.z-c.y)/fw.y+.5,0.,1.);
    if(inside>0.) {
      vec2 tile=vec2(${BAYS}.,${ROWS}.);
      px=1./max(fw.x,fw.y);
      // Down to a pixel a window: the panes of the (at most) two by two windows the pixel touches,
      // each its own lamp, by how much of the pixel each pane covers.
      if(px>.8) {
        vec2 a=c-.5*fw, k=floor(a), e=.5-.5*pw;
        vec2 w0=max(min(a+fw,k+e+pw)-max(a,k+e),0.)/fw, w1=max(min(a+fw,k+1.+e+pw)-max(a,k+1.+e),0.)/fw;
        vec2 at=(k+cell.zw+.5)/tile, dx=vec2(1./tile.x,0.), dy=vec2(0.,1./tile.y);
        share=texture(cells,at)*w0.x*w0.y+texture(cells,at+dx)*w1.x*w0.y
          +texture(cells,at+dy)*w0.x*w1.y+texture(cells,at+dx+dy)*w1.x*w1.y;
        cover=w0.x*w0.y+w1.x*w0.y+w0.x*w1.y+w1.x*w1.y;
      }
      // Smaller: the windows' average over the pixel, from the tile's mipmaps.
      if(px<1.25) {
        share=mix(texture(windows,(c+cell.zw)/tile)*pw.x*pw.y,share,smoothstep(.8,1.25,px));
        cover=mix(pw.x*pw.y,cover,smoothstep(.8,1.25,px));
      }
    }
  }
  // By day the panes are glass holding the sky. Said as the average of the wall's panes, they
  // come in from a storey of 1.2 pixels to 3.6; with ?full=windows each pixel has the panes it
  // covers, down to the average where they are smaller than it.
  if(wall>.5) lit=mix(lit,glass*sun,every>.5 ? .75*cover*inside : .75*panes.x*panes.y*smoothstep(1.2,3.6,storeyPx));
  vec3 color=mix(lit,hazeColor,nearness)+tint*nightK;
  if(glow>0. && windowed && inside>0.) {
    // The warm lamp is the material's own (its alpha: lit like a home); the others are much the
    // same in every material (architecture.js MATERIALS lamps), so their average.
    float warm=share.b+lamp.a*share.a;
    vec3 emit=lamp.rgb*warm+vec3(${LAMP_MEAN[1]})*share.g+vec3(${LAMP_MEAN[2]})*share.r;
    float g=glow*lim.w*inside*(1.-.6*nearness);
    color=color*(1.-g*(warm+share.g+share.r))+g*(2.-smoothstep(1.,4.,px))*emit;
  }
  fragColor=vec4(color*haze,haze);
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
    const tones=(every ? fullWindowTones : solidTones)({style},36*bin/24);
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
// ?full=windows: every window at every size (see the fragment shader and uploadPalette).
const every=fullOn('windows');
let state, failed=false, lostContext=false;
// The distant blocks are drawn on the graphics card (hub #533): WebGL 2 through the site's shared
// module (gpu/card.js), which says no where the card is switched off (?gpu=off, ?city=2d), is not
// there, or would draw in software; the painter draws every lot then (city.js), with its own
// compromises. Where the phone build has no shared module the context is asked for directly.
function context(canvas) {
  const options={alpha:true,antialias:true,depth:true,premultipliedAlpha:true,preserveDrawingBuffer:false,powerPreference:'low-power'};
  const lost=()=>{lostContext=true;failed=true;state=null;canvas.width=canvas.height=0;release();};
  const restored=()=>{if(lostContext){lostContext=false;failed=false;}};
  if(typeof studioCard!=='undefined')return studioCard.context(canvas,{name:'city',options,lost,restored});
  const gl=canvas.getContext('webgl2',options);
  if(gl){
    canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost();});
    canvas.addEventListener('webglcontextrestored',restored);
  }
  return gl;
}
function make() {
  const canvas=document.createElement('canvas');
  const gl=context(canvas);
  if (!gl) return null;
  function shader(kind,source) {
    const object=gl.createShader(kind); gl.shaderSource(object,source); gl.compileShader(object);
    if (!gl.getShaderParameter(object,gl.COMPILE_STATUS)) throw Error('Building shader did not compile');
    return object;
  }
  // The same fragment shader with each way in (looseInputs, instanceInputs).
  const names=['U','V','Z','origin','near','focal','lens','eye','horizon','cut','dpr','glow','day','nightK','hazeColor','glass','faceLight','faceShade','canyon','hazeRange','hazeShare','every'];
  const fragment=shader(gl.FRAGMENT_SHADER,fragmentSource);
  function program(instanced) {
    const program=gl.createProgram();
    gl.attachShader(program,shader(gl.VERTEX_SHADER,vertexSource(instanced))); gl.attachShader(program,fragment);
    gl.linkProgram(program); if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error('Building program did not link');
    gl.useProgram(program);
    gl.uniform1i(gl.getUniformLocation(program,'palette'),0);
    gl.uniform1i(gl.getUniformLocation(program,'windows'),1);
    gl.uniform1i(gl.getUniformLocation(program,'cells'),2);
    return {program,uniforms:Object.fromEntries(names.map(n=>[n,gl.getUniformLocation(program,n)]))};
  }
  const loose=program(false), boxes=program(true);
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clearColor(0,0,0,0);
  // The twenty vertices of a tier (five faces of four) as indices, in a buffer of their own.
  const corners=new Uint8Array(30);
  for(let f=0;f<5;f++)corners.set([0,1,2,0,2,3].map(n=>4*f+n),6*f);
  const tierIndex=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,tierIndex);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,corners,gl.STATIC_DRAW);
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
  return {canvas,gl,loose,boxes,tierIndex,texture:gl.createTexture(),revision:-1,chunks:new Map(),bytes:0,
    clock:typeof studioCard!=='undefined'&&studioCard.perf?studioCard.timer(gl):null};
}
// A region's lots on the card: the unnamed ones as a record a tier (building-pack.js), which the
// vertex shader raises into boxes, and the named towers' faces (crowns, antennas) as quads. Each
// set keeps its own vertex array object, so drawing it is one bind.
function upload(gl,blocks) {
  const records=[],faces=[];
  for(const block of blocks)for(const lot of block.plots) {
    if(lot.name)looseFaces(lot,faces); else addInstances(lot,records);
  }
  const mesh={bytes:0,drawn:0,used:0,boxes:null,loose:null};
  if(records.length) {
    const data=Float32Array.from(records),buffer=gl.createBuffer(),vao=gl.createVertexArray();
    gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
    for(let i=0;i<6;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.FLOAT,false,INSTANCE*4,16*i);gl.vertexAttribDivisor(i,1);}
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,state.tierIndex);
    mesh.boxes={vao,buffer,count:records.length/INSTANCE};mesh.bytes+=data.byteLength;
  }
  if(faces.length) {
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
    const buffer=gl.createBuffer(),index=gl.createBuffer(),vao=gl.createVertexArray();
    gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
    for(let i=0;i<3;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.FLOAT,false,48,16*i);}
    mesh.loose={vao,buffer,index,count:indices.length};mesh.bytes+=vertices.byteLength+indices.byteLength;
  }
  gl.bindVertexArray(null);
  return mesh;
}

// The picture is kept between frames. Rendering it and copying it out of WebGL on every frame was
// the street's stutter on a phone: in Safari a 2D canvas that draws a WebGL canvas waits for the
// GPU to finish everything queued and hand the pixels over. The mesh's blocks are 250 m and more
// away, so while the camera is still, or closing on the walker's hand, they hardly move on
// screen. The last picture is drawn again from a 2D canvas the size of the part of the frame the
// blocks cover (a plain copy on the GPU), shifted and scaled to where the camera sees it now, and
// rendered again only when that would be off by about half a pixel somewhere, or the light, the
// windows' glow, the palette, the size or the set of lots drawn has changed. A drag that turns
// the view changes it every frame, and renders every frame.
//
// SLIP: how far the kept picture may be from a fresh one at the points it is checked at, in
// pixels of the canvas it is drawn into (between those points a turn can add a quarter more).
// GUARD: pixels rendered past the frame's edges, so a picture shifted that far still covers it.
// TONE: how far a color of the light may drift before it is rendered again (a quarter of a step
// of the screen's 256).
// BUDGET: bytes of meshes kept on the GPU whether or not they are in use (see trim).
const SLIP=.4, GUARD=4, TONE=1/1024, BUDGET=12e6;
let kept=null, copy=null, pen=null, needWas=0, used=0, idle=0, drawn=0;
// A weak card: the steps studioCard.pacer takes (by the gaps between the frames this draws in)
// are the pixels a CSS pixel the blocks are rendered at, 1.5 at most (see render), then 1, then
// two thirds. A good card never leaves the first.
const CAPS=[1.5,1,.66];
let cap=CAPS[0], lastNeed=0, rebuilt=false;
const pacing=typeof studioCard!=='undefined'?studioCard.pacer({steps:['1 pixel a pixel','two thirds'],onStep(level){cap=CAPS[level];}}):null;
if(typeof studioCard!=='undefined')studioCard.surface('city',()=>({on:Boolean(state)&&!failed,why:!studioCard.wanted('city')?'switched off':failed?(lostContext?'context lost':'no card'):'not drawn yet',
  level:pacing.level,step:pacing.step,typical:pacing.info.typical,ms:state?.clock?.ms,density:lastNeed}));
/** For tests, or trying a weaker card's steps by hand: fixes the step (0 is the default) and stops the check. */
export function pinField(level){if(pacing)pacing.pin(level);}
/** Whether the card can draw the blocks (making its context if it has not been asked yet). */
export function fieldUsable() {
  if(failed)return false;
  try {
    state ??= make();
    if(state && !state.gl.isContextLost())return true;
  } catch { /* falls to the painter */ }
  failed=true;release();return false;
}
/** For tests: the bytes of building meshes kept on the card. */
export const fieldBytes=()=>state?.bytes??0;
const plans=new Map(), live=[], shown=[], fit=[1,0,0];
const pa=new Float64Array(36), pb=new Float64Array(36);

// Each section holds four by four blocks. A section is uploaded once; chunks
// at a shoreline have the same reserved footprints as their near counterparts.
// painted: the depth out to which the painter draws each lot itself (city.js meshCut; the mesh's
// own cut, frame.cut, is a little nearer, so both draw the lots between).
// For tests: globalThis.SCALE_FIELD_CACHE = false renders on every frame, and
// globalThis.SCALE_FIELD_LOG(why, pixels) is told each frame why it rendered, or 'kept'.
export function drawBuildingField(ctx,w,h,frame,regions,alpha,painted) {
  if(failed || !regions.length || alpha<.001)return false;
  // The pass that draws only the walker and his dog (city.js, layer 'pair') inks nothing else:
  // its context has no canvas, and the picture in the WebGL canvas is left as it is.
  if(!(ctx.canvas && ctx.canvas.width>0))return true;
  try {
    state ??= make();
    if(!state || state.gl.isContextLost()){failed=true;release();return false;}
    drawRegions(ctx,w,h,frame,regions,alpha,painted);
    return true;
  } catch {
    failed=true;release();
    return false;
  }
}
function drawRegions(ctx,w,h,frame,regions,alpha,painted) {
  if(pacing)pacing.take();
  // The mesh is drawn at the canvas's own resolution, up to 1.5 pixels a CSS pixel.
  const scale=ctx.canvas.width/w,need=Math.min(cap,scale),rising=needWas>0&&need>needWas*1.0001;
  needWas=lastNeed=need;used=performance.now();rebuilt=false;
  if(!idle)idle=setTimeout(rest,3000);
  const note=globalThis.SCALE_FIELD_LOG;
  const why=kept ? stale(kept,frame,w,h,need,regions,painted) || slip(kept,frame,w,h,scale) : 'first';
  if(!why && globalThis.SCALE_FIELD_CACHE!==false && !(pen.isContextLost && pen.isContextLost())){
    if(note)note('kept',kept.error);
    paint(ctx,w,h,kept,fit,alpha);
    if(pacing)pacing.frame(false);
    return;
  }
  if(note)note(why||'fresh',kept?kept.error:0);
  survey(frame,regions);
  kept=live.length?render(w,h,frame,need,rising):null;
  if(!kept)return;
  fit[0]=1;fit[1]=fit[2]=0;
  if(kept.direct){
    // No 2D canvas to keep it in: the WebGL canvas is drawn straight into the frame, as before.
    const direct=kept;kept=null;
    paint(ctx,w,h,direct,fit,alpha,state.canvas);
  }
  else paint(ctx,w,h,kept,fit,alpha);
  if(pacing)pacing.frame(rebuilt);
}
// A picture's rectangle (CSS pixels from the middle of the frame) drawn where the camera has it now.
function paint(ctx,w,h,p,[a,bx,by],alpha,source=copy) {
  ctx.save();
  try {ctx.globalAlpha=alpha;ctx.drawImage(source,0,0,p.sw,p.sh,w/2+a*p.x0+bx,h/2+a*p.y0+by,a*(p.x1-p.x0),a*(p.y1-p.y0));}
  finally {ctx.restore();}
}
// A region's lots as the cut reads them: corner, footprint and height, five numbers a lot.
function planOf(region) {
  let plan=plans.get(region.key);
  if(!plan){
    const lots=[];
    for(const block of region.blocks)for(const q of block.plots)lots.push(q.u,q.v,q.bw??0,q.bh??0,Math.ceil(q.tip||q.top||0));
    plan={key:region.key,lots:new Float64Array(lots),blocks:region.blocks,front:0};
    plans.set(region.key,plan);
  }
  plan.blocks=region.blocks;
  return plan;
}
// A lot's nearest depth in a camera (its axes' depths: along the grid's u, v and up, and the
// origin's), the test the vertex shader and the painter make against the cut.
const nearest=(a,k,uz,vz,zz,oz)=>{
  const du=uz*a[k+2],dv=vz*a[k+3],dz=zz*a[k+4];
  return oz+uz*a[k]+vz*a[k+1]+(du<0?du:0)+(dv<0?dv:0)+(dz<0?dz:0);
};
// The regions with a lot beyond the cut are left in `live`; the others are not drawn at all.
function survey(frame,regions) {
  const uz=frame.gridU[2],vz=frame.gridV[2],zz=frame.gridZ[2],oz=frame.origin[2],cut=frame.cut??0;
  live.length=0;
  for(const region of regions){
    const plan=planOf(region),a=plan.lots;
    for(let k=0;k<a.length;k+=5)if(nearest(a,k,uz,vz,zz,oz)>cut){live.push(plan);break;}
  }
}
// Whether a lot the painter now leaves to the mesh is not in the kept picture: one that was
// within the cut when the picture was rendered and has since moved out past the painter's own
// cut (`painted`, less a thousandth so rounding leaves nothing out; a caller that does not give
// it is taken to paint 2% past the mesh's cut, where city.js paints 3%). The other way round is
// no loss: a lot still in the picture that has come within the cut is painted over, as the lots
// between the two cuts always are.
function missing(k,frame,regions,painted) {
  const cut=frame.cut??0,out=painted>cut ? Math.max(cut,painted*.999) : cut*1.02;
  const uz=frame.gridU[2],vz=frame.gridV[2],zz=frame.gridZ[2],oz=frame.origin[2],c=k.camera;
  for(const region of regions){
    const a=planOf(region).lots;
    for(let i=0;i<a.length;i+=5)if(nearest(a,i,uz,vz,zz,oz)>out && nearest(a,i,c[2],c[5],c[8],c[11])<=k.cut)return true;
  }
  return false;
}
// Why the kept picture cannot stand for this frame whatever the camera does, or '' when it can:
// a lot missing, another size or palette, or light that has moved on by more than TONE. (Nothing
// the shader draws depends on the clock: the lit windows do not animate.) A picture kept at up
// to 1.6 times the resolution needed is drawn smaller: the street going out of focus behind the
// walker's hand is drawn into an ever smaller canvas (app.js), and the picture serves several
// of its sizes. The far blocks fade toward the horizon round the eye: the eye and the horizon
// may move by a fifteen-hundredth of it, under a step of the screen's 256 at the fade's steepest.
function stale(k,frame,w,h,need,regions,painted) {
  if(k.w!==w||k.h!==h||k.res<need*.999||k.res>need*1.6)return 'size';
  if(k.revision!==themeRevision)return 'palette';
  if(Math.abs((frame.glow??0)-k.glow)>TONE/2)return 'glow';
  if(Math.abs((frame.hazeShare??1)-k.hazeShare)>k.hazeShare/400)return 'haze';
  if(Math.hypot(frame.eye[0]-k.eye[0],frame.eye[1]-k.eye[1])+Math.abs(frame.horizon-k.horizon)>k.horizon/1500)return 'horizon';
  const L=frame.light,v=k.light;
  if(L!==k.seen){
    const near=(a,at,tol)=>{for(let i=0;i<a.length;i++)if(Math.abs(a[i]-v[at+i])>tol)return false;return true;};
    // The canyon's shade line is in meters; a storey of the nearest lots is 5.5 pixels.
    if(!(near(L.nightK,0,TONE)&&near(L.haze,3,TONE)&&near(L.faces,6,TONE)&&near(L.shadeFaces,21,TONE)&&near(L.canyon,36,.05)))return 'light';
    k.seen=L;
  }
  if(missing(k,frame,regions,painted))return 'lots';
  return '';
}
// Where the kept picture belongs in the camera now, left in `fit` as a scale and a shift: the
// ones that best carry nine points across the picture, each at the nearest depth in the mesh
// (the cut, where a move of the camera shows most) and at the farthest, from where the old
// camera saw them to where the new one does. Along a line of sight every depth between lands
// between those two, so the two ends are the worst. Returns why it cannot be used ('' when it
// can): one of the eighteen would be off by more than SLIP, the scale is more than a hundredth
// from one, or what was rendered (the frame and its guard) no longer covers the frame, so that
// a block which was off the frame then might be on it now.
function slip(k,frame,w,h,scale) {
  const U=frame.gridU,V=frame.gridV,Z=frame.gridZ,O=frame.origin,F=frame.focal,c=k.camera;
  fit[0]=1;fit[1]=fit[2]=0;k.error=0;
  let same=F===c[12];
  for(let i=0;same&&i<3;i++)same=U[i]===c[i]&&V[i]===c[3+i]&&Z[i]===c[6+i]&&O[i]===c[9+i];
  if(same)return '';
  // The old camera's axes to the new one's: a turn (the grid's axes are perpendicular unit
  // vectors in both) and the move.
  const R=[0,0,0,0,0,0,0,0,0],T=[0,0,0];
  for(let i=0;i<3;i++){
    for(let j=0;j<3;j++)R[3*i+j]=U[i]*c[j]+V[i]*c[3+j]+Z[i]*c[6+j];
    T[i]=O[i]-(R[3*i]*c[9]+R[3*i+1]*c[10]+R[3*i+2]*c[11]);
  }
  let n=0,ax=0,ay=0,bx=0,by=0;
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)for(let far=0;far<2;far++){
    const x=k.x0+(k.x1-k.x0)*i/2,y=k.y0+(k.y1-k.y0)*j/2,z=far?k.far:k.near;
    const X=x*z/c[12],Y=y*z/c[12],d=R[6]*X+R[7]*Y+R[8]*z+T[2];
    if(!(d>z*1e-3))return 'behind';
    pa[n]=x;pa[n+1]=y;pb[n]=F*(R[0]*X+R[1]*Y+R[2]*z+T[0])/d;pb[n+1]=F*(R[3]*X+R[4]*Y+R[5]*z+T[1])/d;
    ax+=x;ay+=y;bx+=pb[n];by+=pb[n+1];n+=2;
  }
  ax/=18;ay/=18;bx/=18;by/=18;
  let grown=0,spread=0;
  for(let i=0;i<36;i+=2){
    grown+=(pa[i]-ax)*(pb[i]-bx)+(pa[i+1]-ay)*(pb[i+1]-by);
    spread+=(pa[i]-ax)**2+(pa[i+1]-ay)**2;
  }
  const a=grown/spread,sx=bx-a*ax,sy=by-a*ay;
  let worst=0;
  for(let i=0;i<36;i+=2)worst=Math.max(worst,Math.hypot(a*pa[i]+sx-pb[i],a*pa[i+1]+sy-pb[i+1]));
  k.error=worst*scale;
  if(!(k.error<=SLIP))return 'moved';
  if(!(Math.abs(a-1)<=.01))return 'scale';
  if(sx-a*k.rx>-w/2||sx+a*k.rx<w/2||sy-a*k.ry>-h/2||sy+a*k.ry<h/2)return 'edge';
  fit[0]=a;fit[1]=sx;fit[2]=sy;
  return '';
}
// Renders the lots beyond the cut and copies the picture into the 2D canvas it is kept in.
// Returns what was rendered and how: the camera, the light, and the picture's rectangle.
function render(w,h,frame,need,rising) {
  const {canvas,gl,texture,chunks}=state;
  // While the canvas it is drawn into is growing (the street coming back into focus), render with
  // room to spare, so the picture serves the next sizes too.
  const res=rising?Math.min(1.5,need*1.3):need;
  const fw=Math.max(1,Math.round(w*res)),fh=Math.max(1,Math.round(h*res)),kx=fw/w,ky=fh/h,gx=GUARD/kx,gy=GUARD/ky;
  // Render and copy only the part of the frame the mesh's lots cover. Copying a whole frame of
  // WebGL into the 2D canvas was half the street's frame time, and a browser reads back the
  // whole WebGL canvas however little of it is drawn, so the canvas itself is cut to that part
  // (sizes rounded up to 64 pixels, so it is rarely reallocated) and the frame's viewport, with
  // its guard, is shifted onto it.
  const box=coverage(frame,w,h,gx,gy);
  if(!box)return null;
  const W=fw+2*GUARD,H=fh+2*GUARD;
  const sx=Math.max(0,Math.floor((box[0]+gx)*kx)),sy=Math.max(0,Math.floor((box[1]+gy)*ky)),ex=Math.min(W,Math.ceil((box[2]+gx)*kx)),ey=Math.min(H,Math.ceil((box[3]+gy)*ky));
  if(ex<=sx||ey<=sy)return null;
  const up=n=>Math.min(Math.ceil(n/64)*64,4096),cw=up(ex-sx),ch=up(ey-sy);
  // (Each of a WebGL canvas's sizes that changes reallocates its buffers: set only those that do.)
  if(canvas.width<cw||canvas.height<ch||canvas.width*canvas.height>2.2*cw*ch){if(canvas.width!==cw)canvas.width=cw;if(canvas.height!==ch)canvas.height=ch;rebuilt=true;}
  if(state.revision!==themeRevision){ uploadPalette(gl,texture);state.revision=themeRevision; }
  gl.viewport(-sx,canvas.height-(H-sy),W,H);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  // The light now (daylight.js), as city.js passes it.
  const L=frame.light;
  for(const {program,uniforms} of [state.boxes,state.loose]) {
    gl.useProgram(program);
    gl.uniform3fv(uniforms.U,frame.gridU); gl.uniform3fv(uniforms.V,frame.gridV); gl.uniform3fv(uniforms.Z,frame.gridZ); gl.uniform3fv(uniforms.origin,frame.origin);
    gl.uniform2f(uniforms.lens,2*frame.focal/(w+2*gx),2*frame.focal/(h+2*gy)); gl.uniform1f(uniforms.near,frame.near);
    gl.uniform1f(uniforms.cut,frame.cut??0);gl.uniform1f(uniforms.dpr,kx);
    gl.uniform1f(uniforms.focal,frame.focal);gl.uniform1f(uniforms.horizon,frame.horizon);gl.uniform1f(uniforms.glow,frame.glow??0);gl.uniform2f(uniforms.eye,frame.eye[0],frame.eye[1]);
    gl.uniform1f(uniforms.day,L.day);gl.uniform3fv(uniforms.nightK,L.nightK);gl.uniform3fv(uniforms.hazeColor,L.haze);
    gl.uniform3fv(uniforms.glass,GLASS);gl.uniform3fv(uniforms.faceLight,L.faces);gl.uniform3fv(uniforms.faceShade,L.shadeFaces);gl.uniform2f(uniforms.canyon,L.canyon[0],L.canyon[1]);gl.uniform1f(uniforms.hazeRange,HAZE_M);gl.uniform1f(uniforms.hazeShare,frame.hazeShare??1);gl.uniform1f(uniforms.every,every?1:0);
  }
  // Nearest first, so a GPU that tests depth before it shades skips most of what is hidden.
  shown.sort((a,b)=>a.front-b.front);
  drawn++;
  state.clock?.begin();
  for(const plan of shown){
    let mesh=chunks.get(plan.key);
    if(!mesh){mesh=upload(gl,plan.blocks);chunks.set(plan.key,mesh);state.bytes+=mesh.bytes;rebuilt=true;}
    mesh.drawn=drawn;mesh.used=used;
  }
  // The boxes of every region, then the named towers' faces (they stand in their own footprints).
  gl.useProgram(state.boxes.program);
  for(const plan of shown){
    const box=chunks.get(plan.key).boxes;
    if(!box)continue;
    gl.bindVertexArray(box.vao);
    gl.drawElementsInstanced(gl.TRIANGLES,30,gl.UNSIGNED_BYTE,0,box.count);
  }
  gl.useProgram(state.loose.program);
  for(const plan of shown){
    const loose=chunks.get(plan.key).loose;
    if(!loose)continue;
    gl.bindVertexArray(loose.vao);
    gl.drawElements(gl.TRIANGLES,loose.count,gl.UNSIGNED_SHORT,0);
  }
  gl.bindVertexArray(null);
  state.clock?.end();
  const light=new Float32Array(38);
  light.set(L.nightK,0);light.set(L.haze,3);light.set(L.faces,6);light.set(L.shadeFaces,21);light.set(L.canyon,36);
  const picture={w,h,res,revision:themeRevision,glow:frame.glow??0,hazeShare:frame.hazeShare??1,eye:[frame.eye[0],frame.eye[1]],horizon:frame.horizon,light,seen:L,
    camera:Float64Array.of(...frame.gridU,...frame.gridV,...frame.gridZ,...frame.origin,frame.focal),cut:frame.cut??0,near:box[4],far:box[5],error:0,rx:w/2+gx,ry:h/2+gy,
    x0:(sx-GUARD)/kx-w/2,y0:(sy-GUARD)/ky-h/2,x1:(ex-GUARD)/kx-w/2,y1:(ey-GUARD)/ky-h/2,sw:ex-sx,sh:ey-sy,
    direct:false};
  // One copy out of WebGL (the read that waits for the GPU), into a canvas of the same size.
  if(pen && pen.isContextLost && pen.isContextLost())release();
  if(!copy){copy=document.createElement('canvas');copy.width=canvas.width;copy.height=canvas.height;pen=copy.getContext('2d');}
  if(!pen){copy=null;picture.direct=true;return picture;}
  if(copy.width!==canvas.width)copy.width=canvas.width;
  if(copy.height!==canvas.height)copy.height=canvas.height;
  pen.clearRect(0,0,copy.width,copy.height);pen.drawImage(canvas,0,0);
  return picture;
}
// The screen rectangle (CSS pixels, with a margin) that the lots beyond the cut project into, the
// same test the vertex shader makes, kept to the frame and its guard (gx, gy); then the nearest
// depth in the mesh and the farthest. Null when nothing is in front. A lot reaching the near
// plane widens the box to the whole frame. The regions with a lot in the frame are left in
// `shown`, each with its nearest depth; a region wholly off the frame is not drawn.
function coverage(frame,w,h,gx,gy) {
  const {gridU:U,gridV:V,gridZ:Z,origin:O,focal:F,near}=frame,cut=frame.cut??0,m=3;
  let X0=Infinity,Y0=Infinity,X1=-Infinity,Y1=-Infinity,first=Infinity,last=0;
  shown.length=0;
  for(const plan of live){
    const a=plan.lots;
    let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity,full=false,front=Infinity;
    for(let k=0;k<a.length;k+=5){
      const u=a[k],v=a[k+1],bw=a[k+2],bh=a[k+3],top=a[k+4];
      const closest=O[2]+U[2]*u+V[2]*v+Math.min(0,U[2]*bw)+Math.min(0,V[2]*bh)+Math.min(0,Z[2]*top);
      if(closest<=cut)continue;
      if(closest<front)front=closest;
      for(let c=0;c<8;c++){
        const pu=u+(c&1?bw:0),pv=v+(c&2?bh:0),pt=c&4?top:0;
        const pz=O[2]+U[2]*pu+V[2]*pv+Z[2]*pt;
        if(pz>last)last=pz;
        if(pz<=near){full=true;continue;}
        const x=w/2+(O[0]+U[0]*pu+V[0]*pv+Z[0]*pt)*F/pz,y=h/2+(O[1]+U[1]*pu+V[1]*pv+Z[1]*pt)*F/pz;
        if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
      }
    }
    if(full){x0=-gx;y0=-gy;x1=w+gx;y1=h+gy;}
    else if(x1+m<-gx||x0-m>w+gx||y1+m<-gy||y0-m>h+gy)continue;
    plan.front=front;shown.push(plan);
    if(front<first)first=front;
    if(x0<X0)X0=x0;if(x1>X1)X1=x1;if(y0<Y0)Y0=y0;if(y1>Y1)Y1=y1;
  }
  if(!shown.length)return null;
  return [Math.max(-gx,X0-m),Math.max(-gy,Y0-m),Math.min(w+gx,X1+m),Math.min(h+gy,Y1+m),cut>0?cut:first,Math.max(last,first)];
}
// Safari keeps a canvas's memory until the canvas is resized. Once the mesh has not been drawn
// for a few seconds (the frame is elsewhere, or the page is hidden) the kept picture is given up and
// the WebGL canvas's buffers with it; the next frame that needs them renders again.
function rest() {
  idle=0;
  const now=performance.now();
  trim(now);
  if(now-used<2500){idle=setTimeout(rest,3000);return;}
  release();
  if(state && state.canvas.width>1)state.canvas.width=state.canvas.height=1;
  if(state && state.bytes>BUDGET)idle=setTimeout(rest,5000);
}
// A region's mesh is uploaded when it first comes into a picture, and all of Manhattan's (a
// frame 20 km across shows them) are 65 MB. Past the budget, a mesh that is not in the kept
// picture and has been in none for 20 seconds is deleted; it is uploaded again if the frame comes
// back to it. What the street and the dive into the walker's hand use (about 4 MB) is under the
// budget and stays, so coming back out of his skin uploads nothing.
function trim(now) {
  if(!state || state.bytes<=BUDGET)return;
  const {gl,chunks}=state;
  for(const [key,mesh] of chunks){
    if((kept && mesh.drawn===drawn) || now-mesh.used<20000)continue;
    for(const part of [mesh.boxes,mesh.loose])if(part){gl.deleteVertexArray(part.vao);gl.deleteBuffer(part.buffer);if(part.index)gl.deleteBuffer(part.index);}
    chunks.delete(key);state.bytes-=mesh.bytes;
  }
}
function release() {
  kept=null;
  if(copy){copy.width=copy.height=0;copy=null;pen=null;}
}
