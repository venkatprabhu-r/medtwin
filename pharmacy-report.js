import {visitReport} from './visits.js';
import {screen} from './safety.js';
import {flagSource,renalCaveat,anchorSummary,renalSummary,labels,medicines,conditions,statusNames,targets} from './patient.js';
import {esc} from './case-view.js';
import {simulate,pct} from './pk.js';
export const organName={blood:'Circulation',heart:'Heart',kidney_l:'Kidneys',liver:'Liver',brain:'Brain',stomach:'GI tract'};
export const levelName={urgent:'Urgent review',hold:'Demo paused',review:'Review',info:'Context'};
export const severity={urgent:0,hold:1,review:2,info:3};
export const rank=(a,b)=>severity[a.level]-severity[b.level];
export function findingsFor(p){
 const byKey=new Map();
 for(const id of targets){
   for(const x of screen(p,id)){
     const k=[x.code,x.reason,x.action].join('|');
     if(!byKey.has(k))byKey.set(k,{...x,drugs:[],sources:new Map()});
     const row=byKey.get(k);row.drugs.push(medicines[id]);row.sources.set(x.url,x.source);
   }
 }
 return [...byKey.values()].sort(rank);
}
const show=(n,fallback='Not entered')=>n==null||n===''?fallback:esc(n);
const section=(heading,content)=>'<h2>'+heading+'</h2>'+content;
const row=arr=>'<tr>'+arr.map(x=>'<td>'+x+'</td>').join('')+'</tr>';
const table=(heads,entries)=>'<table><thead><tr>'+heads.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+entries.map(row).join('')+'</tbody></table>';
const links=(url,label)=>'<a href="'+esc(url)+'" rel="noreferrer noopener" target="_blank">'+esc(label)+'</a>';
const units=(label,k)=>label+' '+(k==='inr'?'':labels[k][1]);
function limits(p,k){
 const v=p.limits||{};
 if(k==='inr')return [v.inrLow!=null?'Lower '+v.inrLow:'',v.inr!=null?'Upper '+v.inr:''].filter(Boolean).map(esc).join(' · ')||'—';
 return v[k]==null?'—':(['hgb','platelets'].includes(k)?'Lower ':'Upper ')+esc(v[k]);
}
export function reportMarkup(c){
 const p=c.patient,a=c.assessment,findings=findingsFor(p);
 const listing=(arr,dict,other)=>arr.map(k=>esc(k==='other'?other:dict[k])).join(', ')||'None entered';
 const context='<div class="prhead"><span>MEDTWIN / RESEARCH PROTOTYPE</span><span>FICTIONAL CASE ONLY</span></div>'+
 '<h1>Anticoagulant review</h1><p class="printro">For a pharmacist-led teaching exercise. Do not use for prescribing, dosing, stopping or switching medicines. All values are fictional.</p>'+
 '<p><b>'+esc(p.age)+' years · '+(p.sex==='male'?'Male':'Female')+' · '+esc(p.weight)+' kg · '+esc(p.height)+' cm</b> &nbsp; '+esc(renalSummary(a))+' · '+esc(a.clearanceSource)+'</p>'+
 '<p><b>Conditions</b> &nbsp; '+listing(p.conditions,conditions,p.otherCondition)+'<br><b>Allergies</b> &nbsp; '+listing(p.allergies,medicines,p.otherAllergy)+'<br><b>History</b> &nbsp; '+(p.reconciled?'Marked reviewed':'Incomplete')+' · '+(p.greens?'Vitamin K intake increased':'No vitamin K increase entered')+'</p>';
 const urgent=findings.filter(x=>x.level==='urgent').map(x=>'<div class="prurgent">'+esc(x.title)+' · '+esc(x.action)+'</div>').join('');
 const meds=section('Medication history',p.meds.length?table(['Medicine','Use','Recorded regimen','Last taken','Response or reason stopped'],p.meds.map(m=>[esc(m.id==='other'?m.name:medicines[m.id]),esc(statusNames[m.status]),show(m.regimen,'—'),show(m.end,'—'),show(m.reason,'—')])):'<p>No medicines entered.</p>');
 const labs=section('Lab review',table(['Measure','Recorded value','Entered limit','Flag','Origin'],Object.keys(labels).filter(k=>!(k==='crcl'&&p.labs.scr!=null)&&!(k==='scr'&&p.labs.crcl!=null)).map(k=>[
   labels[k][0],p.labs[k]==null?'Not entered':units(esc(p.labs[k]),k),limits(p,k),esc(p.labFlags?.[k]||'—'),esc(flagSource(p,k)||'—')]))+
   '<p class="prfine">Flags use the supplied interpretation or entered limits. A blank flag gives no assurance of a normal result. Review lab dates, reference ranges and trends separately.</p>');
 const curves=section('Independent medication examples',table(['Medicine','Simulation status','At 24 h','At 48 h'],targets.map(id=>{
   const r=simulate(id,c);
   return [medicines[id],esc(r.stop||anchorSummary(a)),...([24,48].map(t=>r.stop?'—':pct(r.sample(t).body)))];
 }))+'<p class="prfine">Reference PK only. Fractions in the body exclude synthetic prior exposure and can differ from the demo’s AI curve. They do not measure benefit or bleeding risk. A pause is a software boundary. '+esc(renalCaveat(a)||'')+'</p>');
 const alerts=section('Findings and sources',findings.map(x=>'<article><h3>'+levelName[x.level]+' · '+esc(x.title)+'</h3><div class="prsub">'+esc(x.drugs.join(' / '))+' · '+esc(organName[x.organ])+'</div><p>'+esc(x.reason)+' '+esc(x.action)+'</p><div class="prfine">'+[...x.sources].map(([url,source])=>links(url,source)).join(' &nbsp; ' )+'</div></article>').join('')||'<p>No checks triggered. This screen covers only a limited list of conditions and medicines.</p>');
 return '<div class="pr">'+context+urgent+meds+labs+curves+visitReport(c)+alerts+'<p class="prfoot">Fictional exercise · All medicines and comorbidities require independent review. No comprehensive contraindication check, individual clinical prognosis or recommendation is provided.</p></div>';
}
export const reportCSS=`
.pr{font:14px/1.4 Arial,sans-serif;color:#193342;background:white;max-width:860px;margin:auto;padding:30px;overflow-wrap:anywhere}
.pr .prhead{display:flex;justify-content:space-between;gap:10px;color:#11695f;font-size:11px;font-weight:bold;letter-spacing:1.2px;border-top:4px solid #127773;padding-top:10px}
.pr h1{font-size:26px;margin:15px 0 7px;color:#162c40}
.pr p{color:#2e465a;font:inherit;margin:7px 0}
.pr h2{color:#12374d;font-size:18px;margin:17px 0 6px;break-after:avoid}
.pr .printro,.pr .prurgent{padding:10px;border-left:3px solid #c08125;background:#fff6df;color:#63420d}
.pr .prurgent{border-color:#b24138;background:#ffe8e7;color:#89322a}
.pr table{border-collapse:collapse;width:100%;font-size:12px;line-height:1.4}
.pr th,.pr td{text-align:left;padding:6px 7px;border-bottom:1px solid #d6e1e7;vertical-align:top}
.pr th{background:#e5eff2;color:#1b4657}
.pr tr,.pr article{break-inside:avoid}
.pr article{border-top:1px solid #adc2c9;padding:9px 0}
.pr h3{display:block;font-size:15px;color:#145958;margin:0}
.pr .prfine,.pr .prsub,.pr a{font-size:12px;color:#3b5b72}
.pr .prsub{font-weight:600;margin:2px 0}
.pr .prfoot{border-top:2px solid #33928d;padding-top:8px;font-size:12px}
@page{size:A4;margin:15mm}
@media print{.pr{padding:0;font-size:12px;max-width:none}.pr h1{font-size:22px}.pr .prfine,.pr .prsub,.pr a,.pr table{font-size:10.5px}.pr th,.pr td{padding:4px 6px}.pr article{padding:7px 0}.pr article p{margin:3px 0}.pr h2{margin-top:13px}.printbar{display:none}body{margin:0;background:white}}
`;
export function reportFile(c){
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="referrer" content="no-referrer"><title>MedTwin · Fictional pharmacist review</title><style>body{background:#eaf1f4;margin:0}.printbar{padding:16px;text-align:center;font:14px Arial;color:#16485c}'+reportCSS+'</style></head><body><div class="printbar">Use your browser’s Print command to save this report as PDF. Keep the downloaded file private.</div>'+reportMarkup(c)+'</body></html>';
}
