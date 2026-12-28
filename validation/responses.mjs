import assert from 'node:assert/strict';
import {cases,fixtureHash} from './metrics.mjs';
import {codes} from './rules.mjs';
const keys='id,medicine,case_set,codes,outside_scope';
const cell=s=>{
  const v=s.trim().replace(/^"([^"]*)"$/,'$1');
  assert.ok(!v.includes('"'),'Simple CSV cells only');
  return v;
};
// Simple comma-separated files with controlled vocabulary only, no free-text fields.
export function parseSheet(csv){
 const rows=csv.replace(/^\uFEFF/,'').trim().split(/\r?\n/);
 assert.equal(rows.shift().split(',').map(cell).join(','),keys,'Unexpected header');
 const items=new Map();
 for(const line of rows){
    const fields=line.split(',').map(cell);
    assert.equal(fields.length,5,'Expected five fields per row');
    const [id,medicine,tag,answer,scope]=fields;
    const c=cases.find(x=>x.id===id);
    assert.ok(c&&c.medicine===medicine,'Unrecognised case and medicine pair');
    assert.equal(tag,fixtureHash.slice(0,10),'Wrong packet version');
    assert.ok(!items.has(id),'Duplicate '+id);
    assert.ok(answer&&['YES','NO'].includes(scope),id+' has a blank code set or outside-scope response');
    const selected=answer==='NONE'||answer==='DISCUSS'?[]:answer.split('|').map(s=>s.trim());
    assert.ok(selected.every(k=>codes.includes(k)),id+' has a code outside the vocabulary');
    assert.equal(new Set(selected).size,selected.length,id+' repeats a code');
    items.set(id,{selected:new Set(selected),outside:scope==='YES',unresolved:answer==='DISCUSS'});
 }
 assert.equal(items.size,cases.length,'Every case needs a response');
 return items;
}
export function adjudicated(responses){
 const unresolved=[...responses.keys()].filter(k=>responses.get(k).unresolved);
 assert.ok(!unresolved.length,'Adjudication required for '+unresolved.join(', '));
 return new Map([...responses].map(([id,r])=>[id,r.selected]));
}
export function disagreements(left,right){
 const queue=[];
 let same=0,assessed=0;
 for(const {id} of cases){
    const a=left.get(id),b=right.get(id);
    const unresolved=a.unresolved||b.unresolved;
    const issues=a.outside||b.outside;
    let difference=null;
    if(!unresolved){
       assessed++;
       difference=codes.filter(k=>a.selected.has(k)!==b.selected.has(k));
       if(!difference.length)same++;
    }
    if(unresolved||issues||difference?.length)queue.push({id,unresolved,issues,difference});
 }
 return {caseCount:cases.length,assessed,same,exactCodeAgreement:assessed?same/assessed:null,
   message:'Resolve disagreements, DISCUSS entries and issues outside the list before scoring. Reviewers may also agree on an incorrect label.',queue};
}
