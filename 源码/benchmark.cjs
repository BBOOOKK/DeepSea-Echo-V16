const {chromium}=require("playwright-core"),url=require('url'),path=require('path'),fs=require('fs');
(async()=>{
 const [entry='index.html',prefix='bench',seconds='5',modes='0,3,1,31,30',canvas='2560x1440']=process.argv.slice(2);
 let [width,height]=canvas.split('x').map(Number);
 const b=await chromium.launch({channel:process.env.ECHO_BROWSER||(process.platform==='win32'?'msedge':'chrome'),headless:true}),p=await b.newPage({viewport:{width,height}});
 p.on('pageerror',e=>console.error(e));p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,400))});
 await p.context().setOffline(true);
 await p.goto(url.pathToFileURL(path.resolve(entry)).href+'#main');await p.waitForTimeout(1200);
 const results=[];
 for(let m of modes.split(',')){
  const obs=await p.evaluate(async([m,seconds])=>{
    let k=Number(m[0]),q=m.length>1?Number(m[1]):2;
    if(m[0]==='C'){k=3;q=2;view(3);ocean.coast(+m[1])}else view(k);
    if($('levels'))$('levels').children[q].click();
    document.body.classList.toggle('focus',k===3||k===1);run(true);
    const gl=$('gl').getContext('webgl2');
    await new Promise(r=>setTimeout(r,1900));
    const samples=[],queue=[];let w=0,h=0;
    const paint=ocean.paint;
    let gpuDone=0,latency=[],maxPending=0;
    const start=performance.now();
    await new Promise(ok=>{
      ocean.paint=(...args)=>{
        paint(...args);
        let t=performance.now();
        samples.push(t);w=gl.drawingBufferWidth;h=gl.drawingBufferHeight;
        while(queue.length){
           let [sync,stamp]=queue[0],s=gl.clientWaitSync(sync,0,0);
           if(s!==gl.CONDITION_SATISFIED&&s!==gl.ALREADY_SIGNALED)break;
           gpuDone++;latency.push(t-stamp);gl.deleteSync(sync);queue.shift()
        }
        queue.push([gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0),t]);gl.flush();
        maxPending=Math.max(maxPending,queue.length);
        if(t-start>seconds*1000){ocean.paint=paint;ok()}
      }
    });
    for(let [s] of queue)gl.deleteSync(s);
    let delta=samples.slice(1).map((v,i)=>v-samples[i]).sort((a,b)=>a-b);
    return {mode:m,w,h,frames:samples.length,seconds:(samples.at(-1)-start)/1000,gpuDone,maxPending,fps:Math.round(1e4*delta.length/(samples.at(-1)-samples[0]))/10,p95ms:+delta[Math.floor(delta.length*.95)].toFixed(2),label:$('fps')?.textContent,renderer:$('gpu').title,fft:ocean.spectrum,sunError:ocean.sunError,mesh:ocean.model.details.blenderAsset,err:gl.getError()}
  },[m,+seconds]);
  if(!(obs.sunError<1e-6)||obs.mesh?.revision!=='17.0'||obs.mesh.triangles!==186155||obs.err||!obs.gpuDone||!obs.fps)throw Error(JSON.stringify(obs));
  console.log(obs);results.push(obs);fs.writeFileSync('qa/'+prefix+'.json',JSON.stringify(results,null,2))
 }
 await b.close()
})().catch(e=>{console.log(e);process.exit(1)})