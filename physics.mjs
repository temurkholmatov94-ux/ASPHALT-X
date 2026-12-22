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
