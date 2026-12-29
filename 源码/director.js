let film=-1,filmStart=0,lightMode=0,asleep=false;
function light(i){lightMode=i;rev++;[...$('skies').children].forEach((e,j)=>e.classList.toggle('chosen',i===j))}
function watch(){
 if(!ocean)return;
 view(3);film=0;filmStart=performance.now();asleep=paused;run(true);
 document.body.classList.add('film');$('skip').focus();window.scrollTo(0,0)
}
function endFilm(){
 if(film<0)return;
 film=-1;document.body.classList.remove('film');view(0);clock=0;run(!asleep);rev++
}
function sequence(now){
 if(!ocean.ready)filmStart=now;
 film=Math.max(0,(now-filmStart)/1000);
 if(film>=22){endFilm();return}
 cameraView=film<11.35?3:1;
 let n=film<6?0:film<11.35?1:film<15?2:3;
 $('filmTitle').textContent=['深海回响','东方红3','潜入水下','听见回波'][n];
 $('filmLine').textContent=['基于信号时延与卷积的水下目标探测仿真系统','深远海科考实习船　 ·　航行示意','一次发射，沿不同路径传播','由往返时延估计目标斜距'][n];
 $('titleBlock').style.opacity=Math.min(1,film*2,...[6,11.35,15,22].map(x=>Math.abs(x-film)*2.6));
 $('filmProgress').style.width=film/22*100+'%';
 $('veil').style.opacity=Math.max(0,(film-21.3)/.7,1-film*1.8);
 if(film>14.5)clock=(film-14.5)*.2;else clock=0
}
function installDirector(){
 [...$('skies').children].forEach((e,i)=>e.onclick=()=>light(i));
 $('feature').onclick=watch;$('skip').onclick=endFilm;
 $('feature').disabled=!ocean;
 $('guide').onclick=()=>course(0);
 document.addEventListener('keydown',e=>{if(film>=0&&['Escape','Enter',' '].includes(e.key)){e.preventDefault();endFilm()}});
 if(ocean&&location.hash==='#intro'&&!matchMedia('(prefers-reduced-motion: reduce)').matches)watch()
}
// A single direct route per follow-up, shared by the film and landing page.
function openControlProof(kind){
 if(kind==='split')openResearch('seam');else course(kind==='transfer'?5:4,true);
 if($('ctrlPredict')?.getAttribute('aria-pressed')==='true')$('ctrlPredict').click();
 $(kind+'12').click()
}
// Only named, local entry points used by the classroom player. The launch screen leaves the dashboard at its default preset.
window.addEventListener('DOMContentLoaded',()=>{
 const route=location.hash.slice(1);
 switch(route){
  case 'transfer':case 'cross':case 'split':openControlProof(route);break;
  case 'holdout':$('newSet').click();break;
  case 'mask':case 'blank':case 'rules':case 'aliasing':case 'sweep':case 'ruler':case 'seam':openResearch(route);break;
  case 'phaseGrid':case 'energy':case 'padRange':openEvidence(route);break;
  case 'pair12':case 'pair4':
   $('compare').click();
   if(route==='pair4')$('quickWidth').querySelector('[data-width="4"]').click();
   break;
  case 'delay': locateEcho(0);break;
  case 'return': locateEcho(1);break;
  case 'pulse': $('zoom').click();seek(.006);break;
  case 'conv': course(0);$('atPeak').click();break;
  case 'fft': course(1);break;
  case 'band':case 'strong':
   course(2);
   if(route==='strong'){document.querySelector('#interference [data-amp="9"]').click();$('inspect').click()}
   break;
  case 'noise':$('lab').click();break;
  case 'accuracy':course(3,true);break;
  case 'polarity':course(4,true);break;
  case 'quad':course(5,true);break;
  case 'padding':course(6,true);break;
  case 'resolution':course(3);break;
  case 'phase':course(4);break;
  case 'gates':course(5);break;
  case 'dual':course(6);break;
  case 'ships':case 'noaa':
   $('real').click();$(route==='ships'?'vmix':'vsea').click();break;
  case 'scatter':
   $('figureButton').click();document.querySelector('#figTabs [data-figure="6"]').click();break
 }
},{once:true});
