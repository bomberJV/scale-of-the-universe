// A 2D canvas drawn on the graphics card (#530). A classic script that defines `studioCanvas2D`;
// load it after card.js and before the scripts that use it.
//
// The homepage film's scenes are written for the 2D canvas: paths, strokes, fills, gradients,
// shadows, text and images, thousands of them a frame. On a processor that is slowed down (a
// laptop on power saver) drawing them is what holds the film up. A surface made here stands in
// for a 2D context: the scene draws into it with the same calls, it turns them into a few draws
// on the card, and the finished picture is laid into the real 2D canvas in one step.
//
//   surface(name)            A card surface, or null when the card is off for `name` (studioCard's
//                            switches: ?gpu=off, ?<name>=2d), the browser draws WebGL in software,
//                            or the browser is Safari's engine (below) and ?<name>=gpu doesn't ask.
//   copyStalls               True in Safari's engine (WebKit: Safari, and every browser on iPhone
//                            and iPad). There, laying a WebGL canvas into a 2D canvas waits for the
//                            card to finish and reads its pixels back (found on the Scale page on an
//                            iPhone), which can cost more than the card saves. Until the film is
//                            measured on an iPhone, its surfaces stay in 2D there.
//   surface.begin(ctx, {text, image})
//                            A stand-in for `ctx` (a real 2D context, transform and all), whose
//                            canvas the caller has cleared. `text`
//                            and `image` are told about each fillText and drawImage (film-info).
//   surface.end()            Lays the picture into `ctx` and finishes.
//   still(canvas)            Says a canvas will not change again, so it is put on the card once.
//                            Only for pictures made once: its texture is kept for the visit.
//   full(name)               Whether a preview of a speed compromise taken out on the card is on:
//                            ?full=film, ?full=ribs, and for other files milkyway, haze, starcolor,
//                            galaxies, lanes, core, universe and production; several as
//                            ?full=film,ribs, every one as
//                            ?full=all (as #539's fuller data reads it). Each changes the look
//                            and waits for Brandon's OK before it is the default (#530).
//
// What it draws itself: paths of lines, arcs, ellipses and curves; strokes of any width with
// butt, round or square ends and dashes; fills (convex shapes directly, others with the stencil);
// rectangles; solid colors, and linear and concentric radial gradients; globalAlpha; the
// 'source-over', 'lighter' and 'destination-in' modes; shadows (blurred on the card); one level
// of clip; images; and text (each line of text is drawn once by the browser and kept). Anything
// else (getImageData, patterns, filters, rotated text, a second clip) is drawn by the real context
// with the same state, after what came before it has been laid down, so the picture keeps its
// order. Every color goes through the page's theme as the 2D canvas's colors do.
//
// Strokes: the 2D canvas covers each pixel of one stroke once, however many of its pieces pass
// over it. Here each piece of a line knows the pieces before and after it and only the one
// covering a pixel most draws it, at the most any of them covers, so translucent lines stay even
// at their joins. Where two separate runs of one stroke cross, the crossing is drawn twice.
const studioCanvas2D = (() => {
  'use strict';
  const copyStalls = (() => {
    try {
      const ua = navigator.userAgent;
      const apple = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
      return apple || (/AppleWebKit/.test(ua) && !/Chrome|Chromium|Edg|OPR|Firefox/.test(ua));
    } catch (e) { return false; }
  })();
  const stills = new WeakSet();
  const still = canvas => { if (canvas) stills.add(canvas); return canvas; };
  const tau = Math.PI * 2;
  // Each thing drawn is an instance of seven vec4s (see the vertex shader).
  const STRIDE = 28;

  const vertexSource = `#version 300 es
  precision highp float;
  layout(location=0) in vec4 aA; layout(location=1) in vec4 aB; layout(location=2) in vec4 aC; layout(location=3) in vec4 aD;
  layout(location=4) in vec4 aE; layout(location=5) in vec4 aF; layout(location=6) in vec4 aG;
  uniform vec2 uView; uniform vec2 uShift;
  out vec2 vPos;
  flat out vec4 vA; flat out vec4 vB; flat out vec4 vC; flat out vec4 vD; flat out vec4 vE; flat out vec4 vF; flat out vec4 vG;
  void main(){
    int k=gl_VertexID;
    vec2 q=k==0?vec2(0,0):k==1?vec2(1,0):k==2?vec2(0,1):k==3?vec2(0,1):k==4?vec2(1,0):vec2(1,1);
    int type=int(aA.x+.5);vec2 p;
    if(type==0){
      // A piece of a line, from aB.xy to aB.zw, half as wide as aA.z, with a pixel to spare.
      vec2 a=aB.xy,b=aB.zw,d=b-a;float L=length(d);vec2 t=L>1e-6?d/L:vec2(1,0),n=vec2(-t.y,t.x);
      float e=((int(aA.y+.5)&2048)!=0&&L>1e-6?aA.z*length(vec2(aG.x*d.x+aG.z*d.y,aG.y*d.x+aG.w*d.y))/L:aA.z)+1.5;
      p=mix(a-t*e,b+t*e,q.x)+n*mix(-e,e,q.y);
    }else if(type==1){
      // An ellipse: center aB.xy, axes aC.xy and aC.zw.
      vec2 u=aC.xy,v=aC.zw,m=q*2.0-1.0;float gu=1.0+1.5/max(length(u),.01),gv=1.0+1.5/max(length(v),.01);
      p=aB.xy+u*m.x*gu+v*m.y*gv;
    }else if(type==3){
      p=k==0?aB.xy:k==1?aB.zw:aC.xy;
    }else{
      // A parallelogram (a rectangle, an image or a line of text): corner aB.xy, sides aB.zw and aC.xy.
      vec2 o=aB.xy,u=aB.zw,v=aC.xy;float area=abs(u.x*v.y-u.y*v.x);
      float hu=area/max(length(v),1e-6),hv=area/max(length(u),1e-6);
      float eu=type==2||type==4?1.0/max(hu,1e-6):0.0,ev=type==2||type==4?1.0/max(hv,1e-6):0.0;
      p=o+u*mix(-eu,1.0+eu,q.x)+v*mix(-ev,1.0+ev,q.y);
    }
    p+=uShift;vPos=p;
    vA=aA;vB=aB;vC=aC;vD=aD;vE=aE;vF=aF;vG=aG;
    gl_Position=vec4(p.x/uView.x*2.0-1.0,1.0-p.y/uView.y*2.0,0.0,1.0);
  }`;
  const fragmentSource = `#version 300 es
  precision highp float;
  in vec2 vPos;
  flat in vec4 vA; flat in vec4 vB; flat in vec4 vC; flat in vec4 vD; flat in vec4 vE; flat in vec4 vF; flat in vec4 vG;
  uniform sampler2D uAtlas; uniform sampler2D uImage; uniform sampler2D uRamp;
  uniform vec2 uShift; uniform vec4 uShadow; uniform float uShadowOn; uniform float uUnion;
  out vec4 outColor;
  // How much of a pixel-wide box at distance d from the middle of a band 2h wide is inside it.
  float band(float d,float h){return clamp(min(d+.5,h)-max(d-.5,-h),0.0,1.0);}
  float span(float x,float lo,float hi){return clamp(min(x+.5,hi)-max(x-.5,lo),0.0,1.0);}
  float width(vec2 d){float L=length(d);return L>1e-6?vA.z*length(vec2(vG.x*d.x+vG.z*d.y,vG.y*d.x+vG.w*d.y))/L:vA.z;}
  // A piece of line: cap 0 butt, 1 round, 2 square at each end.
  float piece(vec2 p,vec2 a,vec2 b,float h,int ca,int cb){
    vec2 d=b-a;float L=length(d);vec2 t=L>1e-6?d/L:vec2(1,0),n=vec2(-t.y,t.x),r=p-a;
    float x=dot(r,t),y=dot(r,n);
    if(x<0.0&&ca==1)return band(length(r),h);
    if(x>L&&cb==1)return band(length(p-b),h);
    float lo=ca==1?-1e9:ca==2?-h:0.0,hi=cb==1?1e9:cb==2?L+h:L;
    return band(abs(y),h)*span(x,lo,hi);
  }
  void main(){
    vec2 p=vPos-uShift;
    int type=int(vA.x+.5),flags=int(vA.y+.5);
    float cover=1.0;vec4 color=vD;
    if(type==0){
      // Under a transform that squashes one way, each piece's half width is hu·|M⁻¹d|/|d| for its
      // direction d on screen (aG is M⁻¹); every piece works it out alike for itself and its neighbors.
      bool squashed=(flags&2048)!=0;
      float h=squashed?width(vB.zw-vB.xy):vA.z,hb=squashed?width(vB.xy-vC.xy):h,ha=squashed?width(vC.zw-vB.zw):h;
      int ca=(flags&1)!=0?1:(flags>>2)&3,cb=(flags&2)!=0?1:(flags>>4)&3,cap=(flags>>8)&3;
      float me=piece(p,vB.xy,vB.zw,h,ca,cb);
      if(me<=0.0)discard;
      if(uUnion<.5){
        // The neighbors, with the run's own cap where a neighbor is the run's first or last piece.
        float before=(flags&1)!=0?piece(p,vC.xy,vB.xy,hb,(flags&64)!=0?cap:1,1):0.0;
        float after=(flags&2)!=0?piece(p,vB.zw,vC.zw,ha,1,(flags&128)!=0?cap:1):0.0;
        // The piece covering the pixel most draws it; pieces within a hair of each other leave it
        // to the earlier one. (Each piece works out its neighbors' cover for itself, so the
        // margin keeps rounding from leaving a pixel to neither.)
        if(before>=me-1e-3||after>me+1e-3)discard;
        me=max(me,max(before,after));
      }
      // A run's butt or square ends cut across all of it, so its round inside joins do not reach
      // past them: aE is where the run starts and its direction in, aF the same at its end.
      if((flags&512)!=0)me*=clamp(dot(p-vE.xy,vE.zw)+.5,0.0,1.0);
      if((flags&1024)!=0)me*=clamp(dot(p-vF.xy,vF.zw)+.5,0.0,1.0);
      cover=me;
    }else if(type==1){
      vec2 u=vC.xy,v=vC.zw,r=p-vB.xy;float det=u.x*v.y-u.y*v.x;
      vec2 s=vec2(v.y*r.x-v.x*r.y,-u.y*r.x+u.x*r.y)/det;
      float l=length(s);vec2 g=vec2(length(vec2(dFdx(l),dFdy(l))),0.0);
      cover=clamp(.5-(l-1.0)/max(g.x,1e-6),0.0,1.0);
    }else if(type==2||type==4||type==5){
      vec2 o=vB.xy,u=vB.zw,v=vC.xy,r=p-o;float det=u.x*v.y-u.y*v.x;
      vec2 s=vec2(v.y*r.x-v.x*r.y,-u.y*r.x+u.x*r.y)/det;
      if(type!=5){
        float area=abs(det),hu=area/max(length(v),1e-6),hv=area/max(length(u),1e-6);
        cover=span(s.x*hu,0.0,hu)*span(s.y*hv,0.0,hv);
      }
      if(type==4){
        vec2 uv=mix(vE.xy,vE.zw,clamp(s,0.0,1.0));
        vec4 c=(flags&64)!=0?texture(uAtlas,uv):texture(uImage,uv);
        color=c*vD.a;
      }
    }
    if(vA.w>=0.0&&type!=4){
      // A gradient, worked out where the 2D canvas would: in the drawing's own coordinates.
      vec2 u=vec2(vG.x*p.x+vG.z*p.y+vF.z,vG.y*p.x+vG.w*p.y+vF.w),t;float at;
      if(vF.x<.5){at=(length(u-vE.xy)-vE.z)/max(vE.w-vE.z,1e-6);}
      else{vec2 d=vE.zw-vE.xy;at=dot(u-vE.xy,d)/max(dot(d,d),1e-12);}
      vec4 c=texture(uRamp,vec2(clamp(at,0.0,1.0)*(255.0/256.0)+.5/256.0,(vA.w+.5)/64.0));
      color=vec4(c.rgb*c.a,c.a)*vD.a;
    }
    color*=cover;
    if(uShadowOn>.5)color=uShadow*color.a;
    if(uUnion>.5)color=vec4(cover);
    outColor=color;
  }`;
  const fanVertex = `#version 300 es
  layout(location=0) in vec2 aP;uniform vec2 uView;uniform vec2 uShift;
  void main(){vec2 p=aP+uShift;gl_Position=vec4(p.x/uView.x*2.0-1.0,1.0-p.y/uView.y*2.0,0.0,1.0);}`;
  const fanFragment = `#version 300 es
  precision mediump float;out vec4 o;void main(){o=vec4(0);}`;
  const blurVertex = `#version 300 es
  layout(location=0) in vec2 aP;out vec2 vUv;void main(){vUv=aP*.5+.5;gl_Position=vec4(aP,0.0,1.0);}`;
  const blurFragment = `#version 300 es
  precision highp float;in vec2 vUv;uniform sampler2D uSource;uniform vec2 uStep;uniform float uSigma;uniform vec2 uOffset;uniform vec4 uTint;out vec4 o;
  void main(){
    vec2 at=vUv-uOffset;
    if(uTint.a>=0.0){o=uTint*texture(uSource,at).r;return;}
    if(uSigma<.05){o=texture(uSource,at);return;}
    // Two texels a read: the filtered read between them, at the point that gives each its weight.
    int reach=int(ceil(uSigma*3.0));vec4 sum=vec4(0);float total=0.0,k=-.5/(uSigma*uSigma);
    for(int i=-97;i<=96;i+=2){
      if(i+1<-reach)continue;if(i>reach)break;
      float a=exp(float(i*i)*k),b=exp(float((i+1)*(i+1))*k),w=a+b;
      sum+=texture(uSource,at+uStep*(float(i)+b/w))*w;total+=w;
    }
    o=sum/total;
  }`;

  // Colors, read through a 2D context so the page's theme applies exactly as it does on a canvas.
  const pen = document.createElement('canvas').getContext('2d');
  const colors = new Map();
  function parse(value) {
    if (typeof value !== 'string') return null;
    let c = colors.get(value);
    if (c) return c;
    pen.fillStyle = '#00000000'; pen.fillStyle = value;
    const s = String(pen.fillStyle);
    if (s[0] === '#') c = [parseInt(s.slice(1, 3), 16) / 255, parseInt(s.slice(3, 5), 16) / 255, parseInt(s.slice(5, 7), 16) / 255, 1];
    else { const m = /rgba?\(([^)]*)\)/.exec(s), v = m ? m[1].split(',').map(Number) : [0, 0, 0, 0]; c = [v[0] / 255, v[1] / 255, v[2] / 255, v.length > 3 ? v[3] : 1]; }
    if (colors.size > 4000) colors.clear();
    colors.set(value, c);
    return c;
  }
  const measurer = document.createElement('canvas').getContext('2d');

  class Gradient {
    constructor(kind, args) { this.kind = kind; this.args = args; this.stops = []; this.key = null; }
    addColorStop(offset, color) {
      if (!(offset >= 0 && offset <= 1)) throw new DOMException('offset out of range', 'IndexSizeError');
      const c = parse(color); if (!c) throw new SyntaxError('bad color');
      this.stops.push([offset, c, color]); this.key = null;
    }
    signature() {
      if (this.key === null) this.key = this.stops.map(([o, c]) => o + ':' + c.join(',')).join('|');
      return this.key;
    }
  }
  if (typeof pageTheme !== 'undefined' && pageTheme.onChange) pageTheme.onChange(() => colors.clear());

  const identity = [1, 0, 0, 1, 0, 0];
  const fresh = () => ({m: identity.slice(), alpha: 1, mode: 'source-over', fill: '#000', stroke: '#000', width: 1, cap: 'butt', join: 'miter',
    miter: 10, dash: [], dashOffset: 0, font: '10px sans-serif', align: 'start', baseline: 'alphabetic', direction: 'inherit', blur: 0, shadow: 'rgba(0, 0, 0, 0)',
    sx: 0, sy: 0, smooth: true, quality: 'low', filter: 'none', clip: null});

  // A card surface that comes back after the browser loses its context: switching power plans
  // or graphics cards on a laptop can take WebGL away. While it is lost `ok` is false (callers
  // draw in 2D); when the browser gives the card back (webglcontextrestored, or a try three
  // seconds after the loss) the surface is made again from nothing, on a new canvas, with its
  // programs, buffers, atlas and still pictures put on the card afresh.
  function surface(name) {
    if (typeof studioCard === 'undefined' || !studioCard.wanted(name)) return null;
    if (copyStalls && !studioCard.forced(name)) return null;
    let inner = build(name, lost, restored), retry = 0, losses = 0;
    if (!inner) return null;
    function lost() { losses++; clearTimeout(retry); retry = setTimeout(restored, 3000); }
    function restored() {
      clearTimeout(retry);
      if (inner && inner.ok) return;
      const next = build(name, lost, restored);
      if (next) inner = next;
    }
    return {
      get api() { return inner.api; },
      get ok() { return inner.ok; },
      get stats() { return inner.stats; },
      get losses() { return losses; },
      begin(ctx, h) { return inner.begin(ctx, h); },
      end() { inner.end(); },
    };
  }
  function build(name, onLost, onRestored) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    let gl = null;
    try { gl = studioCard.context(canvas, {name, options: {antialias: true, stencil: true, premultipliedAlpha: true, alpha: true}, lost: () => { failed = true; onLost(); }, restored: onRestored}); } catch (e) { gl = null; }
    if (!gl) return null;
    let failed = false;
    const shader = (type, source) => { const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); return s; };
    const program = (v, f) => { const p = gl.createProgram(); gl.attachShader(p, shader(gl.VERTEX_SHADER, v)); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); return p; };
    let main, fan, blur;
    try { main = program(vertexSource, fragmentSource); fan = program(fanVertex, fanFragment); blur = program(blurVertex, blurFragment); }
    catch (e) { console.warn('studioCanvas2D:', e.message); return null; }
    const where = (p, names) => Object.fromEntries(names.map(n => [n, gl.getUniformLocation(p, n)]));
    const U = where(main, ['uView', 'uShift', 'uAtlas', 'uImage', 'uRamp', 'uShadow', 'uShadowOn', 'uUnion']);
    const F = where(fan, ['uView', 'uShift']), B = where(blur, ['uSource', 'uStep', 'uSigma', 'uOffset', 'uTint']);
    gl.useProgram(main); gl.uniform1i(U.uAtlas, 0); gl.uniform1i(U.uImage, 1); gl.uniform1i(U.uRamp, 2);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);

    // Instances, and the vertices of fills drawn with the stencil.
    let data = new Float32Array(STRIDE * 4096), count = 0;
    let fanData = new Float32Array(2 * 8192), fanCount = 0;
    const instanceBuffer = gl.createBuffer(), fanBuffer = gl.createBuffer(), quadBuffer = gl.createBuffer();
    const vao = gl.createVertexArray(), fanVao = gl.createVertexArray(), quadVao = gl.createVertexArray();
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer);
    for (let i = 0; i < 7; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); }
    const point = from => { gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer); for (let i = 0; i < 7; i++) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, STRIDE * 4, (from * STRIDE + i * 4) * 4); };
    gl.bindVertexArray(fanVao); gl.bindBuffer(gl.ARRAY_BUFFER, fanBuffer); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
    gl.bindVertexArray(quadVao); gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
    gl.bindVertexArray(null);

    function grow(n) {
      if ((count + n) * STRIDE <= data.length) return;
      const next = new Float32Array(Math.max(data.length * 2, (count + n) * STRIDE)); next.set(data); data = next;
    }
    function growFan(n) {
      if ((fanCount + n) * 2 <= fanData.length) return;
      const next = new Float32Array(Math.max(fanData.length * 2, (fanCount + n) * 2)); next.set(fanData); fanData = next;
    }

    // Gradient ramps: one row of 256 colors each, kept by their stops.
    const RAMP_ROWS = 64, ramps = new Map(), rampPixels = new Uint8Array(256 * 4);
    let rampNext = 0;
    const rampTexture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, rampTexture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, RAMP_ROWS, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const rampUsed = new Set();
    function rampRow(gradient) {
      const key = gradient.signature();
      let row = ramps.get(key);
      if (row !== undefined) { rampUsed.add(row); return row; }
      // A row still wanted by this frame is not reused; if every row is, the frame is laid down first.
      if (rampUsed.size >= RAMP_ROWS) { execute(); rampUsed.clear(); }
      do { row = rampNext; rampNext = (rampNext + 1) % RAMP_ROWS; } while (rampUsed.has(row));
      for (const [k, r] of ramps) if (r === row) { ramps.delete(k); break; }
      const stops = gradient.stops.slice().sort((a, b) => a[0] - b[0]);
      for (let i = 0; i < 256; i++) {
        const t = i / 255;
        let c;
        if (!stops.length) c = [0, 0, 0, 0];
        else if (t <= stops[0][0]) c = stops[0][1];
        else if (t >= stops[stops.length - 1][0]) c = stops[stops.length - 1][1];
        else {
          let j = 1; while (stops[j][0] < t) j++;
          const [o0, c0] = stops[j - 1], [o1, c1] = stops[j], f = o1 > o0 ? (t - o0) / (o1 - o0) : 1;
          c = c0.map((v, k) => v + (c1[k] - v) * f);
        }
        for (let k = 0; k < 4; k++) rampPixels[i * 4 + k] = Math.round(c[k] * 255);
      }
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, rampTexture);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, row, 256, 1, gl.RGBA, gl.UNSIGNED_BYTE, rampPixels);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      ramps.set(key, row); rampUsed.add(row);
      return row;
    }

    // The atlas: lines of text and small still images, packed in shelves.
    const ATLAS = 2048, atlasTexture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, atlasTexture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, ATLAS, ATLAS, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    let shelves = [], atlasEntries = new Map(), atlasStills = new WeakMap(), atlasGeneration = 0;
    function clearAtlas() { shelves = []; atlasEntries = new Map(); atlasStills = new WeakMap(); atlasGeneration++; }
    if (typeof pageTheme !== 'undefined' && pageTheme.onChange) pageTheme.onChange(clearAtlas);
    function place(w, h) {
      w += 2; h += 2;
      if (w > ATLAS || h > ATLAS) return null;
      for (const s of shelves) if (h <= s.h && s.x + w <= ATLAS) { const at = [s.x + 1, s.y + 1]; s.x += w; return at; }
      const y = shelves.length ? shelves[shelves.length - 1].y + shelves[shelves.length - 1].h : 0;
      if (y + h > ATLAS) return null;
      shelves.push({y, h, x: w}); return [1, y + 1];
    }
    function toAtlas(source, w, h) {
      let at = place(w, h);
      if (!at) { execute(); clearAtlas(); at = place(w, h); if (!at) return null; }
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, atlasTexture);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, at[0], at[1], gl.RGBA, gl.UNSIGNED_BYTE, source);
      return {u0: at[0] / ATLAS, v0: at[1] / ATLAS, u1: (at[0] + w) / ATLAS, v1: (at[1] + h) / ATLAS, w, h};
    }

    // Images that are not in the atlas: a still one keeps its texture; any other is put on the
    // card again each time it is drawn, into a texture of a pool reused frame to frame.
    const stillTextures = new WeakMap(), pool = [];
    let poolUsed = 0;
    function makeTexture() {
      const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    }
    function upload(t, source) {
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    }

    // Shadows are drawn into a layer, blurred across, then down, and laid in.
    const layers = [null, null, null, null];
    function layer(i, W, H) {
      let L = layers[i];
      if (!L) { L = layers[i] = {tex: gl.createTexture(), fb: gl.createFramebuffer(), w: 0, h: 0}; }
      if (L.w !== W || L.h !== H) {
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, L.tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.bindFramebuffer(gl.FRAMEBUFFER, L.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, L.tex, 0);
        L.w = W; L.h = H;
      }
      return L;
    }

    // The frame is recorded as a list of steps and carried out on the card when it is laid down.
    let steps = [], open = null;
    const step = s => { steps.push(s); open = null; };
    function batch(blend, image, smooth) {
      if (!open || open.first + open.count !== count || open.blend !== blend || open.image !== image || open.smooth !== smooth || open.clip !== clipOn) {
        open = {kind: 'draw', first: count, count: 0, blend, image, smooth, clip: clipOn}; steps.push(open);
      }
      return open;
    }
    let clipOn = false, clipPath = null;

    let W = 1, H = 1;
    function blendFor(mode) {
      if (mode === 'lighter') gl.blendFunc(gl.ONE, gl.ONE);
      else if (mode === 'destination-in') gl.blendFunc(gl.ZERO, gl.SRC_ALPHA);
      else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }
    function stencilFor(clip) {
      if (clip) { gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0x80, 0x80); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP); gl.stencilMask(0); }
      else gl.disable(gl.STENCIL_TEST);
    }
    function drawRange(s, shadow, union = false) {
      gl.useProgram(main); gl.bindVertexArray(vao); point(s.first);
      // A layer being drawn into must not stay bound for reading (a feedback loop draws nothing).
      if (!s.image) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); }
      gl.uniform2f(U.uView, W, H);
      if (s.image) {
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, s.image);
        const filter = s.smooth ? gl.LINEAR : gl.NEAREST;
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      }
      if (shadow) { gl.uniform1f(U.uShadowOn, 1); gl.uniform4fv(U.uShadow, shadow); } else gl.uniform1f(U.uShadowOn, 0);
      gl.uniform1f(U.uUnion, union ? 1 : 0);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, s.count);
    }
    // What the last frame asked of the card, for ?perf and tests: steps by kind, and instances.
    let tally = {}, frameTally = {};
    function execute() {
      if (!steps.length) return;
      for (const st of steps) tally[st.kind] = (tally[st.kind] || 0) + 1;
      tally.instances = (tally.instances || 0) + count;
      gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, count * STRIDE), gl.STREAM_DRAW);
      if (fanCount) { gl.bindBuffer(gl.ARRAY_BUFFER, fanBuffer); gl.bufferData(gl.ARRAY_BUFFER, fanData.subarray(0, fanCount * 2), gl.STREAM_DRAW); }
      gl.enable(gl.BLEND);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, atlasTexture);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, rampTexture);
      gl.useProgram(main); gl.uniform2f(U.uShift, 0, 0);
      for (const s of steps) {
        if (s.kind === 'draw') {
          if (!s.count) continue;
          blendFor(s.blend); stencilFor(s.clip); drawRange(s);
        } else if (s.kind === 'shadow') {
          // The shape's alpha in the shadow's color, into a layer; blurred across, then down
          // while it is laid into the frame, moved by the shadow's offset.
          // A wide blur is worked out at half the resolution after the first pass (a quarter of
          // the pixels), which a blur that soft cannot show; the shape itself is drawn sharp.
          const f = s.sigma >= 3 ? 2 : 1, sw = Math.ceil(W / f), sh = Math.ceil(H / f);
          const A = layer(0, W, H), Bl = layer(f === 2 ? 3 : 1, sw, sh), [x0, y0, x1, y1] = s.box;
          gl.disable(gl.STENCIL_TEST);
          gl.bindFramebuffer(gl.FRAMEBUFFER, A.fb); gl.viewport(0, 0, W, H);
          gl.enable(gl.SCISSOR_TEST); gl.scissor(x0, H - y1, x1 - x0, y1 - y0);
          gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
          blendFor('source-over'); drawRange(s, s.color);
          gl.useProgram(blur); gl.bindVertexArray(quadVao); gl.uniform1i(B.uSource, 1); gl.uniform1f(B.uSigma, s.sigma); gl.uniform4f(B.uTint, 0, 0, 0, -1);
          gl.bindFramebuffer(gl.FRAMEBUFFER, Bl.fb); gl.viewport(0, 0, sw, sh);
          const hx0 = Math.floor(x0 / f), hy0 = Math.floor((H - y1) / f);
          gl.scissor(hx0, hy0, Math.ceil(x1 / f) - hx0 + 1, Math.ceil((H - y0) / f) - hy0 + 1); gl.clear(gl.COLOR_BUFFER_BIT);
          gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, A.tex);
          gl.uniform2f(B.uStep, 1 / W, 0); gl.uniform2f(B.uOffset, 0, 0); gl.disable(gl.BLEND); gl.drawArrays(gl.TRIANGLES, 0, 6); gl.enable(gl.BLEND);
          gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H);
          const ox = Math.round(s.offset[0]), oy = Math.round(s.offset[1]);
          gl.scissor(x0 + ox, H - y1 - oy, x1 - x0, y1 - y0);
          gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, Bl.tex);
          gl.uniform1f(B.uSigma, s.sigma / f); gl.uniform2f(B.uStep, 0, 1 / sh); gl.uniform2f(B.uOffset, ox / W, -oy / H);
          stencilFor(s.clip); blendFor(s.blend); gl.drawArrays(gl.TRIANGLES, 0, 6);
          gl.disable(gl.SCISSOR_TEST);
          gl.useProgram(main);
        } else if (s.kind === 'union') {
          // A stroke of several runs in a see-through color: the most any run covers each pixel,
          // gathered in a layer, then laid in once in the stroke's color, as the 2D canvas does.
          const A = layer(0, W, H), [x0, y0, x1, y1] = s.box;
          gl.disable(gl.STENCIL_TEST);
          gl.bindFramebuffer(gl.FRAMEBUFFER, A.fb); gl.viewport(0, 0, W, H);
          gl.enable(gl.SCISSOR_TEST); gl.scissor(x0, H - y1, x1 - x0, y1 - y0);
          gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
          gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE);
          drawRange(s, null, true);
          gl.blendEquation(gl.FUNC_ADD);
          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
          gl.useProgram(blur); gl.bindVertexArray(quadVao); gl.uniform1i(B.uSource, 1); gl.uniform2f(B.uOffset, 0, 0); gl.uniform4fv(B.uTint, s.color);
          gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, A.tex);
          stencilFor(s.clip); blendFor(s.blend); gl.drawArrays(gl.TRIANGLES, 0, 6);
          gl.disable(gl.SCISSOR_TEST); gl.uniform4f(B.uTint, 0, 0, 0, -1);
          gl.useProgram(main);
        } else if (s.kind === 'fill') {
          // A shape that is not convex: its triangles counted in the stencil (nonzero or
          // even-odd), then a rectangle over it drawn where the count says inside.
          gl.useProgram(fan); gl.bindVertexArray(fanVao); gl.uniform2f(F.uView, W, H); gl.uniform2f(F.uShift, 0, 0);
          gl.enable(gl.STENCIL_TEST); gl.colorMask(false, false, false, false); gl.stencilMask(0x7f);
          if (s.clip) gl.stencilFunc(gl.EQUAL, 0x80, 0x80); else gl.stencilFunc(gl.ALWAYS, 0, 0);
          if (s.evenodd) gl.stencilOp(gl.KEEP, gl.KEEP, gl.INVERT);
          else { gl.stencilOpSeparate(gl.FRONT, gl.KEEP, gl.KEEP, gl.INCR_WRAP); gl.stencilOpSeparate(gl.BACK, gl.KEEP, gl.KEEP, gl.DECR_WRAP); }
          for (const [first, n] of s.fans) gl.drawArrays(gl.TRIANGLE_FAN, first, n);
          gl.colorMask(true, true, true, true);
          if (s.clip) gl.stencilFunc(gl.LESS, 0x80, 0xff); else gl.stencilFunc(gl.NOTEQUAL, 0, 0x7f);
          gl.stencilOp(gl.ZERO, gl.ZERO, gl.ZERO);
          blendFor(s.blend); drawRange(s.cover);
          gl.stencilMask(0xff); gl.disable(gl.STENCIL_TEST);
        } else if (s.kind === 'clip') {
          gl.useProgram(fan); gl.bindVertexArray(fanVao); gl.uniform2f(F.uView, W, H); gl.uniform2f(F.uShift, 0, 0);
          gl.enable(gl.STENCIL_TEST); gl.colorMask(false, false, false, false);
          gl.stencilMask(0xff); gl.clearStencil(0); gl.clear(gl.STENCIL_BUFFER_BIT);
          gl.stencilMask(0x7f); gl.stencilFunc(gl.ALWAYS, 0, 0);
          if (s.evenodd) gl.stencilOp(gl.KEEP, gl.KEEP, gl.INVERT);
          else { gl.stencilOpSeparate(gl.FRONT, gl.KEEP, gl.KEEP, gl.INCR_WRAP); gl.stencilOpSeparate(gl.BACK, gl.KEEP, gl.KEEP, gl.DECR_WRAP); }
          for (const [first, n] of s.fans) gl.drawArrays(gl.TRIANGLE_FAN, first, n);
          // Inside the clip (a count that is not nothing): the top bit, and the count cleared,
          // over a rectangle the size of the frame.
          gl.stencilMask(0xff); gl.stencilFunc(gl.NOTEQUAL, 0x80, 0x7f); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
          gl.drawArrays(gl.TRIANGLE_FAN, s.whole, 4);
          gl.colorMask(true, true, true, true); gl.disable(gl.STENCIL_TEST);
        } else if (s.kind === 'unclip') {
          gl.stencilMask(0xff); gl.clearStencil(0); gl.clear(gl.STENCIL_BUFFER_BIT);
        }
      }
      gl.bindVertexArray(null);
      steps = []; open = null; count = 0; fanCount = 0; poolUsed = 0; rampUsed.clear();
    }

    let real = null, hooks = {}, state = fresh(), stack = [], path = [], sub = null, drawn = false, direct = 0, realDepth = 0;

    // Lays what is on the card into the real context, and clears the card.
    function compose() {
      if (!drawn && !steps.length) return;
      execute();
      if (drawn) {
        real.save(); real.setTransform(1, 0, 0, 1, 0, 0); real.globalAlpha = 1; real.globalCompositeOperation = 'source-over';
        real.shadowBlur = 0; real.shadowColor = 'rgba(0,0,0,0)'; real.filter = 'none'; real.imageSmoothingEnabled = false;
        real.drawImage(canvas, 0, 0); real.restore();
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.clearColor(0, 0, 0, 0); gl.colorMask(true, true, true, true); gl.stencilMask(0xff); gl.clearStencil(0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
      drawn = false; clipOn = false;
    }
    // The real context, in this state, for something drawn there.
    function replay(r, p) {
      r.beginPath();
      for (const sp of p) { const q = sp.points; if (!q.length) continue; r.moveTo(q[0], q[1]); for (let i = 2; i < q.length; i += 2) r.lineTo(q[i], q[i + 1]); if (sp.closed) r.closePath(); }
    }
    function sync(withPath) {
      const clipped = clipOn;
      compose(); touched = true;
      while (realDepth < stack.length) { real.save(); realDepth++; }
      const s = state, r = real, m = s.m;
      if (clipped) {
        // A clip held on the card goes over to the real context, and the rest of it is drawn there.
        r.setTransform(1, 0, 0, 1, 0, 0); replay(r, clipPath.path); r.clip(clipPath.rule);
        state.clip = 'direct'; direct++;
      }
      r.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]);
      r.globalAlpha = s.alpha; r.globalCompositeOperation = s.mode;
      r.fillStyle = s.fill instanceof Gradient ? realGradient(s.fill) : s.fill;
      r.strokeStyle = s.stroke instanceof Gradient ? realGradient(s.stroke) : s.stroke;
      r.lineWidth = s.width; r.lineCap = s.cap; r.lineJoin = s.join; r.miterLimit = s.miter; r.setLineDash(s.dash); r.lineDashOffset = s.dashOffset;
      r.font = s.font; r.textAlign = s.align; r.textBaseline = s.baseline; r.shadowBlur = s.blur; r.shadowColor = s.shadow; r.shadowOffsetX = s.sx; r.shadowOffsetY = s.sy;
      r.imageSmoothingEnabled = s.smooth; r.filter = s.filter;
      if (withPath) {
        r.setTransform(1, 0, 0, 1, 0, 0); replay(r, path);
        r.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]);
      }
      return r;
    }
    function realGradient(g) {
      const a = g.args, r = g.kind === 'linear' ? real.createLinearGradient(...a) : real.createRadialGradient(...a);
      for (const [o, , text] of g.stops) r.addColorStop(o, text);
      return r;
    }

    const X = (m, x, y) => m[0] * x + m[2] * y + m[4], Y = (m, x, y) => m[1] * x + m[3] * y + m[5];
    const scaleOf = m => Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));
    // The path, in device pixels: subpaths of flat points.
    function startSub(x, y) { sub = {points: [x, y], closed: false, circle: null}; path.push(sub); }
    function addPoint(x, y) {
      if (!sub) { startSub(x, y); return; }
      const q = sub.points, n = q.length;
      if (n >= 2 && Math.abs(q[n - 2] - x) < 1e-7 && Math.abs(q[n - 1] - y) < 1e-7) return;
      q.push(x, y); sub.circle = null;
    }
    function arcPoints(cx, cy, rx, ry, rotation, start, end, ccw) {
      let sweep = end - start;
      if (!ccw) { if (sweep >= tau) sweep = tau; else { sweep %= tau; if (sweep < 0) sweep += tau; } }
      else { if (sweep <= -tau) sweep = -tau; else { sweep %= tau; if (sweep > 0) sweep -= tau; } }
      const m = state.m, s = scaleOf(m) * Math.max(Math.abs(rx), Math.abs(ry));
      const step = s > .5 ? 2 * Math.acos(Math.max(-1, 1 - .2 / s)) : tau / 4;
      const n = Math.max(1, Math.min(512, Math.ceil(Math.abs(sweep) / step)));
      const cr = Math.cos(rotation), sr = Math.sin(rotation);
      const begin = !sub || sub.points.length === 0;
      let first = null;
      for (let i = 0; i <= n; i++) {
        const a = start + sweep * i / n, ex = rx * Math.cos(a), ey = ry * Math.sin(a);
        const ux = cx + ex * cr - ey * sr, uy = cy + ex * sr + ey * cr;
        const x = X(m, ux, uy), y = Y(m, ux, uy);
        if (i === 0) {
          first = [x, y];
          if (!sub) startSub(x, y);
          else {
            const q = sub.points, l = q.length;
            const lone = l === 2 && Math.abs(q[0] - x) < 1e-3 && Math.abs(q[1] - y) < 1e-3;
            addPoint(x, y);
            if (lone) sub.points.length = 2;
            sub.lone = lone;
          }
        } else addPoint(x, y);
      }
      // A whole circle or ellipse alone in its subpath is filled as one exact shape.
      if (Math.abs(sweep) >= tau - 1e-9 && (begin || sub.lone)) {
        const c = [X(m, cx, cy), Y(m, cx, cy)];
        const u = [(m[0] * cr + m[2] * sr) * rx, (m[1] * cr + m[3] * sr) * rx], v = [(-m[0] * sr + m[2] * cr) * ry, (-m[1] * sr + m[3] * cr) * ry];
        sub.circle = [c[0], c[1], u[0], u[1], v[0], v[1]];
      }
      sub.lone = false;
      return first;
    }
    function bezier(points, x, y) {
      // Flattened by its length, in device pixels.
      const m = state.m, q = sub ? sub.points : null;
      if (!q) { startSub(X(m, points[0], points[1]), Y(m, points[0], points[1])); }
      const P = [[sub.points[sub.points.length - 2], sub.points[sub.points.length - 1]]];
      for (let i = 0; i < points.length; i += 2) P.push([X(m, points[i], points[i + 1]), Y(m, points[i], points[i + 1])]);
      let length = 0; for (let i = 1; i < P.length; i++) length += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
      const n = Math.max(1, Math.min(256, Math.ceil(Math.sqrt(length) * 1.6)));
      for (let i = 1; i <= n; i++) {
        const t = i / n, u = 1 - t;
        let px, py;
        if (P.length === 3) { px = u * u * P[0][0] + 2 * u * t * P[1][0] + t * t * P[2][0]; py = u * u * P[0][1] + 2 * u * t * P[1][1] + t * t * P[2][1]; }
        else { px = u * u * u * P[0][0] + 3 * u * u * t * P[1][0] + 3 * u * t * t * P[2][0] + t * t * t * P[3][0]; py = u * u * u * P[0][1] + 3 * u * u * t * P[1][1] + 3 * u * t * t * P[2][1] + t * t * t * P[3][1]; }
        addPoint(px, py);
      }
    }

    // One instance.
    function put(type, flags, half, paint, b0, b1, b2, b3, c0, c1, c2, c3, color, e, f, g) {
      grow(1);
      const o = count * STRIDE, d = data;
      d[o] = type; d[o + 1] = flags; d[o + 2] = half; d[o + 3] = paint;
      d[o + 4] = b0; d[o + 5] = b1; d[o + 6] = b2; d[o + 7] = b3; d[o + 8] = c0; d[o + 9] = c1; d[o + 10] = c2; d[o + 11] = c3;
      d[o + 12] = color[0]; d[o + 13] = color[1]; d[o + 14] = color[2]; d[o + 15] = color[3];
      if (e) { d[o + 16] = e[0]; d[o + 17] = e[1]; d[o + 18] = e[2]; d[o + 19] = e[3]; } else d[o + 16] = d[o + 17] = d[o + 18] = d[o + 19] = 0;
      if (f) { d[o + 20] = f[0]; d[o + 21] = f[1]; d[o + 22] = f[2]; d[o + 23] = f[3]; } else d[o + 20] = d[o + 21] = d[o + 22] = d[o + 23] = 0;
      if (g) { d[o + 24] = g[0]; d[o + 25] = g[1]; d[o + 26] = g[2]; d[o + 27] = g[3]; } else d[o + 24] = d[o + 25] = d[o + 26] = d[o + 27] = 0;
      count++;
    }
    // The paint of a fill or stroke: [premultiplied color, ramp row or -1, gradient params], or
    // null when the real context has to draw it.
    const scratch = [0, 0, 0, 0];
    function paintOf(style) {
      if (typeof style === 'string') {
        const c = parse(style); if (!c) return null;
        const a = c[3] * state.alpha;
        scratch[0] = c[0] * a; scratch[1] = c[1] * a; scratch[2] = c[2] * a; scratch[3] = a;
        return {color: scratch, row: -1, e: null, f: null, g: null, alpha: a};
      }
      if (style instanceof Gradient) {
        const a = style.args;
        let e;
        if (style.kind === 'radial') {
          if (Math.abs(a[0] - a[3]) > 1e-6 || Math.abs(a[1] - a[4]) > 1e-6 || a[5] < a[2]) return null;
          e = [a[0], a[1], a[2], a[5]];
        } else e = [a[0], a[1], a[2], a[3]];
        // The device-to-drawing transform, for the gradient's parameter.
        const m = state.m, det = m[0] * m[3] - m[1] * m[2];
        if (Math.abs(det) < 1e-12) return null;
        const ia = m[3] / det, ib = -m[1] / det, ic = -m[2] / det, id = m[0] / det, ie = -(ia * m[4] + ic * m[5]), iff = -(ib * m[4] + id * m[5]);
        scratch[0] = scratch[1] = scratch[2] = scratch[3] = state.alpha;
        return {color: scratch, row: rampRow(style), e, f: [style.kind === 'radial' ? 0 : 1, 0, ie, iff], g: [ia, ib, ic, id], alpha: state.alpha};
      }
      return null;
    }
    function shadowing() {
      if (state.blur <= 0 && state.sx === 0 && state.sy === 0) return null;
      const c = parse(state.shadow); if (!c || c[3] <= 0) return null;
      return [c[0] * c[3], c[1] * c[3], c[2] * c[3], c[3]];
    }
    // Draws instances first..count with the state's shadow, then plainly.
    function withShadow(first, box, image = null, smooth = true) {
      const shadow = shadowing();
      if (!shadow) return;
      const sigma = state.blur / 2, reach = Math.ceil(sigma * 3) + 2;
      const x0 = Math.max(0, Math.floor(box[0] - reach)), y0 = Math.max(0, Math.floor(box[1] - reach)), x1 = Math.min(W, Math.ceil(box[2] + reach)), y1 = Math.min(H, Math.ceil(box[3] + reach));
      if (x1 <= x0 || y1 <= y0) return;
      // The shadow goes before the shape: its step is put in front of the shape's.
      const n = count - first;
      const s = {kind: 'shadow', first, count: n, color: shadow, sigma, offset: [state.sx, state.sy], box: [x0, y0, x1, y1], blend: state.mode, image, smooth, clip: clipOn};
      const at = steps.lastIndexOf(open);
      if (open && open.first + open.count === count && at >= 0) {
        // Split the open batch: what came before, the shadow, then this shape.
        const before = open.count - n;
        const shape = {...open, first, count: n};
        open.count = before;
        steps.splice(at + 1, 0, s, shape);
        open = shape;
      } else steps.push(s);
    }
    // 'lighter' and 'destination-in' are drawn on the card only while the real canvas holds
    // nothing but what the card will lay over it (it is clear when begin() is called, as every
    // caller makes it): the card's layer goes onto the canvas with 'source-over', so once
    // anything has been drawn there directly they must be drawn there too (review on #577).
    let touched = false;
    const unsupportedMode = mode => mode !== 'source-over' && (touched || (mode !== 'lighter' && mode !== 'destination-in'));

    function strokePath() {
      const s = state, paint = paintOf(s.stroke);
      if (!paint || unsupportedMode(s.mode) || s.filter !== 'none' || s.width <= 0) { sync(true).stroke(); return; }
      if (paint.alpha <= 0 && !shadowing()) return;
      const half = s.width * scaleOf(s.m) / 2, m = s.m;
      // Under a transform that squashes one way (a tilted disc), a band's width on screen depends
      // on its direction: hw·|det M| / |M t| for a band along the drawing's unit direction t.
      const conformal = Math.abs(m[0] - m[3]) < 1e-9 * (Math.abs(m[0]) + 1) && Math.abs(m[1] + m[2]) < 1e-9 * (Math.abs(m[1]) + 1);
      const det = m[0] * m[3] - m[1] * m[2], hu = s.width / 2 * Math.abs(det);
      const ia = m[3] / det, ib = -m[1] / det, ic = -m[2] / det, id = m[0] / det;
      const caps = {butt: 0, round: 1, square: 2}[s.cap] ?? 0;
      const first = count;
      let box = [Infinity, Infinity, -Infinity, -Infinity];
      const runs = s.dash.length ? dashed() : path.map(p => ({points: p.points, closed: p.closed}));
      let widest = half;
      const union = paint.row < 0 && paint.alpha < .999 && !shadowing() && runs.filter(r => r.points.length >= 4).length > 1;
      const color = paint.color.slice();
      if (!union) batch(s.mode, null, true);
      const sq = [ia, ib, ic, id];
      for (const run of runs) {
        const q = thin(run.points, box), n = q.length / 2;
        if (n < 2) continue;
        const closed = run.closed && n > 2;
        const pieces = closed ? n : n - 1;
        // Under a squashing transform, in a solid color, each piece works out its own width (the
        // shader's width()); otherwise all have the same.
        const squashed = !conformal && paint.row < 0, h = squashed ? hu : half;
        if (squashed) widest = Math.max(widest, hu * Math.hypot(ia, ib, ic, id));
        // Butt and square ends, for a run in a solid color: where it starts and ends, and the way in.
        // Only the pieces within reach of an end take its cut: a run that curves back on itself
        // must not be cut where it passes behind its own end.
        let ends = null, startReach = 0, endFrom = Infinity;
        if (!closed && caps !== 1 && paint.row < 0 && n > 2) {
          const unit = (x, y) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
          const [sx, sy] = unit(q[2] - q[0], q[3] - q[1]), [ex, ey] = unit(q[(n - 2) * 2] - q[(n - 1) * 2], q[(n - 2) * 2 + 1] - q[(n - 1) * 2 + 1]);
          const reach = squashed ? hu * Math.hypot(ia, ib, ic, id) : half, out = caps === 2 ? reach : 0;
          ends = [[q[0] - sx * out, q[1] - sy * out, sx, sy], [q[(n - 1) * 2] - ex * out, q[(n - 1) * 2 + 1] - ey * out, ex, ey]];
          let total = 0; for (let i = 1; i < n; i++) { const lx = q[i * 2] - q[i * 2 - 2], ly = q[i * 2 + 1] - q[i * 2 - 1]; total += Math.sqrt(lx * lx + ly * ly); }
          startReach = 2 * reach + 2; endFrom = total - 2 * reach - 2;
        }
        let along = 0;
        for (let i = 0; i < pieces; i++) {
          const a = i, b = (i + 1) % n;
          const hasPrev = closed || i > 0, hasNext = closed || i < pieces - 1;
          const p = hasPrev ? (a - 1 + n) % n : a, nx = hasNext ? (b + 1) % n : b;
          const flags = (hasPrev ? 1 : 0) | (hasNext ? 2 : 0) | (hasPrev ? 0 : caps << 2) | (hasNext ? 0 : caps << 4) |
            (!closed && i === 1 ? 64 : 0) | (!closed && i === pieces - 2 ? 128 : 0) | caps << 8;
          let cut = 0;
          if (ends) {
            const lx = q[b * 2] - q[a * 2], ly = q[b * 2 + 1] - q[a * 2 + 1], length = Math.sqrt(lx * lx + ly * ly);
            cut = (along < startReach ? 512 : 0) | (along + length > endFrom ? 1024 : 0); along += length;
          }
          put(0, flags | cut | (squashed ? 2048 : 0), h, paint.row, q[a * 2], q[a * 2 + 1], q[b * 2], q[b * 2 + 1], q[p * 2], q[p * 2 + 1], q[nx * 2], q[nx * 2 + 1], paint.color, ends ? ends[0] : paint.e, ends ? ends[1] : paint.f, squashed ? sq : paint.g);
        }
      }
      drawn = true;
      if (count === first) return;
      const area = [box[0] - widest - 2, box[1] - widest - 2, box[2] + widest + 2, box[3] + widest + 2];
      if (union) {
        const x0 = Math.max(0, Math.floor(area[0])), y0 = Math.max(0, Math.floor(area[1])), x1 = Math.min(W, Math.ceil(area[2])), y1 = Math.min(H, Math.ceil(area[3]));
        if (x1 > x0 && y1 > y0) step({kind: 'union', first, count: count - first, color, blend: s.mode, clip: clipOn, box: [x0, y0, x1, y1]});
        return;
      }
      open.count += count - first;
      withShadow(first, area);
    }
    // A run without its points closer than a fifth of a pixel to the one before: a piece of line
    // knows only its neighbors, and a tiny piece between two others would let them overlap.
    // Written into one reused array (it is read before the next run), and the box grown with it.
    let thinned = new Float64Array(4096);
    function thin(q, box) {
      if (thinned.length < q.length) thinned = new Float64Array(q.length * 2);
      const out = thinned;
      let o = 0, x0 = box[0], y0 = box[1], x1 = box[2], y1 = box[3];
      for (let i = 0; i < q.length; i += 2) {
        const x = q[i], y = q[i + 1];
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        if (o >= 2 && q.length > 4) {
          const dx = x - out[o - 2], dy = y - out[o - 1];
          if (dx * dx + dy * dy < .04) { if (i === q.length - 2 && o > 2) { out[o - 2] = x; out[o - 1] = y; } continue; }
        }
        out[o++] = x; out[o++] = y;
      }
      box[0] = x0; box[1] = y0; box[2] = x1; box[3] = y1;
      return out.subarray(0, o);
    }
    // The path cut into dashes, in device pixels.
    function dashed() {
      const s = state, k = scaleOf(s.m), dash = s.dash.map(v => v * k), total = dash.reduce((a, b) => a + b, 0), out = [];
      if (!(total > 0)) return path.map(p => ({points: p.points, closed: p.closed}));
      for (const p of path) {
        const q = p.points.slice();
        if (p.closed && q.length >= 4) q.push(q[0], q[1]);
        let at = ((s.dashOffset * k) % total + total) % total, i = 0;
        while (at >= dash[i]) { at -= dash[i]; i = (i + 1) % dash.length; }
        let left = dash[i] - at, on = i % 2 === 0, run = on ? {points: [q[0], q[1]], closed: false} : null;
        for (let j = 2; j < q.length; j += 2) {
          let x0 = q[j - 2], y0 = q[j - 1];
          const x1 = q[j], y1 = q[j + 1];
          let L = Math.hypot(x1 - x0, y1 - y0);
          while (L > left) {
            const t = left / L, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
            if (on) { run.points.push(x, y); out.push(run); run = null; }
            else run = {points: [x, y], closed: false};
            on = !on; i = (i + 1) % dash.length; L -= left; x0 = x; y0 = y; left = dash[i];
          }
          left -= L;
          if (on) run.points.push(x1, y1);
        }
        if (on && run && run.points.length >= 4) out.push(run);
      }
      return out;
    }
    function convex(q) {
      const n = q.length / 2;
      if (n < 3) return true;
      let sign = 0, turn = 0;
      for (let i = 0; i < n; i++) {
        const a = i, b = (i + 1) % n, c = (i + 2) % n;
        const ux = q[b * 2] - q[a * 2], uy = q[b * 2 + 1] - q[a * 2 + 1], vx = q[c * 2] - q[b * 2], vy = q[c * 2 + 1] - q[b * 2 + 1];
        const cr = ux * vy - uy * vx;
        if (Math.abs(cr) > 1e-9) { const s = Math.sign(cr); if (sign && s !== sign) return false; sign = s; }
        turn += Math.atan2(cr, ux * vx + uy * vy);
      }
      return Math.abs(turn) < tau + 1e-3;
    }
    function fillPath(rule) {
      const s = state, paint = paintOf(s.fill);
      if (!paint || unsupportedMode(s.mode) || s.filter !== 'none') { sync(true).fill(rule); return; }
      if (paint.alpha <= 0 && !shadowing()) return;
      const shapes = path.filter(p => p.circle || p.points.length >= 6);
      if (!shapes.length) return;
      const simple = shapes.every(p => p.circle || convex(p.points));
      // A shadow under a shape drawn with the stencil is left to the real context.
      if (!simple && shadowing()) { sync(true).fill(rule); return; }
      const box = [Infinity, Infinity, -Infinity, -Infinity];
      const grow2 = (x, y) => { box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y); };
      const first = count;
      if (simple) {
        batch(s.mode, null, true);
        for (const p of shapes) {
          if (p.circle) {
            const c = p.circle; put(1, 0, 0, paint.row, c[0], c[1], 0, 0, c[2], c[3], c[4], c[5], paint.color, paint.e, paint.f, paint.g);
            const rx = Math.abs(c[2]) + Math.abs(c[4]), ry = Math.abs(c[3]) + Math.abs(c[5]); grow2(c[0] - rx, c[1] - ry); grow2(c[0] + rx, c[1] + ry);
            continue;
          }
          const q = p.points, n = q.length / 2;
          for (let i = 1; i < n - 1; i++) put(3, 0, 0, paint.row, q[0], q[1], q[i * 2], q[i * 2 + 1], q[i * 2 + 2], q[i * 2 + 3], 0, 0, paint.color, paint.e, paint.f, paint.g);
          for (let i = 0; i < n; i++) grow2(q[i * 2], q[i * 2 + 1]);
        }
        open.count += count - first;
      } else {
        const fans = [];
        for (const p of shapes) {
          const q = p.circle ? null : p.points;
          if (!q) continue;
          growFan(q.length / 2); fans.push([fanCount, q.length / 2]);
          fanData.set(q, fanCount * 2); fanCount += q.length / 2;
          for (let i = 0; i < q.length; i += 2) grow2(q[i], q[i + 1]);
        }
        for (const p of shapes) if (p.circle) {
          // A circle among other shapes: its outline goes in with them.
          const c = p.circle, n = 96, start = fanCount; growFan(n);
          for (let i = 0; i < n; i++) { const a = i / n * tau; fanData[fanCount * 2] = c[0] + c[2] * Math.cos(a) + c[4] * Math.sin(a); fanData[fanCount * 2 + 1] = c[1] + c[3] * Math.cos(a) + c[5] * Math.sin(a); fanCount++; }
          fans.push([start, n]); grow2(c[0] - Math.abs(c[2]) - Math.abs(c[4]), c[1] - Math.abs(c[3]) - Math.abs(c[5])); grow2(c[0] + Math.abs(c[2]) + Math.abs(c[4]), c[1] + Math.abs(c[3]) + Math.abs(c[5]));
        }
        const x0 = Math.floor(box[0]) - 1, y0 = Math.floor(box[1]) - 1, x1 = Math.ceil(box[2]) + 1, y1 = Math.ceil(box[3]) + 1;
        put(5, 0, 0, paint.row, x0, y0, x1 - x0, 0, 0, y1 - y0, 0, 0, paint.color, paint.e, paint.f, paint.g);
        step({kind: 'fill', fans, evenodd: rule === 'evenodd', cover: {first, count: 1}, blend: s.mode, clip: clipOn});
      }
      drawn = true;
      if (count > first && simple) withShadow(first, [box[0] - 1, box[1] - 1, box[2] + 1, box[3] + 1]);
    }
    function rectangle(x, y, w, h, style, mode) {
      const s = state, paint = paintOf(style);
      if (!paint || unsupportedMode(mode) || s.filter !== 'none') { sync(false).fillRect(x, y, w, h); return; }
      if (paint.alpha <= 0 && !shadowing()) return;
      const m = s.m, ox = X(m, x, y), oy = Y(m, x, y), ux = m[0] * w, uy = m[1] * w, vx = m[2] * h, vy = m[3] * h;
      const first = count;
      batch(mode, null, true);
      put(2, 0, 0, paint.row, ox, oy, ux, uy, vx, vy, 0, 0, paint.color, paint.e, paint.f, paint.g);
      open.count++; drawn = true;
      if (s.blur > 0 || s.sx || s.sy) {
        const xs = [ox, ox + ux, ox + vx, ox + ux + vx], ys = [oy, oy + uy, oy + vy, oy + uy + vy];
        withShadow(first, [Math.min(...xs) - 1, Math.min(...ys) - 1, Math.max(...xs) + 1, Math.max(...ys) + 1]);
      }
    }

    // Images.
    function textureFor(source) {
      const w = source.width || source.naturalWidth || 0, h = source.height || source.naturalHeight || 0;
      if (!w || !h) return null;
      if (stills.has(source)) {
        if (w <= 256 && h <= 256) {
          let e = atlasStills.get(source);
          if (!e || e.w !== w || e.h !== h) { e = toAtlas(source, w, h); if (!e) return null; atlasStills.set(source, e); }
          return {atlas: e, w, h};
        }
        let t = stillTextures.get(source);
        if (!t || t.w !== w || t.h !== h) { t = {tex: makeTexture(), w, h}; upload(t.tex, source); stillTextures.set(source, t); }
        return {tex: t.tex, w, h};
      }
      if (poolUsed >= pool.length) pool.push(makeTexture());
      const tex = pool[poolUsed++];
      upload(tex, source);
      return {tex, w, h};
    }
    function image(source, args) {
      const s = state;
      if (unsupportedMode(s.mode) || s.filter !== 'none' || !(source && (source instanceof HTMLCanvasElement || source instanceof HTMLImageElement || (typeof ImageBitmap !== 'undefined' && source instanceof ImageBitmap)))) {
        sync(false).drawImage(source, ...args); return;
      }
      if (source instanceof HTMLImageElement && !source.complete) return;
      const t = textureFor(source);
      if (!t) return;
      let sx = 0, sy = 0, sw = t.w, sh = t.h, dx, dy, dw, dh;
      if (args.length === 2) { [dx, dy] = args; dw = t.w; dh = t.h; }
      else if (args.length === 4) [dx, dy, dw, dh] = args;
      else [sx, sy, sw, sh, dx, dy, dw, dh] = args;
      if (!sw || !sh || !dw || !dh) return;
      const m = s.m, ox = X(m, dx, dy), oy = Y(m, dx, dy), ux = m[0] * dw, uy = m[1] * dw, vx = m[2] * dh, vy = m[3] * dh;
      let uv;
      if (t.atlas) { const a = t.atlas, fw = (a.u1 - a.u0) / t.w, fh = (a.v1 - a.v0) / t.h; uv = [a.u0 + sx * fw, a.v0 + sy * fh, a.u0 + (sx + sw) * fw, a.v0 + (sy + sh) * fh]; }
      else uv = [sx / t.w, sy / t.h, (sx + sw) / t.w, (sy + sh) / t.h];
      const a = s.alpha, first = count;
      batch(s.mode, t.atlas ? null : t.tex, t.atlas ? true : s.smooth);
      put(4, t.atlas ? 64 : 0, 0, -1, ox, oy, ux, uy, vx, vy, 0, 0, [a, a, a, a], uv);
      open.count++; drawn = true;
      if (s.blur > 0 || s.sx || s.sy) {
        const xs = [ox, ox + ux, ox + vx, ox + ux + vx], ys = [oy, oy + uy, oy + vy, oy + uy + vy];
        withShadow(first, [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], t.atlas ? null : t.tex, s.smooth);
      }
    }

    // Text: each line of text, in its font, colors and size, is drawn once by the browser into
    // the atlas, then laid where it goes. It is drawn at its place's fraction of a pixel (to a
    // sixteenth down, a quarter across), so the browser rounds the glyphs as it would on the canvas.
    const scribe = document.createElement('canvas').getContext('2d');
    function text(kind, t, x, y, maxWidth) {
      const s = state, m = s.m;
      const upright = Math.abs(m[1]) < 1e-9 && Math.abs(m[2]) < 1e-9 && m[0] > 0 && Math.abs(m[0] - m[3]) < 1e-9;
      const style = kind === 'fill' ? s.fill : s.stroke;
      if (!upright || maxWidth !== undefined || typeof style !== 'string' || unsupportedMode(s.mode) || s.filter !== 'none' || shadowing()) {
        const r = sync(false);
        if (maxWidth === undefined) r[kind + 'Text'](t, x, y); else r[kind + 'Text'](t, x, y, maxWidth);
        return;
      }
      if (kind === 'fill' && hooks.text) hooks.text(api, t, x, y, maxWidth);
      t = String(t);
      if (!t.trim()) return;
      const k = m[0], line = kind === 'stroke' ? s.width : 0;
      const ax = X(m, x, y), ay = Y(m, x, y), ix = Math.floor(ax), iy = Math.floor(ay), fx = Math.floor((ax - ix) * 4) / 4, fy = Math.round((ay - iy) * 16) / 16;
      const key = kind + '|' + s.font + '|' + s.align + '|' + s.baseline + '|' + k + '|' + style + '|' + line + '|' + s.join + '|' + fx + '|' + fy + '|' + t;
      let e = atlasEntries.get(key);
      if (!e) {
        measurer.font = s.font; measurer.textAlign = s.align; measurer.textBaseline = s.baseline;
        const mt = measurer.measureText(t), pad = Math.ceil(line * k / 2) + 2;
        const left = Math.ceil((mt.actualBoundingBoxLeft || 0) * k) + pad, right = Math.ceil((mt.actualBoundingBoxRight || mt.width) * k) + pad;
        const up = Math.ceil((mt.actualBoundingBoxAscent || 0) * k) + pad, down = Math.ceil((mt.actualBoundingBoxDescent || 0) * k) + pad;
        const w = Math.max(1, left + right + 1), h = Math.max(1, up + down + 1);
        const c = scribe.canvas; c.width = w; c.height = h;
        scribe.setTransform(k, 0, 0, k, left + fx, up + fy);
        scribe.font = s.font; scribe.textAlign = s.align; scribe.textBaseline = s.baseline; scribe.direction = s.direction;
        if (kind === 'fill') { scribe.fillStyle = style; scribe.fillText(t, 0, 0); }
        else { scribe.strokeStyle = style; scribe.lineWidth = line; scribe.lineJoin = s.join; scribe.miterLimit = s.miter; scribe.strokeText(t, 0, 0); }
        const a = toAtlas(c, w, h);
        if (!a) { const r = sync(false); r[kind + 'Text'](t, x, y); return; }
        e = {...a, left, up};
        atlasEntries.set(key, e);
      }
      const dx = ix - e.left, dy = iy - e.up, a = s.alpha;
      batch(s.mode, null, true);
      put(4, 64, 0, -1, dx, dy, e.w, 0, 0, e.h, 0, 0, [a, a, a, a], [e.u0, e.v0, e.u1, e.v1]);
      open.count++; drawn = true;
    }

    function clip(rule) {
      if (clipOn || state.clip || !path.length) { direct++; state.clip = 'direct'; sync(true).clip(rule); return; }
      const fans = [];
      for (const p of path) {
        let q = p.points;
        if (p.circle) { const c = p.circle, n = 96; q = []; for (let i = 0; i < n; i++) { const a = i / n * tau; q.push(c[0] + c[2] * Math.cos(a) + c[4] * Math.sin(a), c[1] + c[3] * Math.cos(a) + c[5] * Math.sin(a)); } }
        if (q.length < 6) continue;
        growFan(q.length / 2); fans.push([fanCount, q.length / 2]); fanData.set(q, fanCount * 2); fanCount += q.length / 2;
      }
      growFan(4); const whole = fanCount; fanData.set([0, 0, W, 0, W, H, 0, H], fanCount * 2); fanCount += 4;
      step({kind: 'clip', fans, whole, evenodd: rule === 'evenodd'});
      clipOn = true; state.clip = 'card'; clipPath = {path: path.map(p => ({points: p.points.slice(), closed: p.closed})), rule};
    }

    // The stand-in for a 2D context.
    const api = {
      get canvas() { return real.canvas; },
      // The real context's own save and restore follow these, so a clip it was given ends with them.
      save() { stack.push({...state, m: state.m.slice(), dash: state.dash.slice()}); },
      restore() {
        if (!stack.length) return;
        const before = state; state = stack.pop();
        if (before.clip === 'card' && state.clip !== 'card') { step({kind: 'unclip'}); clipOn = false; }
        if (before.clip === 'direct' && state.clip !== 'direct') { compose(); direct--; }
        // The real context's saves are made only when it is first drawn into at a level (sync),
        // and undone here as the stand-in leaves those levels.
        while (realDepth > stack.length) { real.restore(); realDepth--; }
      },
      getTransform() { const m = state.m; return new DOMMatrix([m[0], m[1], m[2], m[3], m[4], m[5]]); },
      setTransform(a, b, c, d, e, f) {
        if (typeof a === 'object' && a) state.m = [a.a ?? a.m11 ?? 1, a.b ?? a.m12 ?? 0, a.c ?? a.m21 ?? 0, a.d ?? a.m22 ?? 1, a.e ?? a.m41 ?? 0, a.f ?? a.m42 ?? 0];
        else if (a === undefined) state.m = identity.slice();
        else if ([a, b, c, d, e, f].every(Number.isFinite)) state.m = [a, b, c, d, e, f];
      },
      resetTransform() { state.m = identity.slice(); },
      transform(a, b, c, d, e, f) {
        if (![a, b, c, d, e, f].every(Number.isFinite)) return;
        const m = state.m;
        state.m = [m[0] * a + m[2] * b, m[1] * a + m[3] * b, m[0] * c + m[2] * d, m[1] * c + m[3] * d, m[0] * e + m[2] * f + m[4], m[1] * e + m[3] * f + m[5]];
      },
      translate(x, y) { api.transform(1, 0, 0, 1, x, y); },
      scale(x, y) { api.transform(x, 0, 0, y, 0, 0); },
      rotate(a) { const c = Math.cos(a), s = Math.sin(a); api.transform(c, s, -s, c, 0, 0); },
      get globalAlpha() { return state.alpha; }, set globalAlpha(v) { if (Number.isFinite(v) && v >= 0 && v <= 1) state.alpha = v; },
      get globalCompositeOperation() { return state.mode; }, set globalCompositeOperation(v) { state.mode = String(v); },
      get fillStyle() { return state.fill; }, set fillStyle(v) { if (typeof v === 'string' || v instanceof Gradient) state.fill = v; else if (v) state.fill = v; },
      get strokeStyle() { return state.stroke; }, set strokeStyle(v) { if (typeof v === 'string' || v instanceof Gradient) state.stroke = v; else if (v) state.stroke = v; },
      get lineWidth() { return state.width; }, set lineWidth(v) { if (Number.isFinite(v) && v > 0) state.width = v; },
      get lineCap() { return state.cap; }, set lineCap(v) { if (v === 'butt' || v === 'round' || v === 'square') state.cap = v; },
      get lineJoin() { return state.join; }, set lineJoin(v) { if (v === 'miter' || v === 'round' || v === 'bevel') state.join = v; },
      get miterLimit() { return state.miter; }, set miterLimit(v) { if (Number.isFinite(v) && v > 0) state.miter = v; },
      get lineDashOffset() { return state.dashOffset; }, set lineDashOffset(v) { if (Number.isFinite(v)) state.dashOffset = v; },
      setLineDash(d) { if (!Array.from(d).every(v => Number.isFinite(v) && v >= 0)) return; d = Array.from(d); state.dash = d.length % 2 ? d.concat(d) : d; },
      getLineDash() { return state.dash.slice(); },
      get font() { return state.font; }, set font(v) { measurer.font = v; state.font = measurer.font; },
      get textAlign() { return state.align; }, set textAlign(v) { state.align = v; },
      get textBaseline() { return state.baseline; }, set textBaseline(v) { state.baseline = v; },
      get direction() { return state.direction; }, set direction(v) { state.direction = v; },
      get shadowBlur() { return state.blur; }, set shadowBlur(v) { if (Number.isFinite(v) && v >= 0) state.blur = v; },
      get shadowColor() { return state.shadow; }, set shadowColor(v) { state.shadow = v; },
      get shadowOffsetX() { return state.sx; }, set shadowOffsetX(v) { if (Number.isFinite(v)) state.sx = v; },
      get shadowOffsetY() { return state.sy; }, set shadowOffsetY(v) { if (Number.isFinite(v)) state.sy = v; },
      get imageSmoothingEnabled() { return state.smooth; }, set imageSmoothingEnabled(v) { state.smooth = !!v; },
      get imageSmoothingQuality() { return state.quality; }, set imageSmoothingQuality(v) { state.quality = v; },
      get filter() { return state.filter; }, set filter(v) { state.filter = v; },
      createLinearGradient(...a) { return new Gradient('linear', a); },
      createRadialGradient(...a) { return new Gradient('radial', a); },
      createPattern(...a) { return real.createPattern(...a); },
      beginPath() { path = []; sub = null; },
      moveTo(x, y) { const m = state.m; startSub(X(m, x, y), Y(m, x, y)); },
      lineTo(x, y) { const m = state.m; addPoint(X(m, x, y), Y(m, x, y)); },
      closePath() { if (sub && sub.points.length) { sub.closed = true; const q = sub.points; startSub(q[0], q[1]); } },
      rect(x, y, w, h) { const m = state.m; startSub(X(m, x, y), Y(m, x, y)); addPoint(X(m, x + w, y), Y(m, x + w, y)); addPoint(X(m, x + w, y + h), Y(m, x + w, y + h)); addPoint(X(m, x, y + h), Y(m, x, y + h)); api.closePath(); },
      arc(x, y, r, a0, a1, ccw = false) { if (r < 0) throw new DOMException('negative radius', 'IndexSizeError'); arcPoints(x, y, r, r, 0, a0, a1, ccw); },
      ellipse(x, y, rx, ry, rot, a0, a1, ccw = false) { if (rx < 0 || ry < 0) throw new DOMException('negative radius', 'IndexSizeError'); arcPoints(x, y, rx, ry, rot, a0, a1, ccw); },
      quadraticCurveTo(cx, cy, x, y) { bezier([cx, cy, x, y]); },
      bezierCurveTo(c1x, c1y, c2x, c2y, x, y) { bezier([c1x, c1y, c2x, c2y, x, y]); },
      arcTo(x1, y1, x2, y2, r) { api.lineTo(x1, y1); api.lineTo(x2, y2); },
      stroke(p) { if (p) { sync(false).stroke(p); return; } if (direct) { sync(true).stroke(); return; } strokePath(); },
      fill(a, b) { if (a && typeof a === 'object') { sync(false).fill(a, b); return; } if (direct) { sync(true).fill(a); return; } fillPath(a === 'evenodd' ? 'evenodd' : 'nonzero'); },
      clip(a) { if (a && typeof a === 'object') { direct++; state.clip = 'direct'; sync(false).clip(a); return; } clip(a === 'evenodd' ? 'evenodd' : 'nonzero'); },
      fillRect(x, y, w, h) { if (direct) { sync(false).fillRect(x, y, w, h); return; } rectangle(x, y, w, h, state.fill, state.mode); },
      strokeRect(x, y, w, h) { const keep = path, keepSub = sub; path = []; sub = null; api.rect(x, y, w, h); api.stroke(); path = keep; sub = keepSub; },
      clearRect(x, y, w, h) { sync(false).clearRect(x, y, w, h); },
      fillText(t, x, y, maxWidth) { if (direct) { sync(false).fillText(t, x, y, ...(maxWidth === undefined ? [] : [maxWidth])); return; } text('fill', t, x, y, maxWidth); },
      strokeText(t, x, y, maxWidth) { if (direct) { sync(false).strokeText(t, x, y, ...(maxWidth === undefined ? [] : [maxWidth])); return; } text('stroke', t, x, y, maxWidth); },
      measureText(t) { measurer.font = state.font; measurer.textAlign = state.align; measurer.textBaseline = state.baseline; return measurer.measureText(t); },
      drawImage(source, ...args) {
        if (hooks.image) hooks.image(api, source, args);
        if (direct) { sync(false).drawImage(source, ...args); return; }
        image(source, args);
      },
      getImageData(...a) { return sync(false).getImageData(...a); },
      putImageData(...a) { sync(false).putImageData(...a); },
      createImageData(...a) { return real.createImageData(...a); },
      isPointInPath(...a) { return sync(true).isPointInPath(...a); },
      isPointInStroke(...a) { return sync(true).isPointInStroke(...a); },
      // The real context, with everything drawn so far laid into it and this state, for a part of
      // the frame that draws there itself (the globe, which has its own card surface).
      direct() { return sync(false); },
    };

    return {
      api,
      get ok() { return !failed && !gl.isContextLost(); },
      get stats() { return frameTally; },
      begin(ctx, h = {}) {
        tally = {};
        steps = []; open = null; count = 0; fanCount = 0; poolUsed = 0; rampUsed.clear();
        real = ctx; hooks = h; state = fresh(); realDepth = 0; touched = false; stack = []; path = []; sub = null; direct = 0; drawn = false; clipOn = false;
        const t = ctx.getTransform();
        state.m = [t.a, t.b, t.c, t.d, t.e, t.f];
        W = ctx.canvas.width; H = ctx.canvas.height;
        if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
        gl.viewport(0, 0, W, H);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.clearColor(0, 0, 0, 0); gl.colorMask(true, true, true, true); gl.stencilMask(0xff); gl.clearStencil(0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
        // The real context's state, as the scene would find it.
        const r = ctx;
        Object.assign(state, {alpha: r.globalAlpha, mode: r.globalCompositeOperation, width: r.lineWidth, cap: r.lineCap, join: r.lineJoin, font: r.font, align: r.textAlign, baseline: r.textBaseline});
        return api;
      },
      end() {
        compose();
        while (stack.length) api.restore();
        real = null; hooks = {}; frameTally = tally;
      },
    };
  }
  // The homepage declares its approved detail rows in HTML. An explicit list (or `off`)
  // overrides those defaults; other pages keep their own defaults and opt-in experiments.
  const previews = (() => { try { return new Set((new URLSearchParams(location.search).get('full') ?? document.documentElement.dataset.fullDefault ?? '').split(',')); } catch (e) { return new Set(); } })();
  // A page can keep a row out of `all` (<html data-full-not-in-all="lanes">) when it is not
  // ready there; naming the row still turns it on.
  const notInAll = (() => { try { return new Set((document.documentElement.dataset.fullNotInAll || '').split(',')); } catch (e) { return new Set(); } })();
  const full = name => (previews.has('all') && !notInAll.has(name)) || previews.has(name);
  return {surface, still, full, copyStalls};
})();
