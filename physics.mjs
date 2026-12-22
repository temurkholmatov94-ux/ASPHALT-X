// World units are metres, speeds are m/s, heading is clockwise from -Z.
export const STEP = 1 / 120;
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const CITY = { spacing: 80, roadWidth: 24, edge: 174 };
export function newVehicle(x = 0, z = 4, heading = 0) {
  return {x, z, heading, speed: 0, steer: 0, slip: 0, nitro: 100, distance: 0,
    halfWidth: 1.05, halfLength: 1.95, wheelbase: 2.5, drifting: false, boosting: false,
    throttle: 0, brakePressure: 0, reverseHold: 0, boostLocked: false,
    yawRate: 0, longitudinalAccel: 0, lateralAccel: 0, grip: 1,
    suspension: {pitch: 0, roll: 0, heave: 0, pitchRate: 0, rollRate: 0, heaveRate: 0}};
}
export function box(x, z, width, length, heading = 0, type = 'wall') {
  return {x, z, halfWidth: width / 2, halfLength: length / 2, heading, type};
}
// Separating axis theorem for two oriented rectangular footprints.
export function overlaps(a, b) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const ac = Math.cos(a.heading), as = Math.sin(a.heading);
  const bc = Math.cos(b.heading), bs = Math.sin(b.heading);
  const dot = ac * bc + as * bs, cross = as * bc - ac * bs;
  const c = Math.abs(dot), s = Math.abs(cross);
  return Math.abs(dx * ac + dz * as) < a.halfWidth + b.halfWidth*c + b.halfLength*s &&
    Math.abs(dx * as - dz * ac) < a.halfLength + b.halfWidth*s + b.halfLength*c &&
    Math.abs(dx * bc + dz * bs) < b.halfWidth + a.halfWidth*c + a.halfLength*s &&
    Math.abs(dx * bs - dz * bc) < b.halfLength + a.halfWidth*s + a.halfLength*c;
}
export class CollisionGrid {
  constructor(cell = 32) { this.cell = cell; this.buckets = new Map(); this.size = 0; }
  keys(x,z,r,callback) {
    const c=this.cell;
    for(let i=Math.floor((x-r)/c);i<=Math.floor((x+r)/c);i++)
      for(let j=Math.floor((z-r)/c);j<=Math.floor((z+r)/c);j++) callback(i+','+j);
  }
  add(item) {
    this.size++;
    this.keys(item.x,item.z,Math.hypot(item.halfWidth,item.halfLength),key=>{
      if(!this.buckets.has(key))this.buckets.set(key,[]);
      this.buckets.get(key).push(item);
    });
    return item;
  }
  hit(body) {
    let hit=null;
    this.keys(body.x,body.z,Math.hypot(body.halfWidth,body.halfLength),key=>{
      if(hit)return;
      for(const object of this.buckets.get(key)||[]) if(overlaps(body,object)){hit=object;break;}
    });
    return hit;
  }
}
// Move in short swept increments; rejected poses never modify the vehicle.
// Rotation is swept too, preventing the nose/tail clipping on tight turns.
export function moveVehicle(body, dx, dz, dHeading, hitTest) {
  const travel = Math.hypot(dx,dz);
  const steps = Math.max(1,Math.ceil((travel+Math.abs(dHeading)*Math.hypot(body.halfWidth,body.halfLength))/.18));
  const startX=body.x,startZ=body.z;
  const candidate={...body};
  for(let i=0;i<steps;i++){
    candidate.x=body.x+dx/steps;candidate.z=body.z+dz/steps;candidate.heading=body.heading+dHeading/steps;
    const hit=hitTest(candidate);
    if(hit)return {hit, distance: Math.hypot(body.x-startX,body.z-startZ)};
    body.x=candidate.x;body.z=candidate.z;body.heading=candidate.heading;
  }
  return {hit:null,distance:Math.hypot(body.x-startX,body.z-startZ)};
}
// Arcade handling with a friction-budgeted bicycle model. Longitudinal and
// lateral acceleration are in m/s²; the suspension is a visual spring/damper.
const G = 9.81;
const approach = (from,to,rate,dt) => from+(to-from)*(1-Math.exp(-rate*dt));
function spring(s,key,target,dt,frequency,damping) {
  const rate=key+'Rate';
  s[rate]+=(frequency*frequency*(target-s[key])-2*damping*frequency*s[rate])*dt;
  s[key]+=s[rate]*dt;
}
function updateSuspension(v,dt,impact=0) {
  const s=v.suspension;
  // Acceleration lifts the nose; braking dives it. A right turn loads left tyres.
  if(impact>1.5){s.heaveRate-=Math.min(.8,impact*.025);s.pitchRate-=Math.min(.8,impact*.035);}
  const pitch=clamp(v.longitudinalAccel*.0058,-.08,.08);
  const roll=clamp(v.lateralAccel*.006,-.085,.085);
  const heave=-Math.min(.045,Math.abs(v.longitudinalAccel)*.0018+Math.abs(v.lateralAccel)*.0016);
  spring(s,'pitch',pitch,dt,15,.75);
  spring(s,'roll',roll,dt,14,.77);
  spring(s,'heave',heave,dt,19,.72);
}
export function steeringAngle(v,stats) {
  const speed=Math.abs(v.speed);
  return v.steer*clamp(.62*stats.handling,.43,.69)/(1+speed*.027+speed*speed*.00135);
}
// Ackermann geometry: the front tyre on the inside of a bend steers farther.
export function frontWheelAngle(v,stats,side,trackWidth=1.7) {
  const center=steeringAngle(v,stats);
  if(Math.abs(center)<1e-7)return center;
  const radius=v.wheelbase/Math.tan(Math.abs(center));
  const localRadius=Math.max(.25,radius-Math.sign(center)*side*trackWidth/2);
  return Math.sign(center)*Math.atan(v.wheelbase/localRadius);
}
// Project the actual swept rigid-body motion onto each tyre's rolling axis.
// Wheel offsets are in metres; x positive is right, z positive is rearward.
export function wheelTravel(before,after,x,z,steer=0) {
  const yaw=after.heading-before.heading;
  const mid=before.heading+yaw/2;
  const dx=after.x-before.x,dz=after.z-before.z;
  const forward=dx*Math.sin(mid)-dz*Math.cos(mid)-yaw*x;
  const lateral=dx*Math.cos(mid)+dz*Math.sin(mid)-yaw*z;
  return forward*Math.cos(steer)+lateral*Math.sin(steer);
}
export function stepVehicle(v,input,stats,dt,hitTest) {
  const throttle=!!input.gas&&!input.brake,brake=!!input.brake;
  const steerTarget=clamp(input.steer||0,-1,1);
  v.steer=approach(v.steer,steerTarget,steerTarget?10:13,dt);
  v.throttle=approach(v.throttle,throttle?1:0,throttle?9:14,dt);
  v.brakePressure=approach(v.brakePressure,brake?1:0,brake?17:14,dt);
  const max=stats.topSpeed/3.6,oldSpeed=v.speed;
  const availableGrip=clamp(1.16*stats.handling,.96,1.55)*G;
  const boostInput=!!input.nitro;
  if(!boostInput)v.boostLocked=false;
  v.boosting=boostInput&&!v.boostLocked&&throttle&&v.speed>=3&&v.nitro>0;
  if(v.boosting){v.nitro=Math.max(0,v.nitro-30*dt);if(v.nitro===0){v.boostLocked=true;v.boosting=false;}}
  else if(!boostInput)v.nitro=Math.min(100,v.nitro+8*dt);
  const absBefore=Math.abs(v.speed);
  const drag=.5+.038*absBefore+.00065*absBefore*absBefore;
  if(brake) {
    if(v.speed>.02){
      v.speed=Math.max(0,v.speed-availableGrip*.94*v.brakePressure*dt);
      if(v.speed<.02)v.speed=0;
      v.reverseHold=0;
    }else{
      v.reverseHold+=dt;
      if(v.reverseHold>.28)v.speed=Math.max(-8,v.speed-4.1*v.brakePressure*dt);
      else v.speed=0;
    }
  }else if(throttle){
    v.reverseHold=0;
    if(v.speed<0)v.speed=Math.min(0,v.speed+availableGrip*.92*v.throttle*dt);
    else {
      const power=clamp(stats.accel*.111,6,16)*v.throttle;
      const ratio=clamp(v.speed/max,0,1);
      // Net engine acceleration tapers towards the advertised top speed.
      // Reserve friction for steering instead of allocating all grip to throttle.
      const engine=power*Math.max(.025,1-ratio**1.65);
      const traction=availableGrip*(.93-.28*v.steer*v.steer);
      const drive=Math.min(traction+(v.boosting?availableGrip*.24:0),engine+(v.boosting?6.4:0));
      v.speed=Math.min(max+(v.boosting?10:Math.max(0,v.speed-max)),v.speed+drive*dt);
    }
  }else{
    v.reverseHold=0;
    v.speed=Math.sign(v.speed)*Math.max(0,absBefore-drag*dt);
  }
  if(!v.boosting&&v.speed>max)v.speed=Math.max(max,v.speed-8*dt);
  v.speed=clamp(v.speed,-8,max+10);
  const absSpeed=Math.abs(v.speed);
  v.longitudinalAccel=(v.speed-oldSpeed)/dt;
  v.drifting=!!input.drift&&v.speed>11&&Math.abs(v.steer)>.15&&!brake;
  // A tyre has a finite grip budget; heavy throttle or braking reduces cornering
  // grip. Handbrake drift deliberately relaxes lateral stability.
  const gripUse=clamp(Math.abs(v.longitudinalAccel)/availableGrip,0,.95);
  const lateralLimit=availableGrip*Math.sqrt(1-gripUse*gripUse)*(v.drifting?.78:1);
  v.grip=clamp(lateralLimit/(G*1.16),0,1.5);
  const desiredYaw=v.speed/v.wheelbase*Math.tan(steeringAngle(v,stats))*(v.drifting?1.25:1);
  const maxYaw=lateralLimit/Math.max(absSpeed,2);
  const targetYaw=clamp(desiredYaw,-maxYaw,maxYaw);
  v.yawRate=absSpeed<.04?0:approach(v.yawRate,targetYaw,v.drifting?5:12,dt);
  v.yawRate=clamp(v.yawRate,-maxYaw,maxYaw);
  const slipTarget=v.drifting?-v.steer*absSpeed*.24*stats.drift:clamp(-v.yawRate*absSpeed*.042,-1.8,1.8);
  v.slip=absSpeed<.04?0:approach(v.slip,slipTarget,v.drifting?3.7:9,dt);
  v.lateralAccel=v.yawRate*v.speed;
  const yaw=v.yawRate*dt;
  const mid=v.heading+yaw*.5;
  const dx=(Math.sin(mid)*v.speed+Math.cos(mid)*v.slip)*dt;
  const dz=(-Math.cos(mid)*v.speed+Math.sin(mid)*v.slip)*dt;
  const result=moveVehicle(v,dx,dz,yaw,hitTest);
  v.distance+=result.distance;
  if(result.hit){
    const impact=absSpeed;v.speed=0;v.slip=0;v.yawRate=0;v.lateralAccel=0;v.boosting=false;
    // Keep suspension response bounded even though the solid collider stops the body.
    v.longitudinalAccel=-Math.sign(oldSpeed||1)*Math.min(availableGrip*1.4,impact*2);
    updateSuspension(v,dt,impact);
    return {...result,impact};
  }
  updateSuspension(v,dt);
  return {...result,impact:0};
}
export function fixedClock(step=STEP,maxFrame=.1) {
  let accumulator=0;
  return {reset(){accumulator=0;},advance(dt,update){
    accumulator+=clamp(Number.isFinite(dt)?dt:0,0,maxFrame);
    let ticks=0;
    while(accumulator+1e-10>=step){update(step);accumulator-=step;ticks++;}
    return ticks;
  }};
}

// The traffic model advances on the same deterministic clock as the player.
// Routes use lane-centre straights connected by circular arcs, never teleporting
// between headings or traversing sidewalks.
export function trafficSignal(time,x,z,axis) {
  const phase=((time+2*((Math.abs(Math.round(x/CITY.spacing))+Math.abs(Math.round(z/CITY.spacing)))%3))%26+26)%26;
  if(axis==='z')return phase<10?'green':phase<12?'amber':'red';
  return phase>=13&&phase<23?'green':phase>=23&&phase<25?'amber':'red';
}
const wrapDistance=(value,length)=>((value%length)+length)%length;
export function roundedRoute(nodes,lane=3.4,radius=7) {
  if(nodes.length<4)throw new Error('Traffic route must be closed');
  const direction=(a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],m=Math.hypot(dx,dz);if(!m)throw new Error('Duplicate route node');return [dx/m,dz/m];};
  const right=([dx,dz])=>[-dz,dx],mul=([x,z],n)=>[x*n,z*n],add=([x,z],[u,v])=>[x+u,z+v];
  const corners=nodes.map((p,i)=>{
    const incoming=direction(nodes[(i+nodes.length-1)%nodes.length],p),outgoing=direction(p,nodes[(i+1)%nodes.length]);
    const turn=Math.sign(incoming[0]*outgoing[1]-incoming[1]*outgoing[0]);
    if(!turn||Math.abs(incoming[0]*outgoing[0]+incoming[1]*outgoing[1])>.01)throw new Error('Route corners must be right angles');
    const q=add(add(p,mul(right(incoming),lane)),mul(right(outgoing),lane));
    const entry=add(q,mul(incoming,-radius)),exit=add(q,mul(outgoing,radius));
    const center=add(entry,mul(right(incoming),radius*turn));
    return {entry,exit,center,turn,incoming,outgoing};
  });
  const segments=[],stops=[];let length=0;
  for(let i=0;i<corners.length;i++){
    const c=corners[i],next=corners[(i+1)%corners.length];
    const start=c.exit,end=next.entry,dir=direction(start,end);
    const distance=Math.hypot(end[0]-start[0],end[1]-start[1]);
    if(distance<1)throw new Error('Traffic corner radius too large');
    const axis=dir[0]?'x':'z',k=axis==='x'?0:1,other=1-k;
    // Stop the centre of the car just behind the painted stop line.
    for(let j=-2;j<=2;j++){
      const crossing=j*CITY.spacing,along=(crossing-start[k])*dir[k];
      const at=along-18.8;
      if(at>0&&at<=distance)stops.push({distance:length+at,axis,x:k===0?crossing:Math.round(start[other]/CITY.spacing)*CITY.spacing,z:k===1?crossing:Math.round(start[other]/CITY.spacing)*CITY.spacing});
    }
    segments.push({start: length,length:distance,from:start,dir,curvature:0});length+=distance;
    segments.push({start:length,length:radius*Math.PI/2,center:next.center,angle:Math.atan2(next.entry[1]-next.center[1],next.entry[0]-next.center[0]),turn:next.turn,radius,curvature:next.turn/radius});
    length+=radius*Math.PI/2;
  }
  return {length,segments,stops};
}
export function sampleRoute(route,progress) {
  const distance=wrapDistance(progress,route.length),seg=route.segments.find(s=>distance<s.start+s.length)||route.segments.at(-1),d=distance-seg.start;
  if(!seg.curvature)return {x:seg.from[0]+seg.dir[0]*d,z:seg.from[1]+seg.dir[1]*d,heading:Math.atan2(seg.dir[0],-seg.dir[1]),curvature:0,untilTurn:seg.length-d};
  const angle=seg.angle+seg.turn*d/seg.radius,dx=-Math.sin(angle)*seg.turn,dz=Math.cos(angle)*seg.turn;
  return {x:seg.center[0]+Math.cos(angle)*seg.radius,z:seg.center[1]+Math.sin(angle)*seg.radius,heading:Math.atan2(dx,-dz),curvature:seg.curvature,untilTurn:0};
}
export function trafficFleet() {
  const s=CITY.spacing,loops=[
    [[0,0],[s,0],[s,s],[0,s]],
    [[-s,-s],[0,-s],[0,0],[-s,0]],
    [[-2*s,-2*s],[2*s,-2*s],[2*s,2*s],[-2*s,2*s]]
  ];
  const fleet=[];
  for(let i=0;i<loops.length;i++)for(const reverse of [false,true]){
    const route=roundedRoute(reverse?[...loops[i]].reverse():loops[i]);
    const count=i===2?2: (reverse?1:2);
    for(let j=0;j<count;j++){
      const progress=route.length*(j/count+.13+(reverse?.17:0));
      fleet.push({route,progress,initialProgress:progress,body:{...box(0,0,2.05,3.95,0,'traffic'),...sampleRoute(route,progress)},speed:8,pace:11+(fleet.length%3)*1.5,braking:false,steering:0,travel:0,reason:'cruise'});
    }
  }
  return fleet;
}
export function resetTraffic(car){
  car.progress=car.initialProgress;Object.assign(car.body,sampleRoute(car.route,car.progress));car.speed=8;car.braking=false;car.steering=0;car.travel=0;car.reason='cruise';
}
export function stepTraffic(fleet,player,dt,time,staticHit=()=>null) {
  for(const car of fleet){
    const pose=sampleRoute(car.route,car.progress);
    const ahead=pose.untilTurn,cornerSpeed=7.0;
    let target=Math.min(car.pace,Math.sqrt(cornerSpeed**2+2*3.8*ahead)),stop=Infinity,reason='cruise';
    for(const marker of car.route.stops){
      const gap=wrapDistance(marker.distance-car.progress,car.route.length);
      if(gap>Math.max(32,car.speed**2/8+6))continue;
      const signal=trafficSignal(time,marker.x,marker.z,marker.axis);
      if(signal==='red'||(signal==='amber'&&gap>car.speed**2/9+.6)){
        if(gap<stop){stop=gap;reason='signal';}
      }
    }
    if(Number.isFinite(stop))target=Math.min(target,Math.sqrt(Math.max(0,2*4.0*(stop-.03))));
    // A forward corridor anticipates stopped cars and the player; final
    // oriented-box validation also prevents intersection and turning overlap.
    const sin=Math.sin(pose.heading),cos=Math.cos(pose.heading);
    const blockers=[player,...fleet.filter(c=>c!==car).map(c=>c.body)].filter(Boolean);
    for(const other of blockers){
      const dx=other.x-car.body.x,dz=other.z-car.body.z,along=dx*sin-dz*cos,lateral=Math.abs(dx*cos+dz*sin);
      if(along<=0||along>38||lateral>other.halfWidth+car.body.halfWidth+.8)continue;
      // Use the other vehicle's projected oriented footprint, not its centre.
      const rel=other.heading-pose.heading;
      const bumper=along-car.body.halfLength-Math.abs(Math.cos(rel))*other.halfLength-Math.abs(Math.sin(rel))*other.halfWidth-2.4;
      if(bumper<stop){target=Math.min(target,Math.sqrt(2*4.2*Math.max(0,bumper)));reason='vehicle';}
    }
    const oldSpeed=car.speed;
    car.speed=Math.max(0,oldSpeed+clamp(target-oldSpeed,-6*dt,2.7*dt));
    let travel=Math.min(car.speed*dt,Math.max(0,stop-.0001));
    const next=sampleRoute(car.route,car.progress+travel);
    const candidate={...car.body,...next};
    if(travel>0&&(staticHit(candidate)||blockers.some(b=>overlaps(candidate,b)))){
      travel=0;car.speed=0;reason='yield';
    }else if(travel<car.speed*dt-.00001)car.speed=0;
    car.progress=wrapDistance(car.progress+travel,car.route.length);
    Object.assign(car.body,sampleRoute(car.route,car.progress));
    car.travel+=travel;car.braking=car.speed<oldSpeed-.015||car.speed<.15;car.reason=reason;
    car.steering=approach(car.steering,Math.atan(car.body.curvature*2.4),12,dt);
  }
}
export const newDamage=()=>({front:0,rear:0,left:0,right:0});
export function damageCondition(damage) {
  const values=Object.values(damage);return clamp(1-values.reduce((a,b)=>a+b,0)*.18-Math.max(...values)*.18,.12,1);
}
export function impactDamage(damage,body,hit,impact) {
  if(!hit||!Number.isFinite(impact)||impact<3)return null;
  const dx=hit.x-body.x,dz=hit.z-body.z,c=Math.cos(body.heading),s=Math.sin(body.heading);
  // Find the nearest point of the struck rectangle to the vehicle centre.
  const hc=Math.cos(hit.heading||0),hs=Math.sin(hit.heading||0);
  const lx=clamp(-dx*hc-dz*hs,-hit.halfWidth,hit.halfWidth),lz=clamp(dx*hs-dz*hc,-hit.halfLength,hit.halfLength);
  const wx=dx+lx*hc-lz*hs,wz=dz+lx*hs+lz*hc;
  const localX=wx*c+wz*s,localZ=-wx*s+wz*c;
  const zone=Math.abs(localX/body.halfWidth)>Math.abs(localZ/body.halfLength)?(localX>0?'right':'left'):(localZ>0?'rear':'front');
  const amount=clamp((impact-2)/28,.025,.80);
  damage[zone]=clamp(damage[zone]+amount,0,1);
  return {zone,amount,x:body.x+wx*.6,z:body.z+wz*.6};
}
// Bounded plastic deformation, evaluated from original geometry (not compound
// transforms). Collision bounds intentionally stay conservative.
export function dentVertex(x,y,z,w,l,damage) {
  const f=clamp((-z/l-.47)/.53,0,1)**1.7*damage.front,r=clamp((z/l-.47)/.53,0,1)**1.7*damage.rear;
  const left=clamp((-x/w-.62)/.38,0,1)**1.5*damage.left,right=clamp((x/w-.62)/.38,0,1)**1.5*damage.right;
  return [x+(left-right)*.16,y-Math.max(f,r,left,right)*(.055+.035*Math.cos(z*9)),z+(f-r)*.39];
}
