"""Web textures of the buildings, from Poly Haven scans (CC0) and two drawn here: end grain and the inn sign."""
import numpy as np,cv2,sys
from PIL import Image,ImageDraw,ImageFont,ImageFilter
S,A,O=sys.argv[1:4]; f4=lambda p,n=1024:np.asarray(Image.open(p).convert('RGB').resize((n,n),Image.LANCZOS)).astype('f4')/255
def sort(a,nom,q=80): Image.fromarray((np.clip(a,0,1)*255).astype('u1')).save(f'{O}/{nom}.webp',quality=q,method=6)
lin=lambda a:a**2.2; srgb=lambda a:np.clip(a,0,1)**(1/2.2)
a=lin(f4(S+'painted_plaster_wall_diff.jpg')); g=a.mean(2,keepdims=True)/a.mean(); big=cv2.GaussianBlur(np.tile(np.random.RandomState(2).rand(1024,1024).astype("f4"),(3,3)),(0,0),70)[1024:2048,1024:2048]; big=(big-big.mean())/big.std(); sort(srgb(np.array([.70,.615,.47])*(.30+.70*g)*(1+.05*big[:,:,None])),'crepi')
sort(f4(S+'white_plaster_02_nor_gl.jpg',512),'crepi_normal')
a=lin(f4(S+'sandstone_blocks_05_diff.jpg')); sort(srgb(a*np.array([1.0,.80,.70])),'gres'); sort(f4(S+'sandstone_blocks_05_nor_gl.jpg'),'gres_normal'); 
sort(f4(S+'weathered_brown_planks_diff.jpg'),'bardage',84); sort(f4(S+'weathered_brown_planks_nor_gl.jpg'),'bardage_normal'); sort(f4(S+'weathered_brown_planks_arm.jpg',512),'bardage_arm')
a=lin(f4(S+'brown_planks_09_diff.jpg')); m=a.mean(2,keepdims=True); grain=m.copy(); sort(srgb(a),"planches",82); sort(f4(S+'brown_planks_09_nor_gl.jpg'),'planches_normal')
p=np.clip(.55+.45*m/m.mean(),0,1.35)/1.35; sort(srgb(np.repeat(p,3,2)),'peint',76)
sort(f4(S+'wood_floor_worn_diff.jpg'),'parquet',78); sort(f4(S+'wood_table_worn_diff.jpg',512),'table',80); sort(f4(S+'cobblestone_floor_08_diff.jpg'),'paves',80); sort(f4(S+'cobblestone_floor_08_nor_gl.jpg'),'paves_normal',78)
# end grain: growth rings, rays and a few drying cracks
n=512; r=np.random.RandomState(9); y,x=np.mgrid[0:n,0:n]/(n-1)*2-1; no=lambda s:(lambda q:(q-q.mean())/q.std())(cv2.GaussianBlur(r.rand(n,n).astype('f4'),(0,0),s)); R=np.hypot(x-.05,y+.04)+.018*no(26)+.006*no(9); th=np.arctan2(y+.04,x-.05); an=.5+.5*np.sin(R*150+3*no(60)*.4); an=an**2.2
c=np.array([.52,.345,.175])*(1-.42*an[:,:,None])*(1+.05*no(2)[:,:,None]+.05*no(40)[:,:,None]); c*=np.where(R<.30+.03*no(30),.80,1)[:,:,None]; c*=(1-.10*(np.sin(th*90+no(8)*2)>.86))[:,:,None]
for t0,l in((.4,.95),(2.3,.7),(-1.6,.5),(-2.7,.85)): d=np.abs(np.angle(np.exp(1j*(th-t0-.05*no(14)))))*R; k=(d<.012*(1-R/l).clip(0,1)+.0015)&(R<l)&(R>.05); c[k]*=.25
e=R>.93; c[e]=np.array([.14,.10,.07]); c=c*(np.where(R>.86,.8,1))[:,:,None]; sort(srgb(cv2.GaussianBlur(c.astype('f4'),(0,0),.7)),'bout',84)
# painted sign, worn by the weather
W,H=1536,230; pl=lin(f4(S+'brown_planks_09_diff.jpg')); q=np.concatenate([pl[70:300],pl[70:300]],1)[:H,:W]; w=q.mean(2,keepdims=True)/q.mean(); fond=np.array([.06,.13,.08])*(.5+.5*w)
def police(t):
    for p in('/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf','/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf'):
        try: return ImageFont.truetype(p,t)
        except OSError: pass
m=Image.new('L',(W*2,H*2)); d=ImageDraw.Draw(m); f=police(150); s='FERME-AUBERGE'; s2='DES TOFAILLES'; f2=police(118)
L1=d.textlength(s,font=f2); d.text((W-L1/2-0,46),s,font=f2,fill=255); f3=police(150); L2=d.textlength(s2,font=f3); d.text((W-L2/2,190),s2,font=f3,fill=255); d.rounded_rectangle((26,26,W*2-26,H*2-26),30,outline=255,width=7)
for cx in(330,W*2-330):
    for k in range(4): h=90+k*62; b=34+k*24; d.polygon([(cx,h-34),(cx-b,h+62),(cx+b,h+62)],fill=255)
    d.rectangle((cx-10,330,cx+10,378),fill=255)
m=np.asarray(m.resize((W,H),Image.LANCZOS)).astype('f4')/255; us=cv2.GaussianBlur(r.rand(H,W).astype('f4'),(0,0),1.6); us=(us-us.mean())/us.std(); k=np.clip(1.15-.55*np.clip(us-.9,0,3)-.8*np.clip(.72-w[:,:,0],0,1),0,1); m*=k; fond=np.where((us>2.0)[:,:,None],q*1.1,fond); c=fond*(1-m[:,:,None])+np.array([.72,.62,.42])*(.75+.25*w)*m[:,:,None]; sort(srgb(c),'enseigne',88)

# hiking boards: painted wood, black lettering, red bar of the ridge trail
W,H=1024,1024; w=np.clip(.62+.38*grain/grain.mean(),0,1.25)/1.25; w=np.asarray(Image.fromarray((w[:,:,0]*255).astype('u1')).resize((W,H))).astype('f4')[:,:,None]/255; im=Image.new('L',(W,H)); d=ImageDraw.Draw(im); ro=Image.new('L',(W,H)); e=ImageDraw.Draw(ro)
for i,(t,h,g) in enumerate((('Scierie du torrent','1 h 20',1),('Ferme des Tofailles','0 h 45',0),('Refuge des chaumes','0 h 10',1))):
    y=i*256; f=police(74); L=d.textlength(t,font=f); f=police(int(74*min(1,590/L))); x=60 if g else 150; e.rectangle((x,y+66,x+58,y+190),fill=255); d.text((x+92,y+58),t,font=f,fill=255); d.text((x+92,y+150),h,font=police(58),fill=255)
y=768; f=police(100); t='Col des Tofailles'; d.text((W/2-d.textlength(t,font=f)/2,y+38),t,font=f,fill=255); t='alt. 1 248 m'; f=police(72); d.text((W/2-d.textlength(t,font=f)/2,y+152),t,font=f,fill=255)
us=cv2.GaussianBlur(r.rand(H,W).astype('f4'),(0,0),1.7); us=(us-us.mean())/us.std(); k=np.clip(1.2-.6*np.clip(us-1.,0,3),0,1)[:,:,None]; A=np.asarray(im).astype('f4')[:,:,None]/255*k; B=np.asarray(ro).astype('f4')[:,:,None]/255*k; bois=np.asarray(Image.fromarray((np.clip(srgb(a),0,1)*255).astype('u1')).resize((W,H))).astype('f4')/255 if False else None
c=np.array([.66,.62,.50])*(.45+.55*w); nu=(us>1.9)[:,:,None]; c=np.where(nu,np.array([.20,.16,.11])*w,c); c=c*(1-B)+np.array([.42,.025,.02])*w*B; c=c*(1-A)+np.array([.02,.02,.018])*A; sort(srgb(c),'panneau',84)
