// Offline interface QA. Trial responses are generated in memory, never delivered as student records.
const {chromium}=require('playwright-core'),assert=require('assert/strict'),fs=require('fs'),path=require('path'),url=require('url');
(async()=>{
 const home=url.pathToFileURL(path.resolve(process.argv[2]||'../深海回响-V18.0-2K离线演示.html')).href;
 const dir=path.resolve(process.argv[3]||'qa');fs.mkdirSync(dir,{recursive:true});
 const browser=await chromium.launch({headless:true,channel:process.env.ECHO_BROWSER||(process.platform==='win32'?'msedge':'chrome')});
 try{
  const p=await browser.newPage({offline:true,viewport:{width:1366,height:768},reducedMotion:'reduce'}),errors=[],files=[];
  p.setDefaultTimeout(26000);
  p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  await p.addInitScript(()=>{const g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...args){return /webgl/.test(t)?null:g.call(this,t,...args)}});
  const shot=name=>p.screenshot({path:path.join(dir,name+'.jpg'),quality:95});
  const read=async id=>{const [file]=await Promise.all([p.waitForEvent('download'),p.click('#'+id)]);
   const txt=fs.readFileSync(await file.path(),'utf8');await file.delete();return txt.replace(/^\uFEFF/,'')};
  const respond=async(n,extra=false)=>{await p.evaluate(n=>{
   const choose=(k,t)=>document.querySelector('input[name='+k+'][value="'+t+'"]').click();
   for(let i=0;i<9;i++)choose('q'+i,i<n?0:1);
  },n);await p.click('#pilotQuiz button[type=submit]');
   if(extra){
    assert(await p.isHidden('#pilotQuiz input[name=q0]'));
    assert(await p.isHidden('input[name=rating]'));await shot('transfer15');
    for(let i=0;i<3;i++)await p.check('input[name=u'+i+'][value="'+(i===1?2:0)+'"]');
    await p.click('#pilotQuiz button[type=submit]');
    assert(await p.isHidden('#pilotQuiz input[name=u0]'));await p.check('input[name=rating][value="4"]');
    await p.click('#pilotQuiz button[type=submit]')
   }
  };
  const expect=async(label)=>{
   await p.waitForFunction(label=>{const b=document.querySelector('#act15');return b&&!b.hidden&&!b.disabled&&b.textContent===label},label).catch(async e=>{throw Error(label+' / '+await p.innerText('#pilotForm')+' / '+e.message)});
  };
  const time=()=>p.$eval('#movie15',v=>v.currentTime);
  for(const arm of ['take','watch']){
   await p.goto('about:blank');await p.goto(home+'#classroom');await p.waitForSelector('#task15');
   assert.equal(await p.inputValue('#task15'),'film');
   await p.selectOption('#assign14',arm==='watch'?'static':'live');await respond(3);const pre=await read('savePre14');files.push(pre);
   await p.click('#paired14');
   for(const [i,t] of [107.5,158.7,221].entries()){
    await p.waitForSelector('#forecast16');
    assert(await p.isHidden('#act15'));assert(await p.isHidden('#movie15'));
    assert.equal(await p.getAttribute('#movie15','src'),null);
    if(i===1&&arm==='take')await shot('predict16');
    for(const [key,val] of [['f0',i],['f1',2-i]])await p.check('#forecast16 input[name='+key+'][value="'+val+'"]');

    await p.click('#forecast16 button[type=submit]');
    await expect('播放片段');
    if(i===0&&arm==='take'){await p.click('#reset15');assert.equal(await p.locator('#forecast16').count(),0)}
    await p.click('#act15');await expect(arm==='take'?'接手实验':'观看演示');
    assert(Math.abs(await time()-t)<1/120);
    if(i===0&&arm==='take')await shot('stop15');
    await p.click('#act15');await p.waitForSelector('#study15 svg');
    assert(!/NaN|undefined/.test(await p.$eval('#study15',e=>e.innerHTML)));
    const rows=[await p.innerText('#study15 p')];
    if(i===0)await shot(arm+'15');
    if(arm==='take'){
     for(let j=0;j<2;j++){
       assert.equal(await p.locator('#targets15 button:enabled').count(),1);
       await p.click('#targets15 button:enabled');
       await p.waitForFunction(last=>document.querySelector('#study15 p').innerText!==last,rows.at(-1));
       rows.push(await p.innerText('#study15 p'));
       if(i===2&&!j){
        assert.match(rows[1],/越界 2 点/);
        await p.setViewportSize({width:320,height:720});
        assert(await p.$eval('#dlg',e=>e.scrollWidth-e.clientWidth<=2));
        await shot('take15-320');await p.setViewportSize({width:1366,height:768})
       }
     }
     assert.notEqual(rows[0],rows[1]);
     if(i===0)assert.deepEqual(rows.map(r=>r.split('　｜')[0]),['3 峰　命中 0 / 2　误报 3','1 峰　命中 0 / 2　误报 1','5 峰　命中 2 / 2　误报 3']);
     if(i===1){assert.equal(rows[0],rows[2]);assert.match(rows[0],/0.7544/);assert.match(rows[1],/1.2456/)}
     if(i===2){assert.match(rows[0],/越界 38 点.+0.23190/);assert.match(rows[2],/越界 0 点/)}
     console.log(arm,i,rows)
    }else assert.equal(await p.locator('#targets15 button:enabled').count(),0);
    await expect('回到原帧');await p.click('#act15');await expect(i===2?'进入后测':'下一段');assert(Math.abs(await time()-t)<1/120);
    await p.click('#act15');
   }
   await p.waitForSelector('input[name="q0"]');assert(!await p.isVisible('#savePilot'));assert(await p.isHidden('input[name=u0]'));

   await respond(8,true);
   const result=await read('savePilot'),records=await read('events15');files.push(result);
   const [h,,row]=result.split('\r\n').map(x=>x.split(','));assert(result.startsWith(pre));
   const d=Object.fromEntries(h.map((k,i)=>[k,row[i]]));assert.equal(d.total,'8');assert.equal(d.transfer,'2');assert.equal(d.trials,'6');assert.equal(d.returns,'3');
   assert.equal(d.condition,arm);assert.equal(d.assignment,arm);assert.equal(d.retries,arm==='take'?'1':'0');
   const ev=records.split('\r\n').slice(1).map(x=>x.split(','));
   assert(+d.observed_s>=22.5&&+d.transfer_s>=0&&+d.clarity_s>=0);
   assert.deepEqual(ev.filter(e=>e[5]==='prediction').map(e=>+e[6]),[0,1,2]);
   assert.deepEqual(ev.filter(e=>e[5]==='reason').map(e=>+e[6]),[2,1,0]);
   assert.equal(ev.filter(e=>e[5]==='seen_ms'&&+e[6]>=2500).length,9);
   for(const key of ['gap','sign','pad']){
     const seq=ev.filter(e=>e[4]===key).map(e=>e[5]);
     assert(seq.indexOf('prediction')<seq.indexOf('start')&&seq.indexOf('reason')<seq.indexOf('start'))
   }
   assert(ev.every(e=>e[0]===d.session&&e[1]===arm));
   assert.deepEqual(ev.filter(e=>e[5]==='return').map(e=>+e[6]),[107.5,158.7,221]);
   assert.deepEqual(ev.filter(e=>e[5]===(arm==='take'?'set':'replay')).map(e=>+e[6]),[9.84,3.28,1,-1,8302,8304]);
  }
  await p.goto('about:blank');await p.goto(home+'#classroom');await p.click('#follow16');
  const upload16=s=>p.setInputFiles('#past16',{name:'qa.csv',mimeType:'text/csv',buffer:Buffer.from(s)});
  await upload16(files[0]);await p.waitForFunction(()=>$('notice16').innerText.includes('完整文件'));await upload16(files[1]);
  await p.fill('#lateQuiz16 input[name=days]','7');
  assert((await p.locator('#lateQuiz16 input[name=days]').boundingBox()).width>64);
  await shot('delayed16');
  for(let i=0;i<3;i++)await p.check('#lateQuiz16 input[name=d'+i+'][value="'+(i===2?2:0)+'"]');await p.click('#lateQuiz16 button[type=submit]');const delayed=await read('saveLater16');assert.equal(delayed.split('\r\n')[1].split(',')[7],'2');
  await p.goto('about:blank');await p.goto(home+'#cohort');await p.waitForSelector('#loadClass14');
  const pool=[...files,files[3],files[1].replace(',0,2,0,2,6,3,',',0,2,0,3,6,3,')];
  // Validate the two-arm comparison using perturbed copies exclusively in memory.
  for(let i=0;i<4;i++){
    const row=files[1+2*(i%2)].split('\r\n').map(l=>l.split(','));
    for(const v of row.slice(1)){v[24]=i.toString().padStart(16,'0');v[26]='random'}
    pool.push(row.map(v=>v.join(',')).join('\r\n'))
  }
  pool.push(delayed,delayed);
  await p.setInputFiles('#pairFiles14',pool.map((s,i)=>({name:'synthetic-'+i+'.csv',mimeType:'text/csv',buffer:Buffer.from(s)})));
  await p.waitForSelector('#saveStats15');
  const text=await p.innerText('#cohortResults14'),summary=await read('saveStats15');
  assert.match(text,/延迟复测　配对 1 份　重复 1 份/);assert.match(await read('saveFollow16'),/片段暂停接手,1,1,7\.000,2\.000,2\.000/);
  assert.match(text,/匿名码 6 个.+重复 1 份.+格式错误 1 份/);assert.match(text,/平均增量差 0.00 分。差值标准误 0.00 分/);
  for(const title of ['片段固定演示','片段暂停接手'])assert(summary.includes(title+',合计,1,2.0000,6.0000,3.0000,'));
  assert.deepEqual(errors,[]);
  console.log('PASS · paired film clips, task values and timestamps, first-attempt transfer, anonymous logs and local aggregation. Interface checks only.')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
