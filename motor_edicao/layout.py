"""Medição de texto com a fonte de verdade, para quebrar linhas e caber na área segura.

O libass desenha o texto; aqui medimos antes (Pillow + a mesma fonte do fontconfig) para
decidir quebras de linha e, se precisar, diminuir a letra. Assim nenhum texto sai cortado.
"""

from __future__ import annotations

import subprocess
from functools import lru_cache


@lru_cache(maxsize=None)
def arquivo_fonte(nome: str, negrito: bool = False, pastas: tuple[str, ...] = ()) -> str | None:
    padrao = f"{nome}:bold" if negrito else nome
    try:
        cmd = ["fc-match", "-f", "%{file}", padrao]
        if pastas:
            import os
            for pasta in pastas:
                for arq in os.listdir(pasta):
                    base = os.path.splitext(arq)[0].lower().replace("-", " ")
                    if nome.lower().replace("-", " ") in base and arq.lower().endswith((".ttf", ".otf")):
                        return os.path.join(pasta, arq)
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=10)
        return r.stdout.strip() or None
    except (OSError, subprocess.SubprocessError):
        return None


@lru_cache(maxsize=256)
def _fonte_pil(caminho: str | None, tamanho: int):
    from PIL import ImageFont
    if caminho:
        try:
            return ImageFont.truetype(caminho, tamanho)
        except OSError:
            pass
    return ImageFont.load_default(size=tamanho)


def largura(texto: str, fonte: str, tamanho: float, negrito: bool = False, contorno: float = 0,
            pastas: tuple[str, ...] = ()) -> float:
    f = _fonte_pil(arquivo_fonte(fonte, negrito, pastas), max(4, round(tamanho)))
    try:
        caixa = f.getbbox(texto)
        w = caixa[2] - caixa[0]
    except Exception:  # noqa: BLE001 — Pillow sem suporte a algum caractere
        w = len(texto) * tamanho * 0.6
    if negrito and "Black" not in fonte and "Bold" not in fonte:
        w *= 1.03
    return w + 2 * contorno


def quebrar(texto: str, fonte: str, tamanho: float, largura_max: float, max_linhas: int = 3,
            negrito: bool = False, contorno: float = 0, pastas: tuple[str, ...] = (),
            tamanho_minimo: float | None = None) -> tuple[list[str], float]:
    """Quebra o texto em linhas que cabem em largura_max; se não couber, diminui a letra.

    Respeita quebras manuais (\\n). Devolve (linhas, tamanho_final).
    """
    tamanho_minimo = tamanho_minimo or tamanho * 0.55
    t = tamanho
    while True:
        linhas = []
        for paragrafo in texto.split("\n"):
            linhas += _quebrar_paragrafo(paragrafo, fonte, t, largura_max, negrito, contorno, pastas)
        maior = max((largura(l, fonte, t, negrito, contorno, pastas) for l in linhas), default=0)
        if (len(linhas) <= max_linhas and maior <= largura_max) or t <= tamanho_minimo:
            return linhas, t
        t = max(tamanho_minimo, t * 0.92)


def _quebrar_paragrafo(texto, fonte, tamanho, largura_max, negrito, contorno, pastas) -> list[str]:
    palavras = texto.split()
    if not palavras:
        return [""]
    if largura(texto, fonte, tamanho, negrito, contorno, pastas) <= largura_max:
        return [texto]
    # equilibra: procura o menor número de linhas e, nele, a divisão mais parelha
    for n in range(2, len(palavras) + 1):
        melhor = _dividir(palavras, n, fonte, tamanho, largura_max, negrito, contorno, pastas)
        if melhor:
            return melhor
    return palavras


def _dividir(palavras, n, fonte, tamanho, largura_max, negrito, contorno, pastas):
    import itertools
    if n > len(palavras):
        return None
    melhor, melhor_custo = None, None
    if len(palavras) > 14:  # guloso para textos longos
        linhas, atual = [], []
        for p in palavras:
            teste = " ".join(atual + [p])
            if atual and largura(teste, fonte, tamanho, negrito, contorno, pastas) > largura_max:
                linhas.append(" ".join(atual))
                atual = [p]
            else:
                atual.append(p)
        linhas.append(" ".join(atual))
        return linhas if len(linhas) <= n else None
    for cortes in itertools.combinations(range(1, len(palavras)), n - 1):
        idx = (0, *cortes, len(palavras))
        linhas = [" ".join(palavras[idx[k]:idx[k + 1]]) for k in range(n)]
        larguras = [largura(l, fonte, tamanho, negrito, contorno, pastas) for l in linhas]
        if max(larguras) > largura_max:
            continue
        custo = max(larguras) - min(larguras)
        if melhor_custo is None or custo < melhor_custo:
            melhor, melhor_custo = linhas, custo
    return melhor


def caixa_segura(saida) -> tuple[float, float, float, float]:
    """(x0, x1, y0, y1) em pixels da área segura."""
    e, d, t, b = saida.area_segura
    return e * saida.largura, (1 - d) * saida.largura, t * saida.altura, (1 - b) * saida.altura


def posicionar(cx: float, cy: float, w: float, h: float, caixa) -> tuple[float, float]:
    """Move o centro (cx, cy) o mínimo necessário para o bloco w x h ficar dentro da caixa."""
    x0, x1, y0, y1 = caixa
    if w <= x1 - x0:
        cx = min(max(cx, x0 + w / 2), x1 - w / 2)
    else:
        cx = (x0 + x1) / 2
    if h <= y1 - y0:
        cy = min(max(cy, y0 + h / 2), y1 - h / 2)
    return cx, cy
