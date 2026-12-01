"""Trilha, efeitos e mixagem de "Duas receitas, o mesmo nome".

Tudo é sintetizado aqui (sem amostras externas):
  * voz: narração ElevenLabs com 0,7 s de entrada e duas pausas alongadas (mesmos tempos de src/timeline.js)
  * efeitos: papel tocando o balcão (mesmo som na abertura e no encerramento), dobra do mapa,
    digitação no celular, caneta escrevendo, cartões pousando, pequenos toques nos rótulos
  * música: pad, drone e cordas dedilhadas (Karplus-Strong) em ré dórico, discreta e com ducking sob a voz

Uso: python3 tools/make_audio.py voz.mp3 build/audio
"""
import os
import subprocess
import sys

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, sosfiltfilt

SR = 48000
LEAD = 0.7
INSERTS = [(52.18, 0.25), (82.745, 0.22)]


def V(tv):
    t = tv + LEAD
    for at, d in INSERTS:
        if tv >= at:
            t += d
    return t


DUR = round((V(91.54) + 2.3) * 30) / 30
N = int(round(DUR * SR))
rng = np.random.default_rng(2026)


def bp(x, lo, hi, order=4):
    return sosfilt(butter(order, [lo, hi], btype="band", fs=SR, output="sos"), x)


def lp(x, f, order=4):
    return sosfilt(butter(order, f, btype="low", fs=SR, output="sos"), x)


def hp(x, f, order=2):
    return sosfilt(butter(order, f, btype="high", fs=SR, output="sos"), x)


def place(buf, sig, t, gain=1.0):
    i = int(round(t * SR))
    if i >= len(buf):
        return
    j = min(len(buf), i + len(sig))
    if i < 0:
        sig = sig[-i:]
        i = 0
        j = min(len(buf), len(sig))
    buf[i:j] += gain * sig[: j - i]


def tt(dur):
    return np.arange(int(dur * SR)) / SR


# ---------------------------------------------------------------- voz
def load_voice(path):
    tmp = os.path.join(OUT, "voice48.wav")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", path, "-ac", "1", "-ar", str(SR), tmp], check=True)
    sr, v = wavfile.read(tmp)
    v = v.astype(np.float32) / 32768.0
    out = np.zeros(N, np.float32)
    # recorta em pontos de silêncio e insere pausas
    cuts = [0.0] + [a for a, _ in INSERTS] + [len(v) / SR]
    for k in range(len(cuts) - 1):
        a, b = cuts[k], cuts[k + 1]
        seg = v[int(a * SR): int(b * SR)].copy()
        f = int(0.004 * SR)
        seg[:f] *= np.linspace(0, 1, f)
        seg[-f:] *= np.linspace(1, 0, f)
        place(out, seg, V(a) if k > 0 else LEAD)
    return out


# ---------------------------------------------------------------- efeitos
def paper_tap(var=0):
    r = np.random.default_rng(11 + var)
    t = tt(0.32)
    n = r.standard_normal(len(t))
    slap = bp(n, 700, 7500) * np.exp(-t / 0.016) * np.minimum(1, t / 0.0015)
    body = (np.sin(2 * np.pi * 118 * t) + 0.6 * np.sin(2 * np.pi * 74 * t)) * np.exp(-t / 0.032) * np.minimum(1, t / 0.003)
    clicks = np.zeros(len(t))
    for _ in range(26):
        k = int(r.uniform(0.004, 0.11) * SR)
        clicks[k] += r.uniform(-1, 1)
    crinkle = bp(clicks, 2200, 9000) * np.exp(-t / 0.05)
    air = bp(r.standard_normal(len(t)), 300, 2500) * np.exp(-t / 0.06) * 0.25
    s = 1.0 * slap + 0.55 * body + 2.2 * crinkle + air
    return (s / np.max(np.abs(s))).astype(np.float32)


def slide(dur):
    t = tt(dur)
    n = bp(rng.standard_normal(len(t)), 400, 5000)
    env = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 2
    return (n * env / (np.max(np.abs(n)) + 1e-9)).astype(np.float32)


def rustle(dur, seed):
    r = np.random.default_rng(seed)
    t = tt(dur)
    n = r.standard_normal(len(t))
    crack = np.abs(lp(r.standard_normal(len(t)), 30)) ** 2
    crack /= crack.max() + 1e-9
    spikes = (r.random(len(t)) < 0.0025) * r.uniform(0.5, 1.0, len(t))
    tex = bp(n, 1200, 9000) * (0.25 + crack) + bp(spikes * r.choice([-1, 1], len(t)), 1500, 8000) * 6
    env = np.minimum(1, t / 0.06) * np.minimum(1, (dur - t) / 0.18)
    s = tex * env
    return (s / (np.max(np.abs(s)) + 1e-9)).astype(np.float32)


def key_tap(seed):
    r = np.random.default_rng(seed)
    t = tt(0.06)
    s = bp(r.standard_normal(len(t)), 1800, 7000) * np.exp(-t / 0.006) + 0.5 * np.sin(2 * np.pi * (210 + r.uniform(-20, 20)) * t) * np.exp(-t / 0.012)
    return (s / np.max(np.abs(s))).astype(np.float32)


def pen_scratch(dur):
    t = tt(dur)
    n = bp(rng.standard_normal(len(t)), 2500, 10000)
    strokes = 0.55 + 0.45 * np.sin(2 * np.pi * 6.5 * t + 2 * np.sin(2 * np.pi * 1.3 * t))
    gate = np.ones(len(t))
    for g in (0.32, 0.55, 0.78, 0.9):  # levantadas da caneta entre letras
        a = int(g * dur * SR)
        gate[a: a + int(0.05 * SR)] = 0.1
    gate = lp(gate, 40)
    env = np.minimum(1, t / 0.03) * np.minimum(1, (dur - t) / 0.06)
    s = n * strokes * gate * env
    return (s / np.max(np.abs(s))).astype(np.float32)


def tick(freq=1050, dur=0.12):
    t = tt(dur)
    s = (np.sin(2 * np.pi * freq * t) + 0.35 * np.sin(2 * np.pi * freq * 2.76 * t)) * np.exp(-t / 0.025) * np.minimum(1, t / 0.001)
    return (s / np.max(np.abs(s))).astype(np.float32)


def build_sfx():
    s = np.zeros(N, np.float32)
    tap = [paper_tap(0), paper_tap(1)]
    T7 = V(79.45)
    # papel no balcão: abertura e encerramento (mesmas amostras)
    for base in (0.0, T7):
        place(s, slide(0.42), base + 0.02, 0.05)
        place(s, slide(0.42), base + 0.19, 0.045)
        place(s, tap[0], base + 0.45, 0.42)
        place(s, tap[1], base + 0.62, 0.36)
    # receita deslizando ao centro e desdobrando em mapa
    t2 = V(16.55)
    place(s, slide(0.45), t2 - 0.25 + 0.0, 0.05)
    place(s, rustle(0.55, 3), t2 + 0.42, 0.16)
    place(s, rustle(0.5, 4), t2 + 0.9, 0.14)
    # pino de Balkh e cartão da data
    place(s, tick(980), V(19.75), 0.09)
    place(s, tick(820), V(21.7), 0.07)
    # balcão: receita pousa, Nadia dobra o papel e guarda na bolsa
    place(s, paper_tap(5), V(25.45), 0.12)
    place(s, rustle(0.4, 8), V(25.0), 0.06)
    place(s, rustle(0.4, 9), V(25.62), 0.06)
    place(s, rustle(0.3, 10), V(26.95), 0.05)
    place(s, tick(760), V(27.82), 0.07)
    # cartões com nomes e etiquetas "Bibi"
    for i in range(6):
        place(s, paper_tap(20 + i), V(30.4) + 0.05 + i * 0.08 + 0.12, 0.08)
        place(s, paper_tap(40 + i), V(31.55) + i * 0.11 + 0.1, 0.06)
    # digitação: hashtag e pergunta
    h0, h1 = V(57.55), V(58.6)
    for k in range(14):
        place(s, key_tap(100 + k), h0 + (h1 - h0) * (k + 0.5) / 14, 0.09)
    q0, q1 = V(59.45), V(60.92)
    for k in range(21):
        place(s, key_tap(200 + k), q0 + (q1 - q0) * (k + 0.5) / 21, 0.09)
    # caneta escrevendo "Laila"
    place(s, pen_scratch(V(66.55) - V(64.95)), V(64.95), 0.075)
    # linha do tempo
    place(s, tick(700), V(68.35), 0.06)
    place(s, tick(700), V(71.84), 0.06)
    # nomes sobrepostos no final
    place(s, tick(1000), V(82.04), 0.07)
    place(s, tick(1120), V(82.91), 0.07)
    return s


# ---------------------------------------------------------------- música
def mtof(m):
    return 440.0 * 2 ** ((m - 69) / 12)


NOTE = {n: i for i, n in enumerate(["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"])}


def m(name):
    p, o = name[:-1], int(name[-1])
    return 12 * (o + 1) + NOTE[p]


def pad_note(freq, dur, att=1.4, rel=1.8, bright=1400):
    t = tt(dur + rel)
    s = np.zeros(len(t))
    for det in (-0.07, 0.0, 0.06):
        f = freq * 2 ** (det / 12)
        ph = rng.uniform(0, 2 * np.pi)
        for k in range(1, 10):
            if f * k > 6000:
                break
            s += np.sin(2 * np.pi * f * k * t + ph * k) / k ** 1.25
    s = lp(s, bright, 2)
    env = np.minimum(1, t / att) * np.where(t > dur, np.exp(-(t - dur) / (rel / 3)), 1)
    return (s * env / 6).astype(np.float32)


def pluck(freq, dur=2.6, bright=0.5, seed=0):
    r = np.random.default_rng(seed)
    n = int(dur * SR)
    L = max(2, int(SR / freq))
    buf = r.uniform(-1, 1, L)
    buf = lp(np.concatenate([buf, buf]), 2000 + 6000 * bright, 1)[:L]
    out = np.zeros(n)
    decay = 0.996
    idx = 0
    prev = 0.0
    for i in range(n):
        cur = buf[idx]
        nxt = 0.5 * (cur + buf[(idx + 1) % L]) * decay
        buf[idx] = nxt
        out[i] = cur
        idx = (idx + 1) % L
        prev = cur
    t = np.arange(n) / SR
    out *= np.minimum(1, t / 0.002) * np.exp(-t / 1.6)
    body = bp(out, 180, 5000, 2)
    return (body / (np.max(np.abs(body)) + 1e-9)).astype(np.float32)


def drone(freq, dur, att=2.5, rel=2.5):
    t = tt(dur)
    s = np.sin(2 * np.pi * freq * t) + 0.35 * np.sin(2 * np.pi * freq * 2 * t + 1) + 0.12 * np.sin(2 * np.pi * freq * 3 * t)
    s *= 1 + 0.08 * np.sin(2 * np.pi * 0.11 * t)
    env = np.minimum(1, t / att) * np.minimum(1, (dur - t) / rel)
    return (s * np.clip(env, 0, 1) / 1.5).astype(np.float32)


def soft_drum(seed):
    r = np.random.default_rng(seed)
    t = tt(0.5)
    f = 62 + 40 * np.exp(-t / 0.03)
    ph = 2 * np.pi * np.cumsum(f) / SR
    s = np.sin(ph) * np.exp(-t / 0.18) + 0.15 * bp(r.standard_normal(len(t)), 200, 1500) * np.exp(-t / 0.03)
    return (s / np.max(np.abs(s))).astype(np.float32)


CH = {
    "Dm9": ["D3", "F3", "A3", "E4"],
    "Bbmaj7": ["Bb2", "D3", "F3", "A3"],
    "Gm7": ["G2", "Bb2", "D3", "F3"],
    "Am7": ["A2", "C3", "E3", "G3"],
    "F": ["F2", "C3", "F3", "A3"],
    "C": ["C3", "E3", "G3", "C4"],
    "Bb": ["Bb2", "F3", "Bb3", "D4"],
    "Dm": ["D3", "A3", "D4", "F4"],
    "Asus": ["A2", "D3", "E3", "A3"],
}


def build_music():
    mus = np.zeros(N, np.float32)
    plk = np.zeros(N, np.float32)
    bar = 3.4

    def chords(t0, t1, prog, gain, bright=1300):
        t = t0
        i = 0
        while t < t1 - 0.4:
            d = min(bar, t1 - t)
            for nm in CH[prog[i % len(prog)]]:
                place(mus, pad_note(mtof(m(nm)), d + 0.3, bright=bright), t, gain)
            t += bar
            i += 1

    def motif(t0, notes, step, gain, seed):
        for k, nm in enumerate(notes):
            if nm is None:
                continue
            place(plk, pluck(mtof(m(nm)), 2.4, 0.55, seed + k), t0 + k * step, gain)

    beat = 60 / 72
    MOT = ["D5", None, "F5", "E5", "D5", None, "A4", None, "C5", None, "D5", None, "E5", None, None, None]
    # A — abertura
    chords(0.0, V(16.55), ["Dm9", "Bbmaj7", "Gm7", "Am7"], 0.33)
    motif(0.9, MOT, beat, 0.11, 10)
    motif(0.9 + 16 * beat, MOT[:12], beat, 0.09, 30)
    # B — mapa e clínica: drone, pulso suave e arpejo
    tB0, tB1 = V(16.55), V(30.4)
    chords(tB0, tB1, ["Dm9", "Bbmaj7", "Gm7", "Asus"], 0.3)
    place(mus, drone(mtof(m("D2")), tB1 - tB0 + 1.5), tB0, 0.1)
    t = tB0 + 0.5
    k = 0
    while t < tB1 - 0.3:
        place(mus, soft_drum(k), t, 0.06 if k % 2 == 0 else 0.035)
        t += 2 * beat
        k += 1
    arp = ["D4", "A4", "F4", "A4", "E4", "A4", "F4", "A4", "D4", "F4", "Bb4", "F4", "D4", "F4", "A4", "F4",
           "D4", "G4", "Bb4", "G4", "D4", "G4", "Bb4", "G4", "E4", "A4", "C#5", "A4", "E4", "A4", "D5", "A4"]
    t = tB0 + 0.6
    k = 0
    while t < tB1 - 0.5:
        place(plk, pluck(mtof(m(arp[k % len(arp)])), 1.6, 0.35, 300 + k), t, 0.045)
        t += beat / 2
        k += 1
    # C — nomes nos cartões
    tC0, tC1 = V(30.4), V(39.25)
    chords(tC0, tC1, ["Dm9", "Gm7", "Bbmaj7", "Asus"], 0.27, 1100)
    motif(tC0 + 0.4, MOT, beat, 0.085, 50)
    # D — lápide: drone e nota alta; silêncio total no fim
    tD0, tD1 = V(39.25), V(51.55)
    place(mus, drone(mtof(m("D2")), tD1 - tD0 + 0.6, 2.0, 1.8), tD0 - 0.3, 0.12)
    place(mus, pad_note(mtof(m("A4")), tD1 - tD0 - 1.5, 2.5, 1.2, 900), tD0, 0.12)
    place(mus, pad_note(mtof(m("D4")), tD1 - tD0 - 1.5, 3.0, 1.2, 800), tD0 + 1.0, 0.1)
    # E — campanha (2017) e conquista (2020)
    tE0, tE1 = V(52.34), V(68.2)
    chords(tE0 + 0.05, V(61.48), ["Bb", "F", "C", "Dm"], 0.28, 1500)
    chords(V(61.48), tE1, ["F", "C", "Bb", "F"], 0.3, 1800)
    t = tE0 + 0.4
    k = 0
    arpE = ["F4", "Bb4", "D5", "Bb4", "F4", "A4", "C5", "A4", "G4", "C5", "E5", "C5", "F4", "A4", "D5", "A4"]
    while t < tE1 - 0.6:
        place(plk, pluck(mtof(m(arpE[k % len(arpE)])), 1.6, 0.45, 500 + k), t, 0.04 if t < V(61.48) else 0.05)
        t += beat / 2
        k += 1
    # F — linha do tempo: sóbrio
    tF0, tF1 = V(68.2), V(79.45)
    chords(tF0, tF1, ["Dm", "Bbmaj7", "Gm7", "Asus"], 0.26, 900)
    place(mus, drone(mtof(m("D2")), tF1 - tF0 + 0.8, 1.2, 1.5), tF0, 0.12)
    # G — final: o motivo volta e termina suspenso
    tG0 = V(79.45)
    chords(tG0, V(90.0), ["Dm9", "Bbmaj7", "Gm7", "Am7"], 0.3)
    motif(tG0 + 0.9, MOT, beat, 0.11, 70)
    for nm in CH["Dm9"] + ["A4"]:
        place(mus, pad_note(mtof(m(nm)), DUR - V(90.0) - 0.4, 1.5, 1.0, 1200), V(90.0), 0.3)
    place(plk, pluck(mtof(m("D5")), 3.0, 0.5, 900), V(90.06), 0.12)
    place(plk, pluck(mtof(m("A4")), 3.0, 0.5, 901), V(90.06) + beat, 0.09)
    music = mus + plk
    # silêncio depois de "Ahmad" até o corte para 2017
    t = np.arange(N) / SR
    gate = np.ones(N, np.float32)
    a0, a1, b0 = V(50.9), V(51.6), V(52.34)
    gate[(t >= a0) & (t < a1)] = np.cos(0.5 * np.pi * (t[(t >= a0) & (t < a1)] - a0) / (a1 - a0)) ** 2
    gate[(t >= a1) & (t < b0)] = 0
    music *= gate
    # fade final
    fo = t > DUR - 0.6
    music[fo] *= np.linspace(1, 0, fo.sum())
    return music.astype(np.float32)


def duck(music, voice):
    env = np.abs(voice)
    env = lp(env, 6, 2)
    env = np.convolve(env, np.ones(int(0.25 * SR)) / (0.25 * SR), mode="same")
    thr = 0.01
    act = np.clip(env / thr, 0, 1)
    gain = 1.0 - 0.45 * lp(act, 3, 1)
    return music * np.clip(gain, 0.5, 1).astype(np.float32)


if __name__ == "__main__":
    VOICE = sys.argv[1]
    OUT = sys.argv[2]
    os.makedirs(OUT, exist_ok=True)
    voice = load_voice(VOICE)
    sfx = build_sfx()
    music = build_music()
    music = hp(music, 45)
    music = duck(music, voice)
    # estéreo leve: música um pouco aberta, voz e efeitos ao centro
    d = int(0.012 * SR)
    mL = music
    mR = np.concatenate([np.zeros(d, np.float32), music[:-d]])
    music_gain = 0.55
    L_ = voice + sfx + music_gain * (0.9 * mL + 0.1 * mR)
    R_ = voice + sfx + music_gain * (0.1 * mL + 0.9 * mR)
    mix = np.stack([L_, R_], 1)
    for name, sig in (("voice", voice), ("sfx", sfx), ("music", music * music_gain)):
        wavfile.write(os.path.join(OUT, f"{name}.wav"), SR, (np.clip(sig, -1, 1) * 32767).astype(np.int16))
    wavfile.write(os.path.join(OUT, "mix_raw.wav"), SR, (np.clip(mix, -1, 1) * 32767).astype(np.int16))
    print("ok", DUR, "s", N, "amostras; pico", float(np.max(np.abs(mix))))
