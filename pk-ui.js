import {pct,factor,renalNote,stomach,diet,discussion,simulate,metrics,organEffects} from './pk.js';
import {reviewPatient,comparePatient,recordDetails} from './case-view.js';
import {clinicalContext} from './patient.js';
const $=id=>document.getElementById(id);
const text=(id,v)=>{if($(id).textContent!==v)$(id).textContent=v};
export const ref={
  af:['AF guideline · Choosing an anticoagulant','https://www.acc.org/latest-in-cardiology/ten-points-to-remember/2023/11/27/19/46/2023-acc-guideline-for-af-gl-af'],
  gi:['Lau et al. · Observational GI bleeding comparison','https://pubmed.ncbi.nlm.nih.gov/36315950/'],
  api:['Apixaban · Renal function and AUC','https://pmc.ncbi.nlm.nih.gov/articles/PMC6769096/'],
  api2:['Chang et al. · Apixaban renal impairment study','https://pubmed.ncbi.nlm.nih.gov/26358690/'],
  dab:['Stangier et al. · Dabigatran renal impairment study','https://pubmed.ncbi.nlm.nih.gov/20214409/']
};
const link=(label,url)=>'<a href="'+url+'" target="_blank" rel="noopener noreferrer">'+label+' ↗</a>';
const pair=(title,line)=>'<div><small>'+title+'</small><strong>'+line+'</strong></div>';
export function setupEvidence(){
 $('references').insertAdjacentHTML('beforeend',Object.values(ref).map(a=>link(...a)).join(''));
 const score=n=>(100*n).toFixed(3);
 $('netMetrics').innerHTML='<p>Training used '+metrics.trainN.toLocaleString('en-US')+' simulated profiles. The following are mean absolute errors in percentage points, averaged across 24 and 48 hours for '+metrics.testN.toLocaleString('en-US')+' independent synthetic profiles. Lower is better.</p><div class="values">'+pair('PK without history',score(metrics.baselineMae))+pair('PK fitted to history',score(metrics.fittedMae))+pair('Neural forecast',score(metrics.mae))+'</div><p>The history-fitted PK model and network performed similarly. These results do not measure performance in people.</p>';
}
export function chart(r){
 if(r.stop){$('plot').replaceChildren();$('stats').replaceChildren();return}
 const X=t=>29+258*t/48,Y=v=>94-86*v;
 const trace=fn=>Array.from({length:385},(_,i)=>(i===0?'M':'L')+X(i/8).toFixed(2)+' '+Y(fn(i/8).body).toFixed(2)).join(' ');
 const path=trace(r.sample);
 $('plot').innerHTML='<svg id="exposureChart" viewBox="0 0 304 120" role="img" aria-label="Systemic share of absorbed input over 48 hours. '+(r.ai?'The dashed curve omits history. Two gold points are neural forecasts.':'Reference model without history.')+'">'+
 '<defs><linearGradient id="sea" x2="0" y2="1"><stop stop-color="#58e4d2" stop-opacity=".26"/><stop offset="1" stop-color="#58e4d2" stop-opacity=".016"/></linearGradient></defs>'+
 [1,.5,0].map(v=>'<path d="M29 '+Y(v)+' H287" stroke="#32485b"/><text text-anchor="end" x="24" y="'+(Y(v)+3.5)+'">'+Math.round(v*100)+'%</text>').join('')+
 [0,12,24,36,48].map(t=>'<text text-anchor="middle" x="'+X(t)+'" y="111">'+t+'h</text>').join('')+
 '<path d="'+path+' L287 94 L29 94Z" fill="url(#sea)"/>'+
 (r.ai?'<path d="'+trace(r.typical)+'" stroke="#91a9c7" fill="none" stroke-dasharray="4 3" stroke-width="1.6"/>':'')+
 '<path d="'+path+'" stroke="#59e1cd" fill="none" stroke-width="2.15"/>'+
 (r.ai?r.ai.map((v,i)=>'<circle cx="'+X(24*(i+1))+'" cy="'+Y(v)+'" r="3.8" fill="#ffc978" stroke="#0c2132"/>').join(''):'')+
 '<g id="cursor"><path d="M0 8 V94" stroke="#dffffa99"/><circle id="nowdot" cx="0" r="3.6" fill="white" stroke="#189983" stroke-width="1.2"/></g></svg>';
 $('legendBase').hidden=$('legendNet').hidden=!r.ai;
 text('legendTwin',r.ai?'Twin':'Reference only');
 const title=r.ai?'AI':'PK';
 $('stats').innerHTML=pair(title+' · 24 h',pct(r.ai?.[0]??r.typical(24).body))+pair(title+' · 48 h',pct(r.ai?.[1]??r.typical(48).body))+pair(r.ai?'Fitted t½':'Model t½',r.half.toFixed(1)+' h');
 text('pkFootTitle',r.id==='warfarin'?'Reference kinetics · No renal scaling':'Published AUC · '+factor(r.auc)+' vs normal');
 text('pkFootBody',r.id==='warfarin'?'The anticoagulant effect can peak at 72–96 h. This 48 h curve cannot predict INR.':r.id==='dabigatran'?'Kidney function strongly affects dabigatran exposure. The AUC ratio and curve measure different quantities.':'Apixaban clears through several routes. This exposure ratio compares kidney settings for apixaban only.');
}
export function playhead(t,pk,active){
 const cur=$('cursor');if(!cur)return;
 cur.style.display=active?'':'none';
 if(active){
   cur.setAttribute('transform','translate('+(29+258*t/48)+' 0)');
   $('nowdot').setAttribute('cy',94-86*pk.body);
 }
}
export function profile(r,c,d){
 text('conditionName',c.condition==='valve'?'Atrial fibrillation · Mechanical valve':'Nonvalvular atrial fibrillation');
 text('medhistory',(c.ibu?'OTC ibuprofen for knee pain. ':'Ibuprofen use ended. ')+(c.ulcer?'Previous omeprazole course completed.':'No prior ulcer treatment recorded.'));
 text('priorDrug',d.name+' · Simulated profile');
 $('priorGrid').innerHTML=r.prior?r.prior.map((x,i)=>pair([4,12,24][i]+' h',pct(x))).join(''):'';
 $('priorGrid').hidden=!r.prior;
 text('priorNote',r.stop?'Forecast unavailable in this scenario.':r.prior?'Share of available input in the body during a separate prior exposure.':'No prior levels. The AI abstains and the curve uses the reference model.');
}
export function review(d,r,c){
 if(c.patient)return reviewPatient(d,r,c);
 $('stopExtra').replaceChildren();
 const info=discussion(c,d.id);
 $('notice').classList.toggle('blocked',!!r.stop);
 $('notice').querySelector('span').textContent=r.stop?'Trial unavailable · Review case':c.ibu?'Ibuprofen · Bleeding review':d.id==='warfarin'&&c.greens?'Vitamin K · Review change':c.crcl<80?'Review kidney function':'Review bleeding risk';
 $('reviewText').innerHTML=r.stop?'':'<h3>Case review</h3><p>'+stomach(c)+'</p><p>'+diet(d,c)+'</p><p>'+renalNote(r,c)+'</p><div class="review"><strong>'+info.title+'</strong><p>'+info.body+'</p></div><div class="refs">'+link('Drug label',d.evidence[0].url)+' '+link('AF guidance',ref.af[1])+' '+link('GI study',ref.gi[1])+'</div>';
 $('stopPanel').hidden=!r.stop;
 text('stopText',r.stop);
}
export function comparison(data,c,selected){
 if(c.patient)return comparePatient(data,c,selected);
 const info=discussion(c,selected);
 const heading='<div class="review"><strong>'+info.title+'</strong><p>'+info.body+'</p></div>';
 if(simulate(selected,c).stop)return heading+'<p>Drug selection is suspended in this scenario. Review the clinical conditions in the patient record.</p>';
 return heading+'<p>For this fictional case, medication eligibility is assumed. Compare the mechanisms and review points for each option. The model cannot rank treatments, recommend a dose or predict net benefit.</p><div class="options">'+data.map(d=>{
  const r=simulate(d.id,c);
  return '<article><h3>'+d.name+'</h3><small>Intended effect</small><p>'+d.mechanism+'</p><small>Kidney function</small><p>'+renalNote(r,c)+'</p><small>Food &amp; response</small><p>'+diet(d,c)+'</p>'+link('Prescribing information',d.evidence[0].url)+'<button class="primary" data-choice="'+d.id+'">Explore '+d.name+'</button></article>';
 }).join('')+'</div><p><b>Shared review point.</b> '+stomach(c)+'</p><p>'+link(...ref.af)+' &nbsp; · &nbsp; '+link(...ref.gi)+'</p><p>Published AUC ratios are within-drug comparisons from different studies. They do not measure relative efficacy or safety between medicines.</p>';
}
export function organList(rows,focus,inspect){
 if(!$('organGrid').childElementCount){
   for(const [key,name] of rows){
     const b=document.createElement('button');b.type='button';b.id='effect-'+key;
     b.innerHTML='<b>'+name+'</b><span></span><i>›</i>';b.onclick=()=>inspect(key);
     $('organGrid').appendChild(b);
   }
 }
 for(const [key,,note,details,flag] of rows){
    const b=$('effect-'+key);b.classList.toggle('flag',!!flag);b.classList.toggle('selected',key===focus);
    if(b.children[1].textContent!==note)b.children[1].textContent=note;
    b.title=details;
 }
}

export function summary(d,c,r){
 const description=discussion(c,d.id);
 if(r.stop&&c.patient)return recordDetails(c)+'<div class="review"><strong>'+d.name+' · Simulation paused</strong>'+clinicalContext(c,d.id).map(s=>'<p>'+s+'</p>').join('')+'</div>';
 if(r.stop)return '<div class="review"><strong>'+description.title+'</strong><p>'+r.stop+'</p></div>';
 const at=t=>r.sample(t).body;
 const tableRows=organEffects(d,c,r,24).map(([key,name,short,note,flag])=>'<tr><th scope="row"><button class="link" data-inspect="'+key+'">'+name+' ↗</button></th><td'+(flag?' class="flagtext"':'')+'>'+short+'</td><td>'+note+'</td></tr>').join('');
 const summary=c.patient?recordDetails(c)+'<div class="reportTop"><h3>'+d.name+' · Reference PK</h3><button class="ghost" id="summaryCsv">Export 48 h CSV</button></div>':'<div class="reportTop"><div><small>Fictional case · 68 years · AF</small><h3>Arun Menon · '+d.name+'</h3><p>CrCl '+c.crcl+' mL/min · '+(r.ai?'Prior '+d.name.toLowerCase()+' profile included':'PK only, no prior measurements')+'</p></div><button class="ghost" id="summaryCsv">Export 48 h CSV</button></div>';
 const profile='<div class="values">'+pair('Systemic at 24 h',pct(at(24)))+pair('Systemic at 48 h',pct(at(48)))+pair('Removed by 48 h',pct(r.sample(48).removed))+'</div>';
 const organ='<h3>Organ review at 24 hours</h3><p>Pick a row to inspect the matching 3D structure. Each note describes a pathway or a review point. There is no tissue concentration, organ damage or outcome prediction.</p><div class="reportScroll"><table class="organTable"><thead><tr><th>Structure</th><th>Model or flag</th><th>Interpretation</th></tr></thead><tbody>'+tableRows+'</tbody></table></div>';
 const story=r.ai?'The model without this history estimated '+pct(r.typical(24).body)+' at 24 hours and '+pct(r.typical(48).body)+' at 48 hours. The twin uses a smooth PK fit to two neural forecasts.':'Without past measurements the reference PK model supplies the curve. The AI abstains.';
 return summary+profile+(c.patient?'<h3>Case checks</h3>'+clinicalContext(c,d.id).map(s=>'<p>'+s+'</p>').join(''):'')+'<p>These percentages describe one unit of eventually absorbed drug. '+story+'</p><div class="review"><strong>'+description.title+'</strong><p>'+description.body+'</p><p>'+diet(d,c)+'</p><button class="link" id="reportCompare">Compare all three options →</button></div>'+organ+
 '<p>These synthetic results cannot determine the right medication or dose. '+link('Prescribing information',d.evidence[0].url)+' · '+link('AF guidance',ref.af[1])+' · '+link('GI evidence',ref.gi[1])+'</p>';
}

export function exportData(d,r,c){
 if(r.stop)return;
 const lines=['fictional_only,medicine,PK_reference_CrCl_mL_min,prior_profile,ulcer_history,ibuprofen,greens_increased,hour,pending_fraction,systemic_fraction,removed_fraction,no_history_systemic_fraction,neural_forecast_fraction,model_half_life_h,published_AUC_ratio_vs_same_drug_normal'];
 for(let i=0;i<=192;i++){
    const t=i/4,z=r.sample(t),ai=t===24?r.ai?.[0]:t===48?r.ai?.[1]:null;
    lines.push(['yes',d.id,c.crcl,c.history,+c.ulcer,+c.ibu,+c.greens,t,z.gut,z.body,z.removed,r.typical(t).body,ai??'',r.half,r.auc??''].join(','));
 }
 const url=URL.createObjectURL(new Blob([lines.join('\r\n')],{type:'text/csv;charset=utf-8'}));
 const a=document.createElement('a');a.download='MedTwin-'+d.name+'-fictional-48h.csv';a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
}
