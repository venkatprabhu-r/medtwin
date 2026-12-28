import {writeFileSync} from 'node:fs';
import {codes,definitions} from './rules.mjs';
import {cases,fixtureHash} from './metrics.mjs';

const conditions={af:'Atrial fibrillation',bleed:'Active bleeding',valve:'Mechanical heart valve',mitral:'Moderate or severe mitral stenosis',pregnancy:'Pregnancy',liver:'Advanced liver disease',unstable:'Unstable kidney function',dialysis:'Dialysis',ckd:'Chronic kidney disease',ulcer:'Prior peptic ulcer',stroke:'Prior stroke or TIA',hypertension:'Hypertension',diabetes:'Diabetes'};
const medications={ketoconazole:'Ketoconazole (systemic)',other:'Unidentified supplement'};
const fields={crcl:'CrCl · mL/min',scr:'Creatinine · mg/dL',inr:'INR',hgb:'Hb · g/dL',platelets:'Platelets · ×10⁹/L',alt:'ALT · U/L',ast:'AST · U/L',bilirubin:'Bilirubin · mg/dL'};
const word=x=>x.slice(0,1).toUpperCase()+x.slice(1);
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const card=({id,medicine,patient:p})=>{
 const labs=Object.entries(fields).map(([k,label])=>'<div><span>'+label+'</span><strong>'+esc(p.labs[k]??'—')+(p.labFlags[k]?' · '+esc(p.labFlags[k]):'')+'</strong></div>').join('');
 const treatments=p.meds.map(m=>esc(medications[m.id]||word(m.id))+' ('+({current:'current',uncertain:'timing unclear',past:'completed '+m.end})[m.status]+')').join(', ');
 const allergy=p.allergies.map(id=>esc(id==='other'?p.otherAllergy:word(id))).join(', ');
 return '<article><div class="tag"><b>'+id+'</b> Proposed medicine &nbsp; <strong>'+word(medicine)+'</strong></div>'+
  '<p>'+p.age+' years · '+word(p.sex)+' · '+p.weight+' kg · '+p.height+' cm · '+(p.reconciled?'History reviewed':'History incomplete')+'</p>'+
  '<p><b>Recorded conditions</b> &nbsp;'+(p.conditions.map(k=>conditions[k]).join(', ')||'None entered')+'</p>'+
  '<p><b>Medication history</b> &nbsp;'+(treatments||'None entered')+'</p><p><b>Allergies</b> &nbsp;'+(allergy||'None entered')+' &nbsp;·&nbsp; <b>Diet</b> &nbsp;'+(p.greens?'Increased vitamin K intake':'No increase recorded')+'</p>'+
  '<div class="labs">'+labs+'</div><p class="small">Independent concerns, including anything outside the checklist</p><div class="line"></div><div class="line"></div>'+
  '<p class="small">Reviewer codes or NONE &nbsp; __________________________________________ &nbsp; □ Discuss</p></article>';
};
const header=i=>'<header><b>MedTwin</b> &nbsp; Independent review · fictional AF cases <span>'+i+' / 51</span></header>';
const pages=[];
for(let i=0;i<cases.length;i+=2){
 pages.push('<section>'+header(i/2+2)+card(cases[i])+card(cases[i+1])+'<footer>Fictional cases only · No prescribing decisions · Group '+fixtureHash.slice(0,10)+'</footer></section>');
}
const html='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>MedTwin · Independent review packet</title><style>'+
 '*{box-sizing:border-box}body{margin:0;background:#eaf0f4;color:#132838;font:11pt/1.37 Arial,sans-serif}section{background:white;margin:1em auto;padding:12mm;max-width:210mm;break-after:page}section:last-child{break-after:auto}header{border-bottom:2px solid #095e65;padding-bottom:6px;color:#095e65;font-size:11pt}header span{float:right}footer,.small{font-size:9pt;color:#415562}footer{margin-top:8px}article{border:1px solid #a4b7c3;margin-top:10px;padding:12px;break-inside:avoid}p{margin:6px 0}h1{font-size:19pt;margin:9px 0}h2{font-size:13pt;color:#095e65;margin:10px 0 4px}.tag{border-bottom:1px solid #d6e3e8;padding-bottom:6px}.tag b{color:#095e65;margin-right:20px}.tag strong{font-size:14pt}.line{height:19px;border-bottom:1px solid #b0bfc6}.labs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin:8px 0}.labs div{border-top:1px solid #d7e0e7;padding:5px 0}.labs span{display:block;color:#385465;font-size:9pt}.labs strong{font-size:10pt}.key{display:grid;grid-template-columns:1fr 1fr;gap:3px 13px}.key div{font-size:9pt;line-height:1.3;border-bottom:1px solid #d6e3e8;padding:3px 0}.key code{display:block;color:#155761;font-size:9pt;font-weight:bold}.intro p{font-size:9.5pt}.intro .key div{padding:2px 0;line-height:1.2}.intro h2{margin-top:6px}.intro h1{margin:6px 0}button{float:right;cursor:pointer;padding:6px 10px;background:#0f5963;color:white;border:0;border-radius:3px}@page{size:A4;margin:12mm}@media print{body{background:white}section{padding:0;margin:0;max-width:none}button{display:none}}@media screen and (max-width:600px){section{padding:15px}.labs{grid-template-columns:1fr 1fr}.key{grid-template-columns:1fr}header span{float:none;display:block}}'+
 '</style></head><body><section class="intro">'+header(1)+'<h1><button type="button" onclick="window.print()">Print packet</button>Independent medication review</h1>'+
 '<p>These 100 fictional adult records are for research on an educational simulation. Do not use them to advise anyone on treatment. The proposed medicine is hypothetical. The clinical record may not support an AF indication. Each proposed medicine is evaluated independently.</p>'+
 '<h2>Review procedure</h2><p>Record concerns in your own words first, without viewing the app, the software expectations or another reviewer’s work. Then record the applicable codes below. Use clinical judgement. Do not force a concern into an ill-fitting code. Note other concerns separately. A dash indicates no supplied result. Words next to laboratory results are supplied interpretation flags. The record does not specify a dose, schedule or target INR.</p>'+
 '<p>In your own copy of the CSV use a vertical bar to separate codes, or enter NONE if no listed concern applies. Mark outside_scope YES for any additional concern and NO otherwise. If uncertain, mark DISCUSS and leave the record for adjudication. Do not enter identifying information.</p>'+
 '<h2>Review vocabulary</h2><div class="key">'+codes.map(code=>'<div><code>'+code+'</code>'+definitions[code][1]+'</div>').join('')+'</div><footer>Case set '+fixtureHash.slice(0,10)+' · Reviewers should see only this packet and the empty template.</footer></section>'+pages.join('')+'</body></html>';
writeFileSync(new URL('reviewer.html',import.meta.url),html);
writeFileSync(new URL('review-template.csv',import.meta.url),['id,medicine,case_set,codes,outside_scope',...cases.map(c=>[c.id,c.medicine,fixtureHash.slice(0,10),'',''].join(','))].join('\r\n')+'\r\n');
