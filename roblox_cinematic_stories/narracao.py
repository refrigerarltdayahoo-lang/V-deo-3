"""Narração com o tempo de cada palavra (a base de toda a sincronia: legendas, cortes, ações).

Fontes:
- ``edge``      (padrão) Microsoft Edge TTS, gratuito, devolve o início/fim de cada palavra.
- ``elevenlabs`` endpoint /with-timestamps (só se houver créditos; a chave nunca aparece aqui:
                 o proxy do ambiente injeta a credencial). Cai para ``edge`` sem créditos.
- ``arquivo``    áudio já gravado (voz do usuário, MP3 da ElevenLabs...) alinhado pelo Whisper local.

Em todos os casos as palavras do roteiro são alinhadas às palavras ouvidas (as do roteiro mandam no
texto da legenda; o áudio manda no tempo).
"""
from __future__ import annotations

import asyncio
import base64
import difflib
import hashlib
import json
import os
import re
import subprocess
import unicodedata

from . import parametros as PAR

CACHE = os.path.join(os.path.expanduser("~"), ".cache", "roblox_cinematic_stories", "voz")


def normalizar(p: str) -> str:
    p = unicodedata.normalize("NFD", p.lower())
    p = "".join(c for c in p if unicodedata.category(c) != "Mn")
    return re.sub(r"[^a-z0-9]", "", p)


def tokens(texto: str) -> list[str]:
    """Palavras do roteiro como serão mostradas (marcas *destaque* preservadas)."""
    return [t for t in re.split(r"\s+", texto.strip()) if t and normalizar(t.replace("*", ""))]


def limpar(texto: str) -> str:
    """Texto que vai para a voz (sem as marcas de destaque)."""
    return re.sub(r"\s+", " ", texto.replace("*", "")).strip()


def _duracao(arq: str) -> float:
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", arq],
                       capture_output=True, text=True, check=True)
    return float(r.stdout.strip())


# ---------------------------------------------------------------- Edge TTS
async def _edge(texto: str, voz: str, velocidade: str, tom: str, destino: str) -> list[dict]:
    import edge_tts
    if os.path.isfile("/root/.ccr/ca-bundle.crt") and not os.environ.get("SSL_CERT_FILE"):
        os.environ["SSL_CERT_FILE"] = "/root/.ccr/ca-bundle.crt"
    proxy = os.environ.get("HTTPS_PROXY") or os.environ.get("https_proxy")
    com = edge_tts.Communicate(texto, voz, rate=velocidade, pitch=tom, boundary="WordBoundary", proxy=proxy)
    palavras = []
    with open(destino, "wb") as f:
        async for ch in com.stream():
            if ch["type"] == "audio":
                f.write(ch["data"])
            elif ch["type"] == "WordBoundary":
                t0 = ch["offset"] / 1e7
                palavras.append({"texto": ch["text"], "t0": t0, "t1": t0 + ch["duration"] / 1e7})
    return palavras


def edge(texto: str, voz: str = PAR.VOZ_PADRAO, velocidade: str = PAR.VELOCIDADE_PADRAO, tom: str = "+0Hz") -> tuple[str, list[dict]]:
    os.makedirs(CACHE, exist_ok=True)
    chave = hashlib.sha1(json.dumps(["edge", texto, voz, velocidade, tom]).encode()).hexdigest()[:16]
    mp3, js = os.path.join(CACHE, f"edge_{chave}.mp3"), os.path.join(CACHE, f"edge_{chave}.json")
    if not (os.path.isfile(mp3) and os.path.isfile(js)):
        ultimo = None
        for _ in range(3):
            try:
                pal = asyncio.run(_edge(texto, voz, velocidade, tom, mp3 + ".tmp"))
                if pal:
                    break
            except Exception as e:  # rede instável: tenta de novo
                ultimo = e
        else:
            raise RuntimeError(f"Edge TTS falhou: {ultimo}")
        os.replace(mp3 + ".tmp", mp3)
        json.dump(pal, open(js, "w"), ensure_ascii=False)
    return mp3, json.load(open(js))


# ---------------------------------------------------------------- ElevenLabs (opcional)
def _eleven_creditos() -> int | None:
    import urllib.request
    try:
        req = urllib.request.Request("https://api.elevenlabs.io/v1/user/subscription", headers={"xi-api-key": "proxy"})
        d = json.load(urllib.request.urlopen(req, timeout=20))
        return int(d.get("character_limit", 0)) - int(d.get("character_count", 0))
    except Exception:
        return None


def elevenlabs(texto: str, voz_id: str, modelo: str = "eleven_multilingual_v2") -> tuple[str, list[dict]]:
    import urllib.request
    os.makedirs(CACHE, exist_ok=True)
    chave = hashlib.sha1(json.dumps(["11", texto, voz_id, modelo]).encode()).hexdigest()[:16]
    mp3, js = os.path.join(CACHE, f"el_{chave}.mp3"), os.path.join(CACHE, f"el_{chave}.json")
    if os.path.isfile(mp3) and os.path.isfile(js):
        return mp3, json.load(open(js))
    cred = _eleven_creditos()
    if cred is None or cred < len(texto) + 50:
        raise RuntimeError(f"ElevenLabs sem créditos suficientes ({cred} caracteres livres para {len(texto)})")
    corpo = json.dumps({"text": texto, "model_id": modelo}).encode()
    req = urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{voz_id}/with-timestamps?output_format=mp3_44100_128",
                                 data=corpo, headers={"xi-api-key": "proxy", "Content-Type": "application/json"})
    d = json.load(urllib.request.urlopen(req, timeout=120))
    open(mp3, "wb").write(base64.b64decode(d["audio_base64"]))
    al = d["alignment"]
    palavras, atual, t0 = [], "", None
    for c, a, b in zip(al["characters"], al["character_start_times_seconds"], al["character_end_times_seconds"]):
        if c.isspace():
            if atual:
                palavras.append({"texto": atual, "t0": t0, "t1": fim})
            atual, t0 = "", None
            continue
        if t0 is None:
            t0 = a
        atual += c
        fim = b
    if atual:
        palavras.append({"texto": atual, "t0": t0, "t1": fim})
    json.dump(palavras, open(js, "w"), ensure_ascii=False)
    return mp3, palavras


# ---------------------------------------------------------------- áudio pronto + Whisper
def de_arquivo(arquivo: str) -> list[dict]:
    from motor_edicao import transcricao
    ok, msg = transcricao.disponivel()
    if not ok:
        raise RuntimeError("transcrição indisponível: " + msg + " (rode python3 -m motor_edicao instalar-transcricao)")
    return [{"texto": p.texto, "t0": p.inicio, "t1": p.fim} for p in transcricao.transcrever(arquivo)]


# ---------------------------------------------------------------- alinhamento roteiro ↔ áudio
def alinhar(roteiro: list[str], ouvidas: list[dict], duracao: float) -> list[dict]:
    """Dá a cada palavra do roteiro o tempo da palavra ouvida correspondente (interpola as que faltarem)."""
    a = [normalizar(t.replace("*", "")) for t in roteiro]
    b = [normalizar(p["texto"]) for p in ouvidas]
    tempos: list[tuple[float, float] | None] = [None] * len(a)
    sm = difflib.SequenceMatcher(a=a, b=b, autojunk=False)
    for bloco in sm.get_opcodes():
        op, i1, i2, j1, j2 = bloco
        if op == "equal":
            for k in range(i2 - i1):
                tempos[i1 + k] = (ouvidas[j1 + k]["t0"], ouvidas[j1 + k]["t1"])
        elif op == "replace" and j2 > j1:
            # ex.: "35" falado como "trinta e cinco": distribui o trecho ouvido entre as palavras do roteiro
            t0, t1 = ouvidas[j1]["t0"], ouvidas[j2 - 1]["t1"]
            n = i2 - i1
            for k in range(n):
                tempos[i1 + k] = (t0 + (t1 - t0) * k / n, t0 + (t1 - t0) * (k + 1) / n)
    # buracos: interpola entre vizinhos
    for i in range(len(a)):
        if tempos[i] is None:
            ant = next((tempos[j][1] for j in range(i - 1, -1, -1) if tempos[j]), 0.0)
            prox = next((tempos[j][0] for j in range(i + 1, len(a)) if tempos[j]), duracao)
            tempos[i] = (ant, max(ant + 0.05, min(prox, ant + 0.35)))
    return [{"texto": roteiro[i], "t0": round(tempos[i][0], 3), "t1": round(tempos[i][1], 3)} for i in range(len(a))]


def narrar(texto: str, opcoes: dict | None = None) -> dict:
    """Gera (ou lê) a narração e devolve {arquivo, duracao, palavras:[{texto,t0,t1}], fonte}."""
    o = opcoes or {}
    roteiro = tokens(texto)
    fonte = o.get("fonte", "edge")
    if o.get("arquivo"):
        arq = os.path.abspath(o["arquivo"])
        ouvidas = de_arquivo(arq)
        fonte = "arquivo"
    else:
        arq = ouvidas = None
        if fonte == "elevenlabs":
            try:
                arq, ouvidas = elevenlabs(limpar(texto), o.get("voz_id", "pNInz6obpgDQGcFmaJgB"), o.get("modelo", "eleven_multilingual_v2"))
            except Exception as e:
                print(f"  aviso: {e}; usando Edge TTS")
                fonte = "edge"
        if arq is None:
            arq, ouvidas = edge(limpar(texto), o.get("voz", PAR.VOZ_PADRAO), o.get("velocidade", PAR.VELOCIDADE_PADRAO), o.get("tom", "+0Hz"))
    dur = _duracao(arq)
    return {"arquivo": arq, "duracao": dur, "palavras": alinhar(roteiro, ouvidas, dur), "fonte": fonte}
