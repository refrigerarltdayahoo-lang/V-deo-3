"""Funções pequenas usadas pelo motor inteiro: tempos, cores e posições."""

from __future__ import annotations


class ErroProjeto(Exception):
    """Erro no projeto (JSON) com mensagem pronta para mostrar ao usuário."""


def tempo(valor, campo: str = "tempo") -> float | None:
    """Converte 12, 12.5, "12.5", "1:23.5" ou "00:01:23,5" em segundos."""
    if valor is None:
        return None
    if isinstance(valor, bool):
        raise ErroProjeto(f"{campo}: esperava um tempo, veio {valor!r}")
    if isinstance(valor, (int, float)):
        return float(valor)
    if isinstance(valor, str):
        texto = valor.strip().lower().replace(",", ".")
        if texto.endswith("s"):
            texto = texto[:-1]
        try:
            numeros = [float(p) for p in texto.split(":")]
        except ValueError:
            raise ErroProjeto(
                f"{campo}: não entendi o tempo {valor!r} "
                "(use segundos, \"1:23.5\" ou \"00:01:23.5\")"
            ) from None
        total = 0.0
        for n in numeros:
            total = total * 60 + n
        return total
    raise ErroProjeto(f"{campo}: esperava um tempo, veio {valor!r}")


def fmt_tempo(segundos: float) -> str:
    """83.5 -> '1:23.50' (para mostrar na tela)."""
    m, s = divmod(max(0.0, segundos), 60)
    return f"{int(m)}:{s:05.2f}"


CORES = {
    "branco": "FFFFFF", "preto": "000000", "amarelo": "FFE000", "vermelho": "FF2D2D",
    "verde": "2DFF5A", "azul": "2D7BFF", "laranja": "FF8A00", "rosa": "FF4FA3",
    "roxo": "8B5CF6", "ciano": "00E5FF", "cinza": "808080",
    "white": "FFFFFF", "black": "000000", "yellow": "FFE000", "red": "FF2D2D",
    "green": "2DFF5A", "blue": "2D7BFF",
}


def rgba(cor, campo: str = "cor") -> tuple[int, int, int, int]:
    """'#RRGGBB', '#RRGGBBAA' ou nome ('amarelo') -> (r, g, b, opacidade 0-255)."""
    if not isinstance(cor, str):
        raise ErroProjeto(f"{campo}: cor inválida {cor!r}")
    hexa = CORES.get(cor.strip().lower(), cor.strip().lstrip("#"))
    if len(hexa) not in (6, 8):
        raise ErroProjeto(f"{campo}: cor inválida {cor!r} (use \"#FFE000\", \"#000000AA\" ou um nome)")
    try:
        r, g, b = int(hexa[0:2], 16), int(hexa[2:4], 16), int(hexa[4:6], 16)
        a = int(hexa[6:8], 16) if len(hexa) == 8 else 255
    except ValueError:
        raise ErroProjeto(f"{campo}: cor inválida {cor!r}") from None
    return r, g, b, a


def cor_ass(cor, campo: str = "cor") -> str:
    """Cor no formato do ASS (&HAABBGGRR, alfa invertido: 00 = opaco)."""
    r, g, b, a = rgba(cor, campo)
    return f"&H{255 - a:02X}{b:02X}{g:02X}{r:02X}"


def cor_ff(cor, campo: str = "cor") -> str:
    """Cor no formato do ffmpeg (0xRRGGBB@alfa)."""
    r, g, b, a = rgba(cor, campo)
    return f"0x{r:02X}{g:02X}{b:02X}@{a / 255:.3f}"


POSICOES = {
    "centro": (0.5, 0.5), "topo": (0.5, 0.12), "baixo": (0.5, 0.86),
    "esquerda": (0.0, 0.5), "direita": (1.0, 0.5),
    "topo-esquerda": (0.0, 0.0), "topo-direita": (1.0, 0.0),
    "baixo-esquerda": (0.0, 1.0), "baixo-direita": (1.0, 1.0),
}


def posicao(valor, campo: str = "posicao") -> tuple[float, float]:
    """Nome ('topo', 'baixo-direita'...) ou [x, y] em frações da tela (0 a 1)."""
    if isinstance(valor, str):
        chave = valor.strip().lower().replace("_", "-").replace(" ", "-")
        if chave in POSICOES:
            return POSICOES[chave]
        raise ErroProjeto(f"{campo}: posição {valor!r} não existe. Use {', '.join(POSICOES)} ou [x, y]")
    if (isinstance(valor, (list, tuple)) and len(valor) == 2
            and all(isinstance(v, (int, float)) for v in valor)):
        return float(valor[0]), float(valor[1])
    raise ErroProjeto(f"{campo}: posição inválida {valor!r}")


ANCORAS = {
    "centro": (0.5, 0.5), "topo": (0.5, 0.0), "baixo": (0.5, 1.0),
    "esquerda": (0.0, 0.5), "direita": (1.0, 0.5),
    "topo-esquerda": (0.0, 0.0), "topo-direita": (1.0, 0.0),
    "baixo-esquerda": (0.0, 1.0), "baixo-direita": (1.0, 1.0),
}


def ancora(valor, campo: str = "posicao") -> tuple[float, float, bool]:
    """Para imagens/recortes. Nome encosta na borda (com margem); [x, y] é onde fica o CENTRO.

    Devolve (fx, fy, eh_nome).
    """
    if isinstance(valor, str):
        chave = valor.strip().lower().replace("_", "-").replace(" ", "-")
        if chave in ANCORAS:
            return (*ANCORAS[chave], True)
        raise ErroProjeto(f"{campo}: posição {valor!r} não existe. Use {', '.join(ANCORAS)} ou [x, y]")
    fx, fy = posicao(valor, campo)
    return fx, fy, False


def numero(valor, campo: str, minimo: float | None = None, maximo: float | None = None) -> float:
    if isinstance(valor, bool) or not isinstance(valor, (int, float)):
        raise ErroProjeto(f"{campo}: esperava um número, veio {valor!r}")
    if minimo is not None and valor < minimo:
        raise ErroProjeto(f"{campo}: {valor} é menor que o mínimo ({minimo})")
    if maximo is not None and valor > maximo:
        raise ErroProjeto(f"{campo}: {valor} é maior que o máximo ({maximo})")
    return float(valor)


def fn(x: float) -> str:
    """Número curto para o filtro do ffmpeg (sem notação científica)."""
    texto = f"{x:.6f}".rstrip("0").rstrip(".")
    return texto if texto not in ("", "-0") else "0"
