import test from 'node:test';
import assert from 'node:assert/strict';
import {cases} from './metrics.mjs';
import {targets} from './rules.mjs';
import {allocate,scheduleCSV,slots,arms,fields,defaultSeed} from './allocate.mjs';

test('Each case goes to three different reviewers, one per arm, with balanced periods',()=>{
 for(const seed of [defaultSeed,0,1,761,4294967295]){
   const rows=allocate(seed);
   assert.equal(rows.length,300);
   for(const c of cases){
      const tasks=rows.filter(r=>r.id===c.id);
      assert.equal(tasks.length,3);
      assert.deepEqual(new Set(tasks.map(r=>r.arm)),new Set(arms));
      assert.equal(new Set(tasks.map(r=>r.slot)).size,3);
      assert.ok(tasks.every(r=>r.medicine===c.medicine));
   }
   const orders=new Map();
   for(const slot of slots){
      const tasks=rows.filter(r=>r.slot===slot);
      assert.equal(tasks.length,25);
      assert.equal(new Set(tasks.map(r=>r.id)).size,25);
      const order=[];
      for(const period of [1,2,3]){
         const group=tasks.filter(r=>r.period===period);
         assert.ok([8,9].includes(group.length));
         assert.deepEqual(group.map(r=>r.position),group.map((_,i)=>i+1));
         assert.ok(group.every(r=>r.arm===group[0].arm));
         order.push(group[0].arm);
         assert.ok(targets.every(m=>[2,3].includes(group.filter(r=>r.medicine===m).length)));
      }
      assert.equal(new Set(order).size,3);
      const sequence=order.join('/');
      orders.set(sequence,(orders.get(sequence)||0)+1);
   }
   assert.equal(orders.size,6);
   assert.ok([...orders.values()].every(n=>n===2));
   for(const period of [1,2,3]){
      assert.equal(rows.filter(r=>r.period===period).length,100);
      for(const arm of arms)assert.equal(new Set(rows.filter(r=>r.period===period&&r.arm===arm).map(r=>r.slot)).size,4);
   }
 }
});
test('Scheduling is reproducible, blind to the answer key and contains no filled outcomes',()=>{
 const a=allocate();
 assert.deepEqual(a,allocate(defaultSeed));
 assert.notDeepEqual(a.map(r=>r.id),allocate(defaultSeed+1).map(r=>r.id));
 for(const seed of [-1,0.5,NaN,4294967295+1])assert.throws(()=>allocate(seed));
 const csv=scheduleCSV(a);
 assert.equal(csv.trim().split('\r\n').length,301);
 assert.ok(csv.trim().split('\r\n').slice(1).every(s=>s.endsWith(','.repeat(fields.length))));
 assert.doesNotMatch(csv,/ACTIVE_BLEED|expected|firstname|surname|email|prediction/i);
});
