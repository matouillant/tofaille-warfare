"""Food and rifle: modelled shapes with generated surface textures (game units)."""
from lib import *
import numpy as np, random
from PIL import Image,ImageFilter
from mathutils import noise
rs=np.random.RandomState(8); random.seed(5); TAU=2*math.pi
def nz(s,b,seed=0,wrap=True):
    a=np.random.RandomState(seed).rand(s,s); a=np.tile(a,(3,3)) if wrap else a
    i=np.asarray(Image.fromarray((a*255).astype('u1')).filter(ImageFilter.GaussianBlur(b))).astype('f4'); i=i[s:2*s,s:2*s]; return (i-i.mean())/(i.std()+1e-6)
def save(rgb,n): Image.fromarray((np.clip(rgb,0,1)**(1/2.2)*255).astype('u1')).save(f'tex/v_{n}.png')
def relief(h,n,k):
    gx=(np.roll(h,-1,1)-np.roll(h,1,1))*k; gy=(np.roll(h,-1,0)-np.roll(h,1,0))*k; v=np.dstack([-gx,gy,np.ones_like(h)]); v/=np.linalg.norm(v,axis=2,keepdims=True); Image.fromarray(((v*.5+.5)*255).astype('u1')).save(f'tex/v_{n}_n.png')
C=lambda *v:np.array(v,'f4'); mx=lambda a,b,k:a*(1-np.clip(k,0,1)[...,None])+b*np.clip(k,0,1)[...,None]; S=512
def textures():
    a,b,c=nz(S,2,1),nz(S,9,2),nz(S,34,3); B=lambda v:np.broadcast_to(C(*v),(S,S,3))
    m=mx(B((.62,.235,.045)),B((.80,.40,.10)),.5+.35*c+.2*b); m=mx(m,B((.83,.62,.36)),(b+.5*a-1.2)*.55); m=mx(m,B((.33,.10,.02)),(-c-.9)*.5); save(m,'munster'); relief(.5*b+.25*a,'munster',.5)
    s=mx(B((.17,.045,.032)),B((.27,.09,.06)),.5+.4*c); s=mx(s,B((.63,.57,.50)),(.42+.33*c+.34*b+.22*a)); save(s,'saucisson'); relief(.8*b+.3*a,'saucisson',.55)
    y=np.linspace(0,1,S)[:,None]+.022*nz(S,46,6)+.008*b; lay=lambda p,w:np.exp(-((y-p)/w)**4)
    l=np.broadcast_to(C(.70,.52,.40),(S,S,3)); 
    for p,w,col in((.24,.055,(.33,.055,.045)),(.46,.085,(.38,.075,.055)),(.70,.045,(.30,.05,.04)),(.84,.028,(.36,.07,.055))): l=mx(l,C(*col)*(1+.16*a[...,None]),lay(p,w))
    l=mx(l,B((.17,.07,.025)),1-np.clip((y-.035)/.03,0,1)); l=mx(l,B((.78,.66,.55)),(b-1.5)*.4); save(l,'lard'); relief(.5*b+.2*a,'lard',.35)
    q=mx(B((.022,.028,.085)),B((.10,.135,.26)),.35+.35*b+.3*c); save(q,'brimbelle')
    t=mx(B((.60,.30,.055)),B((.78,.50,.15)),.5+.4*c); t=mx(t,B((.20,.065,.012)),(b+.7*c-.55)*.75); save(t,'tofaille'); relief(.7*b+.3*a,'tofaille',.6)
    f=mx(B((.014,.014,.015)),B((.035,.033,.032)),.4+.3*a+.3*c); save(f,'fonte'); relief(a,'fonte',.35)
    g=mx(B((.010,.115,.045)),B((.05,.27,.12)),.4+.35*c); g=mx(g,B((.62,.78,.66)),(a-.75)*.8); save(g,'sucre'); relief(a,'sucre',.9)
    x=np.linspace(0,1,S)[None]; gr=np.sin((x*46+1.6*nz(S,40,11)+.5*nz(S,12,12))*1.0)
    fib=np.asarray(Image.fromarray((np.random.RandomState(4).rand(S//32,S)*255).astype('u1')).resize((S,S),Image.BICUBIC)).astype('f4')/255-.5
    n=mx(B((.052,.020,.009)),B((.17,.075,.030)),.5+.32*gr+.7*fib); save(n,'noyer'); relief(.4*gr+fib,'noyer',.25)
def M(n,rough,metal=0,nor=True,col=None):
    m=bpy.data.materials.new('vivre '+n)
    if col is None: b=pbr(m,f'tex/v_{n}.png',f'tex/v_{n}_n.png' if nor and os.path.exists(f'tex/v_{n}_n.png') else None,rough=rough)
    else: m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough
    b.inputs['Metallic'].default_value=metal; return m
def obj(n,V_,F,U,m):
    me=bpy.data.meshes.new(n); me.from_pydata([tuple(v) for v in V_],[],F); u=me.uv_layers.new()
    for l in me.loops: u.data[l.index].uv=U[l.vertex_index]
    for p in me.polygons:p.use_smooth=True
    me.materials.append(m); o=bpy.data.objects.new(n,me); bpy.context.collection.objects.link(o); select([o],o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT'); return o
def lathe(n,prof,m,R=40,wob=0,uv=(2,1),axis='Z',at=(0,0,0)):
    V_=[];U=[];F=[]; L=[0]
    for a,b in zip(prof,prof[1:]): L.append(L[-1]+math.dist(a,b))
    for (r,z),l in zip(prof,L):
        for k in range(R+1):
            a=TAU*k/R; p=Vector((r*math.cos(a),r*math.sin(a),z)); 
            if wob: p*=1+wob*noise.noise(p*9+Vector((3,1,at[0])))
            if axis=='Y': p=Vector((p.x,-p.z,p.y))
            V_.append(p+Vector(at)); U.append((k/R*uv[0],l/L[-1]*uv[1]))
    for i in range(len(prof)-1):
        for k in range(R): j=i*(R+1)+k; F.append((j,j+1,j+R+2,j+R+1))
    return obj(n,V_,F,U,m)
def blob(n,c,s,m,seed,rough=.25,seg=16,rot=None):
    pr=[(max(1e-4,math.sin(math.pi*i/10)),-math.cos(math.pi*i/10)) for i in range(11)]; o=lathe(n,pr,m,seg)
    q=rot or Euler([random.uniform(0,6.28) for _ in range(3)]).to_matrix()
    for v in o.data.vertices: p=v.co*(1+rough*noise.noise(v.co*1.7+Vector((seed*3.1,seed,0)))); v.co=q@Vector((p.x*s[0],p.y*s[1],p.z*s[2]))+Vector(c)
    return o
def rbox(n,sz,m,at=(0,0,0),bev=.01,wob=0):
    bpy.ops.mesh.primitive_cube_add(size=1); o=bpy.context.object; o.name=n; o.scale=sz; bpy.ops.object.transform_apply(scale=True); d=o.modifiers.new('b','BEVEL'); d.width=bev; d.segments=3; bpy.ops.object.modifier_apply(modifier='b')
    if wob:
        d=o.modifiers.new('s','SUBSURF'); d.levels=2; d.subdivision_type='SIMPLE'; bpy.ops.object.modifier_apply(modifier='s')
        for v in o.data.vertices: v.co+=v.co.normalized()*wob*noise.noise(v.co*13)
    lo=[min(v.co[i] for v in o.data.vertices) for i in range(3)]; hi=[max(v.co[i] for v in o.data.vertices) for i in range(3)]; u=o.data.uv_layers[0].data
    for p in o.data.polygons:
        a=max(range(3),key=lambda i:abs(p.normal[i]))
        for li in p.loop_indices:
            q=[(o.data.vertices[o.data.loops[li].vertex_index].co[i]-lo[i])/(hi[i]-lo[i]) for i in range(3)]
            u[li].uv=(q[1] if a==0 else q[0], q[2] if a!=2 else (.985 if p.normal.z>0 else .30)) if n=='lard' else ((q[2] if a!=2 else q[0]),q[1])
    for p in o.data.polygons:p.use_smooth=True
    for v in o.data.vertices: v.co+=Vector(at)
    o.data.materials.append(m); return o
def join(name,L):
    select(L,L[0]); bpy.ops.object.join(); o=bpy.context.object; o.name=name; o.data.name=name
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.object.mode_set(mode='OBJECT'); return o
def build():
    reset(); textures(); O=[]
    # 1 cast-iron pan of golden potatoes
    fer=M('fonte',.55,.35); T=M('tofaille',.62)
    pot=lathe('p',[(.001,-.09),(.115,-.09),(.138,-.082),(.158,.03),(.172,.088),(.181,.092),(.183,.099),(.175,.102),(.165,.095),(.150,.03),(.128,-.066),(.001,-.07)],fer,48,uv=(4,2)); L=[pot]
    for s in(-1,1):
        V_=[];U=[];F=[]
        for i in range(13):
            t=math.pi*i/12; c=Vector((s*(.165+.052*math.sin(t)),.062*math.cos(t),.068))
            for k in range(9): a=TAU*k/8; V_.append(c+Vector((s*math.sin(t)*.011*math.cos(a),math.cos(t)*.011*math.cos(a),.0085*math.sin(a)))); U.append((k/8,i/12))
        for i in range(12):
            for k in range(8): j=i*9+k; F.append((j,j+1,j+10,j+9))
        L.append(obj('a',V_,F,U,fer))
    for i in range(34):
        r=.112*math.sqrt(random.random()); a=random.uniform(0,TAU); L.append(blob('t',(r*math.cos(a),r*math.sin(a),.045+.055*(1-r/.16)+random.uniform(-.012,.02)),(.040,.030,.019),T,i,.45,12))
    O.append(join('vivre1',L))
    # 2 dry-cured sausage, tied at both ends (upright; the game tilts it)
    s=M('saucisson',.82); n=26; prof=[]
    for i in range(n+1): t=i/n; prof.append((max(.0015,.068*(1-abs(2*t-1)**7)**.5*(.94+.09*math.sin(t*9+1))),.23*(2*t-1)))
    L=[lathe('s',prof,s,32,.07,(2,2.4))]; tw=M('ficelle',.9,col=(.42,.31,.19))
    for z in(-.222,.222): L.append(lathe('f',[(.012,z-.012),(.021,z-.006),(.022,z+.006),(.012,z+.012)],tw,14)); L.append(blob('n',(0,0,z*1.09),(.011,.011,.022),tw,3,.3,10,Matrix.Identity(3)))
    O.append(join('vivre2',L))
    # 3 washed-rind Munster
    O.append(join('vivre3',[lathe('m',[(.001,-.058),(.07,-.059),(.135,-.057),(.154,-.046),(.163,-.022),(.166,.0),(.163,.024),(.153,.047),(.134,.058),(.09,.055),(.04,.053),(.001,.052)],M('munster',.5),56,.05,(3,1.6))]))
    # 4 wild bilberries with their crowns
    b=M('brimbelle',.62); L=[]
    for i in range(24):
        r=.115*math.sqrt(random.random()); a=random.uniform(0,TAU); R=random.uniform(.031,.043); c=Vector((r*math.cos(a),r*math.sin(a),.02+.055*(1-r/.13)+random.uniform(-.03,.02))); q=Euler([random.uniform(-.9,.9),random.uniform(-.9,.9),0]).to_matrix()
        o=lathe('b',[(.0008,.80),(.16,.79),(.26,.86),(.34,.985),(.42,.94),(.62,.80),(.90,.42),(1,.0),(.90,-.45),(.6,-.80),(.0008,-1)],b,14)
        for v in o.data.vertices: v.co=q@v.co*R+c
        L.append(o)
    O.append(join('vivre4',L))
    # 5 smoked bacon slab
    O.append(join('vivre5',[rbox('lard',(.29,.19,.16),M('lard',.42),(0,-.02,.03),.012,.012)]))
    # 6 fir-bud sweet in twisted cellophane
    L=[blob('c',(0,0,0),(.125,.085,.075),M('sucre',.38),2,.12,28,Matrix.Identity(3))]; pa=M('papier',.2,col=(.55,.74,.62))
    for s in(-1,1):
        V_=[];U=[];F=[];R=36
        for i,(x,r) in enumerate([(.105,.055),(.125,.017),(.15,.028),(.185,.056),(.21,.071)]):
            for k in range(R+1): a=TAU*k/R; q=r*(1+(.28 if i else 0)*math.cos(9*a+i)*(i/4)); V_.append(Vector((s*(x+(.012*math.cos(5*a) if i==4 else 0)),q*math.cos(a),q*.55*math.sin(a)))); U.append((k/R,i/4))
        for i in range(4):
            for k in range(R): j=i*(R+1)+k; F.append((j,j+1,j+R+2,j+R+1))
        L.append(obj('p',V_,F,U,pa))
    O.append(join('vivre6',L))
    # 7 bolt-action rifle, muzzle along -Y (forward in game)
    no=M('noyer',.45); ac=M('acier',.32,.85,col=(.045,.05,.056)); la=M('laiton',.3,.9,col=(.62,.40,.14)); ve=M('verre',.06,.2,col=(.01,.03,.04)); mi=M('mirabelle',.35,col=(.75,.38,.03)); L=[]
    st=[(.44,-.085,.034,.066),(.42,-.083,.036,.070),(.30,-.052,.034,.054),(.20,-.012,.026,.034),(.13,.004,.025,.031),(.06,.036,.034,.040),(-.05,.044,.037,.040),(-.22,.052,.034,.034),(-.40,.062,.028,.027),(-.47,.066,.022,.021),(-.485,.067,.006,.006)]
    V_=[];U=[];F=[];R=28; st=[(.447,-.086,.004,.02)]+st
    for i,(y,z,w,h) in enumerate(st):
        for k in range(R+1): a=TAU*k/R; c,s_=math.cos(a),math.sin(a); V_.append(Vector((w*math.copysign(abs(c)**.8,c),y,z+h*math.copysign(abs(s_)**.8,s_)))); U.append((k/R,y*1.6))
    for i in range(len(st)-1):
        for k in range(R): j=i*(R+1)+k; F.append((j,j+1,j+R+2,j+R+1))
    L.append(obj('st',V_,F,U,no))
    tube=lambda p,m,z,x=0:L.append(lathe('t',p,m,26,axis='Y',at=(x,0,z)))
    tube([(.001,-.13),(.026,-.13),(.029,-.12),(.029,.12),(.024,.15),(.021,.22),(.0165,.86),(.0165,.875),(.010,.876),(.009,.80)],ac,.105); tube([(.0165,.855),(.0195,.858),(.0195,.89),(.012,.891)],la,.105)
    tube([(.001,-.205),(.030,-.205),(.033,-.20),(.033,-.13),(.024,-.10),(.0205,-.08),(.0205,.08),(.026,.10),(.037,.16),(.037,.245),(.030,.246),(.029,.236),(.001,.234)],ac,.205); tube([(.001,-.2065),(.027,-.2065)],ve,.205); tube([(.001,.2385),(.029,.2385)],ve,.205); tube([(.033,-.19),(.035,-.188),(.035,-.172),(.033,-.17)],la,.205); tube([(.0205,-.012),(.027,-.012),(.027,.018),(.0205,.018)],ac,.205)
    L.append(lathe('tr',[(.001,0),(.014,0),(.0145,.02),(.001,.022)],ac,16,at=(0,-.003,.227)))
    for y in(-.055,.055): L.append(rbox('mo',(.03,.022,.07),ac,(0,y,.158),.004)); 
    V_=[];U=[];F=[]
    for i in range(17):
        t=math.pi*i/16; c=Vector((0,.075+.045*math.cos(t),-.012-.038*math.sin(t)))
        for k in range(7): a=TAU*k/6; V_.append(c+Vector((.007*math.cos(a),0,.0032*math.sin(a)))); U.append((0,0))
    for i in range(16):
        for k in range(6): j=i*7+k; F.append((j,j+1,j+8,j+7))
    L.append(obj('po',V_,F,U,ac)); L.append(rbox('de',(.007,.008,.032),ac,(0,.075,-.022),.002))
    L.append(blob('le',(-.048,.085,.095),(.030,.0055,.0055),ac,1,0,10,Euler((0,-.5,0)).to_matrix())); L.append(blob('bo',(-.078,.088,.078),(.0125,.0125,.0125),ac,1,0,14))
    L.append(blob('mi',(.0,.035,.137),(.020,.020,.021),mi,4,.08,16))
    O.append(join('vivre7',L)); return O
if __name__=='__main__':
    O=build(); select(O,O[0]); bpy.ops.export_scene.gltf(filepath='glb/vivres.glb',export_format='GLB',use_selection=True,export_animations=False,export_yup=True); print('EXPORT',[(o.name,len(o.data.polygons)) for o in O])
    for i,o in enumerate(O): o.location.x=(i-3)*.42; o.location.z=.15
    O[1].rotation_euler=(0,.9,0); O[6].rotation_euler=(0,0,-1.1); O[6].scale=(.5,)*3
    light(target=(0,0,.15),dist=3.4,az=0,el=28,samples=40,res=(1500,420)); shot('vivres.jpg')
