"""Legendas dinâmicas a partir dos tempos reais das palavras: 1–2 palavras por vez (até 14 letras),
quebra em pontuação, palavras-chave em amarelo (marcadas com *asterisco* no roteiro ou números)."""
from __future__ import annotations

import re

from . import parametros as PAR


def _destaque(token: str, chaves: set[str]) -> bool:
    from .narracao import normalizar
    return "*" in token or bool(re.search(r"\d", token)) or normalizar(token.replace("*", "")) in chaves


def agrupar(palavras: list[dict], chaves: list[str] | None = None, max_palavras: int = PAR.LEGENDA_MAX_PALAVRAS,
            max_letras: int = PAR.LEGENDA_MAX_CARACTERES) -> list[dict]:
    from .narracao import normalizar
    ch = {normalizar(c) for c in (chaves or [])}
    grupos, atual = [], []

    def fechar():
        if atual:
            grupos.append(list(atual))
            atual.clear()

    for p in palavras:
        txt = p["texto"].replace("*", "")
        letras = sum(len(x["texto"].replace("*", "")) for x in atual) + len(txt)
        # palavra destacada fica sozinha quando o grupo já tem algo (ela "salta" na tela)
        if atual and (len(atual) >= max_palavras or letras > max_letras or _destaque(p["texto"], ch)
                      or p["t0"] - atual[-1]["t1"] > 0.35 or p.get("bloco") != atual[-1].get("bloco")):
            fechar()
        atual.append(p)
        if re.search(r"[.!?…,;:]$", txt) or _destaque(p["texto"], ch) and len(txt) > 6:
            fechar()
    fechar()
    out = []
    for i, g in enumerate(grupos):
        t0 = g[0]["t0"]
        fim_fala = g[-1]["t1"]
        prox = grupos[i + 1][0]["t0"] if i + 1 < len(grupos) else None
        # fica na tela até a próxima começar (sem piscar vazio em pausas curtas)
        t1 = prox if prox is not None and prox - fim_fala < 0.55 else fim_fala + 0.3
        out.append({"t0": round(t0, 3), "t1": round(max(t1, t0 + 0.2), 3), **({"quem": g[0]["quem"]} if g[0].get("quem") else {}),
                    "palavras": [{"texto": re.sub(r"[,;:]$", "", p["texto"].replace("*", "")), "t0": p["t0"], "t1": p["t1"],
                                  "destaque": _destaque(p["texto"], ch)} for p in g]})
    return out
