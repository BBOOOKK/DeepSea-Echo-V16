// 可选。用控制台的实时 WebGL 场景重拍横幅，保留默认已随包保存的主图。
const {chromium}=require('playwright-core');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch({channel:process.env.ECHO_BROWSER||(process.platform==='win32'?'msedge':'chrome'),headless:true});
 try{
  const p=await b.newPage({viewport:{width:1920,height:1080},offline:true,reducedMotion:'reduce'});
  await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
  await p.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href+'#film');
  await p.waitForFunction(()=>ocean?.ready,null,{polling:100,timeout:30000});
  const data=await p.evaluate(()=>{
   window.cleanFeed=true;
   const ctx=document.createElement('canvas').getContext('2d');
   ctx.canvas.width=2560;ctx.canvas.height=784;
   film=6.95;lightMode=1;cameraView=3;
   window.movieCamera=(cam,sy,aspect,u,v)=>{
    cam.position.set(75+u,56,394+v);cam.lookAt(-62+u,24,25+v);
    cam.fov=2*Math.atan(1/(2*aspect*.99))*180/Math.PI
   };
   ocean.quality(3);ocean.paint(ctx,2560,784,8.6,false,true);
   ctx.drawImage($('gl'),0,0,2560,784);
   return ctx.canvas.toDataURL('image/jpeg',.99)
  });
  fs.writeFileSync(process.argv[2]||path.join(__dirname,'场景重拍.jpg'),Buffer.from(data.split(',')[1],'base64'))
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
