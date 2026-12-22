"""Three firs of the Vosges built from the fronds: old and bushy, forest-grown with a bare trunk, and young."""
import numpy as np,math
TAU=2*math.pi
class Maille:
    def __init__(s): s.p=[];s.n=[];s.u=[];s.c=[];s.f=[]
    def add(s,p,n,u,c,f): k=len(s.p); s.p+=p; s.n+=n; s.u+=u; s.c+=c; s.f+=[tuple(i+k for i in t) for t in f]
def unit(v): v=np.asarray(v,float); return v/(np.linalg.norm(v)+1e-9)
def tronc(m,H,r0,rs,cotes=12,ns=16,rep=3.):
    ph=rs.uniform(0,6,4)
    P=lambda h:np.array([.05*math.sin(h*.35+ph[0])*h/H,.05*math.cos(h*.31+ph[1])*h/H])*2
    for i in range(ns+1):
        t=(i/ns)**1.35; h=H*t*.985; r=r0*((1-t)**.85*.93+.012)+r0*.75*math.exp(-h/.28)
        for j in range(cotes+1):
            a=TAU*j/cotes; e=1+.30*math.exp(-h/.35)*math.sin(a*5+ph[2])+.04*math.sin(a*3+h*2); x,y=P(h); q=(x+math.cos(a)*r*e,y+math.sin(a)*r*e,h-.12*(i==0)); o=.45+.55*min(1,h/.8); om=1-.55*max(0,min(1,(t-.12)/.3))
            m.p.append(q); m.n.append((math.cos(a),math.sin(a),.08)); m.u.append((j/cotes*max(1,round(TAU*r0/1.1*1.5)),h/rep)); m.c.append((o*om,)*3)
    k=len(m.p)-(ns+1)*(cotes+1); w=cotes+1
    for i in range(ns):
        for j in range(cotes): a=k+i*w+j; m.f+=[(a,a+1,a+w+1),(a,a+w+1,a+w)]
    return P
# atlas cells, v measured from the top of the sheet
FR=[(i*683/2048,0,(i*683+682)/2048,1160/2048) for i in range(3)]; RI=[(0,1160/2048,1,1604/2048),(0,1604/2048,1,1)]
def branche(m,b,az,L,pente,chute,rs,Hc,segs=4,rideau=True,lum=1.,creux=.32):
    """b: base on the trunk; a folded, drooping frond plus a hanging curtain under it"""
    d=np.array([math.cos(az),math.sin(az),0]); lat=np.array([-d[1],d[0],0]); roll=rs.uniform(-.28,.28); W=L*(682/1160)*rs.uniform(.92,1.12); f=FR[rs.randint(3)]; fl=rs.rand()<.5
    ax=lambda t:b+d*L*t*math.cos(pente*.6)+np.array([0,0,1])*L*(math.sin(pente)*t-chute*t*t+.10*chute*t**4)
    P=[];N=[];U=[];C=[];F=[]
    for i in range(segs+1):
        t=i/segs; q=ax(t); 
        for j,s in enumerate((-1,0,1)):
            z=-abs(s)*W*.5*creux*(1-.3*t)+s*W*.5*math.sin(roll); p=q+lat*s*W*.5+np.array([0,0,z]); P.append(tuple(p))
            o=np.array([p[0],p[1],(p[2]-Hc)*.35+.4*L]); N.append(tuple(unit(unit(o)*.62+np.array([0,0,.55])+lat*s*.18)))
            g=(s+1)/2; g=1-g if fl else g; U.append((f[0]+(f[2]-f[0])*g,f[3]-(f[3]-f[1])*t)); v=lum*(.30+.70*t**.8); C.append((v,)*3)
    for i in range(segs):
        for j in range(2): a=i*3+j; F+=[(a,a+1,a+4),(a,a+4,a+3)]
    m.add(P,N,U,C,F)
    if rideau:
        r=RI[rs.randint(2)]; hh=L*444/2048*rs.uniform(1.15,1.6); P=[];N=[];U=[];C=[];F=[]; dev=rs.uniform(-.35,.35); n2=max(2,segs-1)
        for i in range(n2+1):
            t=i/n2; q=ax(t*.97)
            for s in(0,1):
                p=q+np.array([0,0,hh*(.42-s)])+lat*(s*dev*hh); P.append(tuple(p)); o=np.array([p[0],p[1],0]); N.append(tuple(unit(unit(o)*.8+np.array([0,0,.42-.25*s])))); U.append((r[0]+(r[2]-r[0])*t,r[1]+(r[3]-r[1])*s)); v=lum*(.24+.62*t)*(1-.18*s); C.append((v,)*3)
        for i in range(n2): a=i*2; F+=[(a,a+2,a+3),(a,a+3,a+1)]
        m.add(P,N,U,C,F)
def sapin(genre,detail,graine):
    """returns (trunk, foliage) in metres. detail 0: full, 1: far"""
    rs=np.random.RandomState(graine); T,B=Maille(),Maille()
    H,r0,bas,Lm,esp=dict(vieux=(20,.34,.075,4.5,.52),foret=(23,.30,.31,3.7,.54),jeune=(6.0,.085,.07,1.75,.27))[genre]
    P=tronc(T,H,r0,rs,cotes=12 if detail==0 else 6,ns=16 if detail==0 else 6,rep=3.0)
    z=H*bas; k=0; lobes=rs.uniform(0,6,(5,)); amp=lambda az,h:1+.17*math.sin(az*2+lobes[0]+h*.35)+.13*math.sin(az*3+lobes[1]-h*.8)+.10*math.sin(h*1.7+lobes[2]+az)
    while z<H*.985:
        t=(z/H-bas)/(1-bas); n=(6 if genre!='jeune' else 5) if t<.72 else (5 if t<.9 else 4)
        if detail: n=max(3,n-2)
        prof=(1-t)**.78*(.62+.38*min(1,t*6 if genre=='foret' else 1.0)); 
        for i in range(n):
            if rs.rand()<(.38 if genre=='foret' and t<.12 else .07): continue
            az=TAU*(i+rs.uniform(-.28,.28))/n+k*2.4; L=max(.34 if genre!='jeune' else .2,Lm*prof*rs.uniform(.66,1.14)*amp(az,z*(20/H))); zz=z+rs.uniform(-.7,.7)*esp
            pente=-.02+.92*t**1.5+rs.uniform(-.12,.12); chute=(.27-.20*t)*rs.uniform(.5,1.35)*(.55 if genre=='jeune' else 1)*min(1,.45+z/L*.5); x,y=P(zz)
            branche(B,np.array([x,y,zz]),az,L,pente,chute,rs,zz,segs=4 if detail==0 and L>1.1 else 2,rideau=(L>.6),lum=(.78+.22*t)*rs.uniform(.86,1.08))
        z+=esp*(1.0-.45*t)*(1 if detail==0 else 1.75)*rs.uniform(.85,1.15); k+=1
    for i in range(3): branche(B,np.array([*P(H*.975),H*.965]),i*2.1,.42 if genre!='jeune' else .24,1.25,.05,rs,H,segs=2,rideau=False,lum=1.05)
    if genre=='foret':                                         # dead lower branches
        for i in range(26 if detail==0 else 0):
            zz=H*rs.uniform(.09,.36); az=rs.uniform(0,TAU); L=rs.uniform(.4,1.7); d=np.array([math.cos(az),math.sin(az),-.10]); x,y=P(zz); b=np.array([x,y,zz]); s=np.array([-d[1],d[0],0]); w=.011
            for (u,v) in((s,np.array([0,0,1])),): 
                pts=[b+u*w,b-u*w,b+v*w*1.6,b+d*L]; T.add([tuple(p) for p in pts],[tuple(u),tuple(-u),(0,0,1),tuple(d)],[(0,0),(.05,0),(.1,0),(.05,L/3)],[(.5,)*3]*4,[(0,3,2),(2,3,1),(1,3,0)])
    return T,B,H
if __name__=='__main__':
    for g in('vieux','foret','jeune'):
        for d in(0,1): t,b,h=sapin(g,d,5); print(g,d,len(t.f),len(b.f))
