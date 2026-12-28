// Educational AF review. Levels are display priorities, never instructions to hold a medicine.
// The source anchors explain the clinical context. Model boundaries are our own software choices.
import {evaluateCase, medicines, targets, labels, renalSummary, labFlagsFor} from './patient.js';
import {inducerIds,warfarinInteractionIds} from './case-rules.js';

const refs={
 pradaxaUK:['Pradaxa · UK SmPC §4.5','https://www.medicines.org.uk/emc/product/4703/smpc'],
 apixaban:['DailyMed · Eliquis', 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=a454cd24-0c6d-46e8-b1e4-197388606175'],
 dabigatran:['DailyMed · Pradaxa', 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=80637981-d5a7-48cb-b7b2-f50807a8ab20'],
 warfarin:['DailyMed · Warfarin sodium', 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=51e98fb6-ba76-497e-95d8-fe895ef0b7ed'],
 doac:['NHS SPS · DOAC monitoring','https://www.sps.nhs.uk/monitorings/doacs-direct-oral-anticoagulants-monitoring/'],
 inr:['NHS SPS · Warfarin monitoring','https://www.sps.nhs.uk/monitorings/warfarin-monitoring/'],
 renal:['NHS SPS · Kidney function','https://www.sps.nhs.uk/articles/calculating-kidney-function/'],
 af:['ACC · AF guideline','https://www.acc.org/latest-in-cardiology/ten-points-to-remember/2023/11/27/19/46/2023-acc-guideline-for-af-gl-af'],
 ulcer:['Wang et al. · AF and peptic ulcer','https://pmc.ncbi.nlm.nih.gov/articles/PMC8732988/']
};
const priority={urgent:0,hold:1,review:2,info:3};
const asArray=a=>Array.isArray(a)?a:[];
const names=ids=>ids.map(k=>medicines[k]).join(', ');

export function screen(input,id){
 if(!targets.includes(id))throw new RangeError('Unsupported medication');
 const p=input??{}, l=p.labs??{}, limits=p.limits??{};
 const flags=labFlagsFor(p);
 const bounds=k=>{
   const key=k==='inr'&&l.inr<limits.inrLow?'inrLow':k;
   const cut=limits[key];
   if(!Number.isFinite(cut)||cut<0||!Number.isFinite(l[k]))return '';
   if((['hgb','platelets','inrLow'].includes(key))?l[k]<cut:l[k]>cut)
      return (l[k]<cut?', below the entered limit of ':', above the entered limit of ')+cut;
   return '';
 };
 const entries=asArray(p.meds).filter(Boolean);
 const active=entries.filter(m=>m.status==='current'||m.status==='uncertain');
 const has=key=>asArray(p.conditions).includes(key);
 const allergy=key=>asArray(p.allergies).includes(key);
 const used=key=>active.some(m=>m.id===key);
 const timingUnclear=entries.some(m=>m.status==='uncertain');
 const badHistory=!Array.isArray(p.meds)||entries.length!==p.meds.length;
 const unstable=has('unstable')||has('dialysis')||flags.scr==='unstable';
 const profile={...p,meds:entries};
 if(flags.scr==='unstable'&&!has('unstable'))profile.conditions=[...asArray(p.conditions),'unstable'];
 const a=evaluateCase(profile);
 const w=id==='warfarin',ap=id==='apixaban',drug=medicines[id];
 const monitor=w?'inr':'doac';
 const v=(k)=>Number.isFinite(l[k])?l[k]+(k==='inr'?'':' '+labels[k][1]):'value unavailable';
 const findings=[];
 function add(code,level,organ,title,reason,action,ref=id){
   const [source,url]=refs[ref];
   findings.push({code,title,reason,action,level,organ,source,url});
 }

 // Retain simultaneous findings, even with an urgent trigger.
 if(has('bleed'))add('ACTIVE_BLEED','urgent','blood','Active bleeding',
    'The case records active bleeding. All exposure demonstrations are paused.',
    'Urgent clinical assessment takes priority. Do not use the simulation to manage bleeding.');
 if(!has('af'))add('NO_AF','hold','heart','AF indication unconfirmed',
    'This teaching model covers adults with atrial fibrillation only.',
    'Verify the indication and the clinical context separately.','af');
 if(has('valve')||has('mitral'))add('VALVE','hold','heart','Valve disease outside scope',
    'A mechanical valve or moderate to severe mitral stenosis changes the treatment context.',
    'Seek specialist assessment. The demo excludes all three options without judging clinical suitability.','af');
 if(has('pregnancy'))add('PREGNANCY','hold','blood','Pregnancy outside scope',
    'This model does not represent pregnancy or fetal exposure.',
    'Obtain specialist review of maternal and fetal considerations.');
 if(has('liver'))add('LIVER_DISEASE','hold','liver','Advanced liver disease',
    'This model has no adjustment for advanced liver disease or its effect on clotting.',
    'Review hepatic function and coagulation with the clinical team.',monitor);
 if(unstable)add('RENAL_UNSTABLE','hold','kidney_l','Renal reference unavailable',
    'Unstable kidney function or dialysis is recorded. Standard reference curves cannot represent this setting.',
    'Assess renal trends and treatment context separately.','renal');
 else if(l.scr==null&&l.crcl==null)add('RENAL_MISSING','hold','kidney_l','Missing renal input',
    'The three demo curves require kidney information.',
    'Check stable serum creatinine or verified creatinine clearance (CrCl). An indexed eGFR is a different measure.','renal');
 else if(a.clearance!=null&&(a.clearance<30||a.clearance>120))add('RENAL_RANGE','hold','kidney_l','Outside the teaching range',
    renalSummary(a)+' falls outside the software range of 30–120 mL/min.',
    'Verify units and the renal assessment. These limits are specific to the demonstration.','renal');
 if(!p.reconciled)add('UNRECONCILED','hold','blood','History unconfirmed',
    'The medication, allergy and condition review is incomplete.',
    'Reconcile the record, including nonprescription products, before using the demo.',monitor);
 if(allergy(id))add('ALLERGY','hold','blood',drug+' allergy recorded',
    'The model cannot establish reaction severity or formulation tolerance.',
    'Confirm the reaction, timing and suspected product independently.');
 if(allergy('other'))add('ALLERGY_UNKNOWN','hold','blood','Unmapped allergy',
    'The entered allergy is outside the three structured choices.',
    'Review the reaction and relevant ingredients manually.');
 const overlap=targets.filter(used);
 if(overlap.length)add('ANTICOAGULANT_OVERLAP','hold','blood','Possible anticoagulant overlap',
    names(overlap)+' already listed as current or uncertain. Concurrent anticoagulation may increase bleeding.',
    'Check actual use and the last dose. The model cannot simulate an interruption or switch.');
 if(used('other'))add('UNKNOWN_DRUG','hold','blood','Unmapped medicine',
    'A current or possible medicine has no structured interaction check.',
    'Verify the medicine, supplements and timing independently.');
 const inducers=inducerIds.filter(used);
 if(!w&&inducers.length)add('DOAC_INDUCER','hold',ap?'liver':'blood',names(inducers)+' interaction',
    'Induction of '+(ap?'P-gp and CYP3A4':'P-gp')+' can reduce '+id+' exposure.',
    'Check actual overlap against the label. This combination is outside the simulation.',!ap&&inducers.some(k=>k!=='rifampin')?'pradaxaUK':id);
 if(!w&&used('ketoconazole'))add('DOAC_INHIBITOR','hold',ap?'liver':'kidney_l','Systemic ketoconazole interaction',
    'Inhibition of '+(ap?'P-gp and CYP3A4':'P-gp')+' may raise '+id+' exposure.',
    'Verify the formulation, renal function and interaction guidance. No adjusted curve is available.');
 // Preserve stops from the core case assessment, including invalid values and unknown entries.
 if(badHistory||(a.drugs[id].stop&&!findings.some(f=>priority[f.level]<2))){
   add('CASE_BOUNDARY','hold','blood','Check case inputs',badHistory?
     'The medication list is missing or incomplete.':a.drugs[id].stop,
     'Review the structured entries and measurement units before using a reference curve.',monitor);
 }

 const nsaids=['ibuprofen','naproxen'].filter(used);
 const antiplatelets=['aspirin','clopidogrel'].filter(used);
 if(nsaids.length)add('NSAID','review','stomach','NSAID overlap',
    'Possible overlap with '+names(nsaids)+'. These anti-inflammatory medicines can add to bleeding risk.',
    'Check nonprescription use, duration and gastrointestinal history.');
 if(antiplatelets.length)add('ANTIPLATELET','review','blood','Antiplatelet overlap',
    'Possible overlap with '+names(antiplatelets)+'. Platelet inhibition adds to anticoagulant bleeding risk.',
    'Verify the indication, planned duration and clinical monitoring.');
 if(has('ulcer'))add('ULCER','review','stomach','Previous peptic ulcer',
    'Ulcer history is recorded. Current activity and bleeding status need clarification.',
    'Review gastrointestinal history and any concurrent products that increase bleeding.','ulcer');
 if(w&&p.greens)add('VITAMIN_K','review','liver','Dietary vitamin K change',
    'Increased vitamin K intake may reduce the INR response to warfarin.',
    'Review consistency of intake and the INR trend. The curve cannot predict INR.');
 const cyp=warfarinInteractionIds.filter(used);
 if(w&&cyp.length)add('WARFARIN_CYP','review','liver','Warfarin metabolism',
    names(cyp)+' listed. CYP induction or inhibition may alter warfarin response.',
    'Check individual interactions, recent changes and the timing of INR tests.');
 if(id==='dabigatran'&&used('amiodarone'))add('DABIGATRAN_PGP','review','kidney_l','P-gp interaction',
    'Amiodarone inhibits P-gp. Kidney function also influences dabigatran exposure.',
    'Review the AF label and renal status. This alert alone does not establish a change in therapy.');
 const criteria=[Number.isFinite(p.age)&&p.age>=80?'age ≥80':'',
                 Number.isFinite(p.weight)&&p.weight>0&&p.weight<=60?'weight ≤60 kg':'',
                 Number.isFinite(l.scr)&&l.scr>=1.5?'serum creatinine ≥1.5 mg/dL':''].filter(Boolean);
 if(ap&&criteria.length)add('APIXABAN_CRITERIA','review','kidney_l','Apixaban label criteria',
    'Recorded criteria include '+criteria.join(', ')+'. The AF label considers combinations of these features.',
    'Verify age, weight and serum creatinine together. A single criterion does not establish a dose change.');
 if(ap&&l.scr==null)add('SCR_CONTEXT','info','kidney_l','Serum creatinine unavailable',
    'CrCl alone cannot supply the serum creatinine criterion in the AF label.',
    'Check the measurement, units and sampling time.');
 if(has('ckd')||(a.clearance!=null&&a.clearance>=30&&a.clearance<80))add('RENAL_REVIEW','review','kidney_l','Review renal status',
    (has('ckd')?'Chronic kidney disease is recorded. ':'')+renalSummary(a)+'.',
    'Review changes over time, weight and sample date. The preset is a teaching approximation.',monitor);
 if(w&&l.inr==null)add('INR_MISSING','review','blood','INR missing',
    'Warfarin response requires INR monitoring. No INR was entered.',
    'Review the clinical indication, testing plan and recent results.','inr');
 if(w&&flags.inr==='outside')add('INR_FLAG','review','blood','INR flagged outside range',
    'INR '+v('inr')+bounds('inr')+'. This case flags the value as outside its intended range.',
    'Verify the intended range, timing, recent changes and bleeding history. No target was inferred.','inr');
 const missingBlood=['hgb','platelets'].filter(k=>l[k]==null);
 if(missingBlood.length)add('CBC_MISSING','review','blood','Incomplete blood count',
    'Missing '+missingBlood.map(k=>labels[k][0].toLowerCase()).join(' and ')+'.',
    'Review the latest full blood count and prior values.',monitor);
 if(flags.hgb==='low')add('LOW_HGB','review','blood','Haemoglobin flagged low',
    'Haemoglobin '+v('hgb')+bounds('hgb')+'. A low result alone cannot prove bleeding.',
    'Check the laboratory reference, change from baseline and clinical evidence of blood loss.',monitor);
 if(flags.platelets==='low')add('LOW_PLATELETS','review','blood','Platelets flagged low',
    'Platelet count '+v('platelets')+bounds('platelets')+'. This case flags the value as low.',
    'Confirm the laboratory result, trend and bleeding history.',monitor);
 const chemistry=['alt','ast','bilirubin'];
 const missingLiver=chemistry.filter(k=>l[k]==null),high=chemistry.filter(k=>flags[k]==='high');
 if(missingLiver.length)add('LFT_MISSING','review','liver','Incomplete liver results',
    'Missing '+missingLiver.map(k=>labels[k][0]).join(', ')+'.',
    'Review available liver tests and the clinical history.',monitor);
 if(high.length)add('LIVER_FLAG','review','liver','Liver results flagged high',
    'Flagged in this case. '+high.map(k=>labels[k][0]+' '+v(k)+bounds(k)).join('. ')+'.',
    'Check local reference limits, changes over time and hepatic history. No liver injury diagnosis is inferred.',monitor);
 if(timingUnclear)add('UNCERTAIN_USE','review','blood','Exposure timing unclear',
    'The screen treats uncertain use as a possible overlap.',
    'Confirm current use, the last dose and any recent changes.',monitor);

 if(has('stroke'))add('CEREBRAL_HISTORY','info','brain','Prior stroke or TIA',
    'A prior cerebral event is recorded.',
    'Verify the event type, timing and relevant neurological history. No recurrence probability is estimated.','af');
 if(has('hypertension')||has('diabetes'))add('AF_CONTEXT','info','heart','AF risk factors recorded',
    'The case includes '+[has('hypertension')?'hypertension':'',has('diabetes')?'diabetes':''].filter(Boolean).join(' and ')+'.',
    'Review baseline stroke and bleeding factors together. No clinical score is inferred.','af');
 if(has('other'))add('OTHER_CONDITION','info','blood','Additional history',
    'The structured checks do not cover free-text diagnoses.',
    'Review additional conditions separately.',monitor);
 if(entries.some(m=>m.status==='past'))add('PAST_USE','info','blood','Completed medicines',
    'Completed courses are excluded from current overlap checks. Residual exposure remains unknown.',
    'Verify last use and prior reactions. The screen cannot calculate washout.',monitor);
 return findings.sort((x,y)=>priority[x.level]-priority[y.level]);
}
