"""Export the firs, and render the distant ones from the same meshes."""
import sys,os,math; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import bpy,numpy as np
from mathutils import Vector
import sapins
T='tex/'
def mat_feuilles():
    m=bpy.data.materials.new('feuilles'); m.use_nodes=True; n=m.node_tree; N=n.nodes; N.clear(); o=N.new('ShaderNodeOutputMaterial'); i=N.new('ShaderNodeTexImage'); i.image=bpy.data.images.load(os.path.abspath(T+'sapin_rameaux.png')); v=N.new('ShaderNodeVertexColor'); v.layer_name='Col'; x=N.new('ShaderNodeMix'); x.data_type='RGBA'; x.blend_type='MULTIPLY'; x.inputs[0].default_value=.35
    n.links.new(i.outputs[0],x.inputs[6]); n.links.new(v.outputs[0],x.inputs[7]); d=N.new('ShaderNodeBsdfDiffuse'); t=N.new('ShaderNodeBsdfTranslucent'); s=N.new('ShaderNodeMixShader'); s.inputs[0].default_value=.28
    n.links.new(x.outputs[2],d.inputs[0]); n.links.new(x.outputs[2],t.inputs[0]); n.links.new(d.outputs[0],s.inputs[1]); n.links.new(t.outputs[0],s.inputs[2]); a=N.new('ShaderNodeBsdfTransparent'); q=N.new('ShaderNodeMixShader'); g=N.new('ShaderNodeMath'); g.operation='GREATER_THAN'; g.inputs[1].default_value=.35
    n.links.new(i.outputs[1],g.inputs[0]); n.links.new(g.outputs[0],q.inputs[0]); n.links.new(a.outputs[0],q.inputs[1]); n.links.new(s.outputs[0],q.inputs[2]); n.links.new(q.outputs[0],o.inputs[0]); return m
def mat_ecorce():
    m=bpy.data.materials.new('ecorce'); m.use_nodes=True; n=m.node_tree; N=n.nodes; b=N['Principled BSDF']; i=N.new('ShaderNodeTexImage'); i.image=bpy.data.images.load(os.path.abspath(T+'sapin_ecorce.jpg')); v=N.new('ShaderNodeVertexColor'); v.layer_name='Col'; x=N.new('ShaderNodeMix'); x.data_type='RGBA'; x.blend_type='MULTIPLY'; x.inputs[0].default_value=1
    n.links.new(i.outputs[0],x.inputs[6]); n.links.new(v.outputs[0],x.inputs[7]); n.links.new(x.outputs[2],b.inputs[0]); b.inputs['Roughness'].default_value=.95; return m
def objet(nom,m,mat):
    me=bpy.data.meshes.new(nom); me.from_pydata(m.p,[],m.f); me.materials.append(mat); u=me.uv_layers.new(name='UVMap'); vi=np.empty(len(me.loops),'i4'); me.loops.foreach_get('vertex_index',vi)
    uv=np.array(m.u,'f4'); uv=np.column_stack([uv[:,0],1-uv[:,1]]) if mat.name=='feuilles' else uv; u.data.foreach_set('uv',uv[vi].ravel()); c=me.color_attributes.new('Col','FLOAT_COLOR','POINT'); C=np.ones((len(m.p),4),'f4'); C[:,:3]=np.array(m.c); c.data.foreach_set('color',C.ravel()); me.color_attributes.active_color=c
    me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); me.normals_split_custom_set_from_vertices([tuple(sapins.unit(x)) for x in m.n]); o=bpy.data.objects.new(nom,me); bpy.context.scene.collection.objects.link(o); return o
def scene():
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.samples=32; s.cycles.use_denoising=False; s.cycles.transparent_max_bounces=48; s.cycles.max_bounces=5; s.view_settings.view_transform='Standard'
    w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; b=w.node_tree.nodes['Background']; b.inputs[0].default_value=(.60,.74,1,1); b.inputs[1].default_value=.75
    L=bpy.data.objects.new('sun',bpy.data.lights.new('sun','SUN')); L.data.energy=4.2; L.data.color=(1,.9,.76); L.data.angle=.01; s.collection.objects.link(L); c=bpy.data.objects.new('c',bpy.data.cameras.new('c')); s.collection.objects.link(c); s.camera=c; return s,L,c
if __name__=='__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True); F,E=mat_feuilles(),mat_ecorce(); obs={}; G=[('vieux',5),('foret',8),('jeune',3)]
    for g,k in G:
        for d in(0,1):
            t,b,h=sapins.sapin(g,d,k); r=[objet(f'{g}{d}_tronc',t,E),objet(f'{g}{d}_feuilles',b,F)]; obs[g+str(d)]=(r,h)
    mode=sys.argv[1]
    if mode=='glb':
        bpy.ops.export_scene.gltf(filepath='sapins.glb',export_format='GLB',export_image_format='NONE',export_yup=True,export_vertex_color='ACTIVE',export_all_vertex_colors=False); print(os.path.getsize('sapins.glb'))
    s,L,c=scene()
    def montre(l):
        for q,(r,h) in obs.items():
            for o in r: o.hide_render=q not in l
    if mode=='vue':
        L.rotation_euler=(math.radians(46),0,math.radians(100)); fs=[]
        for i,(g,l,p,t) in enumerate((('vieux0',34,(28,-14,1.7),(0,0,10.6)),('foret0',34,(28,-14,1.7),(0,0,11)),('jeune0',34,(9,-4,1.7),(0,0,3.1)),('vieux0',26,(5.5,-3,1.7),(0,0,4.6)))):
            montre([g]); c.location=p; c.rotation_euler=(Vector(t)-Vector(p)).to_track_quat('-Z','Y').to_euler(); c.data.lens=l; s.render.resolution_x,s.render.resolution_y=480,820; s.cycles.samples=16; s.render.filepath=f'/tmp/sv{i}.png'; bpy.ops.render.render(write_still=True); fs.append(s.render.filepath)
        from PIL import Image
        q=Image.new('RGB',(480*4,820)); [q.paste(Image.open(f).convert('RGB'),(480*i,0)) for i,f in enumerate(fs)]; q.save('sapins_vue.jpg',quality=90)
    if mode=='loin':
        # far trees: four firs, lit from the front-left on the first row and from behind on the second
        for q,(r,h) in obs.items():
            for o in r: bpy.data.objects.remove(o)
        W,H=448,1024; HM=24.; out=np.zeros((2*H,4*W,4),'f4'); c.data.type='ORTHO'; c.data.ortho_scale=HM; s.render.resolution_x,s.render.resolution_y=W,H; s.render.film_transparent=True; s.render.image_settings.color_mode='RGBA'; s.cycles.samples=64; s.world.node_tree.nodes['Background'].inputs[1].default_value=1.25
        for i,(g,k) in enumerate((('vieux',5),('foret',8),('vieux',21),('foret',34))):
            t,b,h=sapins.sapin(g,0,k); r=[objet('t',t,E),objet('f',b,F)]
            for j,az in enumerate((-48,128)):
                c.location=(0,-60,HM/2-.35); c.rotation_euler=(math.pi/2,0,0); L.rotation_euler=(math.radians(50),0,math.radians(az)); s.render.filepath='/tmp/loin.png'; bpy.ops.render.render(write_still=True)
                im=bpy.data.images.load('/tmp/loin.png',check_existing=False); a=np.empty(W*H*4,'f4'); im.pixels.foreach_get(a); a=a.reshape(H,W,4)[::-1]; out[j*H:(j+1)*H,i*W:(i+1)*W]=a; bpy.data.images.remove(im); print('rendu',i,j,h)
            for o in r: bpy.data.objects.remove(o)
        import cv2
        C=out[:,:,:3]; A=out[:,:,3]; m=(A>.3).astype('f4'); cc=C.copy(); w=m.copy()
        for q in(5,17,65,257): b=cv2.GaussianBlur(C*m[:,:,None],(q,q),0); bw=cv2.GaussianBlur(m,(q,q),0); f=(w<.5)&(bw>1e-3); cc[f]=(b/np.maximum(bw,1e-3)[:,:,None])[f]; w[f]=1
        cc[w<.5]=(C*m[:,:,None]).sum((0,1))/m.sum(); np.save('loin.npy',np.dstack([cc,A])); q=np.dstack([cc[:,:,::-1],A]); cv2.imwrite('tex/sapins_loin.png',(np.clip(q,0,1)*255).astype('u1'))
        g=cc*A[:,:,None]+.7*(1-A[:,:,None]); cv2.imwrite('/tmp/loin.jpg',cv2.resize((g[:,:,::-1]*255).astype('u1'),None,fx=.6,fy=.6,interpolation=cv2.INTER_AREA))
