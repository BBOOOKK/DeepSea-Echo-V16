// Only the current experiment stays on stage. The original tab buttons keep
// their actions; export items point at the active experiment's download buttons.
(()=>{
 const exportSelector='#ctrlCsv,#rsAudit,#qTable,#energyCsv11,#residual15,#test16Csv,#theoryCsv';
 let dispose;
 window.mountLabDirectory16=()=>{
   dispose?.();
   const dlg=$('dlg'),info=$('info'),heading=info.querySelector('h2'),lab=$('labBody');
   const label=document.createElement('span');label.id='subject16';
   heading.firstChild.replaceWith(label);
   heading.insertAdjacentHTML('afterbegin','<button id="nav16" aria-controls="catalog16" aria-expanded="false">实验目录 <i></i></button>');
   heading.insertAdjacentHTML('beforeend','<button id="export16" aria-controls="files16" aria-expanded="false" hidden>导出 <i></i></button>');
   heading.insertAdjacentHTML('afterend','<div class="floating16" id="catalog16" hidden><div>课程实验</div><div>拓展验证</div></div><div class="floating16" id="files16" hidden></div>');
   const nav=$('nav16'),directory=$('catalog16'),save=$('export16'),files=$('files16');
   directory.firstChild.append($('ctabs'));directory.lastChild.append($('labtrail'));
   function close(){
      nav.setAttribute('aria-expanded','false');save.setAttribute('aria-expanded','false');
      directory.hidden=files.hidden=true;
   }
   function list(){
     return [...lab.querySelectorAll(exportSelector)].filter(b=>!b.closest('[hidden]')&&!b.closest('.open12'))
   }
   function update(){
     const name=info.querySelector('#ctabs .chosen')?.textContent||'信号实验室';
     if(label.textContent!==name)label.textContent=name;
     const current=lab.querySelector('.ctrl-row.research');
     const related=directory.querySelectorAll('#labtrail button');
     const candidates=current?[...current.querySelectorAll('[data-study]')].map(b=>b.dataset.study):[];
     const tab=[...$('ctabs').children].findIndex(el=>el.classList.contains('chosen'));
     for(const b of related){
       const key=b.dataset.path;
       if(current&&studyList[key]?.[0]===tab&&!candidates.includes(key))b.setAttribute('aria-current','page');
       else b.removeAttribute('aria-current')
     }
     const none=!list().length;
     if(save.hidden!==none)save.hidden=none
   }
   function show(b,menu){
     const open=menu.hidden;close();if(!open)return;
     if(menu===files){
       files.replaceChildren();
       list().forEach(btn=>{
         const item=document.createElement('button');
         item.textContent=btn.textContent.replace(/^导出/,'');item.dataset.file16=btn.id;
         item.disabled=btn.disabled;item.onclick=()=>{btn.click();save.focus()};files.append(item)
       });
     }
     menu.hidden=false;b.setAttribute('aria-expanded','true');
     (menu.querySelector('[aria-current=page]')||menu.querySelector('button.chosen')||menu.querySelector('button:enabled'))?.focus({preventScroll:true})
   }
   nav.onclick=()=>show(nav,directory);
   save.onclick=()=>show(save,files);
   const controls=new AbortController(),option={signal:controls.signal};
   dlg.addEventListener('click',e=>{
     if(!nav.contains(e.target)&&!save.contains(e.target))close();
     if(e.target.closest('#ctabs,#labtrail')){nav.focus({preventScroll:true});dlg.scrollTop=0}
   },option);
   dlg.addEventListener('keydown',e=>{
     if(e.key==='Escape'&&(!files.hidden||!directory.hidden)){
       e.preventDefault();e.stopPropagation();(files.hidden?nav:save).focus();close()
     }
   },{...option,capture:true});
   const change=new MutationObserver(records=>{
     if(records.some(r=>r.type==='attributes'||r.target===lab||r.target===lab.firstElementChild||r.target.id==='ctrlOptions'))update()
   });
   change.observe(lab,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden']});
   // A deferred close from the previous lesson can arrive after reopening.
   dispose=()=>{controls.abort();change.disconnect()};
   dlg.addEventListener('close',()=>{
     if(dlg.open&&label.isConnected)return;
     dispose()
   },option);
   queueMicrotask(()=>{if(label.isConnected)update()});
 };
})();

// A linked view in a narrow window keeps its one experimental variable
// and the selected detection on the first screen, even while scrolling.
(()=>{
 const w=$('widthMs'),v=$('width16'),label=$('read16'),signal=$('range16'),jump=$('params16');
 const desk=$('researchDesk'),wide=matchMedia('(max-width:900px),(max-aspect-ratio:21/20)');
 v.min=w.min;v.max=w.max;v.step=w.step;
 v.addEventListener('input',()=>{w.value=v.value;w.dispatchEvent(new Event('input',{bubbles:true}))});
 function target(){
   return unresolvedTie()?frame.hits[0]:frame.truth[echoIndex]?.hit||frame.truth.find(t=>t.hit)?.hit
 }
 window.refreshJoint16=()=>{
   if(!frame||!desk.classList.contains('joined'))return;
   v.value=w.value;
   const held=fixedGate?'，固定峰距 9.84 ms':'';
   label.textContent=w.value+' ms';
   v.setAttribute('aria-valuetext',w.value+' ms'+held);
   v.style.setProperty('--amt',100*(w.value-w.min)/(w.max-w.min)+'%');
   const h=target(),id=unresolvedTie()?'单峰':h?'ABC'[h.id]:'';
   signal.disabled=!h;
   signal.textContent=h?id+' '+h.d.toFixed(2)+' m':'未命中';
   signal.title=h?'定位到 '+(h.i/12).toFixed(2)+' ms'+held:'未找到匹配回波';
 };
 signal.onclick=()=>{const h=target();if(!h)return;locateEcho(unresolvedTie()?0:h.id)};
 wide.addEventListener('change',refreshJoint16);
 const stamp=new MutationObserver(refreshJoint16);
 stamp.observe($('sampleInfo'),{childList:true});stamp.observe(desk,{attributes:true,attributeFilter:['class','data-panel']});
 const top=()=>window.scrollY>Math.min(140,window.innerHeight*.21);
 function syncPane(){
    const open=desk.classList.contains('details18')&&!wide.matches;
    jump.setAttribute('aria-expanded',String(open||wide.matches&&top()));
    jump.textContent=wide.matches?(top()?'返回 ↑':'详情 ↓'):open?'收起详情':'参数与结果';
 }
 wide.addEventListener('change',syncPane);syncPane();
 jump.onclick=()=>{
    if(!wide.matches){
      desk.classList.toggle('details18');
      syncPane();return
    }
    window.scrollTo({top:top()?0:document.documentElement.scrollHeight,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'})};
 addEventListener('scroll',()=>{if(wide.matches)syncPane()},{passive:true});
})();
