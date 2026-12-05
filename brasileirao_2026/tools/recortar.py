#!/usr/bin/env python3
"""Recorte com fundo transparente para miniaturas e cenas:
  pessoa: MODNet (recorte de retrato, Apache-2.0) — o mesmo modelo do motor de edição
  objeto: U²-Netp (objeto saliente, Apache-2.0), refinado com GrabCut em resolução cheia (troféus, bolas)
  gramado: jogador de camisa verde contra o gramado (cor do gramado + saliência do U²-Netp)
Uso: python3 tools/recortar.py pessoa|objeto|gramado entrada.jpg saida.png [x0,y0,x1,y1]
O retângulo opcional (pixels da entrada) limita o recorte a uma região (ex.: o troféu sem o pedestal).
Modelos: ~/.cache/motor_edicao/modelos/{modnet,u2netp}/ (MODNet: python3 -m motor_edicao instalar;
U²-Netp: arquivo models/u2netp.onnx do pacote npm @planby-tech/rmbg-webgpu, licença Apache-2.0)."""
import os
import sys

import cv2
import numpy as np

sys.path.insert(0, os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")))
U2 = os.path.expanduser("~/.cache/motor_edicao/modelos/u2netp/u2netp.onnx")


def alfa_pessoa(rgb: np.ndarray, larg: int = 768) -> np.ndarray:
    from motor_edicao.recorte import _modelo
    H, W = rgb.shape[:2]
    alt = max(32, int(round(larg * H / W / 32)) * 32)
    x = cv2.resize(rgb, (larg, alt), interpolation=cv2.INTER_AREA).astype(np.float32) / 127.5 - 1
    m = _modelo().run(None, {"input": x.transpose(2, 0, 1)[None]})[0][0, 0]
    m = cv2.resize(m, (W, H), interpolation=cv2.INTER_CUBIC)
    return np.clip((m - 0.06) / 0.86, 0, 1)


def saliencia(rgb: np.ndarray) -> np.ndarray:
    import onnxruntime as ort
    s = ort.InferenceSession(U2, providers=["CPUExecutionProvider"])
    H, W = rgb.shape[:2]
    x = cv2.resize(rgb, (320, 320), interpolation=cv2.INTER_AREA).astype(np.float32)
    x = x / max(1.0, x.max())
    x = (x - np.array([0.485, 0.456, 0.406], np.float32)) / np.array([0.229, 0.224, 0.225], np.float32)
    d = s.run(None, {s.get_inputs()[0].name: x.transpose(2, 0, 1)[None]})[0][0, 0]
    d = (d - d.min()) / max(1e-6, d.max() - d.min())
    return cv2.resize(d, (W, H), interpolation=cv2.INTER_CUBIC)


def refinar(rgb: np.ndarray, prior: np.ndarray, suave: float = 0.0) -> np.ndarray:
    """Máscara final a partir de um mapa prévio (MODNet ou U²-Netp): GrabCut em resolução reduzida semeado pelo
    mapa, só a maior peça, buracos internos preenchidos (sementes de fundo só no topo e nas laterais, porque o corpo
    costuma estar cortado na base da foto), contorno suavizado e borda macia vinda do próprio mapa."""
    H, W = rgb.shape[:2]
    k = min(1.0, 1100 / max(H, W))
    peq = cv2.resize(rgb, (int(W * k), int(H * k)), interpolation=cv2.INTER_AREA)
    sp = cv2.resize(prior, (peq.shape[1], peq.shape[0]))
    m = np.full(sp.shape, cv2.GC_PR_BGD, np.uint8)
    m[sp > 0.3] = cv2.GC_PR_FGD
    m[cv2.erode((sp > 0.8).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0] = cv2.GC_FGD
    m[cv2.dilate((sp > 0.03).astype(np.uint8), np.ones((25, 25), np.uint8)) == 0] = cv2.GC_BGD
    bg, fg = np.zeros((1, 65), np.float64), np.zeros((1, 65), np.float64)
    cv2.grabCut(cv2.cvtColor(peq, cv2.COLOR_RGB2BGR), m, None, bg, fg, 6, cv2.GC_INIT_WITH_MASK)
    duro = ((m == cv2.GC_FGD) | (m == cv2.GC_PR_FGD)).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(duro)
    if n > 1:
        duro = (lab == 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))).astype(np.uint8)
    # buracos: tudo que não é peça e não se liga ao topo/laterais vira peça
    fundo = (1 - duro).astype(np.uint8)
    n, lab = cv2.connectedComponents(fundo)
    borda = set(lab[0, :]) | set(lab[:, 0]) | set(lab[:, -1])
    buracos = (fundo > 0) & ~np.isin(lab, list(borda))
    duro = np.maximum(duro, buracos.astype(np.uint8)).astype(np.float32)
    if suave:
        duro = (cv2.GaussianBlur(duro, (0, 0), suave) > 0.45).astype(np.float32)
    duro = cv2.resize(duro, (W, H), interpolation=cv2.INTER_LINEAR)
    d8 = (duro > 0.5).astype(np.uint8)
    faixa = cv2.dilate(d8, np.ones((7, 7), np.uint8)) - cv2.erode(d8, np.ones((7, 7), np.uint8))
    a = np.where(faixa > 0, 0.5 * duro + 0.5 * np.clip(prior, 0, 1), duro)
    return cv2.GaussianBlur(a.astype(np.float32), (0, 0), 1.0)


def alfa_objeto(rgb: np.ndarray) -> np.ndarray:
    return refinar(rgb, saliencia(rgb), suave=3.0)


def alfa_gramado(bgr: np.ndarray, rgb: np.ndarray) -> np.ndarray:
    """Jogador com fundo de gramado (camisa verde, onde o MODNet e o GrabCut confundem camisa e grama): o gramado sai
    pela cor (verde-amarelado claro) e a saliência do U²-Netp limita a região ao jogador (tira os pontos soltos)."""
    hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV)
    grama = (hsv[..., 0] > 28) & (hsv[..., 0] < 66) & (hsv[..., 1] > 60) & (hsv[..., 2] > 50)
    perto = cv2.dilate((saliencia(rgb) > 0.3).astype(np.uint8), np.ones((31, 31), np.uint8)) > 0
    d = (~grama & perto).astype(np.uint8)
    d = cv2.morphologyEx(d, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    d = cv2.morphologyEx(d, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(d)
    if n > 1:
        d = (lab == 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))).astype(np.uint8)
    fundo = 1 - d
    n, lab = cv2.connectedComponents(fundo)
    borda = set(lab[0, :]) | set(lab[:, 0]) | set(lab[:, -1])
    d = np.maximum(d, ((fundo > 0) & ~np.isin(lab, list(borda))).astype(np.uint8))
    return cv2.GaussianBlur(d.astype(np.float32), (0, 0), 1.1)


def recortar(modo: str, entrada: str, saida: str, ret=None) -> None:
    bgr = cv2.imread(entrada, cv2.IMREAD_COLOR)
    if ret:
        x0, y0, x1, y1 = ret
        bgr = bgr[y0:y1, x0:x1]
    rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
    if modo == "gramado":
        a = alfa_gramado(bgr, rgb)
    elif modo == "pessoa":  # MODNet + saliência (o modelo de retrato falha em camisas lisas e em corpo inteiro)
        a = refinar(rgb, np.maximum(alfa_pessoa(rgb), 0.8 * saliencia(rgb) * (alfa_pessoa(rgb) > 0.02)), suave=1.5)
    else:
        a = alfa_objeto(rgb)
    cv2.imwrite(saida, np.dstack([bgr, (np.clip(a, 0, 1) * 255).astype(np.uint8)]))
    print("recorte", modo, saida, f"{rgb.shape[1]}x{rgb.shape[0]}")


if __name__ == "__main__":
    r = [int(v) for v in sys.argv[4].split(",")] if len(sys.argv) > 4 else None
    recortar(sys.argv[1], sys.argv[2], sys.argv[3], r)
