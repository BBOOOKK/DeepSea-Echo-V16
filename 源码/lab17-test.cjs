// Interactive regression checks only. No simulated classroom submissions are saved.
const {chromium}=require('playwright-core'),fs=require('node:fs'),url=require('node:url'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const file=url.pathToFileURL(path.resolve(process.argv[2]||'../深海回响-V18.0-2K离线演示.html')).href;
 const dir=path.resolve(process.argv[3]||'qa/lab17');
 fs.mkdirSync(dir,{recursive:true});
 const browser=await chromium.launch({headless:true,channel:process.env.ECHO_BROWSER||(process.platform==='win32'?'msedge':'chrome')});
 try{
  const p=await browser.newPage({viewport:{width:1366,height:768},offline:true,reducedMotion:'reduce'}),errors=[];
  // Exercise the offline fallback shared by computers without WebGL.
  await p.addInitScript(()=>{const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...r){return /webgl/.test(t)?null:get.call(this,t,...r)}});
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});p.on('pageerror',e=>{console.error(e);errors.push(e.message)});p.setDefaultTimeout(28000);
  const visit=async route=>{
   await p.goto('about:blank');await p.goto(file+'#'+route);await p.waitForSelector('#dlg[open]');
   if(await p.isVisible('#ctrlPrompt'))await p.click('#ctrlPredict')
  };
  const shot=async name=>{await p.mouse.move(2,2);await p.waitForTimeout(95);await p.screenshot({path:path.join(dir,name+'.jpg'),quality:96})};
  const download=async id=>{
   const [f]=await Promise.all([p.waitForEvent('download'),p.click('#'+id)]);
   const raw=fs.readFileSync(await f.path(),'utf8').replace(/^\uFEFF/,'');await f.delete();return raw
  };
  const fit=async selector=>{
   for(const [width,height] of [[1280,720],[1024,768],[390,844],[320,700],[1536,864]]){
    await p.setViewportSize({width,height});await p.waitForTimeout(100);
    const d=await p.locator('#dlg').evaluate(e=>[e.scrollWidth-e.clientWidth,e.scrollHeight-e.clientHeight]);
    assert(d[0]<=2&&(width<1024||d[1]<=2),[selector,width,...d].join(' '));
   }
  };
  await visit('quad');await p.click('#qLock');await p.keyboard.press('p');
  assert.equal(await p.getAttribute('#wall13','aria-pressed'),'true');await p.click('#challenge16');
  assert.match(await p.innerText('#ctrlNote'),/701 档.*100 档.*0 档.*8 种/);
  await p.click('#solve16');assert.match(await p.innerText('#qRead'),/10 → 1/);
  await p.click('[data-gap11="1"]');assert.match(await p.innerText('#qRead'),/10 → 2.*误报 0/s);
  await p.click('#solve16');await fit('projection-challenge');await shot('projection17');
  await p.click('#edge17');assert.equal(await p.inputValue('#qSlider'),'3.99');
  assert.match(await p.innerText('#qRead'),/499 \/ 502 \/ 505.*命中 2.*误报 1/s);await shot('edge399');
  await p.locator('#qSlider').press('ArrowRight');assert.equal(await p.inputValue('#qSlider'),'4');
  assert.match(await p.innerText('#qRead'),/498.5 \/ 502 \/ 505.5.*命中 0.*误报 3/s);await shot('edge400');
  await p.locator('#qSlider').press('p');assert.equal(await p.getAttribute('#wall13','aria-pressed'),'false');
  assert.equal(await p.inputValue('#qSlider'),'4');
  await visit('polarity');await p.click('[data-polarity="1"]');await p.click('#wall13');
  await p.locator('#crossCursor').fill('8082');await p.click('#den17');
  assert.match(await p.innerText('#crossValue'),/82.*-0.0165/);
  for(const [n,den,r] of [[143,'0.855513','0.700304'],[207,'1.044103','0.754436']]){
   await p.click('#tail17');assert.equal(await p.inputValue('#crossCursor'),String(n+8000));
   const txt=await p.innerText('#controlStats');for(const str of ['-0.256394',den,r])assert(txt.includes(str),txt);
   await fit('energy-'+n);await shot('den'+n)
  }
  await p.locator('#crossCursor').fill('8000');assert.match(await p.innerText('#controlStats'),/未定义/);
  await visit('seam');await p.click('[data-jump9="2"]');await p.keyboard.press('p');await p.click('[data-step10="6"]');
  assert.match(await p.innerText('#ctrlNote'),/10⁻¹⁰/);await p.click('#phase16');assert.match(await p.innerText('#ctrlNote'),/1.6366e-4/);
  await fit('phase45');await shot('phase45projection17');
  await p.click('[data-step10="3"]');assert.equal(await p.getAttribute('#rsPad','data-fold'),'0');
  console.log('PASS · P, 701, 3.99→4.00 ms, n=82/143/207, 45°, 8304 and responsive layout');
  await visit('classroom');await p.selectOption('#assign14','static');
  const chooseNine=async()=>{await p.evaluate(()=>{for(let i=0;i<9;i++)document.querySelector('input[name=q'+i+']').click()});await p.click('#pilotQuiz button[type=submit]')};
  await chooseNine();await p.click('#paired14');
  for(let i=0;i<3;i++){
   for(const key of ['f0','f1'])await p.locator('#forecast16 input[name='+key+']').first().check();
   await p.click('#forecast16 button[type=submit]');
   await p.click('#act15');await p.getByRole('button',{name:'观看演示',exact:true}).click();
   await p.getByRole('button',{name:'回到原帧',exact:true}).click();
   await p.getByRole('button',{name:i===2?'进入后测':'下一段',exact:true}).click()
  }
  await chooseNine();
  for(let i=0;i<3;i++)await p.locator('input[name=u'+i+']').first().check();
  await p.click('#pilotQuiz button[type=submit]');await p.locator('input[name=rating]').first().check();await p.click('#pilotQuiz button[type=submit]');
  const forecast=async i=>{
    await p.waitForSelector('#forecast18');assert.equal(await p.locator('#search17,.scores14,.feedback').count(),0);
    await p.locator('#forecast18 input[name=prediction][value="'+i+'"]').check();
    await p.click('#forecast18 button[type=submit]');assert.equal(await p.locator('#search17').count(),0);
    await p.locator('#forecast18 input[name=basis][value="0"]').check();
    await p.click('#forecast18 button[type=submit]');assert.equal(await p.locator('#forecast18,.feedback').count(),0)
  };
  await shot('forecast18');await forecast(0);
  await p.waitForSelector('#search17');assert.match(await p.innerText('#find17'),/500.*503.*506/);assert.equal(await p.locator('.feedback,.scores14,#why17').count(),0);
  assert(await p.isDisabled('#lock17'));const backup=await download('savePilot');
  assert.match(backup,/,pending,,,,,,,/);await fit('independent');await shot('independent17');
  for(const [i,v] of ['5','9.5'].entries()){
    await p.locator('#search17').fill(v);await p.click('[data-store17="'+i+'"]')
  }
  assert.match(await p.innerText('#slot170'),/500 \/ 506/);assert.match(await p.innerText('#slot171'),/500 \/ 507.5/);
  await p.click('#lock17');assert.equal(await p.locator('#search17').count(),0);assert.equal(await p.locator('.feedback').count(),0);
  await p.locator('#why17 input[value="0"]').check();await p.click('#why17 button[type=submit]');
  const second=await download('savePilot');
  for(const [j,values] of [['0','180'],['8271','8272']].entries()){
    await forecast(j+1);assert(await p.isDisabled('#lock17'));
    for(const [i,v] of values.entries()){
      await p.locator('#search17').fill(v);await p.click('[data-store17="'+i+'"]');
      assert.match(await p.innerText('#find17'),(j?[/越界 1/,/越界 0/]:[/1.159755/,/0.840245/])[i])
    }
    await fit('independent'+j);await shot(j?'fft18':'phase18');await p.click('#lock17')
  }
  const pair=await download('savePilot'),events=await download('events15');
  assert.match(events,/independent,phase_predict,1/);assert.match(events,/independent,fft_basis,0/);
  assert(events.indexOf('phase_predict')<events.indexOf('phase_adjust'));
  assert(events.indexOf('fft_basis')<events.indexOf('fft_adjust'));
  assert.match(events,/independent,lock_ms,/);assert.match(events,/independent,practice_done,/);
  const [head,,row]=pair.split('\r\n').map(s=>s.split(','));
  const values=Object.fromEntries(head.map((k,i)=>[k,row[i]]));
  assert.equal(values.practice,'done');assert.equal(values.practice_ok,'1');assert.equal(values.practice_reason,'0');assert(+values.practice_moves>=2);
  assert.match(await p.innerText('#pilotForm'),/复现成功/);await visit('cohort');
  const load=async texts=>p.setInputFiles('#pairFiles14',texts.map((s,i)=>({name:'qa-'+i+'.csv',mimeType:'text/csv',buffer:Buffer.from(s)})));
  const bad=pair.replace(',done,5,9.5,1,',',done,5,5,1,');
  assert.equal(values.gap_prediction,'0');assert.equal(values.phase_prediction,'1');assert.equal(values.fft_prediction,'2');
  assert.equal(values.phase_ok,'1');assert.equal(values.fft_ok,'1');
  await load([backup,pair,second,pair,bad]);await p.waitForSelector('#handsCSV17');
  const text=await p.innerText('#cohortResults14');
  assert.match(text,/重复 3 份.*格式错误 1 份/);assert.match(text,/独立实操 1 \/ 1.*探索后首次锁定成功 1 \/ 1/);
  assert.match(await download('handsCSV17'),/片段固定演示,1,1,0,0,0,1,1\.000000,0\.206549,1\.000000,1,1/);
  const results=await download('stepsCSV18');
  assert.match(results,/片段固定演示,干涉,1,1,0,0,1,0,1,0,1,1,0,1,0/);
  assert.match(results,/片段固定演示,补零,1,1,0,0,1,0,1,0,1,1,0,1,0/);
  const altered=(field,val)=>pair.split('\r\n').map((s,i)=>{if(i!==2)return s;const a=s.split(',');a[head.indexOf(field)]=val;return a.join(',')}).join('\r\n');
  await load([altered('phase_a','90'),altered('fft_b','8271'),altered('gap_prediction','')]);
  await p.waitForFunction(()=>$('cohortResults14').innerText.includes('格式错误 3 份'));
  const other=pair.replace(',done,5,9.5,1,',',done,5,5,0,');
  await load([pair,other]);await p.waitForFunction(()=>$('cohortResults14').innerText.includes('冲突排除 1 个'));
  await load([other]);await p.waitForFunction(()=>$('cohortResults14').innerText.includes('探索后首次锁定成功 0 / 1'));
  const skipped=backup.replace(',pending,',',skip,');
  await load([skipped]);await p.waitForFunction(()=>$('cohortResults14').innerText.includes('跳过 1')&&!$('cohortResults14').innerText.includes('探索后首次锁定成功'));
  const old=k=>pair.split('\r\n').map(line=>line.split(',').slice(0,head.indexOf(k)).join(',')).join('\r\n');
  await load([old('gap_prediction')]);await p.waitForFunction(()=>$('handsCSV17')&&!$('stepsCSV18'));
  const legacy=old('practice');
  await load([legacy]);await p.waitForFunction(()=>$('cohortResults14').innerText.includes('格式错误 0 份')&&!$('handsCSV17')&&$('saveStats15'));
  assert.deepEqual(errors,[]);console.log('PASS · independent lock before explanation, deferred feedback, regrading, opt-out compatible files, pending backups, exclusions, Wilson CI and legacy data. Software tests only.')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
