"""Recorte da pessoa (fundo transparente) para pôr texto ATRÁS dela, quadro a quadro.

Modelo: MODNet (recorte de retrato, Apache-2.0), formato ONNX, roda na CPU com onnxruntime.
Baixado do npm (pacote sts-rmbg-modnet) por: python3 -m motor_edicao instalar
"""

from __future__ import annotations

import os
import subprocess
import sys

from .transcricao import PASTA_BASE
from .util import ErroProjeto, fn

MODELO = os.path.join(PASTA_BASE, "modelos", "modnet", "model_quantized.onnx")


def instalar_modelo() -> str:
    if os.path.isfile(MODELO):
        return MODELO
    import json
    import shutil
    import tarfile
    import tempfile
    import urllib.request
    tmp = tempfile.mkdtemp(prefix="modnet_")
    try:
        with urllib.request.urlopen("https://registry.npmjs.org/sts-rmbg-modnet/latest") as r:
            url = json.load(r)["dist"]["tarball"]
        tgz = os.path.join(tmp, "m.tgz")
        urllib.request.urlretrieve(url, tgz)
        with tarfile.open(tgz) as t:
            t.extractall(tmp, filter="data")
        os.makedirs(os.path.dirname(MODELO), exist_ok=True)
        shutil.copy(os.path.join(tmp, "package", "models", "Xenova", "modnet", "onnx", "model_quantized.onnx"), MODELO)
        return MODELO
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


_sessao = None


def _modelo():
    global _sessao
    if _sessao is None:
        if not os.path.isfile(MODELO):
            raise ErroProjeto("recorte da pessoa indisponível: rode python3 -m motor_edicao instalar")
        import onnxruntime as ort
        opcoes = ort.SessionOptions()
        opcoes.intra_op_num_threads = os.cpu_count() or 4
        _sessao = ort.InferenceSession(MODELO, opcoes, providers=["CPUExecutionProvider"])
    return _sessao


def recortar(video: str, em: float, ate: float, saida: str, W: int, H: int, silencioso: bool = False) -> str:
    """Gera um .webm (VP9 com transparência) só com a pessoa, de em até ate (tempo do vídeo)."""
    import cv2
    import numpy as np
    dur = max(0.05, ate - em)
    ler = subprocess.Popen(["ffmpeg", "-v", "error", "-nostdin", "-ss", fn(em), "-t", fn(dur), "-i", video,
                            "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-"], stdout=subprocess.PIPE)
    escrever = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-nostdin", "-f", "rawvideo", "-pix_fmt", "rgba",
                                 "-s", f"{W}x{H}", "-framerate", "30", "-i", "-", "-c:v", "libvpx-vp9",
                                 "-pix_fmt", "yuva420p", "-b:v", "0", "-crf", "28", "-row-mt", "1",
                                 "-deadline", "realtime", "-cpu-used", "8", "-auto-alt-ref", "0", saida],
                                stdin=subprocess.PIPE)
    larg = 512
    alt = int(round(larg * H / W / 32)) * 32
    sessao = _modelo()
    anterior = None
    n = 0
    while True:
        buf = ler.stdout.read(W * H * 3)
        if len(buf) < W * H * 3:
            break
        quadro = np.frombuffer(buf, np.uint8).reshape(H, W, 3)
        x = cv2.resize(quadro, (larg, alt), interpolation=cv2.INTER_AREA).astype(np.float32) / 127.5 - 1
        m = sessao.run(None, {"input": x.transpose(2, 0, 1)[None]})[0][0, 0]
        m = cv2.resize(m, (W, H), interpolation=cv2.INTER_LINEAR)
        if anterior is not None:          # suaviza no tempo (sem tremer a borda)
            m = 0.6 * m + 0.4 * anterior
        anterior = m
        alfa = np.clip((m - 0.08) / 0.84, 0, 1)
        alfa = cv2.GaussianBlur(alfa, (0, 0), 1.2)
        rgba = np.dstack([quadro, (alfa * 255).astype(np.uint8)])
        escrever.stdin.write(rgba.tobytes())
        n += 1
        if not silencioso and n % 15 == 0:
            print(f"\r  recortando pessoa {n} quadros", end="", file=sys.stderr, flush=True)
    escrever.stdin.close()
    escrever.wait()
    ler.wait()
    if not silencioso:
        print(file=sys.stderr)
    if escrever.returncode != 0:
        raise ErroProjeto("falha ao gravar o recorte da pessoa")
    return saida
