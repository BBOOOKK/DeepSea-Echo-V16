// Re-enter a frame after changing a value. Check retained state separately from reset.
const {chromium}=require('playwright-core'),fs=require('fs'),assert=require('assert/strict'),path=require('path'),url=require('url');
(async()=>{
 const dir=path.resolve(process.argv[2]||'..'),out=path.resolve(process.argv[3]||'qa');
 fs.mkdirSync(out,{recursive:true});
 const file=url.pathToFileURL(path.join(dir,'深海回响-V17.0-课堂播放.html')).href;
 const source=JSON.parse(fs.readFileSync('实操/inputs.json','utf8'));
 const b=await chromium.launch({headless:true,channel:process.env.ECHO_BROWSER||(process.platform==='win32'?'msedge':'chrome')});
 try{
  const ctx=await b.newContext({viewport:{width:1440,height:900},offline:true,reducedMotion:'reduce'}),errors=[];
  ctx.on('page',p=>p.on('pageerror',e=>{console.error(e);errors.push(e.message)}));ctx.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  const p=await ctx.newPage();ctx.setDefaultTimeout(18000);
  await p.goto(file+'#at-13260');await p.waitForSelector('#atPause');
  const rows=await p.evaluate(()=>[...Array(18000).keys()].filter(f=>f>=5940&&f<6780||f>=12780&&f<13620).map(f=>[f,take14(f)]));
  for(const [f,x] of rows){
    const step=source.findLast(s=>s.t<=f/60+1e-6);assert(x);
    assert.equal(x.value,+step.state[x.mode]);assert.equal(x.phi,Number(step.state.phi??0))
  }
  assert.equal(rows.length,1680);console.log('PASS 1680 mappings');
  async function seek(t){
   await p.evaluate(t=>{v.pause();started=true;state();v.currentTime=t},t);
   await p.waitForFunction(t=>!v.seeking&&v.paused&&v.readyState>=2&&frameNo()===Math.round(t*60)&&!$('atPause').hidden,t);
   assert(await p.evaluate(()=>{const r=s=>document.querySelector(s).getBoundingClientRect();return r('video').bottom<=r('#atPause').top+.1&&r('#atPause').bottom<=r('#transport').top+.1}))
  }
  async function shot(n){await p.mouse.move(3,7);await p.waitForTimeout(210);await p.screenshot({path:path.join(out,n+'.jpg'),quality:95})}
  async function enter(key,sel){
   if(key==='continue')await p.click('#resume15');else await p.keyboard.press(key);
   const lab=p.frameLocator('#dock iframe:not([hidden])');
   await lab.locator(sel).first().waitFor({state:'visible'});assert.equal(ctx.pages().length,1);
   await p.waitForFunction(()=>$('live15').textContent!=='正在重算…');
   return lab
  }
  async function back(lab,sec){
   await lab.locator('body').press('r');
   await p.waitForSelector('#dock',{state:'hidden'});
   assert(await p.evaluate(s=>v.paused&&frameNo()===Math.round(60*s),sec))
  }
  await p.keyboard.press('f');await p.waitForFunction(()=>!!document.fullscreenElement)
  await seek(221);await shot('补零8266暂停')
  let lab=await enter('e','#rsPad')
  assert.equal(await lab.locator('#rsPad').inputValue(),'8266');await shot('补零8266复现')
  await lab.locator('[data-step10="3"]').click()
  assert.equal(await lab.locator('#rsPad').inputValue(),'8304');await shot('补零8304')
  await back(lab,221);
  for(const [key,sel] of [['x','#proof12'],['q','#ctrlPrompt'],['d','dialog[open]']]){
    lab=await enter(key,sel);await back(lab,221);
    await p.waitForSelector('#resume15');lab=await enter('continue','#rsPad');
    assert.equal(await lab.locator('#rsPad').inputValue(),'8304');await back(lab,221)
  }
  console.log('PASS side trips keep primary progress after X Q D');
  lab=await enter('continue','#rsPad');assert.equal(await lab.locator('#rsPad').inputValue(),'8304')
  await back(lab,221);lab=await enter('e','#rsPad');assert.equal(await lab.locator('#rsPad').inputValue(),'8266');
  await lab.locator('[data-step10="6"]').click();
  assert.match(await lab.locator('#ctrlNote').innerText(),/2/);await p.waitForFunction(()=>$('live15').textContent.includes('8302')&&$('live15').textContent.includes('越界 2'));
  await shot('补零8302同步');
  await lab.locator('[data-len9="2"]').click();await p.waitForFunction(()=>$('live15').textContent.includes('16384')&&$('live15').textContent.includes('越界 0'));
  await shot('补零16384同步');console.log('PASS 8302/16384 display');
  await back(lab,221);assert(await p.evaluate(()=>!!document.fullscreenElement));await p.keyboard.press('Space')
  await p.waitForFunction(()=>!v.paused&&v.currentTime>221.1);await p.keyboard.press('Space')
  console.log('PASS 8266 → 8304 → continue 8304 → E 8266, fullscreen + play')
  await p.keyboard.press('f');await p.waitForFunction(()=>!document.fullscreenElement)
  for(const t of [100,101.32,104.9,107.5,110.8,111.7,215,217,219,221,222.55,223,223.45,225]){
    await seek(t);if(t===107.5)await shot('筛峰拖动暂停')
    const id=t<113?'#qSlider':'#rsPad';lab=await enter('e',id)
    const val=await lab.locator(id).inputValue(),m=source.findLast(s=>s.t<=t+.00001)
    assert.equal(val,m.state[t<113?'gap':'pad'])
    if(t===107.5)await shot('筛峰拖动复现')
    if(t===111.7)await shot('五峰复现')
    if(t>=213)assert.equal(+await lab.locator('#rsPad').getAttribute('data-phase'),Number(m.state.phi??0));
    if(t===223.45)assert.equal(await lab.locator('#phase16').getAttribute('aria-pressed'),'true');
    if(t===223){assert.equal(val,'8302');await shot('补零8302复现')}
    await back(lab,t);console.log('PASS',t,val)
  }
  for(const [t,sel,expect,label] of [[141,'#phaseGap','4.125','相移接手'],[145,'#phaseGap','4.25'],[158.7,'#ctrlBody','0.7544','极性接手'],[233,'#pExplain','5'],[237,'#pExplain','45','船噪接手'],[244,'#dlg','Cargo41','空白接手']]){
   await seek(t);lab=await enter('e',sel);const value=sel==='#phaseGap'?await lab.locator(sel).inputValue():await lab.locator(sel).innerText()
   assert(value.includes(expect),t+' '+value.slice(0,185))
   if(t===158.7){
    assert.equal(await lab.locator('#crossCursor').inputValue(),'8082');
    const frac=+(await lab.locator('#crossValue').getAttribute('data-normalized'));
    assert(Math.abs(frac+.0164677)<.00005,frac);console.log('PASS 9522 n=82',frac)
   }
   if(label)await shot(label)
   await back(lab,t);console.log('PASS',t,value.slice(0,57))
  }
  for(const [t,w,g] of [[126,12,9.84],[126.5,4,9.84],[127,4,9.84],[131,4,9.84],[131.2,4,3.28],[132,4,3.28],[290,12,9.84],[293.2,4,9.84],[295.6,4,3.28]]){
   await seek(t);lab=await enter('e','#gateWidth');
   assert.equal(+await lab.locator('#gateWidth').inputValue(),w)
   assert.equal(+await lab.locator('#gateLimit').inputValue(),g)
   if(t===127)await shot('只缩短脉宽')
   await back(lab,t);console.log('PASS width + guard',t,w,g)
  }
  for(const [t,i] of [[206,0],[208,1],[210,2],[212,3]]){
   await seek(t);lab=await enter('e','#values12');
   assert.equal(await lab.locator('[data-case12="'+i+'"]').getAttribute('aria-pressed'),'true')
   await back(lab,t);console.log('PASS tail',t,i)
  }
  for(const f of [6450,9522,13260]){
   await p.click('#menu');await p.click('[data-stop="'+f+'"]');
   await p.waitForFunction(f=>v.paused&&!v.seeking&&frameNo()===f&&drawer.hidden&&!$('atPause').hidden,f)
   console.log('PASS pause shortcut',f)
  }
  for(const t of [110,155,221])for(const [key,sel] of [['q','#ctrlPrompt'],['x','#proof12'],['d','dialog[open]']]){
    await seek(t);lab=await enter(key,sel);await back(lab,t);console.log('PASS',t,key)
  }
  for(const [width,height] of [[320,695],[390,844],[844,390],[1024,768],[1366,768],[1920,1080]]){
   await p.setViewportSize({width,height});await seek(107.5)
   assert(await p.locator('#extras17').isHidden());await p.click('#more17');
   assert(await p.evaluate(()=>['#copyFrame','#counter14','#proofJump','#guess','#play','#full'].every(k=>{const r=document.querySelector(k).getBoundingClientRect();return r.width>0&&r.x>=-1&&r.right<=innerWidth+1&&r.y>=-1&&r.bottom<=innerHeight+1})),width+' fit')
   await p.click('#more17');
   if(width===390||width===1366)await shot('同窗暂停'+width)
  }
  assert.deepEqual(errors,[]);console.log('PASS local, same window, keyboard, no offsite loads')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)})
