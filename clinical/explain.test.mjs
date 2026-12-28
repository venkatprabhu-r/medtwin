import {test} from 'node:test';
import assert from 'node:assert/strict';
import {explain} from './explain.js';
import {trial,estimate,gusto,heartExample,vital,kidneyExample} from './engine.js';

const logit=p=>Math.log(p/(1-p));
function near(a,b){assert.ok(Math.abs(a-b)<1e-10,a+' does not match '+b)}
function check(result,reference,prediction){
  near(result.baseline,reference);
  near(result.probability,prediction);
  assert.match(result.title,/Reference/);
  assert.ok(result.note.length>30);
  let total=logit(reference);
  for(const [i,{name,delta}] of result.terms.entries()){
    assert.match(name,/→/);
    assert.ok(Number.isFinite(delta)&&delta!==0);
    if(i)assert.ok(Math.abs(result.terms[i-1].delta)>=Math.abs(delta));
    total+=delta;
  }
  near(total,logit(prediction));
  near(1/(1+Math.exp(-total)),result.probability);
  if(reference===prediction)assert.deepEqual(result.terms,[]);
}

test('Stroke explanations reconcile across every supported profile, assignment and endpoint',()=>{
  let shown=0,withheld=0;
  const endpoints=['brain','other','stroke','lung','death','dependency'];
  for(const [outcome,key] of endpoints.entries()){
    for(const example of trial.cases.keys())for(let arm=0;arm<4;arm++){
      const report=explain('ist',{outcome,example,arm}),prob=estimate(key,example,arm);
      if(prob===null){assert.equal(report,null);withheld++;continue}
      check(report,estimate(key,0,arm),prob);
      shown++;
      if(example>0){
        const age=report.terms.find(q=>q.name.startsWith('Age'));
        near(age.delta,(trial.cases[example].x[0]-trial.cases[0].x[0])*trial.outcomes[key].weights[1]);
      }
    }
  }
  assert.equal(shown,36);
  assert.equal(withheld,36);
});

test('Assignment is the same on both sides of each comparison',()=>{
  const ist=[0,1,2,3].map(arm=>explain('ist',{outcome:0,example:2,arm}));
  const heart=[0,1,2].map(heartArm=>explain('heart',{heartCase:1,heartArm}));
  for(const rows of [ist,heart])for(const row of rows.slice(1)){
    assert.deepEqual(row.terms,rows[0].terms);
    assert.notEqual(row.baseline,rows[0].baseline);
    assert.notEqual(row.probability,rows[0].probability);
  }
});

test('GUSTO explanations group pulse and BP hinge functions and reproduce Python results',()=>{
  for(const heartCase of gusto.cases.keys())for(const [heartArm,a] of gusto.arms.entries()){
    const report=explain('heart',{heartArm,heartCase});
    check(report,gusto.cases[0].predictions[a.id],gusto.cases[heartCase].predictions[a.id]);
    near(report.probability,heartExample(heartCase,heartArm));
    if(!heartCase)continue;
    const c=gusto.model.coefficients;
    near(report.terms.find(t=>t.name.startsWith('Pulse')).delta,c.pulse*22+c.pulseAbove80*14);
    near(report.terms.find(t=>t.name.startsWith('Systolic')).delta,-25*c.sysbp-15*c.sbpAbove120);
  }
});

test('VitalDB explanations use only inputs in the selected model, matching Python probabilities',()=>{
  for(const [model,key] of ['baseline','duration','treatment'].entries()){
    for(const surgery of vital.examples.keys()){
      const report=explain('vital',{model,surgery});
      check(report,vital.examples[0].probabilities[key],vital.examples[surgery].probabilities[key]);
      near(report.probability,kidneyExample(surgery,key));
      if(!surgery)continue;
      const terms=report.terms;
      assert.equal(terms.some(t=>t.name.startsWith('Anesthesia')),model>0);
      assert.equal(terms.some(t=>t.name.startsWith('phenylephrine')),model===2);
      assert.equal(terms.some(t=>t.name.startsWith('rocuronium')),false);
      near(terms.find(t=>t.name.startsWith('Creatinine')).delta,vital.models[key].coefficients.log_creatinine*Math.log(1.2/0.7));
    }
  }
});

test('No explanations for out-of-scope studies, malformed inputs or personal cases',()=>{
  const opts={outcome:0,arm:1,example:2,heartCase:1,heartArm:1,surgery:1,model:0};
  for(const id of ['reports','compare','af','pk','unknown','__proto__'])assert.equal(explain(id,opts),null);
  for(const [kind,keys] of Object.entries({ist:['outcome','example','arm'],heart:['heartCase','heartArm'],vital:['surgery','model']})){
    for(const x of [null,undefined,{},[],{age:63,sex:'male',conditions:['af']}])assert.equal(explain(kind,x),null);
    for(const key of keys)for(const bad of [-1,10,'1',0.5,null,NaN,undefined])assert.equal(explain(kind,{...opts,[key]:bad}),null);
  }
});
