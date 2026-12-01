"""Legendas e textos: agrupamento das falas e geração do arquivo .ass (libass).

- Legendas automáticas vêm das palavras reais (transcrição) já no tempo do vídeo final,
  agrupadas em unidades fáceis de ler: quebram em fim de frase, vírgula, pausa e corte.
- Toda linha é medida com a fonte de verdade e quebrada/reduzida para caber na área
  segura do formato (nada fica embaixo dos botões do app nem sai da tela).
- As coordenadas usam o tamanho nominal da saída (PlayRes), então a prévia em resolução
  menor fica idêntica, só que menor.
"""

from __future__ import annotations

import re

from . import layout
from .util import ErroProjeto, cor_ass, rgba

FORMATO_ESTILO = ("Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, "
                  "OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, "
                  "ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, "
                  "MarginR, MarginV, Encoding")

POP = r"\fscx40\fscy40\t(0,130,\fscx112\fscy112)\t(130,220,\fscx100\fscy100)"
FIM_DE_FRASE = ".!?…"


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


def escrever_srt(itens, caminho: str) -> None:
    def t(s):
        ms = round(s * 1000)
        h, ms = divmod(ms, 3600000)
        m, ms = divmod(ms, 60000)
        s, ms = divmod(ms, 1000)
        return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"
    with open(caminho, "w", encoding="utf-8") as f:
        for k, it in enumerate(itens, 1):
            f.write(f"{k}\n{t(it.em)} --> {t(it.ate)}\n{it.texto}\n\n")


# --------------------------------------------------------------------------- agrupamento

_RE_PONTA = re.compile(r"^([^\w]*)(.*?)([^\w]*)$", re.UNICODE)


def _corrigir(palavras, correcoes: dict) -> list[tuple[float, float, str]]:
    """Aplica correções ('talo' -> 'estalo', 'esse talo' -> 'nesse estalo'); preserva pontuação."""
    from .transcricao import _normalizar
    regras = []
    for errado, certo in correcoes.items():
        chave = [_normalizar(x) for x in str(errado).split() if _normalizar(x)]
        if chave:
            regras.append((chave, str(certo)))
    regras.sort(key=lambda r: -len(r[0]))
    saida, i = [], 0
    norm = [_normalizar(p.texto) for p in palavras]
    while i < len(palavras):
        for chave, certo in regras:
            n = len(chave)
            if norm[i:i + n] == chave:
                ultimo = palavras[i + n - 1]
                pre = _RE_PONTA.match(palavras[i].texto).group(1)
                suf = _RE_PONTA.match(ultimo.texto).group(3)
                novas = certo.split()
                if novas:
                    a, b = palavras[i].inicio, ultimo.fim
                    passo = (b - a) / len(novas)
                    for k, w in enumerate(novas):
                        txt = (pre if k == 0 else "") + w + (suf if k == len(novas) - 1 else "")
                        saida.append((a + k * passo, a + (k + 1) * passo, txt))
                i += n
                break
        else:
            p = palavras[i]
            saida.append((p.inicio, p.fim, p.texto))
            i += 1
    return saida


# palavras que não devem fechar um bloco de legenda (ficam com a palavra seguinte)
LIGACAO = {
    "a", "o", "as", "os", "um", "uma", "uns", "umas", "de", "do", "da", "dos", "das", "em", "no", "na",
    "nos", "nas", "pra", "pro", "pras", "pros", "para", "por", "pelo", "pela", "com", "sem", "e", "ou",
    "mas", "que", "se", "eu", "me", "te", "lhe", "seu", "sua", "meu", "minha", "esse", "essa", "este",
    "esta", "nesse", "nessa", "neste", "nesta", "isso", "aquele", "aquela", "ao", "aos", "à", "às",
    "the", "a", "an", "of", "to", "and",
}


def _fraca(texto: str) -> bool:
    limpo = "".join(ch for ch in texto.lower() if ch.isalnum())   # mantém acento: "é" não é "e"
    return texto[-1:] not in FIM_DE_FRASE + ",;:" and limpo in LIGACAO


def agrupar_palavras(palavras, estilo: dict, correcoes: dict, cortes: list[float], total: float):
    """Junta as palavras faladas em blocos de legenda curtos e legíveis.

    Quebra obrigatória: fim de frase, pausa longa, corte de cena. Quando o bloco enche, escolhe o
    melhor ponto de quebra (pausa, vírgula) e evita terminar em palavra de ligação.
    """
    from .projeto import ItemLegenda
    palavras = _corrigir(palavras, correcoes or {})
    max_pal = estilo["max_palavras"]
    max_car = estilo["max_caracteres"] * (1 if estilo["palavra_por_palavra"] else estilo["max_linhas"])

    def cheio(bloco):
        return len(bloco) > max_pal or len(" ".join(x[2] for x in bloco)) > max_car

    def nota_quebra(bloco, k):          # quebrar entre bloco[k-1] e bloco[k]
        antes, depois = bloco[k - 1], bloco[k]
        nota = min(0.4, max(0.0, depois[0] - antes[1])) * 2
        if antes[2][-1:] in ",;:":
            nota += 0.5
        if depois[2][:1].isupper() and not antes[2][:1].isupper():   # frase nova sem ponto
            nota += 0.6
        if _fraca(antes[2]):
            nota -= 0.8
        nota -= 0.12 * (len(bloco) - 1 - k)      # prefere blocos cheios
        return nota

    blocos: list[list[tuple[float, float, str]]] = []
    atual: list[tuple[float, float, str]] = []
    for w in palavras:
        if atual:
            anterior = atual[-1]
            frase_nova = w[2] in ("Eu", "E", "Agora", "Depois", "Primeiro", "Então") and anterior[2][:1].islower()
            if (w[0] - anterior[1] > 0.45 or anterior[2][-1:] in FIM_DE_FRASE or frase_nova
                    or any(anterior[1] - 0.05 <= c <= w[0] + 0.05 for c in cortes)):
                blocos.append(atual)
                atual = []
        atual.append(w)
        if len(atual) > 1 and cheio(atual):
            k = max(range(1, len(atual)), key=lambda k: nota_quebra(atual, k))
            blocos.append(atual[:k])
            atual = atual[k:]
    if atual:
        blocos.append(atual)

    # palavra sozinha piscando: junta com o vizinho mais próximo se couber (com folga de 1 palavra)
    k = 0
    while k < len(blocos):
        b = blocos[k]
        if len(b) == 1 and len(blocos) > 1:
            opcoes = []
            if k > 0 and b[0][0] - blocos[k - 1][-1][1] < 0.35 and blocos[k - 1][-1][2][-1:] not in FIM_DE_FRASE:
                opcoes.append((b[0][0] - blocos[k - 1][-1][1], k - 1))
            if k + 1 < len(blocos) and blocos[k + 1][0][0] - b[0][1] < 0.35 and b[0][2][-1:] not in FIM_DE_FRASE:
                opcoes.append((blocos[k + 1][0][0] - b[0][1], k + 1))
            for _, viz in sorted(opcoes):
                junto = blocos[viz] + b if viz < k else b + blocos[viz]
                if len(junto) <= max_pal + 1 and len(" ".join(x[2] for x in junto)) <= max_car + 6:
                    blocos[min(k, viz)] = junto
                    del blocos[max(k, viz)]
                    k = max(0, min(k, viz) - 1)
                    break
            else:
                k += 1
            continue
        k += 1

    itens = []
    for k, b in enumerate(blocos):
        em = b[0][0]
        ate = b[-1][1] + 0.15
        proximo = blocos[k + 1][0][0] if k + 1 < len(blocos) else total
        if proximo - ate < 0.35:          # sem piscar entre blocos colados
            ate = proximo
        ate = max(ate, min(em + 0.6, proximo))  # tempo mínimo de leitura
        ate = min(ate, proximo, total)
        if ate - em < 0.05:
            continue
        itens.append(ItemLegenda(round(em, 3), round(ate, 3), " ".join(x[2] for x in b),
                                 [(round(a, 3), round(z, 3), t) for a, z, t in b]))
    return itens


def dividir_item(item, estilo: dict):
    """Legenda escrita à mão/SRT sem tempo por palavra: reparte em blocos curtos.

    O tempo de cada palavra é estimado pelo tamanho dela dentro do intervalo do item.
    """
    from .transcricao import Palavra
    palavras = item.texto.split()
    if not palavras:
        return []
    pesos = [len(p) + 2 for p in palavras]
    soma, t, falsas = sum(pesos), item.em, []
    for p, w in zip(palavras, pesos):
        d = (item.ate - item.em) * w / soma
        falsas.append(Palavra(p, t, t + d))
        t += d
    blocos = agrupar_palavras(falsas, estilo, {}, [], item.ate)
    if blocos:
        blocos[-1].ate = item.ate
    return blocos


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
            f"{contorno:g},{sombra:g},5,20,20,20,1")


def medir_bloco(linhas, fonte, tamanho, negrito, contorno, caixa, pastas):
    """Largura e altura (px) de um bloco de texto já quebrado."""
    borda = max(contorno, tamanho * 0.22) if caixa else contorno
    w = max(layout.largura(l, fonte, tamanho, negrito, 0, pastas) for l in linhas) + 2 * borda
    h = len(linhas) * tamanho * 1.18 + 2 * borda
    return w, h


def blocos_de_texto(projeto):
    """Layout final de cada texto e legenda: [(tipo, em, ate, x, y, w, h, tamanho, linhas)].

    Usado tanto para gerar o .ass quanto pela conferência (texto dentro da área segura?).
    """
    s = projeto.saida
    caixa = layout.caixa_segura(s)
    larg_util = caixa[1] - caixa[0]
    pastas = tuple(projeto.pastas_fontes)
    total = projeto.duracao
    blocos = []
    for i, t in enumerate(projeto.textos):
        ate = min(t.ate if t.ate is not None else total, total)
        folga = 1.12 if t.animacao == "pop" else 1.0
        linhas, tam = layout.quebrar(t.texto, t.fonte, t.tamanho, larg_util / folga, 4, t.negrito,
                                     t.contorno, pastas)
        w, h = medir_bloco(linhas, t.fonte, tam, t.negrito, t.contorno, t.caixa, pastas)
        x, y = layout.posicionar(t.posicao[0] * s.largura, t.posicao[1] * s.altura, w * folga, h * folga, caixa)
        blocos.append(("texto", i, t.em, ate, x, y, w, h, tam, linhas))
    leg = projeto.legendas
    if leg and leg.itens:
        e = leg.estilo
        folga = 1.12 if e["animacao"] == "pop" else 1.0
        for i, it in enumerate(leg.itens):
            if it.em >= total:
                continue
            texto = it.texto.upper() if e["maiusculas"] else it.texto
            linhas, tam = layout.quebrar(texto, e["fonte"], e["tamanho"], larg_util / folga,
                                         e["max_linhas"], e["negrito"], e["contorno"], pastas)
            w, h = medir_bloco(linhas, e["fonte"], tam, e["negrito"], e["contorno"], e["caixa"], pastas)
            x, y = layout.posicionar(e["posicao"][0] * s.largura, e["posicao"][1] * s.altura,
                                     w * folga, h * folga, caixa)
            blocos.append(("legenda", i, it.em, min(it.ate, total), x, y, w, h, tam, linhas))
    return blocos


def gerar_ass(projeto) -> str | None:
    """Devolve o conteúdo do .ass ou None se não houver texto nenhum."""
    if not projeto.textos and not (projeto.legendas and projeto.legendas.itens):
        return None
    W, H = projeto.saida.largura, projeto.saida.altura
    estilos: list[str] = []
    eventos: list[str] = []
    blocos = blocos_de_texto(projeto)

    for _, i, em, ate, x, y, _, _, tam, linhas in (b for b in blocos if b[0] == "texto"):
        t = projeto.textos[i]
        if ate <= em:
            continue
        nome = f"T{i}"
        transparente = "&HFF000000" if t.animacao == "digitar" else None
        estilos.append(_estilo(nome, t.fonte, tam, t.cor, t.contorno, t.cor_contorno,
                               t.sombra, t.caixa, t.negrito, t.italico, t.rotacao, transparente))
        x, y = round(x), round(y)
        fad = round(min(t.fade, (ate - em) / 3) * 1000)
        tags = r"\an5"
        if t.animacao == "subir":
            tags += rf"\move({x},{y + round(H * 0.03)},{x},{y},0,260)"
        else:
            tags += rf"\pos({x},{y})"
        if fad:
            tags += rf"\fad({fad},{fad})"
        texto = r"\N".join(_limpar(l) for l in linhas)
        if t.animacao == "pop":
            tags += POP
        elif t.animacao == "digitar":
            letras = list("\n".join(linhas))
            cs = max(1, min(6, round((ate - em) * 60 / max(1, len(letras)))))
            texto = "".join(rf"{{\ko{cs}}}{_limpar(ch)}" if ch != "\n" else r"\N" for ch in letras)
        eventos.append(f"Dialogue: 1,{_t(em)},{_t(ate)},{nome},,0,0,0,,{{{tags}}}{texto}")

    leg = projeto.legendas
    if leg and leg.itens:
        e = leg.estilo
        pop = POP if e["animacao"] == "pop" else ""
        cor_normal, cor_destaque = _cor_tag(e["cor"]), _cor_tag(e["destaque"])
        destacar = e["destaque"] and cor_normal != cor_destaque and e["palavra_por_palavra"]
        tamanhos = {}
        for _, i, em, ate, x, y, _, _, tam, linhas in (b for b in blocos if b[0] == "legenda"):
            if tam not in tamanhos:
                tamanhos[tam] = f"L{len(tamanhos)}"
                estilos.append(_estilo(tamanhos[tam], e["fonte"], tam, e["cor"], e["contorno"],
                                       e["cor_contorno"], e["sombra"], e["caixa"], e["negrito"]))
            estilo = tamanhos[tam]
            base = rf"\an5\pos({round(x)},{round(y)})"
            it = leg.itens[i]
            if not destacar:
                texto = r"\N".join(_limpar(l) for l in linhas)
                eventos.append(f"Dialogue: 0,{_t(em)},{_t(ate)},{estilo},,0,0,0,,{{{base}{pop}}}{texto}")
                continue
            # tempos de cada palavra: reais (transcrição) ou distribuídos pelo tamanho
            palavras_linhas = [l.split() for l in linhas]
            n = sum(len(pl) for pl in palavras_linhas)
            if it.palavras and len(it.palavras) == n:
                inicios = [p[0] for p in it.palavras]
            else:
                pesos = [len(w) + 2 for pl in palavras_linhas for w in pl]
                inicios, acc = [], em
                for p in pesos:
                    inicios.append(acc)
                    acc += (ate - em) * p / sum(pesos)
            inicios[0] = em
            for k in range(n):
                fim_k = inicios[k + 1] if k + 1 < n else ate
                if fim_k - inicios[k] < 0.02:
                    continue
                partes, idx = [], 0
                for pl in palavras_linhas:
                    linha = []
                    for w in pl:
                        w2 = _limpar(w)
                        if idx == k:
                            w2 = rf"{{\1c{cor_destaque}}}{w2}{{\1c{cor_normal}}}"
                        linha.append(w2)
                        idx += 1
                    partes.append(" ".join(linha))
                tags = base + (pop if k == 0 else "")
                juntas = r"\N".join(partes)
                eventos.append(f"Dialogue: 0,{_t(inicios[k])},{_t(fim_k)},{estilo},,0,0,0,,{{{tags}}}{juntas}")

    return "\n".join([
        "[Script Info]",
        "ScriptType: v4.00+",
        f"PlayResX: {W}",
        f"PlayResY: {H}",
        "WrapStyle: 2",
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
