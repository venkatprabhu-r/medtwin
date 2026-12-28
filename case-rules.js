// Research demonstrator. See CASE-EVIDENCE.md for assumptions, limits and sources.
// No inputs from the clinical study models or simulated prior measurements.
export const CONDITIONS = [
  ['af', 'Atrial fibrillation (AF)'],
  ['bleed', 'Active bleeding'],
  ['valve', 'Mechanical heart valve'],
  ['mitral', 'Moderate or severe mitral stenosis'],
  ['pregnancy', 'Pregnancy'],
  ['liver', 'Advanced liver disease'],
  ['unstable', 'Acute or unstable kidney function'],
  ['dialysis', 'Dialysis'],
  ['ckd', 'Chronic kidney disease'],
  ['ulcer', 'Previous peptic ulcer'],
  ['stroke', 'Prior stroke or TIA'],
  ['hypertension', 'Hypertension'],
  ['diabetes', 'Diabetes'],
  ['other', 'Other condition']
];
export const MEDICINES = [
  ['apixaban', 'Apixaban'], ['dabigatran', 'Dabigatran'], ['warfarin', 'Warfarin'],
  ['aspirin', 'Aspirin'], ['clopidogrel', 'Clopidogrel'],
  ['ibuprofen', 'Ibuprofen'], ['naproxen', 'Naproxen'],
  ['amiodarone', 'Amiodarone'], ['ketoconazole', 'Ketoconazole (systemic)'],
  ['rifampin', 'Rifampin (rifampicin)'], ['omeprazole', 'Omeprazole'],
  ['carbamazepine', 'Carbamazepine'], ['phenytoin', 'Phenytoin'],
  ['stjohnswort', 'St John’s wort'], ['other', 'Other medicine']
];
export const inducerIds = ['rifampin','carbamazepine','phenytoin','stjohnswort'];
export const warfarinInteractionIds = ['amiodarone',...inducerIds,'ketoconazole','omeprazole'];
// Input plausibility limits for this software only. Never clinical reference ranges.
export const LAB_BOUNDS = {
  scr:[0.01,50], crcl:[0,500], inr:[0.01,100], hgb:[0.1,30],
  platelets:[0,5000], alt:[0,100000], ast:[0,100000], bilirubin:[0,200]
};
const targets = ['apixaban','dabigatran','warfarin'];
const labels = new Map(MEDICINES);
const conditions = new Map(CONDITIONS);
const bounded = (n,lo,hi) => Number.isFinite(n) && lo<=n && n<=hi;
const list = entries => entries.map(id=>labels.get(id)).join(', ');
const status = new Set(['current','past','uncertain']);
const asArray = x => Array.isArray(x) ? x : [];

// Only called with bounded positive weight, height and creatinine. Their
// canonical decimal strings have no exponent within the input bounds.
function decimalParts(value) {
  const [whole,frac=''] = String(value).split('.');
  return [BigInt(whole+frac),10n**BigInt(frac.length)];
}
// Keep decimal products and quotients exact until the final conversion.
// If a nonzero remainder would vanish in a Number, retain the correct side
// of the integer cutoff. Never round to the one-decimal display for a gate.
function decimalRatio(n,d) {
  const floor=Number(n/d), rem=n%d;
  if (rem===0n) return floor;
  const ratio=floor+Number(rem)/Number(d);
  if (ratio===floor) return floor+floor*Number.EPSILON;
  if (ratio===floor+1) return ratio-ratio*Number.EPSILON;
  return ratio;
}
function estimatedCrCl(p,scr) {
  const [w,ws]=decimalParts(p.weight),[s,ss]=decimalParts(scr);
  const factor=p.sex==='female'?85n:100n;
  return decimalRatio(BigInt(140-p.age)*w*factor*ss,7200n*s*ws);
}
function bodyMassIndex(p) {
  const [w,ws]=decimalParts(p.weight),[h,hs]=decimalParts(p.height);
  return decimalRatio(10000n*w*hs*hs,ws*h*h);
}
export function assess(input) {
  const p = input ?? {};
  const l = p.labs ?? {};
  const history = asArray(p.meds);
  const has = k => asArray(p.conditions).includes(k);
  const allergy = k => asArray(p.allergies).includes(k);
  const issues = [], context = [];
  const ageOK = Number.isInteger(p.age) && bounded(p.age,18,120);
  const sexOK = ['female','male'].includes(p.sex);
  const sizeOK = bounded(p.weight,20,300) && bounded(p.height,100,250);
  const bmi = sizeOK ? bodyMassIndex(p) : null;
  const labsOK = l && typeof l==='object' && !Array.isArray(l) &&
    Object.entries(LAB_BOUNDS).every(([k,range])=>l[k]==null || bounded(l[k],...range));

  if (has('bleed')) issues.push('Active bleeding requires urgent clinical assessment. All simulations are paused.');
  if (!ageOK || !sizeOK || !sexOK) issues.push('Check the adult age, sex, weight and height inputs.');
  if (!Array.isArray(p.conditions) || p.conditions.some(k=>!conditions.has(k))) issues.push('Review missing or unrecognised condition entries.');
  if (!has('af')) issues.push('AF is unconfirmed. This comparison only covers adult atrial fibrillation.');
  if (has('valve') || has('mitral')) issues.push('Valve disease needs a separate specialist assessment outside this AF scenario.');
  if (has('pregnancy')) issues.push('Pregnancy lies outside this model. A specialist review is required.');
  if (has('liver')) issues.push('Advanced liver disease is outside this model. Clotting and metabolism need review.');
  if (has('unstable') || has('dialysis')) issues.push('Unstable kidney function or dialysis precludes use of these renal presets.');
  if (!Array.isArray(p.allergies) || p.allergies.some(k=>!targets.includes(k))) issues.push('An unassessed allergy requires manual review.');
  if (!Array.isArray(p.meds) || history.some(m=>!m || !labels.has(m.id) || !status.has(m.status))) issues.push('A medication or its status is missing or unrecognised.');
  if (typeof p.greens !== 'boolean') issues.push('Diet change status is missing.');
  if (!labsOK) issues.push('Check laboratory values and units. An input is outside the supported limits.');

  // Exclude historical-only entries from overlap checks. Uncertain = possible overlap.
  const active = new Set(history.filter(m=>m && labels.has(m.id) && ['current','uncertain'].includes(m.status)).map(m=>m.id));
  const used = id => active.has(id);
  const ac = targets.filter(used);
  if (ac.length) issues.push(list(ac)+' may already be in use. Overlap, interruption and switching are outside this model.');
  if (used('other')) issues.push('An unrecognised current or possible medicine requires manual interaction review.');
  if (history.some(m=>m?.status==='uncertain')) context.push('Uncertain entries are checked as possible overlaps. Confirm use and timing.');
  if (history.some(m=>m?.status==='past')) context.push('Past medicines are listed separately. Check stop dates and residual effects manually.');

  let clearance = null, clearanceSource = 'Unavailable', anchor = null;
  if (labsOK && ageOK && sexOK && sizeOK && !has('unstable') && !has('dialysis') && !has('pregnancy')) {
    if (l.scr!=null && l.crcl!=null) {
      issues.push('Choose one kidney input. Reconcile the supplied CrCl and serum creatinine before modelling.');
    } else if (l.crcl!=null) {
      clearance = l.crcl;
      clearanceSource = 'Entered CrCl';
    } else if (l.scr==null) {
      issues.push('Kidney data are missing. Enter stable serum creatinine or a verified CrCl. The model cannot use eGFR.');
    } else if (p.weight>120 || bmi>40) {
      issues.push('The entered weight or BMI needs a separate weight assessment. The simple estimator is unavailable. Use a verified CrCl.');
    } else {
      clearance = estimatedCrCl(p,l.scr);
      clearanceSource = 'Cockcroft–Gault estimate';
    }
    if (clearance!=null) {
      if (clearance<30 || clearance>120) issues.push('CrCl falls outside the 30–120 mL/min teaching range.');
      else anchor = clearance<50 ? 40 : clearance<80 ? 65 : 100;
    }
  }
  const bleedMeds = ['aspirin','clopidogrel','ibuprofen','naproxen'].filter(used);
  if (bleedMeds.length) context.push(list(bleedMeds)+' may increase bleeding risk with any of these anticoagulants. Check the indication and actual overlap.');
  if (has('ulcer')) context.push('Prior ulcer recorded. Review gastrointestinal bleeding history.');
  if (has('ckd')) context.push('Chronic kidney disease recorded. Verify the renal trend and recency of results.');
  if (has('stroke') || has('hypertension') || has('diabetes')) context.push('Review stroke and bleeding history, blood pressure and other AF risk factors. No clinical risk score is calculated.');
  if (has('other')) context.push('Additional conditions are outside the structured checks. Review separately.');
  if (labsOK) {
    const missing = [];
    if (l.hgb==null || l.platelets==null) missing.push('blood count');
    if (l.alt==null || l.ast==null || l.bilirubin==null) missing.push('liver panel');
    if (missing.length) context.push('Incomplete entries for '+missing.join(' and ')+'. Verify available results.');
    if (['hgb','platelets','alt','ast','bilirubin','inr'].some(k=>l[k]!=null)) {
      context.push('Check blood counts, liver values and clotting results against local ranges and trends. Supply reference limits to enable numeric flags.');
    }
  }

  const stop = issues[0] || '';
  const drugs = {};
  for (const id of targets) {
    const exclusions = [], notes = [];
    if (allergy(id)) exclusions.push(labels.get(id)+' allergy recorded. This simulation is paused.');
    if (id!=='warfarin') {
      const inducers=inducerIds.filter(used);
      if (inducers.length) exclusions.push(list(inducers)+' may reduce '+id+' exposure. This interaction is outside the simulation.');
      if (used('ketoconazole')) exclusions.push('Systemic ketoconazole can increase '+id+' exposure. Review the interaction separately.');
    }
    if (id==='apixaban') {
      if ((ageOK && p.age>=80) || (sizeOK && p.weight<=60) || (labsOK && l.scr>=1.5)) {
        notes.push('An age, weight or creatinine criterion is present. Review all three together in the AF label.');
      }
      if (l.scr==null) notes.push('Serum creatinine is unavailable for the apixaban label review. CrCl is a different measure.');
    } else if (id==='dabigatran') {
      if (used('amiodarone')) notes.push('Amiodarone inhibits P-gp. Review renal function and the AF interaction information.');
      if (clearance!=null && clearance<=50) notes.push('Review renal clearance and P-gp interactions together. Dabigatran exposure depends strongly on kidney function.');
    } else {
      notes.push(labsOK && l.inr!=null ? 'Recorded INR needs timing, indication and trend review. This curve cannot predict INR.' : 'INR is unavailable. Warfarin requires INR monitoring.');
      if (p.greens===true) notes.push('Increased vitamin K intake can lower the INR response. Check diet changes.');
      const cyp = warfarinInteractionIds.filter(used);
      if (cyp.length) notes.push(list(cyp)+' may change the warfarin response. Review CYP interactions and INR monitoring.');
    }
    const reason = stop || exclusions[0] || '';
    drugs[id] = {stop:reason, notes:[...exclusions.slice(stop ? 0 : 1), ...notes]};
  }
  return {clearance,clearanceSource,bmi,anchor,stop,common:[...issues.slice(1),...context],drugs};
}
