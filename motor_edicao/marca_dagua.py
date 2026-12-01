"""Marca d'água de app (ex.: "clideo.com", "CapCut", "InShot") no vídeo do próprio usuário.

Detecção: o que tem contorno no MESMO lugar em quase todos os quadros, enquanto o resto da imagem
muda, é coisa desenhada por cima (funciona com marca semitransparente, que muda de cor com o fundo).

Remoção (por clipe, "marca_dagua": "auto" ou [x, y, largura, altura] em frações):
  recortar  a marca está numa faixa da borda: corta essa faixa antes de enquadrar (resultado limpo,
            a imagem fica ~5% mais fechada)
  apagar    no meio da imagem: preenche o retângulo com o entorno (delogo)
"""

from __future__ import annotations

import json
import os
import subprocess

from .transcricao import PASTA_BASE, _assinatura
from .util import ErroProjeto, fn

FAIXA_BORDA = 0.11     # marca dentro desta fração da borda pode ser recortada


def detectar(arquivo: str, largura: int, altura: int, amostras: int = 36) -> list[tuple[float, float, float, float]]:
    """Caixas [(x, y, w, h)] em frações da imagem (já girada como aparece na tela)."""
    pasta = os.path.join(PASTA_BASE, "marcas")
    os.makedirs(pasta, exist_ok=True)
    cache = os.path.join(pasta, _assinatura(arquivo, "marca") + ".json")
    if os.path.isfile(cache):
        with open(cache) as f:
            return [tuple(c) for c in json.load(f)]
    import cv2
    import numpy as np
    from .midia import sondar
    info = sondar(arquivo)
    w, h = max(2, largura // 2 // 2 * 2), max(2, altura // 2 // 2 * 2)
    taxa = amostras / max(0.5, info.duracao)
    proc = subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-i", arquivo, "-an", "-vf",
                           f"fps={fn(taxa)},scale={w}:{h},format=gray", "-f", "rawvideo", "-"], capture_output=True)
    dados = np.frombuffer(proc.stdout, np.uint8)
    n = len(dados) // (w * h)
    caixas: list[tuple[float, float, float, float]] = []
    if n >= 8:
        quadros = dados[: n * w * h].reshape(n, h, w)
        persistencia = np.zeros((h, w), np.float32)
        for q in quadros:
            q = q.astype(np.float32)
            gx = cv2.Sobel(q, cv2.CV_32F, 1, 0, ksize=3)
            gy = cv2.Sobel(q, cv2.CV_32F, 0, 1, ksize=3)
            persistencia += (cv2.magnitude(gx, gy) > 45)
        persistencia /= n
        # se quase tudo é "fixo", a câmera está parada: não dá para separar marca de cenário
        if (persistencia > 0.8).mean() < 0.15:
            candidato = (persistencia > 0.8).astype(np.uint8)
            faixa = np.zeros_like(candidato)
            fy, fx = int(h * 0.16), int(w * 0.22)
            faixa[:fy, :] = 1
            faixa[h - fy:, :] = 1
            faixa[:, :fx] = 1
            faixa[:, w - fx:] = 1
            candidato *= faixa
            k = max(5, w // 60) | 1
            junto = cv2.morphologyEx(candidato, cv2.MORPH_CLOSE, np.ones((k // 2 | 1, k), np.uint8), iterations=2)
            qtd, _, stats, _ = cv2.connectedComponentsWithStats(junto, 8)
            for r in range(1, qtd):
                x, y, cw, ch, area = (int(v) for v in stats[r])
                if area < w * h * 0.0004 or cw * ch > w * h * 0.05 or ch > h * 0.1:
                    continue
                if x <= 0 or y <= 0 or x + cw >= w or y + ch >= h:      # encostado na borda = cenário
                    continue
                m = max(4, ch // 3)
                x0, y0 = max(0, x - m), max(0, y - m)
                x1, y1 = min(w, x + cw + m), min(h, y + ch + m)
                caixas.append((round(x0 / w, 4), round(y0 / h, 4), round((x1 - x0) / w, 4), round((y1 - y0) / h, 4)))
    with open(cache, "w") as f:
        json.dump(caixas, f)
    return caixas


def modo_para(caixa) -> str:
    x, y, w, h = caixa
    if y + h >= 1 - FAIXA_BORDA or y <= FAIXA_BORDA:
        return "recortar"
    return "apagar"


def filtros(caixas, largura: int, altura: int, modo: str = "auto") -> list[str]:
    """Filtros do ffmpeg (antes de enquadrar) que tiram as marcas. Recorte só em cima/embaixo."""
    corte_topo, corte_base = 0.0, 1.0
    apagar = []
    for c in caixas:
        x, y, w, h = c
        m = modo if modo != "auto" else modo_para(c)
        if m == "recortar" and y + h >= 1 - FAIXA_BORDA:
            corte_base = min(corte_base, y - 0.004)
        elif m == "recortar" and y <= FAIXA_BORDA:
            corte_topo = max(corte_topo, y + h + 0.004)
        else:
            apagar.append(c)
    saida = []
    for x, y, w, h in apagar:
        px, py = max(1, round(x * largura)), max(1, round(y * altura))
        pw = min(round(w * largura), largura - px - 2)
        ph = min(round(h * altura), altura - py - 2)
        if pw > 4 and ph > 4:
            saida.append(f"delogo=x={px}:y={py}:w={pw}:h={ph}")
    if corte_topo > 0 or corte_base < 1:
        if corte_base - corte_topo < 0.6:
            raise ErroProjeto("marca_dagua: recortar tiraria quase a imagem toda; use \"modo\": \"apagar\"")
        saida.append(f"crop=w=iw:h='2*trunc(ih*{fn(corte_base - corte_topo)}/2)':x=0:y='ih*{fn(corte_topo)}'")
    return saida
