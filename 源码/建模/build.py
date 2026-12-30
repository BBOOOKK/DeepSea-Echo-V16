"""Rebuild the editable teaching model of Dong Fang Hong 3.
Scene coordinates in this script: +x bow, +y up, +z starboard. Blender uses
(x,-z,y), with the scene unit set to 0.5 m. Nominal dimensions only.
"""
import bpy,bmesh,math,os,json,shutil,subprocess,runpy,re,base64,tempfile
from pathlib import Path
from math import pi,sin,cos,radians
from mathutils import Vector,Matrix

HERE=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene.unit_settings.scale_length=.5
scene.unit_settings.length_unit='METERS'
scene.render.engine='CYCLES'
scene.cycles.samples=48
scene.render.resolution_x=2400
scene.render.resolution_y=1350
scene.render.resolution_percentage=100
scene['purpose']='东方红3 教学外观重建。船长约 103.8 米，非实船施工图。默认相机朝向右舷。'
scene['axes']='X toward bow, Z up, starboard at negative Y. One scene unit = 0.5 metre.'
scene.world=bpy.data.worlds.new('Overcast')
scene.world.color=(.42,.52,.64)
HULL=0xe6edf3
WHITE=0xf2f6fa
DECK=0x737f84
TEAK=0x548b84
TRIM=0x233b4d
DARK=0x263641
RECESS=0x142531
SEAL=0x174451
GLASS=0x0c2a3d
PORT=0x163444
BRIDGE=0x1b455b
STEEL=0x718795
METAL=0xc9d7de
RED=0xcb311d
SAFETY=0xf3ac30
BLACK=0x263545
UNDER=0xa33621
LAMP=0xffcc76
ELECTRIC=0x69cbd4
materials={}
collections={}
def collect(name):
    if name not in collections:
        c=bpy.data.collections.new(name)
        scene.collection.children.link(c)
        collections[name]=c
    return collections[name]
def material(ink):
    if ink not in materials:
        name={HULL:'01 · Shell white',WHITE:'02 · Superstructure',METAL:'03 · Aluminium',BRIDGE:'04 · Bridge glazing',GLASS:'05 · Windows',RED:'06 · Deck handling',UNDER:'07 · Anti-fouling',ELECTRIC:'08 · Instruments'}.get(ink,'Ship')
        m=bpy.data.materials.new(name+' · %06X'%ink)
        m['ink']=ink
        c=tuple(((ink>>k&255)/255.)**2.2 for k in [16,8,0])+(1.,)
        m.diffuse_color=c
        m.metallic=.41 if ink in [STEEL,METAL] else .09
        m.roughness=.23 if ink in (GLASS,PORT,BRIDGE,STEEL,METAL) else .48
        m.use_nodes=True
        bs=m.node_tree.nodes.get('Principled BSDF')
        bs.inputs['Base Color'].default_value=c
        bs.inputs['Metallic'].default_value=m.metallic
        bs.inputs['Roughness'].default_value=m.roughness
        if ink in (BRIDGE,PORT):
            bs.inputs['Transmission Weight'].default_value=.6
            bs.inputs['IOR'].default_value=1.47
        if ink==BRIDGE:
            # Physical laminated glass on Cycles. Use one tinted optical layer
            # on the GPU instead, so two blended sheets never fight for depth.
            bs.inputs['Base Color'].default_value=(.46,.718,.786,1.)
            bs.inputs['Roughness'].default_value=.081
            bs.inputs['Transmission Weight'].default_value=.889
            bs.inputs['Coat Weight'].default_value=.105
            bs.inputs['Coat Roughness'].default_value=.073
            bs.inputs['Metallic'].default_value=0.
            # Individual front pane laminates scatter the sky slightly
            # differently. A stable panel ID drives roughness in Cycles.
            n=m.node_tree.nodes.new;link=m.node_tree.links.new
            info=n('ShaderNodeObjectInfo');info.location=(-650,-90)
            polish=n('ShaderNodeMapRange');polish.location=(-415,-90)
            polish.inputs['To Min'].default_value=.052
            polish.inputs['To Max'].default_value=.134
            link(info.outputs['Random'],polish.inputs['Value'])
            link(polish.outputs['Result'],bs.inputs['Roughness'])
        if ink in (LAMP,ELECTRIC):
            bs.inputs['Emission Color'].default_value=c
            bs.inputs['Emission Strength'].default_value=.74
        if ink in [HULL,WHITE,RED,DECK,TEAK]:
            n=m.node_tree.nodes.new;link=m.node_tree.links.new
            pos=n('ShaderNodeTexCoord')
            noise=n('ShaderNodeTexNoise')
            noise.inputs['Scale'].default_value=15. if ink in [DECK,TEAK] else 32.
            noise.inputs['Detail'].default_value=2.
            link(pos.outputs['Object'],noise.inputs['Vector'])
            bump=n('ShaderNodeBump')
            bump.inputs['Strength'].default_value=.14
            bump.inputs['Distance'].default_value=.009 if ink in [DECK,TEAK] else .003
            link(noise.outputs['Fac'],bump.inputs['Height']);link(bump.outputs[0],bs.inputs['Normal'])
            sheen=n('ShaderNodeMapRange')
            sheen.inputs['To Min'].default_value=.33 if ink!=DECK else .49
            sheen.inputs['To Max'].default_value=.52 if ink!=DECK else .68
            link(noise.outputs['Fac'],sheen.inputs['Value']);link(sheen.outputs[0],bs.inputs['Roughness'])
            bs.inputs['Coat Weight'].default_value=.078 if ink!=DECK else 0.
            if ink in (DECK,TEAK):
                puddle=n('ShaderNodeTexNoise');puddle.inputs['Scale'].default_value=.37
                puddle.inputs['Detail'].default_value=4.
                link(pos.outputs['Object'],puddle.inputs['Vector'])
                coat=n('ShaderNodeMapRange')
                for name,k in [('From Min',.434),('From Max',.614),('To Min',.011),('To Max',.525)]:coat.inputs[name].default_value=k
                link(puddle.outputs['Fac'],coat.inputs['Value']);link(coat.outputs[0],bs.inputs['Coat Weight'])
                bs.inputs['Coat Roughness'].default_value=.136
            if ink==HULL:
                # The top of the splash band changes slowly along each side.
                tide=n('ShaderNodeTexNoise');tide.inputs['Scale'].default_value=.209
                link(pos.outputs['Object'],tide.inputs['Vector'])
                vertical=n('ShaderNodeSeparateXYZ');link(pos.outputs['Object'],vertical.inputs[0])
                mark=n('ShaderNodeMath');mark.operation='MULTIPLY_ADD'
                link(tide.outputs['Fac'],mark.inputs[0]);mark.inputs[1].default_value=-2.82
                link(vertical.outputs[2],mark.inputs[2])
                layer=n('ShaderNodeMapRange')
                for name,k in [('From Min',-.67),('From Max',3.05),('To Min',.88),('To Max',.037)]:layer.inputs[name].default_value=k
                link(mark.outputs[0],layer.inputs['Value']);link(layer.outputs[0],bs.inputs['Coat Weight'])
                bs.inputs['Coat Roughness'].default_value=.169
                base=n('ShaderNodeMixRGB')
                base.inputs[1].default_value=c;base.inputs[2].default_value=(.462,.581,.65,1.)
                link(layer.outputs[0],base.inputs[0]);link(base.outputs[0],bs.inputs['Base Color'])
        materials[ink]=m
    return materials[ink]
def point(v):
    return (v[0],-v[2],v[1])
def build(name,verts,faces,ink,bevel=0,smooth=False,web=True,check=False,raw=False):
    geo=bpy.data.meshes.new(name)
    geo.from_pydata(verts if raw else [point(v) for v in verts],[],faces)
    inks=ink if type(ink)==list else [ink]
    palette=list(dict.fromkeys(inks))
    for key in palette:geo.materials.append(material(key))
    if len(palette)>1:
        for f,col in zip(geo.polygons,inks):f.material_index=palette.index(col)
    if check:
        bm=bmesh.new();bm.from_mesh(geo)
        bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
        bm.to_mesh(geo);bm.free()
    if smooth:
        for f in geo.polygons:f.use_smooth=len(f.vertices)<=4
    geo.update()
    ob=bpy.data.objects.new(name,geo)
    collect(section).objects.link(ob)
    ob['web_mesh']=web
    if bevel:
        b=ob.modifiers.new('Edge radii','BEVEL')
        b.width=bevel;b.segments=4 if bevel>=.13 else 3;b.limit_method='ANGLE';b.angle_limit=.65
        b.harden_normals=True
        wn=ob.modifiers.new('Panel normals','WEIGHTED_NORMAL')
        wn.keep_sharp=True
    return ob

def rect(x0,x1,y0,y1,r,steps=4):
    a=[]
    for x,y,t in [(x1-r,y1-r,0),(x0+r,y1-r,1),(x0+r,y0+r,2),(x1-r,y0+r,3)]:
        for j in range(steps+1):
            v=(t+j/steps)*pi*.5
            a.append((x+r*cos(v),y+r*sin(v)))
    return a

def loft(name,layers,ink,bevel=0,smooth=False,cap=True):
    w=len(layers[0]);v=sum(layers,[]);faces=[]
    for j in range(len(layers)-1):
        for i in range(w):
            a=j*w+i;b=j*w+(i+1)%w
            faces.append((a,b,b+w,a+w))
    if cap:faces.extend([tuple(reversed(range(w))),tuple(range(len(v)-w,len(v)))])
    return build(name,v,faces,ink,bevel,smooth,check=True)

def slab(name,x0,x1,y0,y1,z,r,col,bevel=.045):
    return loft(name,[[(x,h,w) for x,w in rect(x0,x1,-z,z,r)] for h in [y0,y1]],col,bevel)
def block(name,x,y,z,w,h,b,col,bevel=0):
    return loft(name,[[(x+i*w/2.,y+j*h/2.,z+k*b/2.) for i,k in [(-1,-1),(1,-1),(1,1),(-1,1)]] for j in [-1,1]],col,bevel)

def span(name,a,b,w,h,col,bev=.045):
    d=Vector(b)-Vector(a);c=(Vector(b)+Vector(a))*.5
    ob=block(name,0,0,0,d.length,h,w,col,bev)
    ob.location=point(c)
    ob.rotation_euler=Vector(point(d)).to_track_quat('X','Z').to_euler()
    return ob
def tube(name,p,q,r,col,count=12):
    a=Vector(p);b=Vector(q);axis=(b-a).normalized()
    u=axis.orthogonal().normalized()*r;v=axis.cross(u)
    return loft(name,[[c+u*cos(i*2*pi/count)+v*sin(i*2*pi/count) for i in range(count)] for c in (a,b)],col,0,True)

def width(x):return 18-2.7*((x+88)/15)**2 if x<-88 else 18 if x<44 else 18*(1-min(1,(x-44)/59)**1.86)
def height(x):return 9.5 if x<-47 else 9.5+2.75*(x+47) if x<-43 else 20.5+4*(max(0,(x-45)/58))**2
def sidePoint(x,q,s):
    flare=max(0,(x-48)/55)
    return [x-flare*(1-q)*10.6,height(x)*q,s*width(x)*(1-.045*(1-q)**2-.139*flare*sin(pi*q))]
def sectionCurve(x,s):
    beam=width(x);reach=max(0,(x-48)/55)
    # Twelve above-water offsets and a continuous rounded bilge. At the
    # forward stations the lower sections draw in to a fine wave-cutting foot.
    upper=[sidePoint(x,1-j/12,s) for j in range(13)]
    lower=[]
    for j in range(10):
        angle=j*pi/20.
        taper=1-.94*reach**2
        z=s*beam*.943*cos(angle)**.68*(1-(1-taper)*sin(angle)**2)
        h=-2.-8.13*sin(angle)*(1-.29*reach**4-.35*max(0,(-x-76)/27)**2)
        X=x-reach*11.02+(-8.5*reach+.064*max(-x-43,0))*sin(angle)**2
        lower.append((X,h,z))
    return upper+lower
section='01 · 船体曲面与水线 / Hull'
stations=sorted(set([-103.,-102.94,-102.8,-102.35,-47.,-43.,44.,102.96]+[i*1.25 for i in range(-82,83)]+[i*1.25+.625 for i in range(35,82)]))
curves=[]
for x in stations:
    a=sectionCurve(x,1);b=sectionCurve(x,-1)
    bottom=(a[-1][0],a[-1][1]-.055,0.)
    curves.append(a+[bottom]+b[::-1])
nv=len(curves[0])
verts=sum(curves,[]);faces=[];inks=[]
for ix in range(len(stations)-1):
    for j in range(nv):
        a=ix*nv+j;b=ix*nv+(j+1)%nv
        faces.append((a,b,b+nv,a+nv))
        k=min(j,nv-2-j)
        inks.append(DECK if j==nv-1 else HULL if k<12 else BLACK if k==12 else UNDER)
# Finish the transom and stem in horizontal strakes. Each face shares its
# boundary with the existing shell, including both bilge strips and the keel.
caps=set()
for start in (0,len(verts)-nv):
    for k in range(nv//2):
        caps.add(len(faces))
        v=start+k;w=start+nv-1-k
        faces.append((v,w,w-1,v+1) if w-v>2 else (v,w,w-1))
        inks.append(HULL if k<12 else BLACK if k==12 else UNDER)
shell=build('DFH3 • 纵向型线 / moulded shell',verts,faces,inks,smooth=True,check=True)
for f in shell.data.polygons:
    if f.material_index==3 or f.index in caps:f.use_smooth=False
shell['stations']=len(stations)
shell['length_m']=103.8
shell['beam_m']=18.
# Sheer cap over the curved forebody, with an uninterrupted dark gutter.
for s in (-1,1):
    for key,y0,y1,out,ink in [('Chine',-.26,-.11,.028,STEEL),('Sheer rail',-.07,.15,.07,WHITE)]:
        strip=[]
        for x in stations:
            cx=width(x)
            strip.append([(x,height(x)+y,cx*s+s*j) for y,j in [(y0,-.18),(y0,out),(y1,out),(y1,-.18)]])
        loft(key+' '+str(s),strip,ink,0,True)
# Recesses of the working deck use rounded steel coamings and actual inner walls.
for s in (-1,1):
    for x,w in [(-38,6),(-17,26),(15,21),(40,12)]:
        cx=x
        W=w+3.83
        loops=[]
        for margin,depth in [(0,.04),(.2,.31),(.36,.31),(.53,.12)]:
            loops.append([(u,v,s*(17.99+depth)) for u,v in rect(cx-W/2+margin,cx+W/2-margin,13.43+margin,18.34-margin,1.81-margin,5)])
        loft('工作舱 / Interior', [[(u,h,s*z) for u,h in rect(cx-W/2+.33,cx+W/2-.33,13.79,17.98,1.41,5)] for z in (17.86,18.034)], RECESS)
        for dx in (-1,1):
            tube('卷边 / Jamb',(x+dx*W*.5-dx*.78,15.12,s*18.14),(x+dx*W*.5-dx*.78,16.53,s*18.14),.114,STEEL,8)
        loft('舷侧卷边 / Workshop coaming',loops+[loops[0]],METAL,0,True,False)

section='02 · 舱室与窗井 / Accommodation'
def apertures(name,centre,start,end,h0,h1,y,z,s,front=False):
    # One connected strip per window through paint, proud metal rim, deep
    # reveal and inset pane. The wall isn't hidden behind glazing.
    vertices=[];faces=[];colors=[]
    def project(u,h,d):
        return (z+d,h,u) if front else (u,h,(z+d)*s)
    def face(points,ink):
        faces.append(tuple(reversed(points)) if front or s<0 else tuple(points))
        colors.append(ink)
    for j,u in enumerate(centre):
        half=.95 if not front else .88
        tall=1.15 if not front else .95
        l=start if j==0 else .5*(u+centre[j-1])
        r=end if j==len(centre)-1 else .5*(u+centre[j+1])
        loops=[(rect(l,r,h0,h1,.008,2),0,WHITE)]
        for expand,d,ink in [(0,0,WHITE),(.06,.1,METAL),(.16,.12,STEEL),(.21,-.14,TRIM),(.24,-.16,RECESS)]:
            a=half-expand;b=tall-expand
            loops.append((rect(u-a,u+a,y-b,y+b,.31-expand*.75,2),d,ink))
        for k,(points,d,ink) in enumerate(loops):
            n=len(vertices);w=len(points)
            vertices.extend([project(i,h,d) for i,h in points])
            if k:
                for i in range(w):
                    a=n+i;b=n+(i+1)%w
                    face((a-w,b-w,b,a),ink)
        face(range(n,n+w),PORT)
        def inset(label,dh,d,a,b,c,ink,rank=2):
            ob=block(label,*project(u,y+dh,d),*((c,b,a) if front else (a,b,c)),ink)
            ob['detail_rank']=rank
        inset('舱窗内衬 / Interior',0,-.33,2*half-.37,2*tall-.37,.03,RECESS,0)
        drop=(.105,.48,.071,.22,.91,.144,.39)[(j+int(y))%7]
        inset('隔光帘 / Roller shade',tall-.215-drop/2,-.294,2*half-.44,drop,.026,STEEL,1)
        inset('帘坠 / Hem',tall-.215-drop,-.262,2*half-.44,.048,.045,METAL)
        if front:
            for a in (-1,1):
                for b in (-1,1):
                    q=u+a*(half-.116);h=y+b*(tall-.242)
                    tube('窗框压紧螺母 / Dog',project(q,h,.095),project(q,h,.147),.049,TRIM,6)['detail_rank']=2
        if front:block('前窗眉 / Scuttle hood',z+.16,y+tall+.04,u,.45,.125,2.07,METAL)
        else:
            block('上窗眉 / Drip rail',u,y+tall+.04,(z+.22)*s,2.23,.141,.62,WHITE)
            block('止水条 / Sill',u,y-tall,(z+.12)*s,1.96,.114,.35,METAL)
            if u<0:block('通风窗 / Vent',u,y+.39,(z-.11)*s,1.51,.093,.12,METAL)
    build(name,vertices,faces,colors)
for n,(x0,x1,z,h0,h1,y,end,X0,X1,Z) in enumerate([(-33,51,16.35,20.5,26.4,23.6,50,-33.5,51.5,16.65),(-29.5,45.5,15.25,26.45,32.2,29.4,45,-30,46,15.65),(-27,41,14.25,32.23,37.8,35.1,39,-28,42,14.95)]):
    key='Deck '+str(n+1)
    slab(key+' / Inner bulkheads',x0,x1-.35,h0,h1,z-.35,1.23,WHITE)
    r=1.45
    for s in (-1,1):
        apertures(key+' / Side '+str(s),[i*5.46-21 for i in range(15) if i*5.46-21<end-4],x0+r,x1-r,h0,h1,y,z,s)
        for X,A in [(x1-r,1),(x0+r,-1)]:
            geo=[]
            for a in range(8):
                phi=a*pi/14
                geo.extend([(X+A*r*cos(phi),h,s*(z-r+r*sin(phi))) for h in [h0,h1]])
            f=[(2*k,2*k+1,2*k+3,2*k+2) for k in range(7)]
            if s*A<0:f=[row[::-1] for row in f]
            build(key+' / Radiused corner',geo,f,WHITE,smooth=True)
    apertures(key+' / Forward',list(range(-12,13,4)),-z+r,z-r,h0,h1,y,x1,1,True)
    slab(key+' / Gallery',X0,X1,h1-.245,h1+.232,Z,1.75,WHITE,.091)
    slab(key+' / Deck coating',X0+.18,X1-.18,h1+.226,h1+.265,Z-.18,1.57,TEAK,0)
    slab(key+' / Underside',X0+.15,X1-.15,h1-.29,h1-.23,Z-.15,1.6,METAL,0)
slab('海图室 / Chart room',-25.5,4.5,37.74,42.23,12.61,1.7,WHITE,.15)
for s in (-1,1):
    apertures('海图室 / Side '+str(s),[-21+i*4 for i in range(6)],-23.98,3.74,37.89,42.12,39.89,12.88,s)
    # Connect interrupted galleries to the railings across their fronts.
    for x0,x1,y,z in [(48,50.7,26.65,16.47),(41,45.69,32.4,15.45)]:
        for x in (x0,x1):
            tube('立柱 / Railing',(x,y,z*s),(x,y+1.84,z*s),.086,METAL,8)
        for h in (.82,1.78):
            tube('栏杆 / Top rail',(x0,y+h,z*s),(x1,y+h,z*s),.094,WHITE,8)
            stop=12.0 if y<28 else 5.7
            tube('栏杆 / Return',(x1,y+h,z*s),(x1,y+h,stop*s),.094,WHITE,8)
        for i in range(1,4):
            Z=z+(stop-z)*i/3.
            tube('立柱 / Stanchion',(x1,y,Z*s),(x1,y+1.85,Z*s),.086,METAL,8)
slab('海图室顶 / Upper deck',-25.75,4.75,42.14,42.43,13.08,1.8,WHITE,.095)

section='03 · 驾驶台 / Pilot house'
def outline(y,front,beam,back,cut=3.9):
    return [(back,y,-beam),(front-cut,y,-beam),(front,y,cut-beam),(front,y,beam-cut),(front-cut,y,beam),(back,y,beam)]
def cap(name,back,front,z,y0,y1,cut,ink,bev=.08):
    return loft(name,[outline(y,front,z,back,cut) for y in [y0,y1]],ink,bev)
cap('驾驶台 / Bridge deck',4,45,15.61,37.64,38.62,3.9,WHITE)
cap('底框 / Window sill',3.99,45.16,15.72,38.54,38.71,3.95,TRIM,.045)
cap('上框 / Brow liner',3.94,46.39,16.31,41.63,41.86,4.,TRIM,.055)
cap('挑檐 / Visor',3.7,46.65,16.48,41.77,42.44,4.3,WHITE,.135)
cap('防滑涂层 / Roof finish',4,46.13,16.03,42.44,42.59,4.3,TEAK,.05)
low=outline(38.62,45,15.61,4)
high=outline(41.78,46.25,16.235,4)
for i,count in enumerate([12,2,10,2,12]):
    def at(t,top):
        row=high if top else low
        return Vector(row[i]).lerp(Vector(row[i+1]),t/count)
    for j in range(count):
        a,b,c,d=at(j,False),at(j,True),at(j+1,True),at(j+1,False)
        # A raked pane is not rectangular in ship space. Work in the bilinear
        # frame of each opening so the steel lip and rubber gasket follow the
        # sloping corners. Glazing UVs stay local to the visible pane.
        outward=(b-a).cross(d-a).normalized()
        def glazed(u,v,r=0.):
            return a.lerp(d,u).lerp(b.lerp(c,u),v)+outward*r
        layers=[];faces=[];inks=[]
        for inset,rise,ink in [(0.,-.018,TRIM),(.038,.057,STEEL),(.048,.096,METAL),(.058,.069,TRIM),(.068,-.053,RECESS)]:
            loopUV=rect(inset,1-inset,inset*.79,1-inset*.79,.028 if inset else .001,2)
            n=len(layers);m=len(loopUV)
            layers.extend(glazed(u,v,rise) for u,v in loopUV)
            if n:
                for k in range(m):
                    A=n+k;B=n+(k+1)%m
                    faces.append((A,B,B-m,A-m));inks.append(ink)
        frame=build('风挡窗井 / Glazing reveal',layers,faces,inks)
        frame['detail_rank']=1
        pane=build('斜面风挡 / Pane '+str(i)+'.'+str(j),layers[-m:],[tuple(reversed(range(m)))],BRIDGE)
        pane['pane_id']=sum([12,2,10,2,12][:i])+j
        laminate=pane.modifiers.new('夹层玻璃 / 16 mm','SOLIDIFY')
        laminate.thickness=.032;laminate.offset=-1.;laminate.show_viewport=False
        # Fasteners and interior trim use a second plane behind the outer
        # compression ring, following the rake of each individual pane.
        inside=[]
        for U,V in [(.059,.073),(.049,.055)]:
            inside.append([glazed(u,v,-.111 if not inside else -.195) for u,v in rect(U,1-U,V,1-V,.028,2)])
        liner=loft('风挡内衬 / Return trim',inside,SEAL,cap=False)
        liner['detail_rank']=1
        layer=pane.data.uv_layers.new(name='Glazing')
        for lp in pane.data.loops:
            u,v=loopUV[lp.vertex_index]
            layer.data[lp.index].uv=((u-.068)/.864,(v-.05372)/.89256)
        tube('密封压条 / Mullion',a,b,.144 if j==0 else .092,TRIM,8)
        tube('外压板 / Cap strip',a+outward*.093,b+outward*.093,.073,METAL,8)
        if i==2:
            # Parallel arms, removable blade carrier, pivot boss and its pin.
            for u in (.16,.255):
                P=glazed(u,.063,.138);Q=glazed(u+.372,.538,.181)
                tube('雨刷转轴 / Spindle',glazed(u,.063,-.043),P,.083,STEEL,8)
                tube('雨刮臂 / Link arm',P,Q,.037,RECESS,6)
            tube('雨刷背梁 / Blade carrier',glazed(.576,.19,.131),glazed(.576,.87,.131),.046,TRIM,6)
            tube('刮水胶条 / Wiper edge',glazed(.576,.14,.039),glazed(.576,.924,.039),.033,RECESS,6)
            tube('雨刷销 / Clevis',glazed(.529,.538,.177),glazed(.625,.538,.177),.054,METAL,8)
            tube('支承 / Blade mount',glazed(.576,.538,.031),glazed(.576,.538,.205),.066,DARK,8)
            # Removable spray manifolds at the brow. The two fan jets and
            # retaining clips follow the tilt of the actual pane.
            tube('清洗水管 / Washer header',glazed(.0,.991,.091),glazed(1.,.991,.091),.029,STEEL,6)['detail_rank']=2
            for u in (.23,.77):
                tube('清洗喷口 / Fan jet',glazed(u,.994,.093),glazed(u,.961,.185),.042,TRIM,8)['detail_rank']=2
                tube('喷口卡箍 / Union',glazed(u-.037,.991,.095),glazed(u+.037,.991,.095),.047,METAL,8)['detail_rank']=2
            # Rolled sunscreens are visible through the lightly tinted glass.
            deep=.41+(.29 if j in (1,8,9) else .025*(j%3))
            X=45.46;Z=(j-4.5)*2.39
            block('遮光帘 / Sun shade',X,41.62-deep*.5,Z,.056,deep,2.31,SEAL)
            tube('遮光帘压杆 / Shade rail',(X,41.62-deep,Z-1.14),(X,41.62-deep,Z+1.14),.043,STEEL,6)
tube('支柱 / Rear post',low[5],high[5],.16,WHITE)
block('后围 / Rear bulkhead',4.04,40.17,0,.26,3.3,31.3,SEAL,.06)
for j in (-1,1):
    block('舷侧操控台 / Wing console',35,39.24,13.14*j,9,1.32,2.15,TRIM,.18)
    for x in (32,35,38):
        block('仪表 / Repeater',x,40.17,j*13.67,1.75,1.04,.32,RECESS,.07)
        block('显示器 / LCD',x,40.17,j*13.838,1.42,.79,.024,SEAL)
    block('后舱 / Service',15.5,40.24,j*8,12,3.3,3.82,METAL,.21)
    for x in (12,17):block('仪器架 / Locker',x,40.19,j*9.97,3.,2.64,.18,TRIM,.07)
block('前仪表台 / Helm',42.14,39.13,0,2.93,1.14,22.75,SEAL,.18)
for z in (-9,-6,-3,0,3,6,9):
    # Leave the full display housings to collection 05k.
    for i in (-1,1):block('指示灯 / Indicator',42.515,39.97,z+.56*i,.046,.09,.33,ELECTRIC)
for x,z in [(38,-6),(38,0),(38,6),(34,10),(34,-10)]:
    tube('基座 / Seat pedestal',(x,38.6,z),(x,39.79,z),.23,STEEL)
    block('座椅 / Cushion',x,39.6,z,1.51,.45,1.63,DARK,.17)
    block('椅背 / Headrest',x-.72,40.15,z,.38,1.71,1.58,DARK,.15)
    for k in (-1,1):block('扶手 / Armrest',x-.16,39.97,z+.8*k,1.4,.26,.22,TRIM,.08)

section='04 · 艉部收放设备 / Launch and recovery'
span('横梁 / Portal',(-103,22,-13),(-103,22,13),2.04,2.15,RED,.22)
for s in (-1,1):
    z=13*s
    span('主臂 / A-frame',(-98,10,z),(-103,22,z),2.03,2.26,RED,.21)
    span('斜撑缸 / Luffing cylinder',(-91.2,10,z),(-98.6,17.49,z),1.54,1.62,RED,.18)
    tube('拉伸杆 / Ram',(-98.1,17,z),(-103,22,z),.47,METAL,16)
    tube('密封环 / Packing',(-98.14,17.02,z),(-98.75,17.63,z),.84,DARK,16)
    block('辅助基座 / Mount',-91.17,9.96,z,3.1,.84,3.5,STEEL,.14)
    tube('销轴 / Pivot',(-91.45,10.4,z-1.13),(-91.45,10.4,z+1.13),.79,STEEL)
    for dz in (-1,1):
        g=z+1.03*dz
        block('销座 / Lug',-91.45,10.55,g,2.17,1.84,.39,RED,.16)
        tube('转轴 / Pin',(-91.45,10.68,g),(-91.45,10.68,g+.34*dz),.4,METAL)
        tube('转轴 / Pin',(-103,22,z+dz),(-103,22,z+1.72*dz),.52,METAL)
        if dz==1:tube('吊索 / Fall',(-103,23.19,6.04*s),(-103.13,22.1,1.5*s),.087,TRIM,8)
    span('折臂吊 / Jib',(-60,24,z),(-69,36,z),2.32,2.43,RED,.19)
    span('伸缩节 / Boom',(-69,36,z),(-46.1,34.08,z),2.11,2.05,RED,.18)
    span('末节 / Extension',(-49,34.32,z),(-45,34,z),2.23,2.24,RED,.15)
    span('安全标志 / ID strip',(-57,35.05,z+s*1.08),(-51,34.55,z+s*1.08),.05,.43,WHITE,0)
    for k in range(4):
        X=-103+.37*k
        Y=22-.91*k
        span('警示条 / Safety band',(X-.52,Y-.21,z+s*1.027),(X+.52,Y+.21,z+s*1.027),.07,.25,SAFETY,0)
    # Pairs of cheek plates around the cable sheaves.
    for k in (5.45,10.05):
        tube('导缆滑轮 / Sheave',(-103,22,k*s-.47),(-103,22,k*s+.47),1.14,DARK,16)
        for d in [-1,1]:
            tube('挡板 / Flange',(-103,22,k*s+.44*d),(-103,22,k*s+.68*d),1.33,RED,16)
    block('吊梁防护板 / Stop',-103,23.17,s*8.18,2.16,.2,3.17,RED,.08)

section='04b · 艏部收放设备 / Foredeck'
# Circular service hatch on the raised forecastle, two stowed hydraulic booms.
for h,t,r,ink in [(20.73,.84,7.48,TRIM),(21.42,.61,7.94,STEEL),(22.01,.19,7.72,TEAK),(22.185,.104,6.87,METAL),(22.275,.06,6.59,0xffd436),(22.324,.07,1.25,0xffd436)]:
    tube('作业井盖 / Hatch',(69,h,0),(69,h+t,0),r,ink,64)
for i in range(16):
    a=pi*i/8.;w=.10
    tube('警示线 / Sector',(69+5.4*cos(a-w),22.347,5.4*sin(a-w)),(69+5.4*cos(a+w),22.347,5.4*sin(a+w)),.044,0xf3ac30,6)
for s in (-1,1):
    z=s*14.
    for h,t,r,ink in [(20.61,.61,1.61,STEEL),(21.19,2.57,1.24,WHITE),(23.66,.31,1.43,DARK),(23.94,.46,1.45,RED)]:
        tube('液压座 / Davit base',(56,h,z),(56,h+t,z),r,ink,24)
    block('铰座 / Pivot',56.17,24.91,z,1.99,1.84,2.11,RED,.2)
    span('液压臂 / Davit',(56.17,25.26,z),(63.93,28.61,z),1.13,1.22,RED,.14)
    span('伸缩臂 / Extension',(62.68,28.07,z),(65.21,29.13,z),1.24,1.33,RED,.14)
    span('标牌 / Stripe',(61.27,27.43,z+s*.58),(62.48,27.98,z+s*.58),.049,.34,WHITE,0)
    tube('吊钩缆 / Line',(65.23,29.14,z),(65.23,25.41,z),.084,DARK,8)
    block('滑车 / Block',65.23,25.71,z,.59,1.04,.73,SAFETY,.11)
    tube('液压缸 / Cylinder',(56.29,23.35,z),(60.14,25.81,z),.37,STEEL)
    tube('活塞杆 / Rod',(60.14,25.81,z),(62.36,27.59,z),.19,METAL)
    for x,y in [(56.13,25.2),(65.18,29.11)]:
        tube('转轴 / Pivot',(x,y,z-1.11),(x,y,z+1.11),.41,TRIM)
        tube('轴帽 / Cover',(x,y,z-1.16),(x,y,z+1.16),.21,METAL)
    for x in (-44,48,-95):
        y=height(x)+1.2
        Z=width(x)*s
        for k in range(4):
            t=pi*(.25+.5*k)
            a=(x+cos(t-.164),y+sin(t-.164),Z)
            b=(x+cos(t+.164),y+sin(t+.164),Z)
            tube('反光带 / Lifebuoy tape',a,b,.277,WHITE,10)
    for h in (24.13,24.9):
        tube('输油软管 / Hose',(56.1,h,z+s*.82),(59.73,h+2.44,z+s*.82),.068,TRIM,8)
# Reinforced long-section joints and instrument access panels.
section='05 · 声学阵列 / Keel array'
# The acoustic head is at the local origin in plan view. Its centre must
# stay in register with the animated pulse rings under the ship (y=-11.9).
shells=[]
for h,rx,rz,centre in [(-8.65,12.3,6.81,-1.7),(-9.96,11.38,5.97,-1.4),(-10.63,9.3,5.04,-.84),(-11.1,7.1,4.21,0),(-11.27,5.6,3.83,0)]:
    shells.append([(centre+rx*cos(i*pi/24),h,rz*sin(i*pi/24)*(1+.17*cos(i*pi/24))) for i in range(48)])
loft('换能器导流罩 / Gondola',shells,DARK,0,True)
for h,t,r,ink in [(-11.21,.15,3.76,STEEL),(-11.35,.18,3.49,TRIM),(-11.52,.14,3.26,METAL),(-11.65,.08,2.97,RECESS)]:
    tube('安装环 / Flange',(0,h,0),(0,h-t,0),r,ink,48)
for s in (-1,1):
    for x,z,h in [(0,6.6,-9.61),(0,9.9,-9.05)]:
        for x in (-9.6,-4.8,0,4.8,9.6):
            block('防蚀阳极 / Sacrificial pad',x,h,s*z,1.04,.18,.42,STEEL,.073)
    for x in (-7.3,7.3):
        block('检修口 / Service panel',x,-10.02,s*3.95,2.12,.24,1.63,TRIM,.09)
        block('检修口盖 / Panel cover',x,-10.06,s*3.95,1.84,.22,1.36,DARK,.033)
for i in range(16):
    x=3.1*cos(i*pi/8.);z=3.1*sin(i*pi/8.)
    tube('防松螺栓 / Bolt',(x,-11.64,z),(x,-11.71,z),.081,STEEL,6)
for i in range(-4,5):
    for j in range(-4,5):
        if i*i+j*j>18:continue
        block('阵元 / Element',i*.61,-11.756,j*.61,.55,.083,.55,SEAL if (i+j)%2 else TRIM)
        block('工作面 / Piezo face',i*.61,-11.801,j*.61,.49,.016,.49,0x387683 if (i+j)%2 else 0x336674)
for s in (-1,1):
    loft('舭龙骨 / Bilge keel', [[(x,-6.32,s*15.46),(x,-6.51,s*15.46),(x,-6.57-d,s*(15.88+d)),(x,-6.45-d,s*(15.88+d))] for x,d in [(-64,0),(-56,1.17),(30,1.17),(39,0)]],UNDER,.04)

section='05b · 桅杆与管路 / Deck services'
# The mast stays run clear of the rotating radar. Support saddles tie the
# antenna trunk to the rear wall, with actual insulated feeds around bends.
def run(name,points,r,col,n=8):
    for a,b in zip(points,points[1:]):tube(name,a,b,r,col,n)
for sign in [-1,1]:
    for x in (-22,-14.2):
        z=sign*6.6
        tube('烟管 / Uptake',(x,48.6,z),(x,51.66,z),.87,TRIM,20)
        tube('围板 / Cowling',(x,51.4,z),(x,51.78,z),.98,STEEL,20)
        tube('口沿 / Lip',(x,51.77,z),(x,51.83,z),.78,RECESS,20)
    for x in (-8.7,-7.95):
        run('仪器干线 / Feed',[(x,42.52,sign*2.66),(x,45.02,sign*2.66),(-6.6,46.41,sign*1.36),(-6.6,56.81,sign*1.36),(-6.,57.93,sign*2.8)],.11,STEEL)
    for h in (48.31,51.45,54.56):
        tube('扎带 / Cable clamp',(-6.61,h,sign*1.36),(-6.61,h+.24,sign*1.36),.17,METAL)
    for y in (50.82,55.11):
        tube('天线支臂 / VHF',(-2.21,y,sign*2.84),(-2.21,y,sign*6.77),.115,WHITE)
        tube('天线 / Aerial',(-2.21,y,sign*6.69),(-2.21,y+5.,sign*6.69),.079,STEEL)
        tube('绝缘套 / Insulator',(-2.21,y,sign*6.69),(-2.21,y+.82,sign*6.69),.16,METAL)
        tube('斜撑 / Bracket',(-2.21,y-1.34,sign*3.04),(-2.21,y,sign*6.22),.102,METAL)
    for serviceLevel,z,col in [(43.31,11.24,METAL),(43.08,11.78,STEEL)]:
        run('管路 / Service line',[(6,42.52,z*sign),(6,serviceLevel,z*sign),(15.9,serviceLevel,z*sign),(17.1,serviceLevel,10.1*sign),(23.78,serviceLevel,10.1*sign),(25.,serviceLevel,9.89*sign)],.164,col)
        for x in (7.,10.8,14.7):
            block('管托 / Saddle',x,42.84,z*sign,.24,.74,.31,STEEL)
            tube('法兰 / Union',(x-.14,serviceLevel,z*sign),(x+.14,serviceLevel,z*sign),.229,TRIM)
    # Plated breakwater and deck drain lines on either side of the hatch.
    for x in (83.8,85.1,86.4,87.7):
        z=sign*(width(x)-.51)
        h=height(x)+.19
        tube('导缆座 / Chock',(x,h,z),(x,h+.48,z),.185,METAL)
    # Twin hydraulic runs with rigid saddles and a short hanging loop.
    z=sign*14.15
    for off,col in [(-.2,TRIM),(.22,STEEL)]:
        pts=[(-59,12.4,z),(-59,21.4,z),(-60,23.2,z),(-62,25.66,z)]
        pts += [(-66.91,32.57,z),(-68.6,34.67,z),(-67.6,35.8,z),(-58.2,35.2,z)]
        run('油路 / Hydraulic pipe',[(x+off,h,z+.08*sign) for x,h,z in pts],.094,col)
    for x in (-85,-77):
        z=sign*11.66
        for j in range(8):
            a=j*pi/4
            tube('卷筒螺栓 / Drum bolt',(x+1.85*cos(a),13.16+1.85*sin(a),z-.18*sign),(x+1.85*cos(a),13.16+1.85*sin(a),z+.07*sign),.163,METAL,6)
        tube('制动鼓 / Brake',(x,13.16,sign*12.81),(x,13.16,sign*13.12),1.28,STEEL,20)
        tube('轴承盖 / Boss',(x,13.16,sign*13.1),(x,13.16,sign*13.35),.79,RED,20)
    for j in range(11):
        x=-90+j*3.5
        block('甲板标线 / Work lane',x,9.526,sign*4.64,2.4,.045,.19,SAFETY)
    for x in (-92.2,-69.9,-57.1):
        block('排水孔 / Scupper',x,9.524,sign*15.52,2.92,.048,.53,TRIM)
        for i in range(7):block('格栅 / Grate',x-1.2+i*.4,9.555,sign*15.52,.104,.051,.55,STEEL)

# Foremast feet stand on bolted pads. The two fittings are independent of
# the calibrated hull and do not change the coordinates used by the sounder.
for sign in (-1,1):
    for x,z in [(82,4),(80,4.7)]:
        tube('基座 / Foundation',(x,height(x)-.02,sign*z),(x,height(x)+.32,sign*z),1.24,METAL,24)
    for k in range(9):
        x=85.8+k*.97;z=sign*(4.71-.18*k);h=height(x)+.14
        tube('保险索 / Cable',(x,h,z),(x+.99,height(x+.99)+.14,z-.18*sign),.131,TRIM)
    # True raised sockets and metal surround at the stem openings.
    for x in (60,70,90):
        h=height(x)-3.
        a=Vector(sidePoint(x,h/height(x),sign))
        b=Vector(sidePoint(x+.1,h/height(x+.1),sign))
        u=(b-a).normalized()
        out=Vector((-u.z,0,u.x))*sign
        layers=[]
        for r,d in [(1.23,-.13),(1.19,.115),(1.06,.23),(.94,.24),(.84,.105)]:
            layers.append([a+out*d+u*(1.61*r*cos(i*pi/16))+Vector((0,.79*r*sin(i*pi/16),0)) for i in range(32)])
        loft('舷缆孔 / Fairlead',layers+[layers[0]],METAL,0,True,False)
section='05c · 艉门、甲板属具与锚链 / Deck engineering'
def loop(name,center,U,V,major,minor,r,ink,n=24,steps=6):
    # A continuous swept section, used for chain links and hand wheels.
    u=Vector(U).normalized();v=Vector(V).normalized();axis=u.cross(v)
    rings=[]
    for i in range(n):
        a=i*pi*2/n
        C=Vector(center)+u*(cos(a)*major)+v*(sin(a)*minor)
        out=(u*minor*cos(a)+v*major*sin(a)).normalized()
        rings.append([C+r*(out*cos(j*2*pi/steps)+axis*sin(j*2*pi/steps)) for j in range(steps)])
    loft(name,rings+[rings[0]],ink,0,True,False)
for sign in [-1,1]:
    for i in range(17):
        a=i/16
        center=(80.3+a*11.,24.55+a*.35,(5.76-2.45*a)*sign)
        loop('锚链 / Stud link',center,(1,.032,-.223*sign),(-.223,0,-sign) if i%2 else (-.031,1,0),.52,.27,.108,TRIM,16)
    # A low roller fairlead at the end of the exposed chain run.
    z=3.26*sign
    for x in [90.23,91.69]:
        y=height(x)+.12
        block('导链轮座 / Chain roller bracket',x,y,z,1.06,.45,2.86,STEEL,.078)
        for J in [-1,1]:
            tube('导轮 / Roller',(x,y,z+J*.91),(x,y+1.67,z+J*.91),.374,TRIM,16)
            tube('压盖 / Collar',(x,y+1.63,z+J*.91),(x,y+1.81,z+J*.91),.45,METAL,16)
    # Shackle pins and rounded cheek plates, winch service access.
    for x in (-77,-85):
        z=13.38*sign
        loop('手轮 / Handwheel',(x,13.16,z),(1,0,0),(0,1,0),1.11,1.11,.089,RED)
        for i in range(3):
            a=i*2*pi/3
            tube('手轮辐条 / Spoke',(x,13.16,z),(x+1.1*cos(a),13.16+1.1*sin(a),z),.072,STEEL,8)
    # Weather deck locker with raised gaskets, hinges and dogs.
    for x,y,z in [(-27.13,23.73,16.35),(-25.89,29.41,15.25)]:
        z*=sign
        block('甲板舱门 / Coaming',x,y-.37,z+.07*sign,2.7,4.62,.19,STEEL,.088)
        block('舱门压条 / Gasket',x,y-.37,z+.183*sign,2.47,4.39,.096,SEAL,.046)
        block('防风雨门 / Weathertight door',x,y-.37,z+.256*sign,2.34,4.22,.087,WHITE,.033)
        for j in [-1,1]:
            tube('门轴 / Hinge',(x-.98,y-.61+j*1.32,z+.38*sign),(x-.98,y-.11+j*1.32,z+.38*sign),.105,METAL)
            block('旋柄 / Dog',x+.9,y-.39+j*1.32,z+.374*sign,.52,.123,.142,STEEL)
        loop('手轮 / Door wheel',(x,y-.84,z+.47*sign),(1,0,0),(0,1,0),.48,.48,.059,TRIM)
        block('舱门窗 / Deadlight',x,y+.58,z+.318*sign,1.26,.93,.082,GLASS,.039)
        tube('止动杆 / Spindle',(x,y-.84,z+.21*sign),(x,y-.84,z+.51*sign),.113,STEEL)
        for a in [0,pi/2]:
            tube('轮辐 / Spoke',(x-.47*cos(a),y-.84-.47*sin(a),z+.47*sign),(x+.47*cos(a),y-.84+.47*sin(a),z+.47*sign),.053,STEEL)
    # Restraint around the science mast ladder, shielded pressure ports.
    for y in (29.,31.1,33.2,35.3):
        for j in range(5):
            a=j*pi/10;b=(j+1)*pi/10
            tube('护笼 / Ladder hoop',(92.24-1.01*sin(a),y,sign*.83*cos(a)),(92.24-1.01*sin(b),y,sign*.83*cos(b)),.067,WHITE,8)
    tube('护笼立柱 / Cage upright',(91.5,28.97,.586*sign),(91.5,35.3,.586*sign),.064,STEEL,8)
    # Sheltered platform under the antenna. Discrete ribs wrap the mast.
    for x in (-3.,5.):
        for y in (48.13,53.14,57.11):
            tube('设备围槛 / Toe rail',(x,y,sign*.11),(x,y,sign*5.26),.138,METAL)
            for z in (1.74,3.52):tube('平台立柱 / Platform post',(x,y,sign*z),(x,y+1.68,sign*z),.076,METAL)
            for h in (.85,1.63):tube('平台横杆 / Cross rail',(x,y+h,0),(x,y+h,sign*5.),.063,WHITE)
    # Relief housing of the bridge navigation side lights.
    block('舷灯遮板 / Side light shield',37.9,38.22,15.93*sign,1.74,.71,.51,TRIM,.12)
    tube('舷灯 / Side light',(38.41,38.05,16.11*sign),(38.41,38.48,16.11*sign),.256,0x158b52 if sign>0 else 0xcb311d,16)
    for y in (38.02,38.49):
        tube('舷灯边框 / Side light rim',(38.41,y,16.11*sign),(38.41,y+.063,16.11*sign),.28,METAL)
    # Wire guides along the bridge wing. Window blades can be edited independently.
    for i in range(12):
        X=5.62+i*3.09
        tube('风挡导轨 / Side glazing track',(X-1.39,41.74,16.31*sign),(X+1.39,41.74,16.31*sign),.066,TRIM)
        if i in (0,3,7,10):
            tube('侧窗雨刷 / Side arm',(X-.62,38.68,15.84*sign),(X+.22,40.69,16.24*sign),.055,TRIM,8)
            tube('侧窗雨刷 / Rubber blade',(X-.05,39.44,16.02*sign),(X+.41,41.31,16.38*sign),.064,RECESS,8)
    for x in (12.8,23.6,34.5):
        tube('甲板通风颈 / Vent neck',(x,42.6,sign*7.7),(x,43.85,sign*7.7),.48,WHITE,20)
        tube('甲板通风盖 / Vent cap',(x,43.74,sign*7.7),(x,44.08,sign*7.7),.76,METAL,20)
        tube('甲板通风缝 / Vent slot',(x,43.6,sign*7.7),(x,43.72,sign*7.7),.54,TRIM,20)
# Signal mast extension, halyard and clips. The upper light remains clear of the fly.
tube('信号杆 / Ensign staff',(-6,69.99,0),(-6,76.4,0),.157,METAL,16)
tube('升旗绳 / Halyard',(-6.3,57.34,0),(-6.3,76.36,0),.039,WHITE,8)
tube('滑轮 / Truck',(-6.34,76.29,-.112),(-6.34,76.29,.112),.209,TRIM,14)
for y in (72.65,75.85):
    tube('旗索 / Clip',(-6.15,y,0),(-6.44,y,0),.073,WHITE)
# Official artwork packed in the Blender file. It is shared with the campus.
section='05d · 国旗 / Ensign'
node=shutil.which('node') or '/opt/homebrew/bin/node'
def rig_ensign():
    cloth=json.loads(subprocess.check_output([node,str(HERE/'hardware.cjs'),'--ensign'],cwd=HERE))
    assert len(cloth)==181 and cloth[0]==cloth[-1]
    scene.frame_start=1;scene.frame_end=360;scene.render.fps=60
    src=os.getenv('NATIONAL_FLAG')
    if src:img=bpy.data.images.load(src)
    else:
        raw=re.search(r'data:image/png;base64,([A-Za-z0-9+/=]+)',(HERE.parent/'flags.js').read_text()).group(1)
        with tempfile.TemporaryDirectory() as temp:
            path=Path(temp)/'guoqi.png'
            path.write_bytes(base64.b64decode(raw))
            img=bpy.data.images.load(str(path));img.pack()
    if not img.packed_file:img.pack()
    img.filepath_raw='//guoqi.png'
    fabric=material(0xd51619)
    nodes=fabric.node_tree.nodes
    bs=nodes.get('Principled BSDF')
    bs.inputs['Roughness'].default_value=.81
    tex=nodes.new('ShaderNodeTexImage');tex.image=img
    tex.extension='EXTEND';fabric.node_tree.links.new(tex.outputs['Color'],bs.inputs['Base Color'])
    verts=[];faces=[];coord=[]
    for j in range(17):
        for i in range(33):
            u=i/32;v=j/16
            verts.append(cloth[0][j*33+i])
            coord.append((u,v))
            if i*j:
                a=j*33+i;faces.append((a-34,a-33,a,a-1))
    flag=build('中国国旗 / National ensign',verts,faces,0xd51619,smooth=True,web=False)
    # Absolute shape keys produce a deterministic six-second clip at 60 Hz.
    # Keep the entire hoist constrained, including the lower and upper clips.
    for j,frame in enumerate(cloth):
        key=flag.shape_key_add(name='帧 %03d'%(2*j+1),from_mix=False)
        key.interpolation='KEY_LINEAR'
        key.data.foreach_set('co',[a for v in frame for a in point(v)])
    bank=flag.data.shape_keys;bank.use_relative=False
    f=bank.driver_add('eval_time')
    f.driver.expression='((frame-1)%360)*5'
    layer=flag.data.uv_layers.new(name='Ensign')
    for a in flag.data.loops:layer.data[a.index].uv=coord[a.vertex_index]
    block('旗杆套 / Hoist sleeve',-6.394,74.25,0,.099,3.2,.041,WHITE)
rig_ensign()
# Funnel and bridge signage. The OUC crest is built from the same official
# B6 curves used on the campus flags, with mirrored placement, not artwork.
section='05e · 烟囱与校徽 / Funnel'
BLUE=0x004098
def crest(sign):
    from mathutils.geometry import tessellate_polygon
    # Coordinates are in PDF points. Flatten cubic segments before tessellation.
    sources=re.findall(r'"(M [^"]+)"',(HERE.parent/'flags.js').read_text())[12:47]
    assert len(sources)==35
    verts=[];faces=[]
    for line in sources:
        parts=[];a=[]
        it=iter(line.split())
        def xy():return Vector((float(next(it)),float(next(it)),0))
        for op in it:
            if op=='M':
                if len(a)>2:parts.append(a)
                a=[xy()]
            elif op=='L':a.append(xy())
            elif op=='C':
                p,q,r,s=a[-1],xy(),xy(),xy()
                count=max(3,min(23,round((p-s).length**.64*1.75)))
                for k in range(1,count+1):
                    t=k/count;u=1-t
                    a.append(p*u**3+q*(3*u*u*t)+r*(3*u*t*t)+s*t**3)
            elif op=='Z':
                if len(a)>2:parts.append(a)
                a=[]
        if len(a)>2:parts.append(a)
        rows=[]
        for row in parts:
            if (row[0]-row[-1]).length<.003:row.pop()
            if len(row)>=3:rows.append(row)
        points=sum(rows,[])
        j=len(verts)
        for x,y,z in points:
            verts.append((-18.61+sign*(x-504.529297)*.033,48.28-(y-332.814453)*.033,sign*8.671))
        for a,b,c in tessellate_polygon(rows):
            if not isinstance(a,int):
                a,b,c=[points.index(i) for i in (a,b,c)]
            if (points[b]-points[a]).cross(points[c]-points[a]).z>0:b,c=c,b
            faces.append((j+a,j+b,j+c))
    build('中国海洋大学 / OUC 1924',verts,faces,WHITE)
# A pair of tapered casings share the broad exhaust crown. Round corners
# remain visible from the high descent to the forecastle.
for h,k,col in [(42.33,44.98,WHITE),(44.98,46.15,BLUE),(46.15,46.64,WHITE),
                (46.64,49.92,BLUE),(49.92,50.39,WHITE),(50.39,51.90,BLUE),
                (51.90,52.47,RECESS)]:
    layers=[]
    for y in (h,k):
        t=(y-42.33)/10.14
        layers.append([(x,y,z) for x,z in rect(-25.05-.37*t,-11.51-2.29*t,-8.56,8.56,1.44,5)])
    loft('烟囱色带 / Funnel band',layers,col,0,False)
for side in (-1,1):
    tube('校徽座 / Insignia ground',(-18.61,48.28,side*8.55),(-18.61,48.28,side*8.65),2.88,BLUE,72)
    crest(side)
    for x in (-23.69,-15.41):
        for j in range(5):
            block('百叶 / Intake vane',x,43.04+j*.314,8.59*side,1.27,.135,.15,TRIM)
    for x in (-23.32,-20.9,-18.53,-16.04):
        for y0,y1,r,col in [(52.37,52.67,.89,METAL),(52.67,53.63,.70,RECESS),(53.63,53.76,.76,BLACK),(53.76,53.78,.61,RECESS)]:
            tube('排气管 / Uptake',(x,y0,6.*side),(x,y1,6.*side),r,col,16)
    for j in range(7):
        block('后通风口 / Louvre',-25.17-j*.022,43.14+.6*j,side*3.8,.31,.21,5.13,TRIM)
# Small repeating geometry is attached to the forward bulkhead, so it
# remains planted on screen during the close camera pass over the deck.
section='05f · 艏甲板近景 / Forecastle detail'
for y,r,d,col in [(22.298,6.72,.076,WHITE),(22.278,7.34,.053,STEEL),(22.357,1.23,.046,SAFETY)]:
    loop('井盖压边 / Coaming rim',(69,y,0),(1,0,0),(0,0,1),r,r,d,col,72,6)
for j in range(36):
    a=j*pi/18
    x=69+7.14*cos(a);z=7.14*sin(a)
    tube('压盖螺栓 / Dog bolt',(x,22.18,z),(x,22.38,z),.098,STEEL,6)
    if j%3==0:
        x=69+7.58*cos(a);z=7.58*sin(a)
        tube('反光标记 / Reflector',(x,22.13,z),(x,22.199,z),.135,WHITE,12)
for side in (-1,1):
    # Spotlights, deck drains and standpipe couplings.
    for z in [5,11.5]:
        block('甲板灯 / Hood',51.67,25.62,z*side,.72,.75,1.48,STEEL,.068)
        block('透镜 / Glass lens',52.07,25.61,z*side,.11,.48,1.13,LAMP,.03)
        for n in range(3):tube('灯罩 / Cage',(52.15,25.3,(z-.34+n*.34)*side),(52.15,25.91,(z-.34+n*.34)*side),.029,TRIM,6)
    for y in (21.,24.99,26.01):
        tube('舱壁管 / Seal',(51.27,y,side*.27),(51.27,y,side*14.31),.087,METAL,8)
    for z in (2.,6.,10.,14.):
        tube('立管 / Standpipe',(51.27,20.63,z*side),(51.27,25.9,z*side),.093,STEEL,8)
        for y in (21.55,24.56):
            block('管夹 / Clip',51.25,y,z*side,.34,.155,.28,METAL)
    for z in (1.55,2.17):
        z*=side
        tube('消防立管 / Fire main',(51.83,20.5,z),(51.83,23.15,z),.196,RED,14)
        tube('接头 / Coupling',(51.84,23.11,z),(52.19,23.11,z),.264,STEEL,14)
        tube('水带盖 / Cap',(52.2,23.11,z),(52.26,23.11,z),.209,SAFETY,12)
        loop('阀门 / Valve',(51.83,23.39,z),(1,0,0),(0,0,1),.36,.36,.056,RED,14,6)
    for z in [8.2,11.8]:
        span('梯梁 / Stringer',(51.66,26.52,z*side),(59.46,20.75,z*side),.15,.29,WHITE,.04)
    for x in [63.38,69.87,76.2]:
        z=(width(x)-1.03)*side
        y=height(x)+.09
        block('排水井 / Scupper',x,y,z,1.11,.086,.61,TRIM)
        for i in range(-3,4):
            block('格栅 / Rib',x+i*.13,y+.063,z,.056,.093,.57,METAL)
    for j in range(3):
        y=26.66+j*5.66;x=51.55-j*4.74
        for z in [3.41,7.32,11.38]:
            span('三角肘板 / Gallery brace',(x-.93,y-1.21,side*z),(x,y-.27,side*z),.14,.17,METAL,0)
section='05g · 甲板通行与舾装 / Passage and safety'
for sign in (-1,1):
    # Open grated stair treads sit between the stringers, not on a ramp.
    # Keep a continuous walkway inside the two davit pedestals.
    for j in range(14):
        xx=59.24-j*.60;yy=20.99+j*.42
        block('折板踏步 / Tread',xx,yy,10*sign,.711,.122,3.56,STEEL)
        block('防滑踏缘 / Nosing',xx+.318,yy+.052,10*sign,.089,.062,3.56,SAFETY if j in (0,13) else METAL)
        for x in (-.175,.064):
            block('踏步防滑条 / Grip',xx+x,yy+.071,10*sign,.08,.035,3.44,TRIM)['detail_rank']=2
    for z in (8.2,11.8):
        tube('扶手中栏 / Midrail',(59.4,21.6,sign*z),(51.33,27.2,sign*z),.049,METAL,8)
        tube('弯头 / Return',(59.4,22.47,sign*z),(59.8,22.28,sign*z),.097,WHITE)
        tube('下扶手 / Return leg',(59.8,22.28,sign*z),(59.8,20.72,sign*z),.097,WHITE)
        for j in range(4):
            xx=59.4-j*2;yy=20.8+j*1.389
            tube('护栏套 / Socket',(xx,yy-.06,sign*z),(xx,yy+.26,sign*z),.144,STEEL,8)
    # Watertight doors sit between two scuttles in the forward bulkhead.
    x=45.5;z=6*sign;mid=28.94
    def door(label,depth,thick,w,h,r,ink):
        return loft(label,[[(x+d,v,z+u) for u,v in rect(-w,w,mid-h,mid+h,r,3)] for d in (depth,depth+thick)],ink)
    door('水密围框 / Door coaming',-.05,.135,.99,2.16,.242,STEEL)
    door('水密胶条 / Door seal',.08,.054,.908,2.083,.231,DARK)
    door('前舱门 / Weathertight door',.125,.106,.847,2.012,.21,WHITE)
    for off,r,ink in [(.23,.445,STEEL),(.274,.383,TRIM),(.311,.306,GLASS)]:
        tube('观察窗 / Portlight',(x+off,mid+.868,z),(x+off+.048,mid+.868,z),r,ink,16)
    for h in (-1.36,0.,1.36):
        block('舱门铰链 / Hinge',x+.26,mid+h,z+.737*sign,.101,.218,.43,METAL)
        tube('铰轴 / Pin',(x+.28,mid+h-.194,z+.874*sign),(x+.28,mid+h+.194,z+.874*sign),.069,STEEL,8)
    tube('门把 / Handle',(x+.36,mid-.23,z-.626*sign),(x+.36,mid-.23,z-.112*sign),.065,TRIM,8)
    tube('把手轴 / Boss',(x+.20,mid-.23,z-.61*sign),(x+.36,mid-.23,z-.61*sign),.108,METAL,8)
    # Reflective bands around two lifesaving rings fixed to the rail.
    x=46.77;y=28.045;z=9.36*sign
    loop('救生圈 / Ring buoy',(x,y,z),(0,1,0),(0,0,1),.71,.71,.202,RED,28,8)
    loop('救生索 / Grab line',(x,y,z),(0,1,0),(0,0,1),.986,.986,.032,METAL,24,5)
    for j in range(4):
        a=pi*(.25+.5*j)
        for r in (.71,.915):
            def atAngle(v):return (x,y+cos(a+v)*r,z+sin(a+v)*r)
            tube('反光带 / Tape' if r<.9 else '系绳 / Lashing',atAngle(-.127),atAngle(.127),.214 if r<.9 else .066,WHITE,10)
    for h in (-.613,.613):
        block('挂架 / Bracket',46.602,y+h,z,.385,.143,.37,STEEL)
    # Hydraulic quick-connects, cable cheek plates, suspended hooks.
    z=14.*sign
    for i in range(12):
        angle=i*pi/6
        xx=56+1.43*cos(angle);zz=z+1.43*sin(angle)
        tube('吊机基础螺母 / Foundation nut',(xx,21.21,zz),(xx,21.36,zz),.114,TRIM,6)
    for j in (-1,1):
        zz=z+.375*j
        block('滑轮夹板 / Cheek',65.23,25.68,zz,.514,.78,.086,SAFETY)
        tube('滑轮轴 / Axle',(65.23,25.71,zz),(65.23,25.71,zz+j*.072),.141,TRIM,8)
    tube('吊钩颈 / Shank',(65.23,25.29,z),(65.23,24.926,z),.093,TRIM,10)
    bend=[(65.23+.269*cos(pi/2+.51*k),24.66+.269*sin(pi/2+.51*k),z) for k in range(11)]
    run('吊钩 / Hook',bend,.078,STEEL,8)
    tube('防脱舌 / Hook latch',bend[-1],(65.23,24.94,z),.035,METAL,6)
    for level in (0.,.184):
        zz=z-.722*sign
        run('回油软管 / Pressure return',[(56.,23.04+level,zz),(55.82,24.99+level,zz),(57.41,26.53+level,zz),(58.09,26.686+level,zz),(62.63,28.61+level,zz)],.061,TRIM)
    for x in (58.7,60.9,62.21):
        y=26.7+.422*(x-58.09)
        block('管束夹 / Saddle',x,y+.1,z-.645*sign,.131,.44,.392,STEEL)
section='05k · 航仪与卷盘 / Navigation and hose reels'
for z in range(-9,10,3):
    block('显示器背板 / Display housing',42.34,40.12,z,.324,1.094,2.36,TRIM,.045)['detail_rank']=1
    block('液晶面板 / LCD',42.167,40.12,z,.03,.955,2.224,SEAL)['detail_rank']=2
    for j in range(4):
        block('散热格栅 / Cooling slit',42.511,40.31-.087*j,z,.039,.038,1.59,RECESS)['detail_rank']=2
    tube('显示器柱 / Stalk',(42.34,38.5,z),(42.34,39.7,z),.107,STEEL,8)['detail_rank']=1
    run('线束 / Loom',[(42.46,39.84,z),(42.688,39.48,z),(42.655,39.01,z),(42.34,38.69,z)],.044,BLACK)
for sign in (-1,1):
    z=sign*5.86
    block('卷盘底板 / Reel frame',51.159,22.05,z,.348,2.04,2.04,STEEL,.056)
    tube('卷盘筒 / Drum',(51.28,22.05,z),(51.941,22.05,z),.46,TRIM,16)
    for i in range(5):
        r=.49+.137*i
        loop('消防卷管 / Coiled hose',(51.86,22.05,z),(0,1,0),(0,0,1),r,r,.077,RED,22,6)
    for a in (0,pi/3,2*pi/3):
        tube('轮辐 / Reel spoke',(51.962,22.05+cos(a),z+sin(a)),(51.962,22.05-cos(a),z-sin(a)),.042,METAL,6)
    tube('卷盘毂 / Hub',(51.9,22.05,z),(52.076,22.05,z),.219,RED,12)
    tube('卷盘轴 / Spindle',(52.07,22.05,z),(52.143,22.05,z),.126,METAL,6)
section='05m · 风挡内装与导流板 / Bridge interior and drainage'
for sign in (-1,1):
    # Sculpted side blinds, rail and guide wires behind the raked lights.
    for j in range(12):
        x=4.+(j+.5)*37.1/12.
        depth=.19+.17*math.sin(3.93*j+.41*sign)**2+(.9 if j in (1,2,5) else .0)
        tube('帘筒 / Roller',(x-1.41,41.49,15.642*sign),(x+1.41,41.49,15.642*sign),.094,TRIM,8)['detail_rank']=1
        build('防眩帘 / Glare shade',[(x+d,41.45-t,(15.615-t*.184)*sign) for d,t in ((-1.386,0),(1.386,0),(1.386,depth),(-1.386,depth))],[(0,1,2,3)],SEAL)['detail_rank']=1
        tube('帘压杆 / Shade weight',(x-1.39,41.45-depth,(15.615-depth*.184)*sign),(x+1.39,41.45-depth,(15.615-depth*.184)*sign),.041,METAL,6)['detail_rank']=2
    # Shallow gutter behind the bulwark. Each scupper has its drain at
    # the actual cambered sheer height, not at the static deck datum.
    lip=[]
    for j in range(65):
        x=51.8+j*.52
        lip.append([(x,height(x)+h,(width(x)-margin)*sign) for h,margin in ((.02,.37),(.066,.37),(.066,.15),(.02,.15))])
    loft('舷边导水槽 / Deck channel',lip,TRIM)['detail_rank']=1
    for x in (63.38,69.87,76.2):
        side=width(x)
        for delta in (-.63,.63):
            v=x+delta
            tube('泄水口护角 / Drain guard',(v,height(v)+.056,(width(v)-1.32)*sign),(v,height(v)+.12,(width(v)-.26)*sign),.043,STEEL,6)['detail_rank']=2
    for xpos in (17.8,26.8,35.8):
        block('顶灯座 / Headlining',xpos,41.552,10.5*sign,2.45,.176,.68,TRIM)['detail_rank']=1
        block('顶灯罩 / Diffuser',xpos,41.452,10.5*sign,2.31,.056,.525,LAMP)['detail_rank']=1
for z in (-10.6,-7.2,-3.6,3.6,7.2,10.6):
    run('仪表罩外缘 / Sun hood',[(42.62,40.65,z-.94),(42.68,40.8,z-.93),(42.68,40.8,z+.93),(42.62,40.65,z+.94)],.044,TRIM,6)
for sign in (-1,1):
    for z in (0.,6.,-6.):
        p=z+.86*sign
        tube('座椅扶手架 / Arm support',(38.2,39.55,p),(38.2,40.16,p),.071,STEEL,6)
        block('座椅扶手 / Armrest',38.16,40.2,p,1.13,.18,.203,TRIM,.044)['detail_rank']=2
section='05n · 翼桥罗经与瞭望镜 / Bridge wing optics'
# A pair of pivoting binnacles and wing-mounted binoculars. Coordinates
# are indicative layout for this teaching model, in half-metre units.
for s in (-1,1):
    z=13.68*s
    for y,r,h,ink in [(38.56,.49,.19,METAL),(38.75,.171,1.42,TRIM),(40.16,.362,.145,STEEL),(40.30,.173,.123,METAL)]:
        tube('瞭望基柱 / Pedestal',(40.03,y,z),(40.03,y+h,z),r,ink,12)['detail_rank']=1
    tube('俯仰轴 / Azimuth spindle',(40.03,40.437,z-.43),(40.03,40.437,z+.43),.107,TRIM,10)
    for d in (-.267,.267):
        axis=Vector((.83,.077,.551*s)).normalized()
        a=Vector((40.03-.551*s*d,40.59,z+.83*d))
        for u,v,r,ink in [(-.51,-.36,.116,RECESS),(-.36,-.095,.15,METAL),(-.095,.55,.191,TRIM),(.55,.714,.224,STEEL),(.714,.72,.188,GLASS)]:
            tube('双筒望远镜 / Objective',a+axis*u,a+axis*v,r,ink,12)['detail_rank']=2
    x=38.12
    tube('复示器座 / Repeater stand',(x,38.6,z),(x,39.97,z),.152,STEEL,12)
    axis=Vector((-.51,.852,.08*s)).normalized()
    a=Vector((x,40.02,z))
    for u,v,r,ink in [(-.286,.13,.512,TRIM),(.13,.216,.529,METAL),(.216,.224,.452,SEAL),(.224,.23,.344,ELECTRIC)]:
        tube('航向复示盘 / Compass repeater',a+axis*u,a+axis*v,r,ink,20)['detail_rank']=1
    # Front stanchions and padded navigation handrail frame the instruments.
    for k in range(5):
        a=(1.38+2.25*k)*s
        tube('操控扶柱 / Grab rail post',(43.93,38.56,a),(43.93,39.47,a),.068,STEEL,8)['detail_rank']=1
    tube('软垫扶手 / Helm rail',(43.93,39.48,.8*s),(43.93,39.48,10.94*s),.115,TRIM,10)['detail_rank']=1
section='05p · 露天走道与水密门 / Exposed galleries'
# Model the removable stanchion foot plates on both returns of the
# forward galleries. Each assembly follows its own rail, in ship units.
for side in (-1,1):
    for x,y,b,zstop in [(50.7,26.65,16.47,12.),(45.69,32.4,15.45,5.7)]:
        for j in range(4):
            z=side*(b+(zstop-b)*j/3)
            tube('立柱脚套 / Shoe',(x,y-.024,z),(x,y+.188,z),.134,STEEL,10)['detail_rank']=2
            block('立柱座 / Pad',x,y+.04,z,.405,.078,.358,TRIM)['detail_rank']=2
            for k in [-1,1]:
                tube('脚座螺母 / Bolt',(x+.128,y+.061,z+k*.107),(x+.128,y+.107,z+k*.107),.035,METAL,6)['detail_rank']=2
    # Pressure dogs, retaining pin, foot sill and an independent jamb shadow.
    z=6*side
    block('防滑门槛 / Sill',45.68,26.865,z,.41,.113,2.09,STEEL,.025)['detail_rank']=1
    block('踏面 / Grip',45.723,26.926,z,.282,.022,1.89,TRIM)['detail_rank']=2
    for y in (27.36,30.48):
        p=z-side*.773
        tube('锁紧座 / Dog boss',(45.716,y,p),(45.812,y,p),.091,STEEL,10)['detail_rank']=2
        tube('锁紧柄 / Dog',(45.83,y,p-.203*side),(45.83,y+.083,p+.397*side),.046,TRIM,8)['detail_rank']=2
        tube('锁紧销 / Dog pin',(45.798,y,p),(45.875,y,p),.051,METAL,8)['detail_rank']=2
    block('门楣雨挡 / Drip cap',45.769,31.236,z,.627,.074,2.34,WHITE,.025)['detail_rank']=1
    block('门楣灯座 / Light',45.714,31.42,z,.334,.234,1.123,TRIM,.038)['detail_rank']=1
    block('廊灯 / Lamp',45.892,31.41,z,.049,.135,.982,LAMP)['detail_rank']=2
    # An independent short downpipe leaves the raised deck edge clear.
    for x,y,z in [(45.73,26.665,13.59*side),(41.22,32.465,12.72*side)]:
        tube('排水立管 / Drain',(x,y+.36,z),(x,y+5.29,z),.103,WHITE,10)['detail_rank']=1
        tube('下弯头 / Elbow',(x,y+.384,z),(x+.246,y+.148,z),.102,STEEL,10)['detail_rank']=2
        for h in (.74,2.58,4.79):
            tube('管箍 / Clamp',(x,y+h-.044,z),(x,y+h+.044,z),.132,STEEL,10)['detail_rank']=2
            block('管卡 / Clamp foot',x-.149,y+h,z,.235,.104,.307,TRIM)['detail_rank']=2
    for m in (9.36*side,):
        # Narrow rack behind the buoy, visible through its opening.
        for s in (-1,1):
            block('救生圈挂架 / Bracket',46.487,28.02,m+s*.416,.128,1.963,.096,TRIM)['detail_rank']=2
            block('挂架脚 / Foot',46.555,27.13,m+s*.416,.503,.086,.147,STEEL)['detail_rank']=2
section='05q · 驾驶台天花与舱面 / Bridge outfitting'
# The overhead repeater faces the watch officer. Suspension ears and the
# shade extend aft of its instrument glass. All local units are 0.5 metre.
for z in (-6.0,0.,6.):
    for u in (-.73,.73):
        block('航向复示器吊耳 / Hanger',40.9,41.53,z+u,.263,.244,.108,STEEL)['detail_rank']=2
    block('顶置复示器 / Bearing repeater',40.89,41.145,z,.618,.618,1.99,DARK,.052)['detail_rank']=1
    block('航向显示玻璃 / Compass readout',40.561,41.148,z,.034,.447,1.744,GLASS)['detail_rank']=2
    for j in range(7):
        block('航向刻度 / Card graduation',40.54,41.17,z+(j-3)*.214,.018,.177 if j==3 else .103,.033,LAMP if j==3 else ELECTRIC)['detail_rank']=2
    run('航仪线束 / Repeater conduit',[(41.19,41.152,z),(41.39,41.152,z),(41.422,41.309,z),(41.422,41.64,z)],.049,STEEL,7)
    # A bronze foot rest on the chair and paired throttle handles.
    tube('脚圈支架 / Foot rail',(38.,39.034,z),(38.68,39.034,z),.062,STEEL,8)['detail_rank']=2
    tube('脚蹬 / Riser',(38.68,39.034,z-.58),(38.68,39.034,z+.58),.072,METAL,8)['detail_rank']=2
    block('推力手柄台 / Throttle stand',40.34,39.109,z-.73,.528,.799,.553,STEEL,.036)['detail_rank']=2
    for u in (-.136,.136):
        tube('推力杆 / Lever',(40.33,39.41,z-.73+u),(40.21,39.851,z-.73+u),.042,TRIM,6)['detail_rank']=2
        tube('推力杆握柄 / Lever grip',(40.21,39.851,z-.827+u),(40.21,39.851,z-.633+u),.088,DARK,8)['detail_rank']=2
# Weatherproof junctions and oblique bracing. The walkway remains open.
for side in (-1,1):
    for x,y,b in [(45.68,26.65,13.59),(41.18,32.43,12.72)]:
        z=(b-1.71)*side
        block('甲板接线箱 / Junction',x+.254,y+1.831,z,.382,1.255,1.071,STEEL,.053)['detail_rank']=1
        block('箱门 / Cover',x+.459,y+1.831,z,.064,1.126,.971,METAL,.027)['detail_rank']=1
        for h in [-.34,.34]:
            block('搭扣 / Catch',x+.513,y+1.831+h,z+.413*side,.065,.152,.081,TRIM)['detail_rank']=2
        for j in [-1,1]:
            p=z+j*.239
            tube('填料函 / Gland',(x+.203,y+.994,p),(x+.203,y+1.221,p),.097,TRIM,8)['detail_rank']=2
            run('电缆保护管 / Conduit',[(x+.203,y+1.142,p),(x+.203,y+.58-j*.083,p),(x+.203,y+.416-j*.083,p-.148*side),(x+.203,y+.416-j*.083,p-1.61*side),(x-.264,y+.416-j*.083,p-1.61*side)],.052,STEEL,7)
        for j in (-1,1):
            tube('梯道边缘反光片 / Deck edge reflector',(x+.383,y+.072,z+j),(x+.418,y+.072,z+j),.096,SAFETY,8)['detail_rank']=2
    # Lashing cleats and a brass light on the forward handrail.
    for z in (2.32*side,9.7*side):
        block('固定底板 / Pad',49.54,26.697,z,.513,.078,.83,STEEL,.027)['detail_rank']=2
        loop('系固环 / Lashing eye',(49.54,26.784,z),(0,1,0),(0,0,1),.181,.216,.049,METAL,12,6)
        tube('口沿灯座 / Walkway foot light',(50.66,26.453,z),(50.867,26.453,z),.143,TRIM,10)['detail_rank']=2
        tube('灯罩 / Globe',(50.867,26.453,z),(50.984,26.453,z),.109,LAMP,10)['detail_rank']=2
        for j in range(5):
            block('护栏前防滑条 / Anti-slip rib',50.296-.214*j,26.666,z-side*1.164,.078,.023,1.16,STEEL)['detail_rank']=2
section='05r · 驾驶台检修与紧固件 / Maintenance fittings'
# Close approach. Drain perforations on both forward ladders, independently
# hinged access handholds and paired caged lamps outside the wheelhouse.
for side in (-1,1):
    for j in range(14):
        xx=59.24-j*.60;yy=20.99+j*.42
        for h in (-1,1):
            z=(10+1.615*h)*side
            tube('踏步穿销 / Cross-pin',(xx,yy+.066,z),(xx,yy+.107,z),.061,METAL,6)['detail_rank']=2
        for h in range(-4,5):
            z=(10+h*.325)*side
            block('踏板泄水槽 / Drain slot',xx+.19,yy+.063,z,.077,.007,.197,RECESS)['detail_rank']=2
    for z in [8.2*side,11.8*side]:
        block('梯脚加强板 / Heel plate',59.797,20.746,z,.553,.077,.522,STEEL,.018)['detail_rank']=2
        for u in (-1,1):
            tube('梯脚螺母 / Nut',(59.95,20.784,z+.144*u),(59.95,20.839,z+.144*u),.051,TRIM,6)['detail_rank']=2
    z=4.674*side
    tube('登舱把手 / Grab',(45.856,27.835,z),(45.856,29.712,z),.054,WHITE,10)['detail_rank']=1
    for y in (27.835,29.712):
        tube('把手底脚 / Offset',(45.482,y,z),(45.856,y,z),.058,STEEL,8)['detail_rank']=2
        block('把手基座 / Mount',45.536,y,z,.122,.264,.199,TRIM,.015)['detail_rank']=2
    for j in range(-3,4):
        p=6*side+.139*j
        tube('舱灯保护罩 / Lamp cage',(45.946,31.325,p),(45.946,31.509,p),.0135,STEEL,6)['detail_rank']=2
    # Deckhead supports in shade below the bridge overhang.
    for z in (3.33*side,7.29*side,11.14*side):
        span('外走道支承 / Beam knee',(41.04,36.46,z),(43.297,37.592,z),.121,.236,STEEL,.01)['detail_rank']=1
        block('甲板梁 / Beam',42.906,37.531,z,3.839,.219,.184,WHITE)['detail_rank']=1
section='05s · 驾驶台采光与防结露 / Bridge vents and lights'
# Interior geometry, not silhouettes painted on the glass. Fixed framing
# and a second depth plane let the deck lights slip past the tilted reveals.
for side in (-1,1):
    for x in [28.6,35.6,39.2]:
        for z in (3.46*side,8.56*side):
            block('内衬开口 / Recess',x,41.592,z,1.891,.092,.474,TRIM,.027)['detail_rank']=1
            block('航行照明 / Lamp strip',x,41.531,z,1.752,.038,.329,LAMP,.015)['detail_rank']=1
        block('顶棚压条 / Headliner',x+1.506,41.596,7.723*side,.158,.081,15.142,STEEL)['detail_rank']=1
    # Top-mounted blackout tracks and narrow folded curtains stay clear
    # of both the wing consoles and the seat pedestals.
    tube('遮光轨 / Partition rail',(24.61,41.48,side*1.09),(24.61,41.48,side*14.92),.057,METAL,10)['detail_rank']=1
    for k in range(8):
        z=side*(13.23+k*.21)
        y=39.991+.016*sin(2*k)
        block('褶帘 / Blackout fold',24.63+.14*cos(2.14*k),y,z,.274,2.934,.237,SEAL if k%3 else TRIM,.064)['detail_rank']=1
    # A second pair of verticals inboard of the bridge wings.
    for x in [24.66,30.02]:
        z=11.26*side
        tube('围柱 / Lined post',(x,38.61,z),(x,41.661,z),.124,METAL,10)['detail_rank']=1
        for y in [38.687,41.5]:
            tube('柱座 / Socket',(x,y-.072,z),(x,y+.072,z),.189,STEEL,10)['detail_rank']=2
    for zabs in [1.19,3.58,5.975,8.38,10.62]:
        z=zabs*side
        block('风挡送风 / Demister duct',44.539,38.859,z,.451,.314,2.116,STEEL,.06)['detail_rank']=1
        block('导风口 / Grille',44.589,39.026,z,.247,.026,1.84,DARK)['detail_rank']=2
        for k in (-1,0,1):
            block('叶片 / Gills',44.581+.082*k,39.048,z,.032,.036,1.87,METAL)['detail_rank']=2
        tube('导管 / Air line',(44.516,38.941,z),(43.485,38.945,z),.112,SEAL,8)['detail_rank']=2
    # Electrical penetrations along the brow, fastened by hangers.
    for z in [2.37*side,7.11*side,11.36*side]:
        tube('天线馈线 / Cable duct',(43.51,41.435,z),(45.389,41.435,z),.074,STEEL,8)['detail_rank']=1
        for x in [43.78,44.96]:
            block('吊箍 / Saddle',x,41.525,z,.113,.219,.223,TRIM)['detail_rank']=2
section='06 · 甲板属具与桅杆 / Fittings' 
fittings=json.loads(subprocess.check_output([node,str(HERE/'hardware.cjs')],cwd=HERE))
for key,g in fittings.items():
    name,ink=key.rsplit(':',1)
    ref=build(name+' • %06X'%int(ink),g['v'],g['f'],int(ink),web=False,raw=True)
    ref.data.polygons.foreach_set('use_smooth',[True]*len(ref.data.polygons))
    ref.data.normals_split_custom_set_from_vertices(g['n'])

section='07 · 船名 / Lettering'
def registration(text,fontpath,ink,cy,w,h,s):
    font=bpy.data.curves.new('Lettering','FONT')
    font.body=text
    font.resolution_u=9
    if fontpath and Path(fontpath).is_file():font.font=bpy.data.fonts.load(str(fontpath),check_existing=True)
    elif not text.isascii():return
    obj=bpy.data.objects.new(text,font)
    collect(section).objects.link(obj)
    deps=bpy.context.evaluated_depsgraph_get()
    g=bpy.data.meshes.new_from_object(obj.evaluated_get(deps))
    bpy.data.objects.remove(obj,do_unlink=True)
    bpy.data.curves.remove(font)
    x=[v.co.x for v in g.vertices];y=[v.co.y for v in g.vertices]
    if not x:return
    x0,x1,y0,y1=min(x),max(x),min(y),max(y)
    for v in g.vertices:
        u=(v.co.x-x0)/(x1-x0)-.5
        Y=cy+h*((v.co.y-y0)/(y1-y0)-.5)
        if s:
            X=77.1+s*u*w
            a=sidePoint(X,Y/height(X),s)
            v.co=point((a[0],Y,a[2]+s*.16))
        else:
            v.co=point((-103.18,Y,u*w))
    g.update()
    g.materials.append(material(ink))
    obj=bpy.data.objects.new(text,g)
    obj['web_mesh']=False
    collect(section).objects.link(obj)
kai=os.getenv('KAI_FONT',str(Path.home()/'Library/Fonts/Kaiti.ttf'))
roman=os.getenv('ROMAN_FONT','/System/Library/Fonts/Supplemental/Times New Roman Bold.ttf')
for s in (-1,1,0):
    registration('东方红 3',kai,0x971718,13.7 if s else 6.51,20.8 if s else 11,3.9 if s else 2.44,s)
    registration('DONG FANG HONG 3',roman,0x17263f,10.1 if s else 4.26,18.4 if s else 10.2,1.12 if s else 1.25,s)
# All lettering is now geometry. Remove temporary font data blocks too,
# so a saved file has no dependencies on the author's system fonts.
for f in list(bpy.data.fonts):
    if f.filepath and '<builtin>' not in f.filepath:
        bpy.data.fonts.remove(f,do_unlink=True)
# Retain the local centre of the transducer. The same length calibration
# is applied in Three.js to the complete ship including animated fittings.
scene['span_ratio']=103.8*2/(stations[-1]-stations[0])
bpy.context.view_layer.update()
for ob in list(scene.objects):
    if ob.type=='MESH':
        # Apply the calibrated scale in world X, including rotated jib meshes.
        A=ob.matrix_world.copy()
        ob.data.transform(A.inverted()@Matrix.Diagonal((scene['span_ratio'],1.,1.,1.))@A,shape_keys=True)
section='08 · 预览灯光与相机 / Studio'
target=Vector((6,0,24))
for name,kind,position,power,tint in [('Morning','SUN',(73,-60,103),3.6,(1,.893,.77)),('Fill','AREA',(-32,-14,126),49000,(.81,.91,1.)),('Rim','AREA',(-40,94,78),88000,(.95,.97,1.))]:
    lamp=bpy.data.lights.new(name,kind)
    lamp.energy=power;lamp.color=tint
    if kind=='SUN':lamp.angle=.14
    else:lamp.size=96
    ob=bpy.data.objects.new(name,lamp);collect(section).objects.link(ob)
    ob.location=position;ob.rotation_euler=(target-ob.location).to_track_quat('-Z','Y').to_euler()
    ob.hide_set(True)
cam=bpy.data.cameras.new('相机 / Preview')
cam.lens=57
camera=bpy.data.objects.new(cam.name,cam);collect(section).objects.link(camera)
camera.location=(170,-282,110)
camera.rotation_euler=(target-camera.location).to_track_quat('-Z','Y').to_euler()
scene.camera=camera;camera.hide_set(True)
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type!='VIEW_3D':continue
        space=area.spaces.active
        space.region_3d.view_location=target
        space.region_3d.view_rotation=camera.rotation_euler.to_quaternion()
        space.region_3d.view_distance=184
        space.clip_end=4000
        space.overlay.show_floor=False
        space.overlay.show_axis_x=False;space.overlay.show_axis_y=False
        space.overlay.show_extras=False
        space.shading.color_type='MATERIAL'
        space.shading.show_cavity=True;space.shading.cavity_type='BOTH'
        space.shading.curvature_ridge_factor=1.32
        space.shading.curvature_valley_factor=1.46
bpy.context.view_layer.update()
runpy.run_path(str(HERE/'export.py'))['export'](HERE.parent/'boat-mesh.js')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(HERE/'东方红3.blend'),compress=True)
