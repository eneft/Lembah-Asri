import assert from 'node:assert/strict';
import test from 'node:test';
import {createStudioDraftGuard} from '../src/world/studioDraftGuard.ts';
import {createStudioObjectHistory} from '../src/world/studioObjectHistory.ts';

test('draft warning follows successful writes, not attempts or stale save revisions',()=>{
 const target=new EventTarget(),status={dataset:{},textContent:'',hasAttribute:()=>false,setAttribute:()=>{}};
 const guard=createStudioDraftGuard(status,target);
 const exit=()=>target.dispatchEvent(new Event('beforeunload',{cancelable:true}));
 assert.equal(exit(),true);assert.equal(status.dataset.draftDirty,'false');
 guard.markDirty();assert.equal(exit(),false);assert.match(status.textContent,/belum disimpan/);
 const old=guard.revision;guard.markDirty();guard.markSaved(old);assert.equal(exit(),false);
 guard.markSaved();assert.equal(exit(),true);assert.equal(status.textContent,'Draf tersimpan');
 guard.markDirty();guard.dispose();assert.equal(exit(),true);
});
test('object history undoes change and add, redoes in order, and drops redo after a new edit',async()=>{
 const history=createStudioObjectHistory(2),state=new Map();
 const apply=async (id,value)=>{if(value===undefined)state.delete(id);else state.set(id,value);};
 history.record({id:'a',before:0,after:1});
 history.record({id:'a',before:1,after:2});
 history.record({id:'asset',before:undefined,after:{scale:1}});
 state.set('a',2);state.set('asset',{scale:1});
 await history.step('undo',apply);assert.equal(state.has('asset'),false);
 await history.step('undo',apply);assert.equal(state.get('a'),1);
 assert.equal(history.canUndo,false);assert.equal(history.canRedo,true);
 await history.step('redo',apply);assert.equal(state.get('a'),2);
 history.record({id:'a',before:2,after:3});assert.equal(history.canRedo,false);
});
test('failed restoration keeps the undo step retryable',async()=>{
 const history=createStudioObjectHistory();
 history.record({id:'import',before:'original',after:'replacement'});
 await assert.rejects(history.step('undo',async()=>{throw Error('Not available');}));
 assert.equal(history.canUndo,true);assert.equal(history.canRedo,false);
});
