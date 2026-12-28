"""Pack spoken lines into one mono sprite per role. Pass the private WAV directory."""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from scipy import signal
from scipy.io import wavfile

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parents[1]
SR = 24000
TAKES = json.loads((HERE / 'paroles.json').read_text())


def load(file):
    rate, x = wavfile.read(file)
    x = x.astype(float)
    if x.ndim > 1:
        x = x.mean(axis=1)
    return signal.resample_poly(x, SR, rate)


def pack(role, cues, folder):
    original = load(folder / (role + '.wav'))
    gap = np.zeros(3000)
    parts = [gap]
    markers = []
    offset = 125
    for scene, text, file, cuts in cues:
        source = load(HERE / 'enregistrements' / (file + '.wav')) if file else original
        # The edit list is in milliseconds. Remove long mid-sentence gaps.
        y = np.concatenate([source[24*a:24*b] for a, b in cuts])
        y = signal.sosfilt(signal.butter(2, 80, fs=SR, btype='highpass', output='sos'), y)
        y[:120] *= np.linspace(0, 1, 120)
        y[-480:] *= np.linspace(1, 0, 480)
        y /= max(np.max(np.abs(y)), 1e-8)
        # Match the most energetic 400 ms, keeping the natural dynamics within a line.
        power = np.cumsum(y*y)
        rms = np.sqrt(np.max(power[9600:] - power[:-9600]) / 9600)
        gain = round(min(2.2, 0.21 / rms), 3)
        duration = len(y) // 24
        parts.extend([y[:duration*24] * 0.86, gap])
        markers.append(dict(scene=scene, texte=text, prise=[offset, duration, gain]))
        offset += duration + 125
    out = PROJECT / 'public/assets/sons' / f'voix36_{role}.mp3'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR),
                    '-ac', '1', '-i', '-', '-codec:a', 'libmp3lame', '-b:a', '80k', str(out)],
                   input=np.concatenate(parts).astype('<f4').tobytes(), check=True)
    return markers


if __name__ == '__main__':
    data = {role: pack(role, cues, Path(sys.argv[1])) for role, cues in TAKES.items()}
    (PROJECT / 'src/repliques.json').write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n')
