// node lab16-test.cjs [entry] [output]
const {chromium}=require('playwright-core'),fs=require('node:fs'),url=require('node:url'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const file=url.pathToFileURL(path.resolve(process.argv[2]||'../深海回响-V18.0-2K离线演示.html')).href;
 const dir=path.resolve(process.argv[3]||'qa');
 fs.mkdirSync(dir,{recursive:true});
 const b=await chromium.launch({channel:process.env.ECHO_BROWSER||(process.platform==='win32'?'msedge':'chrome'),headless:true});
 try{
  const p=await b.newPage({viewport:{width:1366,height:768},offline:true,reducedMotion:'reduce'}),errors=[];
  await p.addInitScript(()=>{const orig=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...r){return /webgl/.test(t)?null:orig.call(this,t,...r)}});
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});p.on('pageerror',e=>{console.error(e);errors.push(e.message)});p.setDefaultTimeout(11000);
  const visit=async route=>{
   await p.goto('about:blank');await p.goto(file+'#'+route);await p.waitForSelector('#dlg[open]');
   if(await p.isVisible('#ctrlPrompt'))await p.click('#ctrlPredict')
  };
  const shot=async name=>{await p.mouse.move(2,2);await p.waitForTimeout(90);await p.locator('#dlg').screenshot({path:path.join(dir,name+'.jpg'),quality:96})};
  const fit=async k=>{
   for(const [width,height] of [[1366,768],[1280,720],[1024,768],[390,844],[320,700],[1440,900]]){
    await p.setViewportSize({width,height});await p.waitForTimeout(75);
    const d=await p.evaluate(()=>{const x=$('dlg');return [x.scrollWidth-x.clientWidth,x.scrollHeight-x.clientHeight]});
    console.log(k,width,d);if(d[0]>2||width>=1024&&d[1]>2) errors.push([k,width,...d]);
    if(d[0]>2||width>=1024&&d[1]>2||width===390)await shot(k+'-'+width)
   }
  };
  const dl=async id=>{
   let cmd=()=>p.click('#'+id);
   if(await p.isHidden('#'+id)){
    if(await p.isVisible('#export16')){await p.click('#export16');cmd=()=>p.click('[data-file16="'+id+'"]')}
    else cmd=()=>p.locator('#'+id).evaluate(el=>el.click())
   }
   const [d]=await Promise.all([p.waitForEvent('download'),cmd()]);
   const name=d.suggestedFilename(),dest=path.join(dir,name);await d.saveAs(dest);
   const rows=fs.readFileSync(dest,'utf8').trim().split(/\r?\n/).length-1;
   console.log(name,rows);assert.equal(rows,10)
  };
  await visit('quad');await p.click('#qLock');await p.locator('#qSlider').fill('3.28');
  await p.click('#challenge16');assert.match(await p.innerText('#ctrlNote'),/701 档.*100 档.*0 档/);
  await shot('challenge16');await fit('challenge16');
  await p.click('#solve16');assert.match(await p.innerText('#qRead'),/10 → 2.*500 \/ 504.*误报 0/s);
  await shot('solve16');await p.click('#solve16');assert.match(await p.innerText('#qRead'),/误报 3/);
  await visit('polarity');await p.click('[data-polarity="1"]');
  assert(await p.evaluate(()=>window.cross16(82)));
  assert.equal(await p.inputValue('#crossCursor'),'8082');
  assert.match(await p.innerText('#crossValue'),/82.*-0.0165/);
  assert(!await p.evaluate(()=>window.cross16(208)));
  await shot('cursor16');await fit('cursor16');
  await p.locator('#crossCursor').fill('8207');
  assert.match(await p.innerText('#crossValue'),/-0.2456/);
  await visit('phaseGrid');assert.match(await p.innerText('#ctrlNote'),/58 组始终合格，0 组改变判定/);
  await visit('seam');await p.click('[data-jump9="2"]');
  for(const [id,n,fold] of [[5,8301,3],[4,8303,1],[3,8304,0],[6,8302,2]]){
    await p.click('[data-step10="'+id+'"]');
    assert.equal(await p.getAttribute('#rsPad','data-actual'),String(n));
    assert.equal(await p.getAttribute('#rsPad','data-fold'),String(fold));
    if(n===8302)assert((await p.innerText('#ctrlNote')).includes(fold+' 个位置越界'));
    if(n===8303)assert.match(await p.innerText('#ctrlNote'),/末点 8303 越界.*再补 1 点/);
  }
  await shot('pad16-8302');await fit('pad16');
  await p.click('#phase16');assert.match(await p.innerText('#ctrlNote'),/1.6366e-4/);await shot('pad16-45');
  await p.click('[data-len9="2"]');assert.equal(await p.getAttribute('#rsPad','data-actual'),'16384');
  assert.equal(await p.getAttribute('#rsPad','data-fold'),'0');await shot('pad16-16384');
  await dl('test16Csv');
  await visit('holdout');await p.evaluate(()=>holdout15(.7,'fixed'));await p.click('#score15');
  assert.match(await p.innerText('#precision16'),/93.75%.*45 \/ 70.*64.29%.*21 \/ 24/);
  await shot('precision16');await fit('precision16');
  assert.deepEqual(errors,[]);console.log('PASS · 701 spacings, shorter pulse, normalized sample 82, 58 paired cells, 8301–8304, 45°, 16384 and matched alerts')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

