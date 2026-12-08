"""Trilha instrumental composta pelo motor (síntese, sem arquivo e sem serviço pago), com cache.

No projeto, em "audios": {"trilha": {"clima": "leve", "bpm": 100}, "volume": 0.22}
A trilha tem exatamente a duração do vídeo: introdução curta, groove, subida no terço final
e um acorde final que bate junto com o fim. Fica como "musica" (abaixa sozinha quando há voz).

Climas: leve (tutorial, positivo), suspense (grave e tenso), animado (mais rápido e brilhante).
"""

from __future__ import annotations

import hashlib
import json
import math
import os
import wave

from .transcricao import PASTA_BASE
from .util import ErroProjeto

TAXA = 48000
CLIMAS = {
    # progressão em graus (raiz em semitons a partir da tônica) e qualidade do acorde
    "leve": {"tonica": 57, "acordes": [(5, "maj7"), (7, "6"), (4, "m7"), (9, "m7")], "bpm": 100, "brilho": 1.0},
    "animado": {"tonica": 60, "acordes": [(0, "maj7"), (9, "m7"), (5, "maj7"), (7, "7")], "bpm": 116, "brilho": 1.25},
    "suspense": {"tonica": 50, "acordes": [(0, "m7"), (8, "maj7"), (3, "maj7"), (10, "7")], "bpm": 84, "brilho": 0.7},
}
QUALIDADES = {"maj7": [0, 4, 7, 11], "m7": [0, 3, 7, 10], "6": [0, 4, 7, 9], "7": [0, 4, 7, 10]}


def _hz(midi: float) -> float:
    return 440.0 * 2 ** ((midi - 69) / 12)


def _env(n: int, ataque: float, queda: float):
    import numpy as np
    t = np.arange(n) / TAXA
    return np.minimum(1.0, t / max(ataque, 1e-4)) * np.exp(-t / max(queda, 1e-4))


def _rhodes(f: float, dur: float, forca: float):
    """Piano elétrico: FM leve (o 'sino' some rápido) + tremolo."""
    import numpy as np
    n = int(dur * TAXA)
    t = np.arange(n) / TAXA
    indice = 1.6 * np.exp(-t * 7) + 0.25
    corpo = np.sin(2 * math.pi * f * t + indice * np.sin(2 * math.pi * f * t))
    sino = 0.18 * np.sin(2 * math.pi * f * 7.0 * t) * np.exp(-t * 18)
    tremolo = 1 + 0.12 * np.sin(2 * math.pi * 4.2 * t)
    return (corpo + sino) * _env(n, 0.004, 0.9) * tremolo * forca


def _pad(freqs, dur: float):
    import numpy as np
    n = int(dur * TAXA)
    t = np.arange(n) / TAXA
    s = np.zeros(n)
    for f in freqs:
        for det in (-0.12, 0.0, 0.12):
            for h in (1, 2, 3):
                s += np.sin(2 * math.pi * (f + det) * h * t + h) / (h * h)
    borda = np.minimum(1, np.minimum(t / 0.6, (dur - t) / 0.5)).clip(0, 1)
    return s * borda / (len(freqs) * 6)


def _baixo(f: float, dur: float):
    import numpy as np
    n = int(dur * TAXA)
    t = np.arange(n) / TAXA
    s = np.sin(2 * math.pi * f * t) + 0.25 * np.sin(4 * math.pi * f * t)
    return np.tanh(1.4 * s) * _env(n, 0.006, 0.55)


def _ruido(n, semente):
    import numpy as np
    return np.random.default_rng(semente).standard_normal(n)


def _bumbo():
    import numpy as np
    n = int(0.32 * TAXA)
    t = np.arange(n) / TAXA
    f = 45 + 85 * np.exp(-t * 28)
    return np.sin(2 * math.pi * np.cumsum(f) / TAXA) * _env(n, 0.002, 0.13) * 1.1


def _caixa(semente=3):
    import numpy as np
    n = int(0.22 * TAXA)
    t = np.arange(n) / TAXA
    r = _ruido(n, semente)
    r = r - np.convolve(r, np.ones(6) / 6, mode="same")          # tira grave do ruído
    return (0.55 * r * _env(n, 0.001, 0.07) + 0.5 * np.sin(2 * math.pi * 190 * t) * _env(n, 0.001, 0.05)) * 0.7


def _chimbal(aberto=False, semente=5):
    import numpy as np
    n = int((0.25 if aberto else 0.06) * TAXA)
    r = _ruido(n, semente)
    r = r - np.convolve(r, np.ones(3) / 3, mode="same")
    return r * _env(n, 0.0005, 0.09 if aberto else 0.018) * 0.22


def _reverb(x, segundos=1.3, semente=9):
    """Reverberação por convolução com uma cauda de ruído (estéreo descorrelacionado)."""
    import numpy as np
    n = int(segundos * TAXA)
    t = np.arange(n) / TAXA
    saidas = []
    for canal in range(2):
        ir = _ruido(n, semente + canal) * np.exp(-t * 4.2)
        ir = np.convolve(ir, np.ones(8) / 8, mode="same")        # cauda mais escura
        ir /= np.sqrt(np.sum(ir ** 2))
        tam = 1 << int(math.ceil(math.log2(len(x[:, canal]) + n)))
        y = np.fft.irfft(np.fft.rfft(x[:, canal], tam) * np.fft.rfft(ir, tam), tam)[: len(x)]
        saidas.append(y)
    return np.stack(saidas, 1)


def _passa_baixa(x, corte):
    """Passa-baixa de um polo em bloco (rápido o bastante para a mixagem inteira)."""
    import numpy as np
    a = 1 - math.exp(-2 * math.pi * corte / TAXA)
    y = np.empty_like(x)
    acc = np.zeros(x.shape[1])
    passo = 4096
    for i in range(0, len(x), passo):           # processa por blocos, laço curto em numpy
        bloco = x[i:i + passo]
        saida = np.empty_like(bloco)
        for k in range(len(bloco)):
            acc = acc + a * (bloco[k] - acc)
            saida[k] = acc
        y[i:i + passo] = saida
    return y


def compor(duracao: float, clima: str = "leve", bpm: float | None = None, semente: int = 1):
    import numpy as np
    if clima not in CLIMAS:
        raise ErroProjeto(f"trilha.clima: use {', '.join(CLIMAS)}")
    c = CLIMAS[clima]
    bpm = bpm or c["bpm"]
    batida = 60.0 / bpm
    compasso = 4 * batida
    n = int((duracao + 2.5) * TAXA)
    mix = np.zeros((n, 2))
    rng = np.random.default_rng(semente)

    def por(som, t, ganho=1.0, pan=0.0):
        i = int(t * TAXA)
        if i >= n or i < 0:
            return
        s = som[: n - i] * ganho
        mix[i:i + len(s), 0] += s * (1 - max(0, pan))
        mix[i:i + len(s), 1] += s * (1 + min(0, pan))

    bumbo, caixa = _bumbo(), _caixa()
    chimbais = [_chimbal(False, s) for s in range(4)]
    aberto = _chimbal(True)
    fim_musica = duracao - 0.7          # o acorde final bate um pouco antes do fim e soa até o último quadro
    n_compassos = int(math.ceil(fim_musica / compasso))
    subida = fim_musica * 0.64
    for k in range(n_compassos):
        t0 = k * compasso
        raiz, qual = c["acordes"][k % len(c["acordes"])]
        base = c["tonica"] + raiz
        notas = [base + 12 + i for i in QUALIDADES[qual]]          # voz do piano (oitava 4)
        # piano: ataque no 1, antecipação no "e" do 2 e no 4 (síncope leve)
        for b, forca in ((0.0, 0.9), (1.5, 0.55), (3.0, 0.6)):
            tb = t0 + b * batida
            if tb >= fim_musica - 0.3:
                continue
            for j, m in enumerate(notas):
                por(_rhodes(_hz(m), 1.6, forca * 0.21), tb + j * 0.008 + rng.uniform(0, 0.006), pan=(j - 1.5) * 0.18)
        # pad por baixo
        por(_pad([_hz(m) for m in notas[:3]], min(compasso + 0.3, fim_musica - t0 + 0.2)), t0, 0.5 * c["brilho"])
        if k == 0:
            continue                                                 # introdução: só piano e pad
        # baixo: 1 e 3, com uma passagem de oitava no fim do compasso
        fb = _hz(base - 12)
        for b, f in ((0, fb), (2, fb), (3.5, fb * 2)):
            if t0 + b * batida < fim_musica - 0.3:
                por(_baixo(f, batida * (1.6 if b < 3 else 0.45)), t0 + b * batida, 0.3)
        # bateria
        for b in range(4):
            tb = t0 + b * batida
            if tb >= fim_musica - 0.3:
                continue
            if b in (0, 2) or (b == 3 and k % 2):
                por(bumbo, tb + (batida / 2 if b == 3 else 0), 0.5)
            if b in (1, 3):
                por(caixa, tb, 0.42, pan=0.05)
            for meio in (0, 1):                                      # chimbal em colcheias com swing
                th = tb + meio * batida * 0.56
                if th < fim_musica - 0.3:
                    por(chimbais[(b * 2 + meio) % 4], th, 1.1 if meio == 0 else 0.75, pan=0.25)
            if t0 >= subida and b == 3:
                por(aberto, tb + batida * 0.5, 0.5, pan=0.3)
        # subida: dedilhado em semicolcheias uma oitava acima
        if t0 >= subida:
            for s in range(16):
                ts = t0 + s * batida / 4
                if ts < fim_musica - 0.3:
                    m = notas[[0, 2, 1, 3][s % 4]] + 12
                    por(_rhodes(_hz(m), 0.35, 0.05), ts, pan=0.35 if s % 2 else -0.35)
    # acorde final, batendo no fim do vídeo
    raiz, qual = c["acordes"][0]
    final = [c["tonica"] + raiz + 12 + i for i in QUALIDADES[qual]]
    t_fim = fim_musica - 0.02
    for j, m in enumerate(final + [final[0] - 12]):
        por(_rhodes(_hz(m), 2.4, 0.2), t_fim + j * 0.006)
    por(bumbo, t_fim, 1.0)
    por(_baixo(_hz(c["tonica"] + raiz - 12), 1.8), t_fim, 0.5)
    prato = _ruido(int(2.0 * TAXA), 21) * _env(int(2.0 * TAXA), 0.001, 0.6) * 0.07
    por(prato - np.convolve(prato, np.ones(4) / 4, mode="same"), t_fim, 1.0)

    mix = _passa_baixa(mix, 9500 * c["brilho"])
    mix = mix + 0.18 * _reverb(mix)
    mix = mix[: int((duracao + 2.4) * TAXA)]
    pico = float(np.max(np.abs(mix))) or 1.0
    return mix / pico * 0.89


def arquivo_trilha(opcoes: dict, duracao: float, onde: str) -> str:
    import numpy as np
    clima = str(opcoes.get("clima", "leve"))
    bpm = opcoes.get("bpm")
    semente = int(opcoes.get("semente", 1))
    pasta = os.path.join(PASTA_BASE, "trilhas")
    os.makedirs(pasta, exist_ok=True)
    chave = hashlib.sha1(json.dumps([clima, bpm, semente, round(duracao, 2), 4]).encode()).hexdigest()[:16]
    caminho = os.path.join(pasta, f"trilha_{clima}_{chave}.wav")
    if not os.path.isfile(caminho):
        mix = compor(duracao, clima, bpm, semente)
        with wave.open(caminho, "wb") as w:
            w.setnchannels(2)
            w.setsampwidth(2)
            w.setframerate(TAXA)
            w.writeframes((np.clip(mix, -1, 1) * 32767).astype("<i2").tobytes())
    return caminho
