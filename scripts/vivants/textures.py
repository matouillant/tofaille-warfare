"""Rocketbox TGA -> web textures. Roughness is derived from the specular map."""
import sys,glob,os
from PIL import Image,ImageFilter,ImageOps
import numpy as np
RB=os.environ.get('RB','rocketbox/Assets')
def rgb(p): return Image.open(p).convert('RGB')
def rough(spec,size,lo,hi):
    a=np.asarray(spec.convert('L').resize((size,size),Image.LANCZOS)).astype('f4')/255
    r=np.clip(hi-(a**.7)*(hi-lo)*1.5,lo,hi); z=np.zeros_like(r)
    return Image.fromarray((np.dstack([z+1,r,z])*255).astype('u1'))
def human(folder,pre,out):
    t=glob.glob(f'{RB}/**/{folder}/Textures',recursive=True)[0]
    for part,cs,ns in [('body',2048,1024),('head',1024,1024),('helmet',512,512),('tools',512,512)]:
        f=f'{t}/{pre}_{part}_'
        if not os.path.exists(f+'color.tga'): continue
        rgb(f+'color.tga').resize((cs,cs),Image.LANCZOS).save(f'tex/{out}_{part}_color.png')
        rgb(f+'normal.tga').resize((ns,ns),Image.LANCZOS).save(f'tex/{out}_{part}_normal.png')
        rough(rgb(f+'specular.tga'),512,.36 if part=='head' else .5 if part=='body' else .3,.72 if part=='head' else .96 if part=='body' else .8).save(f'tex/{out}_{part}_orm.png')
    f=f'{t}/{pre}_opacity_color.tga'
    if os.path.exists(f): Image.open(f).convert('RGBA').resize((512,512),Image.LANCZOS).save(f'tex/{out}_opacity_color.png')
def outils(G):
    """Felt, hickory and forged steel, from the game's own Poly Haven scans and noise."""
    blur=ImageFilter.GaussianBlur; rs=np.random.RandomState(4); f4=lambda i:np.asarray(i).astype('f4')/255
    grain=lambda s,b:f4(Image.fromarray((rs.rand(s,s)*255).astype('u1')).filter(blur(b)))
    a=f4(Image.open(G+'poly_wool_herringbone_diff.jpg').convert('L').resize((512,512))); f=.030+.08*(grain(512,1.1)-.5)+.01*(a-.5)
    Image.fromarray((np.clip(np.dstack([f*1.05,f,f*.95]),.004,1)**(1/2.2)*255).astype('u1')).save('tex/feutre.png')
    w=Image.open(G+'weathered_planks_diff.jpg').convert('RGB'); W,H=w.size; w=f4(w.crop((0,0,W//5,H)).resize((128,512)))
    l=w.mean(2,keepdims=True); l=(l-l.mean())*1.1+.52; Image.fromarray((np.clip(l*np.array([.86,.62,.38]),0,1)*255).astype('u1')).save('tex/manche.png')
    s=grain(256,2); s2=f4(Image.fromarray((rs.rand(256,256)*255).astype('u1')).resize((8,256)).resize((256,256),Image.BICUBIC))
    e=np.clip((np.linspace(0,1,256)[None]-.80)/.05,0,1); v=(.17+.5*(s-.5)+.05*(s2-.5))*(1-e)+(.62+.12*(s2-.5))*e
    Image.fromarray((np.clip(np.dstack([v,v*.99,v*.97]),0,1)*255).astype('u1')).save('tex/acier.png')
if __name__=='__main__':
    os.makedirs('tex',exist_ok=True)
    for a in [('Gardener_Male_01','m106','marcaire'),('Delivery_Male_01','m112','lanceur'),('Construction_Male_01','m111','bucheron'),('Wood_Male_01','m110','allie')]: human(*a)
    outils(sys.argv[1])
