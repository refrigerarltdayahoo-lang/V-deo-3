#!/usr/bin/env python3
"""Instrumentos e efeitos sintetizados (nenhum áudio de terceiros), compartilhados pelos documentários.
Origem: motor do documentário do Cruzeiro (tools/mixar.py), extraído para ser reutilizado."""
from __future__ import annotations

import subprocess

import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt

SR = 48000
rng = np.random.default_rng(2026)


# ----------------------------------------------------------------------------- utilidades
def ler_audio(arq: str) -> np.ndarray:
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", arq, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)


def gravar(arq: str, x: np.ndarray, canais: int = 1):
    x = np.clip(x, -1, 1)
    if canais == 2 and x.ndim == 1:
        x = np.stack([x, x], 1)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f64le", "-ar", str(SR), "-ac", str(canais), "-i", "-",
                    "-c:a", "pcm_s24le", arq], input=x.astype(np.float64).tobytes(), check=True)


def filtro(x, tipo, f, ordem=2):
    sos = butter(ordem, f, btype=tipo, fs=SR, output="sos")
    return sosfilt(sos, x)


def env(n, a=0.01, d=0.3, s=None):
    t = np.arange(n) / SR
    e = np.minimum(1, t / max(a, 1e-4))
    if s is None:
        return e * np.exp(-t / max(d, 1e-4))
    return e


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def ruido(n):
    return rng.standard_normal(n)


def ir_reverb(seg=2.2, tom=6000):
    n = int(seg * SR)
    ir = ruido(n) * np.exp(-np.arange(n) / SR * (6.9 / seg))
    ir = filtro(ir, "lowpass", tom)
    ir[0] += 1.0
    return ir / np.sqrt(np.sum(ir ** 2))


IR_LONGO = ir_reverb(3.0, 5000)
IR_CURTO = ir_reverb(1.2, 7000)


def pos(t):
    return int(round(t * SR))


def soma(dst, x, t, g=1.0):
    i = pos(t)
    if i >= len(dst) or i + len(x) <= 0:
        return
    a = max(0, -i)
    b = min(len(x), len(dst) - i)
    dst[i + a:i + b] += g * x[a:b]


# ----------------------------------------------------------------------------- instrumentos
def pad(freqs, dur, brilho=2200, ataque=1.2):
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = np.zeros(n)
    for f in freqs:
        for det in (-0.06, 0.0, 0.07):
            ff = f * 2 ** (det / 12)
            for h in range(1, 9):
                x += np.sin(2 * np.pi * ff * h * t + rng.uniform(0, 6.28)) / h ** 1.25
    x = filtro(x, "lowpass", brilho)
    e = np.minimum(1, t / ataque) * np.minimum(1, (dur - t) / min(1.5, dur / 2))
    return x * e / (len(freqs) * 6)


def baixo(f, dur, forca=1.0):
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * 2 * f * t)
    x = np.tanh(1.8 * x) * env(n, 0.005, dur * 0.55)
    return x * 0.5 * forca


def piano(f, dur=2.5, forca=1.0):
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = sum(np.sin(2 * np.pi * f * k * t) * np.exp(-t * (1.2 + 0.8 * k)) / k ** 1.4 for k in range(1, 7))
    return x * np.minimum(1, t / 0.004) * 0.35 * forca


def bumbo(forca=1.0):
    n = int(0.6 * SR)
    t = np.arange(n) / SR
    f = 42 + 90 * np.exp(-t * 28)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 7)
    return x * forca


def tambor(f0=90, forca=1.0):
    n = int(0.9 * SR)
    t = np.arange(n) / SR
    f = f0 + f0 * 0.8 * np.exp(-t * 20)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 5) + 0.25 * filtro(ruido(n), "bandpass", [200, 1500]) * np.exp(-t * 18)
    return x * forca * 0.8


def chimbal(forca=1.0, aberto=False):
    n = int((0.25 if aberto else 0.06) * SR)
    x = filtro(ruido(n), "highpass", 7000) * env(n, 0.001, 0.08 if aberto else 0.015)
    return x * 0.25 * forca


def tique(forca=1.0):
    n = int(0.05 * SR)
    t = np.arange(n) / SR
    x = np.sin(2 * np.pi * 2400 * t) * np.exp(-t * 120) + 0.4 * filtro(ruido(n), "highpass", 4000) * np.exp(-t * 200)
    return x * 0.25 * forca


def impacto(forca=1.0, dur=3.5):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = 38 + 70 * np.exp(-t * 6)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 1.6)
    x += 0.5 * filtro(ruido(n), "lowpass", 900) * np.exp(-t * 4)
    x += 0.15 * filtro(ruido(n), "bandpass", [1500, 6000]) * np.exp(-t * 14)
    x = x + 0.35 * fftconvolve(x, IR_LONGO)[:n]
    return np.tanh(x * 1.2) * 0.8 * forca


def whoosh(dur=0.7, forca=1.0, sobe=True):
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = ruido(n)
    # varredura de banda com filtro de estado variável simples (blocos)
    out = np.zeros(n)
    blocos = 24
    for b in range(blocos):
        a, z = b * n // blocos, (b + 1) * n // blocos
        u = b / (blocos - 1)
        fc = 400 + 5000 * (u if sobe else 1 - u)
        out[a:z] = filtro(x[a:z], "bandpass", [fc * 0.6, fc * 1.4], 1)
    e = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 2
    return out * e * 0.35 * forca


def subida(dur=2.0, forca=1.0):
    n = int(dur * SR)
    t = np.arange(n) / SR
    u = t / dur
    x = whoosh(dur, 1.0, True) * 1.2
    f = 200 + 900 * u ** 2
    x += 0.2 * np.sin(2 * np.pi * np.cumsum(f) / SR) * u ** 2
    return x * u ** 1.5 * forca


def gol(forca=1.0):
    """Explosão curta de torcida (ruído filtrado com formantes) — discreta."""
    n = int(2.2 * SR)
    t = np.arange(n) / SR
    x = np.zeros(n)
    for fc in (450, 900, 1600, 2600):
        x += filtro(ruido(n), "bandpass", [fc * 0.8, fc * 1.25]) * (1 + 0.3 * np.sin(2 * np.pi * (3 + fc / 900) * t))
    e = np.minimum(1, t / 0.12) * np.exp(-np.maximum(0, t - 0.35) * 2.2)
    return x * e * 0.22 * forca


def moeda():
    n = int(1.6 * SR)
    t = np.arange(n) / SR
    x = sum(np.sin(2 * np.pi * f * t) * np.exp(-t * d) for f, d in ((2637, 4), (3951, 6), (5274, 9)))
    return x * 0.18


def carimbo():
    n = int(0.5 * SR)
    t = np.arange(n) / SR
    x = np.sin(2 * np.pi * (70 + 60 * np.exp(-t * 30)) * t) * np.exp(-t * 14) + 0.3 * filtro(ruido(n), "lowpass", 1500) * np.exp(-t * 25)
    return x * 0.7


# ----------------------------------------------------------------------------- composição
# Tonalidade: ré menor. Graus em semitons a partir de D2 (MIDI 38).
D = 38
PROG_TENSA = [(0, "m"), (8, "M"), (3, "M"), (10, "M")]      # Dm Bb F C
PROG_TRISTE = [(0, "m"), (5, "m"), (8, "M"), (7, "M")]      # Dm Gm Bb A
PROG_FORTE = [(0, "m"), (10, "M"), (8, "M"), (7, "M")]      # Dm C Bb A
PROG_EPICA = [(3, "M"), (10, "M"), (0, "m"), (8, "M")]      # F C Dm Bb (a virada, em tom maior)


def acorde(grau, q, oit=12):
    terça = 3 if q == "m" else 4
    return [hz(D + oit + grau), hz(D + oit + grau + terça), hz(D + oit + grau + 7), hz(D + oit + grau + 12)]


def secao_pad(musica, t0, t1, prog, compasso, brilho=1800, g=1.0):
    t = t0
    k = 0
    while t < t1 - 0.5:
        d = min(compasso, t1 - t)
        grau, q = prog[k % len(prog)]
        soma(musica, pad(acorde(grau, q), d + 1.2, brilho), t, 0.55 * g)
        soma(musica, pad([hz(D + grau)], d + 1.0, 600), t, 0.5 * g)
        t += compasso
        k += 1


def secao_pulso(musica, t0, t1, bpm, prog, intensidade, g=1.0, tiques=True, bumbos=True, toms=False):
    """Ostinato de suspense: baixo em colcheias, tique de relógio, bumbo no tempo forte."""
    passo = 60.0 / bpm / 2
    t = t0
    i = 0
    while t < t1:
        u = (t - t0) / max(1e-3, t1 - t0)
        inten = intensidade(u) if callable(intensidade) else intensidade
        grau, q = prog[(i // 16) % len(prog)]
        nota = D + grau + (0 if i % 4 != 3 else 12)
        soma(musica, baixo(hz(nota), passo * 0.9, 0.55 + 0.4 * inten), t, 0.5 * g)
        if tiques:
            soma(musica, tique(0.6 + 0.6 * inten), t, 0.9 * g)
        if bumbos and i % 4 == 0:
            soma(musica, bumbo(0.5 + 0.5 * inten), t, 0.7 * g)
        if toms and i % 8 == 6:
            soma(musica, tambor(110, 0.6 + 0.6 * inten), t, 0.6 * g)
        if inten > 0.55 and i % 2 == 1:
            soma(musica, chimbal(0.8 * inten), t, 0.8 * g)
        t += passo
        i += 1


def secao_piano(musica, t0, t1, prog, compasso, g=1.0):
    t = t0
    k = 0
    padrao = [0, 7, 12, 15, 12, 7]
    while t < t1 - 0.5:
        grau, q = prog[k % len(prog)]
        terça = 3 if q == "m" else 4
        notas = [D + 24 + grau + x for x in (0, 7, 12, 12 + terça, 12, 7)]
        for j, m in enumerate(notas):
            tj = t + j * compasso / len(notas)
            if tj < t1:
                soma(musica, piano(hz(m), 2.8, 0.8 if j else 1.0), tj, 0.5 * g)
        t += compasso
        k += 1


