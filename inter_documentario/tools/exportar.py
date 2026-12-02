#!/usr/bin/env python3
"""Junta os quadros (build/quadros) e o mix (build/audio/mix.wav) no vídeo final H.264 + AAC.
Uso: python3 tools/exportar.py [--crf 19]"""
import os
import subprocess
import sys

RAIZ = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
crf = sys.argv[sys.argv.index("--crf") + 1] if "--crf" in sys.argv else "19"
saida = os.path.join(RAIZ, "entrega", "VIDEO_INTER_FINAL.mp4")
os.makedirs(os.path.dirname(saida), exist_ok=True)
cmd = ["ffmpeg", "-y", "-hide_banner", "-loglevel", "warning", "-stats",
       "-framerate", "30", "-i", os.path.join(RAIZ, "build", "quadros", "f%05d.jpg"),
       "-i", os.path.join(RAIZ, "build", "audio", "mix.wav"),
       "-map", "0:v", "-map", "1:a",
       "-c:v", "libx264", "-preset", "slow", "-crf", crf, "-tune", "film", "-pix_fmt", "yuv420p",
       "-profile:v", "high", "-level", "4.2", "-r", "30", "-g", "60", "-bf", "2",
       "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
       "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
       "-movflags", "+faststart", "-shortest",
       "-metadata", "title=Inter a 90 minutos da Série B — Cruzeiro x Internacional (Brasileirão 2026)",
       "-metadata", "comment=Simulações são cenários hipotéticos. Créditos em FONTES_E_CREDITOS.md",
       saida]
subprocess.run(cmd, check=True)
print("gravado", saida, f"{os.path.getsize(saida) / 1e6:.1f} MB")
