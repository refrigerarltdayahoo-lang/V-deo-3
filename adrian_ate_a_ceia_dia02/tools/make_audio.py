"""Trilha, efeitos e mixagem de "Adrian até a ceia — Dia 2".

Tudo é sintetizado aqui, sem amostras externas:
  * trilha: pizzicato (Karplus-Strong), baixo, palmas, chocalho e guizos de Natal em dó maior, 116 bpm,
    com respiros nas viradas do roteiro ("E, gente...", a ligação, "por hora", o "emprego") e corte seco no fim;
  * efeitos: os de build/sfx.json (exportados das cenas por tools/exportar_sfx.js);
  * mixagem: voz na frente, trilha abaixando sozinha sob a voz, loudness −14 LUFS e pico −1,5 dBTP.

Uso: python3 tools/make_audio.py   ->  build/audio/mix.wav
"""
import json
import os
import subprocess

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = os.path.join(RAIZ, "build", "audio")
SR = 48000
dados = json.load(open(os.path.join(RAIZ, "build", "sfx.json"), encoding="utf-8"))
DUR = dados["dur"]
N = int(round(DUR * SR))
K = dados["chave"]
rng = np.random.default_rng(1225)


def tt(d):
    return np.arange(int(d * SR)) / SR


def bp(x, lo, hi, o=2):
    return sosfilt(butter(o, [lo, hi], btype="band", fs=SR, output="sos"), x)


def lp(x, f, o=2):
    return sosfilt(butter(o, f, btype="low", fs=SR, output="sos"), x)


def hp(x, f, o=2):
    return sosfilt(butter(o, f, btype="high", fs=SR, output="sos"), x)


def norm(x):
    return (x / (np.max(np.abs(x)) + 1e-9)).astype(np.float32)


def place(buf, sig, t, g=1.0):
    i = int(round(t * SR))
    if i >= len(buf) or i + len(sig) <= 0:
        return
    if i < 0:
        sig, i = sig[-i:], 0
    j = min(len(buf), i + len(sig))
    buf[i:j] += g * sig[: j - i]


def env(t, a, d):
    return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / d)


def nz(d):
    return rng.standard_normal(int(d * SR))


# ------------------------------------------------------------------ efeitos
def s_whoosh(d=0.34, forte=False):
    t = tt(d)
    x = nz(d)
    f = np.linspace(300, 3500, len(t)) if not forte else np.linspace(150, 2500, len(t))
    y = np.zeros_like(x)
    # banda que varre (aproximada em blocos)
    blocos = 12
    n = len(x) // blocos
    for b in range(blocos):
        seg = x[b * n:(b + 1) * n]
        fc = f[b * n]
        y[b * n:(b + 1) * n] = bp(seg, fc * 0.6, min(fc * 1.6, 20000))
    e = np.sin(np.pi * np.clip(t / d, 0, 1)) ** 1.5
    out = y * e
    if forte:
        out = out + 0.8 * np.sin(2 * np.pi * (70 - 30 * t / d) * t) * env(t, 0.005, 0.12)
    return norm(out)


def s_ping(f1, f2, d=0.28):
    t = tt(d)
    a = np.sin(2 * np.pi * f1 * t) * env(t, 0.003, 0.06) * (t < 0.09)
    t2 = tt(d - 0.08)
    b = np.sin(2 * np.pi * f2 * t2) * env(t2, 0.003, 0.08)
    out = np.zeros(len(t))
    out[: len(a)] += a
    out[int(0.08 * SR): int(0.08 * SR) + len(b)] += b
    return norm(out)


def s_click(d=0.03, lo=1500, hi=6000):
    t = tt(d)
    return norm(bp(nz(d), lo, hi) * env(t, 0.0005, 0.006))


def s_pop():
    t = tt(0.09)
    f = 650 * np.exp(-t * 28) + 180
    ph = 2 * np.pi * np.cumsum(f) / SR
    return norm(np.sin(ph) * env(t, 0.001, 0.03) + 0.3 * s_click(0.09, 2000, 8000))


def s_impacto(grave=60, d=0.5):
    t = tt(d)
    f = grave * (1 + 1.5 * np.exp(-t * 30))
    ph = 2 * np.pi * np.cumsum(f) / SR
    return norm(np.sin(ph) * env(t, 0.002, d / 3.5) + 0.5 * lp(nz(d), 1800) * env(t, 0.001, 0.03))


def s_carimbo():
    t = tt(0.35)
    return norm(0.9 * np.sin(2 * np.pi * 95 * t) * env(t, 0.002, 0.05) + 0.7 * bp(nz(0.35), 300, 3000) * env(t, 0.001, 0.025))


def s_slide(f0, f1, d):
    t = tt(d)
    f = np.geomspace(f0, f1, len(t))
    ph = 2 * np.pi * np.cumsum(f) / SR
    return norm(np.sin(ph) * np.sin(np.pi * t / d) ** 0.6)


def s_sino(f=1320, d=0.9):
    t = tt(d)
    out = sum(a * np.sin(2 * np.pi * f * k * t) * env(t, 0.002, d / (1 + k)) for k, a in [(1, 1), (2.76, 0.5), (5.4, 0.25), (8.9, 0.1)])
    return norm(out)


def s_boom():
    t = tt(1.6)
    f = 42 * (1 + 2.5 * np.exp(-t * 9))
    ph = 2 * np.pi * np.cumsum(f) / SR
    return norm(np.sin(ph) * env(t, 0.003, 0.45) + 0.6 * lp(nz(1.6), 900) * env(t, 0.002, 0.18) + 0.25 * bp(nz(1.6), 2000, 7000) * env(t, 0.001, 0.05))


def s_scan():
    t = tt(0.8)
    f = np.linspace(300, 1300, len(t))
    ph = 2 * np.pi * np.cumsum(f) / SR
    return norm(np.sign(np.sin(ph)) * 0.3 * (0.6 + 0.4 * np.sin(2 * np.pi * 18 * t)) * np.sin(np.pi * t / 0.8))


def s_copo(f=3100):
    t = tt(0.35)
    return norm(sum(a * np.sin(2 * np.pi * f * k * t) * env(t, 0.0005, 0.07 / k) for k, a in [(1, 1), (1.47, 0.6), (2.09, 0.35)]))


def s_brilho():
    out = np.zeros(int(0.7 * SR))
    for i, f in enumerate([1568, 2093, 2637, 3136, 4186]):
        place(out, s_sino(f, 0.35) * 0.6, i * 0.06)
    return norm(out)


def s_camera():
    t = tt(0.25)
    a = bp(nz(0.25), 1500, 9000) * env(t, 0.0005, 0.012)
    b = np.zeros(len(t))
    place(b, bp(nz(0.08), 800, 6000) * env(tt(0.08), 0.0005, 0.02), 0.07)
    return norm(a + 0.8 * b)


def s_tensao():
    d = 1.0
    t = tt(d)
    f = 110 * (1 + 0.04 * t)
    saw = 2 * ((f * t) % 1) - 1
    trem = 0.6 + 0.4 * np.sin(2 * np.pi * 11 * t)
    return norm(lp(saw, 1500) * trem * np.minimum(1, t / 0.4) * np.minimum(1, (d - t) / 0.1))


def s_confete():
    d = 0.6
    t = tt(d)
    base = bp(nz(d), 1500, 9000) * env(t, 0.001, 0.05)
    crack = (rng.random(len(t)) < 0.004) * rng.uniform(-1, 1, len(t))
    return norm(base + 2 * bp(crack, 2500, 9000) * np.exp(-t / 0.3) + 0.6 * s_impacto(120, d)[: len(t)])


def s_scratch():
    d = 0.5
    t = tt(d)
    f = 900 + 700 * np.sin(2 * np.pi * 7 * t)
    x = nz(d)
    y = np.zeros_like(x)
    n = len(x) // 20
    for b in range(20):
        fc = f[b * n]
        y[b * n:(b + 1) * n] = bp(x[b * n:(b + 1) * n], fc * 0.7, fc * 1.4)
    return norm(y * np.sin(np.pi * t / d))


def s_boing():
    d = 0.55
    t = tt(d)
    f = 220 + 160 * np.sin(2 * np.pi * 14 * t) * np.exp(-t * 4)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return norm(np.sin(ph) * env(t, 0.003, 0.22))


def s_moedas():
    out = np.zeros(int(0.8 * SR))
    for i in range(9):
        place(out, s_copo(rng.uniform(3500, 6000)), rng.uniform(0, 0.4), rng.uniform(0.4, 1))
    return norm(out)


def s_digitando():
    out = np.zeros(int(1.1 * SR))
    tcur = 0.0
    while tcur < 1.0:
        place(out, s_click(0.03, 1200, 5000), tcur, rng.uniform(0.4, 1))
        tcur += rng.uniform(0.06, 0.13)
    return norm(out)


def s_erro():
    out = np.zeros(int(0.45 * SR))
    for i, f in enumerate([420, 300]):
        t = tt(0.16)
        sq = np.sign(np.sin(2 * np.pi * f * t)) * 0.5 + np.sin(2 * np.pi * f * t) * 0.5
        place(out, lp(sq, 2500) * np.minimum(1, t / 0.005) * np.minimum(1, (0.16 - t) / 0.02), i * 0.18)
    return norm(out)


def s_tique_relogio():
    return norm(bp(nz(0.05), 1800, 3200) * env(tt(0.05), 0.0005, 0.008) + 0.5 * np.sin(2 * np.pi * 1200 * tt(0.05)) * env(tt(0.05), 0.0005, 0.01))


def s_campainha():
    out = np.zeros(int(1.6 * SR))
    place(out, s_sino(659, 0.7), 0.0)
    place(out, s_sino(523, 1.1), 0.38)
    return norm(lp(out, 6000))


def s_toque_celular():
    out = np.zeros(int(2.3 * SR))
    padrao = [76, 79, 83, 88, 83, 79, 76, 79]
    for rep in range(2):
        for i, n in enumerate(padrao):
            f = 440 * 2 ** ((n - 69) / 12)
            t = tt(0.16)
            nt = (np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * 4 * f * t)) * env(t, 0.002, 0.05)
            place(out, nt, rep * 1.15 + i * 0.12)
    return norm(out)


def s_claquete():
    return norm(s_click(0.03, 700, 6000) + 0.7 * np.pad(s_impacto(190, 0.12), (0, int(0.03 * SR)))[: int(0.03 * SR)])


def s_caixa():
    out = np.zeros(int(0.9 * SR))
    place(out, s_click(0.04, 500, 4000), 0.0, 0.8)
    place(out, s_sino(2637, 0.6), 0.06, 0.8)
    place(out, s_sino(3520, 0.7), 0.13, 0.7)
    place(out, s_moedas()[: int(0.6 * SR)], 0.1, 0.5)
    return norm(out)


def s_piu():
    out = np.zeros(int(0.35 * SR))
    for i in range(2):
        place(out, s_slide(2600, 4200, 0.07), i * 0.12)
    return norm(out)


def s_porta():
    d = 0.7
    t = tt(d)
    f = 180 + 120 * np.sin(2 * np.pi * 2.5 * t)
    ph = 2 * np.pi * np.cumsum(f) / SR
    rangido = np.sign(np.sin(ph)) * 0.3 * bp(nz(d), 300, 3000) * np.sin(np.pi * t / d)
    return norm(lp(rangido, 2500))


def s_rufar():
    d = 1.4
    out = np.zeros(int(d * SR))
    tc = 0.0
    while tc < d - 0.05:
        g = 0.25 + 0.75 * tc / d
        caixa = bp(nz(0.06), 200, 5000) * env(tt(0.06), 0.001, 0.02)
        place(out, caixa, tc, g)
        tc += 0.038
    return norm(out)


def s_papel():
    d = 0.35
    t = tt(d)
    return norm(bp(nz(d), 1500, 8000) * (0.5 + 0.5 * np.sin(2 * np.pi * 23 * t)) * np.sin(np.pi * t / d))


def s_beijo():
    out = np.zeros(int(0.3 * SR))
    place(out, bp(nz(0.04), 800, 5000) * env(tt(0.04), 0.001, 0.01), 0.0)
    place(out, s_slide(350, 1100, 0.14), 0.03, 0.7)
    return norm(out)


def s_zap():
    d = 0.45
    t = tt(d)
    sq = np.sign(np.sin(2 * np.pi * 60 * t)) * (rng.random(len(t)) < 0.6)
    return norm(bp(sq + 0.6 * nz(d), 150, 6000) * np.minimum(1, t / 0.005) * np.minimum(1, (d - t) / 0.05))


def s_agua():
    out = np.zeros(int(0.8 * SR))
    for i in range(6):
        place(out, s_slide(rng.uniform(500, 900), rng.uniform(1400, 2200), 0.06), rng.uniform(0, 0.6), rng.uniform(0.4, 1))
    return norm(out)


def s_subida():
    out = np.zeros(int(0.9 * SR))
    for i, n in enumerate([60, 64, 67, 72, 76]):
        place(out, s_sino(440 * 2 ** ((n + 12 - 69) / 12), 0.4), i * 0.09, 0.8)
    return norm(out)


def s_impressora():
    d = 1.3
    t = tt(d)
    f = 95
    saw = 2 * ((f * t) % 1) - 1
    mot = bp(saw, 150, 2500) * (0.6 + 0.4 * (np.sin(2 * np.pi * 12 * t) > 0))
    return norm(mot * np.minimum(1, t / 0.03) * np.minimum(1, (d - t) / 0.05))


def s_trovao():
    d = 2.2
    t = tt(d)
    crack = bp(nz(d), 1000, 7000) * env(t, 0.001, 0.08)
    ronco = lp(nz(d), 220, 3) * env(t, 0.05, 0.7) * 3
    return norm(crack + ronco)


SONS = {
    "whoosh": lambda: s_whoosh(0.32), "whoosh_forte": lambda: s_whoosh(0.5, True), "notificacao": lambda: s_ping(1319, 1976),
    "tique": lambda: s_click(0.02, 3000, 9000), "toque": lambda: norm(s_click(0.04, 400, 3000) + 0.4 * s_pop()[: int(0.04 * SR)]),
    "erro": s_erro, "pop": s_pop, "carimbo": s_carimbo, "queda": lambda: s_slide(1600, 380, 0.28),
    "enviado": lambda: norm(np.concatenate([s_slide(500, 1800, 0.18), np.zeros(int(0.02 * SR))]) + 0), "tique_relogio": s_tique_relogio,
    "ding": lambda: s_sino(1760, 0.8), "digitando": s_digitando, "boom": s_boom, "scan": s_scan, "copo": lambda: s_copo(rng.uniform(2600, 3800)),
    "brilho": s_brilho, "camera": s_camera, "tensao": s_tensao, "confete": s_confete, "scratch": s_scratch, "boing": s_boing,
    "moedas": s_moedas, "impacto": lambda: s_impacto(70, 0.35),
    "campainha": s_campainha, "toque_celular": s_toque_celular, "claquete": s_claquete, "caixa": s_caixa, "piu": s_piu,
    "porta": s_porta, "porta_fecha": lambda: norm(np.concatenate([0.3 * s_porta()[: int(0.25 * SR)], s_impacto(90, 0.4)])),
    "rufar": s_rufar, "papel": s_papel, "beijo": s_beijo, "zap": s_zap, "agua": s_agua, "subida": s_subida,
    "impressora": s_impressora, "trovao": s_trovao,
}
NIVEL = {"whoosh": 0.22, "whoosh_forte": 0.4, "boom": 0.75, "impacto": 0.5, "carimbo": 0.5, "tensao": 0.35, "scratch": 0.4,
         "toque_celular": 0.3, "trovao": 0.6, "rufar": 0.3, "impressora": 0.2, "campainha": 0.4, "zap": 0.3}

sfx = np.zeros(N, np.float32)
for e in dados["sfx"]:
    som = SONS[e["tipo"]]()
    place(sfx, som, e["t"], e["g"] * NIVEL.get(e["tipo"], 0.32))


# ------------------------------------------------------------------ trilha
def pluck(f, d, brilho=0.5, seed=0):
    r = np.random.default_rng(seed)
    n = int(d * SR)
    p = max(2, int(SR / f))
    buf = r.uniform(-1, 1, p)
    out = np.zeros(n)
    for i in range(n):
        out[i] = buf[i % p]
        buf[i % p] = brilho * (buf[i % p] + buf[(i + 1) % p]) * 0.5 + (1 - brilho) * buf[i % p] * 0.996
    return out * np.exp(-np.arange(n) / (d * SR / 3))


def nota(n):  # número MIDI -> Hz
    return 440 * 2 ** ((n - 69) / 12)


BPM = 116
BEAT = 60 / BPM
musica = np.zeros(N + SR * 2, np.float32)
acordes = [(48, [60, 64, 67]), (45, [57, 60, 64]), (41, [57, 60, 65]), (43, [59, 62, 67])]  # C Am F G
melodia = [  # (tempo em batidas dentro de 2 compassos, nota)
    (0, 72), (0.5, 76), (1, 79), (1.5, 76), (2.5, 74), (3, 72), (3.5, 69),
    (4, 72), (4.5, 69), (5, 65), (6, 67), (6.5, 71), (7, 74), (7.5, 71)]
cache = {}


def pl(f, d, b, s):
    k = (round(f, 2), d, b, s)
    if k not in cache:
        cache[k] = pluck(f, d, b, s).astype(np.float32)
    return cache[k]


tbar = 4 * BEAT
nbars = int(DUR / tbar) + 2
for bar in range(nbars):
    t0 = bar * tbar
    raiz, acorde = acordes[bar % 4]
    # baixo saltitante
    for bt, oit in [(0, 0), (1.5, 0), (2, 12), (3, 0)]:
        place(musica, pl(nota(raiz + oit), 0.45, 0.35, int(bt * 10)) * 0.55, t0 + bt * BEAT)
    # acorde em pizzicato nos contratempos
    for bt in [0.5, 1.5, 2.5, 3.5]:
        for k, n in enumerate(acorde):
            place(musica, pl(nota(n), 0.3, 0.55, k) * 0.13, t0 + bt * BEAT + k * 0.008)
    # melodia a cada 2 compassos (com pausa a cada 4)
    if bar % 4 == 0:  # frase de 2 compassos, depois 2 compassos só de acompanhamento
        for bt, n in melodia:
            place(musica, pl(nota(n), 0.35, 0.6, n) * 0.22, t0 + bt * BEAT)
    # bumbo, palma, chocalho e guizos
    for bt in [0, 2]:
        place(musica, s_impacto(55, 0.25) * 0.45, t0 + bt * BEAT)
    for bt in [1, 3]:
        palma = bp(nz(0.12), 900, 5000) * env(tt(0.12), 0.001, 0.03)
        place(musica, norm(palma) * 0.22, t0 + bt * BEAT)
    for k in range(8):
        tk = t0 + k * BEAT / 2
        place(musica, norm(bp(nz(0.05), 5000, 12000) * env(tt(0.05), 0.002, 0.015)) * (0.07 if k % 2 else 0.04), tk)
        if k % 2 == 1:  # guizos de Natal
            g = sum(np.sin(2 * np.pi * f * tt(0.18)) for f in (5200, 6300, 7400, 8100)) * env(tt(0.18), 0.001, 0.05)
            place(musica, norm(hp(g + 0.3 * nz(0.18) * env(tt(0.18), 0.001, 0.02), 3000)) * 0.06, tk + rng.uniform(-0.01, 0.01))
musica = musica[:N]


# respiros da trilha nas viradas
def ganho_trilha():
    g = np.ones(N, np.float32)
    t = np.arange(N) / SR

    def corta(a, b, fundo=0.0, rampa=0.04):
        m = (t >= a) & (t < b)
        g[m] = np.minimum(g[m], fundo)
        ra = (t >= a - rampa) & (t < a)
        g[ra] = np.minimum(g[ra], np.interp(t[ra], [a - rampa, a], [1, fundo]))
        rb = (t >= b) & (t < b + rampa * 3)
        g[rb] = np.minimum(g[rb], np.interp(t[rb], [b, b + rampa * 3], [fundo, 1]))

    corta(K["gente"] - 0.05, K["vizinha"] - 0.02)            # "E, gente..." só com o rufar
    corta(K["ligou"] - 0.02, K["amor"] - 0.05, 0.25)          # o celular tocando
    corta(K["hora"] - 0.02, K["hora"] + 0.8)                  # disco arranhado no "por hora"
    corta(K["emprego"] - 0.02, K["emprego_fim"] - 0.05, 0.2)  # o terror do "emprego"
    corta(K["primo"] - 0.05, DUR + 1, 0.3)                    # o primo Kléber e o grito final
    return g


musica = musica * ganho_trilha()

# ------------------------------------------------------------------ voz e mixagem
_, voz = wavfile.read(os.path.join(A, "voice.wav"))
voz = voz.astype(np.float32) / 32768
voz = np.pad(voz, (0, max(0, N - len(voz))))[:N]
voz = hp(voz, 75).astype(np.float32)
# ducking: trilha abaixa quando há voz
e = np.abs(voz)
janela = int(0.05 * SR)
e = np.convolve(e, np.ones(janela) / janela, mode="same")
ativo = np.clip(e / 0.02, 0, 1)
duck = 1 - 0.55 * lp(ativo, 4, 1)
MUS = 10 ** (-17 / 20)
mono_mus = musica * MUS * duck
sfx_ = sfx * 10 ** (-3 / 20)
d = int(0.011 * SR)
mR = np.concatenate([np.zeros(d, np.float32), mono_mus[:-d]])
L = voz + sfx_ + 0.85 * mono_mus + 0.15 * mR
R = voz + sfx_ + 0.15 * mono_mus + 0.85 * mR
mix = np.stack([L, R], 1)
pre = os.path.join(A, "mix_pre.wav")
wavfile.write(pre, SR, (np.clip(mix, -1, 1) * 32767).astype(np.int16))
r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", pre, "-af", "loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"],
                   capture_output=True, text=True)
js = json.loads(r.stderr[r.stderr.rindex("{"): r.stderr.rindex("}") + 1])
af = (f"loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={js['input_i']}:measured_TP={js['input_tp']}:measured_LRA={js['input_lra']}"
      f":measured_thresh={js['input_thresh']}:offset={js['target_offset']}:linear=true:print_format=summary")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", pre, "-af", af + ",aresample=48000", "-ar", "48000", os.path.join(A, "mix.wav")], check=True)
print("mix pronto:", os.path.join(A, "mix.wav"), "| entrada", js["input_i"], "LUFS, pico", js["input_tp"])
