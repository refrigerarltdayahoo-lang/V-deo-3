"""Diretor automático: história + narração cronometrada → STORYBOARD (o que o renderer 3D executa).

- Sequências: trechos seguidos na mesma cena viram uma sequência (cenário, luz, elenco, objetos).
- Estado que atravessa as cenas: aparência de cada personagem (variantes) e valor dos indicadores.
- Planos: um corte a cada ~2 s (ritmo medido na referência), sempre ~50 ms antes de uma palavra;
  todo momento-chave (indicador mudando, PUF, reação, abraço) ganha um plano que começa logo antes dele.
  O tipo de plano sai da emoção do trecho (parametros.GRAMATICA) e do que está acontecendo
  (andando → acompanha; abraço → dois em órbita; susto → zoom rápido; indicador → close com push).
"""
from __future__ import annotations

import copy

from . import parametros as PAR
from .historia import ancora, distribuir
from .legendas import agrupar

GESTOS_FORTES = {"surpreso": 3, "assustado": 3, "cair_sentado": 3, "abracar": 3, "comemorar": 2, "chorar": 2, "rir": 2,
                 "pular": 2, "careta": 2, "apontar": 1, "abrir": 2, "facepalm": 2, "pegar": 2, "mostrar": 2, "bater_palmas": 1,
                 "triste": 1, "pensar": 1, "dancar": 2}
ENERGICAS = {"humor", "alegria", "surpresa", "reviravolta", "gancho"}
RITMO = {"gancho": 0.72, "surpresa": 0.8, "reviravolta": 0.78, "humor": 0.85, "medo": 0.85, "suspense": 1.05,
         "tristeza": 1.25, "emocao": 1.2, "conclusao": 1.15, "misterio": 1.0}


def _acao(tr: dict, a: dict) -> dict:
    a = copy.deepcopy(a)
    t0 = ancora(tr, a.pop("em", None))
    out = {**a, "t0": round(t0, 3)}
    if "ate" in a:
        out["t1"] = round(ancora(tr, out.pop("ate"), "fim"), 3)
    elif "dur" in a:
        out["t1"] = round(t0 + float(out.pop("dur")), 3)
    return out


def montar(h: dict, narr: dict, fps: int = PAR.FPS, cauda: float = 1.1) -> dict:
    trechos = h["trechos"]
    distribuir(h, narr["palavras"])
    duracao = round(max(narr["duracao"], trechos[-1]["_t1"]) + cauda, 3)
    # ---------------------------------------------------------------- blocos de cena
    blocos, cena = [], None
    for tr in trechos:
        c = tr.get("cena") or cena
        if c != cena or tr.get("nova_sequencia"):
            blocos.append({"cena": c, "trechos": []})
            cena = c
        blocos[-1]["trechos"].append(tr)
    for i, b in enumerate(blocos):
        b["t0"] = 0.0 if i == 0 else round(b["trechos"][0]["_t0"] - PAR.CORTE_ANTES_DA_PALAVRA, 3)
    for i, b in enumerate(blocos):
        b["t1"] = blocos[i + 1]["t0"] if i + 1 < len(blocos) else duracao
    # ---------------------------------------------------------------- sequências
    variante = {a: "base" for a in h["elenco"]}
    valor = {a: d.get("inicial") for a, d in (h.get("indicadores") or {}).items()}
    sequencias = []
    for i, b in enumerate(blocos):
        cdef = h["cenas"][b["cena"]]
        atores = copy.deepcopy(cdef.get("atores") or {})
        for tr in b["trechos"]:                      # quem entra mais tarde na mesma cena
            for k, v in (tr.get("atores") or {}).items():
                atores.setdefault(k, {}).update(copy.deepcopy(v))
        for a in atores:
            atores[a]["variante"] = variante[a]
        seq = {"id": f"s{i + 1}", "nome": b["cena"], "cenario": cdef["cenario"], "hora": cdef.get("hora", "dia"),
               "opcoes": cdef.get("opcoes", {}), "t0": b["t0"], "t1": b["t1"], "atores": atores,
               "objetos": copy.deepcopy(cdef.get("objetos", [])), "acoes": [], "efeitos": [], "indicadores": [], "grade": cdef.get("grade", {})}
        inds = {}
        for a in atores:
            d = (h.get("indicadores") or {}).get(a)
            if d and not (cdef.get("sem_indicador") and a in cdef["sem_indicador"]):
                inds[a] = {"quem": a, "tipo": d.get("tipo", "idade"), "valores": [[round(b["t0"] - 0.01, 3), valor[a]]],
                           **{k: d[k] for k in ("rotulo", "bom", "prefixo", "sufixo", "estilo", "escala") if k in d}}
        for tr in b["trechos"]:
            for a in tr.get("acoes", []):
                if a.get("quem") and a["quem"] not in atores:
                    raise ValueError(f"'{a['quem']}' age no trecho {tr['texto'][:40]!r} mas não está na cena '{b['cena']}'")
                seq["acoes"].append(_acao(tr, a))
            for quem, ex in (tr.get("expressoes") or {}).items():
                seq["acoes"].append({"quem": quem, "tipo": "expressao", "valor": ex, "t0": round(max(b["t0"], tr["_t0"] - 0.1), 3), "t1": round(tr["_t1"] + 0.35, 3)})
            if tr.get("fala"):                       # personagem "fala" o trecho: boca sincronizada com a narração
                seq["acoes"].append({"quem": tr["fala"], "tipo": "falar", "t0": tr["_t0"], "t1": tr["_t1"],
                                     "palavras": [{"texto": p["texto"], "t0": p["t0"], "t1": p["t1"]} for p in tr["_palavras"]]})
            for ap in tr.get("aparecer", []) + [{**x, "_sumir": True} for x in tr.get("sumir", [])]:
                ob = next((o for o in seq["objetos"] if o["id"] == ap["id"]), None)
                if not ob:
                    raise ValueError(f"objeto '{ap['id']}' não existe na cena '{b['cena']}'")
                t = round(ancora(tr, ap.get("em")), 3)
                if ap.get("_sumir"):
                    ob["visivel"] = [[ob.get("visivel", [[-1, 1e9]])[0][0], t]]
                else:
                    ob["visivel"] = [[t, 1e9]]
            for m in tr.get("indicadores", []):
                t = ancora(tr, m.get("em"))
                if "ate" in m:
                    m = {**m, "dur": round(max(0.2, ancora(tr, m["ate"]) - t), 3)}
                if m["quem"] not in inds:
                    raise ValueError(f"indicador de '{m['quem']}' mudou numa cena em que ele não tem indicador ({b['cena']})")
                k = [round(t, 3), m["valor"]] + ([m["dur"]] if "dur" in m else [])
                inds[m["quem"]]["valores"].append(k)
                valor[m["quem"]] = m["valor"]
            for tf in tr.get("transformar", []):
                t = ancora(tr, tf.get("em"))
                seq["efeitos"].append({"tipo": "puf", "t": round(t, 3), "quem": tf["quem"]})
                if tf.get("som", "PUF!"):
                    seq["efeitos"].append({"tipo": "onomatopeia", "t": round(t + 0.05, 3), "texto": tf.get("som", "PUF!"), "quem": tf["quem"]})
                seq["acoes"].append({"quem": tf["quem"], "tipo": "transformar", "para": tf["para"], "t0": round(t + 0.14, 3)})
                variante[tf["quem"]] = tf["para"]
            for e in tr.get("efeitos", []):
                e = copy.deepcopy(e)
                t = ancora(tr, e.pop("em", None))
                seq["efeitos"].append({**e, "t": round(t, 3)})
        seq["indicadores"] = list(inds.values())
        sequencias.append(seq)
    planos = planejar(h, blocos, sequencias, duracao)
    sb = {"meta": {"fps": fps, "largura": PAR.LARGURA, "altura": PAR.ALTURA, "duracao": duracao, "titulo": h.get("titulo", "")},
          "elenco": h["elenco"], "sequencias": sequencias, "planos": planos,
          "legendas": agrupar(narr["palavras"], h.get("palavras_chave")), "estilo_legenda": h.get("estilo_legenda", {})}
    return sb


# ------------------------------------------------------------------ planos
def _momentos(seq: dict, a: float, b: float) -> list[dict]:
    out = []
    for e in seq["efeitos"]:
        if a <= e["t"] < b:
            peso = 4 if e["tipo"] == "puf" else 3 if e["tipo"] in ("confete", "dinheiro") else 1
            out.append({"t": e["t"], "quem": e.get("quem"), "peso": peso, "tipo": e["tipo"]})
    for ind in seq["indicadores"]:
        for k in ind["valores"][1:]:
            if a <= k[0] < b:
                out.append({"t": k[0], "quem": ind["quem"], "peso": 3, "tipo": "indicador"})
    for ac in seq["acoes"]:
        p = GESTOS_FORTES.get(ac["tipo"])
        if p and a <= ac["t0"] < b:
            out.append({"t": ac["t0"], "quem": ac["quem"], "peso": p, "tipo": ac["tipo"], "com": ac.get("com")})
    return sorted(out, key=lambda m: m["t"])


def _andando(seq: dict, quem: str, a: float, b: float) -> bool:
    for ac in seq["acoes"]:
        if ac["quem"] == quem and ac["tipo"] in ("andar", "correr", "ir"):
            t1 = ac.get("t1", ac["t0"] + 2.5)
            if min(b, t1) - max(a, ac["t0"]) > (b - a) * 0.45:
                return True
    return False


BRACOS = {"surpreso", "assustado", "rir", "comemorar", "dancar", "careta", "bater_palmas", "acenar", "apontar", "mostrar",
          "falar_gestos", "conversar", "abracar", "cocar_cabeca", "facepalm", "pensar", "chorar"}


def _gesticula(seq: dict, quem: str, a: float, b: float) -> bool:
    for ac in seq["acoes"]:
        if ac.get("quem") == quem and ac["tipo"] in BRACOS and ac["t0"] < b and ac.get("t1", ac["t0"] + 1.5) > a:
            return True
    return False


def planejar(h: dict, blocos: list[dict], seqs: list[dict], duracao: float) -> list[dict]:
    planos: list[dict] = []
    variacao = 0
    for bi, (b, seq) in enumerate(zip(blocos, seqs)):
        atores = list(seq["atores"])
        for ti, tr in enumerate(b["trechos"]):
            emo = tr.get("emocao", "neutro")
            if emo not in PAR.GRAMATICA:
                emo = "neutro"
            T0 = b["t0"] if ti == 0 else round(tr["_t0"] - PAR.CORTE_ANTES_DA_PALAVRA, 3)
            T1 = round(b["trechos"][ti + 1]["_t0"] - PAR.CORTE_ANTES_DA_PALAVRA, 3) if ti + 1 < len(b["trechos"]) else b["t1"]
            if planos and T1 - T0 < PAR.PLANO_MIN and ti > 0:      # trecho curtinho: continua o plano anterior
                planos[-1]["t1"] = T1
                continue
            cands = [round(p["t0"] - PAR.CORTE_ANTES_DA_PALAVRA, 3) for p in tr["_palavras"][1:]]
            cands = [c for c in cands if T0 + PAR.PLANO_MIN <= c <= T1 - PAR.PLANO_MIN]
            # planos pedidos no trecho mandam
            if tr.get("planos"):
                cortes = []
                for k, pl in enumerate(tr["planos"]):
                    t = T0 if k == 0 and "em" not in pl else round(ancora(tr, pl["em"]) - PAR.CORTE_ANTES_DA_PALAVRA, 3)
                    cortes.append((max(T0, t), pl))
                for k, (t, pl) in enumerate(cortes):
                    fim = cortes[k + 1][0] if k + 1 < len(cortes) else T1
                    p = {"t0": t, "t1": fim, "seq": seq["id"], "tipo": pl.get("tipo", "medio"), "mov": pl.get("mov", "push"),
                         "sujeitos": pl.get("sujeitos") or tr.get("foco") or atores[:1], "emocao": emo,
                         **{x: pl[x] for x in ("lado", "angulo", "foco", "zoom", "elev", "dof", "grade") if x in pl}}
                    if k == 0 and ti == 0 and bi > 0:
                        p["transicao"] = tr.get("transicao", pl.get("transicao", "chicote" if emo in ENERGICAS else "corte"))
                    elif "transicao" in pl:
                        p["transicao"] = pl["transicao"]
                    planos.append(p)
                continue
            alvo = PAR.PLANO_MEDIO * RITMO.get(emo, 1.0) * tr.get("ritmo", 1.0)
            moms = _momentos(seq, T0, T1 + 0.01)
            cortes = {T0}
            for m in moms:
                if m["peso"] < 3:
                    continue
                ok = [c for c in cands if m["t"] - 0.9 <= c <= m["t"] - 0.12]
                c = max(ok) if ok else round(m["t"] - 0.3, 3)
                if T0 + PAR.PLANO_MIN <= c <= T1 - PAR.PLANO_MIN and all(abs(c - x) >= PAR.PLANO_MIN for x in cortes):
                    cortes.add(c)
            # preenche os buracos longos com cortes em palavras
            mudou = True
            while mudou:
                mudou = False
                lst = sorted(cortes) + [T1]
                for x, y in zip(lst, lst[1:]):
                    if y - x > alvo * 1.45:
                        n = max(2, round((y - x) / alvo))
                        for k in range(1, n):
                            ideal = x + (y - x) * k / n
                            ok = [c for c in cands if x + PAR.PLANO_MIN <= c <= y - PAR.PLANO_MIN and all(abs(c - z) >= PAR.PLANO_MIN for z in cortes)]
                            if ok:
                                c = min(ok, key=lambda c: abs(c - ideal))
                                cortes.add(c)
                                mudou = True
                        if mudou:
                            break
            lst = sorted(cortes) + [T1]
            for k, (x, y) in enumerate(zip(lst, lst[1:])):
                ms = [m for m in moms if x - 0.05 <= m["t"] < y]
                prin = max(ms, key=lambda m: (m["peso"], -m["t"])) if ms else None
                foco = [f for f in (tr.get("foco") or []) if f in atores]
                suj = [prin["quem"]] if prin and prin.get("quem") in atores else (foco or atores[:1])
                if prin and prin.get("com") and prin["com"] in atores:
                    suj = [prin["quem"], prin["com"]]
                anterior = planos[-1] if planos else None
                tipo, mov = escolher(emo, suj, prin, seq, x, y, primeiro=(ti == 0 and k == 0), anterior=anterior, variacao=variacao,
                                     inicio_video=(bi == 0 and ti == 0 and k == 0), foco=foco, atores=atores)
                variacao += 1
                if tipo in ("geral", "aereo"):
                    suj = foco or atores
                elif tipo not in ("dois", "grupo", "sobre_ombro", "pov"):
                    suj = suj[:1]
                if tipo in ("dois", "sobre_ombro") and len(suj) < 2:
                    outros = [a for a in (foco + atores) if a not in suj]
                    suj = suj + outros[:1]
                    if len(suj) < 2:
                        tipo = "medio"
                if tipo == "sobre_ombro" and _gesticula(seq, suj[0], x, y):
                    tipo, mov = "dois", "orbita"          # braços do personagem da frente tapariam o quadro
                if mov == "fixo" and y - x > PAR.PLANO_MAX_FIXO:
                    mov = "push"
                p = {"t0": round(x, 3), "t1": round(y, 3), "seq": seq["id"], "tipo": tipo, "mov": mov, "sujeitos": suj, "emocao": emo,
                     "lado": "esq" if variacao % 2 else "dir"}
                if k == 0 and ti == 0 and bi > 0:
                    p["transicao"] = tr.get("transicao") or ("fade" if tr.get("passagem_de_tempo") else "chicote" if emo in ENERGICAS else "corte")
                elif k == 0 and tr.get("transicao"):
                    p["transicao"] = tr["transicao"]
                planos.append(p)
    planos[0]["t0"] = 0.0
    planos[-1]["t1"] = duracao
    for a, b in zip(planos, planos[1:]):
        a["t1"] = b["t0"]
    return planos


def escolher(emo, suj, prin, seq, a, b, primeiro, anterior, variacao, inicio_video, foco, atores):
    """Escolhe (tipo, movimento) do plano."""
    q = suj[0] if suj else None
    if prin and prin["tipo"] == "abracar":
        return "dois", "orbita"
    if prin and prin["tipo"] == "puf":
        return "corpo", "push"
    if prin and prin["tipo"] in ("confete", "dinheiro", "comemorar", "dancar"):
        return "corpo", "orbita"
    if inicio_video:     # o primeiro plano é o gancho: rosto + número de perto, mesmo andando
        return ("close", "zoom_rapido") if emo == "gancho" and q else ("geral", "push")
    if q and _andando(seq, q, a, b):
        return "corpo", "seguir"
    if primeiro and len(atores) > 1 and (not anterior or anterior["tipo"] not in ("geral", "aereo")):
        return ("geral", "push") if variacao % 3 else ("aereo", "grua")
    if prin and prin["tipo"] == "indicador":
        ops = [("close", "push"), ("medio", "push"), ("plongee", "push"), ("contra_plongee", "push")]
        for k in range(len(ops)):
            tipo, mov = ops[(variacao + k) % len(ops)]
            if not (anterior and anterior["tipo"] == tipo and anterior["sujeitos"][:1] == suj[:1]):
                return tipo, mov
    if prin and prin["tipo"] in ("surpreso", "assustado", "cair_sentado"):
        return ("close", "zoom_rapido") if prin["tipo"] != "cair_sentado" else ("corpo", "tremor")
    if prin and prin["tipo"] in ("pegar", "mostrar", "abrir"):
        return "medio", "push"
    opcoes = list(PAR.GRAMATICA.get(emo, PAR.GRAMATICA["neutro"]))
    if len(foco) >= 2:
        opcoes = [("sobre_ombro", "fixo"), ("close", "push"), ("dois", "orbita")] + opcoes
    for k in range(len(opcoes)):
        tipo, mov = opcoes[(variacao + k) % len(opcoes)]
        if tipo in ("dois", "sobre_ombro") and len(set(foco or atores)) < 2:
            continue
        if anterior and anterior["tipo"] == tipo and anterior["sujeitos"][:1] == suj[:1]:
            continue
        return tipo, mov
    return "medio", "push"
