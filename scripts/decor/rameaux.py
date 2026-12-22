"""Fir and spruce fronds composed from the twig scans of Poly Haven's fir_tree_01 (CC0)."""
import cv2,numpy as np,math,sys
SRC,NOR,OUT=sys.argv[1:4]                       # branch.webp (colour+alpha), twig normal map, output folder
R=np.random.RandomState(12)
im=cv2.imread(SRC,cv2.IMREAD_UNCHANGED); nor=cv2.resize(cv2.imread(NOR)[:,:,::-1],im.shape[1::-1],interpolation=cv2.INTER_AREA)
im[735:,868:]=0; im[655:680,900:1024]*=1
T={'croix':(195,50,442,322,313,318),'brin':(552,98,603,236,572,234),'fourche':(670,38,960,380,828,378),'rameau':(316,408,656,797,494,794),'vee':(650,462,977,853,808,850),'petit':(508,264,648,411,553,408)}
def twig(n):
    a,b,c,d,x,y=T[n]; i=im[b:d,a:c].astype('f4')/255; N=nor[b:d,a:c].astype('f4')/127.5-1; return i[:,:,2::-1]**2.2,i[:,:,3],N,(x-a,y-b)
TW={n:twig(n) for n in T}; PXM=1150.                    # source pixels per metre: the largest twig is 34 cm long
class Toile:
    def __init__(s,w,h,ppm): s.w,s.h,s.k=w,h,ppm; s.c=np.zeros((h,w,3),'f4'); s.a=np.zeros((h,w),'f4'); s.n=np.zeros((h,w,3),'f4'); s.n[:,:,2]=1; s.d=np.ones((h,w),'f4')
    def pose(s,n,x,y,ang,size=1,lum=1,teinte=(1,1,1),flip=False,ombre=.30):
        """twig n growing from (x,y) in pixels, ang in radians from +x, y up on the sheet"""
        c,a,N,(bx,by)=TW[n]; k=s.k/PXM*size; t=math.pi/2-ang; co,si=math.cos(t)*k,math.sin(t)*k; f=-1 if flip else 1
        M=np.array([[co*f,-si,0],[si*f,co,0]],'f4'); M[:,2]=np.array([x,y])-M[:,:2]@np.array([bx,by]); H,W=a.shape
        P=M[:,:2]@np.array([[0,W,0,W],[0,0,H,H]],'f4')+M[:,2:]; x0,y0=np.floor(P.min(1)).astype(int)-3; x1,y1=np.ceil(P.max(1)).astype(int)+3
        x0,y0=max(0,x0),max(0,y0); x1,y1=min(s.w,x1),min(s.h,y1)
        if x1-x0<3 or y1-y0<3: return
        M[:,2]-=[x0,y0]; sz=(x1-x0,y1-y0); fl=cv2.INTER_AREA if k<.8 else cv2.INTER_LINEAR
        wa=lambda i,b=0:cv2.warpAffine(i,M,sz,flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT,borderValue=b)
        A=wa(a); C=wa(c*a[:,:,None])/np.maximum(A,1e-3)[:,:,None]; V=wa(N); r=slice(y0,y1),slice(x0,x1)
        nx=(V[:,:,0]*f*math.cos(-t)+V[:,:,1]*math.sin(-t)); ny=(-V[:,:,0]*f*math.sin(-t)+V[:,:,1]*math.cos(-t)); V=np.dstack([nx,ny,V[:,:,2]])
        g=int(.02*s.k)|1; sh=cv2.GaussianBlur(np.roll(A,(int(.006*s.k),int(.004*s.k)),(0,1)),(g,g),0); s.d[r]*=1-ombre*sh; s.d[r]=s.d[r]*(1-A)+A
        A3=A[:,:,None]; s.c[r]=s.c[r]*(1-A3)+C*A3*lum*np.array(teinte,'f4'); s.n[r]=s.n[r]*(1-A3)+V*A3; s.a[r]=1-(1-s.a[r])*(1-A)
    def bois(s,pts,e0,e1):
        n=len(pts)
        for i in range(n-1):
            t=i/(n-1); w=max(1.4,(e0*(1-t)+e1*t)*s.k); m=np.zeros((s.h,s.w),'u1'); p=[tuple(int(v*16) for v in q) for q in pts[i:i+2]]; cv2.line(m,p[0],p[1],255,max(1,int(round(w))),cv2.LINE_AA,4)
            A=(m/255.).astype('f4'); A3=A[:,:,None]; s.c=s.c*(1-A3)+A3*np.array([.052,.036,.022],'f4')*(.8+.5*R.rand()); s.a=1-(1-s.a)*(1-A); s.d=s.d*(1-A)+A
    def fin(s):
        c=s.c*s.d[:,:,None]; m=(s.a>.02).astype('f4'); cc=c.copy(); w=m.copy()     # bleed colour under the cut-out, for clean mip levels
        for g in (5,17,65,257): b=cv2.GaussianBlur(c*m[:,:,None],(g,g),0); bw=cv2.GaussianBlur(m,(g,g),0); f=(w<.5)&(bw>1e-3); cc[f]=(b/np.maximum(bw,1e-3)[:,:,None])[f]; w[f]=1
        cc[w<.5]=(c*m[:,:,None]).sum((0,1))/m.sum(); n=s.n.copy(); n[s.a<.05]=(0,0,1); n[:,:,2]=np.maximum(n[:,:,2],.25); n/=np.linalg.norm(n,axis=2,keepdims=True); return cc,s.a,n
def fronde(w,h,m=2.05,larg=.62,dens=1.,tomb=0.):
    """A whole branch from above, base at the bottom of the sheet."""
    s=Toile(w,h,h/m); k=s.k; cx=w/2; ax=lambda t:(cx+math.sin(t*3.1+R0)*.025*k,h-6-t*(h-.17*k)); R0=R.uniform(0,6); items=[]
    s.bois([ax(t) for t in np.linspace(0,.95,18)],.017,.004)
    n=int(25*dens)
    for i in range(n):
        t=.03+.93*(i+R.uniform(-.25,.25))/n; t=min(.95,max(.02,t)); sd=1 if i%2 else -1
        l=larg*(1.03-t)**.72*min(1,.45+t*2.4)*R.uniform(.78,1.1); a=math.radians(R.uniform(46,60)-12*t); items.append((t,sd,l,a))
    for t,sd,l,a in items:
        x,y=ax(t); d=(math.sin(a)*sd,-math.cos(a)); pts=[(x+d[0]*l*u*k,y+d[1]*l*u*k-.10*l*k*u*u) for u in np.linspace(0,.9,6)]; s.bois(pts,.007,.0025)
        ang=math.atan2(-d[1],d[0]); q=max(2,int(l/.075))
        for j in range(q):
            u=(j+.35)/q; px,py=np.array(pts[0])*(1-u)+np.array(pts[-1])*u; v=1 if j%2 else -1; lum=(.62+.40*u)*R.uniform(.88,1.12)*(.8+.25*t)
            tn=(1+.05*R.randn(),1,1-.06*R.rand())
            if u<.88: s.pose(['brin','petit','croix'][R.randint(3)] if l*(1-u)<.16 else ['croix','fourche','petit'][R.randint(3)],px,py,ang+v*math.radians(R.uniform(34,52)),R.uniform(.62,.9),lum,tn,R.rand()<.5)
        px,py=pts[-1]; s.pose(['fourche','rameau','vee'][R.randint(3)],pts[-2][0],pts[-2][1],ang+R.uniform(-.1,.1),R.uniform(.66,.9),1.06*R.uniform(.9,1.1)*(.85+.2*t),(1.04,1.05,.92),R.rand()<.5)
    for t in np.linspace(.12,.93,12): x,y=ax(t); s.pose(['croix','rameau','fourche'][R.randint(3)],x,y,math.pi/2+R.uniform(-.5,.5),R.uniform(.62,.85),R.uniform(.8,1.08),(1.02,1.02,.95),R.rand()<.5)
    x,y=ax(.93); s.pose('rameau',x,y,math.pi/2,.62,1.12,(1.05,1.06,.9)); return s.fin()
def rideau(w,h,m=2.05,sp=.36):
    """The same branch seen from the side: shoots hang below the axis (spruce) and a few rise above it."""
    s=Toile(w,h,w/m); k=s.k; y0=.20*k; ax=lambda t:(4+t*(w-.2*k),y0-.05*k*math.sin(t*2.6)); s.bois([ax(t) for t in np.linspace(0,.96,18)],.018,.004)
    for i in range(64):
        t=min(.97,(i+R.rand())/64); x,y=ax(t); l=sp*(1.02-t)**.45*min(1,.5+t*2)*R.uniform(.5,1.1); a=math.radians(-90+R.uniform(8,40)); q=max(2,int(l/.07)); d=(math.cos(a),-math.sin(a)); s.bois([(x,y),(x+d[0]*l*.8*k,y+d[1]*l*.8*k)],.005,.0025)
        for j in range(q): u=j/q; s.pose(['croix','petit','fourche'][R.randint(3)],x+d[0]*l*.8*u*k,y+d[1]*l*.8*u*k,a+R.uniform(-.75,.75),R.uniform(.5,.75),(.55+.4*u)*R.uniform(.85,1.1),(1,1,.95),R.rand()<.5)
        s.pose(['rameau','vee','fourche'][R.randint(3)],x+d[0]*l*.72*k,y+d[1]*l*.72*k,a+R.uniform(-.15,.15),R.uniform(.5,.7),R.uniform(.9,1.1),(1.03,1.04,.92),R.rand()<.5)
    for i in range(20): t=(i+R.rand())/20; x,y=ax(t*.95); s.pose(['brin','petit','croix'][R.randint(3)],x,y,math.radians(R.uniform(15,60)),R.uniform(.45,.7),R.uniform(.9,1.15),(1.03,1.04,.92),R.rand()<.5)
    x,y=ax(.95); s.pose('fourche',x,y,-.1,.6,1.1); return s.fin()
S=2048; C=np.zeros((S,S,3),'f4'); A=np.zeros((S,S),'f4'); N=np.zeros((S,S,3),'f4')
def put(r,x,y): c,a,n=r; h,w=a.shape; C[y:y+h,x:x+w]=c; A[y:y+h,x:x+w]=a; N[y:y+h,x:x+w]=n
for i,(l,d) in enumerate(((.60,1.),(.50,.95),(.62,1.12))): put(fronde(682,1160,larg=l,dens=d*1.12),i*683,0)
put(rideau(2048,444),0,1160); put(rideau(2048,444,sp=.29),0,1604)
rgb=np.clip(C,0,1)**(1/2.2); cv2.imwrite(OUT+'/sapin_rameaux.png',(np.dstack([rgb[:,:,::-1],A])*255).astype('u1')); cv2.imwrite(OUT+'/sapin_rameaux_normal.png',((N[:,:,::-1]*.5+.5)*255).astype('u1'))
g=np.full((S,S,3),.55,'f4'); g=g*(1-A[:,:,None])+rgb*A[:,:,None]; cv2.imwrite('/tmp/rameaux.jpg',cv2.resize(g[:,:,::-1]*255,(1400,1400),interpolation=cv2.INTER_AREA))
