import test from 'node:test';
import assert from 'node:assert/strict';
import {example,targets,rangeFlags,toScenario} from './patient.js';
import {screen} from './safety.js';
import {reportFile} from './pharmacy-report.js';
import {explainExposure} from './insight.js';
import {simulate} from './pk.js';
import {studyInsight,organWarnings} from './review-lab.js';
import fixtures from './validation/cases.json' with {type:'json'};

test('Every fixed-baseline Shapley sum recovers its synthetic forecast',()=>{
 let n=0;
 for(const id of targets)for(const crcl of [40,65,100])for(const profile of ['usual','slow','fast'])for(const h of [24,48]){
   const c=toScenario({...example(),labs:{crcl}});
   const e=explainExposure(c,id,profile,h);
   const predicted=e.terms.reduce((s,t)=>s+t.delta,e.baseline);
   assert(Math.abs(predicted-e.prediction)<1e-10);
   if(id==='warfarin'||crcl===100)assert.equal(e.terms[0].delta,0);
   if(profile==='usual')assert(e.terms.slice(1).every(t=>t.delta===0));
   const legacy=simulate(id,{condition:'usual',crcl,history:profile});
   assert.equal(legacy.ai[h===24?0:1],e.prediction);
   assert.equal(simulate(id,c).ai,null);
   n++;
 }
 assert.equal(n,54);
});
test('No network estimate for blocked, unspecified or unsupported profiles',()=>{
 const c=toScenario({...example(),allergies:['apixaban']});
 assert.equal(explainExposure(c,'apixaban','usual'),null);
 assert.equal(explainExposure(c,'warfarin','none'),null);
 assert.equal(explainExposure(c,'warfarin','fast',30),null);
 assert.equal(explainExposure(c,'invalid','usual'),null);
});
test('Only explicit laboratory limits set matched numeric flags',()=>{
 const p=example();
 const limits={hgb:13,alt:21,platelets:195,inrLow:2,inr:3,ast:22};
 assert.deepEqual(rangeFlags(p.labs,limits),{hgb:'low',ast:'high',inr:'outside'});
 assert.deepEqual(rangeFlags({hgb:1,alt:500,inr:12},{}),{});
 assert.deepEqual(rangeFlags({hgb:null},limits),{});
 assert.deepEqual(rangeFlags({inr:3.01},limits),{inr:'outside'});
 p.limits=limits;p.labFlags=rangeFlags(p.labs,p.limits);
 const hits=screen(p,'warfarin');
 for(const code of ['LOW_HGB','LIVER_FLAG','INR_FLAG'])assert(hits.some(x=>x.code===code));
 assert(!screen(p,'apixaban').some(x=>x.code==='INR_FLAG'));
});
test('Reported renal instability pauses the curve and 3D scenario for every medicine',()=>{
 const p={...example(),labFlags:{scr:'unstable'}};
 for(const id of targets)assert(simulate(id,toScenario(p)).stop);
});
test('Offline report protects free text and preserves flags, evidence and limits',()=>{
 const payload='<script>window.xt=true</script>';
 const p=example();p.meds[0].regimen=payload;
 p.conditions.push('other');p.otherCondition=payload;
 p.limits={inrLow:2,inr:3};p.labFlags=rangeFlags(p.labs,p.limits);
 const s=reportFile(toScenario(p));
 assert(!s.includes('<script'));assert(s.includes('&lt;script&gt;'));
 assert(s.includes('INR flagged'));assert(s.includes('Lower 2'));assert(s.includes('https://dailymed'));
 for(const name of ['Apixaban','Dabigatran','Warfarin'])assert(s.includes(name));
 assert(!s.includes('Arun'));
});
test('Reports show numeric flags from supplied limits and identify the PK method',()=>{
 const c=toScenario({...example(),limits:{hgb:13}});
 const html=reportFile(c);
 assert.equal(c.patient.labFlags.hgb,'low');
 assert(html.includes('<td>low</td>'));
 assert(html.includes('Reference PK only'));
});
test('Circulation cue prioritises urgent concerns, even when medicines overlap',()=>{
 const p=example();p.conditions.push('bleed');p.meds.push({id:'aspirin',status:'current'});
 const hits=screen(p,'warfarin');assert.equal(organWarnings(hits).blood.level,'urgent');
 assert.equal(organWarnings(hits).stomach.level,'review');
 assert(reportFile(toScenario(p)).includes('Urgent review'));
});
test('Study views suppress unsupported estimates',()=>{
 assert.equal(studyInsight('ist',{outcome:1,example:1,arm:1}),'');
 assert(studyInsight('heart',{heartCase:1,heartArm:0}).includes('log odds'));
 assert.equal(studyInsight('reports',{term:0}),'');
});
test('All three exposures on all 100 fictional fixtures respect every safety pause',()=>{
 let trials=0;
 for(const {id,patient} of fixtures)for(const medicine of targets){
   const hits=screen(patient,medicine);
   const stop=hits.some(x=>['urgent','hold'].includes(x.level));
   const run=simulate(medicine,toScenario(patient));
   assert.equal(!!run.stop,stop,id+' '+medicine);
   for(const x of hits){
     assert.match(x.url,/^https:\/\//);
     assert(['heart','liver','brain','kidney_l','blood','stomach'].includes(x.organ));
   }
   trials++;
 }
 assert.equal(trials,300);
});
