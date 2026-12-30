"""用 Blender 的实际三角网格核对影片摄影机的中心轨迹与近裁面包围球。"""
from pathlib import Path
import bpy,sys,math,json,hashlib
import numpy as np
from mathutils import Vector,Matrix
from mathutils.bvhtree import BVHTree
from collections import defaultdict
from math import sin,cos,exp,sqrt,hypot,pi,log
src=Path(__file__).resolve().parent.parent
def file(name):return src/name
route='route.json'
assets=['校区/西海岸校区东门.blend','建模/东方红3.blend']
reference=[route,*assets,'建模/从课堂到甲板.blend','建模/跟船入水.blend','建模/镜头轨迹.json','flags.js','spectrum.js','ocean.js','south.js','campus.js','ocean-shade.js','spray.js','foam.js','boat-mesh.js','path5.py','建模/LibTV下降轨迹.json','建模/track.py','建模/同步片头.py']
frames=json.loads(file(route).read_text())
dest=Path(sys.argv[sys.argv.index('--')+1]) if '--' in sys.argv else src.parent/'实验记录'/'穿窗与登船.json'
assert len(frames)==1921 and all(len(p)==7 and all(map(math.isfinite,p)) for p in frames)
# Read the actual Blender curves without evaluating all high-resolution meshes
# on every frame. Check the film's JSON inputs independently of the generator.
def read_camera_curves(project, samples):
    bpy.ops.wm.open_mainfile(filepath=str(file(project)),load_ui=False,use_scripts=False)
    s=bpy.context.scene
    assert (s.frame_start,s.frame_end,s.render.fps)==(1,samples,60) and s.render.fps_base==1
    assert all(not lib.is_missing for lib in bpy.data.libraries)
    def fc(o,path,j=0):
        ad=o.animation_data
        channels=ad.action.layers[0].strips[0].channelbag(ad.action_slot).fcurves
        c=next(f for f in channels if f.data_path==path and f.array_index==j)
        return np.array([c.evaluate(i+1) for i in range(samples)])
    def point(obj):return (fc(obj,'location',0),fc(obj,'location',2),-fc(obj,'location',1))
    cam=s.camera
    assert cam.data.sensor_fit=='HORIZONTAL'
    lens=fc(cam.data,'lens')/cam.data.sensor_width
    if samples==1921:
        rig=cam.parent
        assert s['route_sha256']==hashlib.sha256(file(route).read_bytes()).hexdigest()
        assert np.allclose(fc(cam.data,'clip_start'),np.where(np.arange(samples)<540,.075,1))
        return np.column_stack((*point(rig),-pi/2-fc(rig,'rotation_euler',2),fc(rig,'rotation_euler',0)-pi/2,lens,fc(cam,'rotation_euler',2)))
    return np.column_stack((np.arange(samples)/60,*point(cam),*point(cam.constraints[0].target),lens))

def camera_check():
    first=read_camera_curves('建模/从课堂到甲板.blend',1921)
    second=read_camera_curves('建模/跟船入水.blend',2221)
    dolly=np.array(json.loads(file('建模/镜头轨迹.json').read_text()))
    assert dolly.shape==second.shape
    err=first-np.asarray(frames)
    pos_error=np.linalg.norm(err[:,:3],axis=1).max()*.5
    angular_error=np.degrees(np.abs(err[:,[3,4,6]])).max()
    lens_error=np.max(np.abs(err[:,5]))
    dolly_error=np.max(np.abs(dolly-second))
    assert pos_error<2e-5 and angular_error<2e-5 and lens_error<1e-7 and dolly_error<1e-6
    # Both samples at the join are in scene units, with the second relative
    # to the moving hull centre. This is a check on the camera inputs only.
    x,y,z,yaw,tilt,f,bank=frames[-1]
    eye=np.array([x-.936*35.25,y,z-.352*35.25])
    diff=np.linalg.norm(eye-dolly[0,1:4])*.5
    d1=np.array([cos(yaw),math.tan(tilt),sin(yaw)])
    d2=dolly[0,4:7]-dolly[0,1:4]
    angle=math.degrees(math.atan2(np.linalg.norm(np.cross(d1,d2)),np.dot(d1,d2)))
    zoom=abs(f-dolly[0,7])
    assert diff<1e-5 and angle<1e-5 and zoom<1e-7 and abs(bank)<1e-7
    return {'片头帧数含衔接点':len(first),'跟船帧数含编辑余量':len(second),
            '片头摄影机最大位置误差_m':float(pos_error),'片头最大角度误差_deg':float(angular_error),
            '片头最大焦距比例误差':float(lens_error),'跟船七列参数与时间列最大绝对误差':float(dolly_error),
            '32秒处两段相机原点差_m':float(diff),'32秒处两段光轴夹角_deg':float(angle),'32秒处焦距比例差':float(zoom)}
camera_alignment=camera_check()
print('相机与工程比对',camera_alignment,flush=True)

# Recompute the CPU hull response of spectrum.js. Match its PRNG sequence,
# Float32 seed storage, material scales and generating functions.
def modes():
    rows=[]
    for L,energy,low,damping,code in [(448,.704,.071,.935,724572),(1600,.756,.019,17.2,16201)]:
        def rand():
            nonlocal code
            code=(1664525*code+1013904223)&0xffffffff
            return code/4294967296
        lst=[]
        total=0
        for j in range(256):
            z=2*pi/L*(j if j<128 else j-256)
            for i in range(256):
                x=2*pi/L*(i if i<128 else i-256)
                k=hypot(x,z)
                if not k or i==128 or j==128:continue
                d=(.74*x+.6726*z)/k
                h=exp(-((low/k)**2))*exp(-((damping*k)**2))/k**4*(.12+.88*d*d)*(1 if d>0 else .12)
                amp=sqrt(-log(1-rand())*h);phase=rand()*2*pi
                total+=amp*amp*2
                if k<.132:lst.append((x,z,amp*cos(phase),amp*sin(phase),sqrt(19.62*k)))
        scale=energy/sqrt(total)
        for x,z,a,b,w in lst:
            a,b,w=map(float,np.float32((a,b,w)))
            a,b=map(float,np.float32((a*scale,b*scale)))
            if hypot(a,b)<=.006:continue
            line=.936*x+.352*z;beam=-.352*x+.936*z
            response=exp(-.5*((line*41)**2+(beam*10)**2))
            rows.append((x,z,-(x+z)*L/512,w,2*a*response,2*b*response,line,beam))
    return np.array(rows).T
wx,wz,phase,omega,ampA,ampB,lk,bk=modes()
def motion(t):
    shift=35.25+12.34*(t-32)
    x=.936*shift;z=.352*shift
    a=wx*x+wz*z+phase-omega*t
    h=ampA*np.cos(a)-ampB*np.sin(a)
    dh=-ampA*np.sin(a)-ampB*np.cos(a)
    heave=.31+1.06*.87*sum(h)
    pitch=1.06*max(-.024,min(.024,sum(dh*lk)))
    roll=1.06*max(-.031,min(.031,-.79*sum(dh*bk)))
    # Three (x,y,z) -> Blender (x,-z,y). Three uses Euler order YXZ.
    rot=Matrix.Rotation(-.36,3,'Z') @ Matrix.Rotation(roll,3,'X') @ Matrix.Rotation(-pitch,3,'Y')
    return Vector((x,-z,heave)),rot
bpy.ops.wm.read_factory_settings(use_empty=True)
campus=[];ship=[]
for j,source in enumerate(assets):
    with bpy.data.libraries.load(str(file(source)),link=True) as (names,link):
        link.collections=[c for c in names.collections if c!='镜头与日光' and (not j or c[:2].isdigit() and not c.startswith('08'))]
    for c in link.collections:
        bpy.context.scene.collection.children.link(c)
        (ship if j else campus).append(c)
bpy.context.view_layer.update()
deps=bpy.context.evaluated_depsgraph_get()
def arrays(o):
    obj=o.evaluated_get(deps)
    m=obj.data
    vertices=np.zeros((len(m.vertices),3),np.float32)
    m.vertices.foreach_get('co',vertices.ravel())
    A=np.asarray(obj.matrix_world)
    vertices=vertices@A[:3,:3].T+A[:3,3]
    m.calc_loop_triangles()
    faces=np.zeros((len(m.loop_triangles),3),np.int32)
    m.loop_triangles.foreach_get('vertices',faces.ravel())
    return vertices,faces
def combine(group):
    vertices=[];triangles=[];mapping=[];offset=0
    for name,v,f in group:
        vertices.append(v)
        triangles.append(f+offset)
        mapping.extend([name]*len(f))
        offset+=len(v)
    return BVHTree.FromPolygons(np.concatenate(vertices).tolist(),np.concatenate(triangles).tolist(),all_triangles=True),mapping
def clean(value):return round(float(value),5)
def vec(v):return [clean(x) for x in v]
def profile(key,data,track):
    bvh,names=combine(data)
    best=bound=math.inf
    hit=[]
    for i,p in enumerate(track):
        _,_,j,d=bvh.find_nearest(p)
        if d<best:best,index,part=d,i,names[j]
        if i:
            dr=p-track[i-1]
            if dr.length>1e-7 and bvh.ray_cast(track[i-1],dr.normalized(),dr.length)[0] is not None:hit.append(i)
            # Distance to a fixed set is 1-Lipschitz. The minimum over a span is
            # bounded below by the lesser end distance minus half the chord.
            bound=min(bound,min(d,prev)-dr.length/2-max(radius[i],radius[i-1]))
        prev=d
    checks[key]={'最近帧_零起点':index,'秒':clean(index/60),'最近网格':part,'中心最小采样距离_m':clean(best),
                 '近裁面包围球沿折线保守余量_m':clean(bound),'中心穿面区间的末帧':hit}
    print(key,checks[key],flush=True)
    return bvh,names
world=[Vector((x,-z,y)) for x,y,z,*_ in frames]
ashore=[(p-Vector((0,290,8)))*.5 for p in world]
sea=[motion(i/60) for i in range(len(frames))]
aboard=[R.transposed()@(p-q)*.5 for p,(q,R) in zip(world,sea)]
# Include the entire near rectangle, regardless of roll. Projection uses
# horizontal lens factor, aspect ratio 16:9 and the clip depths in ocean.js.
radius=[(.075 if i<540 else 1)*.5*sqrt(1+(1+(9/16)**2)/(4*f[5]**2)) for i,f in enumerate(frames)]
groups=defaultdict(list);checks={}
school='学习综合体南楼 · 304303'
for col in campus:
    for o in col.objects:
        if o.type!='MESH':continue
        v,f=arrays(o)
        if col.name in ('旗阵','室内风动'):
            # Contain animated cloth in a box spanning every baked key.
            states=o.data.shape_keys.key_blocks
            points=np.empty((len(states),len(states[0].data),3),dtype=np.float32)
            for i,state in enumerate(states):state.data.foreach_get('co',points[i].reshape(-1))
            lo=points.min(axis=(0,1));hi=points.max(axis=(0,1))
            vv=np.array([[x,y,z] for x in [lo[0],hi[0]] for y in [lo[1],hi[1]] for z in [lo[2],hi[2]]])
            ff=np.array([[0,1,3],[0,2,3],[4,5,7],[4,6,7],[0,1,5],[0,4,5],[2,3,7],[2,6,7],[0,2,6],[0,4,6],[1,3,7],[1,5,7]])
            groups['旗面全周期包围盒' if col.name=='旗阵' else '窗帘及讲义全周期包围盒'].append((o.name,vv,ff))
            continue
        if col.name=='海军路与护岸':
            c=v[f].mean(axis=1)
            # Lamp posts are spaced at x = ±29, ±58 ... m. Include all
            # faces of their shafts and cantilever arms along both curbs.
            take=(np.abs(c[:,0])>28.6)&(np.abs(c[:,0])<262)&(np.abs(c[:,0]-np.rint(c[:,0]/29)*29)<.3)&(c[:,2]>.19)&(np.abs(c[:,1]+25)<10.5)&(np.abs(c[:,1]+25)>7.)
            if take.any():groups['海军路路灯'].append((o.name,v,f[take]))
        if col.name!='远山':groups[col.name].append((o.name,v,f))
# Cross-check both casements using un-bevelled boxes in addition to the imported mesh.
for sign in (-1,1):
 a=1.305
 hinge=2.7+sign*.827
 def leaf(u,y,w,h,d,depth=0):
  points=[]
  for i in [u-w/2,u+w/2]:
   for j in [depth-d/2,depth+d/2]:
    for k in [y-h/2,y+h/2]:
     x=hinge-sign*i*cos(a)+sign*sin(a)*j
     z=.06+sin(a)*i+cos(a)*j
     points.append([x-90,100-z,k+9.8])
  faces=np.array([[0,1,3],[0,2,3],[4,5,7],[4,6,7],[0,1,5],[0,4,5],[2,3,7],[2,6,7],[0,2,6],[0,4,6],[1,3,7],[1,5,7]])
  groups['两扇开启窗及执手'].append(('窗扇 '+str(sign),np.array(points),faces))
 leaf(.418,2.16,.783,2.016,.021)
 for u in [.017,.816]:
  leaf(u,2.16,.047,2.105,.079)
  leaf(u,2.16,.018,2.051,.009,-.04)
  leaf(u+.025 if u<.2 else u-.025,2.16,.004,2.012,.038)
 for y in [1.14,3.18]:leaf(.418,y,.815,.064,.079)
 leaf(.809,2.032,.025,.095,.124,-.086)
 for y in [1.987,2.074]:leaf(.809,y,.016,.01,.009,-.126)
 leaf(.809,2.024,.039,.044,.038,-.131)
 leaf(.809,1.97,.034,.193,.041,-.15)
 leaf(.809,1.881,.032,.007,.039,-.15)
 leaf(.809,2.039,.031,.01,.034,-.15)
 for yy in [1.34,2.85]:
  leaf(0,yy,.078,.167,.108)
  for dy in [-.043,.043]:leaf(0,yy+dy,.081,.004,.109)
for key,items in groups.items():
    tree,_=profile(key,items,ashore)
    if key==school:room=tree
vessel=[(o.name,*arrays(o)) for col in ship for o in col.objects if o.type=='MESH']
hull,names=profile('东方红3随浪运动网格',[(name,v*.5,f) for name,v,f in vessel],aboard)
i=402;centre=ashore[i]
assert abs(centre.y-100)<1e-4 and ashore[i-1].y>100>ashore[i+1].y
# Measure the actual clear opening on the pane plane. ±X are the lower
# and higher local x sides; ±Z are sill and lintel, all in Blender axes.
gaps=[room.ray_cast(centre,Vector(axis),2)[3] for axis in ((-1,0,0),(1,0,0),(0,0,-1),(0,0,1))]
assert all(x is not None and x>0 for x in gaps)
window={'秒':clean(i/60),'帧_零起点':i,'窗心摄影机_教室局部XYZ_m':vec((centre.x+90,centre.z-9.8,100-centre.y)),
        '两侧净空_较小X至较大X_m':vec(gaps[:2]),'窗台及上框净空_m':vec(gaps[2:]),'净宽_m':clean(sum(gaps[:2])),'净高_m':clean(sum(gaps[2:])),
        '近裁面包围球半径_m':clean(radius[i]),'南楼教学模型最高点_相对校园地面_m':clean(max(v[:,2].max() for _,v,f in groups[school]))}
def landing(n):
    q=aboard[n]
    pt,no,j,d=hull.ray_cast(q,Vector((0,0,-1)),20)
    assert pt is not None
    return {'秒':clean(n/60),'帧_零起点':n,'船体坐标_艏向左舷向上_m':vec(q),'正下方网格':names[j],'沿船体竖轴净高_m':clean(d)}
deck=[landing(1919),landing(1920)]
print(window,deck,flush=True)
passed=all(not d['中心穿面区间的末帧'] and d['近裁面包围球沿折线保守余量_m']>0 for d in checks.values())
report={'核对通过':passed,'用途':'教学场景中的虚拟摄影机。几何尺寸与航线不供实地飞行或导航。',
'轨迹':'五分钟影片开场 32 秒 × 60 帧/秒。零起点帧 0 至 1919 对应片头，另验 1920 处跟船衔接点。',
'输入SHA256':{n:hashlib.sha256(file(n).read_bytes()).hexdigest() for n in reference},
'联动工程与32秒衔接':camera_alignment,'穿窗':window,'艏甲板':deck,'逐帧与相邻帧核对':checks,
'方法':['教室按全部网格核对。另用窗扇与执手的未倒角外形保守复查。','从校区及船舶工程读取三角面，逐帧计算摄影机中心至最近表面的欧氏距离，对相邻点连线做射线求交。距离均为模型米。','近裁面以包住四角的球代替。每段取两端较小距离减去半段长度及较大球半径。在各自坐标系中把相邻帧连成直线。','船体按约 6.17 m/s 平移并旋转。用 spectrum.js 的双频段长波响应复算升沉、纵摇、横摇，海况系数 1.06。船体坐标轴随船一起转动。'],
'范围':['同步核对读取 Blender 动画曲线和影片轨迹文件，覆盖摄影机的输入参数。最终合成时的水线、海况附加运动和图像效果需另看成片。','模型不能证明实际楼层外形、窗向或实地净空。省略远山、水面着色、浪花、浮尘和材质透明度。树叶按静态整张网格，校园旗面、窗帘及活动讲义按全部形态的外包盒。','船上使用 Blender 网格。网页另绘的粒子、小附件和部件动画差异未逐项覆盖。近裁面包围球测试只覆盖逐帧及相对坐标折线。']}
def lens_profile(lo,hi):
    x=np.asarray(frames)[round(lo*60):round(hi*60)+1,:]
    angle=np.degrees(2*np.arctan(.5/x[:,5]))
    return {'取样时段_秒':[lo,hi],'帧数':len(x),'最小水平视场_度':clean(angle.min()),
            '最大水平视场_度':clean(angle.max()),'水平视场变化率绝对值上界_度每秒':clean(60*abs(np.diff(angle)).max())}
report['视场复查']=[lens_profile(6.70,11.31),lens_profile(10.50,14.31),lens_profile(12.14,14.30),lens_profile(17.45,18.83),lens_profile(17.2,1154/60)]
xyz=np.array(frames)[:,:3]
yaw_deg=np.degrees(np.array(frames)[:,3])
edge_speed=np.linalg.norm(np.diff(xyz,axis=0),axis=1)*30
turn_speed=np.diff(yaw_deg)*60
def slew(a,b):
    speed=turn_speed[a:b];accel=np.diff(speed)*60
    return dict(帧区间=[a,b],偏航角速度绝对峰值_deg_s=clean(abs(speed).max()),偏航角加速度绝对峰值_deg_s2=clean(abs(accel).max()),
                模型线速度峰值_m_s=clean(edge_speed[a:b].max()))
report['运动复查']=[slew(a,b) for a,b in [(0,1920),(402,630),(780,960),(1032,1154),(1154,1440)]]
dest.parent.mkdir(parents=True,exist_ok=True)
dest.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
assert passed
