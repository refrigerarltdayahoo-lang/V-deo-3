"""Lê informações dos arquivos de mídia com o ffprobe."""

from __future__ import annotations

import json
import os
import subprocess
from dataclasses import dataclass
from functools import lru_cache

from .util import ErroProjeto

EXT_IMAGEM = {".png", ".jpg", ".jpeg", ".webp", ".bmp", ".tif", ".tiff"}


@dataclass(frozen=True)
class InfoMidia:
    caminho: str
    duracao: float          # segundos (0 para imagem)
    largura: int
    altura: int
    fps: float
    tem_video: bool
    tem_audio: bool
    eh_imagem: bool


def _fracao(texto: str) -> float:
    try:
        if "/" in texto:
            a, b = texto.split("/")
            return float(a) / float(b) if float(b) else 0.0
        return float(texto)
    except (ValueError, ZeroDivisionError):
        return 0.0


def sondar(caminho: str) -> InfoMidia:
    if not os.path.isfile(caminho):
        raise ErroProjeto(f"arquivo não encontrado: {caminho}")
    st = os.stat(caminho)
    return _sondar(caminho, st.st_mtime_ns, st.st_size)   # arquivo reescrito = nova leitura


@lru_cache(maxsize=None)
def _sondar(caminho: str, _mtime: int, _tamanho: int) -> InfoMidia:
    cmd = ["ffprobe", "-v", "error", "-show_format", "-show_streams", "-of", "json", caminho]
    proc = subprocess.run(cmd, capture_output=True, text=True)
    if proc.returncode != 0:
        raise ErroProjeto(f"não consegui ler {caminho}: {proc.stderr.strip()[:300]}")
    dados = json.loads(proc.stdout or "{}")
    streams = dados.get("streams", [])
    video = next((s for s in streams if s.get("codec_type") == "video"
                  and not s.get("disposition", {}).get("attached_pic")), None)
    audio = next((s for s in streams if s.get("codec_type") == "audio"), None)
    eh_imagem = os.path.splitext(caminho)[1].lower() in EXT_IMAGEM
    duracao = 0.0
    if not eh_imagem:
        duracao = float(dados.get("format", {}).get("duration") or 0)
        if not duracao and video:
            duracao = float(video.get("duration") or 0)
        if not duracao and audio:
            duracao = float(audio.get("duration") or 0)
    largura = int(video.get("width", 0)) if video else 0
    altura = int(video.get("height", 0)) if video else 0
    rotacao = 0
    if video:   # vídeo de celular: gravado deitado com marcação de rotação
        for dado in video.get("side_data_list", []):
            if "rotation" in dado:
                rotacao = int(float(dado["rotation"]))
        rotacao = int(float(video.get("tags", {}).get("rotate", rotacao)))
    if abs(rotacao) % 180 == 90:
        largura, altura = altura, largura
    return InfoMidia(
        caminho=caminho,
        duracao=duracao,
        largura=largura,
        altura=altura,
        fps=_fracao(video.get("avg_frame_rate", "0")) if video else 0.0,
        tem_video=video is not None,
        tem_audio=audio is not None,
        eh_imagem=eh_imagem,
    )
