"""Lê o projeto (JSON), confere tudo e preenche os valores padrão.

A trilha principal são os `clipes`. Todo o resto (`textos`, `legendas`, `audios`,
`sobreposicoes`, `efeitos`) fica na linha do tempo do vídeo FINAL, e cada tempo pode ser:
  - um número/texto ("12.5", "1:02.3")             -> tempo fixo
  - {"clipe": "nome", "mais": 0.3}                  -> preso ao começo de um clipe
  - {"clipe": "nome", "ponto": "fim", "mais": -1}   -> preso ao fim de um clipe
  - {"fala": "buraco negro", "ponto": "fim"}        -> na palavra falada (no vídeo final)
Âncoras acompanham as mudanças: se um clipe cresce, o que está preso a ele anda junto.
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

# Área segura (frações da tela: esquerda, direita, topo, baixo) onde texto não é coberto
# pela interface do aplicativo (botões, título, descrição).
AREAS_SEGURAS = {
    "vertical": (0.06, 0.14, 0.09, 0.20),
    "horizontal": (0.05, 0.05, 0.06, 0.08),
    "quadrado": (0.06, 0.06, 0.06, 0.10),
    "retrato": (0.06, 0.06, 0.06, 0.12),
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
    formato: str = "vertical"
    area_segura: tuple[float, float, float, float] = (0.0, 0.0, 0.0, 0.0)
    tratar_voz: bool = False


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
    preservar_interface: bool = True
    ajustes: list[str] = field(default_factory=list)   # o que o motor mudou (e por quê)
    marcas: list = field(default_factory=list)          # marcas d'água a tirar [(x, y, w, h) frações]
    modo_marca: str = "auto"


@dataclass
class Trecho:
    """Um pedaço da linha do tempo com valor próprio (ex.: volume da música numa fala)."""
    em: float
    ate: float
    volume: float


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
    trechos: list[Trecho] = field(default_factory=list)
    nome: str = ""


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
    animacao: str | None = None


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
class ItemLegenda:
    em: float
    ate: float
    texto: str
    palavras: list[tuple[float, float, str]] | None = None   # tempos reais de cada palavra


@dataclass
class Legendas:
    itens: list[ItemLegenda]
    estilo: dict


@dataclass
class Efeito:
    tipo: str
    em: float
    ate: float
    opcoes: dict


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
    efeitos: list[Efeito] = field(default_factory=list)
    pastas_fontes: list[str] = field(default_factory=list)
    _palavras: list | None = None
    correcoes: dict = field(default_factory=dict)      # correções de transcrição (nomes, palavras)
    graficos: dict | None = None                       # camada animada no Remotion (ver remotion.py)

    @property
    def duracao(self) -> float:
        total = 0.0
        for c in self.clipes:
            total += c.duracao
            if c.transicao:
                total -= c.transicao[1]
        return total

    def linha(self) -> list[tuple[float, float]]:
        """(início, fim) de cada clipe no vídeo final."""
        resultado, t = [], 0.0
        for c in self.clipes:
            resultado.append((t, t + c.duracao))
            t += c.duracao - (c.transicao[1] if c.transicao else 0)
        return resultado

    def estalos_saida(self) -> list[tuple[float, float]]:
        """Estalos/sons secos do áudio dos clipes, no tempo do vídeo final."""
        from . import fala
        resultado = []
        for c, (ini, fim) in zip(self.clipes, self.linha()):
            if c.mudo or c.info.eh_imagem or c.reverso:
                continue
            for t, forca in fala.estalos(c.arquivo):
                if c.inicio <= t < c.fim:
                    resultado.append((round(ini + (t - c.inicio) / c.velocidade, 3), forca))
        return sorted(resultado)

    def palavras_saida(self):
        """Palavras faladas no vídeo final (clipes com som + vozes), com tempo do vídeo final."""
        if self._palavras is not None:
            return self._palavras
        from . import fala
        from .transcricao import Palavra
        palavras = []
        for c, (ini, fim) in zip(self.clipes, self.linha()):
            if c.mudo or c.volume == 0 or c.reverso or c.info.eh_imagem:
                continue
            m = fala.mapa(c.arquivo)
            if not m:
                continue
            for p in m.palavras_confiaveis():
                dentro = min(p.fim, c.fim) - max(p.inicio, c.inicio)
                if dentro >= 0.5 * (p.fim - p.inicio) or dentro >= 0.15:
                    a = ini + (p.inicio - c.inicio) / c.velocidade
                    b = min(fim, ini + (p.fim - c.inicio) / c.velocidade)
                    if a < fim:
                        palavras.append(Palavra(p.texto, round(max(ini, a), 3), round(b, 3), p.prob))
        for au in self.audios:
            if au.tipo != "voz":
                continue
            m = fala.mapa(au.arquivo)
            if not m:
                continue
            fim_fonte = au.fim if au.fim is not None else au.info.duracao
            for p in m.palavras_confiaveis():
                if au.inicio <= p.inicio < fim_fonte:
                    a = au.em + p.inicio - au.inicio
                    if au.ate is None or a < au.ate:
                        palavras.append(Palavra(p.texto, round(a, 3), round(au.em + p.fim - au.inicio, 3), p.prob))
        palavras.sort(key=lambda p: p.inicio)
        self._palavras = palavras
        return palavras


# --------------------------------------------------------------------------- âncoras de tempo

class Tempos:
    """Resolve tempos fixos e âncoras (clipe/fala) para segundos do vídeo final."""

    def __init__(self, projeto: Projeto):
        self.p = projeto
        self._linha = projeto.linha()
        self._por_nome: dict[str, int] = {}
        for i, c in enumerate(projeto.clipes):
            if c.rotulo:
                if c.rotulo in self._por_nome:
                    _avisar(f"dois clipes com o nome {c.rotulo!r}; âncoras usam o primeiro")
                else:
                    self._por_nome[c.rotulo] = i

    def clipe(self, ref, campo: str) -> int:
        if isinstance(ref, int) and not isinstance(ref, bool):
            if 0 <= ref < len(self.p.clipes):
                return ref
        elif isinstance(ref, str) and ref in self._por_nome:
            return self._por_nome[ref]
        nomes = ", ".join(repr(n) for n in self._por_nome) or "(nenhum clipe tem \"rotulo\")"
        raise ErroProjeto(f"{campo}: clipe {ref!r} não existe. Nomes: {nomes}")

    def __call__(self, valor, campo: str, padrao=None):
        if valor is None:
            return padrao
        if not isinstance(valor, dict):
            return tempo(valor, campo)
        _conferir_chaves(valor, {"clipe", "fala", "ponto", "mais", "ocorrencia", "depois_de", "estalo",
                                 "janela"}, campo)
        mais = tempo(valor.get("mais", 0), f"{campo}.mais") or 0.0
        ponto = valor.get("ponto", "inicio")
        if ponto not in ("inicio", "fim"):
            raise ErroProjeto(f"{campo}.ponto: use \"inicio\" ou \"fim\"")
        if valor.get("estalo"):
            depois = self(valor.get("depois_de"), f"{campo}.depois_de", 0.0)
            janela = tempo(valor.get("janela", 1.5), f"{campo}.janela")
            candidatos = [(forca, t) for t, forca in self.p.estalos_saida() if depois <= t <= depois + janela]
            if not candidatos:
                raise ErroProjeto(f"{campo}: não achei estalo/som seco entre {depois:.2f}s e "
                                  f"{depois + janela:.2f}s do vídeo final")
            return round(max(candidatos)[1] + mais, 3)
        if "fala" in valor:
            from .transcricao import achar_frase
            palavras = self.p.palavras_saida()
            depois = tempo(valor.get("depois_de", -1), f"{campo}.depois_de")
            limite = None
            if "clipe" in valor:
                ini, fim = self._linha[self.clipe(valor["clipe"], campo)]
                depois, limite = max(depois, ini - 0.05), fim
            achado = achar_frase(palavras, str(valor["fala"]), depois,
                                 int(valor.get("ocorrencia", 1)))
            if achado is None or (limite is not None and palavras[achado[0]].inicio > limite):
                if not palavras:
                    raise ErroProjeto(f"{campo}: âncora na fala {valor['fala']!r}, mas não há fala "
                                      "transcrita no vídeo (a transcrição está instalada?)")
                raise ErroProjeto(f"{campo}: não achei a fala {valor['fala']!r} no vídeo final. "
                                  "Veja as falas com: python3 -m motor_edicao falas <projeto>")
            i, j = achado
            t = palavras[i].inicio if ponto == "inicio" else palavras[j].fim
        elif "clipe" in valor:
            ini, fim = self._linha[self.clipe(valor["clipe"], campo)]
            t = ini if ponto == "inicio" else fim
        else:
            raise ErroProjeto(f"{campo}: âncora precisa de \"clipe\" ou \"fala\"")
        return round(t + mais, 3)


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
    base = os.path.dirname(os.path.abspath(caminho))
    if dados.get("estilo"):
        from .estilo import aplicar_estilo
        dados = aplicar_estilo(dados, base)
    _conferir_chaves(dados, {"saida", "clipes", "audios", "sobreposicoes", "textos",
                             "legendas", "efeitos", "fontes", "estilo", "graficos"}, "projeto")
    g = dados.get("graficos")
    if isinstance(g, dict) and g.get("sons"):
        # cada coisa que aparece ganha um som discreto no mesmo instante
        sons = [{"som": "whoosh", "em": c["em"], "volume": 0.3, "duracao": 0.5} for c in g.get("cenas", [])]
        sons += [{"som": "pop", "em": c["em"], "volume": 0.35} for c in g.get("cartoes", [])]
        sons += [{"som": "pop", "em": it["em"], "volume": 0.25} for c in g.get("cartoes", [])
                 for it in c.get("itens", []) if isinstance(it, dict) and "em" in it]
        sons += [{"som": "whoosh", "em": a["em"], "volume": 0.25, "duracao": 0.45} for a in g.get("atras", [])]
        dados = {**dados, "audios": list(dados.get("audios", [])) + sons}
    # sobreposição com "som": vira um efeito sonoro no mesmo instante em que ela aparece
    extras = [{"som": s["som"], "em": s.get("em", 0), "volume": s.get("volume_som", 0.5)}
              for s in dados.get("sobreposicoes", []) if isinstance(s, dict) and s.get("som")]
    if extras:
        dados = {**dados, "audios": list(dados.get("audios", [])) + extras}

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
    t = Tempos(projeto)
    audios = dados.get("audios", [])
    # vozes primeiro: as palavras delas podem servir de âncora para o resto
    projeto.audios = [_ler_audio(a, i, arq, t) for i, a in enumerate(audios)
                      if isinstance(a, dict) and a.get("tipo") == "voz"]
    projeto._palavras = None
    projeto.audios += [_ler_audio(a, i, arq, t) for i, a in enumerate(audios)
                       if not (isinstance(a, dict) and a.get("tipo") == "voz")]
    projeto.sobreposicoes = [_ler_sobreposicao(s, i, arq, t)
                             for i, s in enumerate(dados.get("sobreposicoes", []))]
    projeto.textos = [_ler_texto(x, i, t) for i, x in enumerate(dados.get("textos", []))]
    if dados.get("legendas"):
        projeto.legendas = _ler_legendas(dados["legendas"], arq, t, projeto)
    if dados.get("efeitos"):
        from .efeitos import ler_efeito
        projeto.efeitos = [ler_efeito(e, i, t, projeto) for i, e in enumerate(dados["efeitos"])]
    if dados.get("graficos"):
        projeto.graficos = _resolver_tempos(dados["graficos"], t, "graficos")
        if not projeto.correcoes and isinstance(dados.get("legendas"), dict):
            projeto.correcoes = dict(dados["legendas"].get("correcoes", {}))
    fontes = dados.get("fontes", [])
    if isinstance(fontes, str):
        fontes = [fontes]
    for p in fontes:
        pasta = os.path.normpath(os.path.join(base, os.path.expanduser(p)))
        if not os.path.isdir(pasta):
            raise ErroProjeto(f"fontes: pasta não encontrada: {pasta}")
        projeto.pastas_fontes.append(pasta)
    return projeto


def _resolver_tempos(obj, t: "Tempos", onde: str):
    """Resolve âncoras em qualquer profundidade (chaves em/ate e listas realces)."""
    if isinstance(obj, dict):
        r = {}
        for k, v in obj.items():
            if k in ("em", "ate"):
                r[k] = t(v, f"{onde}.{k}")
            elif k == "realces":
                r[k] = [t(x, f"{onde}.realces") for x in v]
            elif not k.startswith("_"):
                r[k] = _resolver_tempos(v, t, f"{onde}.{k}")
        if "em" in r and "ate" not in r and onde.split(".")[-1].split("[")[0] in ("cartoes", "cenas", "atras"):
            r["ate"] = t.p.duracao
        return r
    if isinstance(obj, list):
        return [_resolver_tempos(v, t, f"{onde}[{i}]") for i, v in enumerate(obj)]
    return obj


def _ler_saida(s: dict, base: str, caminho_projeto: str) -> Saida:
    _conferir_chaves(s, {"arquivo", "formato", "largura", "altura", "fps", "qualidade",
                         "normalizar_audio", "lufs", "cor_fundo", "audio_kbps", "area_segura",
                         "tratar_voz"}, "saida")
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
    pronto = os.path.join(os.path.dirname(base), "video_pronto")
    padrao = os.path.join("..", "video_pronto", nome) if os.path.basename(base) == "projetos" and os.path.isdir(pronto) \
        else os.path.join("saida", nome)
    arquivo = s.get("arquivo", padrao)
    cor_fundo = s.get("cor_fundo", "preto")
    cor_ff(cor_fundo, "saida.cor_fundo")
    area = s.get("area_segura", True)
    if area is True:
        area = AREAS_SEGURAS[formato]
    elif area is False:
        area = (0.02, 0.02, 0.02, 0.02)
    elif isinstance(area, (list, tuple)) and len(area) == 4:
        area = tuple(numero(v, "saida.area_segura", 0, 0.45) for v in area)
    else:
        raise ErroProjeto("saida.area_segura: use true, false ou [esquerda, direita, topo, baixo] em frações")
    return Saida(
        arquivo=os.path.normpath(os.path.join(base, os.path.expanduser(arquivo))),
        largura=largura, altura=altura,
        fps=int(numero(s.get("fps", 30), "saida.fps", 1, 120)),
        preset=preset, crf=crf,
        normalizar_audio=bool(s.get("normalizar_audio", True)),
        lufs=numero(s.get("lufs", -14), "saida.lufs", -40, -5),
        cor_fundo=cor_fundo,
        audio_kbps=int(numero(s.get("audio_kbps", 192), "saida.audio_kbps", 64, 512)),
        formato=formato, area_segura=area, tratar_voz=bool(s.get("tratar_voz", False)),
    )


def _fade(d: dict, onde: str) -> tuple[float, float]:
    geral = d.get("fade", 0)
    entrada = tempo(d.get("fade_entrada", geral), f"{onde}.fade_entrada") or 0.0
    saida = tempo(d.get("fade_saida", geral), f"{onde}.fade_saida") or 0.0
    return max(0.0, entrada), max(0.0, saida)


CHAVES_CLIPE = {"arquivo", "inicio", "fim", "duracao", "velocidade", "enquadrar", "ancora", "zoom",
                "recorte", "girar", "espelhar", "reverso", "cor", "filtro", "lut", "volume", "mudo",
                "fade", "fade_entrada", "fade_saida", "congelar", "transicao", "rotulo", "id",
                "de_fala", "ate_fala", "depois_de", "respeitar_fala", "respeitar_cenas", "segurar", "antecipar",
                "preservar_interface", "marca_dagua"}


def _ler_clipe(c, i: int, saida: Saida, arq) -> Clipe:
    onde = f"clipes[{i}]"
    if isinstance(c, str):
        c = {"arquivo": c}
    if not isinstance(c, dict):
        raise ErroProjeto(f"{onde}: esperava um objeto {{\"arquivo\": ...}}")
    _conferir_chaves(c, CHAVES_CLIPE, onde)
    caminho = arq(c.get("arquivo"), onde)
    info = sondar(caminho)
    if not info.tem_video:
        raise ErroProjeto(f"{onde}: {caminho} não tem imagem (para áudio use \"audios\")")
    fps = saida.fps
    ajustes: list[str] = []
    mudo = bool(c.get("mudo", False)) or not info.tem_audio

    velocidade = numero(c.get("velocidade", 1), f"{onde}.velocidade", 0.1, 10)
    congelar = max(0.0, tempo(c.get("congelar", 0), f"{onde}.congelar") or 0.0)
    segurar = tempo(c.get("segurar", 0), f"{onde}.segurar") or 0.0
    antecipar = tempo(c.get("antecipar", 0), f"{onde}.antecipar") or 0.0
    if info.eh_imagem:
        inicio = 0.0
        fim = (tempo(c.get("duracao", 3), f"{onde}.duracao") or 3.0) + segurar
        velocidade = 1.0
    else:
        mapa = None
        respeitar = bool(c.get("respeitar_fala", True)) and not mudo
        if c.get("de_fala") or c.get("ate_fala") or respeitar:
            from . import fala
            mapa = fala.mapa(caminho)
        inicio = tempo(c.get("inicio", 0), f"{onde}.inicio") or 0.0
        fim = tempo(c.get("fim"), f"{onde}.fim")
        de_fala_ok = False
        if c.get("de_fala") or c.get("ate_fala"):
            if mapa is None or not mapa.palavras:
                raise ErroProjeto(f"{onde}: \"de_fala\"/\"ate_fala\" precisam da transcrição "
                                  "(python3 -m motor_edicao instalar-transcricao)")
            depois = tempo(c.get("depois_de", -1), f"{onde}.depois_de")
            frase = c.get("de_fala") or c.get("ate_fala")
            a, b, achado = mapa.trecho_da_frase(frase, depois, ate_frase=c.get("ate_fala")
                                                if c.get("de_fala") else None)
            if c.get("de_fala"):
                inicio = a
            if c.get("ate_fala") or fim is None:
                fim = b
            de_fala_ok = True
            ajustes.append(f"trecho pela fala: \"{achado}\"")
        if fim is None:
            fim = info.duracao
            if c.get("duracao") is not None:
                fim = inicio + tempo(c["duracao"], f"{onde}.duracao") * velocidade
        if inicio >= info.duracao:
            raise ErroProjeto(f"{onde}.inicio ({inicio:.2f}s) depois do fim do arquivo ({info.duracao:.2f}s)")
        if antecipar:
            inicio = max(0.0, inicio - antecipar)
            ajustes.append(f"antecipado {antecipar:g}s")
        if segurar:
            fim += segurar
            ajustes.append(f"segurado mais {segurar:g}s")
        if respeitar and mapa is not None and (not de_fala_ok or antecipar or segurar):
            if inicio > 0.05:
                novo, motivo = mapa.ajustar_corte(inicio, "inicio", maximo=fim - 0.3)
                if motivo:
                    ajustes.append(f"início {motivo}")
                    inicio = novo
            if fim < info.duracao - 0.05:
                novo, motivo = mapa.ajustar_corte(fim, "fim", minimo=inicio + 0.3)
                if motivo:
                    ajustes.append(f"fim {motivo}")
                    fim = novo
        if c.get("respeitar_cenas", True) and not info.eh_imagem:
            from .cenas import ajustar_a_cena
            inicio, fim, extra = ajustar_a_cena(caminho, inicio, fim, fala=mapa if respeitar else None)
            ajustes += extra
        if fim > info.duracao + 0.05:
            extra = fim - info.duracao
            congelar += extra
            fim = info.duracao
            ajustes.append(f"o arquivo acaba antes: último quadro parado por {extra:.2f}s")
    if fim <= inicio:
        raise ErroProjeto(f"{onde}: o fim ({fim:.2f}s) precisa ser depois do início ({inicio:.2f}s)")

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

    marcas, modo_marca = [], "auto"
    marca = c.get("marca_dagua")
    if marca:
        if isinstance(marca, dict):
            modo_marca = marca.get("modo", "auto")
            if modo_marca not in ("auto", "recortar", "apagar"):
                raise ErroProjeto(f"{onde}.marca_dagua.modo: use \"auto\", \"recortar\" ou \"apagar\"")
            marca = marca.get("caixas", "auto")
        if marca == "auto":
            from .marca_dagua import detectar
            marcas = detectar(caminho, info.largura, info.altura)
            ajustes.append(f"marca d'água: {len(marcas)} encontrada(s)" if marcas else
                           "marca d'água: nenhuma encontrada")
        else:
            caixas = marca if marca and isinstance(marca[0], (list, tuple)) else [marca]
            for cx in caixas:
                if not (isinstance(cx, (list, tuple)) and len(cx) == 4):
                    raise ErroProjeto(f"{onde}.marca_dagua: use \"auto\" ou [x, y, largura, altura] em frações")
                marcas.append(tuple(numero(v, f"{onde}.marca_dagua", 0, 1) for v in cx))
    fx, fy, _ = ancora(c.get("ancora", "centro"), f"{onde}.ancora")
    return Clipe(
        arquivo=caminho, info=info, inicio=round(inicio, 3), fim=round(fim, 3), velocidade=velocidade,
        duracao=duracao, enquadrar=enquadrar, ancora=(fx, fy),
        zoom_de=zoom_de, zoom_para=zoom_para, recorte=recorte, girar=girar % 360,
        espelhar=bool(c.get("espelhar", False)), reverso=bool(c.get("reverso", False)) and not info.eh_imagem,
        cor=cor, filtros=filtros, lut=lut,
        volume=numero(c.get("volume", 1), f"{onde}.volume", 0, 10),
        mudo=mudo,
        fade_entrada=fade_entrada, fade_saida=fade_saida, congelar=congelar,
        transicao=transicao, rotulo=str(c.get("rotulo", c.get("id", ""))),
        preservar_interface=bool(c.get("preservar_interface", True)),
        ajustes=ajustes, marcas=marcas, modo_marca=modo_marca,
    )


def _ler_audio(a, i: int, arq, t: Tempos) -> Audio:
    onde = f"audios[{i}]"
    if isinstance(a, str):
        a = {"arquivo": a}
    _conferir_chaves(a, {"arquivo", "som", "trilha", "tipo", "em", "inicio", "fim", "ate", "volume", "repetir",
                         "fade", "fade_entrada", "fade_saida", "abaixar_com_voz", "trechos", "nome",
                         "intensidade", "duracao"}, onde)
    if a.get("som"):
        from .sons import arquivo_som
        caminho = arquivo_som(str(a["som"]), a, onde)
        tipo_padrao = "efeito"
    elif a.get("trilha"):
        from .musica import arquivo_trilha
        opcoes = a["trilha"] if isinstance(a["trilha"], dict) else {"clima": str(a["trilha"])}
        caminho = arquivo_trilha(opcoes, t.p.duracao, f"{onde}.trilha")
        tipo_padrao = "musica"
    else:
        caminho = arq(a.get("arquivo"), onde)
        tipo_padrao = "musica"
    info = sondar(caminho)
    if not info.tem_audio:
        raise ErroProjeto(f"{onde}: {caminho} não tem áudio")
    tipo = a.get("tipo", tipo_padrao)
    if tipo not in TIPOS_AUDIO:
        raise ErroProjeto(f"{onde}.tipo: {tipo!r} não existe. Use {', '.join(sorted(TIPOS_AUDIO))}")
    inicio = tempo(a.get("inicio", 0), f"{onde}.inicio") or 0.0
    fim = tempo(a.get("fim"), f"{onde}.fim")
    if fim is not None and fim <= inicio:
        raise ErroProjeto(f"{onde}: o fim precisa ser depois do início")
    em = t(a.get("em", 0), f"{onde}.em", 0.0)
    ate = t(a.get("ate"), f"{onde}.ate")
    if ate is not None and ate <= em:
        raise ErroProjeto(f"{onde}: \"ate\" precisa ser depois de \"em\"")
    fade_entrada, fade_saida = _fade(a, onde)
    volume = numero(a.get("volume", 0.25 if tipo == "musica" else 1), f"{onde}.volume", 0, 10)
    trechos = []
    for k, tr in enumerate(a.get("trechos", [])):
        o = f"{onde}.trechos[{k}]"
        _conferir_chaves(tr, {"em", "ate", "volume"}, o)
        te, ta = t(tr.get("em"), f"{o}.em"), t(tr.get("ate"), f"{o}.ate")
        if te is None or ta is None or ta <= te:
            raise ErroProjeto(f"{o}: precisa de \"em\" e \"ate\" (ate depois de em)")
        trechos.append(Trecho(te, ta, numero(tr.get("volume", volume), f"{o}.volume", 0, 10)))
    return Audio(
        arquivo=caminho, info=info, tipo=tipo, em=em, inicio=inicio, fim=fim, ate=ate,
        volume=volume, repetir=bool(a.get("repetir", tipo == "musica")),
        fade_entrada=fade_entrada, fade_saida=fade_saida,
        abaixar_com_voz=bool(a.get("abaixar_com_voz", tipo == "musica")),
        trechos=trechos, nome=str(a.get("nome", a.get("som", ""))),
    )


def _ler_sobreposicao(s, i: int, arq, t: Tempos) -> Sobreposicao:
    onde = f"sobreposicoes[{i}]"
    _conferir_chaves(s, {"arquivo", "cartao", "em", "ate", "inicio", "posicao", "largura", "altura",
                         "margem", "opacidade", "fade", "redondo", "chroma", "volume", "animacao", "som",
                         "volume_som"}, onde)
    if s.get("cartao"):
        from .graficos import arquivo_cartao
        caminho = arquivo_cartao(s["cartao"], f"{onde}.cartao")
    else:
        caminho = arq(s.get("arquivo"), onde)
    if s.get("animacao") not in (None, "pop"):
        raise ErroProjeto(f"{onde}.animacao: use \"pop\" ou null")
    info = sondar(caminho)
    if not info.tem_video:
        raise ErroProjeto(f"{onde}: {caminho} não tem imagem")
    em = t(s.get("em", 0), f"{onde}.em", 0.0)
    ate = t(s.get("ate"), f"{onde}.ate")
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
        animacao=s.get("animacao"),
    )


ESTILO_TEXTO = {
    "posicao": "centro", "tamanho": 90, "fonte": "Inter Black", "negrito": False,
    "italico": False, "cor": "branco", "contorno": 6, "cor_contorno": "preto",
    "sombra": 0, "caixa": None, "fade": 0.25, "animacao": None, "rotacao": 0,
}


def _ler_texto(x, i: int, t: Tempos) -> Texto:
    onde = f"textos[{i}]"
    _conferir_chaves(x, {"texto", "em", "ate", *ESTILO_TEXTO}, onde)
    if not isinstance(x.get("texto"), str):
        raise ErroProjeto(f"{onde}.texto: falta o texto")
    e = {**ESTILO_TEXTO, **{k: v for k, v in x.items() if k in ESTILO_TEXTO}}
    em = t(x.get("em", 0), f"{onde}.em", 0.0)
    ate = t(x.get("ate"), f"{onde}.ate")
    if ate is not None and ate <= em:
        raise ErroProjeto(f"{onde}: \"ate\" precisa ser depois de \"em\"")
    for campo in ("cor", "cor_contorno"):
        rgba(e[campo], f"{onde}.{campo}")
    if e["caixa"]:
        rgba(e["caixa"], f"{onde}.caixa")
    if e["animacao"] not in (None, "pop", "subir", "digitar"):
        raise ErroProjeto(f"{onde}.animacao: use \"pop\", \"subir\", \"digitar\" ou null")
    return Texto(
        texto=x["texto"], em=em, ate=ate, posicao=posicao(e["posicao"], f"{onde}.posicao"),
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
    "palavra_por_palavra": True, "max_palavras": 3, "max_caracteres": 22, "max_linhas": 2,
    "animacao": "pop",
}


# Legenda calma, para explicação: frase inteira, sem caixa alta, tarja discreta.
ESTILO_EXPLICACAO = {
    **ESTILO_LEGENDA, "fonte": "Inter", "negrito": True, "tamanho": 60, "contorno": 0,
    "caixa": "#000000A0", "posicao": [0.5, 0.74], "maiusculas": False,
    "palavra_por_palavra": False, "max_palavras": 12, "max_caracteres": 30, "animacao": None,
}


def _ler_legendas(leg, arq, t: Tempos, projeto: Projeto) -> Legendas:
    from .legendas import agrupar_palavras, ler_srt  # evita import circular

    if not isinstance(leg, dict):
        raise ErroProjeto("legendas: use {\"automatico\": true}, {\"itens\": [...]} ou {\"arquivo_srt\": \"...\"}")
    _conferir_chaves(leg, {"itens", "arquivo_srt", "estilo", "deslocamento", "automatico",
                           "correcoes", "ocultar"}, "legendas")
    estilo_dado = leg.get("estilo", {})
    _conferir_chaves(estilo_dado, set(ESTILO_LEGENDA) | {"modelo"}, "legendas.estilo")
    modelo = estilo_dado.get("modelo", "shorts")
    if modelo not in ("shorts", "explicacao"):
        raise ErroProjeto("legendas.estilo.modelo: use \"shorts\" ou \"explicacao\"")
    base_estilo = ESTILO_EXPLICACAO if modelo == "explicacao" else ESTILO_LEGENDA
    estilo = {**base_estilo, **{k: v for k, v in estilo_dado.items() if k != "modelo"}}
    estilo["posicao"] = posicao(estilo["posicao"], "legendas.estilo.posicao")
    for campo in ("cor", "destaque", "cor_contorno"):
        rgba(estilo[campo], f"legendas.estilo.{campo}")
    if estilo["caixa"]:
        rgba(estilo["caixa"], "legendas.estilo.caixa")
    estilo["max_palavras"] = int(numero(estilo["max_palavras"], "legendas.estilo.max_palavras", 1, 50))
    estilo["max_caracteres"] = int(numero(estilo["max_caracteres"], "legendas.estilo.max_caracteres", 4, 200))
    estilo["max_linhas"] = int(numero(estilo["max_linhas"], "legendas.estilo.max_linhas", 1, 4))

    itens: list[ItemLegenda] = []
    desloc = tempo(leg.get("deslocamento", 0), "legendas.deslocamento") or 0.0
    if leg.get("arquivo_srt"):
        itens += [ItemLegenda(a + desloc, b + desloc, x) for a, b, x in ler_srt(arq(leg["arquivo_srt"], "legendas"))]
    for i, item in enumerate(leg.get("itens", [])):
        onde = f"legendas.itens[{i}]"
        _conferir_chaves(item, {"em", "ate", "texto"}, onde)
        em, ate = t(item.get("em"), f"{onde}.em"), t(item.get("ate"), f"{onde}.ate")
        if em is None or ate is None or ate <= em:
            raise ErroProjeto(f"{onde}: precisa de \"em\" e \"ate\" (ate depois de em)")
        itens.append(ItemLegenda(em, ate, str(item.get("texto", ""))))
    if estilo["palavra_por_palavra"]:
        from .legendas import dividir_item
        itens = [bloco for it in itens for bloco in dividir_item(it, estilo)]
    if leg.get("automatico"):
        correcoes = leg.get("correcoes", {})
        if not isinstance(correcoes, dict):
            raise ErroProjeto("legendas.correcoes: use {\"palavra errada\": \"palavra certa\"}")
        projeto.correcoes = dict(correcoes)
        palavras = projeto.palavras_saida()
        if not palavras:
            raise ErroProjeto("legendas.automatico: não encontrei fala transcrita no vídeo "
                              "(a transcrição está instalada? python3 -m motor_edicao instalar-transcricao)")
        ocultar = []
        for k, tr in enumerate(leg.get("ocultar", [])):
            ocultar.append((t(tr.get("em"), f"legendas.ocultar[{k}].em"), t(tr.get("ate"), f"legendas.ocultar[{k}].ate")))
        palavras = [p for p in palavras if not any(a <= p.inicio < b for a, b in ocultar)]
        cortes = [ini for ini, _ in projeto.linha()[1:]]
        itens += agrupar_palavras(palavras, estilo, correcoes, cortes, projeto.duracao)
    itens.sort(key=lambda it: it.em)
    return Legendas(itens=itens, estilo=estilo)
