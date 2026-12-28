import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {timeline,timelineError,intervalMarkup,singleBands,fittedHistory,mountExposureResearch} from './exposure-research.js';
import {example,toScenario,targets} from './patient.js';
import {compartments,profiles,kidneys,pastEpisode} from './pk.js';
import {explainExposure} from './insight.js';
import research from './uncertainty.json' with {type:'json'};
import model from './exposure-net.json' with {type:'json'};

const config=crcl=>{
 const p=example();
 p.labs={...p.labs,scr:null,crcl};
 return toScenario(p);
};
const eps=(x,y)=>assert(Math.abs(x-y)<1e-11,'expected '+x+' close to '+y);
const events=(...hours)=>hours.map(hour=>({hour,included:true}));

test('Repeated PK conserves mass at every half-hour for all medicines and all past/current presets',()=>{
 const plan=events(-72,-15,-4.5,-0.5,0,5.5,33,48);
 plan[1].included=false;
 for(const id of targets)for(const earlier of kidneys)for(const current of kidneys){
   const model=timeline(config(current),id,earlier,plan);
   assert.equal(model.stop,'');
   let removed=0;
   for(let t=-72;t<=48;t+=0.5){
     const s=model.sample(t);
     assert.equal(s.inputs,plan.filter(e=>e.included&&e.hour<=t).length);
     eps(s.gut+s.body+s.removed,s.inputs);
     eps(s.rows.reduce((sum,event)=>sum+event.body,0),s.body);
     assert(s.possible>=s.body&&s.body>=s.earlier&&s.earlier>=0);
     assert(s.removed>=removed-1e-11);
     removed=s.removed;
   }
 }
});

test('Zero-hour switch carries pending and systemic units forward using the new half-life',()=>{
 const p=profiles.dabigatran;
 const model=timeline(config(40),'dabigatran',100,events(-.5));
 const initial=compartments(p.ka,13,.5);
 eps(model.sample(0).body,initial.body);
 eps(model.sample(0).gut,initial.gut);
 const actual=model.sample(12);
 const step=compartments(p.ka,18,12);
 eps(actual.gut,initial.gut*step.gut);
 eps(actual.body,initial.body*2**(-12/18)+initial.gut*step.body);
 assert(actual.body>timeline(config(100),'dabigatran',100,events(-.5)).sample(12).body);
});

test('With a static preset the closed form equals the sum of independent events',()=>{
 for(const id of targets)for(const k of kidneys){
   const p=profiles[id],half=p.half[kidneys.indexOf(k)];
   const plan=events(7,-40,0,21);
   const sim=timeline(config(k),id,k,plan);
   for(const at of [-72,-40,-20,0,1,8,48]){
     const r=sim.sample(at);
     eps(r.body,plan.filter(e=>e.hour<=at).reduce((total,e)=>total+compartments(p.ka,half,at-e.hour).body,0));
   }
   assert.equal(plan[0].hour,7);
   plan[0].hour=-50;
   assert.equal(sim.sample(-49).inputs,0,'Model must retain an independent snapshot');
 }
});
test('Omissions stay visible without adding mass and later events cannot affect earlier values',()=>{
 const p=events(-5,0,24);
 p[0].included=false;
 const r=timeline(config(65),'apixaban',100,p);
 const atZero=r.sample(0);
 assert.equal(atZero.body,0);assert.equal(atZero.gut,1);
 assert(atZero.possible>0);
 assert.deepEqual(atZero.rows.map(x=>x.status),['Omitted','Counted','Later']);
 const omitted=timeline(config(65),'apixaban',100,p.map(x=>({...x,included:false}))).sample(48);
 assert.equal(omitted.inputs+omitted.gut+omitted.body+omitted.removed,0);
 assert(omitted.possible>0);
});
test('Bounded fictional timeline rejects empty, duplicate and impossible hours',()=>{
 for(const invalid of [null,[],[null],[{}],events(0,0),events(.2),events(-73),events(49),events(NaN),events('1'),events(0,1,2,3,4,5,6,7,8)]){
   assert(timelineError(invalid));
   assert(timeline(config(100),'warfarin',40,invalid).stop);
 }
 assert(timeline(config(65),'warfarin',10,events(0)).stop);
 const sim=timeline(config(40),'warfarin',40,events(0));
 for(const invalid of [-75,NaN,Infinity,48.1,'0'])assert.throws(()=>sim.sample(invalid),RangeError);
});
test('Unknown or blocked scenarios disable all experimental outputs',()=>{
 const p=example();
 p.conditions.push('bleed');
 const stopped=toScenario(p);
 for(const id of targets)for(const c of [null,stopped,config(20),config(125),{...config(65),crcl:40}]){
   assert(timeline(c,id,65,events(0)).stop);
   assert.equal(singleBands(c,id,'slow',24),null);
   assert.equal(intervalMarkup(c,id,'fast',24),'');
   const root={innerHTML:''};
   mountExposureResearch(root,c,id);
   assert(root.innerHTML.includes('rxUnavailable'));
   assert(!root.innerHTML.includes('rxAdd'));
 }
 assert(timeline(config(65),'unknown',65,events(0)).stop);
 const allergy=toScenario({...example(),allergies:['apixaban']});
 assert(timeline(allergy,'apixaban',65,events(0)).stop);
 assert.equal(singleBands(allergy,'apixaban','usual',24),null);
 assert(!timeline(allergy,'warfarin',65,events(0)).stop);
});
test('Fitted history recovers the known multiplier on noiseless grid points',()=>{
 for(const p of Object.values(profiles))for(const half of p.half)for(const m of [.7,.825,1,1.12,1.35]){
   const prior=[4,12,24].map(v=>compartments(p.ka,p.ref*m,v).body);
   const fitted=fittedHistory(p,half,prior);
   [24,48].forEach((t,i)=>eps(fitted[i],compartments(p.ka,half*m,t).body));
 }
 assert.equal(fittedHistory(profiles.warfarin,40,[1,NaN,0]),null);
});
test('All single-input bands match the model being explained and abstain when inputs are unsupported',()=>{
 for(const id of targets)for(const k of kidneys)for(const kind of ['slow','fast','usual'])for(const t of [24,48]){
   const c=config(k),m=profiles[id],bands=singleBands(c,id,kind,t);
   eps(bands.neural.estimate,explainExposure(c,id,kind,t).prediction);
   eps(bands.reference.estimate,compartments(m.ka,m.half[kidneys.indexOf(k)],t).body);
   eps(bands.fitted.estimate,fittedHistory(m,m.half[kidneys.indexOf(k)],pastEpisode(id,kind))[t===24?0:1]);
   for(const v of Object.values(bands))assert(v.lo>=0&&v.lo<v.estimate&&v.hi>v.estimate&&v.hi<=1);
   assert(intervalMarkup(c,id,kind,t).includes('Prediction band'));
 }
 assert.equal(singleBands(config(65),'warfarin','none',24),null);
 assert.equal(singleBands(config(65),'apixaban','fast',36),null);
});

test('Calibration is tied to frozen weights, PK presets, independent profiles and the finite-sample joint rank',()=>{
 const raw=readFileSync(new URL('./exposure-net.json',import.meta.url),'utf8').replaceAll('\r\n','\n');
 const d=research.design;
 assert.equal(createHash('sha256').update(raw).digest('hex'),d.modelSha256Lf);
 assert.deepEqual(d.parameters,{profiles,kidneys});
 assert.deepEqual(d.horizons,[24,48]);
 assert(![model.design.trainSeed,model.design.testSeed,model.design.optimizerSeed].includes(d.seed));
 assert.equal(d.rank,Math.ceil((d.calibrationPerCell+1)*d.coverage));
 assert.equal(d.totalCalibration,18000);
 assert.equal(d.totalTest,18000);
 for(const stress of ['stable','noise','drift'])for(const method of ['reference','neural','fitted']){
   const pooled=research.byDrug.all[stress][method];
   const rows=targets.flatMap(id=>kidneys.map(k=>research.byCell[id][k][stress][method]));
   assert.equal(rows.reduce((s,r)=>s+r.n,0),d.totalTest);
   assert.equal(rows.reduce((s,r)=>s+r.covered,0),pooled.covered);
   eps(rows.reduce((s,r)=>s+r.maePp*r.n,0)/d.totalTest,pooled.maePp);
   eps(pooled.jointCoverage,pooled.covered/pooled.n);
   eps(pooled.maePp,(pooled.mae24Pp+pooled.mae48Pp)/2);
 }
});
test('Stress outputs expose both reversals of history usefulness and loss of nominal coverage',()=>{
 const {stable,noise,drift}=research.byDrug.all;
 assert(stable.neural.jointCoverage>.85&&stable.neural.jointCoverage<.95);
 assert(noise.neural.jointCoverage<stable.neural.jointCoverage);
 assert(drift.neural.jointCoverage<noise.neural.jointCoverage);
 assert(stable.fitted.maePp<stable.reference.maePp);
 assert(drift.fitted.maePp>drift.reference.maePp);
 assert(drift.neural.maePp>drift.reference.maePp);
 for(const id of [...targets,'all'])for(const k of ['stable','noise','drift']){
   const row=research.byDrug[id][k],paired=research.paired[id][k];
   eps(row.fitted.maePp-row.neural.maePp,paired.fittedMinusNeuralPp);
   assert(paired.pairedBootstrap95Pp[0]<=paired.pairedBootstrap95Pp[1]);
 }
});
