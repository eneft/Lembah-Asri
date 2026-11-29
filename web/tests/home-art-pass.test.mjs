import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  createHomeArtPass, scatterHomeUndergrowth, makeBroadLeafGeometry, makePaintedLeafAlbedo,
  isFrontFoundationExclusionZone
} from '../src/world/homeArtPass.ts';
import { isHomeGroundDetailAllowed } from '../src/world/homeGroundDetails.ts';
import { createHomeStage } from '../src/world/homeStage.ts';

test('understory is deterministic, distributed and does not invade playable routes', () => {
  const one = scatterHomeUndergrowth();
  const two = scatterHomeUndergrowth();
  assert.deepEqual(one, two, 'reloading the scene should not shuffle plants');
  assert.ok(one.length > 15 && one.length < 200,
    'mobile-safe foreground with visible natural gaps');
  assert.ok(one.every(p => isHomeGroundDetailAllowed(p.x, p.z)));
  assert.ok(one.every(p => !isFrontFoundationExclusionZone(p.x, p.z)));
  assert.ok(one.every(p => p.scale > 0.3 && p.scale < 0.7));
  assert.ok(one.every(p => p.hue >= 0 && p.hue <= 1));
  assert.notDeepEqual(scatterHomeUndergrowth(91),one);
});

test('curved broadleaf vegetation has real 3D depth and baked hand-painted colors', () => {
  const geometry = makeBroadLeafGeometry();
  assert.ok(geometry instanceof THREE.BufferGeometry);
  const positions = geometry.getAttribute('position');
  const colors = geometry.getAttribute('color');
  assert.ok(positions.count >= 300 && positions.count <= 360, 'curved leaves use thin subdivided surfaces');
  assert.equal(positions.count, colors.count);
  assert.equal(positions.count, geometry.getAttribute('uv').count, 'all leaves have genuine UV coordinates');
  assert.ok(geometry.boundingSphere.radius > 0.1);
  assert.ok(geometry.boundingSphere.radius < 1.1);
  const ys=Array.from({length:positions.count},(_,i)=>positions.getY(i));
  const xs=Array.from({length:positions.count},(_,i)=>positions.getX(i));
  const zs=Array.from({length:positions.count},(_,i)=>positions.getZ(i));
  assert.ok(Math.max(...ys)>0.4);
  assert.ok(Math.max(...xs)-Math.min(...xs)>0.9);
  assert.ok(Math.max(...zs)-Math.min(...zs)>0.9);
  assert.notEqual(colors.getY(0),colors.getY(3), 'painted root/middle tone differs');
});

test('leaf UV atlas is painted pigment, not a flat vertex tint', () => {
  const map = makePaintedLeafAlbedo();
  assert.equal(map.image.width, 128);
  const pixel = (x,y) => { const i=(y*128+x)*4;return [...map.image.data.slice(i,i+3)]; };
  assert.notDeepEqual(pixel(64,40),pixel(3,40));
  assert.notDeepEqual(pixel(20,40),pixel(20,61));
  const uv = makeBroadLeafGeometry().getAttribute('uv');
  for(let i=0;i<uv.count;i++) {
    assert.ok(uv.getX(i)>=0 && uv.getX(i)<=1);
    assert.ok(uv.getY(i)>=0 && uv.getY(i)<=1);
  }
});

test('banana stalks are curved, textured and placed without blocking the doorway', () => {
  const group = createHomeArtPass();
  const banana = group.getObjectByName('Tall banana clump behind garden side of house');
  assert.ok(banana instanceof THREE.InstancedMesh);
  assert.equal(banana.count, 2, 'preserve the two planted banana clusters');
  assert.equal(banana.castShadow, true);
  assert.equal(banana.material.map.image.width, 128, 'share the painted plant atlas');
  assert.equal(banana.material.toneMapped, false);
  const pos = banana.geometry.getAttribute('position');
  const uv = banana.geometry.getAttribute('uv');
  const colors = banana.geometry.getAttribute('color');
  assert.ok(pos.count > 2500 && pos.count < 6000, 'low-poly layered suckers, not straight rods');
  assert.equal(pos.count, uv.count);
  assert.equal(pos.count, colors.count);
  for (let i = 0; i < pos.count; i++) {
    for (const v of [pos.getX(i), pos.getY(i), pos.getZ(i),
      uv.getX(i), uv.getY(i), colors.getX(i), colors.getY(i), colors.getZ(i)])
      assert.ok(Number.isFinite(v), 'banana vertex values must be finite');
  }
  // The first 9 * 12 * 6 positions form the bent main pseudostem.
  const center = (low, high) => {
    let x = 0, z = 0, n = 0;
    for (let i = 0; i < 9 * 12 * 6; i++) {
      const y = pos.getY(i);
      if (y >= low && y <= high) {
        x += pos.getX(i);
        z += pos.getZ(i);
        n++;
      }
    }
    assert.ok(n > 8);
    return [x / n, z / n];
  };
  const [bx, bz] = center(0, .14);
  const [tx, tz] = center(1.43, 1.59);
  assert.ok(tx - bx > .12, 'adult stem leans instead of rising perfectly straight');
  assert.ok(bz - tz > .05, 'main stem has natural two-axis curvature');
  const matrix = new THREE.Matrix4();
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  banana.getMatrixAt(0, matrix);
  matrix.decompose(p, q, s);
  assert.ok(Math.abs(p.x + 24.85) < .001 && Math.abs(p.z + 7.45) < .001);
  const tall = s.x;
  banana.getMatrixAt(1, matrix);
  matrix.decompose(p, q, s);
  assert.ok(Math.abs(p.x + 24) < .001 && Math.abs(p.z + 7.15) < .001);
  assert.ok(tall > s.x * 1.5, 'adult and child clumps must differ in height');
});

test('production environment pass is actual instanced 3D foliage and UV-textured stones', () => {
  const group = createHomeArtPass();
  assert.equal(group.name,'Lembah Asri hand-painted 3D environment art pass');
  const batches = [];
  group.traverse(o => { if (o.isMesh) batches.push(o); });
  assert.equal(batches.length,10,'six foliage and four stone batches');
  assert.ok(batches.every(o => o instanceof THREE.InstancedMesh));
  const shrubs=group.getObjectByName('Natural shrubs around childhood home');
  const understory=group.getObjectByName('Natural varied understory meadow');
  const palms=group.getObjectByName('Tall tropical foliage behind home');
  assert.ok(shrubs && understory && palms);
  assert.ok(shrubs.count>=12);
  assert.ok(shrubs.count<18, 'dense front-foundation shrubs removed');
  assert.equal(understory.count,scatterHomeUndergrowth().length);
  assert.equal(palms.count,2);
  assert.equal(group.getObjectByName('Tall banana clump behind garden side of house').count,2);
  assert.equal(group.getObjectByName('Pink courtyard blossoms').count,50);
  assert.ok(shrubs.castShadow && palms.castShadow);
  assert.ok(!understory.castShadow,'understory should not tax iPhone shadow passes');
  assert.equal(shrubs.material.toneMapped,false);
  assert.equal(shrubs.material.vertexColors,true);
  assert.equal(shrubs.material.side,THREE.DoubleSide);
  assert.ok(shrubs.instanceColor);
  assert.ok(shrubs.material.map instanceof THREE.DataTexture);
  assert.equal(shrubs.material.map.colorSpace, THREE.SRGBColorSpace);
  assert.equal(shrubs.material.map.image.width, 128);
  assert.equal(shrubs.material.map, understory.material.map, 'all foliage shares one small atlas');
  const stones=group.children.filter(o=>o.name.startsWith('Naturally shaped textured stepping stones'));
  assert.equal(stones.length,4);
  assert.equal(stones.reduce((n,s)=>n+s.count,0),10);
  assert.ok(stones.every(s=>s.material.map instanceof THREE.DataTexture));
  assert.ok(stones.every(s=>!s.castShadow && !s.receiveShadow));
  for(let variant=0;variant<4;variant++){
    const geometry=stones[variant].geometry;
    const uv=geometry.getAttribute('uv');
    const minU=(variant%2)*.5+.034,maxU=(variant%2)*.5+.467;
    const minV=Math.floor(variant/2)*.5+.034,maxV=Math.floor(variant/2)*.5+.467;
    for(let i=0;i<uv.count;i++){
      assert.ok(uv.getX(i)>=minU && uv.getX(i)<=maxU);
      assert.ok(uv.getY(i)>=minV && uv.getY(i)<=maxV);
    }
  }
});

test('visual-only update retains house/well, stepping stones are not collision blockers', () => {
  const stage=createHomeStage(false);
  assert.ok(stage.root.getObjectByName('Lembah Asri hand-painted 3D environment art pass'));
  assert.ok(stage.root.getObjectByName('Old village well stone rim'));
  assert.ok(stage.root.getObjectByName('Worn central courtyard'));
  assert.ok(stage.solids.some(s=>s.label==='Childhood home walls'));
  assert.ok(stage.solids.some(s=>s.label==='Old village well'));
  assert.ok(stage.solids.every(s=>!s.label.includes('undergrowth')));
  assert.ok(stage.solids.every(s=>!s.label.includes('stepping')));
  assert.ok(!stage.root.getObjectByName('Farm crops'));
});
