function ocean3D(){
const T=THREE,V=T.Vector3,gl=new T.WebGLRenderer({canvas:$('gl'),powerPreference:"high-performance",antialias:true,alpha:false}),world=new T.Scene(),cam=new T.PerspectiveCamera(30,1,1,16000),random=rng(198),seaTime={value:0},skyLine={value:.87},sunX={value:.72},mode={value:0};
const ctx=gl.getContext(),dbg=ctx.getExtension('WEBGL_debug_renderer_info'),gpu=dbg?ctx.getParameter(dbg.UNMASKED_RENDERER_WEBGL):ctx.getParameter(ctx.RENDERER);
$('gpu').title=gpu;$('gpu').textContent='WebGL  ·  '+(gpu.match(/Apple M[0-9]+(?: Pro| Max| Ultra)?|RTX [0-9]+|Intel\(R\) UHD|SwiftShader/)?.[0]||'渲染设备');
const group=(parent=world)=>{let g=new T.Group;parent.add(g);return g},mesh=(p,g,m,x=0,y=0,z=0)=>{let o=new T.Mesh(g,m);p.add(o);o.position.set(x,y,z);return o};
const pelagic={value:1};const base=group(),uniforms={day:{value:0},travel:{value:0},route:{value:0},shipX:{value:0},shipZ:{value:0},skyRatio:{value:2},pelagic,t:seaTime,horizon:skyLine,sun:sunX,under:mode};
let noise=new Uint8Array(256*256);for(let i=0;i<noise.length;i++)noise[i]=random()*255;
let tex=new T.DataTexture(noise,256,256,T.RedFormat);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=tex.minFilter=T.LinearFilter;tex.needsUpdate=true;uniforms.tex={value:tex};
const loader=new T.TextureLoader();
let mapsReady=0;
function importMap(src,dome=false){
 function ready(){mapsReady++;rev++;if(mapsReady===4&&film>=0&&film<2)filmStart=performance.now()}
 let tx=loader.load(src,ready,undefined,ready);
 tx.wrapS=T.RepeatWrapping;tx.wrapT=dome?T.ClampToEdgeWrapping:T.RepeatWrapping;tx.anisotropy=dome?1:4;return tx
}
const skies=marineSkies.map(src=>importMap(src,true));
uniforms.skyDome={value:skies[0]};uniforms.slopeMap={value:importMap(slopeAsset)};
uniforms.sunWorld={value:new V()};uniforms.viewAngle={value:0};uniforms.shipSize={value:1};
uniforms.cinematic={value:0};
uniforms.wetLens={value:0};uniforms.campusHaze={value:0};
const fft=oceanSpectrum(T,gl,uniforms);
const wake=sternWake(T,gl,uniforms,fft.available);
const lib=marineLighting;
const sky=mesh(world,new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms,depthTest:true,depthWrite:false,vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}`,fragmentShader:marineSky}));
// Draw at far depth after opaque marine geometry, so hidden sky and
// atmospheric scattering fragments can be rejected early on tile GPUs.
sky.frustumCulled=false;sky.renderOrder=4;
const surface=mesh(world,new T.PlaneGeometry(2,2,672,460),new T.ShaderMaterial({uniforms,side:T.DoubleSide,vertexShader:marineVertex,fragmentShader:marineWater}));
surface.frustumCulled=false;surface.renderOrder=2;
let wideSurface;
const fullSurface=surface.geometry,fastSurface=new T.PlaneGeometry(2,2,304,198);
function ns(x,z){let a=Math.floor(x),b=Math.floor(z),u=x-a,v=z-b;u*=u*(3-2*u);v*=v*(3-2*v);let h=(i,j)=>noise[(i&255)+((j&255)<<8)]/255;return (1-v)*((1-u)*h(a,b)+u*h(a+1,b))+v*((1-u)*h(a,b+1)+u*h(a+1,b+1))}
function bed(x,z){
 let v=0,k=1;for(let i=0;i<8;i++,k*=2.04)v+=(1-Math.abs(ns(x*k*.004,z*k*.005)*2-1))/k**.87;
 let rim=Math.min(1,Math.max(0,Math.abs(x-430)/580-.42)),far=Math.max(0,Math.min(1,-z/750));
 let ridge=Math.exp(-((x+z*.42-820)**2)/27000)*Math.exp(-((z+440)**2)/215000);
 let canyon=Math.exp(-((x+Math.sin(z*.013)*66-380)**2)/19500);
 return -712+106*v+rim*(v*38+26)-far*(130-45*v)+Math.sin(x*.019+z*.008)*14+ridge*116-canyon*78
}
let floorGeo=new T.PlaneGeometry(3200,2200,490,290),verts=floorGeo.attributes.position;
for(let i=0;i<verts.count;i++){let x=verts.getX(i)+430,z=-verts.getY(i)-720;verts.setXYZ(i,x,bed(x,z),z)}
floorGeo.computeVertexNormals();
const floorMat=new T.ShaderMaterial({uniforms,side:T.DoubleSide,vertexShader:`varying vec3 loc,no;void main(){loc=position;no=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:lib+`
varying vec3 loc,no;
void main(){
vec3 N=normalize(no);
float b=f(loc.xz*.18+loc.y*.13);
float lit=max(0.,dot(N,normalize(vec3(sunWorld.x*.67,.8,sunWorld.z*.67)))+.82*(b-.5));
vec3 c=mix(vec3(.004,.039,.072),vec3(.115,.34,.405),lit*(.34+b));
c*=.44+.74*b+.25*n(loc.xy*1.5);
 float sand=smoothstep(.76,.99,N.y)*smoothstep(.29,.7,b);
 c=mix(c,vec3(.13,.293,.303)*(.7+.3*cos(loc.x*.54+f(loc.xz*.05)*8.)),sand*.7);
 // Light folds on ridges move at two swell velocities. Screen derivatives
 // attenuate sub-pixel patterns on the far wall of the submerged canyon.
 vec2 gravel=loc.xz+vec2(.63,-.41)*loc.y;
 vec2 q=gravel*.057+vec2(t*.108,t*.064);
 float caust=abs(f(q)-.53);
 c+=vec3(.025,.077,.092)*exp(-caust*47.)*max(0.,N.y);
 if(cinematic>.5){
   vec2 noiseLobe=vec2(n(q*.64+2.3),n(q*.53-4.7));
   vec2 lenses=q*2.34+noiseLobe*2.8;
   float arcs=abs(n(lenses)+.45*n(lenses*1.97+2.8)-.742);
   float glints=exp(-arcs*16.)*(1.-smoothstep(.16,.78,length(fwidth(q))));
   float lightBand=.41+.59*n(gravel*.012+vec2(.08*t,.069*t));
   float ledge=smoothstep(-.35,.67,N.y)*smoothstep(-665.,-429.,loc.y);
   c+=vec3(.053,.217,.246)*glints*lightBand*ledge;
   // Rust brown sediment and slate separate by slope and remain cool with depth.
   float deposits=sand*smoothstep(.37,.82,n(gravel*.038));
   c=mix(c,vec3(.187,.274,.285)*(.72+lit*.26+.25*b),deposits*.68);
   float level=sin(.108*loc.y+.1*loc.x+4.3*b);
   c*=.93+.095*level+.18*lightBand;
   c+=vec3(.006,.031,.045)*smoothstep(.04,.85,lit)*lightBand;
 }
// A graded water column puts successive terrain shelves at distinct
 // optical distances. Suppress the red channel first along a long ray.
 float distanceToLens=length(cameraPosition-loc);
 float nearShelf=smoothstep(130.,2040.,distanceToLens);
 vec3 transmittance=exp(-vec3(.97,.43,.26)*nearShelf);
 c=mix(vec3(.004,.068,.125),c,transmittance);
 float fog=smoothstep(16.,1090.,-loc.z);
 c*=.815+.24*smoothstep(-605.,-355.,loc.y);
c=mix(c,vec3(.005,.096,.161)+.016*lit,fog*.988);
 float deep=smoothstep(180.,570.,-loc.y);
 c*=mix(vec3(1.),vec3(.44,.68,.83),deep*(under==1.?1.:.46));
gl_FragColor=vec4(c,1.);}`});
let floor=mesh(base,floorGeo,floorMat);
 // Two benthic populations: eroded shelves and smaller rubble. Each is one draw call.
 for(let k=0;k<2;k++){
   const geo=new T.DodecahedronGeometry(1,k?0:1),a=geo.attributes.position;
   for(let i=0;i<a.count;i++){
     const x=a.getX(i),y=a.getY(i),z=a.getZ(i),r=1+.24*Math.cos(x*7.13+z*2.54+y*5.68);
     a.setXYZ(i,r*x+.22*y,r*y,r*z)
   }
   geo.computeVertexNormals();
   const rock=new T.InstancedMesh(geo,floorMat.clone(),k?1260:246),set=new T.Object3D,r=rng(1371+k);
   rock.material.uniforms=uniforms;
   rock.material.vertexShader=rock.material.vertexShader.replace('loc=position;no=normal;', 'loc=(instanceMatrix*vec4(position,1.)).xyz;no=normalize(mat3(instanceMatrix)*normal);').replace('modelViewMatrix*vec4(position','modelViewMatrix*vec4(loc');
   for(let i=0;i<rock.count;i++){
     let x=-380+1700*r(),z=249-864*r(),q=(k?1.8:6.3)*(1+3.4*r()**3);
     let matrixY=bed(x,z)-q*.17;
     set.position.set(x,matrixY,z);set.scale.set(q*1.38,q*(.42+.45*r()),q);
     set.rotation.set(.14*r(),r()*6.28,.23*r());set.updateMatrix();rock.setMatrixAt(i,set.matrix)
   }
   base.add(rock)
 }
const mats={},mat=color=>mats[color]??(mats[color]=new T.MeshStandardMaterial({color,roughness:.55,metalness:.14})),box=(p,x,y,z,a,b,c,m)=>mesh(p,new T.BoxGeometry(a,b,c),mat(m),x,y,z),ball=(p,x,y,z,a,b,c,m)=>{let o=mesh(p,new T.SphereGeometry(1,...vesselBallSegments(a,b,c)),mat(m),x,y,z);o.scale.set(a,b,c);return o};
function rod(p,a,b,r,m){let d=new V(...b).sub(new V(...a)),o=mesh(p,new T.CylinderGeometry(r,r,d.length(),vesselRodSegments(r)),mat(m));o.position.set(...a).addScaledVector(d,.5);o.quaternion.setFromUnitVectors(new V(0,1,0),d.normalize());return o}
let ship=group(),white=0xf2f6fa,dark=0x0a2842,orange=0xff5823,yellow=0xffb022;
ship.rotation.y=-.36;
let auvs=colors.map((color,i)=>{
 let p=group(),paint=[0xffad10,0xff5924,0xe6eaf1][i];
 ball(p,0,0,0,36,7,7,paint);ball(p,25,0,0,12,5.7,5.7,dark);
 for(let x of [-12,13])rod(p,[x,0,0],[x+3,0,0],6.9,dark);
 box(p,-26,0,0,10,22,1,paint);box(p,-26,0,0,10,1,23,paint);box(p,0,0,0,10,1,32,dark);
 rod(p,[-32,0,0],[-40,0,0],1.3,dark);box(p,-39,0,0,1.4,13,2,white);
 ball(p,33,1,3,2,2,2,white);p.rotation.y=i%2?2.87:-.36;return p
});
let hemi=new T.HemisphereLight(0xdeefff,0x7193ad,1.54);world.add(hemi);let sun=new T.DirectionalLight(0xffe2bb,3.45);sun.position.set(590,510,185);world.add(sun);
// Suspended particles move in world space. Distant motes disappear into
// blue haze, while very close ones become diffuse rather than giant discs.
const particles=new T.BufferGeometry(),ps=[],scatterSeed=rng(5610);
for(let i=0;i<8100;i++)ps.push(scatterSeed()*1930-520,-12-scatterSeed()*559,scatterSeed()*1810-535);
particles.setAttribute('position',new T.Float32BufferAttribute(ps,3));
const dust=new T.Points(particles,new T.ShaderMaterial({
 uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
 vertexShader:`
 uniform float t,cinematic,under;
 uniform vec2 resolution;
 varying float density,focus,flake,theta;
 void main(){
   float seed=fract(position.x*.362+position.z*.578);
   flake=smoothstep(.77,.99,seed);
   theta=6.28*seed+.49*sin(.38*t+position.z);
   vec3 p=position;
   p+=vec3(5.7*sin(.041*p.y+.26*t),2.18*cos(.079*p.z+.34*t),3.14*sin(p.x*.088+.091*t));
   p.y+=.56*cos(t*.37+seed*6.28)+1.5*sin(t*.117+seed*4.);
   p.xz+=flake*vec2(.87*sin(theta+t*.47),.46*cos(1.9*theta+.55*t));
   vec4 eye=modelViewMatrix*vec4(p,1.);
   gl_Position=projectionMatrix*eye;
   float z=max(1.,-eye.z);
   focus=smoothstep(3.,143.,z);
   float size=resolution.y*projectionMatrix[1][1]*(.11+.81*seed*seed)/z;
   gl_PointSize=clamp(size,1.4,8.)+(1.-focus)*5.;
   float e=.57+.43*sin(.12*p.x+.28*p.y+.76*t);
   float glow=smoothstep(24.,125.,z)*(1.-smoothstep(660.,1750.,z));
   float sheet=.58+.42*cos(.023*p.x+.038*p.y-.21*t);
   density=glow*(.23+.45*seed)*(.51+.84*e)*(.79+.21*cinematic)*(.49+.81*sheet);
   density*=mix(1.,.47+.48*pow(abs(cos(theta)),4.),flake);
   density*=1.-.44*smoothstep(80.,485.,-p.y);
   if(under<.5)density*=.63;
 }`,
 fragmentShader:`
 varying float density,focus,flake,theta;
 void main(){
    vec2 p=gl_PointCoord-.5;
    float d=max(.0,1.-dot(p,p)*4.);
    float axis=dot(p,vec2(cos(theta),sin(theta)));
    d=max(0.,d-6.*axis*axis*flake*focus);
    vec3 tint=mix(vec3(.49,.863,.958),vec3(.95,.961,.873),flake*.57);
    gl_FragColor=vec4(tint,density*d*d*(.72+.28*focus));
 }`
}));
dust.frustumCulled=false;dust.renderOrder=7;base.add(dust);
enrichVessel({T,ship,auvs,group,mesh,mat,box,ball,rod,white,dark,orange,yellow});
// Draw the forward scatter of the headlamps in 3D. The shafts
// overlap smoothly without any opaque triangle in the lecture cutaway.
const beams=auvs.map(p=>{
 const beam=mesh(p,new T.PlaneGeometry(1,1),new T.ShaderMaterial({
   uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
   vertexShader:`
     varying vec2 st;
     void main(){
       st=uv;
       vec3 P=vec3(33.1+uv.x*108.,(uv.y-.5)*(6.+51.*uv.x),0.);
       gl_Position=projectionMatrix*modelViewMatrix*vec4(P,1.);
     }`,fragmentShader:`
     varying vec2 st;
     uniform sampler2D tex;
     uniform float t;
     void main(){
       float core=abs(st.y-.5);
       float dust=texture2D(tex,vec2(.075*st.x-t*.0018,.13*st.y+.019*st.x)).r;
       float shafts=exp(-10.*core*core)*smoothstep(.0,.09,st.x);
       float bulb=exp(-st.x*16.-core*core*19.);
       float opacity=(bulb*.89+shafts*.33*(.79+.41*dust))*pow(1.-st.x,2.);
       gl_FragColor=vec4(.53,.951,1.,opacity*(1.-smoothstep(.31,.496,core)));
     }`
 }));
 beam.frustumCulled=false;beam.renderOrder=8;
 return beam;
});
gl.shadowMap.enabled=true;gl.shadowMap.type=T.PCFSoftShadowMap;
sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-172,right:172,top:154,bottom:-122,near:50,far:1500});sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00021;sun.shadow.normalBias=.18;
// Sample the existing depth pass on the displaced waves. Three allocates the
// target lazily, so resolve the texture after the shadow pass, before drawing.
uniforms.sunDepth={value:tex};
uniforms.sunMatrix={value:sun.shadow.matrix};
uniforms.useShipShadow={value:0};
surface.onBeforeRender=()=>{
 const use=ship.visible && resolutionScale>0 && sun.shadow.map;
 uniforms.useShipShadow.value=use?1:0;
 uniforms.sunDepth.value=use?use.texture:tex;
};
ship.traverse(obj=>{if(obj.isMesh&&!obj.material.transparent)obj.castShadow=obj.receiveShadow=true});
// Charcoal bridge windows respond to viewing angle and the environment.
const cabinGlass=mat(0x0c2a3d);cabinGlass.roughness=.18;cabinGlass.metalness=.42;
// A submerged shell should pick up the blue of the cutaway. Keep the
// anti-fouling paint visible when the bow lifts clear of a wave.
const antifouling=mat(0xa33621);
// Pass the same phase to the launch cradle and the caustics at the hull.
antifouling.userData.seaPhase=seaTime;
for(const id of [0x263641,0x174451,0x233b4d]){
 const skin=mats[id];if(!skin)continue;
 skin.customProgramCacheKey=()=> 'submerged-'+id;
 skin.onBeforeCompile=s=>{
  s.uniforms.timeArray=seaTime;
  s.vertexShader='varying vec3 transducerPt;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransducerPt=position;');
  s.fragmentShader='uniform float timeArray;varying vec3 transducerPt;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
   if(transducerPt.y<-8. && cameraPosition.y<0.){
      vec2 p=transducerPt.xz;
      float range=length(vViewPosition);
      float angle=1.-clamp(dot(normalize(vViewPosition),normal),0.,1.);
      float edge=smoothstep(.09,.77,angle);
      float seam=length(p);
      float seamLine=exp(-abs(seam-3.88)*2.74);
      float focus=sin(.72*p.x+.29*p.y+.86*timeArray+.5*sin(.54*p.y));
      // Diffuse light from below makes the small square elements legible.
      float unit=smoothstep(11.7,11.76,-transducerPt.y);
      float gain=${id===0x174451?'1.37':'1.'};
      float occlusion=exp(-.0048*range);
      outgoingLight*=1.+(.18+.067*focus)*occlusion;
      float raking18=sin(.635*p.x-.71*p.y+timeArray*.69+.76*focus);
      float line18=exp(-5.32*abs(raking18+.471*focus));
      outgoingLight+=vec3(.027,.127,.144)*line18*occlusion*(.29+.71*edge);
      outgoingLight+=vec3(.011,.071,.084)*occlusion*(.107+.23*focus*focus+.5*edge+.21*seamLine+.49*unit*gain);
   }
   #include <opaque_fragment>
  `);
 }
}
const runningLight=mat(0xffcc76);runningLight.emissive.set(0xffb765);
const radar=ship.getObjectByName('radar'),propellers=auvs.map(p=>p.getObjectByName('propeller'));
Object.entries(mats).forEach(([id,m])=>{
 const pilot=+id===0x1b455b,glass=m===cabinGlass||pilot||+id===0x163444,hull=+id===0xe6edf3,deck=+id===white;
 if(!glass&&!hull&&!deck)return;
 m.onBeforeCompile=shader=>{
 if(glass){
   shader.uniforms.domeTexture=uniforms.skyDome;
   shader.uniforms.sunAxis=uniforms.sunWorld;
 }
 shader.uniforms.seaPhase=seaTime;shader.uniforms.phaseDay=uniforms.day;
 shader.uniforms.stipple=uniforms.tex;
 shader.uniforms.grade=uniforms.cinematic;
 shader.vertexShader='varying vec3 plate;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nplate=position;');
 if(hull){
   // The visible wet band follows the same advected FFT swell as the
   // water surface. Replicas in the reflection pass reuse the buffers.
   Object.assign(shader.uniforms,{workingFFT:uniforms.fftField,workingSwell:uniforms.swellD,
      liveWaves:uniforms.fftOn,longWaves:uniforms.extraBands,swellGain:uniforms.waveGain,
      travelled:uniforms.route,cruising:uniforms.travel});
   const decl='varying float shellElevation;\n';
   shader.vertexShader=hullWaterline+decl+'uniform sampler2D workingFFT,workingSwell;uniform float liveWaves,longWaves,swellGain,travelled,cruising,seaPhase,grade;\n'
     +shader.vertexShader.replace('plate=position;',`plate=position;
       vec3 wPoint=(modelMatrix*vec4(position,1.)).xyz;
       vec2 pSea=wPoint.xz+travelled*vec2(.936,.352);
       float surfaceHeight=texture2D(workingFFT,pSea/448.).r*liveWaves;
       if(longWaves>.5)surfaceHeight+=texture2D(workingSwell,pSea/1600.).r;
       float windward=bowSheet(plate.x,plate.z,seaPhase)*sqrt(swellGain)*cruising*grade;
       shellElevation=abs(wPoint.y)-swellGain*surfaceHeight-1.36*windward;
     `);
   shader.fragmentShader=decl+shader.fragmentShader;
 }
 if(pilot){
   shader.vertexShader='attribute vec3 paneFrame; varying vec3 pilotFrame;\n'+shader.vertexShader.replace('plate=position;', 'plate=position; pilotFrame=vec3(paneFrame.xy/255.,paneFrame.z);');
   shader.fragmentShader='varying vec3 pilotFrame;\n'+shader.fragmentShader;
 }
 shader.fragmentShader='varying vec3 plate;uniform sampler2D stipple;uniform float seaPhase,phaseDay,grade;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 ${hull?`
 // Wrap the plate grid around the flat transom instead of stretching
 // side streaks and welds into a horizontal band across the stern.
 float transom=1.-smoothstep(-102.995,-102.958,plate.x);
 float run=mix(plate.x,plate.z-118.26,transom);
 float tide=.16*sin(run*.45)+.115*sin(run*1.48+.66*seaPhase)+.13*sin(.23*run+1.08*seaPhase);
 float wetNoise=texture2D(stipple,vec2(run*1.46,.62*plate.y)/256.).r;
 float lift=max(0.,shellElevation);
 float sprayBand=1.-smoothstep(.47,3.85,lift+.35*tide+.53*wetNoise);
 float waterMark=smoothstep(-.34,2.17,lift+tide+.36*wetNoise);
 float wet=1.-smoothstep(.57,4.8,lift+tide+1.18*(wetNoise-.5));
 vec2 sheet=vec2((run+9.*floor((plate.y+.85)/4.11))/16.3,(plate.y+.85)/4.11);
 vec2 weld=abs(fract(sheet)-.5);
 vec2 footprint=max(fwidth(sheet),vec2(.001));
 vec2 seamXY=(1.-smoothstep(vec2(.0),footprint+.005,.5-weld))*min(vec2(1.),vec2(.01,.02)/footprint);
 float seam=max(seamXY.x,seamXY.y);
 float roll=cos(6.28318*sheet.x)*cos(6.28318*sheet.y);
 float leak=exp(-8.*abs(sin(.7854*(run+46.))))*exp(-abs(plate.y-7.)*.51)*step(run,57.);
 diffuseColor.rgb*=vec3(1.,.996,.99)*(1.+.018*roll)-vec3(.036,.123,.18)*leak;
 float runOff=pow(.5+.5*sin(run*1.37+.16*sin(run*10.)),12.)*exp(-abs(plate.y-6.1)*.43);
 float bounce=.61+.351*smoothstep(0.,12.,plate.y)+.051*cos(run*.052);
 float glimmer=sin(run*.251+.32*plate.y+sin(run*1.13+seaPhase*.72)-seaPhase*1.24);
 float shimmer=.5+.5*sin(run*.59+plate.y*.48+seaPhase*1.1+sin(run*1.9+seaPhase*1.18));
 diffuseColor.rgb*=mix(vec3(.41,.56,.63),vec3(.94,.976,1.),waterMark);
 diffuseColor.rgb*=bounce*(1.-.17*wet)*(1.-.113*seam-.071*runOff+.12*shimmer*exp(-abs(plate.y-3.)*.23));
 diffuseColor.rgb+=vec3(.077,.142,.207)*(.62*shimmer+.38*glimmer)*exp(-abs(plate.y-4.)*.22);
 // Plate-to-plate colour variation, salt accumulation and gravity-driven
 // streaks under scuppers. Detail follows the hull, not the camera.
 vec2 station=vec2(run,plate.y);
 float tideBand=exp(-abs(station.y-3.9)*.22);
 float patina=texture2D(stipple,(station*vec2(.82,.133)+.5)/256.).r;
 float saltFilm=texture2D(stipple,(station*vec2(2.71,1.35)+4.)/256.).r;
 float oxide=pow(max(0.,patina-.17),3.)*smoothstep(1.,5.,station.y)*(1.-smoothstep(7.,13.,station.y));
 float plateTone=texture2D(stipple,(floor(sheet)+.5)/256.).r;
 float curtain=texture2D(stipple,(station*vec2(2.21,.081)+.5)/256.).r;
 float halo=exp(-abs(station.y-8.)*1.4)*exp(-abs(sin((station.x+46.)*.7854))*3.9)*step(station.x,56.);
 diffuseColor.rgb*=1.-.105*halo-.14*tideBand*curtain-.15*grade*oxide;
 diffuseColor.rgb*=1.+.039*(plateTone-.5)+(.027+.043*grade)*(saltFilm-.5);
 diffuseColor.rgb*=1.-vec3(.093,.284,.417)*oxide*(.45+.9*curtain);
 diffuseColor.rgb*=1.-.083*smoothstep(17.2,20.5,station.y)*step(station.x,49.);
 // Moving sea colour reflected low on the shaded side.
 float line=exp(-abs(glimmer-.72*shimmer)*4.4)*tideBand;
 totalEmissiveRadiance+=vec3(.014,.046,.065)*line*(.44+.56*grade);
 float rivulet=pow(max(0.,wetNoise),3.)*wet*waterMark;
 diffuseColor.rgb*=1.-vec3(.087,.062,.039)*rivulet;
 diffuseColor.rgb*=1.-.09*transom*exp(-abs(plate.y-7.6)*1.21);
 // The rail and workshop girders cast narrow occlusion bands even in
 // diffuse morning light. Only broad near-vertical hull panels receive them.
 float lip=exp(-abs(20.42-plate.y)*1.6)*(1.-smoothstep(45.,61.,plate.x));
 diffuseColor.rgb*=1.-.135*lip;
 // Scupper spill and chalky edges weather the shell only below fittings.
 // Fine speckle is removed past the pixel footprint.
 float hullDetail=1.-smoothstep(.09,.55,length(fwidth(station)));
 float track=texture2D(stipple,(station*vec2(6.4,.17)+.28)/256.).r;
 float runnel=smoothstep(.39,.98,track)*smoothstep(.64,.81,curtain);
 float running=exp(-abs(plate.y-5.9)*.45)*smoothstep(.63,.99,patina);
 diffuseColor.rgb*=1.-vec3(.047,.124,.159)*running-(.045+.087*hullDetail)*runnel;
 float chalk=1.-smoothstep(.09,.36,abs(lift-2.17+.15*sin(run*.53)+.34*patina));
 diffuseColor.rgb*=1.-sprayBand*.075+.081*chalk*track;
 // Tie rain streaks to the three drains in 05m even where the bow
 // flares. Back-project the station along the loft's own ruling.
 if(run>51. && run<79. && station.y>5.){
   float q=clamp(station.y/(20.5+4.*pow(max(.0,run-45.)/58.,2.)),0.,1.);
   float sheerX=48.+(run-48.)/(1.-(10.6/55.)*(1.-q));
   vec3 delta=abs(vec3(sheerX+.081*(track-.5))-vec3(63.38,69.87,76.2));
   float drain=min(delta.x,min(delta.y,delta.z));
   float trace=exp(-drain*(2.3+3.*track))*smoothstep(.39,.95,q);
   // Oxidation is concentrated at the outlet. The wet streak below is cool.
   diffuseColor.rgb*=1.-vec3(.14,.19,.236)*trace*(.79+.47*curtain);
   diffuseColor.rgb+=vec3(.003,.015,.024)*trace;
 }
 // Low-flying spray rises in a fan from the flare. The edge follows
 // live shell elevation so the wet band moves with the waterline.
 float fan17=smoothstep(52.,83.,run)*(1.-smoothstep(92.,103.,run));
 float wash17=exp(-abs(shellElevation-.72-.46*glimmer-.23*patina)*1.29);
 diffuseColor.rgb*=1.-.16*wash17;
 totalEmissiveRadiance+=vec3(.047,.137,.153)*grade*fan17*wash17*(.62+.68*saltFilm);
 float edgeBead=smoothstep(.16,.77,patina)*seam*wet*hullDetail;
 diffuseColor.rgb+=vec3(.057,.078,.092)*edgeBead;
 float prismatic=1.-smoothstep(.0,.21,abs(glimmer-.49*shimmer+.14*saltFilm));
 totalEmissiveRadiance+=vec3(.031,.097,.132)*prismatic*exp(-abs(lift-3.7)*.33)*(.34+.56*track);
 // Make the recessed coamings and their curved ends read as cast steel.
 if(plate.y>11. && plate.y<20. && run>-44. && run<51.){
    vec4 bays=abs(vec4(run)+vec4(38.,17.,-15.,-40.))-vec4(2.9,12.9,10.4,5.9);
    float bay=min(min(bays.x,bays.y),min(bays.z,bays.w));
    float surround=length(max(vec2(0.),vec2(bay,abs(plate.y-15.89)-.65)))-1.83;
    diffuseColor.rgb*=1.-.31*exp(-max(.0,surround)*3.78);
 }
 `:''}
 ${deck?`
 float shade=0.;
 for(int i=0;i<3;i++)shade+=exp(-abs(26.23+5.72*float(i)-plate.y)*1.69);
 float apron=exp(-abs(plate.y-20.52)*1.8)+exp(-abs(plate.y-42.53)*1.9);
 float brow=exp(-abs(37.65-plate.y)*.81)*smoothstep(1.,7.,plate.x);
 diffuseColor.rgb*=1.-.43*shade-.17*apron-.25*brow;
 diffuseColor.rgb+=vec3(.015,.028,.049)*shade;
 // Forward bulkhead below the visor. The scuppers leave a narrow bright
 // edge above a softer run-off track that stays planted when the ship rolls.
 if(plate.x>40.9&&plate.x<51.6&&plate.y>20.7&&plate.y<37.78){
    vec2 frame=vec2(abs(fract(plate.z/4.+.5)-.5)*4.,abs(fract((plate.y-23.58)/5.75+.5)-.5)*5.75);
    float rabbet=length(max(frame-vec2(.89,.97),vec2(0.)));
    float wetPane=exp(-abs(frame.x-.69)*4.4)*exp(-1.7*frame.y);
    // Darker paint behind projecting gallery boxes. The cast mark falls
    // slightly to port; only the vertical front panel is affected.
    vec2 box16=vec2(abs(plate.z)-mix(11.88,11.01,step(32.,plate.y)),plate.y-mix(28.48,34.26,step(32.,plate.y)));
    vec2 q16=max(abs(box16+vec2(.013,.117))-vec2(.495,.639),vec2(0.));
    diffuseColor.rgb*=1.-.34*exp(-length(q16)*5.71);
    float rain=texture2D(stipple,(plate.zy*vec2(4.82,.141)+.5)/256.).r;
    diffuseColor.rgb*=1.-.294*exp(-rabbet*3.8)-.085*wetPane-.08*rain;
    float ledge=exp(-abs(fract((plate.y-25.88)/5.76+.5)-.5)*3.95);
    diffuseColor.rgb*=1.-.14*ledge;
 }
 float finish=texture2D(stipple,(.14*plate.xz+.36*plate.y+2.75)/256.).r;
 diffuseColor.rgb*=.965+.066*finish;
 // Contact occlusion at sill and corridor edges; suppress corner shading
 // outside the superstructure, where the same paint occurs on railings.
 if(plate.y>20.52 && plate.y<37.77 && abs(plate.z)>13.93 && plate.x>-25. && plate.x<48.){
    vec2 win=abs(fract((plate.xy-vec2(-21.,23.59))/vec2(5.46,5.75)+.5)-.5)*vec2(5.46,5.75);
    float corner=length(max(win-vec2(.84,1.13),vec2(0.)));
    diffuseColor.rgb*=1.-.25*exp(-corner*2.62);
    float soot=texture2D(stipple,(plate.xy*vec2(1.43,.16)+3.2)/256.).r;
    diffuseColor.rgb*=.976+.067*(soot-.5);
 }
 `:''}
 ${glass?`
 // Fixed pane indices keep lights stable as the camera passes the ship.
 float cabin=(abs(plate.z)>13.5?floor((plate.x+23.73)/5.46):floor(plate.z/4.+.5))
     +floor((plate.y-20.5)/5.75)*47.+step(0.,plate.z)*53.;
 float bright=fract(sin(cabin*197.1)*935.42);
 float blind=fract((plate.y-20.5)/5.75);
 if(phaseDay==2. && bright>.723 && plate.y>21. && plate.y<37.){
   float shade=1.-smoothstep(.49,.54,blind)*smoothstep(.72,.9,bright);
   totalEmissiveRadiance+=vec3(1.22,.56,.175)*(.23+.44*bright)*(.21+.79*shade);
 }
 `:''}
 `)
 if(hull){
   shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
     #include <roughnessmap_fragment>
     roughnessFactor=clamp(.491+.11*(saltFilm-.5)-.146*tideBand-.21*wet,.129,.68);
   `).replace('#include <normal_fragment_maps>',`
     #include <normal_fragment_maps>
     vec2 panelSlope=sin(sheet*6.283185)*(.023+.012*grade);
     vec3 gradX=dFdx(vViewPosition),gradY=dFdy(vViewPosition);
     vec3 localTilt=normalize(gradX+vec3(.00001))*panelSlope.x+normalize(gradY+vec3(.00001))*panelSlope.y;
     normal=normalize(normal+localTilt*max(.0,1.-seam));
   `);
 }
 // Project each pane's reflected ray into the same panoramic sky used by
 // the sea, then add the horizon and low-angle water bounce in linear light.
 if(glass){
   shader.fragmentShader='uniform sampler2D domeTexture;uniform vec3 sunAxis;\n'+
    shader.fragmentShader.replace('#include <opaque_fragment>',`
     vec3 sight=normalize(vViewPosition);
     vec3 ray=inverseTransformDirection(reflect(-sight,normal),viewMatrix);
     float isBridge=${pilot?'1.':'0.'};
     // Each pane carries its own corner coordinates and permanent index
     // from Blender. A tilted mullion and its reflection now move together.
     vec3 panel=${pilot?'pilotFrame':'vec3(.5,.5,cabin)'};
     float v=panel.y,pane=panel.x;
     float bend=(pane-.5)*.042*isBridge;
     float az=atan(ray.z*sunAxis.x-ray.x*sunAxis.z,dot(ray.xz,sunAxis.xz));
     float domeOffset=phaseDay==0.?.61:phaseDay==1.?.6:.647;
     float windowDistort=texture2D(stipple,(vec2(panel.z,5.7)+.5)/256.).r-.5;
     float elevation=ray.y+bend+.015*windowDistort;
     vec2 st=vec2(domeOffset+az*.159155+isBridge*.004*(1.-v),.004+asin(clamp(abs(elevation),.0,.996))*.75);
     vec3 skyRGB=texture2D(domeTexture,st,1.65).rgb;
     float face=clamp(dot(sight,normal),0.,1.);
     float filmLight=.24+.62*pow(1.-face,4.);
     float windowHue=fract(sin(panel.z*7.733)*38.716);
     float gutter=1.-smoothstep(.003,.074,min(pane,1.-pane));
     filmLight*=1.+isBridge*(.42*(windowHue-.5)-.52*gutter);
     vec3 seaRGB=vec3(.018,.067,.10)+skyRGB*skyRGB*vec3(.19,.244,.26);
     vec3 env=mix(seaRGB,skyRGB*skyRGB,smoothstep(-.08,.037,elevation));
     float gleam=pow(max(0.,dot(ray,sunAxis)),82.);
     vec3 tint=phaseDay==2.?vec3(1.,.63,.57):phaseDay==1.?vec3(.74,.92,1.):vec3(1.,.92,.83);
     float sill=mix(.28,1.,smoothstep(.035,.78,v))*(1.-.34*smoothstep(.87,.99,v));
     float salt=smoothstep(.47,.94,fract(sin(panel.z*13.)*134.63));
     sill*=1.+.17*salt;
     env+=vec3(.049,.139,.159)*smoothstep(.34,.89,v)*isBridge;
     float cloudLine=smoothstep(.31,.45,v-.25*ray.x+.024*windowHue);
     env+=tint*(.09+.063*cloudLine)*isBridge*smoothstep(.087,.91,v);
     if(isBridge>.5){
       // Put the rubber gasket on the glass and the blind behind it.
       float border=min(min(pane,1.-pane),min(v,1.-v));
       float footprint=clamp(fwidth(border),.002,.04);
       float seal=1.-smoothstep(.019-footprint,.019+footprint,border);
       float inside=v+.092*sight.y/max(.47,face);
       float blinds=1.-smoothstep(.012,.053,abs(inside-.792-.054*windowHue));
       env*=1.-.49*seal;
       env+=tint*pow(max(0.,dot(ray,sunAxis)),413.)*(.41+.36*windowHue)*(1.-seal);
       env*=1.-.14*blinds;
       // Each forward pane carries a swept wiper arc. Salt on the
       // unswept margin broadens the reflected horizon line.
       float rake=length(vec2((pane-.171)*.81,v-.063));
       float arc=smoothstep(.064,.139,rake)*(1.-smoothstep(.79,.87,rake));
       arc*=smoothstep(.025,.19,v)*smoothstep(.0,.04,pane);
       vec2 stripes=vec2(42.*pane+24.13*panel.z,.71*v+.17*sin(6.28*pane));
       float beading=texture2D(stipple,(stripes+.5)/256.).r;
       float detail=1.-smoothstep(.013,.18,length(fwidth(panel.xy)));
       float swept=step(13.5,panel.z)*(1.-step(23.5,panel.z));
       float unwashed=.53*(1.-swept*arc)+.47*seal;
       float rainEdge=exp(-abs(rake-.838)*58.)*swept;
       env+=vec3(.051,.103,.107)*rainEdge*detail;
       // Reduced front-facing reflectance preserves the silhouettes of
       // the real helm, blinds and instrument pods behind the windshield.
       filmLight*=1.-.17*face*detail;
       env+=vec3(.082,.092,.095)*beading*unwashed*detail;
       float fringe=exp(-abs(elevation)*22.);
       env+=tint*fringe*(.33+.18*windowDistort)*(1.-seal);
       float scud=texture2D(stipple,(vec2(az*5.8+seaPhase*.045,elevation*51.)+.5)/256.).r;
       env*=1.+.28*(scud-.5);
       // Secondary image from the inner interface of laminated glass.
       // Bounded lateral displacement is largest at oblique incidence.
       float sine=sqrt(max(.0,1.-face*face))/1.47;
       float offset=.032*sine/sqrt(max(.31,1.-sine*sine));
       vec2 refractUV=st+offset*vec2(.17*ray.x+.055*(pane-.5),.23*ray.y+.094);
       vec3 inner=texture2D(domeTexture,refractUV,1.76).rgb;
       vec3 ghost=inner*inner*vec3(.67,.93,1.);
       env=mix(env,ghost,.128*(1.-seal)*smoothstep(.024,.36,elevation));
       float innerRim=1.-smoothstep(.018,.047+footprint,abs(border-.041-offset));
       float clear=smoothstep(.1,.44,border)*face;
       env*=1.-.17*innerRim*detail;
       // A frontal ray sees the bridge instruments and ceiling lights.
       diffuseColor.a=clamp(.428+.454*(1.-face)+.32*seal+.067*unwashed
           +.081*innerRim-.063*clear,.36,.95);
       // Cool sky and warm binnacle reflection separate as the camera
       // rounds the bridge. Keep the beam below the shade cut-off.
       float cabinBounce=exp(-6.2*abs(inside-.49-.095*windowDistort))*
                         smoothstep(.07,.53,face)*(1.-seal)*detail;
       float humid=texture2D(stipple,(vec2(9.3*pane+panel.z*5.2,4.16*v)+.5)/256.).r;
       env+=vec3(.045,.076,.078)*cabinBounce*humid*grade;
       env*=1.+.16*grade*(humid-.5)*unwashed;
       diffuseColor.a=clamp(diffuseColor.a-.079*face*detail*(1.-seal),.28,.95);
       float night=step(1.5,phaseDay);
       outgoingLight+=vec3(.008,.048,.051)*night*smoothstep(.48,.65,windowHue)*(1.-v);
       // The overhang occludes a narrow wedge of sky at each mullion.
       float hood=smoothstep(.704,.993,v+.051*windowDistort);
       float halo=exp(-52.*abs(elevation-.043-.012*windowDistort));
       env+=vec3(.158,.219,.29)*smoothstep(.44,.98,v)*(.35+.65*windowHue);
       env+=vec3(.129,.198,.216)*halo*(1.-seal)*(.43+.57*face);
       env*=1.-hood*(.31+.17*seal);
       outgoingLight*=1.-.21*hood*(1.-night);
       // A broad polarising strip under the brow with a fine silver lip,
       // allowing the seat backs and throttle levers to show through it.
       // Raked glass catches a second image of the distant white
       // cloud bank. The chief-ray offset is unique for each window,
       // but constant throughout a camera sweep.
       float facet17=fract(sin((panel.z+7.23)*4.815)*137.92);
       float slant17=ray.y+(.056+.06*facet17)*(pane-.5)+.112*ray.x+.031*(facet17-.5);
       float roll17=smoothstep(-.09,.03,slant17)*(1.-smoothstep(.13,.27,slant17));
       float glow17=roll17*detail*(1.-seal)*(.24+.76*face);
       env+=vec3(.083,.142,.183)*glow17*(.44+.71*facet17);
       filmLight*=.92+.26*facet17;
       // Short-range wedge through the demisted forward windshield.
       // Lights on the overhead track and seats keep independent depth.
       float clear18=smoothstep(.36,.85,face)*smoothstep(.018,.095,border)*swept;
       float heater=exp(-210.*(v-.174)*(v-.174))*clear18;
       diffuseColor.a-=.073*clear18*(1.-seal);
       env*=1.-.17*clear18;
       env+=vec3(.036,.046,.033)*heater*humid;
       float brow16=smoothstep(.69,.79,v);
       float lip16=exp(-abs(.725-v)*117.)*detail;
       env*=mix(vec3(1.),vec3(.72,.86,.91),.79*brow16*detail);
       env+=vec3(.025,.038,.041)*lip16*(1.-seal);
       float polar16=smoothstep(.28,.42,v)*(1.-smoothstep(.51,.69,v));
       diffuseColor.a=clamp(diffuseColor.a+.048*hood-.039*polar16*detail*face,.24,.95);
     }
     // Sun blinds are set independently per cabin.
     if(${+id===0x163444?'true':'false'}){
       // Solid shades, set back behind the glazing, already supply the
       // occlusion. At oblique angles the glass itself dominates.
       diffuseColor.a=clamp(.37+.48*pow(1.-face,2.)+.067*bright,.37,.91);
       filmLight*=1.19;
     }else if(plate.y>21. && plate.y<37. && abs(plate.z)>13.5 && bright>.55){
       float slat=smoothstep(.48+.12*(1.-bright),.52+.12*(1.-bright),blind);
       env+=vec3(.23,.28,.29)*slat;
     }
     float rimSky=smoothstep(-.071,.09,elevation);
     float nearLine=.27*exp(-abs(elevation)*29.);
     vec3 mirrored=(env+.33*gleam+nearLine)*tint;
     outgoingLight+=mirrored*filmLight*mix(.49+.37*bright,sill*1.94,isBridge);
     outgoingLight+=vec3(.009,.035,.049)*rimSky*(.48+.59*bright);
     #include <opaque_fragment>
    `)
 }
 };m.customProgramCacheKey=()=>id
});
// Dappled illumination follows the moving vehicle, with a cool rim and
// warmer paint in the centre. No change to the acoustic coordinates.
for(const hue of [0xffad10,0xff5924,0xe6eaf1]){
 const paint=mat(hue);
 paint.roughness=.32;
 paint.onBeforeCompile=shader=>{
  shader.uniforms.waterTime=seaTime;
  shader.uniforms.waterNoise=uniforms.tex;
  shader.vertexShader='varying vec3 skin;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nskin=position;');
  shader.fragmentShader='varying vec3 skin;uniform float waterTime;uniform sampler2D waterNoise;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec2 q=vec2(skin.x+.65*skin.y,skin.z-.5*skin.y)*.166+vec2(.65,-.51)*waterTime;
    float ribbons=texture2D(waterNoise,(q+3.17)/256.).r+.38*texture2D(waterNoise,(q*2.5-vec2(.25*waterTime,0.))/256.).r;
    float flicker=exp(-abs(ribbons-.63)*16.);
    float rim=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.);
    float upper=smoothstep(-6.,6.,skin.y);
    // Diffuse fill and attenuation depend on the water path in front
    // of the painted vehicle, not the size of the viewport.
    float reach=length(vViewPosition);
    float remote=smoothstep(120.,1600.,reach);
    vec3 falloff=exp(-vec3(.39,.154,.068)*remote);
    outgoingLight=outgoingLight*falloff+vec3(.018,.074,.112)*(1.-falloff);
    outgoingLight*=vec3(.927,.993,1.)*(.92+upper*.17);
    float lensBand=1.-smoothstep(.012,.096,abs(ribbons-.64));
    outgoingLight+=vec3(.024,.059,.071)*lensBand*upper*(1.-remote);
    outgoingLight+=vec3(.014,.13,.18)*(.48+upper)*rim+vec3(.072,.139,.163)*flicker*upper;
    #include <opaque_fragment>
  `)
 }
}
// Static metalwork is sorted once into large islands and fine fittings.
 // Hold the last state in a narrow threshold band to avoid camera jitter.
const lengthFactor=ship.userData.blenderAsset?.scaleX||1;
const vesselLod=[],lodTriangles=[0,0,0];
ship.traverse(o=>{
 const g=o.geometry;if(!o.isMesh||!g)return;
 const full=g.index?.count??g.attributes.position.count;
 lodTriangles[0]+=(g.userData.coarseCount??full)/3;
 lodTriangles[1]+=(g.userData.midCount??full)/3;
 lodTriangles[2]+=full/3
});
ship.traverse(o=>{let g=o.geometry;if(g?.userData.coarseCount!=null&&g.userData.coarseCount<g.index.count)vesselLod.push(g)});
let shipTier=2;
function detailRange(level){
 if(level===shipTier)return;
 shipTier=level;
 for(const g of vesselLod)g.setDrawRange(0,level===0?g.userData.coarseCount:level===1?g.userData.midCount:g.index.count);
}
// Paint gets non-uniform roughness, contact shadows and highlights in
// material space without a screen-sized post-processing pass.
for(const id of [0xcb311d,0xd62c1d,0x737f84,0x548b84,0x718795,0x466072,0xc9d7de,0x9cabb5,0x004098]){
 const m=mats[id];if(!m)continue;
 const deck=id===0x737f84||id===0x548b84;
 const alloy=[0x718795,0x466072,0xc9d7de,0x9cabb5].includes(id);
 const stack=id===0x004098;
 if(alloy){m.metalness=.48;m.roughness=.27}
 if(deck){m.metalness=.12;m.roughness=.58}
 m.onBeforeCompile=s=>{
   s.uniforms.dustMap=uniforms.tex;
   s.uniforms.steelLight=uniforms.sunWorld;
   if(deck){
     s.uniforms.skyImage=uniforms.skyDome;
     s.uniforms.skyGrade=uniforms.day;
     s.fragmentShader='uniform sampler2D skyImage;uniform float skyGrade;\n'+s.fragmentShader;
   }
   s.fragmentShader='uniform vec3 steelLight;\n'+s.fragmentShader;
   s.vertexShader='varying vec3 workP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n workP=position;');
   s.fragmentShader='varying vec3 workP;uniform sampler2D dustMap;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
     vec2 uvP=workP.xz+workP.y*vec2(.36,.91);
     float grain=texture2D(dustMap,(2.28*uvP+.5)/256.).r;
     float seaSalt=texture2D(dustMap,(.18*uvP+.5)/256.).r;
     diffuseColor.rgb*=.91+.093*grain+.086*seaSalt;
     ${deck?`
       vec2 panel=uvP/vec2(12.31,3.6);
       vec2 seam=abs(fract(panel+.5)-.5);
       vec2 w=max(fwidth(panel),vec2(.0001));
       vec2 joint=(1.-smoothstep(vec2(.0),w+.006,seam))*min(vec2(1.),.015/w);
       diffuseColor.rgb*=1.-.164*max(joint.x,joint.y);
       float walkway=abs(workP.z);
       float rainField=texture2D(dustMap,(workP.xz*vec2(.351,.887)+.41)/256.).r;
       float glaze=smoothstep(.474,.679,.69*rainField+.31*seaSalt);
       float rivet=max(joint.x,joint.y);
       float pool=clamp(glaze*(1.-.51*rivet),0.,1.);
       diffuseColor.rgb*=1.-vec3(.167,.121,.093)*pool;
       // Footing shadows, lap joints and rivulets beneath both bridge rails.
       if(workP.y>24.4&&workP.y<33.8){
          float high=step(29.,workP.y);
          float railDist=abs(walkway-mix(16.47,15.45,high));
          float endDist=abs(workP.x-mix(50.7,45.69,high));
          float margin=min(railDist,endDist);
          float strip=smoothstep(-6.,1.,margin-abs(walkway-14.));
          float drop=exp(-4.89*margin)*strip;
          float leach=exp(-4.22*abs(margin-.423-.081*grain))*strip;
          float beads=smoothstep(.3,.78,.57*rainField+.43*grain);
          diffuseColor.rgb*=1.-.31*drop-.139*leach*beads;
          diffuseColor.rgb+=vec3(.017,.048,.067)*leach*beads;
          pool=clamp(pool+.442*leach*beads,0.,1.);
          // Every rail foot and sill casts a local contact occlusion
          // patch. Tie locations to Blender collection 05p.
          float spacing17=mix(1.49,3.25,high);
          float pitch17=(mix(16.47,15.45,high)-walkway)/spacing17;
          float zfoot17=abs(pitch17-clamp(floor(pitch17+.5),0.,3.))*spacing17;
          float shoe17=exp(-4.72*length(vec2(zfoot17,endDist)));
          float sill17=exp(-2.4*length(max(vec2(0.),abs(vec2(workP.x-45.68,walkway-6.))-vec2(.23,1.12))));
          diffuseColor.rgb*=1.-.56*shoe17-.31*sill17*(1.-high);
          // The lower gallery lies underneath the bridge wing. A thin strip
          // of water stays behind each foot, leaving dry gaps at the sill.
          vec2 reach18=vec2(.26+.62*rainField,.13+.09*seaSalt);
          float streak18=exp(-dot(vec2(endDist,zfoot17)/reach18,vec2(endDist,zfoot17)/reach18));
          float dark18=smoothstep(.37,.82,rainField+.36*grain)*streak18;
          pool=clamp(pool+.78*dark18-.37*sill17,0.,1.);
          diffuseColor.rgb*=1.-.24*dark18-.165*exp(-1.85*abs(endDist-.061));
       }
       float pitch=abs(fract((workP.x-46.66)/3.15+.5)-.5);
       float darken=1.-smoothstep(.02,.034,pitch);
       float limit=1.-smoothstep(.06,.47,length(fwidth(uvP)));
       float grit=texture2D(dustMap,(uvP*19.+.2)/256.).r;
       diffuseColor.rgb*=1.+limit*(.15*(grit-.5)-.083*darken);
       // Soft contact beneath winches, davits, and the raised circular cover.
       if(workP.x>50.&&workP.y<25.){
          vec2 q=vec2(workP.x,walkway);
          float radius=abs(length(q-vec2(69.,0.))-7.76);
          float deckShade=.43*exp(-radius*1.67);
          float railWidth=18.*(1.-pow(max(0.,q.x-44.)/59.,1.86));
          float runoff=exp(-1.7*abs(railWidth-.43-walkway));
          vec3 dx=abs(vec3(q.x)-vec3(63.38,69.87,76.2));
          float grate=min(dx.x,min(dx.y,dx.z));
          float drain=exp(-2.21*length(max(vec2(.0),vec2(grate-.52,abs(railWidth-1.03-walkway)-.29))));
          pool=clamp(pool+.69*drain+.34*runoff,.0,1.);
          deckShade+=.258*drain+.11*runoff;
          deckShade+=.274*exp(-1.48*length(max(vec2(0.),abs(q-vec2(51.76,5.86))-vec2(.44,.92))));
          deckShade+=.23*exp(-.53*abs(length(q-vec2(56.,14.))-1.52));
          deckShade+=.28*exp(-.57*length(max(vec2(0.),abs(q-vec2(80.,4.7))-vec2(2.91))));
          deckShade+=.22*exp(-.56*abs(workP.x-51.));
          vec2 stairFoot=abs(q-vec2(55.43,10.))-vec2(3.96,1.79);
          deckShade+=.31*exp(-1.27*length(max(vec2(0.),stairFoot)));
          // Scuff marks follow both access ways, preserving the yellow
          // perimeter of the science hatch in glancing light.
          vec2 local17=q-vec2(59.797,10.);
          float heel17=exp(-5.6*length(vec2(local17.x,abs(local17.y)-1.8)));
          float patch17=exp(-.89*((local17.x-.76)*(local17.x-.76)/1.7956)-.89*(local17.y*local17.y/1.5376));
          diffuseColor.rgb*=1.-.54*heel17;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.25,.223,.19),
                              .33*patch17*smoothstep(.28,.78,grain+.17*rainField));
          float boots=exp(-.43*abs(walkway-9.62))*smoothstep(56.,62.,q.x);
          diffuseColor.rgb*=1.+.136*boots*(.39+grain);
          diffuseColor.rgb*=1.-clamp(deckShade,.0,.63);
          // Amber safety perimeter just outside the grey coaming.
          float dist=length(q-vec2(69.,0.));
          float width=clamp(fwidth(dist),.014,.39);
          float stripe=1.-smoothstep(.078-width,.078+width,abs(dist-8.31));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.906,.62,.104),stripe*.84*(1.-smoothstep(.1,.41,width)));
          // A five metre transverse teaching gauge. Local Z is unscaled
          // at the full-size ship. Each two model units span one metre.
          if(workP.y<21.1 && workP.x>57. && workP.x<60.){
             float ax=workP.x-58.21;
             float dz=workP.z+5.;
             float aa=clamp(fwidth(workP.z)*.58,.008,.131);
             float gate=(1.-smoothstep(.219-aa,.219+aa,abs(ax)))*(1.-smoothstep(5.-aa,5.+aa,walkway));
             float minor=abs(fract(dz*2.5+.5)-.5)*.4;
             float tick=(1.-smoothstep(.019-aa,.019+aa,minor))*smoothstep(.004,.017,ax);
             float border=(1.-smoothstep(.046-aa,.046+aa,abs(mod(dz+1.,2.)-1.)));
             float b=(.5+.5*smoothstep(-aa,aa,sin(1.570796*dz)))-.5;
             vec3 val=mix(vec3(.021,.036,.05),vec3(.87,.864,.786),2.*b);
             val=mix(val,vec3(1.,.562,.034),max(.91*tick,border));
             diffuseColor.rgb=mix(diffuseColor.rgb,val,gate*.91*(1.-smoothstep(.048,.115,aa)));
          }
       }
       float line=exp(-abs(walkway-15.42)*1.32);
       diffuseColor.rgb*=1.-.11*line;
       if(workP.x<-44.){
         float base=length(vec2((workP.x+81.)*.67,walkway-8.4));
         float shade=1.-smoothstep(3.3,6.,base);
         shade+=1.-smoothstep(1.7,4.7,length(vec2(workP.x+60.,walkway-13.)));
         shade+=1.-smoothstep(1.7,5.1,length(vec2(workP.x+72.,walkway)));
         diffuseColor.rgb*=1.-.36*min(shade,1.);
       }
     `:`diffuseColor.rgb*=.983+.04*cos(workP.y*1.38)*grain;`}
   `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
     roughnessFactor=clamp(roughnessFactor+.163*(grain-.5)-.143*seaSalt,.19,.76);
     ${deck?'roughnessFactor=mix(roughnessFactor,.114+.098*grain,pool);':''}`)
   .replace('#include <opaque_fragment>',`
     vec3 rayEnv=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
     float top=smoothstep(-.073,.084,rayEnv.y);
     float sunspot=pow(max(.0,dot(rayEnv,steelLight)),87.);
     float sheen=pow(1.-clamp(dot(normalize(vViewPosition),normal),.0,1.),4.);
     vec3 environment=mix(vec3(.021,.087,.124),vec3(.51,.69,.82),top);
     environment+=vec3(.46,.46,.427)*exp(-abs(rayEnv.y)*29.);
     environment+=vec3(.95,.86,.59)*sunspot*1.17;
     ${alloy?`outgoingLight+=environment*(.197+.21*sheen)*(.81+.31*grain);`:
       deck?`
       // A wet surface reflects the same equirectangular sky as the sea.
       // Use a broad lobe where anti-slip coating remains exposed.
       float bearing=atan(rayEnv.z*steelLight.x-rayEnv.x*steelLight.z,dot(rayEnv.xz,steelLight.xz));
       float yaw0=skyGrade==0.?.61:skyGrade==1.?.6:.647;
       vec2 st=vec2(yaw0+bearing*.159155,.004+asin(clamp(rayEnv.y,.0,.993))*.75);
       vec3 sky=texture2D(skyImage,st,3.7-1.7*pool).rgb;
       environment=mix(environment,sky*sky,top*(.47+.42*pool));
       float lobes=pow(max(0.,dot(rayEnv,steelLight)),184.);
       environment+=vec3(.954,.839,.683)*lobes;
       // Grazing blue reflected by puddles is sharper than the rough
       // anti-slip coating. Avoid a uniform mirrored coat over the deck.
       float fresnel18=.021+.91*sheen;
       outgoingLight+=environment*((.012+.114*sheen)*(.34+.76*pool)+
          fresnel18*(.186+.11*grain)*pool*pool);`:
       stack?`outgoingLight*=.92+.12*seaSalt;
       outgoingLight+=environment*(.006+.05*sheen);`:
       `outgoingLight+=environment*(.016+.17*sheen)*(.73+.41*seaSalt);`}
     #include <opaque_fragment>
   `)
 };
 m.customProgramCacheKey=()=>deck?'working-deck':alloy?'brushed-metal':stack?'blue-enamel':'crane-paint'
}
const mirror=new T.WebGLRenderTarget(1280,720,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter}),mirrorScene=new T.Scene(),mirrorShip=ship.clone();const reflectedSky=new T.HemisphereLight(0x6683aa,0xefffff,2.7);
mirrorScene.add(mirrorShip,reflectedSky);mirrorShip.scale.y=-1;const shoreMirror=createShoreMirror(T,mirrorScene);const mirrorRadar=mirrorShip.getObjectByName('radar');
uniforms.resolution={value:new T.Vector2()};uniforms.reflected={value:mirror.texture};
const immersion=crossingLayer(T,world,uniforms);
const spray=makeBowSpray(T,world,uniforms,rng(760));
const aeration=makeBubbleWake(T,world,uniforms,rng(304318));
// A small school above the canyon, animated in world coordinates.
const swimmer=new T.BufferGeometry(),coords=[];
for(let tri of [[0,1,2],[0,2,3],[0,3,4],[0,4,1],[1,5,2],[2,5,3],[3,5,4],[4,5,1],[5,6,7]]){
 for(let j of tri)coords.push(...[[4,0,0],[1,1.15,0],[1,0,.72],[1,-1.1,0],[1,0,-.72],[-3,0,0],[-4.6,1.26,0],[-4.6,-1.26,0]][j])
}
swimmer.setAttribute('position',new T.Float32BufferAttribute(coords,3));swimmer.computeVertexNormals();
const school=new T.InstancedMesh(swimmer,new T.MeshLambertMaterial({color:0x256078,side:T.DoubleSide,transparent:true,opacity:.63}),56),temp=new T.Object3D;
school.frustumCulled=false;base.add(school);
const fishes=Array.from({length:56},()=>[random()*180,random()*55,random()*90,random()*.8+.48]);
const scatter=mesh(world,new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,depthTest:false,vertexShader:sky.material.vertexShader,fragmentShader:lib+`
varying vec2 v;
void main(){
 float depth=1.-v.y;float y=under>.5?depth:depth-.29;
 vec3 incident=mat3(viewMatrix)*sunWorld;
 float x=(v.x-sun)/(1.+y*.66)+sun+y*incident.x*.37+sin(v.x*6.+t*.16)*.021;
 float folds=n(vec2(17.*x+t*.065,y+t*.084));
 x+=.018*(folds-.5)+.0024*sin(34.*x+y*7.+t*.42);
 float streak=f(vec2(x*47.,t*.08))*.56+.44*n(vec2(x*126.,t*.1));
 float sunGlow=exp(-abs(x-sun)*4.);
 float fade=under>.5?1.:smoothstep(.0,.09,y);
 float ripple=n(vec2(197.*x+t*.056,3.21*y-t*.115))*.55+.45*n(vec2(x*321.,y*2.3+t*.17));
 float ray=smoothstep(.09,.88,streak)*(.83+.42*ripple);
 ray*=.63+.77*folds;
 float power=(.58+.131*cinematic)*exp(-max(0.,y)*3.49)*(.26+sunGlow)*(.46*ray+.36*ray*ray+.11)*(day==2.?.61:1.);
 power+=.066*exp(-2.4*max(0.,y))*smoothstep(.46,.9,ripple)*sunGlow;
 float range=under==1.?clamp((-cameraPosition.y-18.)/340.,.0,1.):0.;
 vec3 filtered=mix(vec3(.24,.91,1.),sunlightColor(),.28)*exp(-vec3(2.9,.94,.24)*range);
 vec3 dustTint=vec3(.016,.147,.209);
 // A column of shallow water keeps its blue cast all the way to
 // the acoustic dome. Integrate daylight only in the immersed view.
 vec3 mist=vec3(0.);
 if(under==1.){
   vec3 sight=skyDir(v);
   mist=downLight(cameraPosition,sight);
   power*=.84;
   // A broad penumbra follows the hull in the underwater shot. Until
   // the lens clears its beam, shafts cannot pass through the deck.
   if(wetLens>.5){
     float along=max(0.,(-8.7-cameraPosition.y)/max(.002,sight.y));
     vec2 hit=cameraPosition.xz+along*sight.xz-vec2(shipX,shipZ);
     vec2 local=mat2(.936,-.352,.352,.936)*hit;
     float open=1.-smoothstep(87.,108.,abs(local.x));
     float width=halfBreadth(local.x/1.007963);
     float blocked=open*(1.-smoothstep(width-6.,width+4.7,abs(local.y)));
     blocked*=smoothstep(.004,.27,sight.y)*smoothstep(7.,18.,-cameraPosition.y);
     power*=1.-.89*blocked;
     mist*=1.-.63*blocked;
   }
 }
 float lens=wetLens*(.119+.082*ray);
 float fogWeight=clamp(mist.g*.82,.0,.20);
 float coverage=min(.91,lens+fade*power*(1.-lens)+fogWeight);
 // This layer uses straight alpha. Convert the integrated scattered
 // radiance exactly once so distant shafts do not disappear twice.
 vec3 radiance=filtered*power*fade+dustTint*lens;
 if(under==1.){
   // Fade the blue veil against the near side of the acoustic fairing;
   // keep the deeper water legible during projection.
   float keelClose=wetLens*(1.-smoothstep(18.,96.,-cameraPosition.y));
   coverage*=1.-.093*keelClose;
   radiance+=vec3(.009,.055,.083)*(.29+.71*range);
 }
 gl_FragColor=vec4(radiance+mist*.68/max(.05,coverage),coverage);
}`}));
scatter.renderOrder=9;scatter.frustumCulled=false;
// A teaching overlay in local keel coordinates. Fronts stay attached to the
// transducer during the camera pass. The geometric scale is illustrative.
const pingRings=[];
for(let i=0;i<3;i++){
 const dish=new T.RingGeometry(.975,1,144);
 const matRing=new T.MeshBasicMaterial({color:0x92fff6,side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
 const ring=mesh(ship,dish,matRing,0,-11.9,0);ring.rotation.x=-Math.PI/2;ring.visible=false;pingRings.push(ring)
}
let seaState=1,resolutionScale=2,adaptive=1;let yaw=0,pitch=0,mag=1,W=0,H=0,sy=1,scale=1;
const shots=researchCamera(),coastCam=coastCamera();
let land=null,previousDay=0,previousBasin=1;
function coast(i){
 if(!document.body.classList.contains('onCampus')){
   previousDay=lightMode;previousBasin=pelagic.value;
   document.body.classList.add('onCampus');
   pelagic.value=0;$('basin').textContent='近岸';
   light(1);lastSky=1
 }
 coastCam.select(i);
 for(const [j,k] of ['campusOpen','coastShip'].entries())$(k).setAttribute('aria-pressed',String(i===j));
 $('hint').textContent='西海岸校区东门　 /　海军路与岸线为示意 · 拖动观察 · 滚轮缩放';
 rev++
}
function leaveCoast(){
 if(document.body.classList.contains('onCampus')){
   document.body.classList.remove('onCampus');
   coastCam.exit();
   $('campusOpen').setAttribute('aria-pressed','false');$('coastShip').setAttribute('aria-pressed','false');
   pelagic.value=previousBasin;$('basin').textContent=pelagic.value?'远洋':'近岸';
   light(previousDay);lastSky=previousDay;rev++
 }
}
const weather=document.createElement('canvas');
weather.className='weatherFade';weather.hidden=true;$('gl').after(weather);
let lastSky=-1,fadeAnimation=null;
function dissolve(time){
 if(lastSky<0||lastSky===lightMode||film>=0||window.cleanFeed||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 let scene=$('gl');
 weather.width=scene.width;weather.height=scene.height;
 weather.getContext('2d').drawImage(scene,0,0);
 fadeAnimation?.cancel();weather.hidden=false;
 fadeAnimation=weather.animate([{opacity:1},{opacity:0}],{duration:770,easing:'cubic-bezier(.42,0,.25,1)'});
 fadeAnimation.onfinish=()=>{weather.hidden=true;weather.width=1;weather.height=1}
}
function resetCam(){leaveCoast();yaw=0;pitch=0;mag=1;shots.select(0,true)}
function project(x,y,z=0){let a=new V(x,y*sy,z).project(cam);return [(a.x+1)*W/2,(1-a.y)*H/2]}
function unproject(u,v){let p=new V(2*u/W-1,1-2*v/H,.5).unproject(cam),q=p.sub(cam.position).normalize(),a=cam.position.clone().addScaledVector(q,-cam.position.z/q.z);return [a.x,-a.y/sy]}
let lensProfile=null;
function waterline(u){
 if(!fft.available||uniforms.fftOn.value<.5){
    const t=seaTime.value;
    return .025*Math.sin(6.63*u-1.4*t)+.011*Math.sin(32.*u+4.1*t)+.004*Math.cos(93.*u-6.38*t)
 }
 const line=lensProfile??=fft.waveStrip(cam);
 const i=Math.max(0,Math.min(1,u))*(line.length-1),a=Math.min(line.length-2,Math.floor(i));
 return line[a]+(i-a)*(line[a+1]-line[a])
}
function paint(c,w,h,time,below,close){
 lensProfile=null;
 const coastal=coastCam.enabled&&!below;
 uniforms.campusHaze.value=coastal?1-(window.departFraction||0):0;
 if(coastal){
   close=true;below=false;if(!land){land=westCoastCampus(T,world);land.south=southHall(T,land.root)}
   land.animate(time,lightMode);
   land.root.position.z=-290;
   land.haze.density=.000744*uniforms.campusHaze.value;
   world.fog=land.haze;
 }else if(land)world.fog=null;
 if(land)land.root.visible=coastal;
 if(W!==w||H!==h){W=w;H=h;const cap=resolutionScale>=2?2560:resolutionScale===1?2560*adaptive:1600;
 const ratio=Math.min(cap/w,cap*.5625/h,3);
 gl.setPixelRatio(1);gl.setSize(Math.round(w*ratio),Math.round(h*ratio),false)}
 surface.geometry=resolutionScale<2||(!close&&!below)?fastSurface:fullSurface;
 radar.rotation.y=time*1.59;mirrorRadar.rotation.y=radar.rotation.y;
 runningLight.emissiveIntensity=lightMode===2?1.86:.19;
 antifouling.color.set(close?0x953522:0x20455c);
 propellers.forEach(p=>p.rotation.x=time*7);
 let ratio=w/h;scale=w/1280;sy=h*.61/(500*scale);base.scale.y=sy;
 let f=1500*scale*mag,tilt=below?-.104+pitch:.38*h/f+pitch;
 cam.fov=2*Math.atan(h/2/f)*180/Math.PI;cam.aspect=ratio;cam.near=window.flightTime!=null&&window.flightTime<9?.075:1;
 let centre=below?-211*sy:-.212*h/scale;
 cam.position.set(440+1500*Math.sin(yaw),centre+1500*Math.tan(tilt),1500*Math.cos(yaw));
 cam.lookAt(440,centre,0);if(close){
 let a=yaw*2+.32,dist=372/mag;
 cam.position.set(dist*Math.sin(a),Math.max(12,54+pitch*465),dist*Math.cos(a));
 cam.lookAt(0,21,0);cam.fov=2*Math.atan(h/(2*w*1.24))*180/Math.PI
 }
 const blend=(a,b)=>{let x=Math.max(0,Math.min(1,(film-a)/(b-a)));return x*x*(3-2*x)};
 immersion(film-11.35);spray.visible=close&&resolutionScale>0;
 spray.geometry.setDrawRange(0,[0,2180,4300,10240][resolutionScale]);
 // The return dolly reverses only the lens path. Keep wave phase and hull
 // speed moving forward. Only free orbit uses a floating origin.
 const keel=below&&Number.isFinite(window.keelTime)&&window.keelTime>=0&&window.keelTime<9;
 uniforms.wetLens.value=keel?1:0;
 aeration.visible=keel&&resolutionScale>=2;
 aeration.geometry.setDrawRange(0,resolutionScale===3?7424:2536);
 const isReturn=film>=0&&Number.isFinite(window.returnElapsed);
 const sailed=isReturn?(11.35-6+window.returnElapsed)*12:(film-6)*12;
 let voyage=close||keel?1:0,shift=close?(film>=0?sailed:Math.sin(time*.096)*26):keel?(5.35+window.keelTime)*12:0;
 uniforms.cinematic.value=resolutionScale===3?1:0;
 if(coastal)shift=coastCam.movie?(coastCam.progress-.75)*141:Math.sin(time*.096)*18;
 if(window.departTime!=null&&close){
    shift=35.25+12.34*window.departTime;
 }
 // Underwater switch to the transducer origin before the graphic range axis appears.
 if(window.departTime!=null&&keel){
   const u=Math.min(1,Math.max(0,(window.departTime-18)/6.2));
   shift=(35.25+12.34*window.departTime)*(1-u*u*(3-2*u))
 }
 let Xs=.936*shift,Zs=.352*shift;
 ship.position.x=Xs;ship.position.z=Zs;
 // In the light-weight mode skip the extra shadow pass.
 gl.shadowMap.enabled=resolutionScale>0&&!below;
 const route=window.departTime!=null||coastal&&coastCam.movie?0:close?((film<0?time*11.75:sailed)-shift):0;
 uniforms.route.value=route;uniforms.travel.value=voyage;uniforms.shipX.value=Xs;uniforms.shipZ.value=Zs;uniforms.skyRatio.value=ratio;uniforms.day.value=lightMode;
 if(!coastal&&close&&film<0)shots.advance(cam,w,h,Xs,Zs);
 // Use the intermediate mesh only when the entire vessel fits in view.
 if(close&&film<0&&!window.recording&&!window.cleanFeed&&resolutionScale===2&&
    (coastal||Math.hypot(cam.position.x-Xs,cam.position.z-Zs)>280)){
    surface.geometry=wideSurface??=new T.PlaneGeometry(2,2,416,288)
 }
 if(film>=0&&close){
 // Overlap the push-in and descent so the lens does not stall before diving.
 let p=blend(-.32,11.28),fall=blend(8.03,11.43),a=-.39+.86*p;
 let dist=622-273*blend(-.71,9.82)-130*fall;
 cam.position.set(Xs+Math.sin(a)*dist,73-28*p-44*fall,Zs+Math.cos(a)*dist);
 cam.lookAt(Xs-64*(1-p)+58*fall,19-15*fall,Zs);
 cam.fov=2*Math.atan(h/(2*w*1.1))*180/Math.PI
 }
 if(film>=0&&below){
 let p=blend(11.35,14.35),q=blend(14.7,20.7);
 let tx=targets[0].d*Math.cos(targets[0].a),ty=-targets[0].d*Math.sin(targets[0].a)*sy;
 cam.position.set(159+(tx-159)*p+(440-tx)*q,-2+(ty-20+2)*p+(-242*sy-ty+20)*q,218+172*p+1110*q);
 cam.lookAt(118+(tx-118)*p+(440-tx)*q,3+(ty-3)*p+(-211*sy-ty)*q,22*(1-p));
 cam.fov=2*Math.atan(h/(2*w*1.08))*180/Math.PI
 }
 if(coastal&&window.outbound==null)coastCam.advance(cam,ratio,Xs,Zs);
 else if(window.movieCamera)window.movieCamera(cam,sy,ratio,Xs,Zs);
 // The independent dolly rides long swells. Tiny roll, with a slower yaw,
 // is applied to the lens only, never to the projected distance labels.
 // The two sides of the split lens share the same roll and heave.
 const level=keel?Math.min(1,Math.max(0,(window.keelTime-.72)/2.58)):0;
 const ride=1-level*level*(3-2*level);
 if((!coastal||window.outbound!=null)&&(close||keel) && (film>=0 || !matchMedia('(prefers-reduced-motion: reduce)').matches)){
    const gain=window.flightTime!=null?0:ride*[.36,1.06,1.72][seaState]*Math.max(.18,1-cam.position.y/278)*(coastal?window.departFraction:1);
    const a=time*.79,b=time*.437;
    cam.position.y+=gain*(.52*Math.sin(a)+.31*Math.sin(b+.2));
    cam.rotateZ(gain*(.0029*Math.sin(a+.84)+.0013*Math.sin(2.18*b-.29)));
    cam.rotateY(.0028*gain*Math.sin(b+.41));
 }
 cam.updateProjectionMatrix();cam.updateMatrixWorld();
 mode.value=below?1:close?2:0;skyLine.value=below?1.5:1-project(close?cam.position.x*-22:440,0,close?cam.position.z*-22:-9000)[1]/h-.014;
 base.visible=scatter.visible=!close;
 sunX.value=(film>=0?.748-.07*blend(0,11):.72-yaw*.65);

 let angle=2*ratio*Math.tan(cam.fov*Math.PI/360),dir=cam.getWorldDirection(new V());
 const theta=window.diveSun>0?.192+(2.35-.192)*window.diveSun:coastal?[2.09,2.35,1.94][lightMode]:film>=0&&close?.481:close?-.09:.192;
 const elevation=window.diveSun>0?.615+.065*window.diveSun:coastal?[.26,.68,.19][lightMode]:[close?.042:.024,.615,close?.032:.022][lightMode];
 uniforms.skyDome.value=skies[lightMode];
 uniforms.sunWorld.value.set(Math.sin(theta)*Math.cos(elevation),Math.sin(elevation),-Math.cos(theta)*Math.cos(elevation));
 uniforms.viewAngle.value=angle;seaTime.value=time;
 uniforms.waveGain.value=[.36,1.06,1.72][seaState];
 fft.step(time,Math.min(2,resolutionScale));
 // Share one advected field across both waterline passes. At equal time
 // the second projection reads the same state without advancing it twice.
 wake(time,(close||keel)&&resolutionScale>=2);
 // One world direction drives sky, water, material highlights, shadows and shafts.
 const lightDir=uniforms.sunWorld.value;
 const projected=lightDir.clone().transformDirection(cam.matrixWorldInverse);
 sunX.value=Math.max(-.24,Math.min(1.24,.5+projected.x/Math.max(.6,-projected.z)/angle));
 sun.color.set(below?0x8edce9:[0xffc593,0xfff4e6,0xff996c][lightMode]);
 sun.intensity=below?.84:[3.14,3.72,2.71][lightMode];
 hemi.intensity=below?(keel?2.79:1.91):[1.42,1.81,1.07][lightMode];
 // Centre the map on the ship throughout both tracking shots.
 if(coastal){
   const u=Math.max(0,Math.min(1,(cam.position.z+96)/220));
   if(window.flightTime!=null){
     const v=Math.min(1,Math.max(0,(window.flightTime-20)/6));
     sun.target.position.set(cam.position.x*(1-v)+Xs*v,0,cam.position.z*(1-v)+Zs*v)
   }else sun.target.position.set(Xs*u,0,-293+(293+Zs)*u)
 }else sun.target.position.set(Xs,0,Zs);sun.target.updateMatrixWorld();
 sun.position.copy(sun.target.position).addScaledVector(lightDir,820);
 hemi.color.set(below?0x90eaff:[0xffefd9,0xe6f4ff,0xd8cafa][lightMode]);
 hemi.groundColor.set(below?(keel?0x82cbd6:0x6896b9):[0x6b93a6,0x6e99b0,0x566382][lightMode]);
 ship.scale.setScalar(close||keel?1:Math.min(1.6,1.68*ratio**-.16));
 ship.scale.x*=lengthFactor;
 mirrorShip.scale.set(ship.scale.x,-ship.scale.y,ship.scale.z);
 // Reflected geometry is upside down. Reverse the hemisphere too and
 // match its colour and intensity to the current weather preset.
 reflectedSky.color.copy(hemi.groundColor);reflectedSky.groundColor.copy(hemi.color);
 reflectedSky.intensity=hemi.intensity*1.42;
 const pixelsPerUnit=H*ship.scale.y*.5/(Math.tan(cam.fov*Math.PI/360.)*Math.max(1.,cam.position.distanceTo(ship.position)));
 // Keep a hysteresis band around each distance cut to avoid rail flicker.
 detailRange(keel||window.recording||resolutionScale===3?2:
   resolutionScale===0||pixelsPerUnit<(shipTier===0?3.45:2.98)?0:
   resolutionScale===1||pixelsPerUnit<(shipTier===2?5.05:5.7)?1:2);
 ship.rotation.z=uniforms.waveGain.value*.008*Math.sin(time*.859);ship.rotation.x=Math.sin(time*.92)*.021*uniforms.waveGain.value;ship.position.y=ship.scale.x*.87+uniforms.waveGain.value*(.44*Math.sin(.032*Xs+.026*Zs-time*.889)+.25*Math.sin(time*1.16));if((close||keel)&&fft.available&&resolutionScale>0){
    let [z0,bow,list]=fft.hull(Xs+route*.936,Zs+route*.352,time);
    ship.rotation.order=mirrorShip.rotation.order='YXZ';
    ship.position.y=.31+uniforms.waveGain.value*z0;
    ship.rotation.z=bow*uniforms.waveGain.value;
    ship.rotation.x=list*uniforms.waveGain.value
 }
 ship.visible=!below||keel;
 if(ship.visible)ship.userData.flyEnsign?.(time,uniforms.waveGain.value);
 // Blend back to the fixed transducer origin before sounding.
 if(keel){ship.position.y*=ride;ship.rotation.x*=ride;ship.rotation.z*=ride}
 pingRings.forEach((ring,i)=>{
  let u=keel?(window.keelTime-3.48-i*.22)/3.2:-1;
  ring.visible=u>0&&u<1;
  if(ring.visible){
   ring.position.y=-12.35-u*69;
   ring.scale.setScalar(3.8+u*58);ring.material.opacity=.83*Math.pow((1-u),.72)
  }
 });
 if(below)for(let i=0;i<fishes.length;i++){
 let [x,y,z,m]=fishes[i];temp.position.set(75+x+(time*6)%1350,-245-y+10*Math.sin(x*.04+time*.44),-94-z);
 temp.rotation.set(.1,Math.sin(time*4+i)*.29,.09*Math.sin(i+time));temp.scale.setScalar(m);temp.updateMatrix();school.setMatrixAt(i,temp.matrix)
}
if(below)school.instanceMatrix.needsUpdate=true;
particles.setDrawRange(0,[1320,2540,4110,8100][resolutionScale]);
dust.position.y=5*Math.cos(time*.26);dust.position.x=8*Math.sin(time*.3);
for(let beam of beams)beam.visible=below;
 auvs.forEach((p,i)=>{let t=targets[i];p.visible=!close&&!!t;p.scale.setScalar(1.28);if(t){p.position.set(t.d*Math.cos(t.a),-t.d*Math.sin(t.a)*sy,0);p.rotation.z=.07*Math.sin(time*.7+i)}});
 uniforms.shipSize.value=ship.scale.y;gl.getDrawingBufferSize(uniforms.resolution.value);mirrorShip.position.x=Xs;mirrorShip.position.z=Zs;mirrorShip.rotation.z=-ship.rotation.z;mirrorShip.rotation.x=-ship.rotation.x;mirrorShip.position.y=-ship.position.y;
 if(!below){
 const mw=close?(resolutionScale===3?1664:resolutionScale===2?(coastal?896:1280):640):512;
 if(mirror.width!==mw)mirror.setSize(mw,mw*9/16);
 gl.setRenderTarget(mirror);gl.setClearColor(0,0);
 shoreMirror(coastal&&resolutionScale>0?land?.root:null,cam);
 if(coastal&&cam.position.z<-115&&dir.z<-.35)gl.clear();
 else gl.render(mirrorScene,cam);
 gl.setRenderTarget(null)}
 if(lastSky!==lightMode&&lastSky!==-1&&film<0&&!window.cleanFeed&& !matchMedia('(prefers-reduced-motion: reduce)').matches){
   const oldDay=uniforms.day.value,oldSky=uniforms.skyDome.value,oldSun=uniforms.sunWorld.value.clone();
   const el=[close?.042:.024,.615,close?.032:.022][lastSky];
   uniforms.day.value=lastSky;uniforms.skyDome.value=skies[lastSky];
   uniforms.sunWorld.value.set(Math.sin(theta)*Math.cos(el),Math.sin(el),-Math.cos(theta)*Math.cos(el));
   gl.render(world,cam);dissolve(time);
   uniforms.day.value=oldDay;uniforms.skyDome.value=oldSky;uniforms.sunWorld.value.copy(oldSun);
 }
 lastSky=lightMode;
 gl.render(world,cam);
 c.clearRect(0,0,w,h);
if(window.cleanFeed||film>=0&&film<14.5)return;if(close){let grad=c.createLinearGradient(0,h-80,0,h);grad.addColorStop(0,'#03122400');grad.addColorStop(1,'#031224c9');c.fillStyle=grad;c.fillRect(0,h-80,w,80);points=[];$('timer').textContent=(clock*1000).toFixed(0)+' / 1500 ms';return}let [ox,oy]=project(0,0),d=clock*+$('speed').value;
 function arc(X,Y,r,col,opacity,start,end){
 c.beginPath();for(let j=0;j<=100;j++){let a=start+(end-start)*j/100;let [u,v]=project(X+r*Math.cos(a),Y-r*Math.sin(a));c.lineTo(u,v)}
 c.globalAlpha=opacity;c.strokeStyle=col;c.lineWidth=1.25;c.stroke();c.globalAlpha=1;c.lineWidth=1
 }
 function glow(x,y,col,size){let g=c.createRadialGradient(x,y,0,x,y,size);g.addColorStop(0,'#ffffff');g.addColorStop(.17,col);g.addColorStop(1,col+'00');c.fillStyle=g;c.fillRect(x-size,y-size,2*size,2*size)}
 c.save();c.beginPath();c.moveTo(...project(-800,-6));c.lineTo(...project(1700,-6));c.lineTo(w,h);c.lineTo(0,h);c.clip();
 for(let j=0;j<4;j++)if(d>j*12)arc(0,0,d-j*12,'#86fff6',.86/(1+j),0,2.2);
 glow(ox,oy+8,'#83ffff',23);
 let pts=targets.map(({d:D,a},i)=>{
 let X=D*Math.cos(a),Y=-D*Math.sin(a),[u,v]=project(X,Y),col=colors[i];
 c.setLineDash([5,6]);line(c,ox,oy,u,v,col+'ac');c.setLineDash([]);
 if(d>D&&d<2*D){let f=(2*D-d)/D;glow(...project(X*f,Y*f),col,12);arc(X,Y,d-D,col,.43,Math.PI+a-.55,Math.PI+a+.55)}
 return {u,v}
 });
 c.restore();
 c.font=window.recording?'12px Roman,Kai':'12px "Times New Roman", serif';c.textAlign='left';c.fillStyle='#d3e9f7';for(let j=100;film<0&&j<=500;j+=100){let y=project(0,-j)[1];if(y<70||y>h-54)continue;line(c,0,y,9,y,'#c0e3ec');c.fillText(j+' m',14,y+4)}
 const boxes=[];
 pts.forEach(({u,v},i)=>{
 let col=colors[i],D=targets[i].d,s=Math.max(26,Math.abs(project(D*Math.cos(targets[i].a)+54,-D*Math.sin(targets[i].a))[0]-u)),right=u<w-150,xx=right?u+s+6:u-s-115,yy=v-35;
 if(yy<60)yy=v+25;if(film>=0&&s>100){xx=u-54;yy=v-s*.44}
 if(film<0){
   const top=v-s*.46-23,bot=v+s*.46+23;
   // Leave room for the second arrival marker when targets are near.
   const low=h-92;
   const candidates=[[xx,yy],[u-54,top],[u+s+7,v],[u-s-115,v],[u-54,bot],[u-s-115,top],[u+s+6,bot],[u-s-115,bot],[u+s+6,top],[u-54,top-33],[u-54,bot+33],[u+s+7,low],[u-s-115,low]];
   const safe=([x,y])=>x>4&&x<w-112&&y>19&&y<=low&&!(y<67&&x>w-338)
      &&!pts.some(a=>Math.abs(x+54-a.u)<s+51&&Math.abs(y-a.v)<s*.44+15)
      &&!boxes.some(([a,b])=>Math.abs(x-a)<111&&Math.abs(y-b)<32);
   const found=candidates.find(safe);
   if(found)[xx,yy]=found;
   xx=Math.max(5,Math.min(w-113,xx));yy=Math.min(low,Math.max(22,yy));
   boxes.push([xx,yy]);
   if(Math.abs(clock-frame.truth[i]?.hit?.i/F)<.008&&(!paused||!$('results').querySelector('.echo-active')||echoIndex===i)){
    glow(ox,oy+6,col,44);
    c.strokeStyle=col;c.beginPath();c.arc(ox,oy+6,15,0,Math.PI*2);c.stroke();
   }
 }
 c.strokeStyle=col;c.lineWidth=1.6;
 for(let dx of [-1,1])for(let dy of [-1,1]){c.beginPath();c.moveTo(u+dx*(s-7),v+dy*s*.46);c.lineTo(u+dx*s,v+dy*s*.46);c.lineTo(u+dx*s,v+dy*(s*.46-7));c.stroke()}
 c.lineWidth=1;
 c.fillStyle='rgba(2,19,34,.81)';c.beginPath();c.roundRect(xx,yy-14,108,29,5);c.fill();c.strokeStyle=col+'77';c.stroke();
 c.font=window.recording?'bold 16px Roman,Kai':'bold 14px "Times New Roman", serif';c.fillStyle=col;c.fillText('ABC'[i],xx+10,yy+5);c.fillStyle='#f3fcff';c.fillText(D.toFixed(1)+' m',xx+32,yy+5)
 });
 let g=c.createLinearGradient(0,h-85,0,h);g.addColorStop(0,'#02111e00');g.addColorStop(1,'#020c19d9');c.fillStyle=g;c.fillRect(0,h-85,w,85);
 if(film>=17&&film<21.9&&!window.recording){
 let hits=frame.truth.filter(o=>o.hit&&o.hit.i/F<clock);
 if(hits.length){
 c.save();c.textAlign='right';c.fillStyle='#aefff8';c.font='bold '+Math.max(14,Math.round(w*.014))+'px "Times New Roman", serif';c.shadowBlur=6;c.shadowColor='#041a26';
 hits.forEach(({hit,id},j)=>c.fillText('ABC'[id]+'     '+(hit.i/12).toFixed(2)+' ms   →   '+hit.d.toFixed(2)+' m',w*.947,h*(.13+j*.05)));c.restore()
 }
}
points=pts;$('timer').textContent=(clock*1000).toFixed(0)+' / 1500 ms'
}
return {waterline,get ready(){return mapsReady===4},get sunError(){return sun.position.clone().sub(sun.target.position).normalize().distanceTo(uniforms.sunWorld.value)},get model(){return {meshes:ship.children.length,details:ship.userData,reduced:shipTier<2,tier:shipTier,lodTriangles,culledTriangles:lodTriangles[2]-lodTriangles[shipTier]}},projectWorld(x,y,z){const p=new V(x,y,z).project(cam);return[(p.x+1)*.5,(1-p.y)*.5]},keelPoint(){const p=new V(0,-11.9,0).applyMatrix4(ship.matrixWorld).project(cam);return[(p.x+1)*.5,(1-p.y)*.5]},spectrum:fft.available,get level(){return resolutionScale},pace(fps){
 if(resolutionScale!==1)return;
 let next=Math.min(1,Math.max(.54,adaptive+(fps<82?-.12:fps<109?-.055:fps>132?.038:0)));
 if(next!==adaptive){adaptive=next;W=0;rev++}
},campus(t){coastCam.frame(t);rev++},coast,sea(i){seaState=i;rev++},basin(){if(coastCam.enabled){view(3);return}pelagic.value=1-pelagic.value;$('basin').textContent=pelagic.value?'远洋':'近岸'},quality(i){resolutionScale=i??(resolutionScale+1)%4;adaptive=.84;W=0;rev++},paint,unproject,resetCam,orbit(dx,dy){if(coastCam.enabled){coastCam.move(dx,dy);return}if(cameraView===3){shots.orbit(dx,dy);return}yaw=Math.max(-.48,Math.min(.48,yaw-dx*.003));pitch=Math.max(-.054,Math.min(.065,pitch+dy*.0005))},zoom(f){if(coastCam.enabled){coastCam.zoom(f);return}if(cameraView===3){shots.zoom(f);return}mag=Math.max(.82,Math.min(2.3,mag*f))}}
}
