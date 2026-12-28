// Intention-to-treat probabilities for fixed fictional profiles in IST only.
import trial from './trial.json' with {type:'json'};
export {trial};
import vital from './vital.json' with {type:'json'};
export {vital};
export function kidneyExample(i,key='treatment'){
 const v=vital.examples[i],m=vital.models[key];if(!v||!m)return null;
 const x={age_years:v.age,male:v.male,diabetes:v.diabetes,hypertension:v.hypertension,
   emergency:v.emergency,asa_3_or_4:+(v.asa>=3),asa_missing:0,log_creatinine:Math.log(v.creatinine),
   hours_from_baseline:v.hoursFromBaseline,log_anesthesia_hours:Math.log(v.anesthesiaHours)};
 for(const drug of Object.keys(vital.exposures))x[drug]=+(v.drugs.includes(drug));
 const logit=Object.entries(m.coefficients).reduce((a,[k,b])=>a+b*x[k],m.intercept);
 if(!Number.isFinite(logit))throw Error('VitalDB feature mismatch');
 return 1/(1+Math.exp(-logit));
}
export const assignments=['Neither assigned','Aspirin only','Heparin only','Both assigned'];
export const vectors=[[0,0],[1,0],[0,1],[1,1]];
export function estimate(endpoint,profile,arm){
 const e=trial.outcomes[endpoint], example=trial.cases[profile], v=vectors[arm];
 if(!e?.hit||!example||!v)return null;
 const x=[1,...example.x,...v];
 if(x.length!==e.weights.length)throw Error('IST coefficient mismatch');
 return 1/(1+Math.exp(-x.reduce((s,val,i)=>s+val*e.weights[i],0)));
}
import gusto from './gusto.json' with {type:'json'};
export {gusto};
export function heartExample(i,arm){
 const c=gusto.cases[i],a=gusto.arms[arm];
 if(!c||!a)return null;
 const b=c.baseline,m=gusto.model;
 const x={age:b.age,female:+(b.sex==='female'),pulse:b.pulse,sysbp:b.sysbp,
    pulseAbove80:Math.max(0,b.pulse-80),sbpAbove120:Math.max(0,b.sysbp-120),
    diabetes:b.dia,hypertension:b.htn,previousMI:b.pmi,
    anterior:+(b.miloc==='Anterior'),otherLocation:+(b.miloc==='Other'),
    killipII:+(b.Killip==='II'),killipIII:+(b.Killip==='III'),killipIV:+(b.Killip==='IV'),
    combined:+(a.id==='SK+tPA'),accelerated:+(a.id==='tPA')};
 const z=Object.entries(m.coefficients).reduce((t,[k,v])=>t+v*x[k],m.intercept);
 if(!Number.isFinite(z))throw Error('GUSTO model inputs differ');
 return 1/(1+Math.exp(-z));
}
export const afTrials=[
 {name:'ARISTOTLE',label:'Apixaban',n:'9,088 vs 9,052',id:'apixaban',itt:'9,120 vs 9,081',
 url:'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=a454cd24-0c6d-46e8-b1e4-197388606175',
 data:[[2.13,3.09,.69,.60,.80],[.33,.82,.41,.30,.57],[.83,.93,.89,.70,1.14],[1.27,1.60,.79,.66,.95]]},
 {name:'RE-LY',label:'Dabigatran',n:'6,059 vs 5,998',id:'dabigatran',itt:'6,076 vs 6,022',
 url:'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=80637981-d5a7-48cb-b7b2-f50807a8ab20',
 data:[[3.47,3.58,.97,.84,1.12],[.22,.77,.29,.18,.46],[1.59,1.05,1.51,1.19,1.92],[1.12,1.72,.65,.52,.81]]}
];
export const afNames=['Major bleeding','Intracranial bleeding','Major GI bleeding','Stroke or systemic embolism'];
