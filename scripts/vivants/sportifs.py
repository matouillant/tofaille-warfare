"""Trail runner with poles and mountain biker with a rigged bike."""
from human import *
import human, build as Bd, bmesh, textures
from especes import tube,catmull,flat,extra,ech
def skin(ms,out):
    for o in ms:
        for m in o.data.materials:
            part=m.name.split('_')[1].split('.')[0]; t=f'tex/{out}_{part}_'
            if part=='opacity': pbr(m,t+'color.png',alpha=True,rough=.7)
            else: pbr(m,t+'color.png',t+'normal.png',t+'orm.png')
            m.name=f'{out} {part}'
def shell(o,arm,name,keep,off,mat):
    """A garment cut from the body itself, so that it follows every pose."""
    me=o.data.copy(); q=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(q)
    for g in o.vertex_groups: q.vertex_groups.new(name=g.name)
    bm=bmesh.new(); bm.from_mesh(me); bm.normal_update(); bmesh.ops.delete(bm,geom=[f for f in bm.faces if not keep(f.calc_center_median()) or f.material_index!=0],context='FACES'); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.0004); bm.normal_update()
    for v in bm.verts: v.co+=v.normal*off(v.co)
    r=bmesh.ops.extrude_edge_only(bm,edges=[e for e in bm.edges if e.is_boundary])
    for v in [g for g in r['geom'] if isinstance(g,bmesh.types.BMVert)]: v.co-=v.normal*.012
    bm.normal_update(); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free()
    for p in me.polygons:p.material_index=0;p.use_smooth=True
    me.materials.clear(); me.materials.append(mat); q.modifiers.new('A','ARMATURE').object=arm; q.parent=arm; select([q],q)
    try:bpy.ops.mesh.customdata_custom_splitnormals_clear()
    except Exception:pass
    return q
def pole(mk):
    """Carbon trail pole, grip at the origin, tip along -X."""
    V_=[];F=[];U=[]; tube(V_,F,U,[Vector((.075,0,0)),Vector((.06,0,0)),Vector((-.02,0,0)),Vector((-.09,0,0)),Vector((-.10,0,0))],lambda t:.0135+.0025*math.sin(t*9),10); a=Bd.mesh('Bâton',V_,F,U,mk[0])
    V_=[];F=[];U=[]; tube(V_,F,U,[Vector((-.09-.93*i/10,0,0)) for i in range(11)],lambda t:.0066-.0022*t,8); b=Bd.mesh('b',V_,F,U,mk[1])
    V_=[];F=[];U=[]; tube(V_,F,U,[Vector((-.965,0,0)),Vector((-.972,0,0)),Vector((-.978,0,0))],lambda t:.021*math.sin(math.pi*(.15+.7*t)),12); d=Bd.mesh('d',V_,F,U,mk[0]); select([a,b,d],a); bpy.ops.object.join(); return a
def hold(arm,rig,ob,HF,s):
    c,a,k=HF; M=rig.rest[B+s+' Hand']; w=(M.to_3x3().normalized()@basis(a,k)).to_4x4(); w.translation=M@c; ob.parent=arm; ob.parent_type='BONE'; ob.parent_bone=B+s+' Hand'; bpy.context.view_layer.update(); ob.matrix_world=w
def helmet(arm,centre,mat,mat2):
    """Vented half-shell with a short peak."""
    V_=[];F=[];U=[];R=48;n=14
    for i in range(n+1):
        e=math.pi/2*(1-i/n*1.16)
        for k in range(R+1):
            a=TAU*k/R; back=max(0,math.sin(a)); rib=.006*math.cos(5*a*1.0)*math.sin(min(1,i/6)*math.pi/2) if i<n else 0; r=1+rib*5*(.4+.6*abs(math.cos(a)))
            p=Vector((.104*math.cos(e)*math.cos(a)*r,(.128+.012*back)*math.cos(e)*math.sin(a)*r,.112*math.sin(e)*r-(.030*back if i>9 else 0))); V_.append(p+Vector(centre)); U.append((k/R,i/n))
    for i in range(n):
        for k in range(R): a=i*(R+1)+k; F.append((a,a+1,a+R+2,a+R+1))
    o=extra('Casque',arm,B+'Head',V_,F,U,mat); o.data.materials.append(mat2)
    for p in o.data.polygons:
        i=p.vertices[0]//(R+1); k=p.vertices[0]%(R+1)
        if 2<i<11 and (k*10//R)%2==1 and (k%5 in(1,2,3)): p.material_index=1
    V_=[];F=[];U=[]
    for i in range(5):
        for k in range(13): x=(k/12-.5)*2; V_.append(Vector((x*.082*(1-.05*i),-.112-.017*i+.045*x*x,.030-.006*i*(1)+.004-.012*x*x))+Vector(centre)); U.append((k/12,i/4))
    for i in range(4):
        for k in range(12): a=i*13+k; F.append((a,a+1,a+14,a+13))
    p=extra('Visière',arm,B+'Head',V_,F,U,mat); s=p.modifiers.new('S','SOLIDIFY'); s.thickness=.004; select([p],p); bpy.ops.object.modifier_move_to_index(modifier='S',index=0); bpy.ops.object.modifier_apply(modifier='S'); return [o,p]
def traileur():
    def extra_(rig,A): pass
    lie=[]
    def attack(rig,base,HR,HL):
        n=30; out=[]; K=[(0,None),(.30,((-.36,.10,1.70),(0,.74,.67),-10,34,.03,.25)),(.48,((-.10,-.60,1.44),(-.05,.985,.16),20,-28,.06,.42)),(.62,((-.05,-.56,1.30),(-.05,.97,.24),24,-32,.08,.42)),(1,None)]
        M=rig.fk(base); c0=M[B+'R Hand']@HR[0]; a0=(M[B+'R Hand'].to_3x3().normalized()@HR[1]); feet_={s:M[B+s+' Foot'].translation.copy() for s in 'LR'}; z=(tuple(c0),tuple(a0),0,0,0,0); K=[(t,k or z) for t,k in K]
        for i in range(n):
            t=i/(n-1); k=max(j for j in range(len(K)-1) if K[j][0]<=t+1e-9); a,b=K[k],K[k+1]; f=ease((t-a[0])/(b[0]-a[0])); f=f*f if k==1 else f; L=lambda j:a[1][j]+(b[1][j]-a[1][j])*f; P=copy(base); P[1].z-=L(4); P[1].y-=L(5)*.4; torso(rig,P,L(2),L(3))
            ax=Vector(a[1][1]).normalized().lerp(Vector(b[1][1]).normalized(),f); grip(rig,P,'R',HR,Vector(a[1][0]).lerp(Vector(b[1][0]),f),ax,(0,-ax.z,ax.y),(-.8,.35,1.35))
            foot(rig,P,'L',feet_['L']+Vector((0,-L(5),.05*math.sin(math.pi*f) if k in(0,3) else 0)),yaw=6); foot(rig,P,'R',feet_['R'],pitch=30*L(5),yaw=-16); out.append(P)
        return {'attaque':out}
    def poles(rig,A,HF):
        for key in('attente','marche','course'):
            for P in A[key]:
                M=rig.fk(P)
                for s in 'RL':
                    H=M[B+s+' Hand']; c=H@HF[s][0]; sh=M[B+s+' UpperArm'].translation; sw=(sh.y-c.y)/.45   # +1 hand forward, -1 behind
                    t=(.30 if key=='attente' else .62)-.34*max(-1,min(1,sw)) if key!='attente' else .16; d=Vector((0,-math.sin(t),math.cos(t)))
                    x=.05 if s=='L' else -.05; grip(rig,P,s,HF[s],c+Vector((x,-.03,.05 if key!='attente' else .02)),d,(0,-math.cos(t),-math.sin(t)),(sh.x*3.2,sh.y+.5,1.05))
    P=Bd.person('Sports_Male_04','traileur','walk_neutral_02','run_neutral_01',('idle_breathe_01',1,83),attack,(1.0,1.0),custom=dict(poles=poles,skin=skin,extra=lambda o,arm,rig,HR,HL:lie_(o,arm,rig,HR,HL)))
    return P
def lie_(o,arm,rig,HR,HL):
    vest=flat('traileur gilet',(.62,.20,.015),.62); noir=flat('traileur sangle',(.018,.018,.02),.7); carb=flat('traileur carbone',(.02,.022,.026),.32); cork=flat('traileur mousse',(.05,.05,.055),.9)
    v=shell(o,arm,'Gilet',lambda c:1.10<c.z<1.47 and abs(c.x)<.185 and not(c.y<-.05 and abs(c.x)<.040) and not(c.y<0 and abs(c.x)>.115 and c.z<1.33),lambda c:.010+(.032*max(0,min(1,(c.y-.04)/.07)) if c.z<1.42 else 0),vest)
    s=[]
    for z in(1.20,1.33): 
        V_=[];F=[];U=[]; tube(V_,F,U,[Vector((x,-.128-.018*math.cos(x*20)+(.012 if z<1.3 else .0),z)) for x in(-.055,-.03,0,.03,.055)],lambda t:.0055,6); s.append(extra('Sangle',arm,B+'Spine2',V_,F,U,noir))
    V_=[];F=[];U=[];R=40                                                     # headband
    for i,(dz,r) in enumerate([(-.020,1.0),(-.018,1.035),(.018,1.03),(.020,1.0)]):
        for k in range(R+1): a=TAU*k/R; V_.append(Vector((.0765*r*math.cos(a),.0985*r*math.sin(a)-.018,1.728+dz+.018*math.sin(a)*-1))); U.append((k/R,i/3))
    for i in range(3):
        for k in range(R): a=i*(R+1)+k; F.append((a,a+1,a+R+2,a+R+1))
    band=extra('Bandeau',arm,B+'Head',V_,F,U,vest); ps=[]
    for s_,HF in(('R',HR),('L',HL)): p=pole((cork,carb)); hold(arm,rig,p,HF,s_); ps.append(p)
    return [v,band]+s+ps
# ------------------------------------------------------------------ bike
AX=dict(ar=Vector((0,.56,.368)),av=Vector((0,-.62,.368)),bb=Vector((0,.13,.345)))
def bike(arm):
    al=flat('vtt cadre',(.018,.16,.20),.30); no=flat('vtt noir',(.014,.014,.016),.62); ch=flat('vtt chrome',(.48,.49,.50),.28); ch.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value=.9; pn=flat('vtt pneu',(.017,.016,.015),.95)
    st=Vector((0,.30,.86)); ht=Vector((0,-.40,.865)); hb=Vector((0,-.435,.745)); V=lambda *a:Vector(a); parts={'Velo':[],'RoueAv':[],'RoueAr':[],'Pedalier':[]}
    def T(b,pts,r,m,R=10):
        V_=[];F=[];U=[]; tube(V_,F,U,pts,r if callable(r) else (lambda t:r),R); parts[b].append((V_,F,U,m))
    f='Velo'; bb=AX['bb']; ar=AX['ar']; av=AX['av']
    T(f,[bb,bb.lerp(hb,.5)+V(0,0,-.012),hb],.029,al,14); T(f,[st.lerp(bb,.22),ht.lerp(st,.5)+V(0,0,-.03),ht],.022,al,12); T(f,[bb,st.lerp(bb,.10)],.019,al); T(f,[st.lerp(bb,.12),st+V(0,.022,.085)],.0145,no); T(f,[hb+V(0,-.004,-.02),ht+V(0,.004,.02)],.031,al,14)
    for s in(-1,1):
        T(f,[bb+V(s*.03,.03,0),bb.lerp(ar,.5)+V(s*.062,0,.01),ar+V(s*.068,0,0)],.0115,al,8); T(f,[st.lerp(bb,.25)+V(s*.016,.01,0),ar.lerp(st,.45)+V(s*.056,0,0),ar+V(s*.068,0,.005)],.0095,al,8)
        T(f,[av+V(s*.063,0,0),av+V(s*.063,.055,.20),av+V(s*.060,.10,.33)],lambda t:.0215-.002*t,no,12); T(f,[av+V(s*.060,.095,.31),av+V(s*.058,.125,.43)],.0155,ch,12); T(f,[V(s*.05,-.452,.975),V(s*.17,-.445,.995),V(s*.375,-.400,1.0)],lambda t:.0125,no,8); T(f,[V(s*.255,-.420,.999),V(s*.382,-.398,1.0)],.0175,no,10); T(f,[V(s*.245,-.43,.99),V(s*.29,-.485,.975),V(s*.36,-.475,.972)],.0048,ch,6)
    T(f,[av+V(-.062,.125,.43),av+V(.062,.125,.43)],.021,no,10); T(f,[ht+V(0,0,.02),V(0,-.41,.93),V(0,-.452,.975)],.018,no); T(f,[V(-.055,-.452,.975),V(.055,-.452,.975)],.0165,no)
    V_=[];F=[];U=[]                                                          # saddle
    for i in range(11):
        t=i/10; y=.455-.27*t; w=.070*(1-t)**.65+.017; z=st.z+.098-.010*math.sin(t*3.1)
        for k in range(12): a=TAU*k/12; V_.append(V(w*math.cos(a),y,z+(.016 if math.sin(a)>0 else .024)*math.sin(a))); U.append((k/12,t))
    for i in range(10):
        for k in range(12): a=i*12+k;b=i*12+(k+1)%12; F.append((a,b,b+12,a+12))
    parts[f].append((V_,F,U,no))
    for b,c in(('RoueAv',av),('RoueAr',ar)):
        V_=[];F=[];U=[];R=56;q=14
        for i in range(R+1):
            a=TAU*i/R; kn=.0045*(i%2)
            for k in range(q): t=TAU*k/q; r=.337+(.0295+(kn if abs(math.sin(t))<.97 and math.cos(t)>.3 else 0))*math.cos(t); V_.append(c+V(.0285*math.sin(t),r*math.cos(a),r*math.sin(a))); U.append((i/R*20,k/q))
        for i in range(R):
            for k in range(q): F.append((i*q+k,i*q+(k+1)%q,(i+1)*q+(k+1)%q,(i+1)*q+k))
        parts[b].append((V_,F,U,pn)); V_=[];F=[];U=[]
        for i in range(R+1):
            a=TAU*i/R
            for k,(x,r) in enumerate([(-.015,.314),(-.013,.292),(.013,.292),(.015,.314)]): V_.append(c+V(x,r*math.cos(a),r*math.sin(a))); U.append((i/R,k/3))
        for i in range(R):
            for k in range(3): F.append((i*4+k,i*4+k+1,i*4+k+5,i*4+k+4))
        parts[b].append((V_,F,U,no)); T(b,[c+V(-.055,0,0),c+V(.055,0,0)],.0165,ch,12)
        for i in range(24): a=TAU*i/24; o=(.42 if i%4<2 else -.42); s=1 if i%2 else -1; T(b,[c+V(s*.026,.022*math.cos(a+o*3),.022*math.sin(a+o*3)),c+V(0,.296*math.cos(a),.296*math.sin(a))],.0012,ch,4)
        V_=[];F=[];U=[]                                                      # disc
        for i in range(33):
            for r in(.052,.082): a=TAU*i/32; V_.append(c+V(-.046,r*math.cos(a),r*math.sin(a))); U.append((i/32,r))
        for i in range(32): F.append((i*2,i*2+1,i*2+3,i*2+2))
        parts[b].append((V_,F,U,ch))
    V_=[];F=[];U=[]                                                          # chainring and cassette
    for (c,R0,b,x) in((bb,.072,'Pedalier',-.047),(ar,.060,'RoueAr',-.040)):
        V_=[];F=[];U=[]
        for i in range(65):
            for r in(R0*.62,R0*(1+.05*(i%2))): a=TAU*i/64; V_.append(c+V(x,r*math.cos(a),r*math.sin(a))); U.append((i/64,r))
        for i in range(64): F.append((i*2,i*2+1,i*2+3,i*2+2))
        parts[b].append((V_,F,U,ch))
    for s in(1,-1): T(f,[ar+V(-.043,.0,s*.060),bb+V(-.047,0,s*.072)],.0035,no,5)
    T('Pedalier',[bb+V(-.075,0,0),bb+V(.075,0,0)],.017,ch,10)
    for s in(-1,1): T('Pedalier',[bb+V(s*.072,0,0),bb+V(s*.078,0,-s*.170)],lambda t:.0135-.003*t,no,8)
    for s in(-1,1):                                                          # pedals stay level with the crank bone's children
        parts.setdefault('Pedale'+('G' if s>0 else 'D'),[]); c=bb+V(s*.125,0,-s*.170); V_=[c+V(x*.050,y*.048,z*.009) for x in(-1,1) for y in(-1,1) for z in(-1,1)]; F=[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]; parts['Pedale'+('G' if s>0 else 'D')].append((V_,F,[(0,0)]*8,no))
    select([arm],arm); bpy.ops.object.mode_set(mode='EDIT'); eb=arm.data.edit_bones
    for n,h,p in(('Velo',V(0,0,.0),None),('RoueAv',av,'Velo'),('RoueAr',ar,'Velo'),('Pedalier',bb,'Velo'),('PedaleG',bb+V(.125,0,-.170),'Pedalier'),('PedaleD',bb+V(-.125,0,.170),'Pedalier')):
        e=eb.new(n); e.head=h; e.tail=h+V(0,0,.12); e.roll=0
        if p:e.parent=eb[p]
    bpy.ops.object.mode_set(mode='OBJECT'); out=[]; bym={}
    for b,L in parts.items():
        for V_,F,U,m in L: bym.setdefault(m,[]).append((b,V_,F,U))
    for m,L in bym.items():
        A=[];F2=[];U2=[];ids={}
        for b,V_,F,U in L: st=len(A); A+=V_; U2+=U; F2+=[tuple(i+st for i in f_) for f_ in F]; ids.setdefault(b,[]).extend(range(st,len(A)))
        o=extra('Vélo '+m.name.split()[-1],arm,ids,A,F2,U2,m)
        if m is no or m is ch or m is al:
            pass
        out.append(o)
    return out
def vtt():
    reset(); arm,ms=load_avatar(find('Female_Adult_12.fbx')); skin(ms,'vtt'); rig=Rig(arm); P=rig.pose()
    for s in 'RL': curl(rig,P,s,1.0,thumb=1)
    HF={s:handframe(rig,P,s) for s in 'RL'}; Bd.frown(rig,arm); keep=[n for n in rig.names if not isface(n) and 'Finger' not in n]; rig=collapse(arm,ms,rig,P,keep)
    for p in arm.pose.bones:p.location=(0,0,0)
    HR=rig.rest[B+'Head'].translation; bk=bike(arm); cas=helmet(arm,(0,HR.y+.004,HR.z+.105),flat('vtt casque',(.62,.60,.05),.34),no_:=flat('vtt mousse',(.02,.02,.022),.8))
    HRig=Rig.__new__(Rig); HRig.__dict__.update(rig.__dict__)
    leg=(rig.rest[B+'L Thigh'].translation-rig.rest[B+'L Calf'].translation).length+(rig.rest[B+'L Calf'].translation-rig.rest[B+'L Foot'].translation).length
    A={}; VEL={}
    def ride(ph,stand=0,lean=0,bob=0,pull=0,pitch=0,off=(0,0)):
        """Feet on the turning pedals, hands on the grips, hips over the saddle."""
        P=rig.pose(); hip=Vector((0,.345-.12*stand,.985+.10*stand+bob)); P[1].x,P[1].y,P[1].z=hip.x,hip.y+.02,hip.z
        rig.turn(P,B+'Pelvis',(1,0,0),30+6*stand)
        for b in('Spine','Spine1','Spine2'): rig.turn(P,B+b,(1,0,0),(26 if b!='Spine2' else 8)*.62-pull*6)
        rig.turn(P,B+'Neck',(1,0,0),-22); rig.turn(P,B+'Head',(1,0,0),-26+pull*8)
        for s,x in(('L',1),('R',-1)):
            grip(rig,P,s,HF[s],(x*.335,-.408,1.002),(-x,-.12*0,0),(0,-.82,-.45),(x*.62,.05,.98)); a=ph+(0 if x>0 else math.pi); c=AX['bb']; ped=Vector((x*.125,c.y+.170*math.sin(a),c.z-.170*math.cos(a)))
            an=ped+Vector((-x*.012,.105,.088+.022*math.sin(a))); knee=Vector((x*.13,-.60,.9)); foot(rig,P,s,an,pitch=10+10*math.sin(a+.6),yaw=x*3,hint=knee)
        return P
    def bk_(ph,wh,tilt=0,pitch=0,dz=0,dy=0,dx=0): return dict(ph=ph,wh=wh,tilt=tilt,pitch=pitch,dz=dz,dy=dy,dx=dx)
    def world(P,v):
        """Tilt rider and bike together about the ground contact."""
        R=Matrix.Rotation(math.radians(v['tilt']),4,'Y')@Matrix.Rotation(math.radians(v['pitch']),4,'X'); piv=Vector((0,.56,.0)) if v['pitch']<0 else Vector((0,0,0)); M=Matrix.Translation(piv+Vector((v['dx'],v['dy'],v['dz'])))@R@Matrix.Translation(-piv); q=copy(P); W=M@q[1]; q[1].x,q[1].y,q[1].z=W; b=rig.base({rig.root:None},rig.root) if False else rig.rest[rig.root].to_quaternion(); cur=b@q[0][rig.root]; q[0][rig.root]=(b.inverted()@(M.to_quaternion()@cur)).normalized(); v['M']=M; return q
    def clip(n,f): out=[];vs=[]; [ (out.append(world(p,v)),vs.append(v)) for p,v in (f(i/n) for i in range(n+1)) ]; return out,vs
    A['marche'],VEL['marche']=clip(30,lambda t:(ride(TAU*t,0,bob=.004*S2(2*t)),bk_(TAU*t,TAU*1.0*t,tilt=1.2*S2(t))))
    A['course'],VEL['course']=clip(18,lambda t:(ride(TAU*t,1,bob=.012*S2(2*t)),bk_(TAU*t,TAU*2*t,tilt=4.5*S2(t))))
    A['attente'],VEL['attente']=clip(80,lambda t:(ride(.9+.10*S2(t),0,bob=.003*S2(3*t)),bk_(.9+.10*S2(t),.12*S2(t),tilt=2.2*S2(t)+.8*S2(2*t))))
    def at(t):
        u=ease(min(1,t/.42)) if t<.42 else (1-min(1,(t-.42)/.14)**2 if t<.56 else 0); return ride(1.4,.9,pull=u),bk_(1.4,TAU*1.0*t,pitch=-27*u)
    A['attaque'],VEL['attaque']=clip(26,at)
    def ch(t):
        f=min(1,t/.62); u=f*f; b=.0 if t<.62 else .03*math.sin(math.pi*min(1,(t-.62)/.16)); return ride(1.2,.3,pull=-.6*u),bk_(1.2,TAU*1.2*t*(1-t*.6),tilt=81*u,dz=.045*u+b,dy=-.55*ease(min(1,t/.8)),dx=.12*u)
    A['chute'],VEL['chute']=clip(34,ch)
    for P,t in zip(A['chute'],[i/34 for i in range(35)]):                     # she lets go of the bars as the bike slides out
        u=ease(max(0,min(1,(t-.35)/.4)))
        if u>0:
            M=rig.fk(P); 
            for s,g in(('L',(.75,-.55,.06)),('R',(.55,-1.25,.07))): sh=M[B+s+' UpperArm'].translation; hand(rig,P,s,Vector((sh.x+(.18 if s=='L' else .22),sh.y+(-.25 if s=='L' else -.38),.07 if s=='L' else .12)),sh+Vector((.1,-.1,.4)),u)
    rig.velo=VEL; return arm,ms+bk+cas,rig,A
S2=lambda t:math.sin(TAU*t)
def poser(rig,v):
    pb=rig.arm.pose.bones; q=lambda n:setattr(pb[n],'rotation_mode','QUATERNION'); [q(n) for n in('Velo','RoueAv','RoueAr','Pedalier','PedaleG','PedaleD')]
    X=lambda n,a:setattr(pb[n],'rotation_quaternion',(rig.arm.data.bones[n].matrix_local.to_quaternion().inverted()@Quaternion((1,0,0),a)@rig.arm.data.bones[n].matrix_local.to_quaternion()))
    r=rig.arm.data.bones['Velo'].matrix_local; m=r.inverted()@v['M']@r; pb['Velo'].location=m.translation; pb['Velo'].rotation_quaternion=m.to_quaternion(); X('RoueAv',v['wh']); X('RoueAr',v['wh']); X('Pedalier',v['ph']); X('PedaleG',-v['ph']); X('PedaleD',-v['ph'])
if __name__=='__main__':
    import sys
    textures.human('Sports_Male_04','m026','traileur'); textures.human('Female_Adult_12','f012','vtt'); rows=[]
    for n in sys.argv[1:]:
        r=globals()[n](); arm,ms,rig,A=r; fs=[]; [arm.animation_data.nla_tracks.remove(t) for t in list(arm.animation_data.nla_tracks)] if arm.animation_data else None; print(n,sum(len(m.data.polygons) for m in ms))
        for k in A:
            for i in range(5):
                j=round(i*(len(A[k])-1)/4) if k in('attaque','chute','effondrement') else int(i*len(A[k])/5); show(rig,A[k][j]); 
                if n=='vtt': poser(rig,rig.velo[k][j])
                light(target=(0,0,.85),dist=4.4,az=78 if k!='chute' else 40,el=7,samples=6,res=(300,300)); f=f'/tmp/{n}_{k}{i}.jpg'; shot(f); fs.append(f)
        k='course'; show(rig,A[k][3]); 
        if n=='vtt': poser(rig,rig.velo[k][3])
        for az in(20,55,-120,150,90): light(target=(0,0,.95),dist=3.6,az=az,el=8,samples=12,res=(300,300)); f=f'/tmp/{n}_v{az}.jpg'; shot(f); fs.append(f)
        sheet(fs,f't10_{n}.jpg',10)
