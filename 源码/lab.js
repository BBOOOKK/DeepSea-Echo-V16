// Reproducible noise sweep, linked plots and per-run summaries. No network access.
function installLab() {
  const levels = [0, .15, .4, .7, 1, 1.5], runs = 12;
  const style = document.createElement('style');
  style.textContent = `
  #dlg.echoLab {width:min(980px,96vw);max-height:94vh;overflow:auto;background:#0b1927;border:1px solid #30465a;padding:24px;border-radius:16px;box-shadow:0 24px 80px #01040aa6}
  #dlg.echoLab > button {position:sticky;top:0;z-index:2}
  #echoLab h2 {font-size:19px;letter-spacing:.4px}
  #echoLab p {font-size:13px;line-height:1.7;color:#a5bbcf;margin:9px 0}
  #echoLab .labPlots {display:grid;grid-template-columns:1fr 1fr;gap:14px;margin:16px 0 10px;clear:both}
  #echoLab figure {margin:0;min-width:0;background:#0e2132;border-radius:10px;border:1px solid #22394c;overflow:hidden}
  #echoLab figcaption {font-size:14px;font-weight:bold;display:flex;align-items:center;padding:12px 16px 0;gap:8px}
  #echoLab figcaption i {width:9px;height:9px;border-radius:50%;background:var(--series)}
  #echoLab figcaption span {margin-left:auto;color:var(--series);font:600 16px Consolas,monospace}
  #echoLab svg {display:block;width:100%;font:12px Consolas,monospace;touch-action:pan-y}
  #echoLab th,#echoLab td {padding:7px 12px;border-color:#20384a;color:#dce8f2;font-variant-numeric:tabular-nums}
  #echoLab th {font-size:12px;color:#a1b8ca;font-weight:normal}
  #echoLab td {font:14px Consolas,monospace}
  #echoLab td:nth-child(3){color:#52e4cd}
  #echoLab td:nth-child(4){color:#ffbe6a}
  #echoLab tbody tr {cursor:crosshair}
  #echoLab tbody tr.labActive {background:#19354a;box-shadow:inset 3px 0 #52e4cd}
  #echoLab .labBottom {display:flex;gap:14px;align-items:center;border-top:1px solid #274052;margin-top:10px;padding-top:12px}
  #echoLab .labBottom p {flex:1;margin:0}
  #echoLab .labBottom button {float:none;font-size:13px;color:#60e6d3}
  #echoLab .labMeter {background:#20384a;height:4px;border-radius:4px;margin-top:17px;overflow:hidden}
  #echoLab .labMeter i {display:block;height:100%;background:#4be1cd;transition:width .12s}
  #echoLab .labSummary {color:#e7f5ff;font-size:14px;margin:12px 0 4px}
  @media(max-width:720px){#dlg.echoLab{padding:14px}#echoLab .labPlots{grid-template-columns:1fr}#echoLab th,#echoLab td{padding:6px 4px;font-size:11px}#echoLab .labBottom {display:block}#echoLab h2{font-size:16px}}
  `;
  document.head.appendChild(style);
  const dlg = $('dlg');
  let version = 0;
  dlg.addEventListener('close', () => {dlg.classList.remove('echoLab');version++});
  const pct = x => Number((x*100).toFixed(1))+'%';
  const metres = x => x == null ? '—' : x.toFixed(3)+' m';
  const X = noise => 52 + noise/1.5*356;
  function chart(rows,key,cap,label,color,format) {
    const y = n => 157 - 134*n/cap;
    let grid='', path='',dots='',coords='';
    for (let j=0;j<5;j++) {
      const value=j/4*cap;
      grid += `<path d="M52 ${y(value)}H408" stroke="#284154" stroke-dasharray="3 4"/><text x="44" y="${y(value)+4}" text-anchor="end" fill="#9ab2c8">${key==='rate'?pct(value):Number(value.toFixed(3))}</text>`;
    }
    for (const r of rows) {
      const x=X(r.noise);
      grid+=`<text x="${x}" y="178" text-anchor="middle" fill="#a7bdcf">${r.noise}</text>`;
      if (r[key]==null) {coords='';continue}
      path+=(coords?'L':'M')+x+' '+y(r[key])+' ';
      coords='L';
      dots+=`<circle cx="${x}" cy="${y(r[key])}" r="4" stroke="${color}" stroke-width="2" fill="#0d2032"><title>噪声 ${r.noise}　${format(r[key])}</title></circle>`;
    }
    return `<figure style="--series:${color}"><figcaption><i></i>${label}<span id="lab-${key}"></span></figcaption>
    <svg viewBox="0 0 436 208" role="img" aria-label="${label}随噪声标准差的变化，可查阅下方数据表">
    <defs><linearGradient id="labFade${key}" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#50eacc" stop-opacity=".23"/><stop offset="1" stop-color="#50eacc" stop-opacity="0"/></linearGradient></defs>
    ${grid}${key==='rate'?'<path d="'+path+' L408 157 H52 Z" fill="url(#labFaderate)"/>':''}
    <path class="labCursor" stroke="#c6e7f5" opacity=".6" stroke-dasharray="3 3" d="M0 16V158"/>
    <path d="${path}" fill="none" stroke="${color}" stroke-width="2.4" stroke-linejoin="round"/>${dots}
    ${path?'':'<text x="230" y="95" fill="#a7bdcf" text-anchor="middle">无匹配目标</text>'}
    <text x="230" y="198" text-anchor="middle" fill="#a7bdcf" font-family="Microsoft YaHei">噪声标准差</text></svg></figure>`;
  }
  function show(root,rows,cfg,objects){
    const max=Math.max(.004,...rows.map(r=>r.mae||0)),power=10**Math.floor(Math.log10(max));
    const cap=Math.ceil(max/power*2)*power/2;
    root.querySelector('.labBody').innerHTML=`
    <div class="labPlots">${chart(rows,'rate',1,'目标检出率','#52e4cd',pct)}${chart(rows,'mae',cap,'平均绝对误差（m）','#ffbe6a',metres)}</div>
    <table><thead><tr><th>噪声标准差</th><th>匹配 / 总数</th><th>检出率</th><th>平均绝对误差</th><th>漏检</th><th>误报</th></tr></thead>
    <tbody>${rows.map((r,i)=>`<tr tabindex="0" data-idx="${i}"><td>${r.noise.toFixed(2)}</td><td>${r.matched} / ${r.total}</td><td>${pct(r.rate)}</td><td>${metres(r.mae)}</td><td>${r.total-r.matched}</td><td>${r.falseHits}</td></tr>`).join('')}</tbody></table>
    <p class="labSummary" id="labSummary"></p><p>各档复用同一组 12 个随机种子，检测门限随噪声调整。误差只统计匹配成功的目标，未检出时留空。可改变脉宽后重复实验。</p>
    <div class="labBottom"><p><b>分辨能力实验</b>　选择“近距离双目标”，保持零噪声，将脉宽从 12 ms 调到 4 ms，观察斜距相差 4 m 的两个目标能否分别检出。</p><button id="labExport">导出实验 CSV</button></div>`;
    const trs=[...root.querySelectorAll('tbody tr')], cursors=root.querySelectorAll('.labCursor');
    let last=-1;
    function select(i){
      if(last===i)return;
      last=i;
      const r=rows[i];
      trs.forEach((tr,j)=>tr.classList.toggle('labActive',j===i));
      cursors.forEach(c=>c.setAttribute('transform','translate('+X(r.noise)+' 0)'));
      $('lab-rate').textContent=pct(r.rate);
      $('lab-mae').textContent=metres(r.mae);
      $('labSummary').textContent='噪声标准差为 '+r.noise.toFixed(2)+' 时，'+r.total+' 次目标回波中成功匹配 '+r.matched+' 次，漏检 '+(r.total-r.matched)+' 次，误报 '+r.falseHits+' 次。';
    }
    function nearest(x){return levels.reduce((best,n,j)=>Math.abs(x-n)<Math.abs(x-levels[best])?j:best,0)}
    trs.forEach((tr,j)=>tr.onfocus=tr.onpointerenter=tr.onclick=()=>select(j));
    for(const svg of root.querySelectorAll('svg')){
      svg.onpointermove=svg.onpointerdown=e=>{
        const rect=svg.getBoundingClientRect();
        select(nearest(((e.clientX-rect.left)*436/rect.width-52)*1.5/356))
      };
    }
    select(nearest(cfg.noise));
    $('labExport').onclick=()=>{
      const data=['noise_std,matched,total,detection_rate,mae_m,missed,false_alarms,frequency_hz,pulse_ms,speed_m_s,trials,first_seed,target_ranges_m',
       ...rows.map(r=>[r.noise,r.matched,r.total,r.rate,r.mae,r.total-r.matched,r.falseHits,cfg.freq,cfg.widthMs,cfg.speed,runs,700,objects.map(t=>t.d).join('|')].join(','))];
      const a=document.createElement('a');
      a.download='sonar-noise-'+cfg.widthMs+'ms.csv';
      a.href=URL.createObjectURL(new Blob([data.join('\r\n')],{type:'text/csv'}));
      a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);
    };
  }
  $('lab').onclick=async()=>{
    const cfg=config(), objects=targets.map(t=>({...t})), id=++version;
    dlg.classList.add('echoLab');
    modal(`<div id="echoLab"><h2>噪声对测距的影响</h2><p>目标斜距 ${objects.map(t=>t.d.toFixed(1)).join(' / ')} m　·　脉宽 ${cfg.widthMs} ms　·　载波 ${cfg.freq} Hz　·　声速 ${cfg.speed} m/s</p>
    <div class="labBody"><div class="labMeter"><i id="labDone" style="width:0%"></i></div><p id="labCount">正在计算 6 档噪声下的测距结果…</p></div></div>`);
    const root=$('echoLab'),rows=[];
    let end=0;
    for(const noise of levels){
      let matched=0,err=0,falseHits=0;
      for(let j=0;j<runs;j++){
        if(performance.now()>end){
          $('labDone').style.width=pct((rows.length*runs+j)/(levels.length*runs));
          $('labCount').textContent='正在仿真　'+(rows.length*runs+j)+' / '+levels.length*runs;
          await new Promise(resolve=>setTimeout(resolve,12));
          if(id!==version||!dlg.open||!root.isConnected)return;
          end=performance.now()+22;
        }
        const f=simulate({...cfg,noise},700+j,objects);
        falseHits+=f.hits.length;
        for(const t of f.truth)if(t.hit){matched++;err+=Math.abs(t.d-t.hit.d);falseHits--}
      }
      const total=objects.length*runs;
      rows.push({noise,matched,total,rate:matched/total,mae:matched?err/matched:null,falseHits});
    }
    show(root,rows,cfg,objects);
  };
}

