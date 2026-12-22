// Rendered boxes and physics footprints are generated from the same dimensions.
import { CITY, box, CollisionGrid } from './physics.mjs?v=physics3';
export function cityLayout() {
  const visuals=[],colliders=new CollisionGrid();
  function add(kind,x,y,z,w,h,d,color,solid=false) {
    visuals.push({kind,x,y,z,w,h,d,color});
    if(solid)colliders.add(box(x,z,w,d,0,kind));
  }
  const {spacing,roadWidth,edge}=CITY;
  const n=2;
  for(let i=-n;i<=n;i++){
    const x=i*spacing;
    // broken lane lines and solid edge lines, interrupted at crossings
    for(let j=-n;j<n;j++){
      const a=j*spacing+roadWidth/2+1,b=(j+1)*spacing-roadWidth/2-1;
      for(const sign of [-1,1]){
        add('paint',x+sign*10.8,.025,(a+b)/2,.16,.035,b-a,0xf2eddf);
        add('paint',(a+b)/2,.025,x+sign*10.8,b-a,.035,.16,0xf2eddf);
      }
      for(let z=a+4;z<b-3;z+=10){
        for(const lane of [-5,0,5]){
          add('paint',x+lane,.025,z,.13,.035,4.3,lane?0xf0edde:0xe9bb75);
          add('paint',z,.025,x+lane,4.3,.035,.13,lane?0xf0edde:0xe9bb75);
        }
      }
    }
  }
  for(let i=-n;i<n;i++)for(let j=-n;j<n;j++){
    const cx=(i+.5)*spacing,cz=(j+.5)*spacing;
    add('concrete',cx,.01,cz,56,.18,56,0x777b80);
    const idx=(i+n)*4+j+n;
    // Two buildings per block, each with a matching solid footprint.
    for(let k=0;k<2;k++){
      const bx=cx+(k?12:-12),bz=cz;
      const w=21,d=42,h=15+((idx*7+k*3)%8)*3;
      add('building',bx,h/2+.1,bz,w,h,d,[0x465365,0x626a72,0x343f50,0x776b60,0x3d5662][(idx+k)%5],true);
      add('roof',bx,h+.36,bz,w+.35,.5,d+.35,0x333d48);
      for(let floor=3;floor<h-1;floor+=3.1){
        for(let x=bx-w/2+1.8;x<bx+w/2-1;x+=3.4)for(const side of [-1,1])
          add('window',x,floor,bz+side*(d/2+.045),1.8,1.25,.08,(idx+floor+x)%3>1?0xffd58a:0x86bacf);
        for(let z=bz-d/2+2;z<bz+d/2-1;z+=4)for(const side of [-1,1])
          add('window',bx+side*(w/2+.045),floor,z,.08,1.25,2.1,(idx+z)%3>1?0xffd58a:0x7799b5);
      }
    }
    for(const side of [-1,1]){
      const x=cx+side*25,z=cz+22*side;
      add('pole',x,2.65,z,.23,5.3,.23,0x252d38,true);
      add('paint',x,5.35,z+.46,.45,.16,.95,0xffe2a8);
      // Box planters create solid, visible obstacles on the sidewalk.
      add('planter',cx+side*16,.42,cz-24*side,3.1,.82,2.1,0x38434b,true);
      add('foliage',cx+side*16,.98,cz-24*side,2.8,.5,1.8,0x2f674e);
    }
  }
  // City limits are visible physical barriers, not invisible clamps.
  for(const side of [-1,1]){
    add('barrier',side*edge,.78,0,1.1,1.56,edge*2+1,0x727d8c,true);
    add('barrier',0,.78,side*edge,edge*2+1,1.56,1.1,0x727d8c,true);
    for(let p=-edge+3;p<edge;p+=8){
      add('paint',side*edge,1.58,p,1.12,.05,3.3,0xffc65d);
      add('paint',p,1.58,side*edge,3.3,.05,1.12,0xffc65d);
    }
  }
  return {visuals,colliders};
}
