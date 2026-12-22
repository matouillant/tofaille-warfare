"""The water-powered sawmill (a Vosges "haut-fer"), its wheel, log piles, stacked boards and the bridges."""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from mobilier import *
RAY=int(os.environ.get('RAYONS',36))
def scierie():
    b=Bat(11); r=b.r; PT=.37; TP=math.tan(PT); toit=lambda x:5.98-abs(x-9)*TP; X0,X1,Z0,Z1=4.98,13.02,9.5,17.5
    # stone footing and floor
    for z in(Z0,Z1):
        x=X0-.2
        while x<X1+.15: l=min(r.uniform(.45,.85),X1+.2-x); l=X1+.2-x if X1+.2-x-l<.22 else l; b.bloc('gres',(x+l/2,.10,z),(l-.012,.42,.5),bossue=.014,teinte=.78); x+=l
    for x in(X0,X1):
        z=Z0+.25
        while z<Z1-.25: l=min(r.uniform(.45,.85),Z1-.25-z); b.bloc('gres',(x,.10,z+l/2),(.5,.42,l-.012),bossue=.014,teinte=.78); z+=l
    b.bloc('gres',(9,.0,Z0-.45),(3.,.16,.5),bossue=.005,teinte=.75)
    z=Z0+.2
    while z<Z1-.2: l=.21; b.bois('planches',(9,.13,z+l/2),(X1-X0-.4,.05,l-.008),teinte=.72,v=.16,bout=None,div=6); z+=l
    # timber frame
    for x in(X0+.02,X1-.02):
        for z in(9.5,13.5,17.5): b.bois('poutre',(x,2.35,z),(.30,4.1,.30),ch=.02,teinte=1.15)
        b.bois('poutre',(x,4.33,13.5),(.28,.28,9.6),ch=.02,teinte=1.15); b.bois('poutre',(x,.40,13.5),(.24,.2,8.1),ch=.015)
        for z0,s in((9.5,1),(13.5,-1),(13.5,1),(17.5,-1)): b.bois('poutre',(x,3.75,z0+s*.62),(.13,1.55,.14),R=Rx(-s*.80),teinte=1.1)
    for z in(9.5,13.5,17.5):
        b.bois('poutre',(9,4.30,z),(9.3,.28,.26),ch=.02,teinte=1.15); b.bois('poutre',(9,5.02,z),(.22,1.35,.22),teinte=1.1)
        for s in(-1,1): b.bois('poutre',(9+s*2.2,5.02,z),(4.75,.20,.20),R=Rz(-s*PT),teinte=1.1); b.bois('poutre',(9+s*1.05,4.86,z),(.14,1.35,.13),R=Rz(s*.95)); b.bois('poutre',(9+s*3.45,3.72,z),(.13,1.6,.14),R=Rz(s*.82)) 
    for x in(0,-2.35,2.35): b.bois('poutre',(9+x,toit(9+x)-.13,13.5),(.18,.20,10.7),ch=.012)
    # cladding: back wall, sides with gaps, gable
    x=X0-.16
    while x<X1+.1:
        l=r.uniform(.17,.25); t=toit(x+l/2)-.16; b.bois('planches',(x+l/2,(.32+t)/2+r.uniform(-.02,.02),Z1+.18),(l-.008,t-.32,.03),teinte=.78,v=.22,bout=None,ch=.004); x+=l
    for sx in(-1,1):
        fx=9+sx*(4.02+.18); z=Z0+.6
        while z<Z1:
            l=r.uniform(.16,.24); h=(2.35 if r.rand()>.1 else 2.1)+r.uniform(-.03,.03)
            if sx>0 or not(10.4<z<12.4): b.bois('planches',(fx,.32+h/2,z+l/2),(.03,h,l-.009),teinte=.78,v=.24,bout=None,ch=.004)
            z+=l
        for y in(.95,2.35): b.bois('poutre',(9+sx*4.13,y,13.9),(.09,.13,7.2),teinte=1.05)
    for z,sg in((Z0-.18,-1),):
        x=X0-.05
        while x<X1:
            l=r.uniform(.17,.24); t=toit(x+l/2)-.16; y0=4.12+.05*math.sin(x*9); 
            if t-y0>.05: b.bois('planches',(x+l/2,(y0+t)/2,z),(l-.008,t-y0,.028),teinte=.74,v=.22,bout=None,ch=.004)
            x+=l
        for s in(-1,1): b.bois('poutre',(9+s*2.42,toit(9+2.42)+.0,z-.62),(5.25,.22,.04),R=Rz(-s*PT),v=.08,teinte=1.1)
    # roof
    L=4.92/math.cos(PT)
    for s in(-1,1):
        d=np.array([s*math.cos(PT),-math.sin(PT),0]); U_=(0,0,1) if np.cross((0,0,1),d)[1]<0 else (0,0,-1); o=(9,5.93,8.15) if U_[2]>0 else (9,5.93,18.85)
        b.pan('bardage',o,U_,d,10.7,L,ech=2.1,pas=.8,teinte=.8); b.tuiles((9,5.98,8.15),d,(0,0,1),L,10.7,teinte=.9,casse=.06); b.bois('poutre',(9+s*4.9,toit(9+4.9)-.05,13.5),(.03,.16,10.75))
        for i in range(12): b.bois('poutre',(9+s*4.55,toit(9+4.55)-.11,8.5+i*.91),(1.0,.12,.09),R=Rz(-s*PT))
    z=8.18
    while z<18.7: b.cylindre('tuiles',(9,5.985,z+.2),.135,.43,R=Rx(math.pi/2+.03),n=12,bout=None,v=.15,teinte=.9,rep=.25); z+=.385
    # the frame saw: posts, sliding sash with its blade, log on the carriage
    sx,sz=10.95,13.4
    for s in(-1,1): b.bois('poutre',(sx+s*.78,1.95,sz),(.22,3.7,.26),ch=.015,teinte=1.2); b.bois('poutre',(sx+s*.56,1.85,sz),(.12,2.3,.14),teinte=1.3)
    b.bois('poutre',(sx,3.75,sz),(1.95,.26,.28),ch=.015,teinte=1.2); b.bois('poutre',(sx,2.95,sz),(1.24,.16,.14),teinte=1.3); b.bois('poutre',(sx,.75,sz),(1.24,.16,.14),teinte=1.3); b.bois('acier',(sx-.06,1.85,sz),(.004,2.05,.15),ch=.001,bout=None)
    for i in range(38): y=.87+i*.052; b.add('acier',[(sx-.06,y,sz-.075),(sx-.06,y+.052,sz-.075),(sx-.06,y+.012,sz-.105)],[(-1,0,0)]*3,[(0,0)]*3,(1,1,1),[(0,1,2)]); b.add('acier',[(sx-.055,y,sz-.075),(sx-.055,y+.052,sz-.075),(sx-.055,y+.012,sz-.105)],[(1,0,0)]*3,[(0,0)]*3,(1,1,1),[(0,2,1)])
    for s in(-1,1): b.bois('fer',(sx+s*.42,.22,13.5),(.05,.07,7.2),ch=.004,bout=None); b.bois('poutre',(sx+s*.40,.42,12.9),(.13,.15,4.7),teinte=1.1)
    for z in(10.8,12,13,14,15): b.bois('poutre',(sx,.50,z),(1.05,.10,.14)); [b.cylindre('fer',(sx+s*.42,.30,z),.085,.05,R=Rz(math.pi/2),n=14) for s in(-1,1)]
    b.cylindre('ecorce',(sx-.02,.91,12.55),.33,4.1,R=Rx(math.pi/2),n=22,m=5,irr=.03,r2=.30,ech=1.6,rep=2); b.bois('planches',(sx+.262,.915,12.55),(.05,.50,4.1),teinte=1.5,v=.02,bout=None)
    for z in(10.9,14.2): b.bois('fer',(sx-.36,.80,z),(.03,.55,.05)); b.bois('fer',(sx-.23,1.07,z),(.30,.03,.05),R=Rz(-.5))
    # transmission: shaft from the wheel, pulleys and belt
    b.cylindre('bardage',(7,1.66,9.6),.17,3.0,R=Rx(math.pi/2),n=14,ech=2,bout='bout',teinte=1.2); b.cylindre('fer',(7,1.66,8.5),.182,.06,R=Rx(math.pi/2),n=16)
    b.cylindre('planches',(7,1.66,10.9),.62,.16,R=Rx(math.pi/2),n=28,teinte=1.0,bout='planches'); b.cylindre('fer',(7,1.66,11.05),.05,.25,R=Rx(math.pi/2),n=8); b.bois('poutre',(7,.75,11.25),(.30,1.5,.2))
    for q in(-1,1): b.bois('poutre',(7+q*.02+q*.0,2.72,10.9),(.012,2.10,.12),teinte=.45,bout=None,v=0) if False else b.bois('poutre',(7+q*.41,2.70,10.9),(.012,2.12,.11),R=Rz(q*.195),teinte=.5,bout=None,v=0)
    b.cylindre('planches',(7,3.74,10.9),.22,.16,R=Rx(math.pi/2),n=18,bout='planches'); b.cylindre('fer',(7,3.74,12.1),.04,2.7,R=Rx(math.pi/2),n=10); b.cylindre('planches',(7,3.74,13.38),.20,.14,R=Rx(math.pi/2),n=18,bout='planches')
    # sawdust, tools, boards leaning on the back wall
    n=18; P=[(sx+.1,.55,13.9)];N=[(0,1,0)];F=[];C=[(1.5,1.15,.72)]
    for k,(q,h) in enumerate(((.30,.42),(.62,.22),(.95,.155))):
        for j in range(n): a=TAU*j/n; e=1+.18*math.sin(a*3+k)+.08*math.sin(a*7); P.append((sx+.1+math.cos(a)*q*e*.75,h,13.9+math.sin(a)*q*e)); N.append((math.cos(a)*.6,.8,math.sin(a)*.6)); C.append(np.array((1.45,1.1,.68))*r.uniform(.9,1.05))
    F+=[(0,1+(j+1)%n,1+j) for j in range(n)]
    for k in range(2):
        for j in range(n): a,c=1+k*n+j,1+k*n+(j+1)%n; F+=[(a,c,c+n),(a,c+n,a+n)]
    F=[(a,c,d) if np.cross(np.subtract(P[c],P[a]),np.subtract(P[d],P[a]))@np.array(N[c])>0 else (a,d,c) for a,c,d in F]; b.add('uni',P,N,[(0,0)]*len(P),np.array(C)*.95,F)
    for i in range(9): b.bois('planches',(5.5+i*.26+r.uniform(-.03,.03),1.50+r.uniform(-.05,.1),17.0),(.21,2.75,.03),R=Rx(.13)@Rz(r.uniform(-.03,.03)),teinte=1.35,v=.10)
    for x in(6.4,7.1): b.cylindre('fer',(x,3.0,17.28),.012,.12,R=Rx(math.pi/2),n=6)
    b.bois('acier',(6.75,2.86,17.26),(1.35,.14,.004),ch=.001,bout=None); [b.bois('table',(6.75+s*.74,2.88,17.26),(.05,.26,.03)) for s in(-1,1)]
    tonneau(b,12.4,16.8,y=.15); b.place()
    # lamp over the door
    b.bois('fer',(9,4.0,Z0-.34),(.02,.3,.02)); b.cylindre('fer',(9,3.86,Z0-.34),.15,.09,n=14,r2=.04,bout='fer'); b.cylindre('lumiere',(9,3.79,Z0-.34),.045,.07,n=10,bout='lumiere')
    return b
def roue():
    """axle along z, centred on the origin"""
    b=Bat(3); r=b.r; R=1.82
    for s in(-1,1):
        for i in range(16):                                    # rims built from felloes
            a=(i+.5)*TAU/16; b.bois('poutre',(math.cos(a)*R,math.sin(a)*R,s*.60),(.745,.27,.09),R=Rz(a+math.pi/2),ch=.01,teinte=1.05,v=.2); b.bois('fer',(math.cos(i*TAU/16)*R,math.sin(i*TAU/16)*R,s*.655),(.22,.10,.012),R=Rz(i*TAU/16+math.pi/2),ch=.002,bout=None)
        for i in range(4): a=i*math.pi/4; b.bois('poutre',(0,0,s*(.50+.03*(i%2))),(2*R-.1,.17,.11),R=Rz(a),ch=.012,teinte=1.0)
        b.cylindre('fer',(0,0,s*.72),.30,.05,R=Rx(math.pi/2),n=20)
    for i in range(32):
        a=i*TAU/32; b.bois('planches',(math.cos(a)*(R-.02),math.sin(a)*(R-.02),0),(.40,.035,1.20),R=Rz(a+.42),teinte=.55,v=.25); b.bois('planches',(math.cos(a+.1)*(R-.20),math.sin(a+.1)*(R-.20),0),(.385,.025,1.2),R=Rz(a+.1+math.pi/2),teinte=.45,v=.2,bout=None)
    b.cylindre('bardage',(0,0,.1),.26,2.3,R=Rx(math.pi/2),n=16,ech=2,teinte=1.0)
    for z in(-.9,.9,1.15): b.cylindre('fer',(0,0,z),.272,.07,R=Rx(math.pi/2),n=18,bout=None)
    return b
def caisse():
    """provision crate, 1 x 0.67 x 0.84 m, standing on the ground"""
    b=Bat(77); r=b.r; W,H,D=1.,.67,.84
    for i in range(5): b.bois('planches',(0,H-.014,-D/2+(i+.5)*D/5),(W,.028,D/5-.006),teinte=.95,v=.16,ch=.004)
    for s in(-1,1):
        for i in range(4): y=.03+(i+.5)*(H-.06)/4; b.bois('planches',(0,y,s*(D/2-.022)),(W-.05,(H-.06)/4-.006,.022),teinte=.85,v=.18,ch=.004); b.bois('planches',(s*(W/2-.022),y,0),(.022,(H-.06)/4-.006,D-.05),teinte=.85,v=.18,ch=.004)
        for q in(-1,1): b.bois('planches',(q*(W/2-.045),H/2-.01,s*(D/2)),(.085,H-.03,.024),teinte=.72,ch=.004); b.bois('planches',(q*(W/2),H/2-.01,s*(D/2-.055)),(.024,H-.03,.085),teinte=.72,ch=.004); [b.cylindre('fer',(q*(W/2-.045)+e*.02,y,s*(D/2+.013)),.006,.005,R=Rx(math.pi/2),n=6) for y in(.07,.21,.36,.51,.61) for e in(-1,1)]
        b.bois('planches',(0,H/2-.01,s*(D/2)),(.98,.075,.022),R=Rz(s*.52),teinte=.74,ch=.004); b.bois('bardage',(0,.018,s*.30),(W,.036,.08))
    return b
def pile(g):
    b=Bat(g); r=b.r
    for row in range(4):
        for j in range(5-row): q=r.uniform(.185,.215); b.cylindre('ecorce',(r.uniform(-.07,.07),.21+row*.36,(j-(4-row)/2)*.416),q,4.4*r.uniform(.97,1.02),R=Rx(r.uniform(0,6))@Rz(math.pi/2),n=16,m=4,irr=.035,r2=q*r.uniform(.86,.97),ech=1.6,rep=1.)
    for s in(-1,1):
        for x in(-1.3,1.3): b.cylindre('bois_gris',(x,.55,s*1.03),.05,1.35,R=Rx(s*.10),n=9,irr=.08)
    return b
def planchier():
    """boards drying on spacers"""
    b=Bat(21); r=b.r; y=.12
    for x in(-1.4,0,1.4): b.bois('poutre',(x,.06,0),(.16,.12,1.3))
    for k in range(9):
        z=-.6
        while z<.55: l=r.uniform(.17,.26); b.bois('planches',(r.uniform(-.06,.06),y+.018,z+l/2),(3.9*r.uniform(.96,1.02),.034,l-.015),teinte=1.4,v=.12,ch=.004); z+=l
        y+=.036
        for x in(-1.4,0,1.4): b.bois('planches',(x,y+.012,0),(.035,.022,1.25),teinte=1.1,ch=.002)
        y+=.026
    for i in range(3): b.bois('bardage',(r.uniform(-.1,.1),y+.02+i*.006,-.42+i*.42),(4.2,.03,.44),R=Rx(.06),teinte=.8)
    return b
def pont():
    """centred on the stream: deck 3.54 wide, 10.6 long, along z"""
    b=Bat(31); r=b.r; z=-5.33
    while z<5.33: l=r.uniform(.185,.235); b.bois('planches',(r.uniform(-.03,.03),.075+r.uniform(-.004,.006),z+l/2),(3.62+r.uniform(-.05,.05),.085,l-.012),teinte=.72,v=.22,ch=.008,div=3); [b.cylindre('fer',(s*1.36+r.uniform(-.02,.02),.121,z+l/2+q*.05),.011,.008,n=6) for s in(-1,1) for q in(-1,1)]; z+=l
    for x in(-1.42,0,1.42): b.cylindre('ecorce',(x,-.16,0),.17,10.7,R=Rx(math.pi/2),n=12,m=4,irr=.04,ech=1.6)
    for s in(-1,1):
        for i in range(5):
            zz=-5+i*2.5; b.bois('poutre',(s*1.78,.42,zz),(.15,1.62,.15),ch=.014,teinte=1.15); b.bois('poutre',(s*1.78,1.245,zz),(.20,.05,.20),ch=.012); b.bois('poutre',(s*1.98,.10,zz),(.10,.90,.10),R=Rz(s*.55)); b.cylindre('fer',(s*1.70,.10,zz),.02,.02,R=Rz(math.pi/2),n=6)
        for y,h in((1.12,.13),(.62,.10)):
            for q in(-1,1): b.bois('poutre',(s*1.70,y+r.uniform(-.008,.008),q*2.6),(.055,h,5.28),ch=.012,teinte=1.2,v=.15)
        for e in(-1,1):                                        # stone abutments
            for k in range(3): b.bloc('gres',(s*1.35-(.0),-.25-k*.30,e*5.05),(.95,.29,.62),bossue=.02,teinte=.68); 
    for e in(-1,1):
        for k in range(3): b.bloc('gres',(0,-.25-k*.30,e*5.05),(1.72,.29,.62),bossue=.02,teinte=.68); [b.bloc('gres',(-1.35+i*.9,.02,e*5.60),(.88,.13,.50),bossue=.008,teinte=.62) for i in range(4)] if k==0 else None
    return b
if __name__=='__main__':
    for nom,q,sol,plan in(('scierie',scierie(),True,0),('roue',roue(),False,0),('caisse',caisse(),True,0),('pile1',pile(4),True,0),('pile2',pile(9),True,0),('planchier',planchier(),True,0),('pont',pont(),True,-.95)):
        if len(sys.argv)>1 and nom not in sys.argv[1:]: continue
        q.verifie() if '-v' in sys.argv else None; q.occlusion(rayons=RAY,sol=sol,plan=plan); q.glb(nom+'.glb')
