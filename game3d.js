// ASPHALT-X world-space 3D mode. Falls back to Canvas only on initialization failure.
import {newVehicle,stepVehicle,frontWheelAngle,wheelTravel,fixedClock,box,overlaps,clamp,CITY} from './physics.mjs?v=physics3';
import {cityLayout} from './city.mjs?v=physics3';
(async()=>{
  const stage=document.querySelector(".stage"),fallback=document.getElementById("game");
  if(!stage||!fallback)return;
  try{
    const diagnostics=window.ASPHALT_X_DIAGNOSTICS;
    let THREE;
    try { THREE=await import("./node_modules/three/build/three.module.js"); }
    catch(localError){
      diagnostics?.record("Local engine load failed",localError);
      try { THREE=await import("https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js"); }
      catch(primaryError){diagnostics?.record("CDN load failed",primaryError);THREE=await import("https://unpkg.com/three@0.160.0/build/three.module.js");}
    }
    if(stage.dataset.graphics==="2d")return; // Watchdog already selected compatibility mode.
    // External showroom assets never block the playable city.
    let gltfLoader=null;
    const mobile=matchMedia("(pointer: coarse)").matches || innerWidth<700;
    const renderer=new THREE.WebGLRenderer({antialias:!mobile,alpha:false,powerPreference:"high-performance"});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,mobile?1.25:1.6));
    renderer.setSize(Math.max(1,stage.clientWidth),Math.max(1,stage.clientHeight),false);
    renderer.outputColorSpace=THREE.SRGBColorSpace;
    renderer.toneMapping=THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.28;
    renderer.domElement.id="game3d";
    renderer.domElement.setAttribute("aria-label","ASPHALT-X real-time 3D racing scene");
    stage.insertBefore(renderer.domElement,stage.firstChild);
    fallback.style.display="none";
    const scene=new THREE.Scene();
    scene.background=new THREE.Color(0x18263b);
    scene.fog=new THREE.FogExp2(0x18263b,.004);
    const camera=new THREE.PerspectiveCamera(70,stage.clientWidth/stage.clientHeight,.1,500);
    camera.position.set(0,5.15,14.2);
    const hemi=new THREE.HemisphereLight(0xdceaff,0x17131a,2.0);scene.add(hemi);
    const sun=new THREE.DirectionalLight(0xffe8d5,3.6);sun.position.set(-18,32,12);sun.castShadow=false;scene.add(sun);
    const fill=new THREE.DirectionalLight(0x8ebcff,.8);fill.position.set(20,12,-30);scene.add(fill);
    const redLight=new THREE.PointLight(0xff183c,22,34);redLight.position.set(0,2,4);scene.add(redLight);
    const mat=(color,metalness=0,roughness=.6)=>new THREE.MeshStandardMaterial({color,metalness,roughness});
    const groundMat=mat(0x252a32,.05,.9);
    const ground=new THREE.Mesh(new THREE.PlaneGeometry(430,430),groundMat);
    ground.rotation.x=-Math.PI/2;ground.position.y=-.065;scene.add(ground);
    const city=cityLayout();
    // All static city boxes are instanced by material class, not one draw call per window.
    const cityGeometry=new THREE.BoxGeometry(1,1,1),batches=new Map(),cityMaterials=new Map();
    for(const visual of city.visuals){
      // Partition the largest batch (windows) so the renderer can cull off-screen blocks.
      const key=visual.kind==="window"?visual.kind+":"+Math.floor(visual.x/80)+":"+Math.floor(visual.z/80):visual.kind;
      if(!batches.has(key))batches.set(key,[]);
      batches.get(key).push(visual);
    }
    const matrix=new THREE.Matrix4(),color=new THREE.Color();
    for(const [key,items] of batches){
      const kind=key.split(":")[0];
      if(!cityMaterials.has(kind))cityMaterials.set(kind,kind==='window'||kind==='paint'?new THREE.MeshBasicMaterial({color:0xffffff}):mat(0xffffff,.12,.82));
      const material=cityMaterials.get(kind);
      const mesh=new THREE.InstancedMesh(cityGeometry,material,items.length);
      items.forEach((v,i)=>{
        matrix.makeScale(v.w,v.h,v.d);matrix.setPosition(v.x,v.y,v.z);
        mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color.setHex(v.color));
      });
      mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;
      mesh.computeBoundingSphere();scene.add(mesh);
    }
    scene.background.setHex(0x27364b);scene.fog.color.copy(scene.background);
    const moon=new THREE.Mesh(new THREE.SphereGeometry(3.5,16,12),new THREE.MeshBasicMaterial({color:0xf2e4c8}));moon.position.set(48,43,-180);scene.add(moon);
    const disposeCar=root=>{
      if(!root)return;
      const geometries=new Set(),materials=new Set();
      root.traverse(o=>{if(o.isMesh&&!o.userData.sharedAsset){geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m)}});
      geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());
    };
    function makeCar(color=0xe9233e,style='vortex',custom={}){
      const root=new THREE.Group();
      const design={vortex:{width:1,length:1,roof:1,wing:1.0,wheel:.43,spokes:10},pulse:{width:.94,length:.98,roof:.92,wing:.65,wheel:.4,spokes:8},apex:{width:1.08,length:1.08,roof:.82,wing:1.5,wheel:.46,spokes:12},venom:{width:1.12,length:1.0,roof:.88,wing:1.35,wheel:.45,spokes:10},phantom:{width:1.02,length:1.06,roof:.94,wing:1.15,wheel:.44,spokes:6},titan:{width:1.16,length:1.12,roof:1.08,wing:.9,wheel:.48,spokes:10}}[style]||{width:1,length:1,roof:1,wing:1,wheel:.43,spokes:10};
      const paint=new THREE.MeshPhysicalMaterial({color,metalness:.72,roughness:.2,clearcoat:1,clearcoatRoughness:.08});
      const carbon=mat(0x080a0e,.72,.24),rubber=mat(0x08090c,.05,.92),alloy=mat(custom.rims==='black'?0x151922:custom.rims==='gold'?0xd7a443:custom.rims==='red'?0xc72a43:0xc5d0dc,.95,.18);
      const glass=new THREE.MeshPhysicalMaterial({color:0x071725,metalness:.48,roughness:.1,clearcoat:1,clearcoatRoughness:.04});
      const head=new THREE.MeshBasicMaterial({color:0xeaf8ff}),tail=new THREE.MeshBasicMaterial({color:0xff123d});
      const dark=mat(0x141a22,.45,.32),vent=mat(0x030507,.25,.5);
      // Sculpted continuous body shell: wide haunches, pinched waist and a low nose.
      const stations=[
        {z:-2.12,w:.76,y:.48,h:.16},{z:-1.86,w:.94,y:.58,h:.28},
        {z:-1.35,w:1.00,y:.66,h:.34},{z:-.72,w:.96,y:.69,h:.36},
        {z:0,w:.99,y:.68,h:.37},{z:.78,w:1.04,y:.67,h:.38},
        {z:1.42,w:1.02,y:.65,h:.36},{z:1.88,w:.94,y:.56,h:.27},
        {z:2.08,w:.78,y:.48,h:.16}
      ];
      const ring=[[-.72,-.55],[-1,-.12],[-.92,.62],[-.62,1],[0,1.06],[.62,1],[.92,.62],[1,-.12],[.72,-.55]];
      const verts=[],indices=[];
      for(const s of stations)for(const [x,y] of ring)verts.push(x*s.w*design.width,(s.y+y*s.h)*(y>0?design.roof:1),s.z*design.length);
      for(let j=0;j<stations.length-1;j++)for(let k=0;k<ring.length;k++){
        const p=j*ring.length+k,q=j*ring.length+(k+1)%ring.length;
        indices.push(p,p+ring.length,q,q,p+ring.length,q+ring.length);
      }
      // Close both ends of the body. Ring winding is clockwise when viewed from +Z.
      for(const [station,reverse] of [[0,false],[stations.length-1,true]]){
        const st=stations[station],center=verts.length/3;verts.push(0,st.y,st.z*design.length);
        for(let k=0;k<ring.length;k++){
          const a=station*ring.length+k,b=station*ring.length+(k+1)%ring.length;
          if(reverse)indices.push(center,b,a);else indices.push(center,a,b);
        }
      }
      const shellGeo=new THREE.BufferGeometry();shellGeo.setAttribute("position",new THREE.Float32BufferAttribute(verts,3));shellGeo.setIndex(indices);shellGeo.computeVertexNormals();
      const shell=new THREE.Mesh(shellGeo,paint);root.add(shell);
      // Central carbon floor and aerodynamic front/rear splitters.
      const floor=new THREE.Mesh(new THREE.BoxGeometry(1.72,.16,3.65),carbon);floor.position.set(0,.43,0);root.add(floor);
      const splitter=new THREE.Mesh(new THREE.BoxGeometry(2.18,.065,.42),carbon);splitter.position.set(0,.39,-2.03);root.add(splitter);
      const diffuser=new THREE.Mesh(new THREE.BoxGeometry(1.82,.12,.48),carbon);diffuser.position.set(0,.4,1.94);root.add(diffuser);
      for(let x of [-.58,-.2,.2,.58]){const fin=new THREE.Mesh(new THREE.BoxGeometry(.055,.12,.42),alloy);fin.position.set(x,.39,1.95);root.add(fin)}
      // Low teardrop cockpit with a wraparound dark glass canopy.
      const canopy=new THREE.Mesh(new THREE.SphereGeometry(1,24,16,0,Math.PI*2,0,Math.PI/2),glass);
      canopy.scale.set(.78*design.width,.59*design.roof,1.03*design.length);canopy.position.set(0,1.03*design.roof,.02);root.add(canopy);
      const roof=new THREE.Mesh(new THREE.BoxGeometry(1.12*design.width,.055,.72*design.length),paint);roof.position.set(0,1.58*design.roof,.08);roof.rotation.x=-.04;root.add(roof);
      const windshield=new THREE.Mesh(new THREE.BoxGeometry(1.3,.035,.48),glass);windshield.position.set(0,1.32,-.66);windshield.rotation.x=-.38;root.add(windshield);
      const rearGlass=new THREE.Mesh(new THREE.BoxGeometry(1.24,.035,.42),glass);rearGlass.position.set(0,1.3,.72);rearGlass.rotation.x=.36;root.add(rearGlass);
      // Side skirts, sculpted intakes, mirrors and cooling vents.
      for(const side of [-1,1]){
        const skirt=new THREE.Mesh(new THREE.BoxGeometry(.13,.16,2.72),carbon);skirt.position.set(side*.99,.48,0);root.add(skirt);
        const intake=new THREE.Mesh(new THREE.BoxGeometry(.035,.23,.68),vent);intake.position.set(side*1.005,.72,.48);root.add(intake);
        const intakeLip=new THREE.Mesh(new THREE.BoxGeometry(.055,.055,.76),alloy);intakeLip.position.set(side*1.02,.59,.48);root.add(intakeLip);
        const mirror=new THREE.Mesh(new THREE.SphereGeometry(.13,10,8),paint);mirror.scale.set(1,.55,1.35);mirror.position.set(side*1.04,1.12,-.55);root.add(mirror);
        const mirrorStem=new THREE.Mesh(new THREE.BoxGeometry(.045,.18,.08),carbon);mirrorStem.position.set(side*.99,1.04,-.52);root.add(mirrorStem);
        for(let j=0;j<3;j++){const slat=new THREE.Mesh(new THREE.BoxGeometry(.035,.018,.28),alloy);slat.position.set(side*1.012,.83+j*.045,-1.38);root.add(slat)}
      }
      // Wide performance tyres, multi-spoke forged rims and brake hubs.
      const wheelGeo=new THREE.CylinderGeometry(design.wheel,design.wheel,.31,20),rimGeo=new THREE.CylinderGeometry(design.wheel*.72,design.wheel*.72,.325,16);
      const wheelParts=[],steeringWheels=[],wheelPivots=[];
      for(const side of [-1,1])for(const axle of [-1,1]){
        const x=side*1.02*design.width,z=axle*1.28*design.length;
        const pivot=new THREE.Group();pivot.position.set(x,design.wheel,z);root.add(pivot);wheelPivots.push(pivot);
        const rolling=new THREE.Group();pivot.add(rolling);
        const wheel=new THREE.Mesh(wheelGeo,rubber);wheel.rotation.z=Math.PI/2;rolling.add(wheel);
        const rim=new THREE.Mesh(rimGeo,alloy);rim.rotation.z=Math.PI/2;rim.position.x=side*.012;rolling.add(rim);
        const hub=new THREE.Mesh(new THREE.CylinderGeometry(.105,.105,.34,12),carbon);hub.rotation.z=Math.PI/2;rolling.add(hub);
        for(let spoke=0;spoke<design.spokes;spoke++){
          const bar=new THREE.Mesh(new THREE.BoxGeometry(.025,design.wheel*.76,.045),carbon);
          bar.position.x=side*.174;bar.rotation.x=spoke*Math.PI*2/design.spokes;rolling.add(bar);
        }
        wheelParts.push(rolling);
        if(axle<0)steeringWheels.push(pivot);
      }
      root.userData.wheelRadius=design.wheel;
      root.userData.halfWidth=Math.max(1.02*design.width+.45,(custom.spoiler==='large'?2.65:custom.spoiler==='low'?1.82:2.12)*design.wing/2);
      root.userData.halfLength=2.22*design.length;
      root.userData.wheelbase=2.56*design.length;
      // Razor-thin LED headlights, rear light bar and quad exhausts.
      for(const x of [-.68,.68]){
        const lamp=new THREE.Mesh(new THREE.BoxGeometry(.52,.045,.075),head);lamp.position.set(x,.73,-1.96);lamp.rotation.y=x<0?-.12:.12;root.add(lamp);
        const rearLamp=new THREE.Mesh(new THREE.BoxGeometry(.66,.07,.055),tail);rearLamp.position.set(x,.73,1.98);root.add(rearLamp);
        const exhaust=new THREE.Mesh(new THREE.CylinderGeometry(.105,.105,.12,16),alloy);exhaust.rotation.x=Math.PI/2;exhaust.position.set(x*.72,.48,2.04);root.add(exhaust);
      }
      // Fixed active aero wing and subtle underbody glow.
      const wingWidth=custom.spoiler==='large'?2.65:custom.spoiler==='low'?1.82:2.12;const wing=new THREE.Mesh(new THREE.BoxGeometry(wingWidth*design.wing,.075,.32),carbon);wing.position.set(0,custom.spoiler==='low'?1.12:1.23,1.76);root.add(wing);
      for(const x of [-.72,.72]){const support=new THREE.Mesh(new THREE.BoxGeometry(.055,.34,.07),alloy);support.position.set(x,1.06,1.7);root.add(support)}
      const neonColor=custom.neon==='blue'?0x16cfff:custom.neon==='purple'?0xa855f7:custom.neon==='green'?0x21e69a:custom.neon==='gold'?0xffc247:color;const underglow=new THREE.Mesh(new THREE.PlaneGeometry(1.8,3.35),new THREE.MeshBasicMaterial({color:neonColor,transparent:true,opacity:custom.neon==='off'?.015:.23,side:THREE.DoubleSide}));underglow.rotation.x=-Math.PI/2;underglow.position.y=.17;root.add(underglow);
      
      // Model-specific aero packages and body accents.
      if(style==="apex"||style==="venom"){
        for(const side of [-1,1]){
          const canard=new THREE.Mesh(new THREE.BoxGeometry(.48,.045,.22),carbon);canard.position.set(side*1.02,.52,-1.82);canard.rotation.y=side*.22;root.add(canard);
          const ventTop=new THREE.Mesh(new THREE.BoxGeometry(.22,.035,.48),dark);ventTop.position.set(side*.48,.91,-1.12);root.add(ventTop);
        }
        const wingEndL=new THREE.Mesh(new THREE.BoxGeometry(.08,.22,.36),paint);wingEndL.position.set(-1.08*design.wing,1.23,1.76);root.add(wingEndL);
        const wingEndR=wingEndL.clone();wingEndR.position.x=1.08*design.wing;root.add(wingEndR);
      }
      if(style==="pulse"){
        const frontLip=new THREE.Mesh(new THREE.BoxGeometry(2.25,.08,.25),paint);frontLip.position.set(0,.46,-2.08);root.add(frontLip);
        const rearStrip=new THREE.Mesh(new THREE.BoxGeometry(1.65,.045,.07),head);rearStrip.position.set(0,.78,2);root.add(rearStrip);
      }
      if(style==="phantom"){
        for(const side of [-1,1]){
          const flare=new THREE.Mesh(new THREE.BoxGeometry(.12,.24,1.15),carbon);flare.position.set(side*1.08,.58,.9);root.add(flare);
        }
        const driftWing=new THREE.Mesh(new THREE.BoxGeometry(2.32,.09,.38),paint);driftWing.position.set(0,1.45,1.72);root.add(driftWing);
      }
      if(style==="titan"){
        const hood=new THREE.Mesh(new THREE.BoxGeometry(.52,.06,.88),carbon);hood.position.set(0,.91,-1.15);root.add(hood);
        const roofScoop=new THREE.Mesh(new THREE.BoxGeometry(.48,.18,.58),carbon);roofScoop.position.set(0,1.68,.1);root.add(roofScoop);
      }
      if(custom.kit==="wide"){for(const side of [-1,1])for(const z of [-1.28,1.28]){const flare=new THREE.Mesh(new THREE.BoxGeometry(.16,.3,.82),carbon);flare.position.set(side*1.12,.61,z);root.add(flare)}const lip=new THREE.Mesh(new THREE.BoxGeometry(2.42,.07,.34),paint);lip.position.set(0,.43,-2.12);root.add(lip)}else if(custom.kit==="street"){for(const side of [-1,1]){const blade=new THREE.Mesh(new THREE.BoxGeometry(.2,.07,2.8),paint);blade.position.set(side*1.03,.38,0);root.add(blade)}}
      const shadow=new THREE.Mesh(new THREE.CircleGeometry(1,24),new THREE.MeshBasicMaterial({color:0x05070b,transparent:true,opacity:.42,depthWrite:false}));
      shadow.rotation.x=-Math.PI/2;shadow.scale.set(1.3*design.width,2.15*design.length,1);shadow.position.y=.008;root.add(shadow);
      // Keep contact patches and ground shadow stationary while the sprung chassis
      // independently pitches, rolls and heaves over the four wheels.
      const chassis=new THREE.Group();
      for(const part of [...root.children])if(part!==shadow&&!wheelPivots.includes(part))chassis.add(part);
      root.add(chassis);
      chassis.position.y=custom.ride==="high"?.12:0;
      root.userData.chassis=chassis;root.userData.wheelPivots=wheelPivots;root.userData.brakeLights=tail;
      root.userData.wheels=wheelParts;root.userData.steeringWheels=steeringWheels;
      return root;
    }
    const carProfiles={
      vortex:{name:"JDM TUNER SPORTS CAR",color:0xe9233e,topSpeed:280,accel:95,handling:1.0,drift:1.0,width:1,length:1},
      pulse:{name:"BLUE SPORTS CAR",color:0x18a9ed,topSpeed:265,accel:125,handling:.92,drift:.95,width:.96,length:.98},
      apex:{name:"ORANGE SUPERCAR",color:0xe6a13a,topSpeed:310,accel:82,handling:.82,drift:.9,width:1.02,length:1.04},
      venom:{name:"GRAY SPORTS CAR",color:0x24bd78,topSpeed:290,accel:100,handling:1.18,drift:1.04,width:1.04,length:.98},
      phantom:{name:"DRIFT SEDAN",color:0x9865e8,topSpeed:275,accel:92,handling:1.02,drift:1.35,width:.98,length:1.08},
      titan:{name:"WHITE SPORTS CAR",color:0xd5e0eb,topSpeed:300,accel:105,handling:.88,drift:.82,width:1.12,length:1.08}
    };
    // CC0 realistic GLB vehicles; procedural cars remain as a loading fallback.

    const carAssetUrls={vortex:"https://cdn.mint.gg/owned-artifacts/976c83fc5cb1b2fa07eb22a3b938efe95ad8bdb77c5e1650950ce33d3a4da6d6",pulse:"https://cdn.mint.gg/owned-artifacts/5fd14cf8dd82a15b4716da69bd19d70293fa63db75b1f017f960e8b5439fff87",apex:"https://cdn.mint.gg/owned-artifacts/aea794d9f72dc46ad1dbde93db24a3e51704af4e9482fdbe6dbda56c66b9b322",venom:"https://cdn.mint.gg/owned-artifacts/8613efbd52c92ba1b9c577dc3845483bdc53861edad274584ec178b602b27cef",phantom:"https://cdn.mint.gg/owned-artifacts/a48562173ee793d79703636cb0ccc623ae9b75bd3299837797fbad45f7dc6946",titan:"https://cdn.mint.gg/owned-artifacts/acc954efb46bff72fba0f3f1135e5a658b6bce6c5882ff1c2259c78f5ab1bfe4"};
    const loadedCarAssets=new Map();
    const pendingCarAssets=new Map();
    const failedCarAssets=new Set();
    function applyRealCarModel(root,style="vortex"){
      if(!gltfLoader)return;
      const url=carAssetUrls[style]||carAssetUrls.vortex;
      const install=source=>{
        if(!root||!root.parent)return false;
        if(root.userData.realModel)return true;
        const model=source.clone(true);
        model.rotation.y=Math.PI;
        model.updateMatrixWorld(true);
        let bounds=new THREE.Box3().setFromObject(model);
        let size=bounds.getSize(new THREE.Vector3());
        const longest=Math.max(size.x,size.z);
        if(!Number.isFinite(longest)||longest<.05){console.warn("ASPHALT-X invalid car dimensions",style,size);return false}
        // The race chassis is about 4.4 game units long; keep real proportions.
        const scale=4.4/longest;
        model.scale.setScalar(scale);
        model.updateMatrixWorld(true);
        bounds.setFromObject(model);
        const center=bounds.getCenter(new THREE.Vector3());
        model.position.x-=center.x;
        model.position.z-=center.z;
        model.position.y-=bounds.min.y;
        model.updateMatrixWorld(true);
        disposeCar(root);root.clear();
        model.traverse(o=>{if(o.isMesh)o.userData.sharedAsset=true});
        root.add(model);
        root.userData.wheels=[];root.userData.steeringWheels=[];
        root.userData.realModel=true;
        root.userData.modelStyle=style;
        return true;
      };
      const attach=source=>{
        // Selecting another car or starting a race can remove the showroom root while GLB loads.
        // This is normal cancellation, not an error. The cached model remains available.
        if(!root?.parent)return;
        if(install(source))window.dispatchEvent(new CustomEvent("asphalt-car-model",{detail:{status:"loaded",style}}));
        else console.warn("[ASPHALT-X] Optional showroom model has invalid geometry:",style);
      };
      if(loadedCarAssets.has(url)){attach(loadedCarAssets.get(url));return;}
      if(failedCarAssets.has(url))return;
      let pending=pendingCarAssets.get(url);
      if(!pending){
        console.info("[ASPHALT-X] Loading real GLB:",style,url);
        pending=gltfLoader.loadAsync(url,event=>{
          if(event.total)console.info("[ASPHALT-X] GLB progress:",style,Math.round(event.loaded/event.total*100)+"%");
        }).then(gltf=>{
          loadedCarAssets.set(url,gltf.scene);
          console.info("[ASPHALT-X] GLB loaded:",style,"scenes:",gltf.scenes?.length);
          return gltf.scene;
        }).catch(error=>{
          failedCarAssets.add(url);
          diagnostics?.record("Optional showroom model unavailable",style+": "+String(error));
          console.warn("[ASPHALT-X] Optional showroom model unavailable:",style,error);
          window.dispatchEvent(new CustomEvent("asphalt-car-model",{detail:{status:"error",style,message:String(error)}}));
          return null;
        }).finally(()=>pendingCarAssets.delete(url));
        pendingCarAssets.set(url,pending);
      }
      pending.then(source=>{if(source)attach(source);}).catch(error=>diagnostics?.record("Showroom model attachment error",error));
    }
    let selectedCar=carProfiles.apex;
    const tuning={engine:0,tyres:0,aero:0,paint:"stock",kit:"factory",rims:"silver",neon:"off",spoiler:"standard",ride:"normal"};
    const paintColors={red:0xf12643,blue:0x168eea,green:0x17a96d,purple:0x8b55db,gold:0xd9a441,white:0xe8edf4,black:0x171b24};
    function tunedStats(){return {topSpeed:selectedCar.topSpeed+tuning.engine*12+tuning.aero*2,accel:selectedCar.accel+tuning.engine*13,handling:selectedCar.handling*(1+tuning.tyres*.075+tuning.aero*.045),drift:selectedCar.drift*(1+tuning.tyres*.035)}}
    let player=makeCar(selectedCar.color,'apex');player.scale.set(.84,.84,.84);player.position.set(0,0,4);scene.add(player);
    const previewCanvas=document.getElementById("garage-preview");
    let previewRenderer=null,previewScene=null,previewCamera=null,previewCar=null;
    if(previewCanvas){
      previewScene=new THREE.Scene();previewScene.background=new THREE.Color(0x100b10);
      previewCamera=new THREE.PerspectiveCamera(34,1,.1,100);previewCamera.position.set(6,3.4,7.2);previewCamera.lookAt(0,.55,0);
      previewScene.add(new THREE.HemisphereLight(0xe8efff,0x21121a,2.2));
      const keyLight=new THREE.DirectionalLight(0xffd5c8,3.1);keyLight.position.set(-4,8,6);previewScene.add(keyLight);
      const rimLight=new THREE.DirectionalLight(0xff244d,2.2);rimLight.position.set(5,3,-5);previewScene.add(rimLight);
      const floor=new THREE.Mesh(new THREE.CircleGeometry(5,48),mat(0x25202a,.5,.45));floor.rotation.x=-Math.PI/2;floor.position.y=-.08;previewScene.add(floor);
      try{previewRenderer=new THREE.WebGLRenderer({canvas:previewCanvas,antialias:true,alpha:false,powerPreference:"low-power"});previewRenderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.25));previewRenderer.outputColorSpace=THREE.SRGBColorSpace;previewRenderer.toneMapping=THREE.ACESFilmicToneMapping;}catch(error){previewRenderer=null}
    }
    function updateGaragePreview(){
      if(!previewScene||!previewRenderer)return;
      if(previewCar){previewScene.remove(previewCar);disposeCar(previewCar);}
      const color=tuning.paint==="stock"?selectedCar.color:paintColors[tuning.paint];
      const style=Object.keys(carProfiles).find(k=>carProfiles[k]===selectedCar)||"vortex";
      previewCar=makeCar(color,style,tuning);previewCar.scale.set(.95*selectedCar.width,.95,.95*selectedCar.length);previewCar.rotation.y=-.38;previewScene.add(previewCar);if(tuning.paint==="stock"&&tuning.kit==="factory"&&tuning.rims==="silver"&&tuning.neon==="off"&&tuning.spoiler==="standard"&&tuning.ride==="normal")applyRealCarModel(previewCar,style);
      const name=document.getElementById("showroom-name"),spec=document.getElementById("showroom-spec");
      if(name)name.textContent=selectedCar.name;
      if(spec)spec.textContent=(tuning.kit==="factory"?"FACTORY BODY":tuning.kit.toUpperCase()+" KIT")+" · "+(tuning.neon==="off"?"NO UNDERGLOW":tuning.neon.toUpperCase()+" NEON")+" · "+tuning.rims.toUpperCase()+" RIMS";
    }
    function resizeGaragePreview(){if(!previewRenderer||!previewCanvas||!previewCamera)return;const w=previewCanvas.clientWidth,h=previewCanvas.clientHeight;if(!w||!h)return;previewRenderer.setSize(w,h,false);previewCamera.aspect=w/h;previewCamera.updateProjectionMatrix()}
    if(previewCanvas){new ResizeObserver(resizeGaragePreview).observe(previewCanvas);window.addEventListener("resize",resizeGaragePreview)}
    function refreshTunedCar(forStart=false){
      if(started&&!finished&&!forStart){updateGaragePreview();return;}
      const color=tuning.paint==="stock"?selectedCar.color:paintColors[tuning.paint];
      const style=Object.keys(carProfiles).find(k=>carProfiles[k]===selectedCar)||"vortex";
      const replacement=makeCar(color,style,tuning);
      replacement.scale.set(.84*selectedCar.width,.84,.84*selectedCar.length);
      replacement.position.copy(player.position);
      replacement.rotation.copy(player.rotation);
      scene.remove(player);disposeCar(player);player=replacement;scene.add(player);
      configureBody();updateGaragePreview();
    }
    function updateTuningUI(){
      const stats=tunedStats(),put=(id,value)=>{const el=document.getElementById(id);if(el)el.textContent=value};
      put("tune-speed",Math.round(stats.topSpeed));put("tune-accel",Math.round(stats.accel));put("tune-handling",Math.round(stats.handling*88));
      const total=tuning.engine+tuning.tyres+tuning.aero;
      put("tune-level",total===0?"STOCK":"STAGE "+total);
      put("tuning-selected",selectedCar.name+" · "+(total===0?"STOCK":"CUSTOM BUILD"));
    }
    function applyTuning(){
      tuning.engine=Number(document.getElementById("tune-engine")?.value||0);
      tuning.tyres=Number(document.getElementById("tune-tyres")?.value||0);
      tuning.aero=Number(document.getElementById("tune-aero")?.value||0);
      tuning.paint=document.getElementById("tune-paint")?.value||"stock";
      tuning.kit=document.getElementById("tune-kit")?.value||"factory";
      tuning.rims=document.getElementById("tune-rims")?.value||"silver";
      tuning.neon=document.getElementById("tune-neon")?.value||"off";
      tuning.spoiler=document.getElementById("tune-spoiler")?.value||"standard";
      tuning.ride=document.getElementById("tune-ride")?.value||"normal";
      refreshTunedCar();updateTuningUI();
    }
    ["tune-engine","tune-tyres","tune-aero","tune-paint","tune-kit","tune-rims","tune-neon","tune-spoiler","tune-ride"].forEach(id=>document.getElementById(id)?.addEventListener("change",applyTuning));
    document.getElementById("tune-reset")?.addEventListener("click",()=>{
      ["tune-engine","tune-tyres","tune-aero"].forEach(id=>{const el=document.getElementById(id);if(el)el.value="0"});
      const paint=document.getElementById("tune-paint");if(paint)paint.value="stock";
      const defaults={"tune-kit":"factory","tune-rims":"silver","tune-neon":"off","tune-spoiler":"standard","tune-ride":"normal"};Object.entries(defaults).forEach(([id,value])=>{const el=document.getElementById(id);if(el)el.value=value});
      applyTuning();
    });
    updateTuningUI();updateGaragePreview();resizeGaragePreview();
    let previewVisible=false;
    if(previewCanvas)new IntersectionObserver(entries=>{previewVisible=entries[0].isIntersecting;}).observe(previewCanvas);
    let gltfRequested=false;
    function requestShowroomAssets(){
      if(gltfRequested||!previewVisible)return;gltfRequested=true;
      import("./node_modules/three/examples/jsm/loaders/GLTFLoader.js")
        .then(module=>{gltfLoader=new module.GLTFLoader();updateGaragePreview();})
        .catch(error=>console.warn("Optional showroom models unavailable",error));
    }
    function chooseCar(id){
      const profile=carProfiles[id];if(!profile)return;
      selectedCar=profile;refreshTunedCar();updateTuningUI();
      const selector=document.getElementById("car-select");if(selector)selector.value=id;
      document.querySelectorAll(".car-card[data-car]").forEach(card=>{
        const chosen=card.dataset.car===id;card.classList.toggle("selected",chosen);card.setAttribute("aria-pressed",String(chosen));
      });
    }
    document.querySelectorAll(".car-card[data-car]").forEach(card=>{
      const select=()=>chooseCar(card.dataset.car);
      card.addEventListener("click",select);
      card.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();select()}});
    });
    document.getElementById("car-select")?.addEventListener("change",e=>chooseCar(e.target.value));
    // Low-detail traffic uses fewer meshes and no lights or remote GLB downloads.
    const npcBodyGeo=new THREE.BoxGeometry(1.8,.56,3.8),npcRoofGeo=new THREE.BoxGeometry(1.4,.55,1.9);
    const npcWheelGeo=new THREE.CylinderGeometry(.38,.38,.27,12),npcWheelMat=mat(0x101218,0,.88),npcGlass=mat(0x152a3c,.3,.24);
    const npcTailGeo=new THREE.BoxGeometry(.52,.09,.07),npcTailMat=new THREE.MeshBasicMaterial({color:0xff2145});
    function makeTraffic(color) {
      const root=new THREE.Group(),paint=mat(color,.45,.35);
      const shell=new THREE.Mesh(npcBodyGeo,paint);shell.position.y=.64;root.add(shell);
      const roof=new THREE.Mesh(npcRoofGeo,npcGlass);roof.position.set(0,1.15,.15);root.add(roof);
      root.userData.wheels=[];
      for(const x of [-.86,.86])for(const z of [-1.2,1.2]){
        const pivot=new THREE.Group(),wheel=new THREE.Mesh(npcWheelGeo,npcWheelMat);
        pivot.position.set(x,.38,z);wheel.rotation.z=Math.PI/2;pivot.add(wheel);root.add(pivot);root.userData.wheels.push(pivot);
      }
      for(const x of [-.55,.55]){
        const tail=new THREE.Mesh(npcTailGeo,npcTailMat);tail.position.set(x,.67,1.92);root.add(tail);
      }
      root.userData.paint=paint;return root;
    }
    const remoteCars=new Map();
    window.ASPHALT_X_3D={
      updateRemote(payload){
        if(!payload||typeof payload.playerId!=="string"||payload.playerId.length>100||payload.version!==2||
          !Number.isFinite(payload.x)||!Number.isFinite(payload.z)||!Number.isFinite(payload.heading)||
          Math.abs(payload.x)>CITY.edge||Math.abs(payload.z)>CITY.edge)return;
        let car=remoteCars.get(payload.playerId);
        if(!car){if(remoteCars.size>=10)return;car=makeTraffic(0x22bfe8);scene.add(car);remoteCars.set(payload.playerId,car)}
        car.position.set(payload.x,0,payload.z);car.rotation.y=-payload.heading;car.userData.seen=performance.now();
      },
      clearRemote(){for(const car of remoteCars.values()){scene.remove(car);car.userData.paint.dispose()}remoteCars.clear()}
    };
    const rivals=[],rivalColors=[0x22bfe8,0xd8dce5,0xa56be8,0xe6a13a,0x4bd0a0];
    // Traffic follows a fixed loop on actual streets, with a separate collision footprint.
    const route=[[-75,75],[-75,-75],[75,-75],[75,75]];
    function setRivalPose(r,t){
      const p=((t%600)+600)%600,leg=Math.floor(p/150),f=(p%150)/150;
      const a=route[leg],b=route[(leg+1)%4],x=a[0]+(b[0]-a[0])*f,z=a[1]+(b[1]-a[1])*f;
      r.body.x=x;r.body.z=z;r.body.heading=Math.atan2(b[0]-a[0],-(b[1]-a[1]));
      r.mesh.position.set(x,0,z);r.mesh.rotation.y=-r.body.heading;
    }
    for(let i=0;i<5;i++){
      const mesh=makeTraffic(rivalColors[i]);scene.add(mesh);
      const r={mesh,body:box(0,0,2.05,3.9,0,'traffic'),progress:i*120+40,pace:12};rivals.push(r);setRivalPose(r,r.progress);
    }
    const parked=[];
    for(const [x,z] of [[15,25],[-15,-30],[65,115],[-65,-105],[145,33],[-145,35]]){
      const mesh=makeTraffic(0x8595ad);mesh.position.set(x,0,z);scene.add(mesh);parked.push(mesh);city.colliders.add(box(x,z,2.05,3.9,0,'parked car'));
    }
    let body=newVehicle(),active=false,last=performance.now(),speed=0,steer=0,drifting=false,raceLap=1;
    function configureBody(){
      body.halfWidth=player.userData.halfWidth*player.scale.x;
      body.halfLength=player.userData.halfLength*player.scale.z;
      body.wheelbase=player.userData.wheelbase*player.scale.z;
    }
    player.scale.set(.84*selectedCar.width,.84,.84*selectedCar.length);configureBody();
    const RACE_LAP_LENGTH=540,RACE_LAPS=3;
    const fixed=fixedClock();
    const hitTest=candidate=>city.colliders.hit(candidate)||rivals.find(r=>overlaps(candidate,r.body))?.body||null;
    let engineCtx=null,engineOsc=null,engineGain=null,engineOsc2=null,engineGain2=null,engineFilter=null,exhaustNoise=null,exhaustNoiseGain=null,exhaustNoiseFilter=null,squealOsc=null,squealGain=null,driftNoise=null,driftNoiseGain=null,driftNoiseFilter=null,nitroOsc=null,nitroGain=null,nitroFilter=null,nitroNoise=null,nitroNoiseGain=null,nitroNoiseFilter=null,turboOsc=null,turboGain=null,turboFilter=null,blowoffOsc=null,blowoffGain=null,previousNitro=false,previousThrottle=false,lastAudioGear=1;
    let crashShake=0,lastImpact=-Infinity,collisionCount=0;
    const effects=[],sparkGeo=new THREE.BoxGeometry(.075,.075,.075),skidGeo=new THREE.PlaneGeometry(.15,.7);
    const sparkMat=new THREE.MeshBasicMaterial({color:0xffc45c});
    const skidMat=new THREE.MeshBasicMaterial({color:0x10141a,transparent:true,opacity:.45,depthWrite:false,side:THREE.DoubleSide});
    const smokeGeo=new THREE.SphereGeometry(.2,6,4),smokeMat=new THREE.MeshBasicMaterial({color:0x95a1aa,transparent:true,opacity:.23,depthWrite:false});
    function effect(geo,material,x,y,z,life,vx=0,vy=0,vz=0){
      if(effects.length>=80)return;
      const mesh=new THREE.Mesh(geo,material);mesh.position.set(x,y,z);scene.add(mesh);
      effects.push({mesh,life,vx,vy,vz});return mesh;
    }
    function burstSparks(){
      for(let i=0;i<(mobile?6:12);i++)effect(sparkGeo,sparkMat,body.x+Math.sin(body.heading)*body.halfLength,.5,body.z-Math.cos(body.heading)*body.halfLength,.4,Math.random()*6-3,Math.random()*4+1,Math.random()*6-3);
    }
    function driftEffects(){
      const h=body.heading;
      for(const side of [-1,1]){
        const x=body.x-Math.sin(h)*1.2+Math.cos(h)*side*.8,z=body.z+Math.cos(h)*1.2+Math.sin(h)*side*.8;
        const mark=effect(skidGeo,skidMat,x,.03,z,2);if(mark){mark.rotation.set(-Math.PI/2,0,-h);}
        effect(smokeGeo,smokeMat,x,.3,z,.5,side*.1,.35,0);
      }
    }
    const pressed={};
    function startAudio(){
      if(engineCtx){if(engineCtx.state==="suspended")engineCtx.resume().catch(()=>{});return}
      const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
      try{engineCtx=new AC();}catch(error){console.warn("Audio unavailable",error);return;}
      // Smooth, low-rev inline-six engine with a deep exhaust note.
      engineOsc=engineCtx.createOscillator();engineGain=engineCtx.createGain();engineFilter=engineCtx.createBiquadFilter();
      engineOsc.type="sawtooth";engineOsc.frequency.value=24;
      engineFilter.type="lowpass";engineFilter.frequency.value=420;engineFilter.Q.value=.55;
      engineGain.gain.value=.0001;engineOsc.connect(engineFilter);engineFilter.connect(engineGain);engineGain.connect(engineCtx.destination);engineOsc.start();
      // A restrained second harmonic adds body without a piercing whine.
      engineOsc2=engineCtx.createOscillator();engineGain2=engineCtx.createGain();
      const bodyFilter=engineCtx.createBiquadFilter();bodyFilter.type="lowpass";bodyFilter.frequency.value=520;bodyFilter.Q.value=.5;
      engineOsc2.type="triangle";engineOsc2.frequency.value=48;engineGain2.gain.value=.0001;
      engineOsc2.connect(bodyFilter);bodyFilter.connect(engineGain2);engineGain2.connect(engineCtx.destination);engineOsc2.start();
      // Soft exhaust rumble; no turbo whistle or blow-off chirp.
      const noiseBuffer=engineCtx.createBuffer(1,engineCtx.sampleRate*2,engineCtx.sampleRate);
      const noiseData=noiseBuffer.getChannelData(0);for(let i=0;i<noiseData.length;i++)noiseData[i]=Math.random()*2-1;
      exhaustNoise=engineCtx.createBufferSource();exhaustNoise.buffer=noiseBuffer;exhaustNoise.loop=true;
      exhaustNoiseFilter=engineCtx.createBiquadFilter();exhaustNoiseFilter.type="lowpass";exhaustNoiseFilter.frequency.value=260;exhaustNoiseFilter.Q.value=.45;
      exhaustNoiseGain=engineCtx.createGain();exhaustNoiseGain.gain.value=.0001;
      exhaustNoise.connect(exhaustNoiseFilter);exhaustNoiseFilter.connect(exhaustNoiseGain);exhaustNoiseGain.connect(engineCtx.destination);exhaustNoise.start();
      squealOsc=engineCtx.createOscillator();squealGain=engineCtx.createGain();squealOsc.type="triangle";squealOsc.frequency.value=260;
      const tyreFilter=engineCtx.createBiquadFilter();tyreFilter.type="lowpass";tyreFilter.frequency.value=380;
      squealGain.gain.value=.0001;squealOsc.connect(tyreFilter);tyreFilter.connect(squealGain);squealGain.connect(engineCtx.destination);squealOsc.start();
      // Drift: broad, low tyre scrub texture, deliberately without a sharp squeal.
      driftNoise=engineCtx.createBufferSource();driftNoise.buffer=noiseBuffer;driftNoise.loop=true;
      driftNoiseFilter=engineCtx.createBiquadFilter();driftNoiseFilter.type="bandpass";driftNoiseFilter.frequency.value=520;driftNoiseFilter.Q.value=.45;
      driftNoiseGain=engineCtx.createGain();driftNoiseGain.gain.value=.0001;
      driftNoise.connect(driftNoiseFilter);driftNoiseFilter.connect(driftNoiseGain);driftNoiseGain.connect(engineCtx.destination);driftNoise.start();
      // Nitro: deep rushing boost sound with a soft low-frequency engine surge.
      nitroOsc=engineCtx.createOscillator();nitroOsc.type="sawtooth";nitroOsc.frequency.value=58;
      nitroFilter=engineCtx.createBiquadFilter();nitroFilter.type="lowpass";nitroFilter.frequency.value=190;nitroFilter.Q.value=.5;
      nitroGain=engineCtx.createGain();nitroGain.gain.value=.0001;
      nitroOsc.connect(nitroFilter);nitroFilter.connect(nitroGain);nitroGain.connect(engineCtx.destination);nitroOsc.start();
      nitroNoise=engineCtx.createBufferSource();nitroNoise.buffer=noiseBuffer;nitroNoise.loop=true;
      nitroNoiseFilter=engineCtx.createBiquadFilter();nitroNoiseFilter.type="lowpass";nitroNoiseFilter.frequency.value=300;nitroNoiseFilter.Q.value=.4;
      nitroNoiseGain=engineCtx.createGain();nitroNoiseGain.gain.value=.0001;
      nitroNoise.connect(nitroNoiseFilter);nitroNoiseFilter.connect(nitroNoiseGain);nitroNoiseGain.connect(engineCtx.destination);nitroNoise.start();
    }
    function audioUpdate(){
      if(!engineCtx)return;
      const t=engineCtx.currentTime,nitro=body.boosting,throttle=!!(pressed.ArrowUp||pressed.KeyW);
      const maxSpeed=Math.max(1,tunedStats().topSpeed);
      const gearPosition=Math.max(0,Math.abs(speed)/(maxSpeed/6));
      const gear=Math.min(6,Math.floor(gearPosition)+1);
      const gearRpm=Math.min(1,gearPosition-Math.floor(gearPosition));
      const rpm=Math.min(1,.12+gearRpm*.88+(throttle&&speed<18?.18:0)+(nitro?.06:0));
      const revs=22+rpm*105+(throttle&&speed<18?rpm*12:0);
      engineOsc.frequency.setTargetAtTime(revs,t,.09);
      engineOsc2.frequency.setTargetAtTime(revs*2,t,.1);
      engineFilter.frequency.setTargetAtTime(300+rpm*520+(throttle?100:0),t,.12);
      engineGain.gain.setTargetAtTime(active?(throttle?.115:.072):.0001,t,.12);
      engineGain2.gain.setTargetAtTime(active?(throttle?.025:.012):.0001,t,.13);
      exhaustNoiseFilter.frequency.setTargetAtTime(190+rpm*230+(throttle?65:0),t,.12);
      exhaustNoiseGain.gain.setTargetAtTime(active?(throttle?.009:.004):.0001,t,.14);
      squealGain.gain.setTargetAtTime(.0001,t,.12);
      squealOsc.frequency.setTargetAtTime(230+Math.abs(steer)*65,t,.14);
      driftNoiseFilter.frequency.setTargetAtTime(390+Math.min(1,Math.abs(steer)) * 260,t,.12);
      driftNoiseGain.gain.setTargetAtTime(active&&drifting&&speed>55?.026:.0001,t,.16);
      nitroOsc.frequency.setTargetAtTime(48+rpm*28,t,.08);
      nitroFilter.frequency.setTargetAtTime(135+rpm*100,t,.1);
      nitroGain.gain.setTargetAtTime(active&&nitro?.045:.0001,t,.08);
      nitroNoiseFilter.frequency.setTargetAtTime(180+rpm*100,t,.1);
      nitroNoiseGain.gain.setTargetAtTime(active&&nitro?.022:.0001,t,.1);
    }
    const $=id=>document.getElementById(id);
    let stats=tunedStats(),rideHeight=0,paused=false,finished=false,started=false,hudTimer=0,effectTimer=0,previewTimer=0;
    const clearInput=()=>{for(const key of Object.keys(pressed))delete pressed[key];};
    const hud={speed:$("speed"),gear:$("gear"),nitro:$("nitro-fill"),nitroPct:$("nitro-pct"),lap:$("lap"),position:$("position")};
    function updateHud(){
      const kmh=Math.round(Math.abs(body.speed)*3.6);
      hud.speed.textContent=String(kmh).padStart(3,"0");
      hud.gear.textContent=body.speed<-.1?"R":String(clamp(Math.ceil(kmh/(stats.topSpeed/6)),1,6));
      hud.nitro.style.width=body.nitro+"%";hud.nitroPct.textContent=Math.round(body.nitro)+"%";
      hud.lap.textContent=String(raceLap);
      hud.position.textContent=String(Math.round(body.distance));
    }
    function resetEffects(){for(const e of effects)scene.remove(e.mesh);effects.length=0;crashShake=0;lastImpact=-Infinity;collisionCount=0;effectTimer=0;}
    function begin(){
      if(stage.dataset.graphics!=="3d")return;
      refreshTunedCar(true);stats=tunedStats();rideHeight=tuning.ride==="high"?.12:0;body=newVehicle();configureBody();clearInput();fixed.reset();resetEffects();
      active=true;paused=false;finished=false;started=true;speed=0;steer=0;drifting=false;raceLap=1;
      player.position.set(body.x,0,body.z);player.rotation.set(0,0,0);
      player.userData.steeringWheels.forEach(w=>w.rotation.y=0);player.userData.wheels.forEach(w=>w.rotation.x=0);
      player.userData.chassis.rotation.set(0,0,0);player.userData.chassis.position.y=rideHeight/player.scale.y;
      camera.position.set(0,5.5,14);camera.lookAt(0,1,0);
      rivals.forEach((r,i)=>{r.progress=i*120+40;setRivalPose(r,r.progress);});
      $("message").classList.add("hidden");$("finish-layer").classList.add("hidden");$("pause-layer").classList.add("hidden");
      $("pause-btn").hidden=false;updateHud();startAudio();
      const track=$("track-select").value;
      scene.background.setHex(track==="night"?0x0f192b:track==="desert"?0x8c7461:0x27364b);
      scene.fog.color.copy(scene.background);
    }
    function pause(){
      if(stage.dataset.graphics!=="3d"||!started||finished)return;
      if(active){active=false;paused=true;body.boosting=false;clearInput();fixed.reset();$("pause-layer").classList.remove("hidden");}
      else if(paused){active=true;paused=false;last=performance.now();fixed.reset();$("pause-layer").classList.add("hidden");startAudio();}
    }
    function finish(){
      active=false;finished=true;clearInput();body.speed=0;speed=0;body.boosting=false;
      $("finish-title").textContent="DRIVE COMPLETE!";
      $("finish-copy").textContent="Three distance stages completed. Ready for another run?";
      $("finish-layer").classList.remove("hidden");$("pause-btn").hidden=true;updateHud();
    }
    $("start-btn").addEventListener("click",begin);$("restart-btn").addEventListener("click",begin);
    $("resume-btn").addEventListener("click",pause);$("pause-btn").addEventListener("click",pause);
    const driveKeys=new Set(["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Space","ShiftLeft","ShiftRight","KeyA","KeyD","KeyW","KeyS","KeyX","KeyC"]);
    window.addEventListener("keydown",e=>{
      if(/^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(e.target?.tagName)&&!(active&&e.target?.closest(".stage")))return;
      if(e.code==="KeyP"&&!e.repeat){pause();return;}
      if(!active||!driveKeys.has(e.code))return;
      if(e.code.startsWith("Arrow")||e.code==="Space")e.preventDefault();
      pressed[e.code]=true;
    });
    window.addEventListener("keyup",e=>{delete pressed[e.code];});
    window.addEventListener("blur",clearInput);
    document.addEventListener("visibilitychange",()=>{if(document.hidden){clearInput();if(active)pause();}});
    const controls=[["left-btn","ArrowLeft"],["right-btn","ArrowRight"],["gas-btn","ArrowUp"],["brake-btn","ArrowDown"],["nitro-btn","Space"],["drift-btn","KeyX"]];
    for(const [id,key] of controls){
      const el=$(id),pointers=new Set();if(!el)continue;
      el.style.touchAction="none";
      el.addEventListener("pointerdown",e=>{if(!active)return;e.preventDefault();pointers.add(e.pointerId);el.setPointerCapture?.(e.pointerId);pressed[key]=true;});
      const release=e=>{pointers.delete(e.pointerId);if(!pointers.size)delete pressed[key];};
      for(const event of ["pointerup","pointercancel","lostpointercapture"])el.addEventListener(event,release);
      window.addEventListener("blur",()=>pointers.clear());
    }
    function resize(){const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
    window.addEventListener("resize",resize);new ResizeObserver(resize).observe(stage);
    const cameraProbe=box(0,0,.35,.35,0),cameraAim=new THREE.Vector3();
    const input={};
    function simulate(dt,now){
      if(!active)return;
      input.gas=pressed.ArrowUp||pressed.KeyW;input.brake=pressed.ArrowDown||pressed.KeyS;
      input.nitro=pressed.Space||pressed.ShiftLeft||pressed.ShiftRight;input.drift=pressed.KeyX||pressed.KeyC;
      input.steer=Number(!!(pressed.ArrowRight||pressed.KeyD))-Number(!!(pressed.ArrowLeft||pressed.KeyA));
      for(const r of rivals){
        const old=r.progress;setRivalPose(r,old+r.pace*dt);
        if(overlaps(body,r.body)){setRivalPose(r,old);}else{r.progress+=r.pace*dt;r.mesh.userData.wheels.forEach(w=>w.rotation.x-=r.pace*dt/.38);}
      }
      const before={x:body.x,z:body.z,heading:body.heading};
      const result=stepVehicle(body,input,stats,dt,hitTest);
      if(result.hit&&result.impact>1.5&&now-lastImpact>260){lastImpact=now;crashShake=Math.min(.75,.2+result.impact/40);collisionCount++;burstSparks();}
      // Each tyre rolls according to its own rigid-body contact path, so outside
      // tyres cover more ground in bends, and reverse rotates them backwards.
      const radius=player.userData.wheelRadius*player.scale.y;
      const trackWidth=2*Math.abs(player.userData.wheelPivots[0].position.x*player.scale.x);
      player.userData.wheelPivots.forEach((pivot,i)=>{
        const x=pivot.position.x*player.scale.x,z=pivot.position.z*player.scale.z;
        const angle=z<0?frontWheelAngle(body,stats,Math.sign(x),trackWidth):0;
        pivot.rotation.y=-angle;
        player.userData.wheels[i].rotation.x-=wheelTravel(before,body,x,z,angle)/radius;
      });
      effectTimer+=dt;if(body.drifting&&effectTimer>.1){effectTimer=0;driftEffects();}
      raceLap=Math.min(RACE_LAPS,Math.floor(body.distance/RACE_LAP_LENGTH)+1);
      if(body.distance>=RACE_LAP_LENGTH*RACE_LAPS)finish();
    }
    function renderPose(dt,now){
      speed=body.speed*3.6;steer=body.steer;drifting=body.drifting;
      player.position.set(body.x,0,body.z);
      player.rotation.y=-body.heading;
      const chassis=player.userData.chassis,s=body.suspension;
      chassis.rotation.set(s.pitch,0,s.roll);
      chassis.position.y=(rideHeight+s.heave)/player.scale.y;
      player.userData.brakeLights.color.setHex(body.brakePressure>.18?0xff6342:0xff123d);
      // Pull the camera inward when it would sit inside a solid structure.
      const sin=Math.sin(body.heading),cos=Math.cos(body.heading);
      let behind=9.5;
      for(let d=1;d<=9.5;d+=.5){cameraProbe.x=body.x-sin*d;cameraProbe.z=body.z+cos*d;if(city.colliders.hit(cameraProbe)){behind=Math.max(1,d-.5);break;}}
      crashShake=Math.max(0,crashShake-dt*2.2);
      const shake=crashShake*Math.sin(now*.09);
      camera.position.set(body.x-sin*behind+cos*shake,5.5+crashShake*.1,body.z+cos*behind+sin*shake);
      cameraAim.set(body.x+sin*5.2,1.1,body.z-cos*5.2);camera.lookAt(cameraAim);
      const fov=THREE.MathUtils.damp(camera.fov,body.boosting?77:70,5,dt);
      if(Math.abs(camera.fov-fov)>.015){camera.fov=fov;camera.updateProjectionMatrix();}
      redLight.position.set(body.x,2,body.z);redLight.intensity=body.boosting?25:12;
    }
    let stageVisible=true;
    new IntersectionObserver(entries=>{stageVisible=entries[0].isIntersecting;}).observe(stage);
    let frames=0,frameTime=0,lastFrameStats=performance.now(),lastStats={fps:0,drawCalls:0,triangles:0};
    function animate(now){
      if(stage.dataset.graphics!=="3d")return;
      requestAnimationFrame(animate);
      const realDt=Math.max(0,(now-last)/1000),dt=Math.min(.1,realDt);last=now;
      if(document.hidden)return;
      if(active){fixed.advance(dt,step=>simulate(step,now));renderPose(dt,now);}
      if(active||finished){
        for(let i=effects.length-1;i>=0;i--){
          const e=effects[i];e.life-=dt;
          if(e.life<=0){scene.remove(e.mesh);effects.splice(i,1);continue;}
          e.mesh.position.x+=e.vx*dt;e.mesh.position.y+=e.vy*dt;e.mesh.position.z+=e.vz*dt;
          if(e.mesh.geometry===sparkGeo)e.vy-=9*dt;
        }
      }
      for(const [id,car] of remoteCars)if(now-car.userData.seen>15000){scene.remove(car);car.userData.paint.dispose();remoteCars.delete(id);}
      hudTimer+=dt;if(hudTimer>.075){hudTimer=0;if(active)updateHud();try{audioUpdate();}catch(error){diagnostics?.record("Audio error",error);engineCtx?.close?.().catch(()=>{});engineCtx=null;}}
      if(active)window.asphaltXMultiplayer?.sendState({version:2,x:body.x,z:body.z,heading:body.heading,speed,steer,drifting});
      if(stageVisible||active){
        renderer.render(scene,camera);
        frames++;frameTime+=realDt;
        if(now-lastFrameStats>1000){lastFrameStats=now;lastStats={fps:Math.round(frames/Math.max(frameTime,.001)),drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles};frames=0;frameTime=0;}
      }
      if(previewVisible&&!active&&previewRenderer&&previewCar){
        requestShowroomAssets();previewTimer+=dt;
        if(previewTimer>=1/24){previewCar.rotation.y+=previewTimer*.12;previewTimer=0;previewRenderer.render(previewScene,previewCamera);}
      }
    }
    renderPose(0,performance.now());updateHud();
    stage.classList.add("has-3d");stage.dataset.graphics="3d";$("start-btn").disabled=false;
    // Read-only diagnostics for regression tests and mobile debugging.
    window.ASPHALT_X_3D.diagnostics=()=>({active,paused,finished,x:body.x,z:body.z,heading:body.heading,speed:body.speed*3.6,nitro:body.nitro,distance:body.distance,collisionCount,yawRate:body.yawRate,lateralAccel:body.lateralAccel,longitudinalAccel:body.longitudinalAccel,slip:body.slip,drifting:body.drifting,boosting:body.boosting,suspension:{...body.suspension},steering:player.userData.steeringWheels.map(w=>w.rotation.y),wheelRoll:player.userData.wheels.map(w=>w.rotation.x),colliders:city.colliders.size,effects:effects.length,...lastStats});
    renderer.domElement.addEventListener("webglcontextlost",event=>{
      event.preventDefault();
      active=false;clearInput();engineCtx?.close?.().catch(()=>{});engineCtx=null;
      diagnostics?.fallback("WebGL graphics context lost. Reload to retry 3D.");
    });
    diagnostics?.mark("3D ready");
    requestAnimationFrame(animate);
  }catch(err){
    window.__ASPHALT_X_3D_ERROR=String(err?.stack||err);
    console.error("ASPHALT-X 3D initialization failed:",err);
    if(window.ASPHALT_X_DIAGNOSTICS)window.ASPHALT_X_DIAGNOSTICS.fallback(err);
    else window.ASPHALT_X_FALLBACK?.enable();
  }
})();
