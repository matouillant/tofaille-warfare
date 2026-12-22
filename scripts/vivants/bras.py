"""First-person right arm. The hand is fitted to every object it carries: each finger
closes joint by joint until its skin meets the surface. One morph target per object."""
from human import *
import bmesh, numpy as np
from mathutils.bvhtree import BVHTree
ICI=os.path.dirname(os.path.abspath(__file__)); JEU=ICI+'/../..'
# The game's axes (x right, y up, z forward) and Blender's.
b_=lambda g:Vector((-g[0],-g[2],g[1]))
PORTIONS=[.33,.42,.37,.40,.36,.42,.34,.8]                   # same list as in src/main.ts
def objets():
    """What is carried, in the space of the hand, as the game places it."""
    out=[]
    def importer(p): a=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=p); return [o for o in bpy.data.objects if o not in a and o.type=='MESH']
    viv=importer('glb/vivres.glb'); pat=importer(JEU+'/public/assets/sweet_potato/sweet_potato_1k.gltf'); bpy.context.view_layer.update()
    for w in range(8):
        L=pat if w==0 else [o for o in viv if o.name.startswith(f'vivre{w}')]; V_=[];F=[];n0=0; mats=[]
        for o in L:
            G=np.array([o.matrix_world@v.co for v in o.data.vertices]); G=np.stack([-G[:,0],G[:,2],-G[:,1]],1)
            if w==0:
                e=np.abs(np.ptp(G,0)/2).max(); G=G*(.158/e); cx,sx=math.cos(.34),math.sin(.34); cy,sy=math.cos(.16),math.sin(.16); cz,sz=math.cos(-.68),math.sin(-.68)
                Rz=np.array([[cz,sz,0],[-sz,cz,0],[0,0,1]]); Rx=np.array([[1,0,0],[0,cx,sx],[0,-sx,cx]]); Ry=np.array([[cy,0,-sy],[0,1,0],[sy,0,cy]]); G=G@Rz@Rx@Ry+[0,.004,.04]
            if w==2: c,s=math.cos(.75),math.sin(.75); G=G@np.array([[c,s,0],[-s,c,0],[0,0,1]])
            G=G*PORTIONS[w]; q=bpy.data.objects.new(f'objet{w}',o.data.copy()); bpy.context.collection.objects.link(q)
            for v,g in zip(q.data.vertices,G): v.co=b_(g)
            q.data.update(); V_+=[tuple(b_(g)) for g in G]; F+=[tuple(i+n0 for i in p.vertices) for p in o.data.polygons]; n0=len(V_); mats.append(q)
        out.append((np.array(V_),F,mats))
    for o in viv+pat: bpy.data.objects.remove(o)
    return out
# Per object. n: where the palm looks, k: from the wrist to the knuckles, c: contact point
# of the palm relative to the object's centre, d: how deep it settles into the palm.
PALME=dict(n=(-.60,.76,-.24),k=(-.30,.16,.94))
PRISES={
 0:dict(PALME),
 1:dict(PALME,n=(-.30,.95,-.05),avance=.95),
 2:dict(axe=1,n=(-1,0,0),recul=.055,fermer=1),
 3:dict(PALME,n=(-.42,.88,-.20),avance=.9),
 4:dict(PALME),
 5:dict(PALME,n=(-.50,.84,-.20)),
 6:dict(PALME,coeur=.036),
 7:dict(n=(-.80,.58,.12),k=(-.42,-.60,.68),fut=((-.003,-.062),(-.039,-.18)),fermer=1,avance=.92,ecart=.3),
}
def maillage():
    arm,ms=load_avatar(find('Male_Adult_05.fbx')); o=ms[0]; rig=Rig(arm); keep={B+'R Forearm',B+'R Hand'}|{n for n in rig.names if n.startswith(B+'R Finger')}
    gi={g.index:g.name for g in o.vertex_groups}; bm=bmesh.new(); bm.from_mesh(o.data); dl=bm.verts.layers.deform.active
    ok={v for v in bm.verts if sum(w for g,w in v[dl].items() if gi.get(g) in keep)>.55}
    bmesh.ops.delete(bm,geom=[v for v in bm.verts if v not in ok],context='VERTS')
    # continue the sleeve past the elbow so its end never enters the frame
    M0=rig.rest; ax=(M0[B+'R Forearm'].translation-M0[B+'R Hand'].translation).normalized(); fg=o.vertex_groups[B+'R Forearm'].index
    for L_ in(.10,.24):
        be=[e for e in bm.edges if e.is_boundary and all((v.co-M0[B+'R Forearm'].translation).dot(ax)>-.12+L_*.5 for v in e.verts)]
        r=bmesh.ops.extrude_edge_only(bm,edges=be)['geom']; nv=[g for g in r if isinstance(g,bmesh.types.BMVert)]; c=M0[B+'R Forearm'].translation
        for v in nv:
            d=v.co-c; along=d.dot(ax); rad=d-ax*along; v.co=c+rad*1.08+ax*(L_); v[dl].clear(); v[dl][fg]=1
    bm.to_mesh(o.data); bm.free()
    select([o],o); m=o.modifiers.new('S','SUBSURF'); m.levels=1; bpy.ops.object.modifier_move_to_index(modifier='S',index=0); bpy.ops.object.modifier_apply(modifier='S'); bpy.ops.object.shade_smooth()
    return o,rig,gi
class Main:
    def __init__(s,o,rig,gi):
        s.rig=rig; s.os=[B+'R Forearm',B+'R Hand']+[n for n in rig.names if n.startswith(B+'R Finger')]; ix={n:i for i,n in enumerate(s.os)}; N=len(o.data.vertices)
        s.X=np.array([tuple(v.co)+(1,) for v in o.data.vertices]); s.W=np.zeros((N,len(s.os)))
        for v in o.data.vertices:
            for g in v.groups:
                n=gi.get(g.group)
                if n in ix: s.W[v.index,ix[n]]=g.weight
        s.W/=s.W.sum(1,keepdims=True); s.inv={n:np.array(rig.rest[n].inverted()) for n in s.os}; s.ix=ix
        R=rig.rest; k=lambda f:R[B+'R '+f].translation
        # Frame of the open hand, in the rest pose: k to the knuckles, a from the little finger to the index, n out of the palm.
        s.k=((k('Finger2')+k('Finger3'))/2-k('Hand')).normalized(); a=k('Finger1')-k('Finger4'); s.a=(a-s.k*a.dot(s.k)).normalized(); s.n=s.k.cross(s.a).normalized()
        if s.n.dot(k('Finger02')-k('Hand'))<0: s.n=-s.n
        s.par={n:rig.par[n] for n in s.os}; s.bout={f:np.flatnonzero(s.W[:,[ix[n] for n in s.os if n.startswith(f'{B}R Finger{f}')]].sum(1)>.6) for f in '01234'}
        s.phal={n:np.flatnonzero(s.W[:,ix[n]]>.5) for n in s.os}
    def pose(s,H,ang,coude):
        """World matrix of every bone. H: matrix of the hand relative to its rest. ang: turns per finger joint, about axes of the hand."""
        T={B+'R Hand':H@s.rig.rest[B+'R Hand']}; D={B+'R Hand':H}
        for n in s.os[2:]:
            p=s.par[n]; Dp=D.get(p,H); c=s.rig.rest[n].translation; Q=Matrix.Identity(4)
            for ax,deg in ang.get(n,[]): Q=Q@Matrix.Rotation(math.radians(deg),4,ax)
            D[n]=Dp@Matrix.Translation(c)@Q@Matrix.Translation(-c); T[n]=D[n]@s.rig.rest[n]
        # Forearm: from the wrist towards the elbow, half the twist of the hand.
        r=s.rig.rest; w0,e0=r[B+'R Hand'].translation,r[B+'R Forearm'].translation; W=H@w0; d0=(w0-e0).normalized(); d1=(W-Vector(coude)).normalized()
        q=H.to_quaternion(); dq=(q@d0).rotation_difference(d1); F=(dq@q).to_matrix().to_4x4(); F=Matrix.Translation(W)@F@Matrix.Translation(-w0); T[B+'R Forearm']=F@r[B+'R Forearm']
        return T
    def peau(s,T,sel=None):
        X=s.X if sel is None else s.X[sel]; W=s.W if sel is None else s.W[sel]; out=np.zeros((len(X),3))
        for n,i in s.ix.items():
            w=W[:,i]
            if w.max()<=0: continue
            out+=w[:,None]*(X@(np.array(T[n])@s.inv[n]).T)[:,:3]
        return out
def distance(bvh,P):
    """Signed distance: negative inside. `bvh`: a surface, or (end, end, radius) for a rounded bar."""
    if isinstance(bvh,tuple): a,b,r=bvh; a,b=np.array(a),np.array(b); u=np.clip((P-a)@(b-a)/((b-a)@(b-a)),0,1); return np.linalg.norm(P-a-u[:,None]*(b-a),axis=1)-r
    out=[]
    for p in P:
        v=Vector(p); c,n,_,d=bvh.find_nearest(v); out.append(d if (v-c).dot(n)>=0 else -d)
    return np.array(out)
def ajuster(m,w,objet,coude=(-.15,.30,-.26)):
    r=PRISES[w]; n=b_(r['n']).normalized(); V_,F,_=objet;
    if r.get('axe'):
        # A fist round the long axis, index towards the far end.
        X=V_-V_.mean(0); t=Vector(np.linalg.svd(X[::7],full_matrices=False)[2][0]); t=t if t.dot(b_((-.3,.8,.4)))>0 else -t; k=-Vector(coude); k=(k-t*k.dot(t)).normalized(); n=k.cross(t)*(1 if m.k.cross(m.a).dot(m.n)>0 else -1)      # the wrist stays in line with the forearm
    else: k=b_(r['k'])
    k=(k-n*k.dot(n)).normalized(); a1=m.a if m.n.dot(m.k.cross(m.a))>0 else -m.a
    s_=1 if m.k.cross(m.a).dot(m.n)>0 else -1; a=n.cross(k)*s_                                            # keeps the hand a right hand
    A=Matrix((m.k,m.a,m.n)).transposed(); Z=Matrix((k,a,n)).transposed(); Q=(Z@A.transposed()).to_4x4()
    def enveloppe(P):
        q=bmesh.new(); [q.verts.new(v) for v in P]; r_=bmesh.ops.convex_hull(q,input=q.verts); c=Vector(P.mean(0)); q.normal_update()
        for f in list(q.faces):
            if f.calc_area()<1e-10: q.faces.remove(f)
            elif f.normal.dot(f.calc_center_median()-c)<0: f.normal_flip()
        t=BVHTree.FromBMesh(q); q.free(); return t
    if 'coeur' in r: bvh=enveloppe(V_[np.abs(V_[:,0]-V_[:,0].mean())<r['coeur']])                          # the sweet itself, not its crumpled paper
    elif 'fut' in r: e=[b_((0,y,z)) for y,z in r['fut']]; bvh=(*e,.0225); V_=np.array(e)                     # the wrist of the stock, as a slanting bar
    else: bvh=BVHTree.FromPolygons([tuple(v) for v in V_],F)
    centre=Vector((V_.max(0)+V_.min(0))/2)
    if 'centre' in r: centre=b_(r['centre'])
    if r.get('axe'): centre=centre-t*r['recul']
    rest=m.rig.rest; R=lambda f:rest[B+'R '+f].translation
    creux=R('Hand').lerp((R('Finger2')+R('Finger3'))/2,r.get('avance',.80))                                # hollow of the palm
    paume=[i for i in m.phal[B+'R Hand']]
    ax=m.a if m.n.dot(m.a.cross(m.k))>0 else -m.a                                                         # turning k towards n
    def H(prof): return Matrix.Translation(centre-n*prof-(Q@creux))@Q
    # Bring the palm up until it touches.
    lo,hi=0,.30
    for _ in range(14):
        mid=(lo+hi)/2; d=distance(bvh,m.peau(m.pose(H(mid),{},coude),paume)).min(); lo,hi=(lo,mid) if d>-.0015 else (mid,hi)
    h=H(hi); ang={}; os_=lambda f,j:f'{B}R Finger{f}{j}'
    ec={'1':5,'2':1,'3':-4,'4':-9}
    borne=[(78 if not r.get('fermer') else 88),98,62]
    for f in '1234':
        lat=(m.n,ec[f]*r.get('ecart',1)*(1 if m.n.dot(m.k.cross(m.a))>0 else -1)); cur=[0,0,0]
        def essai(c): return {**ang,**{os_(f,j):([lat] if j=='' else [])+[(ax,c[i])] for i,j in enumerate(('','1','2'))}}
        def touche(c,js): T=m.pose(h,essai(c),coude); return min(distance(bvh,m.peau(T,m.phal[os_(f,j)])).min() for j in js)
        # All three joints fold together until something touches, then the free ones go on.
        libre=[1,1,1]; vit=[1.0,1.15,.72]; depart=[touche(cur,('','1','2')[i:])-.0008 for i in range(3)]
        for _ in range(130):
            if not any(libre): break
            for i in range(3):
                if not libre[i]: continue
                c=list(cur); c[i]+=1.2*vit[i]
                if c[i]>borne[i] or touche(c,('','1','2')[i:])<min(-.0012,depart[i]): libre[i]=0
                else: cur=c
        ang=essai(cur)
    # Thumb: the pose whose pad lies on the surface, across from the fingers.
    pouce=m.bout['0']; best=None; bas=m.phal[os_('0','2')]; T0=m.pose(h,ang,coude); loin=(R('Finger02')-R('Finger0')).normalized()
    for opp in range(-10,75,12):
        for plie in range(-20,45,9):
            for p1 in(0,14,30,46):
                g={**ang,os_('0',''):[(m.k,opp*SENS),(m.n,plie*SENS)],os_('0','1'):[(m.n,p1*SENS)],os_('0','2'):[(m.n,p1*.8*SENS)]}
                D=distance(bvh,m.peau(m.pose(h,g,coude),pouce)); pen=max(0,-D.min()-.001); T=m.pose(h,g,coude); pad=distance(bvh,m.peau(T,bas)).min()
                note=pen*60+abs(pad)*14+.0009*abs(opp-26)+.0006*abs(plie)+.0008*p1
                if best is None or note<best[0]: best=(note,g)
    return h,best[1],coude
SENS=1
def ouvrir(m,h,coude):
    ang={}; ax=m.a if m.n.dot(m.a.cross(m.k))>0 else -m.a
    for f,e in zip('1234',(9,2,-6,-14)): ang[f'{B}R Finger{f}']=[(m.n,e*(1 if m.n.dot(m.k.cross(m.a))>0 else -1)),(ax,6)]; ang[f'{B}R Finger{f}1']=[(ax,9)]; ang[f'{B}R Finger{f}2']=[(ax,6)]
    return h,ang,coude
def build(liste=range(8)):
    reset(); objs=objets(); o,rig,gi=maillage(); m=Main(o,rig,gi); poses={w:ajuster(m,w,objs[w]) for w in liste}; return o,m,objs,poses
def camera(res):
    """The player's eye, with the hand where the game holds it."""
    from mathutils import Euler
    rx,ry,rz=.09,-.31,-.14; cx,sx,cy,sy,cz,sz=math.cos(rx),math.sin(rx),math.cos(ry),math.sin(ry),math.cos(rz),math.sin(rz)
    Rz=np.array([[cz,sz,0],[-sz,cz,0],[0,0,1]]); Rx=np.array([[1,0,0],[0,cx,sx],[0,-sx,cx]]); Ry=np.array([[cy,0,-sy],[0,1,0],[sy,0,cy]]); M=Rz@Rx@Ry; t=np.array([.225,-.186,.47])
    G=lambda v:b_((np.array(v)-t)@M.T); e=G((0,0,0)); f=G((0,0,1))-e; u=G((0,1,0))-e; r=f.cross(u); c=bpy.context.scene.camera; c.location=e; c.rotation_mode='QUATERNION'; c.rotation_quaternion=Matrix((r,u,-f)).transposed().to_quaternion(); c.data.sensor_fit='VERTICAL'; c.data.angle=1.04
def apercu(o,m,objs,poses,sortie='main.jpg'):
    o.modifiers.clear(); o.parent=None; o.matrix_world=Matrix(); fs=[]
    for w,(h,g,c) in poses.items():
        for v,p in zip(o.data.vertices,m.peau(m.pose(h,g,c))): v.co=p
        o.data.update()
        for i,(_,_,L) in enumerate(objs):
            for q in L: q.hide_render=i!=w
        for vue in(0,1):
            light(samples=14,res=(520,360)); bpy.data.objects['Ground'].hide_render=True; bpy.data.objects['S'].rotation_euler=(.9,.5,2.4)
            if vue==0: camera(0); cam=bpy.context.scene.camera; cam.rotation_quaternion=(cam.rotation_quaternion.to_matrix()@Vector((0,0,-1))).rotation_difference((Vector((-.02,0,-.03))-cam.location))@cam.rotation_quaternion; cam.data.shift_x=cam.data.shift_y=0; cam.data.angle=.55
            else: cam=bpy.context.scene.camera; cam.data.shift_x=cam.data.shift_y=0; cam.rotation_mode='XYZ'; cam.data.sensor_fit='AUTO'; light(target=(0,0,0),dist=.62,az=140,el=35,samples=14,res=(520,360))
            f=f'/tmp/m{w}{vue}.jpg'; shot(f); fs.append(f)
    sheet(fs,sortie,4)
def textures_bras(o):
    import textures
    from PIL import Image
    t=RB+'/Avatars/Adults/Male_Adult_05/Textures/m009_body_'
    textures.rgb(t+'color.tga').save('tex/bras_color.png'); textures.rgb(t+'normal.tga').save('tex/bras_normal.png'); textures.rough(textures.rgb(t+'specular.tga'),512,.45,.9).save('tex/bras_orm.png')
    # keep only the arm's corner of the clothing atlas
    uv=o.data.uv_layers[0].data; us=[l.uv.x for l in uv]; vs=[l.uv.y for l in uv]; u0,u1,v0,v1=min(us)-.004,max(us)+.004,min(vs)-.004,max(vs)+.004
    for l in uv: l.uv=((l.uv.x-u0)/(u1-u0),(l.uv.y-v0)/(v1-v0))
    for n in('color','normal','orm'):
        i=Image.open(f'tex/bras_{n}.png'); w,h=i.size; i=i.crop((int(u0*w),int((1-v1)*h),int(u1*w),int((1-v0)*h))); q=1024 if n!='orm' else 512; i.resize((q,q),Image.LANCZOS).save(f'tex/bras_{n}2.png')
    pbr(o.data.materials[0],'tex/bras_color2.png','tex/bras_normal2.png','tex/bras_orm2.png'); o.data.materials[0].name='bras'
    select([o],o)
    while len(o.data.materials)>1: o.data.materials.pop(index=1)
if __name__=='__main__':
    essais=[int(a) for a in sys.argv[1:] if a.isdigit()]
    o,m,objs,poses=build(essais or range(8)); textures_bras(o)
    for w,(V_,_,_) in enumerate(objs): print('objet',w,'cm',np.round(np.ptp(V_,0)*100,1),'centre',np.round((V_.max(0)+V_.min(0))/2,3))
    if '--voir' in sys.argv: apercu(o,m,objs,poses); sys.exit()
    formes={'prise0':poses[0],'ouvert':ouvrir(m,poses[0][0],poses[0][2]),'ouvert2':ouvrir(m,poses[2][0],poses[2][2]),**{f'prise{w}':poses[w] for w in range(1,8)}}
    pts={k:m.peau(m.pose(*p)) for k,p in formes.items()}
    o.modifiers.clear(); o.vertex_groups.clear(); o.parent=None; o.matrix_world=Matrix(); [bpy.data.objects.remove(q) for q in list(bpy.data.objects) if q!=o]
    for v,p in zip(o.data.vertices,pts['prise0']): v.co=p
    try: select([o],o); bpy.ops.mesh.customdata_custom_splitnormals_clear()
    except Exception: pass
    o.shape_key_add(name='Basis')
    for k,P in pts.items():
        if k=='prise0': continue
        s=o.shape_key_add(name=k)
        for i,p in enumerate(P): s.data[i].co=p
    o.name='Bras'; print('polys',len(o.data.polygons)); select([o],o)
    bpy.ops.export_scene.gltf(filepath='glb/bras.glb',export_format='GLB',use_selection=True,export_morph=True,export_morph_normal=True,export_animations=False,export_yup=True)
