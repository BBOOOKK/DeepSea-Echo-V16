"""Export evaluated Blender mesh objects marked web_mesh to an offline JS asset.
Run this file with the edited .blend loaded. The .blend is never overwritten."""
import bpy
import numpy as np
from pathlib import Path
from collections import defaultdict
import json,base64

def export(dst):
    deps=bpy.context.evaluated_depsgraph_get()
    parts=defaultdict(list)
    ratio=float(bpy.context.scene.get('span_ratio',1.))
    panes=0
    batches=[]
    names=[]
    for source in bpy.context.scene.objects:
        if source.type!='MESH' or not source.get('web_mesh'):continue
        obj=source.evaluated_get(deps)
        geometry=obj.to_mesh()
        geometry.calc_loop_triangles()
        n=len(geometry.loop_triangles)
        if n==0:raise ValueError('empty '+source.name)
        loc=np.empty((len(geometry.vertices),3),np.float32)
        geometry.vertices.foreach_get('co',loc.ravel())
        norms=np.empty((len(geometry.corner_normals),3),np.float32)
        geometry.corner_normals.foreach_get('vector',norms.ravel())
        M=np.array(obj.matrix_world)
        M[0,:]/=ratio
        coords=loc@M[:3,:3].T+M[:3,3]
        norms=norms@np.linalg.inv(M[:3,:3])
        norms/=np.maximum(1e-10,np.linalg.norm(norms,axis=1))[:,None]
        toweb=lambda a:a[:,[0,2,1]]*[1,1,-1]
        inds=np.empty((n,3),np.int32)
        geo=np.empty((n,3),np.int32)
        colors=np.empty(n,np.int32)
        geometry.loop_triangles.foreach_get('loops',inds.ravel())
        geometry.loop_triangles.foreach_get('vertices',geo.ravel())
        geometry.loop_triangles.foreach_get('material_index',colors)
        # Save the small disconnected fittings as the final index range.
        # Distant views draw only the contiguous structural prefix.
        ext=np.ptp(coords,axis=0)
        # Level 0 retains structural sections and roof equipment. Level 1 adds
        # medium ribs, pipework and deck boxes. Level 2 includes small fittings.
        middle=np.partition(ext,1)[1]
        small=2 if ext.max()<1.04 or (middle<.23 and ext.max()<4.4) else 1 if ext.max()<2.9 or (middle<.38 and ext.max()<8.8) else 0
        small=int(source.get('detail_rank',small))
        if source.get('pane_id') is not None:small=0
        loc=np.rint(toweb(coords)*256)
        normal=np.rint(toweb(norms)*127)
        assert np.isfinite(loc).all() and np.isfinite(normal).all() and abs(loc).max()<32768
        for slot in np.unique(colors):
            which=colors==slot
            v=loc[geo[which].ravel()]
            vn=normal[inds[which].ravel()]
            ink=int(geometry.materials[int(slot)]['ink'])
            aligned=np.column_stack([v,vn]).astype('<i2')
            if ink==0x1b455b:
                uv=geometry.uv_layers['Glazing'].data
                p=np.array([uv[i].uv[:] for i in inds[which].ravel()])
                glass=np.column_stack([np.rint(p*255),np.full(len(p),source['pane_id'])])
                aligned=np.column_stack([aligned,glass]).astype('<i2')
                panes+=1
            # Discard triangles that collapse below the 1/256-unit export precision.
            a,b,c=aligned[:,:3].astype(np.int64).reshape(-1,3,3).transpose(1,0,2)
            valid=np.any(np.cross(b-a,c-a)!=0,axis=1)
            stride=aligned.shape[1]
            parts[ink].append((small,aligned.reshape(-1,3,stride)[valid].reshape(-1,stride)))
        names.append(source.name)
        obj.to_mesh_clear()
    count=0
    for ink,arrays in sorted(parts.items()):
        arrays.sort(key=lambda pair:pair[0])
        prefix=sum(len(data) for small,data in arrays if not small)
        medium=sum(len(data) for small,data in arrays if small<=1)
        v,ind=np.unique(np.concatenate([a for _,a in arrays]),axis=0,return_inverse=True)
        ind=ind.ravel()
        if not len(ind):continue
        assert int(ind.max())<len(v)
        pos=v[:,:3].astype('<i2').tobytes()
        normals=v[:,3:6].astype('i1').tobytes()
        data=pos+normals
        if ink==0x1b455b:data+=v[:,6:].astype('u1').tobytes()
        data+=b'\0'*(-len(data)%4)
        data+=ind.astype('<u2' if len(v)<65536 else '<u4').tobytes()
        batches.append([int(ink),len(v),len(ind),base64.b64encode(data).decode('ascii'),prefix,medium])
        count+=len(ind)//3
    assert count>10000
    payload={'name':'Dong Fang Hong 3','revision':'18.0','scaleX':ratio,'panes':panes,'midTriangles':sum(a[5] for a in batches)//3,'coarseTriangles':sum(a[4] for a in batches)//3,'triangles':count,'objectCount':len(names),'parts':batches}
    Path(dst).write_text('/* Blender asset. See 建模/export.py and vessel.js. */\nconst DFH3Mesh='+json.dumps(payload,separators=(',',':'))+';\n',encoding='utf8')
    print('Web asset:',len(names),'objects,',len(batches),'materials,',count,'triangles,',Path(dst).stat().st_size,'bytes')
if __name__=='__main__':
    export(Path(__file__).resolve().parent.parent/'boat-mesh.js')
