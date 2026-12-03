"""Cartões gráficos gerados pelo motor (PNG transparente), para usar em "sobreposicoes".

Em vez de "arquivo", a sobreposição pode ter "cartao":
  {"tipo": "selo", "texto": "Claude", "subtitulo": "inteligência artificial"}
  {"tipo": "lista", "titulo": "Pastas", "itens": ["motor_edicao", "projetos"], "icone": "pasta"}
  {"tipo": "comentario", "usuario": "voce", "texto": "EDITA"}
  {"tipo": "texto", "texto": "COMENTA EDITA", "cor": "amarelo"}
Desenho neutro (sem logotipo de marca nenhuma), com cantos arredondados e sombra.
"""

from __future__ import annotations

import hashlib
import json
import os

from .transcricao import PASTA_BASE
from .util import ErroProjeto, rgba

TIPOS = {"selo", "lista", "comentario", "texto"}


def _fonte(tamanho: int, peso: str = "Bold"):
    from PIL import ImageFont
    from .layout import arquivo_fonte
    caminho = arquivo_fonte(f"Inter {peso}" if peso != "Regular" else "Inter") or arquivo_fonte("DejaVu Sans")
    return ImageFont.truetype(caminho, tamanho) if caminho else ImageFont.load_default(size=tamanho)


def _sombra(img, raio: int = 18, deslocamento: int = 10, forca: int = 120):
    from PIL import Image, ImageFilter
    alfa = img.split()[-1]
    sombra = Image.new("RGBA", (img.width + 4 * raio, img.height + 4 * raio + deslocamento), (0, 0, 0, 0))
    preta = Image.new("RGBA", img.size, (0, 0, 0, forca))
    sombra.paste(preta, (2 * raio, 2 * raio + deslocamento), alfa)
    sombra = sombra.filter(ImageFilter.GaussianBlur(raio))
    sombra.alpha_composite(img, (2 * raio, 2 * raio))
    return sombra


def _brilho(d, cx, cy, r, cor):
    """Estrela de 4 pontas (ícone genérico de 'inteligência')."""
    pts = []
    import math
    for k in range(8):
        ang = math.pi / 4 * k - math.pi / 2
        rr = r if k % 2 == 0 else r * 0.28
        pts.append((cx + rr * math.cos(ang), cy + rr * math.sin(ang)))
    d.polygon(pts, fill=cor)


def _pasta(d, x, y, w, h, cor=(255, 196, 61, 255)):
    aba = int(w * 0.42)
    d.rounded_rectangle((x, y, x + aba, y + h * 0.35), radius=h * 0.12, fill=tuple(int(c * 0.85) for c in cor[:3]) + (255,))
    d.rounded_rectangle((x, y + h * 0.18, x + w, y + h), radius=h * 0.14, fill=cor)


def desenhar(c: dict, onde: str = "cartao"):
    from PIL import Image, ImageDraw
    tipo = c.get("tipo")
    if tipo not in TIPOS:
        raise ErroProjeto(f"{onde}.tipo: use {', '.join(sorted(TIPOS))}")
    fundo = rgba(c.get("fundo", "#16161CF2"), f"{onde}.fundo")
    texto_cor = rgba(c.get("cor", "branco"), f"{onde}.cor")
    destaque = rgba(c.get("destaque", "#FFB547"), f"{onde}.destaque")
    escala = float(c.get("escala", 1.0))
    E = lambda v: int(round(v * escala))  # noqa: E731

    if tipo == "selo":
        f1, f2 = _fonte(E(70), "Black"), _fonte(E(34), "SemiBold")
        t1, t2 = str(c.get("texto", "")), str(c.get("subtitulo", ""))
        w1 = f1.getbbox(t1)[2]
        w2 = f2.getbbox(t2)[2] if t2 else 0
        icone = E(96)
        W = E(60) + icone + E(36) + max(w1, w2) + E(60)
        H = E(70 + 84 + (52 if t2 else 0) + 40)
        img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(img)
        d.rounded_rectangle((0, 0, W - 1, H - 1), radius=E(46), fill=fundo)
        cx, cy = E(60) + icone // 2, H // 2
        d.ellipse((cx - icone // 2, cy - icone // 2, cx + icone // 2, cy + icone // 2), fill=destaque)
        _brilho(d, cx, cy, icone * 0.36, (255, 255, 255, 255))
        tx = E(60) + icone + E(36)
        d.text((tx, E(52)), t1, font=f1, fill=texto_cor)
        if t2:
            d.text((tx, E(52 + 86)), t2, font=f2, fill=texto_cor[:3] + (190,))
        return _sombra(img)

    if tipo == "lista":
        titulo, itens = str(c.get("titulo", "")), [str(x) for x in c.get("itens", [])]
        if not itens:
            raise ErroProjeto(f"{onde}.itens: a lista está vazia")
        ft, fi = _fonte(E(50), "Black"), _fonte(E(44), "SemiBold")
        linha = E(82)
        icone_w, icone_h = E(62), E(48)
        largura_txt = max([fi.getbbox(x)[2] for x in itens] + [ft.getbbox(titulo)[2] if titulo else 0])
        W = E(56) + icone_w + E(28) + largura_txt + E(64)
        H = E(48) + (E(84) if titulo else 0) + linha * len(itens) + E(30)
        img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(img)
        d.rounded_rectangle((0, 0, W - 1, H - 1), radius=E(40), fill=fundo)
        y = E(44)
        if titulo:
            d.text((E(56), y), titulo, font=ft, fill=destaque)
            y += E(84)
        for item in itens:
            if c.get("icone", "pasta") == "pasta":
                _pasta(d, E(56), y + (linha - icone_h) // 2 - E(6), icone_w, icone_h)
            else:
                d.ellipse((E(56) + E(18), y + linha // 2 - E(16), E(56) + E(50), y + linha // 2 + E(16)), fill=destaque)
            d.text((E(56) + icone_w + E(28), y + E(8)), item, font=fi, fill=texto_cor)
            y += linha
        return _sombra(img)

    if tipo == "comentario":
        usuario, texto = str(c.get("usuario", "voce")), str(c.get("texto", ""))
        fu, ft = _fonte(E(38), "SemiBold"), _fonte(E(64), "Black")
        av = E(96)
        W = E(40) + av + E(30) + max(fu.getbbox(usuario)[2], ft.getbbox(texto)[2]) + E(70)
        H = E(40) + max(av, E(46 + 78)) + E(40)
        img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(img)
        d.rounded_rectangle((0, 0, W - 1, H - 1), radius=E(48), fill=(255, 255, 255, 245))
        d.ellipse((E(40), (H - av) // 2, E(40) + av, (H + av) // 2), fill=destaque)
        d.ellipse((E(40) + av * 0.3, (H - av) // 2 + av * 0.18, E(40) + av * 0.7, (H - av) // 2 + av * 0.55),
                  fill=(255, 255, 255, 230))
        d.pieslice((E(40) + av * 0.18, (H - av) // 2 + av * 0.55, E(40) + av * 0.82, (H - av) // 2 + av * 1.15),
                   180, 360, fill=(255, 255, 255, 230))
        tx = E(40) + av + E(30)
        d.text((tx, E(40)), usuario, font=fu, fill=(90, 90, 100, 255))
        d.text((tx, E(40) + E(48)), texto, font=ft, fill=(20, 20, 24, 255))
        return _sombra(img, forca=90)

    # texto solto com tarja
    t = str(c.get("texto", ""))
    f = _fonte(E(c.get("tamanho", 88)), "Black")
    W, H = f.getbbox(t)[2] + E(90), E(c.get("tamanho", 88)) + E(70)
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((0, 0, W - 1, H - 1), radius=E(34), fill=fundo)
    d.text((E(45), E(26)), t, font=f, fill=texto_cor)
    return _sombra(img)


def arquivo_cartao(c: dict, onde: str = "cartao") -> str:
    pasta = os.path.join(PASTA_BASE, "cartoes")
    os.makedirs(pasta, exist_ok=True)
    chave = hashlib.sha1(json.dumps([c, 4], sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]
    caminho = os.path.join(pasta, f"{c.get('tipo', 'cartao')}_{chave}.png")
    if not os.path.isfile(caminho):
        desenhar(c, onde).save(caminho)
    return caminho
