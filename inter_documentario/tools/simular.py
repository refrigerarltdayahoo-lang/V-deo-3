#!/usr/bin/env python3
"""Simula todas as combinações de placares da 38ª rodada para os cinco clubes ameaçados
e confere cada afirmação do roteiro.

Uso: python3 tools/simular.py [--max-gols 6] [--json saida.json]

Critérios (Regulamento Específico do Brasileirão, art. 15): pontos, vitórias, saldo, gols
marcados, confronto direto (só se o empate for entre dois clubes), menos vermelhos, menos
amarelos, sorteio. Dados de cartões que não puderam ser confirmados ficam como desconhecidos,
e todo desempate que chegue a eles é contado como "depende de cartões", nunca decidido.
"""
from __future__ import annotations

import argparse
import itertools
import json
import os
from collections import Counter, defaultdict

AQUI = os.path.dirname(os.path.abspath(__file__))
DADOS = json.load(open(os.path.join(AQUI, "..", "dados", "situacao_37a_rodada.json"), encoding="utf-8"))
BASE = DADOS["times"]
CLUBES = ["COR", "MIR", "BOT", "INT", "GRE"]

SEGURO, CAI, INDEFINIDO = "fica", "cai", "indefinido"


def tabela(inter, gremio_mir, bot, cor):
    """inter=(gols Inter, gols Cruzeiro); gremio_mir=(gols Grêmio, gols Mirassol);
    bot=(gols Botafogo, gols Santos); cor=(gols Corinthians, gols Remo)."""
    t = {k: dict(BASE[k]) for k in CLUBES}

    def aplica(c, gf, ga):
        t[c]["gp"] += gf
        t[c]["gc"] += ga
        if gf > ga:
            t[c]["pts"] += 3
            t[c]["v"] += 1
        elif gf == ga:
            t[c]["pts"] += 1

    aplica("INT", *inter)
    aplica("GRE", gremio_mir[0], gremio_mir[1])
    aplica("MIR", gremio_mir[1], gremio_mir[0])
    aplica("BOT", *bot)
    aplica("COR", *cor)
    for c in CLUBES:
        t[c]["sg"] = t[c]["gp"] - t[c]["gc"]
    return t


def confronto_direto(a, b, gremio_mir):
    """+1 se a leva vantagem, -1 se b, 0 se empata, None se não sabemos."""
    par = {a, b}
    if par == {"INT", "GRE"}:
        return 0  # 0x0 e 1x1 em 2026
    if par == {"GRE", "MIR"}:
        g, m = gremio_mir
        # 1º turno: Mirassol 2x1 Grêmio. Conta pontos no confronto.
        pts_gre = (3 if g > m else 1 if g == m else 0)
        pts_mir = 3 + (3 if m > g else 1 if g == m else 0)
        if pts_gre == pts_mir:
            return 0
        sinal = 1 if pts_gre > pts_mir else -1
        return sinal if a == "GRE" else -sinal
    return None


def ordenar(t, gremio_mir, cartoes_extra=None):
    """Devolve a lista de grupos em ordem (cada grupo é uma lista de clubes que o critério
    conhecido não separa) e o motivo de cada empate que sobrou."""
    chave = lambda c: (t[c]["pts"], t[c]["v"], t[c]["sg"], t[c]["gp"])
    grupos = []
    for _, g in itertools.groupby(sorted(CLUBES, key=chave, reverse=True), key=chave):
        grupos.append(list(g))
    resolvidos, motivos = [], []
    for g in grupos:
        if len(g) == 1:
            resolvidos.append(g)
            continue
        if len(g) == 2:
            a, b = g
            cd = confronto_direto(a, b, gremio_mir)
            if cd is None:
                resolvidos.append(g)
                motivos.append(("confronto_desconhecido", tuple(sorted(g))))
                continue
            if cd != 0:
                resolvidos.append([a] if cd > 0 else [b])
                resolvidos.append([b] if cd > 0 else [a])
                continue
            # cartões
            ca = cartoes(a, cartoes_extra)
            cb = cartoes(b, cartoes_extra)
            if ca is None or cb is None:
                resolvidos.append(g)
                motivos.append(("cartoes", tuple(sorted(g))))
                continue
            if ca != cb:
                melhor = a if ca < cb else b
                pior = b if melhor == a else a
                resolvidos.extend([[melhor], [pior]])
                continue
            resolvidos.append(g)
            motivos.append(("sorteio", tuple(sorted(g))))
            continue
        # 3 ou mais: sem confronto direto; vai a cartões (desconhecidos para quase todos)
        resolvidos.append(g)
        motivos.append(("cartoes_3", tuple(sorted(g))))
    return resolvidos, motivos


def cartoes(c, extra):
    v, a = BASE[c]["vermelhos"], BASE[c]["amarelos"]
    if v is None or a is None:
        return None
    ev, ea = (extra or {}).get(c, (0, 0))
    return (v + ev, a + ea)


def destino(grupos):
    """Três vagas de permanência entre os cinco."""
    res, pos = {}, 0
    for g in grupos:
        ini, fim = pos, pos + len(g)
        for c in g:
            if fim <= 3:
                res[c] = SEGURO
            elif ini >= 3:
                res[c] = CAI
            else:
                res[c] = INDEFINIDO
        pos = fim
    return res


def resultado(gf, ga):
    return "V" if gf > ga else "E" if gf == ga else "D"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--max-gols", type=int, default=5)
    ap.add_argument("--json")
    args = ap.parse_args()
    N = range(args.max_gols + 1)
    placares = [(a, b) for a in N for b in N]

    total = 0
    falhas = defaultdict(list)
    cont = Counter()
    sorteio_gre_mir = 0

    for inter in placares:
        for gm in placares:
            for bot in placares:
                for cor in placares:
                    total += 1
                    t = tabela(inter, gm, bot, cor)
                    grupos, motivos = ordenar(t, gm)
                    d = destino(grupos)
                    ri, rg, rb, rc = resultado(*inter), resultado(*gm), resultado(*bot), resultado(*cor)
                    for c in CLUBES:
                        cont[(c, d[c])] += 1
                    cont[("ambos_gauchos_caem", d["INT"] == CAI and d["GRE"] == CAI)] += 1
                    cont[("ambos_gauchos_ficam", d["INT"] == SEGURO and d["GRE"] == SEGURO)] += 1

                    # Afirmação 1: Inter sem vencer está rebaixado.
                    if ri != "V" and d["INT"] != CAI:
                        falhas["1 Inter sem vencer cai"].append((inter, gm, bot, cor, d["INT"]))
                    # Afirmação 2: Inter vence e Botafogo não vence -> Inter fica.
                    if ri == "V" and rb != "V" and d["INT"] != SEGURO:
                        falhas["2 Inter vence + Botafogo não vence -> fica"].append((inter, gm, bot, cor, d["INT"]))
                    # Afirmação 3: Corinthians empata ou vence -> fica.
                    if rc != "D" and d["COR"] != SEGURO:
                        falhas["3 Corinthians empata -> fica"].append((inter, gm, bot, cor, d["COR"]))
                    # Afirmação 4: Inter vence, Botafogo não vence, Grêmio vence por 2+ -> os dois gaúchos ficam.
                    if ri == "V" and rb != "V" and gm[0] - gm[1] >= 2 and not (d["INT"] == SEGURO and d["GRE"] == SEGURO):
                        falhas["4 Inter V + Bot não V + Grêmio por 2+ -> ambos ficam"].append((inter, gm, bot, cor, d["INT"], d["GRE"]))
                    # Afirmação 5: Inter vence e Botafogo vence -> Inter só fica se o Grêmio vencer.
                    if ri == "V" and rb == "V" and rg != "V" and d["INT"] == SEGURO and rc != "D":
                        falhas["5 Inter V + Bot V + Grêmio não vence -> Inter cai (Cor não perde)"].append((inter, gm, bot, cor))
                    # Afirmação 6: Mirassol empata -> fica.
                    if rg == "E" and d["MIR"] != SEGURO:
                        falhas["6 Mirassol empata -> fica"].append((inter, gm, bot, cor, d["MIR"]))
                    for m in motivos:
                        cont[("empate_" + m[0], m[1])] += 1

    print(f"combinações de placares (0 a {args.max_gols} gols por time): {total:,}")
    print()
    for c in CLUBES:
        f, k, i = cont[(c, SEGURO)], cont[(c, CAI)], cont[(c, INDEFINIDO)]
        print(f"  {BASE[c]['nome']:<14} fica {f:>9,}   cai {k:>9,}   depende de critério sem dado {i:>7,}")
    print(f"  Inter e Grêmio caem juntos em {cont[('ambos_gauchos_caem', True)]:,} combinações; ficam juntos em {cont[('ambos_gauchos_ficam', True)]:,}")
    print()
    print("empates que chegam a critérios além dos gols:")
    for k, v in sorted(cont.items(), key=lambda kv: -kv[1]):
        if isinstance(k[0], str) and k[0].startswith("empate_"):
            print(f"  {k[0][7:]:<24} {'/'.join(k[1]):<14} {v:>9,}")
    print()
    print("afirmações do roteiro:")
    for nome in ["1 Inter sem vencer cai", "2 Inter vence + Botafogo não vence -> fica", "3 Corinthians empata -> fica",
                 "4 Inter V + Bot não V + Grêmio por 2+ -> ambos ficam",
                 "5 Inter V + Bot V + Grêmio não vence -> Inter cai (Cor não perde)", "6 Mirassol empata -> fica"]:
        lst = falhas.get(nome, [])
        print(f"  {'OK   ' if not lst else 'FALHA'} {nome}" + (f"  ({len(lst)} contraexemplos, ex.: {lst[0]})" if lst else ""))

    # Cenários nomeados do roteiro
    print()
    cen = {
        "Cap.5 Botafogo vence, Inter 1x0, Grêmio 1x0": ((1, 0), (1, 0), (1, 0), (1, 1)),
        "Cap.5 Botafogo vence, Inter 1x0, Grêmio 3x0": ((1, 0), (3, 0), (1, 0), (1, 1)),
        "Cap.6 Botafogo vence, Inter 2x1, Grêmio 3x0": ((2, 1), (3, 0), (1, 0), (1, 1)),
        "Cap.6 Inter 1x0, Grêmio 1x0, Botafogo empata (sorteio G/M?)": ((1, 0), (1, 0), (1, 1), (1, 1)),
        "Cap.6 Inter empata, Grêmio 1x0, Botafogo vence (sorteio G/M?)": ((1, 1), (1, 0), (1, 0), (1, 1)),
        "Cap.7 Inter 1x0, Botafogo perde, Grêmio 2x0": ((1, 0), (2, 0), (0, 1), (1, 1)),
        "Cap.7 Inter perde, Grêmio perde": ((0, 1), (0, 1), (1, 1), (1, 1)),
        "Cap.4 Inter 1x0, Botafogo empata": ((1, 0), (0, 0), (1, 1), (1, 1)),
        "Cap.4 Inter 1x0, Botafogo perde": ((1, 0), (0, 0), (0, 1), (1, 1)),
    }
    saida = {}
    for nome, (i, g, b, c) in cen.items():
        t = tabela(i, g, b, c)
        grupos, motivos = ordenar(t, g)
        d = destino(grupos)
        linhas = []
        pos = 15
        for grp in grupos:
            for cl in grp:
                linhas.append({"pos": pos, "clube": cl, **{k: t[cl][k] for k in ("pts", "v", "sg", "gp")}, "destino": d[cl], "empatado_com": [x for x in grp if x != cl]})
                pos += 1
        saida[nome] = {"placares": {"CRU x INT": f"{i[1]}x{i[0]}", "GRE x MIR": f"{g[0]}x{g[1]}", "SAN x BOT": f"{b[1]}x{b[0]}", "REM x COR": f"{c[1]}x{c[0]}"}, "tabela": linhas, "motivos": motivos}
        print(nome)
        for l in linhas:
            emp = f"  empatado com {','.join(l['empatado_com'])}" if l["empatado_com"] else ""
            print(f"   {l['pos']}º {BASE[l['clube']]['nome']:<14} {l['pts']} pts  {l['v']} V  SG {l['sg']:+d}  GP {l['gp']}  -> {l['destino']}{emp}")
        if motivos:
            print("   desempate pendente:", motivos)

    # Grêmio 1x0 Mirassol: o que os cartões do jogo fazem
    print()
    print("Grêmio x Mirassol por um gol: cartões no jogo (Grêmio a mais que o Mirassol em amarelos, sem vermelhos)")
    for dif in range(-3, 4):
        extra = {"GRE": (0, max(0, dif)), "MIR": (0, max(0, -dif))}
        t = tabela((1, 1), (1, 0), (1, 0), (1, 1))
        grupos, motivos = ordenar(t, (1, 0), extra)
        print(f"   Grêmio recebe {dif:+d} amarelo(s) em relação ao Mirassol -> grupos {grupos} {motivos}")

    if args.json:
        json.dump(saida, open(args.json, "w", encoding="utf-8"), ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
