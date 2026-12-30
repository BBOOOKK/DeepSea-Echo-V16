// The four new recordings stay out of development tables. Evaluate in the browser
// using the unchanged detector. The Python holdout.py recomputes all rows.
(()=>{
 const ds=window.TEST_SET;
 let hold;
 const save=(name,s)=>{
   const a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(new Blob(['\uFEFF'+s],{type:'text/csv;charset=utf-8'}));
   a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1200);
 };
 window.testFiles=()=>{
   if(hold)return hold;
   const unpack=(v,T)=>new T(Uint8Array.from(atob(v),x=>x.charCodeAt(0)).buffer);
   const median=a=>{const b=a.slice().sort((x,y)=>x-y);return (b[(b.length-1)>>1]+b[b.length>>1])/2};
   const z=unpack(ds.power,Int16Array),st=ds.speed*.00002,win=Float64Array.from({length:27},(_,j)=>Math.sin(j*Math.PI/26)**2);
   const depths=ds.times.map((t,i)=>{
     const a=z.subarray(i*10200,(i+1)*10200),s=new Float64Array(10200);
     correlate(Float64Array.from(a,x=>2**(x/256)),win,s.subarray(13),13);
     let l=Math.ceil(30/st)-1;
     for(let j=l;j<Math.floor(300/st);j++)if(s[j]>s[l])l=j;
     return (l+1)*st
   });
   const track=['ping,UTC,peak_m',...depths.map((d,i)=>[i+33,ds.times[i],d.toFixed(6)].join(','))].join('\r\n');
   const cfg={speed:1500,widthMs:12,freq:1500,noise:0},obj=[{d:350},{d:720}];
   const clean=simulate(cfg,56,obj).rx,all=ds.noise.map(v=>unpack(v,Float32Array));
   const log=['file,start_s,sigma,A_m,B_m,hits,false_peaks,blank_peaks'];
   const tests=[.15,.40,.70].map(noise=>{
     const list=all.map((r,i)=>{
       const sample=Float64Array.from(r,n=>n*noise),k=i%6;
       const bg=simulate({...cfg,noise},56,[],sample).hits.length;
       const {hits,truth}=simulate({...cfg,noise},56,obj,clean.map((x,j)=>x+sample[j]));
       const ok=truth.filter(t=>t.hit),fp=hits.length-ok.length;
       log.push([ds.files[Math.floor(i/6)],(k*1.5).toFixed(1),noise.toFixed(2),...truth.map(t=>t.hit?.d.toFixed(4)??''),ok.length,fp,bg].join(','));
       return {bg,ok:ok.length,fp,d:truth.map(t=>t.hit?.d),err:ok.map(t=>t.hit.d-t.d)}
     });
     const num=k=>list.reduce((a,r)=>a+r[k],0),e=list.flatMap(l=>l.err);
     return {noise,list,hits:num('ok'),fp:num('fp'),bg:num('bg'),mae:e.length?e.reduce((v,a)=>v+Math.abs(a),0)/e.length:null}
   });
   hold={depths,mid:median(depths),delta:median(depths.slice(1).map((d,i)=>Math.abs(d-depths[i]))),tests,track,noise:log.join('\r\n')};return hold
 };
 // Secondary analysis of the same four files. Keep 9.84 ms, 4.5 m and
 // target locations fixed even for the shorter pulse. Compare at paired clips.
 let policy;
 window.studyPolicies=()=>{
   if(policy)return policy;
   const raw=ds.noise.map(v=>new Float32Array(Uint8Array.from(atob(v),x=>x.charCodeAt(0)).buffer));
   const energy=a=>a.reduce((s,x)=>s+x*x,0),make=L=>studySignal(L,4,1,0,9.84).tx;
   const long=make(144),short=make(48),equal=Math.sqrt(energy(long)/energy(short));
   const groups=[],rows=[],positions=[];
   for(const [label,pulse,gain] of [['12 ms 基准',long,1],['4 ms 等幅',short,1],['4 ms 等能',short,equal]]){
     const tx=pulse.map(x=>x*gain),e=energy(tx),targets=[350,720];
     const clean=new Float64Array(N);
     for(const d of targets)for(let j=0;j<tx.length;j++)clean[d*16+j]+=.95/(1+d/520)*tx[j];
     const corr=v=>{const s=new Float64Array(N);correlate(v,tx,s,e);return s};
     const ideal=corr(clean),scores=raw.map(corr);
     for(const sigma of [.15,.4,.7])for(const auto of [true,false]){
       const gate=auto?Math.max(.12,4.6*sigma/Math.sqrt(e)):.3553;
       const list=scores.map((v,i)=>{
         const noise=v.map(x=>x*sigma);
         const test=studyPick(noise.map((x,j)=>x+ideal[j]),targets,gate,9.84*12,0,4.5);
         const bg=studyPick(noise,[],gate,9.84*12,0,4.5);
         rows.push([ds.files[Math.floor(i/6)],1.5*(i%6),sigma,label,gain.toFixed(8),auto?'自动':'固定',gate.toFixed(8),
           test.hit,test.fp,test.miss,bg.fp,test.peaks.join(' ')]);
         const fpAt=test.fpAt,blankAt=bg.peaks,overlap=fpAt.filter(d=>blankAt.includes(d)).length;
         positions.push([ds.files[Math.floor(i/6)],1.5*(i%6),sigma,label,auto?'自动':'固定',fpAt.join(' '),blankAt.join(' '),overlap]);
         return {hit:test.hit,fp:test.fp,bg:bg.fp,fpAt,blankAt,overlap,peaks:test.peaks}
       });
       const sum=k=>list.reduce((s,t)=>s+t[k],0);
       groups.push({label,gain,auto,gate,sigma,list,hits:sum('hit'),fp:sum('fp'),bg:sum('bg')})
     }
   }
   policy={groups,positions:['船噪误报峰位配对','录音,起点_s,噪声标准差,脉冲,门限模式,含目标误报_m,空白误报_m,同位峰数',positions],table:['录音分组能量与门限','录音,起点_s,噪声标准差,脉冲,幅度倍数,门限模式,门限,命中,误报,漏检,空白误报,检测斜距_m',rows]};
   return policy
 };
 // Plot samples where the received waveform crossed the detector gate.
 // A pair must have the same file, clip and integer lag. Distance is never rounded.
 function positionPanel(level,selected,file=2){
   const groups=studyPolicies().groups.filter(g=>g.sigma===[.15,.4,.7][level]);
   const sample=groups[selected],alt=groups[selected^1],auto=sample.auto?sample:alt,fixed=sample.auto?alt:sample;
   modal('<h2>船噪误报峰位　<span>同一段录音，撤掉两路目标再算一次</span></h2><div id="match11"><div class="labtrail">'+
     '<button id="pReturn">返回门限对照</button><button id="pAuto">自动门限</button><button id="pFix">固定门限</button><button id="pCsv11">峰位配对 CSV</button></div>'+
     '<div id="pPick11" class="labtrail">'+ds.files.map((name,i)=>'<button data-file11="'+i+'">'+name+'</button>').join('')+'</div>'+
     '<p id="pTitle11"></p><div id="pRails11"></div><p id="pResult11"></p><p>每行 1.5 s。橙色标出含目标记录的误报，青色标出纯船噪的误报。同一段内样本序号相同才计为同位。</p><div class="labtrail"><button id="remove18" aria-pressed="false">撤去仿真目标</button><span id="detail18"></span></div></div>');
   $('pReturn').onclick=()=>policyPanel(level,selected);
   $('pCsv11').onclick=()=>saveControl(...studyPolicies().positions);
   let group=sample;
   const keys=Array.from($('pPick11').querySelectorAll('button'));
   function paint(){
     const block=group.list.slice(6*file,6*file+6),sum=k=>block.reduce((s,r)=>s+r[k],0);
     keys.forEach((b,i)=>b.setAttribute('aria-pressed',file===i));
     $('pAuto').setAttribute('aria-pressed',group.auto);$('pFix').setAttribute('aria-pressed',!group.auto);
     $('pTitle11').textContent=group.label+'　σ = '+group.sigma.toFixed(2)+'　门限 '+group.gate.toFixed(4)+'　｜　上排含目标，下排撤掉目标';
     const marks=(a,cls)=>a.map(d=>'<i class="'+cls+'" style="left:'+100*d/1125+'%" title="'+d+' m"></i>').join('');
     $('pRails11').innerHTML=block.map((row,i)=>'<div><span>'+(i*1.5).toFixed(1)+' s</span>'+
       '<div class="rail11">'+marks(row.fpAt,'with11')+marks(row.blankAt,'without11')+'</div><span>'+row.fp+' / '+row.bg+'</span></div>').join('')+
       '<div><span>起点</span><div class="axis11"><span>0</span><span>375</span><span>750</span><span>1125 m</span></div><span>峰数</span></div>';
     const hit=sum('hit'),n=hit+sum('fp'),clean=block.filter(t=>t.hit===2&&!t.fp).length;
     const toggle=$('remove18'),first=block.find(t=>t.overlap);
     const position=first?.fpAt.find(d=>first.blankAt.includes(d));
     function switch18(blank){
       toggle.setAttribute('aria-pressed',blank);
       toggle.textContent=blank?'恢复仿真目标':'撤去仿真目标';
       $('pRails11').classList.toggle('blank18',blank);
       $('detail18').textContent=blank?'背景中仍有 '+sum('bg')+' 个峰。'+(first?'第 '+(block.indexOf(first)+1)+' 段的 '+position+' m 峰仍在。':''):
         '目标命中 '+hit+' / 12　报警精确率 '+(n?hit+' / '+n+' = '+(100*hit/n).toFixed(2)+'%':'未定义')+'　双中且无误报 '+clean+' / 6 段';
       $('pRails11').querySelectorAll(':scope>div:not(:last-child)>span:last-child').forEach((el,j)=>{
         el.textContent=blank?'— / '+block[j].bg:block[j].fp+' / '+block[j].bg
       })
     }
     toggle.onclick=()=>switch18(toggle.getAttribute('aria-pressed')!=='true');switch18(false);
     $('pResult11').textContent=ds.files[file]+'　含目标误报 '+sum('fp')+' 个，撤掉目标后 '+sum('bg')+' 个，峰位相同 '+sum('overlap')+' 个。';
   }
   keys.forEach((b,i)=>b.onclick=()=>{file=i;paint()});
   $('pAuto').onclick=()=>{group=auto;paint()};$('pFix').onclick=()=>{group=fixed;paint()};paint()
 }
 window.holdout15=(sigma,mode)=>{
   const level=[.15,.4,.7].indexOf(Number(sigma));
   if(level<0||!['fixed','auto','blank'].includes(mode))return false;
   if(mode==='blank')positionPanel(level,1,2);
   else policyPanel(level,mode==='fixed'?1:0);
   return true
 };
 // Count once per retained detection. No tolerance changes the detector output.
 function rescore15(q,tol){
   const clips=q.list.map((r,j)=>{
     const accepted=[...r.peaks];
     const err=[350,720].map(d=>{
       // At 9.84 ms, peaks are at least 7.4 m apart. Select the closest
       // among any matching detections. The two truth bands are disjoint.
       const candidates=accepted.filter(a=>Math.abs(a-d)<=tol).sort((a,b)=>Math.abs(a-d)-Math.abs(b-d)||a-b);
       if(!candidates.length)return '';
       accepted.splice(accepted.indexOf(candidates[0]),1);return candidates[0]-d
     });
     const hits=err.filter(e=>e!=='').length;
     return {file:ds.files[Math.floor(j/6)],start:1.5*(j%6),err,hits,falseAlarms:accepted,ok:+(hits===2&&!accepted.length),peaks:r.peaks}
   });
   return {clips,hits:total(clips.map(c=>c.hits)),fp:total(clips.map(c=>c.falseAlarms.length)),clean:total(clips.map(c=>c.ok))}
 }
 window.echo15Score=()=>['船噪计分容差对照','录音,起点_s,噪声标准差,门限,脉宽_ms,单侧容差_m,保留峰_m,A有符号误差_m,B有符号误差_m,命中,误报,误报峰_m,双中无误报',
   [4.5,1,.5].flatMap(t=>rescore15(studyPolicies().groups[5],t).clips.map(c=>[c.file,c.start,.70,.3553,12,t,c.peaks.join(' '),...c.err,c.hits,c.falseAlarms.length,c.falseAlarms.join(' '),c.ok]))];
 window.echo15Residual=()=>['补零波形与位置核验','A_m,B_m,变换长度,越界位置,幅度超1e-12的越界点,最大绝对差,近端报警,保留峰_m,命中,误报',
   Array.from({length:113},(_,j)=>{
     const q=studyWrap(510,[8192+j]).cases[0];
     return [500,510,q.nfft,q.fold,q.nonzero,q.maxError,+q.ghost,q.test.peaks.join(' '),q.test.hit,q.test.fp]
   })];
 function scorePanel15(){
   const q=studyPolicies().groups[5];
   modal('<h2>固定峰位，只改计分容差</h2><div id="pScore15"><div class="labtrail"><button id="returnPolicy15">回到门限对照</button><button id="saveScore15">三档明细 CSV</button></div>'+
   '<p>350 m 与 720 m　·　12 ms　·　σ = 0.70　·　固定门限 0.3553</p><div id="tol15" class="labtrail">单侧容差　'+[4.5,1,.5].map((v,i)=>'<button data-tol15="'+i+'">±'+v+' m</button>').join('')+'</div>'+
   '<div id="count15" aria-live="polite"></div><div id="grid15"></div><p id="one15"></p><p>每格一段，左为命中数，右为误报数。每份录音连续切成六段，每段 1.5 秒。图中 24 段来自四份录音。</p><p id="precision16"></p></div>');
   $('returnPolicy15').onclick=()=>policyPanel(2,1);
   $('saveScore15').onclick=()=>saveControl(...echo15Score());
   const buttons=[...$('tol15').querySelectorAll('button')];let active=12;
   buttons.forEach((button,i)=>button.onclick=()=>{
     const g=rescore15(q,[4.5,1,.5][i]);
     const alerts=g.hits+g.fp;
     $('precision16').textContent='目标命中率 '+(100*g.hits/48).toFixed(2)+'%　·　报警精确率 '+(alerts?g.hits+' / '+alerts+' = '+(100*g.hits/alerts).toFixed(2)+'%':'未定义')+'　·　双中 '+g.clips.filter(c=>c.hits===2).length+' / 24 段';
     buttons.forEach(b=>b.setAttribute('aria-pressed',b===button));
     $('count15').innerHTML='<span>命中　<b>'+g.hits+' / 48</b></span> <span>误报　<b>'+g.fp+'</b></span> <span>双中且无误报　<b>'+g.clean+' / 24 段</b></span>';
     $('grid15').innerHTML=ds.names.map((name,k)=>'<span>'+name+'</span>'+g.clips.slice(k*6,k*6+6).map(c=>'<button data-ok="'+c.ok+'" aria-label="'+c.file+' '+c.start+' 秒，命中 '+c.hits+'，误报 '+c.falseAlarms.length+'">'+c.hits+' / '+c.falseAlarms.length+'</button>').join('')).join('');
     const nodes=[...$('grid15').querySelectorAll('button')];
     nodes.forEach((b,j)=>b.onclick=()=>{
       active=j;const c=g.clips[j];nodes.forEach(u=>u.setAttribute('aria-pressed',u===b));
       $('one15').textContent=c.file+'　'+c.start.toFixed(1)+'–'+(c.start+1.5).toFixed(1)+' s　保留峰 '+(c.peaks.length?c.peaks.join('、')+' m':'无')+'　误报 '+c.falseAlarms.length+' 个'
     });nodes[active].click()
   });buttons[0].click()
 }

 function policyPanel(level=2,selected=0){
   if(!Number.isInteger(level))level=2;

   modal('<h2>同一批船噪　<span>能量与门限分开比较</span></h2><div id="policy10"><div class="labtrail"><button id="toSamples">返回留出验证</button><button id="csvPolicy">导出交叉复核 CSV</button><button id="at11">对齐误报峰位</button><button id="score15">固定峰位改容差</button></div>'+
    '<p>4 份录音各取 6 段。固定 350 m、720 m、9.84 ms 筛峰间隔和 ±4.5 m 容差。每行有 48 次命中机会，空白组移除目标后重算。</p>'+
    '<div class="labtrail" id="pNoise">'+[.15,.4,.7].map((v,i)=>'<button data-level="'+i+'">σ = '+v.toFixed(2)+'</button>').join('')+'</div><div id="pTable"></div>'+
    '<p id="pExplain"></p><div id="pFiles"></div><p>自动门限由噪声和模板能量共同决定。固定门限沿用 0.3553。4 ms 等能组提高发射幅度，保持与 12 ms 相同的模板能量。点击表格行核对四个文件。</p></div>');
   $('at11').onclick=()=>positionPanel(level,selected);
   $('score15').onclick=scorePanel15;
   const {groups,table}=studyPolicies();
   $('toSamples').onclick=testPanel;$('csvPolicy').onclick=()=>saveControl(...table);
   const paint=()=>{
     const block=groups.filter(g=>g.sigma===[.15,.4,.7][level]);
     $('pNoise').querySelectorAll('button').forEach((b,i)=>{b.setAttribute('aria-pressed',level===i);b.onclick=()=>{level=i;paint()}});
     $('pTable').innerHTML='<div><span>脉冲</span><span>门限</span><span>命中</span><span>误报峰</span><span>空白峰</span></div>'+
       block.map((r,i)=>'<button aria-pressed="'+(i===selected)+'"><span>'+r.label+'</span><span>'+(r.auto?'自动':'固定')+' '+r.gate.toFixed(4)+'</span><b style="--hits:'+100*r.hits/48+'%">'+r.hits+'</b><span>'+r.fp+'</span><span>'+r.bg+'</span></button>').join('');
     $('pTable').querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{selected=i;paint()});
     const q=block[selected],other=block[selected^1];
     $('score15').hidden=level!==2||selected!==1;
     const alerts=q.hits+q.fp,clean=q.list.filter(r=>r.hit===2&&!r.fp).length;
     $('pExplain').textContent=q.label+'　自动 → 固定　'+['hits','fp','bg'].map((k,i)=>['命中','误报峰','空白峰'][i]+' '+(q.auto?q:other)[k]+' → '+(q.auto?other:q)[k]).join('　')+
       '。选中行的报警中，'+(alerts?q.hits+' / '+alerts+' 命中（'+(100*q.hits/alerts).toFixed(2)+'%）':'无报警，精确率未定义')+'，双中且无误报 '+clean+' / 24 段。';
     $('pFiles').innerHTML=ds.names.map((n,i)=>{
       const list=q.list.slice(i*6,i*6+6),sum=k=>list.reduce((s,t)=>s+t[k],0);
       return '<div><b>'+n+'　'+sum('hit')+' / 12</b><span>误报 '+sum('fp')+'　空白 '+sum('bg')+'</span></div>'
     }).join('')
   };
   paint()
 }
 function testPanel(){
   const d=testFiles(),dlg=$('dlg');
   dlg.classList.add('studyTest');
   dlg.addEventListener('close',()=>dlg.classList.remove('studyTest'),{once:true});
   modal(`<h2>留出验证　<span>按录音文件分组</span></h2>
   <div id="external"><div class="labtrail"><button id="vback">返回实测</button><button id="dlNoise">船噪 CSV</button><button id="dlRaw">测线 CSV</button><button id="seePolicy">能量与门限对照</button></div>
   <section><h3>换一批船噪，还能找到两个目标吗？</h3>
   <p>固定 350 m 和 720 m 两个仿真目标。另取四个录音文件，分别截取前 9 秒，切成 6 段。每段 1.5 秒。每次只改变噪声强度，检测规则与原实验一致。</p>
   <div id="sigmas">${d.tests.map((t,i)=>'<button data-sigma="'+i+'">σ = '+t.noise.toFixed(2)+'</button>').join('')}</div>
   <div class="testcolumns"><div id="testcells"></div><div id="testStats"></div></div><p id="oneSample"></p>
   <div class="testkey">每格代表一次实验。格中数字为两个目标中命中的个数，点选可核对斜距。命中容差 ±4.5 m，平均绝对误差只计算已命中的目标。相邻片段出自同一录音。</div></section>
   <section><h3>同一测线，继续向后看 32 次发射</h3>
   <p>NOAA 第 33 至 64 次发射，强峰中位斜距 <b>${d.mid.toFixed(2)} m</b>，相邻变化绝对值中位数 <b>${d.delta.toFixed(2)} m</b>。点图查数。</p>
   <div id="pingBars">${d.depths.map((z,i)=>'<button title="'+(i+33)+' · '+z.toFixed(2)+' m" style="--z:'+z/Math.max(...d.depths)*92+'%" data-ping="'+i+'"></button>').join('')}</div>
   <p id="onePing"></p><div class="testkey">38 kHz 通道，沿用 27 点 Hann 窗和 30 至 300 m 搜索范围。强峰可能来自不同散射体，缺少同步位置真值。</div></section></div>`);
   $('seePolicy').onclick=policyPanel;
   $('vback').onclick=()=>{dlg.close();$('real').click()};
   $('dlNoise').onclick=()=>save('留出船噪.csv',d.noise);$('dlRaw').onclick=()=>save('留出测线.csv',d.track);
   const mark=(el,list)=>list.forEach(n=>n.setAttribute('aria-pressed',n===el));
   const group=$('sigmas').querySelectorAll('button');
   group.forEach((b,i)=>b.onclick=()=>{
     mark(b,group);const r=d.tests[i];
     $('testStats').innerHTML='<strong>'+r.hits+' / 48</strong>命中　·　误报 '+r.fp+' 次<br>纯船噪误报 '+r.bg+' 次<br>平均绝对误差 '+(r.mae??0).toFixed(4)+' m';
     $('testcells').innerHTML=ds.names.map((n,j)=>'<span>'+n+'</span>'+r.list.slice(j*6,j*6+6).map((s,k)=>'<button class="hit'+s.ok+'" title="'+ds.files[j]+'  '+1.5*k+' s">'+s.ok+'</button>').join('')).join('');
     const cells=$('testcells').querySelectorAll('button');
     cells.forEach((u,k)=>u.onclick=()=>{
       const s=r.list[k];mark(u,cells);$('oneSample').textContent=ds.files[Math.floor(k/6)]+'　'+k%6*1.5+' 至 '+(k%6+1)*1.5+' s　'+s.d.map((x,j)=>'AB'[j]+' '+(x==null?'未检出':x.toFixed(2)+' m')).join('　')+'　误报 '+s.fp
     });
     cells[Math.max(0,r.list.findIndex(s=>s.ok<2))].click()
   });group[1].click();
   const bars=$('pingBars').querySelectorAll('button');
   bars.forEach((u,k)=>u.onclick=()=>{mark(u,bars);$('onePing').textContent='第 '+(k+33)+' 次　'+ds.times[k].slice(11,23)+' UTC　'+d.depths[k].toFixed(2)+' m'});bars[0].click()
 }
 // Anonymous paired exercises. Keep selections in memory and never persist identities.
 const quizzes=[
  [['声速 1500 m/s，往返 0.40 s，斜距是多少？','300 m','600 m','150 m'],
   ['一个脉冲经过两条不同的延时路径，输出是什么？','两份延迟并缩放的脉冲相加','两个时延直接相乘','仅剩最后到达的脉冲'],
   ['纯船噪中降低检测门限，最应观察什么？','误报数','目标的真实距离','发射频率'],
   ['回波波形不变，缩短最小峰距，保留的峰会怎样？','可能多报','必然只剩一个','必然等于目标数'],
   ['500 m 和 504 m 各容许误差 1 m，两读数最多相隔多远？','6 m','4 m','2 m'],
   ['卷积尾部绕回开头，检测器一定会误报吗？','要看折回后相关峰是否通过筛选','一定会','一定不会']],
  [['同一声速下，斜距 450 m 的目标往返多久？取声速 1500 m/s。','0.60 s','0.30 s','1.20 s'],
   ['让第二个反射体远离，第一条路径保持不变。卷积中哪一项向右移？','第二路脉冲','第一路脉冲','两路脉冲一起移'],
   ['把两个目标都移走，仍有三个峰通过门限。应如何记录？','三个误报','三个命中','一次漏检'],
   ['保留的峰恰好有两个，怎样判断是否测准？','逐个与真值核对','数出两个即可','只看较高的峰'],
   ['两目标的斜距差为 4 m，各容许误差 1 m。要求峰距大于 7 m，能同时命中吗？','不能','只要初相相同就能','只要反相就能'],
   ['采样点 8 没有越过门限，能排除近端误报吗？','还要检查其余采样点','可以排除','可以断定误报']]
 ];
 quizzes[0].push(
   ['固定时延，只让 B 乘以 −1。叠加能量中的交叉项怎样变化？','变为原来的相反数','保持原值','恒为零'],
   ['累计交叉项为正且不再变化。两路累计能量之和继续增加，叠加能量与该和的比值会怎样？','减小并靠近 1','增大并远离 1','保持不变'],
   ['长度为 64 和 801 的序列用 DFT 相乘，至少取多少点才能保证容纳完整线性卷积？','864','801','863']);
 quizzes[1].push(
   ['两路时延固定，把其中一路反向。两路各自能量之和与交叉项分别怎样变化？','前者不变，后者变号','两者都变号','前者变号，后者不变'],
   ['累计交叉项为负且不再变化。两路累计能量之和继续增加，叠加能量与该和的比值会怎样？','增大并靠近 1','减小并远离 1','保持不变'],
   ['长度为 96 和 961 的序列用 DFT 相乘，至少取多少点才能保证容纳完整线性卷积？','1056','961','1055']);
 const reasoning=['声波走一个来回，R = cτ / 2。','每个延迟冲激产生一份独立的延迟副本，卷积结果是它们的和。','移走目标再计数，留下的检测峰全部属于误报。','筛选条件会改变保留的峰数。须逐个核对位置和误差。','两处向外各偏 1 m，读数之差最大为 4 + 2 = 6 m。','折回改变波形，是否报警还要在近端全段找峰、过门限并筛选。','只改变一路极性，平方项不变，交叉项 2ab 变号。','能量比为 1 加累计交叉项除以两路累计能量之和。交叉项固定，分母增加时，比值更接近 1。','两序列长度分别为 L 和 M，线性卷积长度为 L + M − 1。'];
 // A separate, optional exercise follows the two scored nine-item forms.
 // Its outcome is never merged with the paired pre/post score.
 const apply12=[
   ['筛峰','同一组初相中，甲方案双中 80 组，其中 20 组还报出多余峰。乙方案双中 70 组且无多余峰。按双中且无误报选哪个？','乙方案','甲方案','两者相同','甲有 60 组合格，乙有 70 组。'],
   ['包络','两路载波始终反相。想单独检查延迟的影响，应该固定什么？','固定两路权重，只移动 B 的包络','固定延迟，只改 B 的权重','同时改变延迟与权重','同列的 B 权重相同，能量比之差才反映包络延迟变化。'],
   ['折回','某次试验保留完整原尾，又把尾段复制到开头。近端多报一个目标，远端两目标都测准。怎样解释？','开头新增的波形能独立触发误报','近端误报必然伴随远端漏检','候选峰均是真实目标','复制尾段改变了近端输入。原尾保留，远端检测仍有完整回波。']
 ];
 let applied;
 function transferQuiz(){
   if(applied){
     $('applyForm12').innerHTML=applied.map((row,i)=>'<div class="feedback"><b>'+row[0]+'　'+(row[3]?'正确':'再想想')+'</b><p>'+apply12[i][5]+'</p></div>').join('')+
       '<button id="saveApply12">迁移自测 CSV</button>';
     $('saveApply12').onclick=()=>saveControl('讲评后迁移自测','主题,问题,选择,正确,正确选项',applied);
     return
   }
   $('applyForm12').onsubmit=e=>{
     e.preventDefault();const data=new FormData(e.target);
     applied=apply12.map(([topic,q,...opts],i)=>{const k=+data.get('a'+i);return [topic,q,opts[k],+(k===0),opts[0]]});
     transferQuiz()
   }
 }
 const transferForm=()=>'<details id="apply12"><summary>讲评后迁移自测　·　可选三题，单独计分</summary><form id="applyForm12">'+
   apply12.map(([topic,q,...opts],i)=>{const j=Math.floor(Math.random()*3);
     return '<fieldset><legend>'+topic+'　'+q+'</legend>'+[0,1,2].map(k=>{
       const id=(j+k)%3;
       return '<label><input type="radio" name="a'+i+'" value="'+id+'" required>'+opts[id]+'</label>'
     }).join('')+'</fieldset>'}).join('')+'<button type="submit">核对三题</button></form></details>';
 let first,post,formID,begin;
 const predictions=[];
 // The same three clips, samples and destinations in both arms.
 // The comparison isolates guided action at the pause, with a timed replay control.
 const clip15=[
   {id:'gap',t:107.5,title:'只改筛峰间隔',unit:' ms',path:[6.57,9.84,3.28],ask:'500 m 与 504 m，各允许 ±1 m。保持 12 ms 脉宽，峰数与命中数如何变化？'},
   {id:'sign',t:158.7,title:'只反转第二路',unit:'',path:[-1,1,-1],ask:'固定两个时延和权重，两路各自能量之和、交叉项分别如何变化？'},
   {id:'pad',t:221,title:'改变变换长度',unit:' 点',path:[8266,8302,8304],ask:'144 点脉冲，8161 点通道。读对 500 m 和 510 m 就能保证所有位置都在变换范围内吗？'}
 ];
 const transfer15=[
   ['700、706 m 各允许 ±1 m，保留峰为 701、704、705.5 m。怎样计分？','两命中，一误报','三命中，无误报','一命中，两误报'],
   ['两路能量之和为 10，初始交叉项为 2。只反转第二路，叠加能量变成多少？','8','12','10'],
   ['长度 64 与 193 的序列卷积，取 254 点做频域乘法。两目标都读准，能下什么结论？','有 2 个位置越界，波形差要看末两点','线性卷积已经完整容纳','一定有两个非零值折回']
 ];
 const forecasts16=[
   [['12 ms 脉冲，相关曲线不动。只缩短筛峰间隔，命中数会怎样？','可能不变，也可能增加','必定等于留下的峰数','一定只有一个命中'],
    ['选择判断依据','按位置容差逐一配对','峰越多越准确','只看最高峰']],
   [['两路时延不变。第二路乘以 −1，独立能量之和与交叉项会怎样？','前者不变，后者变号','两者都变号','两者都不变'],
    ['选择判断依据','平方消去负号，乘积保留负号','反相使两路都反向','极性变化等同于移动包络']],
   [['144 点脉冲，8161 点通道。只知道两个距离读对了，能断定线性卷积的位置都装得下吗？','还要核对输出长度','距离正确就能保证','只要没有误报即可'],
    ['选择判断依据','局部读数与序列支撑范围是两种判据','波形差小就没有越界位置','用较长输入的长度就够了']]
 ];
 function option16([question,...choices],name){
   const shift=Math.floor(Math.random()*choices.length);
   return '<fieldset><legend>'+question+'</legend>'+choices.map((_,i)=>{
     const k=(i+shift)%choices.length;
     return '<label><input type="radio" required name="'+name+'" value="'+k+'">'+choices[k]+'</label>'
   }).join('')+'</fieldset>'
 }
 const isMovie=k=>k==='watch'||k==='take';
 const initMovie15=()=>({chapter:0,events:[],choices:null,score:null,forecasts:[],clock:[]});
 let movie15=initMovie15();
 function log15(kind,value=0){
   movie15.events.push([Math.round(performance.now()-learning),movie15.chapter,kind,value]);
 }
 function writeMovie15(){
   save('接手观察-'+session+'.csv',['session,arm,assignment,elapsed_ms,task,event,value',...movie15.events.map(row=>[session,arm,assignment,row[0],clip15[row[1]]?.id||'independent',row[2],row[3]].join(','))].join('\r\n'))
 }
 function movieStudy15(){
   const item=clip15[movie15.chapter],manual=arm==='take',current=movie15;
   const src=(location.pathname.endsWith('/index.html')?'../':'./')+'深海回响-V18.0-五分钟宣传片-2K60.mp4';
   const wrap=$('pilotForm');
   $('info').querySelector('h2').textContent='课堂测评　片段学习';
   if(current.events.at(-1)?.[1]===current.chapter&&current.events.at(-1)[2]!=='retry')log15('retry');
   wrap.innerHTML='<section id="watch15"><div class="labtrail"><b>'+groups[arm]+'　·　'+(current.chapter+1)+' / 3　'+item.title+'</b><button id="savePre14">保存前测</button><button id="events15">操作记录</button></div>'+
    '<p>'+item.ask+'</p><div id="case15"><video muted playsinline hidden id="movie15"></video><div id="study15" hidden></div></div><p id="tell15" role="status">看完片段，在暂停处对照两种条件。</p>'+
    '<div class="labtrail"><button id="act15">播放片段</button><button id="reset15">从本段开头重试</button><button id="stop15">结束并重测</button></div></section>';
   const v=$('movie15'),panel=$('study15'),msg=$('tell15'),button=$('act15'),dlg=$('dlg'),start=item.t-4;
   dlg.scrollTop=0;
   const valid=()=>v.isConnected&&dlg.open&&movie15===current;
   const savePre=$('savePre14');savePre.onclick=writePair;$('events15').onclick=writeMovie15;
   $('reset15').onclick=()=>{v.pause();log15('retry');movieStudy15()};
   $('stop15').onclick=()=>{if(confirm('清空本次记录并重测吗？')){first=post=applied=null;movie15=initMovie15();predictions.length=0;dlg.close();pilot()}};
   const fail=()=>{if(!valid()||button.textContent==='读取失败')return;button.disabled=true;button.textContent='读取失败';msg.textContent='未能读取同目录的 V18.0 成片。检查文件后重试，或保存前测、结束重测并改选图示对照。';log15('unavailable')};
   // Never assign the video source before committing the first prediction.
   // A retry opens only the clip, never a chance to change the prediction.
   function unlock(){
     $('forecast16')?.remove();
     v.hidden=false;v.src=src;button.hidden=false;$('reset15').hidden=false;
     msg.textContent='已锁定预测。播放片段，核对判断。'
   }
   if(!current.forecasts[current.chapter]){
     button.hidden=true;$('reset15').hidden=true;
     v.insertAdjacentHTML('beforebegin','<form id="forecast16">'+forecasts16[current.chapter].map((q,i)=>option16(q,'f'+i)).join('')+'<div class="labtrail"><button type="submit">锁定预测与依据</button></div></form>');
     msg.textContent='先独立判断。首次选择保留至本轮结束。';
     const form=$('forecast16');
     form.onsubmit=e=>{
       e.preventDefault();
       if(!valid()||current.forecasts[current.chapter])return;
       const answers=new FormData(form),codes=[+answers.get('f0'),+answers.get('f1')];
       current.forecasts[current.chapter]=codes;
       log15('prediction',codes[0]);log15('reason',codes[1]);unlock()
     }
   }else unlock();
   // GitHub's release filename is different. Keep the prediction locked
   // and the same video element so a pending seek still receives metadata.
   let alternate=false;
   v.onerror=()=>{
     if(!valid()||!v.error)return;
     if(alternate||v.readyState||v.played.length)return fail();
     alternate=true;
     v.src=src.slice(0,src.lastIndexOf('/')+1)+'-V18.0-.-2K60.mp4'
   };
   if(v.error)v.onerror();
   dlg.addEventListener('close',()=>{if(!dlg.open&&v.isConnected)v.pause()},{once:true});
   function awaitStop(t,done){
     const to=Math.round(t*60);
     v.onseeked=()=>{
       if(!valid()||v.seeking||Math.abs(v.currentTime*60-to)>.25)return;
       v.onseeked=null;done()
     };
     v.currentTime=to/60;
   }
   button.onclick=()=>{
     button.disabled=true;button.textContent='放映中';msg.textContent='观察片中的波形与读数。';
     const startFilm=()=>{
       if(!valid())return;
       log15('start',start);
       awaitStop(start,()=>{
         v.play().then(()=>{
           const tick=()=>{
             if(!valid()){v.pause();return}
             if(v.currentTime<item.t-.004){requestAnimationFrame(tick);return}
             v.pause();awaitStop(item.t,()=>{
               log15('pause',item.t);button.disabled=false;
               msg.textContent='已暂停。'+(manual?'接手后依次改变两次参数。':'接下来自动演示两次相同的参数变化。');
               button.textContent=manual?'接手实验':'观看演示';button.onclick=enter
             })
           };tick()
         }).catch(fail)
       })
     };
     if(v.readyState>=1)startFilm();else v.onloadedmetadata=startFilm
   };
   function draw(step){
     // Each display gets 2.5 s of foreground time. A manual choice in that
     // period is queued and committed at its end. Late clicks are recorded.
     const entered=performance.now(),minimum=2500;
     log15('condition',item.path[step]);
     const k=item.path[step],long=item.id==='gap',energy=item.id==='sign';
     let data,desc,mult,marks=[],scale;
     if(long){
       const a=echoTheory(12,4),r=frozenPeaks(a,k);
       data=a.score.slice(7904,8161);mult=66;scale='相关输出　494 至 510 m';
       marks=r.groups.map(j=>j-7904);
       desc=r.peaks.length+' 峰　命中 '+r.hit+' / 2　误报 '+r.fp+'　｜　'+r.peaks.join('、')+' m'
     }else if(energy){
       const q=echoPolarity(k);data=q.rx.slice(8000,8208);mult=57;scale='叠加幅度　样本 0 至 207';
       desc='交叉项 × 10³　'+(q.crossEnergy*1000).toFixed(5)+'　能量比 '+q.ratio.toFixed(4)+'　两路能量之和保持不变'
     }else{
       const r=studyWrap(510,[k]).cases[0];data=r.rx.slice(0,112);mult=184;scale='开头的重建回波　样本 0 至 111';
       desc='读数 '+r.test.peaks.join(' / ')+' m　越界 '+r.fold+' 点　最大波形差 '+(r.maxError<1e-10?'＜10⁻¹⁰':r.maxError.toFixed(5))
     }
     const x=i=>(10+620*i/(data.length-1)).toFixed(2),y=i=>(63-data[i]*mult).toFixed(2);
     panel.innerHTML='<div class="stage15"><b>'+item.title+'　'+k+item.unit+'</b><span>'+scale+'</span></div>'+
      '<svg viewBox="0 0 640 124" role="img" aria-label="'+scale+'"><path d="M10 63H630" stroke="#6a8896"/><path d="'+Array.from(data,(v,i)=>(i?'L':'M')+x(i)+' '+y(i)).join('')+'" stroke="#88efdc" stroke-width="1.6" fill="none"/>'+marks.map(j=>'<circle cx="'+x(j)+'" cy="'+y(j)+'" r="4.5" fill="#ffd896"/>').join('')+'</svg>'+
      '<p>'+desc+'</p><div class="labtrail" id="targets15"></div>';
     const controls=$('targets15');
     const finish=step===2,next=item.path[step+1];
     let queued=!manual||finish,completed=false,seen=0,prev=entered;
     const message=()=>{msg.textContent=finish?'对照刚才的两次变化。':!manual?'稍后自动切换至 '+next+item.unit:queued?'已选 '+next+item.unit+'，观察结束后切换。':'请选择 '+next+item.unit+'，开始比较。'};
     const meter=document.createElement('progress');meter.max=minimum;meter.value=0;meter.setAttribute('aria-label','本档观察进度');
     for(const u of [...new Set(item.path)]){
       const b=document.createElement('button');b.textContent=(energy&&u>0?'+':'')+u+item.unit;b.setAttribute('aria-pressed',k===u);b.disabled=!manual||finish||u!==next;controls.append(b);
       b.onclick=()=>{if(!valid()||queued)return;queued=true;log15('choose',u);b.disabled=true;message()}
     }
     controls.append(meter);message();
     function wait16(now){
       if(!valid()||!meter.isConnected||completed)return;
       if(!document.hidden)seen+=Math.min(125,Math.max(0,now-prev));
       meter.value=seen;prev=now;
       if(!queued||seen<minimum){requestAnimationFrame(wait16);return}
       completed=true;
       log15('seen_ms',Math.round(seen));
       if(!finish){
         log15(manual?'set':'replay',next);draw(step+1);return
       }
       msg.textContent='比较两次变化，再回到原来的暂停帧。';
       button.hidden=false;button.textContent='回到原帧';button.onclick=()=>{
         button.disabled=true;panel.hidden=true;v.hidden=false;
         awaitStop(item.t,()=>{
           log15('return',v.currentTime);$('reset15').hidden=true;
           const last=current.chapter===2;
           button.textContent=last?'进入后测':'下一段';button.disabled=false;
           msg.textContent='已返回 '+v.currentTime.toFixed(2)+' s，'+(last?'三项任务完成。请按教师统一时间进入后测。':'本段完成。');
           button.onclick=()=>{current.chapter++;if(last){dlg.close();pilot()}else movieStudy15()}
         })
       }
     }
     requestAnimationFrame(wait16)
   }
   function enter(){
     log15(manual?'take':'watch',item.path[0]);v.hidden=true;panel.hidden=false;button.hidden=true;draw(0)
   }
 }


 window.recordPrediction=(section,question,choice,answer,ok,detail)=>{
   if(first&&!post)predictions.push([predictions.length+1,section,question,choice,answer,'"'+detail.replaceAll('"','""')+'"',+ok])
 };
 const downloadTrials=()=>saveControl('课堂预测记录','顺序,实验标识,问题,预测,答案,揭晓时的实验记录,正确',predictions);
 // Data contract for paired 9-item forms. Anonymous codes link pretest-only
 // and completed exports even after files from many classroom PCs are copied.
 const topics=['时延测距','卷积','误报','筛峰','容差','判峰边界','交叉项','能量比','补零长度'];
 const tags=['range','convolution','alarm','peaks','spacing','wrap','cross','ratio','pad'];
 const sets=[[0,1,2],[3,4],[6,7],[5,8]],names=['基础','峰距','干涉','折回'];
 const headers=['stage','version',...tags.map(k=>k+'_choice'),...tags.map(k=>k+'_hit'),'total','seconds','clarity','condition','session','learning_s','assignment'];
 const total=a=>a.reduce((s,n)=>s+n,0);
 const points=(a,indices)=>total(indices.map(i=>a.hit[i]));
 const code=()=>Array.from(crypto.getRandomValues(new Uint8Array(8)),x=>x.toString(16).padStart(2,'0')).join('');
 const groups={static:'静态读图',live:'交互实验',watch:'片段固定演示',take:'片段暂停接手'};
 const mfields=['u1','u2','u3','transfer','trials','returns','entry_s','retries','transfer_s','clarity_s','observed_s','predict_1','reason_1','predict_2','reason_2','predict_3','reason_3'];
 // Both film arms solve the same unseen transfer problem, before feedback.
 // No candidate is marked correct until both configurations have been locked.
 const taskFields=['practice','pass_ms','decoy_ms','practice_ok','practice_reason','practice_s','practice_moves','explain_s'];
 const practiceReasons=[
   '两次都读出两个峰，为什么仍可能只有一组达标？',
   '每个峰都要与不同目标在容差内配对',
   '两个峰只要过了门限就能同时命中',
   '峰数相同就表示峰的位置也相同'
 ];
 let example17;
 function transferModel17(){
   // 8 ms at 12 kHz, A at 500 m, B at 506 m, an unchanged noiseless trace.
   return example17||(example17=studySignal(96,6,1,0,3.5))
 }
 function practiceCase(ms){
   const model=transferModel17();
   return studyRanked(model.test.candidates,model.truth,12*ms,1)
 }
 function grade17(a,b){
   const x=practiceCase(a),y=practiceCase(b);
   return +(x.hit===2&&x.fp===0&&y.peaks.length===2&&y.fp>0)
 }
 function record17(){
   const t=practice18()[0];
   if(!t||t.status!=='done')return [t?.status==='skip'?'skip':'pending',...taskFields.slice(1).map(()=>'')];
   return ['done',...t.pair,grade17(...t.pair),t.reason,t.seconds,t.moves,t.explain]
 }
 function read17(o,valid){
   const state=o.practice;
   if(state==='pending'||state==='skip'){
     if(taskFields.slice(1).some(k=>o[k]!==''))throw Error('实操尚未提交');
     return {state}
   }
   if(state!=='done'||![o.pass_ms,o.decoy_ms].every(x=>valid(x)&&+x>=2&&+x<=11&&Number.isInteger(4*x))||
      !/^[012]$/.test(o.practice_reason)||!valid(o.practice_s)||!valid(o.explain_s)||!/^\d+$/.test(o.practice_moves)||
      !Number.isSafeInteger(+o.practice_moves)||o.practice_ok!==String(grade17(+o.pass_ms,+o.decoy_ms)))throw Error('独立实操');
   return {state,ok:+o.practice_ok,reason:+(o.practice_reason==='0'),seconds:+o.practice_s}
 }
 // All arms that used the film get the same new problems. Keep prediction,
 // post-exploration lock and explanation separate from the nine-item score.
 const transfer18=[
   {
     name:'筛峰',key:'gap',label:'筛峰间隔',unit:' ms',range:[2,11,.25,3.5],
     fixed:'500 m 与 506 m，脉宽 8 ms，门限 0.12，零噪声，容差 ±1 m。',
     first:['只把筛峰间隔从 9.25 ms 调到 9.50 ms，保留峰仍有两个。命中数有可能减少吗？','可能减少','必然不变','必然增加'],
     because:['选出依据','一个峰被筛掉后，下一个峰可能超出容差','只要保留两个峰，就能同时命中','筛峰间隔决定目标的真实位置'],
     aim:'找出两组都只留两个峰的设置。一组双中，另一组有误报。',
     slots:['双中且无误报','有误报'],grade:grade17,
     explain:'5 ms 留下 500 和 506 m。9.25 ms 时第二个峰为 507 m，正好合格。9.50 ms 时它改为 507.5 m，偏差超过 1 m。'
   },{
     name:'干涉',key:'phase',label:'B 载波初相',unit:'°',range:[0,315,45,90],
     fixed:'500 与 503 m，8 ms，1500 Hz，声速 1500 m/s。固定包络，A 初相 0°，无噪声。',
     first:['只把 B 初相从 0° 调到 180°，叠加能量会怎样变？','减小','不变','增大'],
     because:['选出依据','两路相差 6 个周期，反转后正交叉项变负','两路延迟不同，所以交叉项总为零','改初相让第二路晚到半个周期'],
     aim:'找出两档相位。能量比等于叠加能量除以两路各自能量之和。',
     slots:['能量比大于 1.14','能量比小于 0.86'],
     grade:(a,b)=>+(signal18(a).ratio>1.14&&signal18(b).ratio<.86),
     explain:'两路相差 48 个采样间隔，即 6 个载波周期。B 从 0° 转至 180°，两路各自能量不变，交叉项变号。能量比从 1.159755 降到 0.840245。'
   },{
     name:'补零',key:'fft',label:'变换长度',unit:' 点',range:[8264,8276,1,8267],
     fixed:'500 m 与 508 m，发射初相 45°，Hann 窗脉冲长 144 点，通道长 8129 点。零噪声。',
     first:['8271 点变换的波形差小于 10⁻¹⁰，可以容纳线性卷积的所有位置吗？','仍差一个位置','恰好容纳','还空一个位置'],
     because:['选出依据','完整长度由两个输入的长度决定，末点可以恰为零','波形差小就没有位置越界','距离读对就保证波形完整'],
     aim:'比较频域还原与线性卷积。误差取各点绝对差的最大值。',
     slots:['有越界且误差低于 10⁻¹⁰','完整容纳的最短长度'],
     grade:(a,b)=>+(fold18(a).fold>0&&fold18(a).maxError<1e-10&&b===fold18(b).width),
     explain:'144 + 8129 − 1 = 8272。8271 点时仅末点越界，Hann 窗末点为零。8272 点才完整容纳。'
   }
 ];
 const signal18=phi=>studySignal(96,3,1,phi,9.84);
 const fold18=n=>studyWrap(508,[n],45).cases[0];
 const fields18=transfer18.flatMap(({key},i)=>['prediction','basis',...(i?['status','a','b','ok','seconds','moves']:[])].map(k=>key+'_'+k));
 const practice18=()=>movie15.tasks??=transfer18.map(({range})=>({ms:range[3],moves:0,pair:[null,null]}));
 function record18(){
   return practice18().flatMap((t,i)=>[...(t.prediction||['','']),...(i?[t.status||'pending',
     ...(t.status==='done'?[...t.pair,transfer18[i].grade(...t.pair),t.seconds,t.moves]:['','','','',''])]:[])])
 }
 function read18(o,gate,valid){
   let pending=false;
   return transfer18.map(({key,range,grade},i)=>{
     const get=k=>o[key+'_'+k],state=i?get('status'):gate.state;
     const p=get('prediction'),r=get('basis'),known=p!=='';
     if(!['done','pending','skip'].includes(state)||((p!==''||r!=='')&&(!/^[012]$/.test(p)||!/^[012]$/.test(r)))||
        (state==='done'&&!known)||(pending&&(known||state!=='pending')))throw Error('独立预测顺序');
     pending=state==='pending';
     const task={state,known,p:+(p==='0'),basis:+(r==='0'),ok:gate.ok};
     if(i){
       const [lo,hi,step]=range,params=[get('a'),get('b')];
       if(state==='done'){
         if(!params.every(v=>valid(v)&&+v>=lo&&+v<=hi&&Number.isInteger((+v-lo)/step))||
            !valid(get('seconds'))||!/^\d+$/.test(get('moves'))||!Number.isSafeInteger(+get('moves'))||
            get('ok')!==String(grade(...params.map(Number))))throw Error('独立实操重算');
         task.ok=+get('ok')
       }else if([...params,get('ok'),get('seconds'),get('moves')].some(x=>x!==''))throw Error('未提交的实操有多余数据')
     }
     return task
   })
 }
 function run18(){
   const tasks=practice18(),i=tasks.findIndex(t=>!t.status);
   const t=tasks[i],item=transfer18[i],dlg=$('dlg'),locked=t.locked;
   const {name,key,label,unit,fixed,range:[lo,hi,step]}=item;
   const log=(id,n)=>log15(i?key+'_'+id:id,n);
   const header='<h2>独立实操　'+(i+1)+' / 3　'+name+'</h2><div id="pilotForm"><section id="independent17"><p>'+fixed+'</p>';
   function setup(content){
     modal(header+content+'<div class="labtrail backup17"><button id="savePilot">暂存已完成的测评</button><button id="events15">操作记录 CSV</button>'+
       (locked?'':'<button id="skip17">跳过本题</button>')+'</div></section></div>');
     dlg.scrollTop=0;$('savePilot').onclick=writePair;$('events15').onclick=writeMovie15;
     if(!locked)$('skip17').onclick=()=>{if(confirm('跳过本题并保留已锁定的预测吗？'))finish('skip')}
   }
   function finish(status){
     if(t.status)return;
     t.status=status;log('practice_'+status);dlg.close();pilot()
   }
   if(!t.prediction){
     setup('<form id="forecast18">'+option16(item.first,'prediction')+option16(item.because,'basis')+
       '<div class="labtrail"><button type="submit">锁定预测与依据，开始试验</button></div></form><p>三题全部提交或跳过后统一讲评。</p>');
     $('forecast18').onsubmit=e=>{
       e.preventDefault();if(t.prediction||t.status)return;
       const f=new FormData(e.target);
       t.prediction=[+f.get('prediction'),+f.get('basis')];
       log('predict',t.prediction[0]);log('basis',t.prediction[1]);
       t.start=performance.now();dlg.close();run18()
     };return
   }
   setup((locked?'<p>两组设置已锁定。再选一次依据，比较试验前后的想法。</p>':
     '<p>'+item.aim+'</p>'+
     '<label for="search17">'+label+'<input type="range" id="search17" min="'+lo+'" max="'+hi+'" step="'+step+'" value="'+t.ms+'"><output id="read17"></output></label>'+
     '<svg role="img" viewBox="0 0 700 164" id="view17" aria-label="'+['相关曲线和保留峰','叠加回波','还原波形与线性卷积开头的差'][i]+'"></svg><p id="find17" role="status"></p>')+
     '<div id="pair17">'+item.slots.map((desc,j)=>'<div><b>'+desc+'</b><output id="slot17'+j+'"></output>'+(locked?'':'<button type="button" aria-label="记作'+desc+'" data-store17="'+j+'">记下当前设置</button>')+'</div>').join('')+'</div>'+
     (locked?'<form id="why17">'+option16(practiceReasons,'why')+'<div class="labtrail"><button type="submit">提交依据，进入下一题</button></div></form>':
     '<div class="labtrail"><button id="lock17" disabled>锁定两组设置</button></div>'));
   const value=x=>(i?x:x.toFixed(2))+unit;
   function slots(){
     t.pair.forEach((v,j)=>{
       $('slot17'+j).textContent=v===null?'待记录':value(v)+' · '+(i===0?practiceCase(v).peaks.join(' / ')+' m':i===1?'能量比 '+signal18(v).ratio.toFixed(6):'最大差 '+fold18(v).maxError.toExponential(2))
     });
     if(!locked)$('lock17').disabled=t.pair.includes(null)
   }
   slots();
   if(locked){
     $('why17').onsubmit=e=>{
       e.preventDefault();if(t.status)return;
       t.reason=+new FormData(e.target).get('why');
       t.explain=((performance.now()-t.locked)/1000).toFixed(3);
       log('explain',t.reason);finish('done')
     };return
   }
   const input=$('search17'),chart=$('view17');
   function draw(){
     const n=t.ms;
     let data,mult,marks=[],ticks,text,caption;
     if(!i){
       const r=practiceCase(n);
       data=transferModel17().score.slice(7904,8193);mult=110;ticks=[494,500,506,512];
       marks=r.groups.map(q=>q-7904);caption='相关值　/　斜距 m';
       text='保留峰 / m　'+r.peaks.join('　')
     }else if(i===1){
       const q=signal18(n);
       data=q.rx.slice(8000,8144);mult=96;ticks=[0,48,96,143];caption='回波幅度　/　样本';
       text='叠加能量比　'+q.ratio.toFixed(6)+'　　交叉项 × 10³　'+(1000*q.cross).toFixed(6)
     }else{
       const q=fold18(n);
       data=q.rx.slice(0,9);mult=50/Math.max(1e-10,...data.map(Math.abs));ticks=[0,2,4,6,8];
       caption='开头差值　/　样本　纵轴自适应';
       text='越界 '+q.fold+' 个位置　　最大波形差 '+q.maxError.toExponential(4)
     }
     const x=j=>32+636*j/(data.length-1),y=v=>78-mult*v;
     const trace=Array.from(data,(v,j)=>(j?'L':'M')+x(j).toFixed(2)+' '+y(v).toFixed(2)).join('');
     chart.innerHTML='<path d="M32 78H668" stroke="#456575"/><path d="'+trace+'" stroke="#86ded7" stroke-width="2" fill="none"/>'+
       '<text x="32" y="21" fill="#b3d9de" font-size="18">'+caption+'</text>'+
       ticks.map(d=>'<text x="'+x(i?d:d*16-7904)+'" y="155" text-anchor="middle" fill="#cde0e8" font-size="21">'+d+'</text>').join('')+
       marks.map(j=>'<circle cx="'+x(j)+'" cy="'+y(data[j])+'" r="5" fill="#ffd18c"/>').join('');
     $('read17').textContent=value(n);$('find17').textContent=text
   }
   draw();
   input.oninput=()=>{t.ms=+input.value;draw()};
   input.onchange=()=>{t.moves++;log(i?'adjust':'adjust_ms',+input.value)};
   for(const btn of $('pair17').querySelectorAll('button'))btn.onclick=()=>{
     const j=+btn.dataset.store17;t.pair[j]=t.ms;slots();log('save_'+j,t.ms)
   };
   $('lock17').onclick=()=>{
     if(t.pair.includes(null)||t.locked)return;
     t.locked=performance.now();t.seconds=((t.locked-t.start)/1000).toFixed(3);
     log('lock_ms',Math.round(t.locked-t.start));
     if(i)finish('done');else{dlg.close();run18()}
   }
 }
 function result18(){
   return practice18().map((t,i)=>{
     const {name,grade,explain,unit}=transfer18[i];
     const forecast=t.prediction?'首次预测'+(t.prediction[0]===0?'正确':'有误')+'，依据'+(t.prediction[1]===0?'正确':'有误'):'未预测';
     const mark=t.status==='done'?(grade(...t.pair)?'复现成功':'未复现')+'　'+t.pair.join(' / ')+unit+'　'+t.seconds+' s':'跳过操作';
     const values=i||t.status!=='done'?'':t.pair.map(ms=>{const r=practiceCase(ms);return '<p>'+ms.toFixed(2)+' ms　'+r.peaks.join(' / ')+' m　命中 '+r.hit+'　误报 '+r.fp+'</p>'}).join('');
     return '<article class="feedback"><b>'+name+'　'+forecast+'　·　'+mark+'</b>'+values+'<p>'+explain+'</p></article>'
   }).join('')
 }
 function summary18(blocks){
   const csv=['分组,条件,实验,配对,有本版任务,未提交,跳过,已预测,首次预测正确,预测依据正确,两项均正确,已交实操,探索后复现,已交者首次预测正确,预测错误后复现,预测正确后未复现'];
   let html='';
   for(const g of blocks.filter(b=>b.order==='合计'&&isMovie(b.arm))){
     const tasks=g.full.flatMap(([,r])=>r.tasks?[r.tasks]:[]);
     if(!tasks.length)continue;
     html+='<article class="feedback"><b>'+g.label+' · '+g.name+'　预测与探索　'+tasks.length+' 份</b>';
     transfer18.forEach(({name},i)=>{
       const all=tasks.map(t=>t[i]),done=all.filter(t=>t.state==='done'),known=all.filter(t=>t.known);
       const count=f=>all.filter(f).length,n=known.length,p=count(t=>t.p),ok=done.filter(t=>t.ok).length;
       const skip=count(t=>t.state==='skip'),missing=count(t=>t.state==='pending');
       html+='<p>'+name+'　首次预测 '+p+' / '+n+'　依据 '+count(t=>t.basis)+' / '+n+'　探索后复现 '+ok+' / '+done.length+'　跳过 '+skip+'　未提交 '+missing+'</p>';
       csv.push([g.label,g.name,name,g.full.length,all.length,missing,skip,n,p,count(t=>t.basis),count(t=>t.p&&t.basis),done.length,ok,
         done.filter(t=>t.p).length,done.filter(t=>!t.p&&t.ok).length,done.filter(t=>t.p&&!t.ok).length].join(','))
     });
     html+='</article>'
   }
   if(html)html+='<div class="labtrail"><button id="stepsCSV18">三项实操与首次预测 CSV</button></div>';
   return {html,csv}
 }
 function practiceSummary(blocks){
   const csv=['分组,条件,后测配对,已交实操,跳过,未提交,旧版未设任务,探索后首次锁定成功,成功率,Wilson95下限,Wilson95上限,依据正确,实操与依据均正确,中位用时秒'];
   let html='';
   for(const g of blocks.filter(g=>isMovie(g.arm)&&g.order==='合计'&&g.full.length)){
     const all=g.full.map(r=>r[1].task),done=all.filter(r=>r?.state==='done'),n=done.length;
     if(!all.some(Boolean))continue;
     const count=k=>all.filter(r=>r?.state===k).length;
     const hits=total(done.map(r=>r.ok)),why=total(done.map(r=>r.reason)),both=total(done.map(r=>r.ok*r.reason));
     const times=done.map(r=>r.seconds).sort((a,b)=>a-b);
     let metrics=['','',''],median='';
     html+='<p>'+g.label+' · '+g.name+'　筛峰独立实操 '+n+' / '+all.length+'　跳过 '+count('skip')+'　未提交 '+count('pending')+'　旧版 '+count(undefined);
     if(n){
       const z=1.95996398454,p=hits/n,base=1+z*z/n,mid=(p+z*z/(2*n))/base,delta=z*Math.sqrt((p*(1-p)+z*z/(4*n))/n)/base;
       metrics=[p,Math.max(0,mid-delta),Math.min(1,mid+delta)];
       median=((times[(n-1)>>1]+times[n>>1])/2).toFixed(3);
       const pct=v=>(100*v).toFixed(1)+'%';
       html+='。探索后首次锁定成功 '+hits+' / '+n+'，'+pct(p)+'（95% Wilson 区间 '+pct(metrics[1])+' 至 '+pct(metrics[2])+'）。依据正确 '+why+' 人，两项均正确 '+both+' 人，中位用时 '+median+' s'
     }
     html+='。</p>';
     csv.push([g.label,g.name,all.length,n,count('skip'),count('pending'),count(undefined),hits,...metrics.map(x=>x===''?x:x.toFixed(6)),why,both,median].join(','))
   }
   if(html)html+='<div class="labtrail"><button id="handsCSV17">独立实操汇总 CSV</button></div>';
   return {html,csv}
 }
 const legacyHeader=headers.concat(mfields),filmHeader=legacyHeader.concat(taskFields),full18=filmHeader.concat(fields18);
 let arm,assignment,session,learning,elapsed=0;
 function writePair(){
   // Pretest-only files always keep identical pre rows. Repeated submissions
   // are deduplicated and conflicting records excluded by the reader.
   const record=isMovie(arm),format=record?full18:headers;
   const events=movie15.events,count=k=>events.filter(r=>r[2]===k).length;
   const sec=events.flatMap((r,i)=>{
     const next=events[i+1];
     return r[2]==='pause'&&next?.[2]===arm&&next[1]===r[1]?[(next[0]-r[0])/1000]:[]
   });
   const extra=post&&record?[...movie15.choices,movie15.score,count(arm==='take'?'set':'replay'),new Set(events.filter(r=>r[2]==='return').map(r=>r[1])).size,(total(sec)/Math.max(sec.length,1)).toFixed(3),count('retry'),...movie15.clock,
      (total(events.filter(r=>r[2]==='seen_ms').map(r=>r[3]))/1000).toFixed(3),...movie15.forecasts.flat(),...record17(),...record18()]:[];
   save('课堂测评-'+session+(post?'':'-仅前测')+'.csv',[format.join(','),...[first,post].filter(Boolean).map((a,i)=>
    [i?'post':'pre',a.id,...a.choice,...a.hit,a.sum,a.seconds,a.rate,arm,session,i?elapsed:'',assignment,...(record?i?extra:mfields.concat(taskFields,fields18).map(()=>''):[])].join(','))].join('\r\n'))
 }
 const cohortButton='<button type="button" id="cohort14">班级汇总</button>';
 function resultStats(rows){
   if(!rows.length)return;
   const mean=get=>total(rows.map(get))/rows.length;
   const pre=mean(r=>r[0].sum),end=mean(r=>r[1].sum);
   return [pre,end,end-pre,...sets.map(ind=>mean(r=>points(r[1],ind)-points(r[0],ind))),mean(r=>r[0].seconds),mean(r=>r[1].seconds),mean(r=>r[1].study),mean(r=>r[1].rating)]
 }
 function parseFile(raw){
   const lines=raw.replace(/^\uFEFF/,'').trim().split(/\r?\n/);
   const head=lines.shift(),v18=head===full18.join(','),v17=v18||head===filmHeader.join(','),video=v17||head===legacyHeader.join(','),format=v18?full18:v17?filmHeader:video?legacyHeader:headers;
   if(head!==format.join(',')||!lines.length||lines.length>2)throw Error('表头或行数');
   return lines.map((row,k)=>{
     const arr=row.split(',');
     if(arr.length!==format.length)throw Error('列数');
     const o=Object.fromEntries(format.map((key,i)=>[key,arr[i]])),id='AB'.indexOf(o.version),valid=x=>/^\d+(\.\d+)?$/.test(x)&&Number.isFinite(+x);
     if(!['A','B'].includes(o.version)||!(video?['watch','take']:['static','live']).includes(o.condition)||!['watch','take','static','live','random'].includes(o.assignment)||
       o.assignment!=='random'&&o.condition!==o.assignment||!/^[a-f0-9]{16}$/.test(o.session)||o.stage!==['pre','post'][k]||
       !valid(o.seconds)||(k?(!/^[1-5]$/.test(o.clarity)||!valid(o.learning_s)):(o.clarity||o.learning_s)))throw Error('分组或阶段');
     const hit=tags.map((key,i)=>{
       const idx=quizzes[id][i].slice(1).indexOf(o[key+'_choice']);
       if(idx<0||o[key+'_hit']!==String(+(idx===0)))throw Error('选项与得分');
       return +(idx===0)
     });
     if(String(total(hit))!==o.total)throw Error('总分');
     if(video){
       if(!k&&format.slice(headers.length).some(f=>o[f]!==''))throw Error('前测多余记录');
       if(k){
         const options=[o.u1,o.u2,o.u3];
         if(options.some(x=>!/^[012]$/.test(x))||String(options.filter(x=>x==='0').length)!==o.transfer||
            !/^\d+$/.test(o.trials)||+o.trials<6||o.returns!=='3'||!valid(o.entry_s)||!/^\d+$/.test(o.retries))throw Error('迁移与操作');
         if(![o.transfer_s,o.clarity_s,o.observed_s].every(valid)||+o.observed_s<22.5||mfields.slice(11).some(f=>!/^[012]$/.test(o[f])))throw Error('分段用时或预测');
       }
     }
     const task=v17&&k?read17(o,valid):null;
     const mainRow=arr.slice(0,legacyHeader.length).join(',');
     const tasks=v18&&k?read18(o,task,valid):null;
     const locks=tasks&&arr.slice(legacyHeader.length);
     return {id,video,task,tasks,locks,mainRow,extra:video&&k?mfields.slice(3).map(f=>+o[f]):null,arm:o.condition,assignment:o.assignment,session:o.session,hit,sum:total(hit),seconds:+o.seconds,rating:+o.clarity,study:+o.learning_s,row}
   })
 }
 function aggregate(files){
   const pairs=new Map(),bad=new Set();
   let invalid=0,repeated=0;
   for(const text of files){
     let data;
     try{data=parseFile(text)}catch{invalid++;continue}
     const [a,b]=data,old=pairs.get(a.session);
     if(b&&(a.session!==b.session||a.id===b.id||a.arm!==b.arm||a.assignment!==b.assignment)){invalid++;continue}
     if(old){
       // A pending backup may be followed by an otherwise identical completed
       // post-test. Never merge conflicting answers or two different locks.
       if(b&&old[1]&&b.tasks&&old[1].tasks&&old[0].row===a.row&&old[1].mainRow===b.mainRow){
         // A later snapshot can only fill a blank or finish a pending task.
         const precedes=(x,y)=>x.locks.every((v,i)=>v===''||v==='pending'||v===y.locks[i]);
         if(precedes(old[1],b))pairs.set(a.session,data);
         else if(!precedes(b,old[1])){bad.add(a.session);continue}
         repeated++;continue
       }
       if(b&&old[1]&&b.task&&old[1].task&&old[0].row===a.row&&old[1].mainRow===b.mainRow&&
          (b.task.state==='pending')!==(old[1].task.state==='pending')){
         if(old[1].task.state==='pending')pairs.set(a.session,data);
         repeated++;continue
       }
       if(old[0].row!==a.row||b&&old[1]&&old[1].row!==b.row){bad.add(a.session);continue}
       if(old[1]||!b){repeated++;continue}
     }
     pairs.set(a.session,data)
   }
   for(const k of bad)pairs.delete(k);
   const rows=[...pairs.values()],blocks=[];
   for(const [label,filter] of [['随机',a=>a.assignment==='random'],['指定',a=>a.assignment!=='random']]){
     for(const key of ['watch','take','static','live']){
       const assigned=rows.filter(([a])=>filter(a)&&a.arm===key);
       if(!assigned.length)continue;
       for(const version of [null,0,1]){
         const base=assigned.filter(([a])=>version===null||a.id===version);
         if(!base.length)continue;
         const full=base.filter(r=>r.length===2),stats=resultStats(full);
         blocks.push({label,arm:key,name:groups[key],order:version===null?'合计':version?'BA':'AB',n:base.length,full,stats})
       }
     }
   }
   return {blocks,invalid,repeated,bad:bad.size,n:rows.length}
 }
 // A second set of different conditions is answered independently after
 // class. The participant brings the original anonymous CSV, not a name.
 const later16=[
   ['斜距 410、418 m，容差 ±1 m。只有 409.5 和 411 m 两个读数。怎样判分？','一命中、一误报、一漏检','两命中','两误报、两漏检'],
   ['两路能量之和为 18。原来叠加能量是 15。仅反转第二路，新的叠加能量为多少？','21','15','3'],
   ['96 点与 130 点的序列线性卷积。只根据长度，至少取多少个变换点保证完整容纳？','225','224','130']
 ];
 const laterHead='session,condition,assignment,interval_days,d1,d2,d3,delayed,seconds';
 function late16(){
   modal('<h2>延迟复测　<span>约一周后单独作答</span></h2><div id="pilotForm"><p>选取上次影片组的完整课堂测评 CSV。程序只在本机核对匿名码和组别。三道题独立计分。</p><div class="labtrail"><button id="from16">选择上次测评</button><button id="to16">返回</button></div><p id="notice16" role="status"></p><input type="file" accept=".csv,text/csv" id="past16" hidden><div id="future16"></div></div>');
   const output=$('future16'),msg=$('notice16'),file=$('past16');
   $('to16').onclick=()=>{$('dlg').close();pilot()};$('from16').onclick=()=>file.click();
   file.onchange=async()=>{
     const f=file.files[0];file.value='';if(!f)return;
     let pair;
     try{
       if(f.size>64000)throw Error();
       pair=parseFile(await f.text());
       const [a,b]=pair;
       if(!b||!a.video||a.session!==b.session||a.id===b.id||a.arm!==b.arm||a.assignment!==b.assignment)throw Error()
     }catch{msg.textContent='请选用本版影片组包含前测、后测的完整文件。';return}
     if(!output.isConnected)return;
     const [a]=pair;
     $('from16').hidden=true;msg.textContent='原记录已核对。请按实际经过的天数填写。';
     output.innerHTML='<form id="lateQuiz16"><label>间隔天数<input type="number" step="1" min="1" max="365" required name="days"></label>'+
       later16.map((row,i)=>option16(row,'d'+i)).join('')+'<div class="labtrail"><button type="submit">提交并核对</button></div></form>';
     const start=performance.now();
     $('lateQuiz16').onsubmit=e=>{
       e.preventDefault();const d=new FormData(e.target),options=later16.map((_,i)=>+d.get('d'+i)),n=options.filter(k=>k===0).length;
       const values=[a.session,a.arm,a.assignment,+d.get('days'),...options,n,((performance.now()-start)/1000).toFixed(3)];
       msg.textContent='延迟复测 '+n+' / 3。请交回复测文件，教师按匿名码配对。';
       output.innerHTML='<div class="labtrail"><button id="saveLater16">导出延迟复测 CSV</button></div>'+
        ['两个读数都靠近 410 m，同一个目标只能命中一次。','原交叉项为 −3，反转后变为 +3。','96 + 130 − 1 = 225。'].map((reason,i)=>'<p>'+(options[i]===0?'正确　':'再想想　')+reason+'</p>').join('');
       $('saveLater16').onclick=()=>save('延迟复测-'+a.session+'.csv',laterHead+'\r\n'+values.join(','));
       $('dlg').scrollTop=0
     }
   }
 }
 function mergeLater16(files,blocks){
   const base=new Map(),bad=new Set(),taken=new Map();
   let invalid=0,duplicates=0;
   for(const g of blocks.filter(g=>g.order==='合计'&&isMovie(g.arm))){
     for(const [a,b] of g.full)base.set(a.session,{a,b,g});
   }
   for(const raw of files){
     const rows=raw.replace(/^\uFEFF/,'').trim().split(/\r?\n/);
     const [sid,key,assign,days,...rest]=(rows[1]||'').split(','),pair=base.get(sid),ans=rest.slice(0,3);
     if(rows.length!==2||rows[0]!==laterHead||!pair||pair.a.arm!==key||pair.a.assignment!==assign||
       !/^\d+$/.test(days)||+days<1||+days>365||rest.length!==5||ans.some(v=>!/^[012]$/.test(v))||
       rest[3]!==String(ans.filter(v=>v==='0').length)||!/^\d+(\.\d+)?$/.test(rest[4])||!Number.isFinite(+rest[4])){
       invalid++;continue
     }
     if(taken.has(sid)){if(taken.get(sid).row===rows[1])duplicates++;else bad.add(sid);continue}
     taken.set(sid,{...pair,row:rows[1],days:+days,score:+rest[3]})
   }
   for(const s of bad)taken.delete(s);
   const ready=[...taken.values()];
   const csv=['分组,条件,课堂配对,复测配对,复测平均间隔天,匹配者即时迁移均分,匹配者复测均分'];
   let html='<p>延迟复测　配对 '+ready.length+' 份　重复 '+duplicates+' 份　无匹配或格式错误 '+invalid+' 份　冲突排除 '+bad.size+' 个匿名码</p>';
   for(const g of blocks.filter(g=>g.order==='合计'&&isMovie(g.arm))){
     const group=ready.filter(q=>q.g===g);
     const mean=f=>group.length?(total(group.map(f))/group.length).toFixed(3):'';
     const delay=mean(q=>q.days),now=mean(q=>q.b.extra[0]),later=mean(q=>q.score);
     csv.push([g.label,g.name,g.full.length,group.length,delay,now,later].join(','));
     if(group.length)html+='<p>'+g.label+' · '+g.name+'　参与复测 '+group.length+' / '+g.full.length+'　平均间隔 '+delay+' 天　即时迁移 '+now+' / 3　复测 '+later+' / 3</p>'
   }
   if(ready.length)html+='<div class="labtrail"><button id="saveFollow16">复测配对汇总 CSV</button></div>';
   return {html,csv}
 }

 window.openCohort14=()=>{
   modal('<h2>班级汇总　<span>只在本机读取</span></h2><div id="pilotForm"><p>一次选中所有课堂测评 CSV 及对应的延迟复测 CSV。按匿名码配对，重复记录只计一次。只交前测的同学单列，得分与用时仅统计配对完整的记录。</p>'+
   '<div class="labtrail"><button id="loadClass14">选择测评文件</button><button id="back14">返回个人测评</button></div><input id="pairFiles14" type="file" accept=".csv,text/csv" multiple hidden><div id="cohortResults14" aria-live="polite">等待读取记录。</div></div>');
   $('back14').onclick=()=>{ $('dlg').close();pilot() };
   $('loadClass14').onclick=()=>$('pairFiles14').click();
   $('pairFiles14').onchange=async e=>{
     const dest=$('cohortResults14'),files=Array.from(e.target.files);
     e.target.value='';if(!files.length)return;
     dest.textContent='正在校对记录…';
     const data=await Promise.all(files.map(f=>f.size<64000?f.text().catch(()=>''):''));
     const later=s=>s.trimStart().startsWith(laterHead);
     const {blocks,invalid,repeated,bad,n}=aggregate(data.filter(s=>!later(s)));
     const extra16=data.some(later)?mergeLater16(data.filter(later),blocks):null;
     if(!dest.isConnected)return;
     const details=['分组,条件,卷序,已有前测,配对,仅前测,前测均分,后测均分,平均增量,基础增量,峰距增量,干涉增量,折回增量,前测秒,后测秒,学习间隔秒,清晰度'];
     const skills=['分组,条件,卷序,知识点,配对,错转对,对转错,两次正确,两次错误'];
     const signed=x=>(x>0?'+':'')+x.toFixed(2);
     let html='<p>已读 '+files.length+' 份　匿名码 '+n+' 个　重复 '+repeated+' 份　格式错误 '+invalid+' 份　冲突排除 '+bad+' 个匿名码</p>';
     for(const g of blocks){
       const {label,name,order,stats,full}=g;
       details.push([label,name,order,g.n,full.length,g.n-full.length,...(stats?stats.map(x=>x.toFixed(4)):Array(11).fill(''))].join(','));
       topics.forEach((topic,i)=>{
         const a=[0,0,0,0];
         for(const [p,q] of full)a[2*p.hit[i]+q.hit[i]]++;
         skills.push([label,name,order,topic,full.length,a[1],a[2],a[3],a[0]].join(','))
       });
       if(order!=='合计')continue;
       html+='<article class="feedback"><b>'+label+' · '+name+'</b>　配对 '+full.length+' / '+g.n+'　仅前测 '+(g.n-full.length);
       if(stats)html+='<p>总分　'+stats[0].toFixed(2)+' → '+stats[1].toFixed(2)+' / 9　　平均变化 '+signed(stats[2])+'</p><div class="scores14">'+names.map((name,i)=>'<span>'+name+' <b>'+signed(stats[3+i])+'</b></span>').join('')+'</div><p>平均作答 '+stats[7].toFixed(1)+' → '+stats[8].toFixed(1)+' s　学习间隔 '+stats[9].toFixed(1)+' s　清晰度 '+stats[10].toFixed(2)+' / 5</p>';
       html+='</article>'
     }
     const stats15=['分组,条件,卷序,配对,讲评前迁移均分,条件变化次数均值,返回次数均值,打开暂停任务平均秒,重试次数均值,迁移题秒,清晰度秒,已完成条件观察秒'];
     for(const g of blocks.filter(k=>isMovie(k.arm)&&k.full.length)){
       const m=Array.from({length:8},(_,i)=>total(g.full.map(r=>r[1].extra[i]))/g.full.length);
       stats15.push([g.label,g.name,g.order,g.full.length,...m.map(x=>x.toFixed(4))].join(','));
       if(g.order==='合计')html+='<p>'+g.label+' · '+g.name+'　讲评前迁移 '+m[0].toFixed(2)+' / 3　平均打开任务 '+m[3].toFixed(2)+' s　重试 '+m[4].toFixed(2)+' 次　各档观察合计 '+m[7].toFixed(1)+' s</p>'
     }
     for(const video of [true,false]){
       const arms=blocks.filter(g=>g.label==='随机'&&g.order==='合计'&&g.stats&&isMovie(g.arm)===video);
       if(arms.length!==2)continue;
       const d=arms[1].stats[2]-arms[0].stats[2];
       html+='<p>随机分组　'+arms[1].name+' 减 '+arms[0].name+'，平均增量差 '+signed(d)+' 分。';
       if(arms.every(g=>g.full.length>=2)){
         const se=Math.sqrt(total(arms.map(g=>total(g.full.map(([a,b])=>(b.sum-a.sum-g.stats[2])**2))/(g.full.length*(g.full.length-1)))));
         html+='差值标准误 '+se.toFixed(2)+' 分。'
       }else html+='每组至少两份完整配对后显示标准误。';
       html+='</p>'
     }
     if(stats15.length>1)html+='<div class="labtrail"><button id="saveStats15">片段迁移与用时 CSV</button></div>';
     if(n)html+='<p>汇总只描述本次导入记录。请另查学生是否独立、学习时长是否一致、两组原有差异和未提交人数。请把随机分组和教师指定的结果分开解释。</p><div class="labtrail"><button id="cohortCSV14">分组与卷序 CSV</button><button id="topicCSV14">逐题变化 CSV</button></div>';
     const pract=practiceSummary(blocks),unseen=summary18(blocks);
     dest.innerHTML=html+unseen.html+pract.html+(extra16?.html||'');
     if($('stepsCSV18'))$('stepsCSV18').onclick=()=>save('三项实操与首次预测.csv',unseen.csv.join('\r\n'));
     if($('handsCSV17'))$('handsCSV17').onclick=()=>save('独立实操汇总.csv',pract.csv.join('\r\n'));
     if($('saveFollow16'))$('saveFollow16').onclick=()=>save('复测配对汇总.csv',extra16.csv.join('\r\n'));
     if($('saveStats15'))$('saveStats15').onclick=()=>save('片段迁移与用时.csv',stats15.join('\r\n'));
     if(n){$('cohortCSV14').onclick=()=>save('班级分组汇总.csv',details.join('\r\n'));$('topicCSV14').onclick=()=>save('逐题变化.csv',skills.join('\r\n'))}
   }
 };
 // Both arms see the same numbers, captions and waveforms. Only the ability
 // to switch the condition changes. Pretest answers stay hidden until post.
 function lesson14(){
   const mixed=[echoPolarity(1),echoPolarity(-1)];
   const long=echoTheory(12,4),wrap=studyWrap(510,[8192,8266,8304]).cases;
   const curve=(a,scale,xs,unit,marks=[])=>{
     const l=28,w=602,top=57;
     const path=Array.from(a,(v,i)=>(i?'L':'M')+(l+w*i/(a.length-1)).toFixed(2)+' '+(top-scale*v).toFixed(2)).join('');
     return '<svg viewBox="0 0 660 148" aria-label="'+unit+'"><path d="M28 57H630" stroke="#59858e" /><path d="'+path+'" stroke="#92efda" stroke-width="2" fill="none"/>'+marks.map(i=>'<circle cx="'+(l+w*i/(a.length-1))+'" cy="'+(top-scale*a[i])+'" r="5.5" stroke="#331e0a" fill="#ffcc71"/>').join('')+xs.map((x,j)=>'<text x="'+(28+602*j/(xs.length-1))+'" y="135" font-size="20" fill="#c9dce1" text-anchor="middle">'+x+'</text>').join('')+'</svg>'
   };
   const activities=[
    ['峰距　·　500 和 504 m','固定 12 ms 脉宽，只改筛峰间隔。对每个保留峰（金点），按 ±1 m 一对一匹配。峰数与命中数怎么变？',[9.84,3.28].map(g=>{
       const r=frozenPeaks(long,g);
       return [g+' ms',curve(long.score.slice(7904,8161),73,[494,498,502,506,510],'斜距对应的相关值',r.groups.map(k=>k-7904)),'斜距 / m　'+r.peaks.join('、')+'　命中 '+r.hit+' / 2　误报 '+r.fp]
    })],
    ['干涉　·　固定时延','改变 B 的极性，两个平方项都不变，2ab 变号。能量比等于 1 加累计交叉项除以各路累计能量之和。重叠结束后，分母还会变吗？',mixed.map((m,i)=>[
      i?'B 反向':'B 正向',curve(m.rx.slice(8000,8208),61,[0,69,138,207],'叠加后的逐点幅度'),'相对样本　交叉项 '+m.crossEnergy.toFixed(6)+'　最终能量比 '+m.ratio.toFixed(4)])],
    ['折回　·　500 和 510 m','144 点脉冲与 8161 点通道做线性卷积，长度为两者之和减一。变换长度不足，尾部按周期回到开头。近端无报警就说明折回已经消失了吗？',wrap.map(w=>[
       w.nfft+' 点',curve(w.score.slice(0,33),168,[0,8,16,24,32],'近端相关值'),'样本序号　折回 '+w.fold+' 点　门限 0.120　近端 1–143 点'+(w.ghost?'有误报':'未报')])]
   ];
   $('pilotForm').innerHTML='<div class="labtrail"><b>'+groups[arm]+'　·　同一组数据</b><button id="toPost14">完成学习，进入后测</button></div><p>收发同址，τ 为往返时延，R = cτ / 2。把各路延时、衰减后的脉冲相加得到回波。先检测再与真值匹配，纯背景中通过的峰都属于误报。</p>'+activities.map(([title,ask,items],i)=>
     '<article class="feedback"><b>'+(i+1)+'　'+title+'</b><p>'+ask+'</p>'+(arm==='live'?'<div class="labtrail">'+items.map(([key],j)=>'<button data-option14="'+j+'" aria-pressed="'+(j===0)+'">'+key+'</button>').join('')+'</div>':'')+
     items.map(([key,svg,res],j)=>'<figure '+(arm==='live'&&j?'hidden':'')+'><figcaption>'+key+'　'+res+'</figcaption>'+svg+'</figure>').join('')+'</article>').join('')+'<div class="labtrail"><button id="post14">进入后测</button><button id="savePre14">保存前测 CSV</button></div>';
   $('pilotForm').querySelectorAll('article').forEach(a=>{
     const btns=a.querySelectorAll('button'),figs=a.querySelectorAll('figure');
     btns.forEach((b,j)=>b.onclick=()=>{btns.forEach((other,k)=>other.setAttribute('aria-pressed',k===j));figs.forEach((fig,k)=>fig.hidden=k!==j)})
   });
   $('toPost14').onclick=$('post14').onclick=()=>{$('dlg').close();pilot()};$('savePre14').onclick=writePair;
   $('dlg').scrollTop=0
 }

 const pilot=()=>{
   const dlg=$('dlg');
   if(post&&isMovie(arm)&&practice18().some(t=>!t.status)){run18();return}
   if(first&&!post&&isMovie(arm)&&movie15.chapter<3){
     modal('<h2>回到片段学习</h2><div id="pilotForm"></div>');movieStudy15();return
   }
   if(!first)formID=Math.random()<.5?0:1;
   const id=first?1-formID:formID,title=post?'两次结果':first?'实验后':'实验前';
   const list=quizzes[id],rotate=()=>Math.floor(3*Math.random());
   const items=list.map(([q,...choices],i)=>{
     const r=rotate();
     return '<fieldset><legend>'+(i+1)+'　'+q+'</legend>'+choices.map((_,j)=>{
       const k=(j+r)%3;
       return '<label><input type="radio" name="q'+i+'" value="'+k+'" required>'+choices[k]+'</label>'
     }).join('')+'</fieldset>'
   }).join('');
   const filmTask=first&&isMovie(arm)?'<h3>陌生条件 · 另计 3 分</h3>'+transfer15.map(([q,...opts],i)=>{
     const r=rotate();
     return '<fieldset><legend>'+q+'</legend>'+opts.map((_,j)=>{const k=(j+r)%3;return '<label><input type="radio" required name="u'+i+'" value="'+k+'">'+opts[k]+'</label>'}).join('')+'</fieldset>'
   }).join(''):'';
   const groupSelect='<div class="labtrail"><label>测评内容<select name="protocol" id="task15"><option value="film">影片暂停接手</option><option value="chart">图示条件比较</option></select></label><label>学习方式<select id="assign14" name="assignment"><option value="random">随机分组</option><option value="static">教师指定 · 固定演示</option><option value="live">教师指定 · 暂停接手</option></select></label><button type="button" id="follow16">延迟复测</button>'+cohortButton+'</div>';
   modal('<h2>课堂测评　'+title+'</h2><div id="pilotForm">'+(post?
    '<p>'+groups[arm]+'　'+first.id+' 卷 '+first.sum+' / 9　→　'+post.id+' 卷 '+post.sum+' / 9　　清晰度 '+post.rate+' / 5</p>'+
    '<div class="scores14">'+sets.map((ind,i)=>'<span>'+names[i]+'　<b>'+points(first,ind)+' → '+points(post,ind)+'</b> / '+ind.length+'</span>').join('')+'</div>'+
    '<p>'+(isMovie(arm)?'九题作答 ':'本次作答 ')+first.seconds+' → '+post.seconds+' s　学习间隔 '+elapsed+' s　实验预测 '+(isMovie(arm)?movie15.forecasts.length:predictions.length)+' 次。个人变化仅供自查。</p><div class="labtrail"><button id="savePilot">导出本次 CSV</button>'+(predictions.length?'<button id="saveTrials">预测记录 CSV</button>':'')+cohortButton+'<button id="clearPilot">清空并重测</button></div>'+
    reasoning.map((why,i)=>'<div class="feedback"><b>'+topics[i]+'　'+(first.hit[i]?'正确':'答错')+' → '+(post.hit[i]?'正确':'答错')+'</b><p>'+why+'</p></div>').join('')+transferForm():
    '<p>自愿参加。两次各 9 题，顺序随机采用 A、B 两套卷。片段组在讲评前另答 3 题并独立完成筛峰、干涉和补零任务。只在本页暂存匿名分组、作答、用时和学习操作。刷新会清空，导出的文件由你保管。</p><form id="pilotQuiz">'+(first?
       '<div class="labtrail"><b>'+groups[arm]+'</b><button type="button" id="review14">返回学习</button><button type="button" id="savePre14">保存前测 CSV</button></div>':groupSelect)+items+filmTask+
    (first?'<fieldset><legend>材料是否清晰？　1 很难理解　5 很清晰</legend>'+[1,2,3,4,5].map(n=>'<label><input type="radio" name="rating" value="'+n+'" required>'+n+'</label>').join('')+'</fieldset>':'')+
    '<div class="labtrail"><button type="submit">'+(first?'查看结果':'提交前测')+'</button>'+(first?'<button type="button" id="clearPilot">清空并重测</button>':'')+'</div></form>')+'</div>');
   dlg.scrollTop=0;
   if($('task15'))$('task15').onchange=()=>{
     const names=$('task15').value==='film'?['固定演示','暂停接手']:['静态读图','交互实验'];
     names.forEach((name,i)=>$('assign14').options[i+1].textContent='教师指定 · '+name)
   };
   if($('follow16'))$('follow16').onclick=()=>{dlg.close();late16()};
   if($('cohort14'))$('cohort14').onclick=()=>{dlg.close();openCohort14()};
   if($('savePre14')){$('savePre14').onclick=writePair;if(isMovie(arm))$('review14').remove();else $('review14').onclick=lesson14}
   if($('clearPilot'))$('clearPilot').onclick=()=>{
     if(confirm('要清空这一组作答吗？')){first=post=applied=null;movie15=initMovie15();predictions.length=0;dlg.close();pilot()}
   };
   if(post){
     transferQuiz();
     if(isMovie(arm)){
       $('savePilot').insertAdjacentHTML('afterend','<button id="events15">操作记录 CSV</button>');
       $('events15').onclick=writeMovie15;
       $('pilotForm').querySelector('.scores14').insertAdjacentHTML('afterend',result18());
       const feedback=['保留峰 701、705.5 m 分别命中两个目标，704 m 是误报。','反转 B 后交叉项变号，10 − 2 = 8。','完整长度为 64 + 193 − 1 = 256，越界两点的幅度决定波形是否改变。'];
       $('pilotForm').querySelector('.scores14').insertAdjacentHTML('afterend','<p>讲评前迁移 '+movie15.score+' / 3　迁移题 '+movie15.clock[0]+' s　清晰度 '+movie15.clock[1]+' s。</p><details><summary>复查三题依据</summary>'+feedback.map((text,i)=>'<p>'+(movie15.choices[i]===0?'正确　':'再想想　')+text+'</p>').join('')+'</details>')
     }
     if($('saveTrials'))$('saveTrials').onclick=downloadTrials;
     $('savePilot').onclick=writePair;return
   }
   if(first)elapsed=((performance.now()-learning)/1000).toFixed(1);
   const filmPost=first&&isMovie(arm);
   let stage16=0,tick16=performance.now(),mainSeconds;
   function stageUI(){
     const form=$('pilotQuiz');
     for(const box of form.querySelectorAll('fieldset')){
       const name=box.querySelector('input').name;
       const set=name==='rating'?2:name.startsWith('u')?1:0;
       box.disabled=box.hidden=set!==stage16;
     }
     form.querySelector('h3').hidden=stage16!==1;
     form.querySelector('button[type=submit]').textContent=['提交九题，进入迁移题','提交迁移题，评价清晰度','提交并独立实操'][stage16];
     $('info').querySelector('h2').textContent='课堂测评　'+['实验后','陌生条件','清晰度'][stage16];
     dlg.scrollTop=0;tick16=performance.now()
   }
   if(filmPost)stageUI();
   begin=performance.now();
   $('pilotQuiz').onsubmit=e=>{
     e.preventDefault();
     if(filmPost){
       const seconds=((performance.now()-tick16)/1000).toFixed(3);
       if(!stage16){mainSeconds=seconds;movie15.clock=[]}else movie15.clock.push(seconds);
       if(stage16<2){stage16++;stageUI();return}
       e.target.querySelectorAll('fieldset').forEach(field=>field.disabled=false)
     }
     const d=new FormData(e.target);
     const indices=list.map((_,i)=>Number(d.get('q'+i))),hit=indices.map(k=>+(k===0));
     const record={id:'AB'[id],hit,choice:indices.map((v,i)=>list[i][v+1]),rate:d.get('rating')||'',seconds:filmPost?mainSeconds:((performance.now()-begin)/1000).toFixed(3),sum:hit.reduce((a,b)=>a+b,0)};
     if(first){
       if(isMovie(arm)){movie15.choices=transfer15.map((_,i)=>Number(d.get('u'+i)));movie15.score=movie15.choices.filter(t=>t===0).length}
       post=record;dlg.close();pilot()
     }else{
       first=record;learning=performance.now();session=code();
       assignment=d.get('assignment');arm=assignment==='random'?(Math.random()<.5?'static':'live'):assignment;
       $('info').querySelector('h2').textContent='课堂测评　学习任务';
       if(d.get('protocol')==='film'){
         arm=arm==='live'?'take':'watch';if(assignment!=='random')assignment=arm;
         movie15=initMovie15();
         $('pilotForm').innerHTML='<p>前测已保留。分组为 <b>'+groups[arm]+'</b>。按教师统一计时，依次完成三段学习与后测。刷新页面会清除未导出的记录。</p><div class="labtrail"><button id="paired14">开始片段学习</button><button id="savePre14">保存前测 CSV</button></div>';
         dlg.scrollTop=0;$('paired14').onclick=movieStudy15;$('savePre14').onclick=writePair;return
       }
       $('pilotForm').innerHTML='<p>前测已保留。你将使用<b>'+groups[arm]+'</b>。按教师给定时间完成三项任务后返回后测。需要中途离开，可先保存前测。</p><div class="labtrail"><button id="paired14">开始学习</button><button id="savePre14">保存前测 CSV</button></div><details><summary>自由练习</summary><p>自由练习会改变分组条件，正式比较时请使用上方的学习入口。离开实验后在「更多 → 课堂测评」继续后测。</p><button id="lessonStart">进入完整实验台</button></details>';
       dlg.scrollTop=0;$('paired14').onclick=lesson14;$('savePre14').onclick=writePair;
       $('lessonStart').onclick=()=>{dlg.close();course(0)}
     }
   };
 };
 $('trial').onclick=pilot;
 $('newSet').onclick=testPanel;
 $('vtest').onclick=()=>{$('verify4').close();testPanel()};
 $('bookLog').onclick=()=>$('snapshot').click();
 $('observatory').onclick=()=>{if(ocean){view(3);$('focus').click()}else{view(2);$('focus').click()}};
 $('liveDesk').onclick=()=>{if(isPresenting())$('present').click();view(0)};
 window.updateTrace=()=>{
   const b=$('traceBadge'),n=frame.truth.length,m=frame.hits.length,ok=frame.truth.filter(t=>t.hit).length;
   if(!n){b.textContent='未设置目标　保留 '+m+' 峰';return}
   const k=Math.min(echoIndex??0,n-1),single=unresolvedTie(),v=single?frame.hits[0]:frame.truth[k]?.hit;
   const path=single?'合并峰':'路径 '+'ABC'[k];
   b.innerHTML='<span>已设 '+n+' 目标</span>　保留 '+m+' 峰　<b>命中 '+ok+' / '+n+'</b><small>±1 m　'+path+'　'+(v?v.d.toFixed(2)+' m':'未检出')+'</small>';
   b.title=(v?'往返时延 '+(v.i/12).toFixed(2)+' ms　':'')+'命中 '+ok+'　误报 '+(m-ok)+'　漏检 '+(n-ok)+'　容差 ±1 m';
   b.setAttribute('aria-label',b.innerText.replace(/\s+/g,' '))
 };
 updateTrace();
 window.placeLabNav=()=>{
    const dock=document.createElement('div');dock.id='labtrail';dock.className='labtrail';
    dock.innerHTML='<span>验证</span>'+['弱目标','空白船噪','相位与判决','折回误报','峰距扫描','容差边界','首次误报'].map((n,j)=>'<button data-path="'+['mask','blank','rules','aliasing','sweep','ruler','seam'][j]+'">'+n+'</button>').join('');
    $('ctabs').after(dock);
    dock.querySelectorAll('button').forEach(b=>b.onclick=()=>{dock.querySelectorAll('button').forEach(item=>item.setAttribute('aria-pressed',item===b));const v=b.dataset.path;const ix={mask:5,blank:5,rules:4,aliasing:6,sweep:5,ruler:4,seam:6}[v];$('ctabs').children[ix].click();$('controlMode').click();document.querySelector('[data-study='+v+']').click()})
 };
 window.addEventListener('DOMContentLoaded',()=>{
   $('guide').onclick=()=>course(0);
 });
})();
