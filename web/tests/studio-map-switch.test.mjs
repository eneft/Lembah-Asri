import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {STUDIO_MAPS,studioDraftDatabase,islandStudioCopySource} from '../src/world/studioMaps.ts';
import {studioCopySource} from '../src/world/studioReleaseData.ts';
import {copyStudioSlot} from '../src/world/masterplanStudioSlots.ts';
import {createIslandPlacementSlot,islandStudioObjectId} from '../src/world/duplicateIslandStudio.ts';
import {mountFishingVillage} from '../src/world/duplicateFishingVillage.ts';

test('the two Studio destinations and their drafts are separate, with the legacy draft key untouched',()=>{
 const base='https://example.test/game/';
 const main=new URL(STUDIO_MAPS[0].href,base),old=new URL(STUDIO_MAPS[1].href,base);
 assert.equal(main.searchParams.get('masterplan'),'1');
 assert.equal(old.searchParams.get('scene'),'duplicate');assert.equal(old.searchParams.get('map'),'konsep-lama');
 for(const url of [main,old])assert.equal(url.searchParams.get('studio'),'1');
 assert.equal(studioDraftDatabase('baru'),'lembah-asri-studio-v1');
 assert.notEqual(studioDraftDatabase('baru'),studioDraftDatabase('lama'));
});
test('the house and its authored inclined ramp move together while copies keep separate transforms',()=>{
 const placement={asset:'Rumah_Limasan',x:-7.5,y:0,z:10.8,yaw:.4,scale:1,sx:1,sz:1};
 const scene=new T.Scene(),model=new T.Group();
 model.position.set(placement.x,placement.y,placement.z);model.rotation.y=placement.yaw;
 model.add(new T.Mesh(new T.BoxGeometry(4,2,4)));scene.add(model);
 const seen=new Map(),id=islandStudioObjectId(placement,seen);
 assert.notEqual(id,islandStudioObjectId(placement,seen));
 scene.updateMatrixWorld(true);const before=model.matrixWorld.clone();
 const slot=createIslandPlacementSlot(model,placement,id,[{type:'box',center:[0,.3,3],halfExtents:[.8,.05,.6],rotation:[.2,0,0,Math.sqrt(.96)]}]);
 scene.updateMatrixWorld(true);assert.deepEqual(model.matrixWorld.elements,before.elements);
 const oldRamp=slot.authoredSolids(id,slot.anchor)[0];
 slot.anchor.position.add(new T.Vector3(4,.5,2));const newRamp=slot.authoredSolids(id,slot.anchor)[0];
 assert.deepEqual(newRamp.rotation,oldRamp.rotation);
 assert.ok(Math.abs(newRamp.x-oldRamp.x-4)<1e-9);assert.ok(Math.abs(newRamp.y-oldRamp.y-.5)<1e-9);assert.ok(Math.abs(newRamp.z-oldRamp.z-2)<1e-9);
 const copyId='copy:1234567890abcdef:'+id;
 assert.equal(islandStudioCopySource(copyId),id);assert.equal(studioCopySource(copyId),undefined);
 const copy=copyStudioSlot(copyId,slot);copy.anchor.rotation.y=slot.anchor.rotation.y;copy.anchor.position.x+=7;
 assert.ok(Math.abs(copy.authoredSolids(copyId,copy.anchor)[0].x-newRamp.x-7)<1e-9);
});
test('the four fishing houses expose their own original collider and visual',()=>{
 const scene=new T.Scene(),{houses,hit}=mountFishingVillage(scene);
 assert.equal(houses.length,4);assert.equal(new Set(houses.map(p=>p.visual)).size,4);
 assert.ok(houses.every(({visual,hit:h})=>hit.includes(h)&&visual.position.x===h.x&&visual.position.z===h.z));
});
