// Always read reviewer files from a separate location. No response data are written here.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {cases,measure} from './metrics.mjs';
import {adjudicated,parseSheet,disagreements} from './responses.mjs';
const [mode,...args]=process.argv.slice(2);
const load=f=>parseSheet(readFileSync(f,'utf8'));
try{
 if(mode==='compare'&&args.length===2){
   if(resolve(args[0])===resolve(args[1]))throw Error('Choose two independent responses');
   console.log(JSON.stringify(disagreements(load(args[0]),load(args[1])),null,2));
 }else if(mode==='adjudicated'&&args.length===1){
   const responses=load(args[0]);
   const truth=adjudicated(responses);
   const {screen}=await import('../safety.js');
   const predicted=new Map(cases.map(c=>[c.id,screen(structuredClone(c.patient),c.medicine)]));
   console.log(JSON.stringify({
     task:'Agreement with the provided adjudicated responses for listed codes only. Identity and independence cannot be verified by software.',
     outsideScope:[...responses.keys()].filter(k=>responses.get(k).outside),
     priorityBasis:'Urgent counts use the supplied adjudicated severity. Level mismatches audit internal software consistency only. Action quality requires independent review.',
     ...measure(truth,predicted,cases,undefined,responses)
   },null,2));
 }else throw Error('Usage: node validation/score.mjs compare A.csv B.csv OR node validation/score.mjs adjudicated consensus.csv');
}catch(e){console.error(e.message);process.exitCode=1}
