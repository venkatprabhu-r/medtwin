import {renderHits} from './review-lab.js';
import {medicines,targets,renalSummary} from './patient.js';
import {recordDetails} from './case-view.js';
import {screen} from './safety.js';

const $=id=>document.getElementById(id);
export const arm=document.body.dataset.pilot;
export function startPilot({newCase,edit,focus,reset,unavailable}){
 const visual=arm==='3d';
 const host=document.createElement('div');host.id='pilot';
 host.innerHTML='<div class="mode">MedTwin &nbsp; / &nbsp; Fictional review study</div>'+
   '<h1>'+(visual?'Medication review with 3D anatomy':'Medication review')+'</h1>'+
   '<p>Enter one assigned fictional case. Select only the proposed medicine. It locks for this record. Use the study sheet to record your own assessment. This page saves no answers and provides no treatment advice.</p>'+
   '<div class="pilotTools"><button class="primary" id="pilotNew">New patient</button>'+
   '<button class="ghost" id="pilotEdit" hidden>Edit record</button>'+
   '<label class="field"><small>Assigned medicine</small><select id="pilotAgent" disabled><option value="">Choose after entry</option>'+
   targets.map(k=>'<option value="'+k+'">'+medicines[k]+'</option>').join('')+'</select></label>'+
   '<button class="ghost" id="pilotClear" hidden>Clear case</button></div>'+
   '<div id="pilotStatus" role="status">Ready for a new fictional record.</div>'+
   '<details id="pilotRecord" hidden><summary>Check the entered record</summary><div id="pilotDetails"></div></details>'+
   '<div class="pilotSplit"><div id="pilotFindings"></div><div id="pilotAtlas" hidden><p id="pilotTip">Select a region to inspect it. The atlas shows anatomical context only.</p></div></div>';
 document.body.append(host);
 if(visual)$('pilotAtlas').append($('stage'));
 $('caseCompare').textContent='Apply & compare';
 $('pilotNew').onclick=newCase;
 if(visual)$('pilotNew').disabled=true;
 $('pilotEdit').onclick=edit;
 $('pilotClear').onclick=()=>location.reload();
 let c=null;
 function review(){
   const id=$('pilotAgent').value,show=!!(id&&c);
   const list=$('pilotFindings');
   list.replaceChildren();
   $('pilotAtlas').hidden=!visual||!show;
   if(!show)return;
   $('pilotAgent').disabled=true;
   list.innerHTML=renderHits(c.patient,id);
   const hits=screen(c.patient,id);
   if(visual){
     reset(id);
     if(unavailable())$('pilotTip').textContent='Interactive 3D unavailable. Do not count this as a 3D review. Report the deviation to the coordinator.';
   }
   for(const b of list.querySelectorAll('[data-anatomy]')){
     b.textContent=b.textContent.replace(' ↗','');
     if(!visual){
       const region=document.createElement('span');region.className='region';region.textContent=b.textContent;b.replaceWith(region);
     }else{
       b.setAttribute('aria-pressed','false');
       b.onclick=()=>{
         for(const el of list.querySelectorAll('[data-anatomy]'))el.setAttribute('aria-pressed',String(el===b));
         focus(hits[Number(b.dataset.i)]);
         if(innerWidth<=850)$('pilotAtlas').scrollIntoView({block:'start'});
       };
     }
   }
 }
 $('pilotAgent').onchange=review;
 return (scenario,fresh)=>{
   c=scenario;
   if(fresh)$('pilotAgent').value='';
   $('pilotEdit').hidden=$('pilotClear').hidden=$('pilotRecord').hidden=false;
   $('pilotAgent').disabled=!!$('pilotAgent').value;$('pilotRecord').open=false;
   $('pilotStatus').textContent='Fictional record · '+c.patient.age+' years · '+renalSummary(c.assessment);
   $('pilotDetails').innerHTML=recordDetails(c);
   $('pilotDetails').querySelector('[data-edit-record]')?.remove();
   const details=$('pilotDetails').querySelector('.caseBreakdown');
   if(details)details.open=true;
   review();$('pilotAgent').focus();
 };
}
