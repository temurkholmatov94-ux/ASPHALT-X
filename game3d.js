// ASPHALT-X world-space 3D mode. Falls back to Canvas only on initialization failure.
import {newVehicle,stepVehicle,frontWheelAngle,wheelTravel,fixedClock,box,overlaps,clamp,CITY,trafficFleet,resetTraffic,stepTraffic,trafficSignal,newDamage,damageCondition,impactDamage,dentVertex} from './physics.mjs?v=drive5';
import {cityLayout} from './city.mjs?v=drive5';
import {CIRCUIT,newCircuit,countDown,advanceCircuit,navigationTarget,formatRaceTime,readRecord,saveRecord} from './race.mjs?v=circuit1';
import {DRIVERS,difficultyKey,newOpponentFleet,stepOpponents,standings,rewardFor,readPoints,awardPoints} from './competition.mjs?v=competition1';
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
    const redLight=new THREE.PointLight(0xff183c,2.1,9);redLight.position.set(0,2,4);scene.add(redLight);
    const mat=(color,metalness=0,roughness=.6)=>new THREE.MeshStandardMaterial({color,metalness,roughness});
    // Small, generated reflection panorama: no external texture requests.
    // The bright horizontal softbox strips provide paint and alloy highlights.
    const envPixels=new Uint8Array(128*64*4);
    for(let y=0;y<64;y++)for(let x=0;x<128;x++){
      const sky=Math.max(0,1-Math.abs(y-24)/40),strip=(Math.abs(y-18)<3&&((x>10&&x<35)||(x>78&&x<107)))?.72:0;
      const horizon=Math.exp(-Math.pow((y-31)/5,2))*.29,k=(y<32?.17+.38*sky:.075)+strip+horizon;
      const i=4*(x+y*128);envPixels[i]=Math.min(255,255*k);envPixels[i+1]=Math.min(255,255*(k*.91+.02));envPixels[i+2]=Math.min(255,255*(k*.96+.055));envPixels[i+3]=255;
    }
    const environment=new THREE.DataTexture(envPixels,128,64);environment.colorSpace=THREE.SRGBColorSpace;environment.mapping=THREE.EquirectangularReflectionMapping;environment.needsUpdate=true;scene.environment=environment;
    const groundMat=new THREE.MeshLambertMaterial({color:0x2b3034});
    const ground=new THREE.Mesh(new THREE.PlaneGeometry(540,540),groundMat);
    ground.rotation.x=-Math.PI/2;ground.position.y=-.065;scene.add(ground);
    const city=cityLayout();
    // Shared low-poly geometry and district-sized instance batches keep the
    // richer city below the old window-heavy triangle count.
    const cityGeometries={box:new THREE.BoxGeometry(1,1,1),cylinder:new THREE.CylinderGeometry(.5,.5,1,12),crown:new THREE.IcosahedronGeometry(.5,1),plane:new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2)};
    const glowData=new Uint8Array(32*32*4);
    for(let y=0;y<32;y++)for(let x=0;x<32;x++){const d=Math.hypot((x-15.5)/15.5,(y-15.5)/15.5);const i=(y*32+x)*4;glowData.set([255,255,255,Math.round(255*Math.max(0,1-d)**2)],i);}
    const glowTexture=new THREE.DataTexture(glowData,32,32);glowTexture.magFilter=THREE.LinearFilter;glowTexture.needsUpdate=true;
    const glowMaterial=new THREE.MeshBasicMaterial({map:glowTexture,color:0xffffff,transparent:true,opacity:.28,depthWrite:false});
    // Soft projected headlamp beams are local ground decals rather than costly
    // real-time shadow casting lights. They rotate and follow the driven car.
    const beamData=new Uint8Array(64*64*4);
    for(let y=0;y<64;y++)for(let x=0;x<64;x++){
      const t=y/63,side=Math.abs(x-31.5)/31.5,width=.20+.68*t;
      const alpha=Math.max(0,1-side/width)**1.8*Math.sin(Math.PI*t)**.48*(1-t*.63);
      beamData.set([230,242,255,Math.round(255*alpha)],(y*64+x)*4);
    }
    const beamTexture=new THREE.DataTexture(beamData,64,64);beamTexture.magFilter=THREE.LinearFilter;beamTexture.needsUpdate=true;
    const beamMaterial=new THREE.MeshBasicMaterial({map:beamTexture,color:0xc8ddff,transparent:true,opacity:.12,depthWrite:false});
    const headlampBeams=new THREE.Group();scene.add(headlampBeams);
    for(const side of [-1,1]){
      const beam=new THREE.Mesh(new THREE.PlaneGeometry(3.5,12),beamMaterial);
      beam.rotation.x=-Math.PI/2;beam.position.set(side*.68,.027,-6.0);headlampBeams.add(beam);
    }

    const signalBatches=[],batches=new Map(),cityMaterials=new Map(),emissiveKinds=new Set(['neon','lamp','signal','window-lit']);
    for(const visual of city.visuals){
      const chunk=['window','window-lit','facade','foliage','paint'].includes(visual.kind)?':'+Math.floor(visual.x/80)+':'+Math.floor(visual.z/80):'';
      const key=visual.kind+':'+visual.shape+chunk;
      if(!batches.has(key))batches.set(key,[]);
      batches.get(key).push(visual);
    }
    const asphaltPixels=new Uint8Array(64*64*4);let grainSeed=17;
    for(let i=0;i<64*64;i++){
      grainSeed=(1664525*grainSeed+1013904223)>>>0;
      const n=85+(grainSeed>>>24)*.61+16*Math.sin(i/64*1.7)*Math.cos((i%64)*.9);
      asphaltPixels.set([n,n,n,255],i*4);
    }
    const asphaltTexture=new THREE.DataTexture(asphaltPixels,64,64);asphaltTexture.wrapS=asphaltTexture.wrapT=THREE.RepeatWrapping;asphaltTexture.magFilter=THREE.LinearFilter;asphaltTexture.minFilter=THREE.LinearMipmapLinearFilter;asphaltTexture.generateMipmaps=true;asphaltTexture.needsUpdate=true;
    function textureRoad(material){
      material.onBeforeCompile=shader=>{
        shader.uniforms.roadGrain={value:asphaltTexture};
        shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vRoadWorld;').replace('#include <begin_vertex>',`#include <begin_vertex>
          vec4 roadPos=vec4(transformed,1.0);
          #ifdef USE_INSTANCING
            roadPos=instanceMatrix*roadPos;
          #endif
          vRoadWorld=(modelMatrix*roadPos).xyz;`);
        shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D roadGrain; varying vec3 vRoadWorld;').replace('#include <color_fragment>',`#include <color_fragment>
          diffuseColor.rgb*=0.71+texture2D(roadGrain,vRoadWorld.xz*0.78).r*0.54;`);
      };
      material.customProgramCacheKey=()=> 'ax-asphalt-grain-v1';
    }
    const matrix=new THREE.Matrix4(),color=new THREE.Color(),scaleMatrix=new THREE.Matrix4();
    for(const [key,items] of batches){
      const [kind,shape]=key.split(':');
      if(!cityMaterials.has(kind)){
        const material=kind==='glow'?glowMaterial:emissiveKinds.has(kind)?new THREE.MeshBasicMaterial({color:0xffffff}):
          kind==='window'?new THREE.MeshStandardMaterial({color:0xffffff,metalness:.40,roughness:.25,emissive:0x344751,emissiveIntensity:.02}):
          kind==='water'?mat(0xffffff,.58,.19):new THREE.MeshLambertMaterial({color:0xffffff});
        if(kind==="road")textureRoad(material);cityMaterials.set(kind,material);
      }
      const mesh=new THREE.InstancedMesh(cityGeometries[shape],cityMaterials.get(kind),items.length);
      items.forEach((v,i)=>{
        matrix.makeRotationY(v.yaw);matrix.multiply(scaleMatrix.makeScale(v.w,v.h,v.d));matrix.setPosition(v.x,v.y,v.z);
        mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color.setHex(v.color));
      });
      mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;
      mesh.computeBoundingSphere();scene.add(mesh);if(kind==='signal')signalBatches.push({mesh,items});
    }
    let trafficTime=0,lastSignalTick=-1;
    const signalBright=[0xff3540,0xffb832,0x58ef8a],signalDark=[0x512026,0x4c3b20,0x164b31];
    function refreshSignals(force=false){
      const tick=Math.floor(trafficTime);
      if(!force&&tick===lastSignalTick)return;
      lastSignalTick=tick;
      for(const {mesh,items} of signalBatches){
        items.forEach((v,i)=>{const s=v.signal,lit=trafficSignal(trafficTime,s.x,s.z,s.axis)===s.lamp;mesh.setColorAt(i,color.setHex((lit?signalBright:signalDark)[s.k]));});
        mesh.instanceColor.needsUpdate=true;
      }
    }
    // Original wayfinding signage, drawn locally from the district descriptions.
    const signMaterials=new Map();
    for(const sign of city.signs){
      let material=signMaterials.get(sign.text);
      if(!material){
        const canvas=document.createElement('canvas');canvas.width=512;canvas.height=112;
        const ctx=canvas.getContext?.('2d');if(!ctx)continue;
        ctx.fillStyle='#111e29';ctx.fillRect(0,0,512,112);
        ctx.fillStyle='#71d6e3';ctx.fillRect(0,0,8,112);ctx.fillRect(0,108,512,4);
        ctx.font='bold 37px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#f3f6fa';ctx.fillText(sign.text,260,55,476);
        const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;
        material=new THREE.MeshBasicMaterial({map:tex});signMaterials.set(sign.text,material);
      }
      const mesh=new THREE.Mesh(new THREE.PlaneGeometry(sign.w,sign.h),material);mesh.position.set(sign.x,sign.y,sign.z);mesh.rotation.y=sign.yaw;scene.add(mesh);
    }
    // Horizon gradient, soft sun/moon and coherent day/night light palettes.
    const skyMaterial=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{
      horizon:{value:new THREE.Color()},zenith:{value:new THREE.Color()},disc:{value:new THREE.Color()},direction:{value:new THREE.Vector3(-.66,.18,-.7).normalize()},night:{value:0}
    },vertexShader:'varying vec3 vDirection; void main(){vDirection=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader:`varying vec3 vDirection;uniform vec3 horizon,zenith,disc,direction;uniform float night;
      void main(){vec3 v=normalize(vDirection);float h=smoothstep(-.04,.8,v.y);
      vec3 sky=mix(horizon,zenith,h);float dotSun=max(0.0,dot(v,direction));
      sky=mix(sky,disc,pow(dotSun,60.0)*(.18+.18*(1.0-night)));
      sky=mix(sky,disc,smoothstep(.9990,.99955,dotSun));
      gl_FragColor=vec4(sky,1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`});
    const sky=new THREE.Mesh(new THREE.SphereGeometry(420,28,14),skyMaterial);sky.frustumCulled=false;sky.renderOrder=-100;scene.add(sky);
    function setEnvironment(track){
      const config=track==='night'?{horizon:0x25354e,zenith:0x071126,disc:0xe6efff,hemi:0x91b9f1,sun:0xb9cffb,sunIntensity:.95,ambient:1.27,fill:1.24,glow:.53,night:1}:
        track==='desert'?{horizon:0xe1b993,zenith:0x6f9fcd,disc:0xffe6b5,hemi:0xcadff4,sun:0xffdfac,sunIntensity:3.2,ambient:1.7,fill:.5,glow:.06,night:0}:
        {horizon:0xe8a986,zenith:0x4c6589,disc:0xffe2a9,hemi:0xb4c9ee,sun:0xffc38a,sunIntensity:2.35,ambient:1.45,fill:.82,glow:.17,night:0};
      const u=skyMaterial.uniforms;u.horizon.value.setHex(config.horizon);u.zenith.value.setHex(config.zenith);u.disc.value.setHex(config.disc);u.night.value=config.night;
      u.direction.value.set(-.66,config.night?.49:.15,-.7).normalize();
      scene.background.setHex(config.horizon);scene.fog.color.setHex(config.horizon);scene.fog.density=config.night?.0052:.0039;
      hemi.color.setHex(config.hemi);hemi.intensity=config.ambient;sun.color.setHex(config.sun);sun.intensity=config.sunIntensity;
      sun.position.set(-55,config.night?60:25,-48);fill.intensity=config.fill;glowMaterial.opacity=config.glow;beamMaterial.opacity=config.night?.61:config.glow*.40;
      cityMaterials.get('window').emissiveIntensity=config.night?.035:.012;
    }
    setEnvironment('sunset');
    const disposeCar=root=>{
      if(!root)return;
      const geometries=new Set(),materials=new Set();
      root.traverse(o=>{if(o.isMesh&&!o.userData.sharedAsset){geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m)}});
      geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());
    };
    // Original, separately proportioned vehicle bodies. Each model has its own
    // hood/deck silhouette and cabin, rather than a recoloured common mesh.
    function makeCar(color=0xe9233e,style='vortex',custom={}){
      const root=new THREE.Group(),chassis=new THREE.Group();root.add(chassis);
      const designs={
        vortex:{w:.98,l:2.24,axle:1.29,r:.41,spokes:5,hood:[.58,.82,.92,.94,.91,.94,.92,.82,.68],cabin:[-.91,-.31,.47,1.29],roof:1.48,canopy:.76,wing:.95,tail:'round',vents:2},
        pulse:{w:1.04,l:2.25,axle:1.32,r:.44,spokes:7,hood:[.51,.74,.88,.91,.88,.94,.98,.84,.64],cabin:[-.67,-.05,.55,1.51],roof:1.35,canopy:.74,wing:.72,tail:'bar',vents:3},
        apex:{w:1.07,l:2.32,axle:1.34,r:.44,spokes:6,hood:[.43,.61,.78,.86,.91,.96,.98,.87,.64],cabin:[-1.14,-.47,.35,1.38],roof:1.22,canopy:.72,wing:1.08,tail:'slash',vents:3},
        venom:{w:1.12,l:2.24,axle:1.30,r:.45,spokes:9,hood:[.46,.65,.82,.88,.87,.91,1.01,.87,.60],cabin:[-1.03,-.34,.42,1.46],roof:1.26,canopy:.68,wing:1.13,tail:'split',vents:4},
        phantom:{w:1.00,l:2.38,axle:1.43,r:.42,spokes:6,hood:[.69,.84,.94,.93,.94,.96,.94,.85,.70],cabin:[-1.06,-.46,.83,1.41],roof:1.66,canopy:.85,wing:.92,tail:'rect',vents:1},
        titan:{w:1.10,l:2.40,axle:1.39,r:.47,spokes:5,hood:[.64,.83,1.05,1.05,.97,.99,1.02,.88,.74],cabin:[-.50,.10,.72,1.55],roof:1.53,canopy:.78,wing:.70,tail:'triple',vents:2}
      };
      const d=designs[style]||designs.vortex;
      const w=d.w+(custom.kit==='wide'?.075:0),l=d.l,r=d.r,track=w-.045,tyreWidth=.31;
      const paint=new THREE.MeshPhysicalMaterial({color,metalness:.52,roughness:.26,clearcoat:1,clearcoatRoughness:.10});
      const carbon=mat(0x10151b,.40,.5),rubber=mat(0x111217,.05,.85),alloy=mat(custom.rims==='black'?0x30343d:custom.rims==='gold'?0xd9a84e:custom.rims==='red'?0xc72a43:0xbec9d8,.78,.23);
      const glass=new THREE.MeshPhysicalMaterial({color:0x102736,metalness:.37,roughness:.14,clearcoat:1,clearcoatRoughness:.06});
      const head=new THREE.MeshBasicMaterial({color:0xc9eeff}),tail=new THREE.MeshBasicMaterial({color:0xff2548}),reverse=new THREE.MeshBasicMaterial({color:0xe5e9f1});
      const vent=mat(0x06090c,.08,.77),metal=mat(0x687787,.76,.31),caliper=mat(0xd22c35,.35,.33);
      // Merge each rigid part by material; wheel pivots remain independent groups.
      function batch(parent, parts){
        const groups=new Map();
        for(const mesh of parts){
          mesh.updateMatrix();const g=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone();
          g.applyMatrix4(mesh.matrix);
          if(!g.attributes.normal)g.computeVertexNormals();
          let a=groups.get(mesh.material);if(!a){a={p:[],n:[]};groups.set(mesh.material,a);}
          for(let i=0;i<g.attributes.position.count;i++){
            a.p.push(g.attributes.position.getX(i),g.attributes.position.getY(i),g.attributes.position.getZ(i));
            a.n.push(g.attributes.normal.getX(i),g.attributes.normal.getY(i),g.attributes.normal.getZ(i));
          }
          g.dispose();mesh.geometry.dispose();
        }
        for(const [material,a] of groups){
          const g=new THREE.BufferGeometry();
          g.setAttribute('position',new THREE.Float32BufferAttribute(a.p,3));
          g.setAttribute('normal',new THREE.Float32BufferAttribute(a.n,3));
          g.computeBoundingSphere();parent.add(new THREE.Mesh(g,material));
        }
      }
      let parts=[];
      function piece(geometry,material,x=0,y=0,z=0,rx=0,ry=0,rz=0){
        const m=new THREE.Mesh(geometry,material);m.position.set(x,y,z);m.rotation.set(rx,ry,rz);parts.push(m);return m;
      }
      function cube(material,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0){return piece(new THREE.BoxGeometry(sx,sy,sz),material,x,y,z,rx,ry,rz);}
      function panel(material,points){
        const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(points.flat(),3));
        // Two-sided trim panels: front and back faces share a geometric plane.
        g.setIndex([0,1,2,0,2,3,2,1,0,3,2,0]);g.computeVertexNormals();
        // Duplicated reversed triangles cancel vertex normals; use a flat
        // non-indexed geometry instead so each face retains its own normal.
        const g2=g.toNonIndexed();g2.computeVertexNormals();g.dispose();piece(g2,material);
      }
      // Loft with dedicated wheel-arch stations; the lower side edge follows
      // each tyre's curved opening, instead of flat body panels over the tyres.
      const stations=new Set(Array.from({length:25},(_,i)=>-l+2*l*i/24));
      for(const axle of [-d.axle,d.axle])for(let i=0;i<=12;i++)stations.add(axle+(r+.085)*Math.cos(Math.PI*i/12));
      const zs=[...stations].filter(z=>z>=-l&&z<=l).sort((a,b)=>a-b);
      const widthAt=z=>{
        const t=Math.abs(z)/l;
        return w*(1-.19*Math.max(0,(t-.76)/.24)-.07*Math.max(0,1-Math.abs(z)/.95));
      };
      const hoodAt=z=>{const t=clamp((z/l+1)*4,0,8),i=Math.min(7,Math.floor(t));return d.hood[i]+(d.hood[i+1]-d.hood[i])*(t-i);};
      const topAt=z=>{
        const y=hoodAt(z);
        const gap=Math.abs(Math.abs(z)-d.axle),radius=r+.085;
        return Math.max(y,gap<radius?r+Math.sqrt(Math.max(0,radius*radius-gap*gap))+.065:0);
      };
      const verts=[],indices=[],ringSize=14;
      for(const z of zs){
        const width=widthAt(z),top=topAt(z),gap=Math.abs(Math.abs(z)-d.axle),radius=r+.085;
        const arch=gap<radius?r+Math.sqrt(radius*radius-gap*gap):.31;
        const sideBottom=Math.min(top-.035,Math.max(.31,arch));
        const shoulder=Math.max(sideBottom+.018,top-.15);
        const centerTop=Math.max(hoodAt(z)+.023,top-.13);
        const ring=[[-.66,.31],[-.91,sideBottom],[-1,sideBottom+.02],[-.98,shoulder],[-.76,top],[-.47,centerTop],[-.14,centerTop+.01],[.14,centerTop+.01],[.47,centerTop],[.76,top],[.98,shoulder],[1,sideBottom+.02],[.91,sideBottom],[.66,.31]];
        for(const [x,y] of ring)verts.push(x*width,y,z);
      }
      for(let j=0;j<zs.length-1;j++)for(let k=0;k<ringSize;k++){
        const a=j*ringSize+k,b=j*ringSize+(k+1)%ringSize;
        indices.push(a,a+ringSize,b,b,a+ringSize,b+ringSize);
      }
      for(const [j,reverse] of [[0,false],[zs.length-1,true]]){
        const center=verts.length/3;verts.push(0,(topAt(zs[j])+.31)/2,zs[j]);
        for(let k=0;k<ringSize;k++){const a=j*ringSize+k,b=j*ringSize+(k+1)%ringSize;indices.push(center,...(reverse?[b,a]:[a,b]));}
      }
      const shell=new THREE.BufferGeometry();shell.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));shell.setIndex(indices);shell.computeVertexNormals();piece(shell,paint);
      // A real greenhouse: separate sloped windshield, painted roof, pillars,
      // side glazing and rear windshield with model-specific proportions.
      const cb=d.cabin,baseW=w*d.canopy;
      const sections=cb.map((z,i)=>({z,b:hoodAt(z)-.012,top:i===0||i===3?hoodAt(z)+.035:d.roof,bw:baseW*(i===0||i===3?.95:1),tw:baseW*(i===0||i===3?.9:.73)}));
      const point=(s,side,upper)=>[side*(upper?s.tw:s.bw),upper?s.top:s.b,s.z];
      for(let i=0;i<3;i++){
        const a=sections[i],b=sections[i+1];
        panel(i===1?paint:glass,[point(a,-1,true),point(b,-1,true),point(b,1,true),point(a,1,true)]);
        for(const side of [-1,1])panel(glass,[point(a,side,false),point(b,side,false),point(b,side,true),point(a,side,true)]);
      }
      for(const s of sections.slice(1,3))for(const side of [-1,1]){
        const a=point(s,side,false),b=point(s,side,true),dz=.065;
        panel(paint,[[a[0]+side*.008,a[1],a[2]-dz],[a[0]+side*.008,a[1],a[2]+dz],[b[0]+side*.008,b[1],b[2]+dz],[b[0]+side*.008,b[1],b[2]-dz]]);
      }
      if(style==='phantom'||style==='titan')for(const side of [-1,1]){
        const a=sections[1],b=sections[2],z=(a.z+b.z)/2;
        panel(carbon,[[side*(a.bw+.009),(a.b+b.b)/2,z-.035],[side*(a.bw+.009),(a.b+b.b)/2,z+.035],[side*(a.tw+.009),d.roof,z+.035],[side*(a.tw+.009),d.roof,z-.035]]);
      }
      // Recessed grille, splitter, sharp LED modules and vented front bumper.
      cube(carbon,0,.32,-l+.06,w*1.87,.085,.43);
      const noseY=hoodAt(-l);
      cube(vent,0,Math.min(.42,noseY-.055),-l-.014,w*1.13,.15,.065);
      for(let i=0;i<3;i++)cube(metal,0,Math.min(.36,noseY-.11)+i*.046,-l-.052,w*1.10,.013,.018);
      for(const side of [-1,1]){
        cube(vent,side*w*.68,Math.min(.46,noseY-.035),-l+.018,w*.35,.105,.10,0,side*.12);
        const ly=Math.max(.43,hoodAt(-l+.15)-.025);
        cube(carbon,side*w*.62,ly,-l+.015,w*.49,.105,.15,0,side*.16);
        cube(head,side*w*.62,ly+.025,-l-.045,w*.43,.04,.065,0,side*.16);
        if(style==='apex'||style==='venom')cube(head,side*w*.81,ly+.005,-l+.17,.055,.045,.35,0,side*.25);
        else cube(head,side*w*.72,ly-.035,-l-.045,w*.25,.032,.053,0,side*.12);
        // Side sill, thin shut-line, side intake, mirrors and door handle.
        cube(custom.kit==='street'?paint:carbon,side*w*.89,.34,0,.13,.12,1.56);
        const sideZ=style==='phantom'?.12:.54;
        cube(vent,side*(widthAt(sideZ)+.006),.62,sideZ,.035,.18,style==='phantom'?.24:.52,0,0,side*.08);
        cube(metal,side*(widthAt(sideZ)+.03),.71,sideZ,.024,.028,.40);
        const mz=cb[0]+.25,my=topAt(mz)+.18;
        cube(carbon,side*w*.83,my-.08,mz,.32,.065,.11,0,0,side*.14);
        const mirror=piece(new THREE.SphereGeometry(1,10,6),paint,side*w*1.04,my,mz);mirror.scale.set(.16,.075,.14);
        cube(metal,side*w*1.04,my,mz+.116,.19,.07,.016);
        const hz=(cb[1]+cb[2])/2;
        cube(metal,side*(widthAt(hz)+.012),topAt(hz)-.15,hz+.12,.022,.028,.19);
        if(style==='phantom')cube(metal,side*(widthAt(hz+.48)+.012),topAt(hz+.48)-.15,hz+.48,.022,.028,.17);
        for(let i=0;i<d.vents;i++){
          const z=-d.axle+.13+i*.11;
          cube(vent,side*w*.36,hoodAt(z)+.034,z,.18,.024,.065,0,side*.14);
        }
      }
      // Six distinctive tail treatments (circular, continuous, slashed,
      // split, rectangular, triple-stripe), all driven by the brake light.
      cube(carbon,0,.43,l-.01,w*1.64,.19,.17);
      cube(vent,0,.56,l+.015,w*1.45,.22,.07);
      const tailY=Math.max(.56,topAt(l)-.04);
      for(const side of [-1,1]){
        if(d.tail==='round')for(let i=0;i<2;i++){
          piece(new THREE.TorusGeometry(.085,.023,6,18),tail,side*w*(.44+i*.25),tailY,l+.06);
          piece(new THREE.CircleGeometry(.055,16),vent,side*w*(.44+i*.25),tailY,l+.055);
        }else if(d.tail==='triple')for(let i=0;i<3;i++)cube(tail,side*w*(.44+i*.14),tailY,l+.055,.065,.15,.055,0,0,side*-.12);
        else if(d.tail==='slash')for(let i=0;i<2;i++)cube(tail,side*w*(.45+i*.29),tailY,l+.055,.27,.052,.055,0,0,side*.29);
        else if(d.tail==='split')for(let i=0;i<2;i++)cube(tail,side*w*.64,tailY+i*.085,l+.055,w*.48,.044,.045);
        else if(d.tail==='rect'){cube(tail,side*w*.64,tailY,l+.052,w*.50,.132,.05);cube(reverse,side*w*.66,tailY-.093,l+.057,w*.34,.045,.04);}
        else cube(tail,side*w*.43,tailY,l+.055,w*.84,.063,.045);
        const ex=side*w*.69;
        piece(new THREE.CylinderGeometry(.095,.095,.18,16,1,true),metal,ex,.44,l+.024,Math.PI/2);
        piece(new THREE.CircleGeometry(.074,16),vent,ex,.44,l+.119);
        for(let i=0;i<3;i++)cube(carbon,side*(.13+i*.19),.36,l-.04,.05,.17,.37);
      }
      cube(metal,0,.61,l+.064,.40,.17,.025);
      cube(vent,0,.61,l+.080,.35,.12,.015);
      const wingW=w*(custom.spoiler==='large'?2.27:custom.spoiler==='low'?1.55:1.80)*d.wing;
      const wingY=custom.spoiler==='low'?topAt(l-.34)+.13:Math.max(1.13,topAt(l-.34)+.32+(custom.spoiler==='large'?.17:0));
      for(const side of [-1,1]){
        cube(metal,side*w*.52,(wingY+topAt(l-.35))/2,l-.35,.065,wingY-topAt(l-.35),.13,0,0,side*.08);
        cube(paint,side*wingW*.50,wingY,l-.34,.047,.20,.37);
      }
      cube(carbon,0,wingY,l-.34,wingW,.065,.34,-.09);
      batch(chassis,parts);
      // Real open-spoke wheels: curved sidewall, recessed disc, hub and
      // exposed brake calipers. Every wheel uses an independent roll group.
      const wheelPivots=[],wheelParts=[],steeringWheels=[];
      for(const side of [-1,1])for(const axle of [-1,1]){
        const pivot=new THREE.Group();pivot.position.set(side*track,r,axle*d.axle);root.add(pivot);wheelPivots.push(pivot);
        const rolling=new THREE.Group();pivot.add(rolling);parts=[];
        const tyreProfile=[[r*.70,-tyreWidth*.5],[r*.91,-tyreWidth*.5],[r*.985,-tyreWidth*.36],[r,-tyreWidth*.18],[r,tyreWidth*.18],[r*.985,tyreWidth*.36],[r*.91,tyreWidth*.5],[r*.70,tyreWidth*.5],[r*.70,-tyreWidth*.5]].map(([x,y])=>new THREE.Vector2(x,y));
        piece(new THREE.LatheGeometry(tyreProfile,24),rubber,0,0,0,0,0,Math.PI/2);
        const outer=side*(tyreWidth*.5+.003);
        piece(new THREE.TorusGeometry(r*.73,.026,8,24),alloy,outer,0,0,0,Math.PI/2);
        piece(new THREE.CylinderGeometry(r*.61,r*.61,.042,20),metal,side*.05,0,0,0,0,Math.PI/2);
        piece(new THREE.CylinderGeometry(r*.18,r*.18,.32,16),alloy,0,0,0,0,0,Math.PI/2);
        for(let i=0;i<d.spokes;i++){
          const a=i*Math.PI*2/d.spokes;
          cube(alloy,outer,Math.cos(a)*r*.43,Math.sin(a)*r*.43,.045,r*.56,.065,a);
          if(style==='pulse'||style==='venom')cube(alloy,outer-.004,Math.cos(a+.14)*r*.44,Math.sin(a+.14)*r*.44,.04,r*.54,.039,a+.14);
        }
        batch(rolling,parts);parts=[];
        cube(caliper,side*.095,0,r*.53,.09,.19,.11);batch(pivot,parts);parts=[];
        wheelParts.push(rolling);if(axle<0)steeringWheels.push(pivot);
      }
      const shadow=new THREE.Mesh(new THREE.CircleGeometry(1,32),new THREE.MeshBasicMaterial({color:0x02040a,transparent:true,opacity:.45,depthWrite:false}));
      shadow.rotation.x=-Math.PI/2;shadow.scale.set(w*1.26,l*1.03,1);shadow.position.y=.008;root.add(shadow);
      if(custom.neon&&custom.neon!=='off'){
        const neonColor={blue:0x16cfff,purple:0xa855f7,green:0x21e69a,gold:0xffc247}[custom.neon]||color;
        const glow=new THREE.Mesh(new THREE.PlaneGeometry(w*1.93,l*1.57),new THREE.MeshBasicMaterial({color:neonColor,transparent:true,opacity:.28,depthWrite:false,side:THREE.DoubleSide}));glow.rotation.x=-Math.PI/2;glow.position.y=.018;root.add(glow);
      }
      root.userData.wheelRadius=r;root.userData.halfWidth=Math.max(track+Math.hypot(tyreWidth*.5,r),wingW/2+.04,w*1.04+.16);
      root.userData.halfLength=l+.23;root.userData.wheelbase=d.axle*2;root.userData.bodyWidth=w;root.userData.bodyLength=l;
      chassis.position.y=custom.ride==='high'?.12:0;
      Object.assign(root.userData,{chassis,wheelPivots,brakeLights:tail,wheels:wheelParts,steeringWheels,design:style});
      return root;
    }
    const carProfiles={
      vortex:{name:"VORTEX · TUNER COUPE",color:0xe9233e,topSpeed:280,accel:95,handling:1.0,drift:1.0,width:1,length:1},
      pulse:{name:"PULSE · GT COUPE",color:0x18a9ed,topSpeed:265,accel:125,handling:.92,drift:.95,width:.96,length:.98},
      apex:{name:"APEX · SUPERCAR",color:0xe6a13a,topSpeed:310,accel:82,handling:.82,drift:.9,width:1.02,length:1.04},
      venom:{name:"VENOM · TRACK SPECIAL",color:0x24bd78,topSpeed:290,accel:100,handling:1.18,drift:1.04,width:1.04,length:.98},
      phantom:{name:"PHANTOM · DRIFT SEDAN",color:0x9865e8,topSpeed:275,accel:92,handling:1.02,drift:1.35,width:.98,length:1.08},
      titan:{name:"TITAN · MUSCLE GT",color:0xd5e0eb,topSpeed:300,accel:105,handling:.88,drift:.82,width:1.12,length:1.08}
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
      previewScene=new THREE.Scene();previewScene.background=new THREE.Color(0x101722);previewScene.environment=environment;
      previewCamera=new THREE.PerspectiveCamera(34,1,.1,100);previewCamera.position.set(5.8,2.8,-6.7);previewCamera.lookAt(0,.65,0);
      previewScene.add(new THREE.HemisphereLight(0xe8efff,0x21121a,2.2));
      const keyLight=new THREE.DirectionalLight(0xffd5c8,3.1);keyLight.position.set(-4,8,6);previewScene.add(keyLight);
      const rimLight=new THREE.DirectionalLight(0xff244d,2.2);rimLight.position.set(5,3,-5);previewScene.add(rimLight);
      const floor=new THREE.Mesh(new THREE.CircleGeometry(5,48),mat(0x252a32,.3,.48));floor.rotation.x=-Math.PI/2;floor.position.y=-.08;previewScene.add(floor);
      try{previewRenderer=new THREE.WebGLRenderer({canvas:previewCanvas,antialias:true,alpha:false,powerPreference:"low-power"});previewRenderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.25));previewRenderer.outputColorSpace=THREE.SRGBColorSpace;previewRenderer.toneMapping=THREE.ACESFilmicToneMapping;}catch(error){previewRenderer=null}
    }
    function updateGaragePreview(){
      if(!previewScene||!previewRenderer)return;
      if(previewCar){previewScene.remove(previewCar);disposeCar(previewCar);}
      const color=tuning.paint==="stock"?selectedCar.color:paintColors[tuning.paint];
      const style=Object.keys(carProfiles).find(k=>carProfiles[k]===selectedCar)||"vortex";
      previewCar=makeCar(color,style,tuning);previewCar.scale.set(.95,.95,.95);previewCar.rotation.y=-.38;previewScene.add(previewCar);if(document.getElementById('showroom-model')?.value==='imported'&&gltfLoader)applyRealCarModel(previewCar,style);
      const name=document.getElementById("showroom-name"),spec=document.getElementById("showroom-spec");
      if(name)name.textContent=selectedCar.name;
      if(spec)spec.textContent=document.getElementById("showroom-model")?.value==="imported"?"REFERENCE ASSET · PLAYABLE TUNING NOT SHOWN":(tuning.kit==="factory"?"FACTORY BODY":tuning.kit.toUpperCase()+" KIT")+" · "+(tuning.neon==="off"?"NO UNDERGLOW":tuning.neon.toUpperCase()+" NEON")+" · "+tuning.rims.toUpperCase()+" RIMS";
    }
    function resizeGaragePreview(){if(!previewRenderer||!previewCanvas||!previewCamera)return;const w=previewCanvas.clientWidth,h=previewCanvas.clientHeight;if(!w||!h)return;previewRenderer.setSize(w,h,false);previewCamera.aspect=w/h;const distance=clamp(9.2/(Math.max(1,w/h/1.3)),5.85,9.2);previewCamera.position.set(.66*distance,.36*distance,-.75*distance);previewCamera.lookAt(0,.71,0);previewCamera.updateProjectionMatrix()}
    if(previewCanvas){new ResizeObserver(resizeGaragePreview).observe(previewCanvas);window.addEventListener("resize",resizeGaragePreview)}
    function refreshTunedCar(forStart=false){
      if(started&&!finished&&!forStart){updateGaragePreview();return;}
      const color=tuning.paint==="stock"?selectedCar.color:paintColors[tuning.paint];
      const style=Object.keys(carProfiles).find(k=>carProfiles[k]===selectedCar)||"vortex";
      const replacement=makeCar(color,style,tuning);
      replacement.scale.set(.84,.84,.84);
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
      if(gltfRequested||!previewVisible||document.getElementById('showroom-model')?.value!=='imported')return;gltfRequested=true;
      import("./node_modules/three/examples/jsm/loaders/GLTFLoader.js")
        .then(module=>{gltfLoader=new module.GLTFLoader();updateGaragePreview();})
        .catch(error=>console.warn("Optional showroom models unavailable",error));
    }
    document.getElementById("showroom-model")?.addEventListener("change",updateGaragePreview);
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
    function trafficShell(rings){
      const values=[],indices=[];
      for(const [z,w,low,high] of rings)for(const [x,y] of [[-.75,low],[-1,low+.07],[-.93,high-.07],[-.66,high],[.66,high],[.93,high-.07],[1,low+.07],[.75,low]])values.push(x*w,y,z);
      for(let j=0;j<rings.length-1;j++)for(let i=0;i<8;i++){const a=j*8+i,b=j*8+(i+1)%8;indices.push(a,a+8,b,b,a+8,b+8);}
      for(const [j,rev] of [[0,false],[rings.length-1,true]])for(let i=1;i<7;i++)indices.push(j*8,...(rev?[j*8+i+1,j*8+i]:[j*8+i,j*8+i+1]));
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(values,3));g.setIndex(indices);g.computeVertexNormals();return g;
    }
    const npcBodyGeo=trafficShell([[-1.9,.80,.31,.61],[-1.35,.91,.29,.91],[.9,.92,.29,.91],[1.51,.90,.29,.83],[1.9,.79,.31,.68]]);
    const npcRoofGeo=trafficShell([[-.93,.69,.85,.91],[-.36,.65,.85,1.40],[.61,.65,.85,1.40],[1.34,.70,.83,.88]]);
    const npcWheelGeo=new THREE.CylinderGeometry(.38,.38,.27,12),npcWheelMat=mat(0x101218,0,.88),npcGlass=mat(0x152a3c,.3,.24);
    const npcShadowGeo=new THREE.CircleGeometry(1,16),npcShadowMat=new THREE.MeshBasicMaterial({color:0x03070f,transparent:true,opacity:.38,depthWrite:false});
    const npcTailGeo=new THREE.BoxGeometry(.46,.075,.055),npcTailMat=new THREE.MeshBasicMaterial({color:0xff2145}),npcHeadMat=new THREE.MeshBasicMaterial({color:0xe3f5ff});
    function makeTraffic(color) {
      const root=new THREE.Group(),paint=mat(color,.45,.35);
      const shell=new THREE.Mesh(npcBodyGeo,paint);root.add(shell);
      const roof=new THREE.Mesh(npcRoofGeo,npcGlass);root.add(roof);
      root.userData.wheels=[];root.userData.steering=[];const brake=npcTailMat.clone();root.userData.brakeLights=brake;
      for(const x of [-.86,.86])for(const z of [-1.2,1.2]){
        const pivot=new THREE.Group(),wheel=new THREE.Mesh(npcWheelGeo,npcWheelMat);
        pivot.position.set(x,.38,z);wheel.rotation.z=Math.PI/2;const rolling=new THREE.Group();rolling.add(wheel);pivot.add(rolling);root.add(pivot);root.userData.wheels.push(rolling);if(z<0)root.userData.steering.push(pivot);
      }
      for(const x of [-.55,.55]){
        const tail=new THREE.Mesh(npcTailGeo,brake);tail.position.set(x,.64,1.925);root.add(tail);const head=new THREE.Mesh(npcTailGeo,npcHeadMat);head.position.set(x,.58,-1.925);root.add(head);
      }
      const shadow=new THREE.Mesh(npcShadowGeo,npcShadowMat);shadow.scale.set(1.11,2.13,1);shadow.rotation.x=-Math.PI/2;shadow.position.y=.008;root.add(shadow);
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
      clearRemote(){for(const car of remoteCars.values()){scene.remove(car);car.userData.paint.dispose();car.userData.brakeLights.dispose()}remoteCars.clear()}
    };
    const rivals=trafficFleet(),rivalColors=[0x22bfe8,0xd8dce5,0xa56be8,0xe6a13a,0x4bd0a0,0x8795a6,0xc73c48,0x586ace];
    function renderTraffic(r){
      r.mesh.position.set(r.body.x,0,r.body.z);r.mesh.rotation.y=-r.body.heading;
      r.mesh.userData.wheels.forEach(w=>w.rotation.x=-r.travel/.38);
      r.mesh.userData.steering.forEach(w=>w.rotation.y=-r.steering);
      r.mesh.userData.brakeLights.color.setHex(r.braking?0xff714f:0xff2145);
    }
    rivals.forEach((r,i)=>{r.mesh=makeTraffic(rivalColors[i%rivalColors.length]);scene.add(r.mesh);renderTraffic(r);});
    const opponentMeshes=DRIVERS.map(d=>{const mesh=makeTraffic(d.color);mesh.visible=false;scene.add(mesh);return mesh;});
    let opponents=[];
    const raceVehicles=()=>eventMode==='competition'?opponents:rivals;
    function setupRaceVehicles(){
      const competitive=eventMode==='competition';
      opponents=competitive?newOpponentFleet(difficulty):[];
      rivals.forEach(r=>{r.mesh.visible=!competitive;resetTraffic(r);renderTraffic(r);});
      opponentMeshes.forEach((mesh,i)=>{mesh.visible=competitive;if(competitive){opponents[i].mesh=mesh;renderTraffic(opponents[i]);}});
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
    player.scale.set(.84,.84,.84);configureBody();
    const RACE_LAP_LENGTH=540,RACE_LAPS=3;
    let race=null,raceCar='apex',record=null,eventMode='drive',difficulty='standard',points=0;
    const recordStorage=()=>{try{return window.localStorage}catch{return null}};
    points=readPoints(recordStorage());
    function updateEventChoice(){
      const competitive=$("event-select").value==='competition';
      $("difficulty-choice").hidden=!competitive;$("points-balance").hidden=!competitive;
      $("race-points").textContent=String(points);
    }
    // The single reusable gate is decorative; it never participates in physics.
    // Moving one small group instead of drawing every gate saves draw calls.
    const raceGate=new THREE.Group(),gateMat=new THREE.MeshBasicMaterial({color:0x50e7df,transparent:true,opacity:.88}),
      gateGroundMat=new THREE.MeshBasicMaterial({color:0x50e7df,transparent:true,opacity:.42,depthWrite:false});
    for(const side of [-1,1]){
      const post=new THREE.Mesh(new THREE.BoxGeometry(.22,4.6,.32),gateMat);post.position.set(side*10.5,2.3,0);raceGate.add(post);
    }
    const gateBeam=new THREE.Mesh(new THREE.BoxGeometry(21.22,.22,.32),gateMat);gateBeam.position.y=4.6;raceGate.add(gateBeam);
    const gateLine=new THREE.Mesh(new THREE.PlaneGeometry(21,1.5),gateGroundMat);gateLine.rotation.x=-Math.PI/2;gateLine.position.y=.043;raceGate.add(gateLine);
    // Downward chevron hangs over the road without blocking the driver.
    for(const side of [-1,1]){
      const arrow=new THREE.Mesh(new THREE.BoxGeometry(1.2,.15,.22),gateMat);arrow.position.set(side*.4,4.02,0);arrow.rotation.z=side*Math.PI/4;raceGate.add(arrow);
    }
    raceGate.visible=false;scene.add(raceGate);
    function updateRaceGate(){
      raceGate.visible=!!race&&!race.finished;
      if(!raceGate.visible)return;
      const gate=CIRCUIT.gates[race.next],lastGate=race.next===CIRCUIT.gates.length-1;
      raceGate.position.set(gate.x,0,gate.z);
      raceGate.rotation.y=-Math.atan2(gate.dx,-gate.dz);
      gateMat.color.setHex(lastGate?0xffcc70:0x50e7df);gateGroundMat.color.copy(gateMat.color);
    }
    const fixed=fixedClock();
    const hitTest=candidate=>city.colliders.hit(candidate)||raceVehicles().find(r=>overlaps(candidate,r.body))?.body||null;
    let engineCtx=null,engineOsc=null,engineGain=null,engineOsc2=null,engineGain2=null,engineFilter=null,exhaustNoise=null,exhaustNoiseGain=null,exhaustNoiseFilter=null,squealOsc=null,squealGain=null,driftNoise=null,driftNoiseGain=null,driftNoiseFilter=null,nitroOsc=null,nitroGain=null,nitroFilter=null,nitroNoise=null,nitroNoiseGain=null,nitroNoiseFilter=null,turboOsc=null,turboGain=null,turboFilter=null,blowoffOsc=null,blowoffGain=null,previousNitro=false,previousThrottle=false,lastAudioGear=1;
    let crashShake=0,lastImpact=-Infinity,collisionCount=0,damage=newDamage(),lastDamageZone=null,damageSmokeTimer=0;
    const effects=[],sparkGeo=new THREE.BoxGeometry(.075,.075,.075),skidGeo=new THREE.PlaneGeometry(.15,.7);
    const sparkMat=new THREE.MeshBasicMaterial({color:0xffc45c});
    const skidMat=new THREE.MeshBasicMaterial({color:0x10141a,transparent:true,opacity:.45,depthWrite:false,side:THREE.DoubleSide});
    const smokeGeo=new THREE.SphereGeometry(.2,6,4),smokeMat=new THREE.MeshBasicMaterial({color:0x95a1aa,transparent:true,opacity:.23,depthWrite:false});
    function effect(geo,material,x,y,z,life,vx=0,vy=0,vz=0){
      if(effects.length>=80)return;
      const mesh=new THREE.Mesh(geo,material);mesh.position.set(x,y,z);scene.add(mesh);
      effects.push({mesh,life,vx,vy,vz});return mesh;
    }
    function burstSparks(contact){
      const x=contact?.x??body.x+Math.sin(body.heading)*body.halfLength,z=contact?.z??body.z-Math.cos(body.heading)*body.halfLength;
      for(let i=0;i<(mobile?6:12);i++)effect(sparkGeo,sparkMat,x,.5,z,.4,Math.random()*6-3,Math.random()*4+1,Math.random()*6-3);
    }
    function deformPlayer(){
      const w=player.userData.bodyWidth,l=player.userData.bodyLength;
      for(const mesh of player.userData.chassis.children){
        const geo=mesh.geometry,p=geo.attributes.position;
        const original=geo.userData.undamaged??(geo.userData.undamaged=new Float32Array(p.array));
        for(let i=0;i<p.count;i++){const o=i*3,pnt=dentVertex(original[o],original[o+1],original[o+2],w,l,damage);p.setXYZ(i,...pnt);}
        p.needsUpdate=true;geo.computeBoundingSphere();
      }
    }
    function damagedStats(){
      const base=baseStats,condition=damageCondition(damage);
      return {...base,topSpeed:base.topSpeed*(.68+.32*condition),accel:base.accel*(.57+.43*condition),handling:base.handling*(.78+.22*condition)};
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
    $("event-select").addEventListener("change",updateEventChoice);
    updateEventChoice();
    let baseStats=tunedStats(),stats={...baseStats},rideHeight=0,paused=false,finished=false,started=false,hudTimer=0,effectTimer=0,previewTimer=0;
    const clearInput=()=>{for(const key of Object.keys(pressed))delete pressed[key];};
    const hud={speed:$("speed"),gear:$("gear"),nitro:$("nitro-fill"),nitroPct:$("nitro-pct"),lap:$("lap"),position:$("position")};
    const mapCanvas=document.getElementById('minimap-canvas'),mapPanel=document.getElementById('city-minimap');
    const mapCtx=mapCanvas?.getContext?.('2d'),mapLayer=document.createElement('canvas');
    mapLayer.width=mapLayer.height=160;
    const layerCtx=mapLayer.getContext?.('2d'),mapScale=152/(CITY.edge*2),mapCoord=n=>80+n*mapScale;
    if(layerCtx){
      layerCtx.fillStyle='#172431';layerCtx.fillRect(0,0,160,160);
      for(const item of city.visuals.filter(v=>['road','concrete','building','park','container','barrier'].includes(v.kind))){
        layerCtx.fillStyle={road:'#748391',concrete:'#364751',building:'#162632',park:'#4b8066',container:'#8d7768',barrier:'#b0bdc4'}[item.kind];
        layerCtx.fillRect(mapCoord(item.x-item.w/2),mapCoord(item.z-item.d/2),item.w*mapScale,item.d*mapScale);
      }
    }
    function updateMap(){
      if(!mapCtx||!layerCtx||!started)return;
      mapCtx.clearRect(0,0,160,160);mapCtx.drawImage(mapLayer,0,0);
      if(race&&!race.finished){
        mapCtx.strokeStyle='#54e6df';mapCtx.lineWidth=2.5;mapCtx.beginPath();
        CIRCUIT.path.forEach(([x,z],i)=>i?mapCtx.lineTo(mapCoord(x),mapCoord(z)):mapCtx.moveTo(mapCoord(x),mapCoord(z)));mapCtx.stroke();
        for(let i=0;i<CIRCUIT.gates.length;i++){
          const g=CIRCUIT.gates[i];mapCtx.fillStyle=i===race.next?'#fff8bb':i<race.next?'#3a8a87':'#91d8d9';
          mapCtx.beginPath();mapCtx.arc(mapCoord(g.x),mapCoord(g.z),i===race.next?4:2,0,Math.PI*2);mapCtx.fill();
        }
      }
      mapCtx.fillStyle='#e9aa68';
      for(const r of raceVehicles()){mapCtx.fillStyle=eventMode==='competition'?'#'+r.color.toString(16).padStart(6,'0'):'#e9aa68';mapCtx.beginPath();mapCtx.arc(mapCoord(r.body.x),mapCoord(r.body.z),eventMode==='competition'?2.4:1.5,0,Math.PI*2);mapCtx.fill();}
      mapCtx.save();mapCtx.translate(mapCoord(body.x),mapCoord(body.z));mapCtx.rotate(body.heading);
      mapCtx.fillStyle='#fff';mapCtx.strokeStyle='#f32855';mapCtx.lineWidth=2;mapCtx.beginPath();mapCtx.moveTo(0,-6);mapCtx.lineTo(4.5,4);mapCtx.lineTo(0,2.5);mapCtx.lineTo(-4.5,4);mapCtx.closePath();mapCtx.fill();mapCtx.stroke();mapCtx.restore();
      const near=city.districts.reduce((a,b)=>Math.hypot(body.x-b.x,body.z-b.z)<Math.hypot(body.x-a.x,body.z-a.z)?b:a);
      const label=document.getElementById('district-name');if(label)label.textContent={downtown:'DOWNTOWN',industrial:'INDUSTRIAL',residential:'RESIDENTIAL',park:'PARKSIDE',plaza:'CENTRAL PLAZA'}[near.type];
    }
    function updateHud(){
      const kmh=Math.round(Math.abs(body.speed)*3.6);
      hud.speed.textContent=String(kmh).padStart(3,"0");
      hud.gear.textContent=body.speed<-.1?"R":String(clamp(Math.ceil(kmh/(stats.topSpeed/6)),1,6));
      hud.nitro.style.width=body.nitro+"%";hud.nitroPct.textContent=Math.round(body.nitro)+"%";
      hud.lap.textContent=String(race?race.lap:raceLap);
      hud.position.textContent=race?formatRaceTime(race.elapsed):String(Math.round(body.distance));
      $("event-label").textContent=race?"CENTRAL LOOP":"CITY DRIVE";
      $("position-unit").textContent=race?"":"M";
      $("lap-label").textContent=race?"LAP":"STAGE";$("lap-total").textContent=String(race?CIRCUIT.laps:RACE_LAPS);
      const nav=$("race-navigation"),count=$("race-countdown");
      nav.hidden=!race||!started||finished;
      count.hidden=!race||!active||(race.countdown===0&&race.elapsed>=.7);
      if(race){
        const target=navigationTarget(race,body),dx=target.x-body.x,dz=target.z-body.z;
        const bearing=Math.atan2(dx,-dz)-body.heading;
        $("race-arrow").style.transform="rotate("+bearing+"rad)";
        $("race-checkpoint").textContent=(race.next===CIRCUIT.gates.length-1?"LAP LINE":"CHECKPOINT "+(race.next+1)+"/"+CIRCUIT.gates.length);
        $("race-target-distance").textContent=Math.round(Math.hypot(dx,dz))+" m";
        $("race-best").textContent=formatRaceTime(record);
        const countText=race.countdown>0?String(Math.ceil(race.countdown)):"GO!";if(count.textContent!==countText)count.textContent=countText;
      }
      const competitionHud=$("competition-order");
      competitionHud.hidden=eventMode!=='competition'||!race||!started||finished;
      if(!competitionHud.hidden){
        const order=standings(race,body,opponents),place=order.find(e=>e.id==='player').place;
        $("competition-position").textContent="P"+place+" / "+order.length;
        $("competition-standing").textContent=order.map(e=>e.place+" "+e.name+(e.finished?" ✓":"")).join("\n");
      }
      updateMap();
      const condition=Math.round(damageCondition(damage)*100),meter=$("condition-fill"),label=$("condition-pct");
      if(meter){meter.style.width=condition+"%";meter.style.backgroundColor=condition>65?"#62dcb1":condition>35?"#f6b65c":"#ff455b";}
      if(label)label.textContent=condition+"%";

    }
    function resetEffects(){for(const e of effects)scene.remove(e.mesh);effects.length=0;crashShake=0;lastImpact=-Infinity;collisionCount=0;effectTimer=0;damage=newDamage();lastDamageZone=null;damageSmokeTimer=0;trafficTime=0;refreshSignals(true);}
    function begin(){
      if(stage.dataset.graphics!=="3d")return;
      refreshTunedCar(true);baseStats=tunedStats();stats={...baseStats};rideHeight=tuning.ride==="high"?.12:0;body=newVehicle();configureBody();clearInput();fixed.reset();resetEffects();
      eventMode=["competition","circuit"].includes($("event-select").value)?$("event-select").value:"drive";stage.dataset.event=eventMode;
      difficulty=difficultyKey($("difficulty-select").value);
      race=eventMode!=="drive"?newCircuit():null;raceCar=player.userData.design+(eventMode==="competition"?":competition:"+difficulty:"");record=race?readRecord(recordStorage(),raceCar):null;
      $("competition-results").hidden=true;
      updateRaceGate();last=performance.now();
      active=true;paused=false;finished=false;started=true;speed=0;steer=0;drifting=false;raceLap=1;
      player.position.set(body.x,0,body.z);player.rotation.set(0,0,0);
      player.userData.steeringWheels.forEach(w=>w.rotation.y=0);player.userData.wheels.forEach(w=>w.rotation.x=0);
      player.userData.chassis.rotation.set(0,0,0);player.userData.chassis.position.y=rideHeight/player.scale.y;
      camera.position.set(0,5.5,14);camera.lookAt(0,1,0);
      setupRaceVehicles();
      $("message").classList.add("hidden");$("finish-layer").classList.add("hidden");$("pause-layer").classList.add("hidden");
      $("pause-btn").hidden=false;if(mapPanel)mapPanel.hidden=false;const conditionHud=$("condition-hud");if(conditionHud)conditionHud.hidden=false;updateHud();startAudio();
      const track=$("track-select").value;
      setEnvironment(track);
    }
    function pause(){
      if(stage.dataset.graphics!=="3d"||!started||finished)return;
      if(active){active=false;paused=true;body.boosting=false;clearInput();fixed.reset();$("pause-layer").classList.remove("hidden");}
      else if(paused){active=true;paused=false;last=performance.now();fixed.reset();$("pause-layer").classList.add("hidden");startAudio();}updateHud();
    }
    function finish(){
      if(finished||!active)return;
      active=false;finished=true;clearInput();body.speed=0;speed=0;body.boosting=false;
      if(race){
        const isBest=record===null||race.elapsed<record;
        if(isBest){saveRecord(recordStorage(),raceCar,race.elapsed);record=race.elapsed;}
        $("finish-title").textContent=isBest?"PERSONAL BEST!":"RACE COMPLETE!";
        $("finish-copy").textContent="TIME "+formatRaceTime(race.elapsed)+" · BEST LAP "+formatRaceTime(race.bestLap)+" · "+(isBest?"NEW RECORD":"BEST "+formatRaceTime(record))+" · "+Math.round(damageCondition(damage)*100)+"% CONDITION";
        if(eventMode==='competition'){
          const order=standings(race,body,opponents),place=order.find(e=>e.id==='player').place;
          const earned=rewardFor(place,difficulty),wallet=awardPoints(recordStorage(),earned,points);points=wallet.total;
          $("finish-title").textContent=["1ST PLACE!","2ND PLACE!","3RD PLACE!","4TH PLACE!"][place-1];
          $("competition-reward").textContent="+"+earned+" POINTS · "+points+" TOTAL"+(wallet.saved?"":" (SESSION)");
          $("competition-final-order").textContent=order.map(e=>e.place+". "+e.name+"    "+(e.finished?formatRaceTime(e.time):"IN PROGRESS")).join("\n");
          $("competition-results").hidden=false;updateEventChoice();
        }
        updateRaceGate();
      }else{
        $("finish-title").textContent="DRIVE COMPLETE!";
        $("finish-copy").textContent="Three distance stages completed. Ready for another run?";
      }
      $("finish-layer").classList.remove("hidden");$("pause-btn").hidden=true;updateHud();
    }
    function returnToMenu(){
      active=false;paused=false;finished=false;started=false;clearInput();fixed.reset();
      race=null;record=null;eventMode='drive';delete stage.dataset.event;raceGate.visible=false;
      body=newVehicle();configureBody();resetEffects();setupRaceVehicles();$("competition-results").hidden=true;updateEventChoice();
      $("pause-btn").hidden=true;if(mapPanel)mapPanel.hidden=true;$("condition-hud").hidden=true;
      $("pause-layer").classList.add("hidden");$("finish-layer").classList.add("hidden");$("message").classList.remove("hidden");
      raceLap=1;renderPose(0,performance.now());updateHud();
    }
    $("pause-menu-btn").addEventListener("click",returnToMenu);$("finish-menu-btn").addEventListener("click",returnToMenu);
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
      if(race&&countDown(race,dt))return;
      input.gas=pressed.ArrowUp||pressed.KeyW;input.brake=pressed.ArrowDown||pressed.KeyS;
      input.nitro=pressed.Space||pressed.ShiftLeft||pressed.ShiftRight;input.drift=pressed.KeyX||pressed.KeyC;
      input.steer=Number(!!(pressed.ArrowRight||pressed.KeyD))-Number(!!(pressed.ArrowLeft||pressed.KeyA));
      trafficTime+=dt;if(eventMode==="competition")stepOpponents(opponents,body,dt,candidate=>city.colliders.hit(candidate));
      else stepTraffic(rivals,body,dt,trafficTime,candidate=>city.colliders.hit(candidate));
      const before={x:body.x,z:body.z,heading:body.heading};
      const result=stepVehicle(body,input,stats,dt,hitTest);
      if(result.hit&&result.impact>1.5&&now-lastImpact>260){
        lastImpact=now;crashShake=Math.min(.75,.2+result.impact/40);collisionCount++;
        const contact=impactDamage(damage,body,result.hit,result.impact);burstSparks(contact);
        if(contact){lastDamageZone=contact.zone;deformPlayer();stats=damagedStats();}
      }
      damageSmokeTimer+=dt;
      if(damage.front>.55&&damageSmokeTimer>.30){damageSmokeTimer=0;effect(smokeGeo,smokeMat,body.x+Math.sin(body.heading)*1.25,.85,body.z-Math.cos(body.heading)*1.25,1.3,0,.7,0);}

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
      if(race){
        const event=advanceCircuit(race,before,body,dt,body.speed>0);
        if(event){updateRaceGate();if(event==='finish')finish();else updateHud();}
      }else{
        raceLap=Math.min(RACE_LAPS,Math.floor(body.distance/RACE_LAP_LENGTH)+1);
        if(body.distance>=RACE_LAP_LENGTH*RACE_LAPS)finish();
      }
    }
    function renderPose(dt,now){
      speed=body.speed*3.6;steer=body.steer;drifting=body.drifting;
      player.position.set(body.x,0,body.z);
      player.rotation.y=-body.heading;headlampBeams.position.set(body.x,0,body.z);headlampBeams.rotation.y=-body.heading;
      const chassis=player.userData.chassis,s=body.suspension;
      chassis.rotation.set(s.pitch,0,s.roll);
      chassis.position.y=(rideHeight+s.heave)/player.scale.y;
      player.userData.brakeLights.color.setHex(body.brakePressure>.18?0xff6342:0xff123d);
      // Pull the camera inward when it would sit inside a solid structure.
      const sin=Math.sin(body.heading),cos=Math.cos(body.heading);
      const desiredBehind=7.5+Math.min(2.0,Math.abs(body.speed)*.055);let behind=desiredBehind;
      for(let d=1;d<=desiredBehind;d+=.5){cameraProbe.x=body.x-sin*d;cameraProbe.z=body.z+cos*d;if(city.colliders.hit(cameraProbe)){behind=Math.max(1,d-.5);break;}}
      crashShake=Math.max(0,crashShake-dt*2.2);
      const shake=crashShake*Math.sin(now*.09);
      camera.position.set(body.x-sin*behind+cos*shake,4.25+Math.min(1.1,Math.abs(body.speed)*.024)+crashShake*.1,body.z+cos*behind+sin*shake);
      cameraAim.set(body.x+sin*5.2,1.1,body.z-cos*5.2);camera.lookAt(cameraAim);sky.position.copy(camera.position);
      const fov=THREE.MathUtils.damp(camera.fov,body.boosting?77:70,5,dt);
      if(Math.abs(camera.fov-fov)>.015){camera.fov=fov;camera.updateProjectionMatrix();}
      redLight.position.set(body.x-sin*1.8,.48,body.z+cos*1.8);redLight.intensity=body.boosting?3.5:1.5;
    }
    let stageVisible=true;
    new IntersectionObserver(entries=>{stageVisible=entries[0].isIntersecting;}).observe(stage);
    let frames=0,frameTime=0,lastFrameStats=performance.now(),lastStats={fps:0,drawCalls:0,triangles:0};
    function animate(now){
      if(stage.dataset.graphics!=="3d")return;
      requestAnimationFrame(animate);
      const realDt=Math.max(0,(now-last)/1000),dt=Math.min(.1,realDt);last=now;
      if(document.hidden)return;
      if(active){fixed.advance(dt,step=>simulate(step,now));raceVehicles().forEach(renderTraffic);refreshSignals();renderPose(dt,now);}
      if(active||finished){
        for(let i=effects.length-1;i>=0;i--){
          const e=effects[i];e.life-=dt;
          if(e.life<=0){scene.remove(e.mesh);effects.splice(i,1);continue;}
          e.mesh.position.x+=e.vx*dt;e.mesh.position.y+=e.vy*dt;e.mesh.position.z+=e.vz*dt;
          if(e.mesh.geometry===sparkGeo)e.vy-=9*dt;
        }
      }
      for(const [id,car] of remoteCars)if(now-car.userData.seen>15000){scene.remove(car);car.userData.paint.dispose();car.userData.brakeLights.dispose();remoteCars.delete(id);}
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
    window.ASPHALT_X_3D.diagnostics=()=>({active,paused,finished,eventMode,circuit:race?{...race,gateCount:CIRCUIT.gates.length,best:record}:null,x:body.x,z:body.z,heading:body.heading,speed:body.speed*3.6,nitro:body.nitro,distance:body.distance,collisionCount,condition:Math.round(damageCondition(damage)*100),damage:{...damage},lastDamageZone,trafficVehicles:eventMode==="competition"?0:rivals.length,trafficStopped:eventMode==="competition"?0:rivals.filter(r=>r.speed<.15).length,trafficTime,trafficDistance:eventMode==="competition"?0:rivals.reduce((n,r)=>n+r.travel,0),difficulty,points,opponents:opponents.map(r=>({id:r.id,x:r.body.x,z:r.body.z,speed:r.speed,travel:r.travel,completed:r.race.completed,finished:r.race.finished})),standings:eventMode==="competition"&&race?standings(race,body,opponents):null,yawRate:body.yawRate,lateralAccel:body.lateralAccel,longitudinalAccel:body.longitudinalAccel,slip:body.slip,drifting:body.drifting,boosting:body.boosting,suspension:{...body.suspension},steering:player.userData.steeringWheels.map(w=>w.rotation.y),wheelRoll:player.userData.wheels.map(w=>w.rotation.x),design:player.userData.design,districts:city.districts.length,cityObjects:city.visuals.length,colliders:city.colliders.size,effects:effects.length,...lastStats});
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
