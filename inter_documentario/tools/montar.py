#!/usr/bin/env python3
"""Monta a linha do tempo do documentário a partir da narração e do roteiro visual.

Entradas: dados/narracao.json, dados/roteiro_visual.json, audio/voz/<cap>.mp3 e
audio/voz/<cap>.palavras.json (tools/transcrever_voz.py), dados/situacao_37a_rodada.json.
Saídas:
  src/timeline.js           planos com tempos (lidos pelo renderizador)
  build/plano_audio.json    onde cada trecho de voz entra, efeitos e trechos da trilha
  entrega/LEGENDAS_INTER.srt
Uso: python3 tools/montar.py
"""
from __future__ import annotations

import difflib
import json
import math
import os
import re
import subprocess
import sys
import unicodedata

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.normpath(os.path.join(AQUI, ".."))
sys.path.insert(0, AQUI)
import simular  # noqa: E402

NARR = json.load(open(os.path.join(RAIZ, "dados", "narracao.json"), encoding="utf-8"))
VIS = json.load(open(os.path.join(RAIZ, "dados", "roteiro_visual.json"), encoding="utf-8"))
CRED = json.load(open(os.path.join(RAIZ, "dados", "creditos_imagens.json"), encoding="utf-8")) \
    if os.path.exists(os.path.join(RAIZ, "dados", "creditos_imagens.json")) else {}

INICIO_VOZ = 0.35        # a narração começa logo (sem vinheta longa)
CARTELA = 2.7            # cartela de capítulo antes da fala
FIM_EXTRA = 5.0          # tela final depois da última fala
FPS = 30

NUM = {"dois": "2", "duas": "2", "tres": "3", "quatro": "4", "cinco": "5", "seis": "6", "sete": "7", "oito": "8",
       "nove": "9", "dez": "10", "onze": "11", "doze": "12", "zero": "0"}


def norm(p: str) -> str:
    p = unicodedata.normalize("NFD", p.lower())
    p = "".join(c for c in p if unicodedata.category(c) != "Mn")
    p = re.sub(r"[^a-z0-9]", "", p)
    return NUM.get(p, p)


def duracao(arq: str) -> float:
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", arq],
                         capture_output=True, text=True).stdout
    return float(out.strip())


def alinhar(texto: str, palavras: list[dict]) -> list[dict]:
    """Dá tempo a cada palavra do texto original usando as palavras reconhecidas."""
    orig = texto.split()
    a = [norm(w) for w in orig]
    b = [norm(p["w"]) for p in palavras]
    tempos: list = [None] * len(orig)
    sm = difflib.SequenceMatcher(a=a, b=b, autojunk=False)
    for blk in sm.get_matching_blocks():
        for k in range(blk.size):
            if a[blk.a + k]:
                p = palavras[blk.b + k]
                tempos[blk.a + k] = (p["a"], p["b"])
    # interpola o que não casou, proporcional ao número de letras
    n = len(orig)
    i = 0
    fim_total = palavras[-1]["b"] if palavras else 1.0
    while i < n:
        if tempos[i] is not None:
            i += 1
            continue
        j = i
        while j < n and tempos[j] is None:
            j += 1
        ini = tempos[i - 1][1] if i > 0 else (palavras[0]["a"] if palavras else 0.0)
        fim = tempos[j][0] if j < n else fim_total
        pesos = [max(1, len(orig[k])) for k in range(i, j)]
        tot = sum(pesos)
        t = ini
        for k, w in zip(range(i, j), pesos):
            d = (fim - ini) * w / tot
            tempos[k] = (t, t + d)
            t += d
        i = j
    return [{"w": w, "a": t[0], "b": t[1]} for w, t in zip(orig, tempos)]


def achar(tokens: list[dict], frase: str, desde: int = 0) -> int:
    alvo = [norm(w) for w in frase.split() if norm(w)]
    seq = [norm(t["w"]) for t in tokens]
    for i in range(desde, len(seq)):
        j, k = i, 0
        while j < len(seq) and k < len(alvo):
            if not seq[j]:
                j += 1
                continue
            if seq[j] != alvo[k]:
                break
            j += 1
            k += 1
        if k == len(alvo):
            return i
    for i in range(0, len(seq)):  # tenta do começo (frase anterior à âncora atual)
        if seq[i:i + len(alvo)] == alvo:
            return i
    raise SystemExit(f"frase não encontrada na narração: {frase!r}")


def fim_da_frase(tokens, frase, desde=0):
    i = achar(tokens, frase, desde)
    n = len([w for w in frase.split() if norm(w)])
    j, k = i, 0
    while k < n:
        if norm(tokens[j]["w"]):
            k += 1
        j += 1
    return j - 1


# --------------------------------------------------------------------------- simulações de tabela

CODIGOS = {"CRU-INT": ("INT", 1, 0), "GRE-MIR": ("GRE", 0, 1), "SAN-BOT": ("BOT", 1, 0), "REM-COR": ("COR", 1, 0)}


def tabela_de(jogos: dict) -> dict:
    """jogos = {"CRU-INT": [gols CRU, gols INT], ...}; jogos ausentes não foram 'jogados'."""
    t = {k: dict(simular.BASE[k]) for k in simular.CLUBES}

    def aplica(c, gf, ga):
        t[c]["gp"] += gf
        t[c]["gc"] += ga
        if gf > ga:
            t[c]["pts"] += 3
            t[c]["v"] += 1
        elif gf == ga:
            t[c]["pts"] += 1
    gm = None
    for chave, (mand, vis) in jogos.items():
        if chave == "CRU-INT":
            aplica("INT", vis, mand)
        elif chave == "GRE-MIR":
            aplica("GRE", mand, vis)
            aplica("MIR", vis, mand)
            gm = (mand, vis)
        elif chave == "SAN-BOT":
            aplica("BOT", vis, mand)
        elif chave == "REM-COR":
            aplica("COR", vis, mand)
    for c in simular.CLUBES:
        t[c]["sg"] = t[c]["gp"] - t[c]["gc"]
    # ordem com os critérios oficiais (mesmo código da simulação)
    orig = simular.BASE
    grupos, motivos = simular.ordenar(t, gm if gm else (0, 99))
    destino = simular.destino(grupos)
    ordem = [c for g in grupos for c in g]
    empatados = {c: [x for x in g if x != c] for g in grupos for c in g if len(g) > 1}
    return {"ordem": ordem, "times": {c: {k: t[c][k] for k in ("pts", "v", "sg", "gp")} for c in simular.CLUBES},
            "destino": destino, "empate": empatados, "motivos": [list(m[1]) for m in motivos], "base": orig is None}


# --------------------------------------------------------------------------- principal

def main():
    voz_dir = os.path.join(RAIZ, "audio", "voz")
    caps = NARR["capitulos"]
    pausas = VIS.get("pausas", [])
    t = 0.0
    segmentos, planos, palavras_glob, legendas_itens = [], [], [], []
    caps_info = []
    for ci, cap in enumerate(caps):
        cid = cap["id"]
        arq = os.path.join(voz_dir, f"{cid}.mp3")
        dur = duracao(arq)
        pal = json.load(open(os.path.join(voz_dir, f"{cid}.palavras.json"), encoding="utf-8"))
        toks = alinhar(cap["texto"], pal)
        # cortes de pausa (no silêncio entre duas palavras)
        cortes = []
        for p in pausas:
            if p["cap"] != cid:
                continue
            j = fim_da_frase(toks, p["depois"])
            if j + 1 < len(toks):
                corte = (toks[j]["b"] + toks[j + 1]["a"]) / 2
            else:
                corte = dur
            cortes.append((corte, p["s"]))
        cortes.sort()
        if ci == 0:
            inicio_cap = INICIO_VOZ
            card = None
        else:
            card = (t, t + CARTELA)
            inicio_cap = t + CARTELA
        # mapeia tempo do arquivo -> tempo global
        def glob(x, cortes=cortes, base=inicio_cap):
            extra = sum(s for c, s in cortes if x > c)
            return base + x + extra
        a = 0.0
        for c, s in cortes + [(dur, 0.0)]:
            if c > a:
                segmentos.append({"arquivo": f"audio/voz/{cid}.mp3", "de": round(a, 3), "ate": round(c, 3), "em": round(glob(a + 1e-6), 3)})
            a = c
        for tk in toks:
            tk["ga"], tk["gb"] = glob(tk["a"]), glob(tk["b"])
        fim_cap = glob(dur) + sum(s for c, s in cortes if c >= dur - 1e-6)
        caps_info.append({"id": cid, "titulo": cap["titulo"], "n": ci + 1, "card": card, "fala": [inicio_cap, fim_cap]})
        # planos do capítulo
        lista = VIS["capitulos"][cid]
        pos = 0
        inicio_planos = []
        for pl in lista:
            i = achar(toks, pl["em"], pos)
            pos = i
            ini = toks[i]["ga"] - 0.12
            if pl is lista[0]:
                ini = inicio_cap if card else 0.0
            inicio_planos.append(ini)
            pr = dict(pl)
            pr["cap"] = cid
            pr["t0"] = round(ini, 3)
            # âncoras internas
            for chave in ("estados", "marcos"):
                if chave in pr:
                    novos = []
                    pj = i
                    for e in pr[chave]:
                        ej = achar(toks, e["em"], pj)
                        pj = ej
                        ne = dict(e)
                        ne["t"] = round(max(ini, toks[ej]["ga"] - 0.08), 3)
                        if chave == "estados":
                            if e.get("base"):
                                ne["tab"] = tabela_de({})
                                ne["tab"]["simulacao"] = False
                            elif "sim" in e:
                                jogos = {"CRU-INT": [e["sim"]["INT"][1], e["sim"]["INT"][0]]}
                                ne["tab"] = tabela_de(jogos)
                                ne["jogos"] = jogos
                                ne["tab"]["simulacao"] = True
                            else:
                                ne["tab"] = tabela_de(e.get("jogos", {}))
                                ne["tab"]["simulacao"] = bool(e.get("jogos"))
                        novos.append(ne)
                    pr[chave] = novos
            planos.append(pr)
        # fins
        if card:
            planos.insert(len(planos) - len(lista), {"tipo": "capitulo", "n": ci + 1, "titulo": cap["titulo"], "cap": cid,
                                                       "t0": round(card[0], 3)})
        palavras_glob.extend({"w": tk["w"], "a": round(tk["ga"], 3), "b": round(tk["gb"], 3), "cap": cid} for tk in toks)
        t = fim_cap + 0.25
    total = t - 0.25 + FIM_EXTRA
    total = math.ceil(total * FPS) / FPS
    planos.sort(key=lambda p: p["t0"])
    for k, p in enumerate(planos):
        p["t1"] = round(planos[k + 1]["t0"] if k + 1 < len(planos) else total, 3)
    # distância POA-BH (mapa)
    def hav(a, b):
        R = 6371.0
        la1, lo1, la2, lo2 = map(math.radians, (a[0], a[1], b[0], b[1]))
        d = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
        return 2 * R * math.asin(math.sqrt(d))
    CID = {"POA": (-30.0277, -51.2287), "BH": (-19.8659, -43.9711), "SAN": (-23.9516, -46.3389), "BEL": (-1.3846, -48.4554)}
    km = round(hav(CID["POA"], CID["BH"]) / 10) * 10
    for p in planos:
        if p.get("tipo") == "mapa" and "{km}" in p.get("rotulo", ""):
            p["rotulo"] = p["rotulo"].replace("{km}", f"{km:,}".replace(",", "."))
    creditos = {k: {"autor": v.get("autor", ""), "licenca": v.get("licenca", ""), "titulo": v.get("titulo", "")} for k, v in CRED.items()}
    out = {"duracao": total, "fps": FPS, "planos": planos, "capitulos": caps_info, "palavras": palavras_glob,
           "creditos": creditos, "cidades": CID}
    os.makedirs(os.path.join(RAIZ, "src"), exist_ok=True)
    with open(os.path.join(RAIZ, "src", "timeline.js"), "w", encoding="utf-8") as f:
        f.write("// Gerado por tools/montar.py — não editar à mão\nwindow.TL = " + json.dumps(out, ensure_ascii=False) + ";\n")
    # plano de áudio
    os.makedirs(os.path.join(RAIZ, "build"), exist_ok=True)
    json.dump({"duracao": total, "voz": segmentos, "planos": [{k: p[k] for k in p if k in ("tipo", "t0", "t1", "cap", "estados", "marcos", "n")} for p in planos],
               "capitulos": caps_info}, open(os.path.join(RAIZ, "build", "plano_audio.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    # legendas
    srt = gerar_srt(palavras_glob)
    os.makedirs(os.path.join(RAIZ, "entrega"), exist_ok=True)
    open(os.path.join(RAIZ, "entrega", "LEGENDAS_INTER.srt"), "w", encoding="utf-8").write(srt)
    print(f"duração {total:.2f}s ({int(total // 60)}:{total % 60:04.1f}), {len(planos)} planos, {len(segmentos)} trechos de voz, distância POA-BH {km} km")
    for c in caps_info:
        print(f"  {c['id']} {c['titulo']:<40} fala {c['fala'][0]:7.2f} – {c['fala'][1]:7.2f}")


def fmt(t):
    ms = int(round(t * 1000))
    h, ms = divmod(ms, 3600000)
    m, ms = divmod(ms, 60000)
    s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def quebrar(texto, larg=42):
    if len(texto) <= larg:
        return texto
    palavras = texto.split()
    melhor, best = None, 1e9
    for i in range(1, len(palavras)):
        a, b = " ".join(palavras[:i]), " ".join(palavras[i:])
        if len(a) <= larg and len(b) <= larg:
            custo = abs(len(a) - len(b)) - (8 if a.endswith(",") else 0)
            if custo < best:
                best, melhor = custo, a + "\n" + b
    return melhor or texto


FRACAS = {"o", "a", "os", "as", "um", "uma", "de", "da", "do", "das", "dos", "com", "em", "no", "na", "nos", "nas",
          "e", "que", "por", "para", "pelo", "pela", "ao", "se", "mais", "sua", "seu"}


def gerar_srt(pals):
    cues, atual = [], []

    def fecha():
        if atual:
            cues.append(list(atual))
            atual.clear()
    for i, p in enumerate(pals):
        atual.append(p)
        txt = " ".join(x["w"] for x in atual)
        prox = pals[i + 1] if i + 1 < len(pals) else None
        fim_frase = p["w"][-1] in ".?!" or (prox is not None and prox["cap"] != p["cap"])
        pausa = prox is not None and prox["a"] - p["b"] > 0.55
        virgula = p["w"][-1] in ",:;" and len(txt) > 38
        if fim_frase or pausa or virgula or len(txt) > 84 or prox is None:
            if len(txt) < 14 and not (fim_frase or pausa) and prox is not None:
                continue
            # não termina legenda em palavra fraca (artigo, preposição, conjunção): ela passa para a próxima
            sobra = []
            while not (fim_frase or pausa or virgula) and len(atual) > 3 and norm(atual[-1]["w"]) in FRACAS:
                sobra.insert(0, atual.pop())
            fecha()
            atual.extend(sobra)
    def cabe(ws):
        t = " ".join(x["w"] for x in ws)
        return len(t) <= 42 or "\n" in quebrar(t)

    def dividir(ws):
        """Parte uma legenda que não cabe em duas linhas de 42 caracteres (prefere vírgula perto do meio)."""
        if cabe(ws) or len(ws) < 4:
            return [ws]
        meio = len(" ".join(x["w"] for x in ws)) / 2
        melhor, custo = None, 1e9
        acum = 0
        for k in range(1, len(ws)):
            acum += len(ws[k - 1]["w"]) + 1
            c = abs(acum - meio) - (30 if ws[k - 1]["w"][-1] in ",;:" else 0) + (40 if norm(ws[k - 1]["w"]) in FRACAS else 0)
            if c < custo:
                custo, melhor = c, k
        return dividir(ws[:melhor]) + dividir(ws[melhor:])

    cues = [p for c in cues for p in dividir(c)]
    # legenda curta demais (ex.: "Sim.") se junta à vizinha: à anterior se couber, senão à seguinte
    mudou = True
    while mudou:
        mudou = False
        for k, c in enumerate(cues):
            if c[-1]["b"] - c[0]["a"] >= 0.85 or len(cues) == 1:
                continue
            if k > 0 and cabe(cues[k - 1] + c) and c[0]["a"] - cues[k - 1][-1]["b"] < 0.8:
                cues[k - 1] = cues[k - 1] + c
                del cues[k]
                mudou = True
                break
            if k + 1 < len(cues) and cabe(c + cues[k + 1]) and cues[k + 1][0]["a"] - c[-1]["b"] < 0.8:
                cues[k + 1] = c + cues[k + 1]
                del cues[k]
                mudou = True
                break
    out = []
    for k, c in enumerate(cues):
        a = c[0]["a"]
        b = c[-1]["b"] + 0.2
        prox = cues[k + 1][0]["a"] if k + 1 < len(cues) else b + 5
        b = min(b, prox - 0.04)
        if b - a < 0.9:
            b = min(a + 0.9, prox - 0.04)
        txt = quebrar(" ".join(x["w"] for x in c))
        out.append(f"{k + 1}\n{fmt(a)} --> {fmt(b)}\n{txt}\n")
    return "\n".join(out)


if __name__ == "__main__":
    main()
