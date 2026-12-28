import assert from 'node:assert/strict';
import test from 'node:test';
import {example,targets,toScenario} from './patient.js';
import {screen} from './safety.js';
import {simulate,profiles} from './pk.js';
import {reportFile} from './pharmacy-report.js';
import {referenceTable} from './clinical/reference-view.js';
import warfarin from './clinical/warfarin-landmark.json' with {type:'json'};
import data from './clinical/reference-pk.json' with {type:'json'};

test('Each listed inducer triggers the intended review only for current or uncertain exposure',()=>{
 for(const id of ['rifampin','carbamazepine','phenytoin','stjohnswort']){
  for(const status of ['current','uncertain','past'])for(const candidate of targets){
   const p={...example(),meds:[{id,status}]};
   const hit=screen(p,candidate).find(x=>x.code===(candidate==='warfarin'?'WARFARIN_CYP':'DOAC_INDUCER'));
   assert.equal(!!hit,status!=='past');
   if(hit)assert.equal(hit.level,candidate==='warfarin'?'review':'hold');
   assert.equal(!!simulate(candidate,toScenario(p)).stop,status!=='past'&&candidate!=='warfarin');
  }
 }
});
test('Printable comparison discloses supplied interpretations without inventing limits',()=>{
 const p=example();p.suppliedFlags={hgb:'low'};
 const s=reportFile(toScenario(p));
 assert(s.includes('<td>low</td><td>Supplied</td>'));
 assert(s.includes('Haemoglobin flagged low'));
});
test('Measured profile comparison tracks released reference parameters and counts',()=>{
 for(const [k,[ka,half]] of Object.entries(data.references)){
  assert.equal(ka,profiles[k].ka);assert.equal(half,profiles[k].ref);
 }
 assert.equal(data.results.reduce((n,x)=>n+x.samples,0),70);
 assert.equal(data.units,'ng/mL');
 assert.equal(warfarin.units,'mg/L');
 assert.equal(warfarin.ka,profiles.warfarin.ka);
 assert.equal(warfarin.referenceHalfLifeHours,profiles.warfarin.ref);
 assert.equal(warfarin.samples,warfarin.profiles*2);
 assert(referenceTable().includes(warfarin.mae.toFixed(3)));
 const t=referenceTable();
 for(const x of data.results)assert(t.includes(x.mae.toFixed(2)));
});
