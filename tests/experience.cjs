// Local, synthetic, offline browser checks for the assisted study arms and research tools.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict');
const {resolve}=require('node:path');
const {pathToFileURL}=require('node:url');
const url=pathToFileURL(resolve(__dirname,'../Patient-Twin-3D.html')).href;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true,args:['--disable-background-networking','--enable-unsafe-swiftshader']});
 try{
  const p=await browser.newPage({offline:true,viewport:{width:1370,height:860}});
  p.setDefaultTimeout(10000);
  const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
  const click=s=>p.locator(s).click(),fill=(k,v)=>p.fill('#'+k,String(v)),tab=s=>click('[data-lab="'+s+'"]');
  const shot=async name=>{if(process.env.MEDTWIN_SNAPSHOTS==='1'){await p.waitForTimeout(1000);await p.screenshot({path:'local-checks/'+name+'.png'})}};
  const evidence=[];
  for(const mode of ['text','3d']){
    await p.goto(url+'?arm='+mode);
    if(mode==='3d')await p.waitForSelector('#loading[hidden]',{state:'attached'});
    assert(!(await p.isVisible('main')));
    await click('#pilotNew');
    await fill('age',70);await p.selectOption('#sex','female');await fill('weight',65);await fill('height',160);
    await click('#conditionFlag-af');await click('#conditionFlag-ulcer');await click('[data-page="2"]');
    await fill('scr',1.2);await click('#caseCheck-reviewed');await click('#caseCompare');
    await p.selectOption('#pilotAgent','dabigatran');
    await p.waitForSelector('#pilotFindings article.hit');
    evidence.push(await p.locator('#pilotFindings').innerText());
    assert(evidence.at(-1).includes('Previous peptic ulcer'));
    assert.equal(await p.isVisible('#body3d'),mode==='3d');
    assert(await p.isDisabled('#pilotAgent'));
    if(mode==='3d'){
      await click('#pilotFindings [data-anatomy="stomach"]');
      assert.equal(await p.inputValue('#organ'),'stomach');
    }else assert.equal(await p.locator('#pilotFindings [data-anatomy]').count(),0);
    await shot('Pilot-'+mode);
    await click('#pilotEdit');assert.equal(await p.inputValue('#age'),'70');await click('#caseCancel');
  }
  assert.equal(evidence[0],evidence[1]);
  console.log('Matched text and 3D review content');
  await p.goto(url);await p.waitForSelector('#loading',{state:'hidden'});
  await click('#newRecord');await click('#caseExample');await click('[data-page="2"]');await click('#caseApply');await click('#openLab');
  await tab('visits');await fill('visitDate','2025-01-01');await click('#visitSave');
  await click('#closeLab');await click('#editRecord');await click('[data-page="2"]');await fill('scr',1.4);await fill('hgb',10);await click('#caseApply');
  await click('#openLab');await tab('visits');await fill('visitDate','2025-02-01');await click('#visitSave');
  assert.equal(await p.locator('.visitCard').count(),2);
  await shot('Follow-up');
  await tab('timeline');await shot('Repeated-inputs');await click('#rxAdd');await p.waitForSelector('#rxTime3');
  await tab('net');await p.selectOption('#whatProfile','slow');await p.waitForSelector('#rxBand');await shot('Forecast');
  await p.locator('#rxBand').scrollIntoViewIfNeeded();await shot('Intervals');
  const download=p.waitForEvent('download');await click('#downloadReview');
  const html=require('node:fs').readFileSync(await (await download).path(),'utf8');
  assert(html.includes('Saved fictional visits')&&html.includes('2025-02-01'));
  await tab('checks');const checks=await p.innerText('#labBody');assert(checks.includes('144 / 144')&&checks.includes('35.15'));
  await p.setViewportSize({width:350,height:780});
  for(const t of ['visits','net','timeline','checks','findings']){
    await tab(t);
    assert(await p.locator('#alertLab').evaluate(x=>x.scrollWidth<=x.clientWidth+1),t+' mobile overflow');
  }
  await p.setViewportSize({width:1370,height:860});
  await click('#closeLab');await click('#newRecord');await click('#caseExample');await click('[data-page="2"]');await click('#caseApply');
  await click('#openLab');await tab('visits');assert.equal(await p.locator('.visitCard').count(),0);
  assert.deepEqual(errors,[]);
  console.log('Visits, reset, repeat exposures, synthetic intervals, reference results and mobile tabs passed');
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message,e.stack?.slice(-500));process.exitCode=1});
