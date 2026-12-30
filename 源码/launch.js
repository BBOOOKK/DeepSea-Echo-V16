// Three local entry points share the same live experiment state.
(()=>{
 const landing=document.createElement('dialog');landing.id='launch';landing.setAttribute('aria-labelledby','launchName');
 const nav=document.createElement('button'),brand=document.querySelector('.brand');
 const art=brand.querySelector('svg').cloneNode(true);
 const path=location.pathname.endsWith('/index.html')?'../':'./';
 const scenes=[['教室 304303','综合体南楼 304303','封面/flight0.jpg'],['校区东门','西海岸校区东门','封面/flight17.jpg'],['东方红3','东方红3','封面/flight23.jpg']];
 landing.innerHTML=`
 <div class="harbour">
  <div class="seaStill">${scenes.map(([n,alt,key],i)=>'<img alt="'+alt+' · 三维示意" src="'+key+'" '+(i===2?'class="selected"':'')+'>').join('')}</div>
  <div class="bearing"><span>${art.outerHTML}中国海洋大学<i></i>信号与系统</span><a id="lectureLink" title="查看影片章节" href="${path}深海回响-V17.0-课堂播放.html"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h17M3 12h9M3 19h9" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M16 11l7 4.5-7 4.5z" fill="currentColor"/></svg>章节</a></div>
  <div class="voyage">
   <div class="coverText">
    <div class="lat"><span></span><span id="siteName">科考船　·　东方红3</span></div>
    <h1 id="launchName">深海回响</h1>
    <p>基于信号时延与卷积的<br>水下目标探测仿真系统</p>
    <div class="routes">
     <button id="playJourney" autofocus title="全屏放映，暂停可复现实验"><svg viewBox="0 0 18 20" aria-hidden="true"><path d="M2 1l15 9-15 9z" fill="currentColor"/></svg>放映宣传片 <small>05:00</small></button>
     <button id="labIndex">教学推演</button>
     <button id="depart">自由研究</button>
    </div>
   </div>
   <button id="openingQuestion" aria-label="进入双目标预测，看能否分开 500 米和 504 米">
    <svg viewBox="0 0 490 86" aria-hidden="true"><line x1="0" y1="43" x2="490" y2="43"/><path/><path/></svg>
    <span>500 m 和 504 m，能分开吗？　↗</span>
   </button>
   <div class="program" hidden><button id="backCover">←　返回</button><h2>三个核心实验</h2>
     ${[['脉宽与筛峰','脉冲变短，为什么仍会漏检？','峰距扫描'],['相位干涉','同样反相，为什么抵消程度不同？','容差边界'],['卷积定理','折回的波形一定会误报吗？','首次误报']].map(([label,q,name],i)=>'<div><button class="testEntry"><small>0'+(i+1)+'</small><span>'+label+'<em>'+q+'</em></span></button><a class="labClip" aria-label="看影片 · '+label+'"></a><button class="testMore">'+name+' ↗</button></div>').join('')}
     <button id="openTest">课堂测评</button><button id="openFiles">实测验证</button><button id="openCohort">班级汇总</button>
   </div>
   <aside id="previewLab" hidden>
     <div><small id="seeVariable"></small><span id="chartUnit"></span></div>
     <svg id="labSpecimen" viewBox="0 0 700 294" role="slider" tabindex="0" aria-valuemin="0" aria-valuemax="224" aria-valuenow="112"></svg>
     <output id="measure12"></output>
     <div><span id="seeFixed"></span><span id="cueTitle"></span></div>
     <button id="direct12"></button><button id="direct14"></button>
   </aside>
  </div>
  <div class="tourBar">
    <div class="trip" role="group" aria-label="切换封面场景">${scenes.map(([n],i)=>'<button aria-pressed="'+(i===2)+'"><small>0'+(i+1)+'</small>'+n+'</button>').join('')}</div>
    <button id="glIntro">实时漫游　→</button>
  </div>
 </div>
 <div class="screening" hidden><iframe title="深海回响课堂放映" allowfullscreen allow="autoplay; fullscreen"></iframe></div>`;
 document.body.append(landing);
 const view=landing.querySelector('.harbour'),movie=landing.querySelector('iframe'),screening=movie.parentElement;
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 let pending=0,px=0,py=0;
 view.addEventListener('pointermove',ev=>{
    if(motion.matches||ev.pointerType!=='mouse'||innerWidth<940)return;
    px=ev.clientX/innerWidth-.5;py=ev.clientY/innerHeight-.5;
    if(!pending)pending=requestAnimationFrame(()=>{
       pending=0;view.style.setProperty('--driftX',(-1.45*px)+'vw');view.style.setProperty('--driftY',(-1.32*py)+'vh')
    })
 });
 const panel=landing.querySelector('.program'),cover=landing.querySelector('.coverText');
 const specimen=$('previewLab'),sketch=$('labSpecimen');
 const examples=new Map(),pairs=new Map();
 const opening=$('openingQuestion'),readout=$('measure12'),jump=$('direct12');
 const buttons=[...panel.querySelectorAll('.testEntry')];
 opening.onclick=()=>buttons[0].click();
 // Both cover envelopes use actual delays and attenuation. The graphic is not an inferred bearing.
 function drawOpening(){
   if(!landing.open||opening.dataset.done||getComputedStyle(opening).display==='none')return;
   const r=echoTheory(12,4);
   opening.querySelectorAll('path').forEach((path,j)=>{
     let d='';const y=j?r.b:r.a;
     for(let k=0;k<=260;k++)d+=(k?'L':'M')+(490*k/260).toFixed(2)+' '+(43-78*y[7974+k]).toFixed(2);
     path.setAttribute('d',d)
   });
   opening.dataset.done='1'
 }
 window.addEventListener('resize',drawOpening);
 function probe(x){
   const i=+sketch.dataset.test, [r,offset,n,scale]=pairs.get(i);
   x=Math.min(n-1,Math.max(0,Math.round(x)));
   const k=offset+x,u=12+676*x/(n-1),v=i===0?r.score[k]:i===1?r.a[k]:r.rx[k];
   const meter=sketch.querySelector('g');meter.setAttribute('transform','translate('+u+' 0)');
   meter.querySelector('circle').setAttribute('cy',147-scale*v);
   if(i===1)meter.lastElementChild.setAttribute('cy',147-scale*r.b[k]);
   const field=i===0?(k/16).toFixed(3)+' m　相关值 '+v.toFixed(3):i===1?(k/12).toFixed(2)+' ms　A '+v.toFixed(3)+'　B '+r.b[k].toFixed(3):'n = '+k+'　幅度 '+v.toFixed(3)+(k>8191?'　→　折回到 '+(k-8192):'　保留');
   readout.textContent=field;
   sketch.setAttribute('aria-valuenow',x);sketch.setAttribute('aria-valuetext',field)
 }
 function cursor(ev){
   if(ev.pointerType==='touch'&&ev.type==='pointermove'&&!ev.buttons)return;
   const x=ev.clientX,a=sketch.getBoundingClientRect();
   probe((700*(x-a.left)/a.width-12)/676*(+sketch.getAttribute('aria-valuemax')))
 }
 sketch.onpointermove=sketch.onpointerdown=cursor;
 sketch.onkeydown=e=>{
   const n=+sketch.getAttribute('aria-valuemax'),v=+sketch.getAttribute('aria-valuenow'),step=e.shiftKey?12:1;
   const u={ArrowRight:v+step,ArrowLeft:v-step,End:n,Home:0}[e.key];if(u===undefined)return;
   e.preventDefault();e.stopPropagation();probe(u)
 };
 jump.onclick=()=>{const i=+sketch.dataset.test;enter();openControlProof(['transfer','cross','split'][i])};

 const examplesInfo=[
      ['同一次发射','12 ms','相关值','500 m 与 504 m',88,'01:28'],
      ['两路回波','1500 Hz','幅度','往返时延差 5.33 ms',136,'02:16'],
      ['线性卷积尾部','B 在 510 m','幅度','样本 8160 至 8303',177,'02:57']
    ];
 panel.querySelectorAll('.labClip').forEach((link,i)=>{
    const d=examplesInfo[i];
    link.href=$('lectureLink').href+'#at-'+(60*d[4]);
    link.onclick=ev=>{ev.preventDefault();play(link,'#at-'+(60*d[4]))};
    link.title='从 '+d[5]+' 看这段实验';
    link.innerHTML='<svg viewBox="0 0 12 14" width="10" height="12" aria-hidden="true"><path d="M1 1l10 6-10 6z" fill="currentColor"/></svg>'+d[5]
 });
 function preview(i){
    const info=examplesInfo[i];
    if(!info||specimen.dataset.example===String(i))return;
    specimen.dataset.example=i;
    $('seeVariable').textContent=info[0]+'　'+info[1];$('chartUnit').textContent=info[2];
    $('seeFixed').textContent=info[3];$('cueTitle').textContent=['斜距 / m','时延 / ms','样本序号'][i];
    sketch.setAttribute('aria-label',info.slice(0,4).join('，'));
    if(!examples.has(i)){
      let drawing='<path stroke="#c3ebed78" d="M12 147H688"/>';
      const r=echoTheory(12,i===2?10:4);
      const line=(a,base,n,scale,col)=>{
         let d='';
         for(let j=0;j<n;j++)d+=(j?'L':'M')+(12+676*j/(n-1)).toFixed(2)+' '+(147-scale*a[j+base]).toFixed(2);
         drawing+='<path class="curve" pathLength="1" fill="none" stroke="'+col+'" stroke-width="2.5" d="'+d+'"/>'
      };
      if(!i)line(r.score,7920,225,172,'#9ff6e5');
      else if(i===1){line(r.a,7990,230,232,'#9ff6e5');line(r.b,7990,230,232,'#ffc887')}
      else line(r.rx,8160,144,240,'#ffc887');
      pairs.set(i,[r,[7920,7990,8160][i],[225,230,144][i],[172,232,240][i]]);
      if(i===2)drawing+='<path stroke="#ffbc8c" stroke-dasharray="3 6" d="M163.27 10V286"/><text x="174" y="25" fill="#ffd49b" font-size="21">8192</text>';
      drawing+='<g><path stroke="#eaf8ffad" stroke-width="1.4" d="M0 6V288"/><circle r="5.5" stroke="#05182a" stroke-width="2" fill="#adffed"/>'+(i===1?'<circle r="5.5" stroke="#05182a" stroke-width="2" fill="#ffd49b"/>':'')+'</g>';
      examples.set(i,drawing)
    }
    sketch.innerHTML=examples.get(i);sketch.dataset.test=i;sketch.setAttribute('aria-valuemax',pairs.get(i)[2]-1);
    probe([112,107,68][i]);
    $('direct14').textContent=['3.33 与 3.34 ms','累计能量比','零时延判峰'][i]+'　↗';
    $('direct14').onclick=()=>{enter();openCase14(['spacing','energy','endpoint'][i])};
    jump.textContent=['换一组条件复测','分开看包络和权重','拆开截尾与折回'][i]+'　↗';
    panel.querySelectorAll('.testEntry').forEach((b,k)=>b.parentElement.classList.toggle('aimed',k===i))
 }
 panel.querySelectorAll('.testEntry').forEach((b,i)=>{
    for(const event of ['pointermove','focusin'])b.parentElement.addEventListener(event,()=>preview(i))
 });
 function list(on){
    specimen.hidden=!on;if(on)preview(0);
    panel.hidden=!on;cover.hidden=on;view.classList.toggle('planning',on);
    (on?panel.querySelector('.testEntry'):$('playJourney')).focus()
 }
 // The two entry points load the same local player. Keep this page alive to
 // preserve unsaved classroom observations, even when opening a film segment.
 let lastOrigin,added=false;
 function end(){
   if(screening.hidden)return;
   movie.removeAttribute('src');screening.hidden=true;view.hidden=false;
   if(added&&document.fullscreenElement===screening)document.exitFullscreen().catch(()=>{});
   added=false;
   if(lastOrigin===$('backShow')){
     landing.close();lastOrigin=$('more')
   }
   if(lastOrigin?.isConnected)lastOrigin.focus({preventScroll:true})
 }
 function screenState(){
   if(!screening.hidden)movie.contentWindow?.postMessage({type:'echo15-screen',full:!!document.fullscreenElement},'*')
 }
 function fullscreen(){
   if(document.fullscreenElement)return document.exitFullscreen().catch(()=>{});
   if(screening.requestFullscreen){added=true;screening.requestFullscreen().catch(screenState)}
 }
 function play(origin,hash){
   lastOrigin=origin;
   if(!landing.open)landing.showModal();
   screening.hidden=false;view.hidden=true;
   movie.src=$('lectureLink').href+hash;
   if(hash==='#show'&&!document.fullscreenElement)fullscreen();
   movie.focus({preventScroll:true})
 }
 document.addEventListener('fullscreenchange',screenState);
 movie.addEventListener('load',screenState);
 addEventListener('message',ev=>{
   if(ev.source!==movie.contentWindow||screening.hidden)return;
   if(ev.data==='echo15-exit')end();
   if(ev.data==='echo15-full')fullscreen()
 });
 function enter(){end();landing.close();rev++}
 function show(){if(landing.open)return;landing.showModal();list(false);drawOpening()}
 $('depart').onclick=enter;$('labIndex').onclick=()=>list(true);$('backCover').onclick=()=>list(false);
 $('openTest').onclick=()=>{enter();$('trial').click()};
 $('openCohort').onclick=()=>{enter();openCohort14()};
 $('openFiles').onclick=()=>{enter();$('real').click()};
 $('glIntro').disabled=!ocean;$('glIntro').onclick=()=>{enter();watch()};
 $('playJourney').onclick=()=>play($('playJourney'),'#show');
 $('lectureLink').onclick=e=>{e.preventDefault();play($('lectureLink'),'#catalog')};
 $('backShow').onclick=()=>play($('backShow'),'#catalog');
 landing.oncancel=e=>{e.preventDefault();if(!screening.hidden)end();else if(!panel.hidden)list(false);else enter()};
 landing.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Tab')landing.classList.add('keys')});
 landing.querySelectorAll('.trip button').forEach((b,i)=>b.onclick=()=>{
   landing.querySelectorAll('.trip button').forEach((v,k)=>v.setAttribute('aria-pressed',k===i));
   opening.hidden=i!==2;drawOpening();
   $('siteName').textContent=['综合体南楼　·　304303','西海岸校区　·　东门','科考船　·　东方红3'][i];
   landing.querySelectorAll('img').forEach((v,k)=>v.classList.toggle('selected',k===i))
 });
 landing.querySelectorAll('.testEntry').forEach((b,i)=>b.onclick=()=>{
    enter();course([5,4,6][i],true);
    if($('ctrlPredict').getAttribute('aria-pressed')!=='true')$('ctrlPredict').click()
 });
 landing.querySelectorAll('.testMore').forEach((b,i)=>b.onclick=()=>{enter();openResearch(['sweep','ruler','seam'][i])});
 brand.tabIndex=0;brand.title='返回首页';brand.setAttribute('role','button');brand.onclick=show;
 brand.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();show()}};
 nav.id='backStart';nav.textContent='返回首页';nav.onclick=show;$('moreList').lastElementChild.append(nav);
 if(!location.hash&&!location.search)show()
})();

// A sample-accurate pair of measurement cursors, independent of automatic peak matching.
(()=>{
 const pin=$('pinTime'),bar=$('readoutBar'),area=$('wave').parentNode;
 let anchor=null,locked=null,baseFrame=null;
 const line=document.createElement('i');line.id='rulerLine';line.hidden=true;area.append(line);
 function reset(){
    anchor=null;locked=null;baseFrame=null;line.hidden=true;
    pin.textContent='双游标';pin.setAttribute('aria-pressed','false');bar.classList.remove('measuring')
 }
 window.redrawRuler=()=>{
   if(frequencyMode||baseFrame!==frame)return reset();
   if(anchor===null)return;
   const w=$('wave').clientWidth,h=$('wave').clientHeight,{sy,l,W}=traceLayout(w,h);
   let fraction=(anchor/12-plotStart)/plotSpan;
   line.hidden=fraction<0||fraction>1;
   line.style.cssText='left:'+(l+W*fraction)+'px;top:'+sy+'px;bottom:23px';
   const a=anchor/12,b=(locked??Math.round(clock*F))/12,ms=Math.abs(b-a);
   $('drValue').textContent='Ⅰ '+a.toFixed(2)+'　Ⅱ '+b.toFixed(2)+' ms　Δt '+ms.toFixed(2)+' ms　ΔR '+(ms*+$('speed').value/2000).toFixed(3)+' m'
 };
 window.measurePick=ms=>{
   if(anchor===null||frequencyMode)return;
   locked=Math.min(N-1,Math.max(0,Math.round(12*ms)));redrawRuler()
 };
 pin.onclick=()=>{
    if(anchor!==null){reset();updateReadout(true);return}
    clearProbe();run(false);anchor=Math.min(N-1,Math.round(clock*F));baseFrame=frame;
    pin.setAttribute('aria-pressed','true');pin.textContent='清除';bar.classList.add('measuring');redrawRuler()
 };
 reset();
})();
