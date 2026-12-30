const icons={
 cube:'M12 2 3 7v10l9 5 9-5V7L12 2ZM3 7l9 5 9-5M12 12v10M7 5l9 5',
 split:'M3 4h18v16H3zM3 13l4-3 6 5 3-4 5 3M7 4v3m5-3v3m5-3v3',
 water:'M2 7q2-3 5 0t5 0 5 0 5 0M2 12q2-3 5 0t5 0 5 0 5 0M2 17q2-3 5 0t5 0 5 0 5 0',
 ship:'M3 14l9-4 9 4-3 5H6l-3-5ZM6 12V7h12v5m-8-5V4h4v3m-2 3v8M3 22h18',
 osc:'M2 12h4l3-9 4 18 3-12 2 3h4',
 radar:'M21.2 8.2A10 10 0 1 1 16 2.8M18 11a6 6 0 1 1-6-5M12 12 21 3M12 13a1 1 0 1 0 0-2 1 1 0 1 0 0 2',
 grid:'M3 4h18v16H3zM3 9h18M9 9v11m6-11v11M3 15h18',
 book:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
 play:'M6 3.8 20 12 6 20.2Z',pause:'M8 5v14M16 5v14',
 restart:'M3 5v6h6M3.2 11A9 9 0 1 1 6 19',reset:'M3 12h5m8 0h5M12 3v5m0 8v5M5 12a7 7 0 1 0 14 0 7 7 0 1 0-14 0',
 focus:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6M8 12h8',
 exit:'M9 3v6H3m12-6v6h6m0 6h-6v6m-6 0v-6H3',
 expand:'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6M4 4l6 6m4 4 6 6',
 tune:'M3 6h4m4 0h10M3 12h11m4 0h3M3 18h5m4 0h9M7 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0m7 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0m-6 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
 noise:'M3 10v4m4-8v12m5-15v18m5-13v8m4-6v4',
 ping:'M12 13a1 1 0 1 0 0-2 1 1 0 1 0 0 2M8 8a6 6 0 0 0 0 8m8-8a6 6 0 0 1 0 8M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14',
 download:'M4 15v5h16v-5M12 3v12m-5-5 5 5 5-5',
 dawn:'M2 17h20M5 21h14M6 17a6 6 0 0 1 12 0M3 9l2 2m14 0 2-2M12 7V2M9 5l3-3 3 3',
 sun:'M7 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5',
 moon:'M20.7 14a9 9 0 1 1-11-11A9 9 0 0 0 20.7 14Z',
 target:'M3 12a9 9 0 1 1 18 0 9 9 0 1 1-18 0M8 12a4 4 0 1 1 8 0 4 4 0 1 1-8 0M12 1v5m0 12v5M1 12h5m12 0h5',
 conv:'M1 18h3V6h9v12h10M2 17Q7 17 10 10t6 0 6 7',fft:'M2 19V9m4 10V5m4 14v-7m4 7V3m4 16V7m4 12v-4',
 filter:'M2 18h4q2 0 2-6t2-6h4q2 0 2 6t2 6h4',
 twin:'M2 18h2L8 5l4 13 4-13 4 13h2'
};
function svgIcon(k){return '<svg aria-hidden="true" class="glyph" viewBox="0 0 24 24"><path d="'+icons[k]+'"/></svg>'}
function mountConsole(){
 document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',svgIcon(el.dataset.icon)));
 $('saveRead').onclick=()=>$('save').click();
 const menus=[['more','moreList'],['quality','tuner'],['pickView','cameraModes']];
 function closeAll(){
  for(let [id,menu] of menus){$(id).setAttribute('aria-expanded','false');$(menu).hidden=true}
 }
 for(let [id,menu] of menus)$(id).onclick=()=>{
   let open=$(menu).hidden;closeAll();
   $(id).setAttribute('aria-expanded',String(open));$(menu).hidden=!open;
 };
 document.addEventListener('click',e=>{if(!e.target.closest('.menuWrap')||e.target.closest('#moreList button,#cameraModes button,#immersive'))closeAll()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menus.some(([,m])=>!$(m).hidden)){e.stopImmediatePropagation();
    const section=$('moreList').querySelector('details[open]');
    if(!$('moreList').hidden&&section){section.open=false;section.querySelector('summary').focus();return}
    const trigger=menus.find(([,m])=>!$(m).hidden);closeAll();$(trigger[0]).focus()}},true);
 function setQuality(i){
   if(!ocean)return;
   ocean.quality(i);$('qualityName').textContent=['轻量','高帧率','2K','电影级'][i];
   $('gpuHint').textContent=['降低分辨率，使用简化波形。','随负载调整分辨率，优先保持流畅。','按视窗比例渲染，最高 2560 × 1440。','加强海面反射与光影细节，适合独显或高性能设备。'][i]+(ocean.spectrum&&i!==0?(i>=2?' 三尺度 GPU 波浪。':' 单尺度 GPU 波浪。'):'');
   sessionStorageSafe.set('quality',i);
 }
 for(let [id,apply] of [['levels',setQuality],['states',i=>{ocean?.sea(i);sessionStorageSafe.set('sea',i)}]]){
   const btns=[...$(id).children];
   btns.forEach((b,i)=>b.onclick=()=>{btns.forEach((other,j)=>{other.classList.toggle('chosen',i===j);other.setAttribute('aria-pressed',String(i===j))});apply(i)});
   let previous=+sessionStorageSafe.get(id==='levels'?'quality':'sea',id==='levels'?2:1);
   (btns[previous]||btns[1]).click()
 }
 $('meter').onchange=()=>{$('fps').hidden=!$('meter').checked;sessionStorageSafe.set('fps',+$('meter').checked)};
 $('meter').checked=!!+sessionStorageSafe.get('fps',0);$('meter').onchange();
 $('rate').onclick=()=>{let rates=[.1,.2,.5,1];rate=rates[(rates.indexOf(rate)+1)%4];$('rate').textContent=rate+'×'};
 $('progress').oninput=e=>seek(+e.target.value/1000);
 $('focus').onclick=()=>{let on=document.body.classList.toggle('focus');$('focus').innerHTML=svgIcon(on?'exit':'focus')+(on?'<span>返回控制台</span>':'');$('focus').title=on?'退出沉浸':'沉浸演示';$('focus').setAttribute('aria-label',$('focus').title);window.scrollTo(0,0);rev++};
 for(let [id,,,,,,unit] of controls){
   let el=$(id);
   el.insertAdjacentHTML('afterend','<div class="bounds"><span>'+el.min+' '+unit+'</span><span>'+el.max+' '+unit+'</span></div>');
 }
 let idle;
 function wake(){
   document.body.classList.remove('still');clearTimeout(idle);
   if(document.body.classList.contains('focus'))idle=setTimeout(()=>{
     if(document.body.classList.contains('focus')&&!document.querySelector('[aria-expanded=true]'))document.body.classList.add('still')
   },3050);
 }
 for(const e of ['pointermove','pointerdown','keydown','wheel'])document.addEventListener(e,wake,{passive:true});
 $('focus').addEventListener('click',wake);
 $('waveHint').textContent='点击波形或结果行定位回波';
 document.addEventListener('fullscreenchange',()=>{
   const full=!!document.fullscreenElement;
   $('full').innerHTML=svgIcon(full?'exit':'expand');
   $('full').title=full?'退出全屏':'全屏展示';
   $('full').setAttribute('aria-label',$('full').title)
 });
}
const sessionStorageSafe={
 get(k,base){try{return sessionStorage.getItem('echo80.'+k)??base}catch{return base}},
 set(k,v){try{sessionStorage.setItem('echo80.'+k,v)}catch{}}
};
function seek(sec){$('results').querySelector('.echo-active')?.classList.remove('echo-active');$('arrivals').querySelector('.active')?.classList.remove('active');run(false);clock=Math.min(1.5,Math.max(0,sec));rev++;window.measurePick?.(clock*1000);updateReadout(true)}
let rate=.2,plotStart=0,stamp0=0,renderFrames=0;
function afterDraw(now){
 if(!$('station').clientWidth)$('timer').textContent=Math.round(clock*1000)+' / 1500 ms';
 const bar=$('progress');bar.value=Math.round(clock*1000);bar.style.setProperty('--pct',clock/1.5*100+'%');
 const c=$('wave'),w=c.clientWidth,h=c.clientHeight;
 const {l:left,W,sy}=traceLayout(w,h),rel=(clock*1000-plotStart)/plotSpan,mark=$('syncLine');
 mark.hidden=frequencyMode||rel<0||rel>1;if(frequencyMode)plotFrequency(false,now);
 updateReadout(false);
 if(!paused){$('arrivals').querySelector('.active')?.classList.remove('active');$('results').querySelector('.echo-active')?.classList.remove('echo-active')}
 if(!mark.hidden){mark.style.left=(100*(left+rel*W)/Math.max(1,w))+'%';mark.style.top=sy+'px'}
 let d=now-stamp0;
 if(d>1350||d<=0||paused){stamp0=now;renderFrames=0}
 else renderFrames++;
 if(d>750||paused||stamp0===now||$('raster').textContent!==$('gl').width+' × '+$('gl').height){
   const fps=d>0?Math.round(renderFrames*1000/d):0;
   let size=$('gl').width+' × '+$('gl').height;
   $('raster').textContent=size;
   if(!fps&&!paused&&d>1350)$('fps').textContent='';else if(fps||paused)$('fps').textContent=(cameraView===2?'2D':size)+'　'+(paused?'已暂停':fps+' FPS');
   $('focusReadout').textContent=$('fps').hidden?'':$('fps').textContent;
   if(fps&&d>750&&cameraView!==2&&film<0&&!document.hidden)ocean?.pace(fps);
   renderFrames=0;stamp0=now;
 }
}
function isPresenting(){return document.body.classList.contains('presenting')}
function renderLesson(){
 if(!frame)return;
 const cfg=config(),pair=$('preset').selectedIndex===2;
 const hit=frame.truth[echoIndex]?.hit||frame.truth.find(t=>t.hit)?.hit;
 const sample=$('sampleInfo');
 const id=unresolvedTie()?'单峰':hit?'ABC'[hit.id]:'';
 const time=hit?(hit.i/12).toFixed(2):'—',range=hit?hit.d.toFixed(2):'—';
 sample.innerHTML=pair?'<span>4　只放宽筛峰条件</span><strong>四组对照 ↗</strong>':
  hit?id+' · '+time+' ms　→　'+range+' m <strong>R = cτ / 2</strong>':'尚无匹配回波 <strong>R = cτ / 2</strong>';
 sample.title=pair?'查看四组对照，比较长脉冲下放宽筛峰条件的结果':'定位所选峰，切换课堂公式';
 if(!isPresenting())return;
 const title=$('lessonTitle'),number=$('lessonValue'),formula=$('lessonEquation'),note=$('lessonSummary');
 if(pair){
  const gap=Math.abs(targets[0].d-targets[1].d);
  const delta=gap*2000/cfg.speed;
  const gate=(cfg.widthMs*gateRatio(cfg)).toFixed(2);
  title.textContent='候选峰 '+frame.candidates.length+' 个';
  number.textContent='保留 '+frame.hits.length+' 个峰';
  formula.textContent='Δτ = 2 ΔR / c = '+delta.toFixed(2)+' ms';
  note.replaceChildren(...['脉宽 '+cfg.widthMs+' ms','最小峰距 '+gate+' ms','±1 m 命中 '+frame.truth.filter(t=>t.hit).length+'/2'].map(text=>{const span=document.createElement('span');span.textContent=text;return span}));

 }else{
  title.textContent=unresolvedTie()?'未分开的单峰斜距':hit?'目标 '+'ABC'[hit.id]+' 的估计斜距':'尚无匹配的回波';
  number.textContent=hit?hit.d.toFixed(2)+' m':'—';
  formula.textContent=hit?'R = '+cfg.speed+' × '+(hit.i/F).toFixed(6).replace(/0{1,3}$/, '')+' ÷ 2':'R = cτ / 2';
  note.textContent=hit?'声速 '+cfg.speed+' m/s　往返 '+(hit.i/12).toFixed(2)+' ms':'调整脉宽或切换实验预设'
 }
}
function mountDesk(){
 const button=$('present');
 $('research').onclick=()=>{if(isPresenting())button.click()};
 $('immersive').onclick=()=>$('focus').click();
 $('sampleInfo').onclick=()=>{
  if($('preset').selectedIndex===2){course(5,true);return}
  const t=frame.truth[echoIndex]?.hit||frame.truth.find(t=>t.hit)?.hit;
  if(t)locateEcho(t.id);
  button.click()
 };
 button.onclick=()=>{
  const on=document.body.classList.toggle('presenting');
  button.setAttribute('aria-pressed',on);
  $('research').setAttribute('aria-pressed',!on);
  $('paramTitle').textContent=on?'课堂推演':'实验设置';
  button.title=on?'返回完整控制台（P）':'放大实验读数与公式（P）';
  plots();window.scrollTo(0,0)
 };
 document.addEventListener('keydown',e=>{
  if(e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.target.closest('input,select,textarea,[contenteditable]')||
     film>=0||document.body.classList.contains('focus')||document.querySelector('dialog[open]'))return;
  if(e.key.toLowerCase()==='p')button.click()
 });
 mountSnapshots();
 mountViewTabs()
}


// A single analysis canvas is reused for both domains. The sea can be
// restored next to it with one toggle, keeping the original time cursor.
function mountViewTabs(){
 const tabs=['seaTab','timeTab','freqTab'],scope=$('researchDesk'),join=$('joinTab');
 const split=()=>scope.classList.contains('joined');
 const timeline=scope.querySelector('.hud'),mooring=$('station').querySelector('.view');
 function panel(i,chosen=true){
   scope.dataset.panel=i;
   if(i&&chosen)setDomain(i===2);
   tabs.forEach((id,k)=>$(id).setAttribute('aria-pressed',String(k===i)));
   join.hidden=!i;
   $('station').inert=!!i&&!split()&&!document.body.classList.contains('focus')&&!document.body.classList.contains('film');
   $('timePanel').inert=!i;
   // One timeline and one cursor for the sea, wave, and linked views.
   const target=i&&!split()?$('timePanel'):mooring;
   if(timeline.parentElement!==target)target.append(timeline);
   if(i){plots();updateReadout(true)}
   rev++
 }
 const now=()=>Number(scope.dataset.panel);
 tabs.forEach((id,i)=>$(id).onclick=()=>panel(i));
 join.onclick=()=>{
   scope.classList.toggle('joined');join.setAttribute('aria-pressed',String(split()));
   join.textContent=split()?'收起海域':'联看海域';panel(now(),false)
 };
 $('extraInputs').onclick=()=>{
   const on=$('settings').classList.toggle('unfolded');
   $('extraInputs').setAttribute('aria-expanded',String(on))
 };
 for(const key of ['liveDesk','observatory'])$(key).addEventListener('click',()=>panel(0));
 $('snapshot').addEventListener('click',()=>{if(!now())panel(frequencyMode?2:1,false)});
 for(const key of ['preset','compare','reset'])$(key).addEventListener(key==='preset'?'change':'click',()=>{
   if(now()===2&&!frequencyMode)panel(1,false);
   if($('preset').selectedIndex===2)panel(1);
   else if(!now())panel(0,false)
 });
 $('cohortDesk').onclick=()=>openCohort14();
 new MutationObserver(()=>{
   if(now()&&now()!==1+Number(frequencyMode))panel(1+Number(frequencyMode),false)
 }).observe($('timePanel'),{attributes:true,attributeFilter:['class']});
 new MutationObserver(()=>{
   $('station').inert=!!now()&&!split()&&!document.body.classList.contains('focus')&&!document.body.classList.contains('film')
 }).observe(document.body,{attributes:true,attributeFilter:['class']});
 panel(['#pulse','#return','#delay','#pair12','#pair4'].includes(location.hash)?1:0)
}
