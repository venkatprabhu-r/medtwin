import {test} from 'node:test';
import assert from 'node:assert/strict';
import {assess, LAB_BOUNDS, CONDITIONS, MEDICINES} from './case-rules.js';

const base = {
  age:68,sex:'male',weight:74,height:175,conditions:['af'],allergies:[],meds:[],
  labs:{scr:1.25,crcl:null,inr:1.1,hgb:13,platelets:193,alt:30,ast:28,bilirubin:0.6},greens:false
};
const cases = overrides=>assess({...base,...overrides});
const lab = patch=>cases({labs:{...base.labs,...patch}});
const supplied = n=>lab({scr:null,crcl:n});
const med = (id,status='current')=>cases({meds:[{id,status}]});
const targets=['apixaban','dabigatran','warfarin'];
const copy = r=>[r.stop,...r.common].join(' ');
const suspended = r=>{
  assert.ok(r.stop);
  for(const id of targets) assert.equal(r.drugs[id].stop,r.stop);
};
test('Case review calculates unrounded CrCl and BMI with no life-history inference',()=>{
  const x=cases({}), y=cases({sex:'female'});
  assert.ok(Math.abs(x.bmi-74/1.75**2)<1e-10);
  assert.ok(Math.abs(x.clearance-59.2)<1e-10);
  assert.ok(Math.abs(y.clearance-50.32)<1e-10);
  assert.equal(x.anchor,65);
  assert.equal(x.clearanceSource,'Cockcroft–Gault estimate');
  assert.equal(x.stop,'');
  assert.equal(y.stop,'');
  assert.ok(targets.every(id=>!x.drugs[id].stop));
  assert.deepEqual(cases({}),x);
});
test('Case review uses unrounded clearance for each supported PK preset',()=>{
  for(const [value,anchor] of [[0,null],[29.999,null],[30,40],[49.999,40],[50,65],[79.999,65],[80,100],[120,100],[120.001,null],[500,null]]){
    const result=supplied(value);
    assert.equal(result.clearance,value);
    assert.equal(result.anchor,anchor);
    assert.equal(result.clearanceSource,'Entered CrCl');
    if(anchor==null) suspended(result); else assert.equal(result.stop,'');
  }
  assert.equal(lab({scr:1.85001}).anchor,40);
});
test('Case review rejects missing, conflicting or invalid renal results',()=>{
  for(const r of [lab({scr:null}),lab({crcl:85}),lab({scr:0}),lab({scr:'1.25'}),supplied(-1),supplied(Infinity),cases({labs:{}})]){
    suspended(r);assert.equal(r.anchor,null);assert.equal(r.clearance,null);
  }
});
test('Case review does not estimate for an unsupported weight, unstable function, dialysis or pregnancy',()=>{
  for(const extras of [{weight:121},{height:130},{conditions:['af','unstable']},{conditions:['af','dialysis']},{conditions:['af','pregnancy']}]){
    const r=cases(extras);
    suspended(r);assert.equal(r.clearance,null);
  }
  assert.equal(cases({weight:121,labs:{crcl:80}}).anchor,100);
  for(const id of ['unstable','dialysis','pregnancy']) suspended(cases({conditions:['af',id],labs:{crcl:65}}));
});
test('Case review fails closed on malformed demographics, lists and unknown codes',()=>{
  suspended(assess(null));
  for (const patch of [{age:17},{age:121},{age:46.5},{age:null},{weight:0},{weight:301},{height:251},{height:99},{sex:'unknown'},
    {conditions:[]},{conditions:['af','unknown']},{allergies:['other']},{allergies:null},{greens:null},{meds:null},
    {meds:[null]},{meds:[{id:'ibuprofen'}]},{meds:[{id:'unsupported',status:'current'}]}]) suspended(cases(patch));
});
test('Input limits reject invalid laboratory fields including unrecognised numeric formats',()=>{
  for(const [key,[lo,hi]] of Object.entries(LAB_BOUNDS)){
    for(const x of [lo-1,hi+1,NaN,Infinity,'1']){
      suspended(lab({[key]:x}));
    }
  }
});
test('Every clinical exclusion pauses all three drugs and active bleeding takes priority',()=>{
  for(const key of ['bleed','valve','liver','mitral','pregnancy','dialysis','unstable']) suspended(cases({conditions:['af',key]}));
  const r=cases({conditions:['bleed','valve','liver'],allergies:['warfarin'],meds:[{id:'aspirin',status:'current'}]});
  assert.match(r.stop,/urgent/);
  assert.match(copy(r),/Valve/);
  assert.match(copy(r),/liver/);
  assert.match(copy(r),/Aspirin/);
  assert.match(r.drugs.warfarin.notes.join(' '),/allergy/);
});
test('Each recorded target allergy affects only its own comparison',()=>{
  for(const target of targets){
    const r=cases({allergies:[target]});
    assert.equal(r.stop,'');
    for(const id of targets) assert.equal(Boolean(r.drugs[id].stop),id===target);
  }
});
test('Current and uncertain histories trigger overlap checks, past-only entries do not',()=>{
  for (const status of ['current','uncertain']){
    for(const id of [...targets,'other']) suspended(med(id,status));
    for(const id of ['aspirin','ibuprofen','naproxen','clopidogrel']) assert.match(copy(med(id,status)),/bleeding risk/);
    for(const id of ['rifampin','ketoconazole']){
      const r=med(id,status);
      assert.ok(r.drugs.apixaban.stop&&r.drugs.dabigatran.stop);
      assert.equal(r.drugs.warfarin.stop,'');
      assert.match(r.drugs.warfarin.notes.join(' '),/CYP/);
    }
  }
  assert.match(copy(med('aspirin','uncertain')),/Uncertain/);
  for(const [id] of MEDICINES) {
    const r=med(id,'past');
    assert.equal(r.stop,'');
    assert.doesNotMatch(copy(r),/bleeding risk/);
    assert.deepEqual(r.drugs,cases({}).drugs);
  }
  const both=cases({meds:[{id:'ibuprofen',status:'past'},{id:'ibuprofen',status:'current'}]});
  assert.match(copy(both),/bleeding risk/);
});
test('Agent-specific monitoring and dietary prompts do not alter the renal anchor',()=>{
  assert.match(cases({greens:true}).drugs.warfarin.notes.join(' '),/vitamin K/);
  assert.match(med('amiodarone').drugs.dabigatran.notes.join(' '),/P-gp/);
  assert.match(med('omeprazole').drugs.warfarin.notes.join(' '),/CYP/);
  assert.match(cases({age:80}).drugs.apixaban.notes.join(' '),/criterion/);
  assert.match(lab({scr:1.5}).drugs.apixaban.notes.join(' '),/criterion/);
  assert.match(cases({weight:60}).drugs.apixaban.notes.join(' '),/criterion/);
  assert.match(supplied(50).drugs.apixaban.notes.join(' '),/unavailable/);
  assert.match(lab({inr:null}).drugs.warfarin.notes.join(' '),/unavailable/);
  assert.match(copy(lab({platelets:null,alt:null})),/blood count and liver panel/);
  assert.equal(lab({inr:1.7,platelets:70}).anchor,cases({}).anchor);
});
test('Every supported condition and medication ID is unique',()=>{
  for(const entries of [CONDITIONS,MEDICINES]) assert.equal(new Map(entries).size,entries.length);
});
