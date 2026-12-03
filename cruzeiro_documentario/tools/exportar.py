#!/usr/bin/env python3
"""Junta os quadros (build/quadros) e o mix (build/audio/mix.wav) no vídeo final H.264 + AAC.
Vídeo completo: ../video_pronto/VIDEO_CRUZEIRO_FINAL.mp4 (~200 MB, fora do git, como pede o CLAUDE.md).
Prévia (faltam capítulos narrados): ../video_pronto/cruzeiro_previa.mp4 (fora do git).
Versão leve para postar (o GitHub aceita até 100 MB por arquivo, e o link do arquivo é o que o Zapier
entrega ao YouTube): python3 tools/exportar.py --mb 94 --saida entrega/VIDEO_CRUZEIRO_YOUTUBE.mp4
Uso: python3 tools/exportar.py [--mb 200] [--saida caminho.mp4]"""
import json
import os
import subprocess
import sys

RAIZ = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
_tl = open(os.path.join(RAIZ, "src", "timeline.js"), encoding="utf-8").read()
TL = json.loads(_tl[_tl.index("{"):_tl.rindex("}") + 1])
if TL.get("estimado"):
    raise SystemExit("a linha do tempo tem capítulos com tempo estimado (sem voz): rode tools/montar.py sem --estimar")
PREVIA = bool(TL.get("previa"))
saida = os.path.join(os.path.dirname(RAIZ), "video_pronto", "cruzeiro_previa.mp4") if PREVIA \
    else os.path.join(os.path.dirname(RAIZ), "video_pronto", "VIDEO_CRUZEIRO_FINAL.mp4")
if "--saida" in sys.argv:
    saida = os.path.abspath(sys.argv[sys.argv.index("--saida") + 1])
os.makedirs(os.path.dirname(saida), exist_ok=True)
# O grão de filme muda a cada quadro e dobraria o tamanho do arquivo; um filtro temporal leve o
# remove sem tocar nas bordas. Duas passadas: prévia ~40 MB, vídeo completo ~200 MB (boa margem para o YouTube).
alvo_mb = float(sys.argv[sys.argv.index("--mb") + 1]) if "--mb" in sys.argv else (40.0 if PREVIA else 200.0)
dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0",
                            os.path.join(RAIZ, "build", "audio", "mix.wav")], capture_output=True, text=True).stdout)
v_kbps = int(alvo_mb * 8e3 / dur - (160 if PREVIA else 192) - 6)
entrada = ["-framerate", "30", "-i", os.path.join(RAIZ, "build", "quadros", "f%05d.jpg")]
video = ["-vf", "hqdn3d=1:1:5:5", "-c:v", "libx264", "-preset", "slow", "-tune", "film", "-b:v", f"{v_kbps}k",
         "-maxrate", "4500k" if PREVIA else "7000k", "-bufsize", "9000k" if PREVIA else "14000k", "-pix_fmt", "yuv420p", "-profile:v", "high", "-level", "4.2",
         "-r", "30", "-g", "60", "-bf", "2", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709"]
log = os.path.join(RAIZ, "build", "x264_2pass")
subprocess.run(["ffmpeg", "-y", "-hide_banner", "-loglevel", "warning", "-stats", *entrada, *video, "-pass", "1",
                "-passlogfile", log, "-an", "-f", "null", "/dev/null"], check=True)
cmd = ["ffmpeg", "-y", "-hide_banner", "-loglevel", "warning", "-stats", *entrada,
       "-i", os.path.join(RAIZ, "build", "audio", "mix.wav"), "-map", "0:v", "-map", "1:a", *video,
       "-pass", "2", "-passlogfile", log,
       "-c:a", "aac", "-b:a", "160k" if PREVIA else "192k", "-ar", "48000", "-movflags", "+faststart", "-shortest",
       "-metadata", "title=Ninguém Vai Querer Enfrentar Esse Cruzeiro em 2027" + (" (prévia)" if PREVIA else ""),
       "-metadata", "comment=Projeções são contas nossas. Créditos em FONTES_E_CREDITOS.md",
       saida]
subprocess.run(cmd, check=True)
print("gravado", saida, f"{os.path.getsize(saida) / 1e6:.1f} MB")
