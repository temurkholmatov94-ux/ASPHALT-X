export * from 'three';
export class WebGLRenderer {
  constructor({canvas}={}) {this.domElement=canvas||document.makeElement();this.shadowMap={};this.info={render:{calls:0,triangles:0}};}
  setPixelRatio(){}setSize(){}
  render(scene,camera){
    let calls=0,triangles=0;
    scene.updateMatrixWorld();camera.updateMatrixWorld();
    scene.traverseVisible(o=>{if(o.isMesh){calls++;const g=o.geometry;triangles+=(g.index?g.index.count:g.attributes.position.count)/3*(o.isInstancedMesh?o.count:1)}});
    this.info.render={calls,triangles};
  }
}
