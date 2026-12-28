import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {measure} from './metrics.mjs';
import {screen} from '../safety.js';

const file=n=>new URL(n,import.meta.url);
const contents=readFileSync(file('challenge.json'),'utf8').replaceAll('\r\n','\n');
const hash=createHash('sha256').update(contents).digest('hex');
assert.equal(hash,'97bad877b0ff93a107b13f5bdef55eba919cf12edee1cfd053ae27d9cdd53caf','Supplementary case version changed');
export const challenge=JSON.parse(contents);
export function assessChallenge(){
 const truth=new Map(challenge.map(c=>[c.id,new Set(c.expected)]));
 const hits=new Map(challenge.map(c=>[c.id,screen(structuredClone(c.patient),c.medicine)]));
 return {task:'Synthetic regression cases only. Six variants within each of 24 related families. No pharmacist outcomes.',
  humanReviews:0,families:24,minimumCurrent:Math.min(...challenge.map(c=>c.patient.meds.filter(m=>m.status==='current').length)),
  minimumListed:Math.min(...challenge.map(c=>c.patient.meds.length)),...measure(truth,hits,challenge,hash)};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const results=assessChallenge();
 const issues=['discrepancies','duplicates','unlisted','levelMismatches'].flatMap(k=>results[k]);
 if(issues.length){console.error(issues);process.exitCode=1}
 else{
   writeFileSync(file('challenge-results.json'),JSON.stringify(results,null,2)+'\n');
   console.log('Supplementary software checks',results.exactCaseMatches,'cases matched',results.totals);
 }
}
