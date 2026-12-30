const {chromium}=require('playwright-core'),assert=require('assert'),path=require('path'),url=require('url');
(async()=>{
 const out=path.resolve(process.argv[3]||'qa');require('fs').mkdirSync(out,{recursive:true});
 const b=await chromium.launch({channel:process.env.ECHO_BROWSER||(process.platform==='win32'?'msedge':'chrome'),headless:true});
 let p=await b.newPage({viewport:{width:1366,height:768}}),errs=[];
 p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,300))});
 p.setDefaultTimeout(18000);
 const src=url.pathToFileURL(path.resolve(process.argv[2]||'../深海回响-V18.0-2K离线演示.html')).href;
 await p.context().setOffline(true);
 await p.emulateMedia({reducedMotion:'no-preference'});await p.goto(src);await p.click('#glIntro');
 for(const [time,view,name] of [[2,3,'sunrise'],[10,3,'bow'],[15,1,'dive'],[19,1,'underwater']]){
   await p.waitForFunction(t=>film>=t,time,{timeout:36000});
   assert.strictEqual(await p.evaluate(()=>cameraView),view);
   await p.screenshot({path:out+'/'+name+'.jpg',quality:95})
 }
 await p.waitForFunction(()=>film===-1&&cameraView===0);
 console.log('22 s real-time opening OK');
 await p.waitForTimeout(950);
 let click=s=>p.click(s),snap=async n=>{await p.waitForTimeout(300);await p.screenshot({path:out+'/'+n+'.jpg',quality:94})};
 await click('#quality');await snap('tuner');await click('#levels button:nth-child(1)');await p.waitForFunction(()=>{
  const {clientWidth:w,clientHeight:h}=$('sea'),scale=Math.min(1600/w,900/h,3);
  return $('gl').width===Math.round(scale*w)&&$('gl').height===Math.round(scale*h)&&ocean.level===0
 });
 await click('#levels button:nth-child(2)');await click('#states button:nth-child(3)');await click('#basin');await click('#levels button:nth-child(3)');
 await click('#skies button:nth-child(3)');await click('#quality');await click('#rate');await click('#pause');await click('#results tr:nth-child(3)');await p.waitForTimeout(100);
 assert(await p.evaluate(()=>paused&&Math.abs(clock-.96)<.0001));await snap('pin');
 await click('#timeTab');await click('#detail');await click('#zoom');await click('#wave');await click('#reset');
 for(let i=0;i<5;i++)await p.selectOption('#preset',{index:i});
 await snap('three');await click('#reset');
 for(let id of ['guide','real','scope','lab','about','help']){
  if(['scope','lab','about','help'].includes(id)){
    await click('#more');
    if(!await p.isVisible('#'+id))await click('#moreList details:has(#'+id+') summary');
  }
  await click('#'+id);
  await p.waitForSelector('dialog[open]');await p.keyboard.press('Escape');await p.waitForTimeout(150)
 }
 for(let i=1;i<=4;i++){
  await click('#guide');await click('#nav16');
  const tab='#ctabs button:nth-child('+i+')';
  await click(tab);await p.waitForSelector('#catalog16',{state:'hidden'});
  assert.strictEqual(await p.locator('#subject16').textContent(),await p.locator(tab).textContent());
  await p.keyboard.press('Escape');await p.waitForSelector('#dlg',{state:'hidden'})
 }
 await click('#seaTab');for(let i of [2,3,4]){await click('#pickView');await click('.modes button:nth-child('+i+')')}
 await click('#focus');await p.waitForTimeout(3400);assert(await p.evaluate(()=>document.body.classList.contains('still')));await snap('immersive');
 await p.keyboard.press('Escape');assert(await p.evaluate(()=>!document.body.classList.contains('focus')));
 await click('#more');if(!await p.isVisible('#feature'))await click('#moreList details:has(#feature) summary');await click('#feature');await p.waitForTimeout(700);await click('#skip');
 await p.setViewportSize({width:2560,height:1440});
 await p.evaluate(()=>{light(0);view(0);setup(0);locateEcho(1)});
 await p.waitForTimeout(750);await p.mouse.move(1,1);await p.screenshot({path:out+'/control.png'});
 await p.evaluate(()=>{view(3);run(true);$('levels').children[3].click()});
 assert(await p.evaluate(()=>ocean.level===3));
 await click('#focus');
 await p.waitForTimeout(3450);
 for(let i=0;i<5;i++){
   await p.evaluate(i=>{if(i===1)light(1);if(i===3)light(2);if(i===4)light(0);
    document.querySelectorAll('#stations button:not(#fly)')[i].click()},i);
   await p.waitForTimeout(1700);await snap('final'+i)
 }
 await p.keyboard.press('Escape');await p.evaluate(()=>view(0));
 await p.setViewportSize({width:390,height:844});await click('#quality');await snap('narrow');
 await click('#quality');await click('#real');await snap('narrowData');
 console.log('WebGL:',await p.evaluate(()=>$('gl').getContext('webgl2').getError()),'Errors:',errs);
 assert.strictEqual(errs.length,0);assert.strictEqual(await p.evaluate(()=>$('gl').getContext('webgl2').getError()),0);
 await b.close();
})().catch(e=>{console.error(e);process.exit(1)})
