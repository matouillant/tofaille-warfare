"""Ripple normals and foam for the stream: tileable, from filtered noise in the frequency domain."""
import numpy as np,sys; from PIL import Image
O=sys.argv[1]; n=512; r=np.random.RandomState(5); fx=np.fft.fftfreq(n)*n; X,Y=np.meshgrid(fx,fx); K=np.hypot(X*1.0,Y*.62)+1e-6     # crests stretched along the flow
def bruit(k0,l): S=np.exp(-((np.log(K/k0))**2)/(2*l*l)); return np.real(np.fft.ifft2(np.fft.fft2(r.randn(n,n))*S))
h=sum(a*(lambda b:b/b.std())(bruit(k,l)) for a,k,l in((1.,6,.45),(.55,15,.4),(.26,36,.4),(.10,80,.4))); h=np.sign(h)*np.abs(h)**1.12
gx=(np.roll(h,-1,1)-np.roll(h,1,1)); gy=(np.roll(h,-1,0)-np.roll(h,1,0)); s=.33/np.sqrt((gx**2+gy**2).mean()); N=np.dstack([-gx*s,-gy*s,np.ones_like(h)]); N/=np.linalg.norm(N,axis=2,keepdims=True)
# foam: bubbles between moving cells, kept in the blue-free alpha-less third channel of a second image
P=r.rand(260,2)*n; yy,xx=np.mgrid[0:n,0:n]; d1=np.full((n,n),1e9); d2=d1.copy()
for px,py in P:
    dx=np.abs(xx-px); dx=np.minimum(dx,n-dx); dy=np.abs(yy-py); dy=np.minimum(dy,n-dy); d=np.hypot(dx,dy*1.3); a=d<d1; d2=np.where(a,d1,np.minimum(d2,d)); d1=np.where(a,d,d1)
c=np.clip(1-(d2-d1)/13,0,1)**1.6; b=bruit(110,.5); b/=b.std(); e=np.clip(c*.75+.16*b*c+.25*np.clip(bruit(9,.6)/bruit(9,.6).std()*.5,0,1),0,1)
Image.fromarray((np.dstack([N[:,:,0]*.5+.5,N[:,:,1]*.5+.5,e])*255).astype('u1')).save(O+'/eau.webp',quality=92,method=6); Image.fromarray((np.dstack([N*.5+.5])*255).astype('u1')).save('/tmp/eau.png')
