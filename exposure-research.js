// Research-only PK experiments. There is no link to medication orders, doses or assays.
import {profiles,kidneys,compartments,pastEpisode,scenarioStop} from './pk.js';
import {forecast} from './exposure-net.js';
import {medicines} from './patient.js';
import {esc} from './case-view.js';
import research from './uncertainty.json' with {type:'json'};

const unit=n=>n.toFixed(3);
const percent=n=>(100*n).toFixed(2)+'%';
const signed=n=>(n>0?'+':'')+n+' h';
const own=(o,k)=>Object.hasOwn(o,k);
const validId=id=>typeof id==='string'&&own(profiles,id);
function limitation(c,id){
 if(!validId(id)||!c||!c.assessment?.drugs?.[id])return 'Select a supported fictional comparison.';
 return scenarioStop(c,id);
}

// Mirrors train_exposure.py fit_prior(), without using outcome data.
export function fittedHistory(p,half,prior){
 if(!p||!(p.ka>0)||!(p.ref>0)||!(half>0)||!Array.isArray(prior)||prior.length!==3||
    ![0,1,2].every(i=>Number.isFinite(prior[i])&&prior[i]>=0&&prior[i]<=1))return null;
 let best=Infinity,factor;
 for(let i=0;i<=130;i++){
   const mult=0.7+i*0.005;
   const loss=[4,12,24].reduce((s,h,j)=>s+(compartments(p.ka,p.ref*mult,h).body-prior[j])**2,0);
   if(loss<best){factor=mult;best=loss;}
 }
 return [24,48].map(t=>compartments(p.ka,half*factor,t).body);
}

export function singleBands(c,id,kind,t){
 if(limitation(c,id)||!['slow','usual','fast'].includes(kind)||![24,48].includes(t))return null;
 const p=profiles[id],anchor=c.crcl,half=p.half[kidneys.indexOf(anchor)];
 const prior=pastEpisode(id,kind),j=t===24?0:1;
 const outputs={reference:[24,48].map(h=>compartments(p.ka,half,h).body),
   fitted:fittedHistory(p,half,prior),neural:forecast(p.ka,p.ref,half,prior)};
 const ranges=research.radius[id]?.[anchor];
 if(!ranges||!outputs.fitted||!outputs.neural)return null;
 const result={};
 for(const [k,values] of Object.entries(outputs)){
   const q=ranges[k],estimate=values[j];
   if(!Number.isFinite(q)||!Number.isFinite(estimate))return null;
   result[k]={estimate,lo:Math.max(0,estimate-q),hi:Math.min(1,estimate+q)};
 }
 return result;
}

const methodNames={reference:'No history',fitted:'Fitted PK',neural:'Neural'};
const experiments={stable:'Stable history',noise:'Higher noise',drift:'Unrelated history'};
export function intervalMarkup(c,id,kind,t){
 const bands=singleBands(c,id,kind,t);
 if(!bands)return '';
 const byCell=research.byCell[id][c.crcl],stable=byCell.stable;
 const spans=Object.entries(bands).map(([method,v])=>
   '<tr><th scope="row">'+methodNames[method]+'</th><td>'+percent(v.estimate)+'</td><td>'+percent(v.lo)+' – '+percent(v.hi)+'</td></tr>').join('');
 const tests=Object.entries(experiments).map(([key,title])=>{
    const d=byCell[key];
    return '<tr><th scope="row">'+title+'</th><td>'+unit(d.reference.maePp)+'</td><td>'+unit(d.fitted.maePp)+'</td><td>'+unit(d.neural.maePp)+'</td><td>'+percent(d.neural.jointCoverage)+'</td></tr>';
 }).join('');
 return '<div id="rxBand"><h3>How uncertain is the forecast?</h3>'+
 '<p>Single fictional input at '+t+' h. The bands target 90% coverage across both 24 and 48 hours under the original simulation assumptions.</p>'+
 '<div class="rxScroll"><table><thead><tr><th>Model</th><th>Estimate</th><th>Prediction band</th></tr></thead><tbody>'+spans+'</tbody></table></div>'+
 '<p>The neural bands covered both times in '+stable.neural.covered.toLocaleString('en-US')+' of '+stable.neural.n.toLocaleString('en-US')+' separate synthetic tests at this medicine and kidney preset ('+percent(stable.neural.jointCoverage)+'). This is a group result, never an individual guarantee.</p>'+
 '<details><summary>Compare methods under stress</summary>'+
 '<p>Mean absolute error at 24 and 48 h in percentage points. Smaller errors are better. The last column gives neural coverage of both times together.</p>'+
 '<div class="rxScroll" tabindex="0" role="region" aria-label="Forecast stress test results"><table><thead><tr><th>Test</th><th>No history</th><th>Fitted PK</th><th>Neural</th><th>Coverage</th></tr></thead><tbody>'+tests+'</tbody></table></div>'+
 '<p>Fitted PK estimates one elimination factor from the same three earlier measurements. Separate simulated calibration data set the widths. Noise increases from 1 to 3 percentage points in the second test. In the last test, elimination changes independently between episodes. Both changes weaken transfer from earlier measurements.</p>'+
 '<p>The bands cover single synthetic inputs only. They cannot quantify uncertainty in a repeated sequence, clinical benefit, measured blood levels or injury.</p></details></div>';
}

const start=-72,end=48,maxEvents=8;
const validHour=t=>Number.isFinite(t)&&t>=start&&t<=end;
export function timelineError(events){
 if(!Array.isArray(events)||events.length<1||events.length>maxEvents)return 'Use 1 to 8 fictional inputs.';
 const seen=new Set();
 for(const e of events){
   if(!e||!validHour(e.hour)||!Number.isInteger(2*e.hour))return 'Enter each hour from −72 to +48 in steps of 0.5 h.';
   if(typeof e.included!=='boolean')return 'Mark each input as included or omitted.';
   if(seen.has(e.hour))return 'Use a different hour for each input.';
   seen.add(e.hour);
 }
 return '';
}

// Propagate the gut and central states through the time-zero change in half-life.
// An oral input adds one eventual systemic unit to the pending compartment only.
function oneEvent(ka,before,after,hour,at){
 if(hour>=0||at<0||before===after)return compartments(ka,hour>=0?after:before,at-hour);
 const initial=compartments(ka,before,-hour);
 const fresh=compartments(ka,after,at);
 const gut=initial.gut*fresh.gut;
 const body=initial.body*Math.exp(-Math.LN2*at/after)+initial.gut*fresh.body;
 return {gut,body,removed:Math.max(0,1-gut-body)};
}

export function timeline(c,id,previous,events){
 const stop=limitation(c,id);
 if(stop)return {stop};
 if(!kidneys.includes(previous))return {stop:'Select an earlier kidney reference.'};
 const invalid=timelineError(events);
 if(invalid)return {stop:invalid};
 const p=profiles[id],prior=p.half[kidneys.indexOf(previous)],current=p.half[kidneys.indexOf(c.crcl)];
 const rows=events.map(({hour,included})=>({hour,included})).sort((a,b)=>a.hour-b.hour);
 function sample(at){
   if(!validHour(at))throw RangeError('Outside the illustrated timeline.');
   const state={inputs:0,gut:0,body:0,removed:0,earlier:0,possible:0,rows:[]};
   for(const e of rows){
     if(e.hour>at){
       state.rows.push({...e,status:e.included?'Later':'Omitted',body:0});
       continue;
     }
     const q=oneEvent(p.ka,prior,current,e.hour,at);
     state.possible+=q.body;
     if(e.included){
       state.inputs++;
       state.gut+=q.gut;state.body+=q.body;state.removed+=q.removed;
       if(e.hour<0)state.earlier+=q.body;
     }
     state.rows.push({...e,status:e.included?'Counted':'Omitted',body:e.included?q.body:0});
   }
   return state;
 }
 return {stop:'',sample,prior,current};
}

function graph(model,events,at){
 const step=0.125;
 const sample=Array.from({length:1+(end-start)/step},(_,i)=>model.sample(start+step*i));
 const max=Math.max(1,Math.ceil(2*Math.max(...sample.map(r=>r.possible)))/2);
 const x=h=>(h-start)/(end-start)*600;
 const y=v=>(max-v)/max*140+5;
 const path=k=>sample.map((s,i)=>(i?'L':'M')+(i*step*5).toFixed(3)+' '+y(s[k]).toFixed(3)).join('');
 const lines=events.map(e=>'<line x1="'+x(e.hour)+'" x2="'+x(e.hour)+'" y1="5" y2="145" stroke="'+(e.included?'#487587':'#a17746')+'" stroke-dasharray="3 4"/>').join('');
 const omitted=events.some(e=>!e.included);
 const dots=omitted?'<path d="'+path('possible')+'" fill="none" stroke="#ffc464" stroke-width="2" stroke-dasharray="5 4"/>':'';
 const marks=[-72,-48,-24,0,24,48].map(v=>'<span>'+signed(v)+'</span>').join('');
 return '<div class="rxLegend"><span>In body · units</span>'+
    (omitted?'<span>With omitted inputs restored</span>':'')+'</div>'+
    '<div class="rxPlot" aria-hidden="true"><div class="rxTicks"><span>'+max+'</span><span>'+max/2+'</span><span>0</span></div>'+
    '<svg viewBox="0 0 600 150" preserveAspectRatio="none">'+
    '<rect x="360" y="5" width="240" height="140" fill="#153446"/>'+
    '<path d="M0 5H600M0 75H600M0 145H600" stroke="#2c4e63"/>'+lines+
    '<path d="M360 5V145" stroke="#a7c7de" stroke-dasharray="2 2"/>'+dots+
    '<path d="'+path('body')+'" stroke="#62e0ce" fill="none" stroke-width="2.5" stroke-linejoin="round"/>'+
    '<line id="rxCursor" x1="'+x(at)+'" x2="'+x(at)+'" y1="0" y2="150" stroke="#f6f9ff" stroke-width="1.5"/></svg>'+
    '<div class="rxMarks">'+marks+'</div></div>';
}

const fresh=previous=>({previous,at:6,events:[-32,-11,0].map(hour=>({hour,included:true}))});
const states=new WeakMap();
function nextHour(events){
 const existing=new Set(events.map(e=>e.hour));
 const latest=Math.max(...existing);
 if(latest+8<=end)return latest+8;
 for(let hour=0;hour<=end;hour++)if(!existing.has(hour))return hour;
}

// Timeline state belongs to this particular in-memory scenario and selected medicine.
export function mountExposureResearch(root,c,id){
 const stop=limitation(c,id);
 if(stop){
   root.innerHTML='<div class="review" id="rxUnavailable"><strong>Repeated inputs unavailable</strong><p>'+esc(stop)+'</p></div>';
   return;
 }
 if(!states.has(c))states.set(c,new Map());
 const history=states.get(c);
 if(!history.has(id))history.set(id,fresh(c.crcl));
 let state=history.get(id),model;
 const find=k=>root.querySelector('#'+k);
 const beforeChoices=kidneys.map(k=>'<option value="'+k+'" '+(k===state.previous?'selected':'')+'>'+k+' mL/min</option>').join('');
 root.innerHTML='<div id="rxTimeline"><h3>Repeated oral inputs · '+medicines[id]+'</h3>'+
    '<p>Hour 0 marks the case review. Negative hours precede it. Each marker represents one fictional unit eventually available to the body. The example times are arbitrary. No dose or schedule is recommended.</p>'+
    '<div class="rxStage"><div class="rxControls"><label for="rxPrevious">Earlier kidney preset <select id="rxPrevious">'+beforeChoices+'</select></label>'+
    '<span>From hour 0 <b>'+c.crcl+' mL/min</b></span></div>'+
    '<div id="rxError" role="alert" hidden></div><div id="rxChart"></div>'+
    '<label class="rxSlider" for="rxScrub"><b id="rxAt"></b><input type="range" min="-72" max="48" step="0.5" value="'+state.at+'" id="rxScrub" aria-label="View hour relative to review"></label>'+
    '<div id="rxTotals" aria-live="polite"></div></div>'+
    '<div class="rxControls"><b>Fictional event history</b><button type="button" class="link" id="rxReset">Reset example</button></div>'+
    '<div id="rxEvents"></div><div class="rxControls"><button type="button" class="ghost" id="rxAdd">+ Add input</button><small>−72 to +48 h · Up to 8 inputs</small></div>'+
    '<details><summary>Contributions at the selected hour</summary><div id="rxLedger"></div></details>'+
    '<p>The timeline uses reference pharmacokinetics. Switching the earlier preset changes elimination before hour 0 for apixaban and dabigatran. Warfarin has one fixed reference. An input can leave a remainder after the preset changes.</p>'+
    '<p>Inputs are independent of the medication list, 3D journey, safety checks and report. This exercise starts empty at −72 h. It does not infer adherence, interactions, tissue amounts, clinical effects or uncertainty for repeated exposures.</p></div>';
 function readout(){
   const at=state.at;
   find('rxAt').textContent=signed(at);
   find('rxScrub').setAttribute('aria-valuetext',signed(at)+' relative to review');
   if(model.stop)return;
   const cursor=find('rxCursor'),x=String((at-start)*5);
   cursor.setAttribute('x1',x);cursor.setAttribute('x2',x);
   const row=model.sample(at);
   find('rxTotals').innerHTML='<div class="labLead">'+
      [['Pending',row.gut],['In body',row.body],['Removed',row.removed]].map(([name,val])=>'<div><small>'+name+'</small><h3>'+unit(val)+'</h3></div>').join('')+
      '</div><p>'+row.inputs+' unit'+(row.inputs===1?'':'s')+' counted · '+unit(row.earlier)+' still in the body from earlier than hour 0.'+
      (state.events.some(e=>!e.included)?' Restoring omitted inputs would give '+unit(row.possible)+' in the body.':'')+'</p>';
   find('rxLedger').innerHTML='<table><thead><tr><th>Input time</th><th>Status</th><th>Body units</th></tr></thead><tbody>'+
     row.rows.map(r=>'<tr><th scope="row">'+signed(r.hour)+'</th><td>'+r.status+'</td><td>'+unit(r.body)+'</td></tr>').join('')+'</tbody></table>'+
     '<p>Pending, in body and removed add to '+row.inputs+' before rounding. Later events make no contribution yet.</p>';
 }
 function refresh(){
   model=timeline(c,id,state.previous,state.events);
   find('rxAdd').disabled=!!model.stop||state.events.length>=maxEvents;
   find('rxError').hidden=!model.stop;find('rxError').textContent=model.stop;
   find('rxScrub').disabled=!!model.stop;
   find('rxChart').innerHTML=model.stop?'':graph(model,state.events,state.at);
   if(model.stop){find('rxTotals').replaceChildren();find('rxLedger').replaceChildren();}
   readout();
 }
 function renderEvents(){
   const rows=find('rxEvents');
   rows.innerHTML=state.events.map((e,i)=>'<div class="rxEvent">'+
     '<label for="rxTime'+i+'">Hour<input type="number" id="rxTime'+i+'" min="-72" max="48" step="0.5" required value="'+(Number.isFinite(e.hour)?e.hour:'')+'" aria-label="Input '+(i+1)+' hour"></label>'+
     '<label><input type="checkbox" id="rxInclude'+i+'" '+(e.included?'checked':'')+' aria-label="Include input '+(i+1)+'"> Include</label>'+
     '<button type="button" class="link" id="rxRemove'+i+'" aria-label="Remove input '+(i+1)+'" '+(state.events.length===1?'disabled':'')+'>Remove</button></div>').join('');
   state.events.forEach((e,i)=>{
     find('rxTime'+i).oninput=ev=>{e.hour=ev.target.valueAsNumber;refresh();};
     find('rxInclude'+i).onchange=ev=>{e.included=ev.target.checked;refresh();};
     find('rxRemove'+i).onclick=()=>{
       if(state.events.length>1){
         state.events.splice(i,1);renderEvents();
         find('rxTime'+Math.min(i,state.events.length-1)).focus();
       }
     };
   });
   refresh();
 }
 find('rxAdd').onclick=()=>{
    if(model.stop||state.events.length>=maxEvents)return;
    state.events.push({hour:nextHour(state.events),included:true});renderEvents();
    find('rxTime'+(state.events.length-1)).focus();
 };
 find('rxReset').onclick=()=>{
    state=fresh(c.crcl);history.set(id,state);
    find('rxPrevious').value=String(state.previous);find('rxScrub').value=String(state.at);
    renderEvents();
 };
 find('rxPrevious').onchange=ev=>{state.previous=Number(ev.target.value);refresh();};
 find('rxScrub').oninput=ev=>{state.at=ev.target.valueAsNumber;readout();};
 renderEvents();
}
