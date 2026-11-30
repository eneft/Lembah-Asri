import * as THREE from 'three';
import { scatterSpringMeadow,springGroundHeight,springGrassAllowed } from './springMeadow.ts';

/** Actual small mesh flowers, three batches over the whole terrain. No baked
 * flower decals or oversized sprites. Existing farm/building/creek exclusions
 * remain authoritative. Deterministic positions and no per-frame allocation. */
export function createSpringWildflowers(mobile:boolean,allowGround:(x:number,z:number)=>boolean){
  const group=new THREE.Group();group.name='Spring meadow — small geometric wildflowers';
  const points=scatterSpringMeadow(mobile,20261201);
  const palette=['#f0e8cc','#e5b6ba','#e4cf79','#a7badf'];
  const dummy=new THREE.Object3D();
  for(let kind=0;kind<palette.length;kind++){
    const positions:number[]=[],colors:number[]=[];
    const stem=new THREE.Color('#78944e'),leaf=new THREE.Color('#96af65');
    const petal=new THREE.Color(palette[kind]),center=new THREE.Color('#d8b66e');
    type V=[number,number,number];
    const tri=(a:V,b:V,c:V,col:THREE.Color)=>{
      positions.push(...a,...b,...c);
      for(let i=0;i<3;i++)colors.push(col.r,col.g,col.b);
    };
    const h=.145,w=.007;
    for(let axis=0;axis<2;axis++){
      const a:V=axis?[0,0,-w]:[-w,0,0],b:V=axis?[0,0,w]:[w,0,0];
      const c:V=[b[0],h,b[2]],d:V=[a[0],h,a[2]];
      tri(a,b,c,stem);tri(a,c,d,stem);
    }
    tri([0,.035,0],[.055,.08,.012],[.018,.085,-.018],leaf);
    tri([0,.065,0],[-.052,.105,-.013],[-.017,.115,.018],leaf);
    for(let j=0;j<5;j++){
      const t=j*Math.PI*2/5,dx=Math.cos(t),dz=Math.sin(t),nx=-dz,nz=dx;
      const inner:V=[dx*.009,h,dz*.009];
      const l:V=[dx*.035+nx*.014,h+.009,dz*.035+nz*.014];
      const tip:V=[dx*.045,h+.018,dz*.045];
      const r:V=[dx*.035-nx*.014,h+.009,dz*.035-nz*.014];
      tri(inner,l,tip,petal);tri(inner,tip,r,petal);
      const q=t+Math.PI*2/5;
      tri([0,h+.006,0],inner,[Math.cos(q)*.009,h,Math.sin(q)*.009],center);
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geometry.computeVertexNormals();
    const placements:{x:number;z:number;scale:number;yaw:number}[]=[];
    // Sparse irregular colonies; sample roots, not screen coordinates.
    const stride=mobile?230:340;
    for(let i=kind*53+37;i<points.length;i+=stride){
      const p=points[i];
      for(let j=0;j<3;j++){
        const yaw=p.yaw+j*2.39996,rad=j===0?0:.18+j*.10;
        const x=p.x+Math.cos(yaw)*rad,z=p.z+Math.sin(yaw)*rad;
        if(!springGrassAllowed(x,z)||!allowGround(x,z))continue;
        placements.push({x,z,scale:.68+p.tint*.48+j*.04,yaw});
      }
    }
    const material=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false});
    const mesh=new THREE.InstancedMesh(geometry,material,placements.length);
    mesh.name='Spring wildflower colony '+kind;
    placements.forEach((p,i)=>{
      dummy.position.set(p.x,springGroundHeight(p.x,p.z),p.z);
      dummy.rotation.set(0,p.yaw,0);dummy.scale.setScalar(p.scale);
      dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();
    group.add(mesh);
  }
  group.userData.springWildflowers='geometric-spring-colonies-v1';
  return group;
}
