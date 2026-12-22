import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as THREE from 'three';
import {cityLayout} from '../city.mjs?v=city4';
import {CITY,box,newVehicle} from '../physics.mjs?v=physics3';
const src=fs.readFileSync(new URL('../game3d.js',import.meta.url),'utf8');
const ctx={THREE,clamp:(x,a,b)=>Math.max(a,Math.min(x,b)),mat:(color,metalness=0,roughness=.6)=>new THREE.MeshStandardMaterial({color,metalness,roughness})};
vm.runInNewContext(src.slice(src.indexOf('    function makeCar('),src.indexOf('    const carProfiles=')),ctx);
const styles=['vortex','pulse','apex','venom','phantom','titan'];
test('six unique factory silhouettes have genuinely different vertex data',()=>{
  const hashes=new Set();
  for(const style of styles){
    const car=ctx.makeCar(0xe9233e,style,{}),b=car.userData;
    assert.equal(b.design,style);
    const chassis=b.chassis.children.find(mesh=>mesh.material.isMeshPhysicalMaterial);
    assert(chassis,style);
    hashes.add(Array.from(chassis.geometry.attributes.position.array).map(x=>x.toFixed(4)).join(','));
    assert.equal(b.wheelPivots.length,4);assert.equal(b.steeringWheels.length,2);
    for(let i=0;i<4;i++){
      assert.equal(b.wheelPivots[i].position.y,b.wheelRadius);
      assert.equal(b.wheels[i].parent,b.wheelPivots[i]);
      assert(b.wheelPivots[i].parent===car);
    }
    let meshes=0;
    car.traverse(m=>{if(m.isMesh){meshes++;for(const v of m.geometry.attributes.position.array)assert(Number.isFinite(v));for(const v of m.geometry.attributes.normal.array)assert(Number.isFinite(v));}});
    assert(meshes<40,`${style}: ${meshes} meshes`);
  }
  assert.equal(hashes.size,6);
});
test('factory and widebody tuned meshes remain within conservative physics footprints at full steer',()=>{
  for(const style of styles)for(const opts of [{},{kit:'wide',spoiler:'large',ride:'high',rims:'gold',neon:'blue'},{kit:'street',spoiler:'low'}]){
    const car=ctx.makeCar(0x3f6ec5,style,opts),b=car.userData;
    for(const angle of [-.9,0,.9]){
      b.steeringWheels.forEach(w=>w.rotation.y=angle);
      car.updateMatrixWorld(true);
      for(const part of [b.chassis,...b.wheelPivots]){
        const bounds=new THREE.Box3().setFromObject(part,true);
        assert(Math.max(Math.abs(bounds.min.x),Math.abs(bounds.max.x))<=b.halfWidth+.012,`${style} ${JSON.stringify(opts)} width: ${bounds.min.x} ${bounds.max.x} > ${b.halfWidth}`);
        assert(Math.max(Math.abs(bounds.min.z),Math.abs(bounds.max.z))<=b.halfLength+.012,`${style} length`);
      }
    }
  }
});
test('city districts are distinct, bounded, deterministic, and use matched colliders for every solid',()=>{
  const c=cityLayout(),next=cityLayout();
  assert.deepEqual(c.visuals,next.visuals);assert.deepEqual(c.districts,next.districts);
  assert.equal(c.districts.length,16);assert.equal(new Set(c.districts.map(d=>d.type)).size,5);
  assert(c.signs.length>8);assert(c.visuals.some(v=>v.kind==='window-lit'));
  const bodies=new Set([...c.colliders.buckets.values()].flat());
  const solids=c.visuals.filter(v=>v.solid);
  assert.equal(bodies.size,solids.length);
  for(const v of solids){
    assert([...bodies].some(b=>b.type===v.kind&&b.x===v.x&&b.z===v.z&&b.halfWidth===v.w/2&&b.halfLength===v.d/2&&b.heading===v.yaw),`${v.kind} ${v.x} ${v.z}`);
    assert(c.colliders.hit(box(v.x,v.z,.01,.01)));
  }
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
    assert.equal(c.colliders.hit(newVehicle(i*CITY.spacing,j*CITY.spacing)),null);
  }
  for(let i=-2;i<=2;i++)for(let p=-CITY.edge+4;p<CITY.edge-4;p+=2){
    assert.equal(c.colliders.hit(newVehicle(i*CITY.spacing,p)),null);
    assert.equal(c.colliders.hit(newVehicle(p,i*CITY.spacing)),null);
  }
  assert(c.visuals.length<6500,'City geometry budget');
  assert(c.visuals.every(v=>['box','plane','cylinder','crown'].includes(v.shape)));
});
