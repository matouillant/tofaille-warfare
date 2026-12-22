"""Bib 24: the trail runner drawn from a photograph. Beard, back-to-front cap,
two-tone vest, bib, buff and arm sleeves, on the same skeleton and gaits as the others."""
from human import *
import build as Bd, bmesh, cv2, numpy as np
import sportifs
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
from especes import tube,catmull,flat,extra
from PIL import Image,ImageDraw,ImageFont
N='dossard24'; rs=np.random.RandomState(24)
lis=lambda a,b,x: (lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
gau=lambda x,c,s: np.exp(-((x-c)/s)**2)
lire=lambda p: cv2.imread(p).astype('f4')[...,::-1]/255
ecrire=lambda p,a: cv2.imwrite(p,(np.clip(a,0,1)*255+.5).astype('u1')[...,::-1])
flou=lambda a,s: cv2.GaussianBlur(a,(0,0),s)
def bruit(n,s): a=flou(rs.rand(n,n).astype('f4'),s); return (a-a.mean())/a.std()
# ---------------------------------------------------------------- painting
def cuire(o,mi,n):
    """Rest position of every texel, so that clothes are drawn in metres."""
    P=np.zeros((n,n,3),'f4'); vu=np.zeros((n,n),'u1'); me=o.data; uv=me.uv_layers.active.data; me.calc_loop_triangles()
    for t in me.loop_triangles:
        if t.material_index!=mi: continue
        q=np.array([[uv[l].uv[0]*n-.5,(1-uv[l].uv[1])*n-.5] for l in t.loops]); w=np.array([me.vertices[v].co for v in t.vertices])
        x0,y0=np.maximum(np.floor(q.min(0)).astype(int)-1,0); x1,y1=np.minimum(np.ceil(q.max(0)).astype(int)+2,n)
        d=(q[1,0]-q[0,0])*(q[2,1]-q[0,1])-(q[2,0]-q[0,0])*(q[1,1]-q[0,1])
        if abs(d)<1e-9 or x1<=x0 or y1<=y0: continue
        X,Y=np.meshgrid(np.arange(x0,x1),np.arange(y0,y1)); b=((X-q[0,0])*(q[2,1]-q[0,1])-(q[2,0]-q[0,0])*(Y-q[0,1]))/d; c=((q[1,0]-q[0,0])*(Y-q[0,1])-(X-q[0,0])*(q[1,1]-q[0,1]))/d; a=1-b-c
        m=(a>-.02)&(b>-.02)&(c>-.02); P[y0:y1,x0:x1][m]=(a[...,None]*w[0]+b[...,None]*w[1]+c[...,None]*w[2])[m]; vu[y0:y1,x0:x1][m]=1
    _,lab=cv2.distanceTransformWithLabels(1-vu,cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL); ids=np.zeros(lab.max()+1,int); ids[lab[vu>0]]=np.flatnonzero(vu); return P.reshape(-1,3)[ids[lab]],vu
def poils(img,poids,nb,long_,sens,teintes,ep=1.0,op=.8):
    """Thousands of single hairs, drawn where `poids` allows."""
    n=img.shape[0]; w=poids.ravel()/poids.sum(); i=rs.choice(w.size,nb,p=w); y,x=np.divmod(i,n); L=[np.zeros((n,n),'f4') for _ in teintes]
    for X,Y in zip(x,y):
        a=sens(X,Y)+rs.randn()*.32; l=long_*(.6+.8*rs.rand()); c=rs.randn()*.35; p=np.array([[X+math.cos(a+c*t)*l*t,Y+math.sin(a+c*t)*l*t] for t in(0,.35,.7,1)]); cv2.polylines(L[rs.randint(len(L))],[(p*16).astype('i4')],False,float(.55+.45*rs.rand()),1 if ep<=1 else 2,cv2.LINE_AA,4)
    for l,t in zip(L,teintes): img[:]=img*(1-op*l[...,None])+np.array(t)*op*l[...,None]
    return sum(L)
def tete(o,mi):
    n=2048; src=glob.glob(RB+'/**/Sports_Male_04/Textures/m026_head_color.tga',recursive=True)[0]
    C=np.asarray(Image.open(src).convert('RGB').resize((n,n))).astype('f4')/255; P,vu=cuire(o,mi,n); x,y,z=(P[...,k] for k in range(3)); ax=abs(x)
    face=np.zeros((n,n),'f4'); face[:int(n*.74)]=1; th=np.arctan2(ax,-(y-.005))                       # 0 = facing, pi/2 = ear
    g=flou(rs.rand(n,n).astype('f4'),1); grain=(g-flou(g,6))/g.std()
    # Forehead: bare skin up to the cap, hair cropped short behind the temples.
    lum=C.mean(2); front=face*lis(1.715,1.735,z)*(1-lis(.72,.86,th+.10*(1.775-z)/.05))
    peau=np.array([.80,.60,.50]); bas=cv2.resize(C[int(n*.165):int(n*.215),int(n*.42):int(n*.58)],(n,8)).mean(0); teint=np.median(C[int(n*.165):int(n*.215),int(n*.42):int(n*.58)].reshape(-1,3),0)
    lisse=teint*(1+.022*grain[...,None]+.02*bruit(n,14)[...,None]); k=flou(front*np.clip(lis(.62,.50,lum)+lis(1.742,1.752,z),0,1),4)[...,None]; C=C*(1-k)+lisse*k
    cheveux=face*lis(.50,.36,flou(C.mean(2),2))*np.clip(lis(.80,.95,th)*lis(1.60,1.63,z),0,1)*(1-lis(.0785,.0815,ax)*lis(1.715,1.705,z)); C*=1-(.52*flou(cheveux,2))[...,None]
    # Complexion of the photograph: fair, a little pink on the cheeks and nose.
    f=face*(1-cheveux); C*=1+f[...,None]*(np.array([1.03,.985,.965])-1); rose=f*(gau(ax,.046,.018)*gau(z,1.655,.017)+.8*gau(ax,0,.014)*gau(z,1.652,.012))*lis(-.04,-.08,y); C*=1+rose[...,None]*np.array([.035,-.045,-.04])
    creux=f*lis(-.06,-.09,y)*(gau(ax,.018,.011)*gau(z,1.690,.010)*.9+gau(ax,.036,.016)*gau(z,1.672,.006)*.75+gau(ax,.036,.018)*gau(z,1.697,.005)*.5); C*=1-(.24*creux)[...,None]*np.array([.8,1.05,1.0])
    # Beard line, from the sideburn down the cheek to the moustache.
    ligne=np.interp(th,[0,.10,.24,.42,.70,.95,1.12,1.30,1.45],[1.640,1.640,1.6325,1.620,1.614,1.630,1.664,1.71,1.75]); ben=.004*bruit(n,9)
    b=face*lis(-.007,.012,ligne-z+ben*.7)*lis(1.525,1.560,z+.10*(y+.10)*lis(.2,.9,th))*(1-lis(1.27,1.50,th+.04*bruit(n,8)))*(1-lis(.0785,.0815,ax)*lis(1.60,1.615,z))
    levres=np.sqrt((ax/.0285)**2+((z-1.6125-.0015*np.cos(ax*90))/.0098)**2); b*=np.clip(lis(.86,1.12,levres)+lis(-.095,-.07,y),0,1)
    clair=1-.62*gau(ax,.016,.009)*gau(z,1.5975,.006)*lis(-.09,-.11,y)-.50*gau(ax,0,.0055)*gau(z,1.636,.006)*lis(-.10,-.12,y); b*=clair
    dens=b*np.clip(.30+.62*lis(1.622,1.590,z)+.22*gau(z,1.628,.006)*lis(.0,.012,ax)+.12*lis(.7,1.1,th),0,1)*(1-.75*lis(1.560,1.530,z))
    C*=1-(.60*flou(dens,3))[...,None]*np.array([.88,.98,1.0])
    cx=n*.5; sens=lambda X,Y: math.pi/2+.55*np.clip((X-cx)/(n*.22),-1,1)*(1 if Y<n*.44 else .35)
    B=[(.105,.066,.050),(.075,.046,.036),(.19,.118,.082),(.045,.030,.026)]; relief=poils(C,dens**1.25,25000,15,sens,B,op=.60)
    # Straight, low, dark eyebrows.
    sc=face*lis(-.07,-.085,y)*lis(.008,.014,ax)*(1-lis(.044,.054,ax)); zl=np.interp(ax,[.010,.026,.040,.054],[1.6990,1.7030,1.7045,1.6995]); sc=sc*gau(z,zl,.0024+.0008*lis(.034,.016,ax)); C*=1-(.20*sc)[...,None]; relief+=poils(C,sc**1.4,1000,14,lambda X,Y:(-.28 if X>cx else math.pi+.28),B[:3],op=.50)
    # Short dark hair at the temples and around the ears.
    te=cheveux*lis(1.60,1.64,z); relief+=.5*poils(C,te+1e-9,9000,20,lambda X,Y:math.pi/2+(.4 if X>cx else -.4),[(.07,.048,.040),(.13,.088,.068),(.045,.032,.028)],op=.5)
    # Brown eyes.
    s=n/900; X,Y=np.meshgrid(np.arange(n),np.arange(n)); r=np.hypot(X-237*s,Y-838*s)/s; iris=(lis(18.5,16.5,r)*lis(6.5,8,r))[...,None]; L=C.mean(2,keepdims=True); C=C*(1-iris)+iris*np.clip(L*1.0,0,1)*np.array([1.05,.66,.42])
    ecrire(f'tex/{N}_head_color.png',C)
    nm=cv2.resize(lire('tex/traileur_head_normal.png'),(n//2,n//2)); h=cv2.resize(np.minimum(relief,1.2),(n//2,n//2)); nm[...,0]+=.22*(np.roll(h,1,1)-np.roll(h,-1,1)); nm[...,1]-=.22*(np.roll(h,1,0)-np.roll(h,-1,0)); ecrire(f'tex/{N}_head_normal.png',nm)
    orm=lire('tex/traileur_head_orm.png'); m=cv2.resize(np.clip(b+cheveux,0,1).astype('f4'),(512,512)); orm[...,1]=orm[...,1]*(1-m)+.78*m; ecrire(f'tex/{N}_head_orm.png',orm)
BRAS={}
def long_du_bras(P,s):
    """0 at the shoulder, 1 at the elbow, 2 at the wrist."""
    a,b,c=(np.array(BRAS[s+k]) for k in('UpperArm','Forearm','Hand')); u=((P-a)@(b-a))/((b-a)@(b-a)); v=((P-b)@(c-b))/((c-b)@(c-b)); return np.where(v>0,1+v,np.minimum(u,1))
def corps(o,mi):
    n=2048; C=lire('tex/traileur_body_color.png'); P,vu=cuire(o,mi,n); x,y,z=(P[...,k] for k in range(3)); ax=abs(x); L=C.mean(2); pli=np.clip(L/np.maximum(flou(L,26),.02),.6,1.45)
    # The base top has a darker panel: forget its outline, keep the folds.
    X,Y=np.meshgrid(np.arange(n)/n*900,np.arange(n)/n*900); q=(L<.215).astype('f4'); q=cv2.morphologyEx(q,cv2.MORPH_OPEN,np.ones((9,9))); bord=cv2.dilate(q,np.ones((13,13)))-cv2.erode(q,np.ones((13,13))); bord=flou(bord*((X>294)&(X<606)),2); w=1-bord; pli=pli*w+bord*flou(pli*w,16)/np.maximum(flou(w,16),.05); buste=(X>294)&(X<606)&(Y>38)&(Y<762); jambe=(z<.93)&~buste; t=np.where(x>0,long_du_bras(P,'L '),long_du_bras(P,'R ')); bras=(ax>.17)&(z>.7)&~buste
    maille=1+.030*(rs.rand(n,n)-.5)+.022*np.sin(X*2.2)*np.sin(Y*2.2)
    def teindre(m,c,f=1.0,d=1.5): nonlocal C; k=flou(m.astype('f4'),d)[...,None]; C=C*(1-k)+k*np.array(c)*((1+(pli-1)*f)*maille)[...,None]
    bleu,marine,noir=(.050,.385,.690),(.050,.070,.190),(.028,.028,.032)
    teindre(buste|(bras&(t<.02)),bleu,1.15)
    teindre(buste&(ax>.105+.02*(z-1))&(ax<.128+.02*(z-1))&(y<0)&(z<1.16),(.84,.88,.92))             # white side piping
    teindre(bras&(t>=.02)&(t<.52),marine); teindre(bras&(t>.80)&(t<1.90),noir)                       # sleeve, then arm warmer
    teindre(bras&(t>.80)&(t<.825),(.10,.10,.11)); teindre(bras&(t>1.875)&(t<1.90),(.10,.10,.11))
    short=jambe&(z>.625); clair=np.interp(z,[.62,.93],[1.12,.88]); teindre(short,(.165,.275,.475),1.1); C*=np.where(short,clair,1)[...,None]
    dehors=short&(ax>.135)&(z<.80); teindre(dehors&(gau(ax,.165,.05)>.0)&(y>-.012)&(y<.004)&(z<.80),(.08,.13,.26))
    teindre(jambe&(z<=.625)&(z>.540),noir); teindre(jambe&(z<=.546)&(z>.540),(.09,.09,.10))
    ch=(z<.215)&jambe; tissu=ch&(L>.0); hs=cv2.cvtColor((np.clip(C,0,1)*255).astype('u1'),cv2.COLOR_RGB2HSV)
    chaussure=((Y>778)&(X>194)&(X<345))|((Y>778)&(X>555)&(X<706))|((Y>630)&(Y<790)&(X>212)&(X<294))|((Y>630)&(Y<790)&(X>606)&(X<688))
    mil=chaussure&(L>.42); acc=chaussure&(C[...,0]>C[...,1]*1.6)&(L>.12); teindre(mil,(.36,.045,.055),1.3,1.0); teindre(acc,(.86,.20,.10),.6,1.0); teindre(chaussure&(L>.12)&(L<=.42)&~acc,(.075,.055,.060),1.2,1.0)
    soc=((Y>384)&(Y<450)&(X<272))|((Y>384)&(Y<450)&(X>628)); soc&=z<.4; teindre(soc&(z>.118),(.16,.55,.60),.8); teindre(soc&(z<=.118),noir,.8)
    ecrire(f'tex/{N}_body_color.png',C); print('chaussures',z[chaussure&(vu>0)].min(),z[chaussure&(vu>0)].max(),'chaussettes',z[soc&(vu>0)].min(),z[soc&(vu>0)].max())
    ecrire(f'tex/{N}_body_normal.png',lire('tex/traileur_body_normal.png')); ecrire(f'tex/{N}_body_orm.png',lire('tex/traileur_body_orm.png'))
def tissus():
    n=512; g=1+.05*rs.randn(n,n,1)+.03*np.sin(np.arange(n)*1.6)[None,:,None]
    def toile(nom,c): ecrire(f'tex/{N}_{nom}.png',np.array(c)*g*(1+.02*bruit(n,20))[...,None])
    toile('orange',(.93,.27,.045)); toile('sombre',(.075,.072,.080)); toile('marine',(.050,.070,.190))
    # Cap: u turns from the nape round to the nape, v runs from the button to the rim.
    W,H=1024,512; U,V=np.meshgrid((np.arange(W)+.5)/W*2-1,(np.arange(H)+.5)/H); a=U*math.pi; G=(1+.055*rs.randn(H,W)+.05*flou(rs.randn(H,W).astype('f4'),1.2))[...,None]
    d=lis(.62,.95,abs(a))[...,None]; C=(np.array([.50,.45,.475])*(1-d)+np.array([.27,.275,.31])*d)*G
    for s in(-math.pi*2/3,-math.pi/3,0,math.pi/3,math.pi*2/3,math.pi): C*=1-(.38*gau(a*np.maximum(V,.08),s*np.maximum(V,.08),.010)*lis(.02,.06,V)*(1 if s else lis(.60,.56,V)))[...,None]; C*=1-(.12*gau(abs(a-s)*np.maximum(V,.08),.035,.006)*(np.sin(V*190)>0))[...,None]
    C*=1-(.30*gau(V,.945,.004)*(np.sin(a*150)>0)+.16*gau(V,.90,.006))[...,None]
    e=np.sqrt((a/.40)**2+(np.clip(.885-V,0,1)/.30)**2)*np.where(V<.885,1,99)+np.where(V<.885,0,9); trou=lis(1.03,.97,e); bord=gau(e,1.10,.07)*(V<.9); C=C*(1-(.45*bord)[...,None]); Q=np.ones((H,W,3))*np.array([.115,.080,.066])*(1+.6*np.clip(flou(rs.randn(H,W).astype('f4'),(1.0))*2,-1,2))[...,None]; Q*=(.45+.55*lis(1.0,.55,e))[...,None]; C=C*(1-trou[...,None])+Q*trou[...,None]
    ecrire(f'tex/{N}_casquette.png',C)
    # Buff: white, with turquoise and green leaves.
    C=np.ones((256,1024,3))*np.array([.80,.83,.84]); p=(C*255).astype('u1').copy()
    for _ in range(210): c=(int(rs.randint(1024)),int(rs.randint(256))); cv2.ellipse(p,c,(int(rs.randint(10,30)),int(rs.randint(5,12))),int(rs.randint(180)),0,360,[(70,150,150),(105,165,140),(150,190,200),(60,105,115),(215,222,225)][rs.randint(5)],-1,cv2.LINE_AA)
    ecrire(f'tex/{N}_tourdecou.png',flou(p.astype('f4')/255,1.0)*(1+.04*rs.randn(256,1024,1)))
    # Bib, for a race of our own.
    im=Image.new('RGB',(768,600),(238,239,240)); D=ImageDraw.Draw(im); F=lambda s,i='BoldOblique':ImageFont.truetype(f'/usr/share/fonts/truetype/dejavu/DejaVuSans-{i}.ttf',s); D.rectangle((0,0,768,205),fill=(62,72,158)); D.text((384,82),'TOFAILLE',font=F(118),fill=(250,250,252),anchor='mm'); D.text((384,170),'TRAIL DES VOSGES',font=F(46,'Bold'),fill=(214,220,245),anchor='mm'); D.text((400,388),'24',font=F(300,'Bold'),fill=(22,22,26),anchor='mm')
    for q in((26,26),(742,26),(26,574),(742,574)): D.ellipse((q[0]-11,q[1]-11,q[0]+11,q[1]+11),fill=(150,152,158))
    I=np.asarray(im).astype('f4')/255; X,Y=np.meshgrid(np.linspace(0,1,768),np.linspace(0,1,600)); froisse=flou(rs.randn(600,768).astype('f4'),26); froisse/=froisse.std(); ecrire(f'tex/{N}_plaque.png',I*(1+.045*froisse-.05*gau(Y,.5+.05*np.sin(X*5),.03))[...,None])
# ---------------------------------------------------------------- shape
def modeler(o):
    """Longer and leaner than the base face, with a real volume of beard."""
    me=o.data; nrm=[v.normal.copy() for v in me.vertices]; tid={v for p in me.polygons if p.material_index==1 for v in p.vertices}; me.update()
    for i in tid:
        v=me.vertices[i]; c=v.co; x,y,z=c; a=abs(x); th=math.atan2(a,-(y-.005)); G=lambda q,m,s:math.exp(-((q-m)/s)**2)
        if z<1.545: continue
        av=max(0,min(1,(-y-.02)/.06)); k=1-(.075*G(z,1.630,.030)+.105*G(z,1.580,.028))*av*min(1,a/.03)-.045*G(z,1.745,.030)*av; c.x*=k
        nez=G(a,0,.013)*max(0,min(1,(-y-.105)/.02)); c.z-=.0050*nez*G(z,1.648,.014); c.y-=.0030*nez*G(z,1.652,.012)+.0022*nez*G(z,1.680,.012)
        c.x*=1-.10*nez*G(z,1.672,.014)
        ligne=np.interp(th,[0,.24,.70,1.12,1.35],[1.60,1.612,1.615,1.640,1.66]); b=max(0,min(1,(ligne-z)/.014))*max(0,min(1,(z-1.548)/.02))*max(0,min(1,(1.42-th)/.25)); c+=nrm[i]*(.0036*b); c.z-=.0030*b*G(z,1.565,.018)*av
        if z>1.735: c-=nrm[i]*.0055*min(1,(z-1.735)/.02)                       # hair pressed under the cap
    me.update()
def poids(q,o,arm,k=4,limite=None):
    """Skin weights copied from the nearest points of the body."""
    kd=KDTree(len(o.data.vertices)); [kd.insert(v.co,v.index) for v in o.data.vertices]; kd.balance(); q.vertex_groups.clear(); W={}
    for v in q.data.vertices:
        L=kd.find_n(v.co,k); s=sum(1/(d+.002) for _,_,d in L)
        for _,i,d in L:
            for e in o.data.vertices[i].groups: n=o.vertex_groups[e.group].name; W.setdefault(n,{}); W[n][v.index]=W[n].get(v.index,0)+e.weight/(d+.002)/s
    for n,D in W.items():
        if limite and n not in limite: continue
        g=q.vertex_groups.new(name=n); [g.add([i],w,'REPLACE') for i,w in D.items() if w>.004]
    q.modifiers.new('A','ARMATURE').object=arm; q.parent=arm; return q
def nappe(nom,V,m,mat,ferme=False,uv=None):
    """Grid of points, m columns wide."""
    r=len(V)//m; F=[(i*m+k,i*m+(k+1)%m,(i+1)*m+(k+1)%m,(i+1)*m+k) for i in range(r-1) for k in range(m if ferme else m-1)]; return Bd.mesh(nom,V,F,uv or [(k/(m-1),1-i/(r-1)) for i in range(r) for k in range(m)],mat)
def arbre(obs):
    V=[];F=[]
    for o in obs: s=len(V); V+=[v.co.copy() for v in o.data.vertices]; F+=[tuple(i+s for i in p.vertices) for p in o.data.polygons]
    return BVHTree.FromPolygons(V,F)
def coupe(o,arm,nom,plans,garde,off,mat,bord=None):
    """Garment cut out of the body along clean planes, so that it follows every pose."""
    me=o.data.copy(); q=bpy.data.objects.new(nom,me); bpy.context.collection.objects.link(q); [q.vertex_groups.new(name=g.name) for g in o.vertex_groups]
    bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.material_index!=0],context='FACES'); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.0004)
    for p,d in plans: bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=p,plane_no=d,dist=1e-5)
    bmesh.ops.delete(bm,geom=[f for f in bm.faces if not garde(f.calc_center_median())],context='FACES'); bm.normal_update()
    for v,n in [(v,v.normal.copy()) for v in bm.verts]: v.co+=n*off(v.co)
    r=bmesh.ops.extrude_edge_only(bm,edges=[e for e in bm.edges if e.is_boundary]); bm.normal_update()
    src=[g for g in r['geom'] if isinstance(g,bmesh.types.BMVert)]; 
    for v in src:
        w=[e.other_vert(v) for e in v.link_edges if e.other_vert(v) not in src]; n=w[0].normal if w else v.normal; v.co-=n*(bord or off(v.co)+.002)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.material_index=0; p.use_smooth=True
    me.materials.clear(); me.materials.append(mat); q.modifiers.new('A','ARMATURE').object=arm; q.parent=arm; select([q],q)
    try:bpy.ops.mesh.customdata_custom_splitnormals_clear()
    except Exception:pass
    return q
def toile(nom,rough=.85): return Bd.mat(f'{N} {nom}',f'tex/{N}_{nom}.png',rough)
def casquette(o,arm):
    T=arbre([o]); R,n=64,15; C=Vector((0,.0,1.700)); D=np.zeros((n+1,R+1)); dirs={}
    for i in range(n+1):
        for k in range(R+1):
            a=(k/R*2-1)*math.pi; zb=1.7285+.0330*math.cos(a)-.003*math.cos(2*a); r0=.096; e0=math.atan2(zb-C.z,r0 if abs(a)<.9 else r0*.98); e=math.pi/2-(math.pi/2-e0)*(i/n); d=Vector((math.sin(a)*math.cos(e),-math.cos(a)*math.cos(e),math.sin(e))); dirs[i,k]=d; h=T.ray_cast(C+d*.25,-d); D[i,k]=(h[0]-C).length if h[0] else .1
    D[0]=D[0].mean(); D[:,-1]=D[:,0]; E=D.copy()
    for _ in range(3): M=np.pad(D,((1,1),(0,0)),'edge'); M=np.concatenate([M[:,-3:-1],M,M[:,1:3]],1); M=cv2.GaussianBlur(M,(5,5),1.1); D=np.maximum(M[1:-1,2:-2],E)
    V_=[];U_=[]
    for i in range(n+1):
        for k in range(R+1): a=(k/R*2-1)*math.pi; t=i/n; V_.append(C+dirs[i,k]*(D[i,k]+.0045+.0055*math.sin(math.pi*min(1,t*1.15))**.8*(1-t*.6)+.0012*math.cos(6*a)*math.sin(math.pi*t)+.003*(1-t)**2)); U_.append((k/R,1-t))
    for t,z in((.0045,-.0005),(.0005,.0)):                                      # rim turned inwards
        for k in range(R+1): V_.append(C+dirs[n,k]*(D[n,k]+t-.002)+Vector((0,0,-.0012-z))); U_.append((k/R,.02))
    m=toile('casquette',.92); q=nappe('Casquette',V_,R+1,m,uv=U_); V_=[];U_=[]
    for f in(0,1):                                                              # peak, over the nape
        for i in range(7):
            for k in range(15): s=(k/14-.5)*2; t=i/6; b=Vector((s*.078,.095+.012*(1-s*s)-.034*s*s,1.6935+.010*s*s)); V_.append(b+Vector((-s*.010*t,.066*t*(1-.42*s*s),-.026*t-.016*s*s*(.4+.6*t)-.0032*f))); U_.append((.02+.10*k/14,.30+.35*i/6))
    a=nappe('Visière',V_[:105],15,m,uv=U_[:105]); b=nappe('Visière bas',V_[105:],15,m,uv=U_[105:]); bt=[];F=[];U=[]; top=V_and=C+Vector((0,0,D[0,0]+.0085)); tube(bt,F,U,[top+Vector((0,0,h)) for h in(-.002,.001,.0028)],lambda t:.0065*(1-t*t*.75),10); c=Bd.mesh('Bouton',bt,F,[(.01,.5)]*len(bt),m); out=[q,a,b,c]
    select(out,q); bpy.ops.object.join(); q.vertex_groups.clear(); q.vertex_groups.new(name=B+'Head').add(range(len(q.data.vertices)),1,'REPLACE'); q.modifiers.new('A','ARMATURE').object=arm; q.parent=arm; return q
def ruban(T,pts,larg,ep,axe=(0,0,1),centre=None):
    """Flat strap laid on whatever lies beneath. pts: outside points and inward directions."""
    V_=[]; ax=Vector(axe)
    for j,(p,d) in enumerate(pts):
        L=[]
        for s in(-1,-.8,.8,1):
            q=Vector(p)+ax*(s*larg/2); h=T.ray_cast(q,Vector(d).normalized()); L.append((h[0] if h[0] else q)-Vector(d).normalized()*(ep if abs(s)<1 else -.002))
        V_+=L
    return V_
def tour(T,c,axe,larg,ep,n=40,R=.35):
    ax=Vector(axe).normalized(); u=ax.orthogonal().normalized(); v=ax.cross(u); pts=[]
    for k in range(n+1): a=TAU*k/n; d=u*math.cos(a)+v*math.sin(a); pts.append((Vector(c)+d*R,-d))
    return ruban(T,pts,larg,ep,ax)
def tenue(o,arm,rig,HR,HL):
    orange,sombre,marine=toile('orange',.7),toile('sombre',.8),toile('marine'); noir=flat(N+' sangle',(.012,.012,.014),.65); blanc=flat(N+' blanc',(.62,.63,.64),.5); rouge=flat(N+' rouge',(.42,.018,.030),.55)
    V=Vector; X,Z=V((1,0,0)),V((0,0,1)); out=[]
    # Vest: black strap on his right, orange on his left, orange pack.
    def dos(c): return .010+(.040*max(0,min(1,(c.y-.03)/.07))*max(0,min(1,(1.44-c.z)/.05)) if c.y>.03 else 0)
    larg=lambda z: .058
    pl=[((s*.066,0,0),X) for s in(-1,1)]+[((s*.128,0,0),X) for s in(-1,1)]+[((s*.150,0,0),X) for s in(-1,1)]+[((0,0,h),Z) for h in(1.12,1.17,1.485)]+[((0,.0,0),V((0,1,0))),((0,.045,0),V((0,1,0)))]
    devant=lambda c,s: c.y<.045 and s*c.x>.066 and (s*c.x<.128 or (c.z<1.17 and s*c.x<.17 )) and c.z>1.12
    arriere=lambda c: c.y>=.045 and abs(c.x)<.128 and 1.12<c.z<(1.485 if abs(c.x)<.075 else 9)
    cote=lambda c: 0<=c.y<.045 and abs(c.x)>=.128 and 1.12<c.z<1.17
    d=coupe(o,arm,'Gilet gauche',pl,lambda c:devant(c,1),lambda c:.012,orange); g=coupe(o,arm,'Gilet droit',pl,lambda c:devant(c,-1),lambda c:.012,sombre); b=coupe(o,arm,'Sac',pl+[((s*.075,0,0),X) for s in(-1,1)],lambda c:arriere(c) and abs(c.x)<.075,dos,orange); f=coupe(o,arm,'Flancs',pl+[((s*.075,0,0),X) for s in(-1,1)],lambda c:(arriere(c) and abs(c.x)>=.075) or cote(c),lambda c:dos(c)-.001,sombre); out+=[d,g,b,f]
    # Sleeves.
    for s in 'LR':
        a,e=V(BRAS[s+' UpperArm']),V(BRAS[s+' Forearm']); ax=e-a; sg=1 if s=='L' else -1; out.append(coupe(o,arm,'Manche '+s,[(a+ax*.02,ax),(a+ax*.54,ax)],lambda c,a=a,ax=ax,sg=sg:.02<(c-a).dot(ax)/ax.length_squared<.54 and sg*c.x>.15,lambda c,a=a,ax=ax:.002+.013*max(0,(c-a).dot(ax)/ax.length_squared),marine,.008))
    T=arbre([o]+out); L=[]
    def pose(nom,P,m,mat,fermé=False,lim=None): q=nappe(nom,P,m,mat); L.append(poids(q,o,arm,limite=lim)); return q
    tronc=[B+k for k in('Pelvis','Spine','Spine1','Spine2')]
    pose('Sangle',ruban(T,[((x,-.5,1.335+.004*math.cos(x*25)),(0,1,0)) for x in np.linspace(-.068,.068,13)],.016,.004),4,noir,lim=tronc); pose('Boucle',ruban(T,[((x,-.5,1.339),(0,1,0)) for x in(.004,.012,.024,.032)],.024,.0085),4,blanc,lim=tronc)
    pose('Ceinture',tour(T,(0,-.02,1.095),(0,0,1),.022,.004),4,noir,lim=tronc)
    P=ruban(T,[((x,-.5,1.090),(0,1,0)) for x in np.linspace(.082,.135,6)],.066,.024); pose('Pochette',P,4,noir,lim=tronc)
    # Piping and zip along the straps.
    for x,l,m in((.078,.005,noir),(.110,.005,noir),(-.114,.004,blanc)): pose('Liseré',ruban(T,[((x,-.5,z),(0,1,0)) for z in np.linspace(1.19,1.465,14)],l,.0045,(1,0,0)),4,m,lim=tronc)
    # White drinking tube and its valve on the black strap.
    for pts,r,m in(([(-.080,1.30),(-.076,1.35),(-.082,1.392),(-.098,1.404),(-.111,1.388),(-.112,1.35)],.0042,blanc),([(-.100,1.20),(-.099,1.25),(-.098,1.285)],.017,noir),([(-.098,1.285),(-.098,1.300)],.010,blanc),([(.094,1.19),(.094,1.24),(.093,1.285)],.017,orange),([(.093,1.285),(.093,1.300)],.010,noir)):
        W=[];F=[];U=[]; Q=[]
        for x,z in pts: h=T.ray_cast(V((x,-.5,z)),V((0,1,0))); Q.append(h[0]+V((0,-r*.45,0)))
        if len(Q)>4: Q=catmull(Q,5)
        tube(W,F,U,Q,lambda t:r*(1 if r<.01 else .75+.25*math.sin(math.pi*min(1,max(0,t*.96+.02)))),8); q=Bd.mesh('Tube',W,F,U,m); L.append(poids(q,o,arm,limite=tronc))
    # Bib pinned under the belt, slightly askew.
    P=[];U=[]; c,s_=math.cos(math.radians(4)),math.sin(math.radians(4)); T2=arbre([o]); ys=[]
    for i in range(9):
        for k in range(11): u,v=(k/10-.5)*.190,(.5-i/8)*.148; x,z=-.020+u*c-v*s_,1.012+v*c+u*s_; h=T2.ray_cast(V((x,-.5,z)),V((0,1,0))); y=h[0].y if h[0] else -.10; P.append(V((x,y-.007-.0025*math.sin(i*1.3+k*.5),z))); U.append((k/10,1-i/8))
    q=nappe('Dossard',P,11,toile('plaque',.62),uv=U); L.append(poids(q,o,arm,limite=tronc)); 
    # Watch and wristbands.
    for s,t,l,m in(('L',1.80,.020,noir),('L',1.68,.022,rouge),('R',1.82,.026,noir)):
        a,b_=V(BRAS[s+' Forearm']),V(BRAS[s+' Hand']); ax=b_-a; pose('Bracelet',tour(arbre([o]),a+ax*(t-1),ax,l,.0045,24,.09),4,m,lim=[B+s+' Forearm',B+s+' Hand'])
    # Buff.
    P=[];U=[];R=48; TT=arbre([o]); cc=V((0,.004,0))
    for i in range(11):
        t=i/10
        for k in range(R+1):
            a=(k/R*2-1)*math.pi; f=(1+math.cos(a))/2; z=(1.512-.036*f)*(1-t)+(1.566-.036*f)*t; d=V((math.sin(a),-math.cos(a),0)); h=TT.ray_cast(V((0,.006-.010*t,z))+d*.3,-d); r=(h[0]-V((0,.006-.010*t,z))).length if h[0] else .07; r=min(r,.075); P.append(V((0,.006-.010*t,z))+d*(r+.0055+.0035*math.sin(math.pi*t)+.0022*math.sin(t*15+2.2*math.sin(a*2)+a)))
            U.append((k/R*1.0,t))
    q=nappe('Tour de cou',P,R+1,toile('tourdecou',.93),uv=U); L.append(poids(q,o,arm))
    out+=L+[casquette(o,arm)]
    carb=flat(N+' carbone',(.02,.022,.026),.32); mousse=flat(N+' mousse',(.05,.05,.055),.9); ps=[]
    for s_,HF in(('R',HR),('L',HL)): p=sportifs.pole((mousse,carb)); sportifs.hold(arm,rig,p,HF,s_); ps.append(p)
    # One mesh per material keeps the draw calls down.
    par={}; [par.setdefault(q.data.materials[0].name,[]).append(q) for q in out]; fin=[]
    for G in par.values(): select(G,G[0]); (bpy.ops.object.join() if len(G)>1 else 0); fin.append(G[0])
    return fin+ps
def peau(ms,_):
    o=ms[0]; me=o.data; M=next(a for a in bpy.data.objects if a.type=='ARMATURE').data.bones
    for s in 'LR':
        for k in('UpperArm','Forearm','Hand'): BRAS[f'{s} {k}']=tuple(M[f'{B}{s} {k}'].matrix_local.translation)
    if '--formes' not in sys.argv: tete(o,1); corps(o,0); tissus()
    modeler(o); sportifs.skin(ms,N)
def dossard24():
    f=Bd.frown
    def moue(rig,arm):
        f(rig,arm)
        for n in('RInnerEyebrow','LInnerEyebrow','MMiddleEyebrow'): arm.pose.bones[B+n].location*=.45
        for n,v in(('RMouthCorner',(.0,.001,.0012)),('LMouthCorner',(.001,.001,.0026))): arm.pose.bones[B+n].location=rig.rest[B+n].to_3x3().inverted()@Vector(v)
    Bd.frown=moue; p=sportifs.traileur
    try: return sportifs.traileur(nom=N,peau=peau,tenue=tenue)
    finally: Bd.frown=f
if __name__=='__main__':
    # Preview: python dossard24.py [--formes]
    reset(); r=dossard24(); arm,ms,rig,A=r; fs=[]; print([ (m.name,len(m.data.polygons)) for m in ms])
    if arm.animation_data: [arm.animation_data.nla_tracks.remove(t) for t in list(arm.animation_data.nla_tracks)]
    show(rig,A['attente'][0]); H=rig.fk(A['attente'][0])[B+'Head'].translation
    for az in(18,0,90,180): light(target=(H.x,H.y-.02,H.z+.075),dist=1.0,az=az,el=0,samples=14,res=(560,640)); f=f'/tmp/d{az}.jpg'; shot(f); fs.append(f)
    for az in(15,-60,180): light(target=(0,0,.95),dist=3.4,az=az,el=0,samples=14,res=(560,640)); f=f'/tmp/e{az}.jpg'; shot(f); fs.append(f)
    show(rig,A['course'][5]); light(target=(0,0,.95),dist=3.4,az=25,el=0,samples=14,res=(560,640)); shot('/tmp/e_c.jpg'); fs.append('/tmp/e_c.jpg'); sheet(fs,'d24.jpg',4)
