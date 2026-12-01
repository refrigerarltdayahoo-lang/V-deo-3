"""Detecta interface "queimada" no vídeo (selo, contador, logo fixo) para o zoom não mexer nela.

Ideia: num plano com movimento, o que fica parado, com contorno forte e encostado na borda
é interface desenhada por cima (ex.: "PARTE 1", "🚪 1/100"). O motor aplica o zoom no
cenário e devolve esses elementos no lugar e no tamanho originais, então eles não pulam
de tamanho entre um plano com zoom e outro sem.
"""

from __future__ import annotations

import hashlib
import json
import os
import subprocess

from .transcricao import PASTA_BASE
from .util import fn


def detectar(arquivo: str, inicio: float, fim: float, filtros: list[str], W: int, H: int,
             amostras: int = 14) -> tuple[str | None, list[tuple[int, int, int, int]]]:
    """Devolve (png da máscara W x H, caixas em pixels) ou (None, []) se não achar interface."""
    try:
        import cv2
        import numpy as np
    except ImportError:
        return None, []
    chave = hashlib.sha1(json.dumps([os.path.abspath(arquivo), os.path.getmtime(arquivo), inicio, fim,
                                     filtros, W, H, 3]).encode()).hexdigest()[:20]
    pasta = os.path.join(PASTA_BASE, "interface")
    os.makedirs(pasta, exist_ok=True)
    png, info = os.path.join(pasta, chave + ".png"), os.path.join(pasta, chave + ".json")
    if os.path.isfile(info):
        with open(info) as f:
            caixas = [tuple(c) for c in json.load(f)]
        return (png if caixas else None), caixas

    w, h = max(2, W // 4 // 2 * 2), max(2, H // 4 // 2 * 2)
    dur = max(0.2, fim - inicio)
    cadeia = ",".join(filtros + [f"fps={fn(amostras / dur)}", f"scale={w}:{h}", "format=gray"])
    proc = subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-ss", fn(inicio), "-t", fn(dur),
                           "-i", arquivo, "-vf", cadeia, "-f", "rawvideo", "-"], capture_output=True)
    quadros = np.frombuffer(proc.stdout, np.uint8)
    n = len(quadros) // (w * h)
    caixas: list[tuple[int, int, int, int]] = []
    if proc.returncode == 0 and n >= 6:
        pilha = quadros[: n * w * h].reshape(n, h, w).astype(np.float32)
        desvio = pilha.std(0)
        media = pilha.mean(0)
        if np.median(desvio) >= 1.5:                       # precisa haver movimento no plano
            gx = cv2.Sobel(media, cv2.CV_32F, 1, 0, ksize=3)
            gy = cv2.Sobel(media, cv2.CV_32F, 0, 1, ksize=3)
            borda = cv2.magnitude(gx, gy) > 90
            parado = desvio < 3.0
            candidato = (borda & parado).astype(np.uint8)
            faixa = np.zeros_like(candidato)
            mh, mw = int(h * 0.16), int(w * 0.10)
            faixa[:mh, :] = 1
            faixa[h - mh:, :] = 1
            faixa[:, :mw] = 1
            faixa[:, w - mw:] = 1
            candidato *= faixa
            k = max(3, w // 40) | 1
            fechado = cv2.morphologyEx(candidato, cv2.MORPH_CLOSE, np.ones((k, k), np.uint8), iterations=2)
            qtd, rotulos, stats, _ = cv2.connectedComponentsWithStats(fechado, 8)
            for r in range(1, qtd):
                x, y, cw, ch, area = (int(v) for v in stats[r])
                if area < w * h * 0.0006 or cw * ch > w * h * 0.06 or ch > h * 0.12:
                    continue
                # interface desenhada tem margem; o que encosta na borda é cenário (ex.: mão)
                if x <= 1 or y <= 1 or x + cw >= w - 1 or y + ch >= h - 1:
                    continue
                # a maior parte da caixa precisa estar parada (não é um pedaço de cenário)
                if (desvio[y:y + ch, x:x + cw] < 4.0).mean() < 0.7:
                    continue
                m = 2
                caixas.append((max(0, (x - m) * 4), max(0, (y - m) * 4),
                               min(W, (x + cw + m) * 4), min(H, (y + ch + m) * 4)))
    if caixas:
        mascara = np.zeros((H, W), np.uint8)
        for x0, y0, x1, y1 in caixas:
            cv2.rectangle(mascara, (x0, y0), (x1, y1), 255, -1)
        mascara = cv2.GaussianBlur(mascara, (0, 0), 4)
        cv2.imwrite(png, mascara)
    with open(info, "w") as f:
        json.dump(caixas, f)
    return (png if caixas else None), caixas
