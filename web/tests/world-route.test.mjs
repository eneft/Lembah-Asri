import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveWorldRoute,previousWorldURL} from '../src/world/worldRoute.ts';
test('new world is default, including story and developer entry',()=>{
 for(const q of ['','?bab=pulang','?dev=1','?masterplan=play','?masterplan=play&bab=pulang'])assert.equal(resolveWorldRoute(q),'masterplan-play');
 assert.equal(resolveWorldRoute('?masterplan=1'),'masterplan-overview');
});
test('explicit previous game and legacy diagnostic routes remain intact',()=>{
 for(const q of ['?masterplan=0','?masterplan=0&bab=pulang','?scene=legacy','?scene=home','?terrain=legacy','?view=sungai'])assert.equal(resolveWorldRoute(q),'previous');
 const q=previousWorldURL('?masterplan=play&bab=pulang&dev=1');assert.equal(resolveWorldRoute(q),'previous');assert.equal(new URLSearchParams(q).get('bab'),'pulang');assert.equal(new URLSearchParams(q).get('dev'),'1');
});
test('Duplicate Scene is explicit and does not replace masterplan or legacy',()=>{
 assert.equal(resolveWorldRoute('?scene=duplicate'),'duplicate');
 assert.equal(resolveWorldRoute('?scene=duplicate&mode=play'),'duplicate');
 assert.equal(resolveWorldRoute('?scene=legacy'),'previous');
 assert.equal(resolveWorldRoute('?masterplan=1'),'masterplan-overview');
});
