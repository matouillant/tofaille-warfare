from quad import *
import numpy as np, bmesh
from PIL import Image, ImageFilter
def uvraster(o,size):
    """World position and coverage of every texel."""
    me=o.data; me.calc_loop_triangles(); uv=np.array([l.uv for l in me.uv_layers[0].data]); co=np.array([v.co for v in me.vertices]); nr=np.array([v.normal for v in me.vertices])
    P=np.zeros((size,size,3),'f4'); N=P.copy(); W=np.zeros((size,size),bool)
    for t in me.loop_triangles:
        q=uv[list(t.loops)]*size; q[:,1]=size-q[:,1]; x0,y0=np.floor(q.min(0)-1).astype(int); x1,y1=np.ceil(q.max(0)+1).astype(int)
        x0,y0=max(0,x0),max(0,y0); x1,y1=min(size,x1),min(size,y1)
        if x1<=x0 or y1<=y0: continue
        X,Y=np.meshgrid(np.arange(x0,x1)+.5,np.arange(y0,y1)+.5); d=(q[1,1]-q[2,1])*(q[0,0]-q[2,0])+(q[2,0]-q[1,0])*(q[0,1]-q[2,1])
        if abs(d)<1e-9: continue
        a=((q[1,1]-q[2,1])*(X-q[2,0])+(q[2,0]-q[1,0])*(Y-q[2,1]))/d; b=((q[2,1]-q[0,1])*(X-q[2,0])+(q[0,0]-q[2,0])*(Y-q[2,1]))/d; c=1-a-b
        e=-.08; m=(a>=e)&(b>=e)&(c>=e); v=list(t.vertices); pos=a[...,None]*co[v[0]]+b[...,None]*co[v[1]]+c[...,None]*co[v[2]]; nn=a[...,None]*nr[v[0]]+b[...,None]*nr[v[1]]+c[...,None]*nr[v[2]]
        P[y0:y1,x0:x1][m]=pos[m]; N[y0:y1,x0:x1][m]=nn[m]; W[y0:y1,x0:x1]|=m
    return P,N,W
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def paint(o,src,out,size=2048):
    P,N,W=uvraster(o,size); im=np.asarray(Image.open(src).convert('RGB').resize((size,size),Image.LANCZOS)).astype('f4')/255
    lum=(im**2.2)@np.array([.3,.59,.11],'f4'); low=np.asarray(Image.fromarray((lum**(1/2.2)*255).astype('u1')).filter(ImageFilter.GaussianBlur(size/42))).astype('f4')/255; low=low**2.2
    detail=np.clip((lum+.012)/(low+.012),.3,2.4)[...,None]
    x,y,z=np.abs(P[...,0]),P[...,1],P[...,2]; nz=N[...,2]
    c=lambda *v:np.array(v,'f4')
    e=P[int(size*433/1024),int(size*91/1024)]; EYE=(0,float(e[1]),float(e[2])); print('eye',e)
    brown,dark,tawny,cream=c(.105,.058,.03),c(.022,.0145,.011),c(.2,.115,.055),c(.52,.4,.27)
    mix_=lambda a,b,k:a*(1-k[...,None])+b*k[...,None]
    col=np.broadcast_to(brown,P.shape).copy()
    col=mix_(col,tawny,ss(.58,.5,z)*ss(.32,.38,z)*.75)              # flank to belly
    col=mix_(col,dark,ss(.042,.012,x)*ss(.55,.64,z)*ss(-.62,-.5,y)*.9) # dorsal stripe
    col=mix_(col,cream*.8,ss(-.75,-.95,nz)*ss(.3,.36,z)*ss(-.2,-.1,y)*ss(.36,.28,y)*.6)
    legs=ss(.40,.30,z)*(1-ss(-.60,-.66,y)); col=mix_(col,dark,legs*.93)
    rump=ss(.43,.485,y)*ss(.40,.46,z)*ss(.09,.05,x); col=mix_(col,cream*.85,rump*.85)
    chest=ss(-.27,-.33,y)*ss(.62,.5,z)*ss(-.62,-.5,y); col=mix_(col,dark,chest*.55)
    # head: pale mask, dark cheek band from the ear through the eye to the muzzle
    head=ss(-.585,-.63,y); throat=ss(-.5,-.57,y)*ss(.665,.625,z)*(1-head)
    ey,ez=EYE[1],EYE[2]; mz,my=.632,-.80
    f=np.clip((ey-y)/(ey-my),-1.2,1.1); line=ez+(mz-ez)*f; band=np.exp(-((z-line)/.0135)**2)*ss(.012,.026,x)*ss(-.60,-.64,y)*ss(-.815,-.785,y)
    face=mix_(np.broadcast_to(cream,P.shape),tawny*1.3,ss(.735,.775,z)*.75)
    col=mix_(col,face,head*(1-ss(.78,.83,z)*.8)); col=mix_(col,cream*.9,throat*.8); col=mix_(col,dark,np.clip(band*1.25,0,1)*head)
    nose=ss(-.800,-.814,y); col=mix_(col,dark*.9,nose*.8)
    ear=(x>.078)&(z>.70)&(y>-.72); col=np.where(ear[...,None],mix_(np.broadcast_to(tawny,P.shape),dark,ss(.12,.155,x)*.7),col)
    res=col*detail**.95
    eye=np.exp(-(((y-EYE[1])/.0135)**2+((z-EYE[2])/.0105)**2))*(x>.03); k=ss(.3,.62,eye)*(~ear)
    res=mix_(res,np.clip((im**2.2)*np.array([2.3,1.5,.85],'f4'),0,.5),k)
    r=np.sqrt(((y-EYE[1])/.0085)**2+((z-EYE[2])/.0068)**2); on=(x>.03)&(~ear)
    res=mix_(res,c(.17,.075,.02),ss(1.05,.85,r)*on); res=mix_(res,c(.004,.003,.003),ss(.62,.45,r)*on)
    g=np.exp(-(((y-EYE[1]-.0022)/.0016)**2+((z-EYE[2]-.0026)/.0014)**2)); res=mix_(res,c(.9,.92,.95),np.clip(g*1.2,0,1)*on)
    hoof=(z<.045); res=np.where(hoof[...,None],np.array([.02,.017,.015],'f4')*detail,res)
    res=np.where(W[...,None],res,brown); img=Image.fromarray((np.clip(res,0,1)**(1/2.2)*255).astype('u1')); img.save(out); return P,W
EYE=(0,-.715,.705)
def normalmap(bump,out,size,strength):
    h=np.asarray(Image.open(bump).convert('L').resize((size,size),Image.LANCZOS)).astype('f4')/255
    gx=(np.roll(h,-1,1)-np.roll(h,1,1))*strength; gy=(np.roll(h,-1,0)-np.roll(h,1,0))*strength
    n=np.dstack([-gx,gy,np.ones_like(h)]); n/=np.linalg.norm(n,axis=2,keepdims=True); Image.fromarray(((n*.5+.5)*255).astype('u1')).save(out)
def islands(o):
    """Connected mesh components -> vertex index sets."""
    me=o.data; p=list(range(len(me.vertices)))
    def f(a):
        while p[a]!=a: p[a]=p[p[a]]; a=p[a]
        return a
    for e in me.edges: p[f(e.vertices[0])]=f(e.vertices[1])
    d={}
    for i in range(len(p)): d.setdefault(f(i),[]).append(i)
    return list(d.values())
def reshape(o,arm):
    bm=bmesh.new(); bm.from_mesh(o.data); uv=bm.loops.layers.uv.active
    def box(f,x0,x1,y0,y1): 
        c=sum((l[uv].uv for l in f.loops),Vector((0,0)))/len(f.loops); return x0<c.x<x1 and (y0<1-c.y<y1 or y0<c.y<y1)
    cut=[f for f in bm.faces if box(f,0,.2,.165,.29) and f.calc_center_median().z>.77 and f.calc_center_median().y>-.76 or box(f,.205,.345,.12,.232) or (box(f,.82,1,.36,.47) and f.calc_center_median().z<.45)]
    print('cut',len(cut)); bmesh.ops.delete(bm,geom=cut,context='FACES')
    loose=[v for v in bm.verts if not v.link_faces]; bmesh.ops.delete(bm,geom=loose,context='VERTS')
    r=bmesh.ops.holes_fill(bm,edges=[e for e in bm.edges if e.is_boundary],sides=40); fill=r['faces']; print('filled',len(fill))
    for f in fill:
        q=next((k[uv].uv.copy() for l in f.loops for k in l.vert.link_loops if k.face not in fill),Vector((.5,.5)))
        for l in f.loops: l[uv].uv=q
        f.smooth=True
    bmesh.ops.triangulate(bm,faces=fill)
    udder={v for f in bm.faces if box(f,.815,1,.33,.66) for v in f.verts}; print('udder',len(udder))
    for v in udder:
        c=v.co
        if c.y<.45 and c.z<.47: c.z=.425+.05*max(0,c.y-.2)+(c.z-.42)*.06
    for v in bm.verts:
        c=v.co
        # tucked flank, narrower barrel
        t=max(0,1-((c.y-.10)/.30)**2)*max(0,min(1,(.56-c.z)/.16))
        if c.z>.33: c.z+=.035*t*(1 if abs(c.x)<.17 else 0)
        if -.45<c.y<.42 and c.z>.36: c.x*=1-.10*max(0,1-abs(c.y-.05)/.45)
        if c.y>.44 and c.z>.52: c.y=.44+(c.y-.44)*.8  # shorter tail
        if -.60<c.y<-.30 and c.z>.45: c.x*=1.12; c.z+=(c.z-.64)*.10  # fuller neck
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(o.data); bm.free()
    try:
        select([o],o); bpy.ops.mesh.customdata_custom_splitnormals_clear()
    except Exception as e: print(e)
def smoothmesh(o):
    select([o],o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.tris_convert_to_quads(face_threshold=math.radians(50),shape_threshold=math.radians(50),uvs=True); bpy.ops.object.mode_set(mode='OBJECT')
    m=o.modifiers.new('S','SUBSURF'); m.levels=1; m.uv_smooth='PRESERVE_BOUNDARIES'; bpy.ops.object.modifier_move_to_index(modifier='S',index=0); bpy.ops.object.modifier_apply(modifier='S')
    bpy.ops.object.shade_smooth()
def horns(arm,bone):
    """Slender upright horns ending in the chamois' backward hook."""
    V_=[];F=[];U=[]
    for s in(-1,1):
        K=[Vector(k) for k in[(s*.024,-.672,.765),(s*.027,-.676,.80),(s*.033,-.682,.86),(s*.040,-.684,.915),(s*.045,-.672,.952),(s*.048,-.646,.962),(s*.050,-.624,.945),(s*.051,-.612,.915)]]
        pts=[]
        for i in range(len(K)-1):
            a,b,c,d=K[max(0,i-1)],K[i],K[i+1],K[min(len(K)-1,i+2)]
            for j in range(6):
                t=j/6; pts.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
        pts.append(K[-1]); n=len(pts); base=len(V_); R=14
        for i,p in enumerate(pts):
            t=i/(n-1); T=(pts[min(n-1,i+1)]-pts[max(0,i-1)]).normalized(); X=Vector((1,0,0)); X=(X-T*X.dot(T)).normalized(); Y=T.cross(X)
            r=.0125*(1-t)**.62+.0008; r*=1+(.055*math.sin(i*2.6) if t<.55 else 0)
            for k in range(R): a=TAU*k/R; V_.append(p+X*math.cos(a)*r+Y*math.sin(a)*r*1.12)
        for i in range(n-1):
            for k in range(R): a=base+i*R+k;b=base+i*R+(k+1)%R; F.append((a,b,b+R,a+R) )
    me=bpy.data.meshes.new('Cornes'); me.from_pydata(V_,[],F); o=bpy.data.objects.new('Cornes',me); bpy.context.collection.objects.link(o)
    uvl=me.uv_layers.new()
    for l in me.loops: uvl.data[l.index].uv=((l.vertex_index%14)/14*.1,(l.vertex_index//14)*.03)
    for p in me.polygons:p.use_smooth=True
    m=bpy.data.materials.new('chamois corne'); m.use_nodes=True; b=m.node_tree.nodes.get('Principled BSDF'); b.inputs['Base Color'].default_value=(.018,.014,.011,1); b.inputs['Roughness'].default_value=.42; me.materials.append(m)
    g=o.vertex_groups.new(name=bone); g.add(range(len(V_)),1,'REPLACE'); mod=o.modifiers.new('A','ARMATURE'); mod.object=arm; o.parent=arm
    select([o],o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT'); return o
def clips(rig):
    """Chamois gaits; distances in model units (the game scales by 1.25)."""
    up=lambda n,h:rig.neutral(n,h)
    stand=up(34,26); walkb=up(26,20); run=up(18,12); gal=up(8,4)
    A={}
    n=120; idle=[]
    for i in range(n):
        t=i/n; P=copy(stand); b=S(TAU*3*t); P[1].z+=.0025*b
        for x in rig.names:
            if x.startswith(rig.sp+'Neck'): rig.turn(P,x,(1,0,0),1.2*b+2.5*S(TAU*t)); rig.turn(P,x,(0,0,1),7*S(TAU*t+.6)**3)
        rig.t(P,'Head',2*S(TAU*2*t),6*S(TAU*t+.6)**3); fl=max(0,S(TAU*(t*3)+1))**14; rig.t(P,'Ear L',0,28*fl); rig.t(P,'Ear R',0,-20*max(0,S(TAU*2*t+3))**14); rig.t(P,'Tail',0,22*S(TAU*8*t)*max(0,S(TAU*t+2))**4)
        feet(rig,P); idle.append(P)
    A['attente']=idle
    A['marche']=gait(rig,walkb,30,WALK,.63,.46,.075,.95,.55,bob=.007,nod=5,roll=2.2)
    A['trot']=gait(rig,run,16,TROT,.42,.52,.12,1.2,.75,bob=.017,nod=2,roll=1.2,crouch=.01)
    A['charge']=gait(rig,gal,13,GALLOP,.27,.60,.15,1.35,.85,bob=.045,pitch=6,spine=16,nod=4,roll=1,crouch=.02)
    # butt: gather, drive forward from the haunches, recoil
    K=[(0,0,0,0,0,0),(.28,-.06,.07,-6,52,58),(.46,.20,.02,6,44,64),(.56,.24,.0,-4,14,30),(.74,.06,.03,0,14,12),(1,0,0,0,0,0)]; out=[]
    for t,(dy,cr,pt,nk,hd) in spline(K,28):
        P=copy(stand); P[1].y-=dy; P[1].z-=cr; rig.t(P,'Pelvis',pt)
        for x in rig.names:
            if x.startswith(rig.sp+'Neck'): rig.turn(P,x,(1,0,0),nk/3)
        rig.t(P,'Head',hd*.55); st=max(0,dy)*.9
        feet(rig,P,dict(FL=(-st,.04*S(math.pi*min(1,t*1.6)) if t<.62 else 0,0,0),FR=(-st*.7,0,0,0),HL=(0,0,-.3*st,.5*st),HR=(-st*.2,0,-.3*st,.4*st))); out.append(P)
    A['attaque']=out
    A['chute']=topple(rig,stand,36,.40)
    return A
def build():
    reset(); arm,ms=load_avatar(find('Goat_Brown_01.fbx')); o=ms[0]; reshape(o,arm); smoothmesh(o)
    me=o.data; paint(o,find('goat_brown_color.tga'),'tex/chamois_color.png'); normalmap(find('goat_brown_bump.tga'),'tex/chamois_normal.png',1024,1.6)
    pbr(me.materials[0],'tex/chamois_color.png','tex/chamois_normal.png',rough=.86); me.materials[0].name='chamois pelage'
    rig=Quad(arm,'goat'); h=horns(arm,'goat Head'); return arm,[o,h],rig,len(me.polygons)
