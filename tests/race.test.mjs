import test from 'node:test';
import assert from 'node:assert/strict';
import {CIRCUIT,newCircuit,countDown,gateCrossing,advanceCircuit,navigationTarget,formatRaceTime,readRecord,saveRecord} from '../race.mjs';
import {cityLayout} from '../city.mjs';
import {newVehicle} from '../physics.mjs';
const step=1/120;
const cross=(r,g=CIRCUIT.gates[r.next])=>advanceCircuit(r,{x:g.x-g.dx*3,z:g.z-g.dz*3},{x:g.x+g.dx*3,z:g.z+g.dz*3},step);

test('countdown is exactly 3 simulated seconds and race cannot progress during it',()=>{
  const r=newCircuit();
  assert.equal(cross(r),null);assert.equal(r.elapsed,0);assert.equal(r.completed,0);
  for(let i=0;i<360;i++)assert(countDown(r,step));
  assert.equal(r.countdown,0);assert(!countDown(r,step));assert.equal(r.elapsed,0);
});
test('gate crossing sweeps fast motion, rejects wrong direction, alongside movement and off-road shortcuts',()=>{
  const g=CIRCUIT.gates[0];
  assert.equal(gateCrossing({x:0,z:-10},{x:0,z:-70},g),.5);
  assert.equal(gateCrossing({x:0,z:-70},{x:0,z:-10},g),null);
  assert.equal(gateCrossing({x:12,z:-10},{x:12,z:-70},g),null);
  assert.equal(gateCrossing({x:-5,z:-40},{x:5,z:-40},g),null);
  assert.equal(gateCrossing({x:20,z:-20},{x:-20,z:-60},g),.5);
  const r=newCircuit();r.countdown=0;
  assert.equal(advanceCircuit(r,{x:0,z:-39},{x:0,z:-41},1,false),null);
  assert.equal(r.completed,0);
});
test('ordered checkpoints prevent skipping and early finishes, complete exactly two laps',()=>{
  const r=newCircuit();r.countdown=0;
  assert.equal(cross(r,CIRCUIT.gates.at(-1)),null);assert.equal(r.next,0);
  assert.equal(cross(r,CIRCUIT.gates[1]),null);assert.equal(r.next,0);
  for(let lap=1;lap<=CIRCUIT.laps;lap++){
    for(let i=0;i<CIRCUIT.gates.length;i++){
      assert.equal(r.lap,lap);assert.equal(r.next,i);
      const result=cross(r);
      assert.equal(result,i<CIRCUIT.gates.length-1?'checkpoint':lap===CIRCUIT.laps?'finish':'lap');
      assert.equal(r.completed,(lap-1)*CIRCUIT.gates.length+i+1);
    }
  }
  assert(r.finished);assert(r.bestLap>0&&r.lastLap>0);const elapsed=r.elapsed;
  assert.equal(cross(r),null);assert.equal(r.elapsed,elapsed);
  assert(Math.abs(r.elapsed-(2+CIRCUIT.laps*CIRCUIT.gates.length-.5)*step)<1e-8);
  assert.deepEqual(newCircuit(),{countdown:3,elapsed:0,lapElapsed:0,lap:1,next:0,completed:0,lastLap:null,bestLap:null,finished:false});
});
test('direction guidance follows actual street turns instead of cutting through buildings',()=>{
  const r=newCircuit();r.next=1;
  assert.deepEqual(navigationTarget(r,{x:0,z:-40}),{x:0,z:-80,turn:true});
  assert.deepEqual(navigationTarget(r,{x:0,z:-76}),{x:40,z:-80,turn:false});
  r.next=2;assert.deepEqual(navigationTarget(r,{x:40,z:-80}),{x:80,z:-80,turn:true});
});
test('all race gates and route centreline are on drivable, collision-free roads',()=>{
  const {colliders}=cityLayout();
  for(const g of CIRCUIT.gates){
    for(let side=-8;side<=8;side+=2)assert.equal(colliders.hit(newVehicle(g.x+side*g.dz,g.z-side*g.dx,Math.atan2(g.dx,-g.dz))),null);
  }
  for(let i=1;i<CIRCUIT.path.length;i++){
    const [ax,az]=CIRCUIT.path[i-1],[bx,bz]=CIRCUIT.path[i],n=Math.ceil(Math.hypot(bx-ax,bz-az)/2);
    for(let j=0;j<=n;j++)assert.equal(colliders.hit(newVehicle(ax+(bx-ax)*j/n,az+(bz-az)*j/n,Math.atan2(bx-ax,az-bz))),null);
  }
});
test('time formatting and per-car persistent records are safe when storage is blocked',()=>{
  const map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
  assert.equal(formatRaceTime(0),'00:00.0');assert.equal(formatRaceTime(64.23),'01:04.2');assert.equal(formatRaceTime(null),'--:--.-');
  assert.equal(readRecord(storage,'apex'),null);assert(saveRecord(storage,'apex',55.2));assert(!saveRecord(storage,'apex',60));assert(saveRecord(storage,'apex',51.5));assert.equal(readRecord(storage,'apex'),51.5);assert.equal(readRecord(storage,'pulse'),null);
  assert(!saveRecord(storage,'apex',0));
  const denied={getItem(){throw Error('no access')},setItem(){throw Error('no access')}};
  assert.equal(readRecord(denied,'apex'),null);assert(!saveRecord(denied,'apex',10));
});
