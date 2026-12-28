// Only structured fields needed for the comparison are retained. Never persist to storage.
import {medicines,conditions,labels,statusNames,targets,renalSummary,labFlagsFor,flagSource,evaluateCase} from './patient.js';
import {screen} from './safety.js';
import {esc} from './case-view.js';

const fmtDate=date=>/^\d{4}-\d{2}-\d{2}$/.test(date)&&!date.startsWith('0000-')&&
   Number.isFinite(Date.parse(date+'T00:00:00Z'))&&new Date(date+'T00:00:00Z').toISOString().slice(0,10)===date;
const join=(items,empty='None listed')=>items.length?items.map(esc).join(' · '):empty;
const hits=(p,id)=>screen(p,id).filter(row=>row.level!=='info').map(({code,title,level})=>({code,title,level}));
const maxVisits=24;

export function addVisit(c,date){
 if(!Array.isArray(c?.visits)||!c.patient)throw Error('Start with New patient and apply the fictional record first.');
 if(typeof date!=='string'||!fmtDate(date))throw Error('Choose a valid fictional visit date.');
 if(c.visits.some(v=>v.date===date))throw Error('This date is already saved. Remove that snapshot first to replace it.');
 if(c.visits.length>=maxVisits)throw Error('This exercise supports up to 24 visits. Remove one before continuing.');
 const p=c.patient,a=evaluateCase(p);
 const flags=labFlagsFor(p);
 const entry={
   date,renal:renalSummary(a),source:a.clearanceSource,clearance:a.clearance,
   labs:Object.fromEntries(Object.keys(labels).map(k=>[k,Number.isFinite(p.labs[k])?p.labs[k]:null])),
   flags,origins:Object.fromEntries(Object.keys(flags).map(k=>[k,flagSource(p,k)])),
   meds:p.meds.map(m=>(m.id==='other'?'Unlisted medicine':medicines[m.id])+' ('+statusNames[m.status]+')'),
   conditions:p.conditions.map(k=>conditions[k]),allergies:p.allergies.map(k=>medicines[k]||'Other'),
   reconciled:p.reconciled,greens:p.greens,
   alerts:Object.fromEntries(targets.map(id=>[id,hits(p,id)]))
 };
 c.visits.push(entry);
 c.visits.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0);
 return entry;
}

export function changedAlerts(before,after,id){
 const added=after.alerts[id].filter(a=>!before.alerts[id].some(b=>b.code===a.code));
 const removed=before.alerts[id].filter(a=>!after.alerts[id].some(b=>b.code===a.code));
 return {added,removed};
}
function number(n){return Number.isFinite(n)?esc(n):'—'}
function labValue(v,k){
 const flag=v.flags[k];
 return number(v.labs[k])+(flag?' <b>'+esc(flag)+'</b> <small>'+esc(v.origins[k])+'</small>':'');
}
function trends(before,after){
 if(!before)return '';
 const row=(label,a,b)=>'<tr><th scope="row">'+label+'</th><td>'+a+'</td><td>'+b+'</td></tr>';
 const renal=v=>esc(v.renal)+'<small>'+esc(v.source)+'</small>';
 const keys=Object.keys(labels).filter(k=>k!=='crcl'&&(before.labs[k]!=null||after.labs[k]!=null));
 return '<div class="visitTrends"><table><caption>Most recent saved visits</caption><thead><tr><th>Measure</th><th>'+esc(before.date)+'</th><th>'+esc(after.date)+'</th></tr></thead><tbody>'+
 row('Kidney reference input',renal(before),renal(after))+
 keys.map(k=>row(esc(labels[k].join(' · ')),labValue(before,k),labValue(after,k))).join('')+
 '</tbody></table></div><p>— means unavailable. Review the source of each value. A change in test method or supplied limits may also change a flag.</p>';
}
function entryCard(v,prev,id){
 const changes=prev?changedAlerts(prev,v,id):null;
 const name=r=>r.title+' ('+r.code+')';
 const values=Object.keys(labels).filter(k=>k!=='crcl'&&v.labs[k]!=null);
 return '<article class="visitCard"><div class="visitTop"><h3>'+esc(v.date)+'</h3><button type="button" class="link" aria-label="Remove saved visit '+esc(v.date)+'" data-remove-visit="'+esc(v.date)+'">Remove</button></div>'+
 '<p>'+esc(v.renal)+' · '+esc(v.source)+' · '+(v.reconciled?'History reviewed':'History incomplete')+'</p>'+
 '<p><b>Medicines</b> '+join(v.meds)+'</p><p><b>Conditions</b> '+join(v.conditions)+'</p>'+
 '<p><b>Allergies</b> '+join(v.allergies)+' · '+(v.greens?'Increased vitamin K intake':'No increase recorded')+'</p>'+
 '<p><b>Labs</b> '+(values.map(k=>esc(labels[k][0])+' '+labValue(v,k)+' '+esc(labels[k][1])).join(' · ')||'No other values')+'</p>'+
 '<p><b>'+esc(medicines[id])+' alerts</b> '+join(v.alerts[id].map(name),'None in this limited screen')+'</p>'+
 (changes?'<p><b>New since '+esc(prev.date)+'</b> '+join(changes.added.map(name),'None')+'</p>'+
 '<p><b>No longer triggered</b> '+join(changes.removed.map(name),'None')+'</p>':'')+'</article>';
}

export function visitReport(c){
 if(!c?.visits?.length)return '';
 const headers=['Saved date','Kidney input','Lab flags',...targets.map(id=>medicines[id])];
 return '<h2>Saved fictional visits</h2><p>Counts show triggered review items for each medicine, excluding context notes. These are saved snapshots only. Current edits may differ. Fewer alerts do not establish improvement.</p>'+
 '<table><thead><tr>'+headers.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+
 c.visits.map(v=>'<tr><td>'+esc(v.date)+'</td><td>'+esc(v.renal)+' · '+esc(v.source)+'</td><td>'+
 join(Object.entries(v.flags).map(([k,f])=>(labels[k]?.[0]||k)+' '+f),'—')+'</td>'+
 targets.map(id=>'<td>'+v.alerts[id].length+(v.alerts[id].some(r=>r.level==='urgent')?' (urgent)':'')+'</td>').join('')+'</tr>').join('')+
 '</tbody></table><p class="prfine">— means no recorded flag. Missing limits or results can leave a value unassessed. Review each fictional encounter independently.</p>';
}

export function mountVisits(root,c,id){
 if(!Array.isArray(c?.visits)||!c.patient){
   root.innerHTML='<h3>Fictional follow-up visits</h3><p>Select New patient, enter an invented case and apply it. Return here to save a dated snapshot.</p>';return;
 }
 const visits=c.visits;
 function render(notice=''){
   root.innerHTML='<div class="visitPanel"><h3>Fictional follow-up visits</h3>'+
    '<p>Save the current record, then use Edit patient to change the same case and return with a new date. Each snapshot includes all three medicine screens. Switch medicine above to compare its alerts.</p>'+
    '<div class="visitActions"><label for="visitDate">Fictional visit date<input type="date" id="visitDate" min="0001-01-01" max="9999-12-31" required></label>'+
    '<button type="button" class="primary" id="visitSave">Save visit</button>'+
    (visits.length?'<button type="button" class="ghost" id="visitClear">Clear visits</button>':'')+'</div>'+
    '<p role="status" aria-live="polite" id="visitNotice">'+esc(notice)+'</p>'+
    '<p>In memory only. New patient, clearing the case or reloading removes visits. Reports include visit summaries. Notes and free-text details are excluded from snapshots. Use fictional data only.</p>'+
    '<p>These snapshots compare recorded inputs. A change in alerts cannot establish recovery, treatment effects or safety. Do not use this exercise to adjust treatment.</p>'+
    trends(visits.at(-2),visits.at(-1))+
    '<h3>Saved visits · '+visits.length+' / '+maxVisits+'</h3>'+
    (visits.length?visits.map((v,i)=>entryCard(v,visits[i-1],id)).reverse().join(''):'<p>Save two different dates to compare lab values.</p>')+'</div>';
   const get=key=>root.querySelector('#'+key);
   get('visitSave').onclick=()=>{
     const date=get('visitDate').value;
     try{addVisit(c,date)}
     catch(e){get('visitNotice').textContent=e.message;get('visitDate').focus();return}
     render('Saved '+date+'.');
   };
   const clear=get('visitClear');
   if(clear){
     const cancel=()=>{clear.textContent='Clear visits';clear.removeAttribute('data-confirm')};
     clear.onclick=()=>{
       if(clear.dataset.confirm==='yes'){
         visits.splice(0);render('Cleared all visits. The editable record is unchanged.');
       }else{
         clear.dataset.confirm='yes';clear.textContent='Confirm clear';
         get('visitNotice').textContent='Select Confirm clear again to remove all saved visits.';
       }
     };
     get('visitDate').oninput=()=>{cancel();get('visitNotice').textContent=''};
   }
   for(const b of root.querySelectorAll('[data-remove-visit]')){
     b.onclick=()=>{
       const i=visits.findIndex(v=>v.date===b.dataset.removeVisit);
       if(i!==-1)visits.splice(i,1);
       render('Removed the saved visit. The editable record is unchanged.');
     };
   }
 }
 render();
}
