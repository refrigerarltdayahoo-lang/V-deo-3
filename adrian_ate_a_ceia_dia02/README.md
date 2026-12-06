# Adrian até a ceia — Dia 2

Episódio 2 da série vertical (1080 × 1920, 30 fps, 68,6 s) do canal **O Que o Adrian Está Fazendo?**.
O público do Dia 1 escolheu **ATRIZ**: com R$ 47 em moedinha o Adrian faz um teste de elenco, e quem aparece é a
vizinha do 302, agora "Rebeca Diamante". Ficha Explosão, roteiro, checklist e legendas em [`ROTEIRO.md`](ROTEIRO.md).

* Vídeo: [`../video_final/adrian_ate_a_ceia_dia02.mp4`](../video_final/adrian_ate_a_ceia_dia02.mp4)
* Capa do Reels: [`../video_final/adrian_ate_a_ceia_dia02_capa.png`](../video_final/adrian_ate_a_ceia_dia02_capa.png)
* Voto do Dia 3: **ESPADA** ou **EMPREGO**.

## Como é feito

Mesmo motor do Dia 1 (`../adrian_ate_a_ceia/`), copiado para o episódio ficar independente:

| Parte | Arquivo |
|---|---|
| Roteiro, vozes, dia e dias até a ceia | `dados/roteiro.json` |
| Vozes grátis (Microsoft neural, edge-tts) + tempo de cada palavra | `tools/gerar_vozes.py` → `audio/voz/` |
| Narração contínua e linha do tempo | `tools/montar_linha.py` → `build/audio/voice.wav`, `src/timeline.js` |
| Personagens e cenários do Dia 1 | `src/lib.js`, `src/art.js` |
| Arte nova: Rebeca, candidata-árvore, primo Kléber, cartaz, contrato, conta, carteira de trabalho | `src/art2.js` |
| Planos presos às palavras, placar do episódio (`window.EP`), efeitos por plano | `src/scenes.js` |
| HUD da série, legenda palavra a palavra, câmera | `src/main.js` |
| Trilha e efeitos sintetizados (campainha, toque de celular, claquete, trovão...), mix −14 LUFS | `tools/exportar_sfx.js`, `tools/make_audio.py` |

## Gerar de novo

Requisitos: Node 18+ com Playwright/Chromium, Python 3 com `numpy`, `scipy`, `pillow`, `edge-tts`, e ffmpeg.

```bash
cd adrian_ate_a_ceia_dia02
python3 tools/gerar_vozes.py            # gera as falas que faltam (--refazer para todas)
python3 tools/montar_linha.py           # narração + src/timeline.js
node tools/exportar_sfx.js              # build/sfx.json
python3 tools/make_audio.py             # build/audio/mix.wav
node render.js --workers 4 --out build/frames
ffmpeg -y -framerate 30 -i build/frames/f%05d.png -i build/audio/mix.wav -map 0:v -map 1:a \
  -c:v libx264 -preset slow -crf 19 -tune animation -pix_fmt yuv420p -profile:v high -level 4.2 -r 30 \
  -c:a aac -b:a 192k -ar 48000 -movflags +faststart -shortest ../video_final/adrian_ate_a_ceia_dia02.mp4
node tools/foto.js src/capa.html ../video_final/adrian_ate_a_ceia_dia02_capa.png
```

**Data:** "18 dias" vale para postar em 6/12/2026. Para outro dia, mude `dias_para_ceia` em `dados/roteiro.json`,
a fala L19 ("Faltam dezoito dias") e os dias riscados do calendário em `src/scenes.js` (plano 19a), e gere de novo.
