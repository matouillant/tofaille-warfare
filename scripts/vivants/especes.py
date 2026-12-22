"""Lynx, red stag, wild boar and capercaillie, sculpted and repainted from Rocketbox animals."""
from quad import *
from chamois import uvraster,ss,normalmap,smoothmesh
from mathutils import noise
import numpy as np, bmesh, random
from PIL import Image,ImageFilter
c=lambda *v:np.array(v,'f4')
def mx(a,b,k): return a*(1-np.clip(k,0,1)[...,None])+b*np.clip(k,0,1)[...,None]
def nfield(P,f,seed=0):
    """Smooth 3D noise from a few rotated sine octaves, fast enough for a whole atlas."""
    r=np.random.RandomState(seed); s=0
    for o in range(5):
        k=r.randn(3)*f*(1.25**o); q=r.randn(3)*f*(1.25**o); s=s+np.sin(P@k+r.rand()*6+1.7*np.sin(P@q+r.rand()*6))
    return s/2.2
def spots(P,cell,seed,r0,r1):
    """Worley blotches in body space."""
    r=np.random.RandomState(seed); G=np.floor(P/cell); best=np.full(P.shape[:2],9.,'f4')
    for dx in(-1,0,1):
        for dy in(-1,0,1):
            for dz in(-1,0,1):
                Q=G+c(dx,dy,dz); h=np.sin(Q@np.array([[127.1,269.5,113.5],[311.7,183.3,271.9],[74.7,246.1,124.6]]).T+seed)*43758.5453; h=h-np.floor(h); d=np.linalg.norm(((Q+h)*cell-P)*c(1,.72,1),axis=2)/cell; best=np.minimum(best,d+.22*(h[...,0]-.5))
    return ss(r1,r0,best)
def base(o,src,size=2048,sharp=.95,lo=.3,hi=2.4,blur=42):
    P,N,W=uvraster(o,size); im=np.asarray(Image.open(src).convert('RGB').resize((size,size),Image.LANCZOS)).astype('f4')/255; lin=im**2.2
    lum=lin@c(.3,.59,.11); low=np.asarray(Image.fromarray((lum**(1/2.2)*255).astype('u1')).filter(ImageFilter.GaussianBlur(size/blur))).astype('f4')/255; low=low**2.2
    D=np.clip((lum+.010)/(low+.010),lo,hi)[...,None]**sharp; return P,N,W,lin,D
def save(res,W,fill,out): Image.fromarray((np.clip(np.where(W[...,None],res,fill),0,1)**(1/2.2)*255).astype('u1')).save(out)
def eyes(res,P,at,rad,iris,ear=None):
    y,z=P[...,1],P[...,2]; r=np.sqrt(((y-at[1])/rad)**2+((z-at[2])/(rad*.82))**2); on=(np.abs(P[...,0])>abs(at[0])*.45); 
    res=mx(res,c(.012,.009,.007),ss(1.45,1.15,r)*on); res=mx(res,c(*iris),ss(1.02,.86,r)*on); res=mx(res,c(.003,.003,.003),ss(.5,.36,r)*on)
    return mx(res,c(.9,.92,.95),np.clip(np.exp(-(((y-at[1]-rad*.28)/(rad*.2))**2+((z-at[2]-rad*.32)/(rad*.18))**2))*1.2,0,1)*on)
def yeux3(res,lin,P,at,rad,iris):
    d=P*c(1,1,1); d=np.sqrt((((np.abs(P[...,0])-abs(at[0])))/rad)**2+((P[...,1]-at[1])/rad)**2+((P[...,2]-at[2])/(rad*.8))**2)
    res=mx(res,c(.012,.009,.007),ss(1.75,1.35,d)); res=mx(res,c(*iris),ss(1.12,.95,d)); res=mx(res,c(.003,.003,.003),ss(.62,.46,d))
    g=np.sqrt((np.abs(P[...,0])-abs(at[0])+rad*.2)**2+(P[...,2]-at[2]-rad*.38)**2)/rad; return mx(res,c(.9,.92,.95),ss(.30,.18,g)*(d<1.3))
def edit(o,f):
    bm=bmesh.new(); bm.from_mesh(o.data); f(bm); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(o.data); bm.free(); select([o],o)
    try: bpy.ops.mesh.customdata_custom_splitnormals_clear()
    except Exception: pass
def extra(name,arm,bone,V_,F,U,mat):
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in V_],[],F); u=me.uv_layers.new()
    for l in me.loops:u.data[l.index].uv=U[l.vertex_index]
    for p in me.polygons:p.use_smooth=True
    me.materials.append(mat); o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o); o.parent=arm
    if isinstance(bone,str): o.vertex_groups.new(name=bone).add(range(len(V_)),1,'REPLACE')
    else:
        for b,idx in bone.items(): o.vertex_groups.new(name=b).add(idx,1,'REPLACE')
    o.modifiers.new('A','ARMATURE').object=arm; select([o],o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT'); return o
def flat(name,col,rough=.6,alpha=None):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough; return m
def catmull(K,sub=6):
    pts=[]
    for i in range(len(K)-1):
        a,b,d,e=K[max(0,i-1)],K[i],K[i+1],K[min(len(K)-1,i+2)]
        for j in range(sub): t=j/sub; pts.append(.5*((2*b)+(d-a)*t+(2*a-5*b+4*d-e)*t*t+(3*b-a-3*d+e)*t**3))
    return pts+[K[-1]]
def tube(V_,F,U,pts,rad,R=9,v=1):
    n=len(pts); s0=len(V_)
    for i,p in enumerate(pts):
        T=(pts[min(n-1,i+1)]-pts[max(0,i-1)]).normalized(); X=Vector((1,.13,.07)); X=(X-T*X.dot(T)).normalized(); Y=T.cross(X); r=rad(i/(n-1))
        for k in range(R): a=TAU*k/R; V_.append(p+(X*math.cos(a)+Y*math.sin(a))*r); U.append((k/R,i/(n-1)*v))
    for i in range(n-1):
        for k in range(R): a=s0+i*R+k; b=s0+i*R+(k+1)%R; F.append((a,b,b+R,a+R))
# ---------------------------------------------------------------- lynx
def lynx():
    reset(); arm,ms=load_avatar(find('Dog_GermanShepard_01.fbx')); o=ms[0]
    def shape(bm):
        for v in bm.verts:
            p=v.co
            if p.y>.30 and p.z<.62 and abs(p.x)<.075:                       # bobbed tail
                k=min(1,max(0,(p.y-.30)/.05)) if p.z>.36 or p.y>.42 else 0
                if p.y>.42 or p.z>.45: r=Vector((0,.315,.535)); q=r+(p-r)*.30; q.z=r.z-(r.z-q.z)*.7; v.co=p.lerp(q,k)
            p=v.co
            if p.y<-.53 and p.z<.80: p.y=-.53+(p.y+.53)*.52; p.x*=1+.30*min(1,(-.53-p.y)/.06)     # short feline muzzle
            if p.y<-.40 and p.z>.60:
                p.x*=1.13
                ruff=math.exp(-((p.y+.47)/.05)**2)*math.exp(-((p.z-.665)/.045)**2); p.x*=1+.42*ruff; p.z-=.030*ruff
            if p.z>.79 and p.y<-.44: p.z=.79+(p.z-.79)*1.16; p.x*=1.05                          # tall ears
            if p.z<.13: p.x+=(.012 if p.x>0 else -.012)*max(0,.09-p.z)/.09                       # broad paws
            if .05<p.y<.36 and .18<p.z<.42: p.y+=.0; p.x*=1.10
            if -.25<p.y<.25 and p.z<.45 and abs(p.x)<.15 and p.z>.33: p.z+=.025*(1-abs(p.y)/.25)  # tucked belly
    edit(o,shape); smoothmesh(o); P,N,W,lin,D=base(o,find('shepherd_dog_color.tga'),hi=2.0,lo=.42); x,y,z=np.abs(P[...,0]),P[...,1],P[...,2]; nz=N[...,2]
    col=np.broadcast_to(c(.255,.165,.092),P.shape).copy(); col=mx(col,c(.17,.12,.080),ss(.55,.63,z)*ss(-.40,-.30,y)*.7+.18*nfield(P,16,2)); white=c(.60,.53,.44)
    col=mx(col,white,ss(.47,.40,z)*ss(-.1,-.6,nz)*ss(-.34,-.28,y)*.95); col=mx(col,white,ss(-.33,-.40,y)*ss(.62,.50,z)*ss(.09,.03,x)*.85)
    bodyk=ss(-.42,-.34,y); sp=spots(P,.052,3,.27,.40)*bodyk*ss(-.75,-.2,nz); leg=ss(.36,.28,z); sp2=spots(P,.036,7,.27,.40)*leg; col=mx(col,c(.030,.020,.014),np.clip(sp*(.92-.3*leg)+sp2*.85,0,1))
    head=ss(-.41,-.46,y)*ss(.58,.63,z); face=mx(np.broadcast_to(c(.235,.155,.09),P.shape),white*.72,ss(.700,.670,z)*.8); face=mx(face,c(.29,.20,.125),ss(-.555,-.58,y)*ss(.695,.71,z)); face=mx(face,white,np.exp(-(((x-.050)/.017)**2+((z-.730)/.006)**2))*.45); face=mx(face,c(.05,.035,.022),np.exp(-((z-.725-.55*(x-.05))/.007)**2)*ss(.058,.070,x)*ss(-.47,-.52,y)*.7); face=mx(face,c(.028,.02,.015),spots(P*c(1,1.4,1),.030,5,.20,.33)*ss(.76,.78,z)*.5)
    col=mx(col,face,head); ruffk=np.exp(-((y+.455)/.012)**2)*ss(.60,.63,z)*ss(.735,.70,z)*(x>.075); col=mx(col,c(.02,.015,.012),ruffk*.8)
    ear=ss(.795,.815,z)*(y<-.42); col=mx(col,c(.016,.013,.011),ear*ss(-.2,.25,N[...,1])); col=mx(col,c(.36,.28,.20),ear*ss(.1,-.35,N[...,1])*.8); col=mx(col,c(.010,.008,.007),ss(.855,.875,z)*(y<-.42))
    q=min((v.co for v in o.data.vertices),key=lambda v:v.y); ty,tz=q.y,q.z; print('truffe',ty,tz)
    tri=ss(.017,.013,x-(z-tz-.004)*.45)*ss(tz-.010,tz-.004,z)*ss(tz+.018,tz+.012,z)*ss(ty+.030,ty+.022,y); col=mx(col,c(.070,.028,.024),tri)
    col=mx(col,c(.02,.012,.01),(np.exp(-(x/.0016)**2)*ss(tz-.020,tz-.016,z)*ss(tz-.006,tz-.009,z)+np.exp(-((z-(tz-.020)-.10*x+.35*np.maximum(0,x-.02))/.0024)**2)*ss(.045,.034,x))*ss(ty+.05,ty+.035,y)*.8)
    col=mx(col,c(.05,.035,.03),spots(P,.010,12,.10,.20)*ss(ty+.05,ty+.03,y)*ss(tz+.004,tz-.004,z)*ss(.012,.02,x)*.6); col=mx(col,c(.010,.008,.007),ss(.345,.365,y)*ss(.45,.49,z)*ss(.075,.05,x))
    res=col*D; e=P[int(2048*.379),int(2048*.100)]; print('oeil lynx',e); res=yeux3(res,lin,P,e,.0105,(.40,.23,.04)); save(res,W,c(.2,.14,.09),'tex/lynx_color.png'); normalmap(find('shepherd_dog_bump.tga'),'tex/lynx_normal.png',1024,1.7)
    m=o.data.materials[0]; pbr(m,'tex/lynx_color.png','tex/lynx_normal.png',rough=.88); m.name='lynx pelage'
    V_=[];F=[];U=[]; idx={'dog Ear L':[],'dog Ear R':[]}; co=[v.co for v in o.data.vertices]
    for s,b in((1,'dog Ear L'),(-1,'dog Ear R')):
        tip=max((v for v in co if v.x*s>.02 and v.y<-.42),key=lambda v:v.z)
        for k in range(9): st=len(V_); a=Vector((s*(.004+.012*(k/8-.5)),.004*math.sin(k*2),0)); tube(V_,F,U,[tip+a*.5-Vector((0,0,.012)),tip+a+Vector((0,0,.028)),tip+a*2.2+Vector((s*.004,.008,.062+.012*math.sin(k)))],lambda t:.0024*(1-t)+.0002,4); idx[b]+=range(st,len(V_))
    ext=extra('Pinceaux',arm,idx,V_,F,U,flat('lynx pinceaux',(.008,.007,.006),.9)); rig=Quad(arm,'dog')
    up=lambda n,h:rig.neutral(n,h); stand=up(4,2); low=up(-14,-6); A={}
    A['attente']=idle(rig,stand,96,3); A['marche']=gait(rig,low,30,WALK,.62,.40,.06,.55,.45,bob=.007,nod=3,roll=2.4,crouch=.05); A['trot']=gait(rig,up(-6,0),17,TROT,.42,.46,.09,.8,.6,bob=.014,nod=2,roll=1.2,crouch=.02)
    A['charge']=gait(rig,up(-10,-2),14,GALLOP,.28,.66,.11,1.0,.75,bob=.035,pitch=7,spine=22,nod=4,roll=1,crouch=.05)
    # pounce: gather, stretch through the air, land; the game supplies the arc
    out=[]; K=[(0,0,0,0,0,0),(.22,-9,.11,-18,-.10,.12),(.36,16,-.02,6,-.26,-.30),(.62,-4,-.02,10,-.24,-.26),(.80,-12,.05,-8,-.12,.10),(1,0,0,0,0,0)]
    for t,(pt,cr,nk,ff,hf) in spline(K,30):
        P=copy(stand); P[1].z-=cr; rig.t(P,'Pelvis',pt); air=max(0,min(1,(t-.24)/.1))*max(0,min(1,(.84-t)/.12))
        for b in('Spine1','Spine2'): rig.t(P,b,(-10 if .3<t<.6 else 6)*air*.6)
        for b in rig.names:
            if b.startswith('dog Neck'): rig.turn(P,b,(1,0,0),-nk/3)
        for k in rig.legs: fr=k[0]=='F'; rig.leg(P,k,(ff if fr else -hf)*1.0*air,(.17 if fr else .10)*air,(.45 if fr else .5)*air,.5*air)
        rig.t(P,'Xtra Mouth',-16*air); out.append(P)
    A['bond']=out; A['attaque']=swipe(rig,stand); A['chute']=topple(rig,stand,32,.40); return arm,[o,ext],rig,A
def idle(rig,stand,n,beats):
    out=[]
    for i in range(n):
        t=i/n; P=copy(stand); b=S(TAU*beats*t); P[1].z+=.003*b
        for x in rig.names:
            if x.startswith(rig.sp+'Neck'): rig.turn(P,x,(1,0,0),1.1*b+2*S(TAU*t)); rig.turn(P,x,(0,0,1),6*S(TAU*t+.6)**3)
        rig.t(P,'Head',2*S(TAU*2*t),5*S(TAU*t+.6)**3)
        for e,s in(('Ear L',1),('Ear R',-1)): rig.t(P,e,0,s*22*max(0,S(TAU*2*t+s))**12)
        if rig.sp+'Tail' in rig.names: rig.t(P,'Tail',0,16*S(TAU*4*t)*max(0,S(TAU*t+2))**2)
        feet(rig,P); out.append(P)
    return out
def swipe(rig,stand,n=26):
    out=[]; K=[(0,0,0,0,0,0),(.30,-.05,.06,-10,.10,.22),(.50,.12,.02,8,-.28,.26),(.64,.12,.03,4,-.10,.02),(1,0,0,0,0,0)]
    for t,(dy,cr,pt,fy,fz) in spline(K,n):
        P=copy(stand); P[1].y-=dy; P[1].z-=cr; rig.t(P,'Pelvis',-pt*.6); rig.t(P,'Spine2',0,-pt)
        rig.t(P,'Xtra Mouth',-18*S(math.pi*min(1,t*1.4))); feet(rig,P,dict(FR=(fy-dy*.6,fz,.5*min(1,fz*4),.4),FL=(-dy*.3,0,0,0),HL=(0,0,0,0),HR=(0,0,0,0))); out.append(P)
    return out
# ---------------------------------------------------------------- stag
def cerf():
    reset(); arm,ms=load_avatar(find('Deer_Roe_Tabby_01.fbx')); o=ms[0]
    def shape(bm):
        for v in bm.verts:
            p=v.co
            if -.72<p.y<-.26 and p.z>.50:                                    # rutting neck
                t=1-abs((p.y+.42)/.32); t=max(0,t); p.x*=1+.55*t; 
                if p.z<.70: p.z-=.055*t
            if p.y<-.60 and p.z>.55: p.y=-.60+(p.y+.60)*1.03
            if -.35<p.y<.05 and p.z>.72: p.z+=.030*(1-abs(p.y+.15)/.2)
            if p.y>-.3 and p.z>.45: p.x*=1.10
    edit(o,shape); smoothmesh(o); P,N,W,lin,D=base(o,find('roe_deer_tabby_color.tga'),hi=2.2); x,y,z=np.abs(P[...,0]),P[...,1],P[...,2]; nz=N[...,2]
    col=np.broadcast_to(c(.150,.070,.032),P.shape).copy(); col=mx(col,c(.105,.052,.027),.45+.4*nfield(P,9,4)); col=mx(col,c(.21,.145,.09),ss(-.2,-.85,nz)*ss(.40,.46,z)*ss(-.25,-.15,y)*.8)
    neck=ss(-.24,-.34,y)*ss(-.74,-.62,y)*ss(.46,.52,z); col=mx(col,c(.050,.028,.017),neck*(.75+.25*nfield(P*c(1,1,.25),40,6))); col=mx(col,c(.040,.024,.015),ss(.042,.012,x)*ss(.70,.76,z)*ss(-.3,-.2,y)*.75)
    col=mx(col,c(.062,.040,.027),ss(.44,.30,z)*.8); col=mx(col,c(.50,.37,.21),ss(.455,.485,y)*ss(.62,.68,z)*ss(.10,.06,x)*.9)
    head=ss(-.74,-.80,y); col=mx(col,c(.135,.075,.040),head); col=mx(col,c(.055,.034,.022),head*ss(.03,.01,x)*.7); col=mx(col,c(.30,.23,.16),head*ss(.62,.585,z)*.7); col=mx(col,c(.010,.008,.007),ss(-.965,-.982,y)); col=np.where((z<.05)[...,None],c(.012,.010,.009),col)
    res=col*D; e=P[int(2048*.343),int(2048*.069)]; print('oeil cerf',e); res=eyes(res,P,e,.0145,(.035,.016,.007)); save(res,W,c(.12,.06,.03),'tex/cerf_color.png'); normalmap(find('roe_deer_tabby_bump.tga'),'tex/cerf_normal.png',1024,1.8)
    m=o.data.materials[0]; pbr(m,'tex/cerf_color.png','tex/cerf_normal.png',rough=.86); m.name='cerf pelage'
    # antlers grow from the pedicles, set in the lowered rest pose: up the skull is +Y/+Z there
    head_=[v.co for v in o.data.vertices if v.co.y<-.8 and abs(v.co.x)<.05]; rs=np.random.RandomState(3)
    a=np.linspace(0,1,256)[:,None]; g=rs.rand(256,64); g=np.asarray(Image.fromarray((g*255).astype('u1')).filter(ImageFilter.GaussianBlur(1.2))).astype('f4')/255; t_=(1-a)*c(.16,.092,.05)[None]+0
    t_=np.broadcast_to(t_[:,None,:],(256,64,3))*0+c(.15,.088,.048); t_=t_*(1+(g[...,None]-.5)*2.6); k=np.clip((a-.72)/.25,0,1)[:,None,:]; t_=t_*(1-k)+c(.58,.47,.32)*k; Image.fromarray((np.clip(t_[::-1],0,1)**(1/2.2)*255).astype('u1')).save('tex/bois.png')
    mat=bpy.data.materials.new('cerf bois'); pbr(mat,'tex/bois.png',rough=.55); V_=[];F=[];U=[]
    rig=Quad(arm,'roe_deer'); H=rig.rest['roe_deer Head'].translation; upv=Vector((0,.62,.78)).normalized(); fw=Vector((0,-.78,.62)).normalized()   # skull axes at rest
    for s in(-1,1):
        B0=Vector((s*.032,-.805,.803)); at=lambda u,f,w:B0+upv*u+fw*f+Vector((s*w,0,0))
        beam=catmull([at(-.02,0,0),at(.06,-.035,.035),at(.18,-.10,.115),at(.32,-.13,.195),at(.46,-.095,.235),at(.60,-.03,.225)],7); tube(V_,F,U,beam,lambda t:.0165*(1-t)**.55+.0022,11,.72)
        L=lambda i:beam[int(i*(len(beam)-1))]
        for i,d,l in((.06,(.55,.85,.10),.17),(.20,(.60,.80,.16),.145),(.47,(.45,.85,.10),.17),(.76,(.35,.9,.25),.15),(.84,(.95,-.15,-.55),.15),(.80,(.85,.25,.6),.14)):
            p=L(i); q=upv*d[0]+fw*d[1]+Vector((s*d[2],0,0)); q.normalize(); tube(V_,F,U,catmull([p-q*.004,p+q*l*.45+upv*.004,p+q*l+upv*l*.22],5),lambda t:.0098*(1-t)**.7+.0012,8,1)
    ext=extra('Bois',arm,'roe_deer Head',V_,F,U,mat); up=lambda n,h:rig.neutral(n,h); stand=up(58,34); A={}
    A['attente']=idle(rig,stand,130,3); A['marche']=gait(rig,up(50,32),32,WALK,.63,.52,.085,.9,.5,bob=.008,nod=5,roll=1.8); A['trot']=gait(rig,up(52,34),18,TROT,.42,.60,.14,1.15,.7,bob=.02,nod=2,roll=1,crouch=.01)
    A['charge']=gait(rig,up(14,-22),14,GALLOP,.27,.72,.17,1.3,.8,bob=.05,pitch=5,spine=13,nod=4,roll=1,crouch=.02)
    out=[]
    for t,(dy,cr,pt,nk,hd) in spline([(0,0,0,0,0,0),(.30,-.08,.06,-4,34,20),(.50,.24,.03,6,66,62),(.62,.26,.0,-5,20,10),(.78,.07,.02,0,10,6),(1,0,0,0,0,0)],32):
        P=copy(stand); P[1].y-=dy; P[1].z-=cr; rig.t(P,'Pelvis',pt)
        for b in rig.names:
            if b.startswith('roe_deer Neck'): rig.turn(P,b,(1,0,0),nk/3)
        rig.t(P,'Head',hd*.7); st=max(0,dy); feet(rig,P,dict(FL=(-st,.05*S(math.pi*min(1,t*1.6)) if t<.62 else 0,0,0),FR=(-st*.6,0,0,0),HL=(0,0,-.3*st,.5*st),HR=(-st*.2,0,-.3*st,.4*st))); out.append(P)
    A['attaque']=out
    # bell: neck stretched, muzzle up
    br=[]
    for t,(n1,h1,m1) in spline([(0,0,0,0),(.2,18,28,-10),(.32,14,34,-24),(.75,15,32,-20),(1,0,0,0)],66):
        P=copy(stand)
        for b in rig.names:
            if b.startswith('roe_deer Neck'): rig.turn(P,b,(1,0,0),(n1+1.5*S(t*60))/3)
        rig.t(P,'Head',-h1); rig.t(P,'Xtra Mouth',m1); feet(rig,P); br.append(P)
    A['brame']=br; A['chute']=topple(rig,stand,40,.60); return arm,[o,ext],rig,A
# ---------------------------------------------------------------- boar
def sanglier():
    reset(); arm,ms=load_avatar(find('Pig_Pink_01.fbx')); o=ms[0]
    def shape(bm):
        for v in bm.verts:
            p=v.co; x=abs(p.x)
            if p.y>.555 and p.z>.50 and x<.07: r=Vector((0,.56,.53)); q=r+(p-r)*.22; q.z=r.z-.10*min(1,(p.y-.555)/.08); v.co=q; continue
            if x>.085 and p.z>.565 and p.y<-.40:                                  # small upright ears
                r=Vector((math.copysign(.098,p.x),-.47,.585)); q=(p-r)*.62; q.x*=.72; q.z=abs(q.z)*1.25+q.y*-.25; v.co=r+q; continue
            if p.z>.45: p.z+=.085*math.exp(-((p.y+.10)/.20)**2)*max(0,min(1,(p.z-.45)/.15)); p.z-=.055*max(0,min(1,(p.y-.15)/.35))*max(0,min(1,(p.z-.45)/.15))
            if p.y>-.40: p.x*=.86
            if p.y<-.50 and p.z<.60: k=min(1,(-.50-p.y)/.2); p.y-=.075*k; p.x*=1-.16*k; p.z-=.028*k
            if p.y>-.05 and p.z<.42 and p.z>.20: p.z+=.030*max(0,1-abs(p.y-.2)/.3)
            if p.z<.25: p.x=math.copysign(.0,p.x)+p.x*.97
    edit(o,shape); smoothmesh(o); P,N,W,lin,D=base(o,find('Pig_pink_color.tga'),hi=2.6,lo=.2,sharp=1.5,blur=60); x,y,z=np.abs(P[...,0]),P[...,1],P[...,2]
    r=np.random.RandomState(2); hair=np.asarray(Image.fromarray((r.rand(2048,2048)*255).astype('u1')).filter(ImageFilter.GaussianBlur(1.0))).astype('f4')/255; hair=np.asarray(Image.fromarray((np.clip((hair-.5)*4+.5,0,1)*255).astype('u1')).resize((2048,2048)).filter(ImageFilter.BoxBlur(1))).astype('f4')/255
    bump=np.asarray(Image.open(find('Pig_pink_bump.tga')).convert('L').resize((2048,2048),Image.LANCZOS)).astype('f4')/255; bl=np.asarray(Image.fromarray((bump*255).astype('u1')).filter(ImageFilter.GaussianBlur(12))).astype('f4')/255; H=np.clip(1+(bump-bl)*7,.25,2.6)[...,None]
    col=np.broadcast_to(c(.046,.034,.025),P.shape).copy(); col=mx(col,c(.105,.078,.054),.35+.35*nfield(P,14,3)); col=mx(col,c(.020,.015,.012),ss(.60,.72,z)*.8); col=mx(col,c(.13,.10,.072),ss(-.30,-.42,y)*ss(.50,.42,z)*.75); col=mx(col,c(.012,.010,.009),ss(.30,.16,z)); col=mx(col,c(.060,.044,.036),ss(-.74,-.80,y)); col=mx(col,c(.018,.014,.012),(x>.09)*(z>.60)*(y<-.38)*.9)
    res=col*H*np.clip(D,.5,1.8)*(.72+.56*hair[...,None]); e=None
    im=np.asarray(Image.open(find('Pig_pink_color.tga')).convert('RGB').resize((2048,2048))).astype('f4')/255
    cand=(x>.06)&(x<.13)&(np.abs(y+.565)<.05)&(np.abs(z-.505)<.05)&W; lum=im.mean(2)+(~cand)*9; j=np.unravel_index(np.argmin(np.asarray(Image.fromarray((np.clip(lum/9,0,1)*65535).astype('u2')).filter(ImageFilter.MinFilter(3))) if False else lum),lum.shape); e=P[j]; print('oeil sanglier',e,lum[j])
    res=eyes(res,P,e,.0105,(.050,.020,.008)); save(res,W,c(.05,.035,.025),'tex/sanglier_color.png'); normalmap(find('Pig_pink_bump.tga'),'tex/sanglier_normal.png',1024,2.6)
    m=o.data.materials[0]; pbr(m,'tex/sanglier_color.png','tex/sanglier_normal.png',rough=.93); m.name='sanglier soies'
    V_=[];F=[];U=[]
    for s in(-1,1): tube(V_,F,U,catmull([Vector((s*.030,-.690,.392)),Vector((s*.056,-.704,.408)),Vector((s*.068,-.704,.436)),Vector((s*.066,-.690,.462))],5),lambda t:.0085*(1-t)**.6+.0008,8)
    tusk=extra('Défenses',arm,'pig Head',V_,F,U,flat('sanglier ivoire',(.62,.52,.36),.35))
    # bristle crest from the poll to the loins
    V_=[];F=[];U=[]; random.seed(4); top={}
    for v in o.data.vertices:
        if abs(v.co.x)<.05: k=round(v.co.y/.03); top[k]=max(top.get(k,-9),v.co.z)
    ids={}
    bones=[('pig Head',-.52),('pig Neck1',-.38),('pig Neck',-.26),('pig Spine2',-.05),('pig Spine1',.14),('pig Spine',.3)]
    for i in range(420):
        y_=random.uniform(-.50,.26); z_=top.get(round(y_/.03),0) or .6; x_=random.gauss(0,.017); l=(.045+.045*math.exp(-((y_+.17)/.16)**2))*random.uniform(.7,1.2); st=len(V_); a=random.uniform(-.5,.5); w=.0026
        b=Vector((x_,y_,z_-.014-abs(x_)*.5)); d=Vector((x_*5+a*.25,.55+random.uniform(-.1,.2),1)).normalized(); side=Vector((math.cos(a),math.sin(a),0))*w
        V_+= [b-side,b+side,b+d*l*.6-side*.7+Vector((0,.004,0)),b+d*l*.6+side*.7+Vector((0,.004,0)),b+d*l+Vector((0,.018,0))]; U+=[(0,0),(1,0),(0,.6),(1,.6),(.5,1)]; F+=[(st,st+1,st+3,st+2),(st+2,st+3,st+4)]
        bn=min(bones,key=lambda q:abs(q[1]-y_))[0]; ids.setdefault(bn,[]).extend(range(st,st+5))
    cm=flat('sanglier crin opacity',(.022,.016,.012),.95); crest=extra('Crin',arm,ids,V_,F,U,cm); rig=Quad(arm,'pig'); A={}
    st_=rig.neutral(-14,0); rn=rig.neutral
    def ferme(n,h):
        P=rn(n,h); rig.t(P,'Xtra Mouth',-15); return P
    rig.neutral=ferme; st_=ferme(-14,0)
    A['attente']=idle(rig,st_,90,4); A['marche']=gait(rig,rig.neutral(-18,0),28,WALK,.63,.36,.055,.65,.45,bob=.007,nod=4,roll=2.4); A['trot']=gait(rig,rig.neutral(-12,0),14,TROT,.42,.44,.085,.95,.6,bob=.018,nod=3,roll=1.6,pitch=2)
    A['charge']=gait(rig,rig.neutral(-24,-6),12,GALLOP,.28,.56,.10,1.1,.75,bob=.035,pitch=7,spine=14,nod=5,roll=1.4,crouch=.02)
    out=[]
    for t,(dy,cr,pt,nk,hd) in spline([(0,0,0,0,0,0),(.30,-.05,.04,-3,-20,-12),(.50,.20,.02,-3,20,24),(.62,.20,.0,-6,30,26),(1,0,0,0,0,0)],26):
        P=copy(st_); P[1].y-=dy; P[1].z-=cr; rig.t(P,'Pelvis',pt)
        for b in rig.names:
            if b.startswith('pig Neck'): rig.turn(P,b,(1,0,0),-nk/2)
        rig.t(P,'Head',-hd); s_=max(0,dy); feet(rig,P,dict(FL=(-s_,0,0,0),FR=(-s_*.7,0,0,0),HL=(0,0,-.3*s_,.5*s_),HR=(0,0,-.3*s_,.5*s_))); out.append(P)
    A['attaque']=out; A['chute']=topple(rig,st_,32,.32); return arm,[o,tusk,crest],rig,A
# ---------------------------------------------------------------- capercaillie
def tetras():
    reset(); arm,ms=load_avatar(find('Bird_Rooster_Brown_01.fbx')); o=ms[0]
    def shape(bm):
        for v in bm.verts:
            p=v.co
            if p.z>.492: p.z=.492+(p.z-.492)*.10; p.x*=.9                       # no comb
            if p.y<-.145 and p.z>.470: p.z=.470+(p.z-.470)*.25
            if p.y<-.13 and p.z<.462 and p.z>.38 and abs(p.x)<.03: p.y=-.125+(p.y+.125)*.35  # no wattles
            if p.y>.155: p.y=.155+(p.y-.155)*.16; p.z=.27+(p.z-.27)*.30; p.x*=1.0     # sickle feathers folded away
            if .10<p.z<.40 and p.y<.16: p.x*=1.34                              # heavy grouse body
            if -.17<p.y<-.05 and p.z>.30 and p.z<.45: p.x*=1.18
            if p.z<.10: p.x*=1.0
    edit(o,shape); smoothmesh(o); P,N,W,lin,D=base(o,find('rooster_brown_color.tga'),hi=2.6,lo=.25,sharp=1.25); x,y,z=np.abs(P[...,0]),P[...,1],P[...,2]
    col=np.broadcast_to(c(.017,.018,.021),P.shape).copy(); col=mx(col,c(.040,.024,.014),ss(.030,.05,x)*ss(-.06,.0,y)*ss(.17,.21,z)*ss(.36,.32,z))     # brown wings
    breast=ss(-.03,-.09,y)*ss(.24,.27,z)*ss(.375,.34,z); col=mx(col,c(.008,.055,.060),breast*(.7+.3*nfield(P,60,2))); col=mx(col,c(.70,.69,.66),np.exp(-(((y+.035)/.016)**2+((z-.292)/.013)**2))*ss(.05,.06,x)); col=mx(col,c(.55,.54,.50),spots(P,.030,4,.12,.24)*ss(.05,.12,y)*ss(.24,.18,z)*.8)
    legs=ss(.085,.06,z); col=mx(col,c(.060,.050,.040),legs)
    res=col*D; e=P[int(2048*60/700),int(2048*65/700)]; print('oeil tetras',e); hd=np.abs(P-c(0,e[1],e[2])*1)[...,1:]; r=np.sqrt(((y-e[1])/.017)**2+((z-e[2]-.010)/.0085)**2); res=mx(res,c(.62,.030,.018),ss(1.1,.8,r)*(x>.008)*(z>e[2]+.003))
    res=eyes(res,P,e,.0058,(.05,.022,.01)); res=mx(res,c(.50,.44,.30),ss(-.150,-.158,y)*(z>.44)); save(res,W,c(.02,.02,.022),'tex/tetras_color.png'); normalmap(find('rooster_brown_bump.tga'),'tex/tetras_normal.png',1024,2)
    m=o.data.materials[0]; pbr(m,'tex/tetras_color.png','tex/tetras_normal.png',rough=.62); m.name='tetras plumage'
    # feather sheet: left half tail (black, white flecks), right half flight feathers (brown)
    w,h=256,512; X,Y=np.meshgrid(np.linspace(-1,1,w),np.linspace(0,1,h)); r=np.random.RandomState(1); im=np.zeros((h,w*2,3),'f4')
    barb=.82+.30*np.sin((Y*62-np.abs(X)*13)*TAU+1.5*np.sin(Y*31))*.35+.12*(r.rand(h,w)-.5)
    for k,(a,b) in enumerate([(c(.016,.016,.018),c(.62,.60,.55)),(c(.075,.046,.027),c(.30,.22,.14))]):
        f=np.broadcast_to(a,(h,w,3))*barb[...,None]; q=r.rand(18,3); 
        for u,v_,s_ in q: f=mx(f,b,np.exp(-(((X-(u*1.6-.8))/.10)**2+((Y-(.35+.5*v_))/.018)**2))*(.8 if k==0 else .5))
        if k==1: f=mx(f,c(.018,.014,.011),ss(.55,.9,Y))
        f=mx(f,c(.16,.12,.08),ss(.05,.02,np.abs(X))); im[:,k*w:(k+1)*w]=f
    Image.fromarray((np.clip(im[::-1],0,1)**(1/2.2)*255).astype('u1')).save('tex/plumes.png'); mat=bpy.data.materials.new('tetras plumes opacity2'); pbr(mat,'tex/plumes.png',rough=.6); mat.name='tetras plumes'
    def feather(V_,F,U,root,d,l,w_,up,k,cup=.05):
        d=d.normalized(); s=d.cross(up).normalized(); st=len(V_)
        for i in range(7):
            t=i/6; wd=w_*(.35+.65*min(1,t*3.2))*math.sqrt(max(.0,1-max(0,(t-.72)/.28)**2))+.0006
            for j in(-1,0,1): V_.append(root+d*l*t+s*wd*j+up*(-cup*l*t*t+(.10*wd if j==0 else 0))); U.append(((k+.5+.46*j)/2,t))
        for i in range(6):
            for j in(0,1): a=st+i*3+j; F.append((a,a+1,a+4,a+3))
    V_=[];F=[];U=[]
    for i in range(19):
        a=math.radians(-82+164*i/18); feather(V_,F,U,Vector((math.sin(a)*.012,.150+.0012*(i%3),.285)),Vector((math.sin(a),.62,math.cos(a)*.95)),.215,.026,Vector((0,-.9,.45)).normalized(),0,-.10)
    tail=extra('Queue',arm,'rooster Tail',V_,F,U,mat); V_=[];F=[];U=[]; ids={}
    for s,L in((1,'L'),(-1,'R')):
        sh=Vector((s*.045,-.045,.315))
        for i in range(8): st=len(V_); t=i/7; feather(V_,F,U,sh+Vector((s*.15*t,-.012+.02*t,.0)),Vector((s*(.10+.25*t),1,0)),.135+.02*t,.021,Vector((0,0,1)),1,.05); ids.setdefault(f'rooster {L} UpperArm',[]).extend(range(st,len(V_)))
        for i in range(11): st=len(V_); t=i/10; feather(V_,F,U,sh+Vector((s*(.15+.13*t),.008-.02*t,.0)),Vector((s*(.35+2.2*t),1-.55*t,0)),.155+.075*t,.019,Vector((0,0,1)),1,.06); ids.setdefault(f'rooster {L} Forearm',[]).extend(range(st,len(V_)))
        for i in range(12): st=len(V_); t=i/11; feather(V_,F,U,sh+Vector((s*(.0+.29*t),-.024+.006*t,.006)),Vector((s*.5,1,0)),.075,.017,Vector((0,0,1)),1,.03); ids.setdefault(f'rooster {L} '+('UpperArm' if t<.5 else 'Forearm'),[]).extend(range(st,len(V_)))
    wings=extra('Ailes',arm,ids,V_,F,U,mat)
    # hinge the wings where the feathers are, not inside the body
    select([arm],arm); bpy.ops.object.mode_set(mode='EDIT'); eb=arm.data.edit_bones
    for s,L in((1,'L'),(-1,'R')):
        for n,a,b in(('UpperArm',(s*.045,-.045,.315),(s*.195,-.03,.315)),('Forearm',(s*.195,-.03,.315),(s*.33,-.04,.315)),('Hand',(s*.33,-.04,.315),(s*.40,-.04,.315))): q=eb[f'rooster {L} {n}']; q.use_connect=False; q.head=a; q.tail=b; q.roll=0
    bpy.ops.object.mode_set(mode='OBJECT'); rig=Quad.__new__(Quad); Rig.__init__(rig,arm); rig.sp='rooster '; rig.legs={}
    SC={'ferme':.02,'ouvert':1.0}; stand=rig.pose(); A={}; rig.ailes={}
    def legs(P,ph,amp,lift):
        for s,L in((0,'L'),(math.pi,'R')):
            q=ph+s; sw=S(q)*amp; f=max(0,C(q))*lift; rig.t(P,L+' Thigh',-sw); rig.t(P,L+' Calf',f*1.0); rig.t(P,L+' Foot',-f*1.1+sw*.35); rig.t(P,L+' Toe0',f*.9)
    def flap(P,q,amp,fold=0):
        for s,L in((1,'L'),(-1,'R')): a=S(q)*amp+8; b=S(q-.9)*amp*.55; rig.t(P,L+' UpperArm',0,0,-s*a); rig.t(P,L+' Forearm',0,0,-s*b)
    a=[]
    for i in range(110):
        t=i/110; P=copy(stand); b=S(TAU*3*t); P[1].z+=.0015*b; rig.t(P,'Neck1',3*S(TAU*2*t)-26*ease(max(0,S(TAU*t)))); rig.t(P,'Head',4*S(TAU*4*t)+20*ease(max(0,S(TAU*t))),18*S(TAU*2*t+1)**3); rig.t(P,'Tail',-16+3*b); a.append(P)
    A['attente']=a
    for k,n,amp,l in(('marche',22,26,34),('course',12,40,60)):
        a=[]
        for i in range(n): t=i/n; P=copy(stand); P[1].z+=.007*C(TAU*2*t)-.004; legs(P,TAU*t,amp,l); rig.t(P,'Pelvis',6 if k=='course' else 2,0,3*S(TAU*t)); rig.t(P,'Neck',(16 if k=='course' else 4)+7*S(TAU*2*t)); rig.t(P,'Head',-(18 if k=='course' else 4)-7*S(TAU*2*t)); rig.t(P,'Tail',-6 if k=='marche' else 14); a.append(P)
        A[k]=a
    a=[]
    for i in range(9): t=i/9; P=copy(stand); P[1].z+=-.012*S(TAU*t+.5); rig.t(P,'Pelvis',14); rig.t(P,'Neck',46); rig.t(P,'Neck1',20); rig.t(P,'Head',-52); rig.t(P,'Tail',30); flap(P,TAU*t,46); [rig.t(P,L+' Thigh',62) or rig.t(P,L+' Calf',20) for L in 'LR']; a.append(P)
    A['vol']=a; a=[]
    for i in range(24):
        t=i/23; u=S(math.pi*min(1,t*1.15)) if t<.87 else 0; P=copy(stand); P[1].z+=.20*u; P[1].y-=.10*u; rig.t(P,'Pelvis',-24*u); [rig.t(P,L+' Thigh',-48*u) or rig.t(P,L+' Calf',-18*u) for L in 'LR']; rig.t(P,'Neck',18*u); rig.t(P,'Head',-10*u+30*S(math.pi*min(1,max(0,t-.35)*4))); rig.t(P,'Tail',20*u); flap(P,TAU*3.0*t,50*u); a.append(P)
    A['attaque']=a; a=[]
    for t,(ro,dr,x_,nk,lg) in spline([(0,0,0,0,0,0),(.2,-10,-.05,0,-20,10),(.5,60,.10,.05,30,30),(.7,96,.165,.08,44,40),(.82,88,.150,.08,38,36),(1,90,.155,.08,40,38)],26):
        P=copy(stand); P[1].z-=dr; P[1].x+=x_; rig.turn(P,'rooster Pelvis',(0,1,0),ro); [rig.t(P,L+' Thigh',lg) or rig.t(P,L+' Calf',lg*.5) for L in 'LR']; rig.turn(P,'rooster Neck',(0,0,1),nk); rig.t(P,'Tail',10); a.append(P)
    A['chute']=a; rig.scales={k:{f'rooster {L} UpperArm':(1.0 if k in('vol','attaque') else .015) for L in 'LR'} for k in A}
    return arm,[o,tail,wings],rig,A
def ech(rig,k):
    for b,v in getattr(rig,'scales',{}).get(k,{}).items(): rig.arm.pose.bones[b].scale=(v,)*3
if __name__=='__main__':
    import sys
    rows=[]
    for n in sys.argv[1:]:
        if n=='tetes': continue
        arm,ms,rig,A=globals()[n](); ech(rig,'attente'); show(rig,A['attente'][0]); h=max(v.co.z for v in ms[0].data.vertices)
        print(n,sum(len(m.data.polygons) for m in ms)); fs=[]
        H=rig.fk(A['attente'][0])[rig.sp+'Head'].translation
        for i,(az,el,d,t) in enumerate([(90,3,h*3.9,(0,0,h*.62)),(28,8,h*3.9,(0,0,h*.62)),(150,14,h*3.9,(0,0,h*.62)),(48,3,h*1.5,H),(3,3,h*1.5,H)]):
            light(target=t,dist=d,az=az,el=el,samples=12,res=(400,360)); shot(f'/tmp/{n}{i}.jpg'); fs.append(f'/tmp/{n}{i}.jpg')
        q=[]
        for k in [k for k in A if k not in('attente','marche')]:
            for i in range(5): ech(rig,k); show(rig,A[k][round(i*(len(A[k])-1)/4) if k in('attaque','chute','bond','brame') else int(i*len(A[k])/5)]); light(target=(0,0,h*.5),dist=h*4.3,az=80 if k!='chute' else 25,el=6,samples=4,res=(200,150)); f=f'/tmp/{n}_{k}{i}.jpg'; shot(f); q.append(f)
        sheet(fs,f'/tmp/A{n}.jpg',5); sheet(q,f'/tmp/B{n}.jpg',10); rows+= [f'/tmp/A{n}.jpg',f'/tmp/B{n}.jpg']
    ims=[Image.open(f) for f in rows]; s=Image.new('RGB',(2000,sum(i.height for i in ims))); y=0
    for i in ims: s.paste(i,(0,y)); y+=i.height
    s.save('t9.jpg',quality=88)
