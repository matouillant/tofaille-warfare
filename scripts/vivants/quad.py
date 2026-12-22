"""Quadruped locomotion: foot paths, three-segment limb IK and spine follow-through."""
from lib import *
S=math.sin; C=math.cos; TAU=2*math.pi
class Quad(Rig):
    def __init__(s,arm,sp):
        super().__init__(arm); s.sp=sp+' '; s.legs={}
        for side in 'LR':
            for fore,ch in ((1,('UpperArm','Forearm','Hand','Finger0')),(0,('Thigh','Calf','Foot','Toe0'))):
                n=[f'{s.sp}{side} {c}' for c in ch]; r=[s.rest[k].translation for k in n]
                v=r[2]-r[3]; s.legs[('F' if fore else 'H')+side]=dict(n=n,home=r[3].copy(),L=math.hypot(v.y,v.z),a0=math.atan2(-v.y,v.z),dx=v.x,fore=fore,reach=r[0].z-r[3].z)
    def t(s,P,b,pitch=0,yaw=0,roll=0):
        if s.sp+b not in s.names: return
        if pitch:s.turn(P,s.sp+b,(1,0,0),pitch)
        if yaw:s.turn(P,s.sp+b,(0,0,1),yaw)
        if roll:s.turn(P,s.sp+b,(0,1,0),roll)
    def leg(s,P,k,y,z,flex,hoof,x=0,w=1):
        """y/z: fetlock displacement; flex: cannon tilt from rest; hoof: toe-down pitch."""
        g=s.legs[k]; F=g['home']+Vector((x,y,z)); a=g['a0']+flex
        K=F+Vector((g['dx'],-g['L']*S(a),g['L']*C(a))); n=g['n']; hint=K+Vector((0,(2 if g['fore'] else -2),.25))
        s.ik(P,n[0],n[1],n[2],K,hint,w); M=s.fk(P)
        s.aim(P,n[2],n[3],M[n[2]].translation+(F-K))
        q=s.rest[n[3]].to_quaternion(); s.setworld(P,n[3],Quaternion((1,0,0),hoof)@q)
    def neutral(s,neck=0,head=0):
        P=s.pose(); 
        for b in s.names:
            if b.startswith(s.sp+'Neck'): s.turn(P,b,(1,0,0),-neck/3)
        s.t(P,'Head',head); return P
def gait(rig,base,n,phase,duty,stride,lift,flexF,flexH,bob=.012,pitch=1.5,spine=0,nod=3,roll=2,hop=None,crouch=0):
    out=[]
    for i in range(n):
        t=i/n; P=copy(base); beats=1 if spine else 2
        P[1].z+=bob*C(TAU*(beats*t+(.1 if spine else .15)))-crouch; 
        rig.t(P,'Pelvis',pitch*S(TAU*(beats*t+.05)),0,roll*S(TAU*t))
        for b,f in(('Spine',.4),('Spine1',.6)): rig.t(P,b,spine*f*C(TAU*t+.4),-1.5*roll*f*S(TAU*t)*.5)
        for b in rig.names:
            if b.startswith(rig.sp+'Neck'): rig.turn(P,b,(1,0,0),nod/3*S(TAU*(beats*t+.3))-spine*.5/3*C(TAU*t+.2))
        rig.t(P,'Head',-nod*.6*S(TAU*(beats*t+.3)),2*S(TAU*t))
        rig.t(P,'Tail',10*S(TAU*beats*t),14*S(TAU*t))
        for e,sg in(('Ear L',1),('Ear R',-1)): rig.t(P,e,7*S(TAU*(beats*t+.6)),0,sg*3*S(TAU*t))
        for k,g in rig.legs.items():
            p=(t+phase[k])%1; reach=g['reach']
            if p<duty:
                u=p/duty; y=stride*(u-.5); z=0; fl=.85*y/reach; hf=max(0,(u-.78)/.22)**2*.75
            else:
                u=(p-duty)/(1-duty); v=stride*(1-duty)/duty
                h=lambda a,b,ma,mb:(2*u**3-3*u*u+1)*a+(u**3-2*u*u+u)*ma+(-2*u**3+3*u*u)*b+(u**3-u*u)*mb
                y=h(stride/2,-stride/2,v*.6,v*.6); z=lift*S(math.pi*u**.85)**1.2*(1 if g['fore'] else .85)
                b=S(math.pi*min(1,u*1.12))**1.3 if u<.89 else 0
                fl=.85*y/reach+(flexF if g['fore'] else flexH)*b; hf=.75*(1-u)**2+1.0*S(math.pi*u)**1.4
            rig.leg(P,k,y,z,fl,hf)
        out.append(P)
    return out
WALK=dict(HL=0,FL=.76,HR=.5,FR=.26); TROT=dict(HL=0,FR=0,HR=.5,FL=.5); GALLOP=dict(HR=0,HL=.9,FR=.52,FL=.4)
def feet(rig,P,d=None):
    for k in rig.legs: rig.leg(P,k,*((d or {}).get(k,(0,0,0,0))))
def spline(K,n):
    out=[]
    for i in range(n):
        t=i/(n-1); k=max(j for j in range(len(K)-1) if K[j][0]<=t+1e-9); a,b=K[k],K[k+1]; f=ease((t-a[0])/(b[0]-a[0])); out.append((t,[x+(y-x)*f for x,y in zip(a[1:],b[1:])]))
    return out
def topple(rig,base,n,drop,side=1):
    """Struck: legs buckle, the body rolls onto its flank and the neck follows late."""
    out=[]; top=rig.rest[rig.root].translation
    #    t   roll drop  x   neck tuck stretch
    K=[(0,  0,  0,  0,   0,  0, 0),(.12,-5,.03,-.01,-14,.15,0),(.34,16,.2,.05,10,.8,0),(.56,70,.72,.2,16,.7,.2),(.66,90,1,.27,-8,.45,.6),(.76,86,.97,.28,-14,.35,.8),(1,89,1,.28,-10,.3,.75)]
    for t,(r,d,x,nk,tuck,ext) in spline(K,n):
        P=copy(base); P[1].z-=d*drop; P[1].x+=side*x; rig.turn(P,rig.sp+'Pelvis',(0,1,0),side*r)
        ax=Matrix.Rotation(math.radians(side*r),3,'Y')
        for b in rig.names:
            if b.startswith(rig.sp+'Neck'): rig.turn(P,b,ax@Vector((1,0,0)),nk/2); rig.turn(P,b,(0,1,0),side*(6 if r>60 else 0)*max(0,min(1,(r-60)/30)))
        rig.t(P,'Tail',-20*tuck)
        for i,(k,g) in enumerate(rig.legs.items()):
            m=g['n']; late=(i%2)*.12
            if t<.34 and r<20:
                rig.leg(P,k,0,0,.0,0,x=0); 
            else:
                w=max(0,min(1,(t-.34)/.2)); sg=1 if g['fore'] else -1; A=ax@Vector((1,0,0))
                a=(-28 if g['fore'] else 22)*(1-tuck*.6)+(12 if i%2 else -8)*ext
                rig.turn(P,m[0],A,a*w*.7); rig.turn(P,m[1],A,sg*-26*tuck*w); rig.turn(P,m[2],A,(55 if g['fore'] else 20)*tuck*w); rig.turn(P,m[3],A,(30*tuck+14)*w)
        out.append(P)
    # blend the switch between planted and free legs
    k=round(.34*(n-1))
    return smooth(out,k,4)
def smooth(o,k,r):
    a,b=o[max(0,k-r)],o[min(len(o)-1,k+r)]
    for i in range(1,2*r):
        j=k-r+i
        if 0<j<len(o)-1: m=mix(a,b,i/(2*r)); o[j]=({n:(m[0][n]) for n in m[0]},o[j][1])
    return o
