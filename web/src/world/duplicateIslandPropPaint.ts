import * as T from 'three';

type Finish='timber'|'building'|'stone'|'wetStone'|'bark'|'leaf'|'banana'|'basket'|'earth'|'mixed'|'grass';
const finishes:ReadonlyArray<[RegExp,Finish]>=[
 [/Tebing_Tepian|Batu_Sungai|Batu lembap|Batu tepian danau/i,'wetStone'],
 [/Batu_Darat|Tebing batu dan halaman|Jalur batu dan pekarangan|Tanggul ramp/i,'stone'],
 [/Kulit batang|RanduBark|Batang kelapa|UV Solid/i,'bark'],
 [/RanduLeaves|Tajuk|Daun cutout|Daun kelapa|matched leaf|Lumut|Alpha Cutout/i,'leaf'],
 [/Rumpun Pisang|Pisang_Pekarangan/i,'banana'],
 [/matched meadow|Rumput_Padang/i,'grass'],
 [/Keranjang/i,'basket'],
 [/Rumah|Bangunan Puskesmas|Gudang|Masjid|Sumur/i,'building'],
 [/Pagar_Bambu|Jembatan_Bambu|Bangku_Kayu|Penunjuk arah|cadik|Bangku, lentera/i,'timber'],
 [/Bedengan|Lahan_Kebun|Pesisir|Pot_Tanaman/i,'earth'],
 [/Struktur dan pagar|los pasar|Dermaga|Batu pantai|Warna kebun|Cangkul|Sekop|Gembor/i,'mixed'],
];
const row:Partial<Record<Finish,number>>={timber:0,stone:2,wetStone:2,bark:4,leaf:5,banana:5,basket:6,earth:7};

// Composite models have one material slot for several substances. Use the original
// pigment and face direction so a roof tile, painted wall and beam retain separate finishes.
const choosePart=`
 float green = step(pigment.r*1.08,pigment.g)*step(pigment.b*1.2,pigment.g);
 float clay = step(pigment.g*1.44,pigment.r)*step(pigment.b*1.18,pigment.g);
 float pale = step(.30,min(pigment.r,pigment.g));
 float stone = step(max(pigment.r,pigment.g)*.73,pigment.b);
 float tile = mix(mix(mix(0.,2.,stone),3.,pale),1.,clay*step(.48,abs(paintN.y)));
 tile=mix(tile,5.,green);
`;
function finishMaterial(mat:T.MeshBasicMaterial|T.MeshStandardMaterial,finish:Finish,atlas:T.Texture){
 const previous=mat.onBeforeCompile,key=mat.customProgramCacheKey();
 mat.onBeforeCompile=function(shader,renderer){
  previous.call(this,shader,renderer);
  if(finish==='grass'){
   // Wind and tuft geometry already provide the silhouette. Paint the blades from root to tip.
   shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
    #ifdef USE_INSTANCING_COLOR
     vColor.rgb*=mix(vec3(.72,.85,.90),vec3(1.17,1.10,.89),smoothstep(0.,.87,position.y));
    #endif
    #include <project_vertex>`);
   return;
  }
  shader.uniforms.islandWorkshop={value:atlas};
  const varying='varying vec3 paintP, paintN;';
  shader.vertexShader=varying+'\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\npaintP=position; paintN=normal;');
  shader.fragmentShader=varying+'\nuniform sampler2D islandWorkshop;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec3 pigment=diffuseColor.rgb;
   ${row[finish]===undefined?choosePart:'float tile='+row[finish]+'.;'}
   vec3 dir=abs(normalize(paintN));
   vec2 wall=dir.z>dir.x?paintP.xy:paintP.zy;
   vec2 plane=dir.y>max(dir.x,dir.z)?paintP.xz:wall;
   // Align the courses up the roof and the bark along the trunk.
   vec2 grain=plane*vec2(.55,.85);
   if(tile==1.)grain=vec2(dir.x>dir.z?paintP.z:paintP.x,paintP.y)*vec2(.56,.83);
   if(tile==4.)grain=vec2(wall.x,paintP.y)*vec2(1.1,.52);
   ${finish==='banana'?'tile=mix(4.,5.,smoothstep(-.01,.06,pigment.g-pigment.r)); grain=vMapUv*2.;':''}
   vec2 cell=vec2(mod(tile,4.),floor(tile*.25));
   vec2 texel=(cell+(vec2(8.)+fract(grain)*240.)/256.)/vec2(4.,2.);
   vec2 rate=vec2(240./1024.,240./512.);
   float brush=textureGrad(islandWorkshop,texel,dFdx(grain)*rate,dFdy(grain)*rate).r;
   float value=(brush-.80)*1.42;
   vec3 warm=mix(vec3(.88,.87,.91),vec3(1.12,1.05,.93),clamp(.5+value*2.,0.,1.));
   if(tile==5.)warm=mix(vec3(.79,.92,.86),vec3(1.03,1.12,.83),smoothstep(.69,.96,brush));
   diffuseColor.rgb=pigment*warm*(1.+value);
   ${finish==='wetStone'?'diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.68,.79,.83)+vec3(.007,.011,.011),.73);':''}
  `);
 };
 mat.customProgramCacheKey=()=>key+'|island-workshop-v1-'+finish;
 mat.needsUpdate=true;
}
export function makePaintedIslandProps(atlas:T.Texture){
 const seen=new Set<T.Material>();
 return (root:T.Object3D)=>{
  let count=0;
  root.traverse(node=>{
   if(!(node instanceof T.Mesh))return;
   const names=[node.name];
   for(let parent=node.parent;parent&&!(parent instanceof T.Scene);parent=parent.parent)names.push(parent.name);
   for(const material of Array.isArray(node.material)?node.material:[node.material]){
    if(seen.has(material)||!(material instanceof T.MeshBasicMaterial||material instanceof T.MeshStandardMaterial))continue;
    // The sign faces and flower petals keep the legibility of their authored artwork.
    if(material.map instanceof T.CanvasTexture && /Papan|ALUN-ALUN DESA|RUMAH KEPALA DESA/i.test(node.name))continue;
    if(material.map instanceof T.CanvasTexture && !node.name)continue;
    const tag=[material.name,...names].join(' ');
    const finish=finishes.find(([match])=>match.test(tag))?.[1];
    if(!finish||finish==='banana'&&!material.map)continue;
    seen.add(material);finishMaterial(material,finish,atlas);count++;
   }
  });
  return count;
 };
}
