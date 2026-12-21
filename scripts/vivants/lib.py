import bpy, math, sys, os, glob
from mathutils import Matrix, Vector, Quaternion, Euler
RB=os.environ.get('RB','rocketbox/Assets')
def find(name):
    r=glob.glob(RB+'/**/'+name,recursive=True); assert r,name; return r[0]
def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)
def imp(path):
    before=set(bpy.data.objects); bpy.ops.import_scene.fbx(filepath=path)
    new=[o for o in bpy.data.objects if o not in before]
    arm=next(o for o in new if o.type=='ARMATURE'); return arm,[o for o in new if o.type=='MESH'],new
def select(obs,active):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:o.select_set(True)
    bpy.context.view_layer.objects.active=active
def load_avatar(path):
    arm,meshes,new=imp(path)
    for o in new:
        if o.animation_data:o.animation_data_clear()
        if o.type=='EMPTY': bpy.data.objects.remove(o)
    bpy.context.view_layer.update()
    for a in list(bpy.data.actions): bpy.data.actions.remove(a)
    select([arm]+meshes,arm)
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    return arm,meshes
def sample(path,frames=None):
    """World matrices of every bone, frame by frame, from a Rocketbox clip."""
    arm,meshes,new=imp(path); sc=bpy.context.scene
    act=[a for a in bpy.data.actions if a.name.startswith('Bip01|')][-1]
    a,b=map(int,act.frame_range); out=[]
    for f in (frames or range(a,b+1)):
        sc.frame_set(f); w=arm.matrix_world
        out.append({p.name:(w@p.matrix).copy() for p in arm.pose.bones})
    for o in new: bpy.data.objects.remove(o)
    for a in list(bpy.data.actions): bpy.data.actions.remove(a)
    return out
def light(target=(0,0,1),dist=4,az=0,el=8,res=(420,560),samples=12):
    sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=samples; sc.cycles.use_denoising=False
    sc.cycles.device='CPU'; sc.render.resolution_x,sc.render.resolution_y=res; sc.render.resolution_percentage=100
    sc.render.image_settings.file_format='JPEG'; sc.cycles.max_bounces=2
    if not sc.world: sc.world=bpy.data.worlds.new('w')
    sc.world.use_nodes=True; bg=sc.world.node_tree.nodes.get('Background') or sc.world.node_tree.nodes.new('ShaderNodeBackground')
    bg.inputs[0].default_value=(.62,.7,.8,1); bg.inputs[1].default_value=.8
    if 'S' not in bpy.data.objects:
        l=bpy.data.lights.new('S','SUN'); l.energy=3; l.angle=.05; o=bpy.data.objects.new('S',l); sc.collection.objects.link(o); o.rotation_euler=(.7,.2,-.6)
        c=bpy.data.cameras.new('C'); o=bpy.data.objects.new('C',c); sc.collection.objects.link(o); sc.camera=o
        bpy.ops.mesh.primitive_plane_add(size=30); bpy.context.object.name='Ground'
    cam=sc.camera; a=math.radians(az); e=math.radians(el); t=Vector(target)
    cam.location=t+Vector((math.sin(a)*math.cos(e),-math.cos(a)*math.cos(e),math.sin(e)))*dist
    cam.rotation_euler=(t-cam.location).to_track_quat('-Z','Y').to_euler(); cam.data.lens=50
def shot(path): bpy.context.scene.render.filepath=path; bpy.ops.render.render(write_still=True)
def sheet(files,out,n):
    from PIL import Image
    im=[Image.open(f) for f in files]; w,h=im[0].size
    s=Image.new('RGB',(w*n,h*((len(im)+n-1)//n)))
    for i,x in enumerate(im): s.paste(x,(w*(i%n),h*(i//n)))
    s.save(out,quality=88)
class Rig:
    """Forward kinematics in plain matrices; q holds the basis rotation of each bone."""
    def __init__(s,arm):
        s.arm=arm; s.bones=list(arm.data.bones); s.names=[b.name for b in s.bones]
        s.rest={b.name:b.matrix_local.copy() for b in s.bones}
        s.par={b.name:b.parent.name if b.parent else None for b in s.bones}
        s.off={n:(s.rest[s.par[n]].inverted()@s.rest[n] if s.par[n] else s.rest[n]) for n in s.names}
        s.root=s.names[0]
    def pose(s): return {n:Quaternion() for n in s.names}, s.rest[s.root].translation.copy()
    def fk(s,P):
        q,loc=P; M={}
        for n in s.names:
            base=M[s.par[n]]@s.off[n] if s.par[n] else s.rest[n]
            m=base@q[n].to_matrix().to_4x4()
            if not s.par[n]: m.translation=loc
            M[n]=m
        return M
    def base(s,M,n): return (M[s.par[n]]@s.off[n] if s.par[n] else s.rest[n]).to_quaternion()
    def setworld(s,P,n,Q): P[0][n]=(s.base(s.fk(P),n).inverted()@Q).normalized()
    def turn(s,P,n,axis,deg):
        M=s.fk(P); s.setworld(P,n,Quaternion(Vector(axis),math.radians(deg))@M[n].to_quaternion())
    def aim(s,P,n,child,to):
        M=s.fk(P); d=M[child].translation-M[n].translation; v=Vector(to)-M[n].translation
        s.setworld(P,n,d.rotation_difference(v)@M[n].to_quaternion())
    def ik(s,P,a,b,c,target,hint,w=1):
        M=s.fk(P); A,B,C=(M[k].translation for k in(a,b,c)); T=C.lerp(Vector(target),w)
        l1,l2=(B-A).length,(C-B).length; d=T-A; L=min(d.length,(l1+l2)*.998); d.normalize(); T=A+d*L
        x=(l1*l1-l2*l2+L*L)/(2*L); h=math.sqrt(max(0,l1*l1-x*x)); v=Vector(hint)-A; v-=d*v.dot(d)
        if v.length<1e-5: v=Vector((0,1,0))
        if w<1:
            u=B-A; u-=d*u.dot(d); v=(u.normalized().lerp(v.normalized(),w))
        s.aim(P,a,b,A+d*x+v.normalized()*h); s.aim(P,b,c,T)
def copy(P): return {k:v.copy() for k,v in P[0].items()},P[1].copy()
def mix(A,B,t):
    out={}
    for k in A[0]:
        b=B[0][k]
        if A[0][k].dot(b)<0: b=-b
        out[k]=A[0][k].slerp(b,t)
    return out,A[1].lerp(B[1],t)
def ease(t): return t*t*(3-2*t)
def keyed(keys,n):
    """keys: [(time 0..1, pose)], smooth spline through quaternions."""
    out=[]
    for i in range(n):
        t=i/(n-1); k=max(j for j,(u,_) in enumerate(keys) if u<=t+1e-9); k=min(k,len(keys)-2)
        a,A=keys[k];b,B=keys[k+1]; f=(t-a)/(b-a); e=keys[k+1][2] if len(keys[k+1])>2 else 's' ; out.append(mix(A,B,ease(f)))
    return out
def loop(poses,k):
    """Crossfade the tail into the head so the clip loops."""
    n=len(poses)-k
    return [mix(poses[n+i],poses[i],ease((i+.5)/k)) if i<k else poses[i] for i in range(n)]+[None][:0]
def retarget(rig,frames,ratio=None,skip=()):
    out=[]; R0=rig.rest
    for F in frames:
        P=rig.pose(); M={}
        for n in rig.names:
            b=(M[rig.par[n]]@rig.off[n] if rig.par[n] else R0[n])
            if n in F and not any(x in n for x in skip): Q=F[n].to_quaternion()
            else: Q=b.to_quaternion()
            P[0][n]=(b.to_quaternion().inverted()@Q).normalized()
            m=b@P[0][n].to_matrix().to_4x4()
            M[n]=m
        out.append((P[0],F[rig.root].translation.copy()))
    return out
def write(rig,name,poses,fps=30,step=1):
    arm=rig.arm; arm.animation_data_create(); act=bpy.data.actions.new(name); act.use_fake_user=True
    arm.animation_data.action=act
    prev={}
    for i,P in enumerate(poses):
        f=i*step
        for n in rig.names:
            pb=arm.pose.bones[n]; pb.rotation_mode='QUATERNION'; q=P[0][n]
            if n in prev and prev[n].dot(q)<0:q=-q
            prev[n]=q; pb.rotation_quaternion=q; pb.keyframe_insert('rotation_quaternion',frame=f)
        pb=arm.pose.bones[rig.root]; r=rig.rest[rig.root]
        pb.location=r.to_3x3().inverted()@(P[1]-r.translation); pb.keyframe_insert('location',frame=f)
    return act
def show(rig,P):
    if rig.arm.animation_data: rig.arm.animation_data.action=None
    for n in rig.names:
        pb=rig.arm.pose.bones[n]; pb.rotation_mode='QUATERNION'; pb.rotation_quaternion=P[0][n]
    r=rig.rest[rig.root]; rig.arm.pose.bones[rig.root].location=r.to_3x3().inverted()@(P[1]-r.translation)
def pbr(m,color,normal=None,orm=None,alpha=None,rough=.8,strength=1):
    m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); N=nt.nodes.new; L=nt.links.new
    o=N('ShaderNodeOutputMaterial'); b=N('ShaderNodeBsdfPrincipled'); L(b.outputs[0],o.inputs[0]); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=0
    def tex(p,raw):
        t=N('ShaderNodeTexImage'); t.image=bpy.data.images.load(os.path.abspath(p),check_existing=True)
        if raw:t.image.colorspace_settings.name='Non-Color'
        return t
    c=tex(color,False); L(c.outputs[0],b.inputs['Base Color'])
    if alpha: L(c.outputs[1],b.inputs['Alpha'])
    if normal:
        n=N('ShaderNodeNormalMap'); n.inputs[0].default_value=strength; L(tex(normal,True).outputs[0],n.inputs[1]); L(n.outputs[0],b.inputs['Normal'])
    if orm:
        s=N('ShaderNodeSeparateColor'); L(tex(orm,True).outputs[0],s.inputs[0]); L(s.outputs[1],b.inputs['Roughness']); L(s.outputs[2],b.inputs['Metallic'])
    return b
def dress(ms,out):
    for o in ms:
        for m in o.data.materials:
            part=m.name.split('_')[1].split('.')[0]; t=f'tex/{out}_{part}_'
            if part=='opacity': pbr(m,t+'color.png',alpha=True,rough=.7)
            else: pbr(m,t+'color.png',t+'normal.png',t+'orm.png')
            m.name=f'{out} {part}'
