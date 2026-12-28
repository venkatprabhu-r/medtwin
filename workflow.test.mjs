import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cases} from './validation/metrics.mjs';
import {example,targets,toScenario,renalSummary,renalCaveat,adjacentPreset,
        suppliedFlagsFor,labFlagsFor,flagSource,flagIssues} from './patient.js';
import {inducerIds} from './case-rules.js';
import {recordDetails,comparePatient} from './case-view.js';
import {screen} from './safety.js';

const evidence=JSON.parse(readFileSync(new URL('./evidence.json',import.meta.url),'utf8'));
const codes=(p,id)=>screen(p,id).filter(x=>x.level!=='info').map(x=>x.code).sort();
const clean=()=>({...example(),meds:[],conditions:['af'],greens:false});
function renalCase(p,entry){
 return toScenario({...p,labs:{...p.labs,scr:null,crcl:null,...entry}});
}
const boundaries=[
 // These ratios were on the wrong side of cutoffs with ordinary floating point products.
 ['female',52,54,1.87,30,null,40,40],
 ['male',46,54,2.35,30,null,40,40],
 ['male',50,52,1.30,50,40,65,65],
 ['male',44,63,1.05,80,65,100,100],
 ['male',44,54,0.60,120,100,100,null]
];
test('Calculated and direct renal entry agree below, at and above exact decimal thresholds',()=>{
 for(const [sex,age,weight,scr,cut,below,at,above] of boundaries){
   const p={...clean(),sex,age,weight,height:162};
   for(const [side,expected] of [[-1,below],[0,at],[1,above]]){
     const fromLab=renalCase(p,{scr:scr-side*1e-9});
     const direct=renalCase(p,{crcl:cut+side*1e-9});
     for(const c of [fromLab,direct]){
       const a=c.assessment;
       assert.equal(Math.sign(a.clearance-cut),side);
       assert.equal(a.anchor,expected);
       assert.equal(!!a.stop,expected===null);
       const display=side===0?cut.toFixed(1):(side<0?'<':'>')+cut;
       assert.equal(renalSummary(a),'CrCl '+display+' mL/min');
       for(const id of targets){
         const r=codes(c.patient,id);
         assert.equal(r.includes('RENAL_RANGE'),expected===null);
         assert.equal(r.includes('RENAL_REVIEW'),expected===40||expected===65);
       }
     }
   }
 }
});
test('BMI equality does not inadvertently exclude the estimate',()=>{
 const p={...clean(),height:138,weight:76.176};
 const a=renalCase(p,{scr:1}).assessment;
 assert.equal(a.bmi,40);
 assert.equal(a.stop,'');
 assert.equal(renalCase({...p,weight:76.17601},{scr:1}).assessment.clearance,null);
});
test('Apixaban criterion prompts respect exact age, weight and creatinine inputs',()=>{
 const check=(age,weight,scr)=>codes({...clean(),age,weight,labs:{...clean().labs,scr}},'apixaban').includes('APIXABAN_CRITERIA');
 assert.equal(check(79,60.0001,1.49999),false);
 assert.equal(check(80,60.0001,1.49999),true);
 assert.equal(check(79,60,1.49999),true);
 assert.equal(check(79,60.0001,1.5),true);
 assert.equal(check(81,59.9999,1.50001),true);
});
test('Only supported comparisons near a band edge include adjacent reference values',()=>{
 const p=clean(),display=c=>comparePatient(evidence,c,'dabigatran');
 for(const [crcl,adjacent] of [[49.9,65],[50,40],[79.9,100],[80,65]]){
   const c=renalCase(p,{crcl});
   assert.equal(adjacentPreset(c.assessment),adjacent);
   assert.match(renalCaveat(c.assessment),/abrupt/);
   assert.match(display(c),new RegExp('Dashed · '+adjacent+' mL/min'));
   assert.match(display(c),/Same curve at/);
   assert.doesNotMatch(display(renalCase({...p,conditions:['af','bleed']},{crcl})),/Dashed|miniCurve/);
 }
 for(const crcl of [30,120])assert.match(renalCaveat(renalCase(p,{crcl}).assessment),/pauses/);
 assert.doesNotMatch(display(renalCase(p,{crcl:65})),/Dashed|abrupt/);
});
test('All fixed cases preserve intended codes through editable flag mapping',()=>{
 for(const {id,medicine,patient,expected} of cases){
   const p=structuredClone(patient);
   p.suppliedFlags=suppliedFlagsFor(p);
   if(p.labFlags.scr==='unstable'&&!p.conditions.includes('unstable'))p.conditions.push('unstable');
   p.labFlags={};
   p.labFlags=labFlagsFor(p);
   assert.deepEqual(flagIssues(p),{},id);
   assert.deepEqual(codes(toScenario(p).patient,medicine),[...expected].sort(),id);
 }
});
test('A copied interpretation survives revision, a computed one clears on correction',()=>{
 const base=clean();
 const marked=toScenario({...base,suppliedFlags:{hgb:'low',inr:'outside'}});
 assert.equal(flagSource(marked.patient,'hgb'),'Supplied');
 assert.match(recordDetails(marked),/low · Supplied/);
 assert.ok(codes(marked.patient,'warfarin').includes('INR_FLAG'));
 const both=toScenario({...marked.patient,limits:{hgb:13,inrLow:2,inr:3}});
 assert.equal(flagSource(both.patient,'hgb'),'Supplied + numeric limit');
 assert.deepEqual(flagIssues(both.patient),{});
 const numeric=toScenario({...both.patient,suppliedFlags:{}});
 assert.equal(flagSource(numeric.patient,'hgb'),'Numeric limit');
 const restored=toScenario({...numeric.patient,labs:{...numeric.patient.labs,hgb:13,inr:2}});
 assert.deepEqual(restored.patient.labFlags,{});
 assert.equal(flagSource(restored.patient,'hgb'),'');
 assert.deepEqual(codes(restored.patient,'warfarin'),codes(base,'warfarin'));
});
test('Missing, conflicting or reversed evidence never authorises the simulated comparison',()=>{
 const p=clean();
 for(const patch of [
   {suppliedFlags:{hgb:'low'},labs:{...p.labs,hgb:null}},
   {suppliedFlags:{hgb:'low'},limits:{hgb:12}},
   {suppliedFlags:{inr:'outside'},limits:{inr:2,inrLow:1}},
   {suppliedFlags:{ast:'low'}},
   {limits:{inr:2,inrLow:2}}
 ]){
   const c=toScenario({...p,...patch});
   assert.ok(Object.keys(flagIssues(c.patient)).length);
   for(const id of targets)assert.ok(c.assessment.drugs[id].stop);
 }
});
test('All structured inducer exposures pause both supported direct anticoagulant curves',()=>{
 for(const id of inducerIds)for(const status of ['current','uncertain','past']){
   const a=toScenario({...clean(),meds:[{id,status}]}).assessment;
   assert.equal(!!a.drugs.apixaban.stop,status!=='past');
   assert.equal(!!a.drugs.dabigatran.stop,status!=='past');
   assert.equal(a.drugs.warfarin.stop,'');
   assert.equal(a.drugs.warfarin.notes.some(x=>x.includes('CYP')),status!=='past');
 }
});
