// The CLI writes only synthetic task assignments and blank response fields to stdout.
// Stratification uses the proposed medicine. Labels and predicted alerts never enter allocation.
import {pathToFileURL} from 'node:url';
import {cases,fixtureHash} from './metrics.mjs';
import {targets} from './rules.mjs';
import assert from 'node:assert/strict';

export const defaultSeed=701271;
export const slots=Array.from({length:10},(_,s)=>'S'+String(s+1).padStart(2,'0'));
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
 const groups=slots.map(()=>({control:[],assisted:[]}));
 for(let s=0;s<10;s++)for(let j=0;j<10;j++){
    // Nine distinct recipient offsets and one repeated even offset per source slot.
    const item=pool[j===9?s%3:Math.floor(j/3)].pop();
    const other=(s+(j===9?2:j+1))%10;
    groups[s].control.push(item);
    groups[other].assisted.push(item);
 }
 assert.ok(pool.every(g=>g.length===0));
 return slots.flatMap((slot,s)=>{
   const order=s%2===0?['control','assisted']:['assisted','control'];
   return order.flatMap((arm,p)=>shuffle(groups[s][arm]).map(({id,medicine},i)=>({
      slot,period:p+1,position:i+1,arm,id,medicine,case_set:fixtureHash.slice(0,10),seed,
      elapsed_seconds:'',codes:'',outside_scope:'',usability_1_5:''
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
    console.error('Usage: node validation/allocate.mjs [all|S01..S10] [seed from 0 to 4294967295]');
    process.exitCode=1;
 }else{
    process.stdout.write(scheduleCSV(allocate(Number(seed)).filter(r=>which==='all'||r.slot===which)));
 }
}
