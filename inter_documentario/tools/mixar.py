#!/usr/bin/env python3
"""Trilha original, ambiente, efeitos e mixagem final do documentário.

Tudo é sintetizado aqui (nenhuma música ou efeito de terceiros). Lê build/plano_audio.json
(gerado por tools/montar.py) e as vozes em audio/voz/, e grava:
  build/audio/voz.wav, musica.wav, ambiente.wav, efeitos.wav  (trilhas separadas, editáveis)
  build/audio/mix.wav                                          (mix final a -14 LUFS, pico < -1,5 dBTP)
Uso: python3 tools/mixar.py
"""
from __future__ import annotations

import json
import math
import os
import subprocess
import sys

import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt

SR = 48000
RAIZ = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
OUT = os.path.join(RAIZ, "build", "audio")
PLANO = json.load(open(os.path.join(RAIZ, "build", "plano_audio.json"), encoding="utf-8"))
DUR = PLANO["duracao"]
N = int(math.ceil(DUR * SR)) + SR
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


# ----------------------------------------------------------------------------- ambiente de estádio
def torcida(dur, intensidade=1.0, semente=1):
    r = np.random.default_rng(semente)
    n = int(dur * SR)
    t = np.arange(n) / SR
    base = filtro(r.standard_normal(n), "bandpass", [250, 2800])
    murmurio = 0.7 + 0.3 * np.sin(2 * np.pi * 0.07 * t + 1) * np.sin(2 * np.pi * 0.13 * t)
    # cantos ritmados distantes
    canto = filtro(r.standard_normal(n), "bandpass", [500, 1100]) * (0.5 + 0.5 * np.sin(2 * np.pi * 1.05 * t) ** 8)
    x = base * murmurio + 0.5 * canto
    x = x + 0.4 * fftconvolve(x, IR_CURTO)[:n]
    e = np.minimum(1, t / 1.5) * np.minimum(1, (dur - t) / 1.5)
    return x * e * 0.05 * intensidade


# ----------------------------------------------------------------------------- composição
# Tonalidade: ré menor. Graus em semitons a partir de D2 (MIDI 38).
D = 38
PROG_TENSA = [(0, "m"), (8, "M"), (3, "M"), (10, "M")]      # Dm Bb F C
PROG_TRISTE = [(0, "m"), (5, "m"), (8, "M"), (7, "M")]      # Dm Gm Bb A
PROG_FORTE = [(0, "m"), (10, "M"), (8, "M"), (7, "M")]      # Dm C Bb A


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


def main():
    os.makedirs(OUT, exist_ok=True)
    # --- voz
    voz = np.zeros(N)
    cache = {}
    for s in PLANO["voz"]:
        if s["arquivo"] not in cache:
            cache[s["arquivo"]] = ler_audio(os.path.join(RAIZ, s["arquivo"]))
        x = cache[s["arquivo"]][pos(s["de"]):pos(s["ate"])].copy()
        f = min(len(x), int(0.012 * SR))
        if f > 0:
            x[:f] *= np.linspace(0, 1, f)
            x[-f:] *= np.linspace(1, 0, f)
        soma(voz, x, s["em"])
    pico = np.max(np.abs(voz))
    voz *= 0.5 / pico
    # voz: corta graves de ruído e comprime de leve (menos picos, fala mais presente)
    tmp = os.path.join(OUT, "_voz_crua.wav")
    gravar(tmp, voz)
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", tmp, "-af",
                          "highpass=f=70,acompressor=threshold=0.08:ratio=3:attack=6:release=160:knee=4,"
                          "equalizer=f=3200:t=q:w=1.2:g=1.5",
                          "-ac", "1", "-ar", str(SR), "-f", "f64le", "-"], capture_output=True, check=True).stdout
    voz = np.frombuffer(raw, dtype=np.float64).copy()
    voz = np.concatenate([voz, np.zeros(max(0, N - len(voz)))])[:N]
    os.remove(tmp)

    caps = {c["id"]: c for c in PLANO["capitulos"]}
    planos = PLANO["planos"]

    def plano(cap, tipo, k=0):
        ps = [p for p in planos if p.get("cap") == cap and p["tipo"] == tipo]
        return ps[k] if len(ps) > k else None

    def ini(cid):
        c = caps[cid]
        return c["card"][0] if c["card"] else 0.0

    def fim(cid):
        return caps[cid]["fala"][1]

    musica = np.zeros(N)
    efeitos = np.zeros(N)
    amb = np.zeros(N)

    # c01: abertura — drone, batida de coração, crescendo até o título
    perg = plano("c01", "pergunta")
    t_tit = perg["t1"] - 4.3
    secao_pad(musica, 0.0, t_tit, PROG_TENSA, 6.4, 1500, 0.9)
    for t in np.arange(0.0, t_tit - 0.3, 1.0):
        soma(musica, bumbo(0.45), t, 0.55)
        soma(musica, bumbo(0.3), t + 0.28, 0.45)
    frase1 = plano("c01", "frase")
    soma(efeitos, impacto(0.8), frase1["t0"], 0.6)
    soma(efeitos, subida(2.2), t_tit - 2.2, 0.6)
    soma(efeitos, impacto(1.2, 4.5), t_tit, 0.85)
    soma(musica, pad(acorde(0, "m", 0) + acorde(0, "m", 12), 4.2, 2500, 0.05), t_tit, 0.9)
    soma(amb, torcida(12, 1.2, 1), 0.0, 1.0)
    soma(amb, torcida(8, 0.8, 2), perg["t0"] - 2, 0.8)

    # c02: história — piano melancólico sobre pad
    secao_pad(musica, ini("c02") + 2.0, fim("c02") + 1.0, PROG_TRISTE, 6.0, 1200, 0.7)
    secao_piano(musica, ini("c02") + 2.5, fim("c02") - 2.0, PROG_TRISTE, 6.0, 0.8)
    # c03: Cruzeiro — percussão em marcha
    secao_pad(musica, ini("c03") + 2.0, fim("c03") + 1.0, PROG_FORTE, 4.8, 1800, 0.6)
    secao_pulso(musica, ini("c03") + 2.4, fim("c03"), 100, PROG_FORTE, lambda u: 0.35 + 0.4 * u, 0.8, tiques=False, toms=True)
    soma(amb, torcida(fim("c03") - ini("c03") - 30, 0.9, 3), ini("c03") + 25, 0.9)
    # c04–c07: matemática e simulações — pulso de suspense que cresce a cada capítulo
    intens = {"c04": (0.25, 0.55), "c05": (0.4, 0.75), "c06": (0.35, 0.8), "c07": (0.5, 0.85)}
    for cid, (a, b) in intens.items():
        secao_pad(musica, ini(cid) + 2.0, fim(cid) + 0.8, PROG_TENSA, 4.8, 1400, 0.55)
        secao_pulso(musica, ini(cid) + 2.4, fim(cid), 112, PROG_TENSA, lambda u, a=a, b=b: a + (b - a) * u, 0.75)
    # c08: tática — pulso médio, sem relógio
    secao_pad(musica, ini("c08") + 2.0, fim("c08") + 0.8, PROG_FORTE, 4.8, 1600, 0.55)
    secao_pulso(musica, ini("c08") + 2.4, fim("c08"), 96, PROG_FORTE, 0.4, 0.6, tiques=False, toms=True)
    # c09: consequências — piano e pad, silêncio antes da esperança
    frase9 = plano("c09", "frase")
    secao_pad(musica, ini("c09") + 2.0, frase9["t0"] - 1.0, PROG_TRISTE, 6.0, 1100, 0.7)
    secao_piano(musica, ini("c09") + 2.5, frase9["t0"] - 1.2, PROG_TRISTE, 6.0, 0.7)
    soma(musica, pad(acorde(5, "M", 12), frase9["t1"] - frase9["t0"] + 2.5, 2200, 0.3), frase9["t0"], 0.9)
    # c10: decisão — construção até a pergunta final, silêncio, saída suave
    perg10 = plano("c10", "pergunta")
    secao_pad(musica, ini("c10") + 2.0, perg10["t0"] + 3.0, PROG_FORTE, 4.8, 2000, 0.7)
    secao_pulso(musica, ini("c10") + 2.4, perg10["t0"], 120, PROG_FORTE, lambda u: 0.45 + 0.5 * u, 0.85, toms=True)
    soma(efeitos, subida(2.5), perg10["t0"] - 2.5, 0.55)
    soma(efeitos, impacto(1.0), perg10["t0"], 0.7)
    cta = plano("c10", "cta")
    secao_piano(musica, cta["t0"] + 0.2, DUR - 1.0, [(0, "m"), (8, "M")], 4.0, 0.6)
    soma(musica, pad(acorde(0, "m"), DUR - cta["t0"], 1500, 1.0), cta["t0"], 0.6)
    soma(amb, torcida(14, 1.0, 4), ini("c10") + 2.0, 0.9)
    fimp = plano("c10", "fim")
    soma(efeitos, impacto(0.7, 4.0), fimp["t0"] + 0.4, 0.5)

    # --- efeitos ligados aos planos
    for p in planos:
        tp = p["tipo"]
        if tp == "capitulo":
            soma(efeitos, impacto(0.9, 3.0), p["t0"] + 0.05, 0.55)
            soma(efeitos, whoosh(0.8, 1.0, False), p["t0"] - 0.35, 0.5)
            continue
        if tp in ("tabela", "simulacao", "quatro", "duas", "confronto", "mapa", "criterios", "sorteio", "campo", "barras", "resultado", "equacao", "stat", "numeros"):
            soma(efeitos, whoosh(0.6, 0.8), p["t0"] - 0.3, 0.35)
        for k, e in enumerate(p.get("estados") or []):
            if k:
                soma(efeitos, tique(1.5), e["t"], 0.7)
            ant = (p["estados"][k - 1].get("jogos") or {}) if k else {}
            for ch, g in (e.get("jogos") or {}).items():
                a = ant.get(ch)
                if g and sum(g) > 0 and (a is None or sum(a) < sum(g)):
                    soma(efeitos, gol(0.9), e["t"] + 0.05, 0.6)
                    soma(efeitos, tique(2.0), e["t"], 0.6)
        for e in (p.get("marcos") or []):
            soma(efeitos, tique(1.2), e["t"], 0.5)
            if e.get("fase") == 5:
                soma(efeitos, moeda(), e["t"] + 0.1, 0.8)
                soma(efeitos, carimbo(), e["t"] + 0.2, 0.6)
        if tp == "cartoes_intro":
            soma(efeitos, carimbo(), p["t1"] - 1.3, 0.8)
        if tp == "sequencia":
            for i in range(7):
                soma(efeitos, tique(1.4), p["t0"] + 0.2 + i * 0.22, 0.6)
        if tp == "frase":
            soma(efeitos, impacto(0.6, 2.5), p["t0"] + 0.05, 0.45)
        if tp == "stat":
            soma(efeitos, impacto(0.7, 3.0), p["t0"] + 0.1, 0.5)

    # silêncios estratégicos: a trilha some antes de revelações
    def silencio(t, d=0.9, volta=0.4):
        a, b = pos(t - d), pos(t)
        if a < 0:
            return
        musica[a:b] *= np.linspace(1, 0.05, b - a)
        c = pos(t + volta)
        musica[b:c] *= np.linspace(0.05, 1, c - b)
    silencio(frase1["t0"])
    ci = plano("c06", "cartoes_intro")
    silencio(ci["t1"] - 1.3, 0.7)
    so = plano("c06", "sorteio")
    silencio([m for m in so["marcos"] if m.get("fase") == 5][0]["t"], 0.8)
    silencio(frase9["t0"], 1.0, 0.8)
    silencio(cta["t0"], 1.0, 1.2)

    # --- ducking: a música abaixa quando a voz fala
    blk = int(0.05 * SR)
    nb = len(voz) // blk
    rms = np.sqrt(np.mean(voz[:nb * blk].reshape(nb, blk) ** 2, axis=1) + 1e-12)
    ativo = (rms > 0.01).astype(float)
    sm = np.zeros(nb)
    v = 0.0
    for i in range(nb):
        alvo = ativo[i]
        v += (alvo - v) * (0.5 if alvo > v else 0.12)
        sm[i] = v
    duck = np.repeat(1.0 - 0.7 * sm, blk)
    duck = np.concatenate([duck, np.ones(N - len(duck))])
    musica *= duck
    amb *= 1.0 - 0.45 * (1 - duck) / 0.7

    # --- níveis e soma
    def norm(x, alvo):
        p = np.sqrt(np.mean(x[np.abs(x) > 1e-5] ** 2)) if np.any(np.abs(x) > 1e-5) else 1
        return x * (alvo / p)
    voz_n = voz
    rms_voz = np.sqrt(np.mean(voz[np.abs(voz) > 0.01] ** 2))
    musica = norm(musica, rms_voz * 0.2)
    amb = norm(amb, rms_voz * 0.2)
    efeitos = efeitos * (rms_voz * 0.5 / max(1e-6, np.sqrt(np.mean(efeitos[np.abs(efeitos) > 1e-4] ** 2))))
    efeitos = np.tanh(efeitos * 1.5) / 1.5
    mix = voz_n + musica + amb + efeitos
    mix = mix[:int(round(DUR * SR))]
    # fade final
    f = int(1.2 * SR)
    mix[-f:] *= np.linspace(1, 0, f) ** 2
    for nome, x in (("voz", voz_n), ("musica", musica), ("ambiente", amb), ("efeitos", efeitos)):
        gravar(os.path.join(OUT, f"{nome}.wav"), x[:int(round(DUR * SR))] * 0.9)
    bruto = os.path.join(OUT, "mix_bruto.wav")
    gravar(bruto, mix / max(1.0, np.max(np.abs(mix)) * 1.05))
    # loudness: ganho fixo até -14 LUFS + limitador de picos (sem compressão "bombeando")
    def medir(arq):
        r = subprocess.run(["ffmpeg", "-hide_banner", "-i", arq, "-af", "ebur128=peak=true", "-f", "null", "-"],
                           capture_output=True, text=True).stderr
        resumo = r[r.rindex("Summary:"):]
        i = float(resumo.split("I:")[1].split("LUFS")[0])
        tp = float(resumo.split("Peak:")[1].split("dBFS")[0])
        lra = float(resumo.split("LRA:")[1].split("LU")[0])
        return i, tp, lra
    i0, tp0, _ = medir(bruto)
    ganho = -14.0 - i0
    final = os.path.join(OUT, "mix.wav")
    for tentativa in range(4):
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", bruto, "-af",
                        f"volume={ganho:.2f}dB,alimiter=limit=0.78:attack=4:release=90:level=false:asc=1,aresample=48000",
                        "-ac", "2", "-c:a", "pcm_s24le", final], check=True)
        i1, tp1, lra1 = medir(final)
        print(f"passada {tentativa + 1}: ganho {ganho:+.2f} dB -> {i1} LUFS, pico verdadeiro {tp1} dBTP, LRA {lra1} LU")
        if abs(i1 + 14.0) <= 0.2:
            break
        ganho += -14.0 - i1
    print(f"entrada {i0} LUFS (pico {tp0}); final {i1} LUFS, pico {tp1} dBTP, LRA {lra1} LU")


if __name__ == "__main__":
    main()
