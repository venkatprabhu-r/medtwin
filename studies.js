import {gusto,heartExample,vital,kidneyExample,trial,assignments,estimate,afTrials,afNames} from './clinical/engine.js';
import comparison from './clinical/comparison.json' with {type:'json'};
import reports from './clinical/faers.json' with {type:'json'};
import {studyInsight} from './review-lab.js';
const $=id=>document.getElementById(id);
const fmt=n=>n.toLocaleString('en-US');
const pc=n=>(n*100).toFixed(2)+'%';
const f3=n=>n.toFixed(3);
const signed=n=>(n>0?'+':'')+n.toFixed(1).replace('-','−');
const label=(t,s)=>'<div class="metric"><small>'+t+'</small><strong>'+s+'</strong></div>';
const link=(t,url)=>'<a target="_blank" rel="noopener noreferrer" href="'+url+'">'+t+' ↗</a>';
const note=t=>'<p class="clinicalNote">'+t+'</p>';
const row=(k,name,arr,i)=>'<label class="field"><small>'+name+'</small><select id="'+k+'">'+arr.map((s,j)=>'<option value="'+j+'" '+(j===i?'selected':'')+'>'+s+'</option>').join('')+'</select></label>';
const card=(name,value,description)=>'<div class="studyCard"><small>'+name+'</small><strong>'+value+'</strong><p>'+description+'</p></div>';
const table=(heads,data)=>'<div class="studyScroll"><table class="evidenceTable"><thead><tr>'+heads.map(s=>'<th>'+s+'</th>').join('')+'</tr></thead><tbody>'+data.map(r=>'<tr>'+r.map(s=>'<td>'+s+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
function bars(list,max=null){
 const largest=max||Math.max(...list.map(r=>r[1]),.00001);
 return '<div class="studyBars">'+list.map(([name,value,shown,caption],i)=>'<div class="barValue"><span>'+name+'</span><b>'+shown+'</b></div><div class="barLane"><b style="width:'+Math.min(100,value/largest*100)+'%"></b></div>'+(caption?'<small>'+caption+'</small>':'')).join('')+'</div>';
}
const tissue={brain:'Brain',blood:'Circulation',lung_r:'Lungs',kidney_l:'Kidneys',liver:'Liver',stomach:'Digestive tract',heart:'Heart',anatomy:'Whole body'};
const endpointNames={brain:'Cerebral bleeding',other:'Major extracranial bleed',stroke:'Ischaemic or unknown stroke',lung:'Pulmonary embolism',death:'Death at 14 days',dependency:'Death or dependency'};
const studies=[
 ['ist','Acute stroke','Randomised trial'],
 ['vital','Kidney function','Surgical cohort'],
 ['heart','Heart attack','Trial prognosis'],
 ['af','AF medicines','Trial comparisons'],
 ['compare','Who benefits?','Stroke subgroups'],
 ['reports','FDA reports','Safety signals']
];
function cohort(name,design,detail){return '<div class="cohort"><small>'+name+'</small><h3>'+design+'</h3><p>'+detail+'</p></div>'}
const panelHead=(k,title)=>'<small class="studyKicker">'+k+'</small><h2>'+title+'</h2>';
const toRows=metrics=>Object.entries(metrics).map(([k,m])=>[{full:'History + assignment',prevalence:'Event rate only',assignment:'Assignment only',historyOnly:'History only'}[k],f3(m.auc),m.ap.toFixed(4),m.brier.toFixed(6),f3(m.oe)]);
function showTrial(s){
 const ids=Object.keys(endpointNames),id=ids[s.outcome],v=trial.outcomes[id],case0=trial.cases[s.example];
 const harm=s.contrast===1;
 const treatment=harm?'Heparin':'Aspirin';
 const exp=harm?v.heparin:v.aspirin;
 const a=exp.assigned,b=exp.other,om=estimate(id,s.example,s.arm);
 const lower=exp.ci[0]*1000,upper=exp.ci[1]*1000;
 const rates=bars([[treatment+' assigned',a.p,pc(a.p),fmt(a.events)+' of '+fmt(a.n)],['Avoid '+treatment.toLowerCase(),b.p,pc(b.p),fmt(b.events)+' of '+fmt(b.n)]]);
 const d=exp.delta*1000,interval='95% CI '+signed(lower)+' to '+signed(upper);
 const intro='Randomised assignment averaged over the other study drug. Heparin regimens are pooled.';
 const control=cohort('IST · v2','19,435 trial participants','Suspected acute ischaemic stroke · historical care')+
 row('outcome','Clinical endpoint',Object.values(endpointNames),s.outcome)+
 row('contrast','Trial comparison',['Aspirin vs avoid aspirin','Heparin vs avoid heparin'],s.contrast)+
 (v.hit?row('example','Fictional trial profile',trial.cases.map(d=>d.name),s.example)+
 row('arm','Assigned trial group',assignments,s.arm)+'<p class="caseDescription">'+case0.description+'</p>':note('Only randomised group results are shown for this endpoint. The model did not clearly improve on the assignment-only comparison.'));
 const span=endpointNames[id];
 const outcome=panelHead(v.time+' · '+fmt(v.all.n)+' assessed',span)+
  (v.hit?card('Research estimate · Example only',pc(om),assignments[s.arm]+'. Fitted to historical trial data. Clinical decisions require separate evidence.'):
           card('Observed in the trial',pc(v.all.p),fmt(v.all.events)+' recorded events. The individual estimate is withheld.'))+
  '<h3>Trial-wide comparison</h3>'+rates+
  '<div class="delta"><b>'+signed(d)+' per 1,000</b><span>'+interval+'</span></div>'+
  '<p class="studyFine">'+intro+' '+(lower<=0&&upper>=0?'The interval includes no difference.':'')+'</p>'+
  note(id==='brain'?'Bleeding was rare. A high ranking statistic can still yield many false alarms.':id==='stroke'?'This endpoint includes recurrent ischaemic strokes and those with unknown type.':id==='other'?'The trial did not assign every extracranial bleed to a specific organ.':'These results cannot identify a preferred drug for an individual.');
 const footer=label('Held-out AUROC',f3(v.metrics.full.auc))+label('Average precision',v.metrics.full.ap.toFixed(4))+label('Recorded events',fmt(v.all.events));
 const details='<h3>What the estimates mean</h3><p>Separate regularised logistic regressions use fifteen baseline features and two randomised allocation indicators. The case is a fixed fictional input. Each result uses the fitted model for a single endpoint. A change in model output does not establish an individual treatment effect. These stroke assignments have no role in selecting an AF anticoagulant.</p>'+
 '<p>The two observed groups are compared separately from the example. Each bar uses the randomised allocation and all eligible records for the selected endpoint. The absolute difference is assigned minus avoid per 1,000 participants with an unadjusted Newcombe 95% interval. These group comparisons do not rank treatments. Outcomes can overlap.</p>'+
 '<h3>Trade-offs across endpoints</h3><p>Additional or fewer recorded events per 1,000 participants for '+treatment.toLowerCase()+' assignment compared with avoidance. The figures describe the historical trial. The rows overlap and must not be added.</p>'+
 table(['Outcome','Assigned','Avoided','Change / 1,000','95% CI'],ids.map(k=>{const q=trial.outcomes[k][harm?'heparin':'aspirin'];return [endpointNames[k],pc(q.assigned.p),pc(q.other.p),signed(q.delta*1000),q.ci.map(x=>signed(x*1000)).join(' to ')]}))+
 '<h3>Checks on hospitals left out of training</h3><p>Five folds separate all 466 hospital codes. The final example model was refit on all eligible records after evaluating held-out predictions. AUROC measures ranking, average precision (AP) depends on event frequency, lower Brier is better, and O/E compares observed to predicted event counts.</p>'+
 table(['Predictors','AUROC','AP','Brier','O/E'],toRows(v.metrics))+
 '<p>Estimated Brier improvement over assignment alone, central 95% interval from 2,000 resamples of hospital codes, '+v.gainCI.map(x=>x.toFixed(6)).join(' to ')+'. A case estimate is shown only when this interval is above zero. The interval uses fixed held-out predictions and omits refitting uncertainty.</p>'+
 '<h3>Calibration by predicted risk</h3>'+table(['Quintile','Records','Mean estimate','Observed'],v.calibration.map((g,i)=>[i+1,fmt(g.n),pc(g.predicted),pc(g.observed)]))+
 '<h3>All endpoints</h3>'+table(['Endpoint','Events / assessed','AUROC','Case view'],ids.map(k=>{const q=trial.outcomes[k];return [endpointNames[k],fmt(q.all.events)+' / '+fmt(q.all.n),f3(q.metrics.full.auc),q.hit?'Illustrative':'Withheld']}))+
 '<p>Outcomes are trial indicators recorded by 14 days or early discharge, except six-month death or dependence. The recurrent endpoint combines ischaemic and unknown-type strokes. The main trial report describes 467 hospitals. The released table contains 466 distinct hospital codes. No clinical validation is implied.</p>'+
 '<p>Contains information from Sandercock, Niewada &amp; Czlonkowska, International Stroke Trial database (version 2), University of Edinburgh, made available under the '+link('ODC Attribution License','https://opendatacommons.org/licenses/by/1-0/')+'. '+link('Data and dictionary',trial.source)+' · '+link('Primary trial','https://pubmed.ncbi.nlm.nih.gov/9174558/')+'</p>';
 return {control,outcome,footer,details,organ:v.organ,subtitle:'International Stroke Trial · '+v.time+' endpoint',caption:'Historical stroke trial. The 3D anatomy illustrates outcome context and does not identify a lesion.'};
}
function showVital(s){
 const v=vital,flow=v.flow,p=v.performance,m=p.treatment,delta=v.differences.treatmentMinusDuration;
 const models=['baseline','duration','treatment'],names=['Preoperative data','Add anesthesia duration','Add medication records'];
 const k=models[s.model],i=s.surgery,a=v.examples[i],score=kidneyExample(i,k);
 const control=cohort('VitalDB · Surgery',fmt(flow.eligible)+' eligible operations','Seoul National University Hospital · single-centre study')+
 row('surgery','Fictional surgery',v.examples.map(e=>e.label+' · Age '+e.age),i)+row('model','Predictors',names,s.model)+
 '<p class="caseDescription">'+a.age+' years · '+(a.male?'Man':'Woman')+' · ASA '+a.asa+' · '+(a.emergency?'Emergency':'Elective')+'. '+(a.diabetes?'Diabetes and hypertension. ':'No diabetes or hypertension. ')+'Baseline creatinine '+a.creatinine+' mg/dL, measured '+a.hoursFromBaseline+' h before anesthesia.</p>'+
 '<p class="caseDescription">'+a.anesthesiaHours+' h of anesthesia. Recorded medications include '+a.drugs.map(x=>x.replaceAll('_',' ')).join(', ')+'.</p>';
 const outcome=panelHead('6–48 h after anesthesia','Creatinine rise')+
 card('Exploratory model · Fictional case',pc(score),names[s.model]+'. This outcome is a laboratory change. It does not diagnose acute kidney injury.')+
 '<h3>Validation across five folds</h3>'+
 bars(models.map((id,j)=>[names[j],p[id].auroc,f3(p[id].auroc)]),1)+
 '<p class="studyFine">AUROC measures how well the model ranks cases. An AUROC of 0.5 corresponds to chance.</p>'+
 note('Adding medication records changed AUROC by '+f3(delta.auroc)+' (95% CI '+delta.auroc95.map(f3).join(' to ')+'). The improvement is uncertain. Drug associations cannot identify a safer anesthetic.');
 const footer=label('Observed rises',flow.events+' / '+fmt(flow.eligible))+label('Held-out AUROC',f3(p[k].auroc))+label('Brier score',p[k].brier.toFixed(5));
 const details='<h3>VitalDB · Recorded postoperative creatinine change</h3><p>'+v.population+' Prediction at anesthesia end. A follow-up sample 6 to 48 hours after anesthesia must meet the specified rise criterion. '+v.definition+' Serum creatinine can change for many reasons. No medication is identified as the cause.</p>'+
 '<p>From '+fmt(flow.source_cases)+' operations and '+fmt(flow.lab_rows)+' lab records, '+fmt(flow.baseline_under_4)+' cases met the preoperative requirements. '+fmt(flow.missing_followup)+' lacked eligible postoperative labs. Among the '+fmt(flow.eligible)+' measured cases there were '+flow.events+' rises. People with repeat operations were excluded. Selective testing can bias these estimates.</p>'+
 '<h3>What the model learns</h3><p>Ridge logistic models use age, recorded sex, baseline health, preoperative creatinine and sampling time, then anesthesia duration and five medication indicators. The examples show which features are included. A change of model does not simulate giving or withholding a drug.</p>'+
 table(['Model','AUROC','95% interval','Brier','Mean prediction'],models.map((id,j)=>[names[j],f3(p[id].auroc),p[id].auroc95.map(f3).join('–'),p[id].brier.toFixed(6),pc(p[id].predicted)]))+
 '<p>Five folds with no patient overlap. Intervals use '+fmt(v.validation.bootstrap)+' bootstrap replicates. For the model with medications the out-of-fold calibration slope is '+f3(m.calibrationSlope)+'. Only '+fmt(flow.events)+' events occurred. Independent validation is needed.</p>'+
 table(['Recorded medication','Exposed operations'],Object.entries(v.exposures).map(([d,n])=>[d.replaceAll('_',' '),fmt(n)]))+
 '<p>VitalDB, Seoul National University Hospital, Lee et al. (2022). Filtered and modelled. '+link('Data','https://api.vitaldb.net/')+' · '+link('Study','https://doi.org/10.1038/s41597-022-01411-5')+' · '+link('CC BY 4.0','https://creativecommons.org/licenses/by/4.0/')+'</p>';
 return {control,outcome,details,organ:'kidney_l',subtitle:'Surgical cohort · Kidney function',footer,caption:'A kidney is shown for orientation. The model uses systemic laboratory data and cannot localize damage to one kidney.'};
}
function showComparison(s){
 const data=comparison;
 const name=['Aspirin','Heparin'][s.intervention];
 const result=data[name.toLowerCase()],g=[result.larger,result.smaller],zero=result.ci[0]<=0&&result.ci[1]>=0;
 const ci=z=>z.map(signed).join(' to ');
 const control=cohort('IST · Treatment comparison','Who benefited more?','Do baseline features identify groups with different responses to a randomised assignment?')+
 row('intervention','Study assignment',['Aspirin vs avoid aspirin','Heparin vs avoid heparin'],s.intervention)+
 '<p class="caseDescription">The model predicted a larger or smaller reduction in death or dependency by six months. The two groups were then compared in hospitals held out of training.</p>'+
 note('Positive values mean fewer events with assignment. Negative values mean more events. The two groups are defined by predictions made before checking their outcomes.');
 const outcome=panelHead('6-month outcome · '+name,'Difference in benefit')+
 card('Larger minus smaller group',signed(result.difference)+' / 1,000','95% interval '+ci(result.ci)+' per 1,000. '+
 (zero?'This includes zero. The study could not establish a difference in benefit.':result.difference>0?'The direction agrees with the model in this sample. Independent confirmation is needed.':'The direction is opposite to the model ranking.'))+
 '<h3>Observed benefit per 1,000</h3>'+
 g.map((v,i)=>'<div class="benefitRow"><b>'+(i===0?'Larger':'Smaller')+' predicted benefit</b><strong>'+signed(v.benefit)+'</strong><span>95% interval '+ci(v.ci)+'</span><span>'+pc(v.assigned.p)+' assigned · '+pc(v.avoid.p)+' avoided</span></div>').join('')+
 note('A model can predict poor outcomes well and still fail to find the better treatment. This test provides no individual drug recommendation.');
 const footer=label('Training records',fmt(data.train.n))+label('Test records',fmt(data.test.n))+label('Test sites',fmt(data.test.sites));
 const details='<h3>Can the model identify groups with more benefit?</h3><p>For each drug, a separate regularised model relates death or dependence by six months to 15 baseline features, randomised assignment and their interactions. The other factorial assignment is averaged over. Only observed six-month outcomes are included. '+fmt(data.missing)+' participants lacked this endpoint.</p>'+
 '<p>For each held-out record, the fitted model estimates the probability with avoidance minus that with assignment. The split uses the median predicted benefit in the training sample ('+signed(result.threshold)+' per 1,000). A larger estimate can still be negative. The observed benefit is the difference between the two event frequencies within that group, multiplied by 1,000. The groups need not be the same for both medicines.</p>'+
 table(['Predicted benefit','Participants','Events assigned','Events avoided','Mean predicted / 1,000','Observed / 1,000','95% interval'],g.map((v,i)=>[i===0?'Larger':'Smaller',fmt(v.n),fmt(v.assigned.events)+' / '+fmt(v.assigned.n),fmt(v.avoid.events)+' / '+fmt(v.avoid.n),signed(v.predicted),signed(v.benefit),ci(v.ci)]))+
 '<p>The main comparison subtracts the observed benefit in the smaller-prediction group from the larger one. Intervals use '+fmt(data.bootstrap)+' bootstrap samples of test hospitals with predictions held fixed. Uncertainty from model refitting and multiple comparisons is omitted. Historical care and missing follow-up limit transfer to other populations.</p>'+
 '<p>Contains information from Sandercock, Niewada &amp; Czlonkowska, International Stroke Trial database (version 2), University of Edinburgh, made available under the '+link('ODC Attribution License','https://opendatacommons.org/licenses/by/1-0/')+'. '+link('Dataset',trial.source)+' · '+link('Trial report','https://pubmed.ncbi.nlm.nih.gov/9174558/')+'</p>';
 return {control,outcome,details,footer,organ:'brain',subtitle:'Acute stroke · Treatment comparison',caption:'The brain represents the stroke setting. The endpoint includes survival and ability to live independently.'};
}
function showReports(s){
 const f=reports.flow,v=reports.outcomes[s.term],organ={gi:'stomach',intracranial:'brain',aki:'kidney_l'}[v.id];
 const control=cohort('openFDA · 2024–2025',fmt(f.eligible)+' eligible reports','Reports identified apixaban, dabigatran or warfarin as a suspect medicine.')+
 row('term','Reported reaction',reports.outcomes.map(r=>r.label),s.term)+
 '<p class="caseDescription">The classifier uses age, sex, the suspected anticoagulant, recorded indication and other listed medicines to identify which submitted reports mention this reaction.</p>'+
 note('There is no count of everyone who took a medicine. These reports cannot give a patient’s risk, prove the medicine caused an event or show which drug is safer.');
 const valid=v.status==='evaluated';
 const outcome=panelHead('2025 · Report classification',v.label)+
 (valid?card('Test AUROC · Reaction mentioned',f3(v.auc),'95% interval '+v.aucCI.map(f3).join(' to ')+'. '+fmt(v.testPos)+' of '+fmt(v.testN)+' test reports mentioned a selected term.')+
 '<h3>Ranking submitted reports</h3>'+bars([['Constant score',v.baseAuc,f3(v.baseAuc)],['Suspect drug only',v.drugAuc,f3(v.drugAuc)],['Full model',v.auc,f3(v.auc)]],1)+
 '<p class="studyFine">Average precision '+v.ap.toFixed(4)+' against a reference of '+v.baseAp.toFixed(4)+'. Lower Brier is better. Model '+v.brier.toFixed(5)+' vs constant '+v.baseBrier.toFixed(5)+'.</p>':
 note('Too few mentions for model performance to be displayed.'))+
 note('A report may list several reactions. Labels can overlap. No individual forecast is available.');
 const footer=label('2024 training',fmt(f.train))+label('2025 test',fmt(f.test))+label('Test mentions',fmt(v.testPos));
 const details='<h3>Safety report classification</h3><p>Of '+fmt(f.raw)+' matching reports, '+fmt(f.unique)+' distinct report IDs remained after version checks. We excluded '+fmt(f.laterYearUpdate)+' with later-year updates, '+fmt(f.noSuspectedTarget)+' with no suspected target drug and '+fmt(f.multipleSuspectedTargets)+' with multiple suspected target drugs. Additional date or reaction checks are documented in the analysis. A report is not necessarily a unique person.</p>'+
 '<p>Three ridge logistic models train on 2024 and test on 2025. Drug lists and indications are recorded at reporting and may reflect events that have already happened. They are unavailable as reliable pretreatment predictors. The labels use selected terms and may miss related reactions.</p>'+
 table(['Reaction group','2024 mentions','2025 mentions','AUROC','AP','Brier'],reports.outcomes.map(r=>[r.label,fmt(r.trainPos),fmt(r.testPos),...(r.status==='evaluated'?[f3(r.auc),r.ap.toFixed(4),r.brier.toFixed(5)]:['—','—','—'])]))+
 (valid?'<p>Model Brier minus constant Brier was '+v.deltaBrier.toFixed(5)+' with a 95% bootstrap interval of '+v.deltaBrierCI.map(a=>a.toFixed(5)).join(' to ')+'. The constant is the 2024 fraction with a mention. Intervals hold predictions fixed and resample test reports.</p>':'')+
 '<h3>Included terms for '+v.label.toLowerCase()+'</h3><p>'+v.terms.map(t=>t.toLowerCase()).join(', ')+'.</p>'+
 '<p>Voluntary reporting, duplicates, incomplete product mapping, missing covariates and follow-up selection can distort these patterns. The drug event service is updated over time. '+link('openFDA drug events',reports.source)+' · '+link('FDA interpretation guide',reports.limits)+'</p>';
 return {control,outcome,details,footer,organ,subtitle:'FDA safety reports · Temporal test',caption:'The anatomy illustrates the reaction category. These labels come from report text and do not establish organ injury.'};
}
function showHeart(s){
 const {metrics,arms,cases}=gusto,m=metrics.model,patient=cases[s.heartCase],arm=arms[s.heartArm];
 const control=cohort('GUSTO-I · 1993',fmt(gusto.n)+' trial records','Acute myocardial infarction (MI) · Historical thrombolysis study')+
 row('heartCase','Fictional trial profile',cases.map(c=>c.label),s.heartCase)+row('heartArm','Assigned trial group',arms.map(a=>a.label),s.heartArm)+
 '<p class="caseDescription">'+patient.description+'</p>'+note('This model estimates survival outcomes after a heart attack. It cannot identify heart toxicity or choose a treatment.');
 const outcome=panelHead('GUSTO-I · 30 days','All-cause mortality')+
 card('Research estimate · Example only',pc(heartExample(s.heartCase,s.heartArm)),arm.label+' group. The model mainly learns baseline prognosis.')+
 '<h3>Observed across the trial extract</h3>'+
 bars(arms.map(a=>[a.label,a.rate,pc(a.rate),fmt(a.events)+' of '+fmt(a.n)+' · 95% CI '+pc(a.low)+'–'+pc(a.high)]))+
 note('AUROC was '+metrics.clinical.auc.toFixed(4)+' using baseline features and '+m.auc.toFixed(4)+' including treatment assignment. Similar ranking does not rule out a treatment effect.');
 const footer=label('Held-out AUROC',f3(m.auc))+label('Test records',fmt(gusto.testN))+label('Test deaths',fmt(gusto.testEvents));
 const details='<h3>30-day mortality after acute myocardial infarction</h3><p>The public GUSTO-I extract has '+fmt(gusto.n)+' records and '+fmt(gusto.events)+' deaths. The original study enrolled more people. The extract pools the two streptokinase groups. tPA means tissue plasminogen activator. The chart shows unadjusted arm frequencies with Wilson 95% intervals.</p>'+
 '<p>Regularised logistic regression used age, sex, pulse and systolic pressure with bends at 80 bpm and 120 mmHg, diabetes, hypertension, previous infarction, infarct location, Killip class and randomised arm. The split was stratified by arm and outcome. Only '+fmt(gusto.trainN)+' training records contributed to model fitting. The other '+fmt(gusto.testN)+' were used for testing.</p>'+
 table(['Predictors','AUROC','Brier','Mean estimate','Observed'],Object.entries(metrics).map(([k,v])=>[{prevalence:'Frequency',arm:'Assignment',clinical:'Baseline',model:'Baseline + assignment'}[k],v.auc.toFixed(4),v.brier.toFixed(6),pc(v.predicted),pc(v.observed)]))+
 '<p>This is an internal random split of a historical, preprocessed dataset. The input profiles are invented. The model has no individual treatment interaction terms. It is unsuitable for decisions about current cardiac care, anticoagulant selection or organ injury.</p><p>'+link('Trial report',gusto.paper)+' · '+link('Extract documentation','https://libuplift.readthedocs.io/en/latest/_modules/libuplift/datasets/Gusto.html')+'</p>';
 return {control,outcome,details,footer,organ:'heart',subtitle:'GUSTO-I · Heart attack prognosis',caption:'The heart illustrates the presenting condition. The endpoint includes deaths from any cause.'};
}
function showAF(s){
 const v=afTrials[s.aftrial],i=s.aftype,[p,q,h,lo,hi]=v.data[i];
 const efficacy=i===3,organ=['blood','brain','stomach','brain'][i];
 const rate=n=>n.toFixed(2);
 const control=cohort('Nonvalvular AF','Benefits and harms','The same three medicines as the simulator. Two separate trials used warfarin as a comparator.')+
 row('aftrial','Study',['ARISTOTLE · Apixaban','RE-LY · Dabigatran'],s.aftrial)+row('aftype','Clinical outcome',afNames,s.aftype)+
 '<p class="caseDescription">Keep comparisons within each trial. Participants, follow-up and definitions differ.</p>'+note('No patient-level data from these trials were used for training. The figures are published population rates.');
 const outcome=panelHead(v.name+(efficacy?' · Intention to treat':' · Safety population'),afNames[i])+card('Hazard ratio vs warfarin',rate(h),'95% CI '+rate(lo)+' to '+rate(hi)+'. '+(lo<=1&&hi>=1?'Includes 1, so this comparison is uncertain.':'This interval excludes 1.'))+
 '<h3>Events per 100 patient-years</h3>'+bars([[v.label,p,rate(p)],[ 'Warfarin',q,rate(q)]])+'<p class="studyFine">'+(efficacy?'Randomised groups '+v.itt:'Safety group sizes '+v.n)+'. '+(s.aftrial===1?'The 150 mg group is a trial identifier only.':'')+'</p>'+
 note((efficacy?'Compare this outcome with major and site-specific bleeding.':'Also check stroke or systemic embolism in the outcome list.')+' These trial results cannot select a medicine for an individual.');
 const details='<h3>Published comparator data</h3><p>The US product labels report bleeding in Table 2. Stroke or systemic embolism comes from apixaban Table 13 and dabigatran Table 9. The latter outcome uses randomised populations. Safety denominators differ. Do not combine these endpoints into a score. GI means gastrointestinal. The two warfarin groups are different. Do not divide rates across studies to compare apixaban with dabigatran.</p>'+
 afTrials.map(a=>'<h3>'+a.name+'</h3>'+table(['Events per 100 patient-years',a.label,'Warfarin','HR (95% CI)'],a.data.map(([p,q,h,l,u],j)=>[afNames[j],rate(p),rate(q),rate(h)+' ('+rate(l)+'–'+rate(u)+')']))+'<p>'+link('Source label',a.url)+'</p>').join('')+
 '<p>ARISTOTLE and RE-LY individual-participant data are not present in this app. Access to the pooled COMBINE-AF trials is restricted. '+link('COMBINE-AF data availability','https://www.jacc.org/doi/10.1016/j.jacc.2025.05.060')+'</p>';
 return {control,outcome,details,organ,footer:label('Study',v.name)+label('Drug rate',rate(p))+label('Warfarin rate',rate(q)),subtitle:'AF trials · Published comparator',caption:'Trial rates per 100 patient-years. The highlighted anatomy provides context only.'};
}

// Only a drug name may open the corresponding published trial. No personal or PK fields cross modes.
export function setupStudies({focus,enter,leave,guide}){
 let key='ist',current,active=false;
 const options=Object.fromEntries(studies.map(([id])=>[id,{intervention:0,term:0,heartCase:1,heartArm:0,outcome:0,contrast:1,example:1,arm:2,surgery:1,model:2,aftrial:0,aftype:2}]));
 const renderers={reports:showReports,compare:showComparison,heart:showHeart,ist:showTrial,af:showAF,vital:showVital};
 const nav=$('studyNav');
 nav.innerHTML=studies.map(([id,name,caption])=>'<button data-study="'+id+'"><b>'+name+'</b><span>'+caption+'</span></button>').join('');
 function render(refocus=true,selected=''){
   const s=options[key];
   current=renderers[key](s);
   for(const btn of nav.children)btn.setAttribute('aria-pressed',String(btn.dataset.study===key));
   $('studyControls').innerHTML=current.control;
   const explanation=studyInsight(key,s);
   $('studyResults').innerHTML=current.outcome;
   const resultCard=$('studyResults').querySelector('.studyCard');
   if(resultCard&&explanation)resultCard.insertAdjacentHTML('afterend',explanation);
   $('studyStats').innerHTML=current.footer;
   $('studySubtitle').textContent=current.subtitle;
   $('studyCaption').textContent=current.caption;
   $('studyFocus').textContent='View '+(current.focusTitle||tissue[current.organ]).toLowerCase();
   $('studyDetails').innerHTML=current.details;
   for(const el of document.querySelectorAll('#studyControls select,#studyResults select')){
     el.onchange=()=>{s[el.id]=Number(el.value);const previous=current.organ;render(false,el.id);if(previous!==current.organ)focus(current.organ)};
   }
   if(selected)$(selected)?.focus({preventScroll:true});
   if(refocus)focus(current.organ);
 }
 function open(id,medicine){
   if(id==='af'&&medicine){
      const studyIndex=afTrials.findIndex(t=>t.id===medicine);
      if(studyIndex>=0)options.af.aftrial=studyIndex;
   }
   if(!active){
     enter();
     active=true;document.body.classList.add('research');
     $('researchTitle').textContent='Simulation';
     $('about').title='Study methods and sources';
     $('about').setAttribute('aria-label',$('about').title);
     $('about').querySelector('span').textContent='Methods';
   }
   if(id)key=id;
   render();window.scrollTo({top:0});
 }
 function close(){
   if(!active)return;
   active=false;document.body.classList.remove('research');
   $('researchTitle').textContent='Clinical studies';
   $('about').title='Guide and sources';$('about').setAttribute('aria-label',$('about').title);
   $('about').querySelector('span').textContent='Guide & sources';
   leave();window.scrollTo({top:0});
 }
 function method(){
    if(!active)return guide();
    $('studyDialog').showModal();$('studyDialog').scrollTop=0;
 }
 for(const b of nav.children)b.onclick=()=>{key=b.dataset.study;render()};
 $('research').onclick=()=>active?close():open();
 $('studyClose').onclick=()=>$('studyDialog').close();
 $('studyFocus').onclick=()=>{focus(current.organ);if(innerWidth<746)document.querySelector('.middle').scrollIntoView({block:'start'})};
 $('methodStudy').onclick=method;
 $('about').onclick=method;
 return {open,close,get active(){return active}};
}
