#!/usr/bin/env python3
"""Narração por capítulo com a MESMA voz do documentário do Cruzeiro: voz neural grátis da Microsoft
(Brian multilíngue, en-US-BrianMultilingualNeural, +5%, mp3 96 kbps, 0,45 s entre parágrafos), gerada
parágrafo a parágrafo e juntada com ffmpeg. Código de síntese copiado de cruzeiro_documentario/tools/gerar_voz.py.
Este projeto NÃO usa ElevenLabs nem serviço pago: se o motor não for "edge", o script para.

Uso:
  python3 tools/gerar_voz.py c00 c01 ...   # gera esses capítulos (os já gerados não são refeitos)
  python3 tools/gerar_voz.py --todos        # todos os capítulos que faltam
  python3 tools/gerar_voz.py --fala c04     # mostra o texto exatamente como vai para a voz
Saída: audio/voz/<id>.mp3
"""
from __future__ import annotations

import json
import os
import re
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.normpath(os.path.join(AQUI, ".."))
DADOS = json.load(open(os.path.join(RAIZ, "dados", "narracao.json"), encoding="utf-8"))
SAIDA = os.path.join(RAIZ, "audio", "voz")
MARC = re.compile(r"\[\[[^\]]*\]\]\s*")


def fala(texto: str) -> str:
    t = MARC.sub("", texto)                      # marcadores visuais não são lidos
    for a, b in DADOS["pronuncia"].items():
        t = t.replace(a, b)
    t = re.sub(r"[ \t]+", " ", t)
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
    if DADOS["voz"].get("motor") != "edge":
        raise SystemExit("este projeto só usa a voz grátis (motor edge)")
    return gerar_edge(cid, destino)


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
    if not args:
        raise SystemExit(__doc__)
    if args[0] == "--fala":
        for cid in args[1:]:
            print(fala(capitulo(cid)["texto"]))
        return
    if args[0] == "--todos":
        args = [c["id"] for c in DADOS["capitulos"]]
    for cid in args:
        gerar(cid)


if __name__ == "__main__":
    main()
