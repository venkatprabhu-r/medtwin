// Limit each monthly openFDA download to fields needed for the report-level analysis.
// The public (no key) quota is 240 requests/minute, 1,000/day. No private data submitted.
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {gzipSync,gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {setTimeout as pause} from 'node:timers/promises';
const directory=new URL('data/faers/',import.meta.url);
await mkdir(directory,{recursive:true});
const api='https://api.fda.gov/drug/event.json';
const months=Array.from({length:24},(_,i)=>String(2024+i%2)+String(1+Math.floor(i/2)).padStart(2,'0'));
const select=(o,...keys)=>Object.fromEntries(keys.map(k=>[k,o?.[k]]));
function project(o){
 const p=o.patient;
 return {...select(o,'safetyreportid','safetyreportversion','receivedate','receiptdate'),
    patient:{...select(p,'patientonsetage','patientonsetageunit','patientsex'),
    drug:(p?.drug||[]).map(d=>({...select(d,'medicinalproduct','drugcharacterization','drugindication'),
      openfda:select(d.openfda,'generic_name','substance_name','brand_name')})),
    reaction:(p?.reaction||[]).map(r=>select(r,'reactionmeddrapt'))}};
}
let count=0;
async function nextPage(url){
 const u=new URL(url);
 if(u.origin+u.pathname!==api||u.username||u.password)throw Error('Invalid openFDA next link');
 for(let i=0;i<5;i++){
  if(++count>400)throw Error('Request budget exhausted');
  await pause(1050);
  try{
   const r=await fetch(u,{redirect:'error',signal:AbortSignal.timeout(65000)});
   if(!r.ok)throw Error('HTTP '+r.status);
   const j=await r.json();
   return [j,r.headers.get('link')?.match(/<([^>]+)>;\s*rel="next"/i)?.[1]];
  }catch(e){
   console.warn('openFDA',e.cause?.message||e.message);
   if(i===4||/HTTP 40[0134]/.test(e.message))throw e;
   await pause(2500*(i+1));
  }
 }
}
const summary=[];
async function month(m){
 const file=new URL('open-'+m+'.json.gz',directory);
 const day=new Date(Date.UTC(+m.slice(0,4),Number(m.slice(4)),0)).getUTCDate();
 const search='receivedate:['+m+'01 TO '+m+day+'] AND patient.drug.openfda.generic_name:(APIXABAN OR WARFARIN OR DABIGATRAN)';
 let b=await readFile(file).catch(e=>{if(e.code!=='ENOENT')throw e});
 if(!b){
  let url=api+'?search='+encodeURIComponent(search)+'&limit=500&sort=receivedate:asc';
  let total,updated;const results=[];
  while(url){
    const [j,next]=await nextPage(url);
    total??=j.meta.results.total;updated??=j.meta.last_updated;
    if(j.meta.results.total!==total||j.meta.last_updated!==updated)throw Error('openFDA snapshot changed');
    results.push(...j.results.map(project));
    if(results.length>=total||!next)break;
    url=next;
  }
  if(results.length!==total||results.some(o=>o.receivedate?.slice(0,6)!==m))throw Error('Incomplete month '+m+' '+results.length+' of '+total);
  b=gzipSync(JSON.stringify({search,updated,total,results}));
  await writeFile(file,b,{flag:'wx'});
 }
 const {total,results,updated,search:q}=JSON.parse(gunzipSync(b));
 if(q!==search||results.length!==total)throw Error('Invalid cache '+m);
 summary.push({month:m,updated,total,sha256:createHash('sha256').update(b).digest('hex')});
 console.log(m,total);
}
const queue=[...months];
async function worker(){
 while(queue.length){const m=queue.shift();try{await month(m)}catch(e){console.error(m,e.message);process.exitCode=1}}
}
await Promise.all([worker(),worker(),worker()]);
if(summary.length===24){
 const n=summary.reduce((s,a)=>s+a.total,0);
 console.log(n,'reports,',count,'API requests');
 await writeFile(new URL('manifest.json',directory),JSON.stringify(summary.sort((a,b)=>a.month.localeCompare(b.month)),null,2));
}
