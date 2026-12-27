"""Pack edited nonverbal vocal effects. Input files are private source WAVs, see README."""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from scipy import signal
from scipy.io import wavfile

PROJECT = Path(__file__).resolve().parents[2]
CUTS = json.loads(Path(__file__).with_name("cris.json").read_text())
RATE = 32000


def extract(audio, start, end):
    # Cut points in centiseconds. Leave a short breath and soften both edges.
    y = audio[start * 320:end * 320].copy()
    y = signal.sosfilt(signal.butter(2, 78, 'highpass', fs=RATE, output='sos'), y)
    y /= max(np.max(np.abs(y)), 1e-8)
    y[:160] *= np.linspace(0, 1, 160)
    y[-960:] *= np.linspace(1, 0, 960)
    return y * .82


def pack(folder, role, scenes):
    sources = {}
    for bank in (1, 2, 3):
        file = folder / (role + (str(bank) if bank > 1 else '') + '.wav')
        rate, samples = wavfile.read(file)
        audio = samples.astype(float)
        if audio.ndim == 2:
            audio = audio.mean(axis=1)
        sources[bank] = signal.resample_poly(audio, RATE, rate)
    gap = np.zeros(RATE // 8)
    parts = [gap]
    elapsed = 125
    markers = {}
    for scene, clips in scenes.items():
        markers[scene] = []
        for bank, start, end in clips:
            y = extract(sources[bank], start, end)
            duration = (end - start) * 10
            assert len(y) == duration * 32
            markers[scene].append([elapsed, duration, 1])
            parts.extend([y, gap])
            elapsed += duration + 125
    dest = PROJECT / 'public/assets/sons' / f'voix35_{role}.mp3'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE),
                    '-ac', '1', '-i', '-', '-codec:a', 'libmp3lame', '-b:a', '80k', str(dest)],
                   input=np.concatenate(parts).astype('<f4').tobytes(), check=True)
    return markers


if __name__ == '__main__':
    data = {role: pack(Path(sys.argv[1]), role, scenes) for role, scenes in CUTS.items()}
    (PROJECT / 'src/reperes.json').write_text(json.dumps(data, indent=2) + '\n')
