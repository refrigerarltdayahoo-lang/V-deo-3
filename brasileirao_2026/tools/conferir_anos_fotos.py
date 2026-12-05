#!/usr/bin/env python3
"""Confere o ano de cada foto mostrado na tela com a data registrada no Commons (dados/creditos_imagens.json).
Lista jogadores, técnicos e legendas de estádio cujo ano na tela não bate com o ano do arquivo."""
import json, os, re
RAIZ = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
s = open(os.path.join(RAIZ, "src", "dados.js"), encoding="utf-8").read()
D = json.loads(s[s.index("{"):s.rstrip().rstrip(";").rindex("}") + 1])
C = json.load(open(os.path.join(RAIZ, "dados", "creditos_imagens.json"), encoding="utf-8"))
ano = lambda t: (re.findall(r"(19\d\d|20\d\d)", t or "") or [None])[0]
def ver(arq, na_tela, onde):
    c = C.get(arq)
    if not c or not os.path.exists(os.path.join(RAIZ, "assets", "fotos", arq)):
        return
    a = ano(c.get("data")) or ano(c.get("descricao")) or ano(c.get("titulo"))
    marca = "OK " if (a and na_tela and a == na_tela) else "?? "
    print(f"{marca}{onde:28s} {arq:26s} tela={na_tela or '-':6s} commons={a or '-':6s} | {(c.get('descricao') or '')[:90]}")
for k, j in D["jogadores"].items():
    if j.get("foto"): ver(j["foto"], j.get("ano_foto"), "jogador " + k)
for s_, ts in D["tecnicos"].items():
    for t in ts:
        if t.get("foto"): ver(t["foto"], t.get("ano_foto") or ano(t.get("nota", "")), "técnico " + t["nome"])
for arq, leg in D["legendas"].items():
    ver(arq, ano(leg), "legenda")
