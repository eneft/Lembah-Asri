import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createHomeStage, HOME } from '../src/world/homeStage.ts';
import {
  HOME_FOOTPATH_UV, homeFootpathUV, mapHomeFootpathUV
} from '../src/world/homePathUV.ts';

const WALKED = [
  'House entrance footpath',
  'Worn central courtyard',
  'Path from the house gate to the village',
  'Worn earth connection from yard to outside gate'
];
const eps = 2e-6;

test('the 8-metre path UV proposal uses one absolute world X/Z origin', () => {
  assert.equal(HOME_FOOTPATH_UV.tileMetres, 8);
  assert.equal(HOME_FOOTPATH_UV.shaderAttribute, 'pathUV');
  assert.equal(HOME_FOOTPATH_UV.keepsExistingAlbedo, true);
  assert.equal(HOME_FOOTPATH_UV.sourceIsPrevisualization, false);
  assert.deepEqual(homeFootpathUV(HOME.gate.x,HOME.gate.z),{
    u:-2.0625,v:1.125
  });
  assert.deepEqual(homeFootpathUV(-32.5,2.4),{u:-4.0625,v:0.3});
  assert.deepEqual(homeFootpathUV(0,0),{u:0,v:0});
  assert.throws(()=>homeFootpathUV(Number.NaN,9),/finite/);
  assert.throws(()=>homeFootpathUV(-16.5,Infinity),/finite/);
});

test('home entrance, central wear, outer gate all receive identical world-aligned dirt UV',()=>{
  const stage=createHomeStage(false,false,true);
  for(const name of WALKED){
    const mesh=stage.root.getObjectByName(name);
    assert.ok(mesh instanceof THREE.Mesh,name);
    assert.ok(mesh.geometry instanceof THREE.PlaneGeometry);
    const position=mesh.geometry.getAttribute('position');
    const uv=mesh.geometry.getAttribute('uv');
    const existing=mesh.geometry.getAttribute('uv1');
    const staged=mesh.geometry.getAttribute('pathUV');
    assert.ok(existing,'legacy world UV1 stays intact for '+name);
    assert.ok(staged,'staged pathUV missing on '+name);
    assert.equal(staged.count,position.count);
    assert.equal(uv.count,staged.count);
    assert.equal(mesh.userData.footpathUVTileMetres,8);
    assert.equal(mesh.userData.footpathUVAlbedoStaged,true);
    assert.equal(mesh.userData.footpathUVRevision,HOME_FOOTPATH_UV.revision);
    for(let i=0;i<position.count;i++){
      const x=mesh.position.x+position.getX(i);
      const z=mesh.position.z-position.getY(i);
      const {u,v}=homeFootpathUV(x,z);
      assert.ok(Math.abs(staged.getX(i)-u)<eps, name+' U '+i);
      assert.ok(Math.abs(staged.getY(i)-v)<eps, name+' V '+i);
      const legacyScale=20;
      assert.ok(Math.abs(existing.getX(i)-x/legacyScale)<eps,
        'old earth map U must remain intact on '+name);
      assert.ok(Math.abs(existing.getY(i)-z/legacyScale)<eps,
        'old earth map V must remain intact on '+name);
    }
    assert.ok(mesh.material.alphaMap,'old feather mask protected for '+name);
    assert.equal(mesh.material.userData.unifiedHomeGrass,undefined);
    assert.equal(mesh.material.userData.terrainSurface,
      name==='Worn central courtyard'?'soil':'path');
    const before=Array.from(staged.array);
    mapHomeFootpathUV(mesh);
    assert.deepEqual(Array.from(mesh.geometry.getAttribute('pathUV').array),before,
      'stamping again should not accumulate UV transforms');
    assert.equal(mesh.geometry.getAttribute('uv').count,4,
      'do not subdivide collision/renders into unwanted geometry');
  }
});

test('separate overlapping path patches have NO UV resets at their seams',()=>{
  const stage=createHomeStage(false,false,true);
  const entrance=stage.root.getObjectByName('House entrance footpath');
  const worn=stage.root.getObjectByName('Worn central courtyard');
  const outer=stage.root.getObjectByName('Path from the house gate to the village');
  const connector=stage.root.getObjectByName('Worn earth connection from yard to outside gate');
  for(const [a,b,point] of [
    [entrance,worn,[-32.5,5.2]],
    [worn,connector,[-21.6,9]],
    [connector,outer,[-19.3,9]]
  ]){
    // Old gap between the worn patch and the outside gate is now covered by
    // a real feathered, invisible-until-texture-ready connector.
    const world=homeFootpathUV(...point);
    const fromA={u:point[0]/a.userData.footpathUVTileMetres,v:point[1]/a.userData.footpathUVTileMetres};
    const fromB={u:point[0]/b.userData.footpathUVTileMetres,v:point[1]/b.userData.footpathUVTileMetres};
    assert.deepEqual(fromA,world);
    assert.deepEqual(fromB,world);
  }
  assert.ok(connector instanceof THREE.Mesh);
  assert.equal(connector.visible,false,'do not show an unapproved fallback stripe');
  assert.ok(connector.userData.footpathVisualConnector);
  assert.ok(connector.userData.footpathUVBounds.minX<worn.userData.footpathUVBounds.maxX,
    'new feathered connector overlaps the existing worn-yard paint');
  assert.ok(connector.userData.footpathUVBounds.maxX>outer.userData.footpathUVBounds.minX,
    'new feathered connector overlaps the outside gate path');
  assert.equal(outer.userData.footpathUVBounds.minX,-19.5);
  assert.equal(worn.userData.footpathUVBounds.maxX,-21.5);
  assert.equal(connector.renderOrder,4);
  assert.equal(connector.geometry.getAttribute('pathUV').count,4);
});

test('the alternate chapter southern gate uses precisely the same UV transform',()=>{
  const stage=createHomeStage(false,true,true);
  const southern=stage.root.getObjectByName('Footpath through the southern gate');
  assert.ok(southern instanceof THREE.Mesh);
  assert.equal(southern.geometry.getAttribute('pathUV').count,4);
  assert.equal(southern.userData.footpathUVTileMetres,8);
  const mesh=stage.root.getObjectByName('House entrance footpath');
  assert.ok(mesh.geometry.getAttribute('pathUV'));
});

test('UV-only stage does not modify ground, garden, bridge or collision state',()=>{
  const stage=createHomeStage(false,false,true);
  assert.ok(stage.solids.some(s=>s.label==='Childhood home walls'));
  assert.equal(stage.solids.filter(s=>s.label.includes('fence')).length,6);
  assert.ok(stage.root.getObjectByName('West wooden bridge walkway'));
  const clearing=stage.root.getObjectByName('Childhood courtyard - earth clearing');
  assert.equal(clearing.geometry.getAttribute('pathUV'),undefined,
    'garden/sculpted courtyard stays on approved authored texture and collision');
  const shapes=stage.root.children.filter(o=>o.userData.footpathUVRevision);
  assert.equal(shapes.length,WALKED.length);
  assert.ok(shapes.every(p=>p.material.depthWrite===false),
    'old transparent hand-painted feathered edges remain active');
});
