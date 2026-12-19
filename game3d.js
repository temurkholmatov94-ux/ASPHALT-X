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
      const paint=new THREE.MeshPhysicalMaterial({color,metalness:.68,roughness:.24,clearcoat:1,clearcoatRoughness:.1});
      const carbon=mat(0x080a0e,.55,.28),rubber=mat(0x08090c,.05,.95),alloy=mat(0xb8c5d4,.92,.2);
      const glass=new THREE.MeshPhysicalMaterial({color:0x10283c,metalness:.38,roughness:.14,clearcoat:1,clearcoatRoughness:.06});
      const head=new THREE.MeshBasicMaterial({color:0xf5fbff}),tail=new THREE.MeshBasicMaterial({color:0xff123d});
      // Low, wide, layered body: simple solid volumes avoid the unwanted pointed nose.
      const lower=new THREE.Mesh(new THREE.BoxGeometry(2.02,.42,4.05),paint);lower.position.set(0,.68,0);root.add(lower);
      const hood=new THREE.Mesh(new THREE.BoxGeometry(1.88,.18,1.48),paint);hood.position.set(0,.94,-1.22);root.add(hood);
      const rearDeck=new THREE.Mesh(new THREE.BoxGeometry(1.88,.17,.82),paint);rearDeck.position.set(0,.94,1.53);root.add(rearDeck);
      const cabin=new THREE.Mesh(new THREE.BoxGeometry(1.48,.57,1.78),glass);cabin.position.set(0,1.19,.02);root.add(cabin);
      const roof=new THREE.Mesh(new THREE.BoxGeometry(1.34,.09,1.18),paint);roof.position.set(0,1.52,.05);root.add(roof);
      const windshield=new THREE.Mesh(new THREE.BoxGeometry(1.34,.035,.56),glass);windshield.position.set(0,1.39,-.72);windshield.rotation.x=-.22;root.add(windshield);
      const rearGlass=new THREE.Mesh(new THREE.BoxGeometry(1.3,.035,.48),glass);rearGlass.position.set(0,1.39,.78);rearGlass.rotation.x=.22;root.add(rearGlass);
      const splitter=new THREE.Mesh(new THREE.BoxGeometry(2.18,.09,.32),carbon);splitter.position.set(0,.43,-2.08);root.add(splitter);
      const diffuser=new THREE.Mesh(new THREE.BoxGeometry(1.82,.12,.32),carbon);diffuser.position.set(0,.43,2.05);root.add(diffuser);
      const sideSkirtGeo=new THREE.BoxGeometry(.12,.18,2.75);
      for(const x of [-.99,.99]){const skirt=new THREE.Mesh(sideSkirtGeo,carbon);skirt.position.set(x,.53,0);root.add(skirt)}
      const spoiler=new THREE.Mesh(new THREE.BoxGeometry(2.05,.09,.28),carbon);spoiler.position.set(0,1.18,1.78);root.add(spoiler);
      for(const x of [-.72,.72]){const support=new THREE.Mesh(new THREE.BoxGeometry(.07,.28,.08),alloy);support.position.set(x,1.02,1.72);root.add(support)}
      const wheelGeo=new THREE.CylinderGeometry(.43,.43,.3,24),rimGeo=new THREE.CylinderGeometry(.29,.29,.315,20);
      const wheelParts=[];
      for(const x of [-1.02,1.02])for(const z of [-1.28,1.28]){
        const wheel=new THREE.Mesh(wheelGeo,rubber);wheel.rotation.z=Math.PI/2;wheel.position.set(x,.49,z);root.add(wheel);
        const rim=new THREE.Mesh(rimGeo,alloy);rim.rotation.z=Math.PI/2;rim.position.set(x*1.015,.49,z);root.add(rim);
        const hub=new THREE.Mesh(new THREE.CylinderGeometry(.09,.09,.33,16),carbon);hub.rotation.z=Math.PI/2;hub.position.set(x*1.02,.49,z);root.add(hub);
        wheelParts.push(wheel,rim,hub);
      }
      for(const x of [-.69,.69]){
        const lamp=new THREE.Mesh(new THREE.BoxGeometry(.48,.09,.055),head);lamp.position.set(x,.78,-2.055);root.add(lamp);
        const rearLamp=new THREE.Mesh(new THREE.BoxGeometry(.58,.1,.06),tail);rearLamp.position.set(x,.78,2.055);root.add(rearLamp);
      }
      const underglow=new THREE.Mesh(new THREE.PlaneGeometry(1.7,3.1),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.2,side:THREE.DoubleSide}));
      underglow.rotation.x=-Math.PI/2;underglow.position.y=.16;root.add(underglow);
      const glow=new THREE.PointLight(color,2.2,7);glow.position.set(0,.32,1.3);root.add(glow);
      root.userData.wheels=wheelParts;
      return root;
    }
    const player=makeCar(0xe9233e);player.scale.setScalar(.84);player.position.set(0,0,4);scene.add(player);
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
    function spawnRival(){const c=makeCar(rivalColors[Math.floor(Math.random()*rivalColors.length)]);c.scale.setScalar(.86);c.position.set([-5.7,0,5.7][Math.floor(Math.random()*3)],0,-100-Math.random()*120);c.userData.vx=0;c.userData.vz=0;c.userData.spin=0;c.userData.hitLock=0;scene.add(c);rivals.push(c)}
    for(let i=0;i<5;i++)spawnRival();
    const skyGlow=new THREE.Mesh(new THREE.SphereGeometry(8,12,8),new THREE.MeshBasicMaterial({color:0xe77c58}));skyGlow.position.set(-32,23,-190);scene.add(skyGlow);
    let active=false,last=performance.now(),speed=0,playerX=0,steer=0,drifting=false,engineCtx=null,engineOsc=null,engineGain=null,squealOsc=null,squealGain=null;
    let crashFlash=0,crashShake=0,crashSpin=0,playerImpactVX=0,playerImpactYaw=0,playerHitLock=0;
    const sparks=[];
    function burstSparks(x,z,side){for(let i=0;i<12;i++){const m=new THREE.Mesh(new THREE.SphereGeometry(.045+Math.random()*.045,5,5),new THREE.MeshBasicMaterial({color:i%3?0xffc45c:0xffffff}));m.position.set(x+(Math.random()-.5)*.8,.65+Math.random()*.8,z);scene.add(m);sparks.push({mesh:m,vx:side*(1+Math.random()*4)+(Math.random()-.5)*2,vy:1+Math.random()*3,vz:(Math.random()-.5)*5,life:.35+Math.random()*.35})}}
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
    function begin(){active=true;startAudio();speed=0;playerX=0;playerImpactVX=0;playerImpactYaw=0;playerHitLock=0;sparks.forEach(p=>scene.remove(p.mesh));sparks.length=0;rivals.forEach((r,i)=>{r.position.z=-65-i*30;r.position.x=[-5.7,0,5.7][i%3]});}
    document.getElementById("start-btn")?.addEventListener("click",begin);
    document.getElementById("restart-btn")?.addEventListener("click",begin);
    document.getElementById("resume-btn")?.addEventListener("click",()=>{active=true;startAudio()});
    document.getElementById("pause-layer")?.addEventListener("transitionend",()=>{if(!document.getElementById("pause-layer").classList.contains("hidden"))active=false});
    const keyMap={ArrowLeft:"ArrowLeft",ArrowRight:"ArrowRight",ArrowUp:"ArrowUp",ArrowDown:"ArrowDown"," ":"Space",a:"KeyA",A:"KeyA",d:"KeyD",D:"KeyD",w:"KeyW",W:"KeyW",s:"KeyS",S:"KeyS",x:"KeyX",X:"KeyX"};
    const keyCode=e=>keyMap[e.key]||e.code||e.key;
    window.addEventListener("keydown",e=>{const code=keyCode(e);if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space"].includes(code))e.preventDefault();pressed[code]=true;if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space"].includes(code))startAudio()},{capture:true});
    window.addEventListener("keyup",e=>{const code=keyCode(e);pressed[code]=false;pressed[e.code]=false;pressed[e.key]=false},{capture:true});
    window.addEventListener("blur",()=>{Object.keys(pressed).forEach(k=>pressed[k]=false)});
    const controls=[["left-btn","ArrowLeft"],["right-btn","ArrowRight"],["gas-btn","ArrowUp"],["brake-btn","ArrowDown"],["nitro-btn","Space"]];
    controls.forEach(([id,key])=>{const el=document.getElementById(id);if(!el)return;el.style.touchAction="none";el.addEventListener("pointerdown",e=>{e.preventDefault();el.setPointerCapture?.(e.pointerId);pressed[key]=true;startAudio()});const release=e=>{pressed[key]=false;if(e.pointerId!==undefined&&el.hasPointerCapture?.(e.pointerId))el.releasePointerCapture(e.pointerId)};["pointerup","pointercancel","lostpointercapture"].forEach(n=>el.addEventListener(n,release))});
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
        playerImpactVX*=Math.exp(-3.4*dt);
        playerImpactYaw*=Math.exp(-4.2*dt);
        playerX=THREE.MathUtils.clamp(playerX+(steer*dt*(8.5+(drifting?3:0)))+playerImpactVX*dt,-8,8);
        player.position.x=THREE.MathUtils.damp(player.position.x,playerX,12,dt);
        player.rotation.z=THREE.MathUtils.damp(player.rotation.z,-steer*(drifting?.22:.09),7,dt);
        player.rotation.y=THREE.MathUtils.damp(player.rotation.y,-steer*(drifting?.2:.07)+playerImpactYaw,6,dt);
        const wheelSpin=speed*dt*.075;
        player.userData.wheels?.forEach(w=>w.rotation.x+=wheelSpin);
        rivals.forEach(r=>r.userData.wheels?.forEach(w=>w.rotation.x+=wheelSpin*.8));
        player.position.y=.018+Math.sin(now*.018)*Math.min(.018,speed*.00007);
        dashGroup.children.forEach(d=>{d.position.z+=speed*dt*.72;if(d.position.z>12)d.position.z=-480});
        scenery.children.forEach(o=>{o.position.z+=speed*dt*.72;if(o.position.z>16)o.position.z=-480});
        // Traffic movement and physical arcade collisions.
        rivals.forEach((r,i)=>{
          const u=r.userData;
          r.position.z+=speed*dt*.55+dt*(9+i%3*3)+(u.vz||0)*dt;
          r.position.x+=(Math.sin(now*.0005+i)*.25+(u.vx||0))*dt;
          u.vx=(u.vx||0)*Math.exp(-2.8*dt);
          u.vz=(u.vz||0)*Math.exp(-1.9*dt);
          u.spin=(u.spin||0)*Math.exp(-3.2*dt);
          r.rotation.y=u.spin;
          r.rotation.z=-u.spin*.35;
          if(r.position.z>18){
            r.position.z=-120-Math.random()*100;
            r.position.x=[-5.7,0,5.7][Math.floor(Math.random()*3)];
            u.vx=0;u.vz=0;u.spin=0;r.rotation.set(0,0,0);u.hitLock=0;
          }
          // Player-vs-rival overlap: separate both cars, transfer impact momentum.
          const dx=r.position.x-player.position.x;
          const dz=r.position.z-player.position.z;
          if(Math.abs(dx)<2.05&&Math.abs(dz)<3.75&&u.hitLock<now&&playerHitLock<now){
            const side=Math.abs(dx)>.08?Math.sign(dx):(Math.random()<.5?-1:1);
            const overlapX=2.05-Math.abs(dx);
            const overlapZ=3.75-Math.abs(dz);
            const impact=Math.min(1,Math.max(.35,speed/150));
            // Move both cars out of overlap immediately.
            playerX=THREE.MathUtils.clamp(playerX-side*(overlapX*.62+.28),-8,8);
            player.position.x=THREE.MathUtils.clamp(player.position.x-side*(overlapX*.62+.28),-8,8);
            r.position.x=THREE.MathUtils.clamp(r.position.x+side*(overlapX*.78+.35),-8.5,8.5);
            // A glancing side impact produces lateral shove; a front/rear hit adds recoil.
            u.vx=side*(3.2+impact*4.5);
            u.vz=-Math.sign(dz||1)*(2.5+impact*5);
            u.spin=-side*(.45+impact*.7);
            u.hitLock=now+850;
            speed=Math.max(18,speed*(.48-impact*.12));
            crashFlash=.65;crashShake=.75;crashSpin=-side*(.55+impact*.5);
            player.rotation.y=side*.24;
            player.rotation.z=-side*.28;
            burstSparks((player.position.x+r.position.x)*.5,(player.position.z+r.position.z)*.5,side);
          }
        });
        // Rival cars can collide with one another too.
        for(let i=0;i<rivals.length;i++)for(let j=i+1;j<rivals.length;j++){
          const a=rivals[i],b=rivals[j],au=a.userData,bu=b.userData;
          const dx=b.position.x-a.position.x,dz=b.position.z-a.position.z;
          if(Math.abs(dx)<1.75&&Math.abs(dz)<3.25&&Math.max(au.hitLock||0,bu.hitLock||0)<now){
            const side=dx===0?(i%2?1:-1):Math.sign(dx);
            const push=(1.75-Math.abs(dx))*.7+.45;
            a.position.x-=side*push;b.position.x+=side*push;
            au.vx=-side*3.5;bu.vx=side*3.5;
            au.vz=-1.8;bu.vz=1.8;
            au.spin=side*.55;bu.spin=-side*.55;
            au.hitLock=bu.hitLock=now+700;
            burstSparks((a.position.x+b.position.x)*.5,(a.position.z+b.position.z)*.5,side);
          }
        }
        for(let i=sparks.length-1;i>=0;i--){const p=sparks[i];p.life-=dt;p.vy-=9*dt;p.mesh.position.x+=p.vx*dt;p.mesh.position.y+=p.vy*dt;p.mesh.position.z+=p.vz*dt;p.mesh.scale.multiplyScalar(Math.max(.01,1-dt*2));if(p.life<=0){scene.remove(p.mesh);p.mesh.geometry.dispose();p.mesh.material.dispose();sparks.splice(i,1)}}
        if(crashShake>0){
          crashShake=Math.max(0,crashShake-dt*1.8);
          camera.position.x+=Math.sin(now*.09)*crashShake*.5;
          camera.position.y+=Math.cos(now*.11)*crashShake*.22;
          player.rotation.z=THREE.MathUtils.damp(player.rotation.z,crashSpin,8,dt);
          crashSpin=THREE.MathUtils.damp(crashSpin,0,4,dt);
        }
        if(crashFlash>0){crashFlash=Math.max(0,crashFlash-dt);redLight.intensity=38+crashFlash*22;}

        camera.position.x=THREE.MathUtils.damp(camera.position.x,player.position.x*.18,3.8,dt);
        camera.position.y=THREE.MathUtils.damp(camera.position.y,4.35+(drifting?.22:0),3.4,dt);
        camera.lookAt(player.position.x*.2,.85,-14);
        redLight.intensity=nitro?30:18;camera.fov=THREE.MathUtils.damp(camera.fov,nitro?78:70,3,dt);camera.updateProjectionMatrix();
        camera.position.z=THREE.MathUtils.damp(camera.position.z,nitro?10.1:9.2,3,dt);
        audioUpdate();
        window.asphaltXMultiplayer?.sendState({x:playerX,speed,steer,drifting});
      }else{
        player.rotation.y=Math.sin(now*.00055)*.025;
        camera.lookAt(0,.85,-14);
        audioUpdate();
      }
      renderer.render(scene,camera);
    }
    requestAnimationFrame(animate);
    stage.classList.add("has-3d");
    stage.dataset.graphics="3d";
  }catch(err){console.warn("ASPHALT-X 3D mode unavailable; using 2D fallback.",err);fallback.style.display="block";document.getElementById("game3d")?.remove()}
})();