#!/usr/bin/env python3
"""Transcreve cada capítulo da narração (Whisper local do motor) e salva as palavras com tempo
em audio/voz/<id>.palavras.json. Uso (da raiz do repositório):
python3 cruzeiro_documentario/tools/transcrever_voz.py"""
import json, os, sys
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(RAIZ))
from motor_edicao.transcricao import transcrever
VOZ = os.path.join(RAIZ, "audio", "voz")
for f in sorted(os.listdir(VOZ)):
    if not f.endswith(".mp3"):
        continue
    destino = os.path.join(VOZ, f[:-4] + ".palavras.json")
    if os.path.exists(destino):
        continue
    ps = transcrever(os.path.join(VOZ, f), "pt", avisar=False)
    json.dump([{"w": p.texto, "a": round(p.inicio, 3), "b": round(p.fim, 3)} for p in ps],
              open(destino, "w", encoding="utf-8"), ensure_ascii=False)
    print(f, len(ps), "palavras:", " ".join(p.texto for p in ps)[:2000], flush=True)
