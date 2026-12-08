"""Formato da HISTÓRIA (o "roteiro" que o módulo recebe) e âncoras de tempo.

Uma história é um JSON com elenco, cenas e TRECHOS de narração. Tudo que acontece num trecho
(ação, expressão, mudança de indicador, PUF, troca de aparência, plano de câmera) é preso a uma
PALAVRA do texto do trecho — quando a voz muda de velocidade, a cena acompanha sozinha.

    {
      "titulo": "...",
      "narracao": {"fonte": "edge", "voz": "pt-BR-AntonioNeural", "velocidade": "+6%"},
      "elenco": {"davi": {"idade": "crianca", "pele": "#f1c27d", "cabelo": {...}, "roupa": {...},
                          "variantes": {"bigode": {"acessorios": ["bigode:#3a2416"]}}}},
      "indicadores": {"davi": {"tipo": "idade", "inicial": 9}},
      "cenas": {"casa": {"cenario": "casa", "hora": "dia",
                         "atores": {"pai": {"inicio": {"assento": "cadeira"}}, "davi": {"inicio": {"marca": "porta"}}},
                         "objetos": [{"id": "contas", "tipo": "pilha_contas", "sobre": "mesa"}]}},
      "trechos": [
        {"cena": "casa", "emocao": "preocupacao", "texto": "Cada *conta* deixava o pai mais velho.",
         "foco": ["pai"],
         "acoes": [{"quem": "pai", "tipo": "ler", "em": "conta", "dur": 2}],
         "indicadores": [{"quem": "pai", "valor": 36, "em": "velho"}],
         "transformar": [{"quem": "pai", "para": "velho", "em": "velho"}],
         "efeitos": [{"tipo": "suor", "quem": "pai", "em": "conta"}]}
      ]
    }

Âncora ("em", "ate"): número (segundos desde o começo do trecho), palavra/frase do trecho
("velho", "mais dois"), "inicio"/"fim" do trecho, ou {"palavra": "velho", "ponto": "fim", "mais": 0.2}.
"""
from __future__ import annotations

import json
import os

from .narracao import normalizar, tokens


class ErroHistoria(ValueError):
    pass


def carregar(caminho: str) -> dict:
    with open(caminho, encoding="utf-8") as f:
        h = json.load(f)
    h["_arquivo"] = os.path.abspath(caminho)
    validar(h)
    return h


def validar(h: dict) -> None:
    for k in ("elenco", "cenas", "trechos"):
        if not h.get(k):
            raise ErroHistoria(f"história sem '{k}'")
    for i, tr in enumerate(h["trechos"]):
        onde = f"trechos[{i}]"
        if not tr.get("texto"):
            raise ErroHistoria(f"{onde}: falta 'texto' (a narração do trecho)")
        if tr.get("cena") and tr["cena"] not in h["cenas"]:
            raise ErroHistoria(f"{onde}: cena '{tr['cena']}' não está em 'cenas'")
        if i == 0 and not tr.get("cena"):
            raise ErroHistoria("o primeiro trecho precisa dizer a 'cena'")
        for lst in ("acoes", "indicadores", "efeitos", "transformar"):
            for j, a in enumerate(tr.get(lst, [])):
                q = a.get("quem")
                if q and q not in h["elenco"]:
                    raise ErroHistoria(f"{onde}.{lst}[{j}]: '{q}' não está no elenco")
    for nome, c in h["cenas"].items():
        for ator in (c.get("atores") or {}):
            if ator not in h["elenco"]:
                raise ErroHistoria(f"cenas.{nome}: ator '{ator}' não está no elenco")


def texto_completo(h: dict) -> str:
    return " ".join(tr["texto"].strip() for tr in h["trechos"])


def distribuir(h: dict, palavras: list[dict]) -> None:
    """Liga cada trecho às suas palavras alinhadas (t0/t1 do trecho e lista de palavras)."""
    k = 0
    for tr in h["trechos"]:
        n = len(tokens(tr["texto"]))
        tr["_palavras"] = palavras[k:k + n]
        if not tr["_palavras"]:
            raise ErroHistoria(f"trecho sem palavras: {tr['texto']!r}")
        tr["_t0"], tr["_t1"] = tr["_palavras"][0]["t0"], tr["_palavras"][-1]["t1"]
        k += n


def ancora(tr: dict, v, padrao: str = "inicio") -> float:
    """Converte uma âncora num tempo absoluto do vídeo."""
    if v is None:
        v = padrao
    mais = 0.0
    ponto = "inicio"
    if isinstance(v, dict):
        mais = float(v.get("mais", 0))
        ponto = v.get("ponto", "inicio")
        if "palavra" in v:
            v = v["palavra"]
        elif "s" in v:
            v = float(v["s"])
        else:
            raise ErroHistoria(f"âncora inválida: {v}")
    if isinstance(v, (int, float)):
        return tr["_t0"] + float(v) + mais
    if v == "inicio":
        return tr["_t0"] + mais
    if v == "fim":
        return tr["_t1"] + mais
    alvo = [normalizar(x) for x in str(v).split()]
    pal = tr["_palavras"]
    norm = [normalizar(p["texto"].replace("*", "")) for p in pal]
    for i in range(len(norm) - len(alvo) + 1):
        if all(norm[i + j].startswith(alvo[j]) or alvo[j].startswith(norm[i + j]) and len(norm[i + j]) >= 3 for j in range(len(alvo))):
            p = pal[i + len(alvo) - 1] if ponto == "fim" else pal[i]
            return (p["t1"] if ponto == "fim" else p["t0"]) + mais
    raise ErroHistoria(f"palavra '{v}' não está no trecho: {tr['texto']!r}")
