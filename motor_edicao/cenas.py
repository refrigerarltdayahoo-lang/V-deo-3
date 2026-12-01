"""Trocas de cena (cortes que já existem no arquivo original), com cache.

Usado para não deixar "pedacinho" de outro plano na borda de um clipe: se o corte pedido
cai poucos quadros antes/depois de uma troca de cena do original, o motor leva o corte
para a troca (senão o espectador vê 2-5 quadros piscando de outra cena).
"""

from __future__ import annotations

import json
import os
import re
import subprocess

from .transcricao import PASTA_BASE, _assinatura


def trocas_de_cena(arquivo: str, limiar: float = 6.0) -> list[tuple[float, float]]:
    """[(tempo, força)] das trocas de cena do arquivo inteiro."""
    pasta = os.path.join(PASTA_BASE, "cenas")
    os.makedirs(pasta, exist_ok=True)
    cache = os.path.join(pasta, _assinatura(arquivo, "cenas") + ".json")
    if os.path.isfile(cache):
        with open(cache) as f:
            todas = [tuple(x) for x in json.load(f)]
    else:
        proc = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-nostdin", "-i", arquivo, "-an", "-vf",
                               "scale=240:-2,scdet=threshold=4,metadata=print:file=-", "-f", "null", "-"],
                              capture_output=True, text=True)
        texto = proc.stdout.replace("\n", " ")
        todas = [(round(float(t), 3), round(float(s), 2)) for t, s in
                 re.findall(r"pts_time:([\d.]+).*?lavfi\.scd\.score=([\d.]+)", texto)]
        with open(cache, "w") as f:
            json.dump(todas, f)
    return [(t, s) for t, s in todas if s >= limiar]


def ajustar_a_cena(arquivo: str, inicio: float, fim: float, janela: float = 0.3,
                   fala=None) -> tuple[float, float, list[str]]:
    """Leva início/fim para a troca de cena próxima, se houver (e se não cortar fala)."""
    ajustes = []
    trocas = trocas_de_cena(arquivo)
    depois = [t for t, _ in trocas if inicio < t <= inicio + janela and t < fim - 0.5]
    if depois:
        t = depois[-1]
        if fala is None or fala.ajustar_corte(t, "inicio")[1] is None:
            ajustes.append(f"início {inicio:.2f}s → {t:.2f}s (troca de cena: tira {t - inicio:.2f}s do plano anterior)")
            inicio = t
    antes = [t for t, _ in trocas if fim - janela <= t < fim and t > inicio + 0.5]
    if antes:
        t = antes[0]
        if fala is None or fala.ajustar_corte(t, "fim")[1] is None:
            ajustes.append(f"fim {fim:.2f}s → {t:.2f}s (troca de cena: tira {fim - t:.2f}s do plano seguinte)")
            fim = t
    return inicio, fim, ajustes
