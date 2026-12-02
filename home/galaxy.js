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
  // The stars: about 600,000 points, most of them a fraction of a pixel across, so that the
  // galaxy reads as stars and not as dots that each stand for a crowd. Brandon, 2026-11-29: "Can
  // we make it so we actually have tons of stars instead of bright groups that represent
  // multiple". It cannot be a point for every star (the galaxy has a few hundred billion): each
  // still stands for several hundred thousand. `crowd` is how many points there are for each one
  // of the 43,000 chunky dots drawn before.
  const crowd=14;
  // A star's size in pixels: most near 0.3, one in five over 0.55, one in twenty-five over 1,
  // many faint to few bright as among real stars. The young stars along the middle of an arm
  // run a little brighter.
  const star=()=>.3+.9*random()**6,bright=()=>.3+random()**5;
  // An arm's width, either way from its centre line [kpc], at a distance R from the centre. Arms
  // widen outward. The young stars keep to the narrow line that star-forming regions trace:
  // 336 pc at the Sun's radius and 36 pc more per kiloparsec (Reid et al. 2019's maser fits).
  // The rest of an arm's stars spread as wide as arms are in visible light in galaxies like
  // ours: on average 0.14 of the optical radius across, widening outward (Savchenko et al. 2020,
  // r band, w = 0.24 R − 0.02 R25, w being the sum of the two half-widths of exp(−x²/w²) on
  // either side). With the Milky Way's optical radius of 13.4 kpc (Goodwin et al. 1998) that is
  // about 600 pc at the Sun's radius, nearly twice the young stars' width. Brandon, 2026-11-29:
  // "maybe they can be broader (if you think that would be accurate)".
  const young=R=>Math.max(.15,.336+.036*(R-8.15)),seen=R=>Math.max(young(R),(.239*R-.268)/(2*Math.SQRT2));
  // Making them takes a few tenths of a second, too long to hold up a page that is loading, so
  // it is done in steps: `make` stops after every few thousand points, a timer runs it a few
  // milliseconds at a time once the page is up, and whoever needs the stars first (stars()
  // below) runs whatever is left.
  function* make(){
  // kind: 0 arm, 1 bright knot in an arm, 2 disc between the arms, 3 bar and bulge.
  let room=16500*crowd;
  for(const arm of arms)for(let i=1;i<arm.path.length;i++)room+=Math.ceil(arm.path[i][0]*.5*rad*150*crowd)+1;
  let X=new Float32Array(room),Y=new Float32Array(room),Z=new Float32Array(room),size=new Float32Array(room),kind=new Uint8Array(room),count=0;
  // A point by its distance from the centre [kpc], azimuth [deg] and height [kpc].
  const add=(R,azimuth,z,k,s)=>{const a=azimuth*rad;X[count]=sunToCentre-R*Math.cos(a)*kpc;Y[count]=R*Math.sin(a)*kpc;Z[count]=z*kpc;kind[count]=k;size[count++]=s};
  for(const arm of arms){
    for(let i=1;i<arm.path.length;i++){
      const [R,azimuth]=arm.path[i],length=R*.5*rad,taper=Math.min(1,(R-barEnd+.6)/1.2,(edge-R)/2.5);
      // 150 × crowd points to the kiloparsec of arm. (150, not the first 104: the spiral has
      // fewer turns than the arm-by-arm fits had, and he chose the fuller one from a picture.)
      let n=length*taper*150*crowd;n=Math.floor(n)+(random()<n%1?1:0);
      for(let k=0;k<n;k++){
        // Nearly half are young and keep to the narrow line; the rest spread to the arm's width
        // in visible light. Among the young, about one in four hundred is a bright knot, a
        // star-forming region: as many knots as before.
        const fresh=random()<.45,knot=fresh&&random()<.025/crowd;
        add(R+normal()*(fresh?young(R):seen(R)),azimuth+random()*.5,normal()*(knot?.04:.09),knot?1:0,knot?1.2+.8*random():fresh?bright():star());
      }
      if(i%8===0)yield;
    }
  }
  // An exponential disc, scale length 2.6 kpc, about 300 pc thick.
  for(let i=0;i<10000*crowd;i++){
    const R=-2.6*Math.log((1-random())*(1-random()));
    if(R<2.2||R>edge+.5){i--;continue}
    add(R,360*random(),normal()*.3,2,.9*star());
    if(i%4000===0)yield;
  }
  // The long bar: half-length about 5 kpc, its near end 28° ahead of the line to the Sun.
  const barAngle=28*rad,along=[-Math.cos(barAngle),Math.sin(barAngle)],across=[Math.sin(barAngle),Math.cos(barAngle)];
  for(let i=0;i<6500*crowd;i++){
    const round=i%5<2,s=normal()*(round?.9:2.3),t=normal()*(round?.9:.62);
    X[count]=sunToCentre+(s*along[0]+t*across[0])*kpc;Y[count]=(s*along[1]+t*across[1])*kpc;Z[count]=normal()*(round?.6:.4)*kpc;kind[count]=3;size[count++]=star();
    if(i%4000===0)yield;
  }
  // The points are put in a shuffled order with the knots first, so that the first so-many are a
  // fair sample of the whole galaxy. Where there is no graphics card to draw them all, the first
  // `few` are drawn, larger (see journey.js).
  const swap=(i,j)=>{
    let held=X[i];X[i]=X[j];X[j]=held;held=Y[i];Y[i]=Y[j];Y[j]=held;held=Z[i];Z[i]=Z[j];Z[j]=held;
    held=size[i];size[i]=size[j];size[j]=held;held=kind[i];kind[i]=kind[j];kind[j]=held;
  };
  let knots=0;
  for(let i=0;i<count;i++)if(kind[i]===1)swap(i,knots++);
  for(let i=count-1;i>knots;i--){swap(i,knots+Math.floor(random()*(i-knots+1)));if(i%20000===0)yield}
  X=X.subarray(0,count);Y=Y.subarray(0,count);Z=Z.subarray(0,count);size=size.subarray(0,count);kind=kind.subarray(0,count);
  // Close in, the neighborhood of the Sun is left to the cataloged stars: no model point within
  // 2,500 light-years of it, and fewer than the model has out to 6,500. That gap must close as
  // the frame widens, or the Sun sits in a hole with a clump of cataloged stars in the middle of
  // it (Brandon, 2026-11-25: "the part of the galaxy we zoom out of seems like a random block
  // just inserted into the galaxy, not part of a spiral"). So no point is thrown away: each
  // carries `near`, the size of the gap (1 close in, 0 from far out) at which it comes into the
  // picture. Points that are always drawn have 1 or more.
  const near=new Float32Array(count);
  for(let i=0;i<count;i++){const d=Math.sqrt(X[i]*X[i]+Y[i]*Y[i]+Z[i]*Z[i]);near[i]=d>6500?2:Math.min(2,d/(2500+4000*random()));if(i%50000===0)yield}
  return {count,few:Math.min(count,45000),X,Y,Z,size,kind,near};
  }
  // More of them, for a device with power to spare (see journey.js): each call to more() makes
  // another set as large as the first, in the background, and adds it to `extras` when it is
  // done. A set's order is shuffled like the first's, and its bright knots are made ordinary
  // stars, so that the galaxy has as many knots however many sets are drawn.
  const extras=[];let adding=false;
  const more=then=>{
    if(adding||!made||typeof setTimeout!=='function')return;
    adding=true;const another=make();
    const tick=()=>{
      const until=performance.now()+6;let next;
      do next=another.next();while(!next.done&&performance.now()<until);
      if(!next.done){setTimeout(tick,24);return}
      const set=next.value;
      for(let i=0;i<set.count;i++)if(set.kind[i]===1){set.kind[i]=0;set.size[i]=star()}
      extras.push(set);adding=false;if(then)then();
    };
    setTimeout(tick,0);
  };
  let made=null;const making=make();
  const step=()=>{const next=making.next();if(next.done)made=next.value};
  const stars=()=>{while(!made)step();return made};
  if(typeof setTimeout==='function'&&typeof performance!=='undefined'){
    // (The scale page holds the building while its camera is moving near the ground: scale/app.js.)
    const tick=()=>{if(globalThis.studioHold&&globalThis.studioHold()){setTimeout(tick,250);return}const until=performance.now()+6;while(!made&&performance.now()<until)step();if(!made)setTimeout(tick,24)};
    setTimeout(tick,400);
  }
  // Each arm's centre line, cut into short runs, for the light along it: `width` is the young
  // stars' line and `broad` the arm's width in visible light, both in light-years either way.
  const lanes=arms.flatMap(arm=>{
    const runs=[];
    for(let i=0;i+1<arm.path.length;i+=24){
      const run=arm.path.slice(i,i+25),R=run[Math.floor(run.length/2)][0];
      // An arm's light comes up from nothing at 3.1 kpc, inside the bar's reach. A run with none is left out.
      const strength=Math.min(1,(R-barEnd+.4)/1.4,(edge-R)/3.5);
      if(strength>0)runs.push({of:arm.name,at:run.map(([r,a])=>place(r,a)),strength,width:young(R)*kpc,broad:seen(R)*kpc});
    }
    return runs;
  });
  return {get count(){return stars().count},get few(){return stars().few},get X(){return stars().X},get Y(){return stars().Y},get Z(){return stars().Z},get size(){return stars().size},get kind(){return stars().kind},get near(){return stars().near},get ready(){return !!made},extras,more,crowd,sunToCentre,kpc,lanes,labels:arms.map(arm=>({name:arm.name,at:place(...arm.label)})),pitch:Math.atan(pitch)/rad};
})();
