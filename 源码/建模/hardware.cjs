/* Assemble the same railings, rigging, radar, lab equipment and deck fittings as
   the web app. The Blender file keeps them separately from the master meshes. */
const path=require('path'), fs=require('fs'), vm=require('vm'), T=require('../three.min.js');
global.document={createElement:()=>({getContext:()=>({fillText(){}})})};
if(process.argv.includes('--ensign')){
 // Read the same physical solution as the browser, including corner pins.
 // No texture is generated here. The packed flag texture is managed in Blender.
 global.Image=class {};
 vm.runInThisContext(fs.readFileSync(path.resolve(__dirname,'../flags.js'),'utf8'));
 const g=new T.PlaneGeometry(4.8,3.2,32,16);
 const update=OUCFlags.cloth(g,{width:4.8,height:3.2,ship:true});
 const frames=[];
 for(let k=0;k<=180;k++){
   update(k/30);
   const v=g.attributes.position,a=[];
   for(let j=16;j>=0;j--)for(let i=0;i<=32;i++){
     let n=33*j+i;
     a.push([-6.44+v.getX(n),72.65+v.getY(n),v.getZ(n)].map(q=>+q.toFixed(6)))
   }
   frames.push(a)
 }
 process.stdout.write(JSON.stringify(frames),()=>process.exit(0));
}else{
const source=fs.readFileSync(path.resolve(__dirname,'../vessel.js'),'utf8');
vm.runInThisContext(source);
const ship=new T.Group,lib=new Map;
ship.userData.hardwareOnly=true;
const mat=ink=>{
 if(!lib.has(ink)){let m=new T.MeshStandardMaterial({color:ink});m.userData.ink=ink;lib.set(ink,m)}
 return lib.get(ink);
};
const group=p=>{let g=new T.Group;p.add(g);return g};
function mesh(p,g,m,x=0,y=0,z=0){let o=new T.Mesh(g,m);p.add(o);o.position.set(x,y,z);return o}
function box(p,x,y,z,w,h,d,m){return mesh(p,new T.BoxGeometry(w,h,d),mat(m),x,y,z)}
function ball(p,x,y,z,w,h,d,m){const a=mesh(p,new T.SphereGeometry(1,...vesselBallSegments(w,h,d)),mat(m),x,y,z);a.scale.set(w,h,d);return a}
function rod(p,a,b,r,m){let d=new T.Vector3(...b).sub(new T.Vector3(...a)),o=mesh(p,new T.CylinderGeometry(r,r,d.length(),vesselRodSegments(r)),mat(m));o.position.set(...a).addScaledVector(d,.5);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return o}
enrichVessel({T,ship,auvs:[],group,mesh,mat,box,ball,rod,white:0xf2f6fa,dark:0x0a2842,orange:0xff5823,yellow:0xffb022});
ship.updateMatrixWorld();
const parts={};
ship.traverse(o=>{
 if(!o.isMesh||o.material.map)return;
 const [x,y,z]=o.position.toArray();
 const where=o.parent.name==='radar'?'Radar':(y>42?'Top':x>51?'Foredeck':x<-44?'Aft':y>20?'House':'Shell')+(z>0?' R':' L');
 const key=where+':'+o.material.userData.ink;
 const dst=parts[key]??={v:[],f:[],n:[]};
 const g=o.geometry.clone().applyMatrix4(o.matrixWorld),v=g.attributes.position.array,i=g.index?.array,n=g.attributes.normal.array;
 const first=dst.v.length;
 for(let k=0;k<v.length;k+=3)dst.v.push([v[k],-v[k+2],v[k+1]].map(x=>+x.toFixed(5)));
 for(let k=0;k<n.length;k+=3)dst.n.push([n[k],-n[k+2],n[k+1]].map(x=>+x.toFixed(6)));
 if(i)for(let k=0;k<i.length;k+=3)dst.f.push([i[k]+first,i[k+1]+first,i[k+2]+first]);
});
process.stdout.write(JSON.stringify(parts));

}
