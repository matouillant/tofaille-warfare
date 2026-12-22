"""Barn or refuge, waymark posts, signposts, summit cross and cairns."""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from mobilier import *
RAY=int(os.environ.get('RAYONS',36))
def remise():
    """8.4 x 7.2 m, door on +x, centred on the origin"""
    b=Bat(17); r=b.r; W,D,H=8.4,7.2,2.9; PT=.52; TP=math.tan(PT); toit=lambda z:H+.12+(D/2-abs(z))*TP
    def assise(x0,x1,fixe,axe,h=.27,n=4):
        for k in range(n):
            q=x0-(.12 if k%2 else 0)
            while q<x1-.04:
                l=min(r.uniform(.36,.72),x1-q); l=x1-q if x1-q-l<.18 else l; y=-.28+k*h+h/2; b.bloc('gres',(q+l/2,y,fixe) if axe=='x' else (fixe,y,q+l/2),(l-.012,h-.01,.40) if axe=='x' else (.40,h-.01,l-.012),bossue=.02,teinte=.80); q+=l
    assise(-W/2-.24,W/2+.24,-D/2-.03,'x'); assise(-W/2-.24,W/2+.24,D/2+.03,'x'); assise(-D/2+.15,D/2-.15,-W/2-.03,'z'); assise(-D/2+.15,-1.25,W/2+.03,'z'); assise(1.25,D/2-.15,W/2+.03,'z')
    y0=.80
    for s in(-1,1):
        x=-W/2-.02
        while x<W/2: l=r.uniform(.17,.25); b.bois('bardage',(x+l/2,(y0+H)/2+.05,s*(D/2+.10)),(l-.007,H-y0+.1,.03),teinte=1.15,v=.2,bout=None,ch=.004); x+=l
    for s in(-1,1):
        z=-D/2-.02
        while z<D/2:
            l=r.uniform(.17,.25); zm=z+l/2; t=toit(max(abs(z),abs(z+l)))-.14; bas=y0
            if s>0 and abs(zm)<1.24: bas=2.42
            b.bois('bardage',(s*(W/2+.10),(bas+t)/2,zm),(.03,t-bas,l-.007),teinte=1.15,v=.2,bout=None,ch=.004); z+=l
    for sx in(-1,1):
        for sz in(-1,1): b.bois('poutre',(sx*(W/2-.02),1.72,sz*(D/2-.02)),(.30,2.6,.30),ch=.018,teinte=1.2)
        b.bois('poutre',(sx*(W/2+.13),H-.02,0),(.10,.2,D+.3),teinte=1.2)
    for s in(-1,1): b.bois('poutre',(W/2+.06,1.35,s*1.29),(.24,2.4,.18),ch=.015,teinte=1.2)
    b.bois('poutre',(W/2+.06,2.50,0),(.26,.24,2.95),ch=.015,teinte=1.2)
    for z in(0,-1.9,1.9): b.bois('poutre',(0,toit(z)-.16,z),(W+1.1,.18,.17),ch=.012,teinte=1.1)
    L=(D/2+.62)/math.cos(PT); top=toit(0)
    for s in(-1,1):
        d=np.array([0,-math.sin(PT),s*math.cos(PT)]); U_=(1,0,0) if np.cross((1,0,0),d)[1]<0 else (-1,0,0); o=(-W/2-.6,top-.03,0) if U_[0]>0 else (W/2+.6,top-.03,0)
        b.pan('bardage',o,U_,d,W+1.2,L,ech=2.1,pas=.8,teinte=.8); b.tuiles((-W/2-.6,top+.02,0),d,(1,0,0),L,W+1.2,teinte=.95,casse=.05,gros=2)
        for x in(-W/2-.6,W/2+.6): b.bois('poutre',(x,top-.10-L*math.sin(PT)/2,s*L*math.cos(PT)/2),(.04,.20,L),R=Rx(s*PT),teinte=1.2)
        for i in range(13): b.bois('poutre',(-W/2+.1+i*.69,toit(D/2)-.26,s*(D/2+.32)),(.09,.11,.8),R=Rx(s*PT))
    x=-W/2-.58
    while x<W/2+.5: b.cylindre('tuiles',(x+.2,top+.02,0),.135,.43,R=Rz(math.pi/2+.03),n=12,bout=None,v=.15,rep=.25); x+=.385
    x=-W/2+.2
    while x<W/2-.1: b.bois('planches',(x+.11,.0,0),(.212,.05,D-.4),teinte=.6,v=.15,bout=None,div=5); x+=.22
    b.pan('ombre',(-W/2+.2,H+.02,-D/2+.2),(1,0,0),(0,0,1),W-.4,D-.4,pas=2)
    # inside: dim, with hay and a cart wheel; one door leaf open, the other folded against the wall
    b.pan('ombre',(-W/2+.22,.0,-D/2+.2),(0,1,0),(0,0,1),H,D-.4,pas=1.5)
    for s in(-1,1): b.pan('ombre',(W/2-.2,0,D/2-.21),(-1,0,0),(0,1,0),W-.4,H,pas=1.5) if s>0 else b.pan('ombre',(-W/2+.2,0,-D/2+.21),(1,0,0),(0,1,0),W-.4,H,pas=1.5)
    for s,ang in((-1,1.12),(1,1.45)):
        c=np.array([W/2+.12,0,s*1.2]); dz=np.array([math.sin(ang),0,-s*math.cos(ang)*-1*-1]); R=Ry(0); 
        for i in range(5): p=c+dz*(.13+i*.235); b.bois('porte',(p[0],1.18,p[2]),(.035,2.25,.228),R=Ry(math.atan2(dz[0],dz[2])),v=.14,bout=None)
        m=c+dz*.6
        for y in(.35,1.95): b.bois('porte',(m[0],y,m[2]),(.075,.14,1.12),R=Ry(math.atan2(dz[0],dz[2])),bout=None); b.bois('fer',(m[0],y,m[2]),(.095,.04,.95),R=Ry(math.atan2(dz[0],dz[2])),bout=None)
    b.place(-1.2,1.75,D/2+.12,math.pi); fenetre(b,.7,.6,volets=False,fleurs=False,encadre=0,petit=2,rideaux=False); b.place(1.6,1.75,-D/2-.12,0); fenetre(b,.7,.6,volets=False,fleurs=False,encadre=0,petit=2,rideaux=False); b.place()
    buches(b,2.2,-D/2-.62,.0,.1,.0) if False else None
    b.place(-1.3,0,-D/2-.55,math.pi/2); buches(b,0,0,3.4,.62,1.25); b.place()
    return b
def poteau(b,h=1.35,r=.075,marque=True,couleur=(1.30,.055,.045)):
    """a split larch post with a chamfered top and a painted rectangle on every face"""
    q=b.r; y0=-.35; n=8
    b.bois('bois_gris',(0,(h+y0)/2,0),(r*1.75,h-y0,r*1.75),R=Ry(q.uniform(-.2,.2))@Rx(q.uniform(-.03,.03)),ch=.022,teinte=1.05,div=5); e=r*.875
    P=[(-e,h,-e),(e,h,-e),(e,h,e),(-e,h,e),(0,h+.075,0)]; 
    for i in range(4): a,c=P[i],P[(i+1)%4]; m=np.cross(np.subtract(P[4],a),np.subtract(c,a)); m=m/np.linalg.norm(m); b.add('bois_gris',[a,c,P[4]],[m]*3,[(.1,.6),(.16,.6),(.13,.66)],(.9,.9,.9),[(0,2,1)])
    if marque:
        for k in range(4): b.place(0,0,0,k*math.pi/2) if False else None
def balise():
    b=Bat(5); r=b.r; h=1.42; c=.068
    b.bois('bois_gris',(0,h/2-.2,0),(.136,h+.4,.136),ch=.020,teinte=1.0,div=6)
    P=[(-c,h,-c),(c,h,-c),(c,h,c),(-c,h,c),(0,h+.07,0)]
    for i in range(4): a,q=P[i],P[(i+1)%4]; m=np.cross(np.subtract(P[4],a),np.subtract(q,a)); m=m/np.linalg.norm(m); b.add('bois_gris',[a,q,P[4]],[m]*3,[(.1,.62),(.16,.62),(.13,.68)],(.85,.85,.85),[(0,2,1)])
    for k in range(4):                                          # brushed paint: red bar in a white frame
        A=Ry(k*math.pi/2); z=-c-.0015
        for y0,y1,x0,x1,m in((h-.33,h-.10,-.05,.05,'peint_blanc'),(h-.300,h-.130,-.05,.05,'peint_rouge')):
            zz=z-(.0008 if m=='peint_rouge' else 0); Q=[(x0,y0,zz),(x1,y0,zz),(x1,y1,zz),(x0,y1,zz)]; b.add(m,np.array(Q)@A.T,np.array([(0,0,-1)]*4)@A.T,[(0,0),(1,0),(1,1),(0,1)],(1,1,1),[(0,2,1),(0,3,2)])
    for i in range(7): a=TAU*i/7+r.uniform(-.3,.3); d=r.uniform(.12,.2); s=r.uniform(.07,.13); caillou(b,(math.cos(a)*d,-.01,math.sin(a)*d),(s,s*.7,s*.9),n=1)
    return b
def caillou(b,c,t,mat='roche',n=2,rug=.13):
    """an eroded boulder: noisy icosphere with flattened facets"""
    r=b.r; import bmesh_ico as I; V,F=I.ico(n); V=V.copy(); 
    for k in range(5): d=r.normal(size=3); d/=np.linalg.norm(d); h=r.uniform(.72,.92); q=V@d; V-=np.outer(np.clip(q-h,0,None)*.9,d)
    ph=r.uniform(0,6,6); V*=(1+rug*(np.sin(V[:,0]*3.1+ph[0])*np.cos(V[:,2]*2.7+ph[1])*.6+np.sin(V[:,1]*5.3+ph[2]+V[:,0]*4)*.3+np.sin(V@np.array([9,7,11])+ph[3])*.12))[:,None]
    T=np.array(t); N=np.zeros_like(V); W=V*T; g=np.cross(W[F[:,1]]-W[F[:,0]],W[F[:,2]]-W[F[:,0]]); [np.add.at(N,F[:,i],g) for i in range(3)]; N/=np.linalg.norm(N,axis=1,keepdims=True)
    A=Ry(r.uniform(0,6)); o=r.rand(2); W=W@A.T; N=N@A.T; ax=np.abs(N); U=np.where((ax[:,1:2]>.6),W[:,[0,2]],np.where(ax[:,:1]>ax[:,2:],W[:,[2,1]],W[:,[0,1]]))/1.3+o; b.add(mat,W+np.array(c),N,U,b.teinte(1.,.14),F)
def cairn(g):
    b=Bat(g); r=b.r; y=0
    for i,(q,h) in enumerate(((.62,.28),(.55,.24),(.44,.22),(.36,.19),(.27,.17),(.17,.15),(.10,.10))):
        k=5 if i==0 else 4 if i==1 else 3 if i<4 else 1
        for j in range(k): a=TAU*j/k+i; d=q*(.62 if k>1 else 0); s=q*(.60 if k>1 else 1.0); caillou(b,(math.cos(a)*d,y+h*.5+r.uniform(-.02,.02),math.sin(a)*d),(s*r.uniform(.9,1.15),h*.62,s*r.uniform(.85,1.1)))
        y+=h*.92
    for j in range(9): a=r.uniform(0,6.28); d=r.uniform(.6,1.0); s=r.uniform(.08,.2); caillou(b,(math.cos(a)*d,.02,math.sin(a)*d),(s,s*.65,s))
    return b
def croix():
    """summit cross on its stone base, with the col sign"""
    b=Bat(23); r=b.r
    for k,(q,h) in enumerate(((.62,.34),(.46,.30))):
        y=(-.12,.22)[k]
        for sx in(-1,1):
            for sz in(-1,1): b.bloc('gres',(sx*q/2,y+h/2,sz*q/2),(q-.01,h-.01,q-.01),bossue=.02,teinte=.8)
    b.bois('poutre',(0,2.45,0),(.26,4.0,.24),ch=.03,teinte=1.35,div=8); b.bois('poutre',(0,3.45,-.005),(2.3,.24,.22),ch=.03,teinte=1.35)
    for s in(-1,1): b.bois('poutre',(s*.42,3.07,0),(.11,.95,.12),R=Rz(-s*.78),teinte=1.25)
    for x,y in((0,3.45),(-.07,3.38),(.07,3.52)): b.cylindre('fer',(x,y,-.13),.018,.02,R=Rx(math.pi/2),n=6)
    return b
def panneau():
    """hiking signpost: three pointed boards, one name plate"""
    b=Bat(29); b.cylindre('bois_gris',(0,1.15,0),.065,2.9,n=12,m=5,irr=.03,ech=2,teinte=1.0); b.cylindre('bois_gris',(0,2.64,0),.068,.09,n=12,r2=.015,ech=2)
    for i,(y,ang,s) in enumerate(((2.30,.25,1),(2.02,-.35,-1),(1.74,1.35,1))):
        A=Ry(ang); L,h=.86,.215; x0,x1=(-.18,L) if s>0 else (-L,.18); tip=.12; pts=[(x0,-h/2),(x1-(tip if s>0 else 0),-h/2),(x1,0),(x1-(tip if s>0 else 0),h/2),(x0,h/2)] if s>0 else [(x0,0),(x0+tip,-h/2),(x1,-h/2),(x1,h/2),(x0+tip,h/2)]
        for sg in(-1,1):
            z=sg*.012-.085; Q=np.array([(x,y+v,z) for x,v in pts]); U=[(((x-x0)/(x1-x0)),1-(i+.5-v/h*.98)/4) for x,v in pts]; U=[(u if sg<0 else (1-u if False else u),v) for u,v in U]; F=[(0,j+1,j) if sg<0 else (0,j,j+1) for j in range(1,4)]; b.add('panneau' if sg<0 else 'planches',Q@A.T,np.array([(0,0,sg)]*5)@A.T,U,(1,1,1) if sg<0 else (.8,.8,.8),F)
        n=len(pts)
        for j in range(n):
            p,q=pts[j],pts[(j+1)%n]; m=np.array([q[1]-p[1],-(q[0]-p[0]),0.]); m/=np.linalg.norm(m); Q=np.array([(p[0],y+p[1],-.097),(q[0],y+q[1],-.097),(q[0],y+q[1],-.073),(p[0],y+p[1],-.073)]); f=[(0,1,2),(0,2,3)]; f=f if np.cross(Q[1]-Q[0],Q[2]-Q[0])@m>0 else [(0,2,1),(0,3,2)]; b.add('planches',Q@A.T,np.array([m]*4)@A.T,[(0,0),(.4,0),(.4,.02),(0,.02)],(.7,.7,.7),f)
        for v in(-.05,.05): b.cylindre('fer',np.array((0,y+v,-.10))@A.T,.010,.008,R=A@Rx(math.pi/2),n=6)
    h=.24; y=2.58; Q=[(-.42,y-h/2,-.099),(.42,y-h/2,-.099),(.42,y+h/2,-.099),(-.42,y+h/2,-.099)]; b.add('panneau',Q,[(0,0,-1)]*4,[(0,.002),(1,.002),(1,.248),(0,.248)],(1,1,1),[(0,2,1),(0,3,2)]); b.bois('planches',(0,y,-.083),(.84,h,.028),teinte=.8,bout=None)
    for i in range(8): a=TAU*i/8; s=b.r.uniform(.10,.18); caillou(b,(math.cos(a)*.22,.0,math.sin(a)*.22),(s,s*.7,s))
    return b
def tarte():
    """bilberry tart in its fluted crust, 56 cm across"""
    import bmesh_ico as I
    b=Bat(91); r=b.r; n=56; PR=[(.0,.0),(.225,.0),(.262,.10),(.275,.118),(.262,.128),(.243,.112),(.235,.085)]; P=[];C=[];F=[]
    for j in range(n):
        a=TAU*j/n
        for k,(q,h) in enumerate(PR): f=1+(.022*math.cos(a*28) if k in(2,3,4) else 0); g=r.uniform(.9,1.1); P.append((math.cos(a)*q*f,h+(.006*math.cos(a*28) if k in(3,4) else 0),math.sin(a)*q*f)); C.append(np.array([(.62,.36,.14),(.62,.36,.14),(.80,.50,.21),(.62,.33,.11),(.66,.36,.13),(.86,.58,.27),(.5,.25,.1)][k])*g*2)
    m=len(PR)
    for j in range(n):
        for k in range(m-1): a,c=j*m+k,((j+1)%n)*m+k; F+=[(a,a+1,c+1),(a,c+1,c)]
    P=np.array(P); N=np.zeros_like(P); F=np.array(F); g=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]); [np.add.at(N,F[:,i],g) for i in range(3)]; N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9
    if (N[3]@np.array([0,1,0]))<0: F=F[:,[0,2,1]]; N=-N
    b.add('croute',P,N,[(0,0)]*len(P),C,F); q=[(math.cos(TAU*j/n)*.237,.082,math.sin(TAU*j/n)*.237) for j in range(n)]+[(0,.088,0)]; b.add('fruit',q,[(0,1,0)]*(n+1),[(0,0)]*(n+1),(.05,.02,.10),[(n,(j+1)%n,j) for j in range(n)])
    V,G=I.ico(1)
    for i in range(210): d=.226*math.sqrt(r.rand()); a=r.uniform(0,6.28); s=r.uniform(.0095,.0135); b.add('fruit',V*s*np.array([1,.85,1])+np.array([math.cos(a)*d,.090+r.uniform(-.002,.004),math.sin(a)*d]),V,[(0,0)]*len(V),np.array([.075,.055,.20])*r.uniform(.7,1.5),G)
    for w,ang in((0,.5),(1,.5+math.pi/2)):
        for i in range(5): o=-.17+i*.085; l=2*math.sqrt(.236**2-o*o); b.bloc('pate',np.array([o,.104+.004*w,0])@Ry(ang).T,(.024,.010,l),R=Ry(ang),ch=.004,v=.10); 
    return b
def rocher(g,t,mat='roche',ech=1.):
    b=Bat(g); caillou(b,(0,0,0),t,mat=mat,n=3,rug=.17); a=b.m[mat]; a['u']=[u*ech for u in a['u']]; return b
if __name__=='__main__':
    L=dict(tarte=tarte,remise=remise,balise=balise,croix=croix,panneau=panneau,cairn1=lambda:cairn(3),cairn2=lambda:cairn(8),rocher1=lambda:rocher(41,(1,.72,.86)),rocher2=lambda:rocher(52,(.9,.6,1.1)),rocher3=lambda:rocher(67,(1.1,.8,.8)),falaise1=lambda:rocher(71,(1,1.05,.9),ech=5.5),falaise2=lambda:rocher(83,(.9,1.2,1.1),ech=5.5))
    for nom,f in L.items():
        if len(sys.argv)>1 and nom not in sys.argv[1:]: continue
        q=f(); q.verifie() if os.environ.get('V') else None; q.occlusion(rayons=RAY,plan=0); q.glb(nom+'.glb')
