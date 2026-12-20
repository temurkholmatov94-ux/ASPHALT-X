// ASPHALT-X lightweight Three.js 3D mode. Falls back to the 2D canvas if WebGL/CDN is unavailable.
(async()=>{
  const stage=document.querySelector(".stage"),fallback=document.getElementById("game");
  if(!stage||!fallback)return;
  try{
    let THREE;try{THREE=await import("https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js");}catch(primaryImportError){console.warn("[ASPHALT-X] jsDelivr Three.js failed; trying unpkg.",primaryImportError);THREE=await import("https://unpkg.com/three@0.160.0/build/three.module.js");}
    let GLTFLoader=null;try{const loaderModule=await import("https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js");GLTFLoader=loaderModule.GLTFLoader;}catch(loaderError){console.warn("[ASPHALT-X] Optional GLTFLoader unavailable; starting 3D city with built-in car models.",loaderError);}
    const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:"high-performance"});renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.6));
    renderer.setSize(stage.clientWidth,stage.clientHeight);
    renderer.outputColorSpace=THREE.SRGBColorSpace;
    renderer.toneMapping=THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.28;
    renderer.domElement.id="game3d";
    renderer.domElement.setAttribute("aria-label","ASPHALT-X real-time 3D racing scene");
    stage.insertBefore(renderer.domElement,stage.firstChild);
    fallback.style.display="none";
    const scene=new THREE.Scene();
    scene.background=new THREE.Color(0x18263b);
    scene.fog=new THREE.FogExp2(0x18263b,.0031);
    const camera=new THREE.PerspectiveCamera(70,stage.clientWidth/stage.clientHeight,.1,500);
    camera.position.set(0,5.15,14.2);
    const hemi=new THREE.HemisphereLight(0xdceaff,0x17131a,2.0);scene.add(hemi);
    const sun=new THREE.DirectionalLight(0xffe8d5,3.6);sun.position.set(-18,32,12);sun.castShadow=true;scene.add(sun);
    const fill=new THREE.DirectionalLight(0x8ebcff,.8);fill.position.set(20,12,-30);scene.add(fill);
    const redLight=new THREE.PointLight(0xff183c,22,34);redLight.position.set(0,2,4);scene.add(redLight);
    const mat=(color,metalness=0,roughness=.6)=>new THREE.MeshStandardMaterial({color,metalness,roughness});
    const roadMat=mat(0x30343d,.22,.72),lineMat=mat(0xf0f3fa,.12,.48),redMat=mat(0xff1742,.55,.24),blackMat=mat(0x080a10,.42,.32),glassMat=new THREE.MeshPhysicalMaterial({color:0x10283c,metalness:.55,roughness:.12,clearcoat:1,clearcoatRoughness:.08});
    // ASPHALT-X OPEN CITY: a continuous downtown boulevard with sidewalks, blocks and intersections.
    scene.background=new THREE.Color(0x111d30);scene.fog=new THREE.FogExp2(0x17263a,.00135);
    const ground=new THREE.Mesh(new THREE.PlaneGeometry(900,900),mat(0x18202a,0,.98));ground.rotation.x=-Math.PI/2;ground.position.set(0,-.24,-210);scene.add(ground);
    roadMat.color.setHex(0x252a32);roadMat.metalness=.08;roadMat.roughness=.86;lineMat.color.setHex(0xf4f1e9);
    const curbRed=mat(0x777d86,.05,.82),curbWhite=mat(0xc4c8ca,.02,.86);
    const road=new THREE.Mesh(new THREE.PlaneGeometry(25,560),roadMat);road.rotation.x=-Math.PI/2;road.position.set(0,0,-220);scene.add(road);
    const dashGroup=new THREE.Group();scene.add(dashGroup);
    for(let z=10;z>-520;z-=13)for(const x of [-7.35,-2.45,2.45,7.35]){const d=new THREE.Mesh(new THREE.BoxGeometry(.12,.025,5.4),lineMat);d.position.set(x,.025,z);dashGroup.add(d)}
    const scenery=new THREE.Group();scene.add(scenery);
    const buildingMats=[mat(0x465365,.18,.78),mat(0x626a72,.12,.84),mat(0x343f50,.28,.7),mat(0x776b60,.08,.9),mat(0x3d5662,.32,.62)];
    const windowMats=[new THREE.MeshBasicMaterial({color:0xffd58a}),new THREE.MeshBasicMaterial({color:0x9bd6ee}),new THREE.MeshBasicMaterial({color:0x526d86}),new THREE.MeshBasicMaterial({color:0xffe7bd})];
    const shopMats=[mat(0x172a3a,.2,.52),mat(0x263c4a,.16,.6),mat(0x3b3031,.12,.68)];
    const concrete=mat(0x777b80,.02,.92),treeBark=mat(0x594536,0,.95),leafMats=[mat(0x285d48,0,.95),mat(0x347354,0,.9)];
    const lampMetal=mat(0x252d38,.72,.38),lampGlow=new THREE.MeshBasicMaterial({color:0xffe2a8});
    function makeCityBlock(index,z,parent=scenery,rotation=0,axis='z'){
      const block=new THREE.Group();block.position[axis]=z;block.rotation.y=rotation;
      for(const side of [-1,1]){
        const sidewalk=new THREE.Mesh(new THREE.BoxGeometry(7,.28,36),concrete);sidewalk.position.set(side*15.8,.02,0);block.add(sidewalk);
        const curb=new THREE.Mesh(new THREE.BoxGeometry(.28,.34,36),curbWhite);curb.position.set(side*12.55,.04,0);block.add(curb);
        const width=9+(index%3)*2.5,height=13+(index%5)*4.2,depth=25+(index%2)*7,x=side*(22+width*.5);
        const building=new THREE.Group();building.position.set(x,0,(index%2?2:-2));
        const shell=new THREE.Mesh(new THREE.BoxGeometry(width,height,depth),buildingMats[index%buildingMats.length]);shell.position.y=height/2;building.add(shell);
        const floors=Math.floor(height/2.15),cols=Math.max(2,Math.floor(width/2.1));
        for(let f=1;f<floors;f++)for(let c=0;c<cols;c++){
          const wx=-width/2+(c+.5)*width/cols;
          const win=new THREE.Mesh(new THREE.BoxGeometry(width/cols*.58,1.05,.055),windowMats[(index+f+c)%windowMats.length]);win.position.set(wx,1.05+f*2.15,side===1?-depth/2-.04:depth/2+.04);building.add(win);
          const sill=new THREE.Mesh(new THREE.BoxGeometry(width/cols*.7,.09,.12),lampMetal);sill.position.set(wx,.48+f*2.15,side===1?-depth/2-.08:depth/2+.08);building.add(sill);
        }
        const shop=new THREE.Mesh(new THREE.BoxGeometry(width*.82,2.5,.16),shopMats[index%shopMats.length]);shop.position.set(0,2,side===1?-depth/2-.13:depth/2+.13);building.add(shop);
        const awning=new THREE.Mesh(new THREE.BoxGeometry(width*.88,.22,.85),curbRed);awning.position.set(0,3.35,side===1?-depth/2-.45:depth/2+.45);building.add(awning);
        const roof=new THREE.Mesh(new THREE.BoxGeometry(width*.22,.55,.65),lampMetal);roof.position.set(width*.22,height+.28,0);building.add(roof);
        // Rooftop HVAC, parapets and facade bands add believable city architecture.
        for(let floor=2.2;floor<height;floor+=2.15){const band=new THREE.Mesh(new THREE.BoxGeometry(width+.16,.09,depth+.16),mat(0x87939d,.28,.62));band.position.y=floor;building.add(band)}
        for(let unit=0;unit<2;unit++){const hvac=new THREE.Mesh(new THREE.BoxGeometry(1.25,.72,1.05),mat(0x69727c,.48,.56));hvac.position.set(-width*.2+unit*width*.4,height+.38,-depth*.18);building.add(hvac);const vent=new THREE.Mesh(new THREE.BoxGeometry(.86,.08,.7),lampMetal);vent.position.set(hvac.position.x,height+.77,hvac.position.z);building.add(vent)}
        const parapet=new THREE.Mesh(new THREE.BoxGeometry(width+.25,.48,depth+.25),mat(0x4b5661,.2,.78));parapet.position.y=height+.18;building.add(parapet);
        const frontZ=side===1?-depth/2-.16:depth/2+.16;
        const shopGlass=new THREE.Mesh(new THREE.BoxGeometry(width*.78,1.25,.07),new THREE.MeshPhysicalMaterial({color:0x79b9d0,metalness:.25,roughness:.18,transparent:true,opacity:.62}));shopGlass.position.set(0,1.28,frontZ);building.add(shopGlass);block.add(building);
        for(let t=0;t<2;t++){
          const tz=-11+t*22,trunk=new THREE.Mesh(new THREE.CylinderGeometry(.18,.25,3.3,7),treeBark);trunk.position.set(side*13.9,1.75,tz);block.add(trunk);
          const crown=new THREE.Mesh(new THREE.SphereGeometry(1.35,9,7),leafMats[(index+t)%2]);crown.position.set(side*13.9,3.75,tz);crown.scale.set(1,1.15,1);block.add(crown);
        }
        const pole=new THREE.Mesh(new THREE.CylinderGeometry(.055,.085,6.2,7),lampMetal);pole.position.set(side*12.9,3.1,-14);block.add(pole);
        const arm=new THREE.Mesh(new THREE.BoxGeometry(1.15,.09,.1),lampMetal);arm.position.set(side*12.45,6.05,-14);block.add(arm);
        const bulb=new THREE.Mesh(new THREE.SphereGeometry(.19,8,6),lampGlow);bulb.position.set(side*12,5.95,-14);block.add(bulb);
      }
      // Parked street cars make the boulevard feel inhabited.
      const parkedStyle=["apex","pulse","venom","titan","phantom"][index%5];
      const parkedColor=[0xe7e9ed,0x182a43,0xb62d3d,0x777d86,0xd7b16a][index%5];
      const parked=makeCar(parkedColor,parkedStyle);
      parked.scale.setScalar(.7);
      parked.position.set((index%2?1:-1)*15.1,.02,index%3===0?-8:8);
      parked.rotation.y=index%2?Math.PI:0;
      block.add(parked);
      // Double-arm LED streetlights and litter bins along both sidewalks.
      for(const side of [-1,1]){
        const lampX=side*12.2;
        const streetPole=new THREE.Mesh(new THREE.CylinderGeometry(.075,.11,7.2,8),lampMetal);streetPole.position.set(lampX,3.6,0);block.add(streetPole);
        const arm=new THREE.Mesh(new THREE.BoxGeometry(.95,.09,.1),lampMetal);arm.position.set(lampX-side*.42,7.08,0);block.add(arm);
        const head=new THREE.Mesh(new THREE.BoxGeometry(.72,.16,.34),new THREE.MeshStandardMaterial({color:0xffe5b2,emissive:0xffc66e,emissiveIntensity:1.7,roughness:.35}));head.position.set(lampX-side*.82,6.98,0);block.add(head);
        const bin=new THREE.Mesh(new THREE.CylinderGeometry(.28,.32,.85,9),mat(0x39434c,.35,.7));bin.position.set(side*14.5,.48,5);block.add(bin);
      }
      // Sheltered bus stops, benches and route markers on selected blocks.
      if(index%4===0){
        const shelter=new THREE.Group();
        const glass=new THREE.Mesh(new THREE.BoxGeometry(3.8,2.25,.12),new THREE.MeshPhysicalMaterial({color:0x6ca7bc,transparent:true,opacity:.28,roughness:.18}));glass.position.y=1.25;shelter.add(glass);
        const roof=new THREE.Mesh(new THREE.BoxGeometry(4.1,.16,1.35),lampMetal);roof.position.set(0,2.45,.45);shelter.add(roof);
        const bench=new THREE.Mesh(new THREE.BoxGeometry(2.25,.18,.48),mat(0x8a6547,.12,.72));bench.position.set(0,.62,.48);shelter.add(bench);
        for(const px of [-1.7,1.7]){const support=new THREE.Mesh(new THREE.BoxGeometry(.1,2.35,.1),lampMetal);support.position.set(px,1.2,.45);shelter.add(support)}
        shelter.position.set(-10.4,0,0);block.add(shelter);
        const sign=new THREE.Mesh(new THREE.BoxGeometry(.72,1.65,.12),mat(0x176c9a,.2,.5));sign.position.set(-13.4,1.45,0);block.add(sign);
      }
      parent.add(block);
    }
    for(let i=0;i<16;i++)makeCityBlock(i,8-i*36);
    // A second, perpendicular avenue with its own blocks on both sides.
    const crossScenery=new THREE.Group();scene.add(crossScenery);
    for(let i=0;i<16;i++)makeCityBlock(i+3,8-i*36,crossScenery,Math.PI/2,'x');
    crossScenery.visible=true;
    // Three parallel east-west avenues with city blocks between them.
    const eastGridScenery=new THREE.Group();scene.add(eastGridScenery);
    for(const row of [-1,1]){
      const district=new THREE.Group();district.position.z=row*160;eastGridScenery.add(district);
      for(let i=0;i<12;i++)makeCityBlock(i+row*5+20,8-i*42,district,Math.PI/2,'x');
    }
    eastGridScenery.visible=false;
    // Repeating east-west avenues plus north-south connectors form a real street grid.
    const crossRoads=new THREE.Group();scene.add(crossRoads);
    for(const row of [-1,0,1])for(let seg=-1;seg<=1;seg++){
      const section=new THREE.Group();section.position.set(seg*560,0,row*160);
      const surface=new THREE.Mesh(new THREE.PlaneGeometry(560,25),roadMat);surface.rotation.x=-Math.PI/2;surface.position.y=.008;section.add(surface);
      // High-contrast lane paint: solid road edges and broken lane dividers.
      const edgeMat=new THREE.MeshBasicMaterial({color:0xf4f4ed});
      const centerMat=new THREE.MeshBasicMaterial({color:0xf7f0d8});
      for(const z of [-11.1,11.1]){
        const edge=new THREE.Mesh(new THREE.BoxGeometry(560,.045,.22),edgeMat);edge.position.set(0,.045,z);section.add(edge);
      }
      for(let x=-270;x<280;x+=15)for(const z of [-5.55,0,5.55]){
        const dash=new THREE.Mesh(new THREE.BoxGeometry(6.4,.05,.2),centerMat);dash.position.set(x,.05,z);section.add(dash);
      }
      for(const z of [-12.7,12.7]){
        const curb=new THREE.Mesh(new THREE.BoxGeometry(560,.32,.42),curbWhite);curb.position.set(0,.04,z);section.add(curb);
        const sidewalk=new THREE.Mesh(new THREE.BoxGeometry(560,.22,5.5),concrete);sidewalk.position.set(0,-.04,z+(z>0?3:-3));section.add(sidewalk);
      }
      crossRoads.add(section);
    }
    const eastJunctions=new THREE.Group();scene.add(eastJunctions);
    for(let x=-540;x<=540;x+=108)for(const row of [-1,0,1]){
      const junction=new THREE.Group();junction.position.set(x,0,row*160);
      const connector=new THREE.Mesh(new THREE.PlaneGeometry(25,150),roadMat);connector.rotation.x=-Math.PI/2;connector.position.y=.014;junction.add(connector);
      for(const edgeX of [-11.1,11.1]){
        const edge=new THREE.Mesh(new THREE.BoxGeometry(.22,.045,150),new THREE.MeshBasicMaterial({color:0xf4f4ed}));edge.position.set(edgeX,.045,0);junction.add(edge);
      }
      // Proper zebra crossing: transverse bars across the north-south connector.
      const zebraMat=new THREE.MeshBasicMaterial({color:0xf7f0d8});
      for(let k=0;k<7;k++){
        const stripe=new THREE.Mesh(new THREE.BoxGeometry(22,.055,.72),zebraMat);
        stripe.position.set(0,.055,-10.8+k*1.8);junction.add(stripe);
      }
      // Traffic signal poles and signal heads on both sides of the junction.
      for(const side of [-1,1]){
        const pole=new THREE.Mesh(new THREE.CylinderGeometry(.07,.1,5.8,8),lampMetal);pole.position.set(side*14,2.9,-14);junction.add(pole);
        const head=new THREE.Mesh(new THREE.BoxGeometry(.52,1.35,.46),blackMat);head.position.set(side*14,5.7,-14);junction.add(head);
        for(let lamp=0;lamp<3;lamp++){const bulb=new THREE.Mesh(new THREE.SphereGeometry(.14,8,6),new THREE.MeshBasicMaterial({color:[0xff344f,0xffc34d,0x35d68a][lamp]}));bulb.position.set(side*14,6.05-lamp*.4,-13.73);junction.add(bulb)}
      }
      eastJunctions.add(junction);
    }
    crossRoads.visible=true;eastJunctions.visible=false;
    const intersectionGroup=new THREE.Group();scene.add(intersectionGroup);
    for(let z=-12;z>-500;z-=108){
      // Connected perpendicular streets at each downtown junction.
      const crossStreet=new THREE.Mesh(new THREE.PlaneGeometry(150,18),roadMat);
      crossStreet.rotation.x=-Math.PI/2;crossStreet.position.set(0,.012,z);intersectionGroup.add(crossStreet);
      for(const laneX of [-5.2,5.2]){const laneMark=new THREE.Mesh(new THREE.BoxGeometry(1.1,.025,.14),lineMat);laneMark.position.set(laneX,.035,z-8.4);intersectionGroup.add(laneMark)}
      const sidewalkEdge=new THREE.Mesh(new THREE.BoxGeometry(150,.16,.65),concrete);
      sidewalkEdge.position.set(0,.04,z-9.3);intersectionGroup.add(sidewalkEdge);
      const sidewalkEdge2=sidewalkEdge.clone();sidewalkEdge2.position.z=z+9.3;intersectionGroup.add(sidewalkEdge2);
      const cross=new THREE.Group();cross.position.z=z;cross.userData.junction=true;
      for(let row=0;row<7;row++){const stripe=new THREE.Mesh(new THREE.BoxGeometry(22,.035,.72),lineMat);stripe.position.set(0,.035,row*1.12-3.4);cross.add(stripe)}
      for(const side of [-1,1]){
        const pole=new THREE.Mesh(new THREE.CylinderGeometry(.07,.09,5.5,8),lampMetal);pole.position.set(side*11.3,2.75,-7);cross.add(pole);
        const signal=new THREE.Mesh(new THREE.BoxGeometry(.48,1.25,.42),blackMat);signal.position.set(side*11.3,5.55,-7);cross.add(signal);
        for(let k=0;k<3;k++){const bulb=new THREE.Mesh(new THREE.SphereGeometry(.13,8,6),new THREE.MeshBasicMaterial({color:[0xff334e,0xffc94d,0x39d98a][k]}));bulb.position.set(side*11.3,5.95-k*.38,-6.76);cross.add(bulb)}
      }
      intersectionGroup.add(cross);
    }
    const skyline=new THREE.Group();scene.add(skyline);
    for(let i=0;i<28;i++){const h=18+(i%7)*5,w=7+(i%3)*3,tower=new THREE.Mesh(new THREE.BoxGeometry(w,h,9),buildingMats[i%buildingMats.length]);tower.position.set((i%2?1:-1)*(45+(i%4)*9),h/2,-100-i*17);skyline.add(tower)}
    const moon=new THREE.Mesh(new THREE.SphereGeometry(3.5,16,12),new THREE.MeshBasicMaterial({color:0xf2e4c8}));moon.position.set(48,43,-245);scene.add(moon);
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
        indices.push(p,q,p+ring.length,q,q+ring.length,p+ring.length);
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
      const wheelGeo=new THREE.CylinderGeometry(design.wheel,design.wheel,.31,32),rimGeo=new THREE.CylinderGeometry(design.wheel*.72,design.wheel*.72,.325,24);
      const wheelParts=[],steeringWheels=[];
      for(const x of [-1.02,1.02])for(const z of [-1.28,1.28]){
        const pivot=new THREE.Group();pivot.position.set(x,.49,z);root.add(pivot);
        const wheel=new THREE.Mesh(wheelGeo,rubber);wheel.rotation.z=Math.PI/2;pivot.add(wheel);
        const rim=new THREE.Mesh(rimGeo,alloy);rim.rotation.z=Math.PI/2;rim.position.x=.012;pivot.add(rim);
        const hub=new THREE.Mesh(new THREE.CylinderGeometry(.105,.105,.34,20),carbon);hub.rotation.z=Math.PI/2;pivot.add(hub);
        for(let spoke=0;spoke<design.spokes;spoke++){const bar=new THREE.Mesh(new THREE.BoxGeometry(.025,.29,.045),alloy);bar.position.x=.015;bar.rotation.x=spoke*Math.PI*2/design.spokes;bar.rotation.z=Math.PI/2;pivot.add(bar);wheelParts.push(bar)}
        wheelParts.push(wheel,rim,hub);
        if(z<0)steeringWheels.push(pivot);
        const arch=new THREE.Mesh(new THREE.TorusGeometry(design.wheel+.04,.045,7,28,Math.PI),carbon);arch.rotation.z=Math.PI;arch.position.set(x*.98,.49,z);root.add(arch);
      }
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
      const glow=new THREE.PointLight(neonColor,custom.neon==='off'?.15:2.8,7);glow.position.set(0,.32,1.2);root.add(glow);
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
      root.position.y=custom.ride==="high"?.12:0;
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
    const gltfLoader=GLTFLoader?new GLTFLoader():null;
    const carAssetUrls={vortex:"https://cdn.mint.gg/owned-artifacts/976c83fc5cb1b2fa07eb22a3b938efe95ad8bdb77c5e1650950ce33d3a4da6d6",pulse:"https://cdn.mint.gg/owned-artifacts/5fd14cf8dd82a15b4716da69bd19d70293fa63db75b1f017f960e8b5439fff87",apex:"https://cdn.mint.gg/owned-artifacts/aea794d9f72dc46ad1dbde93db24a3e51704af4e9482fdbe6dbda56c66b9b322",venom:"https://cdn.mint.gg/owned-artifacts/8613efbd52c92ba1b9c577dc3845483bdc53861edad274584ec178b602b27cef",phantom:"https://cdn.mint.gg/owned-artifacts/a48562173ee793d79703636cb0ccc623ae9b75bd3299837797fbad45f7dc6946",titan:"https://cdn.mint.gg/owned-artifacts/acc954efb46bff72fba0f3f1135e5a658b6bce6c5882ff1c2259c78f5ab1bfe4"};
    const loadedCarAssets=new Map();
    const failedCarAssets=new Set();
    function applyRealCarModel(root,style="vortex"){
      if(!gltfLoader)return;
      const url=carAssetUrls[style]||carAssetUrls.vortex;
      const install=source=>{
        if(!root||!root.parent)return;
        const model=source.clone(true);
        model.rotation.y=Math.PI;
        model.updateMatrixWorld(true);
        let bounds=new THREE.Box3().setFromObject(model);
        let size=bounds.getSize(new THREE.Vector3());
        const longest=Math.max(size.x,size.z);
        if(!Number.isFinite(longest)||longest<.05){console.warn("ASPHALT-X invalid car dimensions",style,size);return}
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
        root.clear();
        root.add(model);
        root.userData.wheels=[];
        root.userData.realModel=true;
        root.userData.modelStyle=style;
      };
      if(loadedCarAssets.has(url)){install(loadedCarAssets.get(url));return}
      if(failedCarAssets.has(url))return;
      console.info("[ASPHALT-X] Loading real GLB:",style,url);
      gltfLoader.load(url,gltf=>{
        loadedCarAssets.set(url,gltf.scene);
        console.info("[ASPHALT-X] GLB loaded:",style,"scenes:",gltf.scenes?.length);
        install(gltf.scene);
        if(root.userData.realModel) window.dispatchEvent(new CustomEvent("asphalt-car-model",{detail:{status:"loaded",style}}));
        else console.error("[ASPHALT-X] GLB loaded but install did not attach:",style);
      },event=>{
        if(event.total) console.info("[ASPHALT-X] GLB progress:",style,Math.round(event.loaded/event.total*100)+"%");
      },error=>{
        failedCarAssets.add(url);
        console.error("[ASPHALT-X] GLB LOAD FAILED:",style,url,error);
        window.dispatchEvent(new CustomEvent("asphalt-car-model",{detail:{status:"error",style,message:String(error)}}));
      });
    }
    let selectedCar=carProfiles.apex;
    const tuning={engine:0,tyres:0,aero:0,paint:"stock",kit:"factory",rims:"silver",neon:"off",spoiler:"standard",ride:"normal"};
    const paintColors={red:0xf12643,blue:0x168eea,green:0x17a96d,purple:0x8b55db,gold:0xd9a441,white:0xe8edf4,black:0x171b24};
    function tunedStats(){return {topSpeed:selectedCar.topSpeed+tuning.engine*12+tuning.aero*2,accel:selectedCar.accel+tuning.engine*13,handling:selectedCar.handling*(1+tuning.tyres*.075+tuning.aero*.045),drift:selectedCar.drift*(1+tuning.tyres*.035)}}
    let player=makeCar(selectedCar.color,'apex');player.scale.set(.84,.84,.84);player.position.set(0,0,4);scene.add(player);applyRealCarModel(player,"apex");
    const previewCanvas=document.getElementById("garage-preview");
    let previewRenderer=null,previewScene=null,previewCamera=null,previewCar=null;
    if(previewCanvas){
      previewScene=new THREE.Scene();previewScene.background=new THREE.Color(0x100b10);
      previewCamera=new THREE.PerspectiveCamera(34,1,.1,100);previewCamera.position.set(6,3.4,7.2);previewCamera.lookAt(0,.55,0);
      previewScene.add(new THREE.HemisphereLight(0xe8efff,0x21121a,2.2));
      const keyLight=new THREE.DirectionalLight(0xffd5c8,3.1);keyLight.position.set(-4,8,6);previewScene.add(keyLight);
      const rimLight=new THREE.DirectionalLight(0xff244d,2.2);rimLight.position.set(5,3,-5);previewScene.add(rimLight);
      const floor=new THREE.Mesh(new THREE.CircleGeometry(5,48),mat(0x25202a,.5,.45));floor.rotation.x=-Math.PI/2;floor.position.y=-.08;previewScene.add(floor);
      try{previewRenderer=new THREE.WebGLRenderer({canvas:previewCanvas,antialias:true,alpha:false,powerPreference:"low-power"});previewRenderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));previewRenderer.outputColorSpace=THREE.SRGBColorSpace;previewRenderer.toneMapping=THREE.ACESFilmicToneMapping;}catch(error){previewRenderer=null}
    }
    function updateGaragePreview(){
      if(!previewScene||!previewRenderer)return;
      if(previewCar)previewScene.remove(previewCar);
      const color=tuning.paint==="stock"?selectedCar.color:paintColors[tuning.paint];
      const style=Object.keys(carProfiles).find(k=>carProfiles[k]===selectedCar)||"vortex";
      previewCar=makeCar(color,style,tuning);previewCar.scale.set(.95*selectedCar.width,.95,.95*selectedCar.length);previewCar.rotation.y=-.38;previewScene.add(previewCar);applyRealCarModel(previewCar,style);
      const name=document.getElementById("showroom-name"),spec=document.getElementById("showroom-spec");
      if(name)name.textContent=selectedCar.name;
      if(spec)spec.textContent=(tuning.kit==="factory"?"FACTORY BODY":tuning.kit.toUpperCase()+" KIT")+" · "+(tuning.neon==="off"?"NO UNDERGLOW":tuning.neon.toUpperCase()+" NEON")+" · "+tuning.rims.toUpperCase()+" RIMS";
    }
    function resizeGaragePreview(){if(!previewRenderer||!previewCanvas||!previewCamera)return;const w=previewCanvas.clientWidth,h=previewCanvas.clientHeight;if(!w||!h)return;previewRenderer.setSize(w,h,false);previewCamera.aspect=w/h;previewCamera.updateProjectionMatrix()}
    if(previewCanvas){new ResizeObserver(resizeGaragePreview).observe(previewCanvas);window.addEventListener("resize",resizeGaragePreview)}
    function refreshTunedCar(){
      const color=tuning.paint==="stock"?selectedCar.color:paintColors[tuning.paint];
      const style=Object.keys(carProfiles).find(k=>carProfiles[k]===selectedCar)||"vortex";
      const replacement=makeCar(color,style,tuning);
      replacement.scale.set(.84*selectedCar.width,.84,.84*selectedCar.length);
      replacement.position.set(player.position.x,0,4);
      scene.remove(player);player=replacement;scene.add(player);applyRealCarModel(player,style);updateGaragePreview();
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
    const remoteCars=new Map();
    window.ASPHALT_X_3D={
      updateRemote(payload){
        if(!payload?.playerId)return;
        let car=remoteCars.get(payload.playerId);
        if(!car){car=makeCar(0x22bfe8);car.scale.setScalar(.88);scene.add(car);applyRealCarModel(car,carAssetUrls[payload.carId]?"pulse":"pulse");remoteCars.set(payload.playerId,car)}
        car.position.x=THREE.MathUtils.clamp(Number(payload.x)||0,-7,7);
        car.position.z=-13;
        car.position.y=0;
      },
      clearRemote(){for(const car of remoteCars.values())scene.remove(car);remoteCars.clear()}
    };
    const rivals=[];
    const rivalColors=[0x22bfe8,0xd8dce5,0xa56be8,0xe6a13a,0x4bd0a0];
    function spawnRival(){const style=["vortex","pulse","apex","venom","phantom","titan"][rivals.length%6];const c=makeCar(rivalColors[Math.floor(Math.random()*rivalColors.length)],style);c.scale.setScalar(.86);c.position.set([-5.7,0,5.7][Math.floor(Math.random()*3)],0,-100-Math.random()*120);c.userData.vx=0;c.userData.vz=0;c.userData.spin=0;c.userData.hitLock=0;scene.add(c);applyRealCarModel(c,style);rivals.push(c)}
    for(let i=0;i<5;i++)spawnRival();
    const skyGlow=new THREE.Mesh(new THREE.SphereGeometry(8,12,8),new THREE.MeshBasicMaterial({color:0xe77c58}));skyGlow.position.set(-32,23,-190);scene.add(skyGlow);
    let active=false,last=performance.now(),speed=0,playerX=0,steer=0,drivingHeading=0,turnCooldown=0,turning=false,drifting=false,driftVelocity=0,driftAngle=0,raceDistance=0,raceLap=1;
    const RACE_LAP_LENGTH=540,RACE_LAPS=3;
    let engineCtx=null,engineOsc=null,engineGain=null,engineOsc2=null,engineGain2=null,engineFilter=null,exhaustNoise=null,exhaustNoiseGain=null,exhaustNoiseFilter=null,squealOsc=null,squealGain=null,driftNoise=null,driftNoiseGain=null,driftNoiseFilter=null,nitroOsc=null,nitroGain=null,nitroFilter=null,nitroNoise=null,nitroNoiseGain=null,nitroNoiseFilter=null,turboOsc=null,turboGain=null,turboFilter=null,blowoffOsc=null,blowoffGain=null,previousNitro=false,previousThrottle=false,lastAudioGear=1;
    let crashFlash=0,crashShake=0,crashSpin=0,playerImpactVX=0,playerImpactYaw=0,playerHitLock=0;
    const sparks=[];
    const driftSmoke=[];
    const skidMarks=[];
    const smokeGeo=new THREE.SphereGeometry(.22,7,6);
    let driftSmokeClock=0,skidClock=0;
    function addDriftSmoke(){
      for(const side of [-1,1]){
        const material=new THREE.MeshBasicMaterial({color:0x9aa5b0,transparent:true,opacity:.34,depthWrite:false});
        const puff=new THREE.Mesh(smokeGeo,material);
        puff.position.set(player.position.x+side*.78,.24,1.12);
        puff.scale.set(.65,.42,.65);scene.add(puff);
        driftSmoke.push({mesh:puff,life:.62,maxLife:.62,vx:side*.35-driftVelocity*.045,vy:.45+Math.random()*.45});
      }
    }
    function addSkidMarks(){
      for(const side of [-1,1]){
        const mark=new THREE.Mesh(new THREE.PlaneGeometry(.19,.9),new THREE.MeshBasicMaterial({color:0x080b10,transparent:true,opacity:.58,depthWrite:false,side:THREE.DoubleSide}));
        mark.rotation.x=-Math.PI/2;mark.position.set(player.position.x+side*.78,.035,1.05);scene.add(mark);
        skidMarks.push({mesh:mark,life:4.5});
      }
    }
    function burstSparks(x,z,side){for(let i=0;i<12;i++){const m=new THREE.Mesh(new THREE.SphereGeometry(.045+Math.random()*.045,5,5),new THREE.MeshBasicMaterial({color:i%3?0xffc45c:0xffffff}));m.position.set(x+(Math.random()-.5)*.8,.65+Math.random()*.8,z);scene.add(m);sparks.push({mesh:m,vx:side*(1+Math.random()*4)+(Math.random()-.5)*2,vy:1+Math.random()*3,vz:(Math.random()-.5)*5,life:.35+Math.random()*.35})}}
    const pressed={};
    function startAudio(){
      if(engineCtx){if(engineCtx.state==="suspended")engineCtx.resume();return}
      const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
      engineCtx=new AC();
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
      const t=engineCtx.currentTime,nitro=!!(pressed.Space||pressed.ShiftLeft),throttle=!!(pressed.ArrowUp||pressed.KeyW);
      const maxSpeed=Math.max(1,tunedStats().topSpeed);
      const gearPosition=Math.max(0,speed/(maxSpeed/6));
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
    function begin(){active=true;startAudio();speed=0;raceDistance=0;raceLap=1;document.getElementById("lap").textContent="1";document.getElementById("finish-layer")?.classList.add("hidden");document.getElementById("pause-layer")?.classList.add("hidden");playerX=0;drivingHeading=0;turnCooldown=0;turning=false;driftVelocity=0;driftAngle=0;driftSmokeClock=0;skidClock=0;driftSmoke.forEach(p=>{scene.remove(p.mesh);p.mesh.material.dispose()});driftSmoke.length=0;skidMarks.forEach(p=>{scene.remove(p.mesh);p.mesh.geometry.dispose();p.mesh.material.dispose()});skidMarks.length=0;playerImpactVX=0;playerImpactYaw=0;playerHitLock=0;sparks.forEach(p=>scene.remove(p.mesh));sparks.length=0;rivals.forEach((r,i)=>{r.position.z=-65-i*30;r.position.x=[-5.7,0,5.7][i%3]});}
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
        speed=Math.max(0,Math.min(tunedStats().topSpeed,speed+(gas?tunedStats().accel:-24)*dt-(brake?150*dt:0)+(nitro?110*dt:0)));
        steer=(pressed.ArrowLeft||pressed.KeyA?-1:0)+(pressed.ArrowRight||pressed.KeyD?1:0);
        drifting=(pressed.KeyX||pressed.KeyC)&&Math.abs(steer)>0&&speed>55;
        playerImpactVX*=Math.exp(-3.4*dt);
        playerImpactYaw*=Math.exp(-4.2*dt);
        // Drift carries lateral momentum until the driver counter-steers.
        if(drifting){
          driftVelocity+=steer*(7.5+speed*.035)*tunedStats().drift*dt;
          driftVelocity=THREE.MathUtils.clamp(driftVelocity,-10,10);
          driftAngle=THREE.MathUtils.damp(driftAngle,steer*(.38+speed*.0008),3.8,dt);
        }else{
          driftVelocity*=Math.exp(-5.2*dt);
          driftAngle=THREE.MathUtils.damp(driftAngle,0,5.5,dt);
          driftVelocity+=steer*3.8*dt;
        }
        if(drifting){
          driftSmokeClock+=dt;skidClock+=dt;
          if(driftSmokeClock>.075){addDriftSmoke();driftSmokeClock=0}
          if(skidClock>.085){addSkidMarks();skidClock=0}
        }else{driftSmokeClock=0;skidClock=0}
        // Steering now changes the car's heading as well as its lane.
        // At a junction, holding left/right commits to a broad 90-degree city turn.
        turnCooldown=Math.max(0,turnCooldown-dt);
        // Safe 90-degree turns at marked downtown intersections.
        // The perpendicular avenue has its own road surface and matching city blocks.
        const junctionNear=intersectionGroup.children.some(o=>o.userData.junction&&Math.abs(o.position.z-player.position.z)<11&&Math.abs(o.position.x)<16);
        turning=junctionNear&&Math.abs(steer)>.55&&speed>22&&turnCooldown<=0&&Math.abs(Math.sin(drivingHeading))<.35;
        if(turning){
          drivingHeading=steer>0?Math.PI/2:-Math.PI/2;
          turnCooldown=3.2;
          playerX=0;player.position.x=0;
          driftVelocity=0;driftAngle=0;
        }
        const targetHeading=Math.round(drivingHeading/(Math.PI/2))*(Math.PI/2);
        drivingHeading=THREE.MathUtils.damp(drivingHeading,targetHeading,turning?7:5.5,dt);
        const steeringNudge=steer*(drifting?2.2:7.2)*tunedStats().handling*dt;
        playerX=THREE.MathUtils.clamp(playerX+steeringNudge+driftVelocity*dt+playerImpactVX*dt,-9.1,9.1);
        player.position.x=THREE.MathUtils.clamp(THREE.MathUtils.damp(player.position.x,playerX,drifting?7:12,dt),-9.1,9.1);
        // Solid boulevard edge barriers: stop the car instead of letting it pass through roadside blocks.
        const roadLimit=10.65;
        if(Math.abs(player.position.x)>roadLimit){
          const wallSide=Math.sign(player.position.x);
          player.position.x=wallSide*roadLimit;playerX=player.position.x;driftVelocity=0;
          if(speed>8&&playerHitLock<now){speed*=.38;playerImpactVX=-wallSide*Math.min(7,speed*.08);playerHitLock=now+650;crashFlash=.7;crashShake=.8;crashSpin=wallSide*.45;burstSparks(player.position.x,player.position.z,wallSide)}
        }
        // Point the nose into the corner while the rear swings outward.
        player.rotation.z=THREE.MathUtils.damp(player.rotation.z,-steer*(drifting?.3:.075),drifting?4.5:7,dt);
        player.rotation.y=THREE.MathUtils.damp(player.rotation.y,-drivingHeading-driftAngle-steer*(drifting?.08:.035)+playerImpactYaw,drifting?4.2:6,dt);
        const wheelSpin=speed*dt*.075;
        player.userData.wheels?.forEach(w=>w.rotation.x+=wheelSpin);
        player.userData.steeringWheels?.forEach(w=>w.rotation.y=THREE.MathUtils.damp(w.rotation.y,-steer*.48,10,dt));
        rivals.forEach(r=>r.userData.wheels?.forEach(w=>w.rotation.x+=wheelSpin*.8));
        player.position.y=.018+Math.sin(now*.018)*Math.min(.018,speed*.00007);
        const worldStep=speed*dt*.72,worldX=-Math.sin(drivingHeading)*worldStep,worldZ=Math.cos(drivingHeading)*worldStep;
        raceDistance+=worldStep;
        const nextLap=Math.min(RACE_LAPS,Math.floor(raceDistance/RACE_LAP_LENGTH)+1);
        if(nextLap!==raceLap){raceLap=nextLap;document.getElementById("lap").textContent=String(raceLap)}
        if(raceDistance>=RACE_LAP_LENGTH*RACE_LAPS){
          active=false;speed=0;
          const finish=document.getElementById("finish-layer");
          const title=document.getElementById("finish-title");
          const copy=document.getElementById("finish-copy");
          if(title)title.textContent="RACE COMPLETE!";
          if(copy)copy.textContent="Three laps finished. Ready for another run?";
          finish?.classList.remove("hidden");
        }
        // Keep every avenue and district visible together as one connected city grid.
        scenery.visible=true;crossScenery.visible=true;eastGridScenery.visible=false;
        crossRoads.visible=true;eastJunctions.visible=false;intersectionGroup.visible=true;dashGroup.visible=true;
        dashGroup.children.forEach(d=>{d.position.x+=worldX;d.position.z+=worldZ;if(d.position.z>12)d.position.z-=480;if(d.position.x>240)d.position.x=-240;if(d.position.x< -240)d.position.x=240});
        scenery.children.forEach(o=>{o.position.x+=worldX;o.position.z+=worldZ;if(o.position.z>24)o.position.z-=576;if(o.position.x>260)o.position.x=-260;if(o.position.x< -260)o.position.x=260});
        crossScenery.children.forEach(o=>{o.position.x+=worldX;o.position.z+=worldZ;if(o.position.x>24)o.position.x-=576;if(o.position.x< -24)o.position.x+=576;if(o.position.z>260)o.position.z=-260;if(o.position.z< -260)o.position.z=260});
        eastGridScenery.children.forEach(o=>{o.position.x+=worldX;o.position.z+=worldZ;if(o.position.x>24)o.position.x-=576;if(o.position.x< -24)o.position.x+=576;if(o.position.z>420)o.position.z=-420;if(o.position.z< -420)o.position.z=420});
        crossRoads.children.forEach(o=>{o.position.x+=worldX;o.position.z+=worldZ;if(o.position.x>840)o.position.x-=1680;if(o.position.x< -840)o.position.x+=1680;if(o.position.z>480)o.position.z-=960;if(o.position.z< -480)o.position.z+=960});
        eastJunctions.children.forEach(o=>{o.position.x+=worldX;o.position.z+=worldZ;if(o.position.x>650)o.position.x-=1300;if(o.position.x< -650)o.position.x+=1300;if(o.position.z>480)o.position.z-=960;if(o.position.z< -480)o.position.z+=960});
        intersectionGroup.children.forEach(o=>{o.position.x+=worldX;o.position.z+=worldZ;if(o.position.z>24)o.position.z-=540;if(o.position.x>260)o.position.x=-260;if(o.position.x< -260)o.position.x=260});
        skyline.position.x+=worldX*.22;skyline.position.z+=worldZ*.22;if(skyline.position.z>80)skyline.position.z=-80;
        // Traffic movement and physical arcade collisions.
        rivals.forEach((r,i)=>{
          const u=r.userData;
          r.position.z+=speed*dt*.55+dt*(9+i%3*3)+(u.vz||0)*dt;
          r.position.x=THREE.MathUtils.clamp(r.position.x+(Math.sin(now*.0005+i)*.25+(u.vx||0))*dt,-8.8,8.8);
          u.vx=(u.vx||0)*Math.exp(-2.8*dt);
          u.vz=(u.vz||0)*Math.exp(-1.9*dt);
          u.spin=(u.spin||0)*Math.exp(-3.2*dt);
          r.rotation.y=u.spin;
          r.rotation.z=-u.spin*.35;
          if(r.position.z>18){
            r.position.z=-120-Math.random()*100;
            r.position.x=[-5.2,0,5.2][Math.floor(Math.random()*3)];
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
        for(let i=driftSmoke.length-1;i>=0;i--){
          const p=driftSmoke[i];p.life-=dt;p.mesh.position.x+=p.vx*dt;p.mesh.position.y+=p.vy*dt;p.mesh.position.z+=speed*dt*.42;p.mesh.scale.multiplyScalar(1+dt*1.7);p.mesh.material.opacity=.34*Math.max(0,p.life/p.maxLife);
          if(p.life<=0){scene.remove(p.mesh);p.mesh.material.dispose();driftSmoke.splice(i,1)}
        }
        for(let i=skidMarks.length-1;i>=0;i--){
          const p=skidMarks[i];p.life-=dt;p.mesh.position.z+=speed*dt*.72;p.mesh.material.opacity=.58*Math.min(1,p.life/1.5);
          if(p.life<=0||p.mesh.position.z>15){scene.remove(p.mesh);p.mesh.geometry.dispose();p.mesh.material.dispose();skidMarks.splice(i,1)}
        }
        if(crashShake>0){
          crashShake=Math.max(0,crashShake-dt*1.8);
          camera.position.x+=Math.sin(now*.09)*crashShake*.5;
          camera.position.y+=Math.cos(now*.11)*crashShake*.22;
          player.rotation.z=THREE.MathUtils.damp(player.rotation.z,crashSpin,8,dt);
          crashSpin=THREE.MathUtils.damp(crashSpin,0,4,dt);
        }
        if(crashFlash>0){crashFlash=Math.max(0,crashFlash-dt);redLight.intensity=38+crashFlash*22;}

        const cameraBehind=8.8,cameraAhead=6.2;
        camera.position.x=THREE.MathUtils.damp(camera.position.x,player.position.x*.14-Math.sin(drivingHeading)*cameraBehind,3.8,dt);
        camera.position.z=THREE.MathUtils.damp(camera.position.z,4+Math.cos(drivingHeading)*cameraBehind,3.8,dt);
        camera.position.y=THREE.MathUtils.damp(camera.position.y,5.15+(drifting?.28:0),3.4,dt);
        camera.lookAt(player.position.x*.16+Math.sin(drivingHeading)*cameraAhead,1.0,4-Math.cos(drivingHeading)*cameraAhead);
        redLight.intensity=nitro?30:18;camera.fov=THREE.MathUtils.damp(camera.fov,nitro?78:70,3,dt);camera.updateProjectionMatrix();
        
        audioUpdate();
        window.asphaltXMultiplayer?.sendState({x:playerX,speed,steer,drifting});
      }else{
        player.rotation.y=Math.sin(now*.00055)*.025;
        camera.lookAt(0,1,-7.5);
        audioUpdate();
      }
      renderer.render(scene,camera);
      if(previewRenderer&&previewScene&&previewCamera){if(previewCar&&active===false)previewCar.rotation.y+=dt*.12;previewRenderer.render(previewScene,previewCamera)}
    }
    requestAnimationFrame(animate);
    stage.classList.add("has-3d");
    stage.dataset.graphics="3d";
  }catch(err){window.__ASPHALT_X_3D_ERROR=String(err?.stack||err);console.error("ASPHALT-X 3D initialization failed:",err);fallback.style.display="block";document.getElementById("game3d")?.remove();let panel=document.getElementById("asphalt-graphics-error");if(!panel){panel=document.createElement("div");panel.id="asphalt-graphics-error";panel.style.cssText="margin:10px;padding:10px;border:1px solid #ef1d3b;border-radius:8px;background:#160a0e;color:#ffdce2;font:12px monospace;white-space:pre-wrap;overflow-wrap:anywhere";stage.appendChild(panel)}panel.textContent="3D CITY FAILED TO START: "+String(err?.message||err);panel.style.cssText+=";position:relative;z-index:9999;display:block;max-height:180px;overflow:auto";stage.parentElement.insertBefore(panel,stage);window.dispatchEvent(new CustomEvent("asphalt-graphics-error",{detail:{message:String(err?.message||err),stack:String(err?.stack||"")}}))}
})();