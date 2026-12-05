#!/usr/bin/env python3
"""Campanha de cada técnico no Brasileirão 2026 (CONTA NOSSA a partir dos 380 resultados oficiais da CBF).
Períodos pela data dos jogos e pelas datas de troca da Wikipédia pt (tabela 'Mudanças de técnicos').
Jogos dirigidos por interinos (notas da Wikipédia) ficam fora do técnico efetivo.
Saída: dados/tecnicos_campanhas.json"""
import json, os
RAIZ = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
A = json.load(open(os.path.join(RAIZ, "dados", "analise_clubes.json"), encoding="utf-8"))["clubes"]
# (clube, técnico, primeiro dia, último dia) — datas de contratação/saída; jogos por data
PER = [
    ("FLA", "Filipe Luís", "2026-01-01", "2026-03-03"), ("FLA", "Leonardo Jardim", "2026-03-04", "2026-12-31"),
    ("CRU", "Tite", "2026-01-01", "2026-03-15"), ("CRU", "Artur Jorge", "2026-03-22", "2026-12-31"),
    ("SPA", "Hernán Crespo", "2026-01-01", "2026-03-09"), ("SPA", "Roger Machado", "2026-03-10", "2026-05-13"), ("SPA", "Dorival Júnior", "2026-05-14", "2026-12-31"),
    ("SAN", "Juan Pablo Vojvoda", "2026-01-01", "2026-03-18"), ("SAN", "Cuca", "2026-03-19", "2026-12-31"),
    ("BOT", "Martín Anselmi", "2026-01-01", "2026-03-22"), ("BOT", "Franclim Carvalho", "2026-03-23", "2026-08-18"), ("BOT", "Tite", "2026-09-16", "2026-12-31"),
    ("COR", "Dorival Júnior", "2026-01-01", "2026-04-05"), ("COR", "Fernando Diniz", "2026-04-06", "2026-10-07"), ("COR", "Clarence Seedorf", "2026-10-11", "2026-12-31"),
    ("VAS", "Fernando Diniz", "2026-01-01", "2026-02-22"), ("VAS", "Renato Gaúcho", "2026-02-23", "2026-06-18"), ("VAS", "Pedro Emanuel", "2026-07-10", "2026-12-31"),
    ("CAM", "Jorge Sampaoli", "2026-01-01", "2026-02-12"), ("CAM", "Eduardo Domínguez", "2026-02-13", "2026-12-31"),
    ("REM", "Juan Carlos Osorio", "2026-01-01", "2026-03-01"), ("REM", "Léo Condé", "2026-03-02", "2026-09-15"), ("REM", "Thiago Carpini", "2026-09-16", "2026-12-31"),
    ("CHA", "Gilmar Dal Pozzo", "2026-01-01", "2026-04-03"), ("CHA", "Fábio Matias", "2026-04-04", "2026-05-25"), ("CHA", "Rafael Lacerda", "2026-05-26", "2026-11-09"), ("CHA", "Vinícius Bergantin", "2026-11-10", "2026-12-31"),
    ("FLU", "Luis Zubeldía", "2026-01-01", "2026-08-13"), ("FLU", "Marcão", "2026-08-14", "2026-12-31"),
    ("GRE", "Luís Castro", "2026-01-01", "2026-09-13"), ("GRE", "Renato Gaúcho", "2026-09-14", "2026-12-31"),
    ("INT", "Paulo Pezzolano", "2026-01-01", "2026-09-20"), ("INT", "Eduardo Baptista", "2026-09-21", "2026-12-31"),
    ("CTB", "Fernando Seabra", "2026-01-01", "2026-10-27"), ("CTB", "Guilherme Bossle", "2026-10-28", "2026-12-31"),
    ("VIT", "Jair Ventura", "2026-01-01", "2026-11-02"), ("VIT", "Rafael Lacerda", "2026-11-10", "2026-12-31"),
]
def rec(js):
    v = sum(j["r"] == "V" for j in js); e = sum(j["r"] == "E" for j in js); d = sum(j["r"] == "D" for j in js)
    p = 3 * v + e
    return {"j": len(js), "v": v, "e": e, "d": d, "pts": p, "aprov": round(100 * p / (3 * len(js)), 1) if js else 0,
            "de_rodada": min((j["rodada"] for j in js), default=None), "ate_rodada": max((j["rodada"] for j in js), default=None)}
out = {}
for sig, nome, a, b in PER:
    js = [j for j in A[sig]["jogos"] if a <= j["data"] <= b]
    out.setdefault(sig, []).append({"tecnico": nome, "de": a, "ate": b, **rec(js)})
json.dump(out, open(os.path.join(RAIZ, "dados", "tecnicos_campanhas.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
for s, l in out.items():
    for t in l:
        print(f"{s} {t['tecnico']:<20} r{t['de_rodada']}–r{t['ate_rodada']} {t['j']}J {t['v']}V {t['e']}E {t['d']}D {t['pts']}pts {t['aprov']}%")
