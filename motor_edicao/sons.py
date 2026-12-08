"""Efeitos sonoros sintetizados (sem arquivo e sem serviço pago), com cache em WAV.

Use em "audios": {"som": "grave", "em": {...}}. Sons disponíveis:
  grave      impacto grave (boom) para algo surgindo/caindo
  zumbido    presença grave e contínua (use "duracao"); com tipo "musica" abaixa sozinho na fala
  sugar      sucção que desce (algo sendo puxado para dentro)
  devolver   o contrário de "sugar"
  explosao   estouro com cauda
  whoosh     passagem rápida (transição)
  pop        estalo curto e agudo
"""

from __future__ import annotations

import hashlib
import json
import math
import os
import wave

from .transcricao import PASTA_BASE
from .util import ErroProjeto, numero, tempo

TAXA = 48000
SONS = {"grave", "zumbido", "sugar", "devolver", "explosao", "whoosh", "pop"}


def _ruido(n, semente):
    import numpy as np
    return np.random.default_rng(semente).standard_normal(n).astype(np.float32)


def _passa_baixa(x, corte_hz):
    """Filtro de um polo com corte que pode variar no tempo (array ou número)."""
    import numpy as np
    corte = np.broadcast_to(np.asarray(corte_hz, np.float32), x.shape)
    a = 1 - np.exp(-2 * math.pi * corte / TAXA)
    y = np.empty_like(x)
    acc = 0.0
    for i in range(len(x)):          # simples e rápido o bastante para poucos segundos
        acc += float(a[i]) * (float(x[i]) - acc)
        y[i] = acc
    return y


def _envelope(n, ataque, queda_por_s):
    import numpy as np
    t = np.arange(n) / TAXA
    return np.minimum(1, t / max(ataque, 1e-4)) * np.exp(-t * queda_por_s)


def _sintetizar(nome: str, duracao: float | None) -> "tuple":
    import numpy as np
    if nome == "grave":
        d = duracao or 1.8
        n = int(d * TAXA)
        t = np.arange(n) / TAXA
        f = 28 + 75 * np.exp(-t * 7)
        corpo = np.sin(2 * math.pi * np.cumsum(f) / TAXA) * _envelope(n, 0.004, 2.4)
        estouro = _passa_baixa(_ruido(n, 1), 900) * _envelope(n, 0.002, 18) * 3
        mono = corpo + estouro
        return mono, mono
    if nome == "zumbido":
        d = duracao or 4.0
        n = int(d * TAXA)
        t = np.arange(n) / TAXA
        mod = 0.75 + 0.25 * np.sin(2 * math.pi * 0.35 * t)
        tom = (np.sin(2 * math.pi * 41 * t) + 0.6 * np.sin(2 * math.pi * 61.7 * t + 1)
               + 0.25 * np.sin(2 * math.pi * 123 * t)) * mod
        rumor_e = _passa_baixa(_ruido(n, 2), 180) * 4
        rumor_d = _passa_baixa(_ruido(n, 3), 180) * 4
        borda = np.minimum(1, np.minimum(t / 0.6, (d - t) / 0.9)).clip(0, 1)
        return (tom + rumor_e) * borda, (tom + rumor_d) * borda
    if nome in ("sugar", "devolver"):
        d = duracao or 1.2
        n = int(d * TAXA)
        t = np.arange(n) / TAXA
        p = t / d
        corte = 5000 * (1 - p) ** 2 + 120
        ar_e = _passa_baixa(_ruido(n, 4), corte) * 3
        ar_d = _passa_baixa(_ruido(n, 5), corte) * 3
        f = 420 * (1 - p) ** 1.5 + 45
        tom = 0.6 * np.sin(2 * math.pi * np.cumsum(f) / TAXA)
        env = np.minimum(1, p / 0.75) ** 2 * np.clip((1 - p) / 0.12, 0, 1)
        e, dd = (ar_e + tom) * env, (ar_d + tom) * env
        if nome == "devolver":
            e, dd = e[::-1].copy(), dd[::-1].copy()
        return e, dd
    if nome == "explosao":
        d = duracao or 2.6
        n = int(d * TAXA)
        t = np.arange(n) / TAXA
        corte = 7000 * np.exp(-t * 2.5) + 150
        ar_e = _passa_baixa(_ruido(n, 6), corte) * 2.5 * _envelope(n, 0.003, 1.9)
        ar_d = _passa_baixa(_ruido(n, 7), corte) * 2.5 * _envelope(n, 0.003, 1.9)
        grave, _ = _sintetizar("grave", d)
        return ar_e + grave[:n], ar_d + grave[:n]
    if nome == "whoosh":
        d = duracao or 0.7
        n = int(d * TAXA)
        p = np.arange(n) / n
        corte = 300 + 4500 * np.sin(math.pi * p) ** 2
        env = np.sin(math.pi * p) ** 2
        return _passa_baixa(_ruido(n, 8), corte) * 3 * env, _passa_baixa(_ruido(n, 9), corte) * 3 * env
    if nome == "pop":
        d = duracao or 0.12
        n = int(d * TAXA)
        t = np.arange(n) / TAXA
        f = 300 + 900 * np.exp(-t * 60)
        s = np.sin(2 * math.pi * np.cumsum(f) / TAXA) * _envelope(n, 0.001, 40)
        return s, s
    raise ErroProjeto(f"som {nome!r} não existe. Use {', '.join(sorted(SONS))}")


def arquivo_som(nome: str, opcoes: dict, onde: str) -> str:
    """Gera (ou reaproveita) o WAV do som pedido e devolve o caminho."""
    import numpy as np
    if nome not in SONS:
        raise ErroProjeto(f"{onde}.som: {nome!r} não existe. Use {', '.join(sorted(SONS))}")
    duracao = tempo(opcoes.get("duracao"), f"{onde}.duracao")
    intensidade = numero(opcoes.get("intensidade", 1), f"{onde}.intensidade", 0, 4)
    pasta = os.path.join(PASTA_BASE, "sons")
    os.makedirs(pasta, exist_ok=True)
    chave = hashlib.sha1(json.dumps([nome, duracao, intensidade, 3]).encode()).hexdigest()[:16]
    caminho = os.path.join(pasta, f"{nome}_{chave}.wav")
    if os.path.isfile(caminho):
        return caminho
    e, d = _sintetizar(nome, duracao)
    estereo = np.stack([e, d], 1)
    pico = float(np.max(np.abs(estereo))) or 1.0
    estereo = estereo / pico * 0.7 * min(1.0, intensidade)
    with wave.open(caminho, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(TAXA)
        w.writeframes((estereo * 32767).astype("<i2").tobytes())
    return caminho
