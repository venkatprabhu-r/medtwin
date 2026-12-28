// Only structured case codes reach the review rules. Free text is for the on-screen record.
import {assess,CONDITIONS,MEDICINES,LAB_BOUNDS} from './case-rules.js';
export {CONDITIONS,MEDICINES,LAB_BOUNDS};
export const conditions=Object.fromEntries(CONDITIONS),medicines=Object.fromEntries(MEDICINES);
export const labels={
 scr:['Serum creatinine','mg/dL'],crcl:['Creatinine clearance','mL/min'],inr:['INR','ratio'],
 hgb:['Haemoglobin','g/dL'],platelets:['Platelets','×10⁹/L'],alt:['ALT','U/L'],ast:['AST','U/L'],bilirubin:['Total bilirubin','mg/dL']
};
export const targets=['apixaban','dabigatran','warfarin'];
export const statusNames={current:'Current',past:'Completed',uncertain:'Timing unclear'};
export function blank(){
 return {age:null,sex:'',weight:null,height:null,conditions:[],otherCondition:'',allergies:[],otherAllergy:'',
   meds:[],labFlags:{},limits:{},labs:Object.fromEntries(Object.keys(labels).map(k=>[k,null])),greens:false,reconciled:false};
}
export function example(){
 const p=blank();
 return {...p,age:72,sex:'female',weight:66,height:162,conditions:['af','hypertension','ulcer'],
  meds:[{id:'ibuprofen',status:'current',regimen:'200 mg as needed',end:'',reason:''},
    {id:'omeprazole',status:'past',regimen:'20 mg daily',end:'3 months ago',reason:'Course completed'}],
  greens:true,reconciled:true,labs:{...p.labs,scr:1.2,inr:1.1,hgb:12.3,platelets:195,alt:21,ast:23,bilirubin:0.8}};
}
// Explicit thresholds and flags are optional. There are no default reference intervals.
export const limitSpec={
  hgb:['Lower limit','low'],platelets:['Lower limit','low'],alt:['Upper limit','high'],
  ast:['Upper limit','high'],bilirubin:['Upper limit','high'],inr:['Upper limit','outside']
};
export function rangeFlags(labs,limits={}){
 const flags={};
 for(const [key,[,flag]] of Object.entries(limitSpec)){
   const n=labs[key],cut=limits[key];
   if(!Number.isFinite(n)||!Number.isFinite(cut)||cut<0)continue;
   if(flag==='low'?n<cut:n>cut)flags[key]=flag;
 }
 if(Number.isFinite(labs.inr)&&Number.isFinite(limits.inrLow)&&limits.inrLow>=0&&labs.inr<limits.inrLow)flags.inr='outside';
 return flags;
}
// New records keep the supplied flags separate so editing a value cannot turn
// an earlier calculated flag into a permanent clinician-supplied flag. Legacy
// fixtures store their flags directly and carry no implied numeric threshold.
export function suppliedFlagsFor(p){
 if(p.suppliedFlags!=null)return p.suppliedFlags;
 const calculated=rangeFlags(p.labs??{},p.limits??{});
 return Object.fromEntries(Object.entries(p.labFlags??{}).filter(([k,v])=>
   Object.hasOwn(limitSpec,k)&&v!==calculated[k]));
}
export function labFlagsFor(p){
 return {...(p.labFlags?.scr==='unstable'?{scr:'unstable'}:{}),
         ...suppliedFlagsFor(p),...rangeFlags(p.labs??{},p.limits??{})};
}
export function flagSource(p,k){
 const supplied=!!suppliedFlagsFor(p)[k]||(k==='scr'&&p.labFlags?.scr==='unstable');
 const numeric=!!rangeFlags(p.labs??{},p.limits??{})[k];
 return supplied?(numeric?'Supplied + numeric limit':'Supplied'):(numeric?'Numeric limit':'');
}
export function flagIssues(p){
 const supplied=suppliedFlagsFor(p), limits=p.limits??{};
 const calculated=rangeFlags(p.labs??{},limits), errors={};
 if(limits.inrLow!=null&&limits.inr!=null&&limits.inrLow>=limits.inr)
   errors.inrLow='The INR lower limit must be below the upper limit.';
 for(const [k,flag] of Object.entries(supplied)){
   const hasCut=limits[k]!=null||(k==='inr'&&limits.inrLow!=null);
   if(!Object.hasOwn(limitSpec,k)||flag!==limitSpec[k][1])errors[k]='Unrecognised laboratory flag.';
   else if(!Number.isFinite(p.labs?.[k]))errors[k]='Enter a result for '+labels[k][0]+' or remove the supplied flag.';
   else if(hasCut&&calculated[k]!==flag)errors[k]=labels[k][0]+' flag cannot be confirmed from these limits. Recheck both sources.';
 }
 return errors;
}
// Prevent a blank medication history from silently meaning “no exposures”.
export function evaluateCase(p){
 const a=assess(p.labFlags?.scr==='unstable'&&!p.conditions.includes('unstable')?{...p,conditions:[...p.conditions,'unstable']}:p);
 const flags=[];
 const conflict=Object.values(flagIssues(p))[0]||'';
 if(!p.reconciled)flags.push('Conditions, medicines or allergies remain unconfirmed. Review the case before running an exposure.');
 if(p.meds.some(m=>m.status==='past'&&targets.includes(m.id)))flags.push('A prior anticoagulant is listed. Last exposure and residual effects need separate review. No switching interval is calculated.');
 const more=(!p.reconciled?flags[0]:'');
 if(conflict)flags.push(conflict);
 const stop=a.stop||more||conflict;
 const drugs=Object.fromEntries(targets.map(id=>[id,{...a.drugs[id],stop:a.drugs[id].stop||stop}]));
 return {...a,drugs,stop,common:[...new Set([...a.common,...flags])]};
}
export function toScenario(p){
 p={...p,suppliedFlags:suppliedFlagsFor(p),labFlags:labFlagsFor(p)};
 const assessment=evaluateCase(p);
 const active=id=>p.meds.some(m=>m.id===id&&m.status!=='past');
 return {patient:p,assessment,history:'none',crcl:assessment.anchor,condition:'usual',
    ulcer:p.conditions.includes('ulcer'),ibu:active('ibuprofen'),greens:p.greens,
    giReview:['ibuprofen','aspirin','naproxen','clopidogrel'].some(active)||p.conditions.includes('ulcer')};
}
export function renalSummary(a){
 if(a.clearance==null)return 'CrCl unavailable';
 const n=a.clearance;
 const shown=[30,50,80,120].some(k=>n!==k&&Math.abs(n-k)<.05)?(n<Math.round(n)?'<':'>')+Math.round(n):n.toFixed(1);
 return 'CrCl '+shown+' mL/min';
}
export function adjacentPreset(a){
 const n=a.clearance;
 if(!Number.isFinite(n)||a.anchor==null)return null;
 if(Math.abs(n-50)<=1)return n<50?65:40;
 if(Math.abs(n-80)<=1)return n<80?100:65;
 return null;
}
export function renalCaveat(a){
 const n=a.clearance;
 if(!Number.isFinite(n))return '';
 if(Math.abs(n-30)<=1||Math.abs(n-120)<=1)
   return 'Near the edge of the teaching range. Below 30 or above 120 mL/min the demonstration pauses.';
 const cut=Math.abs(n-50)<=1?50:Math.abs(n-80)<=1?80:null;
 if(cut==null)return '';
 const [below,above]=cut===50?[40,65]:[65,100];
 return 'Near '+cut+' mL/min, the preset changes from '+below+' to '+above+' mL/min. An abrupt curve change reflects the software bands. Actual exposure at this boundary is unknown.';
}
export function anchorSummary(a){
 return a.anchor==null?'No supported PK reference':'Illustrative PK reference · '+a.anchor+' mL/min';
}
export function historyNote(p){
 const now=p.meds.filter(m=>m.status!=='past'),prior=p.meds.length-now.length;
 return now.length+' current or uncertain · '+prior+' completed';
}
export function clinicalContext(c,id){
 const a=c.assessment;
 if(!a)return [];
 return [...new Set([a.drugs[id].stop,...a.common,...a.drugs[id].notes].filter(Boolean))];
}
export function customGI(c){
 if(c.giReview){
    const names=c.patient.meds.filter(m=>m.status!=='past'&&['aspirin','clopidogrel','naproxen','ibuprofen'].includes(m.id)).map(m=>medicines[m.id]);
    return (c.ulcer?'A prior ulcer is recorded. ':'')+(names.length?'Review possible overlap with '+[...new Set(names)].join(', ')+'. ':'')+'Bleeding risk requires review. The animation does not estimate an event probability.';
 }
 return 'Gastrointestinal bleeding is possible. The model does not assess every interaction or past reaction.';
}
