#!/usr/bin/env python3
"""Baixa do site oficial da CBF a classificação final e os 38 jogos de cada clube da Série A 2026
e monta a base de dados do documentário.

Saídas:
  fontes_brutas/cbf_*.html            páginas como vieram (prova da fonte)
  dados/cbf_classificacao.json        tabela oficial (pts, J, V, E, D, GP, GC, SG, CA, CV, %)
  dados/cbf_jogos.json                380 jogos únicos: rodada, data, hora, local, mandante, visitante, placar
  dados/cbf_estatisticas_clubes.json  estatísticas da página de cada clube (jogos sem sofrer gol etc.)
Uso: python3 tools/cbf_jogos.py [--sem-baixar]
"""
from __future__ import annotations

import json
import os
import re
import sys
import time
import urllib.request

RAIZ = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
BRUTO = os.path.join(RAIZ, "fontes_brutas")
DADOS = os.path.join(RAIZ, "dados")
UA = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36"}
BASE = "https://www.cbf.com.br"
TABELA = BASE + "/futebol-brasileiro/tabelas/campeonato-brasileiro/serie-a/2026"


def baixar(url: str, destino: str) -> str:
    if os.path.exists(destino) and "--sem-baixar" in sys.argv:
        return open(destino, encoding="utf-8").read()
    for t in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
                s = r.read().decode("utf-8")
            open(destino, "w", encoding="utf-8").write(s)
            return s
        except Exception as e:  # rede
            print("  tentativa", t + 1, "falhou:", e)
            time.sleep(3 * (t + 1))
    raise SystemExit("não consegui baixar " + url)


def dados_next(html: str) -> str:
    """Junta os pedaços de dados que o Next.js da CBF embute na página."""
    partes = re.findall(r'self\.__next_f\.push\(\[1,"(.*?)"\]\)', html, re.S)
    bruto = "".join(partes)
    return bruto.encode().decode("unicode_escape").encode("latin-1").decode("utf-8")


def objeto_json(txt: str, chave: str) -> dict:
    """Extrai o objeto JSON que começa em {"<chave>... contando chaves (chave pode incluir o começo do valor)."""
    i = txt.find('{"' + chave)
    if i < 0:
        raise ValueError("chave não encontrada: " + chave)
    nivel, j, em_str, esc = 0, i, False, False
    while j < len(txt):
        c = txt[j]
        if em_str:
            if esc:
                esc = False
            elif c == "\\":
                esc = True
            elif c == '"':
                em_str = False
        elif c == '"':
            em_str = True
        elif c == "{":
            nivel += 1
        elif c == "}":
            nivel -= 1
            if nivel == 0:
                return json.loads(txt[i:j + 1])
        j += 1
    raise ValueError("objeto incompleto")


def main():
    os.makedirs(BRUTO, exist_ok=True)
    html = baixar(TABELA, os.path.join(BRUTO, "cbf_serie_a.html"))
    txt = dados_next(html)
    tab = objeto_json(txt, 'title":"GRUPO')["data"]
    classif = []
    for d in tab:
        classif.append({"pos": int(d["posicao"]), "cbf_id": d["cod_time"], "nome_cbf": d["time"], "uf": d["uf_time"],
                        "pts": int(d["pontos"]), "j": int(d["jogos"]), "v": int(d["vitorias"]), "e": int(d["empates"]),
                        "d": int(d["derrotas"]), "gp": int(d["gols_pro"]), "gc": int(d["gols_contra"]), "sg": int(d["gols_saldo"]),
                        "ca": int(d["cartoes_amarelo"]), "cv": int(d["cartoes_vermelho"]), "aproveitamento": int(d["aproveitamento"]),
                        "rodada": int(d["rodada"])})
    json.dump({"_fonte": TABELA, "_consultado": time.strftime("%d/%m/%Y"), "tabela": classif},
              open(os.path.join(DADOS, "cbf_classificacao.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("classificação:", len(classif), "clubes, rodada", classif[0]["rodada"])
    jogos, stats = {}, {}
    for c in classif:
        url = f"{BASE}/futebol-brasileiro/times/campeonato-brasileiro/serie-a/2026/{c['cbf_id']}"
        h = baixar(url, os.path.join(BRUTO, f"cbf_time_{c['cbf_id']}.html"))
        d = objeto_json(dados_next(h), 'campeonato":{"nome')
        stats[c["cbf_id"]] = {"nome": c["nome_cbf"], "url": url, **d["estatisticas"][0]}
        for j in d["jogos"]:
            jid = j["id_jogo"]
            dd, mm, aa = j["data"].strip().split("/")
            jogos[jid] = {"id": jid, "num": int(j["num_jogo"]), "rodada": int(j["rodada"]), "data": f"{aa}-{mm}-{dd}",
                          "hora": j["hora"], "local": re.sub(r"\s+", " ", j["local"]).strip(),
                          "mandante": j["mandante"]["id"], "visitante": j["visitante"]["id"],
                          "gm": int(j["mandante"]["gols"]) if j["mandante"]["gols"] not in ("", None) else None,
                          "gv": int(j["visitante"]["gols"]) if j["visitante"]["gols"] not in ("", None) else None}
        print(f"  {c['nome_cbf']:<24} {len(d['jogos'])} jogos")
        time.sleep(0.6)
    lista = sorted(jogos.values(), key=lambda j: (j["rodada"], j["num"]))
    json.dump({"_fonte": "páginas de cada clube em " + BASE + "/futebol-brasileiro/times/campeonato-brasileiro/serie-a/2026/<id>",
               "_consultado": time.strftime("%d/%m/%Y"), "jogos": lista},
              open(os.path.join(DADOS, "cbf_jogos.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    json.dump(stats, open(os.path.join(DADOS, "cbf_estatisticas_clubes.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("jogos únicos:", len(lista))


if __name__ == "__main__":
    main()
