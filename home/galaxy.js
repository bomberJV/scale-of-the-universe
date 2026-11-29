// A model of the Milky Way's disc for the scales no star catalogue reaches: a bar, a disc, and
// four arms that are one logarithmic spiral turned a quarter turn each time. That is the
// standard four-fold model of the galaxy (Vallée 2017, arXiv:1711.05228: four arms, logarithmic,
// pitch about 13°), set here to pass the Sun where the Sagittarius and Perseus arms have been
// measured. The Sun sits between those two, where it is measured to be.
//
// The Sun's own arm, the Local arm, is not drawn. It is real but small, and it is not one of
// the four: every way of drawing it broke the picture. As a loose piece it was "a random block
// just inserted into the galaxy, not part of a spiral" (Brandon, 2026-11-25); joined to its
// neighbors it "ends in the middle of the galaxy"; as a smooth branch between them, "every other
// arm has no branches, yet the arm the solar system is on inexplicably branches off another arm
// for no reason" (2026-11-29). Asked where the Sun should sit, he chose between two arms, as
// measured. Do not draw the Local arm, a spur, a branch or any fifth piece without asking him.
//
// An earlier version also followed each arm's own fit to maser distances (Reid et al. 2019),
// kinks and all. He asked for it to be reworked from scratch: "it should look basically
// symmetrical". Do not bring back arm-by-arm fits.
//
// Each point stands for a great many stars. Coordinates are light-years from the Sun: x toward
// the galactic centre, y toward galactic longitude 90°, z toward the north galactic pole.
const milkyWay = (() => {
  const rad=Math.PI/180,tau=2*Math.PI;
  // Reid et al. adopt 8.15 kpc from the Sun to the centre. The page uses 26,700 light-years.
  const sunToCentre=26700,kpc=sunToCentre/8.15;
  let seed=90377;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  const normal=()=>Math.sqrt(-2*Math.log(1-random()))*Math.cos(tau*random());
  // Galactocentric radius [kpc] and azimuth [deg]: azimuth is 0 toward the Sun and grows in
  // the direction of rotation.
  const place=(R,azimuth,z=0)=>[sunToCentre-R*kpc*Math.cos(azimuth*rad),R*kpc*Math.sin(azimuth*rad),z*kpc];
  // Where the maser fits put two arms on the line from the centre through the Sun (Reid et al.
  // 2019, ApJ 885, 131, Table 2): Sagittarius 6.87 kpc from the centre, 1.28 inside the Sun, and
  // Perseus 10.07 kpc, 1.92 outside. A four-armed logarithmic spiral through both has a pitch
  // angle of 13.7°; Vallée's mean over many studies is 13.1° ± 0.6°.
  const inner=6.87,outerward=10.07,pitch=Math.log(outerward/inner)/(90*rad);
  const edge=15.5,barEnd=3.5;
  // Arm number `turn` at an azimuth: Sagittarius is 0, Perseus 1, Scutum–Centaurus −1, Norma −2.
  const spiral=turn=>azimuth=>inner*Math.exp(-(azimuth-90*turn)*rad*pitch);
  // An arm's centre line from 3 kpc out to the edge of the disc, a point every half degree,
  // outward (falling azimuth). The Norma arm's second turn is the arm beyond Perseus.
  const whole=turn=>{
    const path=[],R=spiral(turn),from=Math.floor(2*(90*turn+Math.log(inner/3)/pitch/rad))/2;
    for(let a=from;R(a)<=edge;a-=.5)path.push([R(a),a]);
    return path;
  };
  const at=(path,azimuth)=>path.find(point=>point[1]===azimuth).slice(0,2);
  const arms=[
    {name:'Norma arm',path:whole(-2)},
    {name:'Scutum–Centaurus arm',path:whole(-1)},
    {name:'Sagittarius arm',path:whole(0)},
    {name:'Perseus arm',path:whole(1)}
  ];
  [-30,48,-12,22].forEach((azimuth,i)=>{arms[i].label=at(arms[i].path,azimuth)});
  const points=[];
  // kind: 0 arm, 1 bright knot in an arm, 2 disc between the arms, 3 bar and bulge.
  const add=(v,kind,size)=>points.push([v[0],v[1],v[2],kind,size]);
  for(const arm of arms){
    // Arms widen with radius: 336 pc at the Sun's radius, 36 pc more per kiloparsec.
    for(let i=1;i<arm.path.length;i++){
      const [R,azimuth]=arm.path[i],length=R*.5*rad,taper=Math.min(1,(R-barEnd+.6)/1.2,(edge-R)/2.5);
      // 150 dots to the kiloparsec of arm (104 until 2026-11-29). The spiral has fewer turns than
      // the arm-by-arm fits had, so at the old rate it looked thin; Brandon chose this fuller one
      // from a picture of both: the other "feels dense like a real galaxy", and "i like C if we
      // can make it as realistic and true to what we expect as possible".
      let n=length*taper*150;n=Math.floor(n)+(random()<n%1?1:0);
      for(let k=0;k<n;k++){
        // Most points keep to the measured width of the arm. A fifth spread wider, as older stars do.
        const wide=random()<.2?2.6:1,width=Math.max(.15,.336+.036*(R-8.15))*wide,knot=wide===1&&random()<.014;
        add(place(R+normal()*width,azimuth+random()*.5,normal()*(knot?.04:.09)),knot?1:0,knot?1.2+.8*random():.72+1.05*random()**3);
      }
    }
  }
  // An exponential disc, scale length 2.6 kpc, about 300 pc thick. 10,000 dots (6,500 until
  // 2026-11-29), for the same reason as the arms' rate above.
  for(let i=0;i<10000;i++){
    const R=-2.6*Math.log((1-random())*(1-random()));
    if(R<2.2||R>edge+.5){i--;continue}
    add(place(R,360*random(),normal()*.3),2,.6+.6*random()**3);
  }
  // The long bar: half-length about 5 kpc, its near end 28° ahead of the line to the Sun.
  const barAngle=28*rad,along=[-Math.cos(barAngle),Math.sin(barAngle)],across=[Math.sin(barAngle),Math.cos(barAngle)];
  for(let i=0;i<6500;i++){
    const round=i%5<2,s=normal()*(round?.9:2.3),t=normal()*(round?.9:.62);
    add([sunToCentre+(s*along[0]+t*across[0])*kpc,(s*along[1]+t*across[1])*kpc,normal()*(round?.6:.4)*kpc],3,.65+1.1*random()**3);
  }
  // Close in, the neighborhood of the Sun is left to the cataloged stars: no model point within
  // 2,500 light-years of it, and fewer than the model has out to 6,500. That gap must close as
  // the frame widens, or the Sun sits in a hole in its own arm with a clump of cataloged stars
  // in the middle of it (Brandon, 2026-11-25: "the part of the galaxy we zoom out of seems like
  // a random block just inserted into the galaxy, not part of a spiral"). So no point is thrown
  // away: each carries `near`, the size of the gap (1 close in, 0 from far out) at which it
  // comes into the picture. Points that were always drawn have 1 or more.
  for(const point of points){const d=Math.hypot(point[0],point[1],point[2]);point.push(d>6500?2:Math.min(2,d/(2500+4000*random())))}
  const kept=points.sort((a,b)=>a[3]-b[3]);
  const count=kept.length,X=new Float32Array(count),Y=new Float32Array(count),Z=new Float32Array(count),size=new Float32Array(count),kind=new Uint8Array(count),near=new Float32Array(count);
  kept.forEach(([x,y,z,k,s,n],i)=>{X[i]=x;Y[i]=y;Z[i]=z;kind[i]=k;size[i]=s;near[i]=n});
  // Each arm's centre line, cut into short runs, for the light along it.
  const lanes=arms.flatMap(arm=>{
    const runs=[];
    for(let i=0;i+1<arm.path.length;i+=24){
      const run=arm.path.slice(i,i+25),R=run[Math.floor(run.length/2)][0];
      // An arm's light comes up from nothing at 3.1 kpc, inside the bar's reach. A run with none is left out.
      const strength=Math.min(1,(R-barEnd+.4)/1.4,(edge-R)/3.5);
      if(strength>0)runs.push({of:arm.name,at:run.map(([r,a])=>place(r,a)),strength,width:Math.max(.15,.336+.036*(R-8.15))*kpc});
    }
    return runs;
  });
  return {count,X,Y,Z,size,kind,near,sunToCentre,kpc,lanes,labels:arms.map(arm=>({name:arm.name,at:place(...arm.label)})),pitch:Math.atan(pitch)/rad};
})();
