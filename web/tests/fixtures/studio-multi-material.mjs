export function multiMaterialGlb(){
 const names=['Kayu','Daun','Daun','Kaca','Dinding','Genteng','Batu','', 'Cat'];
 const points=[-.7,0,0, .7,0,0, 0,1.4,0];
 const normals=[0,0,1, 0,0,1, 0,0,1];
 const doc={asset:{version:'2.0'},extras:{fixture:'kept'},scenes:[{nodes:[0]}],nodes:[{mesh:0}],scene:0,
  materials:names.map((name,i)=>({name,pbrMetallicRoughness:{baseColorFactor:[.2+i*.07,.32,.45,1],roughnessFactor:.78},...(i===1?{alphaMode:'MASK',alphaCutoff:.4,doubleSided:true}:{})})),
  meshes:[{primitives:[...names.keys(),1].map(material=>({attributes:{POSITION:0,NORMAL:1},material}))}],
  accessors:[{bufferView:0,componentType:5126,count:3,type:'VEC3',min:[-.7,0,0],max:[.7,1.4,0]},{bufferView:1,componentType:5126,count:3,type:'VEC3'}],
  bufferViews:[{buffer:0,byteLength:36,byteOffset:0},{buffer:0,byteLength:36,byteOffset:36}],buffers:[{byteLength:72}]};
 const raw=new TextEncoder().encode(JSON.stringify(doc)),n=(raw.length+3)&~3,out=new Uint8Array(28+n+72),d=new DataView(out.buffer);
 d.setUint32(0,0x46546c67,true);d.setUint32(4,2,true);d.setUint32(8,out.length,true);d.setUint32(12,n,true);d.setUint32(16,0x4e4f534a,true);
 out.fill(32,20,20+n);out.set(raw,20);d.setUint32(20+n,72,true);d.setUint32(24+n,0x004e4942,true);
 new Float32Array(out.buffer,28+n).set([...points,...normals]);return out.buffer;
}
