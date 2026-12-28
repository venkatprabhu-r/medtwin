// Additive attribution for existing logistic models on their own fictional profiles.
// Only numeric UI indices are accepted. Assignment is held fixed in both trial examples.
import {trial,assignments,estimate,vital,kidneyExample,gusto,heartExample} from './engine.js';

const endpoints = ['brain','other','stroke','lung','death','dependency'];
const kidneyModels = ['baseline','duration','treatment'];
const index = (i, options) => Number.isInteger(i) && i >= 0 && i < options.length;
const logit = p => Math.log(p) - Math.log1p(-p);
const yesNo = x => x ? 'yes' : 'no';
const sex = x => x ? 'male' : 'female';
const number = x => x;
function term(name, from, to, delta) {
  return {name:name+' · '+from+' → '+to, delta};
}

function finish(title,baseline,probability,parts,context) {
  const terms=parts.filter(x=>x.delta!==0).sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta));
  const sum=terms.reduce((s,t)=>s+t.delta,logit(baseline));
  // A change in model schema or feature encoding must never silently break reconciliation.
  if(!Number.isFinite(sum) || !Number.isFinite(logit(probability)) ||
     Math.abs(sum-logit(probability))>1e-10) throw new Error('Explanation does not reproduce the study estimate');
  const note=context+' '+(terms.length
    ? 'Each signed value adds to the reference log odds. Positive values raise the estimate. Negative values lower it. These are model associations only.'
    : 'This is the reference case. Choose another fictional profile to see which features change the estimate.');
  return {title,baseline,probability,terms,note};
}

const strokeLabels={
  age:['Age'], male:['Sex',sex], systolic:['Systolic BP'], delay:['Delay (h)'],
  drowsy:['Drowsy',yesNo], unconscious:['Unconscious',yesNo], af:['Atrial fibrillation',yesNo],
  afUnavailable:['AF history missing',yesNo], priorAspirin:['Prior aspirin',yesNo],
  priorHeparin:['Prior heparin',yesNo], priorHepUnavailable:['Heparin history missing',yesNo],
  ct:['Prior CT',yesNo], infarct:['Infarct on CT',yesNo], deficits:['Deficits'],
  unassessed:['Unassessed deficits']
};
function stroke({outcome,example,arm}) {
  if(!index(outcome,endpoints)||!index(example,trial.cases)||!index(arm,assignments))return null;
  const key=endpoints[outcome],model=trial.outcomes[key];
  if(!model.hit)return null;
  const ref=trial.cases[0],chosen=trial.cases[example];
  const parts=chosen.x.map((x,i)=>{
    const [label,format=number]=strokeLabels[trial.features[i]];
    return term(label,format(ref.x[i]),format(x),model.weights[i+1]*(x-ref.x[i]));
  });
  return finish('Reference · '+ref.name,estimate(key,0,arm),estimate(key,example,arm),parts,
    'Both fictional profiles use the same trial assignment ('+assignments[arm]+').');
}

function heart({heartCase,heartArm}) {
  if(!index(heartCase,gusto.cases)||!index(heartArm,gusto.arms))return null;
  const ref=gusto.cases[0],a=ref.baseline,b=gusto.cases[heartCase].baseline;
  const w=gusto.model.coefficients;
  // Group hinge terms with their original predictor, and categorical indicators together.
  const pulse=x=>w.pulse*x.pulse+w.pulseAbove80*Math.max(x.pulse-80,0);
  const pressure=x=>w.sysbp*x.sysbp+w.sbpAbove120*Math.max(x.sysbp-120,0);
  const location=x=>w.anterior*(x.miloc==='Anterior')+w.otherLocation*(x.miloc==='Other');
  const killip=x=>x.Killip==='I'?0:w['killip'+x.Killip];
  const parts=[
    term('Age',a.age,b.age,w.age*(b.age-a.age)),
    term('Sex',a.sex,b.sex,w.female*((b.sex==='female')-(a.sex==='female'))),
    term('Pulse',a.pulse,b.pulse,pulse(b)-pulse(a)),
    term('Systolic BP',a.sysbp,b.sysbp,pressure(b)-pressure(a)),
    term('Diabetes',yesNo(a.dia),yesNo(b.dia),w.diabetes*(b.dia-a.dia)),
    term('Hypertension',yesNo(a.htn),yesNo(b.htn),w.hypertension*(b.htn-a.htn)),
    term('Prior infarction',yesNo(a.pmi),yesNo(b.pmi),w.previousMI*(b.pmi-a.pmi)),
    term('Infarct site',a.miloc,b.miloc,location(b)-location(a)),
    term('Killip class',a.Killip,b.Killip,killip(b)-killip(a))
  ];
  return finish('Reference · '+ref.label,heartExample(0,heartArm),heartExample(heartCase,heartArm),parts,
    'Both fictional profiles use the '+gusto.arms[heartArm].label+' group.');
}

function kidney({surgery,model}) {
  if(!index(model,kidneyModels)||!index(surgery,vital.examples))return null;
  const key=kidneyModels[model],w=vital.models[key].coefficients;
  const a=vital.examples[0],b=vital.examples[surgery];
  const parts=[
    term('Age',a.age,b.age,w.age_years*(b.age-a.age)),
    term('Sex',sex(a.male),sex(b.male),w.male*(b.male-a.male)),
    term('Diabetes',yesNo(a.diabetes),yesNo(b.diabetes),w.diabetes*(b.diabetes-a.diabetes)),
    term('Hypertension',yesNo(a.hypertension),yesNo(b.hypertension),w.hypertension*(b.hypertension-a.hypertension)),
    term('Emergency',yesNo(a.emergency),yesNo(b.emergency),w.emergency*(b.emergency-a.emergency)),
    term('ASA class',a.asa,b.asa,w.asa_3_or_4*((b.asa>=3)-(a.asa>=3))),
    term('Creatinine',a.creatinine,b.creatinine,w.log_creatinine*Math.log(b.creatinine/a.creatinine)),
    term('Lab lead time (h)',a.hoursFromBaseline,b.hoursFromBaseline,w.hours_from_baseline*(b.hoursFromBaseline-a.hoursFromBaseline))
  ];
  if('log_anesthesia_hours' in w)parts.push(term('Anesthesia (h)',a.anesthesiaHours,b.anesthesiaHours,
    w.log_anesthesia_hours*Math.log(b.anesthesiaHours/a.anesthesiaHours)));
  for(const name of Object.keys(vital.exposures)){
    if(!(name in w))continue;
    const from=a.drugs.includes(name),to=b.drugs.includes(name);
    parts.push(term(name.replaceAll('_',' '),yesNo(from),yesNo(to),w[name]*(to-from)));
  }
  return finish('Reference · '+a.label,kidneyExample(0,key),kidneyExample(surgery,key),parts,
    'Same predictor set for both cases. Medication flags may reflect case complexity.');
}

export function explain(kind,opts){
  if(!opts || typeof opts!=='object')return null;
  switch(kind){
    case 'ist':return stroke(opts);
    case 'heart':return heart(opts);
    case 'vital':return kidney(opts);
    default:return null;
  }
}
