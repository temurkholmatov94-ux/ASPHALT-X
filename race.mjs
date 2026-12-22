// Original two-lap city circuit. Coordinates are metres, +Z is south.
// Gates must be crossed in order and in the correct direction; movement
// across the line is interpolated so a fast car cannot tunnel past a gate.
export const CIRCUIT = Object.freeze({
  id:'central-loop-v1', name:'Central Loop', laps:2,
  start:Object.freeze({x:0,z:4,heading:0}),
  path:Object.freeze([[0,4],[0,-80],[80,-80],[80,80],[0,80],[0,4]].map(Object.freeze)),
  gates:Object.freeze([
    {x:0,z:-40,dx:0,dz:-1},
    {x:40,z:-80,dx:1,dz:0,via:[0,-80]},
    {x:80,z:-40,dx:0,dz:1,via:[80,-80]},
    {x:80,z:40,dx:0,dz:1},
    {x:40,z:80,dx:-1,dz:0,via:[80,80]},
    {x:0,z:40,dx:0,dz:-1,via:[0,80]},
    {x:0,z:4,dx:0,dz:-1}
  ].map(g=>Object.freeze({...g,via:g.via?Object.freeze(g.via):null,halfWidth:10.5})))
});

export function newCircuit() {
  return {countdown:3,elapsed:0,lapElapsed:0,lap:1,next:0,completed:0,
    lastLap:null,bestLap:null,finished:false};
}

export function gateCrossing(from,to,gate) {
  const ax=from.x-gate.x,az=from.z-gate.z;
  const bx=to.x-gate.x,bz=to.z-gate.z;
  const a=ax*gate.dx+az*gate.dz,b=bx*gate.dx+bz*gate.dz;
  if(!(a<0&&b>=0))return null;
  const t=-a/(b-a);
  const cross=(ax+(bx-ax)*t)*gate.dz-(az+(bz-az)*t)*gate.dx;
  return Math.abs(cross)<=gate.halfWidth?t:null;
}

// During the start countdown the car does not simulate. Separate from the
// race clock, so waiting (and pausing) never increases the recorded race time.
export function countDown(race,dt) {
  if(race.countdown<=0)return false;
  race.countdown=Math.max(0,race.countdown-dt);
  if(race.countdown<1e-7)race.countdown=0;
  return true;
}

export function advanceCircuit(race,from,to,dt,forward=true) {
  if(race.finished||race.countdown>0||!Number.isFinite(dt)||dt<=0)return null;
  const gate=CIRCUIT.gates[race.next];
  const t=forward?gateCrossing(from,to,gate):null;
  if(t===null){race.elapsed+=dt;race.lapElapsed+=dt;return null;}
  race.elapsed+=dt*t;race.lapElapsed+=dt*t;race.completed++;
  if(race.next===CIRCUIT.gates.length-1){
    race.lastLap=race.lapElapsed;
    race.bestLap=Math.min(race.bestLap??Infinity,race.lastLap);
    if(race.lap===CIRCUIT.laps){race.finished=true;return 'finish';}
    race.lap++;race.next=0;race.lapElapsed=0;
    race.elapsed+=dt*(1-t);race.lapElapsed+=dt*(1-t);
    return 'lap';
  }
  race.next++;
  race.elapsed+=dt*(1-t);race.lapElapsed+=dt*(1-t);
  return 'checkpoint';
}

// Navigation points along the street toward the corner before a turning gate,
// not diagonally through the buildings on the inside of the bend.
export function navigationTarget(race,body) {
  const gate=CIRCUIT.gates[race.next];
  if(gate.via){
    const [x,z]=gate.via,dx=body.x-x,dz=body.z-z;
    const along=dx*gate.dx+dz*gate.dz,across=dx*gate.dz-dz*gate.dx;
    if(along< -8||Math.abs(across)>8)return {x,z,turn:true};
  }
  return {x:gate.x,z:gate.z,turn:false};
}

export function formatRaceTime(seconds) {
  if(!Number.isFinite(seconds)||seconds<0)return '--:--.-';
  const tenths=Math.floor(seconds*10+1e-7);
  return String(Math.floor(tenths/600)).padStart(2,'0')+':'+String(Math.floor(tenths/10)%60).padStart(2,'0')+'.'+tenths%10;
}

export function raceRecordKey(car) {return 'asphalt-x:best:'+CIRCUIT.id+':'+car;}
export function readRecord(storage,car) {
  try{const n=Number(storage?.getItem(raceRecordKey(car)));return Number.isFinite(n)&&n>0?n:null;}catch{return null;}
}
export function saveRecord(storage,car,time) {
  if(!Number.isFinite(time)||time<=0)return false;
  const previous=readRecord(storage,car);
  if(previous!==null&&previous<=time)return false;
  try{storage?.setItem(raceRecordKey(car),String(time));return !!storage;}catch{return false;}
}
