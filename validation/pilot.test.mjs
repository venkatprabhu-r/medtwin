import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {allocate,scheduleCSV} from './allocate.mjs';
import {parsePilot,describe} from './pilot.mjs';
import {parseSheet,disagreements,adjudicated} from './responses.mjs';
import {cases,measure} from './metrics.mjs';

// Parser and arithmetic unit fixtures in memory only. Never interpreted as reviewer data.
const template=readFileSync(new URL('review-template.csv',import.meta.url),'utf8').trim();
const empty=template.replace(/,,,,\r?$/gm,',NONE,NA,NA,NO');
const ref=empty.replace('NONE,NA,NA','ULCER|NSAID,URGENT|ROUTINE,ESCALATE|MONITOR');
const fill=(rows,id,arm,codes='NONE',severity='NA',action='NA',seconds=45)=>{
 const task=rows.find(x=>x.arm===arm&&x.id===id);
 Object.assign(task,{elapsed_seconds:seconds,codes,severity,action,outside_scope:'NO',usability_1_5:3});
};
test('Adjudicated priority is independent of engine priority and action differences trigger adjudication',()=>{
 const a=parseSheet(ref);
 const b=parseSheet(ref.replace('ESCALATE','REVIEW'));
 const d=disagreements(a,b);
 assert.equal(d.same,100);
 assert.deepEqual(d.queue[0].interpretation,['ULCER']);
 const predictions=new Map(cases.map(c=>[c.id,[]]));
 const result=measure(adjudicated(a),predictions,cases,undefined,a);
 assert.equal(result.totals.missedCritical,1);
 assert.throws(()=>parseSheet(ref.replace('URGENT|ROUTINE','URGENT')),/per code/);
 assert.throws(()=>parseSheet(ref.replace('ESCALATE','BAD')),/invalid severity or action/);
});
test('No usable inference from blank or corrupted study sheets',()=>{
 const rows=allocate();
 assert.throws(()=>parsePilot(scheduleCSV(rows)),/No completed/);
 fill(rows,'M001','3d');
 const csv=scheduleCSV(rows);
 assert.throws(()=>parsePilot(csv,12),/assignment/);
 assert.throws(()=>parsePilot(csv.replace('45,NONE','0,NONE')),/positive elapsed/);
 assert.throws(()=>parsePilot(csv.replace('45,NONE','45,DISCUSS')),/vocabulary/);
 assert.throws(()=>parsePilot(csv.replace('45,NONE','45,')),/blank or invalid/);
 assert.throws(()=>parsePilot(csv.trim().split('\n').slice(0,-1).join('\n')),/300/);
 const lines=csv.trim().split('\r\n');
 lines[3]=lines[1];
 assert.throws(()=>parsePilot(lines.join('\r\n')),/Duplicate/);
 const results=describe(ref,csv);
 assert.equal(results.primary.pairedMeanRecallDifference,null);
 assert.equal(results.primary.missingPositivePairs,1);
 assert.equal(results.byArm.control.completed,0);
 assert.equal(results.byArm.control.meanRecall,null);
});
test('Paired recall, false alarms, missing and de-prioritised urgent findings use the independent reference',()=>{
 const rows=allocate();
 fill(rows,'M001','3d','ULCER','ROUTINE','REVIEW',52);
 fill(rows,'M001','text');
 fill(rows,'M002','text','ULCER','MAJOR','MONITOR',40);
 fill(rows,'M002','3d');
 const result=describe(ref,scheduleCSV(rows));
 assert.equal(result.primary.pairedCases,2);
 assert.equal(result.primary.missingPairs,98);
 assert.equal(result.primary.positivePairs,1);
 assert.equal(result.primary.pairedMeanRecallDifference,0.5);
 assert.equal(result.primary.pairedMeanExtraDifference,-0.5);
 assert.equal(result.primary.pairedMedianTimeDifferenceSeconds,6);
 assert.equal(result.byArm.text.extraOnZeroPositiveCases,1);
 assert.equal(result.byArm['3d'].underPrioritisedUrgent,1);
 assert.equal(result.byArm.text.missedUrgent,1);
 assert.equal(result.byArm['3d'].actionsMatched,0);
 assert.equal(result.byArm['3d'].actionsCompared,1);
 assert.equal(result.primary.pairedMissedUrgentDifference,-1);
 assert.deepEqual(result.byArm['3d'].easeCounts1to5,[0,0,2,0,0]);
});
