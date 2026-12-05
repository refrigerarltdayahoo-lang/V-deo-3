#!/usr/bin/env python3
"""Monta a linha do tempo do documentário longo a partir da narração e dos marcadores do roteiro.

Sincronia automática: cada marcador [[tipo:args]] do roteiro vira um plano que começa na primeira palavra
falada depois dele (tempo tirado da transcrição da própria narração, audio/voz/<id>.palavras.json).
Cada capítulo de clube abre com uma cartela; os planos de um capítulo terminam onde começa o próximo.

Entradas: dados/narracao.json (tools/roteiro.py), audio/voz/<id>.mp3 e .palavras.json (tools/transcrever_voz.py),
          dados/creditos_imagens.json
Saídas:   src/timeline.js, build/plano_audio.json, entrega/LEGENDAS.srt (ou build/LEGENDAS_PREVIA.srt)
Uso:      python3 tools/montar.py            (todos os capítulos precisam de voz e transcrição)
          python3 tools/montar.py --estimar  (capítulos sem voz entram com tempo estimado, em silêncio: só prévia)
"""
from __future__ import annotations

import difflib
import json
import os
import re
import subprocess
import sys
import unicodedata

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.normpath(os.path.join(AQUI, ".."))
sys.path.insert(0, AQUI)
from gerar_voz import fala  # noqa: E402  (mesmo texto que foi para a voz)

NARR = json.load(open(os.path.join(RAIZ, "dados", "narracao.json"), encoding="utf-8"))
CRED = json.load(open(os.path.join(RAIZ, "dados", "creditos_imagens.json"), encoding="utf-8"))
# fotos baixadas e depois recusadas na conferência de licença (motivo em dados/fotos_recusadas.json): nenhum plano as usa
_REC = os.path.join(RAIZ, "dados", "fotos_recusadas.json")
RECUSADAS = json.load(open(_REC, encoding="utf-8")) if os.path.exists(_REC) else {}
DADOS = json.loads(open(os.path.join(RAIZ, "src", "dados.js"), encoding="utf-8").read().split("=", 1)[1].rstrip().rstrip(";"))

FPS = 30
CARTELA = 3.2          # cartela de capítulo antes da fala
INICIO_VOZ = 0.35      # fala começa logo depois da cartela
RESPIRO = 1.5          # silêncio entre o fim de um capítulo e a cartela seguinte
FIM_EXTRA = 6.0        # créditos depois da última fala
MAX_PLANO = 11.0       # plano mais longo que isso ganha um segundo movimento (sub-plano)
MARC = re.compile(r"\[\[([a-z_0-9]+)(?::([^\]]*))?\]\]\s*")

NUM = {"um": "1", "uma": "1", "dois": "2", "duas": "2", "tres": "3", "quatro": "4", "cinco": "5", "seis": "6", "sete": "7",
       "oito": "8", "nove": "9", "dez": "10", "onze": "11", "doze": "12", "zero": "0"}
# trilha por capítulo (clima da música composta pelo motor; ver tools/mixar.py)
CLIMA = {"c00": "tensao", "c01": "abertura", "c22": "esperanca", "c23": "final"}
CLIMA_CLUBE = {"CHA": "drama", "REM": "drama", "INT": "drama", "BOT": "drama", "GRE": "tensao", "MIR": "tensao",
               "VIT": "leve", "CTB": "leve", "COR": "tensao", "SPA": "tensao", "CAM": "tensao", "VAS": "virada",
               "RBB": "leve", "SAN": "virada", "ATP": "leve", "BAH": "leve", "FLU": "tensao", "CRU": "virada",
               "PAL": "epico", "FLA": "epico"}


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
    """Dá tempo a cada palavra do texto falado usando as palavras reconhecidas (mesmo método do Cruzeiro)."""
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
    n = len(orig)
    fim_total = palavras[-1]["b"] if palavras else 1.0
    i = 0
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


def estimadas(texto: str) -> tuple[list[dict], float]:
    """Sem voz: 13,1 caracteres por segundo (ritmo medido na voz do Cruzeiro) e 0,45 s entre parágrafos."""
    t, out = 0.2, []
    for par in texto.split("\n\n"):
        for w in par.split():
            d = (len(w) + 1) / 13.1
            out.append({"w": w, "a": t, "b": t + d})
            t += d
        t += 0.45
    return out, t + 0.2


def capitulo_tempos(c: dict, estimar: bool):
    falado = fala(c["texto"])
    mp3 = os.path.join(RAIZ, "audio", "voz", f"{c['id']}.mp3")
    pj = os.path.join(RAIZ, "audio", "voz", f"{c['id']}.palavras.json")
    if os.path.exists(mp3) and os.path.exists(pj):
        pal = json.load(open(pj, encoding="utf-8"))
        return alinhar(falado, pal), duracao(mp3), False
    if not estimar:
        raise SystemExit(f"{c['id']}: falta voz ou transcrição (rode gerar_voz.py e transcrever_voz.py) ou use --estimar")
    pal, dur = estimadas(falado)
    return alinhar(falado, pal), dur, True


def indice_marcadores(c: dict) -> list[int]:
    """Posição (em palavras do texto falado) onde cada marcador começa."""
    out = []
    for m in c["marcadores"]:
        antes = fala(m["antes"]) if m["antes"] else ""
        out.append(len(antes.split()))
    return out


def resolver(tipo: str, args: list[str], clube: str | None, cap: str) -> dict:
    """Completa os dados do plano a partir de dados/ (para a cena não precisar adivinhar nada)."""
    p = {"tipo": tipo, "args": args, "clube": clube}
    if tipo == "foto":
        nome = args[0]
        arq = next((f for f in os.listdir(os.path.join(RAIZ, "assets", "fotos")) if os.path.splitext(f)[0] == nome), None)
        if not arq:  # ainda não baixada: usa o nome (com a extensão certa) da lista de imagens
            lista = json.load(open(os.path.join(RAIZ, "dados", "lista_imagens.json"), encoding="utf-8"))
            arq = next((f for f in lista if os.path.splitext(f)[0] == nome), nome + ".jpg")
            print(f"  aviso: foto {nome} não está em assets/fotos")
        p["img"] = arq
        p["legenda"] = DADOS["legendas"].get(arq, "")
    if tipo == "jogo":
        a = args[0]
        sig = clube
        r = int(a[1:]) if a.startswith("r") else int(a)
        jg = next(j for j in DADOS["clubes"][sig]["jogos"] if j["rodada"] == r)
        casa, fora = (sig, jg["adv"]) if jg["casa"] else (jg["adv"], sig)
        gc, gf = (jg["gp"], jg["gc"]) if jg["casa"] else (jg["gc"], jg["gp"])
        ctx = DADOS["contexto_jogo"].get(f"{sig}-{jg['adv']}-{r}") or DADOS["contexto_jogo"].get(f"{jg['adv']}-{sig}-{r}") or ""
        p.update({"casa": casa, "fora": fora, "gc": gc, "gf": gf, "rodada": r, "data": jg["data"], "local": jg["local"], "ctx": ctx})
    if tipo == "abertura":
        p["img"] = DADOS["clubes"][clube]["foto"]
        p["legenda"] = DADOS["legendas"].get(p["img"], "")
    if tipo == "placar":
        pl = DADOS["placares"][args[0]]
        if pl.get("foto"):
            p["img"] = pl["foto"]
    if tipo == "jogador":
        j = DADOS["jogadores"][args[0]]
        if j.get("foto"):
            p["img"] = j["foto"]
    if tipo == "mercado" and DADOS["mercado"][args[0]].get("foto"):
        p["img"] = DADOS["mercado"][args[0]]["foto"]
    if tipo == "premio" and DADOS["premios"][args[0]].get("foto"):
        p["img"] = DADOS["premios"][args[0]]["foto"]
    if tipo == "trofeu" and args and args[0] == "libertadores":
        # a foto da taça disponível no Commons é da exposição do Botafogo (2024): não serve aqui.
        # Usamos o estádio da final.
        p["img"] = "centenario.jpg"
    if tipo == "tecnicos" and not args:
        p["fotos"] = [t["foto"] for t in DADOS["tecnicos"][clube] if t.get("foto")]
    if p.get("img") in RECUSADAS:
        del p["img"]
    if p.get("fotos"):
        p["fotos"] = [f for f in p["fotos"] if f not in RECUSADAS]
    return p


def frases_do_plano(palavras: list[dict], voz0: float, t0: float, t1: float) -> list:
    """Frases faladas durante o plano: [início relativo ao plano, texto]. As cenas usam para revelar e destacar
    cada item no momento em que a narração chega nele (em vez de mostrar tudo no começo e ficar parado)."""
    out, atual, ini = [], [], None
    for i, w in enumerate(palavras):
        ta = voz0 + w["a"]
        if ta < t0 - 0.05 or ta >= t1:
            continue
        if not atual:
            ini = ta
        atual.append(w["w"])
        if re.search(r"[.!?]$", w["w"]):
            out.append([round(max(0.0, ini - t0), 2), " ".join(atual)[:160]])
            atual = []
    if atual:
        out.append([round(max(0.0, ini - t0), 2), " ".join(atual)[:160]])
    return out


def main():
    estimar = "--estimar" in sys.argv
    planos, capitulos, pal_glob, audio = [], [], [], []
    t = 0.0
    previa = False
    n_clube = 0
    for c in NARR["capitulos"]:
        palavras, dur, est = capitulo_tempos(c, estimar)
        previa = previa or est
        tem_cartela = c["id"] != "c00"
        ini_cap = t
        if tem_cartela:
            if c["clube"]:
                n_clube += 1
            planos.append({"tipo": "cartela", "t0": t, "t1": t + CARTELA, "cap": c["id"], "clube": c["clube"],
                           "args": [c["titulo"]]})
            t += CARTELA
        voz0 = t + INICIO_VOZ
        audio.append({"cap": c["id"], "arquivo": f"audio/voz/{c['id']}.mp3", "inicio": round(voz0, 3), "dur": round(dur, 3),
                      "estimado": est, "clima": CLIMA.get(c["id"]) or CLIMA_CLUBE.get(c["clube"] or "", "leve")})
        fim_fala = voz0 + dur
        idx = indice_marcadores(c)
        marcs = c["marcadores"]
        inicio_planos = []
        for m, k in zip(marcs, idx):
            k = min(k, len(palavras) - 1)
            t_m = voz0 + palavras[k]["a"] - 0.12
            if not inicio_planos:
                t_m = voz0 - INICIO_VOZ  # o primeiro plano cobre o começo do capítulo
            t_m = max(t_m, inicio_planos[-1][0] + 1.2) if inicio_planos else t_m
            inicio_planos.append((t_m, m))
        fim_cap = fim_fala + (FIM_EXTRA if c["id"] == NARR["capitulos"][-1]["id"] else RESPIRO)
        for i, (t_m, m) in enumerate(inicio_planos):
            t1 = inicio_planos[i + 1][0] if i + 1 < len(inicio_planos) else fim_cap
            p = resolver(m["tipo"], m["args"], c["clube"], c["id"])
            p.update({"t0": round(t_m, 3), "t1": round(t1, 3), "cap": c["id"], "k": len(planos)})
            p["frases"] = frases_do_plano(palavras, voz0, t_m, t1)
            planos.append(p)
        for w in palavras:
            pal_glob.append({"w": w["w"], "a": voz0 + w["a"], "b": voz0 + w["b"], "cap": c["id"]})
        capitulos.append({"id": c["id"], "titulo": c["titulo"], "clube": c["clube"], "t0": round(ini_cap, 3),
                          "t1": round(fim_cap, 3), "card": [round(ini_cap, 3), round(ini_cap + CARTELA, 3)] if tem_cartela else None,
                          "n": n_clube if c["clube"] else None})
        t = fim_cap
    duracao_total = round(t, 3)
    usados = set()
    for p in planos:
        for k in ("img",):
            if p.get(k):
                usados.add(p[k])
        for f in p.get("fotos", []):
            usados.add(f)
    for c in DADOS["clubes"].values():
        usados.add(c["foto"])
    creditos = {k: {"autor": v.get("autor", ""), "licenca": v.get("licenca", ""), "pagina": v.get("pagina", "")}
                for k, v in CRED.items() if k in usados}
    tl = {"duracao": duracao_total, "fps": FPS, "planos": planos, "capitulos": capitulos, "creditos": creditos}
    open(os.path.join(RAIZ, "src", "timeline.js"), "w", encoding="utf-8").write(
        "// Gerado por tools/montar.py. Não editar à mão.\nwindow.TL = " + json.dumps(tl, ensure_ascii=False) + ";\n")
    os.makedirs(os.path.join(RAIZ, "build"), exist_ok=True)
    json.dump({"duracao": duracao_total, "voz": audio, "capitulos": capitulos, "previa": previa,
               "palavras": [dict(w=p["w"], a=round(p["a"], 3), b=round(p["b"], 3)) for p in pal_glob]},
              open(os.path.join(RAIZ, "build", "plano_audio.json"), "w", encoding="utf-8"),
              ensure_ascii=False, indent=1)
    # legendas com o texto do roteiro (não com o que a voz pronunciou: "Hellmann", não "Rélman")
    exib = []
    for c in NARR["capitulos"]:
        exib += [{"w": w, "cap": c["id"]} for w in MARC.sub("", c["texto"]).split()]
    srt_pal = []
    if len(exib) == len(pal_glob):
        srt_pal = [dict(p, w=e["w"]) for p, e in zip(pal_glob, exib)]
    else:  # alinhamento palavra a palavra entre texto de tela e texto falado
        by_cap = {}
        for p in pal_glob:
            by_cap.setdefault(p["cap"], []).append(p)
        for c in NARR["capitulos"]:
            ex = MARC.sub("", c["texto"]).split()
            fa = by_cap.get(c["id"], [])
            sm = difflib.SequenceMatcher(a=[norm(x) for x in ex], b=[norm(x["w"]) for x in fa], autojunk=False)
            mapa = {}
            for op, a0, a1, b0, b1 in sm.get_opcodes():
                for k in range(a0, a1):
                    j = b0 + min(k - a0, max(0, b1 - b0 - 1)) if b1 > b0 else max(0, b0 - 1)
                    mapa[k] = fa[min(j, len(fa) - 1)]
            srt_pal += [{"w": w, "a": mapa[k]["a"], "b": mapa[k]["b"], "cap": c["id"]} for k, w in enumerate(ex)]
    from srt import gerar_srt
    srt = gerar_srt(srt_pal)
    destino = os.path.join(RAIZ, "build", "LEGENDAS_PREVIA.srt") if previa else os.path.join(RAIZ, "entrega", "LEGENDAS.srt")
    os.makedirs(os.path.dirname(destino), exist_ok=True)
    open(destino, "w", encoding="utf-8").write(srt)
    print(f"duração {duracao_total / 60:.1f} min · {len(planos)} planos · {len(capitulos)} capítulos{' · PRÉVIA (tempos estimados)' if previa else ''}")
    longos = [p for p in planos if p["t1"] - p["t0"] > 14]
    for p in longos:
        print(f"  plano longo: {p['cap']} {p['tipo']} {p['t1'] - p['t0']:.1f}s")
    for c in capitulos:
        print(f"  {c['id']} {c['titulo']:<24} {c['t0'] / 60:6.2f} – {c['t1'] / 60:6.2f} min")


if __name__ == "__main__":
    main()
