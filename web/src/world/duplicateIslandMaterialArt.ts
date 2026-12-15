import * as T from 'three';

export const ISLAND_MATERIAL_ART='konsep-lama-material-art-v1';
export type IslandMaterialProfile='structure'|'bamboo'|'timber'|'masonry'|'vessel'|'metal'|'plant'|'soil';
const design:Record<IslandMaterialProfile,number>={structure:1,bamboo:2,timber:3,masonry:4,vessel:5,metal:6,plant:7,soil:8};
const profiles:readonly [RegExp,IslandMaterialProfile][]=[
 [/^(Rumah_(?:Limasan|Desa_Latar)|Gudang_Kebun|Rumah panggung nelayan|Rumah limasan dengan teras|Bangunan Puskesmas)/i,'structure'],
 [/^(Jembatan_Bambu|Pagar_Bambu|Keranjang_Bambu)/i,'bamboo'],
 [/^(Bangku_Kayu|Bangku, lentera|Dermaga, teras|Dermaga kampung|Lambung kayu|Badan dan cadik)/i,'timber'],
 [/^(Batu_(?:Sungai|Darat)|Batu pantai|Jalur batu dan pekarangan|Sumur|Tebing_Tepian)/i,'masonry'],
 [/^Pot_Tanaman/i,'vessel'],
 [/^(Cangkul|Gembor|Sekop)/i,'metal'],
 [/^(Pohon[_ ]|Rumpun (?:Bambu|Pisang)|Kelompok_Pohon|Bunga_Liar|Semak|Island matched|Batang kelapa|Daun kelapa|Lumut)/i,'plant'],
 [/^(Bedengan_Sayur|Lahan_Kebun_Kosong|Jalur_Bukit|Rumput_Padang)/i,'soil'],
];
export function islandMaterialProfile(object:T.Object3D):IslandMaterialProfile|undefined{
 for(let p:T.Object3D|null=object;p;p=p.parent){
  for(const [prefix,profile] of profiles)if(prefix.test(p.name))return profile;
 }
}
const sat=(x:number)=>Math.min(1,Math.max(0,x));
let packed:T.DataTexture|undefined;
/** Original tileable pigment. Channels represent grain, clay, plaster and leaf/soil flecks.
 * Linear data, not color; one shared 64 KiB texture with mipmaps. */
export function islandMaterialTile(){
 if(packed)return packed;
 const size=128, bytes=new Uint8Array(size*size*4);
 for(let z=0;z<size;z++)for(let x=0;x<size;x++){
  const u=x/size,v=z/size,k=(z*size+x)*4;
  const wave=(a:number,b:number,c=0)=>Math.sin(2*Math.PI*(u*a+v*b)+c);
  const curl=.52*wave(1,1)+.23*wave(2,-1,1.2);
  const fiber=.5+.20*wave(12,0,curl)+.085*wave(21,1,.6*curl)+.13*wave(4,-1)+.095*wave(2,1);
  const clay=.53+.25*wave(2,2)+.125*wave(5,-3,1.5)+.095*wave(8,8)+.035*wave(23,-20);
  const plaster=.55+.18*wave(3,2,1.1)+.15*wave(2,-3)*wave(4,6)+.12*wave(8,-4)*wave(9,3)+.055*wave(12,13);
  const leaf=.53+.25*wave(2,-1)*wave(2,2,2)+.14*wave(4,-2,.55*wave(2,4))+.08*wave(8,7);
  [fiber,clay,plaster,leaf].forEach((s,i)=>{bytes[k+i]=Math.round(255*sat(s));});
 }
 const m=new T.DataTexture(bytes,size,size);
 m.name='Pigmen asli: serat, genteng, plester, daun';
 m.colorSpace=T.NoColorSpace;m.wrapS=m.wrapT=T.RepeatWrapping;
 m.magFilter=T.LinearFilter;m.minFilter=T.LinearMipmapLinearFilter;m.generateMipmaps=true;m.needsUpdate=true;
 return packed=m;
}
const helpers=`
uniform sampler2D islandPigmentTile;
varying vec3 islandArtPos;
varying vec3 islandArtNormal;
`;
const pigmentGLSL=(profile:IslandMaterialProfile)=>`
   vec3 artN=abs(normalize(islandArtNormal));
   vec3 artP=islandArtPos;
   vec3 artCol=diffuseColor.rgb;
   float artValue=dot(artCol,vec3(.2126,.7152,.0722));
   float artR=artCol.r/(artCol.g+.026);
   float artLeaf=smoothstep(.012,.14,artCol.g-artCol.r)*smoothstep(.025,.16,artCol.g-artCol.b);
   vec2 artWall=vec2(mix(artP.x,artP.z,smoothstep(-.25,.25,artN.x-artN.z)),artP.y);
   vec2 artPlane=mix(artWall,artP.xz,smoothstep(.46,.83,artN.y));
   float roof=smoothstep(1.68,2.47,artR)*smoothstep(.12,.25,artCol.r)*smoothstep(.14,.67,artN.y);
   float plaster=clamp((1.-smoothstep(1.23,1.98,artR))*smoothstep(.115,.32,artValue)*1.40,0.,1.)*(1.-artLeaf);
   vec2 uv=${profile==='bamboo'?'vec2(artPlane.x*1.9+artPlane.y*.14,artPlane.y*.59+artPlane.x*.25)':profile==='timber'?'artPlane.yx*vec2(1.3,.63)':profile==='plant'?'artPlane*vec2(.92,1.12)': 'artPlane*vec2(.81,.93)'};
   vec4 pigment=texture2D(islandPigmentTile,uv);
   ${{
    structure:`vec3 wood=artCol*mix(vec3(.83,.77,.69),vec3(1.15,1.13,1.09),pigment.r);
    vec3 fired=artCol*mix(vec3(.67,.62,.61),vec3(1.13,1.06,1.00),pigment.g)+vec3(.025,.010,.004);
    vec3 wall=artCol*mix(.83,1.13,pigment.b)+vec3(.023,.017,.011);
    artCol=mix(mix(wood,wall,plaster),fired,roof);`,
    bamboo:`float fiber=smoothstep(.17,.84,pigment.r);
    float aged=smoothstep(.12,.82,pigment.a);
    artCol=artCol*mix(vec3(.73,.71,.60),vec3(1.16,1.13,1.04),fiber)+vec3(.034,.031,.014)*aged;`,
    timber:`artCol=mix(artCol*mix(.76,1.18,pigment.r)+vec3(.015,.008,.002),artCol,artLeaf*.80);`,
    masonry:`artCol=mix(artCol*mix(.68,1.20,pigment.b)+vec3(.011,.010,.008),artCol,artLeaf*.92);`,
    vessel:`artCol=mix(artCol*mix(.79,1.19,pigment.g)+vec3(.026,.012,.006),artCol,artLeaf*.92);`,
    metal:`artCol=mix(artCol*mix(.78,1.14,pigment.r),artCol*mix(.87,1.08,pigment.b),plaster);`,
    plant:`vec3 bark=artCol*mix(.80,1.14,pigment.r);
    vec3 leaf=artCol*mix(vec3(.87,.90,.88),vec3(1.10,1.13,.98),pigment.a);
    artCol=mix(bark,leaf,artLeaf);`,
    soil:`vec3 earth=artCol*mix(.83,1.14,pigment.b)+vec3(.026,.014,.006)*smoothstep(.5,.86,pigment.a);
    artCol=mix(earth,artCol*mix(.95,1.10,pigment.a),artLeaf);`,
   }[profile]}
   diffuseColor.rgb=max(artCol,vec3(0.));
`;
/** Only called on the Konsep Lama scene. Shader hooks compose with Studio and the daylight pass,
 * preserving GLB material slots, UVs, alpha, normal maps, and the original banana Base Color. */
export function makeIslandMaterialArt(){
 const painted=new WeakSet<T.Material>();
 return (root:T.Object3D)=>{
  let count=0;
  root.traverse(o=>{
   if(!(o instanceof T.Mesh))return;
   const profile=islandMaterialProfile(o);
   if(!profile||o.name.includes('Papan')||o.name.includes('Tulisan'))return;
   for(const m of Array.isArray(o.material)?o.material:[o.material]){
    if(!(m instanceof T.MeshStandardMaterial)||painted.has(m)||m.userData.islandBaseColor||m.userData.islandRockAlbedo)continue;
    painted.add(m);
    const before=m.onBeforeCompile,key=m.customProgramCacheKey();
    m.onBeforeCompile=function(shader,renderer){
     before.call(this,shader,renderer);
     shader.uniforms.islandPigmentTile={value:islandMaterialTile()};
     shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nvarying vec3 islandArtPos; varying vec3 islandArtNormal;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nislandArtPos=position; islandArtNormal=normal;');
     shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>','#include <common>\n'+helpers)
      .replace('#include <color_fragment>','#include <color_fragment>\n'+pigmentGLSL(profile));
    };
    m.customProgramCacheKey=()=>key+'|'+ISLAND_MATERIAL_ART+'-'+design[profile];
    m.needsUpdate=true;
    count++;
   }
  });
  return count;
 };
}
