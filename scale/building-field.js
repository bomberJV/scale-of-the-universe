import { MATERIALS, storeyVertices, solidTones, crownGeometry, crownInks } from './architecture.js';
import { albedoOf, GLASS_DAY, HAZE_M, hexRgb } from './daylight.js';

const wallRows=MATERIALS.length*5, paletteRows=wallRows+crownInks.length;
// The palette's columns: 25 distance tones of the night palette, then the material's daylight
// color (daylight.js), with the share of the wall its windows take in the alpha.
const COLUMNS=26;

// Regional views contain thousands of visible masonry and glass lots. A single
// depth-tested mesh draws their positions, heights and setbacks on the city grid.
// Near lots are left to the detailed painter, while distant walls keep the
// same silhouette and material. The CPU painter takes over after context loss.
const vertexSource = `
attribute vec4 parcel;
uniform vec3 U,V,Z,origin;
uniform vec2 lens, eye;
uniform float near, focal, horizon;
varying lowp vec3 tint;
varying lowp float haze;
varying highp vec3 spot;
varying mediump float storeyPx, wall;
varying lowp vec3 albedo, light, shade;
varying lowp float pane, nearness;
uniform sampler2D palette;
uniform float hazeRange, hazeShare;
uniform vec3 faceLight[5], faceShade[5];
void main() {
  vec3 p=origin + U*parcel.x + V*parcel.y + Z*parcel.z;
  gl_Position=vec4(p.x*lens.x,p.y*-lens.y,p.z-2.*near,p.z);
  float floorPx=3.6*focal/max(near,p.z);
  float tone=(min(24.,floor(floorPx*(24./3.6)+.5))+.5)/25.;
  float material=parcel.w<0. ? -1.-parcel.w : parcel.w;
  // A wall's place for its windows: metres along it, height, and which line it stands on.
  float side=mod(material,5.);
  wall=material<${MATERIALS.length * 5}. && side<3.5 ? 1. : 0.;
  bool alongU=side<.5 || (side>1.5 && side<2.5);
  spot=vec3(alongU ? parcel.x : parcel.y, parcel.z, alongU ? parcel.y : parcel.x);
  storeyPx=floorPx;
  float row=(material+.5)/${paletteRows}.;
  tint=texture2D(palette,vec2(tone*25./${COLUMNS}.,row)).rgb;
  vec4 day=texture2D(palette,vec2(25.5/${COLUMNS}.,row));
  albedo=day.rgb; pane=day.a;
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
// about two-fifths of the palette and the windows carry the light; in twilight the two add. The
// city's own lights: about three windows in ten lit, as the detailed painter's window tiles have
// them (city.js windowLight), so a block keeps its lights when it passes from this mesh to the
// painter. Where a storey is under a few pixels the windows are drawn as their average, so they
// never shimmer. glow fades them in with the zoom and with the twilight (city.js).
const fragmentSource = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying lowp vec3 tint;
varying lowp float haze;
varying vec3 spot;
varying float storeyPx, wall;
varying lowp vec3 albedo, light, shade;
varying lowp float pane, nearness;
uniform float glow, day;
uniform vec3 nightK, hazeColor, glass;
uniform vec2 canyon;
void main() {
  // The lower floors are out of the Sun in the streets' canyons (daylight.js canyonSun).
  vec3 sun=wall>.5 ? mix(shade,light,smoothstep(canyon.x,canyon.x+canyon.y,spot.y)) : light;
  vec3 lit=albedo*sun;
  if(wall>.5) lit=mix(lit,glass*sun,.75*pane*smoothstep(1.2,3.6,storeyPx));
  vec3 color=mix(lit,hazeColor,nearness)+tint*nightK;
  if(glow>0. && wall>.5) {
    vec2 cell=vec2(spot.x/4.,spot.y/3.6), f=fract(cell);
    float r=fract(sin(dot(vec3(floor(cell),floor(spot.z)),vec3(12.9898,78.233,37.719)))*43758.5453);
    float pane=step(.2,f.x)*step(f.x,.8)*step(.18,f.y)*step(f.y,.82);
    // Lit area: 3 cells in 10 lit, a third of a cell glass; seen from afar the lit glass outshines
    // the wall around it, so the average is drawn a little stronger than its area. Toward 5.5 px a
    // storey, where the painter takes the block and brings its own windows up, they ease off.
    float lit=mix(.2,step(.7,r)*pane,smoothstep(2.,4.5,storeyPx))*step(1.,spot.y)*(1.-.5*smoothstep(4.5,5.5,storeyPx));
    vec3 lamp=r>.96 ? vec3(.66,.79,.84) : r>.86 ? vec3(.95,.84,.62) : vec3(.88,.73,.5);
    color=mix(color,lamp,lit*glow);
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
  const program=gl.createProgram();
  gl.attachShader(program,shader(gl.VERTEX_SHADER,vertexSource)); gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragmentSource));
  gl.linkProgram(program); if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error('Building program did not link');
  gl.useProgram(program);
  const pos=gl.getAttribLocation(program,'parcel');gl.enableVertexAttribArray(pos);
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clearColor(0,0,0,0);
  const uniforms=Object.fromEntries(['U','V','Z','origin','near','focal','lens','eye','horizon','glow','day','nightK','hazeColor','glass','faceLight','faceShade','canyon','hazeRange','hazeShare'].map(n=>[n,gl.getUniformLocation(program,n)]));
  gl.uniform1i(gl.getUniformLocation(program,'palette'),0);
  return {canvas,gl,uniforms,pos,texture:gl.createTexture(),revision:-1,chunks:new Map()};
}
function upload(gl,blocks) {
  const faces=[];
  for(const block of blocks)for(const lot of block.plots) {
    function face(points,material) {
      if(points.length===3)points=[...points,points[2]];
      faces.push({points,ink:lot.name ? -1-material : material});
    }
    storeyVertices(lot,(side,...points)=>face(points,lot.style*5+side));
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
  const vertices=new Float32Array(faces.length*4*4),indices=new Uint16Array(faces.length*6);
  for(let i=0;i<faces.length;i++){
    const {points,ink}=faces[i], first=i*4;
    for(let j=0;j<4;j++){
      const offset=(first+j)*4;
      vertices.set(points[j],offset);vertices[offset+3]=ink;
    }
    indices.set([first,first+1,first+2,first,first+2,first+3],i*6);
  }
  const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
  const index=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
  return {buffer,index,count:indices.length};
}

// Each section holds four by four blocks. A section is uploaded once; chunks
// at a shoreline have the same reserved footprints as their near counterparts.
export function drawBuildingField(ctx,w,h,frame,regions,alpha) {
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
  const {canvas,gl,uniforms,pos,texture,chunks}=state;
  const dpr=Math.min(1.5,ctx.canvas.width/w),width=Math.max(1,Math.round(w*dpr)),height=Math.max(1,Math.round(h*dpr));
  if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
  if(state.revision!==themeRevision){ uploadPalette(gl,texture);state.revision=themeRevision; }
  gl.viewport(0,0,width,height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.uniform3fv(uniforms.U,frame.gridU); gl.uniform3fv(uniforms.V,frame.gridV); gl.uniform3fv(uniforms.Z,frame.gridZ); gl.uniform3fv(uniforms.origin,frame.origin);
  gl.uniform2f(uniforms.lens,2*frame.focal/w,2*frame.focal/h); gl.uniform1f(uniforms.near,frame.near);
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
    gl.vertexAttribPointer(pos,4,gl.FLOAT,false,16,0);
    gl.drawElements(gl.TRIANGLES,mesh.count,gl.UNSIGNED_SHORT,0);
  }
  ctx.save();
  try {ctx.globalAlpha=alpha;ctx.drawImage(canvas,0,0,w,h);}
  finally {ctx.restore();}
}
