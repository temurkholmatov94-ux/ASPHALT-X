import test from 'node:test';
import assert from 'node:assert/strict';
import {STEP,box,overlaps,newVehicle,CollisionGrid,stepVehicle,fixedClock,moveVehicle,steeringAngle,CITY} from '../physics.mjs';
import {cityLayout} from '../city.mjs';
const stats={topSpeed:310,accel:95,handling:1,drift:1};
const empty=()=>null;
function run(v,seconds,input,hit=empty){for(let i=0;i<Math.round(seconds/STEP);i++)stepVehicle(v,input,stats,STEP,hit);return v;}
test('straight driving accelerates in metres, not frame-scaled units',()=>{
  const v=run(newVehicle(),2,{gas:true});
  assert(v.speed>30&&v.speed<55);assert(v.z< -25);assert.equal(v.x,0);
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
