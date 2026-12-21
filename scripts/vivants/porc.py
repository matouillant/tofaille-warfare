from quad import *
from chamois import smoothmesh,normalmap
import numpy as np
from PIL import Image,ImageEnhance
def clips(rig):
    A={}; n=150; out=[]
    base=rig.neutral(-6,0); low=rig.neutral(-40,-4)
    for P in(base,low): rig.t(P,'Xtra Mouth',-15)
    for i in range(n):
        t=i/n; w=ease(max(0,min(1,.5+1.25*S(TAU*t-.6)))); P=mix(base,low,w); b=S(TAU*4*t); P[1].z+=.003*b-.012*w; P=(P[0],P[1])
        rig.t(P,'Pelvis',1.5*w,0,.8*S(TAU*2*t))
        for x in rig.names:
            if x.startswith(rig.sp+'Neck'): rig.turn(P,x,(1,0,0),w*2.6*S(TAU*9*t)); rig.turn(P,x,(0,0,1),5*S(TAU*2*t)*(.4+w))
        rig.t(P,'Head',w*3*S(TAU*18*t),0,3*S(TAU*3*t)); rig.t(P,'Xtra Mouth',5*max(0,S(TAU*9*t))*w)
        e=max(0,S(TAU*5*t))**10; rig.t(P,'Ear L',14*e); rig.t(P,'Ear R',14*max(0,S(TAU*4*t+1))**10); rig.t(P,'Tail',0,24*S(TAU*7*t),18*S(TAU*7*t+1))
        feet(rig,P); out.append(P)
    A['fouille']=out
    A['marche']=gait(rig,rig.neutral(-14,2),30,WALK,.64,.34,.05,.6,.4,bob=.007,nod=4,roll=2.6,pitch=1)
    A['course']=gait(rig,rig.neutral(-2,0),13,TROT,.42,.42,.08,.9,.6,bob=.018,nod=3,roll=1.8,pitch=2)
    for k in('marche','course'):
        for P in A[k]: rig.t(P,'Xtra Mouth',-14 if k=='marche' else -3)
    A['chute']=topple(rig,base,32,.31)
    return A
def build():
    reset(); arm,ms=load_avatar(find('Pig_Pink_01.fbx')); o=ms[0]; smoothmesh(o)
    im=np.asarray(Image.open(find('Pig_pink_color.tga')).convert('RGB')).astype('f4')/255; lum=im.mean(2,keepdims=True)
    im=lum+(im-lum)*.92; Image.fromarray((np.clip(im*np.array([1.06,1.0,.96]),0,1)*255).astype('u1')).save('tex/porc_color.png')
    normalmap(find('Pig_pink_bump.tga'),'tex/porc_normal.png',1024,1.5)
    m=o.data.materials[0]; pbr(m,'tex/porc_color.png','tex/porc_normal.png',rough=.68); m.name='porc peau'
    return arm,[o],Quad(arm,'pig'),len(o.data.polygons)
