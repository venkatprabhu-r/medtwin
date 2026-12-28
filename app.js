import {screen} from './safety.js';
import {arm,startPilot} from './pilot.js';
import {reviewLab,organWarnings} from './review-lab.js';
import {makeViewer,names} from './scene.js';
import {simulate,stageTime,toStage,indication,organEffects,routeState,pct,factor} from './pk.js';
import {setupEvidence,chart,playhead,profile,review,comparison,organList,exportData,summary} from './pk-ui.js';
import {setupStudies} from './studies.js';
import {blank,toScenario} from './patient.js';
import {initEditor} from './case-editor.js';
import {displayPatient} from './case-view.js';
const $=id=>document.getElementById(id);
const paths={
 book:'M12 6Q7 3 2 5V19Q7 17 12 20Q17 17 22 19V5Q17 3 12 6V20',
 flask:'M9 3H15M10 3V9L4 18Q3 21 6 21H18Q21 21 20 18L14 9V3M8 14H16',
 pill:'M4 12L12 4A5.65 5.65 0 0 1 20 12L12 20A5.65 5.65 0 0 1 4 12M8 8L16 16',
 person:'M16 7A4 4 0 1 1 8 7A4 4 0 1 1 16 7M4 21V19Q4 14 12 14Q20 14 20 19V21',
 pulse:'M2 12H7L10 4L14 20L17 12H22',
 adjust:'M3 6H8M12 6H21M3 12H14M18 12H21M3 18H6M10 18H21M12 6a2 2 0 1 0-4 0a2 2 0 1 0 4 0M18 12a2 2 0 1 0-4 0a2 2 0 1 0 4 0M10 18a2 2 0 1 0-4 0a2 2 0 1 0 4 0',
 reset:'M3 5V11H9M3.6 10A8.5 8.5 0 1 1 5 17',
 layers:'M2 8L12 3L22 8L12 13ZM2 12L12 17L22 12M2 16L12 21L22 16',
 focus:'M9 3H3V9M15 3H21V9M3 15V21H9M21 15V21H15M16 12A4 4 0 1 1 8 12A4 4 0 1 1 16 12',
 tag:'M3 3H12L22 13L13 22L3 12ZM9 8A1 1 0 1 1 7 8A1 1 0 1 1 9 8',
 down:'M6 9L12 15L18 9',expand:'M9 4H4V9M15 4H20V9M4 15V20H9M20 15V20H15',plus:'M5 12H19M12 5V19',minus:'M5 12H19',
 body:'M14 4A2 2 0 1 1 10 4A2 2 0 1 1 14 4M3 8L10 9L10 14L8 22M21 8L14 9L14 14L16 22',
 play:'M7 4L20 12L7 20Z',pause:'M6 5H9V19H6ZM15 5H18V19H15Z',
 compare:'M3 8H20L16 4M21 16H4L8 20',
 shield:'M12 2L21 6V11Q21 18 12 22Q3 18 3 11V6ZM8 12L11 15L16 9',
 open:'M14 4H20V10M20 4L11 13M10 5H5V19H19V14',close:'M5 5L19 19M5 19L19 5'
};
const svg=name=>'<svg viewBox="0 0 24 24" fill="'+(/play|pause/.test(name)?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[name]+'"/></svg>';
document.querySelectorAll('[data-icon]').forEach(i=>i.innerHTML=svg(i.dataset.icon));
const data=JSON.parse($('drugs').textContent);
const elements=[...document.querySelectorAll('.step')];
const ui={labels:true,onOrgan:inspect,detail:'auto'};
$('microbox').onclick=()=>{
 ui.detail=$('microbox').dataset.visible==='target'?'flow':'target';
 viewer?.invalidate();
};
let viewer,drug=data[0],organ='',step=-1,fraction=0,playing=false,speed=1,fullSize=false,start=0,layer='anatomy',still=false;
let back=null;
const motion=matchMedia('(prefers-reduced-motion: reduce)');
for(const d of data)$('drug').add(new Option(d.name,d.id));
for(const [key,n] of Object.entries(names).sort((a,b)=>a[1].localeCompare(b[1])))$('organ').add(new Option(n,key));
for(const {label,url} of [...data.map(d=>d.evidence[0]),data[0].evidence[1]]){
 const a=document.createElement('a');a.href=url;a.textContent=label;a.target='_blank';a.rel='noopener noreferrer';$('references').appendChild(a);
}
const text=(id,txt)=>$(id).textContent=txt;
const layerNotes={
 anatomy:'Select a label for a close-up or give a medicine to the twin to follow its path. The animation uses compressed time.',
 respiratory:'The transparent lung surfaces reveal the branching airways. Choose either lung for a close-up of its outer surface.',
 bones:'Rotate the rib cage, spine and limbs. Use the anatomy menu to switch back to the internal organs.',
 muscles:'Inspect the muscle groups and their relationship to the underlying skeleton.',
 vessels:'Rotate the vascular network around the heart. Arteries and veins are distinguished by display colours.',
 nervous:'Inspect the brain, brainstem, cranial nerves and spinal cord.',
 digestive:'Trace the route from the oesophagus to the stomach and intestines. Select a label to inspect an individual structure.',
 urinary:'Inspect the kidneys, ureters and bladder. Select either kidney to see how the chosen medicine is cleared.'
};
let c,r,panel='pk',lastPaint=-100;
setupEvidence();
let currentCase=null,focusedFinding=null,reviewScenario=null;
function readCase(){
 if(currentCase)return currentCase;
 return {crcl:Number($('kidney').value),history:$('history').value,condition:$('condition').value,
   ibu:$('ibu').checked,greens:$('greens').checked,ulcer:$('ulcer').checked};
}
const currentStep=()=>organ&&back?back.step:step;
const hour=()=>organ&&back?stageTime(back.step,back.fraction):stageTime(step,fraction);
function alias(k){
 if(k==='kidney_r'||k?.startsWith('ureter'))return 'kidney_l';
 if(k==='gallbladder'&&drug.id==='apixaban')return 'liver';
 return k;
}
function effects(){return organEffects(drug,c,r,hour())}
function explain(){
 let title,body;
 if(r.stop){
   title='Trial unavailable';body=r.stop;
 }else if(step>=0){
   const stage=drug.stages[step];
   title=(fraction===1&&step===3?'48 h · ':'')+stage.title;
   body=stage.body;
   if(step===2&&drug.id==='warfarin')body='Warfarin slows vitamin K recycling in the liver. Its peak anticoagulant effect may occur at 72–96 h, beyond this illustration.';
   if(step===3)body=drug.id==='warfarin'?stage.body+' INR is not predicted.':c.crcl<80?'In this setting, published exposure is '+factor(r.auc)+' the normal reference for this drug. '+drug.elimination:stage.body;
 }else if(organ){
   title=names[organ]+' · '+drug.name;
   const entry=effects().find(row=>row[0]===alias(organ));
   body=entry?.[3]??'Anatomy only. This model has no specific drug-effect estimate for this structure. Open Organs to see the pathways covered.';
   if(organ==='esophagus')body='The swallowed medicine passes through the oesophagus to the stomach. No local effect is estimated here.';
   if(organ==='colon'&&drug.id==='apixaban')body=drug.elimination;
 }else{
   title=layer==='anatomy'?'Explore the virtual patient':$('layer').selectedOptions[0].text;
   body=layerNotes[layer];
 }
 if(still&&!r.stop&&step<0&&!organ)body='Choose a structure in Inspect organ or select Give to twin. Fixed images are shown because WebGL 2 is unavailable.';
 const item=organ&&step<0&&(focusedFinding?.organ===alias(organ)?focusedFinding:ui.cues?.alerts?.[alias(organ)]);
 if(item&&ui.cues?.alerts){
   title=names[organ]+' · '+item.title;
   body=(r.stop?'Simulation paused. ':'')+item.reason+' '+item.action;
 }
 text('explainTitle',title);text('explain',body);
}
function changePanel(id){
 panel=id;
 for(const btn of document.querySelectorAll('[data-panel]')){
   const selected=btn.dataset.panel===panel;
   btn.setAttribute('aria-pressed',String(selected));
   $(btn.dataset.panel+'Panel').hidden=!!r.stop||!selected;
 }
 document.querySelector('.tabs').hidden=!!r.stop;
 if(!r.stop&&panel==='organs')organList(effects(),alias(organ),inspect);
}
for(const b of document.querySelectorAll('[data-panel]'))b.onclick=()=>changePanel(b.dataset.panel);
$('notice').onclick=()=>{if(r.stop){$('stopPanel').scrollIntoView({block:'nearest'});return}changePanel('review')};
function updateProgress(force=false){
 const active=currentStep()>=0&&!r.stop,t=hour(),f=organ&&back?back.fraction:fraction;
 const s=currentStep();
 ui.pk=routeState(r,s,t,c);
 if(!force&&Math.abs(t-lastPaint)<(s<2?.006:.055))return;
 lastPaint=t;
 elements.forEach((e,i)=>{
   const p=i===s?f:i<s?1:0;
   e.style.setProperty('--done',p*100+'%');
   e.classList.toggle('current',i===s);
   if(i===s)e.setAttribute('aria-current','step');else e.removeAttribute('aria-current');
 });
 $('timebar').hidden=!active;$('hud').hidden=!active;
 if(active){
   const h=t.toFixed(2);
   $('seek').value=t;text('hour',h+' h');
   $('seek').setAttribute('aria-valuetext',h+' simulated hours');
   const amount=ui.pk;
   text('hudHour',h+' h');
   text('hudGut',pct(amount.gut));text('hudBody',pct(amount.body));text('hudOut',pct(amount.removed));
   playhead(t,amount,true);
 }else if(!r.stop)playhead(0,null,false);
 if(panel==='organs'&&!r.stop)organList(effects(),alias(organ),inspect);
}
$('hud').innerHTML='<b id="hudHour"></b><span>Pending <strong id="hudGut"></strong></span><span>Systemic <strong id="hudBody"></strong></span><span>Removed <strong id="hudOut"></strong></span>';
$('hud').title='Share of one eventually absorbed input. Removal includes every route. Percentages are rounded.';
function actions(){
 const inJourney=currentStep()>=0;
 const finished=currentStep()===3&&hour()>=48;
 const label=playing?'Pause':finished?'Replay':!inJourney?'Play':'Resume';
 $('finished').hidden=!finished||!!organ||!!r.stop;
 $('info').hidden=!$('finished').hidden;
 $('play').title=label;$('play').setAttribute('aria-label',label);
 $('play').firstElementChild.innerHTML=svg(playing?'pause':'play');
 $('give').firstElementChild.innerHTML=svg(playing?'pause':'play');
 $('give').lastElementChild.textContent=r.stop?'Trial unavailable':!inJourney?'Give to twin':playing?'Pause simulation':finished?'Give again':'Resume simulation';
 for(const el of [$('play'),$('restart'),$('speed'),$('give'),$('seek'),$('csv'),...elements])el.disabled=!!r.stop;
 text('tracktitle',!inJourney?'Medication journey':drug.name+' · '+(currentStep()+1)+' / 4');
 $('microbox').hidden=step!==2||still;
 text('hint',still?'Fixed views · WebGL 2 unavailable':step>=0?'Gold trail · Compressed time':organ?'Drag to rotate · Scroll to zoom':'Click to inspect · Drag to rotate · Scroll to zoom');
 updateProgress(true);
}
function sync(){
 $('layer').value=layer;$('organ').value=organ;
 $('full').querySelector('span').textContent=organ?(back?.step>=0?'Back to journey':'Back to view'):step>=0?'End trial':fullSize?'Torso':'Full body';
 $('full').firstElementChild.innerHTML=svg(organ||step>=0?'reset':'body');
 $('organ').title=organ?names[organ]:'Select an anatomical structure';
 actions();
 viewer?.set({layer,organ,step,drug:drug.id,fullSize});
 explain();
}
function calculate(){
 c=readCase();r=simulate(drug.id,c);
 focusedFinding=null;
 reviewScenario=currentCase||toScenario(demoRecord());
 const hits=screen(reviewScenario.patient,drug.id);
 const count=hits.filter(x=>x.level!=='info').length;
 text('alertCount',count+' item'+(count===1?'':'s'));
 $('openLab').classList.toggle('attention',hits.some(x=>x.level==='urgent'||x.level==='hold'));
 ui.cues={alerts:organWarnings(hits),stomach:c.giReview??(c.ulcer||c.ibu||c.condition==='bleed'),renal:c.crcl!=null&&c.crcl<80,vitamin:drug.id==='warfarin'&&c.greens,blocked:!!r.stop};
 if(!currentCase)profile(r,c,drug);
 review(drug,r,c);chart(r);changePanel(panel);
 if(c.patient&&!c.patient.conditions.includes('af'))text('indication','AF comparison · indication unconfirmed');
}
function selectDrug(id){
 document.querySelector('.therapy').scrollTop=0;
 drug=data.find(d=>d.id===id);$('drug').value=id;
 text('indication',indication(id));$('indication').title=drug.indication;
 panel='pk';calculate();overview('anatomy');
}
function editCase(){
 playing=false;calculate();
 if(r.stop)overview('anatomy');else sync();
}
function overview(l,full=false){
 step=-1;fraction=0;playing=false;organ='';layer=l;fullSize=full;back=null;sync();
}
function leaveFocus(){
 if(!back)return overview('anatomy');
 if(back.step>=0)return go(back.step,false,back.fraction);
 overview(back.layer,back.fullSize);
}
function inspect(key){
 if(!key)return leaveFocus();
 if(key===organ)return;
 if(!organ)back={step,fraction,layer,fullSize};
 step=-1;fraction=0;playing=false;organ=key;layer='anatomy';fullSize=false;sync();
 if(innerWidth<=745)document.querySelector('.middle').scrollIntoView({block:'start'});
}
function go(n,run=false,f=.39){
 if(r.stop)return;
 const same=n===step&&!organ;
 if(!same)ui.detail='auto';
 step=n;fraction=f;organ='';back=null;layer='anatomy';fullSize=false;playing=run;start=performance.now();
 if(same){actions();viewer?.invalidate();explain()}else sync();
}
function togglePlay(){
 if(r.stop)return;
 if(playing){playing=false;actions();return}
 if(currentStep()<0||hour()>=48){changePanel('pk');return go(0,true,0)}
 if(organ&&back)return go(back.step,true,back.fraction);
 playing=true;start=performance.now();actions();
}
$('drug').onchange=()=>selectDrug($('drug').value);
$('play').onclick=togglePlay;
$('give').onclick=()=>{togglePlay();if(playing&&innerWidth<=745)document.querySelector('.middle').scrollIntoView({block:'start'})};
$('restart').onclick=()=>go(0,true,0);
$('seek').oninput=()=>{const [s,f]=toStage(Number($('seek').value));go(s,false,f)};
$('plot').onclick=e=>{
 const b=$('exposureChart')?.getBoundingClientRect();if(!b?.width)return;
 const [s,f]=toStage(((e.clientX-b.left)/b.width*304-29)*48/258);go(s,false,f);
 if(innerWidth<=745)document.querySelector('.middle').scrollIntoView({block:'start'});
};
elements.forEach((e,i)=>e.onclick=()=>go(i));
$('speed').onclick=()=>{speed=speed===1?1.5:speed===1.5?.5:1;text('speed',speed+'× speed')};
$('layer').onchange=()=>overview($('layer').value);
$('organ').onchange=()=>inspect($('organ').value);
$('full').onclick=()=>{if(organ)return leaveFocus();if(step>=0)return overview('anatomy');overview(layer,!fullSize)};
$('home').onclick=()=>sync();
$('plus').onclick=()=>viewer?.zoom(.8);$('minus').onclick=()=>viewer?.zoom(1.25);
$('toggleLabels').onclick=()=>{
 ui.labels=!ui.labels;$('toggleLabels').setAttribute('aria-pressed',String(ui.labels));viewer?.invalidate();
};
$('expand').onclick=()=>{
 const state=document.body.classList.toggle('large');
 $('expand').setAttribute('aria-pressed',String(state));
 $('expand').title=state?'Exit larger view':'Expand viewer';
 $('expand').setAttribute('aria-label',$('expand').title);
 window.scrollTo({top:0});
};
for(const id of ['kidney','condition','history','ibu','greens','ulcer'])$(id).onchange=editCase;
function demoRecord(){
 const p=blank(),demo=readCase();
 p.age=68;p.weight=74;p.height=174;p.sex='male';p.greens=demo.greens;
 p.conditions=['af'];
 if(demo.condition!=='usual')p.conditions.push(demo.condition);
 if(demo.ulcer)p.conditions.push('ulcer');
 p.labs.crcl=demo.crcl||null;
 p.meds=[{id:'ibuprofen',status:demo.ibu?'current':'past',regimen:'OTC for knee pain'}];
 if(demo.ulcer)p.meds.push({id:'omeprazole',status:'past',reason:'Course completed'});
 p.reconciled=true;
 return p;
}
function discardViews(){
 for(const id of ['report','comparison','organGrid','reviewText','stopExtra'])$(id).replaceChildren();
 $('caseRecord').replaceChildren();
}
let pilotReview,pilotNew,newPatient=true;
function applyCase(patient,compare){
 if(arm){currentCase=toScenario(patient);pilotReview(currentCase,pilotNew);return}
 discardViews();
 const visits=newPatient?[]:(currentCase?.visits??[]);
 currentCase={...toScenario(patient),visits};
 document.querySelector('.profile').scrollTop=0;
 displayPatient(currentCase);
 selectDrug(drug.id);
 if(compare)dialog(true);
 else if(!r.stop)changePanel('review');
 window.scrollTo({top:0});
}
const launchLab=reviewLab((id,item)=>{
  selectDrug(id);focusedFinding=item;
  if(!r.stop)changePanel('organs');
  inspect(item.organ);
 });
function showLab(id=drug.id){
 if(playing)togglePlay();
 launchLab(reviewScenario,id);
}
$('openLab').onclick=()=>showLab();
const openRecord=initEditor(applyCase);
for(const k of ['caseExample','caseBlank'])$(k).addEventListener('click',()=>{newPatient=true});
function editRecord(fresh=false){
 newPatient=fresh||!currentCase;
 if(playing)togglePlay();
 openRecord(fresh?null:currentCase?.patient??demoRecord());
}
$('newRecord').onclick=()=>editRecord(true);
$('editRecord').onclick=()=>editRecord();
$('resumeCase').onclick=()=>currentCase?editRecord():$('resetCase').click();
function bindEditor(){
 for(const b of $('modal').querySelectorAll('[data-edit-record]'))b.onclick=()=>{$('modal').close();editRecord()};
}
$('resetCase').onclick=()=>{
 currentCase=null;discardViews();displayPatient({});
 document.querySelector('.profile').scrollTop=0;
 $('ibu').checked=$('greens').checked=$('ulcer').checked=true;
 $('history').value='slow';$('condition').value='usual';$('kidney').value='40';
 speed=1;text('speed','1× speed');
 if(!ui.labels)$('toggleLabels').click();
 selectDrug(data[0].id);
};
$('csv').onclick=()=>exportData(drug,r,c);
function dialog(compare,method=false){
 if(playing)togglePlay();
 $('report').hidden=true;
 text('modalTitle',compare?'Compare medicines':'Guide & sources');
 $('notes').hidden=compare;$('comparison').hidden=!compare;
 if(compare){
  $('comparison').innerHTML=comparison(data,c,drug.id);
  if(!r.stop){
    const btn=document.createElement('button');btn.className='link afDetails';
    btn.textContent='Compare stroke and bleeding outcomes in AF trials →';
    btn.onclick=()=>{$('modal').close();studyMode.open('af',drug.id)};
    $('comparison').prepend(btn);
  }
  for(const b of $('comparison').querySelectorAll('[data-safety]'))b.onclick=()=>{$('modal').close();showLab(b.dataset.safety)};
  document.querySelectorAll('[data-choice]').forEach(btn=>btn.onclick=()=>{selectDrug(btn.dataset.choice);$('modal').close()});
 }
 bindEditor();$('modal').showModal();$('modal').scrollTop=method?$('methodAnchor').offsetTop-76:0;
}
$('summary').onclick=$('finished').onclick=()=>{
 if(playing)togglePlay();
 text('modalTitle','48-hour trial summary');
 $('notes').hidden=$('comparison').hidden=true;$('report').hidden=false;
 $('report').innerHTML=summary(drug,c,r);
 if(!r.stop){
   $('summaryCsv').onclick=()=>exportData(drug,r,c);
   $('reportCompare').onclick=()=>{$('modal').close();dialog(true)};
   document.querySelectorAll('[data-inspect]').forEach(el=>el.onclick=()=>{
     $('modal').close();go(3,false,.4);changePanel('organs');inspect(el.dataset.inspect);
   });
 }
 bindEditor();$('modal').showModal();$('modal').scrollTop=0;
};
$('close').onclick=()=>$('modal').close();
$('about').onclick=()=>dialog(false);$('method').onclick=()=>dialog(false,true);
$('compare').onclick=$('moreCompare').onclick=()=>dialog(true);
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!$('modal').open&&!$('studyDialog').open&&!$('caseEditor').open&&!$('alertLab').open&&document.body.classList.contains('large'))$('expand').click();
});
window.addEventListener('pagehide',()=>{
 if($('caseEditor').open)$('caseEditor').close();
 if($('alertLab').open)$('alertLab').close();
 if(currentCase){
    if($('modal').open)$('modal').close();
    if(studyMode.active)studyMode.close();
    $('resetCase').click();
 }
});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing)togglePlay()});
function loop(ts){
 if(playing){
    fraction+=Math.max(0,Math.min(1000,ts-start))*speed/7500;start=ts;
    if(fraction>=1){
      if(step<3)go(step+1,true,0);
      else{fraction=1;playing=false;actions();explain()}
    }
    updateProgress();
 }
 viewer.draw(ts,fraction,playing||step<0&&!motion.matches&&!$('modal').open&&!$('alertLab').open&&!$('caseEditor').open);
 requestAnimationFrame(loop);
}
function fallback(){
 const snaps=JSON.parse($('fallback').textContent);
 still=true;
 for(const key of ['body3d','minus','plus','toggleLabels','home'])$(key).hidden=true;
 if(!snaps){text('loading','Open with WebGL 2 enabled to view the anatomy.');return {draw(){},set(){}}}
 $('still').hidden=false;$('loading').hidden=true;
 return {draw(){},set(state){
  const i=state.step;
  const name=i<0?state.organ||(state.fullSize?'full_':'')+state.layer:i===2&&state.drug==='warfarin'?'warfarin':i===3&&state.drug==='apixaban'?'apixaban':'s'+i;
  $('still').src=snaps[name]||snaps[state.layer]||snaps.anatomy;
 }};
}
let previousView;
const studyMode=setupStudies({
 enter(){
   if(document.body.classList.contains('large'))$('expand').click();
   previousView={step,fraction,organ,back,layer,fullSize,cues:ui.cues};
   playing=false;ui.cues={};ui.pk=null;
 },
 focus(key){
   if(key==='anatomy')overview('anatomy');
   else{
      step=-1;fraction=0;playing=false;organ=key;layer='anatomy';fullSize=false;
      back={step:-1,fraction:0,layer:'anatomy',fullSize:false};sync();
   }
 },
 leave(){
   if(document.body.classList.contains('large'))$('expand').click();
   ({step,fraction,organ,back,layer,fullSize}=previousView);
   ui.cues=previousView.cues;sync();
 },
 guide(){dialog(false)}
});
async function boot(){
 if(arm){
   pilotReview=startPilot({
     newCase(){pilotNew=true;openRecord(null)},
     edit(){pilotNew=false;openRecord(currentCase.patient)},
     focus(item){focusedFinding=item;inspect(item.organ)},
     reset(id){selectDrug(id);viewer?.invalidate?.()},
     unavailable:()=>still
   });
   if(arm==='text')return;
 }
 selectDrug(data[0].id);
 try{
   viewer=await makeViewer(ui);$('loading').hidden=true;
 }catch(err){
   console.warn('3D renderer unavailable',err);viewer=fallback();
 }
 if(arm==='3d'){
   $('pilotNew').disabled=false;
   if(still)$('pilotStatus').textContent='Interactive 3D unavailable. Stop and report the deviation to the coordinator.';
 }
 sync();if(!arm&&location.hash==='#studies'&&!studyMode.active)studyMode.open();requestAnimationFrame(loop);
}
boot();
