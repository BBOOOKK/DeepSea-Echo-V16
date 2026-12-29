// Synthetic button presses exercise scoring, file validation and pairing. No
// sample files, screenshots with classroom claims, or student rows are saved.
const fs=require('fs'),{chromium}=require('playwright-core'),assert=require('assert/strict'),path=require('path'),url=require('url');
(async()=>{
 const dir=path.resolve(process.argv[3]||'qa');fs.mkdirSync(dir,{recursive:true});
 const home=url.pathToFileURL(path.resolve(process.argv[2]||'../深海回响-V16.0-2K离线演示.html')).href;
 const b=await chromium.launch({headless:true,channel:process.env.ECHO_BROWSER||(process.platform==='win32'?'msedge':'chrome')});
 try{
  const p=await b.newPage({offline:true,viewport:{width:1366,height:768},reducedMotion:'reduce'}),problems=[];
  p.on('pageerror',e=>problems.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))problems.push(r.url())});
  await p.addInitScript(()=>{const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...r){return /webgl/.test(t)?null:get.call(this,t,...r)}});
  p.setDefaultTimeout(18000);
  const down=async id=>{
    const [f]=await Promise.all([p.waitForEvent('download'),p.click('#'+id)]);
    const s=fs.readFileSync(await f.path(),'utf8');await f.delete();return s
  };
  const shot=async label=>p.screenshot({path:path.join(dir,label+'.jpg'),quality:95});
  const fill=async n=>{await p.evaluate(n=>{
    for(let i=0;i<9;i++)document.querySelector('input[name=q'+i+'][value="'+(i<n?0:1)+'"]').click();
    document.querySelector('input[name=rating][value="4"]')?.click()
  },n);await p.click('#pilotQuiz button[type=submit]')};
  await p.goto(home+'#pair12');
  for(const ms of [12,4,12]){
   await p.click('[data-width="'+ms+'"]');
   const t=await p.textContent('#traceBadge');
   assert(!t.includes('未设置'));assert.match(t,ms===12?/保留 1 峰.+命中 0 \/ 2.*502\.00/:/保留 2 峰.+命中 2 \/ 2/);
  }
  await shot('match14');
  const data=[];
  for(const arm of ['static','live','random']){
    await p.goto('about:blank');await p.goto(home+'#classroom');await p.waitForSelector('#assign14');await p.selectOption('#task15','chart');
    if(arm==='static')await shot('pilot14');
    await p.selectOption('#assign14',arm);
    await fill(2);const before=await down('savePre14');data.push(before);
    await p.click('#paired14');
    if(arm==='live'){
      await p.click('article.feedback [data-option14="1"]');
      assert.equal(await p.locator('#pilotForm figure:visible').count(),3);
      await shot('live14')
    }
    if(arm==='static'){
      assert.equal(await p.locator('#pilotForm figure:visible').count(),7);await shot('static14')
    }
    await p.click('#toPost14');await p.waitForSelector('#review14');
    if(arm==='random')continue;
    await fill(7);const after=await down('savePilot');data.push(after);
    assert(after.startsWith(before));const rows=after.split('\r\n').map(x=>x.split(','));
    assert.equal(rows[1][20],'2');assert.equal(rows[2][20],'7');assert.equal(rows[1][23],arm);assert.notEqual(rows[1][1],rows[2][1]);
    assert.match(await p.innerText('#pilotForm'),/7 \/ 9/)
  }
  await p.goto('about:blank');await p.goto(home+'#cohort');await p.waitForSelector('#loadClass14');
  await shot('cohort14');
  const upload=async txt=>p.setInputFiles('#pairFiles14',txt.map((s,i)=>({name:'qa-'+i+'.csv',mimeType:'text/csv',buffer:Buffer.from(s)})));
  await upload([...data,data[1],data[1].replace(',7,',',9,')]);await p.waitForSelector('#cohortCSV14');
  const text=await p.innerText('#cohortResults14');assert.match(text,/匿名码 3 个.+重复 1 份.+格式错误 1 份/);assert.match(text,/平均变化 \+5.00/);
  const per=await down('topicCSV14'),totals=await down('cohortCSV14');
  assert(per.includes('能量比'));assert(totals.includes('静态读图,合计,1,1,0,2.0000,7.0000,5.0000'));
  assert(totals.includes('交互实验,合计,1,1,0,2.0000,7.0000,5.0000'));
  await upload([data[1],data[1].replace(',4,static,',',3,static,')]);await p.waitForFunction(()=>$('cohortResults14').innerText.includes('冲突排除 1 个'));
  assert(!await p.isVisible('#cohortCSV14'));assert.deepEqual(problems,[]);
  console.log('PASS · 12/4/12 ms, 9 paired questions, 2 arms, anonymous export, dropout, deduplication, bad score and inconsistent rows. Automated interface checks only.')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
