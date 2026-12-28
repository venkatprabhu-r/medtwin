import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {challenge,assessChallenge} from './challenge-evaluate.mjs';
import {targets,codes} from './rules.mjs';
test('144 synthetic multiple-exposure stress cases, versioned independently of the engine',()=>{
 const results=assessChallenge();
 assert.equal(challenge.length,144);
 assert.equal(new Set(challenge.map(c=>c.id)).size,144);
 assert.equal(results.exactCaseMatches,144);
 assert.equal(results.decisions,4464);
 assert.ok(results.minimumListed>=4&&results.minimumCurrent>=2);
 assert.ok(targets.every(m=>challenge.filter(c=>c.medicine===m).length===48));
 for(const code of codes)assert.ok(challenge.filter(c=>c.expected.includes(code)).length>=6,code);
 for(const name of ['discrepancies','levelMismatches','unlisted','duplicates'])assert.deepEqual(results[name],[]);
 assert.deepEqual(results,JSON.parse(readFileSync(new URL('challenge-results.json',import.meta.url),'utf8')));
});
