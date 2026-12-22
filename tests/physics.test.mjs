import test from 'node:test';
import assert from 'node:assert/strict';
import {STEP,box,overlaps,newVehicle,CollisionGrid,stepVehicle,fixedClock,moveVehicle,steeringAngle,frontWheelAngle,wheelTravel,CITY} from '../physics.mjs?v=physics3';
import {cityLayout} from '../city.mjs?v=physics3';
const stats={topSpeed:310,accel:95,handling:1,drift:1};
const empty=()=>null;
function run(v,seconds,input,hit=empty){for(let i=0;i<Math.round(seconds/STEP);i++)stepVehicle(v,input,stats,STEP,hit);return v;}
test('straight driving accelerates in metres, not frame-scaled units',()=>{
  const v=run(newVehicle(),2,{gas:true});
  assert(v.speed>16&&v.speed<21);assert(v.z< -10);assert.equal(v.x,0);
  let seconds=2;while(v.speed<100/3.6&&seconds<6){stepVehicle(v,{gas:true},stats,STEP,empty);seconds+=STEP;}
  assert(seconds>2.7&&seconds<4.5,`Unexpected 0–100 time: ${seconds}`);
});
test('left and right mirror each other and change front-wheel angles',()=>{
  const a=run(newVehicle(),2,{gas:true,steer:-1}),b=run(newVehicle(),2,{gas:true,steer:1});
  assert(a.x< -5&&b.x>5);assert(a.heading<0&&b.heading>0);assert(Math.abs(a.x+b.x)<1e-8);
  assert(steeringAngle(a,stats)<0&&steeringAngle(b,stats)>0);
  assert(a.heading<-.5&&b.heading>.5);
});
test('steering is not a teleport and works at any heading',()=>{
  const v=newVehicle(0,0,Math.PI/2);v.speed=10;
  const before=v.heading;stepVehicle(v,{steer:1,gas:true},stats,STEP,empty);
  assert(v.heading>before&&v.heading-before<.03);assert(v.x>0);
  run(v,1,{steer:1,gas:true});assert(v.heading>Math.PI/2+.4);
});
test('stationary front wheels steer without moving the body',()=>{
  const v=run(newVehicle(),1,{steer:1});assert(v.steer>.95);assert.equal(v.heading,0);assert.equal(v.distance,0);
});
test('high speed swept collision prevents crossing even a thin barrier',()=>{
  const wall=box(0,-10,30,.05),v=newVehicle(0,0);v.speed=100;
  const result=moveVehicle(v,0,-30,0,p=>overlaps(p,wall)?wall:null);
  assert.equal(result.hit,wall);assert(v.z>-9);assert(!overlaps(v,wall));
});
test('city wall collisions stop the car, no overlap, reverse releases contact',()=>{
  const wall=box(0,-20,25,1),v=newVehicle();
  run(v,3,{gas:true},p=>overlaps(p,wall)?wall:null);
  assert(v.z>-18&&v.z<-16);assert(v.speed<1);assert(!overlaps(v,wall));
  run(v,2,{brake:true},p=>overlaps(p,wall)?wall:null);
  assert(v.speed<0);assert(v.z>-12);
});
test('glancing angle, side and rotation cannot penetrate solid boxes',()=>{
  const wall=box(8,0,2,30),v=newVehicle(0,0,Math.PI/2);
  assert(moveVehicle(v,20,0,0,p=>overlaps(p,wall)?wall:null).hit);
  assert(!overlaps(v,wall));assert(v.x<6);
  const corner=newVehicle(4.9,0,0);assert(moveVehicle(corner,0,0,Math.PI/2,p=>overlaps(p,wall)?wall:null).hit);
  assert(!overlaps(corner,wall));
});
test('traffic collision stops player and prevents penetration',()=>{
  const other=box(0,-18,2,4,0,'traffic'),v=newVehicle();
  run(v,3,{gas:true},p=>overlaps(p,other)?other:null);
  assert(v.z>-14.2&&v.z<-13.6);assert(v.speed<1);assert(!overlaps(v,other));
});
test('nitro drains, boosts above normal pace, recovers and never creates reverse boost',()=>{
  const a=run(newVehicle(),4,{gas:true}),b=run(newVehicle(),4,{gas:true,nitro:true});
  assert(b.speed>a.speed);assert(b.nitro<20);assert(b.nitro>=0);
  run(b,4,{});assert(b.nitro>25);assert(!b.boosting);
  const c=run(newVehicle(),2,{brake:true,nitro:true});assert(c.speed<0);assert.equal(c.nitro,100);
});
test('fixed timestep matches 30/60/120 fps schedules',()=>{
  function sample(fps){const v=newVehicle(),clock=fixedClock();for(let i=0;i<fps*5;i++)clock.advance(1/fps,dt=>stepVehicle(v,{gas:true,steer:.3},stats,dt,empty));return v;}
  assert.deepEqual(sample(30),sample(60));assert.deepEqual(sample(60),sample(120));
});
test('large frame stalls bounded, reset discards fractional accumulator',()=>{
  const c=fixedClock();let n=0;c.advance(2,()=>n++);assert.equal(n,12);
  c.advance(STEP*.5,()=>n++);c.reset();assert.equal(c.advance(STEP*.5,()=>n++),0);
});
test('city has traversable intersections and exact building colliders',()=>{
  const {visuals,colliders}=cityLayout();assert(colliders instanceof CollisionGrid);assert(colliders.size>50);
  for(const x of [-160,-80,0,80,160])for(const z of [-160,-80,0,80,160])assert.equal(colliders.hit(newVehicle(x,z)),null);
  for(const item of visuals.filter(v=>['building','barrier','pole','planter'].includes(v.kind))){
    const found=colliders.hit(newVehicle(item.x,item.z));assert(found,`Missing collider at ${item.x},${item.z}`);
  }
  for(const h of [0,Math.PI/2,Math.PI,-Math.PI/2]){
    const v=newVehicle(0,0,h);v.speed=90;
    let result;for(let i=0;i<1000;i++){result=stepVehicle(v,{gas:true},stats,STEP,p=>colliders.hit(p));if(result.hit)break;}
    assert(result.hit);assert(Math.abs(v.x)<CITY.edge&&Math.abs(v.z)<CITY.edge);
  }
});
test('all grid hits agree with brute SAT for rotated vehicle samples',()=>{
  const grid=new CollisionGrid(8),all=[];
  for(let i=0;i<30;i++)all.push(grid.add(box(i*2-30,i%5*4-10,1+(i%3),3+(i%4),i*.1)));
  for(let i=0;i<2000;i++){const v=newVehicle(Math.sin(i*1.83)*35,Math.cos(i*.9)*15,i*.33);assert.equal(!!grid.hit(v),all.some(b=>overlaps(v,b)));}
});
test('advertised top speed is reachable and bounded without nitro',()=>{
  const v=run(newVehicle(),90,{gas:true});
  assert(v.speed*3.6>stats.topSpeed-1);
  assert(v.speed*3.6<=stats.topSpeed+1e-6);
});
test('high-speed steering obeys grip budget and turns slower than parking speed',()=>{
  const slow=newVehicle(),fast=newVehicle();slow.speed=9;fast.speed=55;
  run(slow,1,{steer:1});run(fast,1,{steer:1});
  assert(fast.heading<slow.heading*.35);
  assert(Math.abs(fast.lateralAccel)<=1.16*9.81+1e-6);
  const combined=newVehicle();combined.speed=25;run(combined,.8,{gas:true,steer:1});
  assert(Math.hypot(combined.longitudinalAccel,combined.lateralAccel)<=1.16*9.81+.15);
});
test('Ackermann front wheels have distinct inner and outer angles, mirrored both ways',()=>{
  const v=run(newVehicle(),1,{steer:1});
  const right=frontWheelAngle(v,stats,1),left=frontWheelAngle(v,stats,-1);
  assert(right>left&&left>0);
  const reverse=run(newVehicle(),1,{steer:-1});
  assert(Math.abs(frontWheelAngle(reverse,stats,-1)+right)<1e-8);
  assert(Math.abs(frontWheelAngle(reverse,stats,1)+left)<1e-8);
});
test('outer tyre travels farther on a turn, and straight reverse rolls backward',()=>{
  const start={x:0,z:0,heading:0},end={x:2,z:-5,heading:.6};
  assert(wheelTravel(start,end,-.9,1.2)>wheelTravel(start,end,.9,1.2));
  assert(wheelTravel(start,{x:0,z:2,heading:0},.9,-1.2)<0);
  assert.equal(wheelTravel(start,start,.9,-1.2),0);
});
test('braking stops promptly, reverse requires a deliberate hold, accelerator releases reverse',()=>{
  const v=newVehicle();v.speed=100/3.6;
  let t=0;while(v.speed>.02&&t<10){stepVehicle(v,{brake:true},stats,STEP,empty);t+=STEP;}
  assert(t>2&&t<3.4);assert.equal(v.speed,0);
  run(v,.15,{brake:true});assert.equal(v.speed,0);
  run(v,.5,{brake:true});assert(v.speed<0);
  run(v,.5,{gas:true});assert(v.speed>0);
});
test('drift increases lateral slip and settles when handbrake is released',()=>{
  const grip=newVehicle(),drift=newVehicle();grip.speed=22;drift.speed=22;
  run(grip,.8,{gas:true,steer:1});run(drift,.8,{gas:true,steer:1,drift:true});
  assert(drift.drifting);assert(Math.abs(drift.slip)>Math.abs(grip.slip)+3);
  run(drift,1.2,{});assert(!drift.drifting);assert(Math.abs(drift.slip)<.15);
});
test('suspension lifts under throttle, dives under braking, rolls and returns to rest',()=>{
  const v=run(newVehicle(),1,{gas:true});
  assert(v.suspension.pitch>.025);assert(v.suspension.heave<0);
  run(v,.35,{brake:true});assert(v.suspension.pitch<-.01);
  const turn=newVehicle();turn.speed=16;run(turn,1,{steer:1});
  assert(turn.suspension.roll>.02);
  run(turn,1.3,{});assert(Math.abs(turn.suspension.roll)<.01);
  const atRest=run(newVehicle(),1,{steer:1});assert.equal(atRest.suspension.roll,0);
});
test('empty nitro stays locked while held and recharges on release',()=>{
  const v=newVehicle();v.speed=12;v.nitro=1;
  run(v,.3,{gas:true,nitro:true});assert.equal(v.nitro,0);assert(!v.boosting);assert(v.boostLocked);
  run(v,1,{gas:true,nitro:true});assert.equal(v.nitro,0);assert(!v.boosting);
  run(v,1,{});assert(v.nitro>7);assert(!v.boostLocked);
  run(v,.1,{gas:true,nitro:true});assert(v.boosting);
});
test('mixed controls and repeated city collisions keep suspension and vehicle state finite',()=>{
  const city=cityLayout();const v=newVehicle();let seed=42;
  const random=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/2**32;};
  for(let i=0;i<12000;i++){
    const input={gas:random()>.18,brake:random()<.08,nitro:random()>.9,drift:random()>.8,steer:random()*2-1};
    stepVehicle(v,input,stats,STEP,p=>city.colliders.hit(p));
    assert(!city.colliders.hit(v));
    for(const n of [v.speed,v.slip,v.heading,...Object.values(v.suspension)])assert(Number.isFinite(n));
    assert(Math.abs(v.suspension.pitch)<.2&&Math.abs(v.suspension.roll)<.2&&Math.abs(v.suspension.heave)<.16);
  }
});
