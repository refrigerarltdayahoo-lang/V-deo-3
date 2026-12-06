"""Gera cada fala do roteiro com as vozes neurais grátis da Microsoft (edge-tts).

Cada fala vira audio/voz/<id>.mp3 e audio/voz/<id>.palavras.json (tempo de cada palavra,
vindo do próprio serviço de voz, sem precisar de transcrição).

Uso:  pip install edge-tts
      python3 tools/gerar_vozes.py            # gera o que falta
      python3 tools/gerar_vozes.py --refazer  # gera tudo de novo
Rede: speech.platform.bing.com
"""
import asyncio
import json
import os
import ssl
import sys

import edge_tts
import edge_tts.communicate as _com
import edge_tts.network as _net

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
SAIDA = os.path.join(RAIZ, "audio", "voz")

# Atrás de um proxy que reassina o TLS, o edge-tts precisa confiar no certificado dele.
CA = os.environ.get("SSL_CERT_FILE") or ("/root/.ccr/ca-bundle.crt" if os.path.exists("/root/.ccr/ca-bundle.crt") else None)
if CA:
    _ctx = ssl.create_default_context(cafile=CA)
    _net.SSL_CTX = _ctx
    _com.SSL_CTX = _ctx
PROXY = os.environ.get("HTTPS_PROXY") or os.environ.get("https_proxy")


async def gerar(fala, voz):
    mp3 = os.path.join(SAIDA, f"{fala['id']}.mp3")
    pal = os.path.join(SAIDA, f"{fala['id']}.palavras.json")
    com = edge_tts.Communicate(fala["texto"], voz["voz"], rate=voz["rate"], pitch=voz["pitch"],
                               proxy=PROXY, boundary="WordBoundary")
    palavras = []
    with open(mp3, "wb") as f:
        async for ch in com.stream():
            if ch["type"] == "audio":
                f.write(ch["data"])
            elif ch["type"] == "WordBoundary":
                palavras.append({"p": ch["text"], "t0": round(ch["offset"] / 1e7, 3),
                                 "t1": round((ch["offset"] + ch["duration"]) / 1e7, 3)})
    with open(pal, "w", encoding="utf-8") as f:
        json.dump({"id": fala["id"], "quem": fala["quem"], "texto": fala["texto"], "palavras": palavras},
                  f, ensure_ascii=False, indent=1)
    return len(palavras)


async def main():
    refazer = "--refazer" in sys.argv
    so = [a for a in sys.argv[1:] if not a.startswith("--")]
    rot = json.load(open(os.path.join(RAIZ, "dados", "roteiro.json"), encoding="utf-8"))
    os.makedirs(SAIDA, exist_ok=True)
    for fala in rot["falas"]:
        if so and fala["id"] not in so:
            continue
        alvo = os.path.join(SAIDA, f"{fala['id']}.mp3")
        if os.path.exists(alvo) and not refazer and not so:
            continue
        n = await gerar(fala, rot["vozes"][fala["quem"]])
        print(f"{fala['id']} {fala['quem']:<9} {n:2d} palavras  {fala['texto']}")


if __name__ == "__main__":
    asyncio.run(main())
