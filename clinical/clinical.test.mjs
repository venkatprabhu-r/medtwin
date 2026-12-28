import {test} from 'node:test';
import assert from 'node:assert/strict';
import {trial,assignments,estimate,afTrials,afNames,vital,kidneyExample} from './engine.js';
const near=(a,b,tol=1e-10)=>assert.ok(Math.abs(a-b)<=tol, a+' differs from '+b);
test('Corrected IST denominator and five disjoint site groups',()=>{
 assert.equal(trial.n,19435);
 assert.equal(trial.folds.length,5);
 assert.equal(trial.folds.reduce((a,f)=>a+f.n,0),trial.n);
 assert.equal(trial.folds.reduce((a,f)=>a+f.sites,0),466);
 assert.deepEqual(trial.features.slice(-2),['aspirin','heparin']);
 assert.equal(trial.features.length,17);
});
const known={brain:[161,19435],other:[166,19435],lung:[134,19435],stroke:[653,19435],death:[1781,19433],dependency:[12125,19285]};
for(const [key,v] of Object.entries(trial.outcomes)){
 test('IST · '+key+' counts, uncertainty and display guard',()=>{
   assert.deepEqual([v.all.events,v.all.n],known[key]);
   assert.equal(v.weights.length,trial.features.length+1);
   assert.ok(v.metrics.full.auc>0&&v.metrics.full.auc<=1);
   assert.equal(v.calibration.reduce((a,q)=>a+q.n,0),v.all.n);
   assert.equal(v.hit,v.gainCI[0]>0);
   for(const k of ['aspirin','heparin']){
      const a=v[k];
      assert.equal(a.assigned.n+a.other.n,v.all.n);
      assert.equal(a.assigned.events+a.other.events,v.all.events);
      assert.ok(a.ci[0]<a.delta&&a.delta<a.ci[1]);
      near(a.delta,a.assigned.p-a.other.p);
   }
   for(const [i,p] of trial.cases.entries()){
     for(const arm of assignments.keys()){
       const value=estimate(key,i,arm);
       if(!v.hit){assert.equal(value,null);continue}
       const beta=v.weights;
       const intercept=beta[0]+p.x.reduce((s,x,j)=>s+x*beta[j+1],0);
       const assigned=intercept+beta.at(-2)*(arm%2)+beta.at(-1)*Math.floor(arm/2);
       assert.ok(value>0&&value<1);
       near(Math.log(value/(1-value)),assigned);
     }
   }
 });
}
test('Do not extrapolate the stroke model to unknown profiles or treatments',()=>{
 for(const v of [['other-dataset',1,0],['brain',-1,0],['brain',0,5]])assert.equal(estimate(...v),null);
});
test('AF comparative rates preserve the within-trial comparator and uncertainty',()=>{
 assert.equal(afTrials.length,2);
 assert.deepEqual(afTrials[0].data[3],[1.27,1.60,.79,.66,.95]);
 assert.deepEqual(afTrials[1].data[3],[1.12,1.72,.65,.52,.81]);
 assert.equal(afNames.length,4);
 assert.deepEqual(afTrials[0].data[2],[.83,.93,.89,.70,1.14]);
 assert.deepEqual(afTrials[1].data[2],[1.59,1.05,1.51,1.19,1.92]);
 for(const trial of afTrials)for(const [a,b,hr,lo,hi] of trial.data)assert.ok(a>0&&b>0&&lo<hr&&hr<hi);
});
test('VitalDB selected cases and event counts',()=>{
 const f=vital.flow;
 assert.equal(f.eligible+f.missing_followup,f.baseline_under_4);
 assert.equal(vital.validation.subjectOverlap,0);
 assert.equal(vital.validation.folds.reduce((s,p)=>s+p.events,0),f.events);
 assert.equal(vital.validation.folds.reduce((s,p)=>s+p.n,0),f.eligible);
 near(f.events/f.eligible,vital.performance.treatment.observed);
});
test('VitalDB all fixed examples agree with the independent Python predictions',()=>{
 for(const [i,c] of vital.examples.entries()){
    for(const k of ['baseline','duration','treatment'])near(kidneyExample(i,k),c.probabilities[k]);
 }
 assert.equal(kidneyExample(99),null);
});
import {gusto,heartExample} from './engine.js';
test('GUSTO full extract and independent test subset reconcile',()=>{
 const q=gusto;
 assert.equal(q.n,q.trainN+q.testN);
 assert.equal(q.events,q.trainEvents+q.testEvents);
 assert.equal(q.arms.reduce((n,a)=>n+a.n,0),q.n);
 assert.equal(q.arms.reduce((n,a)=>n+a.events,0),q.events);
 near(q.metrics.model.observed,q.testEvents/q.testN);
 for(const a of q.arms){near(a.rate,a.events/a.n);assert.ok(a.low<a.rate&&a.rate<a.high)}
});
test('Heart attack examples match the training code under each trial assignment',()=>{
 for(const [i,c] of gusto.cases.entries())for(const [j,a] of gusto.arms.entries())near(heartExample(i,j),c.predictions[a.id]);
 assert.equal(heartExample(4,0),null);
 assert.equal(heartExample(0,4),null);
});
import comparison from './comparison.json' with {type:'json'};
test('The comparison model has a disjoint hospital holdout and uses six-month observations',()=>{
 const c=comparison;
 assert.equal(c.train.n+c.test.n,trial.outcomes.dependency.all.n);
 assert.equal(c.train.n+c.test.n+c.missing,trial.n);
 // Each split has one site with no six-month observations.
 assert.equal(c.train.sites,c.trainFolds.reduce((s,i)=>s+trial.folds[i].sites,0)-1);
 assert.equal(c.test.sites,c.testFolds.reduce((s,i)=>s+trial.folds[i].sites,0)-1);
 assert.equal(c.train.events+c.test.events,trial.outcomes.dependency.all.events);
 for(const id of c.testFolds)assert(!c.trainFolds.includes(id));
});
test('Observed subgroup benefits agree with assignment and avoidance counts',()=>{
 for(const r of [comparison.aspirin,comparison.heparin]){
   assert.equal(r.larger.n+r.smaller.n,comparison.test.n);
   for(const g of [r.larger,r.smaller]){
     assert.equal(g.avoid.n+g.assigned.n,g.n);
     near(g.benefit,1000*(g.avoid.events/g.avoid.n-g.assigned.events/g.assigned.n));
   }
   near(r.difference,r.larger.benefit-r.smaller.benefit);
   assert.ok(r.larger.predicted>=r.threshold&&r.threshold>=r.smaller.predicted);
   assert.ok(r.ci[0]<0&&r.ci[1]>0);
 }
});
import reports from './faers.json' with {type:'json'};
test('FDA snapshot has 24 complete monthly source records and reconciled case counts',()=>{
 const f=reports.flow;
 assert.equal(reports.sources.length,24);
 assert.equal(new Set(reports.sources.map(r=>r.month)).size,24);
 for(const [i,r] of reports.sources.entries()){
    assert.equal(r.month,(2024+Math.floor(i/12)).toString()+String(i%12+1).padStart(2,'0'));
    assert.ok(r.rows>0&&/^[0-9a-f]{64}$/.test(r.sha256));
 }
 assert.equal(reports.sources.reduce((n,r)=>n+r.rows,0),f.raw);
 assert.equal(f.raw,f.unique+f.duplicateRows+f.missingId+f.missingVersion);
 assert.equal(f.train+f.test,f.eligible);
 for(const [key,n] of [['2024',f.train],['2025',f.test]]){
   assert.equal(Object.values(reports.mentions[key]).reduce((s,v)=>s+v,0),n);
 }
 assert(!JSON.stringify(reports).includes('"safetyreportid"'));
});
test('Temporal classification reference rates and Brier contrasts are internally consistent',()=>{
 assert.deepEqual(reports.outcomes.map(o=>o.id),['gi','intracranial','aki']);
 for(const o of reports.outcomes){
  assert.equal(o.trainN,reports.flow.train);assert.equal(o.testN,reports.flow.test);
  if(o.status!=='evaluated'){assert.equal(o.auc,null);continue}
  const q=o.trainPos/o.trainN,p=o.testPos/o.testN;
  near(o.baseAp,p);near(o.baseAuc,.5);near(o.baseBrier,p*(1-q)**2+(1-p)*q**2);
  near(o.deltaBrier,o.brier-o.baseBrier);
  for(const x of [o.auc,o.ap,o.brier,o.drugAuc,...o.aucCI])assert.ok(x>=0&&x<=1);
 }
});
