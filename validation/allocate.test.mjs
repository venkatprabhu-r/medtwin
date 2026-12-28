import test from 'node:test';
import assert from 'node:assert/strict';
import {cases} from './metrics.mjs';
import {targets} from './rules.mjs';
import {allocate,scheduleCSV,slots,defaultSeed} from './allocate.mjs';

test('Two arms with 100 cases each, distinct reviewers and no repeated case in a slot',()=>{
 for(const seed of [defaultSeed,0,1,761,4294967295]){
   const rows=allocate(seed);
   assert.equal(rows.length,200);
   let crossPeriod=0;
   const pairs=new Set();
   for(const c of cases){
      const tasks=rows.filter(r=>r.id===c.id);
      assert.equal(tasks.length,2);
      const control=tasks.find(r=>r.arm==='control'),assisted=tasks.find(r=>r.arm==='assisted');
      assert.ok(control&&assisted);
      assert.notEqual(control.slot,assisted.slot);
      pairs.add(control.slot+'-'+assisted.slot);
      assert.ok(tasks.every(r=>r.medicine===c.medicine));
      if(control.period!==assisted.period)crossPeriod++;
   }
   assert.equal(crossPeriod,50);assert.equal(pairs.size,90);
   for(const [s,slot] of slots.entries()){
      const tasks=rows.filter(r=>r.slot===slot);
      assert.equal(tasks.length,20);assert.equal(new Set(tasks.map(r=>r.id)).size,20);
      for(const period of [1,2]){
         const group=tasks.filter(r=>r.period===period);
         assert.deepEqual(group.map(r=>r.position),[1,2,3,4,5,6,7,8,9,10]);
         assert.ok(group.every(r=>r.arm===((s+period)%2?'control':'assisted')));
         assert.deepEqual(targets.map(m=>group.filter(r=>r.medicine===m).length).sort(),[3,3,4]);
      }
   }
 }
});
test('Scheduling is reproducible, blind to the answer key and contains no filled outcomes',()=>{
 const a=allocate();
 assert.deepEqual(a,allocate(defaultSeed));
 assert.notDeepEqual(a.map(r=>r.id),allocate(defaultSeed+1).map(r=>r.id));
 for(const seed of [-1,0.5,NaN,4294967296])assert.throws(()=>allocate(seed));
 const csv=scheduleCSV(a);
 assert.equal(csv.trim().split('\r\n').length,201);
 assert.equal(csv.split('\r\n')[0],'slot,period,position,arm,id,medicine,case_set,seed,elapsed_seconds,codes,outside_scope,usability_1_5');
 assert.ok(csv.trim().split('\r\n').slice(1).every(s=>s.endsWith(',,,,')));
 assert.doesNotMatch(csv,/ACTIVE_BLEED|expected|firstname|surname|email|prediction/i);
});
