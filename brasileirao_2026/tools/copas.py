#!/usr/bin/env python3
"""Extrai dos artigos da Wikipédia (en) da Libertadores, Sul-Americana e Copa do Brasil 2026 os jogos
eliminatórios dos clubes da Série A. Saída: dados/copas_2026.json"""
import json, os, re, warnings
from bs4 import BeautifulSoup
warnings.filterwarnings("ignore")
RAIZ = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
BR = ["Flamengo", "Palmeiras", "Cruzeiro", "Fluminense", "Bahia", "Athletico", "Santos", "Bragantino", "Vasco", "Atlético Mineiro",
      "São Paulo", "Corinthians", "Coritiba", "Vitória", "Mirassol", "Grêmio", "Botafogo", "Internacional", "Remo", "Chapecoense"]
URL = {"LIBERTA": "https://en.wikipedia.org/wiki/2026_Copa_Libertadores", "SULAM": "https://en.wikipedia.org/wiki/2026_Copa_Sudamericana",
       "COPA_BR": "https://en.wikipedia.org/wiki/2026_Copa_do_Brasil"}
out = {}
for f, url in URL.items():
    b = BeautifulSoup(open(os.path.join(RAIZ, "fontes_brutas", f"wiki_en_temporada_{f}.html"), encoding="utf-8").read(), "lxml")
    c = b.select_one("#mw-content-text")
    res = {"fonte": url, "confrontos": [], "jogos": [], "grupos": []}
    sec = None
    for el in c.find_all(["h2", "h3", "h4", "table", "div"]):
        if el.name in ("h2", "h3", "h4"):
            sec = el.get_text(strip=True); continue
        if el.name == "div" and "footballbox" in (el.get("class") or []):
            g = lambda cl: (el.select_one(cl).get_text(" ", strip=True) if el.select_one(cl) else "")
            linha = {"fase": sec, "data": re.sub(r"\s*\(.*", "", g(".fdate")), "mandante": g(".fhome"), "placar": g(".fscore"), "visitante": g(".faway")}
            if any(x in linha["mandante"] + linha["visitante"] for x in BR) and (f == "COPA_BR" or sec in ("Final",)):
                res["jogos"].append(linha)
        elif el.name == "table":
            txt = el.get_text(" | ", strip=True)
            if "Agg" in txt[:200] or "Team 1" in txt[:100]:
                for tr in el.find_all("tr"):
                    cel = [td.get_text(" ", strip=True) for td in tr.find_all(["td", "th"])]
                    if len(cel) >= 5 and any(x in " ".join(cel) for x in BR):
                        res["confrontos"].append({"fase": sec, "time1": cel[0], "agregado": cel[1], "time2": cel[2], "ida": cel[3], "volta": cel[4]})
            elif txt.startswith("Pos") and "Pts" in txt[:60]:
                cap = el.find_previous(["h3", "h4"])
                for tr in el.find_all("tr"):
                    r = [td.get_text(" ", strip=True) for td in tr.find_all(["td", "th"])]
                    if r and any(x in " ".join(r[:3]) for x in BR):
                        res["grupos"].append({"grupo": cap.get_text(strip=True) if cap else "", "linha": r[:11]})
    out[f] = res
json.dump(out, open(os.path.join(RAIZ, "dados", "copas_2026.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print({k: (len(v["confrontos"]), len(v["jogos"]), len(v["grupos"])) for k, v in out.items()})
