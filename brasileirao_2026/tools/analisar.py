#!/usr/bin/env python3
"""Calcula, a partir dos 380 jogos oficiais (dados/cbf_jogos.json), os números de cada clube usados no
documentário e confere tudo contra a tabela oficial da CBF e a da Wikipédia.

Tudo o que sai daqui é CONTA NOSSA a partir de resultados oficiais (está marcado assim nas fontes):
  turno (rodadas 1–19) × returno (20–38), mandante × visitante, sequências, maiores vitórias e derrotas,
  pontos rodada a rodada, confronto com o G4, posição por rodada (Wikipédia, conferida com a nossa conta).
Saída: dados/analise_clubes.json
Uso: python3 tools/analisar.py
"""
from __future__ import annotations

import io
import json
import os
import sys
import warnings

RAIZ = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
D = lambda n: json.load(open(os.path.join(RAIZ, "dados", n), encoding="utf-8"))
CLUBES = D("clubes.json")["clubes"]
CLASS = D("cbf_classificacao.json")["tabela"]
JOGOS = D("cbf_jogos.json")["jogos"]
POR_ID = {v["cbf_id"]: k for k, v in CLUBES.items()}


def posicoes_wikipedia() -> dict:
    """Tabela 'posição ao fim de cada rodada' da Wikipédia em português (fontes_brutas)."""
    import pandas as pd
    warnings.filterwarnings("ignore")
    html = open(os.path.join(RAIZ, "fontes_brutas", "wikipedia_pt_serie_a_2026.html"), encoding="utf-8").read()
    for t in pd.read_html(io.StringIO(html)):
        if str(t.columns[0]).startswith("Rodada"):
            out = {}
            for col in t.columns[1:]:
                vals = [int(v) for v in t[col].tolist() if str(v).isdigit()]
                out["CAM" if col == "ATM" else col] = vals[:38]
            return out
    raise SystemExit("tabela de posições por rodada não encontrada")


def resultado(j, sig):
    casa = POR_ID[j["mandante"]] == sig
    gp, gc = (j["gm"], j["gv"]) if casa else (j["gv"], j["gm"])
    r = "V" if gp > gc else "E" if gp == gc else "D"
    adv = POR_ID[j["visitante"] if casa else j["mandante"]]
    return {"rodada": j["rodada"], "data": j["data"], "casa": casa, "adv": adv, "gp": gp, "gc": gc, "r": r, "local": j["local"]}


def resumo(lista):
    v = sum(1 for x in lista if x["r"] == "V")
    e = sum(1 for x in lista if x["r"] == "E")
    d = sum(1 for x in lista if x["r"] == "D")
    gp = sum(x["gp"] for x in lista)
    gc = sum(x["gc"] for x in lista)
    j = len(lista)
    pts = 3 * v + e
    return {"j": j, "v": v, "e": e, "d": d, "gp": gp, "gc": gc, "sg": gp - gc, "pts": pts,
            "aprov": round(100 * pts / (3 * j), 1) if j else 0.0}


def maior_seq(lista, cond):
    best, cur, ini, best_ini = 0, 0, None, None
    for x in lista:
        if cond(x):
            cur += 1
            if cur == 1:
                ini = x
            if cur > best:
                best, best_ini, best_fim = cur, ini, x
        else:
            cur = 0
    if not best:
        return {"n": 0}
    return {"n": best, "de_rodada": best_ini["rodada"], "ate_rodada": best_fim["rodada"],
            "de": best_ini["data"], "ate": best_fim["data"]}


def main():
    erros = []
    wiki = posicoes_wikipedia()
    oficial = {POR_ID[c["cbf_id"]]: c for c in CLASS}
    g4 = [s for s, c in oficial.items() if c["pos"] <= 4]
    z4 = [s for s, c in oficial.items() if c["pos"] >= 17]
    out = {}
    # pontos acumulados por rodada (ordem de rodada da tabela; jogos adiados contam na rodada a que pertencem)
    for sig in CLUBES:
        meus = sorted([j for j in JOGOS if sig in (POR_ID[j["mandante"]], POR_ID[j["visitante"]])], key=lambda j: j["rodada"])
        rs = [resultado(j, sig) for j in meus]
        por_data = sorted(rs, key=lambda x: (x["data"], x["rodada"]))
        tot = resumo(rs)
        of = oficial[sig]
        for k in ("j", "v", "e", "d", "gp", "gc", "pts"):
            if tot[k] != of[k]:
                erros.append(f"{sig}: {k} calculado {tot[k]} x oficial {of[k]}")
        acum, pts_rod = 0, []
        for x in rs:
            acum += 3 if x["r"] == "V" else 1 if x["r"] == "E" else 0
            pts_rod.append(acum)
        vits = sorted([x for x in rs if x["r"] == "V"], key=lambda x: (-(x["gp"] - x["gc"]), -x["gp"]))
        ders = sorted([x for x in rs if x["r"] == "D"], key=lambda x: (-(x["gc"] - x["gp"]), -x["gc"]))
        out[sig] = {
            "nome": CLUBES[sig]["nome"], "pos": of["pos"], "oficial": {k: of[k] for k in ("pts", "j", "v", "e", "d", "gp", "gc", "sg", "ca", "cv", "aproveitamento")},
            "turno": resumo([x for x in rs if x["rodada"] <= 19]),
            "returno": resumo([x for x in rs if x["rodada"] >= 20]),
            "mandante": resumo([x for x in rs if x["casa"]]),
            "visitante": resumo([x for x in rs if not x["casa"]]),
            "contra_g4": resumo([x for x in rs if x["adv"] in g4 and x["adv"] != sig]),
            "contra_z4": resumo([x for x in rs if x["adv"] in z4 and x["adv"] != sig]),
            "ultimos_10": resumo(por_data[-10:]),
            "primeiros_10": resumo(por_data[:10]),
            "seq_vitorias": maior_seq(por_data, lambda x: x["r"] == "V"),
            "seq_invicto": maior_seq(por_data, lambda x: x["r"] != "D"),
            "seq_sem_vencer": maior_seq(por_data, lambda x: x["r"] != "V"),
            "seq_derrotas": maior_seq(por_data, lambda x: x["r"] == "D"),
            "maiores_vitorias": vits[:3], "maiores_derrotas": ders[:3],
            "pontos_por_rodada": pts_rod,
            "posicao_por_rodada_wikipedia": wiki.get(sig, []),
            "jogos": rs,
        }
        if wiki.get(sig) and wiki[sig][-1] != of["pos"]:
            erros.append(f"{sig}: posição final Wikipédia {wiki[sig][-1]} x CBF {of['pos']}")
    # turno/returno: posição de cada clube em cada metade (conta nossa, critérios: pts, V, SG, GP)
    for metade in ("turno", "returno", "mandante", "visitante"):
        ordem = sorted(out, key=lambda s: (-out[s][metade]["pts"], -out[s][metade]["v"], -out[s][metade]["sg"], -out[s][metade]["gp"]))
        for i, s in enumerate(ordem):
            out[s][metade]["pos"] = i + 1
    json.dump({"_sobre": "Contas nossas a partir dos 380 resultados oficiais da CBF (dados/cbf_jogos.json). Posição por rodada: Wikipédia (pt).",
               "g4": g4, "z4": z4, "clubes": out}, open(os.path.join(RAIZ, "dados", "analise_clubes.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("conferência com a tabela oficial:", "OK" if not erros else "\n  " + "\n  ".join(erros))
    for s in sorted(out, key=lambda s: out[s]["pos"]):
        o = out[s]
        print(f"{o['pos']:>2} {s} {o['oficial']['pts']:>2}pts  turno {o['turno']['pts']:>2} ({o['turno']['pos']:>2}º)  returno {o['returno']['pts']:>2} ({o['returno']['pos']:>2}º)  "
              f"casa {o['mandante']['pts']:>2}  fora {o['visitante']['pts']:>2}  seqV {o['seq_vitorias']['n']}  invicto {o['seq_invicto']['n']}  semV {o['seq_sem_vencer']['n']}  "
              f"maiorV {o['maiores_vitorias'][0]['gp'] if o['maiores_vitorias'] else '-'}x{o['maiores_vitorias'][0]['gc'] if o['maiores_vitorias'] else '-'} {o['maiores_vitorias'][0]['adv'] if o['maiores_vitorias'] else ''}")
    return 1 if erros else 0


if __name__ == "__main__":
    sys.exit(main())
