// The camera pulls back from the Earth to the Milky Way on one continuous logarithmic
// scale, and nothing drawn on the way is dropped before the end. Positions and distances
// are real unless a comment says otherwise. Vectors are
// galactic: x toward the galactic centre, y toward longitude 90°, z toward the north pole.
const cosmicZoom = (() => {
  const tau=2*Math.PI,rad=Math.PI/180,kmPerAu=149597870.7,auPerLightYear=63241.077;
  const earthRadius=6378.137/kmPerAu,moonDistance=384400/kmPerAu,sunRadius=695700/kmPerAu;
  const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
  const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  // J2000 equatorial to galactic (Hipparcos and Tycho Catalogues, vol. 1, eq. 1.5.11).
  const toGalactic=[[-.0548755604,-.8734370902,-.4838350155],[.4941094279,-.4448296300,.7469822445],[-.8676661490,-.1980763734,.4559837762]];
  const cosTilt=Math.cos(23.4392911*rad),sinTilt=Math.sin(23.4392911*rad);
  const fromEquatorial=v=>toGalactic.map(row=>dot(row,v));
  const fromEcliptic=([x,y,z])=>fromEquatorial([x,y*cosTilt-z*sinTilt,y*sinTilt+z*cosTilt]);
  const pointing=(longitude,latitude,r=1)=>[r*Math.cos(latitude*rad)*Math.cos(longitude*rad),r*Math.cos(latitude*rad)*Math.sin(longitude*rad),r*Math.sin(latitude*rad)];
  // The clock. Debug only: `?time=2026-12-01T05:00:00Z` on the address holds it at that moment
  // (scale/sun.js reads the same parameter, so the Sun, the Earth's turn and the planets agree).
  const clock=(()=>{try{const t=new URLSearchParams(location.search).get('time'),ms=t&&Date.parse(t);return Number.isFinite(ms)?ms:Date.now()}catch{return Date.now()}})();
  const days=clock/86400000+2440587.5-2451545,centuries=days/36525,year=2000+days/365.25;

  // Keplerian orbit: a [au], e, inclination, node and argument of perihelion [deg], mean
  // anomaly today [deg]. Returns today's position and the whole ellipse.
  function orbit(a,e,inclination,node,argument,anomaly){
    const I=inclination*rad,O=node*rad,cosI=Math.cos(I),sinI=Math.sin(I),cosO=Math.cos(O),sinO=Math.sin(O);
    const place=E=>{
      const u=2*Math.atan2(Math.sqrt(1+e)*Math.sin(E/2),Math.sqrt(1-e)*Math.cos(E/2))+argument*rad,r=a*(1-e*Math.cos(E));
      return fromEcliptic([r*(cosO*Math.cos(u)-sinO*Math.sin(u)*cosI),r*(sinO*Math.cos(u)+cosO*Math.sin(u)*cosI),r*Math.sin(u)*sinI]);
    };
    const mean=(anomaly*rad)%tau;let E=mean;
    for(let i=0;i<12;i++)E-=(E-e*Math.sin(E)-mean)/(1-e*Math.cos(E));
    return {at:place(E),path:Array.from({length:144},(_,i)=>place(i*tau/144)),reach:a*(1+e)};
  }
  // JPL "Approximate Positions of the Planets", Table 1 (1800–2050 AD): a [au], e, I [deg],
  // mean longitude [deg] and its rate [deg/century], longitude of perihelion and of the node [deg].
  const planets=[
    ['Mercury',.38709927,.20563593,7.00497902,252.25032350,149472.67411175,77.45779628,48.33076593,'#c9c2b4',1.5],
    ['Venus',.72333566,.00677672,3.39467605,181.97909950,58517.81538729,131.60246718,76.67984255,'#ecd9a0',2],
    ['Earth',1.00000261,.01671123,-.00001531,100.46457166,35999.37244981,102.93768193,0,'#9fd28c',2.1],
    ['Mars',1.52371034,.09339410,1.84969142,-4.55343205,19140.30268499,-23.94362959,49.55953891,'#e08a5c',1.8],
    ['Jupiter',5.20288700,.04838624,1.30439695,34.39644051,3034.74612775,14.72847983,100.47390909,'#e3c6a0',3.3],
    ['Saturn',9.53667594,.05386179,2.48599187,49.95424423,1222.49362201,92.59887831,113.66242448,'#e6d7a3',3],
    ['Uranus',19.18916464,.04725744,.77263783,313.23810451,428.48202785,170.95427630,74.01692503,'#a9dfe0',2.5],
    ['Neptune',30.06992276,.00859048,1.77004347,-55.12002969,218.45945325,44.96476227,131.78422574,'#8fa9ee',2.5],
    ['Pluto',39.48211675,.24882730,17.14001206,238.92903833,145.20780515,224.06891629,110.30393684,'#d8c4ae',1.6]
  ].map(([name,a,e,I,L,rate,peri,node,ink,size])=>({name,ink,size,...orbit(a,e,I,node,peri-node,L+rate*centuries-peri)}));
  const earth=planets[2],pluto=planets[8];
  // Sedna: barycentric elements, epoch 2020, perihelion July 2076, period about 11,390 years.
  const sedna={name:'Sedna',ink:'#e2a48c',size:1.6,...orbit(506,.8496,11.9307,144.248,311.352,(year-2076.545)/11390*360)};
  // Low-precision lunar longitude and distance (Astronomical Almanac).
  const moonAnomaly=(134.963+13.064993*days)*rad,moonLongitude=218.316+13.176396*days+6.289*Math.sin(moonAnomaly);
  const moon=fromEcliptic(pointing(moonLongitude,0,(385001-20905*Math.cos(moonAnomaly))/kmPerAu));
  const moonPath=Array.from({length:96},(_,i)=>fromEcliptic(pointing(i*360/96,0,moonDistance)));
  // Heliocentric distance on 18 November 2026 and speed [au, au/yr]; direction of travel as
  // right ascension and declination [deg].
  const probes=[['Voyager 1',172.4,3.569,259.5,12.23],['Voyager 2',144.4,3.219,302.5,-59.43]].map(([name,r,speed,ra,dec])=>{
    const distance=r+speed*(year-2026.88);
    return {name:name+' · '+Math.round(distance)+' AU',at:fromEquatorial(pointing(ra,dec,distance)),distance};
  });

  // The three known interstellar objects, each on its hyperbola past the Sun and now on its way
  // out: perihelion distance [au], eccentricity, inclination, node and argument of perihelion
  // [deg, ecliptic J2000], and time of perihelion [JD, TDB]. Heliocentric two-body motion from
  // these elements; the small non-gravitational accelerations and the planets' pulls after the
  // epoch are left out (well under 1 au today).
  //   1I/ʻOumuamua and 2I/Borisov: JPL SBDB solutions as tabulated by de la Fuente Marcos &
  //     de la Fuente Marcos (2020, A&A 643, A18, tables 1 and 3).
  //   3I/ATLAS: the osculating elements at 27 October 2026, after its pass of Jupiter in March
  //     2026 (Wikipedia's infobox from JPL SBDB, read 2026-11-21); perihelion 29 October 2025
  //     11:45 UT.
  // Checked on 2026-11-21: 55.5, 49.6 and 13.5 au from the Sun, toward Pegasus, Telescopium and
  // Gemini; 3I at 4.51 au on its discovery date and 68.3 km/s at perihelion, as published.
  const gauss=.01720209895;   // the Gaussian gravitational constant [au^1.5 a day]
  const visitors=[['1I/ʻOumuamua',.255912,1.20113,122.7417,24.5969,241.8105,2458006.0073],
    ['2I/Borisov',2.006624,3.356191,44.052626,308.14892,209.12461,2458826.04489],
    ['3I/ATLAS',1.3564,6.12347,175.24,323.03,128.80,2460977.9896]].map(([name,q,e,inclination,node,argument,perihelion])=>{
    const a=q/(e-1),I=inclination*rad,O=node*rad,cosI=Math.cos(I),sinI=Math.sin(I),cosO=Math.cos(O),sinO=Math.sin(O);
    // H is the hyperbolic anomaly: 0 at perihelion, negative on the way in.
    const place=H=>{
      const u=2*Math.atan(Math.sqrt((e+1)/(e-1))*Math.tanh(H/2))+argument*rad,r=a*(e*Math.cosh(H)-1);
      return fromEcliptic([r*(cosO*Math.cos(u)-sinO*Math.sin(u)*cosI),r*(sinO*Math.cos(u)+cosO*Math.sin(u)*cosI),r*Math.sin(u)*sinI]);
    };
    const mean=gauss/a**1.5*(days+2451545-perihelion);
    let H=Math.sign(mean)*Math.log(2*Math.abs(mean)/e+1.8);
    for(let i=0;i<40;i++)H-=(e*Math.sinh(H)-H-mean)/(e*Math.cosh(H)-1);
    const distance=a*(e*Math.cosh(H)-1);
    // Its path: in from three times as far as it now is, round the Sun, and out to where it is.
    const far=Math.acosh((3*Math.max(distance,q)/a+1)/e),steps=120;
    return {name:name+' · '+Math.round(distance)+' AU',distance,at:place(H),
      path:Array.from({length:steps+1},(_,i)=>place(-far+(H+far)*(i/steps)**.6)),
      // The share of the path, by points, that is the way in.
      inbound:Math.round(steps*(far/(H+far))**(1/.6))};
  });

  // Labels fade in and out over about a quarter of a second, whatever the scrolling does.
  const tags=new Map(),spoken=new Map();let frame=0,lastTime=0,wake=()=>{};
  let seed=4127;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  const normal=()=>Math.sqrt(-2*Math.log(1-random()))*Math.cos(tau*random());
  // The belt and the cloud are populations, not individual observed bodies. The points are
  // scattered over the regions the populations occupy.
  const belt=Array.from({length:460},()=>{
    const a=random()<.24?39.4+.5*normal():42+6*random(),inclination=Math.abs(normal())*5.5;
    return orbit(a,.04+.08*random(),inclination,360*random(),360*random(),360*random()).at;
  });
  const cloudInner=2000,cloudOuter=100000;
  const cloud=Array.from({length:1200},()=>{
    const r=cloudInner*(cloudOuter/cloudInner)**random(),z=2*random()-1,turn=tau*random(),s=Math.sqrt(1-z*z);
    return [r*s*Math.cos(turn),r*s*Math.sin(turn),r*z];
  });

  // Catalogued stars, nearest first, in light-years.
  const count=starCatalog.count,far=starCatalog.farthest;
  // The catalog's own table stops at 8,000 light-years, where 1,800 stars are still drawn:
  // twice as many dots as the model has round the Sun, and each one larger. From farther out
  // only the supergiants could be picked out, so the limit keeps rising with the frame.
  const limits=[...starCatalog.limits,[16000,-3.7],[32000,-4.6],[60000,-5.2]];
  let starX=new Float32Array(count),starY=new Float32Array(count),starZ=new Float32Array(count);
  let starDistance=new Float32Array(count),starMagnitude=new Float32Array(count),starInk=new Uint8Array(count),starTone=new Uint8Array(count);
  {
    const raw=atob(starCatalog.packed),word=i=>raw.charCodeAt(i)|raw.charCodeAt(i+1)<<8;
    for(let i=0;i<count;i++){
      const o=8*i,d=Math.exp(word(o+4)/65535*Math.log(far)),v=pointing(word(o)/65536*360,word(o+2)/65535*180-90,d);
      starX[i]=v[0];starY[i]=v[1];starZ[i]=v[2];starDistance[i]=d;starMagnitude[i]=raw.charCodeAt(o+6)/8-10;
      starInk[i]=clamp(Math.round((raw.charCodeAt(o+7)/80-.5+.3)/2.3*7),0,7);
      starTone[i]=Math.round(clamp((raw.charCodeAt(o+7)/80-.5+.3)/2.3)*63);
    }
  }
  // The fuller catalogue, only on ?full=stars: the stars the brightness limit below leaves out
  // (tools/homepage/build_stars.py --deep writes public/home/stars-deep/). They are cut into
  // shells by distance and a shell is fetched when the frame is about to reach it, so the first
  // load is the catalogue above and nothing more. Each range of the arrays is sorted by distance.
  const fullStars=(new URLSearchParams(location.search).get('full')||'').split(',').some(v=>v==='stars'||v==='all');
  const deepFolder=document.currentScript?.src?new URL('stars-deep/',document.currentScript.src).href:'stars-deep/';
  const ranges=[[0,count]],extraNames=[],deep={index:null,state:'idle',shells:[]};
  // Nothing pops: the limit loosens toward `faintTo` over about a second, and a shell's stars come in over
  // as long once it has arrived, however late the network brings it.
  let faintBy=0,faintTo=0,lastFaint=0,shellAt=0;const shellK={};
  const SHELL_FADE=1400;
  async function readDeep(edge){
    try{
      if(deep.state==='idle'){
        deep.state='asked';
        const r=await fetch(deepFolder+'index.json');if(!r.ok)throw new Error('stars-deep '+r.status);
        const index=await r.json(),total=count+index.count;
        const grow=(a,Type)=>{const b=new Type(total);b.set(a);return b};
        starX=grow(starX,Float32Array);starY=grow(starY,Float32Array);starZ=grow(starZ,Float32Array);
        starDistance=grow(starDistance,Float32Array);starMagnitude=grow(starMagnitude,Float32Array);starInk=grow(starInk,Uint8Array);starTone=grow(starTone,Uint8Array);
        deep.shells=index.shells.map(s=>({...s,state:'idle'}));deep.index=index;deep.state='ready';
      }
      if(deep.state!=='ready')return;
      for(const shell of deep.shells){
        // A shell is asked for a little before the sphere reaches it.
        if(shell.state!=='idle'||edge<shell.from*.8)continue;
        shell.state='asked';
        fetch(deepFolder+shell.file).then(r=>{if(!r.ok)throw new Error(shell.file+' '+r.status);return r.arrayBuffer()}).then(buffer=>{
          const bytes=new Uint8Array(buffer),view=new DataView(buffer),at=count+shell.offset;
          for(let n=0;n<shell.count;n++){
            const o=8*n,i=at+n,d=Math.exp(view.getUint16(o+4,true)/65535*Math.log(far)),v=pointing(view.getUint16(o,true)/65536*360,view.getUint16(o+2,true)/65535*180-90,d);
            starX[i]=v[0];starY[i]=v[1];starZ[i]=v[2];starDistance[i]=d;starMagnitude[i]=bytes[o+6]/8-10;
            starInk[i]=clamp(Math.round((bytes[o+7]/80-.5+.3)/2.3*7),0,7);
            starTone[i]=Math.round(clamp((bytes[o+7]/80-.5+.3)/2.3)*63);
          }
          for(const [i,name,apparent] of deep.index.names)if(i>=shell.offset&&i<shell.offset+shell.count)extraNames.push([count+i,name,apparent]);
          extraNames.sort((a,b)=>a[0]-b[0]);
          ranges.push([at,at+shell.count,0]);
          // The limit is loosened once the first shell can show it.
          faintTo=deep.index.faint==='all'?99:deep.index.faint;
          shell.state='ready';wake();
        }).catch(()=>{shell.state='failed'});
      }
    }catch(error){deep.state='failed'}
  }
  // Faintest absolute magnitude drawn when the frame reaches this far from the Sun.
  function limit(reach){
    if(reach<=limits[0][0])return limits[0][1];
    for(let i=1;i<limits.length;i++)if(reach<=limits[i][0]){
      const [a,ma]=limits[i-1],[b,mb]=limits[i];
      return ma+(mb-ma)*Math.log(reach/a)/Math.log(b/a);
    }
    return limits[limits.length-1][1];
  }
  // Blue-white through orange, by B−V colour.
  const inks=['#a9c1ff','#c6d6ff','#eef1ff','#fff7ea','#ffe9c9','#ffd5a1','#ffbd7d','#ffa25f'];
  // The glow drawn for each ink, made again in the page's colours when its theme changes. A
  // star as a picture shows it: a small white-hot core, a glow of its own colour round that,
  // and a faint wide halo, so a bright star reads as a point of light and not a ball. (They were
  // soft balls of colour until Brandon, 2026-11-29: the new Milky Way "makes the background
  // galaxies and the individual stars look like shit".) `points` are the small stars' dots: a
  // round soft spot of the star's colour, where a square was drawn before.
  // The brightest also get the four thin rays a telescope's picture gives a bright star.
  const sprites=[],points=[],rays=[];
  // A picture that will not change again is put on the graphics card once, where the film is
  // drawn there (studioCanvas2D, #530).
  const kept=c=>(typeof studioCanvas2D!=='undefined'&&studioCanvas2D.still(c),c);
  // One star's three pictures in an ink: its glow, its small dot and its rays.
  function spriteSet(ink){
      const c=document.createElement('canvas');c.width=c.height=96;
      const g=c.getContext('2d'),glow=g.createRadialGradient(48,48,0,48,48,48);
      glow.addColorStop(0,'#ffffff');glow.addColorStop(.1,'#ffffff');glow.addColorStop(.17,ink+'f4');glow.addColorStop(.26,ink+'b8');
      glow.addColorStop(.38,ink+'6a');glow.addColorStop(.54,ink+'2c');glow.addColorStop(.74,ink+'0c');glow.addColorStop(1,ink+'00');
      g.fillStyle=glow;g.fillRect(0,0,96,96);
      const d=document.createElement('canvas');d.width=d.height=24;
      const h=d.getContext('2d'),spot=h.createRadialGradient(12,12,0,12,12,12);
      spot.addColorStop(0,ink+'ff');spot.addColorStop(.3,ink+'ff');spot.addColorStop(.55,ink+'70');spot.addColorStop(1,ink+'00');
      h.fillStyle=spot;h.fillRect(0,0,24,24);
      const e=document.createElement('canvas');e.width=e.height=128;
      const r=e.getContext('2d');
      for(const across of [false,true]){
        const line=across?r.createLinearGradient(0,64,128,64):r.createLinearGradient(64,0,64,128);
        line.addColorStop(0,ink+'00');line.addColorStop(.3,ink+'30');line.addColorStop(.45,ink+'a0');line.addColorStop(.5,'#ffffff');
        line.addColorStop(.55,ink+'a0');line.addColorStop(.7,ink+'30');line.addColorStop(1,ink+'00');
        r.fillStyle=line;if(across)r.fillRect(0,63,128,2);else r.fillRect(63,0,2,128);
      }
      return [kept(c),kept(d),kept(e)];
  }
  function makeSprites(){
    sprites.length=0;points.length=0;rays.length=0;fine=null;
    for(const ink of inks.slice(0,8)){const [c,d,e]=spriteSet(ink);sprites.push(c);points.push(d);rays.push(e)}
    const c=document.createElement('canvas');c.width=c.height=64;
    const g=c.getContext('2d'),glow=g.createRadialGradient(32,32,0,32,32,32);
    glow.addColorStop(0,'#fff4f6');glow.addColorStop(.2,'#ffc3d2d0');glow.addColorStop(.55,'#ff9fba40');glow.addColorStop(1,'#ff9fba00');
    g.fillStyle=glow;g.fillRect(0,0,64,64);sprites.push(kept(c));
  }
  // Preview, waiting for Brandon's OK (?full=starcolor, #530): on the graphics card each
  // catalogued star takes its own color from its B−V along the same eight inks, in 64 steps
  // rather than 8. The pictures for the 64 are made the first time they are wanted.
  let fine=null;
  const fineSprites=()=>fine??=(()=>{
    const hex=v=>[1,3,5].map(i=>parseInt(v.slice(i,i+2),16)),out={sprites:[],points:[],rays:[]};
    for(let k=0;k<64;k++){
      const t=k/63*7,a=Math.min(6,Math.floor(t)),f=t-a,A=hex(inks[a]),B=hex(inks[a+1]);
      const [c,d,e]=spriteSet('#'+A.map((v,j)=>Math.round(v+(B[j]-v)*f).toString(16).padStart(2,'0')).join(''));
      out.sprites.push(c);out.points.push(d);out.rays.push(e);
    }
    return out;
  })();
  inks.push('#ffb3c6');makeSprites();
  // Galactic longitude and latitude [deg] and distance [ly].
  const landmarks=[
    ['Hyades',180.06,-22.34,153],['Pleiades',166.57,-23.52,444],['Orion Nebula',209.01,-19.38,1344],
    ['Lagoon Nebula',6.0,-1.2,4100],['Eagle Nebula',16.95,.79,5700],['Crab Nebula',184.56,-5.78,6500],
    ['Carina Nebula',287.6,-.65,8500],['47 Tucanae',305.9,-44.89,14500],['Omega Centauri',309.1,14.97,17000],
    ['M13',59.01,40.91,22200],['Galactic center',359.944,-.046,26700]
  ].map(([name,l,b,d])=>({name,d,at:pointing(l,b,d)}));
  const rings=[1,10,100,1000,10000].map(r=>({r,name:r.toLocaleString('en-US')+(r===1?' light-year':' light-years'),path:Array.from({length:120},(_,i)=>pointing(i*3,0,r))}));
  // The two smallest circles lie in the plane of the planets instead.
  for(const [name,r] of [['1 light-month',30.4375/365.25],['1 light-day',1/365.25]])rings.unshift({r,name,path:Array.from({length:120},(_,i)=>fromEcliptic(pointing(i*3,0,r)))});

  // Other galaxies, behind everything else: galactic longitude and latitude [deg], distance and
  // optical diameter [ly], and for the discs, their inclination and the position angle of the long
  // axis on the sky [deg east of north]. Local Group directions and distances are McConnachie's
  // (2012, AJ 144, 4, table 2; distances in kpc × 3,261.56). Beyond it, distances out to
  // Centaurus A are Wikipedia's list of nearest galaxies and directions were checked against
  // An Atlas of the Universe's list (2026-11-18); M83 and farther, and every size and
  // orientation, are rounded catalogue values (NED) that have not been looked up again.
  // A disc is tilted so the side toward position angle − 90° (the northwest, for Andromeda) is
  // the near side.
  const celestialPole=pointing(122.93192,27.12825);
  // The dwarf spheroidals are spread so thin that even the nearest cannot be seen by eye, so they
  // are drawn at a fraction of the others' strength.
  const diffuse=new Set(['Sagittarius dwarf','Fornax dwarf','Leo I','Leo II','Sculptor dwarf','Sextans dwarf','Carina dwarf','Draco dwarf','Ursa Minor dwarf','Andromeda I','Andromeda II','Pisces dwarf','Phoenix dwarf','Tucana dwarf','Cetus dwarf']);
  const otherGalaxies=[
    ['Andromeda',121.2,-21.6,2554000,152000,'spiral',77,38],['Triangulum',133.6,-31.3,2639000,61000,'spiral',55,23],
    ['Large Magellanic Cloud',280.5,-32.9,166000,32000,'cloud',35,150],['Small Magellanic Cloud',302.8,-44.3,209000,19000,'cloud',60,45],
    ['NGC 6822',25.3,-18.4,1497000,7000,'cloud',50,10],['IC 1613',129.7,-60.6,2462000,10000,'cloud',38,50],['WLM',75.9,-73.6,3043000,8000,'cloud',70,4],
    ['M110',120.7,-21.1,2688000,17000,'dwarf'],['M32',121.15,-21.98,2626000,6500,'dwarf'],['NGC 147',119.8,-14.3,2205000,10000,'dwarf'],
    ['NGC 185',120.8,-14.5,2012000,8000,'dwarf'],['IC 10',119,-3.3,2590000,5000,'dwarf'],['Leo A',196.9,52.4,2603000,4000,'dwarf'],
    ['Sagittarius dwarf',5.6,-14.2,85000,10000,'dwarf'],['Fornax dwarf',237.1,-65.7,479000,6000,'dwarf'],['Leo I',226,49.1,828000,2000,'dwarf'],
    ['Leo II',220.2,67.2,760000,1200,'dwarf'],['Sculptor dwarf',287.5,-83.2,280000,3000,'dwarf'],['Sextans dwarf',243.5,42.3,280000,3000,'dwarf'],
    ['Carina dwarf',260.1,-22.2,342000,2000,'dwarf'],['Draco dwarf',86.4,34.7,248000,2000,'dwarf'],['Ursa Minor dwarf',105,44.8,248000,2000,'dwarf'],
    ['Andromeda I',121.7,-24.8,2430000,2000,'dwarf'],['Andromeda II',128.9,-29.2,2127000,4000,'dwarf'],['Pisces dwarf',126.8,-40.9,2508000,1500,'dwarf'],
    ['Pegasus dwarf',94.8,-43.6,3001000,3000,'dwarf'],['Phoenix dwarf',272.2,-68.9,1354000,2000,'dwarf'],['Tucana dwarf',322.9,-47.4,2893000,2000,'dwarf'],
    ['Cetus dwarf',101.5,-72.9,2462000,3000,'dwarf'],['Aquarius dwarf',34,-31.3,3496000,2000,'dwarf'],
    ['NGC 300',299.2,-79.4,6100000,47000,'spiral',40,111],['NGC 55',332.7,-75.7,6500000,70000,'spiral',80,108],
    ['IC 342',138.2,10.6,10700000,75000,'spiral',31,0],['Sculptor Galaxy',97.4,-88,11400000,90000,'spiral',76,52],
    ['M82',141.4,40.6,11500000,37000,'cloud',80,65],['Bode’s Galaxy',142.1,40.9,11800000,90000,'spiral',59,157],
    ['Centaurus A',309.5,19.4,12000000,60000,'dwarf'],['NGC 4945',305.3,13.3,11700000,75000,'spiral',78,43],
    ['Southern Pinwheel',314.6,32,15200000,55000,'spiral',24,45],['M94',123.4,76,16000000,50000,'spiral',35,115],
    ['Black Eye Galaxy',315.7,84.4,17000000,54000,'spiral',60,115],['Pinwheel Galaxy',102,59.8,20900000,170000,'spiral',18,39],
    ['Whirlpool Galaxy',104.9,68.6,23000000,76000,'spiral',22,163],['M106',138.3,68.8,23700000,135000,'spiral',72,150],
    ['Sombrero Galaxy',298.5,51.1,31000000,50000,'spiral',84,90],['M87',283.8,74.5,53500000,120000,'dwarf']
  ].map(([name,l,b,d,size,kind,inclination=0,angle=0])=>{
    const at=pointing(l,b,d),sight=at.map(v=>v/d),unit=v=>{const n=Math.hypot(...v);return v.map(c=>c/n)};
    const east=unit(cross(celestialPole,sight)),north=cross(sight,east),pa=angle*rad,tilt=inclination*rad;
    const major=north.map((v,i)=>v*Math.cos(pa)+east[i]*Math.sin(pa)),across=cross(sight,major);
    const axis=sight.map((v,i)=>-v*Math.cos(tilt)-across[i]*Math.sin(tilt));
    return {name,d,size,kind,at,major,minor:unit(cross(axis,major)),big:kind!=='dwarf',faint:diffuse.has(name)};
  });
  // Real stars' colors by spectral class, O to M (Mitchell Charity's blackbody star colours),
  // and a star's class drawn at random from what its part of a galaxy holds. Along an arm the
  // brighter stars are mostly young, hot and blue-white, the fainter a mix of white, yellow,
  // orange and red; between the arms and in a bar the stars are older and warmer. Mixed
  // together, weighted by their light, the Milky Way's come out at about the tint each part had
  // when it was one colour, so from far out the galaxy looks as it did. kind: 0 arm, 2 disc, 3 bar.
  const classes=[[155,176,255],[170,191,255],[202,215,255],[248,247,255],[255,244,234],[255,210,161],[255,204,111]];
  function classOf(kind,s,random=Math.random){
    const hot=kind===0?.3+.65*clamp((s-.33)/.5):kind===2?.1:.03,q=random();
    if(random()<hot)return q<.08?0:q<.55?1:2;
    const w=kind===0?[.32,.3,.28]:kind===2?[.22,.36,.32]:[.1,.3,.45];
    return q<w[0]?3:q<w[0]+w[1]?4:q<w[0]+w[1]+w[2]?5:6;
  }

  // One picture for each galaxy behind the scene, built from stars the way the Milky Way is: tens
  // of thousands of points in real stars' colours over the smooth light of the rest, with
  // star-forming knots, bars and dust where the galaxy has them. It is laid on the disc with the
  // disc's own orientation, so its place, size and tilt are real; the detail stands in for what
  // is there, after each galaxy's known shape: the Large Magellanic Cloud's off-centre bar, its
  // one arm and the Tarantula Nebula; the Small Magellanic Cloud's bar and wing and NGC 346;
  // Andromeda's bulge and ring of star formation with its dust; Triangulum's loose arms and
  // NGC 604; Centaurus A's dust lane. Others get one picture of their kind. (They were painted
  // with gradients and a few hundred squares until Brandon, 2026-11-29: the new Milky Way "makes
  // the background galaxies and the individual stars look like shit".) The far page draws the
  // Milky Way itself this way, from the model's own stars, once it is too small to draw star by
  // star.
  const pictures={},special=new Set(['Large Magellanic Cloud','Small Magellanic Cloud','Andromeda','Triangulum','Centaurus A','Milky Way']);
  const q2=v=>v*v;
  // A picture is built in steps (a generator), so the page can build one a little at a time
  // while it is idle; picture() finishes whatever is left at once when one is needed now.
  const building={};
  function picture(kind,name){
    const key=special.has(name)?name:kind;
    if(pictures[key])return pictures[key];
    const steps=building[key]||(building[key]=make(kind,key));
    let r;while(!(r=steps.next()).done);
    delete building[key];return r.value;
  }
  function* make(kind,key,size=0,seedName=key,store=key){
    // (The Large Magellanic Cloud at twice the detail, about 30 light-years a pixel, so that its nebulae have room for their structure.)
    const N=size||(key==='dwarf'?256:key==='spiral'||key==='cloud'?384:key==='Large Magellanic Cloud'?1024:512);
    // A star's size grows with the picture, so a picture made smaller or larger (?full=galaxies) holds
    // the same stars and the same light as the one at its usual size, only sharper or coarser.
    const usual=size?(key==='dwarf'?256:key==='spiral'||key==='cloud'?384:512):0,grow=usual?N/usual:N>512?N/512:1;
    const W=new Float32Array(N*N),Rs=new Float32Array(N*N),Gs=new Float32Array(N*N),Bs=new Float32Array(N*N),tau=new Float32Array(N*N);
    let seed=[...seedName].reduce((h,c)=>Math.imul(h^c.charCodeAt(0),16777619)>>>0,2166136261);
    const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
    const gauss=()=>Math.sqrt(-2*Math.log(1-random()))*Math.cos(tau2*random()),tau2=2*Math.PI;
    // Colours through the page's theme (pixels written directly do not pass its colour hook).
    const pen=document.createElement('canvas').getContext('2d');
    const ink=hex=>{pen.fillStyle=hex;const v=String(pen.fillStyle),h=/^#[0-9a-f]{6}$/i.test(v)?v:hex;return [1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255)};
    const hex=rgb=>'#'+rgb.map(v=>v.toString(16).padStart(2,'0')).join('');
    const star=classes.map(c=>ink(hex(c))),nebula=ink('#ff7c9c'),deep=ink('#ff4f6e'),hot=ink('#ffd2dd'),warm=ink('#ffe6c4'),cool=ink('#c9d5ff'),old=ink('#ffd9a8');
    // Light added at (x, y) in the picture's own units (−1 to 1), spread over sig pixels.
    const across=new Float32Array(4096);
    const splat=(x,y,sig,c,b)=>{
      const px=(x+1)/2*N,py=(y+1)/2*N,reach=Math.ceil(sig*2.6),x0=Math.max(0,Math.floor(px-reach)),x1=Math.min(N-1,Math.ceil(px+reach)),y0=Math.max(0,Math.floor(py-reach)),y1=Math.min(N-1,Math.ceil(py+reach)),k=-1/(2*sig*sig);
      // (A Gaussian is a row's factor times a column's, so each exponential is worked out once per row and column.)
      for(let i=x0;i<=x1;i++){const dx=i+.5-px;across[i-x0]=Math.exp(dx*dx*k)}
      for(let j=y0;j<=y1;j++){const dy=j+.5-py,row=b*Math.exp(dy*dy*k);if(row<.002)continue;for(let i=x0;i<=x1;i++){const g=row*across[i-x0];if(g<.002)continue;const o=j*N+i;W[o]+=g;Rs[o]+=g*c[0];Gs[o]+=g*c[1];Bs[o]+=g*c[2]}}
    };
    // A star: its class's colour, a little larger and brighter the more luminous (b from 0 to 1).
    const dot=(x,y,cls,b)=>{if(x*x+y*y<.995)splat(x,y,(.55+.8*b)*grow,star[cls],.18+1.5*b*b)};
    const pick=hotShare=>{const q=random();if(random()<hotShare)return q<.1?0:q<.6?1:2;return q<.3?3:q<.62?4:q<.9?5:6};
    // Smooth light over the whole picture, and dust that dims it.
    function* smooth(f,c,b){for(let j=0;j<N;j++){if((j&63)===63)yield;for(let i=0;i<N;i++){const x=(i+.5)/N*2-1,y=(j+.5)/N*2-1,g=b*f(x,y);if(g<.003)continue;const o=j*N+i;W[o]+=g;Rs[o]+=g*c[0];Gs[o]+=g*c[1];Bs[o]+=g*c[2]}}}
    function* dust(f){for(let j=0;j<N;j++){if((j&63)===63)yield;for(let i=0;i<N;i++)tau[j*N+i]+=f((i+.5)/N*2-1,(j+.5)/N*2-1)}}
    const knot=(x,y,size)=>{splat(x,y,size*N*.3,nebula,.55);splat(x,y,size*N*.1,hot,.9);for(let n=0;n<8;n++)dot(x+gauss()*size*.35,y+gauss()*size*.35,random()<.7?1:0,.5+.5*random())};
    const along=(p0,p1,p2,t)=>[(1-t)*(1-t)*p0[0]+2*(1-t)*t*p1[0]+t*t*p2[0],(1-t)*(1-t)*p0[1]+2*(1-t)*t*p1[1]+t*t*p2[1]];
    // Two-armed spiral: arms from r0 to r1 at a pitch, young stars and knots on them, dust on their inside edge.
    function* arms(count,pitch,r0,r1,spread,knots,dark){
      const k=Math.tan(pitch*Math.PI/180),turns=Math.log(r1/r0)/k;
      for(let arm=0;arm<2;arm++){
        for(let n=0;n<count;n++){if(n%2000===1999)yield;const t=random()*turns,r=r0*Math.exp(k*t),a=t+arm*Math.PI,w=spread*r*gauss();dot((r+w)*Math.cos(a),(r+w)*Math.sin(a),pick(.65),random()**3)}
        for(let n=0;n<knots;n++){if(n%2000===1999)yield;const t=random()*turns,r=r0*Math.exp(k*t),a=t+arm*Math.PI;knot(r*Math.cos(a)+gauss()*.015,r*Math.sin(a)+gauss()*.015,.015+.02*random())}
        if(dark)yield* dust((x,y)=>{const r=Math.hypot(x,y);if(r<r0*.8||r>r1)return 0;let a=Math.atan2(y,x)-arm*Math.PI-Math.log(r/r0)/k+.12;a=((a%tau2)+tau2)%tau2;const d=Math.min(a,tau2-a)*r;return dark*Math.exp(-d*d/(2*q2(.025*r+.006)))});
      }
    }
    function* disc(count,scale,flat,hotShare,light,colour){
      for(let n=0;n<count;n++){if(n%3000===2999)yield;const r=-scale*Math.log(1-random()*.98),a=random()*tau2;dot(r*Math.cos(a),r*Math.sin(a)*flat,pick(hotShare),random()**6)}
      yield* smooth((x,y)=>Math.exp(-Math.hypot(x,y/flat)/scale)*(1-Math.min(1,x*x+y*y)),colour,light);
    }
    function* bulge(scale,light){
      for(let n=0;n<4000;n++){if(n%2000===1999)yield;const r=Math.abs(gauss())*scale,a=random()*tau2;dot(r*Math.cos(a),r*Math.sin(a),pick(.02),random()**8)}
      yield* smooth((x,y)=>Math.exp(-Math.hypot(x,y)/(scale*.45)),old,light);
    }
    let gain=1.1;
    if(key==='Large Magellanic Cloud'){
      // An off-centre bar of older stars, one arm curling north from its west end, and its
      // star-forming regions where they are on the sky (the picture is 32,000 light-years
      // across, 0.1 of it 1,600; east to the right, north up): the Tarantula Nebula, the
      // brightest in the Local Group, about 1,000 light-years across with filaments out to twice
      // that and the chain of N158, N159 and N160 south of it; N11, a ring of nebulae at the
      // north-west end; N44, N70, N79, N180, N206 and smaller ones along the arm and the bar.
      // Brandon, 2026-11-30: a smooth red disc five times the Tarantula's size was "a giant red
      // smudge", and a small knot was not it either; he wanted it as in real life.
      yield* disc(22000,.3,.86,.3,.5,warm);
      for(let n=0;n<9000;n++){if(n%3000===2999)yield;dot(.08+gauss()*.19,.05+gauss()*.065,pick(.08),random()**5)}
      yield* smooth((x,y)=>Math.exp(-q2((x-.08)/.24)-q2((y-.05)/.085)),old,1.3);
      for(let n=0;n<6000;n++){if(n%3000===2999)yield;const [x,y]=along([-.32,0],[-.55,-.62],[.28,-.58],random());dot(x+gauss()*.06,y+gauss()*.06,pick(.75),random()**3)}
      // Glowing gas round a young cluster, out to about r: its brightness follows several
      // layers of noise, folded so that it gathers into ridges, filaments and the walls of
      // cavities the cluster's winds have blown, as such nebulae look in photographs; whiter
      // and brighter near the middle, redder in the outer filaments, with lanes of dust.
      const angles=new Float32Array(4096);for(let i=0;i<4096;i++)angles[i]=random()*tau2;
      // Gradient noise (each lattice point a random slope), turned at each octave so no grid shows.
      const noise=(x,y)=>{
        const xi=Math.floor(x),yi=Math.floor(y),fx=x-xi,fy=y-yi,g=(i,j,dx,dy)=>{const a=angles[((i*73856093)^(j*19349663))&4095];return Math.cos(a)*dx+Math.sin(a)*dy};
        const u=fx*fx*fx*(fx*(fx*6-15)+10),v=fy*fy*fy*(fy*(fy*6-15)+10),a=g(xi,yi,fx,fy),b=g(xi+1,yi,fx-1,fy),c=g(xi,yi+1,fx,fy-1),d=g(xi+1,yi+1,fx-1,fy-1);
        return .5+.7*(a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v);
      };
      const fbm=(x,y,oct,ridged)=>{let t=0,w=.55,f=1,cx=x,cy=y;for(let o=0;o<oct;o++){const n=noise(cx*f+o*17.3,cy*f-o*9.1);t+=w*(ridged?(1-Math.abs(2*n-1))**3:n);const k=cx*.8-cy*.6;cy=cx*.6+cy*.8;cx=k;w*=.5;f*=2.07}return t};
      function* gas(x,y,r,b,seed=random()*1000){
        const p0=Math.max(0,Math.floor(((x-1.8*r)+1)/2*N)),p1=Math.min(N-1,Math.ceil(((x+1.8*r)+1)/2*N)),q0=Math.max(0,Math.floor(((y-1.8*r)+1)/2*N)),q1=Math.min(N-1,Math.ceil(((y+1.8*r)+1)/2*N));
        for(let j=q0;j<=q1;j++){if((j-q0)%24===23)yield;for(let i=p0;i<=p1;i++){
          const u=((i+.5)/N*2-1-x)/r,v=((j+.5)/N*2-1-y)/r;if(u*u+v*v>3.2)continue;
          // The outline wanders (the coordinates are pushed about by noise), so no region is round.
          const wu=u+.9*(fbm(u*.9+seed,v*.9,3)-.55),wv=v+.9*(fbm(u*.9-seed,v*.9+5,3)-.55),d2=wu*wu+wv*wv;
          const env=Math.exp(-d2*1.4);if(env<.004)continue;
          const lumps=Math.max(0,fbm(u*1.3+seed*.3,v*1.3-seed*.3,4)-.42)*2.4,ridge=fbm(u*2.4-seed,v*2.4+seed,4,1);
          const g=b*env*(.05+1.3*lumps**1.7+.9*ridge*(.25+lumps)),o=j*N+i;if(g<.002)continue;
          const white=Math.exp(-d2*4)*Math.min(1,.3+lumps)*.8,red=Math.min(1,d2*.45+.6*Math.max(0,1-lumps));
          const c=[0,1,2].map(k=>(nebula[k]+(deep[k]-nebula[k])*red)*(1-white)+hot[k]*white);
          W[o]+=g;Rs[o]+=g*c[0];Gs[o]+=g*c[1];Bs[o]+=g*c[2];
          // Dust in lanes through it.
          tau[o]+=Math.min(.7,.8*env*Math.max(0,fbm(u*1.1-seed*.7,v*1.1+seed*.3,3,1)-.48)*2.4);
        }}
        for(let n=0;n<Math.round(4+r*200);n++)dot(x+gauss()*r*.3,y+gauss()*r*.3,random()<.6?0:1,.1+.35*random());
      }
      const T=[.47,-.2];
      // The Tarantula: about 1,000 light-years of bright gas with filaments out to about twice that.
      yield* gas(T[0],T[1],.06,2.6);yield* gas(T[0]+.008,T[1]-.005,.026,2.4);yield* gas(T[0]-.004,T[1]+.002,.012,2.2);
      // R136, the cluster at its heart.
      splat(T[0],T[1],1.4,ink('#f4f6ff'),1.3);for(let n=0;n<30;n++){if(n%2000===1999)yield;dot(T[0]+gauss()*.0025,T[1]+gauss()*.0025,random()<.7?0:1,.1+.25*random());}
      // N158, N159 and N160, south of it; N11, N44, N70, N79, N180, N206.
      yield* gas(.46,-.13,.014,1.6);yield* gas(.455,-.095,.016,1.8);yield* gas(.44,-.06,.012,1.5);
      for(let n=0;n<6;n++){if(n%2000===1999)yield;const a=n/6*tau2+.4;yield* gas(-.42+.034*Math.cos(a),-.5+.028*Math.sin(a),.013+.006*random(),1.7)}
      yield* gas(-.42,-.5,.006,.6);
      yield* gas(.05,-.26,.016,1.8);yield* gas(.39,-.28,.013,1.4);yield* gas(-.41,.12,.014,1.5);yield* gas(.45,.1,.013,1.4);yield* gas(.2,.28,.012,1.3);
      // Smaller ones along the arm and round the bar.
      for(let n=0;n<16;n++){if(n%2000===1999)yield;const [x,y]=along([-.32,0],[-.55,-.62],[.28,-.58],random());yield* gas(x+gauss()*.04,y+gauss()*.04,.005+.008*random(),1+.8*random())}
      for(let n=0;n<9;n++){if(n%2000===1999)yield;yield* gas(.08+(random()-.5)*.8,.05+gauss()*.14,.004+.007*random(),.9+.7*random());}
      yield* dust((x,y)=>.5*Math.exp(-q2((x-.4)/.06)-q2((y+.12)/.025))+.35*Math.exp(-q2((x-.2)/.12)-q2((y-.18)/.03)));
    }else if(key==='Small Magellanic Cloud'){
      // A long bar of mostly young blue stars, a wing reaching east, and NGC 346.
      const c=Math.cos(.6),s=Math.sin(.6),turn=(u,v)=>[u*c-v*s,u*s+v*c];
      for(let n=0;n<16000;n++){if(n%2000===1999)yield;const [x,y]=turn(gauss()*.36,gauss()*.13);dot(x,y,pick(.55),random()**5)}
      yield* smooth((x,y)=>{const u=x*c+y*s,v=-x*s+y*c;return Math.exp(-q2(u/.4)-q2(v/.15))},cool,.9);
      for(let n=0;n<4000;n++){if(n%2000===1999)yield;const [x,y]=turn(.42+gauss()*.15,.26+gauss()*.08);dot(x,y,pick(.8),random()**4)}
      yield* smooth((x,y)=>{const u=x*c+y*s,v=-x*s+y*c;return Math.exp(-q2((u-.42)/.18)-q2((v-.26)/.1))},cool,.25);
      knot(-.06,-.12,.025);for(let n=0;n<12;n++){if(n%2000===1999)yield;const [x,y]=turn(gauss()*.32,gauss()*.1);knot(x,y,.01+.015*random())}
    }else if(key==='Andromeda'){
      // A big bright bulge, a ring of star formation about 10 kpc out with dust along it, arms within.
      yield* bulge(.13,3.2);yield* disc(26000,.3,1,.2,.55,warm);
      for(let n=0;n<9000;n++){if(n%2000===1999)yield;const a=random()*tau2,r=.56+.04*Math.sin(2*a+.6)+gauss()*.028;dot(r*Math.cos(a),r*Math.sin(a),pick(.7),random()**3)}
      for(let n=0;n<40;n++){if(n%2000===1999)yield;const a=random()*tau2,r=.56+.04*Math.sin(2*a+.6)+gauss()*.02;knot(r*Math.cos(a),r*Math.sin(a),.006+.01*random())}
      yield* arms(2500,9,.22,.9,.05,6,0);
      yield* dust((x,y)=>{const a=Math.atan2(y,x),r=Math.hypot(x,y),c=.535+.04*Math.sin(2*a+.6);return .9*Math.exp(-q2((r-c)/.018))+.35*Math.exp(-q2((r-.35)/.03))});
      gain=.9;
    }else if(key==='Triangulum'){
      // Loose, many-armed and full of young stars, with NGC 604, one of the largest star-forming regions known.
      yield* bulge(.05,1.2);yield* disc(16000,.3,1,.35,.45,cool);
      for(let a=0;a<7;a++){if(a%2000===1999)yield;const k=Math.tan(.36),a0=random()*tau2,r0=.15+.2*random(),len=1+random();for(let n=0;n<2400;n++){if(n%2000===1999)yield;const t=random()*len,r=r0*Math.exp(k*t),w=gauss()*.04;if(r<.95)dot((r+w)*Math.cos(t+a0),(r+w)*Math.sin(t+a0),pick(.7),random()**3)}}
      for(let n=0;n<30;n++){if(n%2000===1999)yield;const r=.1+.75*random()**.7,a=random()*tau2;knot(r*Math.cos(a),r*Math.sin(a),.006+.01*random())}
      knot(.36,-.32,.028);
    }else if(key==='Centaurus A'){
      // A giant elliptical crossed by a warped lane of dust and young stars.
      for(let n=0;n<14000;n++){if(n%2000===1999)yield;const r=-.22*Math.log(1-random()*.97),a=random()*tau2;dot(r*Math.cos(a),r*Math.sin(a)*.86,pick(.02),random()**7)}
      yield* smooth((x,y)=>Math.exp(-Math.hypot(x,y/.86)/.13)+.12*Math.exp(-Math.hypot(x,y/.86)/.3),old,2.2);
      yield* dust((x,y)=>{const c=.06*Math.sin(x*3)+.08*x;return 2.2*Math.exp(-q2((y-c)/.045))*Math.exp(-q2(x/.55))});
      for(let n=0;n<20;n++){if(n%2000===1999)yield;const x=(random()-.5)*.9;knot(x,.06*Math.sin(x*3)+.08*x+(random()-.5)*.1,.008+.01*random())}
    }else if(key==='Milky Way'){
      // The model's own stars, seen face on, in the same colours as when it is drawn star by star.
      const m=milkyWay,S=m.sunToCentre,unit=50000;
      for(let i=0;i<m.count;i+=2){
        if(i%20000===19998)yield;
        const k=m.kind[i],x=(m.X[i]-S)/unit,y=m.Y[i]/unit;if(k===1){knot(x,y,.006);continue}
        const px=(x+1)/2*N-.5,py=(y+1)/2*N-.5,xi=Math.floor(px),yi=Math.floor(py),fx=px-xi,fy=py-yi,c=star[classOf(k,m.size[i],random)],b=(k===2?.24:.44)*m.size[i]*m.size[i]/.09;
        if(xi<0||yi<0||xi>=N-1||yi>=N-1)continue;
        for(const [o,f] of [[yi*N+xi,(1-fx)*(1-fy)],[yi*N+xi+1,fx*(1-fy)],[yi*N+N+xi,(1-fx)*fy],[yi*N+N+xi+1,fx*fy]]){const g=b*f;W[o]+=g;Rs[o]+=g*c[0];Gs[o]+=g*c[1];Bs[o]+=g*c[2]}
      }
      yield* smooth((x,y)=>Math.exp(-Math.hypot(x,y)/.05),old,3);
      gain=1.3;
    }else if(key==='spiral'){
      yield* bulge(.1,2);yield* disc(14000,.3,1,.25,.5,warm);yield* arms(6000,13,.14,.92,.06,18,.8);
    }else if(key==='cloud'){
      yield* disc(9000,.33,.8,.4,.5,cool);
      for(let c=0;c<6;c++){if(c%2000===1999)yield;const x0=gauss()*.3,y0=gauss()*.22;for(let n=0;n<900;n++){if(n%2000===1999)yield;dot(x0+gauss()*.08,y0+gauss()*.07,pick(.75),random()**3);}knot(x0,y0,.02+.03*random())}
    }else{
      // A dwarf spheroidal or an elliptical: old stars, no dust, no star formation.
      // Spread thin: a faint swarm of old stars, brighter only a little toward the middle.
      for(let n=0;n<4500;n++){if(n%2000===1999)yield;const r=-.36*Math.log(1-random()*.93),a=random()*tau2;dot(r*Math.cos(a),r*Math.sin(a),pick(.02),random()**9)}
      yield* smooth((x,y)=>Math.exp(-Math.hypot(x,y)/.32)*(1-Math.min(1,x*x+y*y)),old,.55);
    }
    const c=document.createElement('canvas');c.width=c.height=N;
    const g=c.getContext('2d'),img=g.createImageData(N,N),d=img.data;
    for(let o=0;o<N*N;o++){
      if((o&65535)===65535)yield;
      const w=W[o];if(w<=0)continue;
      const x=(o%N+.5)/N*2-1,y=(Math.floor(o/N)+.5)/N*2-1,edge=clamp((1-Math.hypot(x,y))/.12);
      const light=w*Math.exp(-tau[o])*edge,a=1-Math.exp(-light*gain),at=o*4;
      d[at]=255*Rs[o]/w;d[at+1]=255*Gs[o]/w;d[at+2]=255*Bs[o]/w;d[at+3]=255*a;
    }
    g.putImageData(img,0,0);
    return pictures[store]=kept(c);
  }
  // Preview, waiting for Brandon's OK (?full=galaxies, #530): each galaxy its own picture, from
  // its own name as the seed (unnamed ones shared one picture per kind), at about the size it
  // takes on the screen (128 to 1,024 pixels across) rather than at one fixed size. They are made
  // a little at a time while the page is idle, by the processor; until one is ready the galaxy
  // shows the nearest size already made, or the shared picture.
  const ownQueue=[];let ownRunning=false;
  function ownPicture(kind,name,across){
    const key=special.has(name)?name:kind,want=Math.max(128,Math.min(1024,2**Math.ceil(Math.log2(Math.max(1,across))))),id=name+'|'+want;
    if(pictures[id])return pictures[id];
    if(!building[id]&&!ownQueue.some(q=>q[0]===id)){
      ownQueue.push([id,kind,key,want,name]);
      if(!ownRunning&&typeof window!=='undefined'){ownRunning=true;setTimeout(ownStep,0)}
    }
    for(const n of [1024,512,256,128])if(pictures[name+'|'+n])return pictures[name+'|'+n];
    return picture(kind,name);
  }
  // Nothing pops: when a galaxy's own picture is made, or the size it wants steps up, the picture it
  // showed fades out under the new one over `PICTURE_FADE` ms. `galaxyPictures(id, ...)` gives what to
  // draw for the galaxy `id` this frame: [[image, strength], ...], strengths of 1 once settled.
  const PICTURE_FADE=900,shownPicture=new Map();
  function galaxyPictures(id,kind,name,across,own){
    const image=own?ownPicture(kind,name,across):picture(kind,name);
    let s=shownPicture.get(id);const now=performance.now();
    if(!s){if(shownPicture.size>300)shownPicture.clear();s={image,from:null,k:0,last:now};shownPicture.set(id,s)}
    else if(s.image!==image){s.from=own?s.image:null;s.image=image;s.k=0;s.last=now}
    if(!s.from)return [[image,1]];
    // The fade moves by the time since the last frame (at most 40 ms, and not twice in one frame),
    // so a page that stalls does not skip it.
    const dt=now-s.last;if(dt>=8){s.k+=Math.min(40,dt)/PICTURE_FADE;s.last=now}
    if(s.k>=1){s.from=null;return [[image,1]]}
    const t=ease(s.k);wake();return [[s.from,1-t],[image,t]];
  }
  function ownStep(){
    const until=performance.now()+6;
    while(ownQueue.length&&performance.now()<until){
      const [id,kind,key,want,name]=ownQueue[0];
      const steps=building[id]||(building[id]=make(kind,key,want,name,id));
      if(steps.next().done){delete building[id];ownQueue.shift();wake()}
    }
    if(ownQueue.length)(window.requestIdleCallback?requestIdleCallback(ownStep,{timeout:64}):setTimeout(ownStep,32));else ownRunning=false;
  }
  // The Magellanic Clouds come into the homepage's pull back: their pictures are made while the
  // page is idle, not on the frame they first show.
  // prewarm(key): build that picture in the background too (the scale page asks for the Milky Way's).
  let prewarm=()=>{};
  if(typeof window!=='undefined'&&typeof document!=='undefined'){
    // The first step waits for the page to settle; after that, about 6 ms of building every two
    // frames or so, in idle time where there is any (the film and the scale page draw every frame).
    const idle=(f,wait)=>window.requestIdleCallback?requestIdleCallback(f,{timeout:wait}):setTimeout(()=>f(null),wait);
    // Every picture the homepage can show, the Clouds first (they come into the pull back). Built
    // on first sight instead, the rest cost about half a second at once, the first time the
    // globe's sky was drawn (Brandon, 2026-11-30: the satellite view "gets incredibly laggy").
    const queue=['Large Magellanic Cloud','Small Magellanic Cloud','Andromeda','Triangulum','Centaurus A','spiral','cloud','dwarf'];
    let running=false;
    prewarm=key=>{if(!queue.includes(key))queue.push(key);if(!running){running=true;idle(step,4000)}};
    const step=deadline=>{
      // (The scale page holds the building while its camera is moving near the ground: scale/app.js.)
      if(globalThis.studioHold&&globalThis.studioHold()){idle(step,250);return}
      const until=performance.now()+(deadline&&!deadline.didTimeout?Math.max(1,Math.min(10,deadline.timeRemaining()-1)):6);
      while(queue.length&&performance.now()<until){
        const key=queue[0];if(pictures[key]){queue.shift();continue}
        const steps=building[key]||(building[key]=make('cloud',key));
        const r=steps.next();if(r.done){delete building[key];queue.shift()}
      }
      if(queue.length)idle(step,32);else running=false;
    };
    running=true;idle(step,4000);
  }

  // Two orthographic views, each a screen-right and a screen-down vector. The first looks
  // down on the planets' orbits; the second is the galaxy shot's view of the disc.
  const rolled=(right,down,t)=>[right.map((v,i)=>v*Math.cos(t)-down[i]*Math.sin(t)),right.map((v,i)=>v*Math.sin(t)+down[i]*Math.cos(t))];
  const solarView=rolled(fromEcliptic([1,0,0]),fromEcliptic([0,-.42,-Math.sqrt(1-.42*.42)]),-.28);
  const disc=studioScenes.galaxyView(.4),toCentre=[-Math.cos(disc.angle),-Math.sin(disc.angle)],along=[-Math.sin(disc.angle),Math.cos(disc.angle)];
  const galaxyView=rolled([toCentre[0],along[0],0],[toCentre[1]*disc.flat,along[1]*disc.flat,-Math.sqrt(1-disc.flat**2)],disc.tilt);
  const sunToCentre=milkyWay.sunToCentre,discRadius=sunToCentre/disc.radius*auPerLightYear,centreAt=[sunToCentre,0,0];
  // One rotation about a fixed axis carries the first view into the second.
  const first=[...solarView,cross(...solarView)],second=[...galaxyView,cross(...galaxyView)];
  const Q=[0,1,2].map(i=>[0,1,2].map(j=>first[0][j]*second[0][i]+first[1][j]*second[1][i]+first[2][j]*second[2][i]));
  const swing=Math.acos(clamp((Q[0][0]+Q[1][1]+Q[2][2]-1)/2,-1,1));
  const axis=(v=>{const n=Math.hypot(...v)||1;return v.map(c=>c/n)})([Q[2][1]-Q[1][2],Q[0][2]-Q[2][0],Q[1][0]-Q[0][1]]);
  const swung=(v,t)=>{const c=Math.cos(swing*t),s=Math.sin(swing*t),k=cross(axis,v),along=dot(axis,v)*(1-c);return v.map((x,i)=>x*c+k[i]*s+axis[i]*along)};

  // Monotone cubic through the keyframes, at rest at both ends.
  function curve(xs,ys){
    const n=xs.length,d=[],m=[0];
    for(let i=0;i<n-1;i++)d.push((ys[i+1]-ys[i])/(xs[i+1]-xs[i]));
    for(let i=1;i<n-1;i++)m.push(2*d[i-1]*d[i]/(d[i-1]+d[i]));
    m.push(0);
    return x=>{
      x=clamp(x);let i=0;while(i<n-2&&x>xs[i+1])i++;
      const width=xs[i+1]-xs[i],t=(x-xs[i])/width,t2=t*t,t3=t2*t;
      return ys[i]*(2*t3-3*t2+1)+width*m[i]*(t3-2*t2+t)+ys[i+1]*(3*t2-2*t3)+width*m[i+1]*(t3-t2);
    };
  }
  // Scrolling, in viewport heights, at which the frame reaches each scale.
  const stops=[0,32,74,108,140,166,204,236,280,326,372,420,476],length=stops[stops.length-1];
  const two=n=>Number(n.toPrecision(2)).toLocaleString('en-US');
  function distance(au){
    const km=au*kmPerAu,ly=au/auPerLightYear;
    if(km<1e6)return two(km)+' km';
    if(au<1)return two(km/1e6)+' million km';
    if(ly<.1)return two(au)+' AU';
    return two(ly)+(two(ly)==='1'?' light-year':' light-years');
  }
  const lightYears=d=>(d>=1e6?(Math.round(d/1e5)/10)+' million':d<20?d.toFixed(1):Math.round(d).toLocaleString('en-US'))+' ly';
  const font='10px ui-monospace, Consolas, monospace';
  let nameShadeSprite = null;
  function makeNameShade() {
    const image = document.createElement('canvas');
    image.width = 128; image.height = 24;
    const g = image.getContext('2d');
    // Feather the space immediately behind the letters on all four sides.
    function feather(gradient, edge) {
      gradient.addColorStop(0, '#10121c00');
      gradient.addColorStop(edge, '#10121c');
      gradient.addColorStop(1 - edge, '#10121c');
      gradient.addColorStop(1, '#10121c00');
      g.fillStyle = gradient;
      g.fillRect(0, 0, image.width, image.height);
    }
    feather(g.createLinearGradient(0, 0, 0, image.height), .33);
    g.globalCompositeOperation = 'destination-in';
    feather(g.createLinearGradient(0, 0, image.width, 0), .05);
    return kept(image);
  }
  // Visible while a feature is between two sizes on screen.
  // The share of the disc's radius that reads as the bright galaxy.
  const bright=.8;
  const between=(size,small,large)=>ease((size-small)/(small*1.4))*(1-ease((size-large)/(large*.5)));

  // The light along the arms: the light of their stars too many and too faint to draw one by
  // one, as broad as arms are in visible light, with a brighter line down the middle where the
  // young stars are (widths in galaxy.js). Brandon, 2026-11-29: "the galaxy arms are so
  // brilliant ... that its clear where the arms are". In blue light the arms of spirals like ours
  // are two to four times as bright as the disc between them (Elmegreen & Elmegreen's atlas).
  // Soft, overlapping lights follow each arm, with a Gaussian falloff across it and continuous
  // width and strength between the model's short runs. The old nested strokes left visible
  // brightness bands and seams. This light lies in the plane of the disc and only the camera
  // moves, so it is drawn once into an image of the whole disc and each frame lays
  // the image in with its own transform. The image holds the light at the haze's full strength,
  // and fainter frames lay it down more faintly.
  const hazeFull=.58;let laneImage=null;
  // The separate live-stroke experiment (?full=lanes): [full width; ink; strength].
  const broad=[[4.6,'#939ee8',.045],[3.4,'#9eaaf0',.075],[2.4,'#adb9f8',.1],[1.5,'#bfcafc',.12]];
  const line=[[3,'#c9d2ff',.1],[1.8,'#dde4ff',.08],[.9,'#f1f4ff',.06]];
  function lanesDrawn(){
    const lerp=(a,b,t)=>a+(b-a)*t;
    let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
    for(const lane of milkyWay.lanes){const r=lane.broad*3;for(const [x,y] of lane.at){x0=Math.min(x0,x-r);y0=Math.min(y0,y-r);x1=Math.max(x1,x+r);y1=Math.max(y1,y+r)}}
    const res=2048/Math.max(x1-x0,y1-y0),canvas=document.createElement('canvas');
    canvas.width=Math.ceil((x1-x0)*res);canvas.height=Math.ceil((y1-y0)*res);
    const g=canvas.getContext('2d');g.setTransform(res,0,0,res,-x0*res,-y0*res);
    const arms=new Map();
    for(const lane of milkyWay.lanes){if(!arms.has(lane.of))arms.set(lane.of,[]);arms.get(lane.of).push(lane)}
    const paths=[...arms.values()].map(runs=>{
      const path=[];
      for(let i=0;i<runs.length;i++){
        const lane=runs[i],before=runs[i-1],after=runs[i+1];
        const at=(key,t)=>t<.5
          ?lerp(before?(before[key]+lane[key])/2:key==='strength'?0:lane[key],lane[key],t*2)
          :lerp(lane[key],after?(lane[key]+after[key])/2:key==='strength'?0:lane[key],t*2-1);
        for(let j=0;j<lane.at.length;j++){
          const [x,y]=lane.at[j],last=path[path.length-1],d=last?Math.hypot(x-last.x,y-last.y):0;
          if(last&&d===0)continue;
          const t=j/(lane.at.length-1);
          path.push({x,y,s:(last?last.s:0)+d,broad:at('broad',t),width:at('width',t),strength:at('strength',t)});
        }
      }
      return path;
    });
    for(const [width,spread,peak,ink] of [['broad',.95,.3,'178,190,248'],['width',.8,.22,'219,227,255']]){
      const light=document.createElement('canvas');light.width=light.height=128;
      const c=light.getContext('2d'),fill=c.createRadialGradient(64,64,0,64,64,64);
      for(let i=0;i<=32;i++){const t=i/32;fill.addColorStop(t,`rgba(${ink},${i===32?0:Math.exp(-4.5*t*t)})`)}
      c.fillStyle=fill;c.fillRect(0,0,128,128);
      for(const path of paths){
        let j=1,s=0;const end=path[path.length-1].s;
        while(s<end){
          const step=Math.min(end-s,path[j][width]*spread*.4),middle=s+step/2;
          while(j<path.length-1&&path[j].s<middle)j++;
          const a=path[j-1],b=path[j],t=(middle-a.s)/(b.s-a.s),sigma=lerp(a[width],b[width],t)*spread,r=3*sigma;
          // Normalize by distance, not the model's point count. Keep stamps far enough apart
          // that their opacity survives the canvas's eight-bit alpha channel.
          g.globalAlpha=1-Math.exp(Math.log(1-peak*lerp(a.strength,b.strength,t))*step/(sigma*Math.sqrt(2*Math.PI)));
          g.drawImage(light,lerp(a.x,b.x,t)-r,lerp(a.y,b.y,t)-r,2*r,2*r);
          s+=step;
        }
      }
    }
    return {canvas:kept(canvas),x0,y0,res};
  }
  // The layer for the galaxy's haze and lanes: cleared, with CSS pixels for its coordinates,
  // at glowScale of a CSS pixel's resolution.
  const glowScale=.5,glow={canvas:null,ctx:null};
  function glowLayer(w,h){
    const W=Math.ceil(w*glowScale),H=Math.ceil(h*glowScale);
    if(!glow.canvas){glow.canvas=document.createElement('canvas');glow.ctx=glow.canvas.getContext('2d')}
    if(glow.canvas.width!==W||glow.canvas.height!==H){glow.canvas.width=W;glow.canvas.height=H}
    const g=glow.ctx;g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.clearRect(0,0,W,H);g.setTransform(glowScale,0,0,glowScale,0,0);
    return g;
  }

  // The frame's reach [au] along the pull back, as log10 against q.
  const scaleCurve=(reach,globe,finalField)=>{const ly=auPerLightYear;return curve(stops.map(v=>v/length),[earthRadius*reach/globe,moonDistance*1.3,2,38,260,1600,160000,8.5*ly,45*ly,330*ly,Math.min(2600*ly,finalField/12),finalField/3.4,finalField].map(Math.log10))};
  // For pages that drive the pull back by a width and carry on past it (the scale project):
  // the frame's width [au] at q, where the finished galaxy sits, and a way to fade the Sun's mark
  // and the galaxies behind the scene when that page draws its own beyond the Milky Way.
  function span(w,h,q){
    const reach=.4*Math.min(w,h),home=studioScenes.sunPoint(w,h,.4,true);
    return w*10**scaleCurve(reach,Math.min(w*.3,h*.36),discRadius*reach/home.radius)(q)/reach;
  }
  function finished(w,h){
    const reach=.4*Math.min(w,h),home=studioScenes.sunPoint(w,h,.4,true),last=home.radius/discRadius*auPerLightYear;
    return {x:home.x+dot(centreAt,second[0])*last,y:home.y+dot(centreAt,second[1])*last,discRadius:home.radius,poseRadius:bright*home.radius};
  }
  let beyond=0;

  // fold: 1 = the flat map, 0 = the globe. q: 0 = the globe filling the frame, 1 = the whole
  // galaxy. spin turns the finished galaxy about its centre and push moves the camera in.
  // pose, for the reel, moves the camera as one rigid turn: normal is where the disc's axis
  // should point, as screen right, screen down and depth; x, y and r are the centre and the
  // radius of the disc's bright part, and fit how far the centre and size have moved there.
  // turn, when given, is the visitor's own rotation as a 3×3 matrix in screen space (right,
  // down, into the screen). It is applied last, on top of the film's camera. zoom is the
  // globe's zoom slider: above 1 it moves the camera in on the Earth; below 1 the frame is at
  // least as wide as the zoomed-out globe's, so the pull back carries on from that width
  // without the globe growing first. Neither moves anything.
  // The galaxy's stars on the graphics card: one WebGL draw of all of them (about 600,000, see
  // galaxy.js) into a canvas of the frame's size, laid over the frame in one step. It matches the 2D drawing below: a square of
  // the dot's size in its kind's tint and strength, and for the bright knots a soft round glow
  // four times as wide, blue-white or (every third) pink. If WebGL is missing or its context is
  // lost, draw() returns false and the dots are drawn one by one as before.
  // Twinkling. Out in space no star twinkles: twinkling is our own air bending starlight on its
  // way down to us, and a galaxy, being wide, does not twinkle even from here. Brandon,
  // 2026-11-29: "maybe twinkling a little bit as well as the galaxies in the far background",
  // then "maybe even heavier on the twinkle and more random like an occasional really bright
  // flash" (the shader below). So it is a look, not a measurement. It is off for anyone who asks for less motion, and where
  // the stars are not drawn by a graphics card. While it is on, the frame is drawn again about
  // 25 times a second.
  const still=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  // A frame drawn only for the twinkling is `quiet`: labels do not fade in or out on it, so
  // that drawing again does not change which names are shown. Where the page is drawing frames
  // anyway (scrolling, zooming), the twinkling asks for none of its own.
  const twinkle=still?0:1;let twinkling=0,quiet=false;
  const twinkleLater=()=>{const at=frame;twinkling=setTimeout(()=>{if(frame===at){twinkling=0;quiet=true;wake()}else twinkleLater()},40)};
  const discDots=(()=>{
    let gl=null,canvas=null,program=null,count=0,where={},failed=false;
    if(typeof studioCard!=='undefined')studioCard.surface('milkyway',()=>({on:!!gl&&!failed,why:!studioCard.wanted('milkyway')?'switched off':failed?'no card':'not drawn yet',
      level:pacer?pacer.level:0,step:pacer?pacer.step:null,typical:pacer?pacer.info.typical:0}));
    // How many stars this device draws. A website cannot tell a new phone from an old one (an
    // iPhone does not say which it is), so the device is timed instead: the stars are drawn and
    // one pixel read back, which makes the graphics card finish, and the quickest of three such
    // draws is what a draw costs it. Brandon, 2026-11-29: "i want it to work on old laptops and
    // phones, something someone old and stingy would have, but i want it to take advantage of
    // high processing and graphical power".
    //   - Over `budget` milliseconds, fewer of the model's stars are drawn in proportion and it
    //     is timed again, down to the `few` drawn where there is no graphics card.
    //   - With room to spare (another set as large would still come in under four fifths of
    //     the budget), the model is asked for another set (milkyWay.more) and it is timed again
    //     once that is made, up to `most` extra sets (2.4 million stars on a desktop) and no
    //     more than the screen can show: a star a fraction of a pixel wide is only haze, so a
    //     screen gets as many sets as it has device pixels to a CSS pixel, squared. A plain
    //     monitor keeps the first set; a phone or a high-density laptop screen gets more.
    // The model's order makes any first-so-many a fair sample. Whatever the number, each star's
    // size is scaled so the galaxy's light is the same: larger where there are fewer (up to two
    // pixels), finer where there are more.
    const budget=10,pixel=new Uint8Array(4),sets=[];
    // Preview, waiting for Brandon's OK (?full=core, #530): the crowded center drawn as stars, an
    // old warm swarm about the bar's middle, in place of the small glow that stood in for it.
    // Only where the stars are drawn on the graphics card.
    const coreWanted=typeof studioCanvas2D!=='undefined'&&studioCanvas2D.full('core');let core=null;
    function coreStars(){
      const n=200000,X=new Float32Array(n),Y=new Float32Array(n),Z=new Float32Array(n),kind=new Uint8Array(n).fill(3),size=new Float32Array(n),near=new Float32Array(n).fill(2);
      let seed=530;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
      const normal=()=>Math.sqrt(-2*Math.log(1-random()))*Math.cos(tau*random());
      for(let i=0;i<n;i++){
        // Denser toward the middle: an exponential fall-off of 1,100 light-years, out to 4,000.
        let r;do r=-1100*Math.log(1-random());while(r>4000);
        const a=random()*tau,up=normal()*.55;
        X[i]=milkyWay.sunToCentre+r*Math.cos(a);Y[i]=r*Math.sin(a)*.85;Z[i]=up*r*.5+normal()*60;size[i]=.3+.7*random()**6;
      }
      return {count:n,X,Y,Z,kind,size,near};
    }
    let drawn=0,draws=0,samples=[],settledOn=false,cost=null,growing=true,card='';
    // Nothing pops: a set of stars that arrives, or goes when a weak card steps down, comes in or
    // out over `FADE` ms (its stars' strength, and every star's size with the total drawn), and
    // the first set's count follows `drawn` over about as long. `shown` is that count in flight.
    const FADE=1400,leaving=[];let shown=0,lastAt=0;
    // (Each set's `fadeK`, 0 to 1, moves by the time since the last frame, at most 100 ms, so a page that stalls
    // does not skip the fade.)
    const life=set=>ease(set.fadeK);
    const retire=set=>{set.out=true;leaving.push(set)};
    // How many extra sets a device may be given: none with under 4 GB of memory (where the
    // browser says), one under 8 GB, two on a phone or tablet, three on a desktop.
    // Preview, waiting for Brandon's OK (?full=milkyway, #530): the stars on the shared card
    // module (studioCard, WebGL 2), as many sets as the gaps between frames allow (studioCard.pacer)
    // rather than as a draw timed by reading a pixel back, and no caps by pointer or screen density:
    // only memory guards the star data (no extra sets under 4 GB, three at most).
    const paced=typeof studioCard!=='undefined'&&typeof studioCanvas2D!=='undefined'&&studioCanvas2D.full('milkyway');
    let pacer=null,asking=false;
    const most=(()=>{
      if(typeof navigator==='undefined')return 0;
      if(paced)return navigator.deviceMemory&&navigator.deviceMemory<4?0:3;
      const memory=navigator.deviceMemory;
      if(memory&&memory<4)return 0;
      if(memory&&memory<8)return 1;
      return typeof matchMedia==='function'&&matchMedia('(pointer:fine)').matches?3:2;
    })();
    // Each dot's color in the page's theme: the canvas colour hook does not reach the graphics
    // card, so the colours go through the theme here.
    const themed=rgb=>{
      if(typeof pageTheme==='undefined')return rgb.map(v=>v/255);
      const hex=pageTheme.tint('#'+rgb.map(v=>v.toString(16).padStart(2,'0')).join(''));
      return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
    };
    // Each star's color is its own, a real star's (classes and classOf, above the pictures).
    function colourData(kinds,tones){
      const col=new Float32Array(kinds.length*4),inks=classes.map(themed),blue=themed([198,214,255]),pink=themed([255,179,198]);
      for(let i=0;i<kinds.length;i++){const k=kinds[i],knot=k===1,rgb=knot?(i%3===0?pink:blue):inks[tones[i]],at=i*4;col[at]=rgb[0];col[at+1]=rgb[1];col[at+2]=rgb[2];col[at+3]=strength[k]}
      return col;
    }
    function cores(){gl.uniform3fv(where.core,themed([255,255,255]));gl.uniform3fv(where.pinkCore,themed([255,244,246]))}
    function retheme(){
      if(!gl||failed||gl.isContextLost())return;
      for(const set of core?[...sets,core]:sets){gl.bindBuffer(gl.ARRAY_BUFFER,set.c);gl.bufferData(gl.ARRAY_BUFFER,colourData(set.kinds,set.tones),gl.STATIC_DRAW)}
      cores();
    }
    const strength=[1,.95,.55,.8];
    const vertex=`attribute vec3 p;attribute vec4 c;attribute float s;attribute float k;attribute float n;attribute float r;
      uniform vec3 R;uniform vec3 D;uniform vec2 sun;uniform vec4 m;uniform vec2 shift;uniform vec2 view;uniform float grain;uniform float gap;uniform float larger;uniform float time;uniform float twinkle;uniform float fade;
      varying vec4 vc;varying float vk;varying float vf;varying vec3 vg;
      float hash(vec2 q){vec3 h=fract(vec3(q.xyx)*0.1031);h+=dot(h,h.yzx+33.33);return fract((h.x+h.y)*h.z);}
      void main(){
        vec2 css=sun+vec2(dot(p,R),dot(p,D));
        vec2 dev=vec2(m.x*css.x+m.z*css.y,m.y*css.x+m.w*css.y)+shift;
        gl_Position=vec4(dev.x/view.x*2.0-1.0,1.0-dev.y/view.y*2.0,0.0,1.0);
        // Where fewer stars are drawn each is larger, up to two pixels.
        float scale=length(m.xy),size=(k>0.5?4.0*s:min(s*larger,max(s,1.9)))*grain*scale;
        // A square dot is drawn whole pixels wide, dimmed by the share of them its true size
        // covers, so a dot carries as much light as the 2D canvas gives it.
        float whole=k>0.5?max(size,1.0):max(ceil(size),1.0);
        // A star more than a pixel across is drawn round, the way a star's light falls off in a
        // picture: a soft bell with as much light as the square it replaces, the brightest with a
        // core that burns white. (They were square specks.)
        vg=vec3(0.0);
        if(k<0.5&&size>1.0){float sig=0.42*size;whole=ceil(sig*6.0);vg=vec3(sig,0.902*max(1.0,size/2.0),whole);}
        gl_PointSize=whole;
        // A dot round the Sun comes in as the gap left for the cataloged stars closes.
        float shown=clamp((n-gap)/0.12,0.0,1.0);
        vc=vec4(c.rgb,c.a*shown*(k>0.5||vg.x>0.0?1.0:min(1.0,size*size/(whole*whole))));vk=k;
        // Twinkling, where it is on (see twinkle above): nearly a third of the brighter stars
        // flicker, each unevenly (three waves of unrelated speeds), and the bright knots a little.
        // r is the star's own random number. Brandon, 2026-11-29: "maybe even heavier on the
        // twinkle and more random like an occasional really bright flash". So now and then a star
        // flares: in each 2.5-second turn of its own, one star in 500 has one chance in 240 to
        // light up for about two thirds of a second into a round glow 7 to 16 pixels across. That is about
        // two flashes a second over the whole disc, however many stars the device draws.
        float h2=fract(r*7919.0),h3=fract(r*104729.0);
        float wave=0.55*sin(time*(3.0+6.0*h2)+r*62.83)+0.3*sin(time*(7.0+10.0*h3)+h2*62.83)+0.15*sin(time*(13.0+16.0*fract(r*31.0))+h3*62.83);
        vc.a=min(1.0,vc.a*(1.0+twinkle*(k>0.5?0.25:(r<0.3&&s>0.38?0.85:0.0))*wave));
        float beat=time/2.5+h3*13.0,flash=0.0;
        if(k<0.5&&r<0.002*larger*larger&&hash(vec2(floor(beat),h3*8192.0))<1.0/240.0){float x=(fract(beat)-0.5)*7.5;flash=twinkle*exp(-x*x);}
        vf=flash;
        if(flash>0.002){gl_PointSize=max(whole,(7.0+9.0*h2)*scale*(0.35+0.65*flash));vc.a=max(vc.a,flash);}
        vc.a*=fade;
      }`;
    const fragment=`precision mediump float;varying vec4 vc;varying float vk;varying float vf;varying vec3 vg;uniform vec3 core;uniform vec3 pinkCore;
      void main(){
        float a=vc.a;vec3 rgb=vc.rgb;
        if(vf>0.002){
          // A flare: a white core in a soft glow of the star's own colour.
          float r=length(gl_PointCoord-0.5)*2.0;if(r>1.0)discard;
          float w=1.0-smoothstep(0.0,0.4,r);rgb=mix(rgb,core,w);a*=max(w,exp(-r*r*3.0)*(1.0-r*r));
        }else if(vg.x>0.0){
          float rp=length(gl_PointCoord-0.5)*vg.z,I=vg.y*exp(-rp*rp/(2.0*vg.x*vg.x));
          rgb=mix(rgb,core,clamp(I-1.0,0.0,1.0)*0.7);a*=min(I,1.0);
        }else if(vk>0.5){
          float r=length(gl_PointCoord-0.5)*2.0;if(r>1.0)discard;
          // The sprite's gradient: white core, then the ink, then nothing at the rim.
          if(vk<1.5){
            float w=1.0-smoothstep(0.16,0.3,r);rgb=mix(rgb,core,w);
            a*=r<0.3?mix(1.0,0.784,smoothstep(0.16,0.3,r)):r<0.55?mix(0.784,0.22,(r-0.3)/0.25):mix(0.22,0.0,(r-0.55)/0.45);
          }else{
            rgb=mix(pinkCore,rgb,smoothstep(0.0,0.2,r));
            a*=r<0.2?mix(1.0,0.816,r/0.2):r<0.55?mix(0.816,0.25,(r-0.2)/0.35):mix(0.25,0.0,(r-0.55)/0.45);
          }
        }
        gl_FragColor=vec4(rgb*a,a);
      }`;
    // One set of stars on the graphics card: the model's first, or an extra one. Only its kinds
    // are kept afterwards, for recolouring when the theme changes.
    const spots={};
    function load(stars){
      const n=stars.count,pos=new Float32Array(n*3),kind=new Float32Array(n);
      for(let i=0;i<n;i++){
        pos[i*3]=stars.X[i];pos[i*3+1]=stars.Y[i];pos[i*3+2]=stars.Z[i];
        const k=stars.kind[i],knot=k===1,pink=knot&&i%3===0;kind[i]=knot?(pink?2:1):0;
      }
      const buffer=data=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);return b};
      const kinds=stars.kind.slice(0,n),own=new Float32Array(n),tones=new Uint8Array(n);
      for(let i=0;i<n;i++){own[i]=Math.random();tones[i]=classOf(kinds[i],stars.size[i])}
      return {count:n,kinds,tones,p:buffer(pos),c:buffer(colourData(kinds,tones)),s:buffer(stars.size.subarray(0,n)),k:buffer(kind),n:buffer(stars.near),r:buffer(own)};
    }
    const point=set=>{for(const [name,width] of [['p',3],['c',4],['s',1],['k',1],['n',1],['r',1]]){gl.bindBuffer(gl.ARRAY_BUFFER,set[name]);gl.vertexAttribPointer(spots[name],width,gl.FLOAT,false,0,0)}};
    const unload=set=>{for(const name of ['p','c','s','k','n','r'])gl.deleteBuffer(set[name])};
    function setup(){
      // ?gpu=off (or ?milkyway=2d) keeps the 2D path; the shared module may be absent where this
      // file is used without it (the Scale of the Universe repository).
      if(typeof studioCard!=='undefined'&&!studioCard.wanted('milkyway'))return false;
      const forced=typeof studioCard!=='undefined'&&studioCard.forced('milkyway');
      canvas=document.createElement('canvas');
      if(paced){
        gl=studioCard.context(canvas,{name:'milkyway',smooth:false,options:{premultipliedAlpha:true,alpha:true,depth:false,stencil:false},lost:()=>{failed=true}});
        if(!gl)return false;
        card=String(gl.getParameter(gl.RENDERER));
        newPacer();
      }else{
      // Only a graphics card helps here: a WebGL drawn in software is slower than the 2D path.
      gl=canvas.getContext('webgl',{premultipliedAlpha:true,antialias:false,alpha:true,depth:false,stencil:false,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:!forced});
      if(!gl)return false;
      const info=gl.getExtension('WEBGL_debug_renderer_info');
      card=String(info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER));
      if(!forced&&/swiftshader|llvmpipe|software|basic render/i.test(card)){gl=null;return false}
      canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();failed=true});
      }
      const shader=(type,source)=>{const sh=gl.createShader(type);gl.shaderSource(sh,source);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));return sh};
      program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vertex));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragment));
      gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
      gl.useProgram(program);
      for(const name of ['p','c','s','k','n','r']){spots[name]=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(spots[name])}
      sets.push(load(milkyWay));sets[0].fadeK=1;count=sets[0].count;drawn=shown=count;
      for(const u of ['R','D','sun','m','shift','view','grain','gap','larger','core','pinkCore','time','twinkle','fade'])where[u]=gl.getUniformLocation(program,u);
      cores();
      gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.disable(gl.DEPTH_TEST);
      return true;
    }
    // The preview's pacing: a step takes away the last extra set (and no more are asked for), or
    // without one halves the first set's stars, down to the `few`; each change is judged afresh.
    function newPacer(){
      pacer=studioCard.pacer({steps:['fewer stars'],onStep:level=>{
        if(!level)return;
        if(sets.length>1){retire(sets.pop());growing=false}
        else drawn=Math.max(Math.min(count,milkyWay.few),Math.floor(drawn/2));
        newPacer();
      }});
    }
    function draw(ctx,w,h,sunX,sunY,r0,r1,r2,d0,d1,d2,grain,gap,twinkleOnly=false){
      if(failed)return false;
      try{if(!gl&&!setup()){failed=true;return false}}catch{failed=true;return false}
      if(gl.isContextLost()){failed=true;return false}
      if(paced)pacer.take();
      const now=performance.now(),dt=lastAt?Math.min(100,now-lastAt):0;lastAt=now;
      shown+=(drawn-shown)*Math.min(1,dt/350);if(Math.abs(drawn-shown)<1)shown=drawn;
      const W=ctx.canvas.width,H=ctx.canvas.height,t=ctx.getTransform();
      if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
      gl.viewport(0,0,W,H);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform3f(where.R,r0,r1,r2);gl.uniform3f(where.D,d0,d1,d2);gl.uniform2f(where.sun,sunX,sunY);
      gl.uniform4f(where.m,t.a,t.b,t.c,t.d);gl.uniform2f(where.shift,t.e,t.f);gl.uniform2f(where.view,W,H);gl.uniform1f(where.grain,grain);gl.uniform1f(where.gap,gap);
      gl.uniform1f(where.time,performance.now()/1000%600);gl.uniform1f(where.twinkle,twinkle);
      // An extra set the model has finished is put on the card, then forgotten by the model, and
      // the timing starts again.
      let added=false;
      while(growing&&sets.length-1<milkyWay.extras.length){
        const at=sets.length-1,extra=milkyWay.extras[at];
        const arrived=load(extra);arrived.fadeK=0;sets.push(arrived);milkyWay.extras[at]={count:extra.count};samples=[];settledOn=false;
        if(paced){newPacer();added=true}
      }
      for(let i=leaving.length-1;i>=0;i--){const set=leaving[i];set.fadeK=Math.max(0,set.fadeK-dt/FADE);if(set.fadeK<=0){unload(set);leaving.splice(i,1)}}
      for(let i=1;i<sets.length;i++)sets[i].fadeK=Math.min(1,sets[i].fadeK+dt/FADE);
      if(core)core.fadeK=Math.min(1,core.fadeK+dt/FADE);
      const shownSets=sets.slice(1).concat(leaving);let total=shown,coming=shown!==drawn||leaving.length>0;
      for(const set of shownSets){const f=life(set);total+=set.count*f;if(f<1&&!set.out)coming=true}
      gl.uniform1f(where.larger,Math.sqrt(count/total));gl.uniform1f(where.fade,1);
      // The first draw also compiles and uploads, so it is not timed.
      const timed=!paced&&!settledOn&&draws>0,from=timed?performance.now():0;
      point(sets[0]);gl.drawArrays(gl.POINTS,0,Math.round(shown));
      if(core||(coreWanted&&(core=load(coreStars()),core.fadeK=0,core))){const f=life(core);if(f<1)coming=true;gl.uniform1f(where.larger,1);gl.uniform1f(where.fade,f);point(core);gl.drawArrays(gl.POINTS,0,core.count);gl.uniform1f(where.larger,Math.sqrt(count/total))}
      for(const set of shownSets){gl.uniform1f(where.fade,life(set));point(set);gl.drawArrays(gl.POINTS,0,set.count)}
      gl.uniform1f(where.fade,1);
      if(coming)wake();
      draws++;
      if(timed){
        gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);samples.push(performance.now()-from);
        if(samples.length===3){
          cost=Math.min(...samples);samples=[];
          const least=Math.min(count,milkyWay.few),have=sets.length;
          // Too slow with an extra set: it goes, and no more are asked for. Too slow without:
          // fewer of the first set.
          if(cost>budget&&have>1){retire(sets.pop());growing=false;cost*=(have-1)/have;settledOn=true}
          else if(cost>budget&&drawn>least)drawn=Math.max(least,Math.floor(drawn*budget/cost));
          else{
            settledOn=true;
            const sharp=Math.hypot(t.a,t.b);
            if(growing&&drawn===count&&have-1<Math.min(most,Math.floor(sharp*sharp)-1)&&cost*(have+1)/have<=.8*budget)milkyWay.more(wake);
          }
        }
      }
      if(paced){
        // Frames drawn only for the twinkling come on a timer, so their gaps say nothing.
        pacer.frame(added||twinkleOnly||draws<2);
        if(pacer.info.done&&pacer.level===0&&growing&&!asking&&sets.length-1<most){asking=true;milkyWay.more(()=>{asking=false;wake()})}
      }
      // Until the timing is settled, the page is asked for the frames it needs.
      else if(!settledOn)wake();
      ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.drawImage(canvas,0,0);ctx.restore();
      return true;
    }
    // What this device is drawing, for the readout shown when the address ends in #stars.
    const report=()=>{
      if(failed||!gl)return null;
      let total=drawn;for(let i=1;i<sets.length;i++)total+=sets[i].count;
      const name=card.replace(/^ANGLE \((?:[^,]*, )?/,'').replace(/ (?:Direct3D|OpenGL|\(0x).*$/,'').replace(/,.*$/,'').slice(0,34);
      return `${total.toLocaleString('en-US')} stars · ${paced?'paced, typical gap '+pacer.info.typical+' ms':cost===null?'timing':cost.toFixed(1)+' ms'} · ${name}`;
    };
    return {draw,retheme,report,disable(){failed=true},get core(){return !!core&&!failed&&!!gl&&!gl.isContextLost()},
      // How far the core's stars have come in (0 to 1): the glow that stands in for them goes out as they do.
      get coreLife(){return core&&!failed&&gl&&!gl.isContextLost()?life(core):0}};
  })();
  // The drawing without a graphics card: how many stars it last drew, what that cost, and how
  // many draws in a row were slow.
  const plain={shown:0,cost:0,slow:0};
  if(typeof pageTheme!=='undefined')pageTheme.onChange(()=>{makeSprites();nameShadeSprite=null;discDots.retheme();for(const k in pictures)delete pictures[k]});
  function draw(ctx,w,h,fold,q,sheet,spin=0,push=1,rims=0,pose=null,turn=null,zoom=1,onSource=null,galaxyFocus=null,reserved=[],shadeStarNames=false){
    const reach=.4*Math.min(w,h),largest=Math.max(w,h),globe=Math.min(w*.3,h*.36),narrow=w<700;
    const now=performance.now(),step=quiet?0:clamp((now-lastTime)/260,.02,.34),spent=quiet?0:clamp((now-lastTime)/260,0,.34),twinkleOnly=quiet;lastTime=now;frame++;spoken.clear();quiet=false;
    const centre=[w/2,h/2],home=studioScenes.sunPoint(w,h,.4,true);
    const finalField=discRadius*reach/home.radius,ly=auPerLightYear;
    if(pose)push+=(pose.r/(bright*home.radius)-push)*pose.fit;
    const scale=scaleCurve(reach,globe,finalField);
    const natural=10**scale(q)/push,field=zoom<1?Math.max(natural,10**scale(0)/push/zoom):natural/zoom,z=reach/field,reachLy=field/ly,zl=z*ly,magnification=finalField/field;
    const notes=1-ease((q-.955)/.04);

    // Space replaces the page's own background as the Earth recedes.
    ctx.save();ctx.globalAlpha=ease(q/.06);studioScenes.field(ctx,w,h,'#10121c');ctx.restore();

    // The view swings from the plane of the planets to the plane of the galaxy while the
    // nearest stars come into the frame.
    const turned=ease(Math.log(reachLy/.25)/Math.log(120/.25)),about=([x,y,v])=>[x*Math.cos(spin)-y*Math.sin(spin),x*Math.sin(spin)+y*Math.cos(spin),v];
    let right=about(swung(first[0],turned)),down=about(swung(first[1],turned));
    if(pose){
      // The shortest turn that carries the disc's axis from where it points to pose.normal.
      const into=cross(right,down),from=[right[2],down[2],into[2]],about=cross(from,pose.normal),sin=Math.hypot(...about),cos=dot(from,pose.normal);
      if(sin>1e-6){
        const u=about.map(v=>v/sin),basis=[right,down,into];
        const carry=row=>{const e=[0,0,0];e[row]=1;const k=cross(u,e),along=u[row]*(1-cos);return [0,1,2].map(j=>[0,1,2].reduce((sum,i)=>sum+(e[i]*cos-k[i]*sin+u[i]*along)*basis[i][j],0))};
        right=carry(0);down=carry(1);
      }
    }
    if(turn){
      const into=cross(right,down),basis=[right,down,into];
      const combine=row=>[0,1,2].map(j=>row[0]*basis[0][j]+row[1]*basis[1][j]+row[2]*basis[2][j]);
      right=combine(turn[0]);down=combine(turn[1]);
    }
    const flat=v=>[dot(v,right),dot(v,down)];
    // For the lit Moon (moon.js): a galactic direction as [right, down, toward the eye].
    const into=cross(right,down),screen=g=>[dot(g,right),dot(g,down),-dot(g,into)];

    const sunCentre=centre.slice();
    if(galaxyFocus!==null){
      // The explorer keeps a point on the Sun-to-core line at screen centre.
      // Project it after the visitor's turn so the stars rotate about that same point.
      sunCentre[0]-=dot(centreAt,right)*zl*galaxyFocus;
      sunCentre[1]-=dot(centreAt,down)*zl*galaxyFocus;
    }else if(spin||push!==1||pose){
      // The galaxy's centre keeps the place the finished pull back gave it, unless posed.
      const last=reach/finalField*ly;let gx=home.x+dot(centreAt,second[0])*last,gy=home.y+dot(centreAt,second[1])*last;
      if(pose){gx+=(pose.x-gx)*pose.fit;gy+=(pose.y-gy)*pose.fit}
      sunCentre[0]=gx-dot(centreAt,right)*zl;sunCentre[1]=gy-dot(centreAt,down)*zl;
    }else{
      const settle=ease((Math.log10(60)-Math.log10(magnification))/Math.log10(60));
      sunCentre[0]+=(home.x-centre[0])*settle;sunCentre[1]+=(home.y-centre[1])*settle;
    }
    const earthFlat=flat(earth.at),near=reach/1.6,arrive=ease(Math.log(near*60/z)/Math.log(60)),offset=Math.min(z,near*arrive);
    const earthAt=[sunCentre[0]+earthFlat[0]*offset,sunCentre[1]+earthFlat[1]*offset];
    const sunX=earthAt[0]-earthFlat[0]*z,sunY=earthAt[1]-earthFlat[1]*z;
    const onScreen=(x,y,margin=0)=>x>margin&&x<w-margin&&y>margin&&y<h-margin;
    const trace=(path,k,x=sunX,y=sunY)=>{
      ctx.beginPath();
      for(let i=0;i<path.length;i++){const v=path[i],px=x+dot(v,right)*k,py=y+dot(v,down)*k;if(i)ctx.lineTo(px,py);else ctx.moveTo(px,py)}
      ctx.closePath();ctx.stroke();
    };
    // The Scale page can reserve a control's rectangle, in drawing coordinates.
    // Homepage callers leave this empty and keep their existing placements.
    const covered=b=>reserved.some(o=>b[0]<o[2]&&b[2]>o[0]&&b[1]<o[3]&&b[3]>o[1]);
    const boxes=reserved.slice();
    // Find room for a label beside a point, on whichever side is free. gap is the room the mark needs.
    function place(text,x,y,gap,force,prefer){
      const width=text.length*6.05+4;
      // A name keeps the side it is on while that stays free (so it does not swing back and forth).
      const tries=force?[[gap,0]]:[[gap,0],[-gap-width,0],[gap*.6,13],[gap*.6,-13],[-gap*.6-width,13],[-gap*.6-width,-13]];
      if(prefer)tries.unshift(prefer);
      for(const [dx,dy] of tries){
        const b=[x+dx-2,y+dy-7,x+dx+width,y+dy+7];
        if(covered(b)||!force&&(b[2]>w-6||b[0]<6||b[1]<6||b[3]>h-6||boxes.some(o=>b[0]<o[2]&&b[2]>o[0]&&b[1]<o[3]&&b[3]>o[1])))continue;
        boxes.push(b);return b;
      }
      return null;
    }
    const nameShade = shadeStarNames && fullStars ? .32 * between(w / zl, 2500, 20000) : 0;
    function write(text,x,y,alpha,ink){
      ctx.save();ctx.font=font;ctx.textBaseline='middle';
      if (nameShade > 0) {
        nameShadeSprite ??= makeNameShade();
        ctx.globalAlpha = alpha * nameShade;
        ctx.drawImage(nameShadeSprite, x - 5, y - 9, text.length * 6.05 + 10, 18);
      }
      ctx.globalAlpha=alpha;
      ctx.lineWidth=2.6;ctx.strokeStyle='#12121ca8';ctx.strokeText(text,x,y);ctx.fillStyle=ink;ctx.fillText(text,x,y);ctx.restore();
    }
    // A name beside a point on the picture (a planet, a ring, a galaxy). It is kept like the tags below:
    // it fades in and out, a name that loses its place fades out where it stood, and one that changes
    // side glides across. Two names with the same words in one frame keep apart.
    function label(text,x,y,alpha,ink='#d6e2d4',force=false,gap=0,prefer=null){
      const n=(spoken.get(text)||0)+1;spoken.set(text,n);
      return tag(n>1?'\u0001'+n+text:'\u0001'+text,text,null,x,y,alpha,ink,gap,false,prefer,force);
    }
    // A label on a fixed point in space (v, in light-years), or on a point of the picture (v null). It is
    // drawn at the end of the frame, so that one which loses its place fades out and does not vanish.
    function tag(key,text,v,x,y,alpha,ink,gap,stalk=false,prefer=null,force=false){
      let t=tags.get(key);
      const box=alpha>.02?place(text,x,y,gap,force,prefer||(!force&&t&&t.tx!==undefined?[t.tx,t.ty]:null)):null;
      if(!t){if(!box)return false;t={shown:0,dx:box[0]+2-x,dy:box[1]+7-y};tags.set(key,t)}
      Object.assign(t,{text,v,ink,stalk,frame,on:!!box,alpha:box?alpha:Math.max(alpha,t.alpha??0)});
      // Where it wants to sit beside the point. When the free side changes (another name takes the
      // room, or an edge nears) the name glides over to it instead of jumping (end of the frame). A
      // small change (the gap growing with the thing named) is followed at once, so the name keeps
      // its distance from what it names.
      if(box){
        const tx=box[0]+2-x,ty=box[1]+7-y;
        if(t.tx!==undefined&&Math.hypot(tx-t.tx,ty-t.ty)<=14){t.dx+=tx-t.tx;t.dy+=ty-t.ty}
        t.tx=tx;t.ty=ty;
        if(!v){t.sx=x;t.sy=y}
      }
      return !!box;
    }
    // The Sun's own label and the readout rail keep their places.
    boxes.push([sunX-14,sunY-12,sunX+70,sunY+12],[0,h-64,w,h]);

    // Other galaxies, behind the scene. The frame is drawn as if seen from far off, but here it is
    // treated as a camera with a field of view of 60° across: it stands back from the middle of
    // the frame by the distance at which the frame's width fills that field, and every galaxy in
    // the direction it looks is drawn where it lies and at its true angular size from there.
    // Near the Earth that is the sky as seen from here; as the frame widens, the camera moves out
    // with it and the view changes as it would. Galaxies nearer than the scene's own depth are
    // left out, so nothing passes through the frame.
    {
      const sky=ease(q/.06)*(1-beyond);
      if(sky>.01){
        const own=!!ctx.direct&&typeof studioCanvas2D!=='undefined'&&studioCanvas2D.full('galaxies');
        const into=cross(right,down),focal=w/2/Math.tan(30*rad),back=focal/zl;
        const mid=[0,1,2].map(i=>right[i]*(w/2-sunX)/zl+down[i]*(h/2-sunY)/zl),eye=mid.map((v,i)=>v-into[i]*back);
        for(let n=0;n<otherGalaxies.length;n++){
          const g=otherGalaxies[n],rel=g.at.map((v,i)=>v-eye[i]),depth=dot(rel,into);
          if(depth<2.5*back)continue;
          const k=focal/depth,x=w/2+dot(rel,right)*k,y=h/2+dot(rel,down)*k,radius=g.size/2*k;
          if(x<-radius-4||x>w+radius+4||y<-radius-4||y>h+radius+4)continue;
          // Beyond the scene's depth they come in over a little distance, not at once. Where
          // twinkling is on (see discDots), each shimmers a little at its own slow pace.
          const shimmer=1+twinkle*(.14*Math.sin(now/1000*(1+(n*.618%1))+n*2.4)+.08*Math.sin(now/1000*(2.3+(n*.382%1))+n*1.7));
          const alpha=sky*ease((depth-2.5*back)/(1.5*back))*(g.faint?.16:.85)*shimmer;
          if(onSource&&g.big)onSource(g.name,x,y,depth/(depth+back),alpha*.35);
          ctx.save();ctx.globalAlpha=alpha;
          if(radius<2){
            const r=Math.max(1.1,radius*1.3),f=ctx.createRadialGradient(x,y,0,x,y,r*1.8);
            f.addColorStop(0,'#f6efdf');f.addColorStop(.35,'#e8dfcc90');f.addColorStop(1,'#e8dfcc00');
            ctx.fillStyle=f;ctx.fillRect(x-r*1.8,y-r*1.8,r*3.6,r*3.6);
          }else{
            const r=Math.max(2,radius*(g.kind==='spiral'?.34:.4)),f=ctx.createRadialGradient(x,y,0,x,y,r);
            f.addColorStop(0,g.kind==='spiral'?'#fff4dc':'#eef0ff');f.addColorStop(.3,g.kind==='spiral'?'#ffe2b49a':'#dde2fa80');f.addColorStop(1,'#d8dcf000');
            ctx.fillStyle=f;ctx.fillRect(x-r,y-r,2*r,2*r);
            let ux=dot(g.major,right)*k,uy=dot(g.major,down)*k,vx=dot(g.minor,right)*k,vy=dot(g.minor,down)*k;
            // The clouds are irregular and thick, not thin discs: from any side they stay a blob.
            if(g.kind!=='spiral'){const n=Math.hypot(ux,uy)||1;[ux,uy]=[ux/n*k,uy/n*k];[vx,vy]=[-uy*(g.kind==='cloud'?.72:1),ux*(g.kind==='cloud'?.72:1)]}
            const shownPictures=galaxyPictures(g.name,g.kind,g.name,own?2*radius*Math.hypot(ctx.getTransform().a,ctx.getTransform().b):0,own);
            ctx.transform(ux*g.size/2,uy*g.size/2,vx*g.size/2,vy*g.size/2,x,y);
            for(const [shown,k] of shownPictures){ctx.globalAlpha=alpha*k;ctx.drawImage(shown,-1,-1,2,2)}
            if(g.kind==='spiral'&&radius<90){ctx.globalCompositeOperation='lighter';for(const [shown,k] of shownPictures){ctx.globalAlpha=alpha*.55*k;ctx.drawImage(shown,-1,-1,2,2)}}
          }
          ctx.restore();
          if(radius>9&&g.big)label(g.name+' · '+lightYears(g.d),x,y,alpha*notes*ease((radius-9)/12)*.85,'#c9d3e4',false,radius*.6+6);
        }
      }
    }

    // The galaxy is drawn whenever any of it is in the frame. Nothing is faded in: as the
    // frame widens, more of the disc comes in from its edges.
    const edge=.53*largest/zl;
    if(edge>1500){
      const gx=sunX+dot(centreAt,right)*zl,gy=sunY+dot(centreAt,down)*zl;
      const grain=clamp(.62+28*zl,.72,1.3),m=milkyWay,r0=right[0]*zl,r1=right[1]*zl,r2=right[2]*zl,d0=down[0]*zl,d1=down[1]*zl,d2=down[2]*zl;
      // Light from the stars too faint and too many to draw, at a little over half its
      // earlier strength. It comes up gradually, over more than a factor of forty in scale.
      const haze=hazeFull*ease(Math.log(edge/1200)/Math.log(40));
      if(haze>.005){
        // The haze and the lanes are soft light laid many layers deep. They are drawn at a
        // fraction of the frame's resolution into a layer of their own, which is then laid over
        // the frame in one step. On a canvas drawn by the processor this saves most of the cost
        // of the full galaxy, and nothing in them is fine enough to show the difference.
        // Preview, waiting for Brandon's OK (?full=haze, #530): on the graphics card the haze and
        // the lanes are drawn straight into the frame at its full resolution, not into the layer.
        const whole=!!ctx.direct&&typeof studioCanvas2D!=='undefined'&&studioCanvas2D.full('haze');
        const g=whole?ctx:glowLayer(w,h),px=flat([1,0,0]),py=flat([0,1,0]);
        if(whole)g.save();
        const wash=(radius,stops)=>{const fill=g.createRadialGradient(0,0,0,0,0,radius);for(const [at,ink] of stops)fill.addColorStop(at,ink);g.fillStyle=fill;g.fillRect(-radius,-radius,2*radius,2*radius)};
        g.save();g.globalAlpha=haze;g.transform(px[0]*zl,px[1]*zl,py[0]*zl,py[1]*zl,gx,gy);
        wash(60000,[[0,'#f8c7777a'],[.16,'#d98c6b5c'],[.5,'#9179c230'],[1,'#626baf00']]);
        g.rotate(Math.PI-28*rad);g.scale(1,.5);wash(15500,[[0,'#fff9eab0'],[.14,'#ffedcc90'],[.42,'#ffd1aa50'],[1,'#ffad7a00']]);g.restore();
        // Preview, waiting for Brandon's OK (?full=lanes, #530): on the graphics card the lanes are
        // stroked from the model every frame, at the frame's own resolution, after the haze,
        // rather than laid in from the stored image of the disc.
        const fromModel=!!ctx.direct&&typeof studioCanvas2D!=='undefined'&&studioCanvas2D.full('lanes');
        if(!fromModel){
        laneImage??=lanesDrawn();
        g.save();g.transform(px[0]*zl,px[1]*zl,py[0]*zl,py[1]*zl,sunX,sunY);g.translate(laneImage.x0,laneImage.y0);g.scale(1/laneImage.res,1/laneImage.res);
        g.globalAlpha=Math.min(1,haze/hazeFull);g.drawImage(laneImage.canvas,0,0);g.restore();
        }
        if(whole)g.restore();
        else{ctx.save();ctx.globalAlpha=1;ctx.drawImage(g.canvas,0,0,g.canvas.width,g.canvas.height,0,0,g.canvas.width/glowScale,g.canvas.height/glowScale);ctx.restore()}
        if(fromModel){
          const k=Math.min(1,haze/hazeFull);
          ctx.save();ctx.transform(px[0]*zl,px[1]*zl,py[0]*zl,py[1]*zl,sunX,sunY);ctx.lineJoin='round';
          for(const lane of milkyWay.lanes){
            ctx.beginPath();lane.at.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.lineCap=lane.round?'round':'butt';
            for(const [wide,ink,alpha] of broad){ctx.globalAlpha=k*lane.strength*alpha;ctx.strokeStyle=ink;ctx.lineWidth=lane.broad*wide;ctx.stroke()}
            for(const [wide,ink,alpha] of line){ctx.globalAlpha=k*lane.strength*alpha;ctx.strokeStyle=ink;ctx.lineWidth=lane.width*wide;ctx.stroke()}
          }
          ctx.restore();
        }
      }
      // The very centre is too crowded to draw star by star, so a small glow stands in for it.
      const bulge=3600*zl;
      const standIn=1-discDots.coreLife;
      if(standIn>.004&&gx>-bulge&&gx<w+bulge&&gy>-bulge&&gy<h+bulge){
        const glow=ctx.createRadialGradient(gx,gy,0,gx,gy,bulge);
        glow.addColorStop(0,'#fff6e2e0');glow.addColorStop(.25,'#ffdfb480');glow.addColorStop(.6,'#ffc48c28');glow.addColorStop(1,'#ffb07000');
        ctx.save();ctx.globalAlpha*=standIn;ctx.fillStyle=glow;ctx.fillRect(gx-bulge,gy-bulge,2*bulge,2*bulge);ctx.restore();
      }
      const tints=['#d5dfff','#ffffff','#eadfce','#ffdcae'],strength=[1,.95,.55,.8];
      // Close in, the Sun's neighborhood is left to the cataloged stars (see galaxy.js). The
      // gap closes as the half-frame grows from 4,000 to 12,000 light-years: the model's stars
      // round the Sun come in one by one, the nearest last.
      const gap=1-ease(Math.log(edge/4000)/Math.log(3));
      // Sample the same disc on every device, including the small set drawn without WebGL.
      if(onSource&&m.ready){
        const into=cross(right,down),extent=Math.min(m.few,8000);
        for(let i=73;i<extent;i+=499){
          if(m.near[i]<=gap)continue;
          const X=m.X[i],Y=m.Y[i],Z=m.Z[i];
          const x=sunX+X*r0+Y*r1+Z*r2,y=sunY+X*d0+Y*d1+Z*d2;
          const depth=clamp(.5+(X*into[0]+Y*into[1]+Z*into[2])/(2*edge));
          const level=ease((m.near[i]-gap)/.12)*clamp(.36+.45*m.size[i]);
          onSource('disc-'+i,x,y,depth,level);
        }
      }
      // The graphics card draws the disc's stars in one call where it can. Without one they
      // cannot all be drawn one by one in a frame, so only the model's first `few` are (a fair
      // sample of the whole, with every bright knot), each larger by as much as keeps the
      // galaxy's light the same, up to two pixels: the look the galaxy had before it was drawn
      // star by star.
      // If the model has not finished making its stars (see galaxy.js), none are drawn this
      // frame and another frame is asked for: better than stopping the page while it finishes.
      if(!m.ready)wake();
      else if(discDots.draw(ctx,w,h,sunX,sunY,r0,r1,r2,d0,d1,d2,grain,gap,twinkleOnly)){if(twinkle&&!twinkling)twinkleLater()}
      else{
        ctx.save();let kind=-1;const few=Math.min(m.few,plain.shown||m.few),larger=Math.sqrt(m.count/few),from=performance.now();
        for(let i=0;i<few;i++){
          const near=m.near[i];if(near<=gap)continue;
          const x=sunX+m.X[i]*r0+m.Y[i]*r1+m.Z[i]*r2;if(x<-6||x>w+6)continue;
          const y=sunY+m.X[i]*d0+m.Y[i]*d1+m.Z[i]*d2;if(y<-6||y>h+6)continue;
          if(m.kind[i]!==kind){kind=m.kind[i];ctx.fillStyle=tints[kind];ctx.globalAlpha=strength[kind]}
          // A dot still coming in is fainter; the next dot sets its own strength again.
          if(near<gap+.12){ctx.globalAlpha=strength[kind]*(near-gap)/.12;kind=-1}
          const size=(m.kind[i]===1?m.size[i]:Math.min(1.9,m.size[i]*larger))*grain;
          // Bright knots stand for star-forming regions, pink or blue-white.
          if(m.kind[i]===1)ctx.drawImage(sprites[i%3?1:8],x-size*2,y-size*2,size*4,size*4);
          else ctx.fillRect(x-size/2,y-size/2,size,size);
        }
        ctx.restore();
        // An old machine is timed here too: two draws in a row over 14 ms and it draws fewer,
        // down to 8,000.
        plain.cost=performance.now()-from;plain.shown=few;
        if(plain.cost>14&&few>8000){if(++plain.slow>1){plain.shown=Math.max(8000,Math.floor(few*12/plain.cost));plain.slow=0}}else plain.slow=0;
      }
      // For testing a device: with #stars at the end of the address, how many stars it is
      // drawing and what a draw costs it.
      if(typeof location!=='undefined'&&/stars/.test(location.hash)){
        ctx.save();ctx.globalAlpha=1;ctx.font='12px ui-monospace,Menlo,Consolas,monospace';ctx.textAlign='center';ctx.textBaseline='bottom';
        const text=!m.ready?'making the stars':discDots.report()||`${(plain.shown||m.few).toLocaleString('en-US')} stars · ${plain.cost.toFixed(1)} ms · no graphics card`,wide=ctx.measureText(text).width+16;
        ctx.fillStyle='#000000b0';ctx.fillRect(w/2-wide/2,h-58,wide,22);ctx.fillStyle='#ffffff';ctx.fillText(text,w/2,h-41);ctx.restore();
      }
    }

    // Circles of fixed radius in the galactic plane give the scale and the tilt of the view.
    let sliding=false;
    ctx.save();ctx.lineWidth=.8;ctx.strokeStyle='#9fb3c8';
    for(const ring of rings){
      const size=ring.r*zl,alpha=between(size,34,1.25*largest)*notes;
      if(alpha<.02)continue;
      ctx.globalAlpha=alpha*.3;ctx.setLineDash([2,5]);trace(ring.path,zl);ctx.setLineDash([]);
      // Where the name sits: the point of the circle farthest toward the upper right that is in the frame. Found among
      // the path's points, then between its neighbors in eighths. The name does not jump to it: it stays on the circle
      // at a place of its own (a fraction of the way between two points) that slides along the circle toward it, and
      // fades as it nears the frame's edge, so that when the best place passes to another part of the circle (up to
      // a hundred pixels away) the name runs along the circle and does not change sides.
      const P=ring.path,n=P.length,at=u=>{
        const i=Math.floor(u),t=u-i,a=P[(i%n+n)%n],b=P[((i+1)%n+n)%n];
        return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
      };
      const width=ring.name.length*6.05+4;
      const captionAt=(x,y)=>{const dx=Math.max(-width-6,Math.min(6,w-6-width-x));return [x+dx-2,y-16,x+dx+width,y-2]};
      let here=null,best=null,bestU=-1;
      // The best place is in the full-strength zone (44 px in from the edges, 100 up from the foot); where the circle
      // has no point there, in the fading zone just outside it.
      for(const [inset,foot] of [[44,100],[24,80]]){
        here=v=>{const x=sunX+dot(v,right)*zl,y=sunY+dot(v,down)*zl;return onScreen(x,y,inset)&&y<h-foot&&!covered(captionAt(x,y))?[x,y]:null};
        for(let i=0;i<n;i++){const p=here(P[i]);if(p&&(!best||p[0]-p[1]*.4>best[0]-best[1]*.4)){best=p;bestU=i}}
        if(best){
          const centre=bestU;
          for(const side of [-1,1])for(let k=1;k<8;k++){
            const u=centre+side*k/8,p=here(at(u));
            if(p&&p[0]-p[1]*.4>best[0]-best[1]*.4){best=p;bestU=u}
          }
          break;
        }
      }
      // The two ends of the circle's visible arc can score nearly the same, and which is better flips from frame to
      // frame: the name keeps the place it is at while that is within thirty points of the best.
      if(best&&ring.on&&frame-ring.on.frame<=2){const c=here(at(ring.on.u));if(c&&c[0]-c[1]*.4>best[0]-best[1]*.4-30){best=c;bestU=ring.on.u}}
      let on=ring.on;
      if(!on||frame-on.frame>2){if(!best)continue;on=ring.on={u:bestU,frame}}
      // Within the full-strength zone (44 px in from the edges, 100 up from the foot) the name is as bright as
      // the ring's; it fades over the next 30 px toward the edge.
      const edge=u=>{const x=sunX+dot(at(u),right)*zl,y=sunY+dot(at(u),down)*zl;return [x,y,ease(Math.min(x-14,w-14-x,y-14,h-70-y)/30)]};
      if(best&&edge(on.u)[2]<.005){on.u=bestU;on.gen=(on.gen||0)+1}     // out of sight where it stands: the old name fades out there, a new one comes up at the new place
      else if(best){
        let d=bestU-on.u;d-=n*Math.round(d/n);
        if(step>0){
          // At most about 1,500 px a second along the circle, whatever its size.
          // (By the time that has really passed: frames drawn in the same instant, as a slider that fires several events
          // between two screen updates makes, do not add up to a faster slide.)
          const [x0,y0]=edge(on.u),[x1,y1]=edge(on.u+Math.sign(d||1)),pixels=Math.hypot(x1-x0,y1-y0)||1,most=390*spent/pixels;
          on.u+=Math.max(-most,Math.min(most,d*Math.min(1,spent*2.2)));
        }
        if(Math.abs(d)>.02)sliding=true;
      }
      on.frame=frame;
      const [lx,ly,inside]=edge(on.u);
      tag('\u0002'+ring.name+(on.gen||0),ring.name,null,lx,ly-9,alpha*.8*inside,'#aebfd2',6,false,[Math.max(-width-6,Math.min(6,w-6-width-lx)),0]);
    }
    ctx.restore();

    const shell=cloudOuter*z,cloudAlpha=ease((shell-40)/70)*(1-ease((cloudInner*z-.6*largest)/(.6*largest)));
    if(cloudAlpha>.02){
      const haze=ctx.createRadialGradient(sunX,sunY,0,sunX,sunY,shell);
      haze.addColorStop(0,'#9fb6d800');haze.addColorStop(cloudInner/cloudOuter,'#9fb6d800');haze.addColorStop(.12,'#9fb6d812');haze.addColorStop(.4,'#9fb6d810');haze.addColorStop(1,'#9fb6d800');
      ctx.save();ctx.globalAlpha=cloudAlpha;ctx.fillStyle=haze;ctx.fillRect(0,0,w,h);
      ctx.fillStyle='#c4d3ea';ctx.globalAlpha=cloudAlpha*.62;
      for(const v of cloud){const x=sunX+dot(v,right)*z,y=sunY+dot(v,down)*z;if(onScreen(x,y))ctx.fillRect(x,y,1.3,1.3)}
      ctx.restore();
      label('Oort cloud (predicted) · out to about 1.6 ly',sunX+Math.min(shell*.33,w*.22),sunY-Math.min(shell*.42,h*.3),cloudAlpha*notes,'#b9c8dc');
    }

    // Catalogued stars inside the sphere, down to the brightness limit for its size. Dimmer
    // stars drop out as the frame widens. The most luminous stay to the end.
    const starlight=ease(Math.log(reachLy/.3)/Math.log(8));
    if(starlight>.01){
      if(fullStars){
        readDeep(edge);
        if(faintBy!==faintTo){faintBy+=(faintTo-faintBy)*Math.min(1,Math.min(100,now-(lastFaint||now))/700);lastFaint=now;if(Math.abs(faintTo-faintBy)<.005)faintBy=faintTo;wake()}
        else lastFaint=0;
      }
      const soft=.5*edge,faintest=limit(edge/1.25)+faintBy,reference=Math.min(faintest,16),shrink=clamp(far*zl/300,.34,1);
      // Sizes run from the faintest star drawn to about the most luminous one this close,
      // so each scale has a few large stars among many small ones.
      // The stars round the Sun keep their own look far out into the galaxy, then close down
      // until each is one pixel on the sharpest screens (a third of a CSS pixel on a 3× phone),
      // the size of the model's own stars, and is one of them. Brandon, 2026-11-29, of the stars
      // round the Sun: "i want them to stay even longer until they are pixels on the highest
      // quality screens then they can blend in". They close down while the half-frame grows from
      // 14,000 to 50,000 light-years, about the whole disc. (They once settled from 3,500 to
      // 10,500, and before that from 5,500 to 16,500 to a larger dot.)
      const settled=ease(Math.log(edge/14000)/Math.log(50000/14000));
      const range=reference-clamp(2-2.9*Math.log10(edge/8),-7.5,2),sized=m=>{const size=(.95+4.6*Math.min(1.1,(reference-m)/range)**1.8)*shrink;return size+(Math.min(size,1/3)-size)*settled};
      const r0=right[0]*zl,r1=right[1]*zl,r2=right[2]*zl,d0=down[0]*zl,d1=down[1]*zl,d2=down[2]*zl;
      const own=!!ctx.direct&&typeof studioCanvas2D!=='undefined'&&studioCanvas2D.full('starcolor'),set=own?fineSprites():{sprites,points,rays};
      // A star past the end of starTone (one added to the catalog later, as #572's deeper shells
      // are) takes its ink's step of the 64: ink k is step 9k.
      const tone=own?i=>i<starTone.length?starTone[i]:starInk[i]*9:i=>starInk[i];
      ctx.save();
      const shellDt=shellAt?Math.min(100,now-shellAt):0;shellAt=now;
      for(const key in shellK)shellK[key]=Math.min(1,shellK[key]+shellDt/SHELL_FADE);
      for(const [from,to,born] of ranges){
       if(shellK[from]===undefined)shellK[from]=born===0?0:1;
       const arrival=ease(shellK[from]);if(arrival<1)wake();
       for(let i=from;i<to&&starDistance[i]<edge;i++){
        const magnitude=starMagnitude[i];if(magnitude>=faintest)continue;
        const x=sunX+starX[i]*r0+starY[i]*r1+starZ[i]*r2;if(x<-12||x>w+12)continue;
        const y=sunY+starX[i]*d0+starY[i]*d1+starZ[i]*d2;if(y<-12||y>h+12)continue;
        const size=sized(magnitude);
        // A star brightens over a magnitude and a half as the limit passes it, and over half
        // the sphere's radius as the sphere reaches it.
        const alpha=arrival*starlight*Math.min(1,(faintest-magnitude)/1.5)*Math.min(1,(edge-starDistance[i])/soft);
        // A small star is a square at least three quarters of a pixel wide; once settled it may
        // be as small as the model's, at their strength.
        if(size<1.75){const dot=Math.max(.75-(.75-1/3)*settled,size)*1.6;ctx.globalAlpha=alpha*Math.min(.95,.42+.45*size+.4*settled);ctx.drawImage(set.points[tone(i)],x-dot,y-dot,2*dot,2*dot)}
        else{
          ctx.globalAlpha=alpha;ctx.drawImage(set.sprites[tone(i)],x-size*2.6,y-size*2.6,size*5.2,size*5.2);
          if(size>3.4){const ray=size*4.5;ctx.globalAlpha=alpha*Math.min(1,(size-3.4)/2.5)*.85;ctx.drawImage(set.rays[tone(i)],x-ray,y-ray,2*ray,2*ray)}
        }
       }
      }
      // Name the nearest stars first, then the ones that are brightest in our sky.
      const named=[];
      for(const list of [starCatalog.names,extraNames])for(const [i,name,apparent] of list){
        if(starDistance[i]>=edge)break;
        const magnitude=starMagnitude[i];if(magnitude>=faintest-.3)continue;
        const x=sunX+starX[i]*r0+starY[i]*r1+starZ[i]*r2,y=sunY+starX[i]*d0+starY[i]*d1+starZ[i]*d2;
        if(!onScreen(x,y,20)||Math.hypot(x-sunX,y-sunY)<24)continue;
        const alpha=starlight*Math.min(1,(faintest-.3-magnitude)/1.5)*Math.min(1,(edge-starDistance[i])/soft);
        // Proxima sits beside Alpha Centauri at most scales, so the pair's name goes first.
        named.push({i,name,x,y,alpha,rank:edge<30?starDistance[i]+(name==='Proxima Centauri'?.3:0)-100:apparent});
      }
      named.sort((a,b)=>a.rank-b.rank);
      if(onSource)for(let n=0;n<Math.min(12,named.length);n++){
        const star=named[n];onSource(star.name,star.x,star.y,starDistance[star.i]/edge,star.alpha);
      }
      // Fewer names once the catalogued stars have shrunk to a small patch round the Sun.
      let written=0;const most=Math.min(narrow?7:14,Math.round(Math.min(edge,far)*zl/42));
      for(const star of named){
        if(written>=most)break;
        const i=star.i,size=sized(starMagnitude[i]);
        // The name comes with a stalk that drops from the star to the galactic plane.
        if(tag(i,star.name+' · '+lightYears(starDistance[i]),[starX[i],starY[i],starZ[i]],star.x,star.y,Math.min(1,star.alpha*2.2)*notes,'#d6e2d4',size+6,true))written++;
      }
      ctx.restore();
    }

    for(const arm of milkyWay.labels){
      const [fx,fy]=flat(arm.at),x=sunX+fx*zl,y=sunY+fy*zl;
      tag(arm.name,arm.name,arm.at,x,y,ease((sunToCentre*zl-150)/120)*notes,'#b8c7ee',4);
    }
    for(const mark of landmarks){
      const [fx,fy]=flat(mark.at),x=sunX+fx*zl,y=sunY+fy*zl,size=Math.hypot(fx,fy)*zl;
      const alpha=ease((2.3*reachLy-mark.d)/(.7*reachLy))*ease((size-26)/22)*notes;
      if(alpha<.02||!onScreen(x,y,8))continue;
      ctx.save();ctx.globalAlpha=alpha;ctx.strokeStyle='#e9c79a';ctx.lineWidth=1;
      ctx.beginPath();ctx.moveTo(x,y-4.5);ctx.lineTo(x+4.5,y);ctx.lineTo(x,y+4.5);ctx.lineTo(x-4.5,y);ctx.closePath();ctx.stroke();ctx.restore();
      tag(mark.name,mark.name+' · '+lightYears(mark.d),mark.at,x,y,alpha,'#ecd3ae',10);
    }

    // The planets, then the smaller bodies beyond them.
    const system=ease((30*z-3)/26),lanes=ease(Math.log(near*40/z)/Math.log(5));
    const outer=between(48*z,9,2.4*largest)*lanes;
    if(outer>.02){
      ctx.save();ctx.globalAlpha=outer*.55;ctx.fillStyle='#b9c6c9';
      for(const v of belt){const x=sunX+dot(v,right)*z,y=sunY+dot(v,down)*z;ctx.fillRect(x,y,1.1,1.1)}
      ctx.restore();
      label('Kuiper belt',sunX-46*z*.72-70,sunY+46*z*.3,outer*ease((48*z-90)/60),'#b9c6c9');
    }
    const detached=between(sedna.reach*z,16,5*largest);
    if(detached>.02){
      const [x,y]=flat(sedna.at);
      ctx.save();ctx.globalAlpha=detached*.5;ctx.strokeStyle='#d9a892';ctx.lineWidth=.9;trace(sedna.path,z);
      ctx.globalAlpha=detached;ctx.fillStyle=sedna.ink;ctx.beginPath();ctx.arc(sunX+x*z,sunY+y*z,sedna.size,0,tau);ctx.fill();ctx.restore();
      const [ax,ay]=flat(sedna.path[72]);
      label('Sedna’s orbit · farthest point 937 AU',sunX+ax*z+8,sunY+ay*z,detached*ease((sedna.reach*z-120)/80),'#e4bba8');
    }
    for(const probe of probes){
      const [fx,fy]=flat(probe.at),x=sunX+fx*z,y=sunY+fy*z,alpha=between(probe.distance*z,12,3.2*largest);
      if(alpha<.02)continue;
      ctx.save();ctx.globalAlpha=alpha*.5;ctx.strokeStyle='#bfe6a8';ctx.lineWidth=.8;ctx.setLineDash([3,4]);
      ctx.beginPath();ctx.moveTo(sunX,sunY);ctx.lineTo(x,y);ctx.stroke();ctx.setLineDash([]);
      ctx.globalAlpha=alpha;ctx.fillStyle='#d6f7c2';ctx.fillRect(x-1.5,y-1.5,3,3);ctx.restore();
      label(probe.name,x,y,alpha*ease((probe.distance*z-70)/50),'#d6f7c2',false,7);
    }
    // The interstellar visitors: the way each came in (faint), the way it has gone since
    // perihelion (brightening toward it, like a tail), and where it is today.
    for(const visitor of visitors){
      const [fx,fy]=flat(visitor.at),x=sunX+fx*z,y=sunY+fy*z,alpha=between(visitor.distance*z,14,3.2*largest);
      if(alpha<.02)continue;
      ctx.save();ctx.strokeStyle='#e6d3ff';ctx.lineCap='round';
      const points=visitor.path.map(p=>{const [px,py]=flat(p);return [sunX+px*z,sunY+py*z]}),n=points.length-1;
      ctx.globalAlpha=alpha*.2;ctx.lineWidth=.7;ctx.setLineDash([2,5]);ctx.beginPath();
      points.slice(0,visitor.inbound+1).forEach(([px,py],i)=>i?ctx.lineTo(px,py):ctx.moveTo(px,py));ctx.stroke();ctx.setLineDash([]);
      const bands=8,out=n-visitor.inbound;
      for(let b=0;b<bands;b++){
        const from=visitor.inbound+Math.floor(out*b/bands),to=visitor.inbound+Math.floor(out*(b+1)/bands),t=(b+1)/bands;
        ctx.globalAlpha=alpha*.8*t**1.7;ctx.lineWidth=.4+.8*t;ctx.beginPath();
        for(let i=from;i<=to;i++)i>from?ctx.lineTo(points[i][0],points[i][1]):ctx.moveTo(points[i][0],points[i][1]);
        ctx.stroke();
      }
      ctx.globalAlpha=alpha;ctx.fillStyle='#f1e6ff';ctx.beginPath();ctx.moveTo(x,y-2.8);ctx.lineTo(x+2.8,y);ctx.lineTo(x,y+2.8);ctx.lineTo(x-2.8,y);ctx.closePath();ctx.fill();ctx.restore();
      label(visitor.name,x,y,alpha*ease((visitor.distance*z-60)/50),'#e6d3ff',false,8);
    }
    if(system*lanes>.01||outer>.02){
      ctx.save();ctx.lineWidth=.9;
      for(const planet of planets){
        const size=planet.reach*z,shown=planet===pluto?outer:system*lanes;
        if(size<2||(size>14*largest&&planet!==earth))continue;
        const alpha=shown*ease((size-2)/10);if(alpha<.01)continue;
        ctx.globalAlpha=alpha*.5;ctx.strokeStyle='#c7d6cb';trace(planet.path,z);
        if(planet===earth)continue;
        const [fx,fy]=flat(planet.at),x=sunX+fx*z,y=sunY+fy*z;
        ctx.globalAlpha=alpha;ctx.fillStyle=planet.ink;ctx.beginPath();ctx.arc(x,y,planet.size,0,tau);ctx.fill();
        label(planet.name,x,y,alpha*ease((size-40)/40),'#d6e2d4',false,planet.size+6);
      }
      ctx.restore();
    }
    if(system*lanes>.01){
      // The Sun's true disc is smaller than a pixel at this scale, so its glow marks it.
      const core=Math.max(1.6,sunRadius*z),halo=core*4+16*system*lanes;
      if(onSource)onSource('Sun',sunX,sunY,.25,system*lanes);
      const glow=ctx.createRadialGradient(sunX,sunY,0,sunX,sunY,halo);
      glow.addColorStop(0,'#fff8e0');glow.addColorStop(.18,'#ffe2a0d0');glow.addColorStop(.5,'#ffb86a40');glow.addColorStop(1,'#ff9d5a00');
      ctx.save();ctx.globalAlpha=system*lanes;ctx.fillStyle=glow;ctx.fillRect(sunX-halo,sunY-halo,2*halo,2*halo);ctx.restore();
    }
    if(lanes*(1-beyond)>.01)studioScenes.sunMark(ctx,sunX,sunY,lanes*(1-beyond),1-system);

    const lunar=moonDistance*z,moonAlpha=ease((2.4*largest-lunar)/largest)*ease((lunar-5)/22);
    if(moonAlpha>.01){
      const [mx,my]=flat(moon);
      ctx.save();ctx.globalAlpha=moonAlpha*.5;ctx.strokeStyle='#c7d6cb';ctx.lineWidth=.9;trace(moonPath,z,earthAt[0],earthAt[1]);
      // Once the Moon's true disc is a few pixels across it is drawn lit, with its phase and its
      // near side's maria (moon.js); the Sun is effectively in the same direction from it as from
      // the Earth. Smaller than that it is a dot of at least 1.6 px.
      const trueR=.2727*earthRadius*z,moonR=Math.max(1.6,trueR);
      if(typeof studioMoon!=='undefined'&&trueR>2.2){
        const sunward=(n=>earth.at.map(v=>-v/n))(Math.hypot(...earth.at)||1),earthward=(n=>moon.map(v=>-v/n))(Math.hypot(...moon)||1);
        studioMoon.draw(ctx,earthAt[0]+mx*z,earthAt[1]+my*z,trueR,v=>screen(fromEquatorial(v)),screen(earthward),screen(sunward),moonAlpha);
      }else{ctx.globalAlpha=moonAlpha;ctx.fillStyle='#d9d6cc';ctx.beginPath();ctx.arc(earthAt[0]+mx*z,earthAt[1]+my*z,moonR,0,tau);ctx.fill()}
      ctx.restore();
      label('Moon',earthAt[0]+mx*z,earthAt[1]+my*z,moonAlpha*ease((lunar-60)/60),'#d6e2d4',true,8);
    }

    // The marks fade with the pull back itself, not with the slider's zoom.
    const radius=earthRadius*z,shown=earthRadius*reach/natural/globe;
    if(radius>.7){
      ctx.save();
      // The satellites stay until the geostationary ring (6.61 Earth radii out) has shrunk to
      // about 12 px across the frame's pull back; the low ones merge into a cloud well before
      // that (see worldAtlas.fold).
      // The globe has its own card surface (atlas.js), so it draws into the real canvas.
      worldAtlas.fold(ctx.direct?ctx.direct():ctx,w,h,{k:fold,x:earthAt[0],y:earthAt[1],r:radius*(1+.3*Math.sin(fold*Math.PI)),flat:sheet,marks:clamp((shown-.2)/.5),sky:clamp((6.61*shown*globe-12)/26),frame:rims*clamp(shown),view:[right,down,into],sunward:(n=>earth.at.map(v=>-v/n))(Math.hypot(...earth.at)||1)});
      ctx.restore();
    }
    const point=(1-clamp((radius-1.2)/1.6))*system;
    if(point>.01){
      ctx.save();ctx.globalAlpha=point;ctx.fillStyle=earth.ink;ctx.beginPath();ctx.arc(earthAt[0],earthAt[1],earth.size,0,tau);ctx.fill();ctx.restore();
    }
    label('Earth',earthAt[0],earthAt[1],(1-clamp((radius-4)/14))*system*ease((z-40)/40),'#d6e2d4',true,Math.max(radius,earth.size)+7);
    let fading=false;
    for(const [key,t] of tags){
      const want=t.frame===frame&&t.on?1:0;
      if(t.frame!==frame)t.alpha*=notes>0?1:0;
      t.shown+=clamp(want-t.shown,-step,step);
      if(t.shown<=0&&!want){tags.delete(key);continue}
      if(t.shown!==want)fading=true;
      if(t.tx!==undefined&&(t.dx!==t.tx||t.dy!==t.ty)){
        const k=Math.min(1,step*1.5);t.dx+=(t.tx-t.dx)*k;t.dy+=(t.ty-t.dy)*k;
        if(Math.abs(t.tx-t.dx)<.3&&Math.abs(t.ty-t.dy)<.3){t.dx=t.tx;t.dy=t.ty}else fading=true;
      }
      // A name never brightens or dims faster than it fades in (a star's name came up in two or three steps of the slider as its brightness rose).
      let alpha=t.alpha*t.shown;
      if(t.lvl!==undefined&&step>0){if(alpha>t.lvl+step*1.4){alpha=t.lvl+step*1.4;fading=true}else if(alpha<t.lvl-step*1.4){alpha=t.lvl-step*1.4;fading=true}}
      t.lvl=alpha;
      const x=t.v?sunX+dot(t.v,right)*zl:t.sx,y=t.v?sunY+dot(t.v,down)*zl:t.sy;
      if(alpha<.01)continue;
      if(t.stalk){
        const footX=sunX+(t.v[0]*right[0]+t.v[1]*right[1])*zl,footY=sunY+(t.v[0]*down[0]+t.v[1]*down[1])*zl;
        ctx.save();ctx.globalAlpha=alpha*.26;ctx.strokeStyle='#aebfd2';ctx.lineWidth=.7;
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(footX,footY);ctx.stroke();ctx.fillStyle='#aebfd2';ctx.fillRect(footX-1,footY-1,2,2);ctx.restore();
      }
      write(t.text,x+t.dx,y+t.dy,alpha,t.ink);
    }
    if(fading||sliding)wake();
    return distance(w/z);
  }
  // The finished galaxy, turning slowly, for the first shot of the reel. t runs 0 to 1.
  // The still posters call this with other trailing arguments, so only a real pose counts.
  const galaxy=(ctx,w,h,t,pose,turn)=>draw(ctx,w,h,0,1,null,.3*t,1+.1*t,0,pose?.normal?pose:null,Array.isArray(turn)?turn:null);
  // The disc's axis in the pull back's last frame, as screen right, screen down and depth.
  const discAxis=[second[0][2],second[1][2],second[2][2]];
  return {draw,galaxy,axis:discAxis,length,dots:discDots,onFrame(fn){wake=fn},
    span,finished,auPerLightYear,view:second,centre:centreAt,galaxies:otherGalaxies,picture,ownPicture,galaxyPictures,prewarm:key=>prewarm(key),beyond(k){beyond=clamp(k)}};
})();
