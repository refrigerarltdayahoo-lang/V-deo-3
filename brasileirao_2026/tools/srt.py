#!/usr/bin/env python3
"""Legendas SRT (duas linhas de até 42 caracteres), copiado de cruzeiro_documentario/tools/montar.py."""
import re
import unicodedata

NUM = {"um": "1", "uma": "1", "dois": "2", "duas": "2", "tres": "3", "quatro": "4", "cinco": "5", "seis": "6", "sete": "7",
       "oito": "8", "nove": "9", "dez": "10", "onze": "11", "doze": "12", "zero": "0"}


def norm(p: str) -> str:
    p = unicodedata.normalize("NFD", p.lower())
    p = "".join(c for c in p if unicodedata.category(c) != "Mn")
    p = re.sub(r"[^a-z0-9]", "", p)
    return NUM.get(p, p)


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
            # duração na tela: a legenda vai até 0,2 s depois da fala, mas para antes da seguinte começar
            fim = min(c[-1]["b"] + 0.2, cues[k + 1][0]["a"] - 0.04) if k + 1 < len(cues) else c[-1]["b"] + 0.2
            if fim - c[0]["a"] >= 0.85 or len(cues) == 1:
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
    fim_ant = 0.0
    for k, c in enumerate(cues):
        a = c[0]["a"]
        b = c[-1]["b"] + 0.2
        prox = cues[k + 1][0]["a"] if k + 1 < len(cues) else b + 5
        b = min(b, prox - 0.04)
        if b - a < 0.9:
            b = min(a + 0.9, prox - 0.04)
        if b - a < 0.9:  # sem espaço depois: entra um pouco antes, na pausa que sobra da legenda anterior (até 0,4 s)
            a = max(fim_ant + 0.04, b - 0.9, a - 0.4)
        fim_ant = b
        txt = quebrar(" ".join(x["w"] for x in c))
        out.append(f"{k + 1}\n{fmt(a)} --> {fmt(b)}\n{txt}\n")
    return "\n".join(out)


