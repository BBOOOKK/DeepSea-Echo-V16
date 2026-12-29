const {chromium}=require('playwright-core'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch({channel:process.env.ECHO_BROWSER||(process.platform==='win32'?'msedge':'chrome'),headless:true});
 try{
  const p=await b.newPage({viewport:{width:2246,height:3179},offline:true});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  p.on('requestfailed',r=>errors.push('资源未加载 '+r.url()));
  await p.goto(pathToFileURL(path.join(__dirname,'成果展板.html')).href);
  await p.emulateMedia({media:'print'});
  await p.evaluate(()=>document.fonts.ready);
  const boxes=await p.evaluate(()=>Array.from(document.querySelectorAll('header,section,footer')).map(e=>{
   const box=e.getBoundingClientRect(),f=n=>(n*25.4/96).toFixed(2);
   const low=Math.max(...Array.from(e.children).map(x=>x.getBoundingClientRect().bottom));
   return [e.id||e.tagName,f(box.top),f(box.bottom),f(low)]
  }));
  console.table(boxes);
  for(let i=0;i<boxes.length;i++){
   const [name,top,bottom,last]=boxes[i],next=+(boxes[i+1]?.[1]||841);
   if(+last>next+.1||+bottom>next+(i===0?1:.1))throw Error(name+' 内容越过下一区域边界，请调整字号或间距。')
  }
  const filled=await p.evaluate(()=>['both16','tail16','energy15','matrix','ratios','split','clips','empty12','med','delta'].every(id=>document.getElementById(id)?.innerHTML.length>0));
  if(!filled||errors.length||await p.locator('#matrix rect').count()!==48||await p.locator('#matrix [data-hits="2"]').count()!==36||await p.locator('#ratios path').count()!==2||await p.locator('#split path').count()!==1||await p.locator('.chart').count()!==4||await p.locator('#gridplot rect').count()!==108)throw Error(errors.join(',')||'数据图不完整');
  const counts=await p.evaluate(()=>[...document.querySelectorAll('#gridplot rect')].reduce((a,x)=>{const c=x.getAttribute('fill');a[c]=(a[c]||0)+1;return a},{}));
  if(counts['#007b75']!==58||counts['#ce673b']!==7||counts['#c3d3d8']!==43)throw Error('匹配矩阵计数有误');
  const labels=await p.evaluate(()=>['energy15','clips','empty12','med','delta'].map(id=>document.getElementById(id).textContent));
  if(JSON.stringify(labels)!=='["1.2456 降到 0.7544","24","0","66.86 m 和 59.63 m","14.92 m"]')throw Error('检查展板统计量');
  if((await p.textContent('#both16'))!=='701 档中有 100 档双命中'||(await p.textContent('#tail16'))!=='0.000164')throw Error('请核对候选峰扫描和卷积末端样本');
  const classes=await p.locator('.chart').evaluateAll(els=>els.map(el=>['hit','fp'].map(name=>el.querySelectorAll('[data-class="'+name+'"]').length)));
  if(JSON.stringify(classes)!=='[[0,1],[2,3],[1,0],[2,0]]')throw Error('展板峰位颜色和配对不符 '+JSON.stringify(classes));
  const pdf=await p.pdf({preferCSSPageSize:true,printBackground:true,displayHeaderFooter:false});
  const pages=pdf.toString('latin1').match(/\/Type\s*\/Page\b/g);
  if(pages?.length!==1)throw Error('请检查 A1 版面和分页设置');
  fs.writeFileSync(process.argv[2]||path.resolve(__dirname,'../../成果展板.pdf'),pdf)
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

