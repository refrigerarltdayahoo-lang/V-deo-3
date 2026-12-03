#!/usr/bin/env python3
"""Recorta a pessoa de uma foto (fundo transparente) com o mesmo modelo MODNet do motor de edição.
Uso (da raiz do repositório): python3 cruzeiro_documentario/tools/recortar_foto.py entrada.png saida.png"""
import os
import sys

import cv2
import numpy as np

sys.path.insert(0, os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")))
from motor_edicao.recorte import _modelo  # noqa: E402


def recortar(entrada: str, saida: str, larg: int = 768) -> None:
    rgb = cv2.cvtColor(cv2.imread(entrada, cv2.IMREAD_COLOR), cv2.COLOR_BGR2RGB)
    H, W = rgb.shape[:2]
    alt = max(32, int(round(larg * H / W / 32)) * 32)
    x = cv2.resize(rgb, (larg, alt), interpolation=cv2.INTER_AREA).astype(np.float32) / 127.5 - 1
    m = _modelo().run(None, {"input": x.transpose(2, 0, 1)[None]})[0][0, 0]
    m = cv2.resize(m, (W, H), interpolation=cv2.INTER_CUBIC)
    alfa = np.clip((m - 0.06) / 0.86, 0, 1)
    alfa = cv2.GaussianBlur(alfa, (0, 0), 1.0)
    bgra = np.dstack([cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR), (alfa * 255).astype(np.uint8)])
    cv2.imwrite(saida, bgra)
    print("recorte gravado", saida, f"{W}x{H}")


if __name__ == "__main__":
    recortar(sys.argv[1], sys.argv[2])
