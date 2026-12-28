import {codes,definitions,targets} from './rules.mjs';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

const contents=readFileSync(new URL('cases.json',import.meta.url),'utf8').replaceAll('\r\n','\n');
export const fixtureHash=createHash('sha256').update(contents).digest('hex');
assert.equal(fixtureHash,'6357dcd307e5d01708caa04d838ca8693a21dbaeB09eb357809570916c2a3bef'.toLowerCase(),'Versioned synthetic inputs or acceptance specifications changed.');
export const cases=JSON.parse(contents);
assert.equal(cases.length,100);
assert.equal(new Set(cases.map(c=>c.id)).size,cases.length);

const counts=()=>({tp:0,fp:0,tn:0,fn:0});
const divide=(a,b)=>b?a/b:null;
function rates(row){
 const {tp,fp,tn,fn}=row;
 return {...row,sensitivity:divide(tp,tp+fn),specificity:divide(tn,tn+fp),precision:divide(tp,tp+fp),f1:divide(2*tp,2*tp+fp+fn)};
}

export function measure(truth,prediction,sample=cases,hash=fixtureHash,referenceSeverity=null){
 const total=counts(),perCode=Object.fromEntries(codes.map(key=>[key,counts()]));
 const perDrug=Object.fromEntries(targets.map(key=>[key,{caseCount:0,...counts()}]));
 const discrepancies=[],severity=[],unlisted=[],duplicates=[];
 let exactCaseMatches=0,criticalExpected=0,missedCritical=0;
 for(const item of sample){
    const {id,medicine}=item;
    const reference=truth.get(id),returned=prediction.get(id);
    assert.ok(reference&&returned,'Missing '+id);
    assert.ok([...reference].every(code=>codes.includes(code)));
    const out=new Map();
    for(const r of returned){
       if(r.level==='info')continue;
       if(!codes.includes(r.code)){unlisted.push({id,code:r.code});continue}
       if(out.has(r.code))duplicates.push({id,code:r.code});
       out.set(r.code,r.level);
       if(definitions[r.code][0]!==r.level)severity.push({id,code:r.code,expected:definitions[r.code][0],actual:r.level});
    }
    perDrug[medicine].caseCount++;
    const missing=[],extra=[];
    for(const code of codes){
       const yes=reference.has(code),alert=out.has(code);
       const key=yes?(alert?'tp':'fn'):(alert?'fp':'tn');
       total[key]++;perCode[code][key]++;perDrug[medicine][key]++;
       if(key==='fn')missing.push(code);
       if(key==='fp')extra.push(code);
       if(yes&&(referenceSeverity?referenceSeverity.get(id).severity.get(code)==='URGENT':definitions[code][0]==='urgent')){
         criticalExpected++;
         if(out.get(code)!=='urgent')missedCritical++;
       }
    }
    if(missing.length||extra.length)discrepancies.push({id,medicine,missing,extra});
    else exactCaseMatches++;
 }
 const comparisons=sample.length;
 const decisions=comparisons*codes.length;
 assert.equal(total.tp+total.fn+total.fp+total.tn,decisions);
 return {
    fixtureHash:hash,caseCount:sample.length,comparisons,ruleCount:codes.length,decisions,
    totals:{...rates(total),criticalExpected,missedCritical},
    exactCaseMatches,levelMismatches:severity,unlisted,duplicates,discrepancies,
    byRule:codes.map(code=>({code,level:definitions[code][0],...rates(perCode[code])})),
    byMedicine:targets.map(medicine=>({medicine,...rates(perDrug[medicine])}))
 };
}
