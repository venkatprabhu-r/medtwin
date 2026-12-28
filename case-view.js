import {medicines,conditions,labels,statusNames,renalSummary,anchorSummary,historyNote,targets,flagSource,renalCaveat,adjacentPreset} from './patient.js';
import {renalNote,simulate,diet,pct,compartments,profiles,kidneys} from './pk.js';
export const esc=value=>String(value??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const $=id=>document.getElementById(id);
const list=items=>items.length?'<ul class="caseList">'+items.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ul>':'';
const prettySex=p=>p.sex==='female'?'Female':'Male';
const showLab=(k,n)=>n==null?'—':esc(n)+(k==='inr'?'':' '+labels[k][1]);
const labelSet=(ids,lookup,free)=>ids.map(id=>id==='other'?free:lookup[id]).filter(Boolean).join(' · ');
function labTable(p,all=false){
 const keys=Object.keys(labels).filter(k=>!(k==='crcl'&&p.labs.scr!=null)&&!(k==='scr'&&p.labs.crcl!=null)&&(all||p.labs[k]!=null));
 return '<dl class="caseLabs">'+keys.map(k=>'<div><dt>'+labels[k][0]+'</dt><dd>'+showLab(k,p.labs[k])+(p.labFlags?.[k]?'<span class="labBadge">'+esc(p.labFlags[k])+' · '+esc(flagSource(p,k))+'</span>':'')+'</dd></div>').join('')+'</dl>';
}
function medList(p){
 return p.meds.length?p.meds.map(m=>'<div class="rxLine"><div><b>'+esc(m.id==='other'?m.name:medicines[m.id])+'</b><span>'+esc(statusNames[m.status])+'</span></div><p>'+
 [m.regimen,m.end?'Last taken '+m.end:'',m.reason].filter(Boolean).map(esc).join(' · ')+'</p></div>').join(''):'<p>No medicines entered.</p>';
}
function record(p){
 return '<h3>Conditions &amp; history</h3><p>'+esc(labelSet(p.conditions,conditions,p.otherCondition)||'No conditions entered')+'</p><p><b>Allergies</b> · '+esc(labelSet(p.allergies,medicines,p.otherAllergy)||'None entered')+'</p><p>'+ (p.greens?'Increased vitamin K intake recorded.':'No vitamin K increase recorded.')+'</p><h3>Medicines</h3>'+medList(p)+'<h3>Laboratory results</h3>'+labTable(p,true)+'<p>— means no value entered. Only renal inputs select the teaching curve. Text notes, response and doses are for review only.</p>';
}
function bio(c){
 const p=c.patient,a=c.assessment;
 return p.age+' years · '+prettySex(p)+' · '+p.weight+' kg · '+p.height+' cm'+(a.bmi!=null?' · BMI '+a.bmi.toFixed(1):'');
}
function boundary(a){
 const note=renalCaveat(a);
 return note?'<p class="renalBoundary">'+esc(note)+'</p>':'';
}
function strip(c){
 const a=c.assessment;
 return '<div class="caseStrip"><div><small>Fictional case · No clinical validation</small><strong>'+bio(c)+'</strong><p>'+esc(renalSummary(a))+' · '+esc(a.clearanceSource)+' · '+esc(anchorSummary(a))+'</p>'+boundary(a)+'</div><button class="ghost" data-edit-record>Edit record</button></div>';
}
export function recordDetails(c){
 return strip(c)+'<details class="caseBreakdown"><summary>Review entered details · '+historyNote(c.patient)+'</summary>'+record(c.patient)+'</details>';
}
export function displayPatient(c){
 const active=!!c.patient;
 document.body.classList.toggle('caseActive',active);
 $('caseRecord').hidden=!active;
 $('resetCase').lastChild.textContent=active?'Clear case':'Reset';
 $('editRecord').querySelector('span').textContent=active?'Edit patient':'Edit demo';
 $('newRecord').querySelector('span').textContent=active?'New case':'New patient';
 $('resumeCase').textContent=active?'Review patient details':'Reset fictional case';
 document.querySelector('[data-panel="pk"]').textContent=active?'PK curve':'AI + PK';
 $('pkFooter').textContent=active?'Fictional case · Generic 3D anatomy · Reference PK only · No prescribing guidance':'Synthetic AI training · Simplified pharmacokinetics · For education only';
 if(!active){$('caseRecord').replaceChildren();return}
 const p=c.patient,a=c.assessment;
 $('caseRecord').innerHTML='<div class="caseBio"><small>Fictional patient</small><h2>'+p.age+' years · '+prettySex(p)+'</h2><p>'+p.weight+' kg · '+p.height+' cm'+(a.bmi!=null?' · BMI '+a.bmi.toFixed(1):'')+'</p></div>'+
 '<div class="renalCard"><small>'+esc(a.clearanceSource)+'</small><strong>'+esc(renalSummary(a))+'</strong><p>'+esc(anchorSummary(a))+'</p>'+boundary(a)+'</div>'+
 '<div class="recordSections">'+record(p)+'</div><button class="primary" id="quickCompare">Compare all three</button>';
 $('quickCompare').onclick=()=>$('compare').click();
}
export function reviewPatient(d,r,c){
 const a=c.assessment,p=c.patient;
 $('notice').classList.toggle('blocked',!!r.stop);
 $('notice').querySelector('span').textContent=r.stop?'Simulation paused · Check record':'Review case & interactions';
 $('stopPanel').hidden=!r.stop;$('stopText').textContent=r.stop||'';
 $('stopExtra').innerHTML=r.stop?list([...a.drugs[d.id].notes,...a.common]):'';
 $('reviewText').innerHTML=r.stop?'':'<h3>'+d.name+' review</h3>'+list(a.drugs[d.id].notes)+
  '<p>'+esc(renalNote(r,c))+'</p><p>'+esc(diet(d,c))+'</p><h3>Shared checks</h3>'+list(a.common)+
  '<p>These checks cover selected conditions and medicines. Unlisted interactions and abnormal laboratory values may be missed.</p>'+labTable(p)+'<a target="_blank" rel="noopener noreferrer" href="'+esc(d.evidence[0].url)+'">Prescribing information ↗</a>';
}
function miniCurve(r,a){
 const trace=sample=>Array.from({length:193},(_,i)=>(i*1.25).toFixed(2)+','+(53-50*sample(i/4).body).toFixed(2)).join(' ');
 const points=trace(r.sample),other=adjacentPreset(a);
 let overlay='',note='';
 // Draw a second PK reference only after the original simulation passed all
 // checks. An adjacent reference is a sensitivity illustration, never a new case.
 if(other!=null){
   const half=profiles[r.id].half[kidneys.indexOf(other)];
   if(half!==r.base){
     const alt=t=>compartments(r.ka,half,t);
     overlay='<polyline points="'+trace(alt)+'" stroke="#ffd699" stroke-dasharray="4 3" stroke-width="1.4" fill="none"/>';
     note='<p class="adjacentPK">Solid · '+a.anchor+' mL/min above<br>Dashed · '+other+' mL/min at 24 h '+pct(alt(24).body)+' and 48 h '+pct(alt(48).body)+'</p>';
   }else note='<p class="adjacentPK">Same curve at '+a.anchor+' and '+other+' mL/min.</p>';
 }
 const at=t=>pct(r.sample(t).body);
 const path='<svg viewBox="0 0 240 58" role="img" aria-label="Systemic fraction from zero to 48 hours"><path d="M0 28 H240 M0 53 H240 M120 3 V53" stroke="#345165" stroke-dasharray="3 4" fill="none"/><polygon fill="#56ddc81a" points="0,53 '+points+' 240,53"/><polyline points="'+points+'" stroke="#70e5cf" stroke-width="2" fill="none"/>'+overlay+'</svg>';
 return '<div class="miniCurve"><small>Simulated systemic share</small>'+path+'<div><span>24 h <b>'+at(24)+'</b></span><span>48 h <b>'+at(48)+'</b></span></div>'+note+'</div>';
}
export function comparePatient(data,c,selected){
 const a=c.assessment;
 const shared=Array.from(new Set([a.stop,...a.common].filter(Boolean)));
 const cards=targets.map(id=>{
   const d=data.find(v=>v.id===id),r=simulate(id,c),flags=a.drugs[id];
   const status=r.stop?'Simulation paused':'Reference PK available';
   return '<article class="caseDrug '+(r.stop?'halt':'')+'"><h3>'+d.name+(id===selected?'<span>Selected</span>':'')+'</h3>'+
    '<b class="caseStatus">'+status+'</b>'+(r.stop?'<p class="reason">'+esc(r.stop)+'</p>':miniCurve(r,a)) +
    '<small>Mechanism</small><p>'+esc(d.mechanism)+'</p>'+
    '<small>Case review</small>'+list(flags.notes)+
    (!r.stop?'<p>'+esc(renalNote(r,c))+'</p>':'<p>No exposure curve for this scenario.</p>')+
    '<small>Food &amp; response</small><p>'+esc(diet(d,c))+'</p>'+
    '<button class="link byDrug" data-safety="'+id+'">Safety checks &amp; report →</button><a target="_blank" rel="noopener noreferrer" href="'+esc(d.evidence[0].url)+'">Prescribing information ↗</a>'+
    (!r.stop?'<button class="primary" data-choice="'+id+'">Explore '+d.name+'</button>':'')+'</article>';
 }).join('');
 return recordDetails(c)+'<p>Each curve shows the share of one absorbed input remaining in the body over 48 hours. A larger share does not imply better protection or greater harm. These are teaching scenarios, with no safety ranking.</p>'+
  (shared.length?'<div class="review sharedReview"><strong>Shared review points</strong>'+list(shared)+'</div>':'')+
  '<div class="options caseDrugGrid">'+cards+'</div><p>AUC ratios compare each medicine with its own reference. Blood counts, liver tests and INR require human interpretation. No probability of organ injury, dose or switch is estimated.</p>';
}
