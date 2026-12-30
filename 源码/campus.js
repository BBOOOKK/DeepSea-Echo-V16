// 中国海洋大学西海岸校区东门。根据海大新闻 2024-10-20 启用仪式公开照片
// https://news.ouc.edu.cn/2024/1020/c554a117566/page.htm 观察立面后参数化绘制。
// 校方 2025 年全景 https://news.ouc.edu.cn/hdyx/2025/0911/c10a120282/page.htm
// 局部坐标以米为单位，校名石正中为原点，+Z 指向东侧海面。除 7 m 门高外，
// 门间距、建筑、岸线与地形均为教学示意。与船相同，1 m 约合 2 个场景单位。
function westCoastCampus(T,world){
 const root=new T.Group(),S=2,Z=-290,Y=8;
 root.name='海军路 · 西海岸校区东门';

 let zone='校名石与花台';
 root.position.set(0,Y,Z);root.scale.setScalar(S);world.add(root);
 const random=rng(20241020),V=T.Vector3;
 const set=new T.Object3D(),batches=new Map(),ice=0xe1e5e5,steel=0x81929b;
 const cube=new T.BoxGeometry(1,1,1),leaf=new T.IcosahedronGeometry(1,0),cyl=new T.CylinderGeometry(1,1,1,10);
 function stamp(g,x,y,z,w,h,d,color,rot=0,side=0){
  let list=batches.get(g);if(!list){list=[];batches.set(g,list)}
  set.position.set(x,y,z);set.rotation.set(0,rot,side);set.scale.set(w,h,d);
  set.updateMatrix();list.push([set.matrix.clone(),new T.Color(color),zone])
 }
 const box=(...a)=>stamp(cube,...a),hedge=(...a)=>stamp(leaf,...a);
 const pole=(x,y,z,r,h,col)=>stamp(cyl,x,y,z,r,h,r,col);
 function place(g,m,x=0,y=0,z=0){
  let o=new T.Mesh(g,m);o.name=zone;root.add(o);o.position.set(x,y,z);o.receiveShadow=o.castShadow=true;return o
 }
 function map(w,h,paint){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  paint(canvas.getContext('2d'),w,h);
  const a=new T.CanvasTexture(canvas);a.colorSpace=T.SRGBColorSpace;a.anisotropy=8;
  a.wrapS=a.wrapT=T.RepeatWrapping;return a
 }
 function wall(x,y,z,w,h,tex,rx=1,ry=1){
  tex.repeat.set(rx,ry);const mat=new T.MeshLambertMaterial({map:tex});
  return place(new T.PlaneGeometry(w,h),mat,x,y,z)
 }
 function grains(c,w,h,k){
  let b=c.getImageData(0,0,w,h);
  for(let i=0;i<b.data.length;i+=4){let q=(random()+random()-1)*k;for(let j=i;j<i+3;j++)b.data[j]+=q}
  c.putImageData(b,0,0)
 }
 // B6 official calligraphy from the campus flag, respaced on pink granite.
 // Keep the carved edge darker than the bottom bevel catching reflected light.
 const granite=map(3072,416,(c,w,h)=>{
   const k=rng(2001);
   const g=c.createLinearGradient(0,0,0,h);
   g.addColorStop(0,'#d7c5be');g.addColorStop(.8,'#bbaea7');g.addColorStop(1,'#86776c');
   c.fillStyle=g;c.fillRect(0,0,w,h);grains(c,w,h,43);
   for(let i=0;i<74000;i++){
     c.fillStyle=['#55393945','#57423e69','#fffee5a2','#f4ead689','#52444045','#927c6e99'][i%6];
     let x=k()*w,y=k()*h; c.fillRect(x,y,.8+k()*4,.6+k()*3.7)
   }
   for(const [dy,dx,stroke,ink] of [[1.72,.6,1.3,'#e7c0a2'],[0,.1,1.4,'#562221'],[.38,-.24,.72,'#84161a'],[.52,-.45,.04,'#c5171b']]){
     OUCFlags.inscription(c,w,h*.965,(ctx,p)=>{
       ctx.save();ctx.translate(dx,dy*.44);ctx.strokeStyle=ink;ctx.fillStyle=ink;ctx.lineWidth=stroke;
       ctx.lineJoin='round';ctx.stroke(p);ctx.fill(p);ctx.restore()
     })
   }
 });
 const slab=new T.Shape();slab.moveTo(-7.48,0);slab.lineTo(7.48,0);slab.lineTo(7.48,2.02);slab.lineTo(-7.48,2.02);slab.closePath();
 const slabGeo=new T.ExtrudeGeometry(slab,{depth:1.45,bevelThickness:.037,bevelSize:.037,bevelSegments:3});
 place(slabGeo,new T.MeshLambertMaterial({color:0xc2b3ab}),0,.36,-.725);
 const front=wall(0,1.37,.765,14.96,2.02,granite);
 front.material=new T.MeshStandardMaterial({map:granite,roughness:.64,bumpMap:granite,bumpScale:.006,metalness:.052});
 front.material.onBeforeCompile=s=>{
   s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
     float inset=smoothstep(.16,.36,diffuseColor.r-diffuseColor.g);
     vec2 micro=vec2(.00049,.0038);
     vec3 upper=texture2D(map,vMapUv+micro).rgb,lower=texture2D(map,vMapUv-micro).rgb;
     float carving=(upper.r-upper.g)-(lower.r-lower.g);
     outgoingLight+=vec3(.19,.173,.134)*carving;
     vec2 bevel=min(vMapUv,1.-vMapUv)*vec2(14.96,2.02);
     float edge=min(bevel.x,bevel.y);
     float speckle=sin(709.*vMapUv.x)*sin(158.*vMapUv.y+7.*sin(23.*vMapUv.x));
     outgoingLight*=.83+.17*smoothstep(0.,.19,vMapUv.y)+.011*speckle;
     outgoingLight+=vec3(.104,.093,.081)*(1.-smoothstep(.0,.021,edge))*(.4+.6*vMapUv.y);
     outgoingLight*=mix(vec3(1.),vec3(.812,.538,.514),inset);
     #include <opaque_fragment>
   `)
 };
 box(0,.18,0,15.32,.36,1.74,0x645855);
 box(0,.344,0,15.19,.032,1.71,0x413d3e);
 box(0,.304,0,15.34,.036,1.77,0x8a7f77);
 for(let k=-7;k<=7;k++)box(1.066*k,.383,.81,.012,.069,.02,0x413d3c);
 // Rounded stone curbs around the flowerbed. Back surface faces the campus.
 const rearStone=map(768,128,(c,w,h)=>{
   const g=c.createLinearGradient(0,0,0,h);
   g.addColorStop(0,'#cdbfb9');g.addColorStop(.88,'#bbaa9e');g.addColorStop(1,'#948478');
   c.fillStyle=g;c.fillRect(0,0,w,h);grains(c,w,h,51)
 });
 wall(0,1.37,-.767,14.96,2.02,rearStone).rotation.y=Math.PI;
 const cutStone=map(1536,170,(c,w,h)=>{
   const r=rng(1059);
   c.fillStyle='#bfae9e';c.fillRect(0,0,w,h);
   for(let j=0;j<55890;j++){
     const x=r()*w,y=r()*h;
     c.fillStyle=['#4e39264f','#fff9e889','#79625461','#fff1e353'][j%4];
     c.fillRect(x,y,.45+1.6*r(),.52+1.14*r())
   }
   const g=c.createLinearGradient(0,0,0,h);
   g.addColorStop(0,'#6048393b');g.addColorStop(.03,'#ffe4d637');g.addColorStop(.91,'#fff9f001');g.addColorStop(1,'#63483325');
   c.fillStyle=g;c.fillRect(0,0,w,h)
 });
 const cap=wall(0,2.419,0,14.96,1.45,cutStone);
 cap.rotation.x=-Math.PI/2;
 for(let side of [-1,1]){
   const tex=cutStone.clone();tex.offset.x=.084;tex.repeat.set(.13,1);
   const end=wall(side*7.519,1.37,0,1.45,2.02,tex,.13,1);
   end.rotation.y=side*Math.PI/2
 }
 const curb=new T.CylinderGeometry(1,1,1,56);
 stamp(curb,0,.13,.69,9.79,.22,4.0,0x766c65);
 stamp(curb,0,.082,.69,9.91,.106,4.1,0x978881);
 stamp(curb,0,.247,.69,9.57,.036,3.81,0x583627);
 stamp(curb,0,.264,.69,9.48,.031,3.76,0x4d7136);
 for(let k=0;k<56;k++){
   let t=Math.PI*k/28;
   box(Math.sin(t)*9.71,.24,.69+Math.cos(t)*3.95,.023,.011,.19,0x63554f,Math.atan2(Math.sin(t)*.41,Math.cos(t)))
 }
 for(let j=0;j<3;j++)for(let s of [-1,1]){
   box(s*7.72,.34,1.03+j*.69,.21,.21,.54,0x514c45);
   box(s*7.72,.445,1.03+j*.69,.17,.04,.48,0x92a1aa)
 }
 zone='广场与校内步道';
 const paving=map(512,512,(c,w,h)=>{
   c.fillStyle='#847f7a';c.fillRect(0,0,w,h);
   for(let y=0;y<h;y+=64)for(let x=0;x<w;x+=128){
    let k=Math.round(random()*16+153);
    c.fillStyle='rgb('+k+','+k+','+(k-1)+')';c.fillRect(x+1,y+1,126,62)
   }
   const scratches=rng(6409);
   for(let i=0;i<460;i++){
     let x=w*scratches(),y=h*scratches(),r=1+scratches()*23;
     c.fillStyle=i%2?'#1f363a07':'#ffffff05';c.beginPath();c.ellipse(x,y,r,.7+r*.56,scratches()*3,0,2*Math.PI);c.fill()
   }
   grains(c,w,h,23)
 });
 const apron=wall(0,.02,-34,112,100,paving,34,30);apron.rotation.x=-Math.PI/2;
 apron.material=new T.MeshStandardMaterial({map:paving,bumpMap:paving,bumpScale:.008,roughness:.72,metalness:.018});
 // Expansion cuts and metal grilles drain the apron on either side.
 for(let sign of [-1,1]){
   box(10.15*sign,.036,9.38,1.96,.015,.38,0x505b61);
   for(let i=0;i<30;i++)box(10.15*sign+(i-14.5)*.064,.047,9.38,.024,.008,.33,0x818680);
   for(let k=0;k<9;k++)box((9.25+k*.226)*sign,.037,8,.042,.013,1.49,0xb39a6c)
 }
 for(let x of [-15.7,-8.62,8.62,15.7]){
    box(x,.027,7.39,.139,.01,15.84,0x6d6866)
 }
 for(let i=0;i<7;i++)box(0,.028,4.31+i*.092,18,.012,.037,0x655f5c);
 for(let k=0;k<3;k++)box(0,.027,5.38+k*.71,17.2,.012,.087,0xaaa8a3);
 for(let side of [-1,1]){
   for(let x of [13.8,17.9]){
     box(x*side,.056,-.48,.59,.072,7.56,0x83878a);
     box(x*side,.58,-.32,.46,1.08,.59,0x323d47);
     box(x*side,1.16,-.32,.47,.13,.59,0xb1c3c7);
     pole(x*side,1.53,-.32,.056,.68,0x41494e);
     box(x*side,1.86,-.305,.248,.23,.416,0x606f7a);
     box(x*side,1.87,-.09,.19,.157,.02,0x243345);
     box(x*side,1.855,-.071,.123,.104,.018,0x2a455a)
   }
   // Vehicle arm with reflective tape; channels beside it remain open.
   box(15.88*side,.96,-.47,3.87,.122,.089,0xf3e7d3);
   for(let i=0;i<7;i++)box((14.31+.536*i)*side,.962,-.47,.258,.128,.095,0xb72d26);
   box(17.93*side,1.93,-4.96,.18,3.86,.19,0x67727a);
   box(17.93*side,3.87,-4.96,.82,.099,.24,0x364553);
   for(let k of [-1,1])box(17.93*side+k*.31,4,-4.96,.182,.194,.438,0xb5b8b2)
 }
 for(let x of [-9.95,9.95]){
    for(let z of [1,3,6])pole(x,.047,z,.112,.047,0x636668)
 }
 box(0,-5,-536,2320,10,1158,0x52693b);
 const grass=map(384,384,(c,w,h)=>{
   c.fillStyle='#57703f';c.fillRect(0,0,w,h);
   for(let k=0;k<2200;k++){
    c.fillStyle=k%2?'#8eaa490d':'#234a361a';c.fillRect(random()*w,random()*h,random()*29,random()*23)
   }
   grains(c,w,h,34)
 });
 wall(0,.007,-353,1600,735,grass,34,16).rotation.x=-Math.PI/2;
 for(let s of [-1,1]){
   for(let i=0;i<4;i++){
    box(166*s,.1,-74-i*73,304,.18,6.4,0x8c8d87);
    box(s*(42+57*i),.08,-183,5,.16,315,0xa6a298)
   }
   box(30*s,.13,-48,22,.26,62,0x547947);
   box(49*s,.08,-48,12,.2,62,0x526c37);
   box(21*s,.14,-108,1.4,.29,82,0x9da796)
 }
 box(0,.13,-114,19,.26,74,0x607648);
 wall(0,.263,-114,18.986,73.97,grass.clone(),1.32,5.3).rotation.x=-Math.PI/2;
 for(let j of [-1,1]){
   wall(30*j,.264,-48,21.97,61.97,grass.clone(),1.73,4.66).rotation.x=-Math.PI/2;
   wall(49*j,.184,-48,11.96,61.96,grass.clone(),.855,4.72).rotation.x=-Math.PI/2;
   box(j*19.044,.179,-48,.154,.337,62.03,0xd6cfc0);
   box(j*40.926,.172,-48,.154,.337,62.03,0xc4c0af);
   box(j*30,.172,-17.02,21.95,.337,.154,0xccc6bb)
 }
 for(let s of [-1,1]){
   box(s*8.08,.17,-40.57,.935,.32,33,0x607741);
   box(s*10.82,.137,-58.86,.24,.22,68.93,0xc2c0b2);
   box(s*8.88,.17,-97,.75,.33,39,0x738443);
   for(let k=0;k<15;k++){
     let z=-25-k*6.6;
     box(s*14.6,.22,z,.34,.39,.34,0x45505a);
     box(s*14.6,.455,z,.295,.09,.29,0xe7e1bb)
   }
 }
 box(0,.06,-184.9,76,.109,76.75,0x8f9191);
 for(let k=0;k<12;k++)box(0,.13+k*.059,-201.54-k*1.4,47-k*.51,.16+k*.11,1.42,k%2?0xb1adab:0xaeabab);
 for(let s of [-1,1])box(s*28,.41,-191,7,.74,42,0x52683a);
 for(let i=0;i<5;i++)box(0,.08+.08*i,-135-i*1.2,38-i, .2+.16*i,1.4,0xb9b6b0);
 box(0,.45,-143,34,.89,6,0xa3a5a4);
 zone='白色肋架与门厅';
 // Flared wave-shaped shells, with a lower reveal and nine rolled ribs.
 const glaze=map(512,256,(c,w,h)=>{
   let b=c.createLinearGradient(0,0,0,h);
   for(let [a,col] of [[0,'#354355'],[.31,'#658093'],[.55,'#486575'],[.64,'#243a44'],[1,'#1f292f']])b.addColorStop(a,col);
   c.fillStyle=b;c.fillRect(0,0,w,h);
   for(let i=0;i<10;i++){c.fillStyle='#daeaf3'+(10+Math.floor(random()*15));c.fillRect(i*52,0,19,h)}
 });
 const shell=new T.MeshStandardMaterial({color:0xe3e4e2,roughness:.435,metalness:.135});
 // Softer daylight against the shadowed underside. Distances in model metres.
 shell.onBeforeCompile=s=>{
   s.vertexShader='varying vec3 ribLocal;\n'+s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n ribLocal=position;');
   s.fragmentShader='varying vec3 ribLocal;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
       float foot=smoothstep(0.,.84,ribLocal.y);
       float side=abs(dot(normal,vec3(.83,.13,-.41)));
       float age=.12*(1.-smoothstep(0.,.56,ribLocal.y))*(.5+.5*cos(38.*ribLocal.x+ribLocal.z*7.33));
       outgoingLight*=1.-age;
       float fine=sin(ribLocal.x*153.7+ribLocal.z*62.6)*sin(ribLocal.y*134.9+ribLocal.x*32.);
       float joint=.017*fine*(1.-smoothstep(28.,85.,length(vViewPosition)));
       outgoingLight*=.99+joint;
       outgoingLight+=vec3(.014,.022,.03)*(1.-abs(dot(normal,normalize(vViewPosition))));
       outgoingLight*=mix(.62,1.,foot)*(.943+.072*side);
       outgoingLight+=vec3(.024,.029,.031)*side;
       #include <opaque_fragment>
   `)
 };
 // Local window reflections shift at grazing angles while the mullions,
 // recessed panes, inner sill and canopies keep independent geometry.
 function glazing(x,y,z,w,h,rot){
   const mesh=wall(x,y,z,w,h,glaze);mesh.rotation.y=rot;
   mesh.material=new T.MeshStandardMaterial({map:glaze,roughness:.18,metalness:.27});
   mesh.material.onBeforeCompile=s=>{
     s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
       vec3 ray=normalize(vViewPosition);
       vec3 ref=reflect(-ray,normal);
       float rim=pow(1.-max(0.,dot(normal,ray)),3.);
       vec3 env=mix(vec3(.045,.079,.095),vec3(.36,.55,.67),smoothstep(-.27,.42,ref.y));
       vec3 reflected=(vec4(ref,0.)*viewMatrix).xyz;
       float horizon=smoothstep(-.05,.07,reflected.y);
       float shadeBand=1.-smoothstep(.0,.126,1.-vMapUv.y);
       vec2 margin=min(vMapUv,1.-vMapUv);
       float rebate=smoothstep(0.,.025,min(margin.x,margin.y));
       env=mix(vec3(.115,.144,.136),mix(vec3(.51,.655,.75),vec3(.109,.267,.393),smoothstep(.02,.49,reflected.y)),horizon);
       float passing=.5+.5*cos(13.8*reflected.x+1.7*reflected.y);
       float canopy=(.29+.18*passing+.19*sin(58.*reflected.x))*(1.-smoothstep(-.09,.092,reflected.y));
       env=mix(env,vec3(.064,.105,.077),clamp(canopy,0.,.64));
       float shade=.83+.17*smoothstep(.07,.22,vMapUv.y);
       outgoingLight=mix(outgoingLight,env,.246+.437*rim)*(.781+.219*rebate-.263*shadeBand)*shade;
       // Glazing faces the street. The horizon stays fixed in world space
       // as the camera travels from the stone inscription to the ocean.
       float bay=floor(vMapUv.x*10.);
       float light=.5+.5*sin(15.817*bay);
       float obstruction=smoothstep(.012,.027,abs(reflected.y-.028*light));
       float caustic=pow(.5+.5*cos(77.*reflected.x+13.*reflected.y),4.);
       float shade18=1.-smoothstep(.27,.41,abs(vMapUv.y-.27));
       outgoingLight+=vec3(.077,.127,.156)*(1.-obstruction)*(.62+.38*caustic)*rebate;
       outgoingLight*=1.-.15*shade18*(.42+.52*light);
       float strip=abs(fract(vMapUv.x*10.)-.5);
       outgoingLight+=vec3(.24,.176,.119)*(.042+.053*sin(floor(vMapUv.x*10.)*31.))*(1.-smoothstep(.28,.39,strip))*(1.-smoothstep(.02,.047,abs(vMapUv.y-.702)));
       #include <opaque_fragment>
     `)
   };
   return mesh
 }
 function rib(sign,x,h,width,depth){
   const q=new T.Shape();
   q.moveTo(-depth,0);q.lineTo(-depth,h-1.82);q.quadraticCurveTo(-depth,h,-depth+1.82,h);
   q.lineTo(depth-1.83,h);q.quadraticCurveTo(depth,h,depth,h-1.83);
   q.lineTo(depth,0);q.lineTo(depth-.34,0);q.lineTo(depth-.34,h-1.84);
   q.quadraticCurveTo(depth-.34,h-.34,depth-1.84,h-.34);q.lineTo(1.84-depth,h-.34);
   q.quadraticCurveTo(.34-depth,h-.34,.34-depth,h-1.84);q.lineTo(.34-depth,0);q.closePath();
   const g=new T.ExtrudeGeometry(q,{depth:width,bevelThickness:.046,bevelSize:.045,bevelSegments:2,curveSegments:7});
   g.rotateY(-Math.PI/2);
   let geo=g.attributes.position;
   for(let i=0;i<geo.count;i++)geo.setX(i,geo.getX(i)+sign*geo.getY(i)*.245);
   g.computeVertexNormals();place(g,shell,sign*x+width/2,0,-4.1);
   const side=sign>0?.245:-.245;
   for(let i=1;i<=3;i++){
     let y=i*(h-1.86)*.25;
     box(sign*x+y*side,y,-4.1+depth+.047,width-.017,.013,.006,0xbfc5ca)
   }
 }
 for(let sign of [-1,1]){
   const x=sign*24.6;
   for(let k=0;k<8;k++){
     box(sign*19.41,2.06,-.38-1.04*k,.108,4.07,.057,steel)
   }
   box(sign*19.3,2.09,-4.08,.12,4.18,7.87,0x27303a);
   box(sign*19.17,.17,-4.07,.22,.37,7.96,0xb1b0aa);
   box(sign*19.2,3.69,-4.08,.19,.9,7.88,0x3f464b);
   box(sign*18.99,3.29,-4.1,.34,.12,8.24,0xb2b5b5);
   glazing(sign*19.164,1.79,-4.11,7.84,2.85,-sign*Math.PI/2);
   for(let k=0;k<9;k++){
      box(sign*19.13,1.82,-7.99+k*.98,.094,2.89,.054,0x8997a1);
      box(sign*19.143,1.82,-7.99+k*.98,.031,2.89,.089,0x293e49)
   }
   for(let k=1;k<8;k++)box(sign*18.976,.36,-8.47+k*.98,.218,.07,.952,0x5f7076);
   for(let z of [-4.945,-4.225])for(let h of [1.21,1.62])box(18.965*sign,h,z,.176,.031,.037,steel);
   box(sign*19.04,1,-4.1,.12,.061,7.89,steel);
   // Service door, recessed reader, threshold, ventilation and floodlights.
   for(let z of [-5.07,-4.11]){
     box(sign*18.973,1.54,z,.09,2.29,.061,0xb7bbb9);
     box(sign*18.897,1.41,z+(z< -5?.111:-.111),.045,.548,.041,0xc7ccd1)
   }
   box(sign*18.94,.214,-4.58,.652,.135,1.446,0x94979c);
   box(sign*18.964,2.689,-4.58,.097,.061,1.044,0xa3a7a7);
   for(let k=0;k<6;k++)box(sign*18.979,3.348+k*.048,-4.09,.137,.022,6.56,0x69777c);
   for(let k=-3;k<=3;k++){
     box(sign*18.879,3.143,-4.09+k,.29,.029,.232,0x415257);
     box(sign*18.866,3.122,-4.09+k,.17,.026,.157,0xcecbc5)
   }
   for(let k=0;k<3;k++){
     let x=sign*(10.22+k*1.45);
     box(x,.51,-.7,.22,1.03,1.44,0x84939c);
     box(x,1.045,-.7,.22,.105,1.42,0x293c4a);
     box(x,1.065,-.16,.128,.101,.19,0x88ccb6);
     box(x,.67,.034,.19,.16,.018,0x344650);
     box(x,.453,.044,.13,.024,.028,0x95bfa9);
     box(x,.154,-.7,.25,.169,1.446,0x31414c);
     for(let p of [-1,1]){
       box(x+p*.114,.833,-.692,.014,.047,1.325,0x526974);
       box(x+p*.115,.362,-.692,.017,.022,1.343,0x566971)
     }
     box(x,1.132,-.24,.163,.121,.205,0x233542);
     box(x,1.193,-.229,.122,.015,.137,0x88b1bf);
     box(x,.919,.035,.129,.045,.016,0xb2e0c6);
     pole(x,1.055,-1.303,.034,.202,0xc2c9c3);
     if(k<2){
       box(x+sign*.708,.604,-.634,1.213,.056,.062,0x728489);
       box(x+sign*.708,.609,-.596,1.11,.027,.021,0xd2c66d);
       for(let t of [.296,1.122])box(x+sign*t,.417,-.642,.04,.38,.038,0x849599)
     }
   }
   box(x,2.04,-4.1,10.25,4.02,7.88,0x293943);
   glazing(x,2.01,-.144,10.23,3.98,0);
   glazing(x,2.01,-8.055,10.23,3.98,Math.PI);
   glazing(29.738*sign,2.01,-4.1,7.84,3.98,sign*Math.PI/2);
   for(let j=0;j<=10;j++)box(x+(j-5)*1.012,2,-8.09,.086,4,.095,0xa2aaab);
   box(x,3.13,-8.126,10.51,.09,.12,0x93989b);
   for(let z of [-.04,-8.166]){
     box(x,.32,z,10.36,.58,.13,0xa2a2a0);
     box(x,1.1,z,10.31,.062,.09,0x84919a)
   }
   // Dark transom and sill visible on approach from the lecture hall.
   box(sign*19.05,3.49,-4.08,.12,.43,7.93,0x24343d);
   box(sign*18.99,.74,-4.08,.113,.088,7.94,0xe4e6e5);
   for(let k=0;k<8;k++)box(sign*19.061,1.985,-7.51+k*.97,.06,2.32,.021,0x4a5557);
   for(let i=0;i<9;i++)box(sign*(19.72+i*1.31),.135,-9.34,.23,.24,.51,0x43494a);
   for(let k=0;k<5;k++){
     box(sign*(21.27+k*1.89),.132,1.1,.26,.25,.47,0x73858a);
     box(sign*(21.27+k*1.89),.258,1.1,.22,.01,.4,0xe7d6ad)
   }
   for(let j=0;j<9;j++){
     let u=j/8,h=5.03+1.9*u*u*(3-2*u);
     rib(sign,19.3+j*1.31,h,.937,4.6+.42*u);
     // Fin-to-soffit returns. Thin eave lines describe the wave in oblique views.
     for(let face of [-1,1]){
       box(sign*(19.3+j*1.31+.245*(h-1.89)),h-1.89,-4.1+face*(4.644+.42*u),.95,.017,.016,0x868c8d);
       for(let y of [1.12,2.64])box(sign*(19.3+j*1.31+.245*y),y,-4.1+face*(4.646+.42*u),.925,.018,.015,0x92999b)
     }
     
     for(let face of [-1,1]){
        const z=-4.1+face*(4.6+.42*u);
        box(sign*(19.3+j*1.31),.111,z-face*.177,.971,.189,.429,0xa9aba7);
        for(let y of [1.05,2.23])for(let i of [-1,1]){
          box(sign*(19.3+j*1.31+.245*y)+i*.368,y,z+face*.051,.029,.029,.015,0xacafac)
        }
     }
     box(sign*(20+j*1.31),h*.49,-.71,1.45,h*.89,.21,0x334653)
   }
   const roof=new T.BoxGeometry(1,.36,7.34,42,1,1),v=roof.attributes.position;
   for(let i=0;i<v.count;i++){
    const u=v.getX(i)+.5,h=5.03+1.9*u*u*(3-2*u);
    v.setXYZ(i,sign*(19.3+u*10.48+.245*h),v.getY(i)+h-.36,v.getZ(i))
   }
   roof.computeVertexNormals();place(roof,new T.MeshLambertMaterial({color:0xbcc6cb,side:T.DoubleSide}),0,0,-4.1);
   for(let k=0;k<6;k++)box(sign*19.42,.35+k*.56,-4.12,.12,.08,8,steel);
   box(x,2.94,-.095,10.5,.063,.096,steel);
   // Folded metal returns around the door lights and roof on the land side.
   for(let tier=0;tier<4;tier++)box(x,3.488+tier*.115,-8.131,10.24,.053,.11,0x788894);
   for(let side of [-1,1]){
     const doorX=x+side*.96;
     box(doorX,1.56,-8.17,.049,2.72,.045,0x758089);
     box(doorX*.18+x*.82,1.32,-8.24,.042,.547,.053,0xbcc5c3);
     box(doorX,2.8,-8.191,1.91,.061,.127,0xa9aaa2);
     for(let z of [-8.39,.14]){
       box(x+side*1.44,.075,z,2.15,.15,.71,0x8a8982);
       for(let slit=0;slit<13;slit++)box(x+side*1.44+(slit-6)*.151,.153,z,.031,.009,.661,0x606765)
     }
   }
   for(let k=-2;k<=2;k++){
      box(x+k*1.6,4.008,-8.17,.754,.097,.235,0x2b353e);
      box(x+k*1.6,3.956,-8.21,.669,.014,.147,0xeae2d9)
   }
   box(x,.26,-.08,10.4,.38,.12,steel);
   for(let k=0;k<11;k++)box(x+(k-5)*1.013,2.02,-.075,.053,3.98,.084,steel);
 }
 // A 2.88 m × 1.92 m central flag and two 2.4 m × 1.6 m campus flags.
 // Cloth is integrated across its width. Keep longitudinal arc length and the
 // hoist edge fixed, with shared gusts but different responses along the poles.
 zone='三杆旗台';
 const flags=[],n=36,m=16;
 const school=map(1536,1024,(c,w,h)=>OUCFlags.draw(c,w,h,true));
 let china;
 china=map(1024,683,(c,w,h)=>OUCFlags.draw(c,w,h,false,()=>{china.needsUpdate=true}));
 const weave=map(768,512,(c,w,h)=>{
   c.fillStyle='#848484';c.fillRect(0,0,w,h);
   for(let y=0;y<h;y+=2){
     c.fillStyle=y%4?'#a1a1a1':'#939393';c.fillRect(0,y,w,1)
   }
   for(let x=0;x<w;x+=2){c.fillStyle='#2b292828';c.fillRect(x,0,1,h)}
   c.strokeStyle='#333333';c.lineWidth=2;c.strokeRect(3,3,w-6,h-6);
   c.strokeStyle='#d3d3d3';c.setLineDash([3,1]);c.lineWidth=1;c.strokeRect(6,6,w-12,h-12)
 });
 const platform=-62;
 for(let i=0;i<5;i++)
   box(0,.08+i*.127,platform,21.9-i*.56,.151,6.8-i*.56,i===4?0xbdafa0:0x9f9c97);
 for(let j=-1;j<=1;j++){
   const x=j*7.48,h=j?14.54:15.55,fw=j?2.4:2.88,fh=fw/1.5;
   pole(x,h/2,platform,.06,h,steel);pole(x,.98,platform,.13,.91,0x9ca9ac);
   pole(x,.77,platform,.24,.34,0x7e888a);
   stamp(new T.SphereGeometry(1,12,9),x,h+.008,platform,.097,.107,.097,0xc6c8c5);
   // Reeve the return line over a sheave under the finial. A second
   // strand carries the weight, with the national flag on the centre pole.
   pole(x-.099,(h+.94)/2,platform,.008,h-1.35,0xe4e6da);
   pole(x+.089,(h+1.8-fh)/2,platform,.006,h-2.36-fh,0xcfd2ca);
   stamp(new T.TorusGeometry(.078,.013,7,20),x,h-.185,platform+.054,1,1,1,0xc1c8c8);
   for(let q of [-1,1])box(x+.08*q,h-.214,platform+.038,.024,.133,.086,0x6c757e);
   for(let y of [h-.28,h-.28-fh])pole(x+.077,y,platform,.041,.094,0xd3bc81);
   pole(x+.07,h-.28-fh/2,platform,.034,fh,0xf8f7ed);
   pole(x-.074,1.989,platform,.034,.244,0x7d8691);
   for(let y of [1.845,2.149])box(x-.083,y,platform,.141,.029,.051,steel);
   for(let z of [-.34,.34])for(let u of [-.33,.33]){
      pole(x+u,.672,platform+z,.037,.11,0x596368);
      pole(x+u,.737,platform+z,.026,.034,0xb2b2a6)
   }
   box(x,.659,platform,.89,.073,.89,0x858989);
   pole(x,.726,platform,.27,.084,0xb5b6b4);
   for(const y of [h-.29,h-.27-fh]){
     box(x+.052,y,platform,.118,.038,.053,steel);
     stamp(new T.TorusGeometry(.032,.008,6,12),x+.049,y,platform+.032,1,1,1,0xc9c6bc)
   }
   // Cleats hold the return line under tension.
   for(let side of [-1,1]){
     box(x-.088,1.981+side*.087,platform,.021,.128,.024,0xc9cbc9,0,side*.39)
   }
   let mesh=place(new T.PlaneGeometry(fw,fh,n,m),
     new T.MeshStandardMaterial({map:j?school:china,roughness:.86,bumpMap:weave,bumpScale:.0039,side:T.DoubleSide,emissiveMap:j?school:china,emissive:0xffffff,emissiveIntensity:.164}),
     x+.092,h-.28,platform);
   mesh.material.onBeforeCompile=s=>{
     s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
       float rim=1.-abs(dot(normal,normalize(vViewPosition)));
       vec2 hem=min(vMapUv,1.-vMapUv);
       float fold=1.-smoothstep(.002,.012,min(hem.x,hem.y));
       // Diffuse transmission through folded cloth, including the denser doubled hem.
       float transmitted=.0; float glancing=0.;
       #if NUM_DIR_LIGHTS > 0
         vec3 key=directionalLights[0].direction;
         transmitted=max(0.,-dot(normal,key));
         glancing=pow(max(0.,dot(-key,normalize(vViewPosition))),3.);
       #endif
       float seam=1.-smoothstep(.0006,.0019,abs(min(hem.x,hem.y)-.0095));
       vec3 through=diffuseColor.rgb*vec3(1.,.979,.94)*(.093+.245*transmitted+.142*rim*rim);
       float hemShadow=1.-smoothstep(.0,.061,vMapUv.x);
       float silk=.247*pow(rim,2.75)+.19*transmitted*glancing;
       // The upper fly is one ply, but both turned hems and the hoist
       // have two layers. Rear-lit cloth picks up a subdued warm glow.
       float ply=1.-.68*fold-.29*hemShadow;
       float spillLight=transmitted*(.29+.71*glancing)*max(.0,ply);
       through+=diffuseColor.rgb*vec3(.264,.228,.197)*spillLight;
       float threads=.5+.5*sin(vMapUv.x*1884.96)*sin(vMapUv.y*1256.63);
       float density=1.-smoothstep(.13,.83,630.*length(fwidth(vMapUv)));
       outgoingLight=outgoingLight*(1.-.136*fold-.28*hemShadow)+through*(1.-.54*fold)+seam*.048*diffuseColor.rgb;
       outgoingLight+=diffuseColor.rgb*(silk+.024*threads*density)*(1.-.49*fold);
       // Fade stitching below a pixel and shade folds by the variation
       // in the woven normal. The emblem stays locked to the cloth UVs.
       float curvature=clamp(length(fwidth(normal))/max(.01,13.*length(fwidth(vMapUv))),0.,1.);
       float stitch=1.-smoothstep(.13,.21,length(fwidth(vMapUv))*33.);
       float trim=1.-smoothstep(.001,.004,abs(hem.y-.016));
       outgoingLight*=1.-.073*curvature-.12*trim*stitch;
       outgoingLight+=diffuseColor.rgb*(.063*stitch*seam+.082*glancing*transmitted)*(1.-curvature);
       // Satin highlights follow the actual bent warp running outward
       // from the hoist. Avoid sparkling when a fold becomes subpixel.
       vec3 viewDir=normalize(vViewPosition);
       vec3 warp=dFdx(vViewPosition)*dFdy(vMapUv.y)-dFdy(vViewPosition)*dFdx(vMapUv.y);
       warp/=max(.0000001,length(warp));
       // Fold ridges with the warp in the light cast a soft penumbra
       // across the adjacent panel, without changing the flag artwork.
       vec3 warpSlope=normalize(warp+vec3(.00001));
       float shadow18=clamp(dot(warpSlope,normal)*2.,-.33,.33);
       float furrow18=1.-smoothstep(.0,.69,abs(dot(viewDir,normal)));
       outgoingLight*=1.-(.15*furrow18+.12*abs(shadow18))*(1.-.48*transmitted)*(1.-.41*fold);
       float nap=pow(max(0.,1.-abs(dot(warp,viewDir))),5.);
       outgoingLight+=vec3(.033,.029,.023)*(transmitted*rim*rim+.43*nap*rim)*(1.-fold);
       outgoingLight*=1.-.069*curvature*(1.-abs(dot(warp,viewDir)))*(.43+.57*rim);
       #include <opaque_fragment>
     `)
   };
   mesh.name=['校旗 · 左杆','国旗','校旗 · 右杆'][j+1];
   mesh.frustumCulled=false;flags.push(OUCFlags.cloth(mesh.geometry,{width:fw,height:fh,side:j}))
 }
 function breeze(t){for(let update of flags)update(t)}
 breeze(0);
 zone='校园建筑';
 // Recessed glazing, closely spaced metal fins, roof parapets and wings.
 function hall(x,z,w,d,floors,library=false){
   const h=floors*3.86;
   box(x,h/2,z,w,h,d,library?0x384650:0xc6c6bf);
   const occupancy=rng(31076+751*Math.abs(x)+floors*117);
   const face=map(512,512,(c,W,H)=>{
     for(let i=0;i<4;i++)for(let j=0;j<8;j++){
       let a=i*128,b=j*64,grad=c.createLinearGradient(a,b,a,b+64);
       grad.addColorStop(0,'#243440');grad.addColorStop(.88,'#638090');
       c.fillStyle=grad;c.fillRect(a,b,128,64);c.fillStyle='#fffbe1'+(random()>.7?'29':'05');c.fillRect(a,b,126,57);
       const glare=c.createLinearGradient(a,b,a+83,b+54);
       glare.addColorStop(0,'#d6e8f418');glare.addColorStop(.51,'#e8f4f529');glare.addColorStop(.53,'#455f713b');glare.addColorStop(1,'#18253752');
       c.fillStyle=glare;c.fillRect(a,b,128,64);
       c.fillStyle='#0f202d83';c.fillRect(a,b+(library?5:22),128,7);c.fillRect(a,b+59,128,5);
       c.fillStyle='#cededea8';c.fillRect(a,b+62,128,1);
       c.fillStyle=library?'#202b33':floors===5?'#bdbbbe':'#d5d2cd';c.fillRect(a,b,128,library?5:21);
       for(let k=0;k<4;k++)c.fillRect(a+32*k,b,library?4:2,64);
       if(!library){
         c.fillStyle='#90928d'; c.fillRect(a,b+17,128,5)
       }
       for(let k=0;k<4;k++){
         let r=random();
         // Deep reveals bound each sash. Adjacent rooms have different
         // interior luminance and blind settings, sharing one facade atlas.
         const L=a+32*k+3,T=b+(library?6:23),H=library?53:36;
         const level=occupancy();
         c.fillStyle=level<.31?'#061420aa':level>.78?'#b2cddf58':'#1431402c';
         c.fillRect(L,T,29,H);
         if(level<.37){
           c.fillStyle='#bfd3c876';c.fillRect(L+4,T+6,10,1.8);
           c.fillStyle='#131c23a9';c.fillRect(L+7,T+H-8,16,8)
         }
         if(level>.72){
           const h=H*(.08+.69*occupancy());
           c.fillStyle='#e0d8b490';c.fillRect(L,T,28,h);
           c.fillStyle='#4b473bba';c.fillRect(L,T+h,28,1.35)
         }
         c.fillStyle='#070f1c70';c.fillRect(L,T,3,H);c.fillRect(L,T,28,4);
         c.fillStyle='#c9e2e772';c.fillRect(L+25,T+2,1.5,H-2);
         if(r>.48){
           c.fillStyle=r>.91?'#534c44ae':'#d2cfbd5e';
           c.fillRect(a+4+k*32,b+(library?5:22),28,(library?44:33)*r)
         }
       }
     }
   });
   wall(x,h/2,z+d/2+.08,w-.16,h-.43,face,Math.round(w/26),floors/8);
   box(x,h,z,w+.64,.44,d+.71,library?0x4e5963:ice);
   box(x,1.17,z+d/2+.105,w-.18,.165,.13,0x717e83);
   box(x,h-.29,z+d/2+.375,w-.21,.14,.563,0x596568);
   for(let i=-1;i<=1;i++){
      box(x+w*.23*i,h+1.55,z-2,.095,3.06,.095,0x73777a);
      for(let k=0;k<3;k++)box(x+w*.23*i,h+2.55+k*.24,z-2,.63,.042,.042,0xb2bab8)
   }
   box(x,h+.84,z-2,w*.46,1.7,d*.52,0xa7b3b7);
   for(let k=0;k<8;k++)box(x+(k-3.5)*2.71,h+1.94,z-3,1.94,.73,3.47,0x829298);
   for(let k of [-1,1]){
     let wing=wall(x+k*(w/2+.085),h/2,z,d-.12,h-.43,face,Math.round(w/26),floors/8);
     wing.rotation.y=k*Math.PI/2;
     for(let i=0;i<5;i++)box(x+k*(w/2+.28),h/2,z+(i-2)*d/5,1.21,h+.2,d/9,0xabb2b0)
   }
   for(let k=0;k<=w;k+=library?1.12:7.5)box(x-w/2+k,h/2,z+d/2+.38,library?.3:.94,h,.9,library?0x62717b:0xe2dfd6);
   if(!library){
     // Recesses on the wing facing the flag terrace. Balconies and sun
     // shades break the regular grid without modifying the window atlas.
     const z0=z+d/2;
     for(let row=1;row<floors;row++){
        box(x,3.86*row,z0+.224,w-.12,.164,.457,0x929ba0);
        box(x,3.86*row+.076,z0+.462,w-.11,.08,.072,0xe2dfd7);
        // Projecting slab undersides and intermittent louvred service
        // panels add parallax on the turn from the flag terrace.
        const ledger=3.86*row;
        box(x,ledger-.142,z0+.208,w-.11,.093,.343,0x485864);
        for(const dir of [-1,1]){
            const xx=x+dir*(w*.5-3.22);
            box(xx,ledger+1.327,z0+.148,1.598,1.81,.124,0x30434d);
            for(let l=0;l<6;l++)box(xx,ledger+.58+l*.27,z0+.216,1.66,.104,.184,0x99a5a8)
        }
        for(let side of [-1,1])box(x+side*(w/2+.147),3.86*row,z,.316,.147,d,0x959e9f)
     }
     if(w<79){
       box(x,2.02,z0+.541,12,4.025,1.06,0x243843);
       box(x,4.102,z0+1.829,16.18,.301,3.93,0xbcbfc1);
       box(x,4.315,z0+3.7,16.24,.121,.13,0x8c9398);
       for(let i of [-1,1])box(x+i*7.15,2.01,z0+3.1,.421,4.02,.41,0xb7b9b6);
       for(let c=-5;c<=5;c++){
         box(x+c*1.051,1.92,z0+1.128,.068,3.74,.128,0xa0a9ad);
         box(x+c*1.051+.52,2.71,z0+1.128,1.048,.081,.14,0xa0a9ad)
       }
     }
   }
   if(library){
    for(let k=-2;k<=2;k++)box(k*13.99,h/2,z+d/2+.55,1.21,h+.3,1.65,0x657578);
    for(let floor=1;floor<=5;floor++)box(0,3.86*floor,z+d/2+.64,72.9,.16,.77,0x627583);
    for(let column=-20;column<=20;column++){
      const a=column*1.71;
      for(let h of [10.94,17.16])box(a,h,z+d/2+1.23,.156,6.04,.91,0x364857);
    }
    box(0,h-.41,z+d/2+1.25,75.15,.267,1.92,0x334957);
    box(0,4,z+d/2+1,31,8,3,0x1d303b);
    for(let i=-8;i<=8;i++)box(i*1.81,4,z+d/2+2.6,.23,8,.28,0x617988);box(0,8,z+d/2+3,34,.65,8,steel)}
 }
 hall(0,-246,74,53,6,true);
 for(let s of [-1,1]){
   if(s>0)hall(s*90,-117,65,34,5); // 综合体南楼另建，预留南侧地块
   hall(s*115,-204,80,42,7);hall(s*184,-96,70,31,5);
   hall(s*63,-280,103,55,8);hall(s*216,-250,85,42,9);
   // Bring the two carriageways down to the height of the forecourt.
   // The taper is built into the geometry, including the export to Blender.
   box(s*15,.07,-92.75,8,.14,153.5,0x777b7b);
   const ramp=new T.PlaneGeometry(8,6.35,1,1);
   ramp.rotateX(-Math.PI/2);
   const rp=ramp.attributes.position;
   for(let i=0;i<rp.count;i++)rp.setY(i,.0815-rp.getZ(i)*.117/6.35);
   ramp.computeVertexNormals();
   const entrance=place(ramp,new T.MeshStandardMaterial({color:0x797c7c,roughness:.87,side:T.DoubleSide}),s*15,0,-12.825);
   for(let edge of [-1,1]){
      const at=s*(15+edge*3.865);
      box(at,.143,-41.9,.104,.005,51.8,0xd7d3c8);
      for(let n=0;n<11;n++){
         const z=-15.69+.578*n,dy=.142-(z+16)*.117/6.35;
         box(at,dy,z,.104,.006,.582,0xe4ddcf)
      }
   }
   for(let k=0;k<10;k++)box(15*s,.144,-18.62-5.2*k,.085,.006,2.26,0xe3d6aa);
   for(let k=0;k<7;k++)box(s*(12.045+.975*k),.145,-19.61,.42,.007,2.31,0xd6d6cc);
   for(let k=0;k<6;k++){
      const z=-24.52-k*7.28;
      box(18.681*s,.147,z,.357,.012,.814,0x404349);
      for(let v=0;v<8;v++)box(18.681*s,.156,z-.35+v*.1,.32,.009,.021,0x90908a)
   }
   // Lead each lane across the pedestrian apron toward the barriers.
   for(let p of [-1,1]){
      const x=(15.83+1.895*p)*s;
      box(x,.025,-7,.065,.008,5.23,0xc7c8c1);
      box(x,.024,6.92,.065,.007,9.78,0xc7c8c1)
   }
   box(15.82*s,.029,-5.91,3.78,.013,.205,0xd3d1c7);
   box(15.82*s,.029,3.27,3.78,.013,.205,0xd3d1c7);
   for(let i=0;i<14;i++){
      box(s*8.006,.194,-22.3-3.41*i,4.02,.032,.069,0x526638);
      box(s*10.434,.121,-22.3-3.41*i,.73,.19,3.382,0xbbb8a9)
   }
   box(s*8,.09,-92,4,.18,141,0x668348);
   for(let k=0;k<12;k++){
     let x=s*(39+k*16);
     box(x,.31,-1,15.96,.58,.42,0xb1ad9f);
     box(x,1.05,-1.14,15.94,.88,.11,0x36434b);
     for(let y of [.66,1.53])box(x,y,-.984,15.92,.076,.16,0x606d72);
     for(let m=0;m<24;m++)box(x+(m-11.5)*.656,1.09,-.969,.083,.87,.1,0x8b999e);
     for(let m=0;m<4;m++){
       box(x+(m-1.5)*4,.95,-1,.26,1.86,.51,0xadaea5);
       box(x+(m-1.5)*4,1.914,-1,.29,.086,.58,0x767d81)
     }
   }
 }
 zone='海军路与护岸';
 // Coastal avenue with concrete kerbs, narrow median and a stone revetment.
 box(0,.01,25,1450,.15,19,0x4e575e);
 const asphalt=map(512,512,(c,w,h)=>{
    const r=rng(1137);
    c.fillStyle='#565c60';c.fillRect(0,0,w,h);
    for(let i=0;i<4;i++){
      const y=84+104*i,g=c.createLinearGradient(0,y-32,0,y+32);
      g.addColorStop(0,'#121f2900');g.addColorStop(.43,'#17222d32');g.addColorStop(1,'#121f2900');
      c.fillStyle=g;c.fillRect(0,y-32,w,64)
    }
    for(let k=0;k<2100;k++){
      c.fillStyle=k%2?'#e3edee12':'#141d2413';
      c.fillRect(w*r(),h*r(),1+16*r(),r()*2.1)
    }
    grains(c,w,h,24)
 });
 const avenue=wall(0,.09,25,1440,19,asphalt,130,2);
 avenue.rotation.x=-Math.PI/2;
 // Fade tyre marks across distinct stretches, independent of the tiling
 // aggregate texture under them. Long road joints use real lane centres.
 avenue.material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
       #include <color_fragment>
       vec2 street=(vMapUv/vec2(130.,2.)-.5)*vec2(1440.,19.);
       float across=abs(street.y);
       // Drain water pools against the kerb. Vary breaks over tens of
       // metres so the two edges do not repeat the aggregate texture.
       float side18=sign(street.y);
       float drain18=sin(.517*street.x+1.72*side18)+.36*sin(2.1*street.x-1.823*across);
       float kerb18=smoothstep(8.87,9.48,across-.096*drain18);
       float grime18=smoothstep(.14,.81,.54+drain18*.33);
       diffuseColor.rgb*=1.-kerb18*(.31+.24*grime18);
       diffuseColor.rgb+=vec3(.011,.015,.017)*kerb18*(1.-grime18);
       float runoff=smoothstep(7.73,9.41,across);
       float path=abs(mod(across-.75,4.375)-2.1875);
       float rubber=exp(-7.85*pow(abs(path-.786),2.));
       float fading=.41+.29*sin(street.x*.12+.56*street.y)+.22*cos(.278*street.x+.21*street.y);
       float seam=1.-smoothstep(.006,.041+fwidth(street.y),abs(path-1.968));
       float roadWear=.5+.5*cos(.224*street.x+.418*street.y);
       diffuseColor.rgb*=1.-.25*runoff-.283*rubber*fading-.105*seam-.051*roadWear;
       diffuseColor.rgb+=.0085*vec3(1.,.77,.56)*runoff*roadWear;
       `)
 };
 const streetSeed=rng(1741);
 // Break up the long straight kerb line with joint covers and stone seams.
 for(let i=-33;i<=33;i++){
    const ax=2.633*i;
    for(const edge of [15.45,34.55]){
      const sign=edge<25?1:-1;
      // Coping blocks have recessed joints and bevels catching the sky.
      const shade=Math.abs(Math.sin(9.544*ax+edge));
      box(ax+1.31,.266,edge,2.59,.011,.142,shade<.52?0xadaba6:shade<.71?0xb8b6af:0xc5c2bd);
      box(ax+1.31,.241,edge+sign*.072,2.59,.022,.015,0xd5d0c4);
      if(i%4===0){
        const z=edge+sign*.268;
        box(ax,.101,z,.794,.013,.361,0x292f31);
        for(let j=-5;j<=5;j++)box(ax+j*.067,.112,z,.027,.012,.332,0x656864);
      }
    }
    for(const zz of [15.45,34.55]){
       box(ax,.261,zz,.031,.006,.141,0x616668);
       if(streetSeed()<.17)box(ax-.219,.266,zz,.282,.006,.122,0xafa79c)
    }
 }
 for(let side of [-1,1])for(let a=0;a<6;a++){
    const ax=side*(6.92+12.28*a+streetSeed()*3.5),z=a%2?16.83:33.27;
    stamp(cyl,ax,.101,z,.405,.011,.405,0x252d32);
    stamp(cyl,ax,.109,z,.354,.009,.354,0x484e51);
    for(let d of [-1,1])box(ax+.184*d,.118,z,.056,.009,.164,0x2d3233)
 }
 box(0,.1,25,58,.2,1.5,0x63793d);
 for(let s of [-1,1]){
   box(s*377.5,.102,25,685,.2,1.5,0x63793d);
   for(let x=0;x<32;x++){
      let X=s*(12+18*x);
      stamp(cyl,X,.117,16.64,.32,.038,.32,0x383839);
      for(let i=-4;i<=4;i++)box(X+i*.045,.14,16.64,.022,.009,.426,0x222326);
      box(X,.109,34.19,.575,.037,.42,0x31393e)
   }
 }
 for(let k=-52;k<=52;k++){
   if(Math.abs(k*3-32)<3.3||Math.abs(k*3+32)<3.3)continue;
   hedge(k*3,.21,25,2.18,.32,.8,k%2?0x405c31:0x4f712d,random()*.25);
   pole(k*3,1.02,42.58,.054,1.91,steel)
 }
 for(let z of [24.24,25.76,15.45,34.55]){
   box(0,.15,z,58,.22,.14,0xbbb9b6);
   for(let s of [-1,1])box(s*377.5,.15,z,685,.22,.14,0xbbb9b6)
 }
 for(let y of [1.16,1.57,1.92])box(0,y,42.58,348,.052,.064,steel);
 for(let s of [-1,1])for(let i=0;i<18;i++)box(s*32,.107,16.98+i*.93,5,.018,.38,0xb5b8b3);
 for(let j of [-1,1])for(let x=-201;x<235;x+=39){
    let m=x+(j===1?15:0),z=25+j*6.46;
    if(Math.abs(Math.abs(m)-32)<4.8)continue;
    box(m,.109,z,4,.023,.17,ice);
    for(let a of [-1,1])box(m-j*1.4,.109,z+.24*a,1.26,.023,.166,ice,-j*a*.37)
 }
 box(0,.05,38.9,1450,.2,8.64,0x948f89);
 wall(0,.155,38.9,690,8.32,paving.clone(),172,2).rotation.x=-Math.PI/2;
 for(let s of [-1,1])for(let z of [14.68,35.67]){
   box(s*153,.16,z,306,.04,.32,0xd0b880)
 }
 box(0,-3.67,43.35,1450,8.15,1.6,0x827f78);
 for(let z of [16.2,33.8])box(0,.109,z,1460,.025,.116,ice);
 for(let k=-70;k<=70;k++)for(let z of [20.4,29.6])box(k*8,.113,z,3.76,.026,.102,ice);
 for(let i=-9;i<=9;i++){
   if(!i)continue;
   for(let z of [15.2,35.2]){
     const sign=z<25?1:-1;
     pole(29*i,4.28,z,.084,8.56,steel);box(29*i,8.55,z+sign,.24,.105,2.18,steel);
     box(29*i,8.51,z+sign*1.85,.434,.17,.95,0x6c787a);box(29*i,8.41,z+sign*1.85,.37,.066,.8,0xfffad4)
   }
 }
 // Expansion joints, a narrow coping and the tide line on the revetment.
 const shore=map(1024,256,(c,w,h)=>{
   const gradient=c.createLinearGradient(0,0,0,h);
   for(let [a,col] of [[0,'#656063'],[.085,'#999287'],[.35,'#8a8580'],[.61,'#837969'],[.76,'#515047'],[.9,'#334536'],[1,'#2d3634']])gradient.addColorStop(a,col);
   c.fillStyle=gradient;c.fillRect(0,0,w,h);
   const r=rng(305);
   for(let k=0;k<110;k++){
     c.fillStyle='#2f393a0e';c.fillRect(r()*w,0,1+r()*9,r()*h);
   }
   for(let i=0;i<6;i++){
     c.fillStyle='#342f2e8e';c.fillRect(i*w/6,0,2,h);
     c.fillStyle='#faf6e72c';c.fillRect(i*w/6+2.5,0,2,h);
   }
   grains(c,w,h,36)
 });
 wall(0,-2.32,44.164,850,5.31,shore,39,1);
 box(0,.32,43.55,730,.19,1.56,0xc4b9ac);
 const rock=new T.DodecahedronGeometry(1),stone=rock.attributes.position;
 for(let i=0;i<stone.count;i++){
   let x=stone.getX(i),y=stone.getY(i),z=stone.getZ(i);
   const r=1+.19*Math.cos(7*x-4*y+2.1*z)+.13*Math.sin(4*y-8*z+3*x);
   stone.setXYZ(i,r*x,.84*r*y,r*z)
 }
 rock.computeVertexNormals();
 const graniteTone=[0x5e5e5b,0x766d66,0x817c76,0x686258,0x494b4d,0x565657,0x61696e];
 for(let i=0;i<1750;i++){
   const size=.38+random()*1.46,z=43.4+random()*8.12;
   let x=(random()-.5)*660,y=-1.37-(z-43)*.397;
   let tint=new T.Color(graniteTone[Math.floor(random()*graniteTone.length)]);
   tint.multiplyScalar(Math.max(.29,1-(Math.abs(y)-1.25)*.28));
   stamp(rock,x,y,z,1.43*size,size*.76,size,tint,random()*3,random()*2)
 }
 const drift=rng(7225);
 for(let i=0;i<1060;i++){
   const z=44+drift()*7.3,x=(drift()-.5)*294,r=.22+drift()*.83;
   const tint=new T.Color(graniteTone[Math.floor(drift()*graniteTone.length)]).multiplyScalar(z>48.4?.48:.96);
   stamp(rock,x,-1.1-(z-43)*.355,z,1.37*r,.78*r,r,tint,drift()*6.28,drift()*2.31)
 }
 zone='林带与绿化';
 // Crossed branch cards use a locally seeded, layered leaf texture. Alpha
 // testing keeps foliage in the opaque pass and casts fine sun shadows.
 const crown=new T.PlaneGeometry(1,1),shade=new T.PlaneGeometry(1,1);
 shade.rotateX(-Math.PI/2);
 const canopy=map(384,384,(c,w,h)=>{
   const r=rng(1938);
   for(let i=0;i<140;i++){
     let a=r()*Math.PI*2,b=(.314+.046*Math.cos(5*a+.58)+.04*Math.sin(9*a))*Math.sqrt(r()),x=w*(.5+b*Math.cos(a)),y=h*(.5+b*Math.sin(a));
     let m=.58*(1-y/h)+r()*.22+.168+.08*x/w;
     for(let j=0;j<156;j++){
       let t=r()*6.28,d=Math.sqrt(r())*.105*w,u=x+d*Math.cos(t),v=y+d*Math.sin(t);
       let q=Math.round(256*(m+.29*r()-.16+.25*(y-v)/38));
       c.fillStyle='rgb('+q+','+q+','+q+')';c.beginPath();c.ellipse(u,v,1.44+r()*4,.89+r()*2.19,t,0,Math.PI*2);c.fill()
     }
   }
 });
 canopy.anisotropy=2;
 const pine=new T.PlaneGeometry(1,1);
 const needles=map(256,384,(c,w,h)=>{
   const rnd=rng(8455);
   for(let k=0;k<124;k++){
    const v=(124-k)/126;
    const b=(.023+.98*Math.pow(v,.79))*(.59+.41*rnd())*(k%2?1:-1);
    for(let i=0;i<173;i++){
     let t=rnd(),x=w*(.5+.44*b*t)+rnd()*11-5,y=h*(.021+.815*v+.136*t*v)+rnd()*9;
     const q=Math.round(100+rnd()*48+(1-v)*60+t*32);
     c.fillStyle='rgb('+q+','+q+','+q+')';c.fillRect(x,y,1.6+rnd()*5,2+rnd()*4)
    }
   }
 });
 // Match the tonal pattern across intersecting branch planes regardless
 // of face orientation. The silhouette still casts into the sun map.
 const sprout=rng(2425);
 for(let j=0;j<6;j++){
   for(let i=0;i<120;i++){
     let z=1.01+.352*j,h=.403-.018*j+.07*sprout();
     const x=(i-59.5)*.13+.082*sprout();
     let color=[0x4c7d31,0x729431,0x76a046,0x587529][i%4];
     if(j>=3&&j<=4){color=[0xea354d,0xab1a44,0xe32235,0xcb2042][i%4];h+=.11}
     stamp(crown,x,h,z,.394,.321,1,color,sprout()*1.2-.6);
   }
 }
 // Clusters of petals catch highlights above the mass of the planting.
 const petal=new T.IcosahedronGeometry(1,0),garden=rng(6604);
 for(let j=0;j<5;j++){
   const count=240-j*12;
   for(let i=0;i<count;i++){
     const t=2*Math.PI*(i+sprout()*.37)/count;
     const x=(9.29-j*.246)*Math.sin(t),z=.69+(3.61-j*.234)*Math.cos(t);
     const palette=j===4||j===0?[0x66893d,0x506f32,0x557647]:[0xb31821,0xd32532,0xae2331];
     stamp(crown,x,.373+j*.031+sprout()*.066,z,.53,.42,1,palette[i%3],t+sprout()-.5);
     if(j>0&&j<4)for(let k=0;k<3;k++){
       const u=garden()*.144-.072,v=garden()*.122-.061,h=.559+.031*j+.069*garden();
       stamp(petal,x+u,h,z+v,.069,.044,.079,[0xd82530,0xb92221,0xe54b44,0xb91329][Math.floor(garden()*4)],2*garden(),garden()*.65)
     }
   }
 }
 for(let i=-206;i<=206;i++)for(let z of [24.63,25.4])if(Math.abs(Math.abs(i*.714)-32)>3.54)stamp(crown,i*.714,.52,z,1.61,.85,1,i%2?0x4d7735:0x426c38,sprout()-.5);
 for(let j of [-1,1]){
   for(let k=0;k<13;k++){
    // Alternating short and long gaps break the repeated silhouette.
    if(k===1||k===6||k===9||(j<0&&k===3))continue;
    let x=j*(14.66+k*12+1.7*Math.sin(k*2.3+j));
    const stain=[0x785945,0x8b6443,0x8c6c51,0x99795c][(k+2+j)%4];
    for(let board=0;board<4;board++){
       box(x,.598,39.79+board*.144,2.05,.071,.134,stain);
       box(x,.829+.121*board,40.25,2.05,.108,.068,stain)
    }
    stamp(shade,x,.161,40,3.91,1,1.86,0xffffff);
    for(let d of [-.79,.79])box(x+d,.796,40.306,.067,.922,.069,0x414744);
    for(let d of [-.79,.79])box(x+d,.37,40,.11,.49,.49,0x414744);
    if(k%3===1){box(x-2,.64,40,.54,.92,.42,0x495f68);box(x-2,1.13,40,.6,.04,.45,0x909892)}
   }
   for(let k=0;k<6;k++){
     const x=j*(22.3+4.3*k);
     pole(x,.48,7.93,.124,.97,0x57626a);pole(x,.945,7.93,.128,.082,ice)
   }
 }
 
 // Parked bicycles give the stone gate a human scale. Keep the
 // entrance, tactile strips and flag axis clear.
 const rimGeo=new T.TorusGeometry(1,.061,6,36);
 zone='广场与校内步道';
 function cycle(x,z,frame,sign){
   const rod=(x1,y1,x2,y2,r=.038,c=frame)=>
     box(x+sign*(x1+x2)/2,.03+(y1+y2)/2,z,Math.hypot(x2-x1,y2-y1),r,r,c,0,Math.atan2(y2-y1,sign*(x2-x1)));
   for(const h of [-.515,.515]){
      stamp(rimGeo,x+sign*h,.355,z,.307,.307,.31,0x22303a);
      stamp(rimGeo,x+sign*h,.355,z,.285,.285,.089,0x839096);
      for(let n=0;n<8;n++){
        let a=Math.PI*n/8;
        box(x+sign*h,.355,z,.567,.005,.005,0x7b8586,0,a)
      }
      stamp(shade,x+sign*h,.041,z,.62,1,.21,0xffffff)
   }
   rod(-.515,.325,-.064,.292);rod(-.515,.325,-.178,.727);rod(-.064,.292,-.195,.843);
   rod(-.179,.726,.337,.728);rod(-.064,.292,.335,.701);rod(.515,.325,.335,.739);
   rod(.335,.731,.293,.926,.027,steel);
   box(x+sign*.293,.965,z,.05,.038,.453,0x28303a);
   box(x-sign*.187,.895,z,.239,.067,.151,0x2e3537);
   box(x+sign*.559,.794,z,.272,.198,.321,0x3b4a52);
   box(x+sign*.559,.894,z,.283,.017,.334,0x839189);
   rod(-.064,.292,-.138,.067,.017,0x323b41);
   box(x-sign*.065,.322,z,.119,.119,.113,0x3e4849);
   stamp(shade,x,.042,z,2.38,1,.84,0xffffff)
 }
 cycle(-17.13,5.64,0x2a7587,-1);cycle(-17.32,6.18,0xc3a045,-1);
 cycle(-19.23,6.13,0x7e918c,-1);cycle(18.26,5.73,0x657886,1);
 zone='林带与绿化';
 const soft=map(96,96,(c,w,h)=>{
    let g=c.createRadialGradient(48,48,0,48,48,47);
    g.addColorStop(0,'#0a1819c8');g.addColorStop(.4,'#1019166b');g.addColorStop(1,'#10191600');
    c.fillStyle=g;c.fillRect(0,0,w,h)
 });
 for(let side of [-1,1])for(let i=0;i<285;i++){
   const x=(garden()-.5)*15.5,z=side*(.88+garden()*.99);
   if((x/8.8)**2+((z-.69)/3.24)**2>1)continue;
   const w=.25+garden()*.32;
   for(let k=0;k<2;k++)stamp(crown,x,.37+garden()*.063,z,w,.289,1,i%3?0x4f7429:0x638344,1.57*k+garden()*.87)
 }
 // Diffuse foot shadows remain visible outside the high-resolution sun map.
 for(let sign of [-1,1]){
   stamp(shade,24.6*sign,.036,-4.14,19.5,1,15.2,0xffffff);
   stamp(shade,24.6*sign,.035,-4.11,16.6,1,13.8,0xffffff);
   for(let i=0;i<3;i++)stamp(shade,sign*(10.22+i*1.45),.037,-.71,1.14,1,2.56,0xffffff);
 }
 stamp(shade,0,.04,.71,30,1,12.9,0xffffff);
 stamp(shade,0,.041,.71,26,1,11.3,0xffffff);
 for(let sign of [-1,1])for(let x of [13.8,17.9]){
    stamp(shade,x*sign,.101,-.3,1.93,1,1.93,0xffffff)
 }
 stamp(shade,0,.036,-62,28.6,1,10.2,0xffffff);
 // Irregular secondary growth at the edges of the planting beds.
 const verge=rng(124307);
 for(let sign of [-1,1])for(let i=0;i<38;i++){
    const u=verge(),x=sign*(20.38+9.1*u),z=.4+1.29*verge(),height=.46+.51*verge();
    const col=[0x577139,0x496139,0x527844,0x889452][Math.floor(verge()*4)];
    stamp(shade,x,.108,z,.93,1,1.2,0xffffff);
    for(let j=0;j<3;j++)stamp(crown,x,.141+height*.39,z,1.55*height,height,1,col,.08+i*.41+j*1.047);
 }
 const botany=rng(304);
 function tree(x,z,k){
   // Shorter ornamentals frame the planting-bed entrance on both sides.
   if(Math.abs(x)<11&&z>-33)k*=.605;
   if(Math.abs(x)<11&&z<=-33&&z>-40)k*=.87;
   pole(x,k*.247,z,k*.016,k*.494,0x564739);
   const floor=Math.abs(x)>18&&Math.abs(x)<56&&z<-17&&z>-80?.282:.192;
   stamp(shade,x,floor,z,k*1.42,1,k*1.46,0xffffff);
   if(Math.abs(x)>55||z< -74)stamp(shade,x-.36*k,floor,z-.35*k,k*1.44,1,k*1.84,0xffffff,.78);
   for(let j of [-1,1])stamp(cyl,x+j*.058*k,.402*k,z,.009*k,.287*k,.011*k,0x564739,0,-j*.49)

   // A broken canopy shadow comes from the crown rather than a single disc.
   // A second contact lobe stays at the trunk when the wind moves the leaves.
   if(Math.abs(x)<90&&z>-73){
      const q=.195*Math.sin(x*2.33+z);
      stamp(shade,x-.18*k,floor+.0008,z-k*(.31+q),k*.99,1,k*1.28,0xffffff,.48+q);
      stamp(shade,x-.32*k,floor+.0016,z-k*.19,k*.84,1,k*.76,0xffffff,.9-q)
   }
   const near=Math.abs(x)<108&&z>-104,count=near?3:2;
   const conifer=(Math.abs(x)===10?Math.abs(z+30)%14===0:random()<.24);
   const angle=random()*.66+.19;

   const vivid=[0x688239,0x829059,0x427455,0x57723a,0x687d41,0x466945];
   const bright=vivid[Math.floor(random()*6)],aspect=.78+.403*botany();
   const forks=rng(Math.round(x*7003+z*631+43));
   if(near&&!conifer){
     for(let i=0;i<7;i++){
       const q=6.283*forks(),r=.112+forks()*.273,dy=.616+.352*forks();
       const tone=new T.Color(bright).multiplyScalar(.533+.66*forks());
       stamp(crown,x+k*r*Math.sin(q),k*dy,z+k*r*Math.cos(q),k*(.158+.238*forks()),k*(.093+.178*forks()),1,tone,q,.71-forks())
     }
   }
   if(near&&!conifer){
      const bark=rng(Math.round(7231+x*13-z*43));
      for(let j=0;j<5;j++){
        let q=Math.PI*.4*j+.52,dx=Math.sin(q)*k,dz=Math.cos(q)*k,run=.16+bark()*.081;
        stamp(cyl,x+run*dx*.53,.521*k,z+run*dz*.53,.0048*k,.341*k,.0054*k,0x48382e,q-Math.PI*.5,-.643);
      }
   }
   // Nearby trees have off-centre secondary boughs and overlapping clumps.
   // Distant crowns share the same alpha atlas at lower instance counts.
   if(near&&conifer){
     for(let i=0;i<5;i++){
       const y=.422+.141*i,w=.767-.104*i;
       for(let j=0;j<3;j++){
         stamp(pine,x+k*.032*Math.cos(i),k*y,z+k*.026*Math.sin(i),k*w*aspect,k*(.628-.041*i),1,[0x304d39,0x355842,0x3e684c,0x47714e,0x587c50][i],j*1.047+i*.35+angle)
       }
     }
   }else if(near){
     for(let i=0;i<6;i++){
       const theta=angle+1.256*i+.33*botany(),dist=i<5?.144+.106*botany():.021;
       const dx=k*dist*Math.cos(theta),dz=k*dist*Math.sin(theta);
       const ht=k*(i<5?.687+.166*botany():.957+.082*botany());
       const radius=k*(.38+.221*botany());
       if(i<5)stamp(cyl,x+dx*.54,(.373*k+ht)*.5,z+dz*.54,k*.0068,(ht-.372*k)*1.109,k*.007,0x473932,-theta,-.522);
       const tone=new T.Color(bright).multiplyScalar((i<5?.79:1.145)*(.92+.29*botany()));
       for(let j=0;j<2;j++)stamp(crown,x+dx,ht,z+dz,radius*aspect,radius,1,tone,theta+1.571*j,.06*(i-2.5))
     }
   }else for(let j=0;j<count;j++){
     stamp(conifer?pine:crown,x,k*(conifer?.73:.79),z,k*(conifer?.79:.9)*aspect,k*(conifer?1.27:.92),1,conifer?0x436747:bright,j*Math.PI/count+angle)
   }

 }
 for(let s of [-1,1]){
   for(let n=0;n<16;n++)tree(10*s+.206*Math.sin(1.78*n+s),-30-n*7+.341*Math.cos(n*2.24+s),4.5+random()*2.1);
   for(let n=0;n<15;n++)tree(s*20.58,-23-7.42*n,3.35+random()*1.41);
   for(let n=0;n<21;n++){
     const x=s*(24.2+sprout()*.5),z=-21.2-2.51*n;
     for(let k=0;k<3;k++)stamp(crown,x,.797,z,3.87,1.525,1,k===1?0x597133:0x496436,k*1.047+sprout()*.29);
   }
   for(let n=0;n<35;n++)tree((39+n*9+1.11*Math.cos(n*1.48+s))*s,10.07+1.62*Math.sin(n*1.74+.38*s),4.1+random()*4);
   // A permeable border and coast path connect the outer wing with the
   // road edge. Outside the central axis the apron tapers into plantings.
   box(191*s,.045,4.87,309,.083,1.98,0xaaaa9e);
   for(let d of [-1,1])box(s*191,.087,4.87+d*1.011,309,.143,.11,0xc6c4b9);
   const plant=rng(351+s);
   for(let j=0;j<52;j++){
      const x=(42+5.4*j)*s,z=2.21+plant()*.61;
      for(let k=0;k<3;k++){
        const c=plant(),h=.45+.482*c;
        stamp(crown,x,h*.55,z,5.4,h,1,k?0x57713c:0x435532,(k-1)*.35)
      }
      if(j%3===0){
       const y=1.32+plant()*.7;
       pole(x,y*.5,6.7,.036,y,0x515b62);
       box(x,y,6.7,.172,.195,.181,0xd8d2bf)
      }
   }
   for(let k=0;k<22;k++){
      const x=s*(36.4+4.18*k);
      hedge(x,.41,-12.64+1.31*Math.sin(k*.91),1.41+plant(),.62+.22*plant(),1.27,k%2?0x537334:0x3f612f,plant());
   }
   for(let n=0;n<190;n++){
     let x=27+random()*284,z=-19-random()*68;
     if(Math.abs(x-42)<3||Math.abs(z+74)<3||(x<39&&z>-35))continue;
     tree(x*s,z,4.3+random()*5.55)
   }
   for(let n=0;n<240;n++){
      const x=46+random()*280,z=-151-random()*196;
      const inHall=[[115,-204,80,42],[63,-280,103,55],[216,-250,85,42]].some(([X,Z,W,D])=>Math.abs(x-X)<W/2+1&&Math.abs(z-Z)<D/2+1);
      if(!inHall)tree(x*s,z,5+random()*10)
   }
 }
 zone='远山';
 // Three ridges behind the western fringe.
 for(let j=0;j<3;j++){
   const g=new T.PlaneGeometry(3200,550,817,24),p=g.attributes.position;
   for(let i=0;i<p.count;i++){
     const x=p.getX(i),z=p.getY(i),u=z/275;
     let y=(1-u*u)*(53+16*j+16*Math.sin(x*.019+u*2+j)+27*Math.cos(x*.0094-j)+11*Math.sin(x*.058+7*u)+3.9*Math.sin(x*.17+5*u)+1.43*Math.sin(x*.38)+random()*1.7);
     y+=(1.-u*u)*(3.23*Math.sin(.126*x+u*7.4+.93*Math.sin(.215*x+j))*Math.cos(11.76*u+x*.0273)+1.68*Math.sin(x*.267+u*19.7+j));
     p.setXYZ(i,x,y-5,z)
   }
   // Low-frequency green canopy follows the relief. Far ridges fade into haze.
   const canopyMap=map(512,128,(c,w,h)=>{
     const r=rng(503+j);
     c.fillStyle=['#355039','#40554c','#506278'][j];c.fillRect(0,0,w,h);
     for(let k=0;k<2900;k++){
       c.fillStyle=k%2?'#0e292515':'#89966014';
       c.fillRect(r()*w,r()*h,1+r()*6,r()*6)
     }
     grains(c,w,h,36);
   });
   canopyMap.repeat.set(4.1,3);
   g.computeVertexNormals();
   const ridge=new T.MeshLambertMaterial({map:canopyMap,side:T.DoubleSide,fog:false});
   ridge.onBeforeCompile=s=>{
     const varying='varying vec3 relief15;\n';
     s.vertexShader=varying+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nrelief15=position;');
     s.fragmentShader=varying+s.fragmentShader.replace('#include <opaque_fragment>',`
        float valley=1.-smoothstep(6.,68.,relief15.y);
        float canopy=.54*sin(.072*relief15.x+.046*relief15.z)+.46*cos(.043*relief15.x-.073*relief15.z);
        float aerial=.224+.482*smoothstep(480.,1890.,length(vViewPosition))+.169*valley;
        outgoingLight=mix(outgoingLight*(.871+.166*canopy),vec3(.264,.398,.49),aerial);
        #include <opaque_fragment>
     `)
   };
   place(g,ridge,-140,0,-603-j*283).castShadow=false
 }
 // Crown cards share a neutral texture. A gentle diffuse falloff and high
 // lights along the silhouette avoid a flat cut-out at low sun angles.
 const mat=new T.MeshLambertMaterial(),trees=new T.MeshBasicMaterial({map:canopy,side:T.DoubleSide,alphaTest:.44}),
   pines=new T.MeshBasicMaterial({map:needles,side:T.DoubleSide,alphaTest:.42}),
   ao=new T.MeshBasicMaterial({map:soft,transparent:true,depthWrite:false,opacity:.64});
 for(let [g,list] of batches){
  // Far objects fall outside the near sun map. Separate them so they do not
  // write to the shadow buffer on each frame at sea.
  const batchesByShadow=[[],[]];
  for(let row of list){
    let t=row[0].elements;
    let cast=g!==shade && Math.abs(t[12])<72 && t[14]>-85;
    batchesByShadow[+cast].push(row)
  }
  for(let [j,sub] of batchesByShadow.entries()){
    if(!sub.length)continue;
    const o=new T.InstancedMesh(g,g===crown?trees:g===pine?pines:g===shade?ao:mat,sub.length);
    root.add(o);o.castShadow=!!j;o.receiveShadow=g!==shade;
    o.name=sub[0][2];o.userData.zones=sub.map(row=>row[2]);
    sub.forEach(([m,col],i)=>{o.setMatrixAt(i,m);o.setColorAt(i,col)})
  }
 }
 const windTime={value:0},gustIntensity={value:1};
 for(let m of [trees,pines]){
    m.onBeforeCompile=s=>{
      s.uniforms.coastTime=windTime;s.uniforms.coastStrength=gustIntensity;
      s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
        float fill=.71+.446*vMapUv.y+.113*vMapUv.x;
        float bevel=1.-smoothstep(.11,.5,abs(vMapUv.x-.61));
        fill*=.963+.08*bevel;
        outgoingLight+=vec3(.017,.028,.006)*smoothstep(.77,.96,vMapUv.y)*bevel;
        float dapples=sin(vMapUv.y*23.+1.7*cos(vMapUv.x*31.))*cos(vMapUv.x*13.);
        fill+=.074*dapples+.082*(vMapUv.y-.5);
        outgoingLight+=vec3(.008,.009,.003)*smoothstep(.59,.91,vMapUv.x)*smoothstep(.44,.8,vMapUv.y);
        outgoingLight*=vec3(fill,fill,fill+.027);
        #include <opaque_fragment>
      `);
      s.vertexShader='uniform float coastTime,coastStrength;\n'+s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n float phase=dot(instanceMatrix[3].xz,vec2(.113,.207)); float v2=uv.y*uv.y; transformed.x += coastStrength*.036*v2*(sin(1.31*coastTime+.41+phase)+.47*sin(coastTime*2.67 + dot(instanceMatrix[3].xz,vec2(.69,.44)) + uv.y));transformed.y += coastStrength*.014*v2*sin(2.62*coastTime+.7*phase+uv.x*3.14);');
    }
 }
 const haze=new T.FogExp2(0xc8dce9,.000943);
 root.visible=false;
 return {root,haze,animate(t,sky){
   trees.color.set([0xffc299,0xffffff,0xf4a57a][sky]).multiplyScalar(sky===1?1.29:1.04);
   pines.color.copy(trees.color);
   haze.color.set([0xf1d5b8,0xc4d7e5,0xd1adad][sky]);
   breeze(t);root.userData.hallWind?.(t,sky);windTime.value=t;
   const air=OUCFlags.wind(t-.28);
   gustIntensity.value=.33+.72*Math.hypot(...air)/3.58;
 }}
}

addEventListener('DOMContentLoaded',()=>{
 const enter=$('campusOpen');
 if(!ocean){$('coastViews').hidden=true;return}
 function visit(i){
   if(!ocean)return;
   if(film>=0)endFilm();
   if(!document.body.classList.contains('onCampus'))view(3);
   ocean.coast(i);rev++
 }
 enter.onclick=()=>visit(0);$('coastShip').onclick=()=>visit(1);
 $('coastExit').onclick=()=>view(3);
 if(location.hash==='#campus'){visit(0);if(!document.body.classList.contains('focus'))$('focus').click()}
},{once:true});
