#!/bin/bash
# Rebuild public/assets/{foret,batiments,eau}. Needs Python with bpy, numpy, pillow, opencv, plus `npm ci`.
# usage: construire.sh SCANS   where SCANS holds these Poly Haven (CC0) maps, 1k, as <name>_<diff|nor_gl|arm>.jpg:
#   painted_plaster_wall white_plaster_02 sandstone_blocks_05 weathered_brown_planks brown_planks_09
#   wood_floor_worn wood_table_worn cobblestone_floor_08 ganges_river_pebbles
#   fir_tree_01_twig_nor_gl fir_tree_01_bark_diff fir_tree_01_bark_nor_gl
set -e
ici=$(cd "$(dirname "$0")" && pwd); jeu=$(cd "$ici/../.." && pwd); scans=$(cd "$1" && pwd)/; a=$jeu/public/assets
travail=${2:-$jeu/.decor}; mkdir -p "$travail/tex" "$a"/{foret,batiments,eau}; cd "$travail"
# Firs: fronds from the twig scans, trees, then the distant ones rendered from the same meshes.
python3 "$ici/rameaux.py" "$ici/rameau_scan.webp" "${scans}fir_tree_01_twig_nor_gl.jpg" tex
python3 "$ici/images.py" ecorce "$scans" tex
python3 "$ici/foret.py" glb; python3 "$ici/foret.py" loin
python3 "$ici/images.py" foret tex "$a/foret"
# Buildings, textures, water.
python3 "$ici/matieres.py" "$scans" "$a/" "$a/batiments"; python3 "$ici/eau_tex.py" "$a/eau"; python3 "$ici/images.py" galets "$scans" "$a/eau"
for s in ferme scierie cretes; do python3 "$ici/$s.py"; done
cd "$jeu"; for f in "$travail"/*.glb; do n=$(basename "$f"); node scripts/decor-glb.mjs "$f" "$a/$([ "$n" = sapins.glb ] && echo foret || echo batiments)/$n"; done
