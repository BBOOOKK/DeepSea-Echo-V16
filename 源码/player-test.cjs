// Run after player.cjs. In --preview mode a test clip may have a lower resolution.
const {chromium}=require('playwright-core'),url=require('url'),path=require('path'),fs=require('fs'),assert=require('assert/strict');
const preview=process.argv[2]==='--preview';
if(preview&&!process.argv[3])throw Error('请提供临时预览目录');
const target=preview?path.resolve(process.argv[3]):path.resolve(__dirname,'..');
const file=target.endsWith('.html')?target:path.join(target,'深海回响-V18.0-课堂播放.html');
const output=preview?path.dirname(file):path.resolve(__dirname,'qa');
const {shots:timeline,total:frames,fps:rate}=require('./timeline.cjs');
const point=(k,offset=0)=>timeline.find(s=>s.k===k).start/rate+offset;
const chapter=k=>timeline.findIndex(s=>s.k===k);
const entry=url.pathToFileURL(file).href;
(async()=>{
 const browser=await chromium.launch({channel:process.env.ECHO_BROWSER||(process.platform==='win32'?'msedge':'chrome'),headless:true});
 try{
 const ctx=await browser.newContext({viewport:{width:1440,height:900},offline:true,reducedMotion:'reduce'}),err=[];
 ctx.on('page',tab=>tab.on('pageerror',e=>err.push(e.message)));
 ctx.on('request',r=>{if(/^https?:/.test(r.url()))err.push('network '+r.url())});
 ctx.setDefaultTimeout(18000);ctx.setDefaultNavigationTimeout(60000);
 const p=await ctx.newPage();
 await p.goto(entry);
 fs.mkdirSync(output,{recursive:true});
 const snap=async(name,page=p)=>{
   if(process.argv.includes('--no-shots'))return;
   await page.waitForTimeout(120);
   await page.screenshot({path:path.join(output,name+'.jpg'),quality:94,fullPage:true})
 };
 const click=s=>p.click(s);
 await p.waitForFunction(()=>v.readyState>=1);
 const meta=await p.evaluate(()=>[v.duration,len,v.videoWidth,v.videoHeight,shots.length,fps,total]);
 console.log('Playback metadata',meta);
 assert.equal(frames,timeline.reduce((n,s)=>n+s.len,0));assert.equal(rate,60);assert.equal(timeline.length,22);
 assert.equal(timeline[0].len,32*rate);
 assert.equal(meta[0],frames/rate);assert.equal(meta[1],meta[0]);assert.deepEqual(meta.slice(4),[timeline.length,rate,frames]);
 assert.deepEqual(await p.evaluate(()=>shots.map(s=>[s.k,s.start,s.len,s.route])),timeline.map(s=>[s.k,s.start,s.len,s.route]));
 assert.equal(await p.getAttribute('#seek','max'),String(frames/rate));
 if(!preview)assert.deepEqual(meta.slice(2,4),[2560,1440]);
 assert.equal(await p.locator('video').count(),1);
 assert.equal(await p.evaluate(()=>new URL(v.currentSrc).protocol),'file:');
 assert.equal(await p.locator('#catalog button').count(),timeline.length);
 assert.equal(await p.locator('#catalog h3').count(),timeline.filter((s,i)=>!i||s.group!==timeline[i-1].group).length);
 assert.equal(await p.locator('#ticks i').count(),timeline.length);
 await snap('player');
 await click('#cover');await p.waitForFunction(()=>!v.paused&&v.currentTime>.15);
 await p.evaluate(()=>v.pause());await click('#mute');assert(await p.evaluate(()=>v.muted));await click('#mute');
 await p.selectOption('#speed','1.25');assert.equal(await p.evaluate(()=>v.playbackRate),1.25);
 await p.selectOption('#speed','1');
 await click('#menu');
 for(let i=0;i<timeline.length;i++){
    await p.locator('#catalog button').nth(i).click();
    await p.waitForFunction(i=>selected===i&&!v.seeking&&v.readyState>=2,i);
    await p.evaluate(()=>v.pause());await p.waitForSelector('#copyFrame');
    assert.equal(await p.locator('#catalog button[aria-current="true"]').count(),1);
    assert.equal(await p.locator('#catalog button').nth(i).getAttribute('aria-current'),'true');
    const key=timeline[i].k===45?'gates':timeline[i].route;
    assert.equal(new URL(await p.getAttribute('#practice','href'),entry).hash,'#'+key,'chapter '+i);
    if(i===4){await p.evaluate(s=>v.currentTime=s,point(30,10));await p.waitForFunction(()=>!v.seeking);await snap('convPlayer')}
 }
 await click('#hide');await p.keyboard.press('f');await p.waitForFunction(()=>!!document.fullscreenElement);
 await p.keyboard.press('f');await p.waitForFunction(()=>!document.fullscreenElement);
 await p.selectOption('#behavior','step');await p.evaluate(s=>{jump(3,false);v.currentTime=s},point(30,-.24));await p.waitForFunction(()=>!v.seeking);await click('#play');
 await p.waitForFunction(()=>waiting&&v.paused);assert.equal(await p.evaluate(()=>frameNo()),timeline[4].start-1);
 await click('#play');await p.waitForFunction(()=>selected===4&&!v.paused);await p.evaluate(()=>v.pause());
 await p.selectOption('#behavior','loop');await p.evaluate(s=>v.currentTime=s,point(7,-.21));await p.waitForFunction(()=>!v.seeking);await click('#play');
 await p.waitForFunction(s=>v.currentTime>=s&&v.currentTime<s+1&&!v.paused,point(30));await p.evaluate(()=>v.pause());await p.selectOption('#behavior','all');
 for(const width of [1366,390,320]){
   await p.setViewportSize({width,height:width===1366?768:785});
   await click('#menu');await snap('player'+width);
   assert(await p.evaluate(()=>[...$('fast15').children].every(b=>{
     const r=b.getBoundingClientRect();
     return r.left>=0&&r.right<=innerWidth+.5&&r.top>=$('drawer').querySelector('.bar').getBoundingClientRect().bottom-.5&&r.bottom<innerHeight
   })),width+' 定位按钮被遮挡');
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&$('transport').scrollWidth<=innerWidth+1));await click('#hide')
 }
 await p.setViewportSize({width:1440,height:900});
 async function seekFrame(frame){
   await p.evaluate(f=>{
     v.pause();$('seek').value=f/fps;
     $('seek').dispatchEvent(new Event('input',{bubbles:true}));
   },frame);
   await settled(frame)
 }
 async function settled(frame){
   await p.waitForFunction(n=>!v.seeking&&v.readyState>=2&&v.paused&&frameNo()===n&&!$('atPause').hidden,frame);
   assert.equal(await p.evaluate(()=>selected),timeline.findLastIndex(s=>s.start<=frame));
 }
 // Arrow keys on the range input advance a frame. Crossing a chapter
 // boundary must also update the experiment target.
 await seekFrame(timeline[chapter(30)].start-1);
 await p.locator('#seek').press('ArrowRight');await settled(timeline[chapter(30)].start);
 await p.locator('#seek').press('ArrowLeft');await settled(timeline[chapter(30)].start-1);
 await click('#next');await p.waitForFunction(i=>!v.paused&&selected===i,chapter(30));
 await click('#prev');await p.waitForFunction(i=>!v.paused&&selected===i,chapter(30)-1);
 await click('#play');await p.waitForSelector('#copyFrame');
 console.log('22 chapter seeks, frame stepping, playback rate, loop, chapter hold, fullscreen and layout OK');
 const expected={
   pair12:'502.00',pair4:'504.00',delay:'350.00',return:'720.00',gates:'9.84',
   conv:'0.568',phase:'502',polarity:'0.7544',phaseGrid:'87 / 108',dual:'16384',
   padding:'0.05052',aliasing:'0.283932',holdout:'0.40',noaa:'67.31 m',scatter:'强峰变化',
   quad:'9.84 ms',seam:'8192'
 };
 const routes=new Set(timeline.map(s=>s.route));
 assert.equal(routes.size,18);
 assert.deepEqual([...routes].sort(),['campus',...Object.keys(expected)].sort());
 // E and the pause button replace the dock document. Wait for the new
 // document's live-reading handshake before using its local selectors.
 async function enter(key,frame,trigger){
   await settled(frame);
   if(trigger==='#proofJump')await click('#more17');
   if(trigger.startsWith('#'))await click(trigger);else await p.keyboard.press(trigger);
   await p.waitForSelector('#dock iframe:not([hidden])');
   await p.waitForFunction(()=>$('live15').textContent!=='正在重算…');
   const lab=await (await p.locator('#dock iframe:not([hidden])').elementHandle()).contentFrame();
   const loc=new URL(lab.url());
   assert.equal(loc.protocol,'file:');
   assert.equal(loc.hash,'#'+key);
   assert.equal(loc.searchParams.get('lesson'),String(frame));
   assert.equal(ctx.pages().length,1);
   assert.equal(await p.locator('#dock iframe:not([hidden])').count(),1);
   assert.equal(await lab.locator('#resumeLecture').count(),0);
   assert(await p.evaluate(f=>v.paused&&frameNo()===f&&$('stage').inert&&$('screen').classList.contains('working'),frame));
   return lab
 }
 async function back(lab,frame,button=false){
   if(button)await click('#back15');else await lab.locator('body').press('r');
   await p.waitForSelector('#dock',{state:'hidden'});
   await settled(frame);
   assert(await p.evaluate(()=>!$('stage').inert&&!$('screen').classList.contains('working')));
   assert.equal(ctx.pages().length,1)
 }
 await seekFrame(0);
 const coast=await enter('campus',0,'#copyFrame');
 await coast.waitForFunction(()=>ocean?ocean.ready&&document.body.matches('.onCampus.focus'):cameraView===2);
 await back(coast,0,true);
 console.log('Campus dock, original frame 0 and button return OK');
 // Remaining routes must compute offline on a computer without WebGL.
 await ctx.addInitScript(()=>{
   const get=HTMLCanvasElement.prototype.getContext;
   HTMLCanvasElement.prototype.getContext=function(type,...rest){return /webgl/.test(type)?null:get.call(this,type,...rest)}
 });
 for(const key of routes){
   if(key==='campus')continue;
   const frame=(key==='quad'?timeline.find(s=>s.k===35):key==='pair4'?timeline.findLast(s=>s.route===key):timeline.find(s=>s.route===key)).start;
   await seekFrame(frame);
   assert((await p.getAttribute('#practice','href')).endsWith('#'+key));
   if(key==='conv')await p.locator('#seek').focus();
   const lab=await enter(key,frame,['conv','quad','seam','holdout'].includes(key)?'e':'#copyFrame');
   const text=await lab.evaluate(key=>{
     if(key==='delay'||key==='return')return document.querySelector('tr.echo-active')?.innerText;
     if(key==='scatter')return document.querySelector('#figTabs .selected')?.innerText;
     if(key==='quad')return $('qValue')?.innerText;
     if(key==='seam')return $('rsPad')?.value;
     return (document.querySelector('dialog[open]')||$('results'))?.innerText
   },key);
   if(!text?.includes(expected[key]))err.push(key+' failed: '+text?.slice(0,460));
   if(key==='phase')assert.equal(await lab.inputValue('#phaseGap'),'4');
   if(key==='quad')assert.equal(await lab.inputValue('#qSlider'),'9.84');
   if(key==='polarity')assert.equal(await lab.getAttribute('[data-polarity="0"]','aria-pressed'),'true');
   await back(lab,frame);console.log('Route',key,frame,text?.slice(0,32))
 }
 // Prediction is a separate action now. Exact-frame replay must not
 // reopen the question or clear the value captured at the selected frame.
 const four=timeline[chapter(35)].start;
 await seekFrame(four);
 const quiz=await enter('quad',four,'q');
 await quiz.waitForSelector('#ctrlPrompt:visible');
 assert(await quiz.locator('#ctrlBody').isHidden());
 await quiz.click('[data-answer="2"]');
 assert(await quiz.locator('#ctrlBody').isVisible());
 assert((await quiz.innerText('#ctrlFeedback')).includes('5 个'));
 await back(quiz,four);
 for(const [sec,key] of [[point(27,4),'transfer'],[point(28,4),'cross'],[point(37,8),'split'],[106,'transfer'],[221,'split']]){
   const frame=Math.round(sec*rate);
   await seekFrame(frame);
   const lab=await enter(key,frame,sec<200?'d':'#proofJump');
   await lab.waitForSelector('#proof12[data-test="'+key+'"]');
   await back(lab,frame);
   console.log('D / R',key,frame,'OK')
 }
 await p.goto(entry+'#at-1234');await p.reload();await settled(1234);
 await click('#desk');await p.waitForSelector('#station',{state:'attached'});
 assert.equal(await p.locator('#resumeLecture').count(),0);assert.deepEqual(err,[]);
 // Work in an isolated temporary directory. The user's film is never renamed.
 if(!preview){
   const tmp=fs.mkdtempSync(path.join(output,'release-name-'));
   const local=path.join(tmp,path.basename(file)),other=path.join(tmp,'-V18.0-.-2K60.mp4');
   try{
     fs.copyFileSync(file,local);
     const alt=path.join(target,path.basename(other));
     const full=path.join(target,'深海回响-V18.0-五分钟宣传片-2K60.mp4');
     fs.linkSync(fs.existsSync(full)?full:alt,other);
     const testPage=await ctx.newPage();
     await testPage.goto(url.pathToFileURL(local).href+'#at-9522');
     await testPage.waitForFunction(()=>v.duration===300&&v.paused&&!v.seeking&&frameNo()===9522);
     assert(await testPage.locator('#missing').isHidden());
     await testPage.keyboard.press('Space');
     await testPage.waitForFunction(()=>!v.paused&&v.currentTime>158.8);
     await testPage.goto('about:blank');
     fs.unlinkSync(other);
     await testPage.goto(url.pathToFileURL(local).href+'#show');
     await testPage.waitForSelector('#missing',{state:'visible'});
     await testPage.close();
     console.log('PASS GitHub name, resume at 9522, play, missing file fallback')
   }finally{
     for(const tmpFile of [other,local])if(fs.existsSync(tmpFile))fs.unlinkSync(tmpFile);
     fs.rmdirSync(tmp)
   }
 }
 assert.deepEqual(err,[]);
 console.log('18 routes, predictions, 5 comparison jumps, timeline recovery and offline mode passed')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
