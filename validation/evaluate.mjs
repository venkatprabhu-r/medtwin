import {writeFileSync} from 'node:fs';
import {screen} from '../safety.js';
import {cases,measure} from './metrics.mjs';

const spec=new Map(cases.map(c=>[c.id,new Set(c.expected)]));
const output=new Map(cases.map(c=>[c.id,screen(structuredClone(c.patient),c.medicine)]));
const results={
 task:'Fictional software acceptance checks only. Agreement with prespecified alerts does not measure clinical effectiveness.',
 humanReviews:0,
 ...measure(spec,output)
};
writeFileSync(new URL('results.json',import.meta.url),JSON.stringify(results,null,2)+'\n');
console.log(results.task, results.totals,results.exactCaseMatches+' exact code sets');
for(const name of ['discrepancies','levelMismatches','unlisted','duplicates']){
 if(results[name].length){console.error(name,results[name]);process.exitCode=1}
}
