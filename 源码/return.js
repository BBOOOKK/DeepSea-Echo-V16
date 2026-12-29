// Loaded by the standalone lab. A normal launch keeps the original layout.
addEventListener('DOMContentLoaded',()=>{
 const q=new URLSearchParams(location.search),frame=q.get('lesson'),route=location.hash.slice(1);
 const direct=['spacing','energy','endpoint'].includes(route);
 if(direct)window.openCase14?.(route,{predict:q.get('predict')==='1'});
 if(route==='classroom')$('trial').click();
 if(route==='cohort')window.openCohort14?.();
 if(!/^\d{1,6}$/.test(frame||''))return;
 // Only restore a bounded set of controls. Every value is re-evaluated by
 // the same waveform and peak detector used when the footage was captured.
 const tap=sel=>document.querySelector(sel)?.click(),mode=q.get('show'),n=Number(q.get('at'));
 const ask=p=>{if($('ctrlPredict')&&($('ctrlPredict').getAttribute('aria-pressed')==='true')!==p)$('ctrlPredict').click()};
 if(q.get('predict')==='1'&&!direct)ask(true);
 else if(mode){
   if(q.get('wall')==='1'&&$('wall13')?.getAttribute('aria-pressed')==='false')$('wall13').click();
   if(route==='gates'&&mode==='pulse'&&[0,1,2].includes(n)){
     const [w,g]=[[12,3.28],[4,9.84],[4,3.28]][n];
     $('gateWidth').value=w;$('gateLimit').value=g;$('gateLimit').dispatchEvent(new Event('input',{bubbles:true}))
   }
   if(route==='split'&&mode==='split'&&[0,1,2,3].includes(n))tap('[data-case12="'+n+'"]');
   if(route==='quad'&&mode==='four')tap('[data-answer="2"]');
   if(route==='quad'&&mode==='gap'&&n>=3&&n<=10){
     ask(false);if($('frozen11').hidden)$('qLock').click();
     $('qSlider').value=n;$('qSlider').dispatchEvent(new Event('input',{bubbles:true}))
   }
   if(route==='seam'&&mode==='pad'&&Number.isInteger(n)&&n>=8192&&n<=8304){
     ask(false);tap('[data-jump9="2"]');
     if(n!==8192){$('rsPad').value=n;$('rsPad').dispatchEvent(new Event('input',{bubbles:true}))}
   }
   if(route==='polarity'){ask(false);tap(mode==='reverse'?'[data-polarity="1"]':'[data-polarity="0"]')
     if(q.has('cursor'))window.cross16?.(Number(q.get('cursor')))}
   if(route==='phase'&&mode==='phase')window.phase15(n);
   if(route==='holdout')window.holdout15(n,mode);
 }
 const child=parent!==window;
 function back(){
   if(child)parent.postMessage('echo15-back','*');
   else location.replace((location.pathname.endsWith('/index.html')?'../':'./')+'深海回响-V16.0-课堂播放.html#at-'+frame)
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
    $('crossCursor')&&$('crossCursor').offsetWidth?'积分至 n = '+(+$('crossCursor').value-8000):document.querySelector('[data-polarity][aria-pressed=true]')?.textContent||'';
   parent.postMessage({type:'echo15-live',value:text},'*')
 }
 for(const ev of ['click','input','change'])document.addEventListener(ev,()=>requestAnimationFrame(update));
 window.addEventListener('message',e=>{
    if(e.source===parent&&e.data==='echo15-wake'){window.dispatchEvent(new Event('resize'));requestAnimationFrame(update)}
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
