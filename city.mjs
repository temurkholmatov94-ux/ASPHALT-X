// Original city districts; solid render objects and collision footprints share dimensions.
import { CITY, box, CollisionGrid, trafficSignal } from './physics.mjs?v=drive5';
export function cityLayout() {
  const visuals=[],signs=[],colliders=new CollisionGrid();
  const {spacing,roadWidth,edge}=CITY;
  function add(kind,x,y,z,w,h,d,color,solid=false,shape='box',yaw=0) {
    if(![x,y,z,w,h,d].every(Number.isFinite)||Math.min(w,h,d)<=0)throw new Error('Invalid city object '+kind);
    visuals.push({kind,x,y,z,w,h,d,color,solid,shape,yaw});
    if(solid)colliders.add(box(x,z,w,d,yaw,kind));
  }
  const n=2;
  // Asphalt is separate from the pavements, with uninterrupted intersections.
  for(let i=-n;i<=n;i++){
    const x=i*spacing;
    add('road',x,-.032,0,roadWidth,.045,edge*2,0x30363d);
    for(let j=-n;j<n;j++){
      const a=j*spacing+roadWidth/2,b=(j+1)*spacing-roadWidth/2;
      add('road',(a+b)/2,-.032,x,b-a,.045,roadWidth,0x30363d);
      for(const sign of [-1,1]){
        add('paint',x+sign*10.6,.019,(a+b)/2,.13,.025,b-a-7,0xd9d9cc);
        add('paint',(a+b)/2,.019,x+sign*10.6,b-a-7,.025,.13,0xd9d9cc);
      }
      for(let z=a+9;z<b-7;z+=10){
        for(const lane of [-5,0,5]){
          add('paint',x+lane,.018,z,.125,.02,4.4,lane?0xd3d5cd:0xd4a85b);
          add('paint',z,.018,x+lane,4.4,.02,.125,lane?0xd3d5cd:0xd4a85b);
        }
      }
      // Stop lines, zebra crossings and drainage grates at each road entry.
      for(const z of [a+1.9,b-1.9]){
        for(let k=-9;k<=9;k+=2.25){
          add('paint',x+k,.019,z,.96,.025,2.6,0xcdd2cf);
          add('paint',z,.019,x+k,2.6,.025,.96,0xcdd2cf);
        }
        const stop=z+(z===a+1.9?2.6:-2.6);
        add('paint',x+5.4,.019,stop,9.8,.025,.2,0xdde2dc);
        add('paint',stop,.019,x-5.4,.2,.025,9.8,0xdde2dc);
      }
      for(const sign of [-1,1]){
        add('grate',x+sign*11.65,.012,a+6,.45,.018,1.3,0x131a1d);
        add('grate',a+6,.012,x+sign*11.65,1.3,.018,.45,0x131a1d);
      }
    }
  }
  const facade=[0x435766,0x626977,0x53626b,0x77706a,0x394b61],glass=[0x385166,0x557687,0x263c52,0x718a95,0x95a0a0];
  function windows(bx,bz,w,d,h,idx,industrial=false){
    const step=industrial?4.7:4.1;
    for(let y=industrial?2.8:4.2;y<h-1.2;y+=step){
      for(const side of [-1,1]){
        for(let x=bx-w/2+2;x<bx+w/2-1;x+=4.2){
          const lit=(Math.floor(x*3+y*7+idx*13)&7)<3;
          add(lit?'window-lit':'window',x,y,bz+side*(d/2+.048),2.8,step*.61,.085,lit?0xe4ba82:glass[(Math.floor(y+idx)&3)]);
        }
        for(let z=bz-d/2+2;z<bz+d/2-1;z+=4.2){
          const lit=(Math.floor(z*5+y*3+idx*9)&7)<3;
          add(lit?'window-lit':'window',bx+side*(w/2+.048),y,z,.085,step*.61,2.8,lit?0xc6deec:glass[(Math.floor(y+idx+1)&3)]);
        }
      }
    }
  }
  function tower(bx,bz,w,d,h,idx,neon=false){
    const hue=facade[idx%facade.length];
    add('building',bx,h/2+.13,bz,w,h,d,hue,true);
    add('roof',bx,h+.32,bz,w+.28,.4,d+.28,0x263442);
    windows(bx,bz,w,d,h,idx);
    // Visible structural ribs and floor bands (matching wall footprint).
    for(const side of [-1,1]){
      for(const z of [bz-d/2+.22,bz+d/2-.22])add('facade',bx+side*(w/2+.08),h/2+.10,z,.16,h,.44,0x72818b);
      for(let y=3.4;y<h;y+=12.3){
        add('facade',bx,y,bz+side*(d/2+.09),w+.13,.19,.16,0x94a0a5);
        add('facade',bx+side*(w/2+.09),y,bz,.16,.19,d+.13,0x88979e);
      }
      add('facade',bx,1.5,bz+side*(d/2+.13),w*.83,2.6,.23,0x182e3b);
      add('awning',bx,3.01,bz+side*(d/2+.53),w*.90,.18,1.10,0x273542);
      if(neon){
        signs.push({x:bx+side*(w/2+.13),y:3.55,z:bz,yaw:side*Math.PI/2,w:7.2,h:1.65,text:['NOVA TOWER','METRO ONE','ORBIT PLAZA','NEON EXCHANGE'][idx%4]});
        const c=side===1?0x3bd1e8:0xea609e;
        add('neon',bx+side*(w/2+.13),h/2+.25,bz+side*(d/2+.13),.21,h-.2,.21,c);
        add('neon',bx,h+.12,bz+side*(d/2+.13),w,.18,.16,c);
        add('neon',bx,3.13,bz+side*(d/2+1.05),w*.76,.11,.14,c);
      }
    }
    add('roof',bx,h+1.6,bz,w*.47,2.5,d*.30,0x3c4952);
    add('roof',bx,h+3.8,bz,.25,4.3,.25,0x91999a);
    add('neon',bx,h+6.0,bz,.27,.27,.27,0xf9855f);
  }
  function tree(x,z,i){
    // Circular trunks/planters render with conservative box collision footprints.
    add('planter',x,.39,z,2.0,.54,2.0,0x6f7779,true,'cylinder');
    add('trunk',x,1.8,z,.38,3.4,.38,0x5a4738,false,'cylinder');
    add('foliage',x,3.9,z,3.5,3.9,3.5,[0x315e4b,0x407957,0x568468][i%3],false,'crown');
    add('foliage',x+.55,4.9,z-.28,2.25,2.7,2.3,0x4b7959,false,'crown');
  }
  function lamp(x,z,sign,traffic=false){
    add('pole',x,2.75,z,.23,5.45,.23,0x343f49,true,'cylinder');
    add('fixture',x+sign*.87,5.43,z,1.84,.12,.14,0x455562);
    add('lamp',x+sign*1.73,5.42,z,.65,.16,.45,0xffe6bd);
    add('glow',x+sign*4,.026,z,10,.012,8,0xffd9a8,false,'plane');
    if(traffic){
      add('fixture',x,3.82,z,.39,.94,.43,0x161e24);
      const ix=Math.round(x/spacing)*spacing,iz=Math.round(z/spacing)*spacing;
      for(const axis of ['x','z'])for(const facing of [-1,1])for(let k=0;k<3;k++){
        const lamp=['red','amber','green'][k],state=trafficSignal(0,ix,iz,axis);
        const lit=state===lamp;
        const colors=lit?[0xff3540,0xffb832,0x58ef8a]:[0x512026,0x4c3b20,0x164b31];
        add('signal',x+(axis==='x'?facing*.22:0),4.10-k*.29,z+(axis==='z'?facing*.23:0),axis==='x'?.04:.17,.17,axis==='z'?.04:.17,colors[k]);
        visuals.at(-1).signal={axis,x:ix,z:iz,lamp,k};
      }
    }
  }
  function bench(x,z){
    add('fixture',x,.52,z,2.1,.17,.72,0x6d5341,true);
    add('fixture',x,.83,z+.31,2.1,.5,.12,0x6d5341);
    for(const sign of [-1,1])add('fixture',x+sign*.78,.28,z,.13,.56,.58,0x343e45);
  }
  const districts=[];
  for(let i=-n;i<n;i++)for(let j=-n;j<n;j++){
    const cx=(i+.5)*spacing,cz=(j+.5)*spacing,idx=(i+n)*4+j+n;
    const type=(i===0&&j===0)||(i===-2&&j===1)?'park':(i===-1&&j===-1)||(i===0&&j===-1)||(i===-1&&j===0)?'downtown':j===-2?'industrial':(i===1&&j===1)?'plaza':'residential';
    districts.push({x:cx,z:cz,type});
    add('concrete',cx,.035,cz,56,.18,56,0x727a7b);
    for(const side of [-1,1]){
      add('curb',cx+side*27.7,.13,cz,.44,.23,56,0xa2a9a8);
      add('curb',cx,.13,cz+side*27.7,55.2,.23,.44,0xa2a9a8);
      add('paving',cx+side*24.4,.129,cz,5.4,.015,52,0x838b8c);
      add('paving',cx,.13,cz+side*24.4,43,.016,5.4,0x838b8c);
      lamp(cx+side*26.3,cz+side*25.1,side,true);
      lamp(cx+side*26.3,cz-side*6,side);
    }
    if(type==='downtown'){
      // Dense, varied skyline with illuminated edges and recessed atriums.
      tower(cx-11,cz+2,19,36,29+idx%3*9,idx,true);
      tower(cx+12,cz-3,18,32,46+idx%4*7,idx+2,true);
      for(const side of [-1,1])tree(cx+side*12,cz-23,idx);
    }else if(type==='industrial'){
      const h=9+idx%3*3;
      add('building',cx-7,h/2+.13,cz,32,h,36,0x666e71,true);windows(cx-7,cz,32,36,h,idx,true);
      add('roof',cx-7,h+.42,cz,32.6,.58,36.5,0x3a4348);
      signs.push({x:cx-7,y:5.0,z:cz+18.15,yaw:0,w:11,h:2.1,text:'AX • SERVICE DEPOT'});
      for(let k=0;k<3;k++){
        add('awning',cx-18+k*11,3.4,cz+18.4,9,.2,1.8,0x3e4b50);
        add('facade',cx-18+k*11,1.8,cz+18.09,7.6,3.3,.15,0x3b4951);
        for(let m=0;m<4;m++)add('facade',cx-18+k*11,.7+m*.71,cz+18.19,7.5,.06,.06,0x788386);
      }
      for(let k=0;k<3;k++){
        add('container',cx+17,1.35,cz-12+k*12,6.2,2.5,10.4,[0x755342,0x355e67,0x687c72][k],true);
        for(let m=0;m<5;m++)add('facade',cx+20.14,1.35,cz-16+k*12+m*2,.08,2.4,.09,0x949797);
      }
    }else if(type==='park'||type==='plaza'){
      const green=type==='park';
      add('park',cx,.133,cz,43,.025,43,green?0x42634d:0x858c90);
      add('paving',cx,.16,cz,44,.035,3.8,0xb2ada4);
      add('paving',cx,.16,cz,3.8,.035,44,0xb2ada4);
      for(const a of [-1,1])for(const b of [-1,1]){
        tree(cx+a*19,cz+b*18,idx);tree(cx+a*9,cz+b*12,idx+1);
        bench(cx+a*12,cz+b*4.1);
      }
      add('planter',cx,.55,cz,10,.88,10,0x71858c,true,'cylinder');
      add('water',cx,.995,cz,9.0,.05,9.0,0x247783,false,'cylinder');
      add('fixture',cx,1.75,cz,1.5,1.65,1.5,0xb1bab8,false,'cylinder');
      add('water',cx,2.65,cz,.48,.19,.48,0x94d2df,false,'crown');
    }else{
      const h1=13+idx%5*3,h2=10+(idx+2)%5*3;
      tower(cx-12,cz,19,35,h1,idx,false);
      tower(cx+12,cz,18,32,h2,idx+1,false);
      for(const side of [-1,1]){tree(cx+side*12,cz+22,idx);bench(cx+side*12,cz-22);}
    }
  }
  // A skyline beyond the playable perimeter, atmospheric rather than driveable.
  for(let i=0;i<19;i++){
    const amount=24+(i*29%65),x=-234+i*26;
    add('skyline',x,amount/2,-211,17+(i%3)*5,amount,19+(i%4)*5,0x424c5a);
    add('skyline',x,amount/2,215,19,amount*.83,21,0x444d59);
  }
  // Visible and solid city boundary. Reflective panels are only decoration.
  for(const side of [-1,1]){
    add('barrier',side*edge,.78,0,1.1,1.56,edge*2+1,0x697781,true);
    add('barrier',0,.78,side*edge,edge*2+1,1.56,1.1,0x697781,true);
    for(let p=-edge+3;p<edge;p+=8){
      add('paint',side*edge,1.58,p,1.12,.05,3.3,0xe4b46b);
      add('paint',p,1.58,side*edge,3.3,.05,1.12,0xe4b46b);
    }
  }
  return {visuals,colliders,districts,signs};
}
