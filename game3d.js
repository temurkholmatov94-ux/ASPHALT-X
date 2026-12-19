// ASPHALT-X lightweight Three.js 3D mode. Falls back to the 2D canvas if WebGL/CDN is unavailable.
(async()=>{
  const stage=document.querySelector(".stage"),fallback=document.getElementById("game");
  if(!stage||!fallback)return;
  try{
    const THREE=await import("https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js");
    const renderer=new THREE.WebGLRenderer({antialias:false,alpha:false,powerPreference:"low-power"});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.25));
    renderer.setSize(stage.clientWidth,stage.clientHeight);
    renderer.outputColorSpace=THREE.SRGBColorSpace;
    renderer.toneMapping=THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.12;
    renderer.domElement.id="game3d";
    renderer.domElement.setAttribute("aria-label","ASPHALT-X real-time 3D racing scene");
    stage.insertBefore(renderer.domElement,stage.firstChild);
    fallback.style.display="none";
    const scene=new THREE.Scene();
    scene.background=new THREE.Color(0x111a2a);
    scene.fog=new THREE.Fog(0x111a2a,55,230);
    const camera=new THREE.PerspectiveCamera(64,stage.clientWidth/stage.clientHeight,.1,400);
    camera.position.set(0,5.3,12);
    const hemi=new THREE.HemisphereLight(0x9ab9e8,0x171019,2.0);scene.add(hemi);
    const sun=new THREE.DirectionalLight(0xffd0ae,2.1);sun.position.set(-18,30,10);scene.add(sun);
    const redLight=new THREE.PointLight(0xff183c,18,28);redLight.position.set(0,2,4);scene.add(redLight);
    const mat=(color,metalness=0,roughness=.6)=>new THREE.MeshStandardMaterial({color,metalness,roughness});
    const roadMat=mat(0x252a33,.18,.82),lineMat=mat(0xd8dce4,.1,.55),redMat=mat(0xf32142,.45,.3),blackMat=mat(0x090b10,.2,.55),glassMat=new THREE.MeshStandardMaterial({color:0x183247,metalness:.65,roughness:.18});
    const ground=new THREE.Mesh(new THREE.PlaneGeometry(600,600),mat(0x101a19));ground.rotation.x=-Math.PI/2;ground.position.y=-.16;ground.position.z=-180;scene.add(ground);
    const road=new THREE.Mesh(new THREE.PlaneGeometry(18,520),roadMat);road.rotation.x=-Math.PI/2;road.position.set(0,0,-210);scene.add(road);
    const edgeGeo=new THREE.BoxGeometry(.28,.08,520);
    [-9.15,9.15].forEach(x=>{const e=new THREE.Mesh(edgeGeo,redMat);e.position.set(x,.05,-210);scene.add(e)});
    const dashGroup=new THREE.Group();scene.add(dashGroup);
    for(let z=10;z>-480;z-=13){for(let x of [-3,3]){const d=new THREE.Mesh(new THREE.BoxGeometry(.13,.035,6),lineMat);d.position.set(x,.04,z);dashGroup.add(d)}}
    const railMat=mat(0x626a76,.7,.4);
    [-10,10].forEach(x=>{const rail=new THREE.Mesh(new THREE.BoxGeometry(.18,.55,520),railMat);rail.position.set(x,.25,-210);scene.add(rail)});
    const scenery=new THREE.Group();scene.add(scenery);
    for(let i=0;i<58;i++){
      const z=8-i*8.5;
      for(const side of [-1,1]){
        const x=side*(13+(i%4)*2.4);
        const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.13,.2,2.3,5),mat(0x34302d));trunk.position.set(x,1.05,z);scenery.add(trunk);
        const crown=new THREE.Mesh(new THREE.ConeGeometry(1.25,3.7,6),mat(i%3?0x1d3432:0x273c3b));crown.position.set(x,3.4,z);scenery.add(crown);
      }
      if(i%3===0){for(const side of [-1,1]){const pole=new THREE.Mesh(new THREE.CylinderGeometry(.045,.07,5,6),railMat);pole.position.set(side*11,2.5,z);scenery.add(pole);const lamp=new THREE.Mesh(new THREE.BoxGeometry(.55,.12,.3),mat(0xffd8ad,.1,.2));lamp.position.set(side*11,5,z);scenery.add(lamp)}}
    }
    function makeCar(color=0xe9233e){
      const root=new THREE.Group(),paint=mat(color,.72,.24);
      const body=new THREE.Mesh(new THREE.BoxGeometry(2.05,.58,4.1),paint);body.position.y=.72;root.add(body);
      const hood=new THREE.Mesh(new THREE.BoxGeometry(1.92,.18,1.25),paint);hood.position.set(0,1.03,-1.22);root.add(hood);
      const cabin=new THREE.Mesh(new THREE.BoxGeometry(1.48,.72,1.8),glassMat);cabin.position.set(0,1.32,.05);root.add(cabin);
      const roof=new THREE.Mesh(new THREE.BoxGeometry(1.4,.1,1.25),blackMat);roof.position.set(0,1.7,.12);root.add(roof);
      const splitter=new THREE.Mesh(new THREE.BoxGeometry(2.15,.12,.3),blackMat);splitter.position.set(0,.46,-2.02);root.add(splitter);
      const spoiler=new THREE.Mesh(new THREE.BoxGeometry(2.15,.12,.42),blackMat);spoiler.position.set(0,1.25,1.72);root.add(spoiler);
      const wheelGeo=new THREE.CylinderGeometry(.48,.48,.28,12),rimGeo=new THREE.CylinderGeometry(.25,.25,.3,10);
      for(const x of [-1.02,1.02])for(const z of [-1.28,1.3]){
        const wheel=new THREE.Mesh(wheelGeo,blackMat);wheel.rotation.z=Math.PI/2;wheel.position.set(x,.5,z);root.add(wheel);
        const rim=new THREE.Mesh(rimGeo,mat(0x9ca7b5,.85,.22));rim.rotation.z=Math.PI/2;rim.position.set(x*1.02,.5,z);root.add(rim);
      }
      const headMat=new THREE.MeshBasicMaterial({color:0xe5f5ff});
      for(const x of [-.68,.68]){const light=new THREE.Mesh(new THREE.BoxGeometry(.42,.12,.08),headMat);light.position.set(x,.85,-2.08);root.add(light)}
      const tailMat=new THREE.MeshBasicMaterial({color:0xff183b});
      for(const x of [-.7,.7]){const light=new THREE.Mesh(new THREE.BoxGeometry(.48,.12,.08),tailMat);light.position.set(x,.83,2.08);root.add(light)}
      const glow=new THREE.PointLight(color,3,7);glow.position.set(0,.5,1.9);root.add(glow);
      return root;
    }
    const player=makeCar(0xe9233e);player.position.set(0,0,4);scene.add(player);
    const remoteCars=new Map();
    window.ASPHALT_X_3D={
      updateRemote(payload){
        if(!payload?.playerId)return;
        let car=remoteCars.get(payload.playerId);
        if(!car){car=makeCar(0x22bfe8);car.scale.setScalar(.88);scene.add(car);remoteCars.set(payload.playerId,car)}
        car.position.x=THREE.MathUtils.clamp(Number(payload.x)||0,-7,7);
        car.position.z=-13;
        car.position.y=0;
      },
      clearRemote(){for(const car of remoteCars.values())scene.remove(car);remoteCars.clear()}
    };
    const rivals=[];
    const rivalColors=[0x22bfe8,0xd8dce5,0xa56be8,0xe6a13a,0x4bd0a0];
    function spawnRival(){const c=makeCar(rivalColors[Math.floor(Math.random()*rivalColors.length)]);c.scale.setScalar(.86);c.position.set([-5.7,0,5.7][Math.floor(Math.random()*3)],0,-100-Math.random()*120);scene.add(c);rivals.push(c)}
    for(let i=0;i<5;i++)spawnRival();
    const skyGlow=new THREE.Mesh(new THREE.SphereGeometry(8,12,8),new THREE.MeshBasicMaterial({color:0xe77c58}));skyGlow.position.set(-32,23,-190);scene.add(skyGlow);
    let active=false,last=performance.now(),speed=0,playerX=0,steer=0,drifting=false,engineCtx=null,engineOsc=null,engineGain=null,squealOsc=null,squealGain=null;
    const pressed={};
    function startAudio(){
      if(engineCtx){if(engineCtx.state==="suspended")engineCtx.resume();return}
      const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
      engineCtx=new AC();engineOsc=engineCtx.createOscillator();engineGain=engineCtx.createGain();
      const filter=engineCtx.createBiquadFilter();filter.type="lowpass";filter.frequency.value=520;
      engineOsc.type="sawtooth";engineOsc.frequency.value=58;engineGain.gain.value=.0001;
      engineOsc.connect(filter);filter.connect(engineGain);engineGain.connect(engineCtx.destination);engineOsc.start();
      squealOsc=engineCtx.createOscillator();squealGain=engineCtx.createGain();squealOsc.type="triangle";squealOsc.frequency.value=780;squealGain.gain.value=.0001;squealOsc.connect(squealGain);squealGain.connect(engineCtx.destination);squealOsc.start();
    }
    function audioUpdate(){if(!engineCtx)return;const t=engineCtx.currentTime;engineOsc.frequency.setTargetAtTime(48+speed*1.08,t,.08);engineGain.gain.setTargetAtTime(active?.045:.0001,t,.12);squealGain.gain.setTargetAtTime(drifting&&speed>65?.025:.0001,t,.08);squealOsc.frequency.setTargetAtTime(700+Math.abs(steer)*220,t,.1)}
    function begin(){active=true;startAudio();speed=0;playerX=0;rivals.forEach((r,i)=>{r.position.z=-65-i*30;r.position.x=[-5.7,0,5.7][i%3]});}
    document.getElementById("start-btn")?.addEventListener("click",begin);
    document.getElementById("restart-btn")?.addEventListener("click",begin);
    document.getElementById("resume-btn")?.addEventListener("click",()=>{active=true;startAudio()});
    document.getElementById("pause-layer")?.addEventListener("transitionend",()=>{if(!document.getElementById("pause-layer").classList.contains("hidden"))active=false});
    window.addEventListener("keydown",e=>{pressed[e.code]=true;if(e.code==="ArrowUp"||e.code==="ArrowDown"||e.code==="ArrowLeft"||e.code==="ArrowRight"||e.code==="Space")startAudio()});
    window.addEventListener("keyup",e=>pressed[e.code]=false);
    window.addEventListener("blur",()=>{Object.keys(pressed).forEach(k=>pressed[k]=false)});
    const controls=[["left-btn","ArrowLeft"],["right-btn","ArrowRight"],["gas-btn","ArrowUp"],["brake-btn","ArrowDown"],["nitro-btn","Space"]];
    controls.forEach(([id,key])=>{const el=document.getElementById(id);if(!el)return;el.addEventListener("pointerdown",()=>{pressed[key]=true;startAudio()});["pointerup","pointercancel","pointerleave"].forEach(n=>el.addEventListener(n,()=>pressed[key]=false))});
    const clock=new THREE.Clock();
    function resize(){const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}
    window.addEventListener("resize",resize);new ResizeObserver(resize).observe(stage);
    function animate(now){
      requestAnimationFrame(animate);
      const dt=Math.min(.04,(now-last)/1000||0);last=now;
      const pauseLayer=document.getElementById("pause-layer"),finishLayer=document.getElementById("finish-layer");
      if(active&&((pauseLayer&&!pauseLayer.classList.contains("hidden"))||(finishLayer&&!finishLayer.classList.contains("hidden"))))active=false;
      if(active){
        const gas=pressed.ArrowUp||pressed.KeyW,brake=pressed.ArrowDown||pressed.KeyS,nitro=pressed.Space||pressed.ShiftLeft;
        speed=Math.max(0,Math.min(280,speed+(gas?95:-24)*dt-(brake?150*dt:0)+(nitro?110*dt:0)));
        steer=(pressed.ArrowLeft||pressed.KeyA?-1:0)+(pressed.ArrowRight||pressed.KeyD?1:0);
        drifting=(pressed.KeyX||pressed.KeyC)&&Math.abs(steer)>0&&speed>70;
        playerX=THREE.MathUtils.clamp(playerX+steer*dt*(3.2+(drifting?1.8:0)),-6.7,6.7);
        player.position.x=THREE.MathUtils.damp(player.position.x,playerX,.11,dt);
        player.rotation.z=THREE.MathUtils.damp(player.rotation.z,-steer*(drifting?.22:.09),7,dt);
        player.rotation.y=THREE.MathUtils.damp(player.rotation.y,-steer*(drifting?.2:.07),6,dt);
        dashGroup.children.forEach(d=>{d.position.z+=speed*dt*.72;if(d.position.z>12)d.position.z=-480});
        scenery.children.forEach(o=>{o.position.z+=speed*dt*.72;if(o.position.z>16)o.position.z=-480});
        rivals.forEach((r,i)=>{r.position.z+=speed*dt*.55+dt*(9+i%3*3);if(r.position.z>18){r.position.z=-120-Math.random()*100;r.position.x=[-5.7,0,5.7][Math.floor(Math.random()*3)]}r.position.x+=Math.sin(now*.0005+i)*dt*.25});
        camera.position.x=THREE.MathUtils.damp(camera.position.x,player.position.x*.48,3.2,dt);
        camera.position.y=THREE.MathUtils.damp(camera.position.y,5.2+(drifting?.18:0),3,dt);
        camera.lookAt(player.position.x*.28,1.1,-13);
        redLight.intensity=nitro?22:12;
        audioUpdate();
        window.asphaltXMultiplayer?.sendState({x:playerX,speed,steer,drifting});
      }else{
        player.rotation.y=Math.sin(now*.00055)*.025;
        camera.lookAt(0,1,-13);
        audioUpdate();
      }
      renderer.render(scene,camera);
    }
    requestAnimationFrame(animate);
    stage.classList.add("has-3d");
    stage.dataset.graphics="3d";
  }catch(err){console.warn("ASPHALT-X 3D mode unavailable; using 2D fallback.",err);fallback.style.display="block";document.getElementById("game3d")?.remove()}
})();