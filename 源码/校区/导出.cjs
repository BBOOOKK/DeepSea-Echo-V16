// Capture the exact same 3D assets used in the offline scene, in local metres.
const {chromium}=require('playwright-core'),path=require('node:path'),fs=require('node:fs');
(async()=>{
 const src=path.resolve(__dirname,'..'),dir=path.resolve(process.argv[2]||path.join(src,'qa','东门模型'));
 fs.mkdirSync(dir,{recursive:true});
 const browser=await chromium.launch({channel:process.env.ECHO_BROWSER||(process.platform==='win32'?'msedge':'chrome'),headless:true});
 try{
  const p=await browser.newPage({offline:true,viewport:{width:1280,height:720}});
  for(let f of ['three.min.js','flags.js','campus.js','camera.js','south.js'])await p.addScriptTag({path:path.join(src,f)});
  // Feed the texture the same measured samples as the lecture and browser.
  const html=fs.readFileSync(path.join(src,'index.html'),'utf8');
  const lab=fs.readFileSync(path.join(src,'experiments.js'),'utf8');
  const part=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);if(i<0||j<=i)throw Error('Missing '+a);return s.slice(i,j)};
  const script=[part(html,'const $=id=>document.getElementById(id)','let targets,seed'),part(html,'function rng(s)','function config()'),
    part(html,'function correlate(','function refresh()'),part(lab,'function echoTheory(','function echoDual(')].join('\n');
  await p.addScriptTag({content:script});
  await p.exposeFunction('imageFile',(name,data)=>fs.writeFileSync(path.join(dir,name),Buffer.from(data.split(',')[1],'base64')));
  await p.exposeFunction('windFile',(i,data)=>fs.writeFileSync(path.join(dir,'wind'+i+'.bin'),Buffer.from(data,'base64')));
  const pack=await p.evaluate(async()=>{
    await OUCFlags.ready();
    const T=THREE,scene=new T.Scene(),land=westCoastCampus(T,scene),data=[],images=new Map();
    const flags=[],cameras=[];
    const south=southHall(T,land.root);
    south.updateMatrix();
    land.animate(0,1);
    for(const o of [...land.root.children.filter(x=>x.isMesh),...south.children.filter(x=>x.isMesh)]){
      o.updateMatrix();
      const g=o.geometry,m=o.material;
      if(m.userData.shadow||m.transparent&&o.parent!==south)continue;
      const txt=m.map;
      let tex;
      if(txt){
        if(!images.has(txt.image)){
          const name='surface'+images.size+'.png';
          images.set(txt.image,name);
          await imageFile(name,txt.image.toDataURL('image/png'));
        }
        tex=images.get(txt.image)
      }
      const cloth=o.name==='国旗'||o.name.includes('校旗');
      const gust=!!m.userData.motion;
      const wind=cloth||gust;
      const pack={name:o.name,tex,cloth,gust,rough:m.roughness??.73,metal:m.metalness??.01,alpha:!!m.alphaTest,wind:wind?flags.length:-1,
        opacity:m.opacity,emission:o.parent===south&&m.isMeshBasicMaterial?(m.map?1.12:7):0,
        xyz:[...g.attributes.position.array],uv:[...g.attributes.uv.array],repeat:txt?txt.repeat.toArray():[1,1],
        ix:g.index?[...g.index.array]:Array.from({length:g.attributes.position.count},(_,i)=>i),
        transform:o.matrix.elements,color:m.color.toArray()};
      if(wind)flags.push(g.attributes.position);
      if(o.isInstancedMesh){
        const groups=new Map(),mat=new T.Matrix4(),col=new T.Color();
        for(let i=0;i<o.count;i++){
          o.getMatrixAt(i,mat);o.getColorAt(i,col);
          if(o.parent===south)mat.premultiply(south.matrix);
          let name=o.parent===south?(gust?o.name:south.name):o.userData.zones[i];
          if(!groups.has(name))groups.set(name,[]);
          groups.get(name).push([mat.elements.slice(),col.multiply(m.color).toArray()])
        }
        for(let [name,group] of groups)data.push({...pack,name,group})
      }else data.push(pack)
    }
    // Capture curtains and paper as well as the three cloth flags.
    // Capture the full 60 Hz display mesh over one six-second period.
    // Interpolating 30 Hz key positions alone shortens folded hems.
    const steps=Array.from({length:360},(_,i)=>i);
    for(let j=0;j<flags.length;j++){
      let a=flags[j],blob=new Float32Array(a.array.length*steps.length);
      for(let [k,n] of steps.entries()){land.animate(n/60,1);blob.set(a.array,a.array.length*k)}
      const encoded=await new Promise(ok=>{const reader=new FileReader();reader.onload=()=>ok(reader.result.split(',')[1]);reader.readAsDataURL(new Blob([blob]))});
      await windFile(j,encoded)
    }
    let rail=coastCamera(),cam=new T.PerspectiveCamera(45,16/9,.01,3000);
    for(let frame=0;frame<720;frame++){
      const t=frame/719,shift=(t-.75)*141;
      rail.frame(t);rail.advance(cam,16/9,.936*shift,.352*shift);
      const a=cam.position.clone().sub(land.root.position).multiplyScalar(.5);
      cameras.push([...a.toArray(),...cam.getWorldDirection(new T.Vector3()).toArray(),18/Math.tan(cam.fov*Math.PI/360)/(16/9)])
    }
    return {data,steps,cameras}
  });
  fs.writeFileSync(path.join(dir,'geometry.json'),JSON.stringify(pack));
  console.log('校区网格',pack.data.length,'旗帜形态',pack.steps.length,'相机',pack.cameras.length);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
