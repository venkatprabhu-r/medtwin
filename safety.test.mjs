import {test} from 'node:test';
import assert from 'node:assert/strict';
import {screen} from './safety.js';
import {example, targets, evaluateCase} from './patient.js';

function base(changes={}){
 return {...example(),age:65,sex:'male',height:174,weight:82,conditions:['af'],greens:false,
    meds:[],allergies:[],reconciled:true,labFlags:{},limits:{},labs:{...example().labs,scr:0.9},...changes};
}
const medication=(id,status='current')=>({id,status});
const codes=(p,id='apixaban')=>screen(p,id).filter(r=>r.level!=='info').map(r=>r.code);
const locked=(p,id)=>screen(p,id).some(r=>['urgent','hold'].includes(r.level));
const keys=['code','title','reason','action','level','organ','source','url'].sort();
test('A quiet software screen does not issue a safety clearance',()=>{
 for(const id of targets)assert.deepEqual(screen(base(),id),[]);
 assert.throws(()=>screen(base(),'not_supported'),RangeError);
});
test('Each finding has fixed-key provenance and a supported 3D region',()=>{
 const p=base({conditions:['af','stroke','ulcer','hypertension','ckd','liver','valve','bleed'],
    meds:['warfarin','ibuprofen','aspirin','naproxen','clopidogrel','rifampin','ketoconazole','amiodarone','other'].map(k=>medication(k,'uncertain')),
    allergies:targets,greens:true,labFlags:{hgb:'low',inr:'outside',alt:'high',platelets:'low'}});
 for(const id of targets){
  const alerts=screen(p,id);
  assert.equal(alerts[0].code,'ACTIVE_BLEED');assert.equal(alerts[0].level,'urgent');
  assert.equal(alerts.filter(r=>r.level==='urgent').length,1);
  assert.equal(new Set(alerts.map(r=>r.code)).size,alerts.length);
  assert.ok(alerts.some(r=>r.code==='ALLERGY'));
  assert.ok(alerts.some(r=>r.code==='NSAID'&&r.reason.includes('Ibuprofen')&&r.reason.includes('Naproxen')));
  let last=0;
  for(const f of alerts){
   assert.deepEqual(Object.keys(f).sort(),keys);
   assert.ok(Object.values(f).every(v=>typeof v==='string'&&v.length>0));
   assert.equal(new URL(f.url).protocol,'https:');
   assert.ok(['blood','brain','kidney_l','liver','heart','stomach'].includes(f.organ));
   const priority=['urgent','hold','review','info'].indexOf(f.level);
   assert.ok(priority>=last);last=priority;
  }
 }
});
test('Simulation pauses agree with the core assessment for valid structured cases',()=>{
 const variants=[
   ...['bleed','valve','mitral','pregnancy','unstable','dialysis','liver','other','stroke','ckd'].map(c=>base({conditions:['af',c]})),
   ...[...targets,'other'].map(id=>base({allergies:[id]})),
   ...[...targets,'other','ketoconazole','rifampin','aspirin'].map(id=>base({meds:[medication(id)]})),
   ...[29.9,30,49.9,50,79.9,80,119,120,120.1,null].map(crcl=>base({labs:{...base().labs,scr:null,crcl}})),
   base({labFlags:{scr:'unstable'}}),base({conditions:[]}),base({reconciled:false}),base({weight:122})
 ];
 for(const p of variants)for(const id of targets)assert.equal(locked(p,id),!!evaluateCase(p).drugs[id].stop);
});
test('Medication status controls overlap without parsing clinical free text',()=>{
 const raw='<b>aspirin</b>';
 const p=base({meds:[{...medication('ibuprofen','past'),reason:raw},medication('naproxen','uncertain'),medication('clopidogrel')]});
 const old=JSON.stringify(p);
 assert.deepEqual(codes(p),['NSAID','ANTIPLATELET','UNCERTAIN_USE']);
 assert(!JSON.stringify(screen(p,'warfarin')).includes(raw));
 assert.equal(JSON.stringify(p),old);
 assert.deepEqual(codes(base({meds:[medication('warfarin','past')]})),[]);
});
test('Agent-specific CYP, P-gp, diet and AF criteria remain distinct',()=>{
 const p=base({age:80,meds:[medication('amiodarone')],greens:true});
 assert(codes(p,'apixaban').includes('APIXABAN_CRITERIA'));
 assert(codes(p,'dabigatran').includes('DABIGATRAN_PGP'));
 assert(codes(p,'warfarin').includes('WARFARIN_CYP'));
 assert(codes(p,'warfarin').includes('VITAMIN_K'));
 assert(!codes(p,'dabigatran').includes('VITAMIN_K'));
 const q=base({meds:[medication('ketoconazole'),medication('rifampin')]});
 assert.deepEqual(codes(q,'apixaban'),['DOAC_INDUCER','DOAC_INHIBITOR']);
 assert.deepEqual(codes(q,'dabigatran'),['DOAC_INDUCER','DOAC_INHIBITOR']);
 assert.deepEqual(codes(q,'warfarin'),['WARFARIN_CYP']);
});
test('Missing and manually flagged results stay distinct and preserve the entered values',()=>{
 const incomplete=base({labs:{scr:0.9}});
 assert.deepEqual(codes(incomplete,'warfarin'),['INR_MISSING','CBC_MISSING','LFT_MISSING']);
 const marked=base({labFlags:{inr:'outside',hgb:'low',platelets:'low',ast:'high',alt:'high',bilirubin:'high'}});
 assert.deepEqual(codes(marked,'warfarin'),['INR_FLAG','LOW_HGB','LOW_PLATELETS','LIVER_FLAG']);
 assert(!codes(marked,'dabigatran').includes('INR_FLAG'));
 assert.match(screen(marked,'warfarin').find(f=>f.code==='LIVER_FLAG').reason,/ALT.*AST.*bilirubin/i);
});
test('Only entered limits or flags activate numerical review. Equality does not cross a boundary',()=>{
 const labs=base().labs;
 const extreme={...labs,hgb:6,platelets:30,alt:1000,inr:8};
 const p=base({labs:extreme});
 assert.deepEqual(codes(p,'warfarin'),[]);
 const limits={hgb:6,platelets:30,alt:1000,inr:8};
 assert.deepEqual(codes({...p,limits},'warfarin'),[]);
 const flagged={...p,limits:{hgb:7,platelets:40,alt:500,inr:6}};
 assert.deepEqual(codes(flagged,'warfarin'),['INR_FLAG','LOW_HGB','LOW_PLATELETS','LIVER_FLAG']);
 assert.match(screen(flagged,'warfarin')[0].reason,/above the entered limit of 6/);
 assert.deepEqual(codes(base({limits:{inrLow:2}}),'warfarin'),['INR_FLAG']);
});
test('Malformed or missing input cannot silently qualify',()=>{
 for(const p of [null,{},base({meds:[null]}),base({height:0}),base({age:150}),base({labs:{...base().labs,crcl:90}})]){
    assert.equal(locked(p,'warfarin'),true);
 }
});
