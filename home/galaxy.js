// A model of the Milky Way's disc for the scales no star catalogue reaches: a bar, a disc, and
// four arms that are one logarithmic spiral turned a quarter turn each time. That is the
// standard four-fold model of the galaxy (Vallée 2017, arXiv:1711.05228: four arms, logarithmic,
// pitch about 13°), set here to pass the Sun where the Sagittarius and Perseus arms have been
// measured. The Sun's own arm, the Local arm, is one smooth branch between those two.
//
// An earlier version followed each arm's own fit to maser distances (Reid et al. 2019), kinks
// and all, and added the Local arm's measured pieces one at a time. Every round of that looked
// like a mess (Brandon, 2026-11-29: "u need to like rework it from scratch it should look
// basically symmetrical its been a mess every time"). Do not bring back arm-by-arm fits, loose
// segments or spurs without asking him.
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
  // The Local arm: one smooth branch that leaves the Sagittarius arm 88° ahead of the Sun, passes
  // the Sun and runs into the Perseus arm 72° behind it. `over` is how far across it has got,
  // from 0 on the Sagittarius arm's line to 1 on the Perseus arm's. The line goes through the
  // places where the arm has been measured:
  //   - 8.56 kpc from the centre on the Sun's own line, so the Sun is 0.4 kpc inside it, toward
  //     its inner edge (Reid et al. 2019: 8.53);
  //   - the star-forming regions between it and the Sagittarius arm (Xu et al. 2016, Sci. Adv.
  //     2, e1600878): 7.03 kpc at 24°, 6.62 at 32°;
  //   - Gaia's hot stars and young giants beyond the Sun (Poggio et al. 2021, A&A 651, A104;
  //     arXiv:2605.12603): about 10 kpc at −20°, 11.3 at −35°.
  // Where its ends meet the two arms has not been measured. Reid et al.'s masers toward Cygnus
  // lie up to 1 kpc outside this line; a line through them as well cannot be this smooth.
  const leaves=88,joins=-72,ease=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)};
  const over=azimuth=>ease((leaves-azimuth)/(leaves-joins));
  const local=azimuth=>spiral(over(azimuth))(azimuth);
  const branch=[];
  for(let a=leaves;a>=joins;a-=.5)branch.push([local(a),a]);
  // It is drawn at three quarters of the others' fullness: it forms stars about as fast as its
  // neighbors where that has been measured (Xu et al. 2013, ApJ 769, 15) but is much weaker in
  // Cepheids (Drimmel et al. 2024, arXiv:2406.09127). It thins to nothing where it lies on
  // another arm, so that the stars there are not counted twice.
  const fullness=.75,weight=branch.map(([,a])=>fullness*Math.min(1,Math.min(over(a),1-over(a))/.3));
  const at=(path,azimuth)=>path.find(point=>point[1]===azimuth).slice(0,2);
  const arms=[
    {name:'Norma arm',path:whole(-2)},
    {name:'Scutum–Centaurus arm',path:whole(-1)},
    {name:'Sagittarius arm',path:whole(0)},
    {name:'Perseus arm',path:whole(1)},
    {name:'Local arm',path:branch,weight}
  ];
  [-30,48,-12,22,-7].forEach((azimuth,i)=>{arms[i].label=at(arms[i].path,azimuth)});
  const points=[];
  // kind: 0 arm, 1 bright knot in an arm, 2 disc between the arms, 3 bar and bulge.
  const add=(v,kind,size)=>points.push([v[0],v[1],v[2],kind,size]);
  for(const arm of arms){
    // Arms widen with radius: 336 pc at the Sun's radius, 36 pc more per kiloparsec.
    for(let i=1;i<arm.path.length;i++){
      const [R,azimuth]=arm.path[i],length=R*.5*rad,taper=Math.min(1,(R-barEnd+.6)/1.2,(edge-R)/2.5)*(arm.weight?arm.weight[i]:1);
      let n=length*taper*104;n=Math.floor(n)+(random()<n%1?1:0);
      for(let k=0;k<n;k++){
        // Most points keep to the measured width of the arm. A fifth spread wider, as older stars do.
        const wide=random()<.2?2.6:1,width=Math.max(.15,.336+.036*(R-8.15))*wide,knot=wide===1&&random()<.014;
        add(place(R+normal()*width,azimuth+random()*.5,normal()*(knot?.04:.09)),knot?1:0,knot?1.2+.8*random():.72+1.05*random()**3);
      }
    }
  }
  // An exponential disc, scale length 2.6 kpc, about 300 pc thick.
  for(let i=0;i<6500;i++){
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
    // The Local arm's light is one run with rounded ends, each inside another arm's light: it
    // covers the stretch where the arm is at least two thirds as full as at its fullest.
    if(arm.weight){const keep=arm.weight.map((w,i)=>w>=fullness*2/3?i:-1).filter(i=>i>=0),run=arm.path.slice(keep[0],keep[keep.length-1]+1),R=run[Math.floor(run.length/2)][0];return [{of:arm.name,at:run.map(([r,a])=>place(r,a)),strength:fullness*Math.min(1,(R-barEnd+.4)/1.4,(edge-R)/3.5),width:Math.max(.15,.336+.036*(R-8.15))*kpc,round:true}]}
    const runs=[];
    for(let i=0;i+1<arm.path.length;i+=24){
      const run=arm.path.slice(i,i+25),R=run[Math.floor(run.length/2)][0];
      // An arm's light comes up from nothing at 3.1 kpc, inside the bar's reach. A run with none is left out.
      const strength=Math.min(1,(R-barEnd+.4)/1.4,(edge-R)/3.5);
      if(strength>0)runs.push({of:arm.name,at:run.map(([r,a])=>place(r,a)),strength,width:Math.max(.15,.336+.036*(R-8.15))*kpc});
    }
    return runs;
  });
  return {count,X,Y,Z,size,kind,near,sunToCentre,kpc,lanes,labels:arms.map(arm=>({name:arm.name,at:place(...arm.label)})),pitch:Math.atan(pitch)/rad,local:branch.map(([R,a])=>place(R,a))};
})();
