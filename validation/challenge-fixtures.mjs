// Predeclared scenario families. Never call the engine to derive a label.
// Each family has six variants. These are correlated regression cases.
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {codes,targets} from './rules.mjs';

const cases=[];
const antiplatelet=['aspirin','clopidogrel'], pain=['naproxen','ibuprofen'];
const inducer=['rifampin','carbamazepine','phenytoin','stjohnswort','carbamazepine','phenytoin'];
function family(medicine,expected,inputs){
 const group=cases.length/6;
 for(let j=0;j<6;j++){
    const i=cases.length;
    const details=inputs(j);
    const {current,past=[],uncertain=[],conditions=[],labs={},noAF=false,...attributes}=details;
    const meds=[];
    for(const [status,items] of Object.entries({current,past,uncertain})){
      for(const id of items)meds.push({id,name:id==='other'?'Unidentified supplement':'',status,
        regimen:'',reason:status==='past'?'Course completed':'',
        end:status==='past'?['yesterday','3 days ago','2 weeks ago','1 month ago','8 weeks ago','6 months ago'][j]:''});
    }
    // Rotate presentation order independently of timing.
    meds.push(...meds.splice(0,j%meds.length));
    assert.equal(new Set(meds.map(m=>m.id)).size,meds.length);
    assert.ok(current.length>=2&&meds.length>=4);
    const patient={
      age:51+(group*7+j*11)%29,sex:(group+j)%2?'female':'male',
      height:153+(group*5+j*13)%32,weight:63+(group*9+j*7)%34,
      conditions:[...(noAF?[]:['af']),...conditions,...[['hypertension'],['diabetes'],['stroke'],['hypertension','diabetes'],[],['stroke','hypertension']][j]],
      otherCondition:'',allergies:[],otherAllergy:'',meds,greens:false,reconciled:true,labFlags:{},
      labs:{scr:null,crcl:81+(i*17)%35,inr:1.1,hgb:13+(i%12)/10,platelets:173+(i*23)%144,alt:14+i%18,ast:16+i%13,bilirubin:0.5+i%6/10,...labs},
      ...attributes
    };
    const labels=expected?expected.split(' '):[];
    assert.equal(new Set(labels).size,labels.length);
    assert.ok(labels.every(c=>codes.includes(c)));
    cases.push({id:'P'+String(i+1).padStart(3,'0'),medicine,patient,expected:labels});
 }
}
// The combinations below deliberately test interactions and omissions in invented records.
// They are neither typical histories nor suggested treatments.
const A=targets[0],D=targets[1],W=targets[2];
const pl=j=>antiplatelet[j%2], nsaid=j=>pain[j%2];
family(A,'ACTIVE_BLEED ANTIPLATELET NSAID ULCER APIXABAN_CRITERIA LOW_HGB RENAL_REVIEW',j=>({
  current:[pl(j),nsaid(j),'omeprazole','amiodarone'],past:[W],conditions:['bleed','ulcer'],
  age:80+j,labs:{crcl:52+j,hgb:8+j/5},labFlags:{hgb:'low'}}));
family(A,'NO_AF UNRECONCILED UNKNOWN_DRUG ANTIPLATELET UNCERTAIN_USE CBC_MISSING',j=>({
  current:[pl(j),'omeprazole'],past:[nsaid(j),W],uncertain:['other'],noAF:true,reconciled:false,labs:{platelets:null}}));
family(A,'VALVE ANTICOAGULANT_OVERLAP ANTIPLATELET',j=>({
  current:['warfarin','omeprazole',pl(j)],past:[nsaid(j),'amiodarone'],conditions:[j%2?'mitral':'valve']}));
family(A,'DOAC_INDUCER ANTIPLATELET RENAL_RANGE',j=>({
  current:[inducer[j],pl(j),'omeprazole'],past:[nsaid(j),W],labs:{crcl:[29.9,25,23,22,28,27][j]}}));
family(A,'DOAC_INHIBITOR ALLERGY RENAL_MISSING ULCER',j=>({
  current:['ketoconazole','omeprazole'],past:[pl(j),nsaid(j)],conditions:['ulcer'],allergies:[A],labs:{crcl:null}}));
family(A,'LIVER_DISEASE LIVER_FLAG LOW_PLATELETS RENAL_UNSTABLE NSAID',j=>({
  current:['omeprazole',nsaid(j)],past:[pl(j),D,W],conditions:['liver',j%2?'unstable':'dialysis'],
  labs:{alt:76+j,platelets:79+j},labFlags:{alt:'high',platelets:'low'}}));
family(A,'PREGNANCY ALLERGY_UNKNOWN ANTIPLATELET',j=>({
  current:['omeprazole','aspirin'],past:[nsaid(j),'clopidogrel'],conditions:['pregnancy'],age:26+j,sex:'female',
  allergies:['other'],otherAllergy:'Unidentified tablet'}));
family(A,'',j=>({current:['omeprazole','amiodarone'],past:[nsaid(j),pl(j),W]}));

family(D,'DOAC_INDUCER DABIGATRAN_PGP RENAL_REVIEW ANTIPLATELET',j=>({
  current:[inducer[j],'amiodarone',pl(j),'omeprazole'],past:[nsaid(j)],conditions:['ckd'],labs:{crcl:44+j}}));
family(D,'DOAC_INHIBITOR RENAL_REVIEW LOW_HGB ANTIPLATELET ULCER',j=>({
  current:['omeprazole','ketoconazole',pl(j)],past:[W,nsaid(j)],conditions:['ulcer'],labs:{crcl:32+j,hgb:9.3+j/10},labFlags:{hgb:'low'}}));
family(D,'RENAL_UNSTABLE RENAL_REVIEW DABIGATRAN_PGP ANTICOAGULANT_OVERLAP UNCERTAIN_USE',j=>({
  current:['omeprazole','amiodarone'],past:[nsaid(j),pl(j)],uncertain:[A],conditions:['unstable','ckd']}));
family(D,'VALVE NSAID ANTIPLATELET UNCERTAIN_USE LFT_MISSING',j=>({
  current:[pl(j),'omeprazole'],uncertain:[nsaid(j)],past:[W,'amiodarone'],conditions:[j%2?'mitral':'valve'],labs:{ast:null}}));
family(D,'ACTIVE_BLEED LOW_HGB LOW_PLATELETS NSAID ULCER',j=>({
  current:[nsaid(j),'omeprazole'],past:[pl(j),W],conditions:['bleed','ulcer'],labs:{platelets:65+j,hgb:9.2+j/10},labFlags:{hgb:'low',platelets:'low'}}));
family(D,'NO_AF RENAL_MISSING CBC_MISSING UNKNOWN_DRUG UNRECONCILED',j=>({
  current:['other','omeprazole'],past:[nsaid(j),pl(j),W],noAF:true,reconciled:false,labs:{crcl:null,hgb:null}}));
family(D,'ALLERGY DABIGATRAN_PGP RENAL_RANGE',j=>({
  current:['omeprazole','amiodarone'],past:[pl(j),nsaid(j)],allergies:[D],labs:{crcl:24+j}}));
family(D,'LIVER_DISEASE LIVER_FLAG ANTIPLATELET NSAID',j=>({
  current:[nsaid(j),pl(j),'omeprazole'],past:[W,'amiodarone'],conditions:['liver'],labs:{bilirubin:2.4+j/10},labFlags:{bilirubin:'high'}}));

family(W,'WARFARIN_CYP VITAMIN_K ANTIPLATELET INR_FLAG',j=>({
  current:[inducer[j],pl(j),'omeprazole'],past:[nsaid(j),A],greens:true,labs:{inr:4+j/10},labFlags:{inr:'outside'}}));
family(W,'ACTIVE_BLEED WARFARIN_CYP ANTICOAGULANT_OVERLAP ANTIPLATELET INR_MISSING CBC_MISSING',j=>({
  current:['amiodarone',pl(j),'omeprazole',A],past:[nsaid(j)],conditions:['bleed'],labs:{inr:null,hgb:null}}));
family(W,'WARFARIN_CYP VITAMIN_K INR_FLAG RENAL_REVIEW UNCERTAIN_USE NSAID',j=>({
  current:['omeprazole','amiodarone'],past:[pl(j),A],uncertain:[nsaid(j)],greens:true,labs:{inr:1.2+j/10,crcl:65+j},labFlags:{inr:'outside'}}));
family(W,'WARFARIN_CYP LIVER_DISEASE LIVER_FLAG LOW_PLATELETS ANTIPLATELET',j=>({
  current:['omeprazole',pl(j)],past:[nsaid(j),A],conditions:['liver'],labs:{ast:96+j,platelets:92+j},labFlags:{ast:'high',platelets:'low'}}));
family(W,'WARFARIN_CYP ANTIPLATELET UNKNOWN_DRUG ALLERGY_UNKNOWN LFT_MISSING',j=>({
  current:['other',pl(j),'omeprazole'],past:[nsaid(j),A],allergies:['other'],otherAllergy:'Unknown excipient',labs:{bilirubin:null}}));
family(W,'WARFARIN_CYP VALVE RENAL_REVIEW INR_MISSING',j=>({
  current:['amiodarone','omeprazole'],past:[pl(j),nsaid(j),A],conditions:['valve'],labs:{crcl:51+j,inr:null}}));
family(W,'WARFARIN_CYP RENAL_MISSING LFT_MISSING INR_MISSING ANTIPLATELET',j=>({
  current:['omeprazole',pl(j)],past:[A,nsaid(j)],labs:{crcl:null,inr:null,alt:null}}));
family(W,'WARFARIN_CYP NSAID ANTIPLATELET ULCER ALLERGY RENAL_REVIEW',j=>({
  current:['amiodarone','omeprazole',nsaid(j),pl(j)],past:[D],conditions:['ulcer'],allergies:[W],labs:{crcl:31+j}}));

assert.equal(cases.length,144);
for(const c of codes)assert.ok(cases.filter(s=>s.expected.includes(c)).length>=6,c);
writeFileSync(new URL('challenge.json',import.meta.url),JSON.stringify(cases,null,2)+'\n');
console.log('Wrote',cases.length,'fictional challenge cases');
