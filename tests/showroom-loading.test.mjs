import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import * as THREE from 'three';
const code=readFileSync(new URL('../game3d.js',import.meta.url),'utf8');
const apply=code.slice(code.indexOf('    function applyRealCarModel('),code.indexOf('    let selectedCar='));
test('late showroom loads ignore detached roots and coalesce requests',async()=>{
  let resolve,loads=0;const messages=[],events=[];
  const pending=new Promise(r=>{resolve=r});
  const context={THREE,carAssetUrls:{apex:'asset'},gltfLoader:{loadAsync(){loads++;return pending;}},
    loadedCarAssets:new Map(),pendingCarAssets:new Map(),failedCarAssets:new Set(),disposeCar(){},
    window:{dispatchEvent:event=>events.push(event)},CustomEvent:class{constructor(type,options){this.type=type;this.detail=options.detail}},
    diagnostics:{record:(...x)=>messages.push(x)},console:{info(){},warn:(...x)=>messages.push(x),error:(...x)=>messages.push(x)}};
  vm.runInNewContext(apply,context);
  const scene=new THREE.Group(),old=new THREE.Group(),current=new THREE.Group();
  scene.add(old);context.applyRealCarModel(old,'apex');
  scene.remove(old);scene.add(current);context.applyRealCarModel(current,'apex');
  assert.equal(loads,1);
  const model=new THREE.Group();model.add(new THREE.Mesh(new THREE.BoxGeometry(2,1,4),new THREE.MeshBasicMaterial()));
  resolve({scene:model,scenes:[model]});
  await new Promise(r=>setImmediate(r));
  assert.equal(old.children.length,0);
  assert.equal(current.userData.realModel,true);
  assert.equal(events.length,1);assert.deepEqual(messages,[]);
  const cached=new THREE.Group();scene.add(cached);context.applyRealCarModel(cached,'apex');
  assert.equal(cached.userData.realModel,true);assert.equal(loads,1);
});
