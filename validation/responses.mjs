import assert from 'node:assert/strict';
import {cases,fixtureHash} from './metrics.mjs';
import {codes} from './rules.mjs';
export const severityOptions=['URGENT','MAJOR','ROUTINE'];
export const actionOptions=['ESCALATE','CLARIFY','MONITOR','REVIEW','OTHER'];
export const keys='id,medicine,case_set,codes,severity,action,outside_scope';
export const cell=s=>{
 const v=s.trim().replace(/^"([^"]*)"$/,'$1');
 assert.ok(!v.includes('"'),'Simple CSV cells only');
 return v;
};
// The three pipe-delimited lists are aligned by position. No narrative or identifiers.
export function response(id,answer,severity,action,scope,allowDiscuss=true){
 assert.ok(answer&&severity&&action&&['YES','NO'].includes(scope),id+' has a blank or invalid response');
 const empty=answer==='NONE'||(allowDiscuss&&answer==='DISCUSS');
 const selected=empty?[]:answer.split('|');
 assert.ok(selected.every(k=>codes.includes(k)),id+' has a code outside the vocabulary');
 assert.equal(new Set(selected).size,selected.length,id+' repeats a code');
 const mapping=(values,valid)=>{
   if(empty){
     assert.equal(values,'NA',id+' requires NA for NONE or DISCUSS');
     return new Map();
   }
   const v=values.split('|');
   assert.equal(v.length,selected.length,id+' requires a severity and action per code');
   assert.ok(v.every(k=>valid.includes(k)),id+' has an invalid severity or action');
   return new Map(selected.map((key,i)=>[key,v[i]]));
 };
 return {selected:new Set(selected),outside:scope==='YES',unresolved:answer==='DISCUSS',
    severity:mapping(severity,severityOptions),action:mapping(action,actionOptions)};
}
export function parseSheet(csv){
 const rows=csv.replace(/^\uFEFF/,'').trim().split(/\r?\n/);
 assert.equal(rows.shift().split(',').map(cell).join(','),keys,'Unexpected header');
 const items=new Map();
 for(const line of rows){
    const fields=line.split(',').map(cell);
    assert.equal(fields.length,7,'Expected seven fields per row');
    const [id,medicine,tag,answer,severity,action,scope]=fields;
    const c=cases.find(x=>x.id===id);
    assert.ok(c&&c.medicine===medicine,'Unrecognised case and medicine pair');
    assert.equal(tag,fixtureHash.slice(0,10),'Wrong packet version');
    assert.ok(!items.has(id),'Duplicate '+id);
    items.set(id,response(id,answer,severity,action,scope));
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
    let difference=null,interpretation=[];
    if(!unresolved){
       assessed++;
       difference=codes.filter(k=>a.selected.has(k)!==b.selected.has(k));
       interpretation=codes.filter(k=>a.selected.has(k)&&b.selected.has(k)&&
         (a.severity.get(k)!==b.severity.get(k)||a.action.get(k)!==b.action.get(k)));
       if(!difference.length)same++;
    }
    if(unresolved||issues||difference?.length||interpretation.length)queue.push({id,unresolved,issues,difference,interpretation});
 }
 return {caseCount:cases.length,assessed,same,exactCodeAgreement:assessed?same/assessed:null,
   message:'Resolve discrepancies in codes, severity, action, DISCUSS entries and issues outside the list before scoring. Reviewers may agree on an incorrect label.',queue};
}
