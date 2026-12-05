#!/usr/bin/env python3
"""Confere a pronúncia dos nomes próprios: alinha o texto do roteiro com o que o Whisper ouviu na narração
(audio/voz/<cap>.palavras.json) e lista os nomes que saíram diferentes. Uso: python3 tools/pronuncia.py"""
import difflib, json, os, re, unicodedata
RAIZ = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
MARC = re.compile(r"\[\[[^\]]*\]\]\s*")
def norm(p):
    p = unicodedata.normalize("NFD", p.lower())
    return re.sub(r"[^a-z0-9]", "", "".join(c for c in p if unicodedata.category(c) != "Mn"))
narr = json.load(open(os.path.join(RAIZ, "dados", "narracao.json"), encoding="utf-8"))
tot = 0
for c in narr["capitulos"]:
    arq = os.path.join(RAIZ, "audio", "voz", c["id"] + ".palavras.json")
    if not os.path.exists(arq):
        print(c["id"], "sem transcrição"); continue
    ouv = json.load(open(arq, encoding="utf-8"))
    rot = MARC.sub("", c["texto"]).split()
    A, B = [norm(w) for w in rot], [norm(p["w"]) for p in ouv]
    sm = difflib.SequenceMatcher(a=A, b=B, autojunk=False)
    casadas = sum(b.size for b in sm.get_matching_blocks())
    difs = []
    for op, a0, a1, b0, b1 in sm.get_opcodes():
        if op == "equal":
            continue
        trecho = " ".join(rot[a0:a1])
        if any(w[:1].isupper() for w in rot[a0:a1]) or op == "delete":
            difs.append(f"«{trecho}» → «{' '.join(p['w'] for p in ouv[b0:b1])}»")
    tot += len(difs)
    print(f"{c['id']}: {casadas}/{len(A)} palavras reconhecidas ({100 * casadas / max(1, len(A)):.0f}%)")
    for d in difs:
        print("   ", d)
print(tot, "diferenças em nomes/trechos")
