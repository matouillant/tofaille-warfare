"""Reconstitue les assets CC0 de Poly Haven avant le build."""
import json, pathlib, subprocess, concurrent.futures
ROOT=pathlib.Path(__file__).resolve().parents[1]
ASSETS=ROOT/'public/assets'
MODELS=['pine_sapling_small','rock_moss_set_01','sweet_potato']
TEXTURES=['forest_ground_04','rustic_stone_wall','weathered_planks','roof_tiles_14','pine_bark']
def fetch(url, dest):
    dest.parent.mkdir(parents=True,exist_ok=True)
    subprocess.run(['curl','-fLsS','--retry','3','--max-time','120',url,'-o',str(dest)],check=True)
def load(item):
    d=json.loads(subprocess.check_output(['curl','-fLsS','--retry','3','--max-time','60','https://api.polyhaven.com/files/'+item]))
    if item in MODELS:
        if item=='pine_sapling_small' and (ASSETS/'forest-small.glb').exists():return
        g=d['gltf']['1k']['gltf'];folder=ASSETS/item
        fetch(g['url'],folder/(item+'_1k.gltf'))
        for path,entry in g['include'].items():fetch(entry['url'],folder/path)
    else:
        for key,suffix in [('Diffuse','diff'),('nor_gl','normal')]:
            fetch(d[key]['1k']['jpg']['url'],ASSETS/(item+'_'+suffix+'.jpg'))
    print('Asset:',item,flush=True)
ASSETS.mkdir(parents=True,exist_ok=True)
with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:list(pool.map(load,MODELS+TEXTURES))
if not (ASSETS/'forest-small.glb').exists():
    import tempfile,shutil
    with tempfile.TemporaryDirectory() as tmp:
        glb=pathlib.Path(tmp)/'simplifie.glb'
        subprocess.run(['npx','gltf-transform','simplify',str(ASSETS/'pine_sapling_small/pine_sapling_small_1k.gltf'),str(glb),'--ratio','0.045','--error','0.09'],cwd=ROOT,check=True)
        subprocess.run(['npx','gltf-transform','resize',str(glb),str(ASSETS/'forest-small.glb'),'--width','512','--height','512'],cwd=ROOT,check=True)
    shutil.rmtree(ASSETS/'pine_sapling_small')
