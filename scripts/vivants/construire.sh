#!/bin/bash
# Rebuild public/assets/vivants from Microsoft Rocketbox (MIT).
# Needs Python with bpy (Blender as a module), numpy and pillow, plus `npm ci`.
set -e
ici=$(cd "$(dirname "$0")" && pwd); jeu=$(cd "$ici/../.." && pwd)
travail=${1:-$jeu/.vivants}; mkdir -p "$travail/glb"; cd "$travail"
source=https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/master
prendre() { [ -f "rocketbox/$1" ] || curl -fsSL --retry 3 --create-dirs -o "rocketbox/$1" "$source/$1"; }
modele() { # folder, fbx, texture names
  prendre "Assets/$1/$2/Export/$2.fbx"; for t in $3; do prendre "Assets/$1/$2/Textures/$t.tga"; done; }
avatar() { local l=""; for p in $4; do for k in color normal specular; do l="$l $3_${p}_$k"; done; done; modele "$1" "$2" "$l $5"; }
avatar Avatars/Professions Gardener_Male_01 m106 "body head" m106_opacity_color
avatar Avatars/Professions Delivery_Male_01 m112 "body head"
avatar Avatars/Professions Construction_Male_01 m111 "body head helmet tools" m111_opacity_color
avatar Avatars/Professions Wood_Male_01 m110 "body head"
avatar Avatars/Adults Male_Adult_05 m009 body
modele Animals Goat_Brown_01 "goat_brown_color goat_brown_bump"
modele Animals Pig_Pink_01 "Pig_pink_color Pig_pink_bump"
A=Assets/Animations/all_animations_max_motextr
for c in walk_neutral_01 walk_neutral_02 run_neutral_01 run_slow_01; do prendre "${A}_xy/m_$c.max.fbx"; done
for c in idle_angry_01 idle_neutral_01 idle_breathe_01; do prendre "${A}_static/m_$c.max.fbx"; done
python3 "$ici/textures.py" "$jeu/public/assets/"
for s in build bras vivres; do python3 "$ici/$s.py"; done
cd "$jeu" && mkdir -p public/assets/vivants && node scripts/optimise.mjs "$travail/glb" public/assets/vivants
