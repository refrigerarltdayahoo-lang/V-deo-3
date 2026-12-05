#!/usr/bin/env python3
"""Prepara as peças recortadas das miniaturas (build/miniatura/*.png) a partir das fotos livres do Commons:
recorte (tools/recortar.py), acertos de borda e logotipos de casas de apostas apagados.
O documentário trata as apostas de forma crítica: a miniatura não pode anunciar nenhuma marca de aposta,
por isso as letras dos patrocínios de aposta das camisas são apagadas (preenchidas com o tecido em volta) e a
gravação "Betano" da base do troféu também (a gravação "BRASILEIRÃO" fica). Nenhum rosto, escudo ou cor é alterado.
Uso: python3 tools/miniaturas_preparar.py [--refazer]   (--refazer recorta de novo; sem ele, só refaz os retoques)"""
import os
import sys

import cv2
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from recortar import recortar  # noqa: E402

RAIZ = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
B = os.path.join(RAIZ, "build", "miniatura")
F, M = os.path.join(RAIZ, "assets", "fotos"), os.path.join(RAIZ, "assets", "miniatura")

# peça: (modo, foto, região do recorte ou None,
#        logotipos de aposta a apagar: (x0, y0, x1, y1, letras "claras" ou "escuras", dilatação da máscara em px))
PECAS = {
    "pedro": ("pessoa", os.path.join(F, "pedro.png"), None, [(500, 672, 815, 760, "claras", 5)]),          # FLABET
    # Kaio Jorge (Cruzeiro) saiu: a foto dele no Commons tem licença não verificável (dados/fotos_recusadas.json)
    "sosa": ("gramado", os.path.join(M, "sosa_2026_b.jpg"), None, [(272, 925, 480, 1055, "claras", 13, {"vmin": 85, "smax": 75, "dy": 125}),
                                                                (268, 935, 330, 1035, "claras", 4, {"vmin": 72, "smax": 255, "dy": 125}),
                                                                (268, 925, 350, 1030, "roxas", 6, {"dx": 40})]),  # sportingbet
    "arias": ("pessoa", os.path.join(M, "arias_2026.jpg"), None, [(585, 1650, 1005, 1805, "claras", 7, {"dy": 160})]),  # sportingbet
    "neymar": ("objeto", os.path.join(M, "neymar_novorizontino.jpg"), (330, 180, 1000, 1650),
               [(235, 552, 468, 652, "escuras", 8, {"dy": 105})]),                                                       # blaze
    "trofeu": ("objeto", os.path.join(M, "trofeu_brasileirao.jpg"), (380, 250, 1620, 1880), []),
}


def ler(n):
    return cv2.imread(os.path.join(B, n + ".png"), cv2.IMREAD_UNCHANGED)


def ler_cru(n):  # recorte sem retoque (refeito só se faltar ou com --refazer)
    return cv2.imread(os.path.join(B, n + "_cru.png"), cv2.IMREAD_UNCHANGED)


def apagar_letras(img, caixas):
    """Apaga as letras de um patrocínio. Dentro da caixa, a máscara pega só as letras (claras e pouco saturadas, ou
    escuras) com o contorno. Com dy, o buraco recebe o próprio tecido da camisa logo abaixo (ou acima) da marca,
    mesclado por Poisson (seamlessClone: a textura vem do tecido limpo, as cores casam com a borda); sem dy, inpaint
    (bom para faixa lisa). Fora do recorte (alfa baixo) não entra. Fica a camisa sem a marca, sem mancha de censura."""
    for x0, y0, x1, y1, tipo, dil, *extra in caixas:
        o = extra[0] if extra else {}
        hsv = cv2.cvtColor(img[y0:y1, x0:x1, :3], cv2.COLOR_BGR2HSV)
        if tipo == "escuras":
            m = hsv[..., 2] < o.get("vmax", 120)
        elif tipo == "roxas":  # contorno roxo/azul que sobra na borda do corpo
            m = (hsv[..., 0] > 100) & (hsv[..., 0] < 170) & (hsv[..., 1] > 40)
        else:  # letras brancas (também na sombra) e o contorno roxo/escuro colado a elas
            m = (hsv[..., 2] > o.get("vmin", 120)) & (hsv[..., 1] < o.get("smax", 120))
            roxo = (hsv[..., 0] > 118) & (hsv[..., 0] < 170) & (hsv[..., 1] > 45)
            m |= roxo & (cv2.dilate(m.astype(np.uint8), np.ones((9, 9), np.uint8)) > 0)
        m = cv2.dilate(m.astype(np.uint8) * 255, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * dil + 1, 2 * dil + 1)))
        if img.shape[2] == 4:
            m[img[y0:y1, x0:x1, 3] < 128] = 0
        m[:3, :] = m[-3:, :] = 0; m[:, :3] = m[:, -3:] = 0
        dy = o.get("dy")
        if o.get("dx"):  # cópia direta do tecido ao lado (borda do corpo, onde a mescla puxaria a cor de fora)
            dx = o["dx"]
            cheio = img[y0:y1, x0 + dx:x1 + dx, :3].astype(np.float32)
        elif dy:
            fonte = np.ascontiguousarray(img[y0 + dy:y1 + dy, x0:x1, :3])
            bx, by, bw, bh = cv2.boundingRect(m)  # o OpenCV centra o retângulo da máscara no ponto dado (e mexe na máscara: vai cópia)
            cheio = cv2.seamlessClone(fonte, np.ascontiguousarray(img[..., :3]), m.copy(), (x0 + bx + bw // 2, y0 + by + bh // 2), cv2.NORMAL_CLONE)
            cheio = cheio[y0:y1, x0:x1].astype(np.float32)
        else:
            cheio = cv2.inpaint(np.ascontiguousarray(img[y0:y1, x0:x1, :3]), m, 7, cv2.INPAINT_NS).astype(np.float32)
            cheio += np.random.default_rng(3).normal(0, 3.0, cheio.shape).astype(np.float32)
        a = cv2.GaussianBlur(m.astype(np.float32) / 255, (0, 0), 1.5)[..., None]
        reg = img[y0:y1, x0:x1, :3].astype(np.float32)
        img[y0:y1, x0:x1, :3] = np.clip(reg * (1 - a) + cheio * a, 0, 255).astype(np.uint8)
    return img


def main():
    os.makedirs(B, exist_ok=True)
    for n, (modo, foto, reg, _) in PECAS.items():
        if "--refazer" in sys.argv or not os.path.exists(os.path.join(B, n + "_cru.png")):
            recortar(modo, foto, os.path.join(B, n + "_cru.png"), reg)

    # Arias: pedaço de placa de publicidade preso ao recorte, embaixo à esquerda
    a = ler_cru("arias"); a[1880:, :585, 3] = 0
    cv2.imwrite(os.path.join(B, "arias.png"), apagar_letras(a, PECAS["arias"][3]))

    # Neymar (corpo inteiro, de longe): o gramado entre as pernas sai pela cor (a camisa do Santos é branca)
    n = ler_cru("neymar")
    hsv = cv2.cvtColor(n[..., :3], cv2.COLOR_BGR2HSV)
    grama = ((hsv[..., 0] > 30) & (hsv[..., 0] < 90) & (hsv[..., 1] > 55) & (hsv[..., 2] > 35)).astype(np.float32)
    grama = cv2.GaussianBlur(cv2.dilate(grama, np.ones((3, 3), np.uint8)), (0, 0), 1.2)
    n[..., 3] = (n[..., 3] * (1 - grama)).astype(np.uint8)
    cv2.imwrite(os.path.join(B, "neymar.png"), apagar_letras(n, PECAS["neymar"][3]))

    for k in ("pedro", "sosa"):
        cv2.imwrite(os.path.join(B, k + ".png"), apagar_letras(ler_cru(k), PECAS[k][3]))

    # Troféu: a asa direita sai serrilhada (reflexo escuro do fundo); dentro desta janela a asa é uma cunha,
    # então a máscara vira o fecho convexo do que já é troféu ali
    t = ler_cru("trofeu")
    x0, y0, x1, y1 = 780, 150, 1240, 520
    jan = (t[y0:y1, x0:x1, 3] > 127).astype(np.uint8)
    pts = cv2.findNonZero(jan)
    if pts is not None:
        casco = np.zeros_like(jan)
        cv2.fillConvexPoly(casco, cv2.convexHull(pts), 1)
        novo = np.maximum(t[y0:y1, x0:x1, 3], (cv2.GaussianBlur(casco.astype(np.float32), (0, 0), 1.2) * 255).astype(np.uint8))
        t[y0:y1, x0:x1, 3] = novo
    # gravação "Betano" (letras douradas na base prateada): os reflexos da base correm na vertical, então cada
    # coluna da faixa da palavra é refeita interpolando a prata limpa logo acima e logo abaixo dela
    bx0, by0, bx1, by1 = 385, 1434, 815, 1564
    cima = t[by0 - 6:by0 - 2, bx0:bx1, :3].astype(np.float32).mean(axis=0)
    baixo = t[by1 + 2:by1 + 6, bx0:bx1, :3].astype(np.float32).mean(axis=0)
    w = np.linspace(0, 1, by1 - by0, dtype=np.float32)[:, None, None]
    faixa = cima[None] * (1 - w) + baixo[None] * w
    faixa = cv2.GaussianBlur(faixa, (0, 0), sigmaX=1.5, sigmaY=6)
    ruido = np.random.default_rng(7).normal(0, 3.0, faixa.shape).astype(np.float32)
    m = np.zeros((by1 - by0, bx1 - bx0), np.float32); m[6:-6, 6:-6] = 1
    m = cv2.GaussianBlur(m, (0, 0), 4)[..., None]
    reg = t[by0:by1, bx0:bx1, :3].astype(np.float32)
    t[by0:by1, bx0:bx1, :3] = np.clip(reg * (1 - m) + (faixa + ruido) * m, 0, 255).astype(np.uint8)
    cv2.imwrite(os.path.join(B, "trofeu.png"), t)
    print("peças prontas em", B)


if __name__ == "__main__":
    main()
