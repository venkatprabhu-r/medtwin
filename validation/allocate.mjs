// The CLI writes only synthetic task assignments and blank response fields to stdout.
// Stratification uses the proposed medicine. Labels and predicted alerts never enter allocation.
import {pathToFileURL} from 'node:url';
import {cases,fixtureHash} from './metrics.mjs';
import {targets} from './rules.mjs';
import assert from 'node:assert/strict';

export const defaultSeed=701271;
export const arms=['control','text','3d'];
export const slots=Array.from({length:12},(_,s)=>'S'+String(s+1).padStart(2,'0'));
const sequence=['TXC','CTX','XTC','TCX','TCX','CTX','CXT','XCT','TXC','CXT','XCT','XTC'];
export const taskKeys=['slot','period','position','arm','id','medicine','case_set','seed'];
export const fields=['elapsed_seconds','codes','severity','action','outside_scope','usability_1_5'];
export function allocate(seed=defaultSeed){
 assert.ok(Number.isInteger(seed)&&seed>=0&&seed<=4294967295,'Seed must be an unsigned 32-bit integer');
 let state=seed;
 function shuffle(input){
   const a=[...input];
   for(let j=a.length-1;j>0;j--){
      state=(Math.imul(1664525,state)+1013904223)>>>0;
      const k=Math.floor((state/4294967296)*(j+1));
      [a[j],a[k]]=[a[k],a[j]];
   }
   return a;
 }
 const pool=targets.map(m=>shuffle(cases.filter(c=>c.medicine===m).map(({id,medicine})=>({id,medicine}))));
 assert.deepEqual(pool.map(a=>a.length),[34,33,33]);
 // Each source slot contributes two of every medicine plus two or three extras.
 // Cyclic offsets give each case to three different reviewers. Extra assignments
 // rotate by four and eight so each reviewer has 8, 8 and 9 cases across arms.
 const groups=slots.map(()=>({control:[],text:[],'3d':[]}));
 for(let s=0;s<12;s++)for(let j=0;j<9;j++){
    const m=j%3;
    if(j>=6&&[[0,1],[2,3,4],[5,6,7]][m].includes(s))continue;
    const item=pool[m].pop();
    const a=j<6?[1,3,5,7,9,11][j]:4;
    const b=j<6?[5,11,1,3,7,9][j]:8;
    groups[s].control.push(item);
    groups[(s+a)%12].text.push(item);
    groups[(s+b)%12]['3d'].push(item);
 }
 assert.ok(pool.every(g=>g.length===0));
 return slots.flatMap((slot,s)=>{
   const order=Array.from(sequence[s],letter=>arms['CTX'.indexOf(letter)]);
   return order.flatMap((arm,p)=>shuffle(groups[s][arm]).map(({id,medicine},i)=>({
      slot,period:p+1,position:i+1,arm,id,medicine,case_set:fixtureHash.slice(0,10),seed,
      ...Object.fromEntries(fields.map(k=>[k,'']))
   })));
 });
}
export function scheduleCSV(rows){
 assert.ok(rows.length);
 const columns=Object.keys(rows[0]);
 return [columns.join(','),...rows.map(row=>columns.map(k=>row[k]).join(','))].join('\r\n')+'\r\n';
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [which='all',seed=String(defaultSeed),...extra]=process.argv.slice(2);
 if(extra.length||(!slots.includes(which)&&which!=='all')||!/^\d+$/.test(seed)||Number(seed)>4294967295){
    console.error('Usage: node validation/allocate.mjs [all|S01..S12] [seed from 0 to 4294967295]');
    process.exitCode=1;
 }else{
    process.stdout.write(scheduleCSV(allocate(Number(seed)).filter(r=>which==='all'||r.slot===which)));
 }
}
