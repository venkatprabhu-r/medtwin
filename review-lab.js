import {mountVisits} from './visits.js';
import {referenceTable} from './clinical/reference-view.js';
import {mountExposureResearch,intervalMarkup} from './exposure-research.js';
import challenge from './validation/challenge-results.json' with {type:'json'};
import {esc} from './case-view.js';
import {screen} from './safety.js';
import {medicines,targets,renalSummary} from './patient.js';
import {explainExposure} from './insight.js';
import {organName,levelName,reportFile} from './pharmacy-report.js';
import {explain} from './clinical/explain.js';
import check from './validation/results.json' with {type:'json'};
const $=id=>document.getElementById(id);
const pc=n=>(n*100).toFixed(2)+'%';
const fmt=n=>n.toLocaleString('en-US');
const choice=(key,text,on)=>'<option value="'+key+'" '+(on?'selected':'')+'>'+esc(text)+'</option>';
export function organWarnings(rows){
 const out={};
 for(const x of rows)if(x.level!=='info'&&!out[x.organ])out[x.organ]=x;
 return out;
}
function bars(terms,scale=1){
 const max=Math.max(...terms.map(t=>Math.abs(t.delta)),0.000001);
 return '<div class="impact">'+terms.map(t=>'<div class="impactRow"><span>'+esc(t.name)+'</span><b>'+(t.delta>0?'+':'')+(t.delta*scale).toFixed(3)+'</b><div class="impactTrack"><i class="'+(t.delta<0?'neg':'pos')+'" style="width:'+Math.abs(50*t.delta/max)+'%"></i></div></div>').join('')+'</div>';
}
export function studyInsight(key,opts){
 const x=explain(key,opts);
 if(!x)return '';
 return '<details class="studyWhy"><summary>Explain this estimate</summary><p>'+esc(x.title)+' · '+pc(x.baseline)+' → '+pc(x.probability)+'</p>'+
  (x.terms.length?'<p>Each bar shows a change in log odds relative to the reference profile. Left lowers and right raises the estimate. The values add on the log-odds scale.</p>'+bars(x.terms):'<p>This is the reference profile. Choose another fictional example to compare predictors.</p>')+
  '<p>'+esc(x.note)+' These differences describe the model and cannot establish causality.</p></details>';
}
export function renderHits(p,id){
 const rows=screen(p,id);
 const count=rows.filter(v=>v.level!=='info').length;
 return '<div class="labLead"><div><small>Selected medicine</small><h3>'+medicines[id]+'</h3></div><div><small>Review items</small><h3>'+count+'</h3></div><div><small>Context notes</small><h3>'+(rows.length-count)+'</h3></div></div>'+
 '<p>Priorities guide review. A paused demo is a limit of the simulator. Never start, stop or change treatment based on this exercise. Anatomy links show context only.</p>'+
 (rows.length?rows.map((x,i)=>'<article class="hit '+x.level+'"><div class="row"><b>'+levelName[x.level]+'</b><span class="spacer"></span><button class="link" data-anatomy="'+x.organ+'" data-i="'+i+'">'+esc(organName[x.organ])+' ↗</button></div><h3>'+esc(x.title)+'</h3><p>'+esc(x.reason)+'</p><p>'+esc(x.action)+'</p><a href="'+esc(x.url)+'" target="_blank" rel="noopener noreferrer">'+esc(x.source)+' ↗</a></article>').join(''):'<p>No items triggered in this limited set. This cannot establish safety.</p>');
}
function modelView(c,id,kind,t){
 const stop=c.assessment.drugs[id].stop;
 if(stop)return '<div class="review"><strong>Exposure experiment unavailable</strong><p>'+esc(stop)+'</p></div>';
 const x=explainExposure(c,id,kind,t);
 const control='<div class="modelInputs"><label class="field"><small>Fictional prior exposure</small><select id="whatProfile">'+
  [['none','Off · No measurements'],['fast','Faster elimination'],['usual','Typical elimination'],['slow','Slower elimination']].map(([v,title])=>choice(v,title,kind===v)).join('')+'</select></label>'+
  '<label class="field"><small>Forecast time</small><select id="whatTime">'+[24,48].map(h=>choice(h,h+' h',h===t)).join('')+'</select></label></div>';
 const lead='<h3>Neural exposure experiment</h3><p>Explore '+medicines[id]+' at the '+c.crcl+' mL/min reference for this record. Choose a synthetic earlier exposure to supply three simulated measurements. The medication list cannot provide those values.</p>';
 if(!x)return lead+control+'<p>The neural network abstains until you choose a profile. Only illustrative data can be used. Choices here do not change the main 3D journey.</p>';
 return lead+control+'<div class="labLead"><div><small>Typical reference</small><h3>'+pc(x.baseline)+'</h3></div><div><small>Forecast at '+t+' h</small><h3>'+pc(x.prediction)+'</h3></div><div><small>Change</small><h3>'+((x.prediction-x.baseline)*100).toFixed(2)+' pp</h3></div></div>'+
 '<h3>What moved the forecast?</h3><p>Earlier synthetic measurements at 4, 12 and 24 hours were '+x.prior.map(pc).join(', ')+'. The comparison starts from typical prior measurements and the 100 mL/min reference for this medicine.</p>'+bars(x.terms,100)+
 '<p>Bar values are percentage points (pp) of the available input remaining in the body. We calculate exact Shapley contributions from all 16 combinations of the four inputs. Mixed histories may be physiologically implausible. This explains a simulation, without estimating clinical benefit, injury, concentration or dose.</p><p>The experiment does not alter the main 3D curve or the pharmacist report.</p>'+intervalMarkup(c,id,kind,t);
}
function benchmarkView(){
 const m=check.totals;
 return '<h3>Software verification</h3><p>'+check.caseCount+' invented cases, one medication per case, checked against '+check.ruleCount+' predefined alert codes. The expectations were written from the rule specification. No independent clinical assessment has been completed.</p>'+
 '<div class="labLead"><div><small>Exact case matches</small><h3>'+check.exactCaseMatches+' / '+check.caseCount+'</h3></div><div><small>Label checks</small><h3>'+fmt(check.decisions)+'</h3></div><div><small>Urgent missed</small><h3>'+m.missedCritical+' / '+m.criticalExpected+'</h3></div></div>'+
 '<p>'+fmt(m.tp)+' expected alerts detected, '+fmt(m.tn)+' expected absences, '+m.fp+' unexpected alerts and '+m.fn+' missed alerts. The label checks within each case are related. These results measure agreement with software requirements only.</p>'+
 '<h3>Multiple medicines</h3><p>'+challenge.exactCaseMatches+' / '+challenge.caseCount+' additional alert sets matched. '+fmt(challenge.decisions)+' decisions across '+challenge.families+' related scenario families. These cases contain at least two current medicines. Variants share assumptions and are not independent observations.</p><p>The planned pharmacist study compares conventional review, text alerts and identical alerts with 3D anatomy. No pharmacist results are available.</p>'+
 referenceTable()+'<details><summary>See each rule</summary><div class="studyScroll"><table class="evidenceTable"><thead><tr><th>Code</th><th>Detected</th><th>Extra</th><th>Missed</th></tr></thead><tbody>'+
 check.byRule.map(r=>'<tr><td>'+esc(r.code)+'</td><td>'+r.tp+'</td><td>'+r.fp+'</td><td>'+r.fn+'</td></tr>').join('')+'</tbody></table></div></details>';
}
function downloadCase(c){
 const url=URL.createObjectURL(new Blob([reportFile(c)],{type:'text/html;charset=utf-8'}));
 const a=document.createElement('a');a.download='MedTwin-fictional-review.html';a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
}
export function reviewLab(onInspect){
 const dlg=$('alertLab');
 let c=null,id=null,tab='findings',kind='none',t=24;
 function draw(){
   $('labCase').textContent='Fictional case · '+c.patient.age+' years · '+renalSummary(c.assessment);
   $('labMedicine').value=id;$('labMedicine').parentElement.hidden=tab==='checks';
   for(const b of dlg.querySelectorAll('[data-lab]'))b.setAttribute('aria-pressed',String(b.dataset.lab===tab));
   $('labBody').innerHTML=tab==='checks'?benchmarkView():tab==='net'?modelView(c,id,kind,t):['timeline','visits'].includes(tab)?'':renderHits(c.patient,id);
   if(tab==='visits')mountVisits($('labBody'),c,id);
   if(tab==='timeline')mountExposureResearch($('labBody'),c,id);
   for(const b of dlg.querySelectorAll('[data-anatomy]'))b.onclick=()=>{
     const x=screen(c.patient,id)[Number(b.dataset.i)];
     dlg.close();onInspect(id,x);
   };
   if($('whatProfile'))$('whatProfile').onchange=e=>{kind=e.target.value;draw();$('whatProfile').focus()};
   if($('whatTime'))$('whatTime').onchange=e=>{t=Number(e.target.value);draw();$('whatTime').focus()};
   $('labBody').scrollTop=0;
 }
 $('labMedicine').innerHTML=targets.map(k=>choice(k,medicines[k],false)).join('');
 $('labMedicine').onchange=e=>{id=e.target.value;kind='none';draw()};
 for(const b of dlg.querySelectorAll('[data-lab]'))b.onclick=()=>{tab=b.dataset.lab;draw()};
 $('closeLab').onclick=()=>dlg.close();
 $('downloadReview').onclick=()=>downloadCase(c);
 dlg.addEventListener('close',()=>{if(!dlg.open){c=null;id=null;$('labBody').replaceChildren();$('labCase').textContent=''}});
 return (scenario,medicine,start='findings')=>{c=scenario;id=medicine;tab=start;kind='none';t=24;draw();dlg.showModal()};
}
