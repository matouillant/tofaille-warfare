"""The farm-inn of the clearing."""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from mobilier import *
b=Bat(7); r=b.r; PT=.4271; TP=math.tan(PT); toit=lambda x:6.2-abs(x)*TP
XE,ZA,ZR=5.725,6.775,15.225
# --- walls
fen=[(s*x,1.9) for s in(-1,1) for x in(2.4,4.3)]; W,H=1.05,1.23
tr=[(XE-x-W/2,y-H/2,XE-x+W/2,y+H/2) for x,y in fen]+[(XE-1.3,0,XE+1.3,2.42)]
b.pan('crepi',(XE,0,ZA),(-1,0,0),(0,1,0),2*XE,3.75,ech=2.6,trous=tr,teinte=1.)
ti=[(5.275+x-W/2-.1,y-H/2-.1,5.275+x+W/2+.1,y+H/2+.05) for x,y in fen]+[(5.275-1.3,0,5.275+1.3,2.42)]
b.pan('crepi',(-5.275,0,7.225),(1,0,0),(0,1,0),10.55,3.7,ech=2.6,trous=ti,teinte=.92)
b.pan('crepi',(-XE,0,ZR),(1,0,0),(0,1,0),2*XE,3.75,ech=2.6); b.pan('crepi',(5.275,0,14.775),(-1,0,0),(0,1,0),10.55,3.7,ech=2.6,teinte=.92)
fc=[(9.2,1.95),(12.6,1.95)]; w2,h2=.82,1.0
for s in(-1,1):
    t2=[(z-ZA-w2/2,y-h2/2,z-ZA+w2/2,y+h2/2) for z,y in fc] if s<0 else [(ZR-z-w2/2,y-h2/2,ZR-z+w2/2,y+h2/2) for z,y in fc]
    if s<0: b.pan('crepi',(-XE,0,ZR),(0,0,-1),(0,1,0),ZR-ZA,3.75,ech=2.6,trous=[(ZR-z-w2/2,y-h2/2,ZR-z+w2/2,y+h2/2) for z,y in fc]); b.pan('crepi',(-5.275,0,7.225),(0,0,1),(0,1,0),7.55,3.7,ech=2.6,teinte=.92,trous=[(z-7.225-w2/2-.08,y-h2/2-.08,z-7.225+w2/2+.08,y+h2/2+.05) for z,y in fc])
    else: b.pan('crepi',(XE,0,ZA),(0,0,1),(0,1,0),ZR-ZA,3.75,ech=2.6,trous=[(z-ZA-w2/2,y-h2/2,z-ZA+w2/2,y+h2/2) for z,y in fc]); b.pan('crepi',(5.275,0,14.775),(0,0,-1),(0,1,0),7.55,3.7,ech=2.6,teinte=.92,trous=[(14.775-z-w2/2-.08,y-h2/2-.08,14.775-z+w2/2+.08,y+h2/2+.05) for z,y in fc])
def rang(x0,x1,fixe,axe,sg,y,h,ep=.10):
    q=x0
    while q<x1-.05:
        l=min(r.uniform(.42,.78),x1-q); l=x1-q if x1-q-l<.2 else l; c=(q+l/2,y+h/2,fixe) if axe=='x' else (fixe,y+h/2,q+l/2); t=(l-.012,h-.012,ep) if axe=='x' else (ep,h-.012,l-.012); b.bloc('gres',c,t,bossue=.012,teinte=.9); q+=l
for x0,x1 in((-XE-.04,-1.62),(1.62,XE+.04)): 
    for k in(0,1): rang(x0,x1,ZA-.02,'x',-1,k*.27,.27)
for k in(0,1): rang(-XE,XE,ZR+.02,'x',1,k*.27,.27); rang(ZA,ZR,XE+.02,'z',1,k*.27,.27); rang(ZA,ZR,-XE-.02,'z',-1,k*.27,.27)
for sx in(-1,1):                                            # sandstone quoins
    for z,sz in((ZA,1),(ZR,-1)):
        y=.54; k=0
        while y<3.55: h=r.uniform(.30,.38); h=min(h,3.62-y); a,c=(.62,.34) if k%2 else (.34,.62); b.bloc('gres',(sx*(XE+.018-a/2),y+h/2,z+sz*(c/2-.018)),(a,h-.012,c),bossue=.010); y+=h; k+=1
for s in(-1,1):                                             # door posts and lintel in dressed stone
    y=0
    for i,h in enumerate((.52,.46,.55,.44,.46)): l=.34 if i%2 else .27; b.bloc('gres',(s*(1.3+l/2),y+h/2,ZA+.16),(l,h-.01,.46),bossue=.006); y+=h
for k,l in((-1,1.06),(0,.92),(1,1.06)): b.bloc('gres',(k*.985,2.60,ZA+.15),(l,.34 if k else .40,.48),bossue=.006)
b.bloc('gres',(0,.05,ZA-.12),(2.9,.12,.62),bossue=.004,teinte=.85); b.bloc('gres',(0,.02,ZA-.62),(3.3,.07,.42),bossue=.004,teinte=.8)
for x,y in fen: b.place(x,y,ZA); fenetre(b); 
for z,y in fc:
    b.place(XE,y,z,-math.pi/2); fenetre(b,w2,h2,fleurs=False,petit=2); b.place(-XE,y,z,math.pi/2); fenetre(b,w2,h2,fleurs=False,petit=2)
b.place()
# open door leaves folded back inside
for s in(-1,1):
    b.place(s*1.32,0,7.30,s*(-math.pi/2+.16) if s>0 else math.pi/2-.16)
    for i in range(6): b.bois('porte',((-s)*(.10+i*.2) if s>0 else (.10+i*.2),1.2,0),(.197,2.36,.045),v=.10,bout=None)
    for y in(.35,1.2,2.05): b.bois('porte',((-s)*.6 if s>0 else .6,y,-.035),(1.16,.15,.03)); b.bois('fer',((-s)*.45 if s>0 else .45,y,-.055),(.9,.045,.008))
b.place()
# --- timber gables
for z,sg in((ZA,-1),(ZR,1)):
    x=-XE-.02; q=0; zf=z+sg*.03
    while x<XE:
        l=r.uniform(.16,.235); xm=x+l/2; top=toit(max(abs(x),abs(x+l)))-.10; bas=3.70
        if abs(xm)<.50: segs=[(4.98,top)] 
        else: segs=[(bas,top)]
        if abs(xm)<.50: segs.append((bas,3.86))
        for a,c in segs:
            if c-a>.06: b.bois('bardage',(xm,(a+c)/2,zf),(l-.006,c-a,.028),ch=.004,v=.17,bout=None); b.bois('bardage',(x+l,(a+min(c,toit(abs(x+l))-.1))/2,zf+sg*.022),(.045,max(.05,min(c,toit(abs(x+l))-.1)-a),.018),ch=.003,v=.15,bout=None)
        x+=l
    b.bois('poutre',(0,3.68,z+sg*.06),(2*XE+.36,.22,.24),ch=.012); b.bois('poutre',(0,5.03,z+sg*.075),(1.25,.11,.10))
    for s in(-1,1): b.bois('poutre',(s*.555,4.42,z+sg*.075),(.11,1.12,.10)); b.bois('poutre',(s*2.95,toit(2.95)-.62,z+sg*.09),(.15,1.7,.12)) if False else None
    b.bois('poutre',(0,3.85,z+sg*.09),(1.25,.07,.16))
    for s in(-1,1): b.bois('poutre',(s*3.17,toit(3.17)-.02,z+sg*.42),(2*3.42,.24,.04),R=Rz(-s*PT),v=.08)       # barge boards
    b.place(0,4.42,z-(.05 if sg<0 else -.05),0 if sg<0 else math.pi); fenetre(b,.98,1.06,volets=False,fleurs=(sg<0),encadre=0,petit=2); b.place()
for x in(0,-2.9,2.9,-5.55,5.55): b.bois('poutre',(x,toit(x)-.20,11),(.18,.20,9.55),ch=.012)
for i in range(13):                                          # rafter tails
    z=7.05+i*.66
    for s in(-1,1): b.bois('poutre',(s*5.95,toit(5.95)-.115,z),(.95,.13,.09),R=Rz(-s*PT))
# --- roof
L=6.27/math.cos(PT)
for s in(-1,1):
    d=np.array([s*math.cos(PT),-math.sin(PT),0]); b.pan('bardage',(0,6.13,6.33) if s>0 else (0,6.13,15.67),(0,0,1) if s>0 else (0,0,-1),d,9.34,L,ech=2.1,pas=1.2,teinte=.75) if False else None
    U_,V_=((0,0,1),d); n=np.cross(U_,V_); 
    if n[1]>0: U_,o=(0,0,-1),(0,6.12,15.67)
    else: o=(0,6.12,6.33)
    b.pan('bardage',o,U_,d,9.34,L,ech=2.1,pas=.7,teinte=.7); b.tuiles((0,6.17,6.33),d,(0,0,1),L,9.34)
    b.bois('poutre',(s*6.24,toit(6.24)-.03,11),(.03,.17,9.4)); 
    P=[];N=[];C=[];F=[]                                      # zinc half-round gutter
    for i in range(2):
        for j in range(9): a=math.pi*j/8; P.append((s*(6.36+.075*math.cos(a)),toit(6.24)-.03-.075*math.sin(a),6.33+9.34*i)); N.append((math.cos(a)*s,-math.sin(a),0))
    for j in range(8): F+=[(j,j+1,j+10),(j,j+10,j+9)]; F+=[(j,j+10,j+1),(j,j+9,j+10)]
    b.add('zinc',P,N,[(0,0)]*18,(1,1,1),F); b.cylindre('zinc',(s*(XE+.10),1.72,ZR-.3),.045,3.3,n=10,bout=None); b.cylindre('zinc',(s*(XE+.36),toit(6.24)-.30,ZR-.3),.045,.75,R=Rz(-s*1.02),n=10,bout=None)
z=6.35
while z<15.6: b.cylindre('tuiles',(0,6.165,z+.2),.135,.43,R=Rx(math.pi/2+.03),n=12,bout=None,v=.15,teinte=.95,rep=.25); z+=.385
# --- chimney
for k in range(8):
    y=5.05+k*.27; 
    for i,(dx,dz,sx,sz) in enumerate(((-.24,-.31,.46,.28),(.25,-.31,.44,.28),(-.24,.31,.46,.28),(.25,.31,.44,.28),(-.33,0,.28,.33),(.33,0,.28,.33))): b.bloc('gres',(3+dx*(1 if k%2 else -1),y+.135,12+dz),(sx,.262,sz),bossue=.012,teinte=.82)
b.bloc('gres',(3,7.27,12),(1.16,.11,1.10),teinte=.8); b.cylindre('uni',(3,7.52,12),.13,.40,n=16,r2=.11,teinte=(.62),bout='uni')
# --- lanterns, sign, fittings
for s in(-1,1):
    x=s*1.86; b.bois('fer',(x,2.93,ZA-.03),(.05,.26,.015)); b.bois('fer',(x,3.0,ZA-.22),(.018,.018,.40)); b.bois('fer',(x,2.90,ZA-.15),(.014,.30,.014),R=Rx(-.85)); y,z=2.70,ZA-.38
    b.cylindre('fer',(x,y+.24,z),.008,.10,n=6,bout=None); b.cylindre('fer',(x,y+.165,z),.125,.075,n=6,r2=.035); b.cylindre('fer',(x,y-.145,z),.085,.022,n=6); b.cylindre('lumiere',(x,y-.03,z),.028,.15,n=8,bout='lumiere')
    for i in range(6): a=TAU*i/6; b.bois('fer',(x+math.cos(a)*.094,y,z+math.sin(a)*.094),(.011,.27,.011),R=I3)
    b.cylindre('vitre',(x,y,z),.088,.26,n=6,bout=None)
E_=[(-1.95,3.02),(1.95,3.02),(1.95,3.60),(-1.95,3.60)]; ze=ZA-.17
b.add('enseigne',[(x,y,ze) for x,y in E_],[(0,0,-1)]*4,[(0,0),(1,0),(1,1),(0,1)],(1.8,1.8,1.8),[(0,2,1),(0,3,2)])
b.bois('poutre',(0,3.31,ZA-.13),(3.98,.62,.06),ch=.012); 
for y in(3.63,2.99): b.bois('poutre',(0,y,ZA-.165),(4.06,.07,.11))
for s in(-1,1): b.bois('poutre',(s*1.99,3.31,ZA-.165),(.07,.70,.11)); b.bois('fer',(s*1.2,3.66,ZA-.10),(.03,.12,.2))
b.bois('fer',(-1.80,1.35,ZA-.02),(.02,.02,.02))
# bench, bucket and barrel along the front
for x in(-3.35,3.35): b.bois('planches',(x,.44,ZA-.24),(1.6,.05,.30),teinte=.8); [b.bois('planches',(x+q*.6,.21,ZA-.24),(.07,.42,.26),teinte=.7) for q in(-1,1)]
tonneau(b,5.95,6.35,r=.27,h=.78)
# --- interior
b.pan('parquet',(-5.275,.085,6.86),(0,0,1),(1,0,0),7.915,10.55,ech=2.2,teinte=.62)
for i in range(8): b.bois('poutre',(0,3.52,7.75+i*.93),(10.6,.24,.19),ch=.012)
b.pan('bardage',(-5.275,3.66,7.225),(1,0,0),(0,0,1),10.55,7.55,ech=2.1,teinte=.8)
for s in(-1,1):
    for i in range(3): table(b,s*3.4,10+i*1.5)
    for i in range(12): 
        for z in(8.2,):pass
    for z0,z1 in((7.25,14.75),):                              # wainscot
        q=z0
        while q<z1: b.bois('bardage',(s*5.25,.55,q+.09),(.022,1.0,.178),ch=.003,v=.12,bout=None); q+=.181
        b.bois('poutre',(s*5.235,1.07,11),(.06,.05,7.5))
# fireplace
for s in(-1,1):
    for k in range(4): b.bloc('gres',(s*.98,.14+k*.29,14.42),(.36 if k%2 else .32,.28,.70),bossue=.012)
b.bois('poutre',(0,1.42,14.22),(2.6,.28,.34),ch=.02); b.bloc('gres',(0,.07,14.2),(2.2,.10,1.0),bossue=.006,teinte=.7)
b.pan('uni',(.82,.1,14.74),(-1,0,0),(0,1,0),1.64,1.2,teinte=.09)
P=[(-1.2,1.56,14.05),(1.2,1.56,14.05),(.62,3.45,14.42),(-.62,3.45,14.42)]; n=unit=np.cross(np.subtract(P[2],P[0]),np.subtract(P[1],P[0])); n=n/np.linalg.norm(n); n=n if n[2]<0 else -n
b.add('crepi',P,[n]*4,[(0,0),(.9,0),(.7,.75),(.2,.75)],(.86,.84,.80),[(0,2,1),(0,3,2)])
for s in(-1,1): Q=[(s*1.2,1.56,14.05),(s*1.2,1.56,14.77),(s*.62,3.45,14.77),(s*.62,3.45,14.42)]; b.add('crepi',Q,[(s*.95,.3,0)]*4,[(0,0),(.3,0),(.3,.75),(.1,.75)],(.7,.69,.66),[(0,1,2),(0,2,3)] if np.cross(np.subtract(Q[1],Q[0]),np.subtract(Q[2],Q[0]))[0]*s>0 else [(0,2,1),(0,3,2)])
for i,(x,a) in enumerate(((-.22,.3),(.18,-.35),(0,.05))): b.cylindre('ecorce',(x,.22+.10*(i==2),14.40),.065,.75,R=Ry(a)@Rz(math.pi/2),n=9,irr=.08)
for i in range(34): b.bloc('braise',(r.uniform(-.42,.42),.14+r.uniform(0,.05),14.42+r.uniform(-.14,.14)),(.06,.045,.06),R=Ry(r.uniform(0,3)))
for i in range(5): x=-.9+i*.45; b.cylindre('uni',(x,1.60,14.18),.05,.10,n=12,r2=.06,teinte=[1.5,.7,1.2,.55,1.4][i],bout='uni')
# dresser with plates, barrels in the corner
b.bois('table',(-4.2,.45,14.48),(1.7,.85,.46),ch=.012); b.bois('table',(-4.2,.89,14.46),(1.8,.04,.52))
for y in(1.35,1.75,2.15): b.bois('table',(-4.2,y,14.62),(1.7,.03,.22)); [b.cylindre('uni',(-4.85+k*.26,y+.125,14.68),.105,.014,R=Rx(math.pi/2-.15),n=18,teinte=1.5 if (k+int(y*10))%3 else .75,v=.05,bout='uni') for k in range(6)]
for s in(-1,1): b.bois('table',(-4.2+s*.86,1.6,14.62),(.04,1.4,.24))
for x,z in((4.75,14.35),(4.12,14.42)): tonneau(b,x,z,y=.09)
tonneau(b,4.45,14.38,y=.93,r=.24,h=.62)
# --- outside: cord wood, fences, cobbles
buches(b,-6.67,13,1.75,.98,1.42)
for q in(-1,1): b.bois('planches',(-6.67,.75,13+q*.93),(.07,1.55,.07),teinte=.7)
for s in(-1,1):
    for i in range(9):
        x=s*(8+i*1.4)+r.uniform(-.03,.03); q=r.uniform(.055,.075); b.cylindre('bois_gris',(x,.58+r.uniform(-.03,.03),6),q,1.24,R=Rz(r.uniform(-.05,.05))@Rx(r.uniform(-.05,.05)),n=9,irr=.06,r2=q*.9,ech=2)
        if i<8:
            for y in(.42,.90): b.cylindre('bois_gris',(x+s*.7,y+r.uniform(-.03,.03),5.93),.042,1.62,R=Rz(math.pi/2+r.uniform(-.045,.045)),n=8,irr=.10,r2=.035,ech=2)
n=60; X=np.linspace(-6.15,6.15,n+1); Zs=[6.75,6.2,5.7,5.25]; P=[];U=[];C=[];F=[]
for x in X:
    e=.32*math.sin(x*2.1)+.18*math.sin(x*5.3+1)+(.9 if abs(x)<1.7 else 0)*max(0,1-abs(x)/1.7)
    for j,z in enumerate(Zs): zz=z-(e if j==3 else e*.5 if j==2 else 0); P.append((x,(.045,.042,.036,-.012)[j],zz)); U.append((x/2.0,zz/2.0)); C.append((.72,.70,.66) if j<3 else (.5,.48,.42))
for i in range(n):
    for j in range(3): k=i*4+j; F+=[(k,k+4,k+5),(k,k+5,k+1)]
F=[(a,c,d) if np.cross(np.subtract(P[c],P[a]),np.subtract(P[d],P[a]))[1]>0 else (a,d,c) for a,c,d in F]; b.add('paves',P,[(0,1,0)]*len(P),U,C,F)
b.verifie()
if __name__=='__main__':
    import time; t=time.time(); b.occlusion(rayons=int(os.environ.get('RAYONS',36))); print('ao',round(time.time()-t)); b.glb('ferme.glb')
