"""Building kit, in game coordinates (x right, y up, z forward). Boards, blocks, tiles, and ambient occlusion by ray casting."""
import numpy as np,math,json,struct
TAU=2*math.pi
def Rx(a): c,s=math.cos(a),math.sin(a); return np.array([[1,0,0],[0,c,-s],[0,s,c]])
def Ry(a): c,s=math.cos(a),math.sin(a); return np.array([[c,0,s],[0,1,0],[-s,0,c]])
def Rz(a): c,s=math.cos(a),math.sin(a); return np.array([[c,-s,0],[s,c,0],[0,0,1]])
I3=np.eye(3)
BANDES={'bardage':[(i*78.77+44,i*78.77+112) for i in range(12)],'planches':[(66,214),(222,345),(381,494),(530,652),(660,788),(818,940)],'parquet':[(70,172),(298,355),(362,420),(567,634),(828,912)],'table':[(20,300),(320,640),(660,1000)],
 'gres':[(170,310),(545,650)]}
for q_,w_ in(('poutre','bardage'),('porte','planches'),('volet','planches'),('menuiserie','planches')): BANDES[q_]=BANDES[w_]
BLOCS=[(.31,.175,.76,.305),(.05,.17,.29,.31),(.0,.33,.18,.47),(.33,.335,.49,.465),(.62,.48,.87,.62),(.44,.485,.61,.62)]
class Bat:
    def __init__(s,graine=1): s.m={}; s.r=np.random.RandomState(graine); s.T=np.eye(4); s.solides=[]; s.obst=[]
    def _acc(s,mat): return s.m.setdefault(mat,dict(p=[],n=[],u=[],c=[],f=[],k=0))
    def add(s,mat,P,N,U,C,F):
        P=np.asarray(P,float)@s.T[:3,:3].T+s.T[:3,3]; N=np.asarray(N,float)@s.T[:3,:3].T; a=s._acc(mat); a['p'].append(P); a['n'].append(N); a['u'].append(np.asarray(U,float)); C=np.asarray(C,float); a['c'].append(np.broadcast_to(C,(len(P),3)) if C.ndim==1 else C); a['f'].append(np.asarray(F,int)+a['k']); a['k']+=len(P)
    def place(s,x=0,y=0,z=0,ry=0): s.T=np.eye(4); s.T[:3,:3]=Ry(ry); s.T[:3,3]=(x,y,z)
    def teinte(s,t=1.,v=.12): g=t*(1+s.r.uniform(-v,v)); return np.array([g*(1+s.r.uniform(-.03,.03)),g,g*(1+s.r.uniform(-.04,.04))])
    # ---- boards and blocks -----------------------------------------------------------------
    def bois(s,mat,c,taille,R=I3,ch=.006,teinte=1.,v=.13,ech=2.1,bout='bout',cour=0.,div=None):
        """a board or beam: the grain follows its longest side, each piece samples a single plank of the scan"""
        L=np.array(taille,float); ax=int(np.argmax(L)); o=[i for i in range(3) if i!=ax]; R=np.asarray(R); c=np.array(c,float); b=BANDES.get(mat,[(0,1024)]); b=b[s.r.randint(len(b))]; u0=s.r.rand(); t=s.teinte(teinte,v); h=L/2; ch=min(ch,h[o[0]]*.45,h[o[1]]*.45)
        n=div or max(1,int(L[ax]/.8)); ts=np.linspace(-1,1,n+1); per=h[o[0]]*2+h[o[1]]*2
        # profile of the section, with chamfered corners
        a0,a1=h[o[0]],h[o[1]]; pr=[(-a0+ch,-a1),(a0-ch,-a1),(a0,-a1+ch),(a0,a1-ch),(a0-ch,a1),(-a0+ch,a1),(-a0,a1-ch),(-a0,-a1+ch)]; nn=[(0,-1),(1,0),(0,1),(-1,0)]; sg=1 if np.cross(np.eye(3)[o[0]],np.eye(3)[o[1]])[ax]>0 else -1
        P=[];N=[];U=[];F=[]
        for q in range(4):
            i,j=pr[2*q],pr[2*q+1]; w=math.hypot(j[0]-i[0],j[1]-i[1]); k=len(P)
            for t_ in ts:
                for m_,e in((i,0),(j,1)):
                    p=np.zeros(3); p[ax]=t_*h[ax]; p[o[0]]=m_[0]; p[o[1]]=m_[1]+cour*(1-t_*t_); P.append(p); v_=np.zeros(3); w2=.22*(1 if e else -1); d=nn[q]; dt=(j[0]-i[0],j[1]-i[1]); l=max(w,1e-6); v_[o[0]]=d[0]+dt[0]/l*w2; v_[o[1]]=d[1]+dt[1]/l*w2; N.append(v_/np.linalg.norm(v_)); U.append((u0+(t_*h[ax]+h[ax])/ech,1-(b[0]+(b[1]-b[0])*(e if q%2==0 else .15+.5*e))/1024))
            for a in range(n): A=k+2*a; F+=[(A,A+1,A+3),(A,A+3,A+2)] if sg>0 else [(A,A+3,A+1),(A,A+2,A+3)]
            i2=pr[(2*q+2)%8]; k=len(P)                      # chamfer
            for t_ in(-1,1):
                for m_,d in((j,nn[q]),(i2,nn[(q+1)%4])): p=np.zeros(3); p[ax]=t_*h[ax]; p[o[0]]=m_[0]; p[o[1]]=m_[1]+cour*(1-t_*t_); P.append(p); v_=np.zeros(3); v_[o[0]]=nn[q][0]+nn[(q+1)%4][0]; v_[o[1]]=nn[q][1]+nn[(q+1)%4][1]; N.append(v_/np.linalg.norm(v_)); U.append((u0+(t_*h[ax]+h[ax])/ech,1-b[0 if m_ is j else 1]/1024))
            F+=[(k,k+1,k+3),(k,k+3,k+2)] if sg>0 else [(k,k+3,k+1),(k,k+2,k+3)]
        P=np.array(P)@R.T+c; s.add(mat,P,np.array(N)@R.T,U,t,F)
        for t_ in(-1,1):                                      # end grain
            Q=[];M=[]; V=[]
            for m_ in pr: p=np.zeros(3); p[ax]=t_*h[ax]; p[o[0]],p[o[1]]=m_; Q.append(p); e=np.zeros(3); e[ax]=t_; M.append(e); V.append((.5+m_[0]*.9,.5+m_[1]*.9))
            f=[(0,i,i+1) for i in range(1,7)]; f=f if (t_*sg>0) else [(a,c_,b_) for a,b_,c_ in f]; s.add(bout if bout else mat,np.array(Q)@R.T+c,np.array(M)@R.T,V,t*.8,f)
    def bloc(s,mat,c,taille,R=I3,ch=.018,teinte=1.,v=.10,bossue=.0,uv=None,ech=1.8):
        """dressed stone: chamfered, slightly bulging, each block takes a single stone of the scan"""
        h=np.array(taille,float)/2; R=np.asarray(R); t=s.teinte(teinte,v); q=uv or (BLOCS[s.r.randint(len(BLOCS))] if mat=='gres' else None); ch=min(ch,h.min()*.4)
        for ax in range(3):
            for sg in(-1,1):
                a,b=[(1,2),(2,0),(0,1)][ax]; n=2 if bossue else 1; P=[];N=[];U=[];F=[]; du,dv=s.r.rand(2)
                for i in range(n+1):
                    for j in range(n+1):
                        x,y=i/n*2-1,j/n*2-1; p=np.zeros(3); p[a]=x*(h[a]-ch); p[b]=y*(h[b]-ch); inn=0<i<n and 0<j<n; p[ax]=sg*(h[ax]+(bossue*s.r.uniform(.3,1) if inn else 0)); P.append(p); m_=np.zeros(3); m_[ax]=sg; m_[a]=x*.18; m_[b]=y*.18; N.append(m_/np.linalg.norm(m_))
                        A,B_=(a,b) if ax==0 else ((a,b) if ax==2 else (b,a)); X,Y=(x,y) if ax!=1 else (y,x)
                        if ax==0: X,Y=y,x
                        U.append((q[0]+(q[2]-q[0])*(X+1)/2,1-(q[1]+(q[3]-q[1])*(1-(Y+1)/2))) if q else (du+X*h[[2,0,0][ax]]/ech,dv+Y*h[[1,2,1][ax]]/ech))
                for i in range(n):
                    for j in range(n): k=i*(n+1)+j; e=[(k,k+n+1,k+n+2),(k,k+n+2,k+1)]; F+=e if sg>0 else [(x_,z_,y_) for x_,y_,z_ in e]
                s.add(mat,np.array(P)@R.T+c,np.array(N)@R.T,U,t,F)
        # chamfers: 12 edge strips and 8 corner triangles
        P=[];N=[];U=[];F=[]
        for ax in range(3):
            a,b=[(1,2),(2,0),(0,1)][ax]
            for sa in(-1,1):
                for sb in(-1,1):
                    k=len(P)
                    for e in(-1,1):
                        for w in(0,1): p=np.zeros(3); p[ax]=e*(h[ax]-ch); p[a]=sa*(h[a]-(0 if w==0 else ch)); p[b]=sb*(h[b]-(ch if w==0 else 0)); P.append(p); m_=np.zeros(3); m_[a]=sa; m_[b]=sb; N.append(m_/1.414); U.append(((q[0]+q[2])/2+e*.05,1-(q[1]+.01+.012*w)) if q else (e*h[ax]/ech,.02*w))
                    f=[(k,k+1,k+3),(k,k+3,k+2)]; n_=np.cross(P[k+1]-P[k],P[k+3]-P[k]); F+=f if n_@N[k]>0 else [(x_,z_,y_) for x_,y_,z_ in f]
        for sx in(-1,1):
            for sy in(-1,1):
                for sz in(-1,1):
                    k=len(P); S_=np.array([sx,sy,sz])
                    for w in range(3): p=S_*(h-ch); p[w]=S_[w]*h[w]; P.append(p); N.append(S_/1.732); U.append(((q[0]+q[2])/2,1-q[1]-.02) if q else (0,0))
                    F.append((k,k+1,k+2) if sx*sy*sz>0 else (k,k+2,k+1))
        s.add(mat,np.array(P)@R.T+c,np.array(N)@R.T,U,t*1.04,F)
    def pan(s,mat,o,U_,V_,lu,lv,ech=2.,trous=(),pas=.45,teinte=1.,duv=(0,0),tourne=False):
        """flat wall from o along unit vectors U_,V_, with rectangular holes (u0,v0,u1,v1); normal = U x V"""
        U_,V_=np.array(U_,float),np.array(V_,float); n=np.cross(U_,V_); o=np.array(o,float); cu={0,lu}; cv={0,lv}
        for a,b,c,d in trous: cu|={a,c}; cv|={b,d}
        def fin(c,l):
            c=sorted(x for x in c if 0<=x<=l); r=[c[0]]
            for x in c[1:]:
                k=max(1,int(math.ceil((x-r[-1])/pas))); a=r[-1]; r+=[a+(x-a)*i/k for i in range(1,k+1)]
            return r
        us,vs=fin(cu,lu),fin(cv,lv); P=[o+U_*u+V_*v for u in us for v in vs]; T=[((u+duv[0])/ech,(v+duv[1])/ech) for u in us for v in vs]; T=[(b,a) for a,b in T] if tourne else T; F=[]; w=len(vs)
        for i in range(len(us)-1):
            for j in range(w-1):
                mu,mv=(us[i]+us[i+1])/2,(vs[j]+vs[j+1])/2
                if any(a<mu<c and b<mv<d for a,b,c,d in trous): continue
                k=i*w+j; F+=[(k,k+w,k+w+1),(k,k+w+1,k+1)]
        s.add(mat,P,[n]*len(P),T,np.array([teinte]*3) if np.isscalar(teinte) else teinte,F)
    def cylindre(s,mat,c,r,l,R=I3,n=14,m=1,teinte=1.,v=.1,bout='bout',ech=1.5,irr=0.,r2=None,rep=1.):
        """axis along local y"""
        c=np.array(c,float); r2=r if r2 is None else r2; t=s.teinte(teinte,v); P=[];N=[];U=[];F=[]; ph=s.r.uniform(0,6,3); u0,v0=s.r.rand(2); prof=lambda a,h:1+irr*(math.sin(2*a+ph[0])*.6+math.sin(3*a+ph[1]+h*2)*.4)
        for i in range(m+1):
            h=i/m; q=r+(r2-r)*h
            for j in range(n+1): a=TAU*j/n; e=q*prof(a,h); P.append((math.cos(a)*e,(h-.5)*l,math.sin(a)*e)); N.append((math.cos(a),0,math.sin(a))); U.append((u0+rep*j/n,v0+h*l/ech))
        w=n+1
        for i in range(m):
            for j in range(n): k=i*w+j; F+=[(k,k+w,k+w+1),(k,k+w+1,k+1)]
        s.add(mat,np.array(P)@np.asarray(R).T+c,np.array(N)@np.asarray(R).T,U,t,F)
        if bout:
            for sg in(-1,1):
                q=(r if sg<0 else r2); a0=s.r.uniform(0,6); P=[(0,sg*l/2,0)]+[(math.cos(TAU*j/n)*q*prof(TAU*j/n,(sg+1)/2),sg*l/2,math.sin(TAU*j/n)*q*prof(TAU*j/n,(sg+1)/2)) for j in range(n+1)]; F=[(0,j+1,j) if sg>0 else (0,j,j+1) for j in range(1,n+1)]; F=[(a,c_,b) if False else (a,b,c_) for a,b,c_ in F]; U=[(.5,.5)]+[(.5+.47*math.cos(TAU*j/n+a0),.5+.47*math.sin(TAU*j/n+a0)) for j in range(n+1)]; s.add(bout,np.array(P)@np.asarray(R).T+c,np.array([(0,sg,0)]*len(P))@np.asarray(R).T,U,s.teinte(1,.08),F)
    def tuiles(s,o,bas,cote,ln,lc,teinte=1.,relief=.030,casse=.03,ech=2.05,mat='tuiles',gros=1):
        """roof covering from the ridge o, going down along `bas`, across along `cote`; real courses, 13 rows by 16 columns in the scan"""
        bas,cote,o=np.array(bas,float),np.array(cote,float),np.array(o,float); n=np.cross(cote,bas); n=n if n[1]>0 else -n; inv=np.cross(cote,bas)@n<0; pr=ech/13; pc=ech/16*gros; nr=int(math.ceil(ln/pr)); nc=int(math.ceil(lc/pc)); r0=s.r.randint(13)
        for i in range(nr):
            P=[];N=[];U=[];C=[];F=[]; a0,a1=i*pr-.02,min(ln,(i+1)*pr)+.035; c0=s.r.randint(16)
            for j in range(nc):
                k=len(P); lev=s.r.uniform(-.004,.006)+(s.r.uniform(.01,.03) if s.r.rand()<casse else 0); dec=s.r.uniform(-.010,.010); t=s.teinte(teinte,.15); w=min(lc,(j+1)*pc)-j*pc
                for q,(x,hh) in enumerate(((0,.0),(.5,.022),(1,0))):
                    for y,z in((a0,.004),(a1+dec,relief+lev),(a1+dec,0.0)): 
                        P.append(o+bas*y+cote*(j*pc+x*w)+n*(z+(hh if z>.001 else hh*.3))); N.append((n+cote*(x-.5)*.55) if z>.001 else bas); U.append(((c0+(j+x*.98+.01)*gros)/16,1-((r0+i)*78.77+34+78*(0 if y==a0 else 1))/1024)); C.append(t if z>.001 else t*.35)
                for q in range(2):
                    a=k+3*q; f=[(a,a+1,a+4),(a,a+4,a+3),(a+1,a+2,a+5),(a+1,a+5,a+4)]; F+=[(x_,z_,y_) for x_,y_,z_ in f] if not inv else f
            N=np.array(N); N/=np.linalg.norm(N,axis=1,keepdims=True); s.add(mat,P,N,U,C,F)
    # ---- finish ----------------------------------------------------------------------------
    def verifie(s):
        for k,a in s.m.items():
            P=np.concatenate(a['p']); N=np.concatenate(a['n']); F=np.concatenate(a['f']); g=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]); d=(g*N[F].mean(1)).sum(1); print(f'{k:10s} {len(F):7d} tri, {100*(d<0).mean():.0f}% inverses')
    def occlusion(s,rayons=40,dist=2.4,sol=True,force=1.,sans=('vitre',),plan=0.):
        import bpy; from mathutils import Vector; from mathutils.bvhtree import BVHTree
        V=[];F=[];k=0
        for m,a in s.m.items():
            if m in sans: continue
            p=np.concatenate(a['p']); f=np.concatenate(a['f'])+k; V.append(p); F.append(f); k+=len(p)
        V=np.concatenate(V); F=np.concatenate(F)
        if sol: b=np.array([(-60,plan,-60),(60,plan,-60),(60,plan,60),(-60,plan,60)],float); F=np.concatenate([F,[(k,k+1,k+2),(k,k+2,k+3)]]); V=np.concatenate([V,b])
        T=BVHTree.FromPolygons(V.tolist(),F.tolist(),all_triangles=True); r=np.random.RandomState(3); g=(1+5**.5)/2; i=np.arange(rayons)+.5; ph=TAU*i/g; z=np.sqrt(1-i/rayons); q=np.sqrt(1-z*z); D=np.column_stack([np.cos(ph)*q,np.sin(ph)*q,z])   # cosine-weighted
        for m,a in s.m.items():
            P=np.concatenate(a['p']); N=np.concatenate(a['n']); N=N/np.linalg.norm(N,axis=1,keepdims=True); C=np.concatenate(a['c']).copy(); key=np.round(np.column_stack([P*200,N*4])).astype(int); _,ix,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); A=np.ones(len(ix))
            for w,j in enumerate(ix):
                n=N[j]; t=np.cross(n,(0,1,0) if abs(n[1])<.9 else (1,0,0)); t/=np.linalg.norm(t); b=np.cross(n,t); o=Vector(P[j]+n*.012); s_=0.
                for d in D:
                    h=T.ray_cast(o,Vector(t*d[0]+b*d[1]+n*d[2]),dist)
                    if h[0] is not None: s_+=(1-h[3]/dist)**.7
                A[w]=1-s_/rayons
            a['ao']=np.clip(A[inv.ravel()],0,1)**(.95*force)*.80+.20; a['c']=[C]
        return s
    def glb(s,chemin,extras=None):
        """game x is mirrored in glTF; the engine's loader mirrors it back"""
        bv=[];ac=[];blob=b'';pr=[];mt=[]
        def buf(x,cible=None):
            nonlocal blob
            blob+=b'\0'*(-len(blob)%4); d=dict(buffer=0,byteOffset=len(blob),byteLength=x.nbytes); 
            if cible: d['target']=cible
            blob+=x.tobytes(); bv.append(d); return len(bv)-1
        meshes=[];nodes=[]
        for m,a in s.m.items():
            P=np.concatenate(a['p']).astype('f4')*np.array([-1,1,1],'f4'); N=np.concatenate(a['n'])*np.array([-1,1,1]); N=N/np.linalg.norm(N,axis=1,keepdims=True); U=np.concatenate(a['u']).astype('f4'); U=np.column_stack([U[:,0],1-U[:,1]]).astype('f4'); C=np.concatenate(a['c'])*(a['ao'][:,None] if 'ao' in a else 1); F=np.concatenate(a['f'])[:,[0,2,1]]
            K=np.column_stack([np.round(P*4096),np.round(N*100),np.round(U*8192),np.round(C*200)]).astype('i8'); _,ix,inv=np.unique(K,axis=0,return_index=True,return_inverse=True); F=inv.ravel()[F]; F=F[(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2])]; P,N,U,C=P[ix],N[ix],U[ix],C[ix]; 
            n8=np.zeros((len(P),4),'i1'); n8[:,:3]=np.round(N*127); c8=np.full((len(P),4),255,'u1'); c8[:,:3]=np.clip(C*.5*255,0,255); idx=F.ravel().astype('u4' if len(P)>65535 else 'u2')
            A={}
            for nom,x,ct,ty,nz in(('POSITION',P,5126,'VEC3',False),('NORMAL',n8,5120,'VEC3',True),('TEXCOORD_0',U,5126,'VEC2',False),('COLOR_0',c8,5121,'VEC4',True)):
                b=buf(np.ascontiguousarray(x),34962); d=dict(bufferView=b,componentType=ct,count=len(P),type=ty)
                if nom=='NORMAL': bv[b]['byteStride']=4
                if nz: d['normalized']=True
                if nom=='POSITION': d['min']=P.min(0).tolist(); d['max']=P.max(0).tolist()
                ac.append(d); A[nom]=len(ac)-1
            b=buf(idx,34963); ac.append(dict(bufferView=b,componentType=5125 if idx.dtype=='u4' else 5123,count=len(idx),type='SCALAR')); mt.append(dict(name=m)); meshes.append(dict(name=m,primitives=[dict(attributes=A,indices=len(ac)-1,material=len(mt)-1)])); nodes.append(dict(name=m,mesh=len(meshes)-1))
        j=dict(asset=dict(version='2.0',generator='Tofaille Warfare kit'),scene=0,scenes=[dict(nodes=list(range(len(nodes))))],nodes=nodes,meshes=meshes,materials=mt,accessors=ac,bufferViews=bv,buffers=[dict(byteLength=len(blob))]); J=json.dumps(j,separators=(',',':')).encode(); J+=b' '*(-len(J)%4); blob+=b'\0'*(-len(blob)%4)
        open(chemin,'wb').write(struct.pack('<4sII',b'glTF',2,12+8+len(J)+8+len(blob))+struct.pack('<I4s',len(J),b'JSON')+J+struct.pack('<I4s',len(blob),b'BIN\0')+blob); print(chemin,(28+len(J)+len(blob))//1024,'Ko',sum(len(np.concatenate(a['f'])) for a in s.m.values()),'triangles')
