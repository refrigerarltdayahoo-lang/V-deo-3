#!/usr/bin/env python3
"""Gera a narração por capítulo na ElevenLabs (chave injetada pelo proxy do ambiente).

Uso:
  python3 tools/gerar_voz.py c01 c02 ...      # gera só esses capítulos
  python3 tools/gerar_voz.py --fala c04         # mostra o texto que vai para a voz
  python3 tools/gerar_voz.py --contar           # caracteres por capítulo

Saída: audio/voz/<id>.mp3. Capítulos já gerados não são refeitos (apague o mp3 para refazer).
A chave nunca aparece aqui: o proxy da sessão injeta o cabeçalho xi-api-key.
"""
from __future__ import annotations

import json
import os
import sys
import time
import urllib.request

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.normpath(os.path.join(AQUI, ".."))
DADOS = json.load(open(os.path.join(RAIZ, "dados", "narracao.json"), encoding="utf-8"))
SAIDA = os.path.join(RAIZ, "audio", "voz")

EXTENSO = {
    "88,8%": "oitenta e oito vírgula oito por cento",
    "58,1%": "cinquenta e oito vírgula um por cento",
}


def fala(texto: str) -> str:
    t = texto
    for a, b in EXTENSO.items():
        t = t.replace(a, b)
    for a, b in DADOS["pronuncia"].items():
        t = t.replace(a, b)
    return t.strip()


def capitulo(cid: str) -> dict:
    for c in DADOS["capitulos"]:
        if c["id"] == cid:
            return c
    raise SystemExit(f"capítulo {cid} não existe")


def gerar(cid: str) -> str:
    os.makedirs(SAIDA, exist_ok=True)
    destino = os.path.join(SAIDA, f"{cid}.mp3")
    if os.path.exists(destino) and os.path.getsize(destino) > 10000:
        print(f"{cid}: já existe")
        return destino
    voz = DADOS["voz"]
    corpo = {
        "text": fala(capitulo(cid)["texto"]),
        "model_id": voz["modelo"],
        "language_code": "pt",
        "voice_settings": voz["ajustes"],
        "seed": 2026,
    }
    url = f"https://api.elevenlabs.io/v1/text-to-speech/{voz['voice_id']}?output_format=mp3_44100_128"
    for tentativa in range(4):
        req = urllib.request.Request(url, data=json.dumps(corpo).encode(), method="POST",
                                     headers={"Content-Type": "application/json", "xi-api-key": "proxy-injected"})
        try:
            with urllib.request.urlopen(req, timeout=300) as r:
                dados = r.read()
            open(destino, "wb").write(dados)
            print(f"{cid}: {len(corpo['text'])} caracteres -> {destino} ({len(dados)//1024} KB)")
            return destino
        except urllib.error.HTTPError as e:
            msg = e.read().decode(errors="replace")[:300]
            print(f"{cid}: HTTP {e.code} {msg}")
            if e.code in (401, 402, 403):
                raise SystemExit(1)
        except Exception as e:  # rede
            print(f"{cid}: erro {e}")
        time.sleep(5 * (tentativa + 1))
    raise SystemExit(f"{cid}: falhou")


def main():
    args = sys.argv[1:]
    if not args or args[0] == "--contar":
        tot = 0
        for c in DADOS["capitulos"]:
            n = len(fala(c["texto"]))
            tot += n
            print(c["id"], n)
        print("total", tot)
        return
    if args[0] == "--fala":
        for cid in args[1:]:
            print(fala(capitulo(cid)["texto"]))
        return
    for cid in args:
        gerar(cid)


if __name__ == "__main__":
    main()
