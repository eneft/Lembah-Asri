import {test} from 'node:test';
import assert from 'node:assert/strict';
import {diffStudioDraft} from '../src/world/studioCompare.ts';
import {emptyRelease} from '../src/world/studioReleaseData.ts';

const object={x:1,z:2,yaw:0,scale:1};
const defaults={well:object,shed:object};
const mask={x:1,z:2,w:1,h:1,pixels:'gA=='};

test('base diff suppresses identical defaults and editor-only actor',()=>{
 const draft={...emptyRelease(),objects:{well:{...object,y:0,deleted:false},actor:object},terrain:null};
 assert.deepEqual(diffStudioDraft(draft,emptyRelease(),defaults),{objects:{added:[],removed:[],changed:[]},terrain:false,riverPaint:false,contour:false,clips:[]});
});
test('reports added copies, deletions, moved/defaulted props, new masks, and animation slots',()=>{
 const copy='copy:0123456789abcdef:well';
 const live={...emptyRelease(),objects:{well:{...object,x:4}},terrain:mask,clips:{walk:{name:'new',duration:1,tracks:[]}}};
 const draft={...emptyRelease(),objects:{[copy]:object,shed:{...object,deleted:true}},contour:mask,riverPaint:mask};
 const a=structuredClone(draft),b=structuredClone(live);
 assert.deepEqual(diffStudioDraft(draft,live,defaults),{objects:{added:[copy],removed:['shed'],changed:['well']},terrain:true,riverPaint:true,contour:true,clips:['walk']});
 assert.deepEqual(draft,a);assert.deepEqual(live,b);
});
test('detects model and model-animation changes without resaving the draft',()=>{
 const live={...emptyRelease(),objects:{well:{...object,model:'a',clip:'0'}}};
 const from=(well)=>diffStudioDraft({...emptyRelease(),objects:{well}},live,defaults).objects.changed;
 assert.deepEqual(from({...object,model:'a',clip:'0'}),[]);
 assert.deepEqual(from({...object,model:'a',clip:'1'}),['well']);
 assert.deepEqual(from({...object,model:'b',clip:'0'}),['well']);
 assert.deepEqual(from({...object,model:'a',clip:'0',asset:new File(['123'],'bridge.glb')}),['well']);
});

test('missing custom prop is absent, not a bundled layout reset',()=>{
 const id='prop:0123456789abcdef';
 const p={...object,model:'a',height:2};
 assert.deepEqual(diffStudioDraft({...emptyRelease(),objects:{[id]:p}},emptyRelease(),{[id]:p}).objects.added,[id]);
});
