import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {blank,example,toScenario,clinicalContext,renalSummary,targets} from './patient.js';
import {simulate,organEffects,routeState,discussion} from './pk.js';
import {comparePatient,recordDetails} from './case-view.js';
import {summary} from './pk-ui.js';
const data=JSON.parse(readFileSync(new URL('./evidence.json',import.meta.url),'utf8'));
const drug=id=>data.find(d=>d.id===id);
const render=c=>comparePatient(data,c,'apixaban');
const caseWith=changes=>toScenario({...example(),...changes});
test('Independent invented cases never assume review of a blank history',()=>{
 const p=blank();p.meds.push({id:'warfarin',status:'current'});
 assert.equal(blank().meds.length,0);
 for(const id of targets)assert.ok(simulate(id,caseWith({reconciled:false})).stop);
});
test('The entered history replaces synthetic observations and preserves all three PK references',()=>{
 const c=toScenario(example());
 assert.equal(c.crcl,40);assert.equal(renalSummary(c.assessment),'CrCl 44.2 mL/min');
 assert.equal(c.ibu,true);assert.equal(c.greens,true);assert.equal(c.ulcer,true);
 for(const id of targets){
    const r=simulate(id,c);
    assert.equal(r.stop,'');assert.equal(r.ai,null);assert.equal(r.prior,null);
    assert.equal(r.sample(24).body,r.typical(24).body);
    assert.ok(simulate(id,{...c,history:'slow'}).stop);
    assert.ok(simulate(id,{...c,crcl:100}).stop);
    assert(!discussion(c,id).body.includes('Arun'));
    const rows=organEffects(drug(id),c,r,24);
    assert.equal(rows.length,8);
    assert.equal(rows.find(t=>t[0]==='stomach')[4],true);
    assert.match(rows.find(t=>t[0]==='kidney_l')[3],/40 mL/);
    const report=summary(drug(id),c,r);
    assert.match(report,/72 years/);assert.doesNotMatch(report,/Arun|68 years/);
 }
 assert.equal((render(c).match(/class="miniCurve"/g)||[]).length,3);
});
test('A completed course cannot activate an exposure flag',()=>{
 for(const status of ['current','past','uncertain']){
    const c=caseWith({conditions:['af'],meds:[{id:'naproxen',status}]});
    const r=simulate('apixaban',c);
    assert.equal(routeState(r,2,4,c).stomach,status!=='past');
    assert.equal(organEffects(drug('apixaban'),c,r,4)[0][4],status!=='past');
 }
});
test('Missing kidney information, anticoagulant overlap or active bleeding removes all simulated quantities',()=>{
 for(const c of [caseWith({labs:blank().labs}),caseWith({meds:[{id:'apixaban',status:'current'}]}),caseWith({conditions:['af','bleed']})]){
   assert.doesNotMatch(render(c),/miniCurve|data-choice/);
   for(const id of targets){
     const r=simulate(id,c);
     assert.ok(r.stop);assert.equal(r.sample,undefined);
     assert.deepEqual(organEffects(drug(id),c,r,24),[]);
     assert.equal(routeState(r,0,.1,c),null);
     assert.ok(clinicalContext(c,id).includes(r.stop));
   }
 }
});
test('Agent-specific restrictions remove only the appropriate buttons and curves',()=>{
 for(const id of targets){
   const c=caseWith({allergies:[id]}),html=render(c);
   assert.equal(html.includes('data-choice="'+id+'"'),false);
   assert.equal((html.match(/data-choice=/g)||[]).length,2);
   assert.equal((html.match(/class="miniCurve"/g)||[]).length,2);
   assert.match(summary(drug(id),c,simulate(id,c)),/allergy/i);
 }
 const c=caseWith({meds:[{id:'rifampin',status:'current'}]});
 assert.deepEqual(targets.filter(id=>!simulate(id,c).stop),['warfarin']);
});
test('Notes and review-only labs cannot alter modeled amounts',()=>{
 const c=toScenario(example()),edited=caseWith({labs:{...c.patient.labs,alt:300,inr:6.3},meds:[{id:'aspirin',status:'current',regimen:'changed'}]});
 assert.match(recordDetails(edited),/300 U\/L/);
 for(const id of targets)assert.deepEqual(simulate(id,c).sample(24),simulate(id,edited).sample(24));
});
test('Escaped text fields cannot insert markup in records, comparisons or summaries',()=>{
 const payload='<img src=x onerror="alert(1)">';
 const c=caseWith({otherCondition:payload,conditions:['af','other'],meds:[{id:'other',name:payload,status:'past',end:payload,regimen:payload,reason:payload}]});
 for(const text of [recordDetails(c),render(c),summary(drug('warfarin'),c,simulate('warfarin',c))]){
   assert(!text.includes('<img'));assert(text.includes('&lt;img'));
 }
});
