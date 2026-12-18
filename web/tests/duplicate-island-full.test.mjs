import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import R from "../node_modules/@dimforge/rapier3d-compat/rapier.es.js";
import {CONCEPT_SPAWN,ISLAND_MOSQUE,ISLAND_MOSQUE_ACCESS,ISLAND_KAMPUNG_HOMES,ISLAND_KAMPUNG_LANES,ISLAND_VILLAGE_MARKET} from '../src/world/duplicateConceptLayout.ts';
import {FISHING_TRAILS,FISHING_VILLAGE,ISLAND_DOCK,ISLAND_HILL,ISLAND_ZONES,ISLAND_LAKE_TRAIL,islandLandContains,islandPlacements} from '../src/world/duplicateIslandLayout.ts';
import {ISLAND_CLINIC,ISLAND_CLINIC_TRAIL,ISLAND_HEAD_HOUSE,ISLAND_PLAZA,ISLAND_PLAZA_RING,ISLAND_PLAZA_TRAILS,VILLAGE_EAST_LINK} from '../src/world/duplicateIslandPlazaLayout.ts';
import {createVillageClinicSlot,createVillageHeadHouseSlot} from '../src/world/duplicateIslandStudio.ts';
import {ISLAND_SPECIES,ISLAND_UPLOADED_BANANA_ROOT,islandZonedPlacements,islandZonedPlacementInfo} from '../src/world/duplicateIslandTreeZones.ts';
import {mountIsland} from '../src/world/duplicateIsland.ts';
import {mountDuplicateConceptDressing} from '../src/world/duplicateConceptDressing.ts';

function mountLegacyNames(){
 const classic=new THREE.Scene();
 mountDuplicateConceptDressing(classic,false);
 const stalls=classic.children.filter(o=>o.name.startsWith('Los pasar'));
 assert.equal(stalls.length,4);
 return stalls.map(o=>o.name);
}

test('the market and mosque have an open foreground, and all nine homes sit on separate dry lots',()=>{
 const homes=islandPlacements.filter(p=>p.asset==='Rumah_Desa_Latar');
 assert.equal(homes.length,9);
 for(const [index,h] of ISLAND_KAMPUNG_HOMES.entries()){
  assert.ok(homes.some(p=>p.x===h.x&&p.z===h.z));
  for(const m of [...ISLAND_VILLAGE_MARKET,ISLAND_MOSQUE])assert.ok(Math.hypot(h.x-m.x,h.z-m.z)>6.5);
  for(const p of ISLAND_KAMPUNG_HOMES.slice(index+1))assert.ok(Math.hypot(h.x-p.x,h.z-p.z)>4.35);
  const c=Math.cos(h.yaw),s=Math.sin(h.yaw);
  for(const u of [-2.15,2.15])for(const v of [-1.9,1.9]){
   assert.ok(islandLandContains(h.x+h.scale*(u*c+v*s),h.z+h.scale*(-u*s+v*c)));
  }
 }
});
test('all six zones form one walkable island with an open river mouth and coast',async()=>{
 assert.deepEqual(ISLAND_ZONES.map(p=>p.id),[1,2,3,4,5,6]);
 assert.ok(islandLandContains(-24,5.5),'the two banks connect on land upstream');
 assert.ok(!islandLandContains(34,5.5),'the mouth is water, not land');
 assert.ok(!islandLandContains(7,37),'the jetty projects into the sea');
 await R.init();
 const scene=new THREE.Scene();
 const island=mountIsland(scene);
 const dressing=[...mountDuplicateConceptDressing(scene,true),...island.hit];
 assert.deepEqual(scene.children.filter(o=>o.name.startsWith('Los pasar')).map(o=>o.name),['Los pasar IKAN SEGAR','Los pasar SAYUR','Los pasar BUAH','Los pasar TELUR','Los pasar BUMBU','Los pasar JAJAN PASAR','Los pasar TAHU TEMPE','Los pasar BERAS','Los pasar KELAPA','Los pasar JAMU','Los pasar GERABAH','Los pasar KERUPUK']);
 assert.deepEqual(mountLegacyNames(),['Los pasar 1','Los pasar 2','Los pasar 3','Los pasar 4']);
 const gate=scene.getObjectByName('Gerbang bambu Pasar Desa');assert.ok(gate);
 assert.equal(gate.position.x,7);assert.ok(gate.position.z<2.2);
 assert.equal(scene.children.filter(o=>o.name==='Perahu nelayan').length,2);
 const mosque=scene.getObjectByName('Masjid kampung');assert.ok(mosque);
 assert.equal(mosque.position.x,ISLAND_MOSQUE.x);
 assert.equal(mosque.position.z,ISLAND_MOSQUE.z);
 for(const [i,market] of ISLAND_VILLAGE_MARKET.entries()){
  assert.ok(Math.hypot(market.x-ISLAND_MOSQUE.x,market.z-ISLAND_MOSQUE.z)>14);
  for(const other of ISLAND_VILLAGE_MARKET.slice(i+1))assert.ok(Math.hypot(market.x-other.x,market.z-other.z)>2.16,'Separate shop roofs');
  for(const u of [-1,1])for(const v of [-.76,.76])assert.ok(islandLandContains(market.x+u*Math.cos(market.yaw)+v*Math.sin(market.yaw),market.z-u*Math.sin(market.yaw)+v*Math.cos(market.yaw)),'Shop corners remain on land');
 }
 for(const dx of [-3.08,4])for(const dz of [-2.48,4.8])assert.ok(islandLandContains(ISLAND_MOSQUE.x+dx,ISLAND_MOSQUE.z+dz));

 assert.ok(scene.getObjectByName('Alun-alun desa'));assert.ok(scene.getObjectByName('Rumah kepala desa'));
 for(const [x,z] of [...ISLAND_PLAZA_RING,[ISLAND_HEAD_HOUSE.x-4.1,ISLAND_HEAD_HOUSE.z-3.4],[ISLAND_HEAD_HOUSE.x+4.1,ISLAND_HEAD_HOUSE.z-3.4],[ISLAND_HEAD_HOUSE.x-4.1,ISLAND_HEAD_HOUSE.z+3.4],[ISLAND_HEAD_HOUSE.x+4.1,ISLAND_HEAD_HOUSE.z+3.4]])
  assert.ok(islandLandContains(x,z),x+','+z+' plaza and house full footprint stays on land');
 assert.ok(scene.getObjectByName('Puskesmas Desa'));
 for(const dx of [-3.6,3.6])for(const dz of [-2.55,2.75])assert.ok(islandLandContains(ISLAND_CLINIC.x+dx,ISLAND_CLINIC.z+dz),'Puskesmas stays on dry land');
 const clinicSlot=createVillageClinicSlot(island.clinic.building.clone(),island.clinic.hits);
 assert.equal(clinicSlot.authoredSolids(clinicSlot.id,clinicSlot.anchor).length,island.clinic.hits.length);
 assert.ok(!islandLandContains(11,-50),'the new land has an outer coastline');
 const cloned=island.plaza.house.clone();
 const edit=createVillageHeadHouseSlot(cloned,island.plaza.houseHit),solids=edit.authoredSolids(edit.id,edit.anchor);
 assert.equal(solids.length,island.plaza.houseHit.length);assert.ok(edit.height>4);
 const wall=solids[1];edit.anchor.position.x+=2;
 assert.equal(edit.authoredSolids(edit.id,edit.anchor)[1].x,wall.x+2);

 const world=new R.World({x:0,y:-9.81,z:0});
 try{
 const catalog=JSON.parse(readFileSync(new URL('../src/world/duplicateSceneColliders.json',import.meta.url))).assets;
 world.timestep=1/60;
 const fixed=world.createRigidBody(R.RigidBodyDesc.fixed());
 const box=(x,y,z,hx,hy,hz,yaw=0)=>world.createCollider(R.ColliderDesc.cuboid(hx,hy,hz).setTranslation(x,y,z).setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)}),fixed);
 for(const g of island.colliders){
  const p=g.getAttribute('position'),positions=Float32Array.from(p.array);
  const indices=g.index?Uint32Array.from(g.index.array):Uint32Array.from({length:p.count},(_,i)=>i);
  world.createCollider(R.ColliderDesc.trimesh(positions,indices,R.TriMeshFlags.FIX_INTERNAL_EDGES),fixed);
  g.dispose();
 }
 for(const hit of dressing)box(hit.x,hit.y,hit.z,hit.hx,hit.hy,hit.hz,hit.yaw);
 Object.assign(catalog,{
  Pohon_Besar:[{type:'cylinder',center:[.1125,1.3685,.0358],radius:.51,height:2.42}],
  Pohon_Pisang_Tanpa_Buah:[ISLAND_UPLOADED_BANANA_ROOT],
  Bedengan_Sayur:[{type:'box',center:[0,.07,0],halfExtents:[1.66,.12,1.33]}],
  Bangku_Kayu:[{type:'box',center:[0,.41,0],halfExtents:[.56,.41,.24]}],
 });
 const axis=new THREE.Vector3(0,1,0);
 for(const p of islandZonedPlacements){
  const tree=islandZonedPlacementInfo.get(p);
  const shapes=!tree||tree.species==='randu'||tree.species==='pisang'?catalog[p.asset]:[{type:'cylinder',center:[0,.68,0],radius:ISLAND_SPECIES[tree.species].r,height:1.36}];
  const q=new THREE.Quaternion().setFromAxisAngle(axis,p.yaw);
  for(const c of shapes??[]){
   const v=new THREE.Vector3(c.center[0]*p.scale*p.sx,c.center[1]*p.scale,c.center[2]*p.scale*p.sz).applyQuaternion(q);
   const r=c.rotation?q.clone().multiply(new THREE.Quaternion(...c.rotation)):q;
   const d=c.type==='box'?R.ColliderDesc.cuboid(c.halfExtents[0]*p.scale*p.sx,c.halfExtents[1]*p.scale,c.halfExtents[2]*p.scale*p.sz):R.ColliderDesc.cylinder(c.height*p.scale/2,c.radius*p.scale);
   world.createCollider(d.setTranslation(p.x+v.x,p.y+v.y,p.z+v.z).setRotation(r),fixed);
  }
 }
 const body=world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(CONCEPT_SPAWN.x,.87,CONCEPT_SPAWN.z));
 const capsule=world.createCollider(R.ColliderDesc.capsule(.56,.28),body);
 const controller=world.createCharacterController(.012);
 controller.enableAutostep(.42,.10,false);controller.enableSnapToGround(.24);controller.setMaxSlopeClimbAngle(Math.PI/3);
 world.step();let vy=0,ground=false;
 function walk(x,z,label){
  for(let i=0;i<600;i++){
   const p=body.translation(), dx=x-p.x,dz=z-p.z,l=Math.hypot(dx,dz);
   if(l<.07)return p;
   vy=Math.max(-11,vy-9.81/60);
   controller.computeColliderMovement(capsule,{x:dx/l*3.15/60,y:(ground?Math.min(vy,-1.85):vy)/60,z:dz/l*3.15/60});
   const m=controller.computedMovement();ground=controller.computedGrounded();if(ground&&vy<0)vy=0;
   body.setNextKinematicTranslation({x:p.x+m.x,y:p.y+m.y,z:p.z+m.z});world.step();
  }
  assert.fail(label+' blocked at '+JSON.stringify(body.translation()));
 }
 walk(7.05,24,'South lane');
 assert.ok(walk(ISLAND_DOCK.x,37.1,'Jetty deck').y>1.05);
 walk(7,16,'Return from dock');walk(7,14.38,'Pen approach');walk(10.4,14.38,'Open pen gate');
 walk(7,14.38,'Leave pen');walk(7,15.35,'Yard path');walk(-7.5,15.35,'House lane');
 assert.ok(walk(-7.5,13.31,'House porch').y>1.27);
 walk(-7.5,15.35,'House lane');
 for(const [x,z] of [[7,15.35],[7.32,19.5],[7.05,23.9],...FISHING_TRAILS[0].points])walk(x,z,'Path from the house to the fishing hamlet');
 assert.ok(walk(FISHING_VILLAGE.x,FISHING_VILLAGE.endZ-.6,'Fishing jetty is walkable').y>1.02);
 walk(FISHING_VILLAGE.x,FISHING_VILLAGE.shoreZ,'Back to the new shore');
 for(const [x,z] of [...FISHING_TRAILS[0].points].reverse().slice(1))walk(x,z,'Return from the fishing hamlet');
 for(const [x,z] of [[7.05,23.9],[7.32,19.5]])walk(x,z,'Return to the house lane');
 walk(7,15.35,'Bridge approach');
 assert.ok(walk(7,5.5,'Bamboo bridge').y>1.12,JSON.stringify(body.translation()));
 assert.ok(walk(7,-2.38,'Market aisle').y<1.01);
 for(const path of [[[4.1,1.45],[1.77,1.44],[-.32,.79],[-1.06,-2.69]],[[10.29,1.46],[12.10,1.52],[13.24,.10],[13.49,-2.08]]]){
  walk(7,1.45,'Market junction');
  for(const [x,z] of [...path,...path.slice(0,-1).reverse()])walk(x,z,'Counter approach '+x+','+z);
 }
 for(const [x,z] of [[7,1.45],[4.1,1.45],[1.77,1.44],[-.32,.79],[-1.39,.25],[-1.50,-.53],[-1.39,.25],[-2.65,.40],[-1.39,.25],[-.32,.79],[1.77,1.44],[4.1,1.45],[7,1.45],[10.29,1.46],[12.10,1.52],[13.24,.10],[14.05,-.25],[13.24,.10],[12.10,1.52],[10.29,1.46],[7,1.45]])walk(x,z,'New west stalls and kerupuk '+x+','+z);
 walk(7,-5.35,'Market back branch');
 for(const [x,z] of [[8.20,-6.50],[8.88,-6.83],[10.88,-6.89],[12.49,-6.91],[13.72,-6.89],[14.22,-5.10],[13.72,-6.89],[12.49,-6.91],[10.88,-6.89],[8.20,-6.50],[7,-5.35]])walk(x,z,'New east vendors '+x+','+z);
 walk(7,1.45,'Return to central aisle');
 assert.ok(walk(7,-11.42,'Open green between market and civic precinct').y<1.1);
 for(const [x,z] of ISLAND_PLAZA_TRAILS[0].points)walk(x,z,'Pasar–alun-alun, lewat sisi masjid '+x+','+z);
 for(const [x,z] of [...ISLAND_PLAZA_TRAILS[0].points].reverse().slice(1,5))walk(x,z,'Ke simpang masjid');
 for(const [x,z] of ISLAND_MOSQUE_ACCESS)walk(x,z,'Jalan ke halaman masjid yang terpisah dari pasar');
 for(const [x,z] of [...ISLAND_MOSQUE_ACCESS].reverse())walk(x,z,'Keluar dari halaman masjid');
 for(const [x,z] of ISLAND_PLAZA_TRAILS[0].points.slice(3))walk(x,z,'Masjid ke alun-alun');
 assert.ok(walk(ISLAND_PLAZA.x,ISLAND_PLAZA.z,'Lapangan alun-alun').y<1);
 walk(13.10,-29.90,'Tepi lapangan');
 for(const [x,z] of ISLAND_PLAZA_TRAILS[2].points.slice(1))walk(x,z,'Pekarangan rumah kepala desa');
 assert.ok(walk(ISLAND_HEAD_HOUSE.x,-33.05,'Naik teras rumah tanpa lompat').y>1.09);
 walk(ISLAND_HEAD_HOUSE.x,-31.93,'Turun dari teras');
 for(const [x,z] of [...ISLAND_PLAZA_TRAILS[2].points].reverse().slice(1))walk(x,z,'Kembali lewat pekarangan');
 walk(ISLAND_PLAZA.x,ISLAND_PLAZA.z,'Kembali ke lapangan');
 for(const [x,z] of ISLAND_CLINIC_TRAIL)walk(x,z,'Alun-alun ke Puskesmas');
 assert.ok(walk(ISLAND_CLINIC.x,ISLAND_CLINIC.z+1.85,'Naik teras Puskesmas tanpa lompat').y> .915);
 for(const [x,z] of [...ISLAND_CLINIC_TRAIL].reverse())walk(x,z,'Puskesmas ke alun-alun');
 walk(ISLAND_PLAZA.x,ISLAND_PLAZA.z,'Kembali dari Puskesmas');
 walk(10.5,-26,'Clear southeast gathering area');
 for(const [x,z] of [...VILLAGE_EAST_LINK].reverse())walk(x,z,'Pintu kedua alun-alun menuju jalur lintas bukit');
 for(const [x,z] of VILLAGE_EAST_LINK)walk(x,z,'Akses timur juga dapat dilalui dari jalur bukit');

 for(const [x,z] of [...ISLAND_PLAZA_TRAILS[0].points].reverse())walk(x,z,'Kembali ke pasar');
 walk(7,1.52,'Market boardwalk');
 for(const [x,z] of [[3.8,1.55],[.5,.86],[-2.7,-2.5],...ISLAND_KAMPUNG_LANES[0].points])walk(x,z,'Kampung barat dari pasar');
 for(const [x,z] of [...ISLAND_KAMPUNG_LANES[0].points].reverse())walk(x,z,'Kampung barat ke jalur utama');
 for(const [x,z] of [[-2.7,-2.5],[.5,.86],[3.8,1.55],[7,1.52],[12,1.56],[15.4,.66],[16.8,-3.1],...ISLAND_KAMPUNG_LANES[2].points])walk(x,z,'Kampung timur dari pasar');
 for(const [x,z] of [...ISLAND_KAMPUNG_LANES[2].points].reverse())walk(x,z,'Kampung timur ke jalur utama');
 for(const [x,z] of [[16.8,-3.1],[15.4,.66],[12,1.56],[7,1.52]])walk(x,z,'Kembali ke pasar');

 for(const [x,z] of [[12,1.56],[15.4,.66],[16.8,-3.1],[18.65,-5.9],[19.85,-8.08],[18.7,-10.5],[18.78,-14.0],[18.54,-19.5],[18.53,-22],[18.80,-25.5]])walk(x,z,'East rice lane');
 assert.ok(body.translation().y>2.2,'rice viewpoint is elevated');
 for(const [x,z] of [[18.53,-22],[18.54,-19.5],[18.78,-14],[18.7,-10.5],[19.85,-8.08],[18.65,-5.9],[16.8,-3.1],[15.4,.66],[12,1.56],[7,1.45],[3.8,1.55],[.5,.86],[-2.7,-2.5],[-5.7,-6.3],[-7.3,-10.9],[-8.25,-13.6],[-11.8,-13.83],[-13.55,-16.25],[-11.9,-19.1],[-12.1,-22.7],[-14.2,-24.2],[ISLAND_HILL.x,ISLAND_HILL.z]])walk(x,z,'Hill approach and ascent');
 assert.ok(body.translation().y>5.2,'hill can be climbed without jumping');
 assert.ok(walk(-16.65,-24.58,'Lookout floor').y>5.5);
 walk(ISLAND_HILL.x,ISLAND_HILL.z,'Lookout exit');
 for(const [x,z] of ISLAND_LAKE_TRAIL.slice(1))walk(x,z,'New lake trail');
 assert.ok(body.translation().y>8.3,'the new rim lookout is above lake level');
 walk(-16.03,-38.10,'Clear of the bench');
 assert.ok(walk(-12.24,-38.10,'Walk onto the widened east bank').y>8.5);
 walk(-16.03,-38.10,'Return across widened land');
 walk(-16.05,-39.70,'Return to the trail tip');
 for(const [x,z] of [...ISLAND_LAKE_TRAIL].reverse().slice(1))walk(x,z,'Return from lake');
 walk(-14.2,-24.2,'Lookout return');
 for(const [x,z] of [[-12.1,-22.7],[-9,-22],[-3,-22.15],[3,-22.10],[9.4,-22],[12.9,-22],[16,-22]])
  walk(x,z,'North loop behind the mosque');
 assert.ok(walk(18.53,-22,'Ramp meets rice bund without jumping').y>1.95);
 for(const [x,z] of [[16,-22],[12.9,-22],[9.4,-22],[3,-22.10],[-3,-22.15],[-9,-22],[-12.1,-22.7]])
  walk(x,z,'North loop is reversible');
 
 }finally{world.free();}
});
