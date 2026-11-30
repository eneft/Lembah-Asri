import * as THREE from 'three';
import {homeBoundaryTrees} from './homeLandscape.ts';
import {makeBroadLeafGeometry,makePaintedLeafAlbedo} from './homeArtPass.ts';
import {springGrassAllowed,springGroundHeight,scatterSpringMeadow} from './springMeadow.ts';
import {sampleMeadowShade} from './meadowDepth.ts';

export type UnderstoryPoint={x:number;z:number;scale:number;yaw:number;tier:number;hue:number};
export function scatterSpringUnderstory(mobile:boolean):UnderstoryPoint[]{
  const points:UnderstoryPoint[]=[];
  const trees=homeBoundaryTrees();
  for(const tree of trees){
    for(let i=0;i<(mobile?5:8);i++){
      const yaw=tree.yaw+i*2.39996,rad=1.25+(i%4)*.69;
      const x=tree.x+Math.cos(yaw)*rad,z=tree.z+Math.sin(yaw)*rad;
      if(!springGrassAllowed(x,z))continue;
      points.push({x,z,scale:.52+(i%3)*.19,yaw,tier:i%2,hue:((tree.seed+i*17)%101)/100});
    }
  }
  const meadow=scatterSpringMeadow(mobile,44071);
  for(let i=77;i<meadow.length;i+=mobile?180:230){
    const p=meadow[i];
    // Low-growing accents across the world, not another blanket of grass.
    points.push({x:p.x,z:p.z,scale:.32+p.tint*.31,yaw:p.yaw,tier:0,hue:p.tint});
  }
  return points;
}
export function createSpringUnderstory(mobile:boolean){
  const group=new THREE.Group();group.name='Spring understory — layered tropical ground plants';
  const points=scatterSpringUnderstory(mobile);
  const map=makePaintedLeafAlbedo(),dummy=new THREE.Object3D(),color=new THREE.Color();
  for(let tier=0;tier<2;tier++){
    const geometry=makeBroadLeafGeometry();
    const material=new THREE.MeshBasicMaterial({map,vertexColors:true,side:THREE.DoubleSide,toneMapped:false});
    const local=points.filter(p=>p.tier===tier);
    const mesh=new THREE.InstancedMesh(geometry,material,local.length);
    mesh.name='Spring understory foliage tier '+tier;
    local.forEach((p,i)=>{
      dummy.position.set(p.x,springGroundHeight(p.x,p.z)-.012,p.z);
      dummy.rotation.set(0,p.yaw,0);
      dummy.scale.set(p.scale*(tier?1.30:1.05),p.scale*(tier?1.6:.67),p.scale);
      dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
      color.set(p.hue<.34?'#799d53':p.hue<.67?'#93b56b':'#628c50');
      color.multiplyScalar(sampleMeadowShade(p.x,p.z));mesh.setColorAt(i,color);
    });
    mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
    mesh.computeBoundingSphere();group.add(mesh);
  }
  group.userData.springUnderstory='layered-tropical-v1';group.userData.instances=points.length;
  return group;
}
