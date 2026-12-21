from human import *
import bmesh
def grab(rig,curlr,thumb,wristpitch=0):
    P=rig.pose(); curl(rig,P,'R',curlr,thumb=thumb); return P
def build():
    reset(); arm,ms=load_avatar(find('Male_Adult_05.fbx')); dress(ms,'lanceur') if False else None
    o=ms[0]; rig=Rig(arm); keep={B+'R Forearm',B+'R Hand'}|{n for n in rig.names if n.startswith(B+'R Finger')}
    gi={g.index:g.name for g in o.vertex_groups}; bm=bmesh.new(); bm.from_mesh(o.data); dl=bm.verts.layers.deform.active
    ok={v for v in bm.verts if sum(w for g,w in v[dl].items() if gi.get(g) in keep)>.55}
    bmesh.ops.delete(bm,geom=[v for v in bm.verts if v not in ok],context='VERTS'); 
    # continue the sleeve past the elbow so its end never enters the frame
    M0=rig.rest; ax=(M0[B+'R Forearm'].translation-M0[B+'R Hand'].translation).normalized(); fg=o.vertex_groups[B+'R Forearm'].index
    for L_ in(.10,.24):
        be=[e for e in bm.edges if e.is_boundary and all((v.co-M0[B+'R Forearm'].translation).dot(ax)>-.12+L_*.5 for v in e.verts)]
        r=bmesh.ops.extrude_edge_only(bm,edges=be)['geom']; nv=[g for g in r if isinstance(g,bmesh.types.BMVert)]; c=M0[B+'R Forearm'].translation
        for v in nv:
            d=v.co-c; along=d.dot(ax); rad=d-ax*along; v.co=c+rad*1.08+ax*(L_); v[dl].clear(); v[dl][fg]=1
    bm.to_mesh(o.data); bm.free()
    select([o],o); m=o.modifiers.new('S','SUBSURF'); m.levels=1; bpy.ops.object.modifier_move_to_index(modifier='S',index=0); bpy.ops.object.modifier_apply(modifier='S'); bpy.ops.object.shade_smooth()
    pbr(o.data.materials[0],'tex/bras_color.png','tex/bras_normal.png','tex/bras_orm.png'); o.data.materials[0].name='bras'
    ref=grab(rig,.55,.75); HF=handframe(rig,ref,'R')
    def pose(c,th,centre=(0,-.03,0),axis=(.42,.38,.82),knuckle=(.22,-.86,.46),elbow=(-.13,.29,-.24)):
        P=grab(rig,c,th); grip(rig,P,'R',HF,centre,axis,knuckle,(-2,2,-2)); 
        # carry the whole arm so the palm lands on target with the elbow low and to the right
        M=rig.fk(P); 
        R=basis(axis,knuckle)@basis(HF[1],HF[2]).transposed(); W=Vector(centre)-R@HF[0]
        E=W+(Vector(elbow)-W).normalized()*(M[B+'R Hand'].translation-M[B+'R Forearm'].translation).length
        return P,R,W,E
    def shape(args):
        P,R,W,E=pose(**args); M=rig.fk(P); q=M[B+'R Hand'].to_quaternion(); Rq=R.to_quaternion()
        # rigid placement: world matrix per bone built from the wrist outwards
        T={}; f0=M[B+'R Forearm']; d0=(M[B+'R Hand'].translation-f0.translation); dq=d0.rotation_difference(W-E)
        F=(dq@f0.to_quaternion())
        hq=Rq; local=lambda b:M[B+'R Hand'].inverted()@M[b]
        H=hq.to_matrix().to_4x4(); H.translation=W
        # unwind the forearm so the cuff follows the hand
        rel=F.inverted()@hq; tw=Quaternion((rel.w,rel.x,0,0)); tw.normalize(); restrel=(rig.rest[B+'R Forearm'].to_quaternion().inverted()@rig.rest[B+'R Hand'].to_quaternion()); t0=Quaternion((restrel.w,restrel.x,0,0)); t0.normalize()
        F=F@(tw@t0.inverted()); G=F.to_matrix().to_4x4(); G.translation=E
        T[B+'R Forearm']=G; T[B+'R Hand']=H
        for n in rig.names:
            if n.startswith(B+'R Finger'): T[n]=H@local(n)
        out=[]
        for v in o.data.vertices:
            p=Vector(); ws=0
            for g in v.groups:
                n=gi.get(g.group)
                if n in T: p+=(T[n]@rig.rest[n].inverted()@v.co)*g.weight; ws+=g.weight
            out.append(p/ws)
        return out
    S=dict(prise=dict(c=.5,th=.7),ouvert=dict(c=.06,th=.05,knuckle=(.10,-.95,.12)),serre=dict(c=.98,th=1.0))
    pts={k:shape(a) for k,a in S.items()}
    for v,p in zip(o.data.vertices,pts['prise']): v.co=p
    o.parent=None; o.modifiers.clear(); o.vertex_groups.clear(); bpy.data.objects.remove(arm); o.matrix_world=Matrix()
    try: select([o],o); bpy.ops.mesh.customdata_custom_splitnormals_clear()
    except Exception: pass
    o.shape_key_add(name='Basis')
    for k in('ouvert','serre'):
        s=o.shape_key_add(name=k)
        for i,p in enumerate(pts[k]): s.data[i].co=p
    o.name='Bras'; return o
if __name__=='__main__':
    import textures
    from PIL import Image
    t=RB+'/Avatars/Adults/Male_Adult_05/Textures/m009_body_'
    textures.rgb(t+'color.tga').save('tex/bras_color.png'); textures.rgb(t+'normal.tga').save('tex/bras_normal.png'); textures.rough(textures.rgb(t+'specular.tga'),512,.45,.9).save('tex/bras_orm.png')
    o=build(); print('polys',len(o.data.polygons)); fs=[]
    # keep only the arm's corner of the clothing atlas
    uv=o.data.uv_layers[0].data; us=[l.uv.x for l in uv]; vs=[l.uv.y for l in uv]; u0,u1,v0,v1=min(us)-.004,max(us)+.004,min(vs)-.004,max(vs)+.004; print('uv',u0,u1,v0,v1)
    for l in uv: l.uv=((l.uv.x-u0)/(u1-u0),(l.uv.y-v0)/(v1-v0))
    for n in('color','normal','orm'):
        i=Image.open(f'tex/bras_{n}.png'); w,h=i.size; i=i.crop((int(u0*w),int((1-v1)*h),int(u1*w),int((1-v0)*h))); q=1024 if n!='orm' else 512; i.resize((q,q),Image.LANCZOS).save(f'tex/bras_{n}2.png')
    pbr(o.data.materials[0],'tex/bras_color2.png','tex/bras_normal2.png','tex/bras_orm2.png'); select([o],o)
    while len(o.data.materials)>1: o.data.materials.pop(index=1)
    bpy.ops.export_scene.gltf(filepath='glb/bras.glb',export_format='GLB',use_selection=True,export_morph=True,export_morph_normal=True,export_animations=False,export_yup=True)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.045,location=(0,-.03,0)); s=bpy.context.object; s.scale=(1,1.35,.9)
    for i,k in enumerate((None,'ouvert','serre')):
        for b in o.data.shape_keys.key_blocks[1:]: b.value=float(b.name==k)
        s.hide_render=k=='ouvert'; s.scale=(1,1.35,.9) if k is None else (.4,.4,.4)
        light(samples=16,res=(640,360)); c=bpy.context.scene.camera; bpy.data.objects['Ground'].hide_render=True
        c.location=(.286,.62,.208); c.rotation_euler=(math.pi/2,0,math.pi); c.data.sensor_fit='VERTICAL'; c.data.angle=1.04; shot(f'/tmp/v{i}.jpg'); fs.append(f'/tmp/v{i}.jpg')
        light(target=(-.02,.05,-.03),dist=.55,az=-60,el=25,samples=12,res=(640,360)); c.data.sensor_fit='AUTO'; c.data.lens=50; shot(f'/tmp/w{i}.jpg'); fs.append(f'/tmp/w{i}.jpg')
    sheet(fs,'arm.jpg',2)
