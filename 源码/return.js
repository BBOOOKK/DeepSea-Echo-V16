// The lab remains a normal standalone page. Only a local classroom link
// requests a replay; the display values come from the same lab controls.
addEventListener('DOMContentLoaded',()=>{
 const q=new URLSearchParams(location.search),route=location.hash.slice(1),child=parent!==window;
 let frame=q.get('lesson');
 const direct=['spacing','energy','endpoint'].includes(route);
 if(direct)window.openCase14?.(route,{predict:q.get('predict')==='1'});
 if(route==='classroom')$('trial').click();
 if(route==='cohort')window.openCohort14?.();
 if(!/^\d{1,6}$/.test(frame||''))return;
 const tap=sel=>document.querySelector(sel)?.click();
 const input=(id,n)=>{$(id).value=n;$(id).dispatchEvent(new Event('input',{bubbles:true}))};
 const ask=p=>{if($('ctrlPredict')&&($('ctrlPredict').getAttribute('aria-pressed')==='true')!==p)$('ctrlPredict').click()};
 function medianPair(){
   const p=validation.profiles;
   const sorted=p.slice(1).map((r,i)=>({i,v:Math.abs(p[i].d-r.d)})).sort((a,b)=>a.v-b.v);
   const {i,v}=sorted[15],label='第 '+(i+1)+'、'+(i+2)+' 次发射　相差 '+v.toFixed(2)+' m';
   const panel=$('figures'),caption=$('figInfo');
   if(!panel?.open||!caption)return;
   // Leave the exported figure untouched. Highlight only its two source points.
   function mark(){
     if(!document.querySelector('#figTabs [data-figure="6"].selected'))return;
     const points=$('figView').querySelectorAll('circle[r="7.5"]');
     for(const j of [i,i+1]){
       if(!points[j])continue;
       points[j].setAttribute('stroke','#ffc477');points[j].setAttribute('stroke-width','6');
       points[j].setAttribute('r','13');points[j].dataset.ping=String(j+1)
     }
     caption.replaceChildren('中位数来自第 '+(i+1)+'、'+(i+2)+' 次发射　');
     for(const j of [i,i+1]){
       const b=document.createElement('button');
       b.textContent='第 '+(j+1)+' 次　'+p[j].d.toFixed(2)+' m';b.dataset.ping=String(j+1);
       b.title='打开对应的原始功率剖面';b.style.cssText='color:#93f2de;background:#123846;padding:3px 8px;margin:2px';
       b.onclick=()=>{
         $('real').click();$('vsea').click();input('vslide',j);
         $('vclose').focus({preventScroll:true})
       };
       caption.append(b)
     }
   }
   mark();
   new MutationObserver(mark).observe($('figView'),{childList:true});
   caption.title=label;
   const drawer=document.createElement('button');
   drawer.textContent='切换图表';drawer.setAttribute('aria-expanded','false');
   $('figTabs').hidden=true;drawer.onclick=()=>{
     $('figTabs').hidden=!$('figTabs').hidden;
     drawer.setAttribute('aria-expanded',String(!$('figTabs').hidden))
   };
   $('figClose').before(drawer)
 }
 function focusCargo(){
   const pair=$('pRails11')?.querySelector('.rail11'),peak=pair?.querySelector('.with11');
   if(!peak)return;
   const mate=[...pair.querySelectorAll('.without11')].find(i=>i.title===peak.title);
   if(!mate)return;
   for(const dot of [peak,mate]){
     dot.style.cssText+=';width:4px;box-shadow:0 0 0 2px #ffcd7e,0 0 13px 2px #ffd581;z-index:1';
     dot.dataset.echo='paired'
   }
   const label=document.createElement('span');label.id='paired17';label.style.color='#ffcd7e';
   label.textContent='　0.0 s　同位误报 '+peak.title;$('pTitle11').append(label)
 }
 function restore(params){
   const mode=params.get('show'),n=Number(params.get('at'));
   if(params.get('predict')==='1'&&!direct){ask(true);return}
   if(!mode)return;
   if(params.get('wall')==='1'&&$('wall13')?.getAttribute('aria-pressed')==='false')$('wall13').click();
   if(route==='gates'&&mode==='pulse'&&[0,1,2].includes(n))tap('[data-choice="'+n+'"]');
   if(route==='split'&&mode==='split'&&[0,1,2,3].includes(n))tap('[data-case12="'+n+'"]');
   if(route==='quad'&&mode==='four')tap('[data-answer="2"]');
   if(route==='quad'&&mode==='gap'&&n>=3&&n<=10){
     ask(false);if($('frozen11').hidden)$('qLock').click();
     input('qSlider',n);
     const audit=$('challenge16');
     if(audit&&(audit.getAttribute('aria-expanded')==='true')!==(params.get('audit')==='1'))audit.click()
   }
   if(route==='seam'&&mode==='pad'&&Number.isInteger(n)&&n>=8192&&n<=8304){
     ask(false);tap('[data-jump9="2"]');input('rsPad',n);
     if(($('phase16').getAttribute('aria-pressed')==='true')!==(params.get('phi')==='45'))$('phase16').click()
   }
   if(route==='polarity'&&['normal','reverse'].includes(mode)){
     ask(false);tap(mode==='reverse'?'[data-polarity="1"]':'[data-polarity="0"]');
     if(params.has('cursor'))window.cross16?.(Number(params.get('cursor')))
   }
   if(route==='phase'&&mode==='phase'&&n>=4&&n<=4.5)window.phase15(n);
   if(route==='phaseGrid'&&mode==='grid'){
     ask(false);tap('[data-highlight="'+(n===1?1:0)+'"]');
     tap('[data-cell][aria-label^="12 ms，4 m，"]')
   }
   if(route==='padding'&&mode==='padding'){ask(false);tap('[data-pad="0"]')}
   if(route==='aliasing'&&mode==='alias'){ask(false);tap('[data-fft8="0"]')}
   if(route==='holdout'&&window.holdout15(n,mode)&&mode==='blank')focusCargo();
   if(route==='noaa'&&mode==='ping'&&Number.isInteger(n)&&n>=1&&n<=32)input('vslide',n-1);
   if(route==='scatter'&&mode==='median')medianPair()
 }
 restore(q);
 function back(){
   if(child)parent.postMessage('echo15-back','*');
   else location.replace((location.pathname.endsWith('/index.html')?'../':'./')+'深海回响-V17.0-课堂播放.html#at-'+frame)
 }
 if(!child){
   const btn=document.createElement('button');btn.textContent='← 返回原帧';btn.id='resumeLecture';btn.onclick=back;
   (document.querySelector('dialog[open]')||document.querySelector('header')).prepend(btn)
 }
 function update(){
   if(!child)return;
   const a=$('rsPad'),b=$('qSlider'),g=$('phaseGap');
   const text=$('gateWidth')&&$('gateWidth').offsetWidth?'当前 '+$('gateWidth').value+' ms · '+(+$('gateLimit').value?$('gateLimit').value+' ms':'关闭'):a&&a.offsetWidth?'当前 '+(a.dataset.actual??a.value)+' 点　越界 '+(a.dataset.fold??Math.max(0,Number(a.max)-a.value))+' 点'+(Number(a.dataset.phase)?' · '+a.dataset.phase+'°':''):
    b&&b.offsetWidth?'当前 '+Number(b.value).toFixed(2)+' ms':g&&g.offsetWidth?'当前 '+(500+Number(g.value))+' m':
    $('crossCursor')&&$('crossCursor').offsetWidth?'积分至 n = '+(+$('crossCursor').value-8000)+'　C[n] / D全程 '+Number($('crossValue').dataset.normalized).toFixed(4):
    $('verify4')?.open?$('vnum').textContent:document.querySelector('[data-polarity][aria-pressed=true]')?.textContent||'';
   parent.postMessage({type:'echo15-live',frame,value:text},'*')
 }
 for(const ev of ['click','input','change'])document.addEventListener(ev,()=>requestAnimationFrame(update));
 window.addEventListener('message',e=>{
    if(e.source!==parent||!child)return;
    if(e.data?.type==='echo17-retime'&&['seam','polarity','quad'].includes(route)){
      const params=new URLSearchParams(e.data.query),f=params.get('lesson');
      if(!/^\d{1,6}$/.test(f||'')||Number(f)>=18000)return;
      frame=f;restore(params)
    }else if(e.data!=='echo15-wake')return;
    window.dispatchEvent(new Event('resize'));requestAnimationFrame(update)
 });
 const observed=$('crossValue');
 if(observed)new MutationObserver(update).observe(observed,{childList:true,subtree:true,characterData:true});
 requestAnimationFrame(update);
 document.addEventListener('keydown',e=>{
   if(e.ctrlKey||e.metaKey||e.altKey||e.isComposing||e.repeat||e.target.matches('textarea,input:not([type=range]):not([type=checkbox]),[contenteditable=true]'))return;
   if(e.code==='KeyR'){e.preventDefault();back()}
   if(child&&e.code==='KeyF'){e.preventDefault();e.stopImmediatePropagation();parent.postMessage('echo15-full','*')}
 },true)
});
