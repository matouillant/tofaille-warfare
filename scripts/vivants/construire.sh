#!/bin/bash
# Rebuild public/assets/vivants from Microsoft Rocketbox (MIT).
# Needs Python with bpy (Blender as a module), numpy, pillow and opencv-python-headless, plus `npm ci`.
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
avatar Avatars/Professions Sports_Male_04 m026 "body head"
avatar Avatars/Adults Female_Adult_12 f012 "body head" f012_opacity_color
modele Animals Goat_Brown_01 "goat_brown_color goat_brown_bump"
modele Animals Pig_Pink_01 "Pig_pink_color Pig_pink_bump"
modele Animals Dog_GermanShepard_01 "shepherd_dog_color shepherd_dog_bump"
modele Animals Deer_Roe_Tabby_01 "roe_deer_tabby_color roe_deer_tabby_bump"
modele Animals Bird_Rooster_Brown_01 "rooster_brown_color rooster_brown_bump"
A=Assets/Animations/all_animations_max_motextr
for c in walk_neutral_01 walk_neutral_02 run_neutral_01 run_slow_01; do prendre "${A}_xy/m_$c.max.fbx"; done
for c in idle_angry_01 idle_neutral_01 idle_breathe_01; do prendre "${A}_static/m_$c.max.fbx"; done
python3 "$ici/textures.py" "$jeu/public/assets/"
python3 "$ici/sportifs.py" # outfits only
for s in build vivres bras faune; do python3 "$ici/$s.py"; done
python3 "$ici/icones.py" "$jeu"
cd "$jeu" && mkdir -p public/assets/vivants && node scripts/optimise.mjs "$travail/glb" public/assets/vivants
# Sounds: CC0 field recordings, Piper voices and synthesis (pip: piper-tts soundfile scipy; ffmpeg).
cd "$travail"
for v in siwis upmc; do [ -d "$v-medium" ] || { mkdir "$v-medium"; curl -fsSL "https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-fr_FR-$v-medium.tar.bz2" | tar xj --strip-components=1 -C "$v-medium"; }; done
python3 "$ici/sons.py" tout "$jeu/public/assets/sons"
