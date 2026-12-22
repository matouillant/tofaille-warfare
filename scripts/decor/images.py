"""Small conversions: bark, foliage and pebble images for the web."""
import sys; import numpy as np; from PIL import Image
quoi,S,O=sys.argv[1:4]; S+='/'; O+='/'; L=Image.LANCZOS
if quoi=='ecorce':
    a=(np.asarray(Image.open(S+'fir_tree_01_bark_diff.jpg').convert('RGB').resize((1024,1024),L))/255.)**2.2*1.55*np.array([1.02,1,.97]); Image.fromarray((np.clip(a,0,1)**(1/2.2)*255).astype('u1')).save(O+'sapin_ecorce.jpg',quality=88)
    Image.open(S+'fir_tree_01_bark_nor_gl.jpg').convert('RGB').resize((1024,1024),L).save(O+'sapin_ecorce_normal.jpg',quality=86)
if quoi=='foret':
    Image.open(S+'sapin_rameaux.png').save(O+'rameaux.webp',quality=84,method=6,alpha_quality=80,exact=True); Image.open(S+'sapin_rameaux_normal.png').convert('RGB').resize((1024,1024),L).save(O+'rameaux_normal.webp',quality=80,method=6)
    for n in('ecorce','ecorce_normal'): Image.open(S+f'sapin_{n}.jpg').save(O+n+'.webp',quality=82,method=6)
    Image.open(S+'sapins_loin.png').save(O+'lointain.webp',quality=84,method=6,alpha_quality=80,exact=True)
if quoi=='galets': Image.open(S+'ganges_river_pebbles_diff.jpg').convert('RGB').resize((1024,1024),L).save(O+'galets.webp',quality=80)
