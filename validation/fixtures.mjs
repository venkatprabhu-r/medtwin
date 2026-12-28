// The alert sets below are human-readable software specifications. No call to screen,
// assess or toScenario is made here. A missing entry in a set is an explicit negative.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {codes,targets} from './rules.mjs';
const cases=[];
function spec(expect,change={}){
 const i=cases.length;
 const medicine=targets[i%3];
 const {conditions=[],current=[],past=[],uncertain=[],labs={},noAF=false,...attributes}=change;
 const meds=[];
 for(const [status,ids] of Object.entries({current,past,uncertain}))for(const id of ids)meds.push({
    id,name:id==='other'?'Unidentified supplement':'',status,
    end:status==='past'?(i%2?'2 months ago':'6 months ago'):'',
    regimen:'',reason:status==='past'?'Course completed':''
 });
 const patient={
    age:42+(i*17)%37,sex:i%2?'female':'male',height:157+(i*7)%26,weight:62+(i*7)%26,
    conditions:[...(noAF?[]:['af']),...conditions],otherCondition:'',allergies:[],otherAllergy:'',
    meds,greens:false,reconciled:true,labFlags:{},
    labs:{scr:null,crcl:82+(i*11)%28,inr:1.1,hgb:14+(i%3)/10,platelets:200+(i*11)%66,
          alt:15+(i*2)%14,ast:16+(i*7)%13,bilirubin:0.6+(i%3)/10,...labs},
    ...attributes
 };
 const expected=expect?expect.split(' '):[];
 assert.ok(expected.every(c=>codes.includes(c)));
 assert.equal(new Set(expected).size,expected.length);
 cases.push({id:'M'+String(i+1).padStart(3,'0'),medicine,patient,expected});
}
// A, D and W rotate in order across every row. 001-012. Controls, indications and bleed.
spec('');
spec('',{conditions:['hypertension','diabetes']});
spec('',{past:['ibuprofen','omeprazole']});
spec('ACTIVE_BLEED',{conditions:['bleed']});
spec('ACTIVE_BLEED NSAID',{conditions:['bleed'],current:['naproxen']});
spec('ACTIVE_BLEED ANTIPLATELET',{conditions:['bleed'],current:['aspirin']});
spec('NO_AF',{noAF:true,conditions:['stroke']});
spec('NO_AF',{noAF:true});
spec('VALVE',{conditions:['valve']});
spec('VALVE',{conditions:['mitral']});
spec('PREGNANCY',{sex:'female',age:31,conditions:['pregnancy']});
spec('PREGNANCY',{sex:'female',age:28,conditions:['pregnancy']});
// 013-024. Disease scope and incomplete information.
spec('LIVER_DISEASE',{conditions:['liver']});
spec('LIVER_DISEASE ULCER',{conditions:['liver','ulcer']});
spec('RENAL_UNSTABLE',{conditions:['unstable']});
spec('RENAL_UNSTABLE',{conditions:['dialysis']});
spec('RENAL_UNSTABLE',{labs:{scr:1.1,crcl:null},labFlags:{scr:'unstable'}});
spec('RENAL_MISSING',{labs:{crcl:null}});
spec('RENAL_MISSING CBC_MISSING',{labs:{crcl:null,hgb:null}});
spec('UNRECONCILED',{reconciled:false});
spec('UNRECONCILED LFT_MISSING',{reconciled:false,labs:{ast:null}});
spec('ALLERGY',{allergies:['apixaban']});
spec('ALLERGY',{allergies:['dabigatran']});
spec('ALLERGY',{allergies:['warfarin']});
// 025-036. Alternative target allergens, active, uncertain and completed treatment.
spec('',{allergies:['warfarin']});
spec('',{allergies:['apixaban']});
spec('ALLERGY_UNKNOWN',{allergies:['other'],otherAllergy:'Unspecified antibiotic'});
spec('ALLERGY_UNKNOWN ULCER',{allergies:['other'],otherAllergy:'Unidentified analgesic',conditions:['ulcer']});
spec('ANTICOAGULANT_OVERLAP',{current:['apixaban']});
spec('ANTICOAGULANT_OVERLAP',{current:['warfarin']});
spec('ANTICOAGULANT_OVERLAP UNCERTAIN_USE',{uncertain:['dabigatran']});
spec('',{past:['dabigatran','aspirin']});
spec('UNKNOWN_DRUG',{current:['other']});
spec('UNKNOWN_DRUG UNCERTAIN_USE',{uncertain:['other']});
spec('',{past:['other']});
spec('',{past:['apixaban','amiodarone']});
// 037-048. Inducer and inhibitor exposure with drug-specific comparators.
spec('DOAC_INDUCER',{current:['rifampin']});
spec('DOAC_INDUCER UNCERTAIN_USE',{uncertain:['rifampin']});
spec('WARFARIN_CYP',{current:['rifampin']});
spec('DOAC_INHIBITOR',{current:['ketoconazole']});
spec('DOAC_INHIBITOR UNCERTAIN_USE',{uncertain:['ketoconazole']});
spec('WARFARIN_CYP',{current:['ketoconazole']});
spec('',{past:['rifampin']});
spec('',{past:['ketoconazole']});
spec('WARFARIN_CYP',{current:['amiodarone']});
spec('',{current:['omeprazole']});
spec('DABIGATRAN_PGP',{current:['amiodarone']});
spec('WARFARIN_CYP',{current:['omeprazole']});
// 049-060. Shared bleeding triggers and negative time controls.
spec('NSAID',{current:['ibuprofen']});
spec('NSAID',{current:['naproxen']});
spec('NSAID UNCERTAIN_USE',{uncertain:['ibuprofen']});
spec('NSAID',{current:['ibuprofen','naproxen']});
spec('ANTIPLATELET',{current:['aspirin']});
spec('ANTIPLATELET',{current:['clopidogrel']});
spec('ANTIPLATELET UNCERTAIN_USE',{uncertain:['clopidogrel']});
spec('NSAID ANTIPLATELET ULCER',{current:['aspirin','ibuprofen'],conditions:['ulcer']});
spec('ULCER',{conditions:['ulcer'],past:['aspirin']});
spec('',{past:['clopidogrel','naproxen']});
spec('ULCER',{conditions:['ulcer'],past:['ibuprofen']});
spec('VITAMIN_K',{greens:true});
// 061-072. Diet comparator, missing laboratories, explicit interpretation flags.
spec('',{greens:true});
spec('',{greens:true,labs:{inr:null}});
spec('INR_MISSING',{labs:{inr:null}});
spec('CBC_MISSING',{labs:{platelets:null}});
spec('CBC_MISSING LFT_MISSING',{labs:{hgb:null,bilirubin:null}});
spec('LFT_MISSING INR_MISSING',{labs:{alt:null,inr:null}});
spec('LOW_HGB',{labs:{hgb:8.7},labFlags:{hgb:'low'}});
spec('LOW_PLATELETS',{labs:{platelets:80},labFlags:{platelets:'low'}});
spec('INR_FLAG',{labs:{inr:4.5},labFlags:{inr:'outside'}});
spec('LIVER_FLAG',{labs:{alt:105},labFlags:{alt:'high'}});
spec('LIVER_FLAG',{labs:{ast:100,bilirubin:3.1},labFlags:{ast:'high',bilirubin:'high'}});
spec('LOW_HGB LOW_PLATELETS',{labs:{hgb:9.5,platelets:76},labFlags:{hgb:'low',platelets:'low'}});
// 073-084. Explicit absence of a flag, value and boundary contrast pairs.
spec('',{labs:{hgb:8.7,platelets:80}});
spec('',{labs:{inr:4.5},labFlags:{inr:'outside'}});
spec('RENAL_RANGE',{labs:{crcl:29.9}});
spec('RENAL_REVIEW',{labs:{crcl:30}});
spec('RENAL_REVIEW',{labs:{crcl:49.9}});
spec('RENAL_REVIEW',{labs:{crcl:50}});
spec('RENAL_REVIEW',{labs:{crcl:79.9}});
spec('',{labs:{crcl:80}});
spec('',{labs:{crcl:120}});
spec('RENAL_RANGE',{labs:{crcl:120.1}});
spec('RENAL_REVIEW',{conditions:['ckd']});
spec('RENAL_REVIEW INR_FLAG',{conditions:['ckd'],labs:{crcl:43,inr:4.1},labFlags:{inr:'outside'}});
// 085-096. Age, weight, creatinine, multi-factor and multi-drug combinations.
spec('APIXABAN_CRITERIA',{age:80});
spec('DABIGATRAN_PGP RENAL_REVIEW',{age:81,weight:55,labs:{crcl:49},current:['amiodarone']});
spec('WARFARIN_CYP VITAMIN_K',{age:81,weight:55,current:['rifampin'],greens:true});
spec('APIXABAN_CRITERIA',{weight:60});
spec('RENAL_REVIEW',{age:69,sex:'male',weight:72,labs:{crcl:null,scr:1.5}});
spec('VITAMIN_K INR_MISSING WARFARIN_CYP',{greens:true,current:['amiodarone'],labs:{inr:null}});
spec('APIXABAN_CRITERIA RENAL_REVIEW',{age:69,sex:'male',weight:72,labs:{crcl:null,scr:1.5}});
spec('ANTICOAGULANT_OVERLAP NSAID UNCERTAIN_USE',{uncertain:['warfarin'],current:['naproxen']});
spec('ACTIVE_BLEED LOW_HGB INR_FLAG',{conditions:['bleed'],labs:{hgb:8,inr:4.9},labFlags:{hgb:'low',inr:'outside'}});
spec('RENAL_REVIEW',{age:79,sex:'male',weight:61,labs:{crcl:null,scr:1.49}});
spec('DOAC_INHIBITOR RENAL_REVIEW',{conditions:['ckd'],current:['ketoconazole'],labs:{crcl:34}});
spec('UNRECONCILED NO_AF RENAL_MISSING CBC_MISSING LFT_MISSING INR_MISSING',{noAF:true,reconciled:false,labs:{crcl:null,hgb:null,platelets:null,alt:null,ast:null,bilirubin:null,inr:null}});
// 097-100. Additional overlapping concerns and a confirmed negative control.
spec('ACTIVE_BLEED APIXABAN_CRITERIA ULCER ANTIPLATELET',{age:86,weight:59,conditions:['bleed','ulcer'],current:['aspirin']});
spec('ALLERGY VALVE DOAC_INDUCER',{allergies:['dabigatran'],conditions:['valve'],current:['rifampin']});
spec('ACTIVE_BLEED ANTICOAGULANT_OVERLAP LOW_PLATELETS',{conditions:['bleed'],current:['dabigatran'],labs:{platelets:62},labFlags:{platelets:'low'}});
spec('',{age:72,sex:'female',weight:80,labs:{crcl:null,scr:0.75},past:['ibuprofen','warfarin']});
assert.equal(cases.length,100);
for(const code of codes) {
 const n=cases.filter(c=>c.expected.includes(code)).length;
 assert.ok(n>=2 && n<100,code+' needs positive and negative examples');
}
writeFileSync(new URL('cases.json',import.meta.url),JSON.stringify(cases,null,2)+'\n');
console.log('Frozen synthetic specifications',cases.length,'cases x',codes.length,'binary rule decisions');
