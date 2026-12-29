/* Shared directional environment for the sky, distant haze and ocean reflection. */
// Invert the waterline station in build.py, sidePoint(q=0).
// x,z in hull units before length scaling. Share the crest phase with
// spray, wet paint, the displacement grid and the two-channel wake.
const hullWaterline=`
float halfBreadth(float x){
 float a=clamp((-88.-x)/15.,0.,1.);
 float station=x+max(0.,x-48.)*(10.6/44.4);
 return .955*(18.-2.7*a*a)*(1.-pow(clamp((station-44.)/59.,0.,1.),1.86));
}
float bowSheet(float x,float z,float clockSec){
 float surge=.5+.5*sin(.43*x+3.8*clockSec+1.5*sin(.24*x-1.64*clockSec)+.4*sign(z));
 float shoulder=smoothstep(36.,74.,x)*(1.-smoothstep(90.3,95.,x));
 // Crest groups migrate from the stem to the shoulder. A lull leaves
 // a thin wet line on the plating until a new crest breaks.
 float packet=.5+.5*cos(.162*x+1.47*clockSec+sign(z)*1.13+.61*sin(clockSec*.86));
 return shoulder*(.31+1.01*surge)*(.67+.62*smoothstep(.16,.82,packet));
}
`;
const marineLighting=hullWaterline+`
uniform sampler2D skyDome,slopeMap,tex;
uniform vec3 sunWorld;
uniform float wetLens,cinematic,viewAngle,route,t,horizon,sun,under,pelagic,campusHaze,day,travel,shipX,shipZ,skyRatio,waveGain,fftOn;
float n(vec2 p){return texture2D(tex,(p+.5)/256.).r;}
float f(vec2 p){return .5*n(p)+.26*n(p*2.12)+.14*n(p*4.3)+.07*n(p*8.52)+.03*n(p*16.4);}
float sat(float x){return clamp(x,0.,1.);}
vec3 skyDir(vec2 uv){
 vec2 xy=(uv-.5)*vec2(viewAngle,viewAngle/skyRatio);
 return normalize(vec3(xy,-1.)*mat3(viewMatrix));
}
vec3 sunlightColor(){
 return day==0.?vec3(1.,.777,.455):day==1.?vec3(1.,.98,.932):vec3(1.,.497,.285);
}
vec3 hazeColor(){
 return day==0.?vec3(.893,.714,.556):day==1.?vec3(.755,.859,.94):vec3(.688,.436,.454);
}
float sunAngle(vec3 d){
 return atan(d.x*(-sunWorld.z)+d.z*sunWorld.x,dot(d.xz,sunWorld.xz));
}
vec3 air(vec3 d,float rough){
 float a=sunAngle(d),e=asin(clamp(d.y,-.99,.9999));
 float tilt=day==0.?1.19:day==1.?1.195:1.15;
 float v=max(.001,e*tilt+.005);
 float az=day==0.?.61:day==1.?.6:.647;
 // Cloud motion slows towards the horizon, keeping the solar disc stable.
 float drift=smoothstep(.019,.44,v);
 vec2 uv=vec2(az+a*.15915494+.0122*sin(t*.031)*drift,v*.63662+.00172*sin(9.*a+t*.047)*drift);
 vec2 curl=vec2(.0008*sin(16.*a+7.*v+t*.025),.00094*cos(29.*a-6.*v+t*.019));
 uv+=curl*smoothstep(.032,.25,v);
 #if __VERSION__ >= 300
 vec3 texel=textureLod(skyDome,uv,rough).rgb;
 #else
 vec3 texel=texture2D(skyDome,uv).rgb;
 #endif
 // Panorama has a distant onshore plume. At sea, replace just this narrow
 // strip of the azimuth with adjacent sky, including in the reflection.
 if(day==0. && pelagic>.5 && abs(a+.386)<.143 && v<.121){
   float plumeMix=(1.-smoothstep(.05,.142,abs(a+.386)))*(1.-smoothstep(.052,.119,v));
   vec2 next=uv+vec2(-.032,0.);
   #if __VERSION__ >= 300
     texel=mix(texel,textureLod(skyDome,next,rough).rgb,plumeMix);
   #else
     texel=mix(texel,texture2D(skyDome,next).rgb,plumeMix);
   #endif
 }
 vec3 rad=texel;
 float disc=length(d-sunWorld);
 if(day==0.){
   rad=pow(texel,vec3(1.18,1.28,1.328))*vec3(1.00,.992,1.045);
   rad=mix(rad,vec3(.94,.597,.41),.29*exp(-v*9.));
   rad+=vec3(.277,.129,.047)*exp(-disc*5.92);
 }else if(day==1.){
   rad=pow(texel,vec3(1.5,1.19,.99))*vec3(.96,.99,1.013);
 }else{
   rad=pow(texel,vec3(1.28,1.53,1.44))*vec3(1.,.861,1.023);
   rad=mix(rad,vec3(.903,.343,.204),.415*exp(-v*6.));
   rad+=vec3(.29,.063,.027)*exp(-disc*4.1);
 }
 // A shallow veil of marine aerosols with a wind-sheared lower edge.
 float band=exp(-v*31.);
 float forward=pow(sat(dot(d,sunWorld)),13.);
 float veil=.48+.52*band;
 if(rough<1.5){
   float vapour=n(vec2(sin(a)*16.+t*.033+v*5.,cos(a)*28.+127.*v))*.53
               +n(vec2(sin(a)*49.+v*17.+t*.09,53.*cos(a)+391.*v))*.32
               +n(vec2(sin(a)*138.+t*.18,704.*v))*.15;
   veil+=.27*(vapour-.5)*smoothstep(.005,.028,v);
   float wisps=smoothstep(.42,.8,vapour)*smoothstep(.014,.035,v)*(1.-smoothstep(.035,.122,v));
   rad=mix(rad,mix(hazeColor(),vec3(.46,.51,.62),.46),wisps*(day==1.?.22:.34));
   if(day!=1.){
     vec2 rel=vec2(a, e-asin(sunWorld.y));
     float spoke=atan(rel.y,rel.x);
     float w=n(vec2(sin(spoke)*11.,cos(spoke)*12.+t*.026))*.78+n(vec2(spoke*43.,94.))*.22;
     // Forward scatter in the cloud gaps, concentrated near the horizon.
     float lightCone=exp(-disc*4.7)*smoothstep(.017,.098,disc);
     float alt=1.-smoothstep(.036,.29,e);
     rad+=sunlightColor()*(w-.47)*(.11+.14*alt)*lightCone;
     rad=mix(rad,hazeColor()*.84,.11*alt*(1.-forward));
     float shadowBand=smoothstep(.045,.13,v)*(1.-smoothstep(.13,.32,v));
     rad*=1.+shadowBand*(.15*(w-.51)+.14*(vapour-.47));
   }
 }
 // Wind-sheared marine stratus. Sample on two horizontal layers rather
 // than in screen space, so the lower layer has parallax during a dolly.
 if(cinematic>.5 && rough<1.5 && e>.002 && e<.44){
   vec2 layer=(d.xz/(.082+max(.0,d.y))+cameraPosition.xz*.00039)*vec2(3.44,5.9);
   vec2 airmass=layer+vec2(-.043,.019)*t;
   vec2 eddies=vec2(n(.67*airmass),n(.86*airmass+17.21));
   float low=f(airmass+1.22*eddies);
   float high=f(layer*2.4+vec2(.056,.0031)*t+3.8*eddies);
   float clump=.79*low+.21*high;
   // The cloud deck rises more slowly at low elevation. Brighten the
   // sunward edge, leaving the high cloud texture and solar disc untouched.
   float edgeLight=max(0.,f(airmass+1.22*eddies+sunWorld.xz*.19)-low);
   float stratus=smoothstep(.477,.77,clump)*smoothstep(.005,.037,e)*(1.-smoothstep(.075,.315,e));
   float solar=exp(-disc*4.);
   vec3 umbra=day==1.?vec3(.43,.55,.684):day==0.?vec3(.482,.426,.451):vec3(.466,.264,.349);
   vec3 edge=mix(umbra,hazeColor(),.31+.31*high)+sunlightColor()*solar*(.28+.34*high);
   vec3 cloud=mix(edge,umbra,smoothstep(.57,.81,clump));
   // Short optical path along the light direction. The near face
   // shades when the denser part of the cloud is in front of the sun.
   float blocker=n(.78*(airmass+1.22*eddies)+sunWorld.xz*.63);
   float opacity=1.-exp(-1.65*stratus);
   cloud*=1.-.22*smoothstep(.39,.76,blocker)*solar;
   cloud+=sunlightColor()*solar*.19*max(0.,high-blocker);
   float relief=max(0.,clump-low*.63-.07);
   float glow=pow(sat(dot(sunWorld,d)),6.);
   vec3 lining=sunlightColor()*(.038+.23*glow)*min(1.,edgeLight*5.4);
   cloud=mix(cloud+lining,umbra*.87,.49*relief);
   rad=mix(rad,cloud,opacity*.86*(1.-.91*solar));
   rad+=sunlightColor()*(.082*solar*high+edgeLight*(.53+.88*solar)*stratus);
 }
 // Path-length tint expands the visible scale between the open ocean
 // and the high cloud deck. Use the same radiance for sky and reflection.
 float hazePath=1.-exp(-.019/max(.035,d.y+.015));
 float offAxis=1.-pow(sat(dot(sunWorld,d)),5.);
 vec3 clearSky=day==1.?vec3(.917,.988,1.047):vec3(.958,.984,1.037);
 rad*=mix(clearSky,vec3(1.),hazePath+.3*(1.-offAxis));
 rad=mix(rad,hazeColor(),hazePath*.165*offAxis);
 vec3 horizonTint=hazeColor()*(day==1.?vec3(.93,.964,.992):vec3(.992,.99,1.))+.087*sunlightColor()*forward;
 rad=mix(rad,horizonTint,sat((day==1.?.57:.75)*band*veil));
 rad+=sunlightColor()*forward*exp(-v*11.)*.049;
 if(cinematic>.5 && e<.23){
    vec2 horizonUV=vec2(21.*a-.021*t,126.*e);
    float lowHaze=n(horizonUV*.36)+.38*n(horizonUV+2.7);
    float inversion=exp(-abs(e-.026-.009*(lowHaze-.6))*37.);
    vec3 veilRGB=mix(horizonTint*.88,sunlightColor(),.38*forward);
    rad=mix(rad,veilRGB,inversion*(.039+.134*sat(lowHaze))*(1.-exp(-disc*4.)));
 }
 if(rough<1.5){
   rad+=sunlightColor()*(.281*exp(-disc*20.)+.544*exp(-disc*91.));
   if(cinematic>.5){
     float mistAureole=exp(-disc*13.5)*(.81+.19*sin(a*62.));
     rad+=sunlightColor()*.165*mistAureole;
     // Retain violet contrast on the shaded side of the cloud deck.
     vec3 cool=day==1.?vec3(.96,.994,1.03):vec3(.928,.967,1.06);
     rad*=mix(cool,vec3(1.),smoothstep(.05,.86,forward));
   }
   float radius=day==1.?.00472:.00662;
   // Soft shoulder keeps detail in the sunlit cloud fringe.
   vec3 excess=max(rad-.838,vec3(0.));
   rad=min(rad,vec3(.838))+.162*(1.-exp(-excess*6.17));
   float discEdge=max(.00042,fwidth(disc)*.68);
   vec3 core=day==2.?vec3(1.,.977,.831):vec3(1.,.996,.947);
   rad=mix(rad,core,1.-smoothstep(radius-discEdge,radius+discEdge,disc));
 }
 if(pelagic<.5&&campusHaze<.5&&e<.145){
   for(int k=0;k<3;k++){
    float j=float(k),xx=a*6.5+137.*j+9.16;
    float fjord=.018+.064*smoothstep(.095,.82,abs(a));
    float scale=(1.-j*.161)*fjord;
    float shelf=smoothstep(.11,.67,n(vec2(2.73*a+33.5*j,18.9)));
    scale*=.35+.65*shelf;
    xx+=cameraPosition.x*(.00007+.00013*j)+.67*sin(a*3.52+2.7*j);
    float b=f(vec2(xx*1.3,27.+j));
    float peak=f(vec2(xx*7.52+4.*b,166.+j));
    float fold=f(vec2(87.*a-39.5*e,137.*e+j*7.));
    float height=scale*(.11+b*.98+.18*peak+.121*fold)-j*.004;
    float crag=fold*.67+.33*n(vec2(243.*a+13.*fold,386.*e));
    float sunlit=.31*pow(crag,2.62)+.065*smoothstep(.35,.65,b);
    vec3 rock=day==1.?vec3(.027,.13,.174):vec3(.082,.112,.159);
    vec3 land=rock+sunlit*sunlightColor();
    float bank=n(vec2(18.*a+t*.023,170.*e+j));
    float mist=.42+.31*(1.-j/2.)+.15*exp(-abs(a)*6.)+(.15+.23*bank)*exp(-max(0.,e)*88.);
    mist+=.089*(fold-.47)+.056*bank;
    land=mix(land,hazeColor()*vec3(.77,.855,.928),sat(mist));
    float hazeWidth=.0021*(1.-.26*j);
    land=mix(land,horizonTint,.24*exp(-max(.0,e)*54.));
    rad=mix(rad,land,.92*(1.-smoothstep(height-hazeWidth,height+hazeWidth,max(e,0.))));
   }
 }
 return rad;
}
// Integrate scattered daylight along the viewing ray. Refract the
// incident sunlight once at the mean surface, then look up the same
// advected caustic field at several depths. World anchoring produces
// parallax under a moving camera without an extra framebuffer.
vec3 downLight(vec3 origin,vec3 ray){
 vec3 incident=-refract(-sunWorld,vec3(0.,1.,0.),.7502);
 float shallow=clamp(-origin.y/270.,0.,1.);
 float lengthToSurface=max(0.,-origin.y)/max(.001,ray.y);
 float path=mix(132.,292.,shallow);
 if(ray.y>0.)path=min(path,lengthToSurface);
 float alignment=max(.0,dot(ray,incident));
 vec2 tilt=incident.xz/max(.46,incident.y);
 vec2 center=origin.xz-origin.y*tilt;
 vec2 drift=(ray.xz-ray.y*tilt)*path;
 vec3 irr=vec3(0.);
 for(int k=0;k<4;k++){
    if(k>1&&cinematic<.5)break;
    float u=(float(k)+.5)*(cinematic>.5?.25:.5);
    vec2 proj=center+drift*u;
    float depth=max(0.,-origin.y-ray.y*path*u);
    vec2 q=proj*vec2(.031,.064)+vec2(-.22,.084)*t;
    float jitter=n(q*.7);
    float cells=n(q+vec2(jitter,.68*jitter));
    float bundle=smoothstep(.285,.773,cells+.19*jitter);
    float caustic=1.-smoothstep(.03,.18,abs(n(q*3.19+cells*1.56)-.48));
    // Direct shafts redden only at the upper surface. Red is
    // preferentially lost along the incident and outgoing paths.
    vec3 optical=depth*vec3(.0097,.0042,.00265)+u*vec3(1.87,1.51,1.39);
    float depthBlur=1.-smoothstep(23.,161.,depth);
    if(cinematic>.5){
       // Two crossing families of refracted filaments. The second family
       // softens along the same underwater path as the broad light shaft.
       vec2 oblique=mat2(.613,.79,-.79,.613)*q;
       float arc=abs(n(oblique*2.31-1.63*cells+vec2(.41*t,0.))-.487);
       float glare=1.-smoothstep(.008,.13,arc);
       caustic+=glare*(.54+1.76*caustic);
       float flux=smoothstep(.22,.88,bundle);
       bundle*=.64+.62*flux;
       // Project each scattering sample back along the refracted sun.
       // Rays hitting the waterplane inside the hull never see direct sun.
       // The penumbra broadens with depth. A forward station is narrower
       // than midship, preserving daylight around the acoustic gondola.
       vec2 pHull=mat2(.936,-.352,.352,.936)*(proj-vec2(shipX,shipZ));
       float blur=1.4+.091*depth;
       float gap=max(abs(pHull.y)-halfBreadth(pHull.x/1.007963),
                     max(pHull.x-93.6,-pHull.x-104.));
       float openWater=smoothstep(-blur,blur,gap);
       bundle*=.41+.59*openWater;
       caustic*=.18+.82*openWater;
       // Shallow backlighting blooms between, but not directly under,
       // packets of entrained air on the starboard and port shoulders.
       float sheet=bowSheet(pHull.x,pHull.y,t)*exp(-.029*gap*gap);
       irr+=vec3(.08,.45,.49)*exp(-optical)*sheet*exp(-.099*depth)*openWater;
    }
    irr+=exp(-optical)*(.148+.594*bundle*bundle+.49*caustic*bundle*depthBlur);
 }
 float volume=(1.-exp(-path*.013))*(.41+.51*alignment+.75*pow(alignment,13.));
 float noon=day==1.?1.:day==0.?.81:.57;
 return vec3(.051,.189,.229)*irr*(cinematic>.5?.57:1.14)*volume*noon;
}
vec3 watercol(float h,float u){
 float dep=clamp(.82-h,0.,.82),x=u+dep*.33+.012*sin(u*15.+t*.13);
 float shafts=f(vec2(x*52.,t*.046))*n(vec2(x*105.,t*.07));
 vec3 col=mix(vec3(.005,.045,.091),vec3(.012,.35,.475),pow(sat(h/.82),3.8));
 col+=vec3(.127,.376,.51)*shafts*(.15+.85*h*h)*exp(-2.*abs(x-sun));
 col+=vec3(.053,.227,.265)*exp(-6.*abs(x-sun))*pow(h,2.);
 if(under>.5&&under<1.5){
   float lightpath=exp(-3.98*(1.-h))*(.39+.74*exp(-abs(u-sun)*3.55));
   col=mix(vec3(.004,.049,.094),vec3(.011,.196,.29),h*h);
   vec3 beam=vec3(.018,.127,.151)*lightpath+vec3(.041,.109,.124)*shafts*lightpath;
   float beamU=(u-.52)/(1.24-.41*h);
   float columns=n(vec2(beamU*88.+.18*t,2.8*h+t*.053))*n(vec2(beamU*32.-.09*t,h*2.35));
   beam+=vec3(.033,.125,.142)*smoothstep(.21,.75,columns)*lightpath*(.73+.27*wetLens);
   float level=clamp(-cameraPosition.y/390.,.0,1.);
   vec3 opticalLength=level*vec3(2.8,.89,.409)*(.87+.28*(1.-h));
   col=(col+beam)*exp(-opticalLength)+vec3(.0,.021,.052)*level;
   col+=wetLens*vec3(.017,.091,.108)*h*h;
 }
 return col;
}`;
const marineSky=marineLighting+`
varying vec2 v;
void main(){
 vec3 ray=skyDir(v);
 vec3 c=watercol(v.y,v.x);
 // On tall cross-sections the far edge of the mesh may fall below
 // the optical horizon. Continue the haze to that projected edge.
 if(under!=1.&&(ray.y>-.018 || (under<.5 && v.y>horizon))){
   c=air(ray,.32);
   // Fade rather than outline the atmospheric boundary.
   c+=vec3(.019,.014,.009)*exp(-abs(ray.y)*88.);
   c+=(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;
 }
 gl_FragColor=vec4(c,1.);
}`;
const marineVertex=hullWaterline+`
uniform float wetLens,cinematic,campusHaze,t,under,travel,shipX,shipZ,fftOn,waveGain,route;
uniform sampler2D fftField,swellD,windD;uniform float extraBands;
varying vec3 pos;
varying vec2 coord;
void main(){
 float a=uv.x*2.-1.,b=1.-uv.y;
 // Keep the cross-section front edge, allocate a denser grid near the hull.
 float x=430.+9500.*a*(.113+.887*abs(a));
 float z=(under>.5?2050.:72.)-(under>.5?11900.:9800.)*b*b;
 if(under>1.5 || wetLens>.5){
    x=shipX+9500.*a*(.035+.965*pow(abs(a),2.9));
    float k=uv.y*2.-1.;
    z=shipZ+9900.*k*(.035+.965*pow(abs(k),2.9));
 }
 vec3 p=vec3(x,0.,z);coord=p.xz;
 vec2 g=coord+vec2(.936,.352)*route;
 float u=dot(g,vec2(.032,.026))-t*.889,v=dot(g,vec2(-.058,.038))-t*1.165;
 float swell=.705*sin(u)+.372*sin(v)+.194*sin(2.21*u+.3*sin(v));
 p.y=swell*waveGain*(1.-extraBands);p.xz+=waveGain*(1.-extraBands)*vec2(.381,.217)*cos(u);
 if(fftOn>.5){
    vec4 q=texture2D(fftField,g/448.);
    if(extraBands>.5){
      vec4 longWave=texture2D(swellD,g/1600.);
      vec4 gust=texture2D(windD,g/104.);
      p+=waveGain*vec3(1.54*longWave.b,longWave.r,1.54*longWave.a)*(1.-smoothstep(2400.,6300.,length(coord)));
      q+=gust*(1.-smoothstep(120.,570.,distance(cameraPosition,p)));
    }
    p+=vec3(q.b*1.54,q.r,q.a*1.54)*waveGain*(1.-smoothstep(960.,2900.,length(coord)));
 }else{
    p.y+=waveGain*(.59*sin(dot(g,vec2(.107,.083))-t*1.66)+.19*sin(dot(g,vec2(.08,-.179))+t*1.94));
 }
 if(campusHaze>.001&&coord.y< -109.){
   // Shortening shore-normal swell over the revetment apron.
   float shoreZ=coord.y+194.;
   float breaker=.45*shoreZ+2.19*t+.88*sin(.112*coord.x+.28*t);
   float bank=campusHaze*(1.-smoothstep(1.,81.,abs(shoreZ)));
   p.y+=bank*sqrt(waveGain)*(.41*sin(breaker)-.094*cos(2.*breaker));
   p.z-=bank*.36*cos(breaker);
 }
 if(travel>.5){
   vec2 delta=coord-vec2(shipX,shipZ);
   vec2 local=vec2(.936*delta.x+.352*delta.y,-.352*delta.x+.936*delta.y);
   local.x/=1.007963;
   float aft=100.-local.x,side=abs(local.y);
   float aftDist=local.x+103.9;
   float sternShoulder=exp(-.031*aftDist*aftDist)*(1.-smoothstep(13.7,19.1,side));
   p.y+=sternShoulder*(.67+.31*sin(.61*side+2.16*t+.32*local.x))*sqrt(waveGain);
   float crest=side-.283*aft-2.7;
   float bow=exp(-.0105*crest*crest)*smoothstep(0.,30.,aft)*exp(-.0038*max(aft,0.));
   p.y+=bow*(1.64+1.2*cos(.65*crest-.3*t));
   if(cinematic>.5 && local.x>34. && local.x<99. && side<33.){
     vec2 atHull=mat2(.936,-.352,.352,.936)*(p.xz-vec2(shipX,shipZ));
     atHull.x/=1.007963;
     float edge=abs(atHull.y)-halfBreadth(atHull.x);
     float sheet=bowSheet(atHull.x,atHull.y,t)*sqrt(waveGain);
     float surge=sheet*exp(-.136*(edge-.86)*(edge-.86));
     p.y+=1.51*surge;
     p.xz+=vec2(-.352,.936)*sign(local.y)*.32*surge;
   }
   float ds=side-.326*aft;
   float path=exp(-.00087*ds*ds)*smoothstep(50.,115.,aft)*exp(-max(aft-180.,0.)*.0028);
   p.y+=path*(.53*cos(.28*ds+.3*t)+.29*cos(.464*ds-.22*t));
   // Transverse deep-water waves at the 6.17 m/s tracking speed.
   // k_model = g / (2 U^2) since a model unit spans half a metre.
   float age=max(0.,-aftDist),k=.12885;
   float width=8.+age*.17;
   float train=smoothstep(0.,24.,age)*exp(-.0063*age-.72*side*side/(width*width));
   float phase=k*(age+.46*side*side/(31.+age));
   p.y+=train*(.41*cos(phase)+.14*cos(phase*2.));
   if(cinematic>.5){
     // An independent curling ridge rolls away from the pressure front.
     float distSide=side-.204*aft-5.6;
     float run=smoothstep(1.,17.,aft)*exp(-.008*max(0.,aft-23.));
     float blade=exp(-.047*distSide*distSide)*run;
     float curl=.5+.5*sin(.368*aft-2.15*t+.68*sin(.127*local.y+t));
     p.y+=blade*(1.2+.77*curl)*sqrt(waveGain);
     p.xz+=vec2(-.352,.936)*sign(local.y)*blade*.82*curl;
   }
 }
 pos=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;

// Reuse the vessel's reflection pass. Retain the actual outlines of the
// buildings, rock armour and tree crowns, without a second shadow pass.
// One reflection draw per geometry family. Never clone the full campus.
function createShoreMirror(T,scene){
 const mirror=new T.Group(),direction=new T.Vector3();
 scene.add(mirror);mirror.visible=false;
 let source=null;
 const paint=new T.MeshLambertMaterial({color:0xe0e7f0,side:T.DoubleSide});
 function build(root){
   source=root;
   for(const inst of root.children){
     if(!inst.isInstancedMesh || !inst.instanceColor || inst.material.transparent)continue;
     const g=inst.geometry,mat=inst.material;
     const m=new T.Matrix4(),rows=[];
     for(let i=0;i<inst.count;i++){
       inst.getMatrixAt(i,m);
       const p=m.elements;
       if(Math.abs(p[12])>460||p[14]<-310||p[13]<-4.5)continue;
       const scale=new T.Vector3().setFromMatrixScale(m);
       if(Math.max(scale.x,scale.y,scale.z)<1.37||scale.y<.23)continue;
       rows.push(i)
     }
     if(!rows.length)continue;
     const instMirror=new T.InstancedMesh(g,mat.map?mat:paint,rows.length);
     const c=new T.Color();
     rows.forEach((i,k)=>{
       inst.getMatrixAt(i,m);inst.getColorAt(i,c);
       instMirror.setMatrixAt(k,m);instMirror.setColorAt(k,c)
     });
     instMirror.name='水面倒影 · '+inst.name;
     mirror.add(instMirror);
   }
 }
 return (root,cam)=>{
   mirror.visible=false;
   if(!root||cam.position.z<-197.)return;
   cam.getWorldDirection(direction);
   if(direction.z>.62&&cam.position.z>-171)return;
   if(!source)build(root);
   mirror.position.copy(root.position);mirror.position.y*=-1;
   mirror.scale.copy(root.scale);mirror.scale.y*=-1;
   mirror.visible=true
 }
}
