"""Figurantes automáticos: gente passando na rua, alunos no pátio, plateia comemorando.

Na cena da história:

    "figurantes": {"n": 8, "semente": 4, "idades": ["adolescente", "adulto"],
                   "faixas": [[[-14, -4.3], [14, -4.3]], [[14, -5.1], [-14, -5.1]]],   # andam por estas faixas
                   "parados": [[2, -1, 180], [3.2, -1.4, 200]],                         # ficam aqui (x, z, yaw)
                   "indicador": {"tipo": "contador", "valores": [12, 87, 3, 250]},       # número na cabeça (opcional)
                   "expressao": "feliz", "vel": 1.0}

Cada figurante ganha uma aparência sorteada (pele, cabelo, roupa, acessórios) e um id "<cena>_f<k>".
Os da faixa já estão andando quando a cena começa (sem deslizar: usam a mesma locomoção dos atores).
No trecho, "figurantes": [{"tipo": "comemorar", "em": "semana", "ate": "fim"}] faz todos (ou "quem": [...])
reagirem juntos, cada um com um pequeno atraso para não parecer coreografado.
A câmera não escolhe figurante como protagonista; o diálogo automático não faz ninguém olhar para eles.
"""
from __future__ import annotations

import copy
import math
import random

PELES = ["#ffdbac", "#f9d3b4", "#f1c27d", "#e0ac69", "#c68642", "#a86b3c", "#8d5524"]
CORES_CABELO = ["#1a1a1a", "#2b1a10", "#3b2416", "#6b3e1f", "#a0522d", "#c58b3c", "#e8c25a", "#d35400", "#5d4037"]
CORES_FANTASIA = ["#ff5c8a", "#7c4dff", "#29b6f6", "#66bb6a"]
CAMISAS = ["#e53935", "#1e88e5", "#43a047", "#fdd835", "#8e24aa", "#fb8c00", "#00acc1", "#ec407a", "#3949ab", "#ffffff",
           "#212121", "#7cb342", "#f4511e", "#26a69a"]
CALCAS = ["#2e4a7a", "#3b4a6b", "#212121", "#5d4037", "#78909c", "#1a237e", "#4e342e", "#f5f5f5", "#827717"]
SAPATOS = ["#212121", "#ffffff", "#e53935", "#1e88e5", "#6d4c41", "#fdd835"]
ESTILOS = {
    "masc": ["curto", "topete", "espetado", "moicano", "cacheado", "franja", "curto", "topete"],
    "fem": ["longo", "bob", "rabo", "coque", "chiquinhas", "cacheado", "longo", "franja"],
}
ROUPAS = ["camiseta", "camiseta", "polo", "moletom", "jaqueta", "regata", "camisa", "camiseta"]
ESTAMPAS = ["", "", "listras", "estrela", "coracao", "raio", "sorriso", "numero:{n}", ""]
ACESSORIOS = ["", "", "", "bone", "oculos", "fone", "mochila", "laco", "touca", ""]


def avatar(rng: random.Random, idade: str = "adolescente") -> dict:
    """Uma pessoa sorteada, com cara de avatar de jogo de blocos (cores fortes, roupa estampada)."""
    gen = rng.choice(["masc", "fem"])
    estilo = rng.choice(ESTILOS[gen])
    if idade == "idoso":
        estilo = rng.choice(["calvo", "curto", "coque", "bob"])
    cor_cab = rng.choice(CORES_FANTASIA) if rng.random() < 0.12 and idade in ("adolescente", "crianca") else rng.choice(CORES_CABELO)
    if idade == "idoso":
        cor_cab = rng.choice(["#d9d9d9", "#bdbdbd", "#eeeeee"])
    tipo = rng.choice(ROUPAS + (["vestido"] if gen == "fem" else []))
    camisa = rng.choice(CAMISAS)
    detalhe = rng.choice([c for c in CAMISAS if c != camisa])
    est = rng.choice(ESTAMPAS).replace("{n}", str(rng.randint(1, 99)))
    roupa = {"camisa": camisa, "tipo": tipo, "detalhe": detalhe, "calca": rng.choice(CALCAS),
             "tipo_calca": rng.choice(["calca", "calca", "bermuda"] + (["saia"] if gen == "fem" else [])), "sapato": rng.choice(SAPATOS)}
    if est:
        roupa["estampa"] = est
    acs = []
    a = rng.choice(ACESSORIOS)
    if a == "laco" and gen != "fem":
        a = ""
    if a in ("bone", "touca") and estilo in ("coque", "chiquinhas", "moicano", "espetado"):
        a = ""
    if a:
        acs.append(a + (":" + rng.choice(CAMISAS) if a in ("bone", "mochila", "laco", "touca") else ""))
    if idade == "adulto" and gen == "masc" and rng.random() < 0.2:
        acs.append("barba:" + cor_cab)
    return {"nome": "", "idade": idade, "pele": rng.choice(PELES), "cabelo": {"estilo": estilo, "cor": cor_cab}, "roupa": roupa, "acessorios": acs}


def gerar(cena: str, cfg: dict, t0: float, dur: float = 30.0) -> tuple[dict, dict, list[dict], list[dict]]:
    """Devolve (elenco, atores, ações, indicadores) dos figurantes de uma sequência que começa em t0 e dura dur.
    A faixa é esticada (na mesma direção) para ninguém chegar ao fim antes da cena acabar: quem chega para
    e o próximo da fila trombaria nele."""
    rng = random.Random(cfg.get("semente", 1) * 7919 + sum(map(ord, cena)))
    idades = cfg.get("idades") or ["adolescente", "adulto"]
    faixas = cfg.get("faixas") or []
    parados = cfg.get("parados") or []
    n = int(cfg.get("n", len(parados) + 2 * len(faixas)))
    ind = cfg.get("indicador")
    elenco, atores, acoes, inds = {}, {}, [], []
    ocupado: dict[int, list[float]] = {}
    for k in range(n):
        fid = f"{cena}_f{k + 1}"
        elenco[fid] = avatar(rng, rng.choice(idades))
        if k < len(parados):
            x, z, yaw = (list(parados[k]) + [180])[:3]
            atores[fid] = {"inicio": {"pos": [x, z], "yaw": yaw}, "figurante": True}
        elif faixas:
            fi = (k - len(parados)) % len(faixas)
            (ax, az), (bx, bz) = faixas[fi]
            comp = math.hypot(bx - ax, bz - az) or 1.0
            # lugar ao longo da faixa, longe dos outros da mesma faixa (todos andam na mesma velocidade: não se alcançam)
            for _ in range(40):
                u = rng.uniform(0.0, 0.62)
                if all(abs(u - v) > 0.09 for v in ocupado.get(fi, [])):
                    break
            ocupado.setdefault(fi, []).append(u)
            x, z = ax + (bx - ax) * u, az + (bz - az) * u
            precisa = float(cfg.get("vel", 1.05)) * (dur + 1.0) + comp * u + 2.0
            if precisa > comp:
                bx, bz = ax + (bx - ax) * precisa / comp, az + (bz - az) * precisa / comp
            yaw = math.degrees(math.atan2(bx - ax, bz - az))
            atores[fid] = {"inicio": {"pos": [round(x, 2), round(z, 2)], "yaw": round(yaw, 1)}, "figurante": True}
            acoes.append({"quem": fid, "tipo": "andar", "para": [bx, bz], "t0": round(t0 - 0.4, 3), "vel": float(cfg.get("vel", 1.05))})
        else:
            continue
        if cfg.get("expressao"):
            acoes.append({"quem": fid, "tipo": "expressao", "valor": cfg["expressao"], "t0": round(t0 - 0.5, 3), "t1": 1e6})
        if ind:
            vals = ind.get("valores")
            v = vals[k % len(vals)] if vals else rng.randint(int(ind.get("de", 1)), int(ind.get("ate", 99)))
            inds.append({"quem": fid, "tipo": ind.get("tipo", "contador"), "valores": [[round(t0 - 0.01, 3), v]],
                         **{c: ind[c] for c in ("rotulo", "estilo", "escala", "prefixo", "sufixo") if c in ind}})
    return elenco, atores, acoes, inds


def reacoes(tr: dict, figs: list[str], ancora, semente: int = 0) -> list[dict]:
    """Ações do trecho para os figurantes (todos juntos, com atrasos pequenos e diferentes)."""
    out = []
    rng = random.Random(semente)
    for r in tr.get("figurantes", []):
        r = copy.deepcopy(r)
        quem = r.pop("quem", None) or figs
        t = ancora(tr, r.pop("em", None))
        t1 = ancora(tr, r.pop("ate"), "fim") if "ate" in r else (t + float(r.pop("dur")) if "dur" in r else None)
        ex = r.pop("expressao", None)
        for f in quem:
            if f not in figs:
                continue
            d = rng.uniform(0.0, 0.3)
            a = {**r, "quem": f, "t0": round(t + d, 3)}
            if t1 is not None:
                a["t1"] = round(t1 + d, 3)
            out.append(a)
            if ex:
                out.append({"quem": f, "tipo": "expressao", "valor": ex, "t0": round(t + d, 3), "t1": round((t1 or t + 2.5) + 0.3, 3)})
    return out
