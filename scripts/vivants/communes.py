"""Lines shared by every human rival when he attacks: real recordings, one bank for all.

Each WAV of enregistrements/communes (24 kHz mono, already cut and levelled) goes into
public/assets/sons/voix21_communes.mp3, and its place into src/communes.json.
"""
import json
import subprocess
from pathlib import Path
import numpy as np
import soundfile as sf

SOURCE = Path(__file__).resolve().parent
PROJECT = SOURCE.parents[1]
SR = 24000
bank, markers = [np.zeros(2400)], {}
for file in sorted((SOURCE / "enregistrements/communes").glob("*.wav")):
    y, rate = sf.read(file)
    assert rate == SR
    markers[file.stem] = [round(sum(map(len, bank)) / 24), round(len(y) / 24)]
    bank.extend([y, np.zeros(4800)])
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-",
                "-c:a", "libmp3lame", "-b:a", "64k", str(PROJECT / "public/assets/sons/voix21_communes.mp3")],
               input=np.concatenate(bank).astype("<f4").tobytes(), check=True)
(PROJECT / "src/communes.json").write_text(json.dumps(markers, indent=2) + "\n")
