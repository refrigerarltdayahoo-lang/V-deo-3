"""Mixagem final a partir das faixas geradas por make_audio.py.
Uso: python3 tools/mix_audio.py build/audio  -> build/audio/mix.wav (48 kHz, estéreo, -14 LUFS)"""
import subprocess
import sys
import json
import numpy as np
from scipy.io import wavfile

D = sys.argv[1]
MUSIC_DB = -5.5  # trilha discreta: voz sempre em primeiro plano
rd = lambda n: wavfile.read(f"{D}/{n}.wav")[1].astype(np.float32) / 32767
sr = 48000
voice, sfx, music = rd("voice"), rd("sfx"), rd("music")
music = music * 10 ** (MUSIC_DB / 20)
d = int(0.012 * sr)
mR = np.concatenate([np.zeros(d, np.float32), music[:-d]])
L = voice + sfx + 0.9 * music + 0.1 * mR
R = voice + sfx + 0.1 * music + 0.9 * mR
mix = np.stack([L, R], 1)
wavfile.write(f"{D}/mix_pre.wav", sr, (np.clip(mix, -1, 1) * 32767).astype(np.int16))
# loudnorm em duas passagens (alvo -14 LUFS, pico verdadeiro -1,5 dBTP)
r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", f"{D}/mix_pre.wav", "-af", "loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"], capture_output=True, text=True)
js = json.loads(r.stderr[r.stderr.rindex("{"): r.stderr.rindex("}") + 1])
af = (f"loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={js['input_i']}:measured_TP={js['input_tp']}:measured_LRA={js['input_lra']}"
      f":measured_thresh={js['input_thresh']}:offset={js['target_offset']}:linear=true:print_format=summary")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{D}/mix_pre.wav", "-af", af + ",aresample=48000", "-ar", "48000", f"{D}/mix.wav"], check=True)
print("entrada", js["input_i"], "LUFS; pico", js["input_tp"])
