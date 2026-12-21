from lib import *
B='Bip01 '; TAU=2*math.pi
FACE=['Eye','Jaw','Lip','Tongue','Mouth','Masseter','Caninus','Cheek','Eyebrow','Nose']
def isface(n): return any(k in n for k in FACE)
def curl(rig,P,side,amount,thumb=.6,spread=0):
    M=rig.fk(P); k=lambda f:M[B+side+' '+f].translation
    fwd=(k('Finger2')-k('Hand')).normalized(); across=(k('Finger4')-k('Finger1')).normalized()
    # palm lies on the thumb's side of the hand plane
    nrm=fwd.cross(across).normalized(); 
    if nrm.dot(k('Finger02')-k('Finger0')) <0 and nrm.dot(k('Finger02')-k('Hand'))<0: nrm=-nrm
    ax=fwd.cross(nrm).normalized()
    for f in '1234':
        for j,a in (('',72),('1',88),('2',55)):
            if B+side+' Finger'+f+j in rig.names:
                rig.turn(P,B+side+' Finger'+f+j,ax,a*amount)
    for j,a in (('0',18),('01',30),('02',35)):
        M=rig.fk(P); rig.turn(P,B+side+' Finger'+j,ax,a*thumb)
        rig.turn(P,B+side+' Finger'+j,fwd,(1 if side=='R' else -1)*-a*thumb*.8*CURLSIGN)
CURLSIGN=1
def collapse(arm,ms,rig,P,keep):
    """Bake expression and grip into the mesh, then drop the finger and face bones."""
    show(rig,P); bpy.context.view_layer.update()
    for o in ms:
        select([o],o)
        for m in list(o.modifiers):
            if m.type=='ARMATURE': bpy.ops.object.modifier_apply(modifier=m.name)
        for g in list(o.vertex_groups):
            n=g.name
            if n in keep or n not in rig.par: continue
            t=n
            while t not in keep: t=rig.par[t]
            tg=o.vertex_groups.get(t) or o.vertex_groups.new(name=t)
            for v in o.data.vertices:
                for e in v.groups:
                    if e.group==g.index: tg.add([v.index],e.weight,'ADD')
        for g in list(o.vertex_groups):
            if g.name not in keep: o.vertex_groups.remove(g)
        mod=o.modifiers.new('Armature','ARMATURE'); mod.object=arm
    show(rig,rig.pose()); select([arm],arm); bpy.ops.object.mode_set(mode='EDIT')
    for b in list(arm.data.edit_bones):
        if b.name not in keep: arm.data.edit_bones.remove(b)
    bpy.ops.object.mode_set(mode='OBJECT')
    return Rig(arm)
def scowl(rig,P):
    M=rig.fk(P)
    def nudge(n,v): SHIFT[n]=Vector(v)
    return P
KEEP=lambda names:[n for n in names if not isface(n) and 'Finger' not in n]
def foot(rig,P,s,pos,pitch=0,yaw=0,hint=None,w=1):
    """Place an ankle and give the sole a pitch (positive = toes down)."""
    M=rig.fk(P); hip=M[B+s+' Thigh'].translation
    hint=hint or (Vector(pos)+hip)/2+Vector((0,-1,.25))
    rig.ik(P,B+s+' Thigh',B+s+' Calf',B+s+' Foot',pos,hint,w)
    q=rig.rest[B+s+' Foot'].to_quaternion()
    rig.setworld(P,B+s+' Foot',Quaternion((0,0,1),math.radians(yaw))@Quaternion((1,0,0),math.radians(pitch))@q)
def hand(rig,P,s,pos,hint,w=1): rig.ik(P,B+s+' UpperArm',B+s+' Forearm',B+s+' Hand',pos,hint,w)
def handframe(rig,P,s):
    """Handle centre, axis (little finger -> index) and knuckle direction, in the hand bone's space."""
    M=rig.fk(P); k=lambda f:M[B+s+' '+f].translation; H=M[B+s+' Hand']
    ax=(k('Finger1')-k('Finger4')).normalized(); kn=((k('Finger2')+k('Finger3'))/2-H.translation); kn=(kn-ax*kn.dot(ax)).normalized()
    c=(k('Finger2')+k('Finger3'))/4+(k('Finger22')+k('Finger32'))/4
    I=H.inverted(); r=I.to_3x3().normalized()
    return I@c,(r@ax).normalized(),(r@kn).normalized()
def basis(a,b):
    a=Vector(a).normalized(); b=Vector(b); b=(b-a*b.dot(a)).normalized(); c=a.cross(b)
    return Matrix((a,b,c)).transposed()
def grip(rig,P,s,HF,centre,axis,knuckle,hint,w=1):
    """Bring a hand so that its closed fist sits on a handle."""
    c,a,k=HF; R=basis(axis,knuckle)@basis(a,k).transposed()
    if w<1:
        cur=rig.fk(P)[B+s+' Hand']; q=cur.to_quaternion().slerp(R.to_quaternion(),w)
    else: q=R.to_quaternion()
    pos=Vector(centre)-R@c
    hand(rig,P,s,pos,hint,w); rig.setworld(P,B+s+' Hand',q)
def torso(rig,P,pitch=0,twist=0,roll=0,head=0):
    for b,f in (('Spine',.3),('Spine1',.35),('Spine2',.35)):
        rig.turn(P,B+b,(1,0,0),pitch*f); rig.turn(P,B+b,(0,0,1),twist*f); rig.turn(P,B+b,(0,1,0),roll*f)
    rig.turn(P,B+'Neck',(1,0,0),-(pitch)*.35); rig.turn(P,B+'Head',(1,0,0),-(pitch)*.35+head); rig.turn(P,B+'Head',(0,0,1),-twist*.7)
def swing(phi,x=0):
    f=math.radians(phi); return Vector((x,math.cos(f),math.sin(f))).normalized(),Vector((0,-math.sin(f),math.cos(f)))
def chop(rig,base,HR,HL,n=42):
    feet={s:rig.fk(base)[B+s+' Foot'].translation.copy() for s in 'LR'}
    #      t   phi  tilt  hand centre          pitch twist drop  left step  left-hand weight
    keys=[(0,  196, -.05,(-.27,-.16,.86),   0,  0,  0,   0,  0),
          (.16,150, -.1, (-.24,-.34,1.12),  3, 10, .02,.05, .8),
          (.36, 42, -.12,(-.17, .03,1.76),-13, 22, .02,.16, 1),
          (.43, 60, -.08,(-.14,-.10,1.80), -6, 12, .03,.26, 1),
          (.52,158,  0,  (-.06,-.55,1.18), 24,-10, .10,.34, 1),
          (.60,202, .05, (-.02,-.47,.86),  37,-14, .16,.34, 1),
          (.72,204, .05, (-.02,-.45,.88),  34,-12, .15,.34, 1),
          (1,  196, -.05,(-.27,-.16,.86),   0,  0,  0,   0,  0)]
    out=[]
    for i in range(n):
        t=i/(n-1); k=max(j for j in range(len(keys)-1) if keys[j][0]<=t+1e-9); a,b=keys[k],keys[k+1]; f=(t-a[0])/(b[0]-a[0])
        f=f*f if k==3 else ease(f)
        L=lambda j:a[j]+(b[j]-a[j])*f
        c=Vector(a[3]).lerp(Vector(b[3]),f); P=copy(base)
        P[1].z-=L(6); P[1].y-=L(7)*.45
        torso(rig,P,L(4),L(5))
        d,kn=swing(L(1),L(2))
        grip(rig,P,'R',HR,c,d,kn,(-.75,.25,1.0+max(0,c.z-1.3)*.8))
        w=L(8)
        if w>.01: grip(rig,P,'L',HL,c-d*.17,d,kn,(.7,.1,1.0+max(0,c.z-1.3)*.8),w)
        st=L(7); lift=.05*math.sin(math.pi*f) if k in(1,2,6) else 0
        foot(rig,P,'L',feet['L']+Vector((0,-st,lift)),yaw=8); foot(rig,P,'R',feet['R']+Vector((0,st*.25,.03*st)),pitch=20*st,yaw=-18)
        out.append(P)
    return out
def fling(rig,base,keys,n,step):
    """Overarm throw and swinging punch share this one-armed action."""
    feet={s:rig.fk(base)[B+s+' Foot'].translation.copy() for s in 'LR'}; M=rig.fk(base)
    r0,l0=M[B+'R Hand'].translation,M[B+'L Hand'].translation; out=[]
    K=[(0,r0,l0,0,0,0,0)]+keys+[(1,r0,l0,0,0,0,0)]
    for i in range(n):
        t=i/(n-1); k=max(j for j in range(len(K)-1) if K[j][0]<=t+1e-9); a,b=K[k],K[k+1]; f=ease((t-a[0])/(b[0]-a[0]))
        L=lambda j:a[j]+(b[j]-a[j])*f; P=copy(base)
        P[1].z-=L(5); P[1].y-=L(6)*step*.45; torso(rig,P,L(3),L(4))
        amp=1-abs(2*t-1)**6 
        hand(rig,P,'R',Vector(a[1]).lerp(Vector(b[1]),f),(-.8,.35,1.45),min(1,amp*1.6)); hand(rig,P,'L',Vector(a[2]).lerp(Vector(b[2]),f),(.8,.2,1.0),min(1,amp*1.6))
        st=L(6)*step; foot(rig,P,'L',feet['L']+Vector((0,-st,.05*math.sin(math.pi*f) if k in(0,len(K)-2) else 0)),yaw=8); foot(rig,P,'R',feet['R'],pitch=28*L(6),yaw=-20)
        out.append(P)
    return out
def fall_back(rig,base,n=44,side=1):
    feet={s:rig.fk(base)[B+s+' Foot'].translation.copy() for s in 'LR'}; h=base[1].z
    #     t   pelvis z,y   lean  spine head | feet dy, dz, toe | arm spread(up)
    K=[(0,  h,   0,    0,  0,   0,  0,  0,   0,  0),
       (.10,h*.97,.05,-10, 24, 22, 0,  0,   0,  .35),
       (.26,h*.86,.20,-20, 14, 10, 0,  0,  -10, .75),
       (.42,h*.52,.46,-34, 14, 16,-.06,.02,-18, 1),
       (.54,.17,  .66,-56, 16, 24,-.14,.05,-30, 1),
       (.66,.125, .72,-84,  0,  8,-.18,.16,-52, .9),
       (.76,.135, .73,-87, -3, -4,-.20,.07,-58, .8),
       (1,  .125, .73,-87,  0, -2,-.20,.02,-56, .72)]
    out=[]
    for i in range(n):
        t=i/(n-1); k=max(j for j in range(len(K)-1) if K[j][0]<=t+1e-9); a,b=K[k],K[k+1]; f=(t-a[0])/(b[0]-a[0]); f=f if k in(2,3,4) else ease(f)
        L=lambda j:a[j]+(b[j]-a[j])*f; P=copy(base); P[1].z=L(1); P[1].y+=L(2)
        rig.turn(P,B+'Pelvis',(1,0,0),L(3)); rig.turn(P,B+'Pelvis',(0,0,1),side*14*min(1,t*2))
        for b_ in('Spine','Spine1','Spine2'): rig.turn(P,B+b_,(1,0,0),L(4)/3)
        rig.turn(P,B+'Head',(1,0,0),L(5)); rig.turn(P,B+'Head',(0,0,1) if t<.5 else (0,1,0),side*28*ease(max(0,min(1,(t-.55)/.3))))
        M=rig.fk(P); chest=M[B+'Spine2'].translation; sp=L(9); R=M[B+'Spine2'].to_3x3()
        for s,x in(('L',1),('R',-1)):
            sh=M[B+s+' UpperArm'].translation; cur=M[B+s+' Hand'].translation
            if t<.5: tg=sh+Vector((x*.42,-.32,.16+.1*(s=='L')))
            else: tg=Vector((sh.x+x*(.44 if s=='L' else .33),sh.y+(.12 if s=='L' else .36),.06))
            u=ease(max(0,min(1,(t-.4)/.26))); tg0=sh+Vector((x*.42,-.32,.16)); tg1=Vector((sh.x+x*(.44 if s=='L' else .33),sh.y+(-.05 if s=='L' else -.34),.055)); tg=tg0.lerp(tg1,u)
            hand(rig,P,s,tg,sh+Vector((x*.4,.0,-.4 if u<.5 else .02)),min(1,sp*1.25))
            fx=feet[s]+Vector((x*.05*min(1,t*2),L(6)-(.12 if s=='L' else 0)*max(0,min(1,(t-.55)*4)),L(7)*(1 if s=='L' else .5)))
            fl=(1-max(0,min(1,(t-.62)/.38))*.0)
            knee=(fx+M[B+s+' Thigh'].translation)/2+Vector((x*(.1+.5*ease(max(0,min(1,(t-.6)/.4)))),-.3,1.0*(1-.8*ease(max(0,min(1,(t-.6)/.4))))))
            foot(rig,P,s,fx,pitch=L(8),yaw=x*24*min(1,t*1.6),hint=knee)
        out.append(P)
    return out
def fall_front(rig,base,n=48,side=1):
    feet={s:rig.fk(base)[B+s+' Foot'].translation.copy() for s in 'LR'}; h=base[1].z
    #     t   pelvis z, y   lean spine head | feet dy, dz, pitch | arms
    K=[(0,  h,    0,    0,  0,  0,  0,  0,   0, 0),
       (.12,h*.95,.05, 10, 26, 18,  0,  0,   0, .9),
       (.36,h*.62,-.12,12, 24, 22, .02,.03, 25, 1),
       (.48,.50,  -.20,10, 22, 26, .18,.03, 72, 1),
       (.58,.49,  -.24,20, 24, 20, .20,.03, 84, .8),
       (.76,.27,  -.40,66, 10,-18, .24,.02, 92, 1),
       (.86,.135, -.50,90, -4,-16, .22,.05, 96, 1),
       (1,  .125, -.50,90,  0, -8, .22,.02, 96, 1)]
    out=[]
    for i in range(n):
        t=i/(n-1); k=max(j for j in range(len(K)-1) if K[j][0]<=t+1e-9); a,b=K[k],K[k+1]; f=(t-a[0])/(b[0]-a[0]); f=f if k in(1,2,4,5) else ease(f)
        L=lambda j:a[j]+(b[j]-a[j])*f; P=copy(base); P[1].z=L(1); P[1].y+=L(2)
        rig.turn(P,B+'Pelvis',(1,0,0),L(3))
        for b_ in('Spine','Spine1','Spine2'): rig.turn(P,B+b_,(1,0,0),L(4)/3)
        rig.turn(P,B+'Head',(1,0,0),L(5)); e=ease(max(0,min(1,(t-.6)/.25))); rig.turn(P,B+'Head',(0,0,1) if e<=0 else (0,1,0),side*58*e)
        M=rig.fk(P); belly=M[B+'Spine1'].translation+Vector((0,-.2,-.02))
        for s,x in(('L',1),('R',-1)):
            sh=M[B+s+' UpperArm'].translation; u=ease(max(0,min(1,(t-.56)/.24)))
            g=Vector((sh.x+x*.22,sh.y-.26 if s=='L' else sh.y+.12,.06)); tg=(belly+Vector((x*.06,0,.03*x))).lerp(g,u)
            hand(rig,P,s,tg,sh+Vector((x*.5,.12,-.3*(1-u))),min(1,L(9)))
            fx=feet[s]+Vector((x*.02,L(6)+(.12 if s=='L' else 0)*e,L(7)+(.0)))
            knee=(fx+M[B+s+' Thigh'].translation)/2+Vector((x*(.08+.25*e),-.8,-.05 if t<.6 else -.02))
            foot(rig,P,s,fx,pitch=L(8),yaw=x*12,hint=knee)
        out.append(P)
    return out

def crouch(rig,poses,drop=.40,lean=24):
    """Lower a mocap clip while its feet keep following the recorded steps."""
    out=[]
    for P in poses:
        M=rig.fk(P); F={s:(M[B+s+' Foot'].translation.copy(),M[B+s+' Foot'].to_quaternion()) for s in 'LR'}
        Q=copy(P); Q[1].z-=drop; Q[1].y+=.10; torso(rig,Q,lean,0)
        for s,(p,q) in F.items():
            hip=rig.fk(Q)[B+s+' Thigh'].translation; x=.18 if s=='L' else -.18
            rig.ik(Q,B+s+' Thigh',B+s+' Calf',B+s+' Foot',p,(p+hip)/2+Vector((x,-1,.2))); rig.setworld(Q,B+s+' Foot',q)
        out.append(Q)
    return out
