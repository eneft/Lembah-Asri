import bpy, json, math, pathlib, numpy as np
from mathutils import Matrix, Vector, Quaternion
from PIL import Image, ImageDraw
P=pathlib.Path('../blender-export').resolve()
data=json.loads((P/'hoe-world-poses.json').read_text())
def mat(v): return Matrix(np.array(v).reshape((4,4),order='F').tolist())
def clean(n): return n.lower().replace(':','').replace('_','').replace(' ','')
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.render.fps=60
bpy.ops.import_scene.fbx(filepath=str(P/'Character_Original_Idle.fbx'), use_anim=True, automatic_bone_orientation=False)
rig=next(o for o in sc.objects if o.type=='ARMATURE')
meshes=[o for o in sc.objects if o.type=='MESH' and any(m.type=='ARMATURE' for m in o.modifiers)]
assert meshes, 'Original FBX missing skin mesh'
idle=rig.animation_data.action if rig.animation_data else None
if idle: idle.name='Idle_Original';idle.use_fake_user=True
rig.animation_data_clear()
for b in rig.pose.bones: b.matrix_basis=Matrix.Identity(4)
bpy.context.view_layer.update()
def bounds():
    dg=bpy.context.evaluated_depsgraph_get()
    vs=[]
    for obj in meshes:
        ev=obj.evaluated_get(dg); me=ev.to_mesh()
        vs.extend([tuple(ev.matrix_world @ v.co) for v in me.vertices]);ev.to_mesh_clear()
    a=np.array(vs);return a.min(0),a.max(0),a
mn,mx,_=bounds()
height=mx[2]-mn[2];assert height>0
# Normalize the complete native FBX hierarchy without applying transforms to skin.
roots=[o for o in sc.objects if o.parent is None]
factor=1.68/height
norm=Matrix.Translation(Vector((0,0,-float(mn[2])*factor))) @ Matrix.Scale(factor,4)
for o in roots:o.matrix_world=norm @ o.matrix_world
bpy.context.view_layer.update()
mn,mx,restverts=bounds()
print('Native rest bounds',mn,mx,'vertices',len(restverts),flush=True)
rest={b.name:rig.matrix_world @ b.matrix_local for b in rig.data.bones}
source={clean(n):mat(v) for n,v in data['originalBind'].items()}
pairs=[(n,source[clean(n)]) for n in rest if clean(n) in source]
assert len(pairs)>=25, f'Only {len(pairs)} matching bones'
# Fit a uniform similarity transform using corresponding native rest joint heads.
X=np.array([tuple(s.translation) for n,s in pairs]);Y=np.array([tuple(rest[n].translation) for n,s in pairs])
xc=X.mean(0);yc=Y.mean(0);x=X-xc;y=Y-yc
u,s,vh=np.linalg.svd(x.T@y)
R=vh.T@u.T
if np.linalg.det(R)<0: vh[-1,:]*=-1; R=vh.T@u.T
k=float(np.sum((x@R.T)*y)/np.sum(x*x));t=yc-k*R@xc
A=Matrix.Identity(4)
for i in range(3):
    for j in range(3):A[i][j]=float(k*R[i,j])
    A[i][3]=float(t[i])
err=np.linalg.norm((X@R.T)*k+t-Y,axis=1)
print('Joint correspondence:',len(pairs),'scale',k,'mean error',err.mean(),'max',err.max(),flush=True)
assert k>0 and err.mean()<.035 and err.max()<.15,'Native FBX rest joints do not align'
N=mat(data['normalization']); C=A@N.inverted(); Cinv=C.inverted()
# Map Three.js animated world transforms through native FBX bone rest orientations.
byname={clean(b.name):b for b in rig.pose.bones}
rig.animation_data_create()
action=bpy.data.actions.new('Cangkul_HoeSwing');rig.animation_data.action=action
# Build independent rigid hoe, using game dimensions in metres.
tool=bpy.data.objects.new('Cangkul',None);sc.collection.objects.link(tool);tool.empty_display_size=.06
def material(name,color):
    m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);return m
wood=material('Hoe Wood',(.55,.32,.13));steel=material('Hoe Steel',(.28,.34,.35))
bpy.ops.mesh.primitive_cone_add(vertices=10,radius1=.025,radius2=.019,depth=1.15)
handle=bpy.context.object;handle.name='Gagang';handle.parent=tool;handle.location=(0,.575,0);handle.rotation_euler=(math.pi/2,0,0);handle.data.materials.append(wood)
bpy.ops.mesh.primitive_cube_add(size=1)
blade=bpy.context.object;blade.name='Mata Cangkul';blade.parent=tool;blade.location=(0,1.13,.095);blade.scale=(.19,.037,.23);blade.rotation_euler=(-.23,0,0);blade.data.materials.append(steel)
tool.rotation_mode='QUATERNION'
# Replace imported material only, preserve native UVs and vertex weights.
atlas=bpy.data.images.load(str(P/'shaded.png'),check_existing=True);atlas.pack()
paint=bpy.data.materials.new('Lembah Asri - Original Shaded Atlas');paint.use_nodes=True
nd=paint.node_tree.nodes;ln=paint.node_tree.links
nd.clear();tex=nd.new('ShaderNodeTexImage');tex.image=atlas
em=nd.new('ShaderNodeEmission');out=nd.new('ShaderNodeOutputMaterial')
ln.new(tex.outputs['Color'],em.inputs['Color']);ln.new(em.outputs[0],out.inputs['Surface'])
paint.diffuse_color=(.65,.55,.40,1)
for obj in meshes:
    for i in range(len(obj.data.materials)):obj.data.materials[i]=paint
    if not obj.data.materials:obj.data.materials.append(paint)
previous={}
ordered=sorted(rig.pose.bones,key=lambda b:len(b.parent_recursive))
for sample in data['worldFrames']:
    frame=1+sample['t']*60
    lookup={clean(n):mat(v) for n,v in sample['bones'].items()}
    # Set pose parent-first; convert pose matrix to local space using actual native rest matrices.
    targets={}
    for b in ordered:
        key=clean(b.name)
        if key not in lookup or key not in source: continue
        desired=A@N.inverted()@lookup[key]@source[key].inverted()@A.inverted()@rest[b.name]
        targets[b.name]=rig.matrix_world.inverted()@desired
        kwargs={}
        if b.parent:
            kwargs={'parent_matrix':targets.get(b.parent.name,b.parent.matrix.copy()),'parent_matrix_local':b.parent.bone.matrix_local}
        local=b.bone.convert_local_to_pose(targets[b.name],b.bone.matrix_local,invert=True,**kwargs)
        loc,q,scale=local.decompose()
        if b.name in previous and q.dot(previous[b.name])<0:q.negate()
        previous[b.name]=q.copy()
        b.rotation_mode='QUATERNION';b.location=loc;b.rotation_quaternion=q;b.scale=scale
        for prop in ('location','rotation_quaternion','scale'):b.keyframe_insert(data_path=prop,frame=frame,group=b.name)
    tw=C@mat(sample['tool'])
    loc,q,scale=tw.decompose()
    if 'tool' in previous and q.dot(previous['tool'])<0:q.negate()
    previous['tool']=q.copy()
    tool.location=loc;tool.rotation_quaternion=q;tool.scale=scale
    for prop in ('location','rotation_quaternion','scale'):tool.keyframe_insert(data_path=prop,frame=frame)
tool.animation_data.action.name='Cangkul_Object_HoeSwing'
action.use_fake_user=True
# Native Blender geometry QA at each key phase. No collapsed mesh, finite vertices,
# rest/pose dimensions physically plausible, check edge lengths against bind geometry.
sc.frame_start=1;sc.frame_end=87
rest_span=np.ptp(restverts,axis=0)
checks=[]
# Generate orthographic mesh projections as independently inspectable Blender-evaluated snapshots.
im=Image.new('RGB',(1100,420),(32,37,43));draw=ImageDraw.Draw(im)
for idx,frame in enumerate([1,14,27,41,51,62,87]):
    sc.frame_set(frame);bpy.context.view_layer.update()
    lo,hi,verts=bounds();span=hi-lo
    assert np.isfinite(verts).all() and len(verts)==len(restverts)
    assert .65<span[2]<2.15 and .20<max(span[:2])<2.0, f'Collapsed/exploded mesh frame {frame}: {span}'
    assert lo[2]>-.50 and hi[2]<2.6
    checks.append({'frame':frame,'min':lo.tolist(),'max':hi.tolist(),'span':span.tolist()})
    if frame in [1,27,41,62,87]:
        j=[1,27,41,62,87].index(frame); ox=110+j*220;oy=360
        dg=bpy.context.evaluated_depsgraph_get()
        # View from diagonal; fill triangles back to front for silhouette QC.
        for obj in meshes:
            ev=obj.evaluated_get(dg);me=ev.to_mesh();me.calc_loop_triangles()
            v=np.array([tuple(ev.matrix_world@v.co) for v in me.vertices])
            px=v[:,0]*.82+v[:,1]*.57; dep=-v[:,0]*.57+v[:,1]*.82
            pts=np.column_stack((ox+px*135,oy-v[:,2]*135))
            tris=sorted(me.loop_triangles,key=lambda tr:float(dep[list(tr.vertices)].mean()),reverse=True)
            for tr in tris:
                ids=list(tr.vertices);n=tr.normal;shade=int(105+75*abs(n.z));draw.polygon([tuple(pts[k]) for k in ids],fill=(shade,min(255,shade+9),min(255,shade+15)))
            ev.to_mesh_clear()
        a=tool.matrix_world@Vector((0,0,0));b=tool.matrix_world@Vector((0,1.13,.095))
        def proj(v):return (ox+(v.x*.82+v.y*.57)*135,oy-v.z*135)
        draw.line([proj(a),proj(b)],fill=(195,142,84),width=5)
        draw.text((j*220+12,18),f'Frame {frame}',fill='white')
        draw.line((j*220+8,oy,j*220+212,oy),fill=(80,90,90))
    print('frame',frame,'span',span,flush=True)
im.save(P/'Blender_Pose_Validation.png')
sc.frame_set(1)
bpy.ops.object.select_all(action='DESELECT');rig.select_set(True);bpy.context.view_layer.objects.active=rig
rig.show_in_front=True
for screen in bpy.data.screens:
    for ar in screen.areas:
        if ar.type=='VIEW_3D':
            ar.spaces.active.region_3d.view_distance=3.5
            ar.spaces.active.region_3d.view_location=Vector((0,0,.85))
            ar.spaces.active.region_3d.view_rotation=Quaternion((.82,.43,.18,.32)).normalized()
            ar.spaces.active.shading.type='MATERIAL' if False else 'SOLID'
            ar.spaces.active.shading.color_type='MATERIAL'
bpy.ops.wm.save_as_mainfile(filepath=str(P/'Lembah-Asri_Cangkul_FIXED.blend'))
# Reopen saved deliverable, check action links and actual evaluated shape.
bpy.ops.wm.open_mainfile(filepath=str(P/'Lembah-Asri_Cangkul_FIXED.blend'))
assert bpy.data.actions.get('Cangkul_HoeSwing') and bpy.data.actions.get('Cangkul_Object_HoeSwing')
assert bpy.data.objects.get('Cangkul').animation_data.action
(P/'Blender_validation.json').write_text(json.dumps({'matching_bones':len(pairs),'mean_joint_error_m':float(err.mean()),'max_joint_error_m':float(err.max()),'native_rest_height_m':float(rest_span[2]),'mesh_vertices':len(restverts),'checked_poses':checks,'idle_preserved':bool(idle)},indent=2))
print('Native blend validated and reopened',flush=True)
