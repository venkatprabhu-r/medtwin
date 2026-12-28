// Run with node --test pk.test.mjs. These checks exercise software behavior
// on fictional inputs. No patient outcomes or clinical thresholds are tested.
import test from 'node:test';
import assert from 'node:assert/strict';
import drugs from './evidence.json' with {type:'json'};
import { forecast } from './exposure-net.js';
import {
  compartments, diet, discussion, factor, kidneys, organEffects, pastEpisode,
  pct, profiles, renalNote, routeState, scenarioStop, sections, simulate,
  stageTime, stomach, toStage
} from './pk.js';

const histories = ['fast', 'usual', 'slow', 'none'];
const base = Object.freeze({
  condition:'usual', history:'usual', crcl:100, ibu:false, ulcer:false, greens:false
});
const organIds = ['stomach','small_intestine','liver','blood','kidney_l','bladder','heart','brain'];
const valid = (n) => Number.isFinite(n) && n >= 0 && n <= 1;
function near(x, y, tol=1e-11) {
  assert.ok(Math.abs(x-y) <= tol, 'Expected '+x+' within '+tol+' of '+y);
}
function organMap(d,c,r,t) {
  const notes=organEffects(d,c,r,t);
  const map=new Map(notes.map(note=>[note[0],note]));
  assert.equal(notes.length,map.size);
  for(const id of organIds){
    assert.ok(map.has(id),id);
    for(const text of map.get(id).slice(1,4)){
      assert.ok(typeof text==='string' && text.trim().length>0);
      assert.doesNotMatch(text,/undefined|NaN|Infinity/);
    }
  }
  return map;
}

test('Coverage includes every medicine, renal tier and named historical profile',()=>{
  assert.deepEqual(Object.keys(profiles).sort(),['apixaban','dabigatran','warfarin']);
  assert.deepEqual(drugs.map(d=>d.id).sort(),Object.keys(profiles).sort());
  assert.deepEqual(kidneys,[100,65,40]);
  for(const key of histories) assert.equal(scenarioStop({...base,history:key}),'');
});

test('Camera chapters cover 0–48 hours continuously and map back at every minute',()=>{
  assert.deepEqual(sections,[0,.5,1,8,48]);
  assert.equal(stageTime(-1,.5),0);
  assert.deepEqual(toStage(-10),[0,0]);
  assert.deepEqual(toStage(50),[3,1]);
  for(let step=0;step<4;step++){
    assert.deepEqual(toStage(sections[step]),[step,0]);
    assert.equal(stageTime(step,-.01),sections[step]);
    assert.equal(stageTime(step,1.01),sections[step+1]);
    assert.equal(toStage(sections[step+1]-1e-7)[0],step);
  }
  for(let m=0;m<=48*60;m++){
    const t=m/60, [step,f]=toStage(t);
    assert.ok(Number.isInteger(step) && step>=0 && step<4 && valid(f));
    near(stageTime(step,f),t);
  }
});

test('Invalid physical inputs fail, and the equal-rate limiting form is finite',()=>{
  for(const args of [[0,12,2],[1,-1,2],[1,12,NaN],[1,12,Infinity],[1,12,-1]]){
    assert.throws(()=>compartments(...args));
  }
  const ka=.5, t=2;
  for(const eps of [0,1e-11,-1e-11]){
    const p=compartments(ka,Math.LN2/(ka+eps),t);
    near(p.body,Math.exp(-1),1e-9);
    near(p.gut+p.body+p.removed,1);
  }
  assert.throws(()=>simulate('unlisted',base));
});

test('Neural inference abstains on missing observations and unsupported inputs',()=>{
  const good=[.82,.55,.26];
  for(const prior of [undefined,null,{},[],[1,2],new Array(3),[...good,0],
    [.8,undefined,.4],[.72,NaN,.5],[.7,Infinity,.2],[1.01,.3,.1],[.4,-.01,.4],['.7',.4,.3]]){
    assert.equal(forecast(1,12,12,prior),null);
  }
  for(const args of [[.499,12,12],[5.001,12,12],[NaN,12,12],[1,9.9,12],[1,45,47],
    [1,NaN,12],[1,12,11.99],[1,12,19.81],[1,12,Infinity],[1,12,'12']]){
    assert.equal(forecast(...args,good),null);
  }
  for(const args of [[.5,10,10],[5,44,44],[1,12,19.8]]){
    const y=forecast(...args,good);
    assert.equal(y.length,2);
    assert.ok(y.every(valid) && y[0]>=y[1]);
  }
});

const boundaryTimes=sections.flatMap(t=>[t-1e-8,t,t+1e-8]).filter(t=>t>=0&&t<=48);
for(const d of drugs){
  const id=d.id, p=profiles[id], warfarin=id==='warfarin';
  test(id+' | exclusions suppress exposure, 3D routes, organ findings and alternatives',()=>{
    for(const change of [
      {condition:'bleed'},{condition:'liver'},{condition:'valve'},{condition:'unknown'},
      {crcl:null},{crcl:0},{crcl:39},{crcl:NaN},{history:'unrecognized'}
    ]){
      const c={...base,ibu:true,ulcer:true,greens:true,...change};
      const stop=scenarioStop(c), r=simulate(id,c);
      assert.ok(stop);
      assert.equal(r.stop,stop);
      for(const key of ['ai','sample','typical','half','auc']) assert.ok(!(key in r));
      assert.equal(routeState(r,1,.6,c),null);
      assert.deepEqual(organEffects(d,c,r,3),[]);
      assert.equal(discussion(c,id).body,stop);
      assert.equal(renalNote(r,c),stop);
    }
  });

  test(id+' | history changes the fitted curve while the population comparator stays fixed',()=>{
    for(const crcl of kidneys){
      const [fast,usual,slow,none]=histories.map(history=>simulate(id,{...base,crcl,history}));
      assert.ok(fast.half<usual.half && usual.half<slow.half);
      assert.ok(fast.half<none.half && slow.half>none.half);
      for(const t of [24,48]){
        assert.ok(fast.sample(t).body<usual.sample(t).body && usual.sample(t).body<slow.sample(t).body);
        for(const r of [fast,usual,slow]) assert.deepEqual(r.typical(t),none.sample(t));
      }
    }
  });

  test(id+' | renal context and literature AUC are distinct from the fitted half-life',()=>{
    const expected={apixaban:[1,1.16,1.29],dabigatran:[1,1.5,3.2],warfarin:[null,null,null]};
    for(const history of histories){
      const results=kidneys.map(crcl=>simulate(id,{...base,history,crcl}));
      assert.deepEqual(results.map(r=>r.auc),expected[id]);
      for(const [i,r] of results.entries()){
        assert.deepEqual(r.prior,results[0].prior);
        if(i===0) continue;
        if(warfarin){
          assert.deepEqual(r.sample(24),results[0].sample(24));
        }else{
          assert.ok(r.sample(24).body>results[i-1].sample(24).body);
        }
      }
    }
  });

  test(id+' | ibuprofen, ulcer history and dietary flags change review without changing PK',()=>{
    const baseline=simulate(id,base), combinations=new Set();
    for(const ibu of [true,false]) for(const ulcer of [true,false]) for(const greens of [true,false]){
      const c={...base,ibu,ulcer,greens}, r=simulate(id,c);
      const notes=organMap(d,c,r,4), route=routeState(r,2,4,c);
      assert.deepEqual(r.ai,baseline.ai);
      assert.equal(r.half,baseline.half);
      assert.equal(r.auc,baseline.auc);
      for(const t of [0,4,12,24,48]) assert.deepEqual(r.sample(t),baseline.sample(t));
      assert.equal(route.stomach,ibu||ulcer);
      assert.equal(notes.get('stomach')[4],ibu||ulcer);
      assert.equal(notes.get('stomach')[3],stomach(c));
      assert.equal(route.vitamin,warfarin&&greens);
      assert.equal(notes.get('liver')[4],warfarin&&greens);
      assert.equal(diet(d,c)!==diet(d,base),warfarin&&greens);
      combinations.add(stomach(c));
    }
    assert.equal(combinations.size,4);
  });

  for(const crcl of kidneys) for(const history of histories){
    test(id+' | CrCl '+crcl+' | '+history+' | 3D and PK agree',()=>{
      const c={...base,crcl,history},r=simulate(id,c);
      assert.equal(r.stop,'');
      assert.equal(r.base,p.half[kidneys.indexOf(crcl)]);
      assert.deepEqual(r.prior,pastEpisode(id,history));
      if(history==='none'){
        assert.equal(r.prior,null);
        assert.equal(r.ai,null);
        assert.equal(r.half,r.base);
      }else{
        assert.equal(r.prior.length,3);
        assert.ok(r.prior.every(valid));
        assert.deepEqual(r.ai,forecast(p.ka,p.ref,r.base,r.prior));
        assert.ok(r.ai.every(valid)&&r.ai[0]>r.ai[1]);
        assert.ok(r.half>=.7*r.base&&r.half<=1.35*r.base);
        const error=fn=>[24,48].reduce((s,t,i)=>s+(fn(t).body-r.ai[i])**2,0);
        assert.ok(error(r.sample)<=error(r.typical)+1e-11);
        // Projection onto a single half-life should retain the two forecasts
        // to within half a percentage point on these fixed toy profiles.
        for(const [i,t] of [24,48].entries()) near(r.sample(t).body,r.ai[i],.005);
      }
      assert.equal(routeState(r,-1,0,c),null);
      const peak=r.sample(r.peakHour);
      near(peak.inflow,peak.outflow);
      assert.ok(peak.body>0 && r.peakHour>0 && r.peakHour<48);
      const times=[...boundaryTimes,r.peakHour,4,12,24,36].sort((a,b)=>a-b);
      let last={gut:1,removed:0};
      for(const t of times){
        const v=r.sample(t), [step]=toStage(t), route=routeState(r,step,t,c);
        near(v.gut+v.body+v.removed,1);
        assert.ok([v.gut,v.body,v.removed].every(valid));
        assert.ok(v.gut<=last.gut+1e-13 && v.removed>=last.removed-1e-13);
        near(v.inflow,p.ka*v.gut);
        near(v.outflow,Math.LN2/r.half*v.body);
        assert.ok(v.body<=peak.body+1e-12);
        if(history==='none') assert.deepEqual(v,r.typical(t));
        for(const k of ['gut','body','removed']) near(route[k],v[k]);
        near(route.level,v.body/peak.body);
        near(route.weight,[v.gut,Math.sqrt(v.gut),v.body/peak.body,v.outflow/peak.outflow][step]);
        assert.ok(route.weight>=0 && route.weight<=1+1e-12);
        assert.equal(route.renal,crcl<80);
        last=v;
      }
      for(const t of [0,r.peakHour,48]){
        const m=organMap(d,c,r,t), v=r.sample(t);
        assert.ok(m.get('small_intestine')[2].includes(pct(v.gut)));
        assert.ok(m.get('blood')[2].includes(pct(v.body)));
        assert.equal(m.get('kidney_l')[4],crcl<80);
        assert.equal(m.get('kidney_l')[3],renalNote(r,c));
        if(!warfarin) assert.ok(renalNote(r,c).includes(factor(r.auc)));
      }
    });
  }
}

test('Alternative discussions respond to relevant review contexts',()=>{
  for(const [id,change] of [['warfarin',{greens:true}],['dabigatran',{crcl:40}],
      ['dabigatran',{ulcer:true}],['apixaban',{ibu:true}]]){
    assert.notDeepEqual(discussion({...base,...change},id),discussion(base,id));
  }
  assert.notEqual(stomach({...base,condition:'bleed'}),stomach(base));
});
