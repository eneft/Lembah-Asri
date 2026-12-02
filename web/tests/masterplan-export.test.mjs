import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {PLAN} from '../src/world/masterplanLayout.ts';
import {masterplanExportUV,exportSurfaceGeometry} from '../src/world/masterplanExport.ts';
test('export UV spans the world north-to-south, preserves deformed vertices and original geometry',()=>{
 const b=PLAN.bounds;
 assert.deepEqual(masterplanExportUV(b.minX,b.minZ,b),[0,1]);
 assert.deepEqual(masterplanExportUV(b.maxX,b.maxZ,b),[1,0]);
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([b.minX,4,b.minZ,b.maxX,0,b.maxZ,(b.minX+b.maxX)/2,.42,(b.minZ+b.maxZ)/2],3));g.setIndex([0,1,2]);
 const e=exportSurfaceGeometry(g,b);
 assert.deepEqual([...e.attributes.uv.array],[0,1,1,0,.5,.5]);
 assert.deepEqual([...e.attributes.position.array],[...g.attributes.position.array]);
 assert.deepEqual([...e.index.array],[0,1,2]);assert.equal(g.getAttribute('uv'),undefined);
});
