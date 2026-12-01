#!/usr/bin/env bash
# Instala tudo que o motor de edição usa (o "kit" do Reels): FFmpeg, Whisper e Remotion.
#   ./instalar.sh
set -euo pipefail
cd "$(dirname "$0")"
command -v ffmpeg >/dev/null || { echo "Falta o FFmpeg: sudo apt install ffmpeg (Linux) ou brew install ffmpeg (Mac)"; exit 1; }
command -v node >/dev/null || { echo "Falta o Node.js (para o Remotion): https://nodejs.org"; exit 1; }
python3 -m pip install --quiet -r requirements.txt 2>/dev/null || python3 -m pip install --quiet --break-system-packages -r requirements.txt
python3 -m motor_edicao instalar
mkdir -p video_bruto referencias video_pronto
echo
echo "Pronto. Pastas: video_bruto/ (seus vídeos), referencias/ (15-20 edições que você curte), video_pronto/ (saída)."
