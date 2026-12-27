"""Level game effects and each individual cry by their loudest 400 ms (EBU R128)."""
import json
import re
import subprocess
from pathlib import Path

RACINE = Path(__file__).resolve().parents[2]
SONS = RACINE / "public/assets/sons"
# LUFS. Aggressive attacks stand out. Idle calls and food cues stay in the background.
CRIS = dict(attaque=-13, mal=-14, fin=-14, repos=-16, lard=-16, munster=-16)
FAMILLES = [
    (r"ambiance_", None),  # already set by hand, in the background
    (r"explosion|^tir$|boss|vague|record", -12.0),
    (r"cerf|chamois|lynx|porc|sanglier|tetras_c|vtt_sonnette", -13.0),
    (r"declic|verrou|vtt_roue", -24.0),
    (r"pas\d", -21.0),
    (r"", -17.0),  # whatever is hit, thrown, opened or picked up
]


def fort(fichier, debut=None, duree=None):
    coupe = [] if debut is None else ["-ss", str(debut / 1000), "-t", str(duree / 1000)]
    s = subprocess.run(
        ["ffmpeg", "-hide_banner", "-nostats", *coupe, "-i", str(fichier),
         "-af", "apad=pad_dur=0.5,ebur128", "-f", "null", "-"],
        capture_output=True, text=True, check=True,
    ).stderr
    return max(float(x) for x in re.findall(r"M:\s*(-?[\d.]+)", s))


def gain(mesure, cible):
    return round(min(3.2, max(0.3, 10 ** ((cible - mesure) / 20))), 2)


volumes = {}
for f in sorted(SONS.glob("*.mp3")):
    if f.stem.startswith("voix"):
        continue
    cible = next(c for motif, c in FAMILLES if re.search(motif, f.stem))
    if cible is not None:
        volumes[f.stem] = gain(fort(f), cible)
(RACINE / "src/volumes.json").write_text(json.dumps(volumes, indent=1) + "\n")

chemin = RACINE / "src/reperes.json"
reperes = json.loads(chemin.read_text())
for role, scenes in reperes.items():
    for scene, prises in scenes.items():
        for i, (d, l, *_) in enumerate(prises):
            mesure = fort(SONS / f"voix35_{role}.mp3", d, l)
            prises[i] = [d, l, gain(mesure, CRIS[scene])]
chemin.write_text(json.dumps(reperes, indent=2) + "\n")
