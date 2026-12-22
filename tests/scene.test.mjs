import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import path from 'node:path';
const cwd=fileURLToPath(new URL('../',import.meta.url));
let now=1000;Object.defineProperty(globalThis,'performance',{value:{now:()=>now}});
class El{
  constructor(id){this.id=id;this.style={};this.dataset={};this.tagName='DIV';this.clientWidth=393;this.clientHeight=510;this.listeners={};this.value='';this.hidden=false;const set=new Set();this.classList={add:(...x)=>x.forEach(v=>set.add(v)),remove:(...x)=>x.forEach(v=>set.delete(v)),contains:x=>set.has(x),toggle:(x,on)=>on?set.add(x):set.delete(x)};}
  addEventListener(n,f){(this.listeners[n]??=[]).push(f);}emit(n,props={}){const e={target:this,preventDefault(){},pointerId:1,...props};for(const f of this.listeners[n]||[])f(e);}
  setAttribute(){}insertBefore(){}appendChild(){}remove(){}setPointerCapture(){}closest(){return true;}
}
const ids=new Map(),get=id=>{if(!ids.has(id))ids.set(id,new El(id));return ids.get(id);};
const stage=get('stage');stage.parentElement=new El('parent');const win=new El('window');
globalThis.document={querySelector:s=>stage,querySelectorAll:()=>[],getElementById:get,makeElement:()=>new El('canvas'),createElement:()=>new El('el'),addEventListener(){},hidden:false};
globalThis.window=win;globalThis.window.devicePixelRatio=2;globalThis.window.dispatchEvent=()=>{};globalThis.innerWidth=393;
globalThis.matchMedia=()=>({matches:true});globalThis.ResizeObserver=class{observe(){}};globalThis.IntersectionObserver=class{observe(){}};
let frame;globalThis.requestAnimationFrame=f=>{frame=f;};globalThis.CustomEvent=class{};
const saved=new Map();
win.localStorage={getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)};
get('event-select').value='drive';get('track-select').value='sunset';get('car-select').value='apex';
for(const id of ['pause-layer','finish-layer'])get(id).classList.add('hidden');
let code=fs.readFileSync(path.join(cwd,'game3d.js'),'utf8').replaceAll('./node_modules/three/build/three.module.js',new URL('./three-renderer-test-double.mjs',import.meta.url).href).replace("'./physics.mjs?v=drive5'",JSON.stringify(pathToFileURL(cwd+'/physics.mjs').href+'?v=drive5')).replace("'./city.mjs?v=drive5'",JSON.stringify(pathToFileURL(cwd+'/city.mjs').href+'?v=drive5')).replace("'./race.mjs?v=circuit1'",JSON.stringify(pathToFileURL(cwd+'/race.mjs').href+'?v=circuit1')).replace("'./competition.mjs?v=competition1'",JSON.stringify(pathToFileURL(cwd+'/competition.mjs').href+'?v=competition1'));
await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
for(let i=0;i<20&&!win.ASPHALT_X_3D?.diagnostics;i++)await new Promise(r=>setTimeout(r,5));
assert.equal(stage.dataset.graphics,'3d',win.__ASPHALT_X_3D_ERROR);
const d=()=>win.ASPHALT_X_3D.diagnostics(),tick=(n=1)=>{for(let i=0;i<n;i++){now+=1000/60;frame(now);}};
get('start-btn').emit('click');tick(1);assert(d().active);assert.equal(d().trafficVehicles,10);assert.equal(d().condition,100);
get('right-btn').emit('pointerdown');tick(40);assert(d().steering.every(x=>x<-.1));assert(Math.abs(d().steering[1])>Math.abs(d().steering[0]));assert.equal(d().heading,0);assert.equal(d().condition,100);assert(d().trafficDistance>1);
get('gas-btn').emit('pointerdown',{pointerId:2});tick(105);assert(d().heading>.5);assert(d().wheelRoll.every(x=>x<0));assert(d().wheelRoll[1]!==d().wheelRoll[3]);assert(Math.abs(d().suspension.roll)>.001);assert(d().speed>0);assert(+get('speed').textContent>0);
get('right-btn').emit('pointerup');tick(30);assert(d().steering.every(x=>Math.abs(x)<.01));
get('gas-btn').emit('pointercancel',{pointerId:2});tick(15);
get('pause-btn').emit('click');const paused=d();tick(60);assert(d().paused);assert.equal(d().distance,paused.distance);assert.equal(d().trafficTime,paused.trafficTime);assert.equal(d().trafficDistance,paused.trafficDistance);
get('resume-btn').emit('click');assert(d().active);
get('gas-btn').emit('pointerdown');for(let i=0;i<1000&&d().collisionCount===0;i++)tick();
assert(d().collisionCount>0);assert(d().condition<100);assert(d().lastDamageZone);console.log('impact',d());
get('gas-btn').emit('lostpointercapture');get('brake-btn').emit('pointerdown');tick(80);
assert(d().speed< -3);get('brake-btn').emit('pointerup');
get('restart-btn').emit('click');tick();assert.equal(d().distance,0);assert.equal(d().collisionCount,0);assert.equal(d().heading,0);assert.equal(d().condition,100);assert(d().trafficDistance<2);
get('gas-btn').emit('pointerdown');tick(60);get('nitro-btn').emit('pointerdown',{pointerId:2});tick(60);assert(d().nitro<100);get('nitro-btn').emit('pointerup',{pointerId:2});get('gas-btn').emit('pointerup');
console.log('integration passed',d());assert(d().drawCalls<400);assert(d().effects<=80);
// Test all six playable cars retain independent front steering pivots.
for(const style of ['vortex','pulse','apex','venom','phantom','titan']) {get('restart-btn').emit('click');get('car-select').emit('change',{target:{value:style}});get('restart-btn').emit('click');get('left-btn').emit('pointerdown');tick(30);assert(d().steering.length===2&&d().steering.every(x=>x>.1),style);get('left-btn').emit('pointerup');}
console.log('All six car rigs passed');

// Actual game loop: countdown holds car, pauses freeze the timer, and the
// first real checkpoint is earned by driving (no direct state injection).
get('event-select').value='circuit';get('restart-btn').emit('click');
assert.equal(d().eventMode,'circuit');assert.equal(d().circuit.next,0);assert.equal(d().circuit.countdown,3);
get('gas-btn').emit('pointerdown');tick(90);assert.equal(d().distance,0);assert.equal(d().circuit.elapsed,0);
get('pause-btn').emit('click');const countdown=d().circuit.countdown;tick(120);assert.equal(d().circuit.countdown,countdown);
get('resume-btn').emit('click');get('gas-btn').emit('pointerdown');tick(130);assert.equal(d().circuit.countdown,0);assert(d().circuit.elapsed>0);
for(let i=0;i<800&&d().circuit.next===0;i++)tick();
assert.equal(d().circuit.next,1);assert.equal(d().circuit.completed,1);assert.equal(d().circuit.lap,1);
get('gas-btn').emit('pointerup');get('pause-btn').emit('click');const clock=d().circuit.elapsed;tick(60);assert.equal(d().circuit.elapsed,clock);
get('pause-menu-btn').emit('click');assert.equal(d().circuit,null);assert(!d().active);assert(get('race-navigation').hidden);assert(!get('message').classList.contains('hidden'));
console.log('Circuit countdown, checkpoint, pause and menu passed');

// Competitive mode uses the same fixed-step simulation and pause state.
get('event-select').value='competition';get('difficulty-select').value='expert';get('event-select').emit('change');
get('start-btn').emit('click');assert.equal(d().eventMode,'competition');assert.equal(d().trafficVehicles,0);assert.equal(d().opponents.length,3);assert.equal(d().difficulty,'expert');
tick(90);assert(d().opponents.every(c=>c.travel===0));assert.equal(d().circuit.elapsed,0);
tick(240);assert(d().opponents.every(c=>c.travel>0));assert.equal(d().standings.length,4);assert(!get('competition-order').hidden);
get('pause-btn').emit('click');const opponentsPaused=d().opponents;tick(60);assert.deepEqual(d().opponents,opponentsPaused);
get('pause-menu-btn').emit('click');assert.equal(d().opponents.length,0);assert.equal(d().trafficVehicles,10);assert(get('competition-order').hidden);
console.log('Competitive mode, shared countdown, opponents and pause passed');

// Drive both laps with feedback from read-only diagnostics, never injecting poses.
import {roundedRoute,sampleRoute} from '../physics.mjs';
get('event-select').value='competition';get('difficulty-select').value='rookie';get('start-btn').emit('click');
const route=roundedRoute([[0,80],[0,-80],[80,-80],[80,80]],1.0,10);
let progress=route.segments[0].from[1]-4;
const keys={};const press=(id,on)=>{if(keys[id]===on)return;keys[id]=on;get(id).emit(on?'pointerdown':'pointerup');};
tick(181);
for(let i=0;i<220*60&&!d().finished;i+=3){
  const car=d();
  let best=Infinity,closest=progress;
  for(let j=-2;j<=10;j+=.5){const p=sampleRoute(route,progress+j);const dist=Math.hypot(car.x-p.x,car.z-p.z);if(dist<best){best=dist;closest=progress+j;}}
  progress=closest;
  const target=sampleRoute(route,progress+5);
  const error=Math.atan2(Math.sin(Math.atan2(target.x-car.x,car.z-target.z)-car.heading),Math.cos(Math.atan2(target.x-car.x,car.z-target.z)-car.heading));
  press('right-btn',error>.035);press('left-btn',error<-.035);
  press('gas-btn',car.speed<32);press('brake-btn',car.speed>35);
  tick(3);
}

const result=d();
assert(result.finished);assert.equal(result.circuit.completed,14);assert.equal(result.collisionCount,0);
assert.equal(result.standings.find(e=>e.id==='player').place,4);
assert.equal(result.points,25);assert.equal(saved.get('asphalt-x:race-points:v1'),'25');
assert.equal(get('finish-title').textContent,'4TH PLACE!');
assert.equal(get('competition-reward').textContent,'+25 POINTS · 25 TOTAL');
assert(!get('competition-results').hidden);assert(result.drawCalls<400);
tick(180);assert.equal(d().points,25);assert.equal(saved.get('asphalt-x:race-points:v1'),'25');
get('restart-btn').emit('click');assert.equal(d().points,25);assert.equal(d().opponents.length,3);assert(d().opponents.every(c=>c.travel===0));assert(get('competition-results').hidden);
console.log('Full two-lap competition through normal controls, placement, persistent reward and duplicate-award protection passed');
