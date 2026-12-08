"""Trilha emocional ORIGINAL composta para a história (síntese, sem arquivo e sem serviço pago).

A referência usa uma trilha que acompanha o arco: começo misterioso, tensão quando o problema
cresce, leveza/humor nas tentativas, emoção na virada e um acorde de resolução no fim, ~94 BPM,
15–18 dB abaixo da voz. Aqui a trilha é composta compasso a compasso no mesmo tom (Lá menor /
Dó maior, para as trocas de humor soarem naturais), seguindo os humores dos trechos da história,
com "impactos" (subida + batida) nos momentos de virada. Não copia nenhuma composição: progressões
genéricas, instrumentos sintetizados e semente própria.

Música autorizada pelo usuário: na história, "musica": {"arquivo": "minha.mp3", "autorizada": true}
(é usada no lugar desta, com o mesmo abaixamento automático sob a voz).
"""
from __future__ import annotations

import hashlib
import json
import math
import os
import wave

import numpy as np

from motor_edicao.musica import TAXA, _bumbo, _caixa, _chimbal, _baixo, _pad, _rhodes, _reverb, _env, _hz, _ruido

CACHE = os.path.join(os.path.expanduser("~"), ".cache", "roblox_cinematic_stories", "trilhas")
TRIADES = {"maj": [0, 4, 7], "min": [0, 3, 7], "maj7": [0, 4, 7, 11], "m7": [0, 3, 7, 10], "6": [0, 4, 7, 9], "7": [0, 4, 7, 10], "sus": [0, 5, 7]}
PROGRESSOES = {   # (raiz midi, qualidade) — todas em Dó maior / Lá menor
    "leve": [(60, "maj7"), (55, "6"), (57, "m7"), (53, "maj7")],
    "alegre": [(60, "maj"), (57, "min"), (53, "maj"), (55, "7")],
    "comico": [(60, "maj"), (53, "maj"), (55, "7"), (60, "maj")],
    "emocao": [(53, "maj7"), (55, "6"), (52, "m7"), (57, "m7")],
    "triste": [(57, "m7"), (53, "maj7"), (60, "maj"), (55, "sus")],
    "misterio": [(57, "min"), (53, "maj7"), (50, "m7"), (52, "7")],
    "tensao": [(57, "min"), (57, "min"), (53, "maj"), (52, "7")],
}
HUMORES = list(PROGRESSOES)


def _sino(f, dur, forca):
    """Caixinha de música / celesta: senoide com parciais inarmônicas que somem rápido."""
    n = int(dur * TAXA)
    t = np.arange(n) / TAXA
    s = np.sin(2 * math.pi * f * t) + 0.35 * np.sin(2 * math.pi * f * 2.76 * t) * np.exp(-t * 9) + 0.12 * np.sin(2 * math.pi * f * 5.4 * t) * np.exp(-t * 16)
    return s * _env(n, 0.002, 0.55) * forca


def _pluck(f, dur, forca, semente=1):
    """Corda pinçada (Karplus-Strong curtinho): pizzicato para o humor cômico."""
    n = int(dur * TAXA)
    p = max(2, int(TAXA / f))
    buf = np.random.default_rng(semente).uniform(-1, 1, p)
    out = np.empty(n)
    for i in range(0, n, p):
        k = min(p, n - i)
        out[i:i + k] = buf[:k]
        buf = 0.5 * (buf + np.roll(buf, -1)) * 0.996
    return out * _env(n, 0.001, 0.22) * forca


def _palma(semente=7):
    n = int(0.16 * TAXA)
    r = _ruido(n, semente)
    r = r - np.convolve(r, np.ones(5) / 5, mode="same")
    env = np.zeros(n)
    for k, a in enumerate((0, 0.008, 0.017)):
        i = int(a * TAXA)
        env[i:] += _env(n - i, 0.0005, 0.012 if k < 2 else 0.05) * (0.7 if k < 2 else 1)
    return r * env * 0.35


def _cordas(freqs, dur):
    """Naipe de cordas sintético: dente de serra suave, ataque lento (para emoção e tensão)."""
    n = int(dur * TAXA)
    t = np.arange(n) / TAXA
    s = np.zeros(n)
    for f in freqs:
        for det in (-0.25, 0.0, 0.25):
            ph = 2 * math.pi * (f + det) * t
            s += sum(np.sin(h * ph) / h for h in range(1, 6))
    vib = 1 + 0.004 * np.sin(2 * math.pi * 5.2 * t)
    borda = np.minimum(1, np.minimum(t / 0.45, (dur - t) / 0.4)).clip(0, 1)
    return s * borda * vib / (len(freqs) * 9)


def _subida(dur):
    """Ruído que sobe (prepara um impacto)."""
    n = int(dur * TAXA)
    p = np.arange(n) / n
    r = _ruido(n, 31)
    r = r - np.convolve(r, np.ones(3) / 3, mode="same")
    return r * p ** 2.5 * 0.25


def _impacto():
    n = int(2.2 * TAXA)
    t = np.arange(n) / TAXA
    f = 38 + 60 * np.exp(-t * 9)
    boom = np.sin(2 * math.pi * np.cumsum(f) / TAXA) * _env(n, 0.002, 0.7)
    ar = _ruido(n, 44) * _env(n, 0.001, 0.35) * 0.18
    return boom * 0.9 + ar


def _passa_baixa(x, corte):
    try:
        from scipy.signal import butter, sosfilt
        sos = butter(2, corte / (TAXA / 2), output="sos")
        return sosfilt(sos, x, axis=0)
    except Exception:
        from motor_edicao.musica import _passa_baixa as pb
        return pb(x, corte)


def compor(segmentos: list[tuple[float, float, str]], duracao: float, bpm: float = 94, semente: int = 1,
           impactos: list[float] | None = None, corte_seco: bool = False) -> np.ndarray:
    """corte_seco: a música para de uma vez em `duracao` (corte para a tela preta do "CONTINUA..."), sem acorde
    de resolução — resolver a harmonia tiraria o suspense do final."""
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

    def humor_em(t):
        for a, b, hmr in segmentos:
            if a <= t < b:
                return hmr
        return segmentos[-1][2] if t >= segmentos[-1][1] else segmentos[0][2]

    bumbo, caixa, palma = _bumbo(), _caixa(), _palma()
    chimbais = [_chimbal(False, s) for s in range(4)]
    fim_musica = duracao + (0.6 if corte_seco else -0.75)
    n_comp = int(math.ceil(fim_musica / compasso))
    contagem = {h: 0 for h in HUMORES}
    for k in range(n_comp):
        t0 = k * compasso
        hmr = humor_em(t0 + compasso * 0.35)
        if hmr not in PROGRESSOES:
            hmr = "leve"
        i_h = contagem[hmr]
        contagem[hmr] += 1
        raiz, q = PROGRESSOES[hmr][i_h % 4]
        notas = [raiz + i for i in TRIADES[q]]
        energia = 0.55 + 0.45 * min(1.0, t0 / max(1.0, fim_musica * 0.72))     # cresce até o clímax
        dur_c = min(compasso + 0.35, fim_musica - t0 + 0.25)
        if dur_c <= 0.1:
            break
        vivo = lambda tb: tb < fim_musica - 0.25  # noqa: E731
        if hmr in ("misterio", "triste"):
            por(_pad([_hz(m - 12) for m in notas[:3]], dur_c), t0, 0.55)
            por(_baixo(_hz(raiz - 24), compasso * 0.95), t0, 0.22)
            seq = [notas[0], notas[2], notas[1] + 12, notas[2]] if hmr == "misterio" else [notas[0], notas[1], notas[2], notas[1]]
            passo = batida / 2 if hmr == "misterio" else batida
            for s in range(int(compasso / passo)):
                tb = t0 + s * passo
                if vivo(tb):
                    f = _hz(seq[s % len(seq)] + (24 if hmr == "misterio" else 12))
                    por(_sino(f, 1.2, 0.09) if hmr == "misterio" else _rhodes(f, 1.4, 0.13), tb + rng.uniform(0, 0.004), pan=0.3 * math.sin(s))
            if hmr == "triste":
                por(_cordas([_hz(m) for m in notas[:3]], dur_c), t0, 0.35)
        elif hmr == "tensao":
            por(_pad([_hz(m - 12) for m in notas[:3]], dur_c), t0, 0.45)
            por(_cordas([_hz(notas[0]), _hz(notas[0] + 7)], dur_c), t0, 0.3)
            for s in range(8):
                tb = t0 + s * batida / 2
                if vivo(tb):
                    por(_baixo(_hz(raiz - 24), batida * 0.42), tb, 0.26 * (1.0 if s % 2 == 0 else 0.7))
            for s in range(16):
                tb = t0 + s * batida / 4
                if vivo(tb):
                    por(chimbais[s % 4], tb, 0.45 * energia * (1 if s % 4 == 0 else 0.55), pan=0.25)
            for b in (0, 2):
                if vivo(t0 + b * batida):
                    por(bumbo, t0 + b * batida, 0.38 * energia)
            if vivo(t0 + 3.5 * batida):
                por(_sino(_hz(notas[2] + 24), 0.8, 0.05), t0 + 3.5 * batida)
        elif hmr == "comico":
            for b in range(4):
                tb = t0 + b * batida
                if not vivo(tb):
                    continue
                if b in (0, 2):
                    por(_pluck(_hz(raiz - 12 if b == 0 else raiz - 5), 0.4, 0.5, k + b), tb, 0.6)
                    por(bumbo, tb, 0.3 * energia)
                else:
                    for j, m in enumerate(notas):
                        por(_pluck(_hz(m), 0.25, 0.28, k * 7 + j), tb + j * 0.006, pan=(j - 1) * 0.25)
                    por(palma if b == 3 else caixa, tb, 0.35 * energia)
            mel = [notas[2] + 12, notas[1] + 12, notas[0] + 12, notas[1] + 12, notas[2] + 12, notas[2] + 14]
            for s, ts in enumerate([0.5, 1.0, 1.5, 2.5, 3.0, 3.5]):
                if vivo(t0 + ts * batida) and (k % 2 == 1):
                    por(_sino(_hz(mel[s] + 12), 0.5, 0.06), t0 + ts * batida, pan=0.35)
        else:   # leve, emocao, alegre
            cheio = hmr == "alegre"
            por(_pad([_hz(m - 12) for m in notas[:3]], dur_c), t0, 0.5)
            if hmr == "emocao":
                por(_cordas([_hz(m) for m in notas[:3]], dur_c), t0, 0.32 + 0.15 * energia)
                for s in range(8):
                    tb = t0 + s * batida / 2
                    if vivo(tb):
                        m = [notas[0], notas[1], notas[2], notas[1] + 12, notas[2] + 12, notas[1] + 12, notas[2], notas[1]][s]
                        por(_rhodes(_hz(m + 12), 1.5, 0.12), tb + rng.uniform(0, 0.005), pan=0.25 * math.sin(s))
            else:
                for b, forca in ((0.0, 0.9), (1.5, 0.55), (3.0, 0.6)):
                    tb = t0 + b * batida
                    if vivo(tb):
                        for j, m in enumerate(notas):
                            por(_rhodes(_hz(m + 12), 1.6, forca * 0.19), tb + j * 0.008, pan=(j - 1.5) * 0.18)
            for b, f in ((0, _hz(raiz - 24)), (2, _hz(raiz - 24)), (3.5, _hz(raiz - 12))):
                if vivo(t0 + b * batida):
                    por(_baixo(f, batida * (1.6 if b < 3 else 0.45)), t0 + b * batida, 0.28)
            if k > 0:
                for b in range(4):
                    tb = t0 + b * batida
                    if not vivo(tb):
                        continue
                    if b in (0, 2) or cheio:
                        por(bumbo, tb, (0.48 if cheio else 0.4) * energia)
                    if b in (1, 3) and (hmr != "emocao" or energia > 0.8):
                        por(caixa, tb, 0.36 * energia)
                        if cheio:
                            por(palma, tb + 0.01, 0.3)
                    for meio in (0, 1):
                        th = tb + meio * batida * 0.56
                        if vivo(th) and hmr != "emocao":
                            por(chimbais[(b * 2 + meio) % 4], th, (1.0 if meio == 0 else 0.7) * energia, pan=0.25)
    # impactos: subida antes + batida grave no momento
    for ti in impactos or []:
        if 0.8 < ti < fim_musica:
            por(_subida(0.9), ti - 0.9, 0.8)
            por(_impacto(), ti, 0.55)
    if corte_seco:
        mix = _passa_baixa(mix, 9000)
        mix = mix + 0.2 * _reverb(mix, 1.6)
        mix = mix[: int(duracao * TAXA)]
        k = int(0.03 * TAXA)
        mix[-k:] *= np.linspace(1, 0, k)[:, None]
        pico = float(np.max(np.abs(mix))) or 1.0
        return mix / pico * 0.89
    # acorde final (resolve no Dó maior ou no Lá menor, conforme o último humor)
    ultimo = humor_em(fim_musica - 0.5)
    final = [60, 64, 67, 72] if ultimo in ("leve", "alegre", "comico", "emocao") else [57, 60, 64, 69]
    t_fim = fim_musica - 0.02
    for j, m in enumerate(final):
        por(_rhodes(_hz(m), 2.6, 0.2), t_fim + j * 0.007)
    por(_cordas([_hz(m) for m in final[:3]], 2.2), t_fim, 0.4)
    por(_baixo(_hz(final[0] - 24), 1.9), t_fim, 0.45)
    por(bumbo, t_fim, 0.9)
    mix = _passa_baixa(mix, 9000)
    mix = mix + 0.2 * _reverb(mix, 1.6)
    mix = mix[: int((duracao + 2.4) * TAXA)]
    # fade no finalzinho para o último quadro não cortar a cauda bruscamente
    k = int(0.4 * TAXA)
    fim = int((duracao + 0.0) * TAXA)
    if fim < len(mix):
        mix = mix[:fim]
    mix[-k:] *= np.linspace(1, 0, k)[:, None] ** 2
    pico = float(np.max(np.abs(mix))) or 1.0
    return mix / pico * 0.89


def salvar(mix: np.ndarray, caminho: str) -> str:
    with wave.open(caminho, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(TAXA)
        w.writeframes((np.clip(mix, -1, 1) * 32767).astype("<i2").tobytes())
    return caminho


def arquivo(segmentos, duracao, bpm=94, semente=1, impactos=None, corte_seco=False) -> str:
    os.makedirs(CACHE, exist_ok=True)
    chave = hashlib.sha1(json.dumps([segmentos, round(duracao, 2), bpm, semente, impactos, 3] + ([True] if corte_seco else [])).encode()).hexdigest()[:16]
    caminho = os.path.join(CACHE, f"trilha_{chave}.wav")
    if not os.path.isfile(caminho):
        salvar(compor(segmentos, duracao, bpm, semente, impactos, corte_seco), caminho)
    return caminho
