import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HOME_LANDSCAPE, homeLandscapeHeight, homeBoundaryTrees, createHomeLandscapeGround, createHomeBoundaryGrove } from '../src/world/homeLandscape.ts';
import * as THREE from 'three';
import { creekCenterX } from '../src/world/creekCourse.ts';
import { HOME_AREA, resolveSceneArea, inHomeArea, constrainHomePosition } from '../src/world/sceneAreas.ts';

test('home is the default for normal, chapter and scenic views', () => {
  for (const search of ['', '?view=konsep', '?view=sungai', '?chapter=1', '?scene=unknown']) {
    assert.equal(resolveSceneArea(search), 'home');
  }
  assert.equal(resolveSceneArea('?scene=legacy'), 'legacy');
});
test('all approved home arrival points and both creek banks remain inside', () => {
  for (const [x,z] of [[-29.5,7.4],[-32.5,14.6],[-41.3,6.65],[-42.4,10.95],[-50,8.5],[-16.5,9]]) {
    assert.equal(inHomeArea(x,z), true);
    assert.deepEqual(constrainHomePosition(x,z), {x,z});
  }
  assert.equal(inHomeArea(0,0), false);
  assert.equal(inHomeArea(-13,-12), true); // near gate boundary, no village assets
});
test('player capsule cannot leave local floor on any edge', () => {
  const { minX,maxX,minZ,maxZ,playerRadius:r }=HOME_AREA;
  assert.deepEqual(constrainHomePosition(-100,-100), {x:minX+r,z:minZ+r});
  assert.deepEqual(constrainHomePosition(100,100), {x:maxX-r,z:maxZ-r});
});
test('village stages and water are created only in legacy branch', () => {
  const src=readFileSync(new URL('../src/world/Game.ts',import.meta.url),'utf8');
  const local=src.slice(src.indexOf('private addEnvironment()'),src.indexOf('private addBuilding('));
  const start=local.indexOf('if (!isolated) {');
  const end=local.indexOf("const horizon = loadWorldTexture");
  assert.ok(start>=0 && end>start);
  for(const marker of ['createWarungStage()', 'villageStream(this.villageWater)', "'Pasar Desa'", "'Puskesmas'", "'Balai Desa walls'"]){
    assert.ok(local.indexOf(marker)>start && local.indexOf(marker)<end, marker);
  }
  assert.ok(src.includes("this.area === 'home' ? constrainHomePosition"));
  assert.ok(!src.includes('HOME_ORBIT_LIMIT'));
});

test('local landscape has flat playable ground, raised natural edges and open creek',()=>{
  for (const x of [-58,-45.5,-32.5,-22,-12]) for(const z of [-26,-8.45,0,9,24])
    assert.equal(homeLandscapeHeight(x,z),0);
  assert.ok(homeLandscapeHeight(-67,-20)>0);
  assert.equal(homeLandscapeHeight(creekCenterX(-42),-42),0);
  assert.equal(homeLandscapeHeight(-8,9),0);
  const ground=createHomeLandscapeGround();
  assert.equal(ground.geometry.parameters.width,HOME_LANDSCAPE.width);
  assert.ok(ground.geometry.getAttribute('uv1').count>1000);
  assert.equal(HOME_LANDSCAPE.creekEnd-HOME_LANDSCAPE.creekStart,HOME_LANDSCAPE.depth);
});
test('boundary trees are outside gameplay and leave creek and exit unobstructed',()=>{
  const points=homeBoundaryTrees();
  assert.ok(points.length>=16);
  for(const p of points){
    assert.equal(inHomeArea(p.x,p.z),false);
    assert.ok(!(p.x>HOME_AREA.maxX && Math.abs(p.z-9)<6));
    assert.ok(Math.abs(p.x-creekCenterX(p.z))>5);
  }
  const source=new THREE.Group();
  source.add(new THREE.Mesh(new THREE.BoxGeometry(2,5,2),new THREE.MeshBasicMaterial()));
  const grove=createHomeBoundaryGrove(source);
  assert.equal(grove.children[0].count,points.length);
  assert.equal(grove.children[0].geometry,source.children[0].geometry);
  assert.equal(grove.children[0].material,source.children[0].material);
  assert.equal(grove.children[0].castShadow,false);
});


test('outer terrain grows continuously from home collision floor; grass UV is preserved',()=>{
  for(const [x,z,dx,dz] of [
    [-58,-20,-1,0],[-58,20,-1,0],[-30,-26,0,-1],
    [-30,24,0,1],[-12,-9,1,0]
  ]){
    const edge=homeLandscapeHeight(x,z);
    const near=homeLandscapeHeight(x+.1*dx,z+.1*dz);
    const further=homeLandscapeHeight(x+dx,z+dz);
    assert.equal(edge,0,'inside home physics remains unchanged');
    assert.ok(near>=0 && near<.02,'no abrupt raised seam at the yard boundary');
    assert.ok(further>=0 && further<.09,'rise within one metre is gently feathered');
  }
  const mesh=createHomeLandscapeGround();
  const p=mesh.geometry.getAttribute('position');
  const uv=mesh.geometry.getAttribute('uv1');
  assert.equal(p.count,uv.count);
  let elevated=0;
  for(let i=0;i<p.count;i+=43){
    const x=mesh.position.x+p.getX(i);
    const z=mesh.position.z-p.getY(i);
    assert.ok(Math.abs(uv.getX(i)-x/3.5)<.00001,
      'UV1 grass must remain world aligned across old/home terrain');
    assert.ok(Math.abs(uv.getY(i)-z/3.5)<.00001);
    assert.ok(Math.abs(p.getZ(i)-homeLandscapeHeight(x,z))<.00003,
      'sculpted terrain and grass placement share the same height source');
    if(p.getZ(i)>.1)elevated++;
  }
  assert.ok(elevated>5,'real 3D landscape still reaches higher outer hills');
});


test('home scene removes local distance fog without removing sky or meadow LOD',()=>{
  const src=readFileSync(new URL('../src/world/Game.ts',import.meta.url),'utf8');
  const setup=src.slice(src.indexOf("this.scene.background = new THREE.Color(HOME_LANDSCAPE.sky)"),src.indexOf("this.scene.userData.sceneArea = 'home'"));
  assert.match(setup,/this\.scene\.fog\s*=\s*null/);
  assert.doesNotMatch(setup,/new THREE\.Fog/);
  assert.ok(src.includes("textures/sky/pekarangan-pagi.webp"));
  assert.ok(src.includes("textures/sky/awan-berlapis.webp"));
  assert.ok(src.includes('updateSpringMeadow('));
});
