# Adrian até a ceia — Dia 1

Série vertical (1080 × 1920, 30 fps, 66 s) do canal **O Que o Adrian Está Fazendo?**, feita a partir da engenharia
reversa de um reel que viralizou (análise em [`ANALISE_REFERENCIA.md`](ANALISE_REFERENCIA.md)) e roteirizada com o
Método Explosão (ficha e roteiro em [`ROTEIRO.md`](ROTEIRO.md)).

* Vídeo: [`../video_final/adrian_ate_a_ceia_dia01.mp4`](../video_final/adrian_ate_a_ceia_dia01.mp4)
* Capa do Reels: [`../video_final/adrian_ate_a_ceia_dia01_capa.png`](../video_final/adrian_ate_a_ceia_dia01_capa.png)

O Adrian disse pro grupo da família que está namorando. A mãe manda levar a namorada na ceia de Natal, a tia pede foto,
ele manda uma selfie com um esfregão de peruca, 43 parentes confirmam. Voto do Dia 2: **VIZINHA** ou **ATRIZ**.

## Como é feito

| Parte | Arquivo |
|---|---|
| Roteiro, vozes e dias até a ceia | `dados/roteiro.json` |
| Vozes grátis (Microsoft neural, edge-tts) + tempo de cada palavra | `tools/gerar_vozes.py` → `audio/voz/` |
| Narração contínua e linha do tempo | `tools/montar_linha.py` → `build/audio/voice.wav`, `src/timeline.js` |
| Desenho (SVG chapado, contorno grosso, estilo da foto de perfil) | `src/lib.js`, `src/art.js` |
| Planos presos às palavras, efeitos sonoros por plano | `src/scenes.js` |
| HUD da série, legenda palavra a palavra, câmera | `src/main.js` |
| Trilha e efeitos sintetizados, mixagem −14 LUFS | `tools/exportar_sfx.js`, `tools/make_audio.py` |

## Gerar de novo

Requisitos: Node 18+ com Playwright/Chromium, Python 3 com `numpy`, `scipy`, `pillow`, `edge-tts`, e ffmpeg.
Rede para as vozes: `speech.platform.bing.com`.

```bash
cd adrian_ate_a_ceia
python3 tools/gerar_vozes.py            # gera as falas que faltam (--refazer para todas)
python3 tools/montar_linha.py           # narração + src/timeline.js
node tools/exportar_sfx.js              # build/sfx.json
python3 tools/make_audio.py             # build/audio/mix.wav
node render.js --workers 4 --out build/frames      # ~2 min com 4 CPUs
ffmpeg -y -framerate 30 -i build/frames/f%05d.png -i build/audio/mix.wav -map 0:v -map 1:a \
  -c:v libx264 -preset slow -crf 19 -tune animation -pix_fmt yuv420p -profile:v high -level 4.2 -r 30 \
  -c:a aac -b:a 192k -ar 48000 -movflags +faststart -shortest ../video_final/adrian_ate_a_ceia_dia01.mp4
node tools/foto.js src/capa.html ../video_final/adrian_ate_a_ceia_dia01_capa.png
```

Conferir quadros avulsos: `node tools/stills.js build/teste 0.5 19.3 36.2` e `python3 tools/folha.py folha.png build/teste/*.png`.

**Data:** "19 dias" vale para postar em 5/12/2026 (a ceia é dia 24). Para outro dia, mude `dias_para_ceia` em `dados/roteiro.json`,
o texto da fala L21 ("Faltam dezenove dias") e os dias riscados do calendário em `src/scenes.js` (plano 20a), e gere de novo.
