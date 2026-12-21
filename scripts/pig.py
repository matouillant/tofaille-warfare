# Blender 4.3 --background --python scripts/pig.py
import bpy as b, os, math
from math import cos,sin,pi
b.ops.wm.read_factory_settings(use_empty=True)
def mat(name,rgb,rough=.7):
 m=b.data.materials.new(name);m.use_nodes=True;m.diffuse_color=(*rgb,1)
 bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=(*rgb,1);bs.inputs['Roughness'].default_value=rough
 return m
hide=mat("Soies",(0.64,.33,.23));nose=mat("Groin",(.52,.175,.139));hoof=mat("Sabots",(.099,.05,.034));eye=mat("Pupille",(.009,.004,.003),.18)
def surface(name,loops,m,depth=1):
 n=len(loops[0]);l=len(loops);faces=[]
 for k in range(l-1):
  for i in range(n):
   a=k*n+i;d=k*n+(i+1)%n;faces.append((a,d,d+n,a+n))
 faces.extend([tuple(reversed(range(n))),tuple(range((l-1)*n,l*n))])
 mesh=b.data.meshes.new(name);mesh.from_pydata([v for loop in loops for v in loop],[],faces);mesh.materials.append(m)
 ob=b.data.objects.new(name,mesh);b.context.collection.objects.link(ob);b.context.view_layer.objects.active=ob
 ob.select_set(True);b.ops.object.mode_set(mode='EDIT');b.ops.mesh.select_all(action='SELECT');b.ops.mesh.normals_make_consistent(inside=False);b.ops.object.mode_set(mode='OBJECT')
 if depth:
  sub=ob.modifiers.new('Lissage','SUBSURF');sub.levels=depth;b.ops.object.modifier_apply(modifier=sub.name)
 b.ops.object.shade_smooth();ob.select_set(False);return ob
def axial(name,rows,material,x=0):
 return surface(name,[[(x+rx*cos(i*pi/12),y,h+rz*sin(i*pi/12)) for i in range(24)] for y,h,rx,rz in rows],material,2)
axial("Échine",[(-.88,.386,.073,.052),(-.83,.38,.102,.079),(-.747,.406,.113,.11),(-.702,.442,.152,.151),(-.625,.478,.203,.203),(-.521,.504,.218,.221),(-.424,.495,.209,.204),(-.389,.495,.237,.219),(-.28,.473,.275,.269),(-.09,.472,.292,.296),(.128,.48,.295,.297),(.27,.49,.292,.287),(.425,.487,.267,.274),(.539,.49,.212,.211),(.61,.51,.103,.119),(.624,.52,.021,.036)],hide)
axial('Bout du groin',[(-.92,.392,.078,.049),(-.911,.392,.099,.062),(-.885,.392,.108,.07),(-.868,.39,.083,.061)],nose)
for s in (-1,1):
 for front in (True,False):
  rows=[(.047,.046,.048,.01),(.102,.039,.037,.027),(.187,.048,.06,.062),(.255,.062,.073,.01),(.302,.078,.098,-.018),(.382,.107,.15,-.011),(.48,.108,.159,.028),(.548,.075,.106,0)]
  y=-.296 if front else .345
  surface(('Avant' if front else 'Arrière')+str(s),[[(s*.17+rx*cos(i*pi/7),y+offset+ry*sin(i*pi/7),z) for i in range(14)] for z,rx,ry,offset in rows],hide,2)
  for toe in [-1,1]:
   surface('Onglon',[[(s*.17+toe*.022+rx*cos(i*pi/6),y+ry*sin(i*pi/6)+dy,z) for i in range(12)] for z,rx,ry,dy in [(0,.02,.052,-.015),(.012,.029,.064,-.015),(.052,.026,.057,-.009),(.079,.016,.034,.012)]],hoof)
 surface("Pavillon",[[(s*(x+w*cos(i*pi/8)),y+d*sin(i*pi/8)+.035*cos(i*pi/8)**2,z+.034*cos(i*pi/8)) for i in range(16)] for x,y,z,w,d in [(.103,-.535,.615,.05,.025),(.138,-.52,.694,.091,.029),(.177,-.529,.773,.081,.017),(.216,-.572,.819,.048,.012),(.246,-.625,.791,.004,.006)]],nose,2)
 for tag,x,y,z,r,m in [('Œil',.157,-.699,.532,.023,eye),('Narine',.045,-.918,.397,.016,hoof),('Paupière',.15,-.681,.542,.039,hide)]:
  b.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=10,radius=r,location=(s*x,y,z));o=b.context.object;o.scale=(.8,1,1.3 if tag=='Narine' else .86);o.data.materials.append(m);b.ops.object.shade_smooth();o.select_set(False)
surface('Queue en tire-bouchon',[[((.038+.014*t)*cos(t)+.011*cos(i*pi/5)*cos(t),.559+.013*t+.011*sin(i*pi/5),.53+(.033+.003*t)*sin(t)+.011*cos(i*pi/5)*sin(t)) for i in range(10)] for t in [i*.31 for i in range(35)]],hide)
b.ops.object.select_all(action='SELECT');b.ops.object.join()
ob=b.context.object;ob.name='Porc de ferme';b.context.scene.cursor.location=(0,0,0);b.ops.object.origin_set(type='ORIGIN_CURSOR')
b.ops.export_scene.gltf(filepath=os.path.abspath('public/assets/porc.glb'),export_format='GLB',export_apply=True)
