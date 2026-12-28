// Locked schedule checks and descriptive, case-matched contrasts only.
// No model-predicted alert or programmatic test expectation is used as a clinical reference.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {allocate,arms,taskKeys,fields} from './allocate.mjs';
import {cases} from './metrics.mjs';
import {adjudicated,cell,parseSheet,response} from './responses.mjs';

export function parsePilot(csv,seed){
 const lines=csv.replace(/^\uFEFF/,'').trim().split(/\r?\n/);
 const header=[...taskKeys,...fields];
 assert.equal(lines.shift().split(',').map(cell).join(','),header.join(','),'Unexpected header');
 const design=allocate(seed);
 assert.equal(lines.length,design.length,'Keep all 300 rows, including unfinished assignments');
 const expected=new Map(design.map(x=>[x.slot+'/'+x.period+'/'+x.position,x]));
 const records=[];
 for(const line of lines){
   const cells=line.split(',').map(cell);
   assert.equal(cells.length,header.length,'Unexpected task fields');
   const [slot,period,position]=cells;
   const key=slot+'/'+period+'/'+position;
   const task=expected.get(key);
   assert.ok(task&&taskKeys.every((k,j)=>String(task[k])===cells[j]),'Duplicate or changed assignment. Check case, medicine, seed, order and arm.');
   expected.delete(key);
   const answers=cells.slice(taskKeys.length);
   if(answers.every(x=>!x)){
     records.push({...task,answer:null});
     continue;
   }
   const [seconds,codes,severity,action,outside,ease]=answers;
   assert.ok(/^\d+(\.\d+)?$/.test(seconds)&&Number.isFinite(+seconds)&&+seconds>0,'Require positive elapsed time or an entirely blank response');
   assert.ok(/^[1-5]$/.test(ease),'Require a rating of 1 to 5');
   const answer=response(task.id,codes,severity,action,outside,false);
   records.push({...task,answer,seconds:+seconds,ease:+ease});
 }
 assert.ok(records.some(r=>r.answer),'No completed review tasks');
 return records;
}
const sum=values=>values.reduce((a,b)=>a+b,0);
const mean=values=>values.length?sum(values)/values.length:null;
function median(values){
 const v=[...values].sort((a,b)=>a-b);
 return !v.length?null:(v[Math.floor((v.length-1)/2)]+v[Math.floor(v.length/2)])/2;
}
function score(reference,row){
 const actual=row.answer;
 if(!actual)return null;
 const truth=[...reference.selected];
 const found=truth.filter(code=>actual.selected.has(code));
 const urgent=truth.filter(code=>reference.severity.get(code)==='URGENT');
 return {
   recall:truth.length?found.length/truth.length:null,
   extra:actual.selected.size-found.length,
   urgent:urgent.length,
   missedUrgent:urgent.filter(code=>!actual.selected.has(code)).length,
   lowerPriority:urgent.filter(code=>actual.selected.has(code)&&actual.severity.get(code)!=='URGENT').length,
   matchedAction:found.filter(code=>actual.action.get(code)===reference.action.get(code)).length,
   found:found.length,
   outside:actual.outside,seconds:row.seconds,ease:row.ease
 };
}
export function describe(consensusCSV,pilotCSV,seed){
 const refs=parseSheet(consensusCSV);
 adjudicated(refs);
 const rows=parsePilot(pilotCSV,seed);
 const scores=new Map(rows.map(r=>[r.id+'/'+r.arm,score(refs.get(r.id),r)]));
 const positive=cases.filter(c=>refs.get(c.id).selected.size).length;
 function summary(selection){
   const obs=selection.map(x=>scores.get(x.id+'/'+x.arm)).filter(Boolean);
   const positiveObs=obs.filter(x=>x.recall!==null);
   const zero=obs.filter(x=>x.recall===null);
   const total=k=>sum(obs.map(x=>x[k]));
   return {
     assigned:selection.length,completed:obs.length,missing:selection.length-obs.length,
     evaluableRecall:positiveObs.length,meanRecall:mean(positiveObs.map(x=>x.recall)),
     extraPerCase:mean(obs.map(x=>x.extra)),zeroPositiveCases:zero.length,
     extraOnZeroPositiveCases:sum(zero.map(x=>x.extra)),
     referenceUrgent:total('urgent'),missedUrgent:total('missedUrgent'),underPrioritisedUrgent:total('lowerPriority'),
     actionsMatched:total('matchedAction'),actionsCompared:total('found'),outsideVocabularyCases:obs.filter(x=>x.outside).length,
     medianSeconds:median(obs.map(x=>x.seconds)),easeCounts1to5:[1,2,3,4,5].map(n=>obs.filter(x=>x.ease===n).length)
   };
 }
 function contrast(arm,baseline){
   const pairs=cases.map(({id})=>[scores.get(id+'/'+arm),scores.get(id+'/'+baseline)]).filter(([x,y])=>x&&y);
   const delta=(k,rows=pairs)=>rows.map(([x,y])=>x[k]-y[k]);
   const eligible=pairs.filter(([x])=>x.recall!==null);
   return {
     contrast:arm+' minus '+baseline,pairedCases:pairs.length,missingPairs:cases.length-pairs.length,
     positivePairs:eligible.length,missingPositivePairs:positive-eligible.length,
     pairedMeanRecallDifference:mean(delta('recall',eligible)),
     pairedMeanExtraDifference:mean(delta('extra')),
     pairedMedianTimeDifferenceSeconds:median(delta('seconds')),
     pairedMissedUrgentDifference:pairs.length?sum(delta('missedUrgent')):null,
     pairedUnderPrioritisedUrgentDifference:pairs.length?sum(delta('lowerPriority')):null
   };
 }
 return {
   scope:'Descriptive case-paired results for submitted responses only. Independence, oversight and reference quality must be verified externally. No formal inference.',
   positiveCases:positive,referenceOutsideVocabulary:cases.filter(c=>refs.get(c.id).outside).length,
   byArm:Object.fromEntries(arms.map(a=>[a,summary(rows.filter(r=>r.arm===a))])),
   byPeriod:arms.flatMap(arm=>[1,2,3].map(period=>({arm,period,...summary(rows.filter(r=>r.arm===arm&&r.period===period))}))),
   primary:contrast('3d','text'),secondary:[contrast('text','control'),contrast('3d','control')]
 };
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
   const [ref,pilot,seed,...extra]=process.argv.slice(2);
   if(!ref||!pilot||extra.length||(seed!==undefined&&!/^\d+$/.test(seed)))throw Error('Usage: node validation/pilot.mjs consensus.csv pilot.csv [seed]');
   console.log(JSON.stringify(describe(readFileSync(ref,'utf8'),readFileSync(pilot,'utf8'),seed===undefined?undefined:Number(seed)),null,2));
 }catch(err){console.error(err.message);process.exitCode=1}
}
