// Offline browser regression using Node 24 and Playwright Chromium.
// The released HTML must be rebuilt after source changes.
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {resolve}=require('node:path'),{pathToFileURL}=require('node:url');
const fs=require('node:fs');
const root=resolve(__dirname,'..');
const moduleAt=f=>import(pathToFileURL(resolve(root,f)));

function enterCase({p,medicine}){
  const el=k=>document.getElementById(k);
  const click=k=>el(k).click();
  const set=(k,v)=>{
    const x=el(k);
    if(!x||x.disabled)throw Error('Unavailable control '+k);
    if(x.type==='checkbox')x.checked=!!v;else x.value=v??'';
    if(x.tagName==='SELECT'&&x.value!==(v??''))throw Error('Missing option '+k+' '+v);
    x.dispatchEvent(new Event('input',{bubbles:true}));
  };
  click('newRecord'); click('caseBlank');
  for(const k of ['age','sex','weight','height'])set(k,p[k]);
  for(const k of p.conditions)set('conditionFlag-'+k,true);
  if(p.labFlags?.scr==='unstable')set('conditionFlag-unstable',true);
  for(const k of p.allergies)set('allergyFlag-'+k,true);
  if(p.allergies.includes('other'))set('otherAllergy',p.otherAllergy);
  if(p.conditions.includes('other'))set('otherCondition',p.otherCondition);
  document.querySelector('[data-page="1"]').click();
  for(const [i,m] of p.meds.entries()){
    click('addDrug');
    for(const k of ['id','status','regimen','end','reason'])set('rx'+i+'-'+k,m[k]);
    if(m.id==='other')set('rx'+i+'-name',m.name);
  }
  set('caseDiet-greens',p.greens);
  document.querySelector('[data-page="2"]').click();
  set('kidneySource',p.labs.crcl!=null?'crcl':'scr');
  for(const [k,v] of Object.entries(p.labs))if(!el(k).disabled)set(k,v);
  // Copy explicit interpretations from the case. Never invent numeric limits.
  const flags=p.suppliedFlags??p.labFlags??{};
  if(Object.keys(flags).length||p.limits)document.querySelector('details.limits summary').click();
  for(const [k,v] of Object.entries(flags))if(k!=='scr')set('flag-'+k,v);
  for(const [k,v] of Object.entries(p.limits||{}))set('limit-'+k,v);
  set('caseCheck-reviewed',p.reconciled);
  click('caseCompare');
  if(el('caseEditor').open){
    const invalid=Array.from(document.querySelectorAll('#recordForm input:invalid, #recordForm select:invalid')).map(x=>x.id);
    throw Error('Rejected inputs '+invalid.join(', '));
  }
  document.querySelector('[data-safety="'+medicine+'"]').click();
  if(!el('alertLab').open||el('labMedicine').value!==medicine)throw Error('Incorrect alert view');
  return [...document.querySelectorAll('#labBody article.hit')].map(row=>({
    title:row.querySelector('h3').textContent,
    level:['urgent','hold','review','info'].find(s=>row.classList.contains(s)),
    label:row.querySelector('b').textContent
  }));
}

async function downloadedReport(page,expected,origin){
  const [download]=await Promise.all([page.waitForEvent('download'),page.click('#downloadReview')]);
  const html=fs.readFileSync(await download.path(),'utf8');
  assert.equal(html,expected,'Browser download differs from the reviewed report');
  assert.doesNotMatch(html,/<script\b/i);
  const row=await page.evaluate(html=>{
    const doc=new DOMParser().parseFromString(html,'text/html');
    const rows=[...doc.querySelectorAll('tbody tr')].map(tr=>[...tr.cells].map(c=>c.textContent));
    return rows.find(cells=>cells[0]==='Haemoglobin');
  },html);
  assert.equal(row?.[3],'low');
  assert.equal(row?.[4],origin);
  await download.delete();
}

async function editCheck(page,patient,makeReport){
  await page.click('#editRecord');
  await page.click('[data-page="2"]');
  assert.equal(await page.inputValue('#flag-hgb'),'low');
  // A copied flag and an incompatible numerical interpretation must be reconciled.
  await page.fill('#limit-hgb','8');
  await page.click('#caseCompare');
  assert(await page.locator('#caseEditor').isVisible());
  assert(await page.locator('#flag-hgb:invalid').count());
  await page.fill('#limit-hgb','9');
  await page.selectOption('#flag-hgb','');
  await page.click('#caseCompare');
  await page.click('[data-safety="apixaban"]');
  const numeric={...patient,labFlags:{},suppliedFlags:{},limits:{hgb:9}};
  await downloadedReport(page,makeReport(numeric),'Numeric limit');
  await page.click('#closeLab');
  await page.click('#editRecord');
  await page.click('[data-page="2"]');
  assert.equal(await page.inputValue('#flag-hgb'),'');
  assert.equal(await page.inputValue('#limit-hgb'),'9');
  await page.fill('#hgb','9');
  await page.click('#caseCompare');
  await page.click('[data-safety="apixaban"]');
  assert.equal(await page.locator('#labBody article.hit:not(.info)').count(),0);
  await page.click('#closeLab');
}

async function boundaryCheck(page){
  await page.click('#newRecord');
  for(const [sex,age,weight,scr,cut,preset] of [
    ['male',50,52,1.30,50,65],['female',52,54,1.87,30,40],
    ['male',44,63,1.05,80,100],['male',44,54,0.60,120,100]
  ]){
    await page.click('#caseExample');
    await page.selectOption('#sex',sex);
    await page.fill('#age',String(age));
    await page.fill('#weight',String(weight));
    await page.click('[data-page="2"]');
    await page.fill('#scr',String(scr));
    const assertBand=async()=>{
      const summary=await page.innerText('#calculation');
      assert(summary.includes('CrCl '+cut+'.0 mL/min'),summary);
      assert(summary.includes('reference · '+preset+' mL/min'),summary);
    };
    await assertBand();
    await page.selectOption('#kidneySource','crcl');
    await page.fill('#crcl',String(cut));
    await assertBand();
  }
  await page.click('#caseCancel');
}

(async()=>{
  const {cases}=await moduleAt('validation/metrics.mjs');
  const {challenge}=await moduleAt('validation/challenge-evaluate.mjs');
  const {definitions}=await moduleAt('validation/rules.mjs');
  const {screen}=await moduleAt('safety.js');
  const {reportFile,levelName}=await moduleAt('pharmacy-report.js');
  const {esc}=await moduleAt('case-view.js');
  const {toScenario}=await moduleAt('patient.js');
  const makeReport=p=>reportFile(toScenario(p));
  assert.equal(cases.length,100);
  assert.equal(challenge.length,144);
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined,
    // The experience suite checks the live 3D renderer. CI also exercises the static fallback.
    args:['--disable-background-networking',process.env.CI?'--disable-webgl':'--enable-unsafe-swiftshader']});
  try{
    const page=await browser.newPage({viewport:{width:1440,height:900},offline:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.setContent(fs.readFileSync(resolve(root,'Patient-Twin-3D.html'),'utf8'));
    await page.waitForSelector('#loading',{state:'hidden'});
    await boundaryCheck(page);
    let checked=0,alerts=0;
    // Run the two download checks first for rapid feedback if the report changes.
    const sample=new Set(['M067','P001']);
    const suite=[...cases,...challenge].sort((a,b)=>Number(sample.has(b.id))-Number(sample.has(a.id)));
    for(const {id,medicine,patient,expected} of suite){
      try{
        const rows=screen(patient,medicine),report=makeReport(patient);
        const actionable=rows.filter(x=>x.level!=='info');
        assert.deepEqual(actionable.map(r=>r.code).sort(),[...expected].sort());
        for(const r of actionable){
          assert.equal(r.level,definitions[r.code][0]);
          assert(report.includes('<h3>'+levelName[r.level]+' · '+esc(r.title)+'</h3>'),r.title);
        }
        const got=await page.evaluate(enterCase,{p:patient,medicine});
        assert.deepEqual(got,rows.map(({title,level})=>({title,level,label:levelName[level]})));
        if(sample.has(id))await downloadedReport(page,report,'Supplied');
        await page.evaluate(()=>document.getElementById('closeLab').click());
        if(id==='M067')await editCheck(page,patient,makeReport);
        checked++;
        alerts+=actionable.length;
        if(checked%50===0)console.log('Form replays',checked);
      }catch(e){console.error('Fixture',id,medicine);throw e}
    }
    assert.deepEqual(errors,[]);
    console.log('Verified',checked,'fictional form replays,',alerts,'actionable alerts, printable report content, three downloads and four renal boundaries.');
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
