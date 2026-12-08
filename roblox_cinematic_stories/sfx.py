"""Efeitos sonoros sintetizados (sem banco de sons de terceiros) e a "cama" de efeitos do vídeo.

O render registra EVENTOS por quadro (passo pousando no chão com o tipo de piso, contador mudando,
PUF, sentar, gaveta, transição em chicote...). Aqui cada evento vira um som curto no instante exato,
com variação aleatória determinística (passos não soam todos iguais).
"""
from __future__ import annotations

import math
import os

import numpy as np

from motor_edicao.musica import TAXA, _env, _ruido
from .trilha import _passa_baixa, salvar, _sino

R = TAXA


def _tom(f0, f1, dur, forma="sen"):
    n = int(dur * R)
    t = np.arange(n) / R
    f = f0 * (f1 / f0) ** (t / max(dur, 1e-3))
    ph = 2 * math.pi * np.cumsum(f) / R
    return np.sin(ph) if forma == "sen" else np.sign(np.sin(ph)) * 0.5


def _banda(x, baixo, alto):
    try:
        from scipy.signal import butter, sosfilt
        sos = butter(2, [baixo / (R / 2), min(0.98, alto / (R / 2))], btype="band", output="sos")
        return sosfilt(sos, x)
    except Exception:
        return x


def passo(piso: str, semente: int, forca: float = 0.7):
    n = int(0.16 * R)
    t = np.arange(n) / R
    r = _ruido(n, semente)
    cfg = {"madeira": (90, 160, 2500, 0.05), "calcada": (70, 600, 5000, 0.03), "grama": (60, 900, 7000, 0.05),
           "areia": (50, 500, 4000, 0.08), "azulejo": (110, 1200, 8000, 0.025)}.get(piso, (80, 500, 4000, 0.04))
    f_grave, b0, b1, cauda = cfg
    corpo = np.sin(2 * math.pi * (f_grave + 40 * np.exp(-t * 60)) * t) * _env(n, 0.001, 0.035)
    ruido = _banda(r, b0, b1) * _env(n, 0.001, cauda) * (1.6 if piso in ("grama", "areia") else 0.9)
    if piso == "madeira":
        ruido += 0.4 * np.sin(2 * math.pi * 420 * t) * _env(n, 0.001, 0.02)
    return (corpo * 0.8 + ruido) * forca


def puf():
    n = int(0.75 * R)
    t = np.arange(n) / R
    r = _ruido(n, 3)
    corte = 600 + 3800 * np.exp(-t * 7)
    ar = np.zeros(n)
    for i in range(0, n, 2400):          # filtro que "fecha" com o tempo (sopro de fumaça)
        ar[i:i + 2400] = _banda(r[i:i + 2400], 120, corte[i])
    grave = np.sin(2 * math.pi * (55 + 90 * np.exp(-t * 20)) * t) * _env(n, 0.002, 0.12)
    return ar * _env(n, 0.004, 0.22) * 1.6 + grave * 0.8


def brilho(semente=1, notas=(84, 88, 91, 96, 100)):
    out = np.zeros(int(1.2 * R))
    for k, m in enumerate(notas):
        s = _sino(440 * 2 ** ((m - 69) / 12), 0.9, 0.22)
        i = int(k * 0.055 * R)
        out[i:i + len(s)] += s[: len(out) - i]
    return out


def tique(alto: bool, ultimo: bool):
    n = int(0.07 * R)
    t = np.arange(n) / R
    f = 1500 if alto else 1050
    s = np.sin(2 * math.pi * f * t) * _env(n, 0.0005, 0.012) + 0.3 * _banda(_ruido(n, 9), 2000, 7000) * _env(n, 0.0005, 0.006)
    if ultimo:
        d = _sino(1760 if alto else 1320, 0.6, 0.5)
        s = np.concatenate([s, np.zeros(len(d) - n)]) + d
    return s * 0.6


def whoosh(dur=0.42, semente=8):
    n = int(dur * R)
    p = np.arange(n) / n
    r = _ruido(n, semente)
    out = np.zeros(n)
    for i in range(0, n, 1200):
        c = 400 + 5000 * math.sin(math.pi * p[i]) ** 2
        out[i:i + 1200] = _banda(r[i:i + 1200], 200, c)
    return out * np.sin(math.pi * p) ** 2 * 1.4


def baque(peso=1.0):
    n = int(0.45 * R)
    t = np.arange(n) / R
    s = np.sin(2 * math.pi * (48 + 70 * np.exp(-t * 25)) * t) * _env(n, 0.001, 0.12)
    return (s + _banda(_ruido(n, 12), 80, 1500) * _env(n, 0.001, 0.05) * 0.8) * peso


def boing():
    n = int(0.5 * R)
    t = np.arange(n) / R
    f = 260 + 160 * np.sin(2 * math.pi * 9 * t) * np.exp(-t * 4)
    return np.sin(2 * math.pi * np.cumsum(f) / R) * _env(n, 0.002, 0.22) * 0.55


def pano(dur=0.35, semente=4):
    n = int(dur * R)
    p = np.arange(n) / n
    return _banda(_ruido(n, semente), 500, 5000) * np.sin(math.pi * p) ** 1.5 * 0.45


def palmas(dur):
    out = np.zeros(int((dur + 0.2) * R))
    for k in range(int(dur / 0.21)):
        n = int(0.12 * R)
        c = _banda(_ruido(n, 50 + k), 700, 6000) * _env(n, 0.0005, 0.02)
        i = int((k * 0.21 + (0.01 if k % 2 else 0)) * R)
        out[i:i + n] += c[: len(out) - i]
    return out * 0.8


def estouro_festa():
    n = int(0.9 * R)
    pop = _banda(_ruido(n, 21), 400, 7000) * _env(n, 0.0005, 0.03) * 2
    crep = np.zeros(n)
    rng = np.random.default_rng(5)
    for _ in range(40):
        i = int(rng.uniform(0.05, 0.8) * R)
        k = int(0.01 * R)
        crep[i:i + k] += _banda(_ruido(k, int(rng.integers(1000))), 2000, 9000) * _env(k, 0.0003, 0.003) * rng.uniform(0.2, 0.6)
    return pop + crep


def gaveta(abrir=True):
    n = int(0.5 * R)
    p = np.arange(n) / n
    s = _banda(_ruido(n, 33), 150, 1800) * (np.sin(math.pi * p) ** 0.7) * 0.7
    k = baque(0.35)[: int(0.2 * R)]
    i = int(0.42 * R) if abrir else int(0.4 * R)
    s[i:i + len(k)] += k[: n - i]
    return s


def gota():
    n = int(0.18 * R)
    t = np.arange(n) / R
    return np.sin(2 * math.pi * (900 + 1400 * t / 0.18) * t) * _env(n, 0.001, 0.04) * 0.5


def _somar(bed, s, t, ganho, pan=0.0):
    i = int(t * R)
    if i < 0 or i >= len(bed):
        return
    s = s[: len(bed) - i] * ganho
    bed[i:i + len(s), 0] += s * (1 - max(0, pan))
    bed[i:i + len(s), 1] += s * (1 + min(0, pan))


def cama(eventos: list[dict], duracao: float, destino: str) -> tuple[str, dict]:
    bed = np.zeros((int((duracao + 0.5) * R), 2))
    rng = np.random.default_rng(7)
    contagem: dict[str, int] = {}
    ultimo_passo = -1.0
    for e in eventos:
        tp, t = e["tipo"], float(e["t"])
        contagem[tp] = contagem.get(tp, 0) + 1
        pan = float(rng.uniform(-0.25, 0.25))
        if tp == "passo":
            if t - ultimo_passo < 0.06:
                continue
            ultimo_passo = t
            _somar(bed, passo(e.get("superficie", "calcada"), int(rng.integers(1 << 30)), e.get("forca", 0.7)), t, 0.42 * rng.uniform(0.85, 1.1), pan)
        elif tp == "puf":
            _somar(bed, puf(), t - 0.02, 0.95)
        elif tp == "transformar":
            _somar(bed, brilho(), t, 0.45)
        elif tp == "contador":
            if e.get("dir", 0) or e.get("ultimo"):
                _somar(bed, tique(e.get("dir", 0) > 0, e.get("ultimo", False)), t, 0.5)
        elif tp in ("sentar", "levantar", "deitar"):
            _somar(bed, pano(0.4, int(rng.integers(99))), t - 0.1, 0.5, pan)
            if tp != "levantar":
                _somar(bed, baque(0.35), t + 0.25, 0.5)
        elif tp == "queda":
            _somar(bed, baque(1.0), t + 0.2, 0.8)
            _somar(bed, boing(), t + 0.22, 0.35)
        elif tp == "pulo":
            _somar(bed, whoosh(0.25, 3), t, 0.25)
        elif tp == "aterrissar":
            _somar(bed, baque(0.5), t, 0.45)
        elif tp in ("confete",):
            _somar(bed, estouro_festa(), t, 0.7)
            _somar(bed, brilho(3, (88, 91, 96, 100, 103)), t + 0.1, 0.35)
        elif tp == "dinheiro":
            _somar(bed, brilho(4, (96, 100, 103, 108)), t, 0.4)
        elif tp == "onomatopeia":
            pass                                    # o próprio efeito (PUF, etc.) já soa
        elif tp == "icone":
            ic = e.get("icone")
            som = {"interrogacao": boing(), "exclamacao": tique(True, True), "coracoes": brilho(5, (81, 84, 88, 93)), "suor": gota(),
                   "brilhos": brilho(6), "lampada": _sino(1568, 0.9, 0.5), "tontura": brilho(7, (96, 93, 96, 93))}.get(ic)
            if som is not None:
                _somar(bed, som, t, 0.4)
        elif tp in ("gaveta_abrir", "gaveta_fechar"):
            _somar(bed, gaveta(tp == "gaveta_abrir"), t, 0.6)
        elif tp in ("pegar", "segurar"):
            _somar(bed, pano(0.22, 77), t + 0.15, 0.35)
        elif tp == "gesto":
            g = e.get("gesto")
            if g == "bater_palmas":
                _somar(bed, palmas(min(3.0, e.get("dur", 1.2))), t, 0.45)
            elif g in ("surpreso", "assustado"):
                _somar(bed, whoosh(0.22, 6), t - 0.05, 0.35)
                _somar(bed, _sino(1175, 0.5, 0.4), t + 0.08, 0.3)
            elif g == "careta":
                _somar(bed, boing(), t + 0.1, 0.4)
            elif g == "facepalm":
                _somar(bed, baque(0.25), t + 0.3, 0.5)
            elif g in ("comemorar", "dancar"):
                _somar(bed, brilho(8), t, 0.3)
            elif g == "abracar":
                _somar(bed, pano(0.5, 88), t + 0.2, 0.45)
        elif tp == "corte":
            tr = e.get("transicao")
            if tr == "chicote":
                _somar(bed, whoosh(0.38, int(rng.integers(50))), t - 0.19, 0.6)
            elif tr == "flash":
                _somar(bed, brilho(9, (91, 96, 100)), t, 0.3)
        elif tp == "tremor":
            _somar(bed, baque(1.2), t, 0.6)
    bed = bed[: int(duracao * R)]
    pico = float(np.max(np.abs(bed))) or 1.0
    if pico > 0.95:
        bed *= 0.95 / pico
    return salvar(bed, destino), contagem
