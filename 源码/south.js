// 南翼第三层阶梯教室。楼位、层高、窗宽、座排均可调，非测绘图。
// 以海大公开学习综合体立面及西海岸讲坛照片为参考。单位为米。
function southHall(T,root){
 const floor=9.8,room=new T.Group,mid=-90,back=-100;
 room.name='学习综合体南楼 · 304303';room.position.set(mid,floor,back);root.add(room);
 const batch=new Map,model=new T.Object3D,random=rng(304303);
 // Slightly round the edge of each desk and seat. Share the geometry.
 function bevel(rx,ry,rz){
   const geo=new T.BoxGeometry(1,1,1,4,4,4),p=geo.attributes.position;
   const normal=geo.attributes.normal;
   for(let i=0;i<p.count;i++){
     const v=[p.getX(i),p.getY(i),p.getZ(i)],r=[rx,ry,rz];
     const edge=v.map((x,j)=>Math.abs(x)>.49?Math.sign(x):0);
     const size=Math.hypot(...edge)||1;
     const coords=v.map((x,j)=>Math.sign(x)*((Math.abs(x)>.1?.5-r[j]:0)+Math.abs(edge[j])*r[j]/size));
     p.setXYZ(i,...coords);normal.setXYZ(i,...edge.map(v=>v/size));
   }
   return geo
 }
 const deskEdge=bevel(.022,.19,.014),seatEdge=bevel(.24,.038,.033);
 // A light field in local room coordinates softens corners, brightens the
 // east side, and fades the sun patches cast through adjacent mullions.
 const dusk={value:0};
 function daylight(mat){
   mat.onBeforeCompile=shader=>{
     shader.vertexShader='varying vec3 roomPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
       '#include <begin_vertex>\n roomPos=(instanceMatrix*vec4(transformed,1.)).xyz;');
     shader.uniforms.dusk=dusk;
     shader.fragmentShader='uniform float dusk;varying vec3 roomPos;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
       if(roomPos.x>-7.29 && roomPos.x<7.29 && roomPos.y>-.03 && roomPos.y<4.71 && roomPos.z<.04 && roomPos.z> -12.15){
         float d=max(0.,-roomPos.z);
         float rem=clamp((6.95-roomPos.x)*.1,0.,1.);
         float corner=min(min(7.27-abs(roomPos.x),max(.0,roomPos.z+12.)),4.69-roomPos.y);
         vec3 warm=vec3(1.04,.953,.823);
         // The east facade filters low, warm sun through individual panes.
         float band=fract((roomPos.x+mix(.6,.395,dusk)*d)/1.80);
         float bars=smoothstep(.014,.045+.009*d,min(band,1.-band));
         float paneY=roomPos.y+mix(.418,.207,dusk)*d;
         float sun=bars*smoothstep(.94,1.12,paneY)*(1.-smoothstep(3.59,3.87,paneY));
         sun*=.28+.72*smoothstep(.02,.092+.013*d,abs(paneY-3.26));
         float upFace=clamp((vec4(normal,0.)*viewMatrix).y,0.,1.);
         sun*=.26+.6*upFace+.14*abs(normal.z);
         float shelf=clamp((roomPos.y+.119*roomPos.x-.69)/.62,0.,1.);
         float shade=.68+.32*shelf;
         // Soft skylight through the eight bays, with a faint floor bounce.
         float baffle=.9+.10*cos(3.49*roomPos.x)*exp(-.52*d);
         float aisle=.95+.05*sin(2.4*roomPos.x+roomPos.y);
         float west=1.-smoothstep(.18,11.84,d);
         float ceiling=smoothstep(3.8,4.53,roomPos.y);
         float bounce=(.504+.147*aisle+.35*west*baffle+.048*rem+.16*ceiling)*shade;
         // Filter the moving window light and occlude the undersides of
         // the ten rows according to the actual 119 mm step rise.
         float tier=clamp(floor((3.801-roomPos.x)/1.017),0.,9.);
         float ground=roomPos.y-.119*tier;
         float behind=1.-smoothstep(.36,.53,abs(3.318-roomPos.x-1.017*tier));
         float low=behind*(1.-smoothstep(.04,.61,ground))*
                   (1.-smoothstep(.17,.43,abs(abs(roomPos.z+6.)-2.39)));
         // Secondary window bounce falls across the leading edge of each desk.
         float rimLight=upFace*exp(-.29*d)*smoothstep(.68,.77,ground);
         float reveal=smoothstep(.18,.32,min(band,1.-band));
         bounce+=rimLight*(.16+.19*reveal);
         sun*=.77+.23*(.49+.51*smoothstep(.015,.185,min(band,1.-band)));
         float amber=west*upFace*smoothstep(.11,.93,ground);
         bounce*=1.-.168*low;
         warm+=vec3(.118,.091,.041)*amber;
         sun*=1.36-.34*dusk;
         // Window aprons and venetian light. Sharpen the field on horizontal
         // desks and soften it by distance as sunlight crosses the aisle.
         float rowBand=smoothstep(.088,.31,ground)*(1.-smoothstep(.71,.78,ground));
         float lane=1.-smoothstep(.25,.43,abs(abs(roomPos.z+6.)-2.39));
         float trap=1.-smoothstep(.0,.118,abs(ground));
         float endcap=1.-smoothstep(.12,.44,abs(3.318-roomPos.x-1.017*tier));
         bounce*=1.-.317*trap*(1.-lane)-.17*rowBand*endcap;
         warm=mix(warm,vec3(1.31,.674,.317),dusk);
         float skylight=exp(-.17*d)*(.54+.46*upFace);
         float wall=.53+.47*smoothstep(-.1,.73,corner);
         vec3 dust=vec3(.018,.015,.012)*aisle*(.12+west);
         outgoingLight=outgoingLight*(bounce*wall*vec3(1.22,1.09,.975)+warm*sun*1.03)+dust;
         outgoingLight+=diffuseColor.rgb*(.073+.107*west+.077*ceiling)*wall*shade;
         // Grazing skylight reveals a faint, broken reflection of the
         // right-hand casements on the blackboard, without lifting the ink.
         if(roomPos.x>6.893 && roomPos.x<6.898 && roomPos.y>.968 && roomPos.y<3.335){
           float skim=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);
           float edge=1.-smoothstep(1.81,5.29,d);
           outgoingLight+=vec3(.011,.03,.037)*edge*(.14+skim)*(1.-.81*dusk);
         }
         vec3 windowTint=mix(vec3(.049,.125,.168),vec3(.62,.203,.094),dusk);
         outgoingLight+=windowTint*(diffuseColor.rgb+.047)*skylight*wall;
         // The board strip and ceiling LEDs remain on when the sun is low.
         float strip=1.-smoothstep(.045,.46,abs(fract((roomPos.x-.55)/2.4+.5)-.5));
         vec3 localLamp=vec3(.196,.149,.101)*(.21+.79*strip)*(.43+.57*upFace);
         outgoingLight+=diffuseColor.rgb*localLamp*dusk;
       }
       #include <opaque_fragment>
     `);
   };
   return mat
 }
 const baseMat=daylight(new T.MeshStandardMaterial({roughness:.72,metalness:.036}));
 const box=new T.BoxGeometry,metal=0x314759;
 const wood=[0xbd8756,0xb07f57,0xbf916b,0xb78250,0xc09065],seats=[0x44667a,0x3d5967,0x365968];
 // Local X faces the board. +Z faces the water. A clear opening spans X=1.8…3.6.
 function put(x,y,z,w,h,d,ink,angle=0,tilt=0){
   const group=typeof ink==='object'?ink:baseMat;
   if(!batch.has(group))batch.set(group,[]);
   model.position.set(x,y,z);model.scale.set(w,h,d);model.rotation.set(0,angle,tilt);model.updateMatrix();
   batch.get(group).push([model.matrix.clone(),new T.Color(group===baseMat?ink:0xffffff)])
 }
 function finish(){
   for(const [m,items] of batch){
     const light=m;
     const obj=new T.InstancedMesh(m.userData.geo||box,light,items.length);
     items.forEach(([matrix,col],idx)=>{obj.setMatrixAt(idx,matrix);obj.setColorAt(idx,col)});
     obj.receiveShadow=true;obj.castShadow=!light.isMeshBasicMaterial&&!light.transparent;obj.name=light.userData.motion||room.name+' · '+items.length;obj.frustumCulled=!light.userData.motion;
     room.add(obj)
   }
   batch.clear()
 }
 function print(w,h,draw){
   const cv=document.createElement('canvas');cv.width=w;cv.height=h;draw(cv.getContext('2d'),w,h);
   const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
   return new T.MeshBasicMaterial({map})
 }
 // Interior reflections on the panes shift at grazing angles.
 const glass=new T.MeshStandardMaterial({color:0xa7cada,transparent:true,opacity:.098,roughness:.18,depthWrite:false});
 glass.onBeforeCompile=s=>{
   s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
     vec3 rd=normalize(vViewPosition);
     vec3 refl=reflect(-rd,normal);
     float rim=pow(1.-max(0.,dot(normal,rd)),2.2);
     float lamps=smoothstep(.84,.99,cos(25.*refl.x))*smoothstep(.75,.96,cos(31.*refl.y))*smoothstep(.08,.41,refl.y);
     outgoingLight=mix(vec3(.098,.173,.218),vec3(.43,.575,.622),smoothstep(-.16,.25,refl.y))+vec3(.59,.53,.42)*lamps;
     diffuseColor.a+=.29*rim+.13*lamps;
     #include <opaque_fragment>
   `)
 };
 function surface(w,h,paint,r=.72,geo){
   const map=print(w,h,paint).map;
   const m=daylight(new T.MeshStandardMaterial({map,roughness:r,metalness:.018}));
   if(geo)m.userData.geo=geo;
   return m
 }
 const oak=wood.map((tint,j)=>surface(384,256,(c,w,h)=>{
   c.fillStyle='#'+tint.toString(16);c.fillRect(0,0,w,h);
   for(let i=0;i<420;i++){
     const x=random()*w;
     c.strokeStyle=i%3?'rgba(80,30,7,.047)':'rgba(255,238,176,.108)';
     c.lineWidth=.31+random()*2.1;c.beginPath();
     for(let y=0;y<=h;y+=4)c.lineTo(x+.59*Math.sin(.026*y+3*j)+1.4*Math.sin(.18*x+.021*y)+random()*.7,y);
     c.stroke()
   }
   let g=c.createLinearGradient(0,0,w,0);
   g.addColorStop(0,'#3d241a72');g.addColorStop(.027,'#fff9df24');g.addColorStop(.31,'#fff9df02');g.addColorStop(.9,'#4a30190b');g.addColorStop(1,'#46250c59');
   c.fillStyle=g;c.fillRect(0,0,w,h);
   // Fine wear near the student-facing rounded edge, not on the room floor.
   const scuff=rng(304890+j);
   for(let k=0;k<52;k++){
      const x=scuff()*w,y=h*(.61+.39*scuff());
      c.strokeStyle=k%4?'#5f45242c':'#ffe5bb48';c.lineWidth=.39+scuff()*.73;
      c.beginPath();c.moveTo(x,y);c.lineTo(x+.6+scuff()*17,y+4*scuff()-2);c.stroke()
   }
   if(j===1||j===3){
      c.strokeStyle='#69544554';c.lineWidth=.88;
      c.beginPath();c.arc(301,128,35,.44,4.87);c.stroke()
   }
 },.49,deskEdge));
 const fabric=seats.map(col=>surface(192,192,(c,w,h)=>{
   c.fillStyle='#'+col.toString(16);c.fillRect(0,0,w,h);
   const g=c.createRadialGradient(96,93,11,96,96,119);g.addColorStop(0,'#a8c1da17');g.addColorStop(.76,'#11202b0a');g.addColorStop(1,'#0716288a');
   c.fillStyle=g;c.fillRect(0,0,w,h);
   c.strokeStyle='#a7c4ca7f';c.setLineDash([2,3]);c.strokeRect(8,8,w-16,h-16)
 },.92,seatEdge));
 const floorTile=surface(192,256,(c,w,h)=>{
   c.fillStyle='#bfb2a4';c.fillRect(0,0,w,h);
   for(let i=0;i<3800;i++){
     c.fillStyle=i%2?'#3027191e':'#ffffff47';c.fillRect(random()*w,random()*h,random()*2.1,random()*1.7)
   }
   c.strokeStyle='#7c6f5e9a';c.strokeRect(0,0,w,h)
 });
 const notebook=surface(384,512,(c,w,h)=>{
   c.fillStyle='#eee9d9';c.fillRect(0,0,w,h);
   c.translate(w,0);c.rotate(Math.PI/2);
   for(let k=0;k<2;k++){
     let x=256*k;
     c.fillStyle='#5c7b974a';for(let y=55;y<363;y+=17)c.fillRect(x+16,y,224,1);
     c.fillStyle='#1e405d';c.font='17px "Times New Roman",Kai,KaiTi,STKaiti,serif';
     c.fillText(k?'二  回波的时延':'一  卷积与平移',x+19,41);c.fillText(k?'Δt = 2d / c':'y(t) = x(t) ∗ h(t)',x+23,88);
     c.fillText(k?'500 m    504 m':'h(t) = δ(t − τ)',x+28,122);
     c.strokeStyle='#185889';c.lineWidth=1.9;c.beginPath();
     for(let i=0;i<=211;i++)c.lineTo(x+21+i,208-41*Math.sin(i*.43)*Math.exp(-(((i-101-42*k)/39)**2)));
     c.stroke();
     c.strokeStyle='#ae5436';c.strokeRect(x+25,278,170,33);
     c.fillText(k?'Δd = 4 m':'y(t) = x(t − τ)',x+34,300)
   }
   for(let x=235;x<=269;x++){c.fillStyle='rgba(62,45,29,'+(.36*Math.exp(-Math.abs(x-256)*.16))+')';c.fillRect(x,0,1,384)}
 },.84);
 // One sheet of working where the camera banks towards the window.
 const fieldNotes=surface(384,512,(c,w,h)=>{
   c.fillStyle='#ede6d0';c.fillRect(0,0,w,h);
   c.translate(w,0);c.rotate(Math.PI/2);
   c.fillStyle='#42607d2e';
   for(let j=0;j<17;j++)c.fillRect(21,54+j*18,469,1);
   const face='px "Times New Roman",Kai,KaiTi,STKaiti,serif';
   c.fillStyle='#183c5c';c.font='26'+face;c.fillText('时延测距',30,42);
   c.fillText('500 m',40,95);c.fillText('504 m',316,95);
   c.strokeStyle='#14527c';c.lineWidth=1.91;c.beginPath();
   for(let n=0;n<447;n++)c.lineTo(29+n,168-51*Math.cos((n-224)*.357)*Math.exp(-(((n-224)/81)**2)));
   c.stroke();c.font='58'+face;c.fillText('502 m ?',149,306);
   c.strokeStyle='#a1432f';c.lineWidth=3.4;c.beginPath();c.ellipse(238,286,128,48,-.06,-.3,6.38);c.stroke()
 },.79);
 const caseBook=surface(384,512,(c,w,h)=>{
   c.fillStyle='#354a5a';c.fillRect(0,0,w,h);c.fillStyle='#cca869';c.fillRect(0,12,w,5);
   c.fillStyle='#faf5db';c.font='34px Kai,KaiTi,STKaiti,serif';c.fillText('信号与系统',41,107);
   c.strokeStyle='#89bec5';c.lineWidth=2.6;c.beginPath();for(let n=0;n<348;n++)c.lineTo(19+n,273-105*Math.cos(.198*n)*Math.exp(-(((n-140)/78)**2)));c.stroke()
 },.76);
 // Rounded rucksacks, lined cases and reusable flasks add scale to the desks.
 function solid(geo,color,r=.6,metal=.02){
   const m=daylight(new T.MeshStandardMaterial({color,roughness:r,metalness:metal}));
   m.userData.geo=geo;return m
 }
 const flaskBody=new T.CylinderGeometry(.49,.5,1,24,1),flaskLip=new T.CylinderGeometry(.4,.495,1,24,1);
 const bottleCoat=[0x195568,0xc5b696,0x984b36].map(c=>solid(flaskBody,c,.42,.16));
 const stainless=solid(flaskBody,0xa8b5ba,.23,.78),lid=solid(flaskBody,0x1c3138,.4),neck=solid(flaskLip,0x9fa7a1,.26,.66);
 const pocket=bevel(.16,.164,.17),cord=bevel(.21,.27,.28);
 const bagCover=[0x263744,0x823e2f,0x31534a].map(c=>solid(pocket,c,.87));
 const piping=solid(cord,0x2c3035,.77),zipper=solid(cord,0x726252,.39,.3);
 function flask(x,y,z,index){
   const body=bottleCoat[index%3];
   put(x,y+.002,z,.159,.002,.163,contact);
   put(x,y+.007,z,.071,.012,.071,lid);
   put(x,y+.094,z,.076,.165,.076,body);
   put(x,y+.184,z,.076,.017,.076,neck);
   put(x,y+.197,z,.062,.012,.062,stainless);
   put(x,y+.221,z,.067,.036,.067,lid);
   put(x,y+.241,z,.065,.006,.065,stainless);
   put(x-.038,y+.091,z,.003,.014,.026,0xb0bcae)
 }
 function daypack(x,h,z,index){
   let cover=bagCover[index%3];
   put(x,h+.17,z,.192,.345,.311,cover,0,-.079);
   put(x-.104,h+.123,z,.059,.183,.289,cover);
   put(x-.131,h+.157,z,.011,.012,.263,zipper);
   put(x-.138,h+.144,z-.113,.008,.034,.009,0x9da9aa);
   put(x-.139,h+.111,z,.009,.033,.074,0xb79971);
   for(let dir of [-1,1]){
     put(x-.034,h+.202,z+dir*.15,.061,.26,.021,piping,0,-.07);
     put(x,h+.343,z+dir*.063,.027,.077,.022,piping)
   }
   put(x,h+.383,z,.033,.019,.149,piping)
 }
 const contact=print(128,128,(c,w,h)=>{
   for(let i=0;i<24;i++){
     c.fillStyle='#0e0e1007';c.fillRect(i,i,w-2*i,h-2*i)
   }
 });
 contact.transparent=true;contact.depthWrite=false;contact.userData.shadow=true;
 const sheet=surface(256,192,(c,w,h)=>{
   c.fillStyle='#f2ead9';c.fillRect(0,0,w,h);c.translate(w,0);c.rotate(Math.PI/2);
   for(let i=0;i<22;i++){
     c.fillStyle=i<2?'#16324e96':'#40556778';c.fillRect(11,16+i*10,124+random()*43,i<2?6:3)
   }
   c.fillStyle='#5c9262c2';c.fillRect(27,64,118,9)
 },.8);
 function stationery(x,h,z,r,k){
   const focus=r===3&&k===7||r===2&&k===12;
   // Group occupied seats by desk instead of repeating a diagonal pattern.
   // Independent seed keeps the position of every prop stable on a seek.
   const personal=rng((r*14+k+76)*103987);
   const pair=rng((Math.floor(k/2)+7*r+21)*143915)();
   const q=focus?2:Math.floor(personal()*14)+(pair<.41?6:0);
   if(r===1&&k===12)return;
   if(q>7||(!focus&&random()<.15))return;
   const a=(personal()-.5)*.39,s=Math.sin(a),c=Math.cos(a);
   const shift=.031*(personal()-.5);
   x+=shift;z+=.024*Math.sin(1.82*r+2.43*k);
   const piece=(xx,y,zz,w,t,d,m,off=0)=>put(x+xx*c+zz*s,h+y,z+zz*c-xx*s,w,t,d,m,a+off);
   piece(.01,.002,.011,q<5?.341:.332,.001,q<5?.461:.314,contact);
   if(q<5){
      piece(0,.007,0,.292,.011,.407,0x52616a);
      piece(0,.018,0,.285,.018,.398,0xe9dfce);
      piece(0,.028,0,.286,.003,.396,focus?fieldNotes:q===1?caseBook:notebook);
      // Thin folios under the cover, ribbon and an exposed bookmark.
      for(let y of [.016,.022])piece(0,y,0,.286,.001,.399,0xc6bba3);
      piece(-.142,.024,-.07,.026,.001,.014,q%2?0x894940:0x3b7482);
      piece(.023,.031,.183,.064,.003,.022,q%2?0xe6ac5c:0x76999c)
   }else{
      piece(.004,.015,-.035,.268,.027,.193,[0x23627b,0x9f4232,0x597167][q-5]);
      piece(.004,.016,-.035,.252,.017,.197,0xe9e1cf);
      piece(-.008,.033,-.024,.239,.009,.17,sheet);
      piece(.011,.017,.12,.084,.029,.071,0xe8c97d)
   }
   if(q===2||q===3){
      piece(.104,.034,-.158,.059,.011,.038,0xfcda75);
      for(let n=0;n<3;n++)piece(.09+n*.012,.04,-.154,.001,.001,.022,0x817b59)
   }
   if(!focus&&personal()<.36)return;
   const ink=focus?0xa23e21:q%4===1?0xa33823:q%4===2?0x203a83:0x142e43;
   piece(-.033,.008,.232,.158,.014,.014,ink,-.105);
   piece(.052,.008,.241,.017,.013,.012,0xcacdd1,-.105);
   piece(-.082,.016,.226,.041,.005,.006,0x98a6ad,-.105);
   piece(.065,.008,.242,.011,.008,.007,0x37383a,-.105);
   if(focus){
     piece(-.071,.017,-.242,.066,.033,.037,0xece5d6);
     piece(-.074,.017,-.242,.042,.034,.038,0x2a647a)
   }
 }
 const led=new T.MeshBasicMaterial({color:0xfffdf3});
 const catchSteel=daylight(new T.MeshStandardMaterial({color:0x96a3a8,metalness:.46,roughness:.41}));
 catchSteel.userData.geo=bevel(.098,.076,.181);
 const handle=daylight(new T.MeshStandardMaterial({color:0x2b3d4c,metalness:.28,roughness:.34}));
 handle.userData.geo=bevel(.26,.067,.236);
 const edge=daylight(new T.MeshStandardMaterial({color:0x3d5364,metalness:.32,roughness:.41}));
 edge.userData.geo=bevel(.09,.003,.069);
 // Only the input factors are specified. Slant estimates are taken from the
 // same DSP routine that drives the classroom experiment.
 const model16=echoTheory(12,4,9.84);
 const read16=x=>x.hits.map(v=>v.d).sort((a,b)=>a-b).join(' / ')+' m';
 const delay16=model16.lag,scale16=308/delay16;
 let clean14,opening18;
 const chalk=print(2048,600,(c,w,h)=>{
   const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,'#103431');g.addColorStop(.69,'#20514c');g.addColorStop(1,'#41685d');c.fillStyle=g;c.fillRect(0,0,w,h);
   for(let j=0;j<12500;j++){c.fillStyle='rgba(250,255,234,.033)';c.fillRect((j*2173.49)%w,(j*578.34)%h,7,1.15)}
   for(let i=0;i<78;i++){
     const x=1800*random(),y=600*random();
     c.strokeStyle='rgba(235,243,231,.016)';c.lineWidth=2+random()*43;
     c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+121,y-31,x+288,y-3);c.stroke()
   }
   // Chalk ghosts have ragged, low-contrast edges from the felt eraser.
   const wipe=rng(11603);
   for(let j=0;j<29;j++){
      const x=wipe()*w,y=wipe()*h;
      for(let r=0;r<13;r++){
        c.strokeStyle=r%3?'#d6e8ce09':'#193b3110';c.lineWidth=.45+wipe()*1.81;
        c.beginPath();c.moveTo(x,y+r*1.8);c.bezierCurveTo(x+96,y+7+r*1.8,x+128,y-7+r*1.8,x+182+14*wipe(),y+r*2.1);c.stroke()
      }
   }
   if(location.hash==='#film'){
     clean14=document.createElement('canvas');clean14.width=w;clean14.height=h;clean14.getContext('2d').drawImage(c.canvas,0,0)
   }
   // Two copies of one 12 ms burst, separated by 2 × 4 m / 1500 m/s.
   // Individual colours distinguish the paths even where the echoes overlap.
   const face='"Times New Roman",Kai,KaiTi,STKaiti,serif';
   c.save();c.rotate(-.017);
   c.fillStyle='#eeeccf';c.font='50px '+face;c.fillText('信号与系统',88,106);
   c.fillStyle='#a2f9df';c.font='82px '+face;c.fillText('500 m',143,264);
   c.fillStyle='#ffd095';c.fillText('504 m',531,264);
   c.lineCap='round';c.strokeStyle='#f9efcfbb';c.lineWidth=3;
   for(const d of [-1,1]){
      c.beginPath();c.moveTo(441+d*164,292);c.quadraticCurveTo(441+d*145,315,441+d*88,342);c.stroke()
   }
   c.fillStyle='#fffbe5';c.font='108px '+face;c.fillText(read16(model16)+' ?',278,458);
   if(clean14){
      opening18=document.createElement('canvas');opening18.width=w;opening18.height=h;
      opening18.getContext('2d').drawImage(c.canvas,0,0)
   }
   c.beginPath();c.ellipse(447,424,232,89,-.039,-.32,Math.PI*1.93);
   c.strokeStyle='#f9dda3';c.lineWidth=4.3;c.stroke();
   c.restore();
   c.strokeStyle='#ebf3ec9d';c.lineWidth=2.7;
   c.beginPath();c.moveTo(858,277);c.lineTo(1971,277);c.lineTo(1954,267);c.stroke();
   c.lineWidth=2.9;c.setLineDash([8,9]);
   for(let delay of [1254,1562]){
     c.beginPath();c.moveTo(delay,117);c.lineTo(delay,461);c.stroke()
   }
   c.setLineDash([]);c.lineCap='round';
   c.strokeStyle='#f4eaca';c.lineWidth=4;
   c.beginPath();c.moveTo(1254,100);c.lineTo(1562,100);
   for(let [x,d] of [[1254,1],[1562,-1]]){c.moveTo(x+15*d,90);c.lineTo(x,100);c.lineTo(x+15*d,110)}
   c.stroke();
   c.fillStyle='#f7f6dc';c.font='48px '+face;c.textAlign='center';
   c.fillText('Δτ ≈ '+(1000*delay16/F).toFixed(2)+' ms',1408,76);c.fillText('t',1978,262);
   for(const [delay,color,v] of [[1254,'#a2f9df',model16.a],[1562,'#ffd095',model16.b]]){
     c.strokeStyle=c.fillStyle=color;c.lineWidth=4.55;c.beginPath();
     for(let n=0;n<model16.tx.length+delay16;n++)
       c.lineTo(1254+(n-(model16.tx.length-1)/2)*scale16,277-v[8000+n]*326);
     c.stroke();c.font='55px '+face;c.fillText(delay<1500?'A':'B',delay,515)
   }
   c.fillStyle='#deead8';c.font='39px '+face;c.fillText('12 ms',1818,515);
   c.textAlign='start';
   // Chalk accumulates on the lower rail and around erased strokes.
   const speck=rng(13011);
   for(let k=0;k<6200;k++){
     c.fillStyle='#ffffd815';c.fillRect(speck()*w,576+22*speck(),1+4*speck(),1.1+1.8*speck())
   }
   c.strokeStyle='#ffdda57f';c.lineWidth=2.2;c.beginPath();
   c.moveTo(91,121);c.quadraticCurveTo(231,115,342,117);c.stroke();
   for(let i=0;i<22000;i++){
     c.fillStyle=i%2?'#1135302d':'#1249331e';c.fillRect(random()*w,random()*h,random()*4,1+random()*2)
   }
 });
 // On the return shot the sum and its resolution are chalked onto the physical board.
 if(clean14){
   const canvas=chalk.map.image,ctx=canvas.getContext('2d'),raw=document.createElement('canvas');
   raw.width=2048;raw.height=600;raw.getContext('2d').drawImage(canvas,0,0);
   // Keep the same chalk surface throughout. The LHS traces the signed
   // correlation from the actual detector. The RHS is the two received
   // bursts in the time domain. Never tween a DSP value between settings.
   const stages=[model16,echoTheory(4,4,9.84),echoTheory(4,4,3.28)];
   const face='px "Times New Roman",Kai,KaiTi,STKaiti,serif';
   const X=i=>432+(i-8032)*3.62,Y=amp=>308-amp*166;
   const marks=['#a2f9df','#ffcf8a'];
   const panels=stages.map((r,j)=>{
     const texture=document.createElement('canvas');texture.width=2048;texture.height=600;
     const c=texture.getContext('2d');c.drawImage(clean14,0,0);
     c.drawImage(raw,0,0,830,146,0,0,830,146);
     c.drawImage(raw,846,0,1202,600,846,0,1202,600);
     if(j){
       // Regenerate the time traces at 4 ms with identical separation.
       c.drawImage(clean14,849,113,1199,366,849,113,1199,366);
       c.drawImage(clean14,1706,479,317,80,1706,479,317,80);
       c.strokeStyle='#ebf3ec96';c.lineWidth=2.6;c.beginPath();c.moveTo(858,277);c.lineTo(1971,277);c.lineTo(1954,267);c.stroke();
       c.fillStyle='#f7f6dc';c.font='48'+face;c.fillText('t',1978,262);
       c.font='39'+face;c.fillText((r.tx.length/12)+' ms',1761,515);
       for(const p of [0,1]){
         const target=1254+p*308;
         c.strokeStyle='#ebf3ec9d';c.lineWidth=2.7;c.setLineDash([8,9]);
         c.beginPath();c.moveTo(target,117);c.lineTo(target,461);c.stroke();c.setLineDash([]);
         c.strokeStyle=marks[p];c.lineWidth=4.55;c.beginPath();
         const samples=p?r.b:r.a;
         for(let n=-34;n<r.tx.length+34;n++)
           c.lineTo(target+(n-(r.tx.length-1)/2)*scale16,277-samples[8000+p*r.lag+n]*326);
         c.stroke()
       }
     }
     c.strokeStyle='#dbf6d890';c.lineWidth=2.3;
     c.beginPath();c.moveTo(58,308);c.lineTo(811,308);c.lineTo(793,298);c.stroke();
     c.setLineDash([6,10]);c.strokeStyle='#e3f7dd73';
     for(const d of [8000,8064]){c.beginPath();c.moveTo(X(d),173);c.lineTo(X(d),437);c.stroke()}
     c.setLineDash([]);c.lineCap='round';c.lineJoin='round';
     c.lineWidth=4.2;c.strokeStyle='#ecf1cf';
     c.beginPath();for(let n=7932;n<=8132;n++)c.lineTo(X(n),Y(r.score[n]));c.stroke();
     // Hollow circle means a retained but misplaced readout. The two
     // thresholded markers below are actual returned indices, not truths.
     for(const hit of r.hits){
       const x=X(hit.i),y=Y(r.score[hit.i]),col=hit.i===8032?'#ffc499':marks[+(hit.i>8032)];
       c.fillStyle=col;c.strokeStyle=col;c.beginPath();c.arc(x,y,8.8,0,2*Math.PI);
       if(hit.i===8032)c.stroke();else c.fill()
     }
     const powder=rng(17736);
     for(let k=0;k<10043;k++){
        c.fillStyle=k%2?'#11353048':'#15423931';
        c.fillRect(844*powder(),596*powder(),3.9*powder(),.9+1.6*powder())
     }
     return texture
   });
   let last=0;
   window.answerBoard14=u=>{
     if(u===last)return;last=u;
     ctx.drawImage(raw,0,0);
     const sat=x=>Math.min(1,Math.max(0,x));
     if(u<0){
       // This is a texture on the physical board. The camera moves
       // independently and the chalk stroke stays on the same surface.
       const p=sat(1.+u),travel=p*p*(3.-2.*p);
       ctx.save();ctx.drawImage(opening18,198,310,510,228,198,310,510,228);ctx.rotate(-.017);
       ctx.strokeStyle='#f9dda3';ctx.lineWidth=4.3;ctx.lineCap='round';
       const end=-.32+(Math.PI*1.93+.32)*travel;
       ctx.beginPath();ctx.ellipse(447,424,232,89,-.039,-.32,end);ctx.stroke();
       ctx.translate(447,424);ctx.rotate(-.039);
       const x=232*Math.cos(end),y=89*Math.sin(end);
       const dust=rng(304302);
       ctx.fillStyle='#ffe9b5';ctx.globalAlpha=Math.sin(Math.PI*p);
       ctx.beginPath();ctx.arc(x,y,3.45,0,2*Math.PI);ctx.fill();
       for(let i=0;i<13;i++){
          ctx.globalAlpha=.61*Math.sin(Math.PI*p)*dust();
          ctx.fillRect(x-5+10*dust(),y+24*dust(),1.71,.87)
       }
       ctx.restore()
     }
     if(u>0){
       const j=+(u>=.32-1e-8)+ +(u>=.56-1e-8);
       const age=u-[0,.32,.56][j];
       ctx.save();ctx.globalAlpha=sat(u/.074);ctx.drawImage(panels[j],0,0);
       ctx.textAlign='center';ctx.lineCap='round';ctx.lineWidth=4.18;
       for(const hit of stages[j].hits){
          const left=hit.i===8000,x=hit.i===8032?430:left?227:630;
          const col=hit.i===8032?'#ffc499':marks[+!left];
          const draw=sat((age+(j===2&&left ? .29 : 0))/.141);
          ctx.strokeStyle=col;ctx.fillStyle=col;
          const markerY=Y(stages[j].score[hit.i]);
          ctx.beginPath();ctx.ellipse(X(hit.i),markerY,19,17,-.21,-.39,-.39+Math.PI*2.05*draw);ctx.stroke();
          ctx.save();ctx.globalAlpha*=sat(draw*3);
          ctx.font=(hit.i===8032?'79':'78')+face;
          ctx.fillText(hit.d+' m'+(hit.i===8032?' ?':''),x,hit.i===8032?515:487);
          ctx.beginPath();
          if(hit.i===8032)ctx.ellipse(x,484,184,65,-.029,-.22,-.22+Math.PI*2.07*draw);
          else {ctx.moveTo(x-98,507);ctx.quadraticCurveTo(x+2,513,x-98+204*draw,504)}
          ctx.stroke();ctx.restore()
       }
       ctx.restore();
     }
     chalk.map.needsUpdate=true
   }
   // A fresh offline render may instantiate this hall inside the first
   // ocean.paint call, after the clock has already set the desired pose.
   if(window.flightTime!=null && window.flightTime<.97)
      window.answerBoard14(window.flightTime/.97-1);
 }
 const plaque=print(512,140,(c,w,h)=>{c.fillStyle='#134477';c.fillRect(0,0,w,h);c.fillStyle='white';c.font='82px "Times New Roman"';c.fillText('304303',124,97)});
 function clockFace(c,w,h,late=false){c.save();c.fillStyle='#ebe9dc';c.fillRect(0,0,w,h);c.translate(160,160);c.strokeStyle='#283844';c.lineWidth=9;c.beginPath();c.arc(0,0,143,0,Math.PI*2);c.stroke();for(let i=0;i<12;i++){c.rotate(Math.PI/6);c.fillStyle='#405463';c.fillRect(-4,110,8,21)}c.beginPath();c.moveTo(late?16:-69,late?73:34);c.lineTo(0,0);c.lineTo(late?78:0,late?55:-95);c.stroke();
 c.restore()}
 const clock=print(320,320,clockFace);
 // Plinth and southern wing. Clear out the recessed lecture room.
 put(0,-5.26,-17,65,9.02,34,0xbbafa3);put(0,-.41,-17,65,.82,34,0xaaa192);
 for(let sign of [-1,1])put(sign*19.92,4.58,-17,25.12,9.16,34,0xbeb5aa);
 put(0,4.58,-23,14.8,9.16,22,0xd7cdbd);put(0,6.98,-6,14.8,4.36,12,0xc1bab0);
 for(let i=0;i<36;i++){
    const x=(i-17.5)*1.8;
    for(let r=0;r<4;r++){
      if(Math.abs(x)<7.2&&r===2)continue;
      const y=-7.32+4.71*r;
      put(x,y,.035,1.39,3.15,.12,0x203548);put(x,y+.08,.123,1.21,2.9,.06,r%2?0x3d6274:0x48616c);
      put(x,y+.64,.18,1.28,.075,.054,metal);put(x-.83,y,.165,.21,4.69,.38,0xb7ab99);
    }
 }
 for(const y of [-9.48,-4.83,-.1,4.8,9.28])put(0,y,-16.9,65.72,.28,34.62,0xd6cfc1);
 put(0,9.76,-17,64.3,.78,33.43,0xafa89b);finish();
 // Suspended mineral ceiling, slatted walls, acoustic panels, linear diffusers.
 put(0,4.65,-6,14.6,.14,12.16,0xc9c9bc);
 put(0,2.31,-12,14.6,4.62,.14,0xc0b9a8);
 for(let d of [-1,1])put(d*7.28,2.31,-6,.15,4.62,12,0xc4b9a1);
 for(let i=0;i<13;i++)put(-7.2+i*1.2,4.56,-6,.016,.026,12,0x716b60);
 for(let i=0;i<11;i++)put(0,4.56,-1.2*i,14.45,.025,.016,0x817e70);
 for(let i=-2;i<=2;i++)for(let z of [-1.8,-4.2,-6.6,-9]){
    put(i*2.4+.55,4.534,z,1.23,.075,.35,0x929693);
    put(i*2.4+.55,4.487,z,1.14,.022,.294,led)
 }
 // An unlit teaching projector hangs in front of the central light row.
 // Its real collar, ventilation slots and cable run turn in parallax.
 const mount=1.54;
 put(mount,4.539,-6,.246,.043,.213,0x616968);
 put(mount,4.302,-6,.062,.446,.062,0x374551);
 put(mount+.052,4.305,-6.056,.017,.489,.017,0x223237);
 put(mount,4.107,-6,.281,.041,.207,metal);
 put(mount,4.011,-6,.348,.162,.492,solid(bevel(.082,.188,.065),0xc7c6ba));
 put(mount,3.924,-6,.316,.015,.462,0x68777b);
 put(mount,3.912,-6,.31,.012,.454,0xbec3bb);
 for(let i=-1;i<=1;i+=2){
   for(let j=0;j<12;j++)put(mount-.122+.017*j,4.013,-6+i*.247,.01,.078,.005,0x2f4045);
   put(mount-.168,4.011,-6+i*.146,.027,.083,.108,0x30434a)
 }
 put(mount+.173,4.007,-6.125,.031,.122,.121,lid,0,Math.PI/2);
 put(mount+.194,4.009,-6.125,.025,.097,.097,stainless,0,Math.PI/2);
 put(mount+.207,4.009,-6.125,.016,.082,.082,solid(flaskBody,0x182633,.17,.52),0,Math.PI/2);
 for(const x of [-5.4,-.6,4.2])for(let n=0;n<9;n++)put(x+.044*n,4.53,-10.2,.021,.036,1.14,metal);
 for(let j=0;j<139;j++)put(7.17,2.25,-11.99+.087*j,.06,4.47,.07,wood[j%5]);
 put(7.045,2.14,-6,.18,2.54,8.5,0x192833);
 put(6.93,2.15,-6,.07,2.39,8.22,chalk);
 put(6.847,.932,-6,.23,.045,8.51,0xadb5af);
 put(6.741,.955,-6,.017,.043,8.503,0x839092);
 const pastel=rng(9834);
 for(let i=0;i<65;i++){
    const ink=[0xdce3c8,0xe3b182,0x9cd6ca][i%3];
    put(6.76+.121*pastel(),.957,-9.85+7.4*pastel(),.012+.007*pastel(),.008,.006+pastel()*.046,ink,pastel()*1.5)
 }
 // Felt eraser, chalk ends, marker blocks and aluminium trim.
 for(let z of [-4.26,-8.79]){
   put(6.823,.984,z,.082,.058,.197,0x303942);
   put(6.824,1.021,z,.081,.025,.202,0x86613e);
   put(6.821,1.036,z,.058,.008,.158,0xc79960)
 }
 for(let i=0;i<13;i++)put(6.78+.051*random(),.964,-6.84+.143*i,.015,.015,.057+random()*.047,[0xefe7d1,0xeeb561,0x87c8c3][i%3],random()*.21);
 for(let z of [-10.17,-1.83])put(6.868,2.15,z,.074,2.52,.057,0x728183);
 put(6.895,3.372,-6,.128,.053,8.39,0x697481);
 for(let y of [1.011,3.325])put(6.876,y,-6,.068,.014,8.31,0xced1c8);
 for(let z of [-10.127,-1.873]){
   put(6.827,2.15,z,.041,2.395,.048,0xc1c2b2);
   for(let y of [1.03,3.27])put(6.803,y,z,.012,.019,.019,0x243848)
 }
 // Air diffusers above the board and downlights along its upper edge.
 for(let z of [-8.96,-6,-3.04]){
   put(6.365,4.47,z,.174,.125,2.45,0x49545a);
   put(6.37,4.397,z,.133,.027,2.334,led)
 }
 put(6.985,3.966,-6,.134,.597,.597,0x354553);
 put(6.913,3.966,-6,.016,.556,.556,clock);
 put(6.932,3.15,-1,.112,.328,1.118,0x1a4163);
 put(6.876,3.15,-1,.008,.3,1.1,plaque);
 for(let z of [-1.497,-.503])for(let y of [3.052,3.246])put(6.869,y,z,.01,.014,.014,0xadb5c0);
 for(let z of [-.93,-11.04]){
   put(6.92,3.8,z,.38,.78,.399,0x1b2125);
   for(let i=0;i<10;i++)put(6.72,3.51+.063*i,z,.02,.025,.32,0x34393d)
 }
 put(5.92,.096,-6,2.55,.19,10.3,0x996a48);
 put(5.35,.645,-7.64,.78,.96,1.49,0x4e5961);
 put(4.95,.65,-7.64,.044,.919,1.42,0x674a35);
 for(let j=0;j<17;j++)put(4.921,.65,-8.27+j*.078,.016,.894,.062,wood[j%5]);
 for(let z of [-8.323,-6.966])put(4.91,.65,z,.037,.92,.025,0x6d7273);
 put(4.913,.883,-7.642,.031,.194,.569,0x1c3d4d);
 for(let z of [-7.84,-7.44])put(4.89,.883,z,.012,.022,.018,0xacb8b5);
 put(5.32,1.14,-7.64,.98,.084,1.68,0xab7f5f);
 put(5.29,1.186,-7.194,.246,.018,.359,notebook);
 put(5.28,1.19,-6.967,.135,.014,.014,0x142a41,-.08);
 put(5.188,1.246,-7.881,.042,.134,.052,0x17222b);
 put(5.189,1.192,-7.583,.256,.021,.601,0x394049);
 put(5.118,1.338,-7.59,.038,.18,.353,0x292e2e,0,.19);
 put(5.09,1.346,-7.59,.008,.026,.031,0xa4adb1);
 put(5.13,1.32,-7.59,.07,.32,.61,0x161f26,0,.19);
 put(5.15,1.42,-8.22,.024,.47,.024,metal,0,.43);
 put(5.254,1.194,-8.22,.102,.026,.093,0x26323c);
 put(5.072,1.643,-8.22,.088,.056,.052,0x1b242a,0,.25);
 for(let y of [1.263,1.316,1.369,1.422])put(5.31,y,-6.903,.082,.048,.082,0x7e9ea2);
 put(5.31,1.456,-6.903,.086,.021,.086,0x253d47);
 flask(5.143,1.182,-8.391,1);
 for(let j=0;j<3;j++){
   let y=1.195+j*.029;
   put(5.569,y,-7.9,.251,.027,.191,[0x536f79,0x843e29,0x997d63][j],j*.089);
   put(5.569,y,-7.896,.254,.021,.181,0xe8deca,j*.089)
 }
 // The cable loops toward the media console, clear of the writing area.
 for(let i=0;i<20;i++){
    let a=2*Math.PI*i/20;
    put(5.396+.098*Math.cos(a),1.187,-8.104+.101*Math.sin(a),.005,.005,.036,0x192229,-a)
 }
 const exit=print(512,168,(c,w,h)=>{
   c.fillStyle='#174740';c.fillRect(0,0,w,h);c.fillStyle='#defcca';
   c.font='92px Kai,KaiTi,STKaiti,serif';c.fillText('安全出口',73,115)
 });
 for(let x of [-5.84,4.86]){
   put(x,3.118,-11.839,.618,.222,.145,0x31413d);
   put(x,3.118,-11.759,.572,.187,.016,exit);
   put(x,1.025,-11.745,.253,.072,.042,0x575c59);
   put(x-.521,1.167,-11.747,.071,.193,.05,0x848786);
   for(let y of [.37,1.94,2.53])put(x+.746,y,-11.786,.036,.132,.035,metal);
   for(let i=0;i<6;i++)put(x,.225+.039*i,-11.775,.782,.025,.018,0x604637);
   for(let i=-1;i<=1;i+=2)put(x+i*.362,1.91,-11.747,.039,.734,.079,0x5e5341);
   for(let i=-1;i<=1;i+=2)put(x,1.91+i*.347,-11.747,.742,.038,.079,0x5e5341);
   put(x,1.43,-11.886,1.63,2.85,.115,0x5e5140);put(x,1.395,-11.81,1.5,2.78,.06,0x976641);
   put(x,1.91,-11.765,.68,.67,.075,0x4a6775);put(x-.49,1.185,-11.72,.28,.04,.06,0xb3b4ad)
 }
 for(let y of [.077,.191,3.476])put(0,y,-11.89,14.32,.069,.044,0xa9a08f);
 for(let x of [-3.65,-2.31,-.97,.37,1.71,3.05]){
   put(x,2.09,-11.84,1.277,2.74,.083,0xa99f90);put(x,2.09,-11.787,1.236,2.67,.023,0xc3bbae)
 }
 put(0,4.215,-.289,14.4,.084,.157,0x536574);
 for(let j=0;j<8;j++){
   let x=-6.3+j*1.8;
   put(x,.51,-.019,1.815,1.02,.24,0xc3bba9);put(x,4.21,-.019,1.816,.81,.24,0xc3bba9);
   put(x,1,-.08,1.82,.08,.45,0xdad1be);
   put(x,.989,-.311,1.793,.045,.024,0x9d907d);
   put(x,1.041,-.078,1.703,.014,.063,0x596267);
   for(let n of [-1,1]){
      put(x+n*.859,2.132,-.101,.019,2.176,.056,0x47576a);
      put(x+n*.795,1.06,-.161,.055,.036,.019,0x768289);
   }
   put(x-.9,2.41,0,.09,2.81,.19,metal);
   for(let y of [1.06,3.26,3.79])put(x,y,0,1.81,.079,.15,metal);
   if(j!==5)put(x,2.16,0,1.73,2.11,.032,glass);
   else {
     // Two open casements, seen at grazing incidence on the way through the window.
     for (let sign of [-1,1]) {
       const a=1.305,axis=sign*a,hinge=x+sign*.827;
       function leaf(u,y,w,h,d,m,depth=0) {
         put(hinge-sign*u*Math.cos(a)+sign*Math.sin(a)*depth,y,.06+Math.sin(a)*u+Math.cos(a)*depth,w,h,d,m,axis)
       }
       leaf(.418,2.16,.783,2.016,.021,glass);
       for(let u of [.017,.816]){
         leaf(u,2.16,.047,2.105,.079,edge);
         leaf(u,2.16,.018,2.051,.009,0x687887,-.04);
         leaf(u<.2?u+.025:u-.025,2.16,.004,2.012,.038,0x26333c)
       }
       for(let yy of [1.14,3.18])leaf(.418,yy,.815,.064,.079,metal);
       leaf(.809,2.032,.025,.095,.124,catchSteel,-.086);
       for(let y of [1.987,2.074])leaf(.809,y,.016,.01,.009,0x536675,-.126);
       leaf(.809,2.024,.039,.044,.038,catchSteel,-.131);
       leaf(.809,1.97,.034,.193,.041,handle,-.15);
       leaf(.809,1.881,.032,.007,.039,catchSteel,-.15);
       leaf(.809,2.039,.031,.01,.034,catchSteel,-.15);
       for(let yy of [1.34,2.85]){
         leaf(0,yy,.078,.167,.108,catchSteel);
         for(let dy of [-.043,.043])leaf(0,yy+dy,.081,.004,.109,0x5d7078)
       }
     }
   }
   put(x,3.513,0,1.73,.429,.032,glass);
   if(j%2===0)for(let i=0;i<6;i++){
      put(x-.81+.108*i,4.181,-.29,.019,.093,.026,0x424d55);
      put(x-.81+.108*i,4.211,-.29,.051,.044,.058,0xb6c8ca)
   }
 }
 // Travelling folds and a loose handout share the local cross-draught.
 // The displaced mesh is also sampled for the linked Blender scene.
 const motion=[];
 function textile(name,g,material,origin,fn){
   material.userData.geo=g;material.side=T.DoubleSide;material.userData.motion=name;
   const uv=g.attributes.uv,p=g.attributes.position;
   motion.push(t=>{
      const lag=t-.46,air=OUCFlags.wind(lag);
      const a=t*Math.PI/3+.117*(air[0]-3.42)+.074*(air[1]-.93);
      for(let i=0;i<p.count;i++)fn(p,i,uv.getX(i),1-uv.getY(i),a);
      p.needsUpdate=true;g.computeVertexNormals()
   });
   put(...origin,1,1,1,material)
 }
 const curtain=surface(384,512,(c,w,h)=>{
   const pleats=c.createLinearGradient(0,0,w,0);
   for(let j=0;j<=40;j++){
     let q=Math.sin(j*Math.PI/4-.6);
     pleats.addColorStop(j/40,'rgb('+(118+25*q)+','+(144+27*q)+','+(156+31*q)+')')
   }
   c.fillStyle=pleats;c.fillRect(0,0,w,h);
   const weave=rng(3062);
   for(let j=0;j<800;j++){
     c.strokeStyle=j%2?'#2437471f':'#f0fde71c';c.lineWidth=.35+weave();c.beginPath();
     let x=w*weave();c.moveTo(x,0);c.lineTo(x+weave()*2,h);c.stroke()
   }
   c.strokeStyle='#4d6a75';c.lineWidth=7;c.strokeRect(0,0,w,h);
   c.fillStyle='#3b576156';c.fillRect(0,0,w,15);c.fillRect(0,h-8,w,8);
   c.strokeStyle='#dde7e3';c.setLineDash([4,3]);c.lineWidth=1;c.strokeRect(7,7,w-14,h-14)
 },.88);
 for(let j=0;j<8;j+=2){
   const mat=curtain.clone();mat.onBeforeCompile=curtain.onBeforeCompile;
   textile('侧窗帘 '+j,new T.PlaneGeometry(1,1,50,16),mat,[-7.11+1.8*j,4.158,-.29],(p,i,u,v,a)=>{
     const wave=a+.63*j-2.6*v;
     const gust=.41*Math.sin(wave)+.26*Math.sin(2*wave-.42*u)+.33*Math.sin(3*wave+u);
     const fold=10*Math.PI*u+.41*v*Math.sin(wave)+.67*Math.sin(3*v+u*9)*v;
     const slack=v*(.5+.5*Math.sin(Math.PI*v));
     p.setXYZ(i,u*(.54+.063*v)+slack*(.079+.106*gust),-3.718*v+.014*v*Math.sin(fold)+.038*v*gust*gust,
        (.071+.023*v)*Math.sin(fold)-slack*(.18+.147*gust+.15*Math.pow(.5+.5*Math.cos(a-.43),3)))
   })
 }
 const loose=sheet.clone();loose.onBeforeCompile=sheet.onBeforeCompile;
 textile('飞页',new T.PlaneGeometry(1,1,10,18),loose,[2.49,.92,-1.556],(p,i,u,v,a)=>{
    const air=.5+.5*Math.cos(a-.02);
    const b=(.78+.47*Math.sin(2*a-1.57)+.18*Math.sin(5*a+u)+.83*air*air*air)*(.56+.34*u);
    // Leading edge reacts to the same draught as the window curtain.
    // Integrate the curl along its arc to prevent stretching.
    const angle=b*v*1.63;
    const r=.26/Math.max(.00001,Math.abs(b*1.63));
    p.setXYZ(i,.184*(u-.5)+.013*v,.002+r*(1-Math.cos(angle)),r*Math.sin(angle)-.13)
 });
 put(2.49,.905,-1.556,.20,.029,.287,0x546255);
 put(2.49,.913,-1.556,.199,.012,.286,0xf6e9cb);
 put(2.49,.934,-1.663,.177,.013,.011,0x203449,.012);
 // Airborne chalk is a view effect. It is not part of the collision mesh.
 const dust=new T.BufferGeometry(),motes=[],grain=rng(304301),clockDust={value:0};
 for(let i=0;i<720;i++)motes.push(-3+grain()*9.58,.67+grain()*3.22,-.44-grain()*8.1);
 dust.setAttribute('position',new T.Float32BufferAttribute(motes,3));
 const motesMat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{clockDust},
    vertexShader:`
    uniform float clockDust;varying float visibility;
    void main(){
      vec3 p=position;
      float tick=clockDust*1.04719755,seed=7.2*p.z+10.3*p.x;
      p.xz+=vec2(.137*sin(tick+seed),.114*cos(tick-p.y));
      p.y+=.041*sin(2.*tick+seed);
      vec4 eye=modelViewMatrix*vec4(p,1.);
      float d=-eye.z, y=p.y-.418*p.z;
      float gate=smoothstep(.016,.105,abs(fract((p.x-.6*p.z)/1.8)-.5));
      visibility=(.025+.33*gate*(1.-smoothstep(3.46,4.37,y)))*
                 (1.-smoothstep(7.,23.,d))*smoothstep(.65,2.,d);
      gl_PointSize=clamp((6.7+3.4*cos(seed))/max(.01,d),1.,5.38);
      gl_Position=projectionMatrix*eye;
    }`,
    fragmentShader:`
    varying float visibility;
    void main(){
      vec2 q=gl_PointCoord-.5;
      gl_FragColor=vec4(1.,.918,.71,visibility*exp(-16.*dot(q,q)));
    }`
 });
 const traces=new T.Points(dust,motesMat);traces.name='粉尘散射';room.add(traces);
 root.userData.hallWind=(t,sky=1)=>{
   const late=sky===2;
   if(+late!==dusk.value){
      dusk.value=+late;
      clockFace(clock.map.image.getContext('2d'),320,320,late);
      clock.map.needsUpdate=true;
      chalk.color.set(late?0xffeee2:0xffffff);
      led.color.set(late?0xffe6c6:0xfffdf3)
   }
   clockDust.value=t;for(let fn of motion)fn(t)
 };
 root.userData.hallWind(0);
 // Folded coats hang over a few seat backs. A single bent surface is
 // instanced across each colour. The lower edge falls clear of the desk.
 const coats=[0x355b6d,0x9f7860,0x435847].map((color,idx)=>{
   const cloth=new T.PlaneGeometry(1,1,24,20),p=cloth.attributes.position;
   for(let i=0;i<p.count;i++){
     const u=p.getX(i),v=.5-p.getY(i),f=2*Math.PI*u;
     const drape=Math.abs(v-.32);
     const fold=.013*Math.cos(f*3+v*2.1+idx)+.007*Math.sin(6*f-2*v);
     const x=.102*Math.tanh((.32-v)*9.)+fold*(.18+drape*1.7)-.013*v;
     const y=.102-.694*Math.sqrt(drape*drape+.012)+.019*Math.cos(f+idx)*v;
     p.setXYZ(i,x,y,u*(.506+.052*v)+.012*Math.sin(f+idx+3*v));
   }
   cloth.computeVertexNormals();
   const mat=solid(cloth,color,.93);mat.side=T.DoubleSide;return mat
 });
 // Each tier is a real riser. Two aisles break the 14 seats into three banks.
 put(0,.007,-6,14.4,.018,12,0xa79a8c);
 for(let row=0;row<10;row++){
    const x=3.3-1.017*row,H=row*.119;
    put(x,H/2,-6,1.02,H+.023,11.9,floorTile);
    put(x+.5,H,-6,.045,.028,11.9,0x72675b);
    for(let aisle of [-1,1]){
       const z=-6+aisle*2.39;
       put(x+.481,H+.019,z,.054,.009,.693,0xc6b98b);
       put(x+.478,H+.026,z,.021,.005,.674,0x827868);
       if(row>0){
          // Contrasting tactile tread and chamfered illuminated riser.
          put(x+.514,H-.046,z,.011,.088,.696,0x504d49);
          put(x+.523,H-.027,z,.009,.017,.281,0xf3ba6f);
          for(let j of [-1,1]){
            put(x+.273,H+.018,z+j*.331,.486,.007,.024,0x775a43);
            put(x+.449,H+.02,z+j*.267,.026,.007,.105,0xf4c567)
          }
       }
    }
    for(let k=0;k<14;k++){
      const z=-6+(k-6.5)*.676+(k<4?-.73:k>=10?.73:0),color=wood[(row*21+k)%5];
      put(x+.21,H+.747,z,.437,.046,.676,oak[(row*21+k)%5]);
      put(x+.205,H+.72,z,.401,.013,.641,0x79583f);
      put(x+.002,H+.726,z,.017,.019,.655,0x724928);
      if(k===3||k===9||k===13)put(x+.21,H+.752,z+.34,.434,.021,.005,0x875f40);
      put(x+.041,H+.016,z,.89,.002,.649,contact);
      put(x-.036,H+.014,z,.82,.001,.212,contact);
      put(x-.163,H+.017,z,.565,.001,.573,contact);
      put(x-.382,H+.019,z,.096,.011,.093,0x44494a);
      put(x+.288,H+.019,z,.092,.011,.092,0x44494a);
      put(x+.212,H+.223,z,.063,.013,.063,0x5d6973);
      stationery(x+.21,H+.77,z,row,k);
      if([[7,4],[3,11],[1,7],[4,4]].some(([r,i])=>r===row&&i===k))flask(x+.298+.047*Math.cos(row),H+.77,z+(k%2?-.272:.274),row+k);
      if([[6,3],[6,9],[4,8],[2,2],[2,10],[1,5],[3,8],[4,4],[1,9]].some(([r,i])=>r===row&&i===k))daypack(x-.19,H+.493,z,row+k);
      if([[7,6],[4,5],[5,10],[1,3]].some(([r,i])=>r===row&&i===k)){
         put(x+.259,H+.773,z-.245,.302,.002,.12,contact);
         put(x+.246,H+.797,z-.247,.201,.05,.068,bagCover[(row+k)%3],.12);
         put(x+.246,H+.822,z-.247,.168,.005,.011,zipper,.12)
      }
      if([[1,11],[1,4],[2,8],[2,13],[3,5],[4,7],[5,12],[6,6],[7,2],[8,7]].some(([r,i])=>r===row&&i===k)){
         put(x-.431,H+1.008,z,1,1,1,coats[(k+row)%3],.043*Math.cos(k));
      }
      put(x+.405,H+.595,z,.028,.287,.67,0x987054);
      // Fold-up arm pivots with a shallow ventilation slot in each back.
      put(x-.477,H+.947,z,.019,.036,.268,0x253947,0,.122);
      for(let f of [-1,1]){
         put(x-.313,H+.431,z+.245*f,.134,.139,.029,0x33424b);
         put(x-.313,H+.431,z+.269*f,.067,.059,.022,0x9b9081)
      }
      put(x+.22,H+.372,z,.051,.711,.054,metal);put(x-.042,H+.06,z,.71,.071,.097,0x555e62);
      put(x-.199,H+.459,z,.389,.066,.533,0x334857);
      put(x-.387,H+.634,z,.043,.577,.47,metal,0,-.1);
      put(x-.419,H+.788,z,.061,.403,.537,fabric[(row+k)%3],0,.122);
      put(x-.471,H+.705,z,.02,.039,.452,0x394752,0,.122);
      for(const off of [-.205,.205])put(x-.476,H+.858,z+off,.014,.017,.017,0x796457);
      put(x-.457,H+.827,z,.027,.239,.494,color,0,.122);
      if((row*7+k*3)%43===0&&row>5){put(x+.215,H+.779,z,.263,.009,.381,0xeae5d6,.13);put(x+.21,H+.79,z,.17,.011,.012,metal,.32)}
    }
 }
 finish();return room
}

