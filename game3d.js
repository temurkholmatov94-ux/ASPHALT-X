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
    scene.background=new THREE.Color(0x18263b);
    scene.fog=new THREE.FogExp2(0x18263b,.0031);
    const camera=new THREE.PerspectiveCamera(70,stage.clientWidth/stage.clientHeight,.1,500);
    camera.position.set(0,4.35,9.7);
    const hemi=new THREE.HemisphereLight(0xc7ddff,0x25202b,2.35);scene.add(hemi);
    const sun=new THREE.DirectionalLight(0xffdfc4,3.0);sun.position.set(-18,32,12);scene.add(sun);
    const fill=new THREE.DirectionalLight(0x638dff,.48);fill.position.set(20,12,-30);scene.add(fill);
    const redLight=new THREE.PointLight(0xff183c,22,34);redLight.position.set(0,2,4);scene.add(redLight);
    const mat=(color,metalness=0,roughness=.6)=>new THREE.MeshStandardMaterial({color,metalness,roughness});
    const roadMat=mat(0x30343d,.22,.72),lineMat=mat(0xf0f3fa,.12,.48),redMat=mat(0xff1742,.55,.24),blackMat=mat(0x080a10,.42,.32),glassMat=new THREE.MeshPhysicalMaterial({color:0x10283c,metalness:.55,roughness:.12,clearcoat:1,clearcoatRoughness:.08});
    const ground=new THREE.Mesh(new THREE.PlaneGeometry(600,600),mat(0x101a19));ground.rotation.x=-Math.PI/2;ground.position.y=-.16;ground.position.z=-180;scene.add(ground);
    const road=new THREE.Mesh(new THREE.PlaneGeometry(22,520),roadMat);road.rotation.x=-Math.PI/2;road.position.set(0,0,-210);scene.add(road);
    const edgeGeo=new THREE.BoxGeometry(.28,.08,520);
    [-11.15,11.15].forEach(x=>{const e=new THREE.Mesh(edgeGeo,redMat);e.position.set(x,.05,-210);scene.add(e)});
    const dashGroup=new THREE.Group();scene.add(dashGroup);
    for(let z=10;z>-480;z-=13){for(let x of [-3.65,3.65]){const d=new THREE.Mesh(new THREE.BoxGeometry(.13,.035,6),lineMat);d.position.set(x,.04,z);dashGroup.add(d)}}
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
      const root=new THREE.Group();
      const paint=new THREE.MeshPhysicalMaterial({color,metalness:.78,roughness:.2,clearcoat:1,clearcoatRoughness:.08});
      const carbon=mat(0x080a0e,.48,.3);
      const rubber=mat(0x08090c,.08,.92);
      const alloy=mat(0xb8c5d4,.92,.2);
      const glowMat=new THREE.MeshBasicMaterial({color:0xfff4e8});
      const tailMat=new THREE.MeshBasicMaterial({color:0xff123d});
      const shellShape=new THREE.Shape();
      shellShape.moveTo(-1.03,.47);shellShape.lineTo(-.92,.83);shellShape.lineTo(-.57,1.02);
      shellShape.lineTo(.55,1.02);shellShape.lineTo(.94,.82);shellShape.lineTo(1.08,.48);shellShape.closePath();
      const shell=new THREE.Mesh(new THREE.ExtrudeGeometry(shellShape,{depth:3.85,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.09,bevelThickness:.08}),paint);
      shell.position.z=-1.92;root.add(shell);
      const hood=new THREE.Mesh(new THREE.BoxGeometry(1.72,.13,1.12),paint);hood.position.set(0,1.00,-1.34);hood.rotation.x=-.035;root.add(hood);
      const frontBumper=new THREE.Mesh(new THREE.BoxGeometry(2.02,.17,.22),carbon);frontBumper.position.set(0,.56,-2.02);root.add(frontBumper);
      const cabinShape=new THREE.Shape();
      cabinShape.moveTo(-.72,.98);cabinShape.lineTo(-.48,1.55);cabinShape.lineTo(.42,1.55);cabinShape.lineTo(.72,.98);cabinShape.closePath();
      const cabin=new THREE.Mesh(new THREE.ExtrudeGeometry(cabinShape,{depth:1.75,bevelEnabled:true,bevelSegments:3,bevelSize:.045,bevelThickness:.05}),glassMat);
      cabin.position.set(0,0,-.78);root.add(cabin);
      const roof=new THREE.Mesh(new THREE.BoxGeometry(.92,.08,1.15),carbon);roof.position.set(0,1.58,.02);root.add(roof);
      const hoodLine=new THREE.Mesh(new THREE.BoxGeometry(.035,.012,1.2),mat(0xff9aaa,.5,.25));hoodLine.position.set(0,1.04,-1.18);root.add(hoodLine);
      const splitter=new THREE.Mesh(new THREE.BoxGeometry(2.25,.09,.38),carbon);splitter.position.set(0,.43,-2.03);root.add(splitter);
      const diffuser=new THREE.Mesh(new THREE.BoxGeometry(1.8,.12,.35),carbon);diffuser.position.set(0,.43,1.95);root.add(diffuser);
      const spoilerBar=new THREE.Mesh(new THREE.BoxGeometry(2.05,.09,.28),carbon);spoilerBar.position.set(0,1.15,1.7);root.add(spoilerBar);
      for(const x of [-.72,.72]){const support=new THREE.Mesh(new THREE.BoxGeometry(.07,.35,.08),alloy);support.position.set(x,1.0,1.68);root.add(support)}
      const wheelGeo=new THREE.CylinderGeometry(.43,.43,.3,20),rimGeo=new THREE.CylinderGeometry(.29,.29,.315,16);
      for(const x of [-1.02,1.02])for(const z of [-1.25,1.28]){
        const wheel=new THREE.Mesh(wheelGeo,rubber);wheel.rotation.z=Math.PI/2;wheel.position.set(x,.48,z);root.add(wheel);
        const rim=new THREE.Mesh(rimGeo,alloy);rim.rotation.z=Math.PI/2;rim.position.set(x*1.015,.48,z);root.add(rim);
        const hub=new THREE.Mesh(new THREE.CylinderGeometry(.09,.09,.33,12),carbon);hub.rotation.z=Math.PI/2;hub.position.set(x*1.02,.48,z);root.add(hub);
      }
      for(const x of [-.68,.68]){
        const lamp=new THREE.Mesh(new THREE.BoxGeometry(.48,.075,.06),glowMat);lamp.position.set(x,.82,-2.12);root.add(lamp);
        const rear=new THREE.Mesh(new THREE.BoxGeometry(.56,.09,.06),tailMat);rear.position.set(x,.78,2.02);root.add(rear);
      }
      const underglow=new THREE.Mesh(new THREE.PlaneGeometry(1.7,3.1),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.28,side:THREE.DoubleSide}));
      underglow.rotation.x=-Math.PI/2;underglow.position.y=.12;root.add(underglow);
      const glow=new THREE.PointLight(color,4,9);glow.position.set(0,.35,1.3);root.add(glow);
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
        camera.position.x=THREE.MathUtils.damp(camera.position.x,player.position.x*.42,3.8,dt);
        camera.position.y=THREE.MathUtils.damp(camera.position.y,4.35+(drifting?.22:0),3.4,dt);
        camera.lookAt(player.position.x*.22,1.0,-16);
        redLight.intensity=nitro?30:18;camera.fov=THREE.MathUtils.damp(camera.fov,nitro?78:70,3,dt);camera.updateProjectionMatrix();
        audioUpdate();
        window.asphaltXMultiplayer?.sendState({x:playerX,speed,steer,drifting});
      }else{
        player.rotation.y=Math.sin(now*.00055)*.025;
        camera.lookAt(0,1,-16);
        audioUpdate();
      }
      renderer.render(scene,camera);
    }
    requestAnimationFrame(animate);
    stage.classList.add("has-3d");
    stage.dataset.graphics="3d";
  }catch(err){console.warn("ASPHALT-X 3D mode unavailable; using 2D fallback.",err);fallback.style.display="block";document.getElementById("game3d")?.remove()}
})();