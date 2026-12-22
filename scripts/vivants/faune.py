"""Export the six V0.11 rivals."""
import sys
import build as Bd
from build import *
import especes, sportifs, dossard24
sys.argv=[sys.argv[0]]+sys.argv[1:]
def export2(arm,ms,rig,A,name,loops,each=None):
    show(rig,rig.pose()); arm.animation_data_clear()
    for a in list(bpy.data.actions): bpy.data.actions.remove(a)
    arm.animation_data_create(); arm.name=name
    for k in loops:
        if k in A and name!='vtt': A[k]=cyc(A[k])
    for k,c in A.items():
        act=write(rig,k,c)
        if each: each(k,len(c))
        tr=arm.animation_data.nla_tracks.new(); tr.name=k; tr.strips.new(k,0,act); arm.animation_data.action=None
    select([arm]+ms,arm); p=f'glb/{name}.glb'
    bpy.ops.export_scene.gltf(filepath=p,export_format='GLB',use_selection=True,export_animation_mode='NLA_TRACKS',export_force_sampling=True,export_optimize_animation_size=False,export_yup=True,export_image_format='AUTO',export_reset_pose_bones=True); print('EXPORT',name,sum(len(m.data.polygons) for m in ms),{k:len(c)-1 for k,c in A.items()})
for n in sys.argv[1:] or ['lynx','cerf','sanglier','tetras','traileur','dossard24','vtt']:
    if n=='traileur': sportifs.traileur(); continue
    if n=='dossard24': dossard24.dossard24(); continue
    if n=='vtt':
        arm,ms,rig,A=sportifs.vtt(); pb=arm.pose.bones
        def each(k,m):
            for i,v in enumerate(rig.velo[k]):
                sportifs.poser(rig,v)
                for b in('Velo','RoueAv','RoueAr','Pedalier','PedaleG','PedaleD'): pb[b].keyframe_insert('rotation_quaternion',frame=i)
                pb['Velo'].keyframe_insert('location',frame=i)
        export2(arm,ms,rig,A,n,(),each); continue
    arm,ms,rig,A=getattr(especes,n)()
    def each(k,m):
        for b,v in getattr(rig,'scales',{}).get(k,{}).items():
            arm.pose.bones[b].scale=(v,)*3
            for f in(0,m-1): arm.pose.bones[b].keyframe_insert('scale',frame=f)
    export2(arm,ms,rig,A,n,('attente','marche','trot','charge','course','vol'),each if n=='tetras' else None)
