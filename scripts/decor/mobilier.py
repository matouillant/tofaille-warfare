"""Shared carpentry: windows, shutters, flower boxes, furniture, logs."""
from kit import *
VERT=np.array([.30,.42,.33]); ROUGE=np.array([.62,.20,.16])
def geranium(b,c,l,p=.17,densite=1.):
    r=b.r; c=np.array(c,float)
    for i in range(int(150*l*densite)):
        q=c+np.array([r.uniform(-l/2,l/2),r.uniform(-.02,.17)*1.,r.uniform(-p,p*.7)]); q[1]-=max(0,-(q[2]-c[2]))*.45; R=r.uniform(.018,.036); n=np.array([r.uniform(-.7,.7),r.uniform(.45,1),r.uniform(-1.1,.3)]); n/=np.linalg.norm(n); t=np.cross(n,(1,0,0)); t/=np.linalg.norm(t); w=np.cross(n,t); P=[q-n*.007]; 
        for j in range(8): a=TAU*j/8; e=R*(1+.16*math.cos(4*a)); P.append(q+(t*math.cos(a)+w*math.sin(a))*e)
        g=r.uniform(.55,1.15)*(.55+.45*min(1,(q[1]-c[1]+.06)/.16)); b.add('plante',P,[n]*9,[(0,0)]*9,np.array([[.16,.27,.075]]+[[.21,.36,.10]]*8)*g*2,[(0,j+1,(j+1)%8+1) if np.cross(P[2]-P[1],P[3]-P[1])@n>0 else (0,(j+1)%8+1,j+1) for j in range(8)])
    for i in range(int(17*l*densite)):
        q=c+np.array([r.uniform(-l/2,l/2),r.uniform(.12,.27),r.uniform(-p*1.1,p*.5)]); rouge=np.array([.78,.045,.035]) if r.rand()<.8 else np.array([.85,.22,.32])
        for j in range(r.randint(7,13)):
            d=r.normal(size=3); d[1]=abs(d[1]); d/=np.linalg.norm(d); o=q+d*r.uniform(.018,.034); t=np.cross(d,(0,0,1)); t/=np.linalg.norm(t)+1e-9; w=np.cross(d,t); P=[o];C=[rouge*.45]
            for a in range(5): x=TAU*a/5; P.append(o+(t*math.cos(x)+w*math.sin(x))*.0165+d*.004); C.append(rouge*r.uniform(.75,1.15))
            b.add('plante',P,[d]*6,[(0,0)]*6,np.array(C)*2,[(0,a+1,(a+1)%5+1) if np.cross(P[2]-P[1],P[3]-P[1])@d>0 else (0,(a+1)%5+1,a+1) for a in range(5)])
        b.cylindre('plante',(q[0],(q[1]+c[1])/2,q[2]),.003,q[1]-c[1],n=4,bout=None,teinte=.3)
def rideau(b,x0,x1,y0,y1,z,ouvert=.35,couleur=(1.5,1.4,1.2)):
    n=18; P=[];N=[];C=[];F=[]
    for i in range(n+1):
        t=i/n
        for j in range(5):
            v=j/4; pince=1-ouvert*math.sin(math.pi*min(1,v*1.1))**2*1.0; x=x0+(x1-x0)*t*pince; f=math.sin(t*TAU*4.5)*.022; P.append((x,y1-(y1-y0)*v,z+f)); N.append((-math.cos(t*TAU*4.5)*.6*(1 if x1>x0 else -1),0,-1)); C.append(np.array(couleur)*(.82+.18*math.sin(t*TAU*4.5+2.6)))
    for i in range(n):
        for j in range(4): k=i*5+j; f=[(k,k+1,k+6),(k,k+6,k+5)]; F+=f if x1<x0 else [(a,c,b_) for a,b_,c in f]
    N=np.array(N); N/=np.linalg.norm(N,axis=1,keepdims=True); b.add('uni',P,N,[(0,0)]*len(P),C,F)
def fenetre(b,w=1.05,h=1.23,volets=True,fleurs=True,encadre=.17,mat='menuiserie',teinte=(1.25,1.2,1.08),rideaux=True,petit=3,epais=.45):
    """local frame: centre of the opening on the outer face, looking out along -z"""
    e=encadre; r=b.r
    if e:
        b.bloc('gres',(0,-h/2-.07,.13),(w+2*e+.10,.14,epais),bossue=.004); lt=[(-1,.33),(0,.34),(1,.33)]
        for i,(k,f) in enumerate(lt): b.bloc('gres',(k*(w+2*e)*.335,h/2+.10,.17),((w+2*e)*f-.006,.20 if k else .235,epais-.02),bossue=.004)
        for s in(-1,1):
            y=-h/2
            for i,q in enumerate((.36,.30,.34)): 
                q=q*h; l=e+(.09 if i%2 else -.01); b.bloc('gres',(s*(w/2+l/2),y+q/2,.17),(l,q-.006,epais-.02),bossue=.004); y+=q
    f=.055; t=np.array(teinte); B=lambda c,s_,**k:b.bois(mat,c,s_,ch=.005,v=.04,bout=None,**k)
    for s in(-1,1): B((s*(w/2-f/2),0,.17),(f,h,.08)); B((0,s*(h/2-f/2),.17),(w,f,.08)); 
    for s in(-1,1):
        cx=s*(w/4-.004); cw=w/2-f-.004
        for q in(-1,1): B((cx+q*(cw/2-.022),0,.155),(.044,h-2*f,.05)); B((cx,q*(h/2-f-.022),.155),(cw,.044,.05))
        for i in range(1,petit): B((cx,-h/2+f+(h-2*f)*i/petit,.150),(cw,.022,.03))
    B((0,0,.135),(.045,h-2*f,.03)); b.cylindre('fer',(.03,-.05,.11),.006,.11,n=6,bout=None)
    b.add('vitre',[(-w/2,-h/2,.165),(w/2,-h/2,.165),(w/2,h/2,.165),(-w/2,h/2,.165)],[(0,0,-1)]*4,[(0,0),(1,0),(1,1),(0,1)],(1,1,1),[(0,2,1),(0,3,2)])
    if rideaux:
        rideau(b,-w/2,-.01,-h/2,h/2,.27); rideau(b,w/2,.01,-h/2,h/2,.27)
    if volets:
        lw=.262
        for s in(-1,1):
            for c in(0,1):
                z=-.035-.034*c; x=s*(w/2+e+lw/2+.012)
                for i in range(2): b.bois('volet',(x+(i-.5)*lw*.5,0,z),(lw/2-.003,h+.06,.026),ch=.004,v=.07,bout=None)
            for y in(-.38*h,.38*h): b.bois('volet',(x,y,z-.022),(lw-.02,.085,.02),ch=.004,bout=None); b.bois('fer',(x-s*.03,y,z-.036),(lw*.95,.03,.008),ch=.002,bout=None)
            b.bois('volet',(x,0,z-.021),(.075,h*.72,.018),R=Rz(s*.17),ch=.004,bout=None); b.cylindre('fer',(s*(w/2+e+.01),-.38*h,-.03),.012,.10,n=6); b.cylindre('fer',(s*(w/2+e+.01),.38*h,-.03),.012,.10,n=6)
    if fleurs:
        y=-h/2-.06; l=w+.06
        b.bois('bardage',(0,y-.02,-.27),(l,.17,.022)); b.bois('bardage',(0,y-.02,-.08),(l,.17,.022)); b.bois('bardage',(0,y-.10,-.175),(l,.02,.18))
        for s in(-1,1): b.bois('bardage',(s*(l/2-.012),y-.02,-.175),(.022,.17,.17)); b.bois('fer',(s*l*.36,y-.13,-.13),(.022,.022,.30)); b.bois('fer',(s*l*.36,y-.20,-.05),(.022,.18,.02),R=Rx(-.6))
        b.pan('uni',(-l/2,y+.045,-.26),(0,0,1),(1,0,0),.17,l,teinte=.10); geranium(b,(0,y+.05,-.19),l-.04)
def table(b,x,z,l=2.,ry=0.):
    b.place(x,0,z,ry)
    for i in(-1,0,1): b.bois('table',(0,.775,i*.205),(l,.045,.20),ch=.008,v=.08)
    for s in(-1,1):
        for q in(-1,1): b.bois('table',(s*l*.36,.38,q*.19),(.07,.78,.07),R=Rx(q*.20))
        b.bois('table',(s*l*.36,.70,0),(.07,.07,.56)); b.bois('table',(s*l*.36,.22,0),(.05,.06,.52))
    b.bois('table',(0,.23,0),(l*.72,.05,.09))
    for q in(-1,1):
        b.bois('table',(0,.44,q*.48),(l*.95,.04,.22),ch=.008,v=.08)
        for s in(-1,1): b.bois('table',(s*l*.36,.21,q*.48),(.05,.42,.18))
    r=b.r
    for k in range(4):
        px,pz=(-.7+.46*k+r.uniform(-.05,.05)),(.17 if k%2 else -.17); b.cylindre('uni',(px,.803,pz),.10,.012,n=18,r2=.118,teinte=1.55,v=.03,bout='uni'); 
        if r.rand()<.6: b.cylindre('uni',(px+.17,.845,pz*.4),.033,.09,n=12,r2=.036,teinte=.9,bout='uni')
    b.cylindre('uni',(r.uniform(-.2,.2),.88,0),.062,.17,n=14,r2=.045,teinte=.62,bout='uni'); b.place()
def tonneau(b,x,z,y=0.,r=.29,h=.82):
    n=18
    for i in range(n):
        a=TAU*i/n; t=b.teinte(.85,.12); P=[];N=[];U=[];F=[]; w=TAU/n*.485; u0=b.r.rand(); bd=BANDES['bardage'][b.r.randint(12)]
        for j in range(7):
            q=j/6; R=r*(.86+.14*math.sin(math.pi*q)); 
            for s in(-1,1): P.append((x+math.cos(a+s*w)*R,y+q*h,z+math.sin(a+s*w)*R)); N.append((math.cos(a),0,math.sin(a))); U.append((u0+q*h/2,1-bd[0 if s<0 else 1]/1024))
        for j in range(6): k=2*j; F+=[(k,k+2,k+3),(k,k+3,k+1)]
        b.add('bardage',P,N,U,t,F)
    for q in(.08,.27,.73,.92): b.cylindre('fer',(x,y+q*h,z),r*(.875+.14*math.sin(math.pi*q))+.004,.04,n=20,bout=None)
    b.cylindre('bardage',(x,y+h-.03,z),r*.86,.02,n=18,bout='bout')
def buches(b,x,z,l,prof,haut,sens='x',y=0.):
    """cord of split firewood; logs lie along x"""
    r=b.r; yy=y+.07; k=0
    while yy<y+haut:
        zz=z-l/2+(.06 if k%2 else 0)
        while zz<z+l/2:
            q=r.uniform(.048,.085); R=Rx(r.uniform(0,6))@Rz(math.pi/2); n=6 if r.rand()<.5 else 9; b.cylindre('ecorce',(x+r.uniform(-.03,.03),yy+r.uniform(-.012,.012),zz+q),q,prof*r.uniform(.92,1),R=R,n=n,irr=.10,ech=1.2,rep=.3); zz+=2*q*.97
        yy+=.118; k+=1
def rondin(b,c,r,l,R=None,mat='ecorce'): b.cylindre(mat,c,r,l,R=Rz(math.pi/2) if R is None else R,n=16,m=3,irr=.035,r2=r*b.r.uniform(.88,.99),ech=1.6,rep=1.)
