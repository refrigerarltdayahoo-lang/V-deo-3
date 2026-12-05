#!/usr/bin/env python3
"""Resumo de cada clube a partir do artigo "2026 <clube> season" da Wikipédia em inglês
(fontes_brutas/wiki_en_temporada_<SIG>.html): competições (fase final e campanha), contratações
(com valor quando publicado), saídas, artilheiros da temporada, técnicos e prêmios.
Saída: dados/temporadas.json (e um resumo em texto com --texto)."""
from __future__ import annotations

import io
import json
import os
import re
import sys
import warnings

import pandas as pd
from bs4 import BeautifulSoup

warnings.filterwarnings("ignore")
RAIZ = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
CLUBES = json.load(open(os.path.join(RAIZ, "dados", "clubes.json"), encoding="utf-8"))["clubes"]


def limpa(x) -> str:
    s = re.sub(r"\[[^\]]*\]", "", str(x))
    return re.sub(r"\s+", " ", s).strip()


def colunas(t):
    return [limpa(" ".join(dict.fromkeys(str(p) for p in c)) if isinstance(c, tuple) else c) for c in t.columns]


def achar(ts, precisa):
    for t in ts:
        cs = " | ".join(colunas(t))
        if all(p in cs for p in precisa):
            return t
    return None


def linhas(t, max_n=40):
    if t is None:
        return []
    cs = colunas(t)
    out = []
    for _, r in t.head(max_n).iterrows():
        d = {c: limpa(v) for c, v in zip(cs, r.tolist()) if limpa(v) not in ("nan", "")}
        if d:
            out.append(d)
    return out


def secoes_texto(html: str) -> dict:
    b = BeautifulSoup(html, "lxml")
    c = b.select_one("#mw-content-text")
    out, atual = {}, "lead"
    for el in c.find_all(["h2", "h3", "p"]):
        if el.name in ("h2", "h3"):
            atual = el.get_text(strip=True)
            continue
        t = limpa(el.get_text(" ", strip=True))
        if len(t) > 50 and not t.startswith("Supplier") and "Last updated" not in t:
            out.setdefault(atual, []).append(t)
    return out


def main():
    res = {}
    for sig in CLUBES:
        arq = os.path.join(RAIZ, "fontes_brutas", f"wiki_en_temporada_{sig}.html")
        if not os.path.exists(arq):
            continue
        html = open(arq, encoding="utf-8").read()
        ts = pd.read_html(io.StringIO(html))
        comp = achar(ts, ["Competition", "Final position"]) if achar(ts, ["Competition", "Final position"]) is not None else achar(ts, ["Competition", "Current position"])
        ent = achar(ts, ["Player", "Transferred from"])
        emp = achar(ts, ["Player", "Loaned from"])
        sai = achar(ts, ["Player", "Transferred to"])
        gols = None
        for t in ts:
            cs = colunas(t)
            if "Rank" in cs and "Player" in cs and "Total" in cs and gols is None:
                gols = t
        tecnicos = achar(ts, ["Name", "Record"])
        premios = achar(ts, ["Name", "Award"])
        txt = secoes_texto(html)
        res[sig] = {
            "fonte": "https://en.wikipedia.org/wiki/" + re.search(r'<link rel="canonical" href="https://en.wikipedia.org/wiki/([^"]+)"', html).group(1),
            "competicoes": linhas(comp, 12), "contratacoes": linhas(ent, 40), "emprestimos_recebidos": linhas(emp, 20),
            "saidas": linhas(sai, 40), "artilheiros": linhas(gols, 8), "tecnicos": linhas(tecnicos, 10),
            "premios": linhas(premios, 10),
            "texto": {k: v for k, v in txt.items() if k not in ("References", "External links", "Notes", "Kits", "Kit information", "Kit usage")},
        }
    json.dump(res, open(os.path.join(RAIZ, "dados", "temporadas.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    if "--texto" in sys.argv:
        for sig in (sys.argv[sys.argv.index("--texto") + 1:] or res):
            r = res[sig]
            print(f"\n######## {sig} {CLUBES[sig]['nome']}")
            for c in r["competicoes"]:
                print("  COMP:", " · ".join(f"{k}={v}" for k, v in c.items()))
            for t in r["tecnicos"]:
                print("  TÉC:", " · ".join(f"{k}={v}" for k, v in t.items()))
            for c in r["contratacoes"]:
                print("  IN :", " · ".join(v for k, v in c.items() if k not in ("Source", "Team")))
            for c in r["emprestimos_recebidos"][:8]:
                print("  EMP:", " · ".join(v for k, v in c.items() if k not in ("Source", "Team")))
            for c in r["saidas"]:
                if any(x in str(c.get("Fee", "")).lower() for x in ("€", "$", "r$", "million", "undisclosed", "£")):
                    print("  OUT:", " · ".join(v for k, v in c.items() if k not in ("Source", "Team")))
            for g in r["artilheiros"][:5]:
                print("  GOL:", " · ".join(f"{k}={v}" for k, v in g.items() if k not in ("No.",)))
            for p in r["premios"]:
                print("  PRÊMIO:", " · ".join(p.values()))
            for sec, ps in r["texto"].items():
                if sec in ("lead",):
                    continue
                for p in ps[:3]:
                    print(f"  [{sec}] {p[:400]}")


if __name__ == "__main__":
    main()
