import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const script=readFileSync(new URL('../game-diagnostics.js',import.meta.url),'utf8');
function fixture(){
  const elements=new Map(), events={},stage={dataset:{}};
  const make=()=>({textContent:"",value:"",open:false,disabled:true,addEventListener(n,fn){this[n]=fn},focus(){this.focused=true},select(){this.selected=true}});
  const get=id=>{if(!elements.has(id))elements.set(id,make());return elements.get(id)};
  let runTimer, copied, timerCleared=false;
  const window={addEventListener(n,fn){events[n]=fn},ASPHALT_X_FALLBACK:{enable(){stage.dataset.graphics="2d";get("start-btn").disabled=false;},diagnostics(){return {enabled:true}}}};
  const context={window,document:{getElementById:get,querySelector:()=>stage,execCommand:()=>false},navigator:{online:true,userAgent:"Android test",clipboard:{writeText:async value=>{copied=value}}},innerWidth:393,innerHeight:850,devicePixelRatio:2,setTimeout(fn){runTimer=fn;return 1},clearTimeout(){timerCleared=true}};
  vm.runInNewContext(script,context);
  return {get,window,stage,events,runTimer:()=>runTimer(),copied:()=>copied,timerCleared:()=>timerCleared,context};
}
test('diagnostic report captures engine state and supports copy without screenshot',async()=>{
  const f=fixture();
  f.stage.dataset.graphics="3d";
  f.window.ASPHALT_X_3D={diagnostics:()=>({active:true,speed:42})};
  f.window.ASPHALT_X_DIAGNOSTICS.mark("3D ready");
  assert(f.timerCleared());
  f.events.error({error:new Error("test error https://example.test/file?token=secret")});
  await f.get("diagnostic-copy").click();
  const report=JSON.parse(f.copied());
  assert.equal(report.engine,"3d");assert.equal(report.game.speed,42);
  assert(report.errors[0].message.includes("test error"));assert(!f.copied().includes("token=secret"));
  assert(f.get("diagnostic-feedback").textContent.includes("Copied"));
});
test('watchdog switches to compatibility mode and makes report visible',()=>{
  const f=fixture();f.runTimer();
  assert.equal(f.stage.dataset.graphics,"2d");
  assert(f.get("game-console").open);assert(!f.get("start-btn").disabled);
  const report=JSON.parse(f.get("diagnostic-report").value);
  assert(report.startup.includes("15 seconds"));assert.equal(report.game.enabled,true);
});
test('clipboard denial preserves manually selectable diagnostic text',async()=>{
  const f=fixture();f.context.navigator.clipboard.writeText=async()=>{throw Error("denied")};
  await f.get("diagnostic-copy").click();
  assert(f.get("diagnostic-report").selected);
  assert(f.get("diagnostic-feedback").textContent.includes("Long-press"));
});
