"""Gera o arquivo .ass (libass) com os textos e as legendas do projeto.

Textos e legendas viram um único arquivo de legenda ASS que o ffmpeg queima
no vídeo. As coordenadas usam o tamanho nominal da saída (PlayRes), então a
prévia em resolução menor fica idêntica, só que menor.
"""

from __future__ import annotations

import re

from .util import ErroProjeto, cor_ass, rgba

FORMATO_ESTILO = ("Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, "
                  "OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, "
                  "ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, "
                  "MarginR, MarginV, Encoding")

POP = r"\fscx40\fscy40\t(0,130,\fscx112\fscy112)\t(130,220,\fscx100\fscy100)"


# --------------------------------------------------------------------------- SRT

_RE_TEMPO_SRT = re.compile(
    r"(\d+):(\d{1,2}):(\d{1,2})[,.](\d{1,3})\s*-->\s*(\d+):(\d{1,2}):(\d{1,2})[,.](\d{1,3})")


def ler_srt(caminho: str) -> list[tuple[float, float, str]]:
    try:
        with open(caminho, encoding="utf-8-sig") as f:
            conteudo = f.read()
    except FileNotFoundError:
        raise ErroProjeto(f"legendas: arquivo SRT não encontrado: {caminho}") from None
    itens = []
    for bloco in re.split(r"\n\s*\n", conteudo.replace("\r\n", "\n").strip()):
        linhas = bloco.strip().split("\n")
        for k, linha in enumerate(linhas):
            m = _RE_TEMPO_SRT.search(linha)
            if m:
                g = [int(x) for x in m.groups()]
                ms1 = g[3] * 10 ** (3 - len(m.group(4)))
                ms2 = g[7] * 10 ** (3 - len(m.group(8)))
                em = g[0] * 3600 + g[1] * 60 + g[2] + ms1 / 1000
                ate = g[4] * 3600 + g[5] * 60 + g[6] + ms2 / 1000
                texto = "\n".join(linhas[k + 1:]).strip()
                texto = re.sub(r"<[^>]+>", "", texto)  # tira <i>, <b>...
                if texto and ate > em:
                    itens.append((em, ate, texto))
                break
    if not itens:
        raise ErroProjeto(f"legendas: não achei nenhuma legenda em {caminho}")
    return itens


# --------------------------------------------------------------------------- ASS

def _t(seg: float) -> str:
    cs = max(0, round(seg * 100))
    h, cs = divmod(cs, 360000)
    m, cs = divmod(cs, 6000)
    s, cs = divmod(cs, 100)
    return f"{h}:{m:02d}:{s:02d}.{cs:02d}"


def _limpar(texto: str) -> str:
    texto = texto.replace("\\", "⧵").replace("{", "｛").replace("}", "｝")
    return texto.replace("\r\n", "\n").replace("\n", r"\N")


def _cor_tag(cor) -> str:
    r, g, b, _ = rgba(cor)
    return f"&H{b:02X}{g:02X}{r:02X}&"


def _estilo(nome, fonte, tamanho, cor, contorno, cor_contorno, sombra, caixa,
            negrito=False, italico=False, rotacao=0.0, secundaria=None) -> str:
    borda = 1
    cor_borda = cor_ass(cor_contorno)
    fundo = "&H96000000"
    if caixa:
        borda = 3
        cor_borda = cor_ass(caixa)
        fundo = cor_ass(caixa)
        contorno = max(contorno, tamanho * 0.22)
    secundaria = secundaria or cor_ass(cor)
    return (f"Style: {nome},{fonte},{tamanho:g},{cor_ass(cor)},{secundaria},{cor_borda},{fundo},"
            f"{-1 if negrito else 0},{-1 if italico else 0},0,0,100,100,0,{rotacao:g},{borda},"
            f"{contorno:g},{sombra:g},5,60,60,40,1")


def gerar_ass(projeto) -> str | None:
    """Devolve o conteúdo do .ass ou None se não houver texto nenhum."""
    if not projeto.textos and not (projeto.legendas and projeto.legendas.itens):
        return None
    W, H = projeto.saida.largura, projeto.saida.altura
    total = projeto.duracao
    estilos: list[str] = []
    eventos: list[str] = []

    # ---- textos livres (títulos, chamadas, avisos)
    for i, t in enumerate(projeto.textos):
        nome = f"T{i}"
        transparente = "&HFF000000" if t.animacao == "digitar" else None
        estilos.append(_estilo(nome, t.fonte, t.tamanho, t.cor, t.contorno, t.cor_contorno,
                               t.sombra, t.caixa, t.negrito, t.italico, t.rotacao, transparente))
        em = t.em
        ate = min(t.ate if t.ate is not None else total, total)
        if ate <= em:
            continue
        x, y = round(t.posicao[0] * W), round(t.posicao[1] * H)
        fad = round(t.fade * 1000)
        tags = r"\an5"
        if t.animacao == "subir":
            tags += rf"\move({x},{y + round(H * 0.03)},{x},{y},0,260)"
        else:
            tags += rf"\pos({x},{y})"
        if fad:
            tags += rf"\fad({fad},{fad})"
        texto = _limpar(t.texto)
        if t.animacao == "pop":
            tags += POP
        elif t.animacao == "digitar":
            letras = list(t.texto)
            cs = max(1, min(6, round((ate - em) * 60 / max(1, len(letras)))))
            texto = "".join(rf"{{\ko{cs}}}{_limpar(ch)}" if ch != "\n" else r"\N" for ch in letras)
        eventos.append(f"Dialogue: 1,{_t(em)},{_t(ate)},{nome},,0,0,0,,{{{tags}}}{texto}")

    # ---- legendas (falas)
    if projeto.legendas and projeto.legendas.itens:
        e = projeto.legendas.estilo
        estilos.append(_estilo("Legenda", e["fonte"], e["tamanho"], e["cor"], e["contorno"],
                               e["cor_contorno"], e["sombra"], e["caixa"], e["negrito"]))
        x, y = round(e["posicao"][0] * W), round(e["posicao"][1] * H)
        base = rf"\an5\pos({x},{y})"
        pop = POP if e["animacao"] == "pop" else ""
        cor_normal, cor_destaque = _cor_tag(e["cor"]), _cor_tag(e["destaque"])
        destacar = e["destaque"] and cor_normal != cor_destaque

        for em, ate, texto in projeto.legendas.itens:
            if em >= total:
                continue
            ate = min(ate, total)
            if e["maiusculas"]:
                texto = texto.upper()
            if not e["palavra_por_palavra"]:
                eventos.append(f"Dialogue: 0,{_t(em)},{_t(ate)},Legenda,,0,0,0,,{{{base}{pop}}}{_limpar(texto)}")
                continue
            palavras = texto.split()
            if not palavras:
                continue
            pesos = [len(p) + 2 for p in palavras]
            soma = sum(pesos)
            marcas = [em]
            for p in pesos:
                marcas.append(marcas[-1] + (ate - em) * p / soma)
            # agrupa as palavras em blocos curtos (quebra também na pontuação)
            blocos: list[list[int]] = [[]]
            for k, p in enumerate(palavras):
                blocos[-1].append(k)
                if len(blocos[-1]) >= e["max_palavras"] or p[-1] in ".!?;:,":
                    blocos.append([])
            blocos = [b for b in blocos if b]
            for bloco in blocos:
                ini_b, fim_b = marcas[bloco[0]], marcas[bloco[-1] + 1]
                if not destacar:
                    linha = " ".join(_limpar(palavras[k]) for k in bloco)
                    eventos.append(f"Dialogue: 0,{_t(ini_b)},{_t(fim_b)},Legenda,,0,0,0,,{{{base}{pop}}}{linha}")
                    continue
                for j, k_atual in enumerate(bloco):
                    partes = []
                    for k in bloco:
                        palavra = _limpar(palavras[k])
                        if k == k_atual:
                            palavra = rf"{{\1c{cor_destaque}}}{palavra}{{\1c{cor_normal}}}"
                        partes.append(palavra)
                    tags = base + (pop if j == 0 else "")
                    eventos.append(
                        f"Dialogue: 0,{_t(marcas[k_atual])},{_t(marcas[k_atual + 1])},Legenda,,0,0,0,,"
                        f"{{{tags}}}{' '.join(partes)}")

    return "\n".join([
        "[Script Info]",
        "ScriptType: v4.00+",
        f"PlayResX: {W}",
        f"PlayResY: {H}",
        "WrapStyle: 0",
        "ScaledBorderAndShadow: yes",
        "YCbCr Matrix: None",
        "",
        "[V4+ Styles]",
        FORMATO_ESTILO,
        *estilos,
        "",
        "[Events]",
        "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
        *eventos,
        "",
    ])
