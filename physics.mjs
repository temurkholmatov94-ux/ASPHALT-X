// World units are metres, speeds are m/s, heading is clockwise from -Z.
export const STEP = 1 / 120;
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const CITY = { spacing: 80, roadWidth: 24, edge: 174 };
export function newVehicle(x = 0, z = 4, heading = 0) {
  return {x, z, heading, speed: 0, steer: 0, slip: 0, nitro: 100, distance: 0,
    halfWidth: 1.05, halfLength: 1.95, wheelbase: 2.5, drifting: false, boosting: false};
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
export function stepVehicle(v, input, stats, dt, hitTest) {
  const throttle=!!input.gas, brake=!!input.brake;
  const steerTarget=clamp(input.steer||0,-1,1);
  v.steer+=(steerTarget-v.steer)*(1-Math.exp(-12*dt));
  const max=stats.topSpeed/3.6;
  const boost=!!input.nitro && throttle && !brake && v.speed>=3 && v.nitro>0;
  v.boosting=boost;
  v.nitro=clamp(v.nitro+(boost?-30:8)*dt,0,100);
  if(brake) {
    if(v.speed>0) v.speed=Math.max(0,v.speed-16*dt);
    else v.speed=Math.max(-9,v.speed-4.2*dt);
  } else if(throttle) {
    if(v.speed<0)v.speed=Math.min(0,v.speed+15*dt);
    else v.speed+=stats.accel/3.6*(.32+.68*(1-clamp(v.speed/max,0,1)))*dt+(boost?14*dt:0);
  } else v.speed=Math.sign(v.speed)*Math.max(0,Math.abs(v.speed)-(1.5+Math.abs(v.speed)*.09)*dt);
  if(!boost && v.speed>max)v.speed=Math.max(max,v.speed-10*dt);
  v.speed=clamp(v.speed,-9,max+ (boost?12:Math.max(0,v.speed-max)));
  const absSpeed=Math.abs(v.speed);
  v.drifting=!!input.drift && absSpeed>12 && Math.abs(v.steer)>.12 && v.speed>0;
  const angle=steeringAngle(v,stats);
  const yaw=v.speed/v.wheelbase*Math.tan(angle)*dt;
  const slipTarget=v.drifting ? -v.steer*absSpeed*.15*stats.drift : 0;
  v.slip+=(slipTarget-v.slip)*(1-Math.exp(-(v.drifting?3:8)*dt));
  const mid=v.heading+yaw*.5;
  const dx=(Math.sin(mid)*v.speed+Math.cos(mid)*v.slip)*dt;
  const dz=(-Math.cos(mid)*v.speed+Math.sin(mid)*v.slip)*dt;
  const result=moveVehicle(v,dx,dz,yaw,hitTest);
  v.distance+=result.distance;
  if(result.hit){const impact=absSpeed;v.speed=0;v.slip=0;v.boosting=false;return {...result,impact};}
  return {...result,impact:0};
}
export function steeringAngle(v,stats) {
  return v.steer * clamp(.58 * stats.handling, .38,.65) / (1+Math.abs(v.speed)*.052);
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
