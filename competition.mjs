// Original arcade race opponents. Centre-line progress is shared for ranking;
// each driver physically follows its own lane, including curved corners.
import {box,overlaps,roundedRoute,sampleRoute,clamp} from './physics.mjs?v=drive5';
import {CIRCUIT,newCircuit,advanceCircuit} from './race.mjs?v=circuit1';

export const DIFFICULTIES=Object.freeze({
  rookie:Object.freeze({speed:13.5,corner:5.2,accel:3,brake:5,reward:1}),
  standard:Object.freeze({speed:19,corner:6.8,accel:4,brake:6,reward:1.5}),
  expert:Object.freeze({speed:25,corner:8,accel:5,brake:7,reward:2})
});
export const difficultyKey=key=>Object.hasOwn(DIFFICULTIES,key)?key:'standard';
export const DRIVERS=Object.freeze([
  Object.freeze({id:'nova',name:'NOVA',color:0x20d6f0,lane:-6,z:6.5,bias:1.04}),
  Object.freeze({id:'ghost',name:'GHOST',color:0xa87bff,lane:-2.9,z:11,bias:.96}),
  Object.freeze({id:'blaze',name:'BLAZE',color:0xffad42,lane:5.5,z:9,bias:1})
]);
const route=roundedRoute([[0,80],[0,-80],[80,-80],[80,80]],0,9);
function lanePose(progress,lane){
  const p=sampleRoute(route,progress),c=Math.cos(p.heading),s=Math.sin(p.heading);
  return {...p,x:p.x+c*lane,z:p.z+s*lane,curvature:p.curvature/(1-lane*p.curvature)};
}
export function newOpponentFleet(difficulty='standard'){
  const p=DIFFICULTIES[difficultyKey(difficulty)];
  return DRIVERS.map(d=>{
    const progress=route.segments[0].from[1]-d.z,race=newCircuit();
    race.countdown=0;
    return {...d,progress,body:{...box(0,0,2.05,3.95,0,'opponent'),...lanePose(progress,d.lane)},
      race,speed:0,travel:0,steering:0,braking:false,pace:p};
  });
}

// Look ahead for traffic in our lane, then test each actual candidate with
// the same oriented footprint used by the player's collision system.
export function stepOpponents(fleet,player,dt,staticHit=()=>null){
  if(!Number.isFinite(dt)||dt<=0)return;
  // Callers use the fixed 120 Hz clock. Substep larger external updates too.
  if(dt>1/120+1e-9){
    const steps=Math.ceil(dt*120);
    for(let i=0;i<steps;i++)stepOpponents(fleet,player,dt/steps,staticHit);
    return;
  }
  for(const car of fleet){
    const before=car.body,base=sampleRoute(route,car.progress),p=car.pace;
    const corner=p.corner*car.bias*Math.sqrt((9-car.lane)/9);
    let target=Math.min(car.race.finished?8:p.speed*car.bias,Math.sqrt(corner**2+2*p.brake*base.untilTurn));
    const blockers=[player,...fleet.filter(c=>c!==car).map(c=>c.body)].filter(Boolean);
    const s=Math.sin(before.heading),c=Math.cos(before.heading);
    for(const other of blockers){
      const dx=other.x-before.x,dz=other.z-before.z,along=dx*s-dz*c,lateral=Math.abs(dx*c+dz*s);
      const rel=other.heading-before.heading,oc=Math.abs(Math.cos(rel)),os=Math.abs(Math.sin(rel));
      if(along<=0||along>Math.max(25,car.speed**2/(2*p.brake)+8)||lateral>before.halfWidth+oc*other.halfWidth+os*other.halfLength+.25)continue;
      const gap=along-before.halfLength-oc*other.halfLength-os*other.halfWidth-1.2;
      target=Math.min(target,Math.sqrt(2*p.brake*Math.max(0,gap)));
    }
    const old=car.speed;
    car.speed=Math.max(0,old+clamp(target-old,-p.brake*dt,p.accel*dt));
    const travel=car.speed*dt,advance=travel/(1-car.lane*base.curvature);
    const candidate={...before,...lanePose(car.progress+advance,car.lane)};
    let moved=0;
    if(travel>0&&!staticHit(candidate)&&!blockers.some(b=>overlaps(candidate,b))){
      car.progress+=advance;car.body=candidate;
      moved=Math.hypot(candidate.x-before.x,candidate.z-before.z);car.travel+=moved;
    }else if(travel>0)car.speed=0;
    car.braking=car.speed<old-.01||car.speed<.15;
    car.steering=Math.atan(car.body.curvature*2.4);
    advanceCircuit(car.race,before,car.body,dt,moved>0);
  }
}

// Rank only by authenticated sequential gate counts, then projected progress
// along the current sector. A driver cannot gain a lap by skipping gates.
export function sectorProgress(race,body){
  if(race.finished)return CIRCUIT.laps*CIRCUIT.gates.length;
  const end=CIRCUIT.gates[race.next],start=CIRCUIT.gates[(race.next+CIRCUIT.gates.length-1)%CIRCUIT.gates.length];
  const points=[[start.x,start.z],...(end.via?[end.via]:[]),[end.x,end.z]];
  let distance=0,bestDistance=Infinity,bestAlong=0;
  for(let i=1;i<points.length;i++){
    const [x,z]=points[i-1],[nx,nz]=points[i],dx=nx-x,dz=nz-z,len=Math.hypot(dx,dz);
    const t=clamp(((body.x-x)*dx+(body.z-z)*dz)/(len**2),0,1);
    const offset=Math.hypot(body.x-x-t*dx,body.z-z-t*dz);
    if(offset<bestDistance){bestDistance=offset;bestAlong=distance+t*len;}
    distance+=len;
  }
  return race.completed+clamp(bestAlong/distance,0,.999999);
}
export function standings(race,body,fleet){
  const entries=[{id:'player',name:'YOU',race,body},...fleet];
  return entries.map(c=>({id:c.id,name:c.name,finished:c.race.finished,time:c.race.elapsed,progress:sectorProgress(c.race,c.body),completed:c.race.completed}))
    .sort((a,b)=>Number(b.finished)-Number(a.finished)||(a.finished?a.time-b.time:b.progress-a.progress)||(a.id==='player'?-1:b.id==='player'?1:a.id.localeCompare(b.id)))
    .map((e,i)=>({...e,place:i+1}));
}
export function rewardFor(place,difficulty){
  return Math.round(([100,70,45,25][place-1]??0)*DIFFICULTIES[difficultyKey(difficulty)].reward);
}
const POINTS_KEY='asphalt-x:race-points:v1';
export function readPoints(storage){
  try{const n=Number(storage?.getItem(POINTS_KEY));return Number.isSafeInteger(n)&&n>=0?n:0;}catch{return 0;}
}
export function awardPoints(storage,amount,current=readPoints(storage)){
  const total=Math.min(Number.MAX_SAFE_INTEGER,current+(Number.isSafeInteger(amount)&&amount>0?amount:0));
  try{storage?.setItem(POINTS_KEY,String(total));return {total,saved:!!storage};}catch{return {total,saved:false};}
}
