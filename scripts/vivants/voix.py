"""Generate the French voice banks. See README for the optional build environment."""
import argparse
import json
import subprocess
from pathlib import Path
import numpy as np
import parselmouth as pm
from parselmouth.praat import call
import scipy.signal as sig
import soundfile as sf

SOURCE = Path(__file__).resolve().parent
PROJECT = SOURCE.parents[1]
LINES = json.loads((SOURCE / "repliques.json").read_text())
SR = 24000

# Duration changes are independent of pitch. Each curve gives the desired
# relative inflection in semitones, across a phrase, on top of the original F0.
CONTOURS = {
    "repos": [[1, 0, -.5, 1.8], [0, 1, .2, -1], [1, -.4, 1.5, 0], [.2, 1, -.6, -1.5]],
    "attaque": [[2, 4, 2, -.8], [1, 3.5, 1.6, .2], [1, .2, 3.2, 1], [2, .8, 3, -.5]],
    "mal": [[4.5, 2.8, .4, -1], [3, 5, 1, 0], [1.4, 3, .3, -.6], [3.7, 2, .2, -.5]],
    "fin": [[.6, -.4, -1, -2.1], [0, .6, -1, -1.8], [1, -.2, -1.4, -2]],
    "munster": [[1, 3, .8, -.5], [2, .4, 3, 1]],
    "lard": [[.2, 1.9, .8, 1.4], [1.5, .3, 1.8, -.6]],
}
PACE = dict(marcaire=1.01, lanceur=1.07, bucheron=1.02, traileur=1.09, vtt=1.06, patron=.99)
SEEDS = {}
# Lines spoken by a real person: already cut and levelled, never synthesised. Each one
# is stored once, at the end of the bank, whatever the number of situations using it.
RECORDED = {
    ("bucheron", "Ferme ta gueule !"): "ferme_ta_gueule.wav",
    ("bucheron", "Putain de merde !"): "putain_de_merde.wav",
}

def takes():
    for role, lines in LINES.items():
        for category in CONTOURS:
            for index, text in enumerate(lines[category]):
                key = f"{role}_{category}{index+1}"
                yield role, category, index, key, text

def record(folder):
    from pocket_tts import TTSModel
    import torch
    torch.set_num_threads(1)
    model = TTSModel.load_model(language="french", temp=.79)
    states = {}
    folder.mkdir(exist_ok=True, parents=True)
    for role, _, _, key, text in takes():
        if (role, text) in RECORDED:
            continue
        if role not in states:
            states[role] = model.get_state_for_audio_prompt(LINES[role]["voix"])
        torch.manual_seed(sum(map(ord, key)) + SEEDS.get(key, 451))
        speech = model.generate_audio(states[role], text)
        sf.write(folder / (key + ".wav"), speech.numpy(), SR)

def mix(file, role, category, index):
    y, rate = sf.read(file)
    assert rate == SR
    y = sig.sosfilt(sig.butter(2, 75, 'highpass', fs=SR, output='sos'), y)
    active = np.where(np.abs(y) > np.abs(y).max() * .025)[0]
    y = y[max(0,active[0]-960):active[-1]+3100]
    # PSOLA preserves vocal tract formants, and does not pitch unvoiced consonants.
    sound = pm.Sound(y, sampling_frequency=SR)
    manip = call(sound, "To Manipulation", .01, 70, 395)
    tier = call(manip, "Extract pitch tier")
    contour = CONTOURS[category][index]
    for i in range(1, call(tier, "Get number of points")+1):
        t = call(tier, "Get time from index", i)
        delta = np.interp(t / sound.duration, [0,.28,.66,1], contour)
        call(tier, "Multiply frequencies", t-.0001, t+.0001, 2**(delta/12))
    call([tier, manip], "Replace pitch tier")
    speed = PACE[role] * dict(attaque=1.09, mal=1.07, fin=.97).get(category,1.)
    duration = call("Create DurationTier", "tempo", 0, sound.duration)
    call(duration,"Add point",.001,1/speed)
    call([duration,manip],"Replace duration tier")
    y = call(manip, "Get resynthesis (overlap-add)").values[0]
    # Gentle presence and loudness levelling, keeping breaths and dynamic accents.
    y += .20 * sig.sosfilt(sig.butter(2,[1600,4800],fs=SR,btype='bandpass',output='sos'),y)
    y /= max(.001, np.sqrt(np.mean(y**2)))
    y = .91*np.tanh(y*.215)
    y[:100] *= np.linspace(0,1,100)
    y[-630:] *= np.linspace(1,0,630)
    return y

def build(folder):
    out = PROJECT / "public/assets/sons"
    markers = {}
    for role in LINES:
        bank = [np.zeros(2400)]
        markers[role] = {}
        recorded = {}
        for who, cat, i, name, text in takes():
            if role != who:
                continue
            if (role, text) in RECORDED:
                recorded.setdefault(RECORDED[role, text], []).append(cat)
                continue
            y = mix(folder / (name+".wav"), role, cat, i)
            start = sum(map(len,bank))
            markers[role].setdefault(cat,[]).append([round(start/24), round(len(y)/24)])
            bank.extend([y, np.zeros(4800)])
        for file, categories in recorded.items():
            y, rate = sf.read(SOURCE / "enregistrements" / file)
            assert rate == SR
            start = sum(map(len, bank))
            for cat in categories:
                markers[role][cat].append([round(start/24), round(len(y)/24)])
            bank.extend([y, np.zeros(4800)])
        subprocess.run(["ffmpeg","-v","error","-y","-f","f32le","-ar",str(SR),"-ac","1","-i","-",
                        "-c:a","libmp3lame","-b:a","64k",str(out / f"voix14_{role}.mp3")],
                       input=np.concatenate(bank).astype("<f4").tobytes(), check=True)
    (PROJECT / "src/reperes.json").write_text(json.dumps(markers,indent=2)+"\n")

if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("folder", type=Path)
    cli.add_argument("--mix-only",action="store_true")
    args = cli.parse_args()
    if not args.mix_only:
        record(args.folder)
    build(args.folder)
