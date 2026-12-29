/* Deck equipment in local vessel space. The forward axis is +X. */
// Shared by the browser and 建模/hardware.cjs. Preserve curves where they
// are large enough to read; do not spend dome geometry on every indicator.
function vesselBallSegments(w,h,d){
 const r=Math.max(w,h,d);
 return r>=2?[40,24]:r>=.65?[24,14]:[12,8];
}
function vesselRodSegments(r){return r>=1.65?28:r>=.55?16:r>=.2?10:7}
function enrichVessel({T,ship,auvs,group,mesh,mat,box,ball,rod,white,dark,orange,yellow}){
 // Keep the legacy shell available if the generated asset is omitted. The
 // Blender reference assembly imports only reusable fittings from this function.
 const detailed=ship.userData.hardwareOnly || typeof DFH3Mesh!=="undefined";
 const grey=0x7795a0,blue=0x284862,black=0x142531,steel=0x466072;
 // A distinct satin finish for window frames and bright metal, separate
 // from the painted hull. Small pieces stay in the existing paint batches.
 const alloy=0x9cabb5;
 Object.assign(mat(alloy),{metalness:.41,roughness:.29});
 Object.assign(mat(steel),{metalness:.35,roughness:.39});
 Object.assign(mat(0xe6edf3),{metalness:.072,roughness:.46});
 const B=(...args)=>box(ship,...args), R=(...args)=>rod(ship,...args);
 const ring=(p,x,y,z,r,t,color)=>mesh(p,new T.TorusGeometry(r,t,r>2?9:6,r>2?48:24),mat(color),x,y,z);
 function marking(parent,label,x,y,z,w,h,angle=0,ink='#ffffff'){
   const el=document.createElement('canvas');el.width=512;el.height=128;
   let c=el.getContext('2d');c.fillStyle=ink;c.textAlign='center';c.textBaseline='middle';c.font='bold 104px "Times New Roman","KaiTi","Kaiti SC",serif';c.fillText(label,256,66,506);
   let tex=new T.CanvasTexture(el);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
   let o=mesh(parent,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}),x,y,z);o.rotation.y=angle
 }
 const aluminum=0xc5d3dc, trim=0x30495a, graphite=0x263641;
 // Hull stations along the centerline. Local length 206, beam 36.
 const red=0xd62c1d,steelBlue=0x4a6172,roof=0x548b84,deck=0x737f84,glass=0x0c2a3d;
 const width=x=>x< -88?18-2.7*((x+88)/15)**2:x<44?18:18*(1-Math.pow(Math.min(1,(x-44)/59),1.86));
 const ht=x=>x< -47?9.5:x< -43?9.5+2.75*(x+47):20.5+4*Math.pow(Math.max(0,(x-45)/58),2);
 function strip(fn,color,steps=180){
  let p=[],ix=[];for(let j=0;j<=steps;j++){let x=-103+206*j/steps;let [a,b]=fn(x);p.push(...a,...b);let k=j*2;if(j)ix.push(k-2,k-1,k,k,k-1,k+1)}
  let g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();mat(color).side=T.DoubleSide;mesh(ship,g,mat(color))
 }
 function rail(a,b,y,Z,s,step=4){
  let prev;
  const pieces=Math.ceil((b-a)/step);
  for(let i=0;i<=pieces;i++){
    let x=a+(b-a)*i/pieces,z=s*Z(x),v=y(x);
    R([x,v,z],[x,v+2,z],.104,white);
    B(x,v+.114,z,.35,.24,.33,alloy);
    if(prev){
      for(let h of [.77,1.35,2]){
        R([prev[0],prev[1]+h,prev[2]],[x,v+h,z],h===2?.104:.059,h===2?white:alloy);
      }
      if(i%5===1)R([prev[0],prev[1]+1.25,prev[2]],[x-(x-prev[0])*.68,v,z-(z-prev[2])*.68],.091,white);
    }
    prev=[x,v,z];
  }
 }
 if(!detailed){
   strip(x=>[[x,ht(x),-width(x)],[x,ht(x),width(x)]],deck);
   B(-102.7,4.35,0,.55,10.4,30.6,0xe6edf3);
 }
 for(let s of [-1,1]){
  let pt=(x,q)=>[x-Math.max(0,(x-48)/55)*(1-q)*10.6,ht(x)*q,s*width(x)*(1-.045*(1-q)**2-.139*Math.max(0,x-48)/55*Math.sin(Math.PI*q))];
 if(!detailed){
    for(let i=0;i<15;i++)strip(x=>[pt(x,i/15),pt(x,(i+1)/15)],0xe6edf3,154);
    strip(x=>[pt(x,0),[x-Math.max(0,(x-48)/55)*11.05,-2,s*width(x)*.94]],0x263545);
    strip(x=>[[x-Math.max(0,(x-48)/55)*11.05,-2,s*width(x)*.94],[x*.87,-10,s*width(x)*.65]],0xa33621);
 }
  rail(-102,-47,ht,width,s);rail(37,101,ht,width,s,3.2);
  for(let x=-94;x< -47;x+=6)B(x,7.7,width(x)*s,.96,.66,.22,black);
  for(let x=-46;x<58;x+=4){
    let a=pt(x,8/ht(x));
    // Recessed ports use proper metal flanges instead of black dots.
    ring(ship,a[0],8,a[2]+s*.078,.543,.098,alloy).rotation.y=s*Math.max(0,x-44)*.018;
    R(a,[a[0],8,a[2]+s*.13],.479,glass);
    R([a[0]-.59,8.54,a[2]],[a[0]+.59,8.54,a[2]],.086,white);
  }
  for(let [x,len] of [[-38,6],[-17,26],[15,21],[40,12]]){
    if(!detailed){
    B(x,15.9,17.88*s,len,4.4,.18,steelBlue);
    for(let k of [-1,1])ball(ship,x+k*len/2,15.9,s*17.85,1.96,2.2,.18,steelBlue);
    B(x,16.4,18.01*s,len,2.8,.1,black);
    }
    for(let j=-len/2;j<=len/2;j+=4)B(x+j,16,18.12*s,.33,4.3,.3,grey);
    for(let y of [15.1,15.8,16.5])R([x-len/2,y,s*18.22],[x+len/2,y,s*18.22],.07,grey)
  }
  for(let x of [60,70,90]){
    let a=pt(x,1-3/ht(x));
    const tangent=pt(x+.5,1-3/ht(x+.5));
    let angle=-Math.atan2(tangent[2]-a[2],tangent[0]-a[0]);
    if(!detailed){let frame=ring(ship,a[0],a[1],a[2]+s*.06,1,.153,alloy);
    frame.scale.set(1.39,.89,1);frame.rotation.y=angle;}
    let throat=ball(ship,...a,1.57,.747,.27,black);
    throat.rotation.y=angle;
  }
  for(let x of [52,55])B(x,8,s*width(x)*.98,.84,2,.24,steel);
  // Position lettering tangentially along the curved bow using cylindrical strips.
  function title(str,y,w,h,ink){
   let el=document.createElement('canvas');el.width=2048;el.height=320;let c=el.getContext('2d');c.scale?.(2,2);c.fillStyle=ink;c.font=/[a-z]/i.test(str)?'bold 135px "Times New Roman"':'bold 135px "KaiTi","Kaiti SC",serif';c.textAlign='center';c.textBaseline='middle';c.fillText(str,512,80,1010);
   let tx=new T.CanvasTexture(el);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=8;
   let g=new T.PlaneGeometry(w,h,48,5),v=g.attributes.position;
   for(let j=0;j<v.count;j++){let X=77.1+s*v.getX(j),Y=y+v.getY(j),a=pt(X,Y/ht(X));v.setXYZ(j,a[0],Y,a[2]+s*.092)}
   mesh(ship,g,new T.MeshBasicMaterial({map:tx,transparent:true,depthWrite:false,side:T.DoubleSide}))
  }
  title('东方红 3',13.7,21.8,5.44,'#971718');title('DONG FANG HONG 3',10.1,18.9,1.82,'#17263f');
  // Long decks and bridge wings.
 if(!detailed){
    for(let y of [23.6,29.4,35.1]){
     let end=y<25?50:y<32?45:39;
     for(let x=-21;x<end-4;x+=5.46){
      let z=(y<25?16.45:y<32?15.35:14.35)*s;
      B(x,y,z,1.87,2.24,.29,alloy);
      B(x,y,z+s*.14,1.68,2.03,.11,graphite);
      B(x,y,z+s*.19,1.44,1.83,.087,glass);
      B(x,y-1.04,z+s*.23,1.86,.125,.42,white);
      B(x,y+1.09,z+s*.23,2.05,.167,.61,white);
      B(x,y+.99,z+s*.45,1.95,.077,.11,steel);
      if(x<0)B(x,y+.38,z+s*.274,1.47,.097,.081,alloy)
     }
    }
 }
  rail(-26,41,()=>32.2,()=>15.5,s);
  rail(-30,48,()=>26.5,()=>16.5,s);
  rail(4,42,()=>42.3,()=>15.42,s,3);
  
  if(!detailed)for(let j=0;j<6;j++)B(-21+j*4,39.7,12.9*s,1.65,1.65,.6,glass);
  for(let j=0;j<6;j++)B(-38+j*.83,27.2,14*s,.88,6,.28,steel);
  ball(ship,-36,34,13*s,8.1,2.85,3.2,orange);
  B(-36,34.85,16*s,7.4,1,.38,glass);
  for(let x of [-42,-30]){R([x,28,11*s],[x,38,15*s],.43,white);R([x,38,15*s],[x,34,15*s],.1,black)}
  for(let x of [-44,48,-95]){let rr=ring(ship,x,ht(x)+1.2,width(x)*s,1,.25,orange);rr.rotation.y=0}
 }
 if(!detailed){
   B(9,23.5,0,84,6,32.7,white);B(8,29.35,0,75,5.85,30.5,white);B(7,35,0,68,5.6,28.5,white);
   B(-11,39.8,0,29,4.8,25.4,white);
   for(let [x,y,w,b] of [[9,26.4,85,33.3],[8,32.2,76,31.3],[7,37.8,70,29.9]])B(x,y,0,w,.54,b,white);
   
   for(let k=0;k<3;k++)for(let z=-12;z<=12;z+=4)B([51,45.6,41.2][k],23.6+k*5.75,z,.36,1.55,1.46,glass);
 }
 
 if(!detailed){B(-18,45.1,0,12,8,17,white);B(-18,49.1,0,12.7,1.7,17.4,dark);
 for(let x=-22;x<=-14;x+=2)for(let z of [-6,6])rod(ship,[x,49,z],[x,51,z],.73,black)}
 for(let z of [-10,10]){rod(ship,[26,42,z],[26,47,z],1.15,white);ball(ship,26,48,z,2.36,2.36,2.36,white)}
 // Antenna mast, radar platforms and large satellite dome.
 for(let z of [-4,4])for(let x of [-3,5])R([x,42,z],[1+x*.55,57,z*.57],.38,white);
 for(let y of [48,53,57]){B(1,y,0,9,.46,11,white);for(let z of [-5,5])rail(-3,5,()=>y,()=>5,Math.sign(z),2)}
 // Narrow joins around the two moulded halves of the radome.
 ball(ship,2,61.4,0,4.8,4.8,4.8,white);
 ring(ship,2,61.4,0,4.8,.052,aluminum).rotation.x=Math.PI/2;
 for(let y of [58.1,58.25]) ring(ship,2,y,0,Math.sqrt(23.04-(61.4-y)**2),.079,alloy).rotation.x=Math.PI/2;
 for(const s of [-1,1]){
    // Mast walkway diagonals and wire guard. Front access remains clear.
    for(const y of [48,53]){
      R([-3,y,4.99*s],[4.79,y+4.96,4.57*s],.136,white);
      R([-3.05,y+4.93,4.61*s],[4.79,y,5*s],.136,white);
      B(-2.81,y+.13,4.91*s,.86,.14,.58,alloy)
    }
    // Paired weatherproof capsule cradles with two shell bands.
    for(let x of [-42,-36]){
     const z=15.78*s;
     const c=ball(ship,x,28.64,z,2.1,1.14,1.09,white);
     for(let d of [-1,1]){
       let shackle=ring(ship,x+d*.84,28.64,z,1.02,.096,steel);
       shackle.rotation.y=Math.PI/2;
       B(x+d*.84,27.42,z,.35,1.49,.69,steel);
     }
     B(x,28.64,z+1.088*s,1.64,.39,.078,orange)
    }
 }
 R([-6,43,0],[-6,71,0],.42,grey);
 for(let y of [58,64,68]){B(-6,y,0,.6,.56,14,white);for(let z of [-6,6])R([-6,y,z],[-6,y+2,z],.16,steel)}
 for(let x of [17,34,41])for(let z of [-9,9])R([x,42,z],[x,49,z],.15,white);
 // Foredeck working circle, observation post and safety rails.
 if(!detailed)rod(ship,[69,20.73,0],[69,22.21,0],7.11,yellow);if(!detailed)rod(ship,[69,21.53,0],[69,22.11,0],7.95,deck);
 for(let z of [-4,4])R([82,23,z],[95,35,z*.6],.5,white);
 R([94,24,0],[95,36,0],1.6,white);B(95,36,0,7,.55,7,white);
 R([95,36,0],[95,46,0],.23,grey);B(95,40,0,4,.4,.6,white);
 for(let s of [-1,1]){rail(92,98,()=>36,()=>3.5,s,2);if(!detailed){R([56,21,s*14],[56,24,s*14],1.4,red);R([56,24,14*s],[64,27,s*14],.65,red)}}
 // Foremast meteorological platform. Twin sample inlets and anemometers
 // are schematic, just as the cable equipment on the aft deck is.
 for(let s of [-1,1]){
   R([95,42.1,0],[95,42.1,3.6*s],.134,aluminum);
   R([95,40.5,0],[95,42.1,3.1*s],.094,white);
   R([95,42.1,3.54*s],[95,43.3,3.54*s],.124,graphite);
   B(95,43.31,3.54*s,.65,.36,.68,white);
   for(let j=0;j<3;j++){
      let a=2*Math.PI*j/3;
      let cup=[95+Math.sin(a)*.69,43.57,3.54*s+Math.cos(a)*.69];
      R([95,43.57,3.54*s],cup,.053,steel);
      ball(ship,...cup,.173,.16,.173,graphite)
   }
   R([92.6,36,2.27*s],[92.6,39.17,2.27*s],.16,white);
   R([92.6,39.17,2.27*s],[93.23,39.17,2.27*s],.17,steel);
   R([98.35,36.18,2.6*s],[98.35,37.91,2.6*s],.17,aluminum);
   ball(ship,98.35,38.1,2.6*s,.32,.39,.32,0xffcc76);
   // Add permanent brow trim, a gutter and external work lights.
 if(!detailed){
     for(let y of [38.59,41.8]){
       R([4,y,s*(y<40?15.69:16.3)],[41.35+(y>40?1:0),y,s*(y<40?15.69:16.3)],.12,steelBlue);
     }
 }
   for(let x of [-16,1,21,36]){
     for(let [y,z] of [[25.94,16.51],[31.86,15.53],[37.39,14.69]]){
       B(x,y,z*s,1.02,.27,.43,steelBlue);
       B(x,y-.06,(z+.15)*s,.74,.17,.18,0xffcc76);
     }
   }
 }
 R([95,45.67,0],[95,46.94,0],.094,graphite);
 ball(ship,95,46.92,0,.21,.25,.21,white);
 // Stern gantry, cranes, lines and sampling drums.
 for(let z of [-13,13]){
 if(!detailed){
    R([-98,10,z],[-103,22,z],1,red);R([-91,10,z],[-103,22,z],.64,red);
 }
  R([-60,10,z],[-60,24,z],1.85,red);if(!detailed)R([-60,24,z],[-69,36,z],1.08,red);
  if(!detailed)R([-69,36,z],[-45,34,z],.93,red);R([-63.5,28.61,z],[-45,34,z],.42,steel);
  R([-45,34,z],[-45,26,z],.11,black);ball(ship,-45,25.7,z,.6,.85,.6,black);
  B(-52,14,z*.52,10,8,7,white);for(let i=0;i<6;i++)B(-56+i*1.6,14,z*.81,.24,7,.14,grey);
 }
 if(!detailed){
   R([-103,22,-13],[-103,22,13],1.15,red);
 }
 R([-103,22,0],[-103,13,0],.15,black);B(-103,14,0,1.7,2.9,1.7,yellow);
 // Deck fittings, cable reels and weather equipment
 for(let s of [-1,1]){
  for(let x of [-85,-68,-57,52,63,75]){
   let z=(width(x)-2.8)*s,y=ht(x);
   B(x,y+.29,z,3.4,.56,1.8,steel);
   for(let k of [-1,1]){R([x+k,y,z],[x+k,y+1.65,z],.38,black);R([x+k,y+1.65,z],[x+k,y+1.92,z],.56,steel)}
  }
  for(let x of [9,18,29,40]){
   B(x,38,16.45*s,.14,.24,.55,steel);
   B(x,42.49,16.27*s,.57,.6,.44,0xffcc76)
  }
  if(!detailed)for(let j=0;j<14;j++)B(59.24-j*.6,20.97+j*.42,10*s,1,.2,3.5,steelBlue);
  for(let z of [8.2,11.8]){
    R([59.4,22.47,s*z],[51.33,28,s*z],.098,white);
    R([59.4,20.81,s*z],[51.33,26.36,s*z],.157,steel);
    for(let j=0;j<=4;j++)R([59.4-j*2,20.8+j*1.389,s*z],[59.4-j*2,22.5+j*1.389,s*z],.089,white)
  }
  for(let x of [-44,-37]){R([x,20,-9*s],[x,31,-9*s],.25,grey);B(x,31,-9*s,1.85,1.35,.9,0xffeac5)}
  for(let k=0;k<14;k++)B(-27,12.5+k*.4,s*18.13,2,.12,.27,grey);
  for(let x of [-28,-26])R([x,12.5,s*18.23],[x,19,s*18.23],.075,grey);
  for(let x of [-91,-86,-81]){R([x,10,3*s],[x,10,7*s],1.1,white);for(let z of [4,6])ring(ship,x,10,z*s,1.1,.12,steel)}
  for(let x of [-20,-11,0,12,26]){B(x,21.06,s*16.42,7.4,.22,.22,steel)}
 }
 for(let i=0;i<17;i++){
  let y=44+i*.76;B(-3.7,y,1.75,.16,.13,1.6,steel)
 }
 for(let z of [1,2.5])R([-3.7,44,z],[-3.7,56,z],.09,white);
 for(let j=0;j<12;j++){
 let a=j*Math.PI/6;R([2,61.4,0],[2+4.91*Math.cos(a),61.4,4.91*Math.sin(a)],.06,grey)
 }
 for(let z of [-5,5]){
 B(12,44,z,6,2.9,3.6,white);for(let i=0;i<6;i++)B(12,42.9+i*.39,z+Math.sign(z)*1.86,5.4,.15,.12,grey)
 }
 // Bridge wings and bevelled forward glazing, overhanging brow and stanchions.

 function deckhouse(y0,y1,x0,x1,z,cut,over,m){
   const shape=(top)=>{
     let v=top?over:0, f=x1+v,w=z+v/2, y=top?y1:y0;
     return [[x0,y,-w],[f-cut,y,-w],[f,y,cut-w],[f,y,w-cut],[f-cut,y,w],[x0,y,w]]
   };
   const low=shape(0),high=shape(1);let p=[];
   for(let i=0;i<6;i++){
     let j=(i+1)%6;p.push(...low[i],...high[i],...high[j],...low[i],...high[j],...low[j]);
     if(i>0&&i<5)p.push(...high[0],...high[i+1],...high[i],...low[0],...low[i],...low[i+1])
   }
   let geo=new T.BufferGeometry;geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.computeVertexNormals();
   let material=mat(m);material.side=T.DoubleSide;mesh(ship,geo,material);
 }
 if(!detailed){
   deckhouse(37.64,38.62,4,45,15.61,3.9,0,white);
   deckhouse(38.6,41.78,4,45,15.61,3.9,1.25,glass);
   deckhouse(41.76,42.44,3.7,46.65,16.48,4.3,0,white);
   deckhouse(42.44,42.59,4,46.13,16.03,4.3,0,roof);
   for(let z=-12;z<=12;z+=2.4){
      R([45.07,38.6,z*.966],[46.29,41.81,z*1.013],.115,white);
      if(z<11)R([45.26,38.82,z+.3],[46.06,40.71,z+1.4],.054,black);
   }
 }
 for(let side of [-1,1]){
 if(!detailed){
      for(let x=4;x<42;x+=3.2)R([x,38.53,side*15.7],[x,41.85,side*16.31],.116,white);
      for(let d=0;d<=4;d+=2)R([41.18+d,38.57,side*(15.73-d)],[42.41+d,41.83,side*(16.35-d)],.12,white);
 }
    for(let x of [8,39]){
      B(x,42.7,side*15.65,2,.38,.5,trim);
      ball(ship,x,43.17,side*15.73,.39,.48,.43,side<0?0xb91d18:0x16ca87)
    }
    // Wing supports and horizontal shadow lines around bridge decks.
    for(let x of [-21,-9,5,19,32,38])for(let [y,z] of [[26.4,16.6],[32.1,15.6],[37.8,14.9]]){
       R([x,y-1,side*(z-.53)],[x,y-.19,side*z],.093,aluminum)
    }
    for(let [x,y,len,z] of [[9,26.13,85,16.5],[8,31.92,76,15.55],[7,37.54,70,14.87]]){
       B(x,y,z*side,len,.18,.29,grey);
    }
    for(let [x,y,z] of [[-26,23.5,16.4],[48,23.5,16.4],[-25.8,29.42,15.3],[-23.5,35.2,14.27]]){
       B(x,y-.76,z*side,2.37,4.12,.2,aluminum);
       B(x,y-.74,(z+.126)*side,2,3.88,.15,white);
       ball(ship,x,y+.15,(z+.235)*side,.49,.49,.084,dark);
       B(x+.57,y-.62,(z+.235)*side,.55,.112,.14,black)
    }
    for(let x of [-65,-72,-79,-92])B(x,8.2,width(x)*side,2.5,.8,.29,0x415967);
    for(let x of [-22,-7,10,31,51]){
      let z=width(x)*.975;
      for(let j=0;j<6;j++)B(x-.16,1.67+j*.591,side*(z-.18+.06*j),.66,.13,.27,black)
    }
    // Lifeboat cradle, davits, and a rigid hydraulic ram on each aft crane.
    for(let a of [-42,-30]){
      R([a,26,13*side],[a,34,17*side],.32,aluminum);
      R([a,34,17*side],[a,37.6,15*side],.23,white);
      R([a,30,11*side],[a,31.75,15*side],.37,steel);
    }
    for(let k=-2;k<=2;k++)B(-36+k*1.52,34.72,16.21*side,.117,1.14,.09,orange);
    for(let x of [-80,-61]){
      B(x,10,12.7*side,4.9,.77,5,aluminum);
    }
    R([-59,17,13*side],[-66,30,13*side],.69,graphite);
    R([-66,30,13*side],[-68,34,13*side],.39,aluminum);
    R([-69,36,13*side],[-61,39,13*side],.2,red);
    R([-61,39,13*side],[-45,34,13*side],.19,red);
    R([-61,39,13*side],[-56,34.83,13*side],.17,red);
    for(let x of [-60,-66,-49])ball(ship,x,x===-60?24:35,side*13.72,.86,.9,.43,graphite);
    R([-104,22.5,13*side],[-98,12.1,9*side],.48,steel);
    for(let x of [-97,-89,-76])B(x,10.03,side*10.52,.14,.16,10.1,yellow);
    // Exposed instrument mast stays and bridge repeater antennas.
    R([-5.86,65,0],[-10.4,42,11.25*side],.054,grey);
    R([-.3,56,2.8*side],[14,42.7,10*side],.048,grey);
    for(let y of [43,49,53])R([-.87,y,4.1*side],[3.58,y+4.55,3.25*side],.16,white);
    R([1.7,54.5,3*side],[-2.22,49.25,4*side],.17,white);
    for(let j=0;j<4;j++){
      let x=13+j*5.5,z=side*12.2;
      R([x,42.4,z],[x,45.3,z],.245,white);
      R([x,45.3,z],[x,49.55+j%2*2,z],.087,graphite)
    }
    if(!detailed)for(let j=0;j<6;j++)B(-19,43+j*.77,8.55*side,6.83,.35,.22,trim);
    for(let j=0;j<5;j++)B(-65+j*2.42,12.65,side*17.22,.72,5.8,.42,red);
 }

 // Conductivity / temperature / depth sample rosette in a steel cage on aft deck.
 for(let j=0;j<12;j++){
   let x=-72+3.4*Math.cos(j*Math.PI/6),z=3.4*Math.sin(j*Math.PI/6);
   R([x,10.58,z],[x,17.19,z],.64,steel);R([x,15.35,z],[x,16.13,z],.67,yellow);
   if(j%2===0){
      R([x,9.82,z],[x,18.35,z],.143,aluminum);
      R([x,18.35,z],[-72,20.9,0],.16,aluminum)
   }
 }
 for(let y of [10.2,17.7])ring(ship,-72,y,0,4.1,.18,aluminum).rotation.x=Math.PI/2;
 // Double windlasses, fairleads, chain runs and painted foredeck perimeter.
 for(let s of [-1,1]){
   B(80,23.14,4.7*s,5.5,.66,5.87,trim);
   R([80,23,4.7*s],[80,25.87,4.7*s],1.38,steel);
   R([80,25.83,4.7*s],[80,26.11,4.7*s],1.69,white);
   if(!detailed)R([80.3,24.55,5.76*s],[91.3,24.9,3.31*s],.32,black);
   R([42,42.7,s*14.9],[45,42.7,s*11.2],.113,white);
   R([42,44.07,s*14.9],[45,44.07,s*11.2],.113,white);
 }
 for(let z=-11;z<=11;z+=2.75)R([45,42.47,z],[45,44.12,z],.107,white);
 R([45,44.12,-11],[45,44.12,11],.112,white);
 // Radar drive outside the static geometry batch.
 const radar=group(ship);radar.position.set(33,44.86,0);
 rod(radar,[0,-2.4,0],[0,1.65,0],.84,white);box(radar,0,1.8,0,1.1,1.1,12.2,white);
 box(radar,0,2.1,0,1.18,.29,12.24,dark);radar.name='radar';

 // Recessed hawse cheeks at the bow, with steel anchor shanks.
 for(let side of [-1,1]){
   // Solve the same waterline sections used by the hull, including flare.
   const bowSurface=(x,y)=>{
      let station=x;
      for(let i=0;i<5;i++)station=x+Math.max(0,(station-48)/55)*(1-y/ht(station))*10.6;
      let q=y/ht(station);
      return width(station)*(1-.045*(1-q)**2-.139*(station-48)/55*Math.sin(Math.PI*q));
   };
   const cheek=(x,y,d=.14)=>[x,y,side*(bowSurface(x,y)+d)];
   const pocket=(x,y,w,h,depth,color,out)=>{
     let a=B(...cheek(x,y,out),w,h,depth,color);
     a.rotation.order='YXZ';
     a.rotation.y=side*Math.atan(bowSurface(x-.5,y)-bowSurface(x+.5,y));
     a.rotation.x=side*Math.atan(bowSurface(x,y+.5)-bowSurface(x,y-.5));
   };
   pocket(74.25,6.78,4.47,2.48,.29,graphite,.06);
   for(let h of [-1,1])pocket(74.25,6.78+1.26*h,4.7,.153,.32,aluminum,.15);
   R(cheek(72.28,6.01,.32),cheek(76.1,6.01,.32),.27,steel);
   R(cheek(74,7.92,.31),cheek(74.14,5.75,.31),.247,steel);
   for(let x of [73,75.42])R(cheek(x,5.95,.32),cheek(x+.18,6.76,.38),.182,grey);
   // Slings, hydraulic lines, deck drains and bridge frames.
   for(let x of [-40,-32])R([x,37.82,side*14.68],[x,34.89,side*16.12],.095,black);
   for(let x of [-24.7,39.7]){
     R([x,26.51,side*16.3],[x,32.26,side*15.49],.182,aluminum);
     R([x,32.3,side*15.49],[x,37.76,side*14.42],.182,aluminum);
   }
   for(let k=0;k<3;k++){
     const x=[51.07,45.6,41.21][k],y=23.6+k*5.75;
 if(!detailed){
       for(let j=1;j<4;j++){
         B(x+.13,y+.89,j*4*side,.35,.15,1.93,aluminum);
         B(x+.13,y-.91,j*4*side,.36,.18,1.93,grey);
       }
 }
     if(k<2){
       R([x+.72,y-2.6,0],[x+.72,y-2.6,14*side],.12,aluminum);
       R([x+.72,y-1.18,0],[x+.72,y-1.18,14*side],.088,white);
       for(let j=0;j<5;j++)R([x+.72,y-2.6,3.4*j*side],[x+.72,y-1.18,3.4*j*side],.084,white);
     }
   }
   // Deck safety chains and the foremast access ladder.
   if(side===1)for(let y of [24.8,25.85,26.9,27.95,29,30.05,31.1,32.15,33.2,34.25,35.3])B(92.25,y,0,.22,.152,1.78,steel);
   R([92.25,24,.82*side],[92.25,36,.82*side],.104,aluminum);
   if(side===1)for(let i=0;i<4;i++)R([91.88,36.,side*(i*1.88-2.82)],[91.88,37.8,side*(i*1.88-2.82)],.094,white);
   R([91.88,37.8,3.1*side],[98.2,37.8,3.1*side],.09,white);
   R([98.2,36,3.1*side],[98.2,37.8,3.1*side],.1,white);
   for(let z of [7,11])R([46.1,42.55,z*side],[46.1,43.04,z*side],.36,graphite);
   R([91.9,37.8,0],[91.9,37.8,3.13*side],.09,white);
   R([98.2,37.8,0],[98.2,37.8,3.13*side],.09,white);
   for(let x of [-23,-15])for(let y of [44,46,48])B(x,y,8.64*side,1.1,.31,.19,grey);
 }
 for(let j=0;j<2;j++){
   let x=-18-j*2;
   for(let k=0;k<6;k++)B(x,49.9,-5+k*2,.19,.63,.89,graphite)
 }
 for(let z of [-1,1]){
   R([95,40,z*.18],[95,40,z*2.4],.15,aluminum);
   R([95,40,z*2.4],[95,40.7,z*2.4],.19,steel)
 }
 // Anchor deck working boundary and bolted perimeter.
 ring(ship,69,22.1,0,7.74,.163,white).rotation.x=Math.PI/2;
 for(let k=0;k<15;k++)ball(ship,69+7.31*Math.cos(k*.41888),22.18,7.31*Math.sin(k*.41888),.106,.13,.106,grey);

 // Stern bulwark, paired cable winches and boarding platform.
 const zinc=0x97aeb6, guard=0xf3ac30;
 for(let z of [-13,13]){
   let s=Math.sign(z);
   B(-97.9,10,z,4.2,.8,3.3,trim);
   R([-98,10,z],[-98,11.3,z],1.3,red);
   R([-103,22,z-1.4],[-103,22,z+1.4],1.3,red);
   R([-103,22,z+s],[-103,22,z+1.56*s],.85,steel);
   R([-98,12.1,9*s],[-98,9.6,9*s],.51,graphite);
   R([-98,10.6,9*s],[-96,9.6,8*s],.38,red);
   B(-99,9.66,s*11.,4.35,.19,6.3,steel);
   // Fairleads recessed into the transom. The four sheaves face astern.
   for(let x of [-11,-9.85,-8.7]){
     B(-103.06,7.83,x*s,1.05,1.17,1.16,black);
     R([-103.5,7.46,x*s],[-103.5,8.21,x*s],.27,zinc)
   }
   B(-103.39,8.46,s*10,1.05,.2,3.89,grey);
   R([-103.06,4.46,s*7.95],[-103.06,4.46,s*14.35],.23,graphite);
   for(let j=0;j<7;j++)B(-103.09,1.23+j*.55,14.21*s,.14,.08,.46,trim);
   for(let j=0;j<8;j++)B(-102.99,3.4+j*.84,6.53*s,.75,.13,1.45,zinc);
   for(let k of [-1,1])R([-103.28,3.24,s*(6.53+.74*k)],[-103.28,10.7,s*(6.53+.74*k)],.083,steel);
   for(let x of [-85,-77]){
      let q=z*.65;
      B(x,9.87,q,6.94,.72,8.34,steel);
      R([x,13.16,q-3.51],[x,13.16,q+3.51],2.24,graphite);
      for(let j=0;j<18;j++){
        const a=q-2.73+j*.315;
        R([x,13.16,a],[x,13.16,a+.25],2.35,j%5?grey:steel)
      }
      for(let k of [-1,1]){
        R([x,13.16,q+2.88*k],[x,13.16,q+3.11*k],2.87,red);
        R([x,13.16,q+3.1*k],[x,13.16,q+4.36*k],.99,steel);
        R([x,13.16,q+4.23*k],[x,13.16,q+4.44*k],.62,red);
        B(x,11.56,q+3.6*k,2.08,2.87,.52,red);
        for(let dx of [-2.43,2.43])R([x+dx,10.2,q+3.6*k],[x,13.16,q+3.6*k],.32,red)
      }
   }
   // Weatherproof lab containers with corner posts, latches and roof ribs.
   let zc=z*.52;
   for(let k of [-1,1]){
     B(-57.07,14.12,zc+1.65*k,.15,7.7,3.25,aluminum);
     B(-57.23,14.08,zc+1.65*k,.19,7.27,2.94,white);
     B(-57.4,14.06,zc+.82*k,.2,7.14,.135,steel);
     B(-57.47,13,zc+1.3*k,.16,.18,1.03,black);
     for(let y of [10.45,17.64])B(-57.29,y,zc,.32,.36,6.83,steelBlue);
     for(let y of [11,14,17])B(-57.38,y,zc+3.11*k,.32,.57,.44,steel)
   }
   B(-57.46,16.22,zc+2.13*s,.064,1.35,1.21,yellow);
   for(let i=0;i<12;i++)B(-56.69+i*.85,18.04,zc,.31,.17,6.8,grey);
   // Service mezzanine and lifeboat launch platform.
   B(-38.94,26.36,z,12.9,.67,6.36,white);
   B(-38.94,26.77,z,12.7,.18,6.12,roof);
   for(let xx of [-44,-40,-35]){
     R([xx,20.51,s*15.28],[xx,26.2,s*15.28],.24,steelBlue);
     R([xx,20.51,s*11.29],[xx,26.2,s*11.29],.24,steelBlue);
     R([xx,22.2,s*15.27],[xx,26.2,s*11.25],.18,steelBlue)
   }
   for(let x of [-42,-39,-36,-33]){
      B(x,32.3,13*s,1.5,.94,5.07,steel);
      R([x,26.87,12*s],[x,31.84,13*s],.35,aluminum)
   }
   B(-36,34.74,10.03*s,8.35,1.17,.41,glass);
   for(let x of [-40,-38,-36,-34,-32])B(x,34.7,s*9.79,.23,1.17,.3,orange);
   B(-42.68,34.61,13*s,1.3,1.5,2.57,glass);
   B(-36,36.57,13*s,4.85,.76,3.19,orange);
   // Crane slew rings, stowed hooks and hose bundles.
   R([-60,10.05,z],[-60,11.3,z],2.3,graphite);
   R([-60,11.3,z],[-60,11.7,z],2.36,red);
   R([-60,21.5,z],[-60,22.15,z],2.01,steel);
   R([-60,22.17,z],[-60,23.22,z],2.09,red);
   R([-69,36,z-1.53],[-69,36,z+1.53],1.22,red);
   R([-69,36,z-1.63],[-69,36,z+1.63],.46,steel);
   for(let k of [-1,1])R([-69,36.9,z+.64*k],[-45,34.94,z+.64*k],.098,black);
   B(-45,25.21,z,1.11,1.13,.94,guard);
   // Stair to the aft deck, including guard and stringers.
   for(let j=0;j<=15;j++)B(-57.24+.72*j,9.78+j*.714,1.81*s,.85,.184,3.32,steelBlue);
   for(let y of [9.61,11.6])R([-57.3,y,3.48*s],[-46.2,y+10.9,3.48*s],.148,white);
   for(let k=0;k<6;k++)R([-57.3+2.21*k,9.6+k*2.18,3.48*s],[-57.3+2.21*k,11.6+k*2.18,3.48*s],.11,white)
 }
 for(let [x,y,w] of [[-33.08,23.61,15],[-29.68,29.37,14],[-27.12,34.96,13],[-25.63,39.85,12]]){
   for(let z=-w+2;z<w;z+=4.15){
     if(Math.abs(z)<2.45)continue;
     B(x,y,z,.27,1.88,1.96,steelBlue);B(x-.18,y,z,.18,1.58,1.61,glass);
   }
   B(x-.16,y-.4,0,.27,4.16,2.64,zinc);B(x-.31,y-.42,0,.18,3.81,2.34,white);
   B(x-.43,y+.2,0,.16,1.14,1.21,glass);B(x-.52,y-.94,.62,.11,.12,.51,black);
   R([x-1.01,y-1.19,-w],[x-1.01,y-1.19,w],.095,white);
   for(let z=-w;z<=w;z+=3)R([x-1.01,y-2.72,z],[x-1.01,y-1.19,z],.096,white);
   B(x-.6,y-2.65,0,1.7,.23,w*2.02,grey)
 }
 for(let j=-2;j<=2;j++)R([-103,21.93,j*1.9],[-103,21.93,j*1.9+.72],1.3,guard);
 for(let k of [-1,1]){
   R([-103.43,22,.4*k],[-103.43,14.11,.4*k],.086,graphite);
   B(-103.08,14.26,.94*k,1.93,3.21,.31,steel);
   for(let j=0;j<4;j++)B(-103.93,12.97+j*.693,0,.2,.21,1.79,black);
 }
 marking(ship,'东方红 3',-103.125,6.51,0,11,3.03,-Math.PI/2,'#951e15');
 marking(ship,'DONG FANG HONG 3',-103.125,4.26,0,10.21,1.96,-Math.PI/2,'#162a3b');

 // Instrument mast rigging, cable saddles and aft working lights.
 // Use parabolic sag on hanging wire and straight turnbuckles at both ends.
 function stay(a,b,sag,r=.06,ink=graphite){
   let p=a;
   for(let j=1;j<=10;j++){
     const t=j*.1;
     let q=a.map((u,k)=>u+(b[k]-u)*t-(k===1?4*t*(1-t)*sag:0));
     R(p,q,r,ink);
     if(j===1||j===10)R(p,p.map((u,k)=>u+(q[k]-u)*.31),r*2.18,alloy);
     p=q;
   }
 }
 for(let s of [-1,1]){
   stay([-6,67.96,s*6.6],[-22.6,50.1,s*7.76],.61);
   stay([-6,64,s*5.9],[13,44.91,s*12.2],.94);
   stay([-3,58,s*5.1],[-5.98,68,s*5.26],.22,.077);
   stay([-68.96,36,13.93*s],[-59.76,23.1,14.57*s],.62,.123);
   stay([95.04,41.91,2.78*s],[94.91,37.6,3.54*s],.096,.058);
   // Sloping stays from the scientific mast to its welded bases.
   stay([94.89,35.87,2.87*s],[78.3,22.11,6.88*s],.23,.077,steelBlue);
   for(let y of [58,64,68]){
     R([-6,y-1.92,.11*s],[-6,y,5.65*s],.122,white);
     R([-6,y,6.58*s],[-6,y+.52,6.58*s],.216,graphite);
     R([-6,y+.52,6.58*s],[-6,y+1.32,6.58*s],.185,0xffcc76);
     // Pole ladder and a cable trunk.
     R([-6.48,y-5.9,.71*s],[-6.48,y,.71*s],.085,alloy);
     for(let j=0;j<8;j++)B(-6.5,y-j*.751,.395*s,.145,.102,.79,steel);
   }
   R([-6,70.74,0],[-6,72.11,0],.18,graphite);
   B(-6,70.56,1.8*s,.39,.33,3.65,white);
   R([-6,70.56,3.53*s],[-6,73.35,3.53*s],.094,steel);
   // Bridge windscreen rubber gaskets, wipers and a compact searchlight.
 if(!detailed){
     for(let j=0;j<12;j++){
       const x=4.03+3.2*j;
       R([x,38.64,15.77*s],[x,41.8,16.42*s],.117,alloy);
       R([x+.14,38.64,15.75*s],[x+.14,41.68,16.34*s],.071,graphite);
     }
 }
   B(38.22,42.84,11.61*s,2.24,.56,2.12,alloy);
   R([38.22,43.1,11.61*s],[38.22,44.53,11.61*s],.47,white);
   R([37.4,44.63,11.61*s],[39.24,44.63,11.61*s],.858,white);
   R([39.19,44.63,11.61*s],[39.48,44.63,11.61*s],.866,steelBlue);
   R([39.48,44.63,11.61*s],[39.51,44.63,11.61*s],.701,0xffcc76);
   // Trumpet vents and trunked piping on top of the deck house.
   for(let x of [9,22]){
     let z=s*7.7;
     R([x,42.44,z],[x,44.37,z],.54,white);
     R([x,44.23,z],[x-.94,44.55,z],.59,white);
     R([x-.97,44.55,z],[x-1.13,44.55,z],.62,steelBlue);
     B(x,42.59,z,1.65,.27,1.62,alloy);
   }
   for(let dx of [19,23,30]){
     B(dx,42.66,s*10.48,.29,.31,3.35,alloy);
   }
   for(let j=0;j<3;j++){
     const z=(9.43+j*.55)*s;
     R([18.3,42.94,z],[30.41,42.94,z],.213,white);
     R([30.41,42.94,z],[31.33,42.53,z],.206,alloy);
   }
   // Split drain pipes, flanges and fixed supports along the hull.
   for(let x of [-17.97,3.56,25.54]){
     for(let [y,z] of [[23.42,16.75],[29.21,15.61],[34.81,14.63]]){
       R([x,y-2.56,z*s],[x,y+2.76,z*s],.135,aluminum);
       for(let y0 of [-1.51,1.49])B(x,y+y0,z*s,.4,.19,.39,steelBlue);
     }
   }
   for(let [x,y,z] of [[-26,20.49,17.2],[-5,20.49,17.2],[29,20.49,17.2],[-86,9.52,14.7]]){
     B(x,y+.21,z*s,4.74,.43,1.38,alloy);
     for(let j of [-1,1]){
       R([x+j,y+.4,z*s],[x+j,y+1.22,z*s],.42,graphite);
       R([x+j,y+1.22,z*s],[x+j,y+1.44,z*s],.57,steelBlue);
     }
   }
 }
 for(let [x,y,r] of [[2,61.41,4.8],[2,59.96,4.58]]){
   ring(ship,x,y,0,r,.081,aluminum).rotation.x=Math.PI/2;
 }
 // Guardrails across the front corners of the lower galleries.
 for(let [x,y,w] of [[46.43,26.67,15.6],[41.5,32.45,14.66]]){
    for(let k=0;k<=10;k++){
      let z=w*(k/5-1);
      R([x,y,z],[x,y+1.69,z],.094,white);
    }
    for(let h of [.74,1.72])R([x,y+h,-w],[x,y+h,w],.084,white);
 }
 // The blue-black keel fairing identifies the simulated transducer location.
 if(!detailed){
   ball(ship,0,-9.01,0,7.9,2.44,4.81,graphite);
   R([0,-10.25,0],[0,-11.56,0],3.39,steelBlue);
 }
 // Cut the draw calls for all static hardware by grouping equal paints.
 function batch(parent){
   const sets=new Map;
   for(let o of [...parent.children]){
     if(!o.isMesh||o.material.transparent||Array.isArray(o.material)||o.material.map)continue;
     let g=o.geometry;if(!g.attributes.position||!g.attributes.normal)continue;
     o.updateMatrix();let set=sets.get(o.material);
     if(!set)sets.set(o.material,set={p:[],n:[],ix:[],mid:[],fine:[]});
     let start=set.p.length/3,v=new T.Vector3,normal=new T.Matrix3().getNormalMatrix(o.matrix);
     for(let i=0;i<g.attributes.position.count;i++){
       v.fromBufferAttribute(g.attributes.position,i).applyMatrix4(o.matrix);set.p.push(v.x,v.y,v.z);
       v.fromBufferAttribute(g.attributes.normal,i).applyMatrix3(normal).normalize();set.n.push(v.x,v.y,v.z);
     }
     if(g.index){
        const param=g.parameters||{};
        const micro=parent===ship&&(param.radiusTop<.089&&param.height<6.9||
            (param.radius===1&&o.scale.x<.35&&o.scale.y<.4)||
            (g.type==='BoxGeometry'&&Math.max(param.width,param.height,param.depth)<1.4));
        const medium=parent===ship&&(param.radiusTop<.137&&param.height<8.6||
           (g.type==='TorusGeometry'&&param.radius<1.13)||
           (param.radius===1&&o.scale.x<.78&&o.scale.y<.78)||
           (g.type==='BoxGeometry'&&Math.max(param.width,param.height,param.depth)<2.01));
        const cut=micro||medium?0:(g.userData.coarseCount??g.index.count),src=g.index.array;
        const near=micro?0:(g.userData.midCount??g.index.count);
        for(let i=0;i<cut;i++)set.ix.push(src[i]+start);
        for(let i=cut;i<near;i++)set.mid.push(src[i]+start);
        for(let i=near;i<src.length;i++)set.fine.push(src[i]+start)
     }
     else for(let i=0;i<g.attributes.position.count;i++)set.ix.push(start+i);
     parent.remove(o);g.dispose();
   }
   for(let [m,s] of sets){let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(s.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(s.n,3));g.setIndex(s.ix.concat(s.mid,s.fine));
      if(s.mid.length||s.fine.length){
        g.userData.coarseCount=s.ix.length;
        g.userData.midCount=s.ix.length+s.mid.length;
      }
      mesh(parent,g,m)}
 }
 if(ship.userData.hardwareOnly)return;
 // White hoist at the signal mast. The flag mesh is independent of the
 // static paint batches. Its back face uses the same through-fabric UV.
 if(typeof OUCFlags!=='undefined'){
   const el=document.createElement('canvas');el.width=1536;el.height=1024;
   const tx=new T.CanvasTexture(el);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=8;
   OUCFlags.draw(el.getContext('2d'),el.width,el.height,false,()=>{tx.needsUpdate=true});
   const cloth=new T.MeshLambertMaterial({map:tx,side:T.DoubleSide});
   const g=new T.PlaneGeometry(4.8,3.2,32,16);
   const flag=mesh(ship,g,cloth,-6.44,72.65,0);
   flag.name='National ensign';flag.frustumCulled=false;
   // The wind is resolved in moving vessel coordinates. Keep the same
   // through-cloth texture and pin both corners at the halyard.
   ship.userData.flyEnsign=OUCFlags.cloth(g,{width:4.8,height:3.2,ship:true});
   ship.userData.flyEnsign(0,1);
 }
 if(detailed)installResearchHull(T,ship,mat);
 batch(ship);
 auvs.forEach((p,i)=>{
   let r=ring(p,-38.8,0,0,7.65,.94,steel);r.rotation.y=Math.PI/2;
   for(let z of [-1,1]){
     box(p,-.1,-2,6.81*z,16,1.45,.55,black);
     for(let x=-6;x<=6;x+=2)box(p,x,-2,7.12*z,.7,.87,.18,grey);
     for(let x of [-15,19]){
       rod(p,[x,0,0],[x+.9,0,0],x<0?6.6:6.12,white)
     }
     marking(p,'AUV 0'+(i+1),1,1.7,z*7.12,15,4,z>0?0:Math.PI,'#132b3c');
     ball(p,31,0,z*5,2.6,2.3,1.4,steel);
     ball(p,32,0,z*5.6,1.65,1.55,1,0x93faff);
   }
   box(p,-7,7,0,4.5,2.8,2.3,black);rod(p,[-7,7,0],[-7,11,0],.6,black);
   ball(p,-7,11,0,1.1,1.1,1.1,orange);
   for(let x of [-19,-16])box(p,x,0,0,1,1.4,12,dark);
   for(let s of [-1,1]){
     for(let x of [s<0?-11:12]){let rim=ring(p,x,.05,0,6.83,.16,steel);rim.rotation.y=Math.PI/2}
     for(let x of [-6,-2,2,6])ball(p,x,-.58,7.06*s,.25,.25,.18,aluminum);
     rod(p,[27,1.7,s*5.45],[28,1.7,s*5.45],.57,steel)
   }
   let prop=group(p);prop.name='propeller';
   for(let j=0;j<5;j++){let theta=j*Math.PI*.4;
     let blade=ball(prop,-39,3.6*Math.sin(theta),3.6*Math.cos(theta),.58,1.2,3.11,0x527184);
     blade.rotation.x=-theta;blade.rotation.y=.27
   }
   batch(p)
 })
}

// Read the evaluated Blender surfaces directly from the standalone page.
// Positions are 1/256 scene unit, normals use signed normalized octets.
// Everything is decoded once. Both renderer and mirror share the GPU buffers.
function installResearchHull(T,ship,mat){
 const asset=DFH3Mesh;
 const ordinary=mat(0x0c2a3d),bridge=mat(0x1b455b),scuttle=mat(0x163444);
 Object.assign(scuttle,{transparent:true,opacity:.50,depthWrite:false,roughness:.138,metalness:.27,side:T.DoubleSide,forceSinglePass:true});
 Object.assign(bridge,{transparent:true,opacity:.69,depthWrite:false,roughness:.125,metalness:.28,side:T.DoubleSide});
 bridge.forceSinglePass=true;
 bridge.onBeforeCompile=(s,r)=>ordinary.onBeforeCompile(s,r);
 bridge.customProgramCacheKey=()=> 'dfh3-pilot-house';
 for(let [color,rough,metal] of [[0x004098,.32,.19],[0xffd436,.64,.055],[0x718795,.29,.48],[0x233b4d,.38,.21],[0x174451,.38,.17],[0xcb311d,.37,.24],[0xc9d7de,.33,.32]]){
    Object.assign(mat(color),{roughness:rough,metalness:metal});
 }
 // The yellow working area is a rough anti-slip coating. Fade the grit
 // before it becomes smaller than a pixel, but retain contact darkening.
 const hatch=mat(0xffd436);
 hatch.onBeforeCompile=s=>{
   s.vertexShader='varying vec3 hatchPos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nhatchPos=position;');
   s.fragmentShader='varying vec3 hatchPos;\n'+s.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     vec2 p=hatchPos.xz-vec2(69.,0.);
     float r=length(p);
     float grit=fract(sin(dot(floor(p*59.),vec2(13.457,91.77)))*1971.51);
     float closeView=1.-smoothstep(.007,.049,length(fwidth(p)));
     float edge=1.-smoothstep(.03,.19,abs(r-6.5));
     float use=sin(17.*p.x+.5*sin(p.y*2.54))*sin(5.65*p.y+.4*p.x);
     float cap=abs(fract((atan(p.y,p.x)+3.14159)*5.729578)-.5);
     float mask=(1.-smoothstep(.07,.17,cap))*smoothstep(5.72,6.45,r);
     float seam=1.-smoothstep(.014,.052,abs(r-5.94));
     float faded=smoothstep(1.5,6.,r);
     diffuseColor.rgb*=(.93+.057*use+.37*(grit-.5)*closeView)*(1.-.29*edge-.26*mask-.28*seam);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.865,.655,.249),.19*faded);
   `);
 };
 hatch.customProgramCacheKey=()=> 'dfh3-landing';
 // The plating is visible at very close range during the dive. Compute the
 // seams in ship space so their placement stays fixed as the camera moves.
 const keel=mat(0xa33621);
 keel.roughness=.53;
 keel.onBeforeCompile=s=>{
   s.uniforms.tideTick=keel.userData.seaPhase||{value:0};
   s.vertexShader='varying vec3 keelPt;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nkeelPt=position;');
   s.fragmentShader='uniform float tideTick;varying vec3 keelPt;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
     vec2 sheet=vec2(keelPt.x+3.25*floor((keelPt.z+1.85)/3.7),keelPt.z+1.85)/vec2(11.8,3.7);
     vec2 d=abs(fract(sheet+.5)-.5),aa=max(vec2(.0001),fwidth(sheet));
     vec2 joint=(1.-smoothstep(vec2(.0),aa+vec2(.002,.006),d))*min(vec2(1.),vec2(.005,.012)/aa);
     float dust=.5+.5*sin(keelPt.z*6.35+sin(keelPt.x*2.53-keelPt.z*2.1));
     float tint=fract(sin(dot(floor(sheet),vec2(17.23,75.74)))*1197.);
     float fairing=length((keelPt.xz+vec2(.55,0.))/vec2(10.92,5.75));
     outgoingLight*=.914+.072*tint+.045*dust-.32*max(joint.x,joint.y);
     outgoingLight*=.42+.58*smoothstep(.95,1.39,fairing);
     if(cameraPosition.y<0.){
       vec3 extinction=exp(-length(vViewPosition)*vec3(.009,.004,.0014));
       float glancing=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),2.);
       outgoingLight=outgoingLight*extinction+vec3(.005,.049,.074)*(1.-extinction);
       outgoingLight+=vec3(.008,.061,.077)*glancing;
       vec2 g=vec2(keelPt.x+.33*keelPt.y,keelPt.z+.92*keelPt.y);
       float A=sin(.34*g.x+.85*g.y+tideTick*.72+.79*sin(.53*g.x-.46*tideTick));
       float B=sin(.58*g.x-.23*g.y-.6*tideTick+.81*sin(.39*g.y+.73*tideTick));
       float arc=exp(-6.43*abs(A+.51*B))+.44*exp(-7.83*abs(B-.29*A));
       float openness=smoothstep(3.4,15.,abs(keelPt.z))+.34*smoothstep(46.,96.,abs(keelPt.x));
       vec3 fill=vec3(.014,.068,.079)*(.08+.78*openness)*(.21+.74*arc);
       outgoingLight+=fill*extinction;
       outgoingLight*=1.+.17*arc*openness-.22*max(joint.x,joint.y);
     }
     #include <opaque_fragment>
   `);
 };
 keel.customProgramCacheKey=()=> 'dfh3-keel';
 for(const [ink,vertexCount,indexCount,b64,coarseCount,midCount] of asset.parts){
   const chars=atob(b64),bytes=new Uint8Array(chars.length);
   for(let i=0;i<chars.length;i++)bytes[i]=chars.charCodeAt(i);
   const pos=new Int16Array(bytes.buffer,0,3*vertexCount);
   const normals=new Int8Array(bytes.buffer,6*vertexCount,3*vertexCount);
   const panes=ink===0x1b455b&&asset.panes>0;
   const offset=((panes?12:9)*vertexCount+3)&~3;
   const inds=vertexCount<65536?new Uint16Array(bytes.buffer,offset,indexCount):new Uint32Array(bytes.buffer,offset,indexCount);
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.BufferAttribute(Float32Array.from(pos,x=>x/256),3));
   geo.setAttribute('normal',new T.BufferAttribute(Float32Array.from(normals,x=>x/127),3));
   geo.setIndex(new T.BufferAttribute(inds,1));
   if(panes)geo.setAttribute('paneFrame',new T.BufferAttribute(new Uint8Array(bytes.buffer,9*vertexCount,3*vertexCount),3));
   geo.userData.coarseCount=coarseCount;geo.userData.midCount=midCount;
   const finish=mat(ink);
   const obj=new T.Mesh(geo,finish);
   obj.name='DFH3 • '+ink.toString(16);
   ship.add(obj);
 }
 ship.userData.blenderAsset={name:asset.name,triangles:asset.triangles,revision:asset.revision,scaleX:asset.scaleX||1,panes:asset.panes,midTriangles:asset.midTriangles,coarseTriangles:asset.coarseTriangles};
}
