import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cases,measure} from './metrics.mjs';
import {codes} from './rules.mjs';
import {parseSheet,adjudicated,disagreements} from './responses.mjs';
import {screen} from '../safety.js';

const text=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const keys=new Map(cases.map(x=>[x.id,new Set(x.expected)]));
const predict=()=>new Map(cases.map(c=>[c.id,screen(structuredClone(c.patient),c.medicine)]));

test('Acceptance results match the checked-in benchmark and all prespecified case sets',()=>{
 const observed=measure(keys,predict());
 const {task,humanReviews,...frozen}=JSON.parse(text('results.json'));
 assert.equal(humanReviews,0);
 assert.deepEqual(observed,frozen);
 assert.equal(observed.exactCaseMatches,100);
 assert.equal(observed.decisions,3100);
 assert.equal(observed.totals.criticalExpected,6);
 assert.equal(observed.totals.missedCritical,0);
 assert.deepEqual([...observed.duplicates,...observed.levelMismatches,...observed.unlisted],[]);
 for(const code of codes)assert(cases.filter(c=>c.expected.includes(code)).length>=2);
});
test('Deliberately damaged predictions produce both error directions and a missed urgent code',()=>{
 const altered=predict();altered.set('M004',[]);altered.set('M001',[{code:'ULCER',level:'review'}]);
 const scores=measure(keys,altered);
 assert.equal(scores.totals.fn,1);assert.equal(scores.totals.fp,1);
 assert.equal(scores.totals.missedCritical,1);
 assert.equal(scores.exactCaseMatches,98);
 assert.equal(scores.totals.sensitivity,120/121);
 assert.equal(scores.totals.specificity,2978/2979);
});
test('An urgent code demoted to review is counted separately from a missing code',()=>{
 const altered=predict();altered.set('M004',[{code:'ACTIVE_BLEED',level:'review'}]);
 const result=measure(keys,altered);
 assert.equal(result.totals.fn,0);
 assert.equal(result.levelMismatches.length,1);
 assert.equal(result.totals.missedCritical,1);
});
test('Reviewer packet has one card for every case, no patient keys and no answer data',()=>{
 const packet=text('reviewer.html');
 assert.equal((packet.match(/<article>/g)||[]).length,100);
 assert.equal((packet.match(/<section/g)||[]).length,51);
 for(const x of cases)assert.equal(packet.split('>'+x.id+'<').length,2);
 assert(!/data-expected|expected|cases\.json|results\.json|<script/i.test(packet));
 assert.ok(!packet.includes('Review vocabulary')&&!packet.includes('ACTIVE_BLEED'));
 assert.ok(text('vocabulary.html').includes('ACTIVE_BLEED'));
 assert.equal(text('review-template.csv').trim().split('\n').length,101);
});
test('Empty templates cannot pass as adjudication. Parser rejects unknowns, repeats and omissions.',()=>{
 const template=text('review-template.csv').trim();
 assert.throws(()=>parseSheet(template),/blank/);
 // Mechanical parser fixtures only. No simulated responses are saved or used in the study.
 const matrix=template.replace(/,,,,\r?$/gm,',NONE,NA,NA,NO');
 const fixture=parseSheet(matrix);
 assert.throws(()=>parseSheet(matrix.replace('NONE','BAD_CODE')),/vocabulary/);
 assert.throws(()=>parseSheet(matrix.replace('NONE','ULCER|ULCER')),/repeats/);
 assert.throws(()=>parseSheet(matrix.split('\n').slice(0,-1).join('\n')),/Every case/);
 const second=parseSheet(matrix.replace('NONE','DISCUSS').replace('NONE,NA,NA,NO','ULCER|NSAID,ROUTINE|MAJOR,CLARIFY|REVIEW,YES'));
 assert.throws(()=>adjudicated(second),/Adjudication required/);
 const diff=disagreements(fixture,second);
 assert.equal(diff.assessed,99);assert.equal(diff.same,98);assert.equal(diff.queue.length,2);
 assert.equal(adjudicated(fixture).size,100);
});
