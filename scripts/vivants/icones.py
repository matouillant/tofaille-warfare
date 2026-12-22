import sys
from lib import *
reset(); bpy.ops.import_scene.gltf(filepath='glb/vivres.glb'); O={o.name[:6]:o for o in bpy.data.objects if o.name.startswith('vivre')}
for o in bpy.data.objects:o.hide_render=True
b=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=sys.argv[1]+'/public/assets/sweet_potato/sweet_potato_1k.gltf'); pat=[o for o in bpy.data.objects if o not in b and o.type=='MESH'][0]
import os; os.makedirs(sys.argv[1]+'/public/assets/vivres',exist_ok=True)
sc=bpy.context.scene; light(res=(160,136),samples=48); sc.render.film_transparent=True; sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'; bpy.data.objects['Ground'].hide_render=True; bpy.data.worlds[0].node_tree.nodes['Background'].inputs[1].default_value=1.3
sc.camera.data.type='ORTHO'
from PIL import Image
for i in range(8):
    o=pat if i==0 else O[f'vivre{i}']; o.hide_render=False; o.rotation_mode='XYZ'
    o.rotation_euler={0:(.4,.3,.9),1:(0,0,.4),2:(0,.95,0),3:(.25,0,0),4:(.3,0,0),5:(0,0,.6),6:(.2,-.3,.2),7:(0,-.45,1.42)}[i]; bpy.context.view_layer.update()
    P=[o.matrix_world@Vector(c) for c in o.bound_box]; m=sum(P,Vector())/8; d=Vector((0,-1,.55)).normalized(); cam=sc.camera; cam.location=m+d*4; cam.rotation_euler=(m-cam.location).to_track_quat('-Z','Y').to_euler(); bpy.context.view_layer.update()
    q=[cam.matrix_world.inverted()@p for p in P]; cam.data.ortho_scale=max(max(abs(a.x) for a in q)*2,max(abs(a.y) for a in q)*2*160/136)*(.95 if i in(0,2,3,6) else 1.02)
    shot(f'/tmp/ic{i}.png'); Image.open(f'/tmp/ic{i}.png').save(fsys.argv[1]+'/public/assets/vivres/{i}.webp',quality=88); o.hide_render=True
s=Image.new('RGB',(1280,136),(40,60,45))
for i in range(8): a=Image.open(f'/tmp/ic{i}.png'); s.paste(a,(160*i,0),a)
s.save('icones.jpg')
