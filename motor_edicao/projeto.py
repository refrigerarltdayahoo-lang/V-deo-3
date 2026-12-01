"""Lê o projeto (JSON), confere tudo e preenche os valores padrão.

O projeto descreve a edição inteira. Os tempos de `textos`, `legendas`,
`audios` e `sobreposicoes` são sempre na linha do tempo do vídeo FINAL.
"""

from __future__ import annotations

import json
import os
import sys
from dataclasses import dataclass, field

from .midia import InfoMidia, sondar
from .util import ErroProjeto, ancora, cor_ff, numero, posicao, rgba, tempo

FORMATOS = {
    "vertical": (1080, 1920),     # Shorts, Reels, TikTok
    "horizontal": (1920, 1080),   # YouTube normal
    "quadrado": (1080, 1080),
    "retrato": (1080, 1350),      # feed do Instagram
}

QUALIDADES = {                    # (preset do x264, crf)
    "maxima": ("slow", 16),
    "alta": ("medium", 18),
    "media": ("fast", 21),
    "rascunho": ("ultrafast", 28),
}

TRANSICOES = {
    "dissolver": "dissolve", "fade": "fade", "desvanecer": "fade",
    "preto": "fadeblack", "branco": "fadewhite", "flash": "fadewhite",
    "deslizar_esquerda": "slideleft", "deslizar_direita": "slideright",
    "deslizar_cima": "slideup", "deslizar_baixo": "slidedown",
    "empurrar_esquerda": "smoothleft", "empurrar_direita": "smoothright",
    "empurrar_cima": "smoothup", "empurrar_baixo": "smoothdown",
    "limpar_esquerda": "wipeleft", "limpar_direita": "wiperight",
    "limpar_cima": "wipeup", "limpar_baixo": "wipedown",
    "cortina": "vertopen", "circulo": "circleopen", "fechar_circulo": "circleclose",
    "zoom": "zoomin", "desfoque": "hblur", "pixelizar": "pixelize", "radial": "radial",
    "cobrir_esquerda": "coverleft", "cobrir_direita": "coverright",
    "revelar_esquerda": "revealleft", "revelar_direita": "revealright",
}
XFADE_CRU = {
    "fade", "wipeleft", "wiperight", "wipeup", "wipedown", "slideleft", "slideright",
    "slideup", "slidedown", "circlecrop", "rectcrop", "distance", "fadeblack", "fadewhite",
    "radial", "smoothleft", "smoothright", "smoothup", "smoothdown", "circleopen",
    "circleclose", "vertopen", "vertclose", "horzopen", "horzclose", "dissolve", "pixelize",
    "diagtl", "diagtr", "diagbl", "diagbr", "hlslice", "hrslice", "vuslice", "vdslice",
    "hblur", "fadegrays", "wipetl", "wipetr", "wipebl", "wipebr", "squeezeh", "squeezev",
    "zoomin", "fadefast", "fadeslow", "coverleft", "coverright", "coverup", "coverdown",
    "revealleft", "revealright", "revealup", "revealdown",
}

ENQUADRAMENTOS = {"preencher", "caber", "caber_desfocado", "esticar"}
FILTROS = {"preto_e_branco", "sepia", "vinheta", "nitido", "quente", "frio", "vintage", "contraste_forte"}
TIPOS_AUDIO = {"musica", "voz", "efeito"}


def _avisar(msg: str) -> None:
    print(f"aviso: {msg}", file=sys.stderr)


def _conferir_chaves(dados: dict, permitidas: set[str], onde: str) -> None:
    for chave in dados:
        if chave not in permitidas and not chave.startswith("_"):
            _avisar(f"chave desconhecida {chave!r} em {onde} (será ignorada)")


@dataclass
class Saida:
    arquivo: str
    largura: int
    altura: int
    fps: int
    preset: str
    crf: int
    normalizar_audio: bool
    lufs: float
    cor_fundo: str
    audio_kbps: int


@dataclass
class Clipe:
    arquivo: str
    info: InfoMidia
    inicio: float            # trecho do arquivo original
    fim: float
    velocidade: float
    duracao: float           # duração no vídeo final (múltiplo exato de 1 quadro)
    enquadrar: str
    ancora: tuple[float, float]
    zoom_de: float
    zoom_para: float
    recorte: tuple[float, float, float, float] | None   # x, y, largura, altura (frações)
    girar: int
    espelhar: bool
    reverso: bool
    cor: dict
    filtros: list[str]
    lut: str | None
    volume: float
    mudo: bool
    fade_entrada: float
    fade_saida: float
    congelar: float
    transicao: tuple[str, float] | None   # (nome no xfade, duração) para o PRÓXIMO clipe
    rotulo: str = ""


@dataclass
class Audio:
    arquivo: str
    info: InfoMidia
    tipo: str
    em: float
    inicio: float
    fim: float | None
    ate: float | None
    volume: float
    repetir: bool
    fade_entrada: float
    fade_saida: float
    abaixar_com_voz: bool


@dataclass
class Sobreposicao:
    arquivo: str
    info: InfoMidia
    em: float
    ate: float | None
    inicio: float
    posicao: tuple[float, float, bool]     # (fx, fy, eh_nome) — ver util.ancora
    largura: float | None
    altura: float | None
    margem: float
    opacidade: float
    fade: float
    redondo: bool
    chroma: str | None
    volume: float


@dataclass
class Texto:
    texto: str
    em: float
    ate: float | None
    posicao: tuple[float, float]
    tamanho: float
    fonte: str
    negrito: bool
    italico: bool
    cor: str
    contorno: float
    cor_contorno: str
    sombra: float
    caixa: str | None
    fade: float
    animacao: str | None
    rotacao: float


@dataclass
class Legendas:
    itens: list[tuple[float, float, str]]
    estilo: dict


@dataclass
class Projeto:
    caminho: str
    base: str
    saida: Saida
    clipes: list[Clipe]
    audios: list[Audio] = field(default_factory=list)
    sobreposicoes: list[Sobreposicao] = field(default_factory=list)
    textos: list[Texto] = field(default_factory=list)
    legendas: Legendas | None = None
    pastas_fontes: list[str] = field(default_factory=list)

    @property
    def duracao(self) -> float:
        total = 0.0
        for c in self.clipes:
            total += c.duracao
            if c.transicao:
                total -= c.transicao[1]
        return total


# --------------------------------------------------------------------------- leitura

def carregar(caminho: str) -> Projeto:
    caminho = os.path.abspath(caminho)
    try:
        with open(caminho, encoding="utf-8") as f:
            dados = json.load(f)
    except FileNotFoundError:
        raise ErroProjeto(f"projeto não encontrado: {caminho}") from None
    except json.JSONDecodeError as e:
        raise ErroProjeto(f"JSON inválido em {caminho}, linha {e.lineno}, coluna {e.colno}: {e.msg}") from None
    return de_dict(dados, caminho)


def de_dict(dados: dict, caminho: str) -> Projeto:
    if not isinstance(dados, dict):
        raise ErroProjeto("o projeto precisa ser um objeto JSON { ... }")
    _conferir_chaves(dados, {"saida", "clipes", "audios", "sobreposicoes", "textos",
                             "legendas", "fontes"}, "projeto")
    base = os.path.dirname(os.path.abspath(caminho))

    def arq(valor, onde):
        if not isinstance(valor, str) or not valor:
            raise ErroProjeto(f"{onde}.arquivo: falta o caminho do arquivo")
        return os.path.normpath(os.path.join(base, os.path.expanduser(valor)))

    saida = _ler_saida(dados.get("saida", {}), base, caminho)

    clipes_dados = dados.get("clipes")
    if not clipes_dados or not isinstance(clipes_dados, list):
        raise ErroProjeto("o projeto precisa de uma lista \"clipes\" com pelo menos um clipe")
    clipes = [_ler_clipe(c, i, saida, arq) for i, c in enumerate(clipes_dados)]
    if clipes[-1].transicao:
        _avisar("o último clipe tem \"transicao\", mas não há próximo clipe (ignorada)")
        clipes[-1].transicao = None
    for i, c in enumerate(clipes[:-1]):
        if c.transicao:
            d = c.transicao[1]
            prox = clipes[i + 1]
            if d >= c.duracao or d >= prox.duracao:
                raise ErroProjeto(
                    f"clipes[{i}].transicao: {d:.2f}s é longa demais para clipes de "
                    f"{c.duracao:.2f}s e {prox.duracao:.2f}s")

    projeto = Projeto(caminho=caminho, base=base, saida=saida, clipes=clipes)
    projeto.audios = [_ler_audio(a, i, arq) for i, a in enumerate(dados.get("audios", []))]
    projeto.sobreposicoes = [_ler_sobreposicao(s, i, arq)
                             for i, s in enumerate(dados.get("sobreposicoes", []))]
    projeto.textos = [_ler_texto(t, i) for i, t in enumerate(dados.get("textos", []))]
    if dados.get("legendas"):
        projeto.legendas = _ler_legendas(dados["legendas"], arq)
    fontes = dados.get("fontes", [])
    if isinstance(fontes, str):
        fontes = [fontes]
    for p in fontes:
        pasta = os.path.normpath(os.path.join(base, os.path.expanduser(p)))
        if not os.path.isdir(pasta):
            raise ErroProjeto(f"fontes: pasta não encontrada: {pasta}")
        projeto.pastas_fontes.append(pasta)
    return projeto


def _ler_saida(s: dict, base: str, caminho_projeto: str) -> Saida:
    _conferir_chaves(s, {"arquivo", "formato", "largura", "altura", "fps", "qualidade",
                         "normalizar_audio", "lufs", "cor_fundo", "audio_kbps"}, "saida")
    formato = s.get("formato", "vertical")
    if formato not in FORMATOS:
        raise ErroProjeto(f"saida.formato: {formato!r} não existe. Use {', '.join(FORMATOS)}")
    largura, altura = FORMATOS[formato]
    largura = int(numero(s.get("largura", largura), "saida.largura", 16, 7680))
    altura = int(numero(s.get("altura", altura), "saida.altura", 16, 7680))
    largura -= largura % 2
    altura -= altura % 2
    qualidade = s.get("qualidade", "alta")
    if qualidade not in QUALIDADES:
        raise ErroProjeto(f"saida.qualidade: {qualidade!r} não existe. Use {', '.join(QUALIDADES)}")
    preset, crf = QUALIDADES[qualidade]
    nome = os.path.splitext(os.path.basename(caminho_projeto))[0] + ".mp4"
    arquivo = s.get("arquivo", os.path.join("saida", nome))
    cor_fundo = s.get("cor_fundo", "preto")
    cor_ff(cor_fundo, "saida.cor_fundo")
    return Saida(
        arquivo=os.path.normpath(os.path.join(base, os.path.expanduser(arquivo))),
        largura=largura, altura=altura,
        fps=int(numero(s.get("fps", 30), "saida.fps", 1, 120)),
        preset=preset, crf=crf,
        normalizar_audio=bool(s.get("normalizar_audio", True)),
        lufs=numero(s.get("lufs", -14), "saida.lufs", -40, -5),
        cor_fundo=cor_fundo,
        audio_kbps=int(numero(s.get("audio_kbps", 192), "saida.audio_kbps", 64, 512)),
    )


def _fade(d: dict, onde: str) -> tuple[float, float]:
    geral = d.get("fade", 0)
    entrada = tempo(d.get("fade_entrada", geral), f"{onde}.fade_entrada") or 0.0
    saida = tempo(d.get("fade_saida", geral), f"{onde}.fade_saida") or 0.0
    return max(0.0, entrada), max(0.0, saida)


def _ler_clipe(c, i: int, saida: Saida, arq) -> Clipe:
    onde = f"clipes[{i}]"
    if isinstance(c, str):
        c = {"arquivo": c}
    if not isinstance(c, dict):
        raise ErroProjeto(f"{onde}: esperava um objeto {{\"arquivo\": ...}}")
    _conferir_chaves(c, {"arquivo", "inicio", "fim", "duracao", "velocidade", "enquadrar",
                         "ancora", "zoom", "recorte", "girar", "espelhar", "reverso", "cor",
                         "filtro", "lut", "volume", "mudo", "fade", "fade_entrada",
                         "fade_saida", "congelar", "transicao", "rotulo"}, onde)
    caminho = arq(c.get("arquivo"), onde)
    info = sondar(caminho)
    if not info.tem_video:
        raise ErroProjeto(f"{onde}: {caminho} não tem imagem (para áudio use \"audios\")")
    fps = saida.fps

    velocidade = numero(c.get("velocidade", 1), f"{onde}.velocidade", 0.1, 10)
    if info.eh_imagem:
        inicio = 0.0
        fim = tempo(c.get("duracao", 3), f"{onde}.duracao")
        velocidade = 1.0
    else:
        inicio = tempo(c.get("inicio", 0), f"{onde}.inicio") or 0.0
        fim = tempo(c.get("fim"), f"{onde}.fim")
        if fim is None:
            fim = info.duracao
            if c.get("duracao") is not None:
                fim = inicio + tempo(c["duracao"], f"{onde}.duracao") * velocidade
        if fim > info.duracao + 0.05:
            _avisar(f"{onde}.fim ({fim:.2f}s) passa do fim do arquivo ({info.duracao:.2f}s); "
                    "o último quadro vai ficar parado")
        if inicio >= info.duracao:
            raise ErroProjeto(f"{onde}.inicio ({inicio:.2f}s) depois do fim do arquivo ({info.duracao:.2f}s)")
    if fim <= inicio:
        raise ErroProjeto(f"{onde}: o fim ({fim:.2f}s) precisa ser depois do início ({inicio:.2f}s)")

    congelar = max(0.0, tempo(c.get("congelar", 0), f"{onde}.congelar") or 0.0)
    quadros = max(1, round(((fim - inicio) / velocidade + congelar) * fps))
    duracao = quadros / fps

    enquadrar = c.get("enquadrar", "preencher")
    if enquadrar not in ENQUADRAMENTOS:
        raise ErroProjeto(f"{onde}.enquadrar: {enquadrar!r} não existe. Use {', '.join(sorted(ENQUADRAMENTOS))}")

    zoom = c.get("zoom", 1)
    if isinstance(zoom, dict):
        zoom_de = numero(zoom.get("de", 1), f"{onde}.zoom.de", 1, 5)
        zoom_para = numero(zoom.get("para", zoom_de), f"{onde}.zoom.para", 1, 5)
    else:
        zoom_de = zoom_para = numero(zoom, f"{onde}.zoom", 1, 5)

    recorte = c.get("recorte")
    if recorte is not None:
        if not (isinstance(recorte, (list, tuple)) and len(recorte) == 4):
            raise ErroProjeto(f"{onde}.recorte: use [x, y, largura, altura] em frações (0 a 1)")
        rx, ry, rw, rh = (numero(v, f"{onde}.recorte", 0, 1) for v in recorte)
        if rw <= 0 or rh <= 0 or rx + rw > 1.0001 or ry + rh > 1.0001:
            raise ErroProjeto(f"{onde}.recorte: o retângulo sai da imagem")
        recorte = (rx, ry, rw, rh)

    girar = int(numero(c.get("girar", 0), f"{onde}.girar"))
    if girar % 360 not in (0, 90, 180, 270):
        raise ErroProjeto(f"{onde}.girar: use 0, 90, 180 ou 270")

    cor = c.get("cor", {})
    if not isinstance(cor, dict):
        raise ErroProjeto(f"{onde}.cor: use {{\"brilho\": 0.05, \"contraste\": 1.1, \"saturacao\": 1.2}}")
    _conferir_chaves(cor, {"brilho", "contraste", "saturacao", "gama"}, f"{onde}.cor")
    cor = {
        "brilho": numero(cor.get("brilho", 0), f"{onde}.cor.brilho", -1, 1),
        "contraste": numero(cor.get("contraste", 1), f"{onde}.cor.contraste", 0, 3),
        "saturacao": numero(cor.get("saturacao", 1), f"{onde}.cor.saturacao", 0, 3),
        "gama": numero(cor.get("gama", 1), f"{onde}.cor.gama", 0.1, 10),
    }

    filtros = c.get("filtro", [])
    if isinstance(filtros, str):
        filtros = [filtros]
    for f in filtros:
        if f not in FILTROS:
            raise ErroProjeto(f"{onde}.filtro: {f!r} não existe. Use {', '.join(sorted(FILTROS))}")

    lut = c.get("lut")
    if lut:
        lut = arq(lut, f"{onde}.lut")
        if not os.path.isfile(lut):
            raise ErroProjeto(f"{onde}.lut: arquivo não encontrado: {lut}")

    fade_entrada, fade_saida = _fade(c, onde)
    if fade_entrada + fade_saida > duracao:
        raise ErroProjeto(f"{onde}: os fades somam mais que a duração do clipe ({duracao:.2f}s)")

    transicao = c.get("transicao")
    if transicao:
        if isinstance(transicao, str):
            transicao = {"tipo": transicao}
        _conferir_chaves(transicao, {"tipo", "duracao"}, f"{onde}.transicao")
        tipo = transicao.get("tipo", "dissolver")
        if tipo in ("corte", "nenhuma"):
            transicao = None
        else:
            xf = TRANSICOES.get(tipo, tipo if tipo in XFADE_CRU else None)
            if xf is None:
                raise ErroProjeto(f"{onde}.transicao: {tipo!r} não existe. Use {', '.join(TRANSICOES)}")
            padrao = 0.2 if tipo == "flash" else 0.5
            d = tempo(transicao.get("duracao", padrao), f"{onde}.transicao.duracao")
            d = max(1, round(d * fps)) / fps
            transicao = (xf, d)

    fx, fy, eh_nome = ancora(c.get("ancora", "centro"), f"{onde}.ancora")
    return Clipe(
        arquivo=caminho, info=info, inicio=inicio, fim=fim, velocidade=velocidade,
        duracao=duracao, enquadrar=enquadrar, ancora=(fx, fy),
        zoom_de=zoom_de, zoom_para=zoom_para, recorte=recorte, girar=girar % 360,
        espelhar=bool(c.get("espelhar", False)), reverso=bool(c.get("reverso", False)) and not info.eh_imagem,
        cor=cor, filtros=filtros, lut=lut,
        volume=numero(c.get("volume", 1), f"{onde}.volume", 0, 10),
        mudo=bool(c.get("mudo", False)) or not info.tem_audio,
        fade_entrada=fade_entrada, fade_saida=fade_saida, congelar=congelar,
        transicao=transicao, rotulo=str(c.get("rotulo", "")),
    )


def _ler_audio(a, i: int, arq) -> Audio:
    onde = f"audios[{i}]"
    if isinstance(a, str):
        a = {"arquivo": a}
    _conferir_chaves(a, {"arquivo", "tipo", "em", "inicio", "fim", "ate", "volume", "repetir",
                         "fade", "fade_entrada", "fade_saida", "abaixar_com_voz"}, onde)
    caminho = arq(a.get("arquivo"), onde)
    info = sondar(caminho)
    if not info.tem_audio:
        raise ErroProjeto(f"{onde}: {caminho} não tem áudio")
    tipo = a.get("tipo", "musica")
    if tipo not in TIPOS_AUDIO:
        raise ErroProjeto(f"{onde}.tipo: {tipo!r} não existe. Use {', '.join(sorted(TIPOS_AUDIO))}")
    inicio = tempo(a.get("inicio", 0), f"{onde}.inicio") or 0.0
    fim = tempo(a.get("fim"), f"{onde}.fim")
    if fim is not None and fim <= inicio:
        raise ErroProjeto(f"{onde}: o fim precisa ser depois do início")
    em = tempo(a.get("em", 0), f"{onde}.em") or 0.0
    ate = tempo(a.get("ate"), f"{onde}.ate")
    if ate is not None and ate <= em:
        raise ErroProjeto(f"{onde}: \"ate\" precisa ser depois de \"em\"")
    fade_entrada, fade_saida = _fade(a, onde)
    return Audio(
        arquivo=caminho, info=info, tipo=tipo, em=em, inicio=inicio, fim=fim, ate=ate,
        volume=numero(a.get("volume", 0.25 if tipo == "musica" else 1), f"{onde}.volume", 0, 10),
        repetir=bool(a.get("repetir", tipo == "musica")),
        fade_entrada=fade_entrada, fade_saida=fade_saida,
        abaixar_com_voz=bool(a.get("abaixar_com_voz", tipo == "musica")),
    )


def _ler_sobreposicao(s, i: int, arq) -> Sobreposicao:
    onde = f"sobreposicoes[{i}]"
    _conferir_chaves(s, {"arquivo", "em", "ate", "inicio", "posicao", "largura", "altura",
                         "margem", "opacidade", "fade", "redondo", "chroma", "volume"}, onde)
    caminho = arq(s.get("arquivo"), onde)
    info = sondar(caminho)
    if not info.tem_video:
        raise ErroProjeto(f"{onde}: {caminho} não tem imagem")
    em = tempo(s.get("em", 0), f"{onde}.em") or 0.0
    ate = tempo(s.get("ate"), f"{onde}.ate")
    if ate is not None and ate <= em:
        raise ErroProjeto(f"{onde}: \"ate\" precisa ser depois de \"em\"")
    largura = s.get("largura")
    altura = s.get("altura")
    if largura is not None:
        largura = numero(largura, f"{onde}.largura", 0.001)
    if altura is not None:
        altura = numero(altura, f"{onde}.altura", 0.001)
    chroma = s.get("chroma")
    if chroma:
        rgba(chroma, f"{onde}.chroma")
    return Sobreposicao(
        arquivo=caminho, info=info, em=em, ate=ate,
        inicio=tempo(s.get("inicio", 0), f"{onde}.inicio") or 0.0,
        posicao=ancora(s.get("posicao", "centro"), f"{onde}.posicao"),
        largura=largura, altura=altura,
        margem=numero(s.get("margem", 40), f"{onde}.margem", 0),
        opacidade=numero(s.get("opacidade", 1), f"{onde}.opacidade", 0, 1),
        fade=tempo(s.get("fade", 0), f"{onde}.fade") or 0.0,
        redondo=bool(s.get("redondo", False)),
        chroma=chroma or None,
        volume=numero(s.get("volume", 0), f"{onde}.volume", 0, 10),
    )


ESTILO_TEXTO = {
    "posicao": "centro", "tamanho": 90, "fonte": "Inter Black", "negrito": False,
    "italico": False, "cor": "branco", "contorno": 6, "cor_contorno": "preto",
    "sombra": 0, "caixa": None, "fade": 0.25, "animacao": None, "rotacao": 0,
}


def _ler_texto(t, i: int) -> Texto:
    onde = f"textos[{i}]"
    _conferir_chaves(t, {"texto", "em", "ate", *ESTILO_TEXTO}, onde)
    if not isinstance(t.get("texto"), str):
        raise ErroProjeto(f"{onde}.texto: falta o texto")
    e = {**ESTILO_TEXTO, **{k: v for k, v in t.items() if k in ESTILO_TEXTO}}
    em = tempo(t.get("em", 0), f"{onde}.em") or 0.0
    ate = tempo(t.get("ate"), f"{onde}.ate")
    if ate is not None and ate <= em:
        raise ErroProjeto(f"{onde}: \"ate\" precisa ser depois de \"em\"")
    for campo in ("cor", "cor_contorno"):
        rgba(e[campo], f"{onde}.{campo}")
    if e["caixa"]:
        rgba(e["caixa"], f"{onde}.caixa")
    if e["animacao"] not in (None, "pop", "subir", "digitar"):
        raise ErroProjeto(f"{onde}.animacao: use \"pop\", \"subir\", \"digitar\" ou null")
    return Texto(
        texto=t["texto"], em=em, ate=ate, posicao=posicao(e["posicao"], f"{onde}.posicao"),
        tamanho=numero(e["tamanho"], f"{onde}.tamanho", 4, 1000), fonte=str(e["fonte"]),
        negrito=bool(e["negrito"]), italico=bool(e["italico"]), cor=e["cor"],
        contorno=numero(e["contorno"], f"{onde}.contorno", 0, 100), cor_contorno=e["cor_contorno"],
        sombra=numero(e["sombra"], f"{onde}.sombra", 0, 100), caixa=e["caixa"],
        fade=tempo(e["fade"], f"{onde}.fade") or 0.0, animacao=e["animacao"],
        rotacao=numero(e["rotacao"], f"{onde}.rotacao", -360, 360),
    )


ESTILO_LEGENDA = {
    "fonte": "Inter Black", "tamanho": 82, "negrito": False, "cor": "branco",
    "destaque": "amarelo", "contorno": 8, "cor_contorno": "preto", "sombra": 0,
    "caixa": None, "posicao": [0.5, 0.72], "maiusculas": True,
    "palavra_por_palavra": True, "max_palavras": 3, "animacao": "pop",
}


def _ler_legendas(leg, arq) -> Legendas:
    from .legendas import ler_srt  # evita import circular

    if not isinstance(leg, dict):
        raise ErroProjeto("legendas: use {\"itens\": [...]} ou {\"arquivo_srt\": \"...\"}")
    _conferir_chaves(leg, {"itens", "arquivo_srt", "estilo", "deslocamento"}, "legendas")
    itens: list[tuple[float, float, str]] = []
    if leg.get("arquivo_srt"):
        itens += ler_srt(arq(leg["arquivo_srt"], "legendas"))
    for i, item in enumerate(leg.get("itens", [])):
        onde = f"legendas.itens[{i}]"
        _conferir_chaves(item, {"em", "ate", "texto"}, onde)
        em, ate = tempo(item.get("em"), f"{onde}.em"), tempo(item.get("ate"), f"{onde}.ate")
        if em is None or ate is None or ate <= em:
            raise ErroProjeto(f"{onde}: precisa de \"em\" e \"ate\" (ate depois de em)")
        itens.append((em, ate, str(item.get("texto", ""))))
    desloc = tempo(leg.get("deslocamento", 0), "legendas.deslocamento") or 0.0
    itens = sorted((a + desloc, b + desloc, t) for a, b, t in itens)
    estilo_dado = leg.get("estilo", {})
    _conferir_chaves(estilo_dado, set(ESTILO_LEGENDA), "legendas.estilo")
    estilo = {**ESTILO_LEGENDA, **estilo_dado}
    estilo["posicao"] = posicao(estilo["posicao"], "legendas.estilo.posicao")
    for campo in ("cor", "destaque", "cor_contorno"):
        rgba(estilo[campo], f"legendas.estilo.{campo}")
    if estilo["caixa"]:
        rgba(estilo["caixa"], "legendas.estilo.caixa")
    estilo["max_palavras"] = int(numero(estilo["max_palavras"], "legendas.estilo.max_palavras", 1, 50))
    return Legendas(itens=itens, estilo=estilo)
