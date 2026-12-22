import json,sys
from human import *
import human, chamois, porc
OUT=sys.argv[1] if len(sys.argv)>1 else 'glb'; os.makedirs(OUT,exist_ok=True); INFO={}
def mesh(name,verts,faces,uvs,mat,smooth=True):
    me=bpy.data.meshes.new(name); me.from_pydata(verts,[],faces); u=me.uv_layers.new()
    for l in me.loops: u.data[l.index].uv=uvs[l.vertex_index]
    for p in me.polygons:p.use_smooth=smooth
    me.materials.append(mat); o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o); select([o],o)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT'); return o
def mat(name,tex,rough,metal=0):
    m=bpy.data.materials.new(name); b=pbr(m,tex,rough=rough); b.inputs['Metallic'].default_value=metal; return m
def hat(arm,centre,tilt=6):
    """Black Vosges felt hat: rounded crown, ribbon and a softly rolled brim."""
    prof=[(.0,.112),(.03,.1115),(.055,.108),(.074,.100),(.086,.086),(.0915,.066),(.0935,.045),(.0945,.030),(.0965,.028),(.0975,.016),(.0965,.003),(.0985,-.001),(.112,-.003),(.135,-.004),(.158,.000),(.176,.008),(.1845,.0145),(.185,.0165),(.182,.0165),(.158,.004),(.135,.0),(.112,.0005),(.094,.0)]
    R=44; V_=[];U=[];F=[]
    for i,(r,z) in enumerate(prof):
        for k in range(R+1):
            a=TAU*k/R; e=max(0,(r-.1)/.085); zz=z+e*e*(.026*math.cos(a)**2-.012)+.004*e*math.sin(3*a+1)
            if r<.09: zz-=.011*math.exp(-(math.cos(a)*r/.022)**2)*(1 if z>.08 else 0)
            V_.append(Vector((r*.94*math.cos(a),r*1.12*math.sin(a),zz))); U.append((k/R*3,i/len(prof)*1.5))
    for i in range(len(prof)-1):
        for k in range(R): a=i*(R+1)+k; F.append((a,a+1,a+R+2,a+R+1))
    q=Matrix.Rotation(math.radians(tilt),3,'X')@Matrix.Rotation(math.radians(-3),3,'Y'); V_=[q@v+Vector(centre) for v in V_]
    o=mesh('Chapeau vosgien',V_,F,U,mat('feutre','tex/feutre.png',.97)); rib=bpy.data.materials.new('ruban'); rib.use_nodes=True; b=rib.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(.012,.010,.011,1); b.inputs['Roughness'].default_value=.55; o.data.materials.append(rib)
    for p in o.data.polygons:
        if 7<=p.vertices[0]//(R+1)<=9: p.material_index=1
    o.vertex_groups.new(name=B+'Head').add(range(len(V_)),1,'REPLACE'); o.modifiers.new('A','ARMATURE').object=arm; o.parent=arm; return o
def axe():
    """Felling axe along +X (grip at the origin), cutting edge towards +Y."""
    V_=[];U=[];F=[];n=40;R=16
    for i in range(n+1):
        t=i/n; x=-.235+t*.80; c=.010*math.sin(t*math.pi*1.5+.5)-(.012*max(0,1-t*9)); sw=1+.32*max(0,1-t*12)**1.2-.05*math.sin(t*6); cap=math.sqrt(max(0,1-max(0,1-t*40)**2)) if i else .001
        for k in range(R+1): a=TAU*k/R; V_.append(Vector((x,.0185*sw*cap*math.sin(a)+c,.0125*sw*cap*math.cos(a)))); U.append((k/R*.9,t*2))
    for i in range(n):
        for k in range(R): a=i*(R+1)+k; F.append((a,a+1,a+R+2,a+R+1))
    h=mesh('Hache',V_,F,U,mat('bois manche','tex/manche.png',.62))
    V_=[];U=[];F=[]; sec=[(-.052,.0,-.026,.026),(-.05,.0145,-.027,.027),(-.03,.0165,-.029,.029),(0,.0195,-.031,.030),(.022,.0165,-.029,.029),(.045,.0115,-.031,.030),(.075,.0078,-.040,.034),(.105,.0045,-.054,.040),(.122,.0022,-.063,.044),(.131,.0003,-.067,.046)]; R=20; X0=.505
    for i,(y,w,b,t) in enumerate(sec):
        for k in range(R+1):
            a=TAU*k/R; s,c=math.sin(a),math.cos(a); zz=w*math.copysign(abs(s)**.5,s); xx=(b+t)/2+(t-b)/2*math.copysign(abs(c)**.6,c)
            V_.append(Vector((X0+xx,y+(.012*(1-c*c) if i>7 else 0),zz))); U.append((min(.99,max(0,(y+.05)/.19)),k/R))
    for i in range(len(sec)-1):
        for k in range(R): a=i*(R+1)+k; F.append((a,a+1,a+R+2,a+R+1))
    f=mesh('Fer',V_,F,U,mat('acier forge','tex/acier.png',.36,.9)); select([h,f],h); bpy.ops.object.join(); return h
def hold(arm,rig,ob,HR):
    c,a,k=HR; M=rig.rest[B+'R Hand']; R=M.to_3x3().normalized()@basis(a,k); w=R.to_4x4(); w.translation=M@c
    ob.parent=arm; ob.parent_type='BONE'; ob.parent_bone=B+'R Hand'; bpy.context.view_layer.update(); ob.matrix_world=w
def export(arm,ms,rig,A,name,scale=1):
    show(rig,rig.pose()); arm.animation_data_clear()
    for a in list(bpy.data.actions): bpy.data.actions.remove(a)
    arm.animation_data_create(); arm.name=name
    for k,c in A.items():
        act=write(rig,k,c); tr=arm.animation_data.nla_tracks.new(); tr.name=k; tr.strips.new(k,0,act); arm.animation_data.action=None
    select([arm]+ms,arm)
    bpy.ops.export_scene.gltf(filepath=f'{OUT}/{name}.glb',export_format='GLB',use_selection=True,export_animation_mode='NLA_TRACKS',export_force_sampling=True,export_optimize_animation_size=True,export_def_bones=False,export_yup=True,export_apply=False,export_image_format='AUTO',export_tangents=False,export_frame_step=1,export_reset_pose_bones=True)
    INFO[name]={k:len(c)-1 for k,c in A.items()}; print('EXPORT',name,sum(len(m.data.polygons) for m in ms),os.path.getsize(f'{OUT}/{name}.glb')//1024,'KB')
def cyc(c): return c+[copy(c[0])]
def cut(frames,a,b,k):
    f=frames; n=b-a-k; return f[a:b],n,k
def frown(rig,arm):
    # a hard frown, from the facial bones
    for n,v in {'RInnerEyebrow':(.004,-.001,-.0065),'LInnerEyebrow':(-.004,-.001,-.0065),'MMiddleEyebrow':(0,-.002,-.006),'ROuterEyebrow':(0,0,.0025),'LOuterEyebrow':(0,0,.0025),'REyeBlinkTop':(0,0,-.0018),'LEyeBlinkTop':(0,0,-.0018),'RMouthCorner':(0,.001,-.004),'LMouthCorner':(0,.001,-.004),'MUpperLip':(0,0,.0015)}.items():
        if B+n in rig.names: arm.pose.bones[B+n].location=rig.rest[B+n].to_3x3().inverted()@Vector(v)
def person(fbx,name,walk,run,idle,attack,grips,hatted=False,axed=False,jaw=0,extra=None,custom=None):
    reset(); src={k:sample(find(f'm_{k}.max.fbx'),r) for k,r in((walk,None),(run,None),(idle[0],range(idle[1],idle[2])))}
    arm,ms=load_avatar(find(fbx+'.fbx')); (custom['skin'] if custom else dress)(ms,name); rig=Rig(arm)
    P=rig.pose()
    for s in 'RL': curl(rig,P,s,grips[s=='L'],thumb=1 if grips[s=='L']>.8 else .3)
    HR,HL=handframe(rig,P,'R'),handframe(rig,P,'L')
    frown(rig,arm)
    keep=[n for n in rig.names if not isface(n) and 'Finger' not in n]
    if hatted:
        for o in ms:
            import bmesh; bm=bmesh.new(); bm.from_mesh(o.data); i=[k for k,m in enumerate(o.data.materials) if 'opacity' in m.name]
            bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.material_index in i and f.calc_center_median().z>1.745],context='FACES'); bm.to_mesh(o.data); bm.free()
    rig=collapse(arm,ms,rig,P,keep)
    for p in arm.pose.bones: p.location=(0,0,0)
    A={}; meta={}
    def moving(k):
        F=src[k]; c=retarget(rig,F); a,b=c[0][1],c[-1][1]; d=Vector((b.x-a.x,b.y-a.y,0)); n=len(c)-1; meta[k]=d.length/(n/30); ang=math.atan2(d.x,-d.y)
        Q=Quaternion((0,0,1),-ang); out=[]
        for i,P in enumerate(c[:-1]):
            l=P[1]-d*(i/n); l.x-=a.x; l.y-=a.y; P=(P[0],Q@l if abs(ang)>.02 else l)
            if abs(ang)>.02: rig.setworld(P,rig.root,Q@rig.fk(P)[rig.root].to_quaternion())
            out.append(P)
        # level the residual drift between the first and last samples
        return cyc(out)
    c=retarget(rig,src[idle[0]]); x0=sum((p[1] for p in c),Vector())/len(c)
    for p in c: p[1].x-=x0.x; p[1].y-=x0.y
    k=22; n=len(c)-k; idl=[mix(c[n+i],c[i],ease((i+.5)/k)) if i<k else c[i] for i in range(n)]
    # stand facing the opponent: keep the breathing, damp the sideways glances
    for P in idl:
        for b_,w in (('Spine',.45),('Spine1',.45),('Spine2',.45),('Neck',.7),('Head',.75)): P[0][B+b_]=P[0][B+b_].slerp(Quaternion() if P[0][B+b_].w>0 else -Quaternion(),w)
        M=rig.fk(P); r=M[B+'Pelvis'].to_quaternion()@rig.rest[B+'Pelvis'].to_quaternion().inverted(); f=r@Vector((0,-1,0)); feet={s:(M[B+s+' Foot'].translation.copy(),M[B+s+' Foot'].to_quaternion()) for s in 'LR'}
        rig.turn(P,B+'Pelvis',(0,0,1),-math.degrees(math.atan2(f.x,-f.y))*.8)
        for s,(p,q) in feet.items(): 
            hip=rig.fk(P)[B+s+' Thigh'].translation; rig.ik(P,B+s+' Thigh',B+s+' Calf',B+s+' Foot',p,(p+hip)/2+Vector((.12 if s=='L' else -.12,-1,.2))); rig.setworld(P,B+s+' Foot',q)
    if custom: A['attente']=idl; A['marche']=moving(walk); A['course']=moving(run); custom['poles'](rig,A,{'R':HR,'L':HL}); idl=A['attente']
    base=copy(idl[len(idl)//3]); A['attente']=cyc(idl)
    if not custom: A['marche']=moving(walk); A['course']=moving(run)
    if axed:
        # right wrist keeps the haft level with the ground while the arm swings
        for key in('attente','marche','course'):
            for P in A[key]:
                M=rig.fk(P); H=M[B+'R Hand']; cc=H@HR[0]; d=(H.to_3x3().normalized()@HR[1]); y=math.atan2(d.x,-d.y); y=max(-.5,min(.25,y))*.5
                grip(rig,P,'R',HR,cc+Vector((-.03,0,.03)),(math.sin(y),-math.cos(y),-.30+.25*(d.z)),(0,-.28,-1),(-.8,.3,1.05))
        base=copy(A['attente'][len(idl)//3])
    for kk,f in attack(rig,base,HR,HL).items(): A[kk]=f
    if extra: extra(rig,A)
    A['chute']=fall_back(rig,base); A['effondrement']=fall_front(rig,base)
    if hatted: ms.append(hat(arm,(0,-.012,1.752)))
    if axed: ax=axe(); hold(arm,rig,ax,HR); ms.append(ax)
    if custom: ms+=custom['extra'](ms[0],arm,rig,HR,HL)
    export(arm,ms,rig,A,name); INFO[name]['v']=[round(v,3) for v in meta.values()]
    return arm,ms,rig,A
THROW=lambda r,b,*a:fling(r,b,[(.32,(-.46,.26,1.64),(.22,-.46,1.42),-8,38,.03,.5),(.42,(-.44,.08,1.78),(.3,-.3,1.3),0,14,.04,.9),(.52,(-.2,-.62,1.68),(.36,-.02,1.12),16,-26,.06,1),(.68,(.12,-.42,.92),(.4,.1,1.05),32,-38,.09,1)],34,.42)
PUNCH=lambda r,b,*a:fling(r,b,[(.32,(-.52,.12,1.32),(.16,-.36,1.36),-4,40,.03,.5),(.50,(-.02,-.66,1.52),(.3,-.1,1.2),12,-30,.05,1),(.64,(.3,-.36,1.28),(.36,0,1.15),18,-46,.07,1)],32,.36)
if __name__=='__main__':
    which=sys.argv[2:] 
    def on(n): return not which or n in which
    if on('marcaire'): person('Gardener_Male_01','marcaire','walk_neutral_01','run_neutral_01',('idle_angry_01',60,190),lambda r,b,R,L:{'attaque':PUNCH(r,b)},(.95,.85),hatted=True)
    if on('lanceur'): person('Delivery_Male_01','lanceur','walk_neutral_02','run_slow_01',('idle_neutral_01',40,170),lambda r,b,R,L:{'attaque':PUNCH(r,b),'lancer':THROW(r,b)},(.5,.35))
    if on('bucheron'): person('Construction_Male_01','bucheron','walk_neutral_01','run_slow_01',('idle_angry_01',60,190),lambda r,b,R,L:{'attaque':chop(r,b,R,L)},(1.05,.8),axed=True)
    if on('allie'): person('Wood_Male_01','allie','walk_neutral_01','run_neutral_01',('idle_breathe_01',1,83),lambda r,b,R,L:{'lancer':THROW(r,b)},(.45,.35),extra=lambda r,A:A.update(accroupi=crouch(r,A['attente']),approche=crouch(r,A['marche'])))
    if on('chamois'):
        arm,ms,rig,n=chamois.build(); A=chamois.clips(rig)
        for k in('attente','marche','trot','charge'):A[k]=cyc(A[k])
        export(arm,ms,rig,A,'chamois')
    if on('porc'):
        arm,ms,rig,n=porc.build(); A=porc.clips(rig)
        for k in('fouille','marche','course'):A[k]=cyc(A[k])
        export(arm,ms,rig,A,'porc')
    f=OUT+'/info.json'; old=json.load(open(f)) if os.path.exists(f) else {}; old.update(INFO); json.dump(old,open(f,'w'),indent=1); print(json.dumps(INFO))
