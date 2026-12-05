#!/usr/bin/env python3
"""Mixagem do documentário longo: narração, trilha original por capítulo e efeitos discretos.

Tudo sintetizado (tools/sintese.py): nenhuma música ou efeito de terceiros, nenhum serviço pago.
Lê build/plano_audio.json e src/timeline.js (gerados por tools/montar.py) e grava em build/audio/:
  voz.wav, musica.wav, efeitos.wav   (trilhas separadas)
  mix.wav                            (estéreo 48 kHz, -14 LUFS integrados, pico verdadeiro abaixo de -1 dBTP)
A voz recebe o mesmo tratamento do documentário do Cruzeiro (passa-alta, de-esser, compressão leve).
A trilha muda de clima a cada capítulo (tools/montar.py: CLIMA) e abaixa sozinha quando há fala.
Uso: python3 tools/mixar.py
"""
from __future__ import annotations

import functools
import json
import math
import os
import subprocess
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sintese as S  # noqa: E402
from sintese import (PROG_EPICA, PROG_TENSA, PROG_TRISTE, SR, bumbo, gol, impacto, pos, secao_pad,  # noqa: E402
                     secao_piano, secao_pulso, soma, subida, tique, whoosh)

RAIZ = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
OUT = os.path.join(RAIZ, "build", "audio")
PLANO = json.load(open(os.path.join(RAIZ, "build", "plano_audio.json"), encoding="utf-8"))
_tl = open(os.path.join(RAIZ, "src", "timeline.js"), encoding="utf-8").read()
TL = json.loads(_tl[_tl.index("{"):_tl.rstrip().rstrip(";").rindex("}") + 1])
DUR = PLANO["duracao"]
N = int(math.ceil(DUR * SR)) + SR
CADEIA_VOZ = ("highpass=f=70,deesser=i=0.6:m=0.6:f=0.45:s=o,lowpass=f=11500,"
              "acompressor=threshold=0.08:ratio=3:attack=6:release=160:knee=4,equalizer=f=3200:t=q:w=1.2:g=1.5")

# o pad é o instrumento mais caro: acordes repetidos com a mesma duração reaproveitam a síntese
_pad_original = S.pad


@functools.lru_cache(maxsize=256)
def _pad_cache(freqs, dur, brilho, ataque):
    return _pad_original(list(freqs), dur, brilho, ataque).astype(np.float32)


def _pad(freqs, dur, brilho=2200, ataque=1.2):
    return _pad_cache(tuple(round(f, 3) for f in freqs), round(dur, 2), brilho, ataque)


S.pad = _pad


def ler(arq: str, filtro: str | None = None) -> np.ndarray:
    cmd = ["ffmpeg", "-v", "error", "-i", arq]
    if filtro:
        cmd += ["-af", filtro]
    raw = subprocess.run(cmd + ["-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()


def gravar(arq: str, x: np.ndarray, canais: int = 1):
    x = np.clip(x, -1, 1).astype(np.float32)
    if canais == 2:
        x = np.repeat(x[:, None], 2, axis=1)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", str(canais), "-i", "-",
                    "-c:a", "pcm_s24le", arq], input=x.tobytes(), check=True)


def filtrar(x: np.ndarray, filtro: str) -> np.ndarray:
    raw = subprocess.run(["ffmpeg", "-v", "error", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", "-af", filtro,
                          "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], input=x.astype(np.float32).tobytes(),
                         capture_output=True, check=True).stdout
    y = np.frombuffer(raw, dtype=np.float32).copy()
    return np.concatenate([y, np.zeros(max(0, len(x) - len(y)), np.float32)])[:len(x)]


def musica_capitulo(m: np.ndarray, clima: str, t0: float, t1: float):
    """Uma seção de trilha com o clima do capítulo (ré menor como centro; o épico e a esperança em tom maior)."""
    if t1 - t0 < 2:
        return
    if clima == "tensao":
        secao_pad(m, t0, t1, PROG_TENSA, 4.8, 1500, 0.8)
        secao_pulso(m, t0 + 0.4, t1 - 1.0, 100, PROG_TENSA, lambda u: 0.3 + 0.3 * u, 0.65)
    elif clima == "abertura":
        secao_pad(m, t0, t1, PROG_EPICA, 4.8, 2000, 0.7)
        secao_pulso(m, t0 + 0.4, t1 - 1.0, 108, PROG_EPICA, 0.4, 0.6, tiques=False, toms=True)
    elif clima == "drama":
        secao_pad(m, t0, t1, PROG_TRISTE, 6.0, 1200, 0.75)
        secao_piano(m, t0 + 0.5, t1 - 1.0, PROG_TRISTE, 6.0, 0.7)
    elif clima == "virada":
        secao_pad(m, t0, t1, PROG_EPICA, 4.8, 2000, 0.65)
        secao_pulso(m, t0 + 0.4, t1 - 1.0, 116, PROG_EPICA, lambda u: 0.3 + 0.45 * u, 0.7, tiques=False, toms=True)
    elif clima == "epico":
        secao_pad(m, t0, t1, PROG_EPICA, 4.0, 2400, 0.7)
        secao_pulso(m, t0 + 0.4, t1 - 1.0, 124, PROG_EPICA, lambda u: 0.45 + 0.4 * u, 0.8, tiques=False, toms=True)
    elif clima == "esperanca":
        secao_pad(m, t0, t1, PROG_EPICA, 6.0, 1900, 0.7)
        secao_piano(m, t0 + 0.5, t1 - 1.0, PROG_EPICA, 4.0, 0.6)
        secao_pulso(m, t0 + 2.0, t1 - 2.0, 96, PROG_EPICA, 0.25, 0.4, tiques=False, bumbos=True)
    elif clima == "final":
        secao_pad(m, t0, t1, PROG_EPICA, 6.0, 1800, 0.7)
        secao_piano(m, t0 + 0.5, t1 - 2.5, PROG_EPICA, 4.0, 0.6)
    else:  # leve
        secao_pad(m, t0, t1, PROG_EPICA, 6.0, 1800, 0.6)
        secao_piano(m, t0 + 0.5, t1 - 1.0, PROG_EPICA, 4.0, 0.55)
        secao_pulso(m, t0 + 1.0, t1 - 1.5, 100, PROG_EPICA, 0.2, 0.35, tiques=False, bumbos=True)


def efeitos_dos_planos(e: np.ndarray):
    """Efeitos discretos presos aos planos: transição de capítulo, números, sequências, títulos."""
    for p in TL["planos"]:
        tp, t0, D = p["tipo"], p["t0"], p["t1"] - p["t0"]
        if tp == "cartela":
            soma(e, whoosh(0.8, 1.0, False), t0 - 0.35, 0.5)
            soma(e, impacto(0.8, 3.0), t0 + 0.05, 0.5)
        elif tp == "abertura":
            soma(e, impacto(0.5, 2.5), t0 + 0.1, 0.35)
        elif tp in ("numero", "texto"):
            soma(e, whoosh(0.6, 0.8), t0 - 0.3, 0.3)
            soma(e, impacto(0.5, 2.5), t0 + 0.15, 0.35)
        elif tp in ("jogo", "placar"):
            soma(e, whoosh(0.6, 0.9), t0 - 0.3, 0.35)
            soma(e, tique(1.4), t0 + 0.6, 0.5)
        elif tp == "sequencia":
            a, b = (int(x) for x in p["args"][0][1:].split("-r"))
            n = b - a + 1  # aproximação: o número exato vem da cena; aqui só o ritmo dos tiques
            passo = min(2.5, D * 0.4) / max(1, n)
            for i in range(n):
                soma(e, tique(1.2), t0 + 0.6 + i * passo, 0.45)
        elif tp == "trofeu":
            soma(e, impacto(0.9, 4.0), t0 + 0.1, 0.55)
            soma(e, gol(0.9), t0 + 0.4, 0.55)
        elif tp in ("tabela", "mosaico", "mapa", "evolucao", "corrida", "linha_tempo", "vagas", "rebaixados",
                    "comparacao", "desempate", "turnos", "casafora", "tecnicos", "copa", "jogador", "mercado",
                    "manchete", "dinheiro", "premio", "avaliacao", "regras", "projecao"):
            soma(e, whoosh(0.6, 0.7), t0 - 0.3, 0.28)
    soma(e, impacto(0.9, 4.0), 0.15, 0.5)  # primeiro quadro


def medir(arq):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", arq, "-af", "ebur128=peak=true", "-f", "null", "-"],
                       capture_output=True, text=True).stderr
    resumo = r[r.rindex("Summary:"):]
    return (float(resumo.split("I:")[1].split("LUFS")[0]), float(resumo.split("Peak:")[1].split("dBFS")[0]),
            float(resumo.split("LRA:")[1].split("LU")[0]))


def main():
    os.makedirs(OUT, exist_ok=True)
    # --- voz: posição de cada capítulo, ganho único para todos e o tratamento do Cruzeiro
    brutos = {s["cap"]: ler(os.path.join(RAIZ, s["arquivo"])) for s in PLANO["voz"]}
    pico = max(float(np.max(np.abs(x))) for x in brutos.values())
    voz = np.zeros(N, np.float32)
    for s in PLANO["voz"]:
        x = filtrar(brutos[s["cap"]] * (0.5 / pico), CADEIA_VOZ)
        f = int(0.012 * SR)
        x[:f] *= np.linspace(0, 1, f); x[-f:] *= np.linspace(1, 0, f)
        soma(voz, x, s["inicio"])
        print(f"voz {s['cap']}: {len(x) / SR:6.1f}s em {s['inicio']:7.1f}s", flush=True)
    del brutos
    # --- trilha por capítulo (a seção seguinte entra por cima da cauda da anterior)
    musica = np.zeros(N, np.float32)
    for v, c in zip(PLANO["voz"], PLANO["capitulos"]):
        t1 = min(DUR, c["t1"] + 1.0)
        musica_capitulo(musica, v["clima"], c["t0"], t1)
        print(f"trilha {c['id']} ({v['clima']}) {c['t0']:7.1f}–{t1:7.1f}s", flush=True)
    efeitos = np.zeros(N, np.float32)
    efeitos_dos_planos(efeitos)
    # --- a trilha abaixa quando a voz fala
    blk = int(0.05 * SR)
    nb = len(voz) // blk
    rms = np.sqrt(np.mean(voz[:nb * blk].reshape(nb, blk).astype(np.float64) ** 2, axis=1) + 1e-12)
    ativo = (rms > 0.01).astype(float)
    sm = np.zeros(nb)
    v = 0.0
    for i in range(nb):
        alvo = ativo[i]
        v += (alvo - v) * (0.5 if alvo > v else 0.12)
        sm[i] = v
    duck = np.repeat(1.0 - 0.7 * sm, blk).astype(np.float32)
    duck = np.concatenate([duck, np.ones(N - len(duck), np.float32)])
    musica *= duck
    # --- níveis: a fala sempre por cima
    vz = voz[np.abs(voz) > 0.01]
    rms_voz = float(np.sqrt(np.mean(vz.astype(np.float64) ** 2)))

    def rms_ativo(x, lim):
        y = x[np.abs(x) > lim]
        return float(np.sqrt(np.mean(y.astype(np.float64) ** 2))) if len(y) else 1.0
    musica *= rms_voz * 0.2 / rms_ativo(musica, 1e-5)
    efeitos *= rms_voz * 0.45 / rms_ativo(efeitos, 1e-4)
    efeitos = (np.tanh(efeitos * 1.5) / 1.5).astype(np.float32)
    n = int(round(DUR * SR))
    mix = (voz + musica + efeitos)[:n]
    f = int(1.2 * SR)
    mix[-f:] *= np.linspace(1, 0, f, dtype=np.float32) ** 2
    for nome, x in (("voz", voz), ("musica", musica), ("efeitos", efeitos)):
        gravar(os.path.join(OUT, f"{nome}.wav"), x[:n] * 0.9)
    bruto = os.path.join(OUT, "mix_bruto.wav")
    gravar(bruto, mix / max(1.0, float(np.max(np.abs(mix))) * 1.05))
    del voz, musica, efeitos, mix
    # --- loudness: ganho fixo até -14 LUFS + limitador de picos (sem compressão "bombeando")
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
