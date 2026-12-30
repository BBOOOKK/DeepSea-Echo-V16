// Offline physics and UI regression. No student responses are required or saved.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const close=(x,y,eps=1e-10)=>assert(Math.abs(x-y)<eps,`${x} differs from ${y}`);
const gain=d=>.95/(1+d/520);
function pulse(n,phi=0){
 return Array.from({length:n},(_,i)=>(.5-.5*Math.cos(2*Math.PI*i/(n-1)))*Math.cos(2*Math.PI*i/8+phi*Math.PI/180))
}
const dot=(x,y,lag=0)=>x.reduce((s,v,j)=>s+v*(y[j-lag]||0),0);
function reference(n,reverse=false,d=504){
 const x=pulse(n),e=dot(x,x);
 return Array.from({length:257},(_,j)=>{
   const a=gain(500)*dot(x,x,j-96)/e,b=(reverse?-1:1)*gain(d)*dot(x,x,j-(16*d-7904))/e;
   return [a,b,a+b]
 })
}
function sweep(n,d,spacings){
 const rows=reference(n,false,d),rank=rows.map(r=>Math.round(1e11*r[2]));
 const candidates=rank.map((_,j)=>j).filter(j=>rows[j][2]>.12&&rank[j]>rank[j-1]&&rank[j]>=rank[j+1])
   .sort((a,b)=>rank[b]-rank[a]||a-b);
 return spacings.map(guard=>{
   const keep=[];
   for(const j of candidates)if(keep.every(k=>100*Math.abs(k-j)>Math.round(guard*100)*12))keep.push(j);
   return keep.sort((a,b)=>a-b).map(j=>(7904+j)/16)
 })
}
(async()=>{
 const home=pathToFileURL(path.resolve(process.argv[2]||'../深海回响-V18.0-2K离线演示.html')).href;
 const dir=path.resolve(process.argv[3]||'qa/lab18');fs.mkdirSync(dir,{recursive:true});
 const browser=await chromium.launch({headless:true,channel:process.env.ECHO_BROWSER||(process.platform==='win32'?'msedge':'chrome')});
 try{
   const viewport={width:1366,height:768};
   const p=await browser.newPage({viewport,offline:true,reducedMotion:'reduce'}),errors=[];
   p.setDefaultTimeout(40000);p.on('pageerror',e=>errors.push(e.message));
   p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
   await p.addInitScript(()=>{const old=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...args){return /webgl/.test(t)?null:old.call(this,t,...args)}});
   const visit=async route=>{
     await p.goto('about:blank');await p.goto(home+'#'+route);await p.waitForSelector('#dlg[open]');
     if(await p.isVisible('#ctrlPrompt'))await p.click('#ctrlPredict')
   };
   const snap=async name=>{await p.mouse.move(2,2);await p.waitForTimeout(100);await p.screenshot({path:path.join(dir,name+'.jpg'),quality:96})};
   const fit=async name=>{
     for(const [width,height] of [[1280,720],[1024,768],[390,844],[320,700],[1366,768]]){
       await p.setViewportSize({width,height});await p.waitForTimeout(125);
       const [dw,dh]=await p.locator('#dlg').evaluate(e=>[e.scrollWidth-e.clientWidth,e.scrollHeight-e.clientHeight]);
       assert(dw<=2&&(width<1024||dh<=2),[name,width,dw,dh].join(' '));
       if(width===390&&name==='sum18')await snap(name+'-390')
     }
   };
   await visit('quad');await p.click('#wall13');await p.click('#sum18');await fit('sum18');
   const results=await p.evaluate(()=>{
     const frames=echoGates();
     return [frames[0],frames[1],echoPolarity(-1)].map((q,i)=>{
       const z=echoContributions18(frames[i===1?1:0],i===2);
       return Array.from(z.a,(a,k)=>[a,z.b[k],z.total[k],q.score[7904+k]])
     })
   });
   for(const [i,series] of results.entries()){
     const ref=reference(i===1?48:144,i===2);
     series.forEach(([a,b,s,d],j)=>{close(a,ref[j][0]);close(b,ref[j][1]);close(s,ref[j][2]);close(d,s)});
     await p.click('[data-echo18="'+i+'"]');
     for(const j of [0,2,1]){
       await p.click('[data-goto18="'+j+'"]');
       const v=await p.locator('#add18').evaluate(e=>({...e.dataset}));
       assert.equal(+v.sample,8000+32*j);
       [v.a,v.b,v.sum].forEach((x,k)=>close(+x,ref[96+32*j][k]))
     }
     await snap(['sum18','short18','reverse18'][i]);
     console.log('502 m ·',i,ref[128].map(x=>x.toFixed(9)).join(' '));
     if(i===0)assert.equal(Math.max(...ref.map(r=>r[2])),ref[128][2]);else assert(ref[128][2]<.12)
   }
   await p.locator('#quadCursor').press('ArrowRight');assert.equal(await p.getAttribute('#add18','data-sample'),'8033');
   await p.click('#qLock');await p.click('#challenge16');await fit('scan18');await snap('scan18');
   const box=await p.locator('#scan18').boundingBox();
   await p.mouse.click(box.x+box.width/7,box.y+box.height/2);
   close(+await p.inputValue('#qSlider'),4,.01);await p.click('#sum18');
   assert.equal(await p.inputValue('#quadCursor'),'8032');
   await visit('polarity');await p.click('[data-polarity="1"]');await p.click('#wall13');await p.click('#den17');await p.click('#tail17');await snap('cross18');
   assert.match(await p.innerText('#controlStats'),/0.700304/);
   await visit('seam');await p.click('[data-jump9="2"]');await p.click('#wall13');await p.click('#phase16');
   for(const [i,v] of [[6,8302],[4,8303],[3,8304]]){
     await p.click('[data-step10="'+i+'"]');
     const pad=await p.locator('#rsPad').evaluate(e=>({...e.dataset}));
     assert.equal(+pad.actual,v);assert.equal(+pad.fold,8304-v);assert.equal(+pad.phase,45);
     assert.match(await p.innerText('#rsMetrics'),v===8302?/1\.64e-4/:/＜10⁻¹⁰/);
     await snap('pad18-'+v)
   }
   const work=await p.evaluate(()=>{
     const signal=studySignal(96,6,1,0,3.5);
     return {
       scan:frozenTable(echoGates()[0])[2].map(row=>row[3].split(' ').map(Number)),
       peaks:Array.from({length:37},(_,n)=>studyRanked(signal.test.candidates,signal.truth,24+3*n,1).peaks),
       ratios:Array.from({length:8},(_,j)=>studySignal(96,3,1,j*45,9.84).ratio),
       errors:studyWrap(508,Array.from({length:13},(_,i)=>8264+i),45).cases.map(q=>[q.maxError,q.fold])
     }
   });
   const tx=pulse(96),a=gain(500),b=gain(503);
   work.ratios.forEach((r,i)=>{
     const y=pulse(96,45*i),e=a*a*dot(tx,tx)+b*b*dot(y,y);
     close(r,1+2*a*b*dot(tx,y,48)/e)
   });
   const padTx=pulse(144,45);
   work.errors.forEach(([err,fold],i)=>{
     assert.equal(fold,Math.max(0,8-i));
     close(err,Math.max(0,...padTx.slice(144-fold).map(x=>Math.abs(x*gain(508)))))
   });
   assert.deepEqual(work.scan,sweep(144,504,Array.from({length:701},(_,i)=>(300+i)/100)));
   assert.deepEqual(work.peaks,sweep(96,506,Array.from({length:37},(_,i)=>2+i/4)));
   assert.deepEqual(work.peaks.slice(29,31),[[500,507],[500,507.5]]);
   console.log('Transfer · 9.25, 9.50 ms',work.peaks.slice(29,31),'0°, 180°',work.ratios[0],work.ratios[4],'8270–8272',work.errors.slice(6,9));
   await visit('holdout');await p.evaluate(()=>holdout15(.7,'blank'));
   assert.match(await p.innerText('#detail18'),/12 \/ 37 = 32.43%.*1 \/ 6/);await snap('cargo18');
   await p.click('#remove18');assert.match(await p.innerText('#detail18'),/25.*120.25/);await snap('background18');
   assert.equal(await p.locator('.rail11 .with11:visible').count(),0);
   assert.equal(await p.locator('.rail11 .without11:visible').count(),25);
   await p.click('#remove18');assert.equal(await p.locator('.rail11 .with11:visible').count(),25);
   assert.deepEqual(errors,[]);console.log('PASS · 771 two-path samples, 701 + 37 gaps, cumulative energy, 8302–8304, Cargo41 and new transfer conditions')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
