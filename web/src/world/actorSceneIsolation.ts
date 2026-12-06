import * as THREE from 'three';

/** An animation FBX is an actor asset, not a world lighting rig.
 * Disable imported lights/cameras at the rendering boundary only; retain
 * node names, hierarchy, transforms, mesh, skin, and clip bindings. Three.js
 * ignores hidden light subtrees during render-list construction. */
export function isolateActorScene(root:THREE.Object3D){
 let lights=0,cameras=0;
 root.traverse(o=>{
  if(o instanceof THREE.Light){
   o.visible=false;o.castShadow=false;o.intensity=0;lights++;
  }else if(o instanceof THREE.Camera){o.visible=false;cameras++;}
 });
 return {lights,cameras};
}
