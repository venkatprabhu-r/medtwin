import {limitSpec,suppliedFlagsFor,labFlagsFor,flagIssues,flagSource,renalCaveat,blank,example,CONDITIONS,MEDICINES,labels,LAB_BOUNDS,evaluateCase,renalSummary,anchorSummary,targets,statusNames} from './patient.js';
import {esc} from './case-view.js';
const $=id=>document.getElementById(id);
const pick=(id,options,chosen)=>'<select id="'+id+'">'+options.map(([key,name])=>'<option value="'+key+'"'+(key===chosen?' selected':'')+'>'+esc(name)+'</option>').join('')+'</select>';
const input=(id,title,value,attrs='')=>'<label class="caseField" for="'+id+'"><span>'+title+'</span><input id="'+id+'" '+attrs+' value="'+esc(value??'')+'" autocomplete="off"></label>';
const num=(id,title,value,[min,max],required=false)=>input(id,title,value,'type="number" min="'+min+'" max="'+max+'" step="'+(id==='age'?1:'any')+'" '+(required?'required':''));
const txt=(id,title,value,hint,required=false)=>input(id,title,value,'type="text" maxlength="72" placeholder="'+hint+'" '+(required?'required':''));
const select=(id,title,pairs,value)=>'<label class="caseField" for="'+id+'"><span>'+title+'</span>'+pick(id,pairs,value)+'</label>';
const lab=(key,value)=>num(key,labels[key].join(' · '),value,LAB_BOUNDS[key]);
const check=(name,key,title,on)=>'<label class="checkItem"><input type="checkbox" name="'+name+'" id="'+name+'-'+key+'" value="'+key+'" '+(on?'checked':'')+'><span>'+esc(title)+'</span></label>';
const checks=(name,all,selected)=>'<div class="caseChecks">'+all.map(([key,title])=>check(name,key,title,selected.includes(key))).join('')+'</div>';
const names=['Patient details','Medicines','Lab results'];
const allergies=MEDICINES.filter(([id])=>targets.includes(id)||id==='other').map(([id,n])=>[id,id==='other'?'Other allergy':n]);
function details(p){
 return '<h3>Adult profile</h3><p>Use a fictional case with no identifiers. All four measurements below are required. The 3D anatomy is a generic male reference for every profile.</p>'+
 '<div class="caseGrid four">'+num('age','Age · years',p.age,[18,120],true)+
 select('sex','Sex for CrCl',[['','Choose'],['female','Female'],['male','Male']],p.sex).replace('<select ','<select required ')+
 num('weight','Weight · kg',p.weight,[20,300],true)+num('height','Height · cm',p.height,[100,250],true)+'</div>'+
 '<h3>Current conditions &amp; relevant history</h3><p>Choose all that apply. This comparison covers atrial fibrillation (AF).</p>'+
 checks('conditionFlag',CONDITIONS,p.conditions)+'<div id="otherConditionBox">'+txt('otherCondition','Other condition · record only',p.otherCondition,'Condition only')+'</div>'+
 '<h3>Medication allergies</h3>'+checks('allergyFlag',allergies,p.allergies)+'<div id="otherAllergyBox">'+txt('otherAllergy','Other allergy · manual review',p.otherAllergy,'Medicine only')+'</div>';
}
function medRow(m,index){
 const key='rx'+index+'-';
 return '<div class="rxRow" data-index="'+index+'"><div class="row"><b>Medicine '+(index+1)+'</b><div class="spacer"></div><button class="link" type="button" data-remove="'+index+'" aria-label="Remove medicine '+(index+1)+'">Remove</button></div>'+
 '<div class="caseGrid">'+select(key+'id','Medicine',[['','Choose a medicine'],...MEDICINES],m.id).replace('<select ','<select required ')+
 select(key+'status','Use',Object.entries(statusNames),m.status)+
 '<div class="rxOther">'+txt(key+'name','Unlisted medicine',m.name,'Generic name')+'</div>'+
 txt(key+'regimen','Dose &amp; schedule',m.regimen,'If known, e.g. 20 mg daily')+
 txt(key+'end','Last taken',m.end,'e.g. 2 months ago')+
 '<div class="wide">'+txt(key+'reason','Response or reason stopped',m.reason,'e.g. course completed or rash')+'</div></div></div>';
}
function medication(p){
 return '<div class="row rxIntro"><h3>Medication history</h3><span class="spacer"></span><button type="button" id="addDrug" class="ghost">+ Add medicine</button></div>'+
 '<p>Include current, completed and uncertain use. Choose an exact generic name for screening. Dose, timing and response are notes only. Record a suspected allergy separately under Patient details.</p>'+
 '<div id="rxRows">'+p.meds.map(medRow).join('')+'</div><button class="link" type="button" id="addAgain">+ Add another medicine</button>'+
 '<h3>Dietary history</h3>'+check('caseDiet','greens','Recent increase in leafy greens or dietary vitamin K',p.greens);
}
const limitKeys=[...Object.keys(limitSpec),'inrLow'];
const limitLabel=k=>k==='inrLow'?'INR · Lower limit':labels[k][0]+' · '+limitSpec[k][0].toLowerCase();
const suppliedKeys=Object.keys(limitSpec);
function flagSelect(k,selected){
 const flag=limitSpec[k][1];
 const label={high:'High',low:'Low',outside:'Outside range'}[flag];
 return select('flag-'+k,labels[k][0]+' · supplied',[['','No flag supplied'],[flag,label]],selected);
}
function labs(p){
 const supplied=suppliedFlagsFor(p);
 const kind=p.labs.crcl!=null?'crcl':'scr';
 return '<h3>Kidney function</h3><p>Use one source. For the calculated estimate use stable serum creatinine in mg/dL. Never substitute eGFR for creatinine clearance.</p>'+
 '<div class="caseGrid">'+select('kidneySource','Renal input',[['scr','Calculate from creatinine'],['crcl','Enter known CrCl']],kind)+lab('scr',p.labs.scr)+lab('crcl',p.labs.crcl)+'</div>'+
 '<div id="calculation"></div><h3>Additional laboratory results</h3><p>Use the latest values for context. Leave unavailable results blank. These results appear in the review and do not change the exposure curve.</p>'+
 '<div class="caseGrid three">'+Object.keys(labels).slice(2).map(k=>lab(k,p.labs[k])).join('')+'</div>'+
 '<details class="limits" '+(Object.keys(supplied).length||Object.values(p.limits||{}).some(Number.isFinite)?'open':'')+'><summary>Optional lab limits &amp; review flags</summary>'+
 '<h4>Flags supplied with the case</h4><p>Copy only flags explicitly recorded for these results. Leave the limits blank if none were supplied. Select unstable kidney function under Patient details.</p>'+
 '<div class="caseGrid three">'+suppliedKeys.map(k=>flagSelect(k,supplied[k])).join('')+'</div>'+
 '<h4>Numeric limits</h4><p>Use the same units as the results. For INR, use the supplied target limits. If entering a flag and a limit for the same result, check that they agree.</p>'+
 '<div class="caseGrid three">'+limitKeys.map(k=>num('limit-'+k,limitLabel(k),p.limits?.[k],[0,LAB_BOUNDS[k==='inrLow'?'inr':k][1]])).join('')+'</div>'+
 '<p id="flagPreview" aria-live="polite"></p></details>'+
 '<h3>Before comparison</h3>'+check('caseCheck','reviewed','I reviewed the fictional conditions, medicine status and allergy list. Unchecked items are absent in this scenario.',p.reconciled)+
 '<p>If the history is incomplete or renal function is unavailable, you can still inspect the record and review the limitations.</p>';
}
function formValue(){
 const val=k=>$(k).value.trim(),n=k=>val(k)===''?null:Number(val(k));
 const selections=name=>[...$('recordForm').querySelectorAll('input[name="'+name+'"]:checked')].map(el=>el.value);
 const meds=[...$('rxRows').children].map(row=>{
   const get=k=>val('rx'+row.dataset.index+'-'+k);
   return {id:get('id'),status:get('status'),name:get('id')==='other'?get('name'):'',regimen:get('regimen'),end:get('end'),reason:get('reason')};
 });
 const labs=Object.fromEntries(Object.keys(labels).map(k=>[k,$(k).disabled?null:n(k)]));
 const limits=Object.fromEntries(limitKeys.map(k=>[k,n('limit-'+k)]));
 const suppliedFlags=Object.fromEntries(suppliedKeys.map(k=>[k,val('flag-'+k)]).filter(([,v])=>v));
 const labFlags=labFlagsFor({labs,limits,suppliedFlags});
 const conditions=selections('conditionFlag'),allergies=selections('allergyFlag');
 return {age:n('age'),sex:val('sex'),weight:n('weight'),height:n('height'),conditions,allergies,
  otherCondition:conditions.includes('other')?val('otherCondition'):'',otherAllergy:allergies.includes('other')?val('otherAllergy'):'',
  meds,greens:$('caseDiet-greens').checked,reconciled:$('caseCheck-reviewed').checked,
  labs,limits,suppliedFlags,labFlags};
}
export function initEditor(apply){
 const dialog=$('caseEditor');
 let tab=0;
 const pages=()=>[...form.querySelectorAll('.casePage')];
 function page(i){
   tab=i;
   pages().forEach((el,j)=>el.hidden=j!==tab);
   for(const b of dialog.querySelectorAll('[data-page]'))b.setAttribute('aria-pressed',String(Number(b.dataset.page)===i));
   $('caseBack').hidden=i===0;
   $('caseNext').hidden=i===2;
   $('caseNext').textContent='Next · '+(names[i+1]||'');
   $('caseApply').hidden=$('caseCompare').hidden=i!==2;
   $('caseScroll').scrollTop=0;
 }
 function change(){
   function enable(input,yes,box=input.closest('label')){
     box.hidden=!yes;input.disabled=!yes;
     if(input.type==='text')input.required=yes;
   }
   for(const id of ['scr','crcl'])enable($(id),$('kidneySource').value===id);
   for(const t of ['Condition','Allergy'])enable($('other'+t),$(t.toLowerCase()+'Flag-other').checked,$('other'+t+'Box'));
   for(const row of $('rxRows').children){
     const key='rx'+row.dataset.index+'-';
     enable($(key+'name'),$(key+'id').value==='other',row.querySelector('.rxOther'));
   }
   $('addAgain').hidden=!$('rxRows').childElementCount;
   const p=formValue(),a=evaluateCase(p);
   const hits=Object.keys(p.labFlags),errors=flagIssues(p);
   const message=Object.values(errors).join(' ');
   $('flagPreview').textContent=message||(hits.length?'Flags · '+hits.map(k=>labels[k][0]+' '+p.labFlags[k]+' ('+flagSource(p,k)+')').join(', '):'No flags identified. Results without limits or supplied flags remain unassessed.');
   $('flagPreview').classList.toggle('flagError',!!message);
   for(const k of suppliedKeys)$('flag-'+k).setCustomValidity(errors[k]||'');
   $('limit-inrLow').setCustomValidity(errors.inrLow||'');
   $('draftStatus').textContent=p.meds.length+' medicine'+(p.meds.length===1?'':'s')+' · '+(a.bmi!=null?'BMI '+a.bmi.toFixed(1):'BMI pending');
   $('calculation').innerHTML='<strong>'+esc(renalSummary(a))+'</strong><span>'+esc(a.clearanceSource)+' · '+esc(anchorSummary(a))+'</span>'+
    (a.stop?'<p>'+esc(a.stop)+'</p>':'')+(renalCaveat(a)?'<p class="renalBoundary">'+esc(renalCaveat(a))+'</p>':'')+'<p>PK presets use 40 for 30–&lt;50, 65 for 50–&lt;80 and 100 for 80–120 mL/min. The selected reference is an approximation.</p>';
 }
 function load(p){
   if(p.labFlags?.scr==='unstable'&&!p.conditions.includes('unstable'))p={...p,conditions:[...p.conditions,'unstable']};
   form.innerHTML=[details(p),medication(p),labs(p)].map((markup,i)=>'<div class="casePage" aria-label="'+names[i]+'">'+markup+'</div>').join('');
   change();page(0);
 }
 function valid(all){
   for(const el of form.querySelectorAll('select,input')){
     if(el.disabled||(!all&&el.closest('.casePage').hidden))continue;
     if(el.type==='text')el.setCustomValidity(el.required&&!el.value.trim()?'Please enter a description.':'');
     if(!el.checkValidity()){
       page(pages().indexOf(el.closest('.casePage')));if(el.closest('details'))el.closest('details').open=true;el.focus();el.reportValidity();return false;
     }
   }
   return true;
 }
 function finish(compare){
   if(!valid(true))return;
   const data=formValue();
   dialog.close();form.replaceChildren();apply(data,compare);
 }
 dialog.innerHTML='<div class="dialogtop row"><div><small>Fictional data only · In memory</small><h2 id="editorTitle">Patient record</h2></div><span class="spacer"></span><button class="icon" id="caseCancel" aria-label="Cancel changes" title="Cancel changes">×</button></div>'+
  '<nav class="caseTabs" aria-label="Record sections">'+names.map((t,i)=>'<button type="button" data-page="'+i+'"><b>'+(i+1)+'</b>'+t+'</button>').join('')+'</nav>'+
  '<div id="caseScroll"><div class="caseActions"><div>Do not enter real patient information. Nothing is saved on closing this page.</div><span class="spacer"></span><button class="link" id="caseExample">Load example</button><button class="link" id="caseBlank">Clear form</button></div><form autocomplete="off" id="recordForm" novalidate></form></div>'+
  '<div class="caseFooter row"><button id="caseBack" class="ghost">Back</button><span class="muted" id="draftStatus"></span><span class="spacer"></span><button class="primary" id="caseNext"></button><button class="ghost" id="caseApply">Apply to twin</button><button class="primary" id="caseCompare">Apply &amp; compare</button></div>';
 const form=$('recordForm'),record=form;
 record.addEventListener('submit',e=>e.preventDefault());
 record.addEventListener('input',change);
 record.addEventListener('change',change);
 record.addEventListener('click',e=>{
   const b=e.target.closest('button');if(!b)return;
   if(b.id==='addDrug'||b.id==='addAgain'||b.hasAttribute('data-remove')){
     const items=formValue().meds,add=!b.hasAttribute('data-remove');
     if(add)items.push({id:'',status:'uncertain'});else items.splice(Number(b.dataset.remove),1);
     $('rxRows').innerHTML=items.map(medRow).join('');
     change();(add?$('rx'+(items.length-1)+'-id'):$('addDrug')).focus();
   }
 });
 for(const b of dialog.querySelectorAll('[data-page]'))b.onclick=()=>page(Number(b.dataset.page));
 $('caseExample').onclick=()=>load(example());$('caseBlank').onclick=()=>load(blank());
 $('caseBack').onclick=()=>page(tab-1);
 $('caseNext').onclick=()=>{if(valid(false))page(tab+1)};
 $('caseCancel').onclick=()=>dialog.close();
 $('caseApply').onclick=()=>finish(false);
 $('caseCompare').onclick=()=>finish(true);
 dialog.addEventListener('close',()=>{if(!dialog.open){record.replaceChildren();$('draftStatus').textContent=''}});
 return p=>{
    load(p??blank());$('editorTitle').textContent=p?'Edit patient record':'New patient record';
    dialog.showModal();$('age').focus({preventScroll:true});
 };
}
