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
 // Recalculate the selected complex bin from this workbench's pulse and
 // channel. The measured product and its conjugate match the IFFT in echoDual.
 function followBin(k){
   if(!$('dualWidth')||$('bin18'))return;
   const knobs=$('dualWidth').closest('.th-controls');
   const label=document.createElement('label');
   label.innerHTML='频点<input id="bin18" type="range" min="1366" max="2730" step="1"><output id="hz18"></output>';
   knobs.append(label);$('bin18').value=k;
   const note=$('thNote'),slider=$('bin18');
   function readBin(){
     const w=+$('dualWidth').value,gap=+$('dualGap').value,n=+slider.value;
     const N=2**Math.ceil(Math.log2((500+gap)*16+12*w));
     const arg=-2*Math.PI*n/N;
     let ar=0,ai=0,hr=0,hi=0;
     for(let i=0;i<12*w;i++){
       const value=Math.sin(Math.PI*i/(12*w-1))**2*Math.cos(2*Math.PI*1500*i/F);
       ar+=value*Math.cos(arg*i);ai+=value*Math.sin(arg*i)
     }
     for(const d of [500,500+gap]){
       const a=.95/(1+d/520);hr+=a*Math.cos(arg*16*d);hi+=a*Math.sin(arg*16*d)
     }
     const yr=ar*hr-ai*hi,yi=ar*hi+ai*hr;
     const x=Math.hypot(ar,ai),h=Math.hypot(hr,hi),y=Math.hypot(yr,yi);
     const angle=(a,b)=>(Math.atan2(b,a)*180/Math.PI).toFixed(1)+'°';
     $('hz18').textContent=(n*F/N).toFixed(1)+' Hz';
     Object.assign($('hz18').dataset,{x,h,y,phase:Math.atan2(yi,yr),bin:n});
     note.textContent='k = '+n+' 与 '+(N-n)+' 成共轭对　 |X| × |H| = '+x.toFixed(2)+' × '+h.toFixed(3)+' ≈ '+y.toFixed(2)+'　∠X + ∠H ≡ '+angle(ar,ai)+' + ('+angle(hr,hi)+') ≡ '+angle(yr,yi)+'（模 360°）';
     const svg=$('thStats').querySelector('.th-product svg');
     if(svg){
       const line=svg.querySelector('.bin18')||document.createElementNS('http://www.w3.org/2000/svg','path');
       line.setAttribute('class','bin18');line.setAttribute('stroke','#92f6db');
       line.setAttribute('d','M'+240*(n-slider.min)/(slider.max-slider.min)+' 0v52');
       svg.append(line)
     }
   }
   slider.oninput=readBin;
   new MutationObserver(readBin).observe($('thStats'),{childList:true});
   readBin()
 }
 function restore(params){
   const mode=params.get('show'),n=Number(params.get('at'));
   if(params.get('predict')==='1'&&!direct){ask(true);return}
   if(!mode)return;
   if(params.get('wall')==='1'&&$('wall13')?.getAttribute('aria-pressed')==='false')$('wall13').click();
   if(route==='gates'&&mode==='pulse'&&[0,1,2].includes(n))tap('[data-choice="'+n+'"]');
   if(route==='split'&&mode==='split'&&[0,1,2,3].includes(n))tap('[data-case12="'+n+'"]');
   if(route==='dual'&&mode==='bin'&&Number.isInteger(n)&&n>=1366&&n<=2730)followBin(n);
   if((route==='delay'||route==='return')&&mode==='lag'&&[5600,11520].includes(n)){
     // The film uses the same two distances without additive noise.
     input('noise',0);locateEcho(Number(n===11520));
     const sample=Number(params.get('cursor'));
     if(Number.isInteger(sample)&&sample!==n&&Math.abs(sample-n)<=143)seek(sample/F);
     if(!detail)$('detail').click()
   }
   if(route==='quad'&&mode==='sum'&&Number.isInteger(n)&&n>=7904&&n<=8160){
     ask(false);
     if($('sum18').getAttribute('aria-pressed')!=='true')$('sum18').click();
     tap('[data-echo18="0"]');input('quadCursor',n)
   }
   if(route==='quad'&&mode==='four')tap('[data-answer="2"]');
   if(route==='quad'&&mode==='gap'&&n>=3&&n<=10){
     ask(false);if($('frozen11').hidden)$('qLock').click();
     if(params.get('edge')==='1'&&[3.99,4].includes(n)){
       input('qSlider',n===4?3.99:4);$('edge17').click()
     }else input('qSlider',n)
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
   else location.replace((location.pathname.endsWith('/index.html')?'../':'./')+'深海回响-V18.0-课堂播放.html#at-'+frame)
 }
 if(!child){
   const btn=document.createElement('button');btn.textContent='← 返回原帧';btn.id='resumeLecture';btn.onclick=back;
   (document.querySelector('dialog[open]')||document.querySelector('header')).prepend(btn)
 }
 function update(){
   if(!child)return;
   const a=$('rsPad'),b=$('qSlider'),g=$('phaseGap');
   const text=$('add18')?.offsetWidth?(Number($('add18').dataset.sample)/16)+' m · 和 '+Number($('add18').dataset.sum).toFixed(6):
    $('bin18')?.offsetWidth?'k = '+$('bin18').value+' · '+$('hz18').textContent:
    ['delay','return'].includes(route)?'游标 '+Math.round(clock*F)+' 点 · '+(1000*clock).toFixed(2)+' ms':
    $('gateWidth')&&$('gateWidth').offsetWidth?'当前 '+$('gateWidth').value+' ms · '+(+$('gateLimit').value?$('gateLimit').value+' ms':'关闭'):a&&a.offsetWidth?'当前 '+(a.dataset.actual??a.value)+' 点　越界 '+(a.dataset.fold??Math.max(0,Number(a.max)-a.value))+' 点'+(Number(a.dataset.phase)?' · '+a.dataset.phase+'°':''):
    b&&b.offsetWidth?'当前 '+Number(b.value).toFixed(2)+' ms':g&&g.offsetWidth?'当前 '+(500+Number(g.value))+' m':
    $('crossCursor')&&$('crossCursor').offsetWidth?'积分至 n = '+(+$('crossCursor').value-8000)+'　C[n] / D全程 '+Number($('crossValue').dataset.normalized).toFixed(4):
    $('verify4')?.open?$('vnum').textContent:document.querySelector('[data-polarity][aria-pressed=true]')?.textContent||'';
   parent.postMessage({type:'echo15-live',frame,value:text},'*')
 }
 for(const ev of ['click','input','change'])document.addEventListener(ev,()=>requestAnimationFrame(update));
 window.addEventListener('message',e=>{
    if(e.source!==parent||!child)return;
    if(e.data?.type==='echo17-retime'&&['seam','polarity','quad','gates','phase'].includes(route)){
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
