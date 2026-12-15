import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createStudioTerrainLayer} from '../src/world/studioTerrainLayer.ts';
import {validateTerrainPaint} from '../src/world/studioReleaseData.ts';
import {makeIslandSurfaceMaterial} from '../src/world/duplicateIslandSurfaceArt.ts';
import {hillHeight} from '../src/world/duplicateIslandLayout.ts';
import {islandLushGrass,islandTrailFlowers,islandMeadowClear} from '../src/world/duplicateIslandMeadow.ts';
import {mountIslandWatershed} from '../src/world/duplicateIslandWater.ts';

test('island terrain paint alters rendered ground shader and survives encoding, restore, undo and clear',()=>{
 const bounds={minX:-75,maxX:54,minZ:-80,maxZ:54};
 const layer=createStudioTerrainLayer(bounds),before=layer.snapshot();
 assert.equal(layer.stamp(3,12,{layer:'earth',radius:2,hardness:.6,strength:.9},before),true);
 const saved=validateTerrainPaint(layer.encode());
 const restored=createStudioTerrainLayer(bounds,saved);
 assert.deepEqual(restored.snapshot(),layer.snapshot());
 layer.replace(before);
 assert.equal(layer.encode(),null);
 const tiles={grass:new T.Texture(),earth:new T.Texture(),studioPaint:restored};
 const m=makeIslandSurfaceMaterial(tiles,'turf',true);
 const shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',fragmentShader:'#include <common>\n#include <map_fragment>\n#include <normal_fragment_maps>'};
 m.onBeforeCompile(shader);
 assert.match(shader.fragmentShader,/studioTerrainAt\(xz\)/);
 assert.equal(shader.uniforms.studioTerrainMask,restored.uniforms.studioTerrainMask);
 assert.doesNotMatch(makeIslandSurfaceMaterial({grass:tiles.grass,earth:tiles.earth},'turf').customProgramCacheKey(),/studio-paint/);
});

test('lush grass fills only back-yard and hill pockets; flowers stay outside the path',()=>{
 const roots=islandLushGrass(hillHeight),flowers=islandTrailFlowers(hillHeight);
 assert.ok(roots.length>65&&roots.length<=634);
 assert.ok(roots.some(p=>p.y>2)&&roots.some(p=>p.z>0));
 assert.ok(roots.every(p=>islandMeadowClear(p.x,p.z)&&p.z<6.3));
 assert.ok(flowers.length>6&&flowers.length<=48&&flowers.every(p=>islandMeadowClear(p.x,p.z)));
});

test('lake and channel use the same source pigment with slower open-water movement',()=>{
 const scene=new T.Scene(),paint=new T.Texture();
 mountIslandWatershed(scene,true,{paint,foam:new T.Texture(),bed:new T.Texture()});
 const lake=scene.getObjectByName('Danau Bukit Pandang').material;
 const river=scene.getObjectByName('Hulu, air terjun, sungai dan muara timur').material;
 const fragment={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'};
 lake.onBeforeCompile(fragment);
 assert.equal(fragment.uniforms.lakePaint.value,river.uniforms.paint.value);
 assert.match(fragment.fragmentShader,/vec3 islandFreshwaterPigment/);
 assert.match(river.fragmentShader,/vec3 islandFreshwaterPigment/);
 assert.match(fragment.fragmentShader,/lakeTime\*mix\(.33,1.,nearOutlet\)/);
});

test('north and lake trail grades soften without moving the path or water level',async()=>{
 const {ISLAND_NORTH_PATH,ISLAND_LAKE_TRAIL}=await import('../src/world/duplicateIslandLayout.ts');
 const {islandHillGeometry,sampleIslandHill}=await import('../src/world/duplicateIsland.ts');
 const y=sampleIslandHill(islandHillGeometry());
 const peak=points=>{
  const c=new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,0,z)));
  const count=Math.ceil(c.getLength()/.30);
  let max=0,last;
  for(let i=0;i<=count;i++){
   const p=c.getPointAt(i/count),height=y(p.x,p.z);
   if(last)max=Math.max(max,Math.abs(last.height-height)/last.p.distanceTo(p));
   last={p,height};
  }
  return max;
 };
 assert.ok(peak(ISLAND_NORTH_PATH)<.57,'north maximum grade: '+peak(ISLAND_NORTH_PATH));
 assert.ok(peak(ISLAND_LAKE_TRAIL)<.61,'lake maximum grade: '+peak(ISLAND_LAKE_TRAIL));
});

test('colored bank geometry descends below water without an obstruction at the bridge',async()=>{
 const {islandRiverBanksGeometry}=await import('../src/world/duplicateIslandRiverBanks.ts');
 const g=islandRiverBanksGeometry(),p=g.attributes.position;
 let dry=0,sub=0;
 for(let i=0;i<p.count;i++){
  if(Math.abs(p.getX(i)-7)>1.2)continue;
  assert.ok(p.getY(i)<=0);
  if(p.getY(i)>-.07)dry++;
  if(p.getY(i)<-.60)sub++;
 }
 assert.ok(dry>8&&sub>8&&g.index.count/3<4000);
});
