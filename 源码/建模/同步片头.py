"""V16.0 开场。手动运行，从同一源码目录的 route.json 更新摄影机与船心动画。
不自动保存，不写入外部文件。运行前请另存自行调整过的关键帧。
"""
from pathlib import Path
from math import sin,cos,exp,sqrt,hypot,pi,log
import bpy,math,json,hashlib,numpy as np
from mathutils import Matrix, Vector
route=Path(bpy.data.filepath).resolve().parent.parent/'route.json'
frames=np.asarray(json.loads(route.read_text(encoding='utf8')),dtype=float)
assert frames.shape==(1921,7) and np.isfinite(frames).all()
s=bpy.context.scene
cam=s.camera
rig=cam.parent
ship=s.objects['东方红3 · 船心']
assert cam.name=='横滚补偿' and rig.name=='连续运镜'
assert len(ship.children)>0 and all(abs(o.rotation_euler.z+.36)<1e-5 for o in ship.children)
# 复用校区/五分钟净空.py 的双频带长波响应。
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
count=len(frames)
time=np.arange(count)/60
pose=[motion(i) for i in time]
x,y,z,yaw,tilt,f,bank=frames.T
for o in (rig,cam,cam.data,ship):o.animation_data_clear()
def channel(ob,path,index,values,step=False):
    ob.keyframe_insert(data_path=path,index=index,frame=1)
    ad=ob.animation_data
    curves=ad.action.layers[0].strips[0].channelbag(ad.action_slot).fcurves
    fc=next(c for c in curves if c.data_path==path and c.array_index==max(index,0))
    points=fc.keyframe_points
    points.add(count-1)
    points.foreach_set('co',np.column_stack((np.arange(1,count+1),values)).astype(np.float32).ravel())
    for k in points:k.interpolation='CONSTANT' if step else 'LINEAR'
    fc.update()
for i,v in enumerate([x,-z,y]):channel(rig,'location',i,v)
rig.rotation_mode='XYZ'
rig.rotation_euler[1]=0
channel(rig,'rotation_euler',0,tilt+pi/2)
channel(rig,'rotation_euler',2,-pi/2-yaw)
channel(rig,'["bank"]',-1,np.degrees(bank))
channel(cam,'rotation_euler',2,bank)
cam.data.clip_end=16000
channel(cam.data,'clip_start',-1,np.where(time<9,.075,1),True)
channel(cam.data,'lens',-1,36*f)
# 船体子集合已绕 Z 转过 −0.36 rad，先消除叠加的艏向角。
ship.rotation_mode='QUATERNION'
xyz=np.asarray([tuple(p) for p,r in pose])
quat=np.asarray([tuple((r@Matrix.Rotation(.36,3,'Z')).to_quaternion()) for p,r in pose])
for i,v in enumerate(xyz.T):channel(ship,'location',i,v)
for i,v in enumerate(quat.T):channel(ship,'rotation_quaternion',i,v)
s.frame_start=1;s.frame_end=count;s.render.fps=60;s.render.fps_base=1.
s.name='从课堂到甲板 · V16.0'
s['route_sha256']=hashlib.sha256(route.read_bytes()).hexdigest()
s['source']='../route.json'
s.timeline_markers.clear()
for frame,label in [
 (1,'黑板发问'),(181,'阶梯座席'),(258,'转向侧窗'),(319,'飞向窗口'),(403,'越过窗台'),(413,'经过执手'),
 (727,'旗阵'),(914,'越过门轴线'),(981,'校名石'),(1087,'回望东门'),(1390,'飞向科考船'),
 (1729,'前甲板'),(1920,'片头末帧'),(1921,'跟船衔接点')]:
    s.timeline_markers.new(label,frame=frame)
s.frame_set(1)
print('V16.0',count,'samples',s['route_sha256'])
