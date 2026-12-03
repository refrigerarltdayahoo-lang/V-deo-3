#!/usr/bin/env python3
"""Gera a narração por capítulo. Motor em dados/narracao.json ("voz"."motor"):
  edge        voz neural grátis da Microsoft (pacote edge-tts, sem chave; precisa de speech.platform.bing.com
              liberado na rede). Gera parágrafo a parágrafo e junta com uma pausa curta.
  elevenlabs  ElevenLabs (chave injetada pelo proxy do ambiente; dados em "voz_elevenlabs" quando não é o motor atual).

Uso:
  python3 tools/gerar_voz.py c01 c02 ...      # gera só esses capítulos
  python3 tools/gerar_voz.py --fala c04         # mostra o texto que vai para a voz
  python3 tools/gerar_voz.py --contar           # caracteres por capítulo

Saída: audio/voz/<id>.mp3. Capítulos já gerados não são refeitos (apague o mp3 para refazer).
A chave da ElevenLabs nunca aparece aqui: o proxy da sessão injeta o cabeçalho xi-api-key.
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

EXTENSO: dict[str, str] = {}  # o texto do Cruzeiro já traz percentuais por extenso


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
    if DADOS["voz"].get("motor") == "edge":
        return gerar_edge(cid, destino)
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


def gerar_edge(cid: str, destino: str) -> str:
    """Voz neural da Microsoft, parágrafo a parágrafo (cada um com até 5 tentativas), juntos num mp3 de alta taxa."""
    import asyncio
    import os as _os
    import ssl
    import subprocess
    import tempfile

    import aiohttp
    import edge_tts
    import edge_tts.communicate as _com

    voz = DADOS["voz"]
    cafile = _os.environ.get("SSL_CERT_FILE")
    if cafile:                                   # o proxy da sessão tem certificado próprio
        _com.SSL_CTX = ssl.create_default_context(cafile=cafile)
    proxy = _os.environ.get("HTTPS_PROXY") or _os.environ.get("https_proxy")
    formato = voz.get("formato", "audio-24khz-96kbitrate-mono-mp3")
    orig = aiohttp.ClientWebSocketResponse.send_str
    if not getattr(orig, "_formato", False):      # pede o mp3 de 96 kbps no lugar do padrão de 48 kbps
        async def send_str(self, data, *a, **k):
            return await orig(self, data.replace("audio-24khz-48kbitrate-mono-mp3", formato), *a, **k)
        send_str._formato = True
        aiohttp.ClientWebSocketResponse.send_str = send_str

    paragrafos = [p.strip() for p in fala(capitulo(cid)["texto"]).split("\n\n") if p.strip()]
    tmp = tempfile.mkdtemp(prefix=f"voz_{cid}_", dir=os.path.join(RAIZ, "build"))

    async def um(i, texto):
        arq = _os.path.join(tmp, f"{i:03d}.mp3")
        for k in range(5):
            try:
                await edge_tts.Communicate(texto, voz["voz"], rate=voz.get("velocidade", "+0%"), proxy=proxy).save(arq)
                if _os.path.getsize(arq) > 2000:
                    return arq
            except Exception as e:  # serviço fecha a conexão às vezes; tenta de novo
                print(f"  {cid} parágrafo {i + 1}: {type(e).__name__}, tentando de novo")
            await asyncio.sleep(3 * (k + 1))
        raise SystemExit(f"{cid}: parágrafo {i + 1} falhou")

    async def todos():
        arqs = []
        for i, p in enumerate(paragrafos):
            arqs.append(await um(i, p))
            await asyncio.sleep(0.8)
        return arqs

    arqs = asyncio.run(todos())
    pausa = voz.get("pausa_paragrafo", 0.45)
    entradas, filtro = [], ""
    for i, a in enumerate(arqs):
        entradas += ["-i", a]
        filtro += f"[{i}:a]aresample=24000,apad=pad_dur={pausa if i < len(arqs) - 1 else 0}[p{i}];"
    filtro += "".join(f"[p{i}]" for i in range(len(arqs))) + f"concat=n={len(arqs)}:v=0:a=1[s]"
    subprocess.run(["ffmpeg", "-y", "-v", "error", *entradas, "-filter_complex", filtro, "-map", "[s]",
                    "-ac", "1", "-ar", "24000", "-c:a", "libmp3lame", "-b:a", "192k", destino], check=True)
    import shutil
    shutil.rmtree(tmp, ignore_errors=True)
    n = sum(len(p) for p in paragrafos)
    print(f"{cid}: {n} caracteres, {len(arqs)} parágrafos -> {destino} ({_os.path.getsize(destino) // 1024} KB)", flush=True)
    return destino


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
