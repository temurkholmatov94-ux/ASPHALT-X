import test from 'node:test';
import assert from 'node:assert/strict';
import {trafficSignal,trafficFleet,roundedRoute,sampleRoute,stepTraffic,resetTraffic,overlaps,box,newVehicle,newDamage,damageCondition,impactDamage,dentVertex} from '../physics.mjs?v=drive5';
import {cityLayout} from '../city.mjs?v=drive5';
test('traffic signals alternate green with clearance intervals and amber',()=>{
  for(const [x,z] of [[0,0],[80,0],[-160,80]]){
    const seen=new Set();
    for(let t=0;t<52;t+=.125){
      const a=trafficSignal(t,x,z,'x'),b=trafficSignal(t,x,z,'z');
      assert(a==='red'||b==='red');seen.add(a);seen.add(b);
      assert.equal(a,trafficSignal(t+26,x,z,'x'));
    }
    assert.deepEqual(seen,new Set(['green','amber','red']));
  }
});
test('lane routes stay on clear streets, turn continuously and wrap without a heading jump',()=>{
  const city=cityLayout();
  const fleet=trafficFleet();assert.equal(fleet.length,10);
  for(const c of fleet){
    assert(c.route.stops.length>=4);
    for(let p=0;p<c.route.length;p+=.45){
      const a=sampleRoute(c.route,p),b=sampleRoute(c.route,p+.01);
      assert(Math.hypot(b.x-a.x,b.z-a.z)<.0101);
      const turn=Math.atan2(Math.sin(b.heading-a.heading),Math.cos(b.heading-a.heading));
      assert(Math.abs(turn)<.003);
      assert(!city.colliders.hit({...c.body,...a}));
    }
    const before=sampleRoute(c.route,c.route.length-.001),after=sampleRoute(c.route,.001);
    assert(Math.hypot(after.x-before.x,after.z-before.z)<.0021);
  }
});
test('ten traffic cars advance for 120 seconds without collisions, while yielding to a parked player',()=>{
  const city=cityLayout(),fleet=trafficFleet(),other=trafficFleet(),player=newVehicle(3.4,-37,0);
  for(const [x,z] of [[15,25],[-15,-30],[65,115],[-65,-105],[145,33],[-145,35]])city.colliders.add(box(x,z,2.05,3.9));
  let signalStops=0,vehicleStops=0;
  function advance(cars,t){stepTraffic(cars,player,1/120,t,body=>city.colliders.hit(body));}
  for(let i=0;i<120*120;i++){
    const t=i/120;advance(fleet,t);advance(other,t);
    for(const c of fleet){
      assert(!city.colliders.hit(c.body));assert(!overlaps(c.body,player));
      assert(!fleet.some(a=>a!==c&&overlaps(a.body,c.body)));
      if(c.speed<.15&&c.reason==='signal')signalStops++;
      if(c.speed<.15&&(c.reason==='vehicle'||c.reason==='yield'))vehicleStops++;
    }
  }
  assert(signalStops>0);assert(vehicleStops>0);
  assert(fleet.filter(c=>c.travel>100).length>=8);
  assert.deepEqual(fleet.map(c=>[c.progress,c.speed]),other.map(c=>[c.progress,c.speed]));
  resetTraffic(fleet[0]);assert.equal(fleet[0].travel,0);assert.equal(fleet[0].progress,fleet[0].initialProgress);
});
test('a red junction stops the front bumper behind the crossing and releases on green',()=>{
  const route=roundedRoute([[0,0],[80,0],[80,80],[0,80]]),marker=route.stops[0];
  const car={route,progress:marker.distance-5,body:{...box(0,0,2.05,3.95,0,'traffic'),...sampleRoute(route,marker.distance-5)},speed:5,pace:12,travel:0};
  let t=0;while(trafficSignal(t,marker.x,marker.z,marker.axis)!=='red')t+=.125;
  for(let i=0;i<240;i++){stepTraffic([car],null,1/120,t);assert(car.progress<=marker.distance+.001);}
  assert(car.speed<.15);while(trafficSignal(t,marker.x,marker.z,marker.axis)!=='green')t+=.125;
  for(let i=0;i<120;i++)stepTraffic([car],null,1/120,t);
  assert(car.progress>marker.distance+.5);
});
test('impact zones identify front/rear/sides even for long wall colliders and rotated player',()=>{
  const v=newVehicle(0,0),d=newDamage();
  const contacts=[[box(0,-4,30,1),'front'],[box(0,4,30,1),'rear'],[box(-4,0,1,30),'left'],[box(4,0,1,30),'right']];
  for(const [hit,zone] of contacts){const c=impactDamage(d,v,hit,15);assert.equal(c.zone,zone);assert(d[zone]>0);}
  const condition=damageCondition(d);assert(condition<1&&condition>.12);
  assert.equal(impactDamage(d,v,contacts[0][0],2),null);assert.equal(damageCondition(d),condition);
  assert.equal(impactDamage(newDamage(),newVehicle(0,0,Math.PI/2),box(4,0,1,30),18).zone,'front');
  for(let i=0;i<10;i++)for(const [hit] of contacts)impactDamage(d,v,hit,80);
  assert(Object.values(d).every(n=>n===1));assert(damageCondition(d)>=.12);
});
test('dent geometry is repeatable, bounded, localized and does not alter intact body sections',()=>{
  const d=newDamage();assert.deepEqual(dentVertex(.8,.5,-2,1,2,d),[.8,.5,-2]);
  d.front=1;const result=dentVertex(.8,.5,-2,1,2,d);assert(result[2]>-2&&result[2]<-1.5);assert(result[1]<.5);
  assert.deepEqual(dentVertex(.8,.5,-2,1,2,d),result);
  assert.deepEqual(dentVertex(.2,1,1.9,1,2,d),[.2,1,1.9]);
  d.left=1;assert(dentVertex(-1,.5,0,1,2,d)[0]>-1);
});
