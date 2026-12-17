import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as T from 'three';
import {fitStudioModel} from '../src/world/studioModelKit.ts';

test('fitted GLBs cast opaque wood and alpha-cutout leaf shadows without mutating the source',()=>{
 const root=new T.Group(), g=new T.BoxGeometry();
 const wood=new T.Mesh(g,new T.MeshStandardMaterial());
 const alphaMap=new T.Texture();
 const leaf=new T.Mesh(g,new T.MeshStandardMaterial({map:alphaMap,alphaTest:.45,side:T.DoubleSide}));
 const glass=new T.Mesh(g,new T.MeshStandardMaterial({transparent:true,opacity:.45}));
 const unlit=new T.Mesh(g,new T.MeshBasicMaterial());
 for(const [m,name] of [[wood,'wood'],[leaf,'leaf'],[glass,'glass'],[unlit,'unlit']]){m.name=name;root.add(m);}
 const kit=fitStudioModel({root,bounds:new T.Box3().setFromObject(root),clips:[]},{id:'tree',label:'Beringin',anchor:new T.Group(),height:5});
 const fitted=k=>kit.root.getObjectByName(k);
 assert.equal(fitted('wood').castShadow,true);
 assert.equal(fitted('wood').receiveShadow,true);
 assert.equal(fitted('leaf').castShadow,true);
 assert.equal(fitted('leaf').receiveShadow,true);
 assert.equal(fitted('leaf').material.alphaTest,.45);
 assert.equal(fitted('leaf').material.map,alphaMap);
 assert.equal(fitted('leaf').material.side,T.DoubleSide);
 assert.equal(fitted('glass').castShadow,false);
 assert.equal(fitted('unlit').receiveShadow,false);
 assert.equal(leaf.castShadow,false);
 assert.equal(wood.receiveShadow,false);
});
