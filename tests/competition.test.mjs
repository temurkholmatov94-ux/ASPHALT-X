import test from 'node:test';
import assert from 'node:assert/strict';
import {newOpponentFleet,stepOpponents,standings,sectorProgress,rewardFor,readPoints,awardPoints,DIFFICULTIES,difficultyKey} from '../competition.mjs';
import {newCircuit,CIRCUIT,advanceCircuit} from '../race.mjs';
import {box,overlaps,newVehicle} from '../physics.mjs';
import {cityLayout} from '../city.mjs';
const step=1/120;

test('each of the three difficulty levels completes two laps, without wall or car overlap',()=>{
  const {colliders}=cityLayout();
  for(const [x,z] of [[15,25],[-15,-30],[65,115],[-65,-105],[145,33],[-145,35]])colliders.add(box(x,z,2.05,3.9,0,'parked'));
  const results=[];
  for(const difficulty of Object.keys(DIFFICULTIES)){
    const fleet=newOpponentFleet(difficulty);
    for(let i=0;i<150*120&&!fleet.every(c=>c.race.finished);i++){
      stepOpponents(fleet,null,step,c=>colliders.hit(c));
      for(const car of fleet){
        assert.equal(colliders.hit(car.body),null,car.id);
        assert(!fleet.some(b=>b!==car&&overlaps(car.body,b.body)));
        assert(Number.isFinite(car.speed)&&car.speed>=0);
      }
    }
    assert(fleet.every(c=>c.race.finished&&c.race.completed===CIRCUIT.gates.length*CIRCUIT.laps));
    assert(new Set(fleet.map(c=>c.race.elapsed)).size===3);
    results.push(fleet.map(c=>c.race.elapsed));
  }
  for(let i=0;i<3;i++)assert(results[0][i]>results[1][i]&&results[1][i]>results[2][i]);
});

test('opponents brake for a stationary player and resume when clear',()=>{
  const fleet=newOpponentFleet('expert'),car=fleet[0],player=newVehicle(car.body.x,-15,0);
  for(let i=0;i<20*120;i++){stepOpponents(fleet,player,step);assert(!fleet.some(c=>overlaps(c.body,player)));}
  assert(car.speed<.1);assert(car.body.z>player.z);const distance=car.travel;
  for(let i=0;i<12*120;i++)stepOpponents(fleet,null,step);
  assert(car.travel>distance+40);assert(car.race.completed>0);
});

test('ranking uses ordered gates and the nearest sector, then exact finish times',()=>{
  const r=newCircuit(),body=newVehicle(),fleet=newOpponentFleet();
  assert.equal(standings(r,body,fleet)[0].id,'player');
  assert(sectorProgress(r,{x:0,z:-38})>sectorProgress(r,{x:0,z:-4}));
  assert(sectorProgress(r,{x:0,z:-80})<1);
  r.countdown=0;
  const next=CIRCUIT.gates[1];
  advanceCircuit(r,{x:next.x-3,z:next.z},{x:next.x+3,z:next.z},step);
  assert.equal(r.completed,0);
  fleet[0].race.completed=1;fleet[0].race.next=1;
  assert.equal(standings(r,body,fleet)[0].id,fleet[0].id);
  const f=CIRCUIT.laps*CIRCUIT.gates.length;
  Object.assign(r,{finished:true,elapsed:80,completed:f});
  Object.assign(fleet[0].race,{finished:true,elapsed:60,completed:f});
  Object.assign(fleet[1].race,{finished:true,elapsed:90,completed:f});
  assert.deepEqual(standings(r,body,fleet).map(e=>e.id),[fleet[0].id,'player',fleet[1].id,fleet[2].id]);
});

test('rank rewards scale with difficulty, persist safely and reject invalid points',()=>{
  const map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
  assert.equal(rewardFor(1,'rookie'),100);assert.equal(rewardFor(1,'standard'),150);assert.equal(rewardFor(1,'expert'),200);
  assert.equal(rewardFor(4,'expert'),50);assert.equal(rewardFor(9,'expert'),0);
  assert.equal(difficultyKey('toString'),'standard');assert.equal(readPoints(storage),0);
  assert.deepEqual(awardPoints(storage,150),{total:150,saved:true});assert.equal(readPoints(storage),150);
  assert.deepEqual(awardPoints(storage,-100),{total:150,saved:true});
  assert.deepEqual(awardPoints(storage,200),{total:350,saved:true});
  const denied={getItem(){throw Error('denied')},setItem(){throw Error('denied')}};
  assert.equal(readPoints(denied),0);assert.deepEqual(awardPoints(denied,25,50),{total:75,saved:false});
});

test('race step is deterministic and completed finish data remains unchanged',()=>{
  const a=newOpponentFleet(),b=newOpponentFleet();
  for(let i=0;i<120*100;i++){stepOpponents(a,null,step);stepOpponents(b,null,step);}
  assert.deepEqual(a,b);assert(a.every(c=>c.race.finished));const records=a.map(c=>({...c.race}));
  for(let i=0;i<120*5;i++)stepOpponents(a,null,step);
  assert.deepEqual(a.map(c=>c.race),records);
});
