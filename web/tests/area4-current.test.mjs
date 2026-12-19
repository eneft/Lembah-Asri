import {test} from 'node:test';
import assert from 'node:assert/strict';
import {travelSeconds} from '../src/world/konsepLimaAreaCurrent.ts';
import {riverX,waterY} from '../src/world/konsepLimaAreaLayout.ts';

test('flow time increases continuously through the lip, drop and bends',()=>{
 let clock=0;
 for(let row=1;row<=222;row++){
  const z=-25+72*row/222;
  const next=clock+travelSeconds(z-72/222,z);
  assert.ok(Number.isFinite(next)&&next>clock);
  clock=next;
 }
});

test('the current accelerates over the lip and slows in the pool',()=>{
 function speed(z){
  const end=z+.01;
  return Math.hypot(end-z,riverX(end)-riverX(z),waterY(end)-waterY(z))/travelSeconds(z,end);
 }
 assert.ok(speed(-18)>speed(-24));
 assert.ok(speed(-15)>speed(-17));
 assert.ok(speed(-15)>speed(-13));
 assert.ok(speed(-13)>speed(1));
});
