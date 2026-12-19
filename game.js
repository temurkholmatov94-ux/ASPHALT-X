(() => {
  "use strict";
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d", { alpha: false });
  const $ = id => document.getElementById(id);
  const ui = {speed:$("speed"),gear:$("gear"),nitro:$("nitro-fill"),nitroPct:$("nitro-pct"),message:$("message"),pause:$("pause-layer"),finish:$("finish-layer"),position:$("position"),lap:$("lap")};
  let W=960,H=540,dpr=1,last=0,raf=0;
  const keys = Object.create(null);
  let state="menu",playerX=0,speed=0,nitro=100,distance=0,lap=1,roadCurve=0,shake=0,traffic=[],particles=[],score=0,spawn=0;
  let maxSpeed=285; const totalRace=9200;\n  const cars={crimson:{color:"#e72f40",top:285,accel:105},electric:{color:"#22bfe8",top:270,accel:132},gold:{color:"#e6a13a",top:315,accel:92}};\n  const tracks={sunset:{sky1:"#182c49",sky2:"#e47a55",mountain:"#253044",ridge:"#344052",ground:"#17221f",road:"#343b46",edge:"#f0444f"},night:{sky1:"#050817",sky2:"#30245f",mountain:"#11172d",ridge:"#202746",ground:"#080d1b",road:"#242a39",edge:"#31c9ed"},desert:{sky1:"#4d7892",sky2:"#f0a34e",mountain:"#76533b",ridge:"#a66c43",ground:"#68452d",road:"#514a43",edge:"#f2c35b"}};\n  let selectedCar=cars.crimson,selectedTrack=tracks.sunset;
  function resize(){const r=canvas.getBoundingClientRect();dpr=Math.min(devicePixelRatio||1,1.5);W=Math.max(320,r.width);H=Math.max(360,r.height);canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);ctx.setTransform(dpr,0,0,dpr,0,0)}
  addEventListener("resize",resize); resize();
  function reset(){selectedCar=cars[$("car-select").value]||cars.crimson;selectedTrack=tracks[$("track-select").value]||tracks.sunset;maxSpeed=selectedCar.top;playerX=0;speed=0;nitro=100;distance=0;lap=1;roadCurve=0;shake=0;traffic=[];particles=[];score=0;spawn=0;ui.finish.classList.add("hidden");ui.message.classList.add("hidden");ui.pause.classList.add("hidden");state="race";last=performance.now();cancelAnimationFrame(raf);raf=requestAnimationFrame(loop)}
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
  function car(x,y,w,h,color,player=false){ctx.save();ctx.translate(x,y);if(player&&shake)ctx.rotate((Math.random()-.5)*shake*.008);ctx.shadowColor=player?"#ff3948":"#000";ctx.shadowBlur=player?18:7;
    polygon([[-w*.48,h*.22],[-w*.42,-h*.36],[-w*.27,-h*.5],[w*.27,-h*.5],[w*.42,-h*.36],[w*.48,h*.22],[w*.38,h*.48],[-w*.38,h*.48]],color);
    ctx.shadowBlur=0;polygon([[-w*.28,-h*.25],[-w*.2,-h*.43],[w*.2,-h*.43],[w*.28,-h*.25]],"#152a3b");
    polygon([[-w*.25,-h*.2],[w*.25,-h*.2],[w*.3,h*.08],[-w*.3,h*.08]],"#273e51");
    ctx.fillStyle="#ffdfaa";ctx.fillRect(-w*.34,h*.28,w*.18,h*.055);ctx.fillRect(w*.16,h*.28,w*.18,h*.055);
    ctx.fillStyle="#10151d";ctx.fillRect(-w*.49,-h*.12,w*.12,h*.32);ctx.fillRect(w*.37,-h*.12,w*.12,h*.32);
    if(player){ctx.fillStyle="#fff";ctx.fillRect(-w*.035,-h*.37,w*.07,h*.72);ctx.fillStyle="#ff3443";ctx.fillRect(-w*.42,h*.12,w*.84,h*.06)}
    ctx.restore()}
  function drawTraffic(){traffic.forEach(t=>{const p=1-t.z,road=roadAt(p),x=road.center+t.lane*road.half*.72,w=10+p*31,h=18+p*56;car(x,road.y-h*.5,w,h,t.color,false)})}
  function drawPlayer(){const y=H*.83,w=Math.max(34,W*.055),h=w*1.62;const x=W/2+playerX*W*.34; if(keys.Space&&nitro>0&&state==="race"){for(let i=0;i<3;i++)particles.push({x:x+(Math.random()-.5)*w*.5,y:y+h*.35,v:2+Math.random()*5,a:1})}
    particles=particles.filter(p=>p.a>.04);particles.forEach(p=>{p.y+=p.v;p.a*=.88;ctx.fillStyle="rgba(70,220,255,"+p.a+")";ctx.fillRect(p.x,p.y,3,8)});
    car(x,y,w,h,selectedCar.color,true)}
  function draw(){drawBackground();drawRoad();drawTraffic();drawPlayer();if(state==="race"&&speed>170){ctx.strokeStyle="rgba(220,240,255,.22)";ctx.lineWidth=1;for(let i=0;i<9;i++){const x=(i*137+distance*2)%W;ctx.beginPath();ctx.moveTo(x,H*.6);ctx.lineTo(x+(x-W/2)*.12,H*.9);ctx.stroke()}}}
  function spawnTraffic(){const lanes=[-.72,0,.72],lane=lanes[Math.floor(Math.random()*3)];traffic.push({z:0,lane,color:["#e6a13a","#397ec0","#b8bdc6","#8a63bd"][Math.floor(Math.random()*4)],passed:false})}
  function update(dt){const accelerating=keys.ArrowUp||keys.KeyW,braking=keys.ArrowDown||keys.KeyS,boost=(keys.Space||keys.ShiftLeft)&&nitro>0;
    if(accelerating)speed+=selectedCar.accel*dt;else speed-=28*dt;if(braking)speed-=155*dt;
    if(boost&&speed>60){speed+=190*dt;nitro=Math.max(0,nitro-34*dt)}else nitro=Math.min(100,nitro+8*dt);
    speed=Math.max(0,Math.min(maxSpeed,speed));const steer=(keys.ArrowLeft||keys.KeyA?-1:0)+(keys.ArrowRight||keys.KeyD?1:0);playerX+=steer*dt*(.8+speed/190);playerX*=Math.pow(.985,dt*60);playerX=Math.max(-1.15,Math.min(1.15,playerX));
    distance+=speed*dt*.8;score+=Math.round(speed*dt*.08);spawn-=dt;if(spawn<=0){spawnTraffic();spawn=Math.max(.65,1.7-speed/330)}
    traffic.forEach(t=>{t.z+=dt*(.13+speed/850);if(!t.passed&&t.z>.84){t.passed=true;if(Math.abs(t.lane-playerX)<.35){speed*=.58;shake=10}else score+=250}});
    traffic=traffic.filter(t=>t.z<1.12);shake=Math.max(0,shake-dt*20);
    lap=Math.min(3,Math.floor(distance/(totalRace/3))+1);ui.lap.textContent=lap;ui.speed.textContent=String(Math.round(speed)).padStart(3,"0");ui.gear.textContent=String(Math.max(1,Math.min(6,Math.ceil(speed/48))));ui.nitro.style.width=nitro+"%";ui.nitroPct=Math.round(nitro)+"%";$("nitro-pct").textContent=Math.round(nitro)+"%";
    if(distance>=totalRace)finish();
    if(Math.abs(playerX)>1.02)speed=Math.max(45,speed-80*dt);
  }
  function finish(){state="finish";ui.finish.classList.remove("hidden");$("finish-title").textContent="FINISH!";$("finish-copy").textContent="Race score: "+score.toLocaleString()+" points. Ready for another run?"}
  function loop(now){if(state!=="race")return;const dt=Math.min(.035,(now-last)/1000||0);last=now;update(dt);draw();raf=requestAnimationFrame(loop)}
  function pause(){if(state==="race"){state="paused";ui.pause.classList.remove("hidden");cancelAnimationFrame(raf)}else if(state==="paused"){state="race";ui.pause.classList.add("hidden");last=performance.now();raf=requestAnimationFrame(loop)}}
  $("start-btn").addEventListener("click",reset);$("restart-btn").addEventListener("click",reset);$("resume-btn").addEventListener("click",pause);
  addEventListener("keydown",e=>{keys[e.code]=true;if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space"].includes(e.code))e.preventDefault();if(e.code==="KeyP"&&!e.repeat)pause();if(e.code==="Enter"&&state==="menu")reset()});
  addEventListener("keyup",e=>keys[e.code]=false);addEventListener("blur",()=>{for(const k in keys)keys[k]=false});
  function bindHold(id,code){const el=$(id);const on=e=>{e.preventDefault();keys[code]=true};const off=e=>{e.preventDefault();keys[code]=false};el.addEventListener("pointerdown",on);["pointerup","pointerleave","pointercancel"].forEach(n=>el.addEventListener(n,off))}
  bindHold("left-btn","ArrowLeft");bindHold("right-btn","ArrowRight");bindHold("nitro-btn","Space");
  draw();
})();