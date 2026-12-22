(() => {
  "use strict";
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d", { alpha: false });
  const $ = id => document.getElementById(id);
  const ui = {speed:$("speed"),gear:$("gear"),nitro:$("nitro-fill"),nitroPct:$("nitro-pct"),message:$("message"),pause:$("pause-layer"),finish:$("finish-layer"),position:$("position"),lap:$("lap")};
  let enabled=false;
  window.ASPHALT_X_FALLBACK={enable(){
    if(enabled)return;enabled=true;
    const stage=document.querySelector(".stage");
    stage.classList.remove("has-3d");stage.dataset.graphics="2d";delete stage.dataset.event;
    $("race-navigation").hidden=true;$("race-countdown").hidden=true;$("event-label").textContent="CITY DRIVE";$("position-unit").textContent="M";$("lap-label").textContent="STAGE";$("lap-total").textContent="3";
    document.getElementById("game3d")?.remove();canvas.style.display="block";
    ui.message.classList.remove("hidden");ui.pause.classList.add("hidden");ui.finish.classList.add("hidden");
    $("pause-btn").hidden=true;$("start-btn").disabled=false;resize();draw();
  },diagnostics(){return {enabled,state,speed,nitro,distance,lap};}};
  let W=960,H=540,dpr=1,last=0,raf=0;
  const keys = Object.create(null);
  let state="menu",playerX=0,speed=0,nitro=100,distance=0,lap=1,roadCurve=0,shake=0,traffic=[],particles=[],score=0,spawn=0,driftAngle=0,driftPoints=0,skidMarks=[];
  let maxSpeed=285; const totalRace=9200;
  const cars={crimson:{color:"#e72f40",top:285,accel:105},electric:{color:"#22bfe8",top:270,accel:132},gold:{color:"#e6a13a",top:315,accel:92}};
  const tracks={sunset:{sky1:"#182c49",sky2:"#e47a55",mountain:"#253044",ridge:"#344052",ground:"#17221f",road:"#343b46",edge:"#f0444f"},night:{sky1:"#050817",sky2:"#30245f",mountain:"#11172d",ridge:"#202746",ground:"#080d1b",road:"#242a39",edge:"#31c9ed"},desert:{sky1:"#4d7892",sky2:"#f0a34e",mountain:"#76533b",ridge:"#a66c43",ground:"#68452d",road:"#514a43",edge:"#f2c35b"}};
  let selectedCar=cars.crimson,selectedTrack=tracks.sunset;
  function resize(){const r=canvas.getBoundingClientRect();dpr=Math.min(devicePixelRatio||1,1.5);W=Math.max(320,r.width);H=Math.max(360,r.height);canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);ctx.setTransform(dpr,0,0,dpr,0,0)}
  addEventListener("resize",resize); resize();
  function reset(){if(!enabled)return;for(const k in keys)keys[k]=false;selectedCar=cars[$("car-select").value]||cars.crimson;selectedTrack=tracks[$("track-select").value]||tracks.sunset;maxSpeed=selectedCar.top;playerX=0;speed=0;nitro=100;distance=0;lap=1;roadCurve=0;shake=0;traffic=[];particles=[];score=0;spawn=0;driftAngle=0;driftPoints=0;skidMarks=[];ui.finish.classList.add("hidden");ui.message.classList.add("hidden");ui.pause.classList.add("hidden");$("pause-btn").hidden=false;state="race";last=performance.now();cancelAnimationFrame(raf);raf=requestAnimationFrame(loop)}
  function polygon(points,fill){ctx.fillStyle=fill;ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();ctx.fill()}
  function roadAt(t){const y=H*.28+t*H*.82;const curve=Math.sin(distance*.00023+t*2.5)*.16+Math.sin(distance*.00009+t*5)*.06;const center=W/2+curve*W*.7+roadCurve*t;const half=(W*.045+t*W*.42);return {y,center,half,t}}
  function drawBackground(){const sky=ctx.createLinearGradient(0,0,0,H*.55);sky.addColorStop(0,selectedTrack.sky1);sky.addColorStop(1,selectedTrack.sky2);ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
    polygon([[0,H*.43],[W*.18,H*.18],[W*.34,H*.43],[W*.52,H*.2],[W*.72,H*.43],[W*.88,H*.22],[W,H*.43],[W,H*.62],[0,H*.62]],selectedTrack.mountain);
    polygon([[0,H*.49],[W*.15,H*.31],[W*.28,H*.49],[W*.45,H*.3],[W*.62,H*.49],[W*.82,H*.32],[W,H*.5],[W,H*.64],[0,H*.64]],selectedTrack.ridge);
    ctx.fillStyle=selectedTrack.ground;ctx.fillRect(0,H*.53,W,H*.47);
    for(let i=0;i<22;i++){const x=(i*173+Math.sin(i*9)*22)%W,y=H*.39+(i%5)*H*.027;ctx.fillStyle=i%3?"#1b2630":"#34404a";ctx.fillRect(x,y,5+(i%4)*3,H*.15)}
  }
  function drawRoad(){const segments=90;for(let i=0;i<segments;i++){const t1=i/segments,t2=(i+1)/segments,a=roadAt(t1),b=roadAt(t2);const stripe=(Math.floor((distance/70)+i/3)%2)===0;
      polygon([[a.center-a.half*1.17,a.y],[a.center+a.half*1.17,a.y],[b.center+b.half*1.17,b.y],[b.center-b.half*1.17,b.y]],stripe?"#d9d5c9":"#b8b4aa");
      polygon([[a.center-a.half,a.y],[a.center+a.half,a.y],[b.center+b.half,b.y],[b.center-b.half,b.y]],stripe?selectedTrack.road:"#303741");
      const laneA=a.half/3,laneB=b.half/3;
      for(let l=1;l<3;l++){if((Math.floor(distance/100+i/5)%2)===0)polygon([[a.center-a.half+laneA*l-1,a.y],[a.center-a.half+laneA*l+1,a.y],[b.center-b.half+laneB*l+2,b.y],[b.center-b.half+laneB*l-2,b.y]],"#d9e0e8")}
      if(stripe){polygon([[a.center-a.half*1.07,a.y],[a.center-a.half,a.y],[b.center-b.half,b.y],[b.center-b.half*1.07,b.y]],selectedTrack.edge);polygon([[a.center+a.half,a.y],[a.center+a.half*1.07,a.y],[b.center+b.half*1.07,b.y],[b.center+b.half,b.y ]],selectedTrack.edge)}
    }}
  function car(x,y,w,h,color,player=false){
    ctx.save();
    ctx.translate(x,y);
    if(player&&shake)ctx.rotate((Math.random()-.5)*shake*.008);
    if(player)ctx.rotate(driftAngle*.16);
    const glow=player?"rgba(255,35,65,.65)":"rgba(0,0,0,.45)";
    ctx.shadowColor=glow;ctx.shadowBlur=player?22:9;
    // Ground shadow and underglow
    ctx.fillStyle=player?"rgba(239,20,52,.2)":"rgba(0,0,0,.28)";
    ctx.beginPath();ctx.ellipse(0,h*.13,w*.62,h*.53,0,0,Math.PI*2);ctx.fill();
    // Four performance tyres
    ctx.shadowBlur=0;
    const tyreW=w*.17,tyreH=h*.29;
    for(const side of [-1,1]){
      for(const yy of [-.27,.27]){
        const tx=side*w*.39,ty=yy*h;
        ctx.fillStyle="#050608";
        ctx.beginPath();ctx.roundRect(tx-tyreW/2,ty-tyreH/2,tyreW,tyreH,tyreW*.28);ctx.fill();
        ctx.strokeStyle="#52565e";ctx.lineWidth=Math.max(1,w*.025);ctx.stroke();
        ctx.fillStyle="#20242b";
        ctx.beginPath();ctx.roundRect(tx-tyreW*.27,ty-tyreH*.39,tyreW*.54,tyreH*.78,tyreW*.16);ctx.fill();
      }
    }
    // Sculpted body shell
    const body=ctx.createLinearGradient(-w*.5,-h*.45,w*.5,h*.5);
    body.addColorStop(0,player?"#ff7b83":"#d7dce4");
    body.addColorStop(.18,color);body.addColorStop(.52,player?"#a9162b":"#29313b");body.addColorStop(.82,color);body.addColorStop(1,"#080a0e");
    ctx.shadowColor=glow;ctx.shadowBlur=player?16:5;
    ctx.beginPath();
    ctx.moveTo(-w*.31,h*.48);
    ctx.quadraticCurveTo(-w*.49,h*.38,-w*.47,h*.18);
    ctx.lineTo(-w*.43,-h*.22);
    ctx.quadraticCurveTo(-w*.39,-h*.39,-w*.24,-h*.46);
    ctx.lineTo(-w*.15,-h*.5);ctx.lineTo(w*.15,-h*.5);
    ctx.lineTo(w*.24,-h*.46);
    ctx.quadraticCurveTo(w*.39,-h*.39,w*.43,-h*.22);
    ctx.lineTo(w*.47,h*.18);
    ctx.quadraticCurveTo(w*.49,h*.38,w*.31,h*.48);
    ctx.closePath();ctx.fillStyle=body;ctx.fill();
    ctx.strokeStyle=player?"#ff9299":"#aab2bd";ctx.lineWidth=Math.max(1,w*.035);ctx.stroke();
    ctx.shadowBlur=0;
    // Rear wing / spoiler
    if(player){
      ctx.fillStyle="#080a0e";ctx.fillRect(-w*.43,-h*.34,w*.86,h*.055);
      ctx.fillStyle="#777d86";ctx.fillRect(-w*.4,-h*.36,w*.8,h*.025);
      ctx.fillRect(-w*.31,-h*.39,w*.045,h*.08);ctx.fillRect(w*.265,-h*.39,w*.045,h*.08);
    }
    // Panoramic front windscreen
    const glass=ctx.createLinearGradient(0,-h*.45,0,h*.03);
    glass.addColorStop(0,"#a8c2d2");glass.addColorStop(.18,"#314b5d");glass.addColorStop(1,"#0a121d");
    ctx.beginPath();ctx.moveTo(-w*.29,-h*.28);ctx.quadraticCurveTo(-w*.25,-h*.43,-w*.13,-h*.43);
    ctx.lineTo(w*.13,-h*.43);ctx.quadraticCurveTo(w*.25,-h*.43,w*.29,-h*.28);
    ctx.lineTo(w*.24,-h*.06);ctx.lineTo(-w*.24,-h*.06);ctx.closePath();ctx.fillStyle=glass;ctx.fill();
    ctx.strokeStyle="#9aa9b4";ctx.lineWidth=Math.max(.8,w*.018);ctx.stroke();
    // Rear glass and roof
    ctx.beginPath();ctx.moveTo(-w*.23,h*.12);ctx.lineTo(w*.23,h*.12);ctx.lineTo(w*.19,h*.29);ctx.lineTo(-w*.19,h*.29);ctx.closePath();
    ctx.fillStyle="#111b27";ctx.fill();ctx.strokeStyle="#53616e";ctx.stroke();
    // Central racing stripe and body highlights
    if(player){ctx.fillStyle="rgba(245,245,245,.82)";ctx.fillRect(-w*.035,-h*.43,w*.07,h*.79);ctx.fillStyle="#151820";ctx.fillRect(-w*.012,-h*.4,w*.024,h*.72)}
    ctx.strokeStyle="rgba(255,255,255,.42)";ctx.lineWidth=Math.max(.7,w*.014);
    ctx.beginPath();ctx.moveTo(-w*.34,-h*.2);ctx.lineTo(-w*.29,h*.23);ctx.moveTo(w*.34,-h*.2);ctx.lineTo(w*.29,h*.23);ctx.stroke();
    // Front LED headlights and rear brake lights
    ctx.shadowColor=player?"#eafaff":"#fff";ctx.shadowBlur=player?10:4;ctx.fillStyle="#eaf7ff";
    ctx.beginPath();ctx.moveTo(-w*.34,-h*.31);ctx.lineTo(-w*.19,-h*.35);ctx.lineTo(-w*.25,-h*.27);ctx.closePath();ctx.fill();
    ctx.beginPath();ctx.moveTo(w*.34,-h*.31);ctx.lineTo(w*.19,-h*.35);ctx.lineTo(w*.25,-h*.27);ctx.closePath();ctx.fill();
    ctx.shadowColor="#ff1838";ctx.shadowBlur=player?15:6;ctx.fillStyle="#ff233e";
    ctx.fillRect(-w*.34,h*.34,w*.2,h*.045);ctx.fillRect(w*.14,h*.34,w*.2,h*.045);
    // Front splitter and air intake
    ctx.shadowBlur=0;ctx.fillStyle="#080a0d";ctx.fillRect(-w*.31,-h*.02,w*.62,h*.045);
    ctx.fillStyle="#7a8791";ctx.fillRect(-w*.12,-h*.015,w*.24,h*.018);
    // Nitro exhaust glow
    if(player&&keys.Space&&nitro>0){
      const flame=ctx.createLinearGradient(0,h*.4,0,h*.8);flame.addColorStop(0,"rgba(60,220,255,.8)");flame.addColorStop(1,"rgba(20,80,255,0)");
      ctx.fillStyle=flame;ctx.beginPath();ctx.moveTo(-w*.14,h*.43);ctx.lineTo(w*.14,h*.43);ctx.lineTo(w*.08,h*.85);ctx.lineTo(-w*.08,h*.85);ctx.closePath();ctx.fill();
    }
    ctx.restore();
  }
  function drawTraffic(){traffic.forEach(t=>{const p=1-t.z,road=roadAt(p),x=road.center+t.lane*road.half*.72,w=10+p*31,h=18+p*56;car(x,road.y-h*.5,w,h,t.color,false)})}
  function drawSkidMarks(){skidMarks=skidMarks.filter(m=>m.life>0);skidMarks.forEach(m=>{ctx.globalAlpha=Math.min(.42,m.life*.45);ctx.fillStyle="#08090c";ctx.fillRect(m.x,m.y,m.w,m.h);m.life-=.012});ctx.globalAlpha=1}
  function drawPlayer(){const y=H*.83,w=Math.max(34,W*.055),h=w*1.62;const x=W/2+playerX*W*.34;
    if(Math.abs(driftAngle)>.08&&speed>75){for(const side of [-1,1])skidMarks.push({x:x+side*w*.31,y:y+h*.25,w:Math.max(2,w*.07),h:h*.28,life:1});if(skidMarks.length>90)skidMarks.splice(0,2)}
    if(keys.Space&&nitro>0&&state==="race"){for(let i=0;i<3;i++)particles.push({x:x+(Math.random()-.5)*w*.5,y:y+h*.35,v:2+Math.random()*5,a:1})}
    particles=particles.filter(p=>p.a>.04);particles.forEach(p=>{p.y+=p.v;p.a*=.88;ctx.fillStyle="rgba(70,220,255,"+p.a+")";ctx.fillRect(p.x,p.y,3,8)});
    car(x,y,w,h,selectedCar.color,true);
    if(Math.abs(driftAngle)>.12&&state==="race"){ctx.save();ctx.textAlign="center";ctx.font="900 13px Inter";ctx.fillStyle="#ff596b";ctx.shadowColor="#ff173d";ctx.shadowBlur=12;ctx.fillText("DRIFT  +"+Math.floor(driftPoints),x,y-h*.72);ctx.restore()}
  }
  function draw(){drawBackground();drawRoad();drawSkidMarks();drawTraffic();drawPlayer();if(state==="race"&&speed>170){ctx.strokeStyle="rgba(220,240,255,.22)";ctx.lineWidth=1;for(let i=0;i<9;i++){const x=(i*137+distance*2)%W;ctx.beginPath();ctx.moveTo(x,H*.6);ctx.lineTo(x+(x-W/2)*.12,H*.9);ctx.stroke()}}}
  function spawnTraffic(){const lanes=[-.72,0,.72],lane=lanes[Math.floor(Math.random()*3)];traffic.push({z:0,lane,targetLane:lane,color:["#e6a13a","#397ec0","#b8bdc6","#8a63bd"][Math.floor(Math.random()*4)],passed:false,think:.8+Math.random()*1.8,pace:.82+Math.random()*.42})}
  function update(dt){const accelerating=keys.ArrowUp||keys.KeyW,braking=keys.ArrowDown||keys.KeyS,boost=(keys.Space||keys.ShiftLeft)&&nitro>0;
    if(accelerating)speed+=selectedCar.accel*dt;else speed-=28*dt;if(braking)speed-=155*dt;
    if(boost&&speed>60){speed+=190*dt;nitro=Math.max(0,nitro-34*dt)}else nitro=Math.min(100,nitro+8*dt);
    speed=Math.max(0,Math.min(maxSpeed,speed));
    const steer=(keys.ArrowLeft||keys.KeyA?-1:0)+(keys.ArrowRight||keys.KeyD?1:0);
    const drifting=(keys.KeyX||keys.KeyC)&&Math.abs(steer)>0&&speed>75;
    playerX+=steer*dt*(.8+speed/190)*(drifting?1.48:1);
    playerX*=Math.pow(drifting ? .996 : .985,dt*60);if(Math.abs(playerX)>1.02){playerX=Math.sign(playerX)*1.02;if(speed>10){speed*=.55;shake=10;}}
    driftAngle+=(drifting?steer*.9-driftAngle:-driftAngle)*Math.min(1,dt*(drifting?5:3.8));
    if(drifting){const earned=Math.round(speed*dt*.22);driftPoints+=earned;score+=earned;nitro=Math.min(100,nitro+dt*4)}else driftPoints=Math.max(0,driftPoints-dt*8);
    distance+=speed*dt*.8;score+=Math.round(speed*dt*.08);spawn-=dt;if(spawn<=0){spawnTraffic();spawn=Math.max(.65,1.7-speed/330)}
    traffic.forEach(t=>{t.think-=dt;if(t.think<=0){t.targetLane=[-.72,0,.72][Math.floor(Math.random()*3)];t.think=1+Math.random()*2}t.lane+=(t.targetLane-t.lane)*Math.min(1,dt*.7);t.z+=dt*(.13+speed/850)*t.pace;if(!t.passed&&t.z>.84){t.passed=true;if(Math.abs(t.lane-playerX)<.35){speed*=.58;shake=10;score=Math.max(0,score-100)}else score+=250}});
    traffic=traffic.filter(t=>t.z<1.12);shake=Math.max(0,shake-dt*20);
    lap=Math.min(3,Math.floor(distance/(totalRace/3))+1);ui.lap.textContent=lap;ui.position.textContent=String(Math.round(distance));ui.speed.textContent=String(Math.round(speed)).padStart(3,"0");ui.gear.textContent=String(Math.max(1,Math.min(6,Math.ceil(speed/48))));ui.nitro.style.width=nitro+"%";$("nitro-pct").textContent=Math.round(nitro)+"%";
    if(distance>=totalRace)finish();

  }
  function finish(){state="finish";$("pause-btn").hidden=true;ui.finish.classList.remove("hidden");$("finish-title").textContent="FINISH!";$("finish-copy").textContent="Race score: "+score.toLocaleString()+" points. Ready for another run?"}
  function loop(now){if(state!=="race")return;const dt=Math.min(.035,(now-last)/1000||0);last=now;update(dt);draw();raf=requestAnimationFrame(loop)}
  function pause(){if(!enabled)return;if(state==="race"){state="paused";ui.pause.classList.remove("hidden");cancelAnimationFrame(raf)}else if(state==="paused"){state="race";ui.pause.classList.add("hidden");last=performance.now();raf=requestAnimationFrame(loop)}}
  $("pause-btn")?.addEventListener("click",pause);
  $("start-btn").addEventListener("click",reset);$("restart-btn").addEventListener("click",reset);$("resume-btn").addEventListener("click",pause);
  addEventListener("keydown",e=>{if(!enabled)return;keys[e.code]=true;if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space"].includes(e.code))e.preventDefault();if(e.code==="KeyP"&&!e.repeat)pause();if(e.code==="Enter"&&state==="menu")reset()});
  addEventListener("keyup",e=>keys[e.code]=false);addEventListener("blur",()=>{for(const k in keys)keys[k]=false});
  function bindHold(id,code){const el=$(id);const on=e=>{if(!enabled)return;e.preventDefault();el.setPointerCapture?.(e.pointerId);keys[code]=true};const off=e=>{if(!enabled)return;keys[code]=false};el.addEventListener("pointerdown",on);["pointerup","pointercancel","lostpointercapture"].forEach(n=>el.addEventListener(n,off))}
  bindHold("drift-btn","KeyX");bindHold("left-btn","ArrowLeft");bindHold("right-btn","ArrowRight");bindHold("nitro-btn","Space");bindHold("gas-btn","ArrowUp");bindHold("brake-btn","ArrowDown");
  draw();
})();