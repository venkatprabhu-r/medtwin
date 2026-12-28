// Single systemic input, scaled to 1. Not a swallowed mass, dose or plasma concentration.
// The PK curve describes absorption and loss. Empirical AUC ratios remain separate.
// Parameter and design notes with sources are supplied in README.md.
import {customGI} from './patient.js';
import { forecast, metrics } from './exposure-net.js';
export { metrics };
export const profiles={
 apixaban:  {ka:.813468, ref:12, half:[12,13.92,15.48], auc:[1,1.16,1.29], peak:3.5},
 dabigatran:{ka:4.485669,ref:13, half:[13,15,18],        auc:[1,1.5,3.2],   peak:1},
 warfarin:  {ka:1.505501,ref:40, half:[40,40,40],        auc:[null,null,null],peak:3}
};
export const kidneys=[100,65,40];
export const sections=[0,.5,1,8,48]; // camera chapters only, never event thresholds
export const pct=x=>(x*100).toFixed(1)+'%';
export const factor=x=>x==null?'Unscaled':x.toFixed(2)+'×';
const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
export function compartments(ka,half,t){
 if(!Number.isFinite(t)||t<0||!(ka>0&&half>0))throw Error('Invalid model inputs');
 const ke=Math.LN2/half;
 const gut=Math.exp(-ka*t);
 const body=Math.abs(ka-ke)<1e-9?ka*t*gut:ka/(ka-ke)*(Math.exp(-ke*t)-gut);
 return {gut,body,removed:Math.max(0,1-gut-body),inflow:ka*gut,outflow:ke*body};
}
export function scenarioStop(c,id){
 if(c.assessment){
   const a=c.assessment;
   return a.stop||a.drugs[id]?.stop||(!kidneys.includes(a.anchor)||a.anchor!==c.crcl||c.history!=='none'?'Case must use a supported reference without synthetic history.':'');
 }
 if(c.condition==='bleed')return 'Active gastrointestinal bleeding requires urgent clinical assessment. All three trials and alternative suggestions are suspended.';
 if(c.condition==='valve')return 'Mechanical valve recorded. This case needs specialist valve management and lies outside this atrial fibrillation comparison.';
 if(c.condition==='liver')return 'Advanced liver disease can change clotting and drug handling. This model has no supported liver adjustment. Seek specialist review.';
 if(c.condition!=='usual'||!kidneys.includes(c.crcl))return 'Kidney function or eligibility is unknown. The simulation requires a supported fictional case.';
 if(!['slow','fast','usual','none'].includes(c.history))return 'The previous exposure history is unavailable in this scenario.';
 return '';
}
// Measurements are from a separate fictional exposure with reference renal function.
// A single simulated turn never adds a real or virtual drug to the medication list.
export function pastEpisode(id,kind){
 if(kind==='none')return null;
 const {ka,ref}=profiles[id];
 const mult={fast:.79,usual:1,slow:1.24}[kind];
 const error=[.004,-.007,.006];
 return [4,12,24].map((t,i)=>Math.round(1000*(compartments(ka,ref*mult,t).body+error[i]))/1000);
}
// Project two neural estimates onto one physically consistent half-life.
// In particular, no neural estimate is used as a risk score or medication ranking.
function matchHalf(ka,nominal,points){
 const cost=h=>[24,48].reduce((sum,t,i)=>sum+(compartments(ka,h,t).body-points[i])**2,0);
 let lo=nominal*.7,hi=nominal*1.35;
 for(let i=0;i<36;i++){
   const a=lo+(hi-lo)/3,b=hi-(hi-lo)/3;
   if(cost(a)<cost(b))hi=b;else lo=a;
 }
 return (lo+hi)/2;
}
export function simulate(id,c){
 const p=profiles[id],stop=scenarioStop(c,id);
 if(!p)throw Error('Unknown medicine');
 if(stop)return {id,stop};
 const index=kidneys.indexOf(c.crcl),prior=pastEpisode(id,c.history);
 const base=p.half[index],raw=prior?forecast(p.ka,p.ref,base,prior):null;
 const ai=Array.isArray(raw)&&raw.length===2&&raw.every(n=>Number.isFinite(n)&&n>=0&&n<=1)&&raw[0]>raw[1]?raw:null;
 const half=ai?matchHalf(p.ka,base,ai):base;
 const sample=t=>compartments(p.ka,half,t),typical=t=>compartments(p.ka,base,t);
 return {id,stop,ka:p.ka,prior,base,half,auc:p.auc[index],ai,sample,typical,peakHour:Math.log(p.ka*half/Math.LN2)/(p.ka-Math.LN2/half)};
}
export function stageTime(step,f){
 if(step<0)return 0;
 return sections[step]+clamp(f,0,1)*(sections[step+1]-sections[step]);
}
export function toStage(time){
 const t=clamp(time,0,48);
 let step=0;
 while(step<3&&t>=sections[step+1])step++;
 return [step,(t-sections[step])/(sections[step+1]-sections[step])];
}
export function indication(id){
 return id==='warfarin'?'Stroke prevention in AF · vitamin K antagonist':id==='apixaban'?'Stroke prevention in AF · factor Xa inhibitor':'Stroke prevention in AF · thrombin inhibitor';
}
export function renalNote(r,c){
 if(r.stop)return r.stop;
 if(r.id==='warfarin')return c.crcl===100?'Warfarin is processed mainly by the liver. No renal scaling is applied.':'The warfarin curve uses the same reference with reduced kidney function. INR monitoring needs review.';
 const base=r.id==='apixaban'?'Apixaban has several clearance routes.':'Dabigatran depends heavily on kidney clearance.';
 return base+' At this kidney setting, published total exposure (AUC) is '+factor(r.auc)+' the same drug’s normal reference.';
}
export function stomach(c){
 if(c.patient)return customGI(c);
 if(c.condition==='bleed')return 'Active gastrointestinal bleeding. Urgent assessment takes priority over this trial.';
 if(c.ibu&&c.ulcer)return 'Ibuprofen overlaps with anticoagulation in a patient with a healed ulcer. Review the added gastrointestinal bleeding risk.';
 if(c.ibu)return 'Concurrent ibuprofen adds bleeding risk with each of these anticoagulants. Review its use first.';
 if(c.ulcer)return 'Prior gastric ulcer is relevant to the bleeding review. No current ibuprofen overlap is recorded.';
 return 'No current ibuprofen or ulcer history is recorded. Bleeding remains possible with all three medicines.';
}
export function diet(d,c){
 if(d.id==='warfarin')return c.greens?'Increased dietary vitamin K may reduce the INR response. Review the change and INR trend.':'Consistency of vitamin K intake matters for the INR response. No new change is recorded.';
 return d.food;
}
export function discussion(c,selected){
 const stop=scenarioStop(c,selected);if(stop)return {title:'Clinical review required',body:stop};
 if(c.patient)return {title:'Fictional medication review',body:'The comparison uses the same record for each medicine. Review all entered conditions, medication timing and laboratory values. No individual treatment is selected.'};
 const caution=c.ibu?'Review overlapping ibuprofen first. ':'';
 if(c.ulcer){
    return {title:selected==='apixaban'?'Review the apixaban scenario':'Alternative to discuss · Apixaban',
    body:caution+'With a prior ulcer, gastrointestinal bleeding is relevant. An observational AF study found less GI bleeding with apixaban than dabigatran. It cannot establish which drug is safest for Arun.'};
 }
 if(c.greens&&selected==='warfarin')return {title:'Compare apixaban or dabigatran',body:caution+'These direct anticoagulants avoid warfarin’s vitamin K interaction. Review kidney function, other medicines and eligibility before drawing conclusions.'};
 if(c.crcl===40&&selected==='dabigatran')return {title:'Review renal dependence',body:caution+'Compare apixaban’s multiple clearance routes with dabigatran’s greater renal dependence. Exposure ratios alone cannot establish a safer treatment.'};
 return {title:'Compare the direct anticoagulants',body:caution+'AF guidance generally favours direct agents such as apixaban or dabigatran over warfarin in eligible cases. This case cannot determine an individual winner.'};
}
export function organEffects(d,c,r,t){
 if(r.stop)return [];
 const pk=r.sample(t),w=d.id==='warfarin',a=d.id==='apixaban';
 const liver=w?'Warfarin alters vitamin K recycling. The peak anticoagulant effect may lag until 72–96 hours, beyond this chart.':a?'The liver metabolises part of the active drug, including through CYP3A4.':'Esterases convert dabigatran etexilate into active dabigatran during absorption and processing.';
 const inr=c.patient?.labs.inr;
 const context=w&&inr!=null?' Recorded INR '+inr+' is for review only.':'';
 const renal=r.auc==null?'INR review':factor(r.auc)+' reference AUC';
 const flag=c.giReview??(c.ibu||c.ulcer);
 return [
  ['stomach','Stomach',flag?'Bleeding review':'Bleeding possible',stomach(c),flag],
  ['small_intestine','Intestine',pct(pk.gut)+' pending',pct(pk.gut)+' of the available input is still awaiting absorption. This describes the gut compartment, without estimating local tissue levels.'],
  ['liver','Liver',w?(c.greens?'Diet change':'Vitamin K cycle'):a?'Metabolism':'Activation',liver+(w&&c.greens?' More leafy greens may reduce the INR response.':'')+context,w&&c.greens],
  ['blood','Circulation',pct(pk.body)+' systemic',pct(pk.body)+' of the available input is in the systemic compartment. '+d.mechanism],
  ['kidney_l','Kidneys',renal,(c.patient?'Using the '+c.crcl+' mL/min teaching preset. ':'')+renalNote(r,c),c.crcl<80],
  ['bladder','Urinary tract','Excretion',d.elimination+' The simulation combines all removal routes and cannot quantify urinary amount.'],
  ['heart','Heart','AF indication','The fictional patient has atrial fibrillation. The purpose is to reduce embolic risk. The heart animation does not predict rhythm changes.'],
  ['brain','Brain','Prevention goal',(c.patient?.conditions.includes('stroke')?'Previous stroke or TIA recorded. ':'')+'Reducing embolic stroke risk is an intended benefit. Both stroke and serious bleeding remain possible. This model cannot estimate either event.']
 ];
}
export function routeState(r,step,t,c){
 if(r.stop||step<0)return null;
 const {gut,body,removed,inflow,outflow}=r.sample(t);
 const peak=r.sample(r.peakHour);
 const level=body/peak.body;
 const weight=[gut,Math.sqrt(inflow/r.ka),level,outflow/peak.outflow][step];
 return {gut,body,removed,level,weight,stomach:c.giReview??(c.ibu||c.ulcer),renal:c.crcl<80,vitamin:r.id==='warfarin'&&c.greens};
}
