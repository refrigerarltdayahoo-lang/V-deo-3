# O Internacional está a 90 minutos de um desastre histórico

Documentário esportivo horizontal (1920 × 1080, 30 fps, 9 min 59 s, português do Brasil) sobre a
última rodada do Brasileirão 2026: Cruzeiro × Internacional, quarta-feira, 2/12/2026, 21h30, Mineirão.
Dados conferidos em 02/12/2026, antes dos jogos. Toda tabela com o selo **SIMULAÇÃO** é cenário hipotético.

## Entrega (`entrega/`)

| arquivo | o que é |
|---|---|
| `VIDEO_INTER_FINAL.mp4` | vídeo final 1920 × 1080, 30 fps, H.264 High (duas passadas, ~93 MB) + AAC 160 kbps, −14 LUFS |
| `THUMBNAIL_INTER.png` | miniatura 1280 × 720 |
| `LEGENDAS_INTER.srt` | legendas sincronizadas com a narração (para o YouTube, como legenda oculta) |
| `FONTES_E_CREDITOS.md` | fontes de cada dado, manchetes citadas, licença e autor de cada foto |
| `ROTEIRO_FINAL.txt` | narração gravada, capítulo por capítulo, e o que mudou do roteiro original |

## Como o vídeo é feito

O motor de edição do repositório (`motor_edicao/`) edita filmagens. Este vídeo é quase todo motion
graphics, então segue o mesmo caminho do minidocumentário "Duas receitas" (página desenhada em canvas,
renderizada quadro a quadro pelo Chromium do Playwright, e FFmpeg no fim), agora em 16:9. Do motor ele
reaproveita a transcrição local (Whisper), usada para alinhar a narração e conferir o arquivo final.

```
dados/narracao.json        texto de cada capítulo (o que se ouve) e ajustes da voz
dados/roteiro_visual.json  planos de cada capítulo, cada um preso a uma frase da narração
dados/situacao_37a_rodada.json  tabela, gols, cartões e confrontos usados nas contas
tools/simular.py           todas as combinações de placares e os critérios de desempate
tools/gerar_voz.py         narração na ElevenLabs, por capítulo
tools/transcrever_voz.py   tempo de cada palavra (Whisper do motor)
tools/montar.py            linha do tempo (src/timeline.js), plano de áudio e legendas .srt
src/                       desenho: lib.js (identidade, fotos, selos), cenas.js e cenas2.js (cenas), main.js
render.js                  quadros (build/quadros/f00000.jpg ...)
tools/mixar.py             trilha original, ambiente, efeitos, ducking e loudness
tools/exportar.py          MP4 final
tools/conferir.py          controle de qualidade do MP4 (pretos, brancos, sincronia, loudness, legendas)
tools/miniatura.js         miniatura (src/thumb.html)
tools/commons.py           busca de fotos livres no Wikimedia Commons
assets/fotos/              fotos (créditos em dados/creditos_imagens.json)
assets/fonts/              Barlow Condensed e Inter (OFL)
audio/voz/                 narração gravada (um MP3 por capítulo) e palavras com tempo
```

## Refazer

```bash
cd inter_documentario
npm install                                  # fontes, mapa (o Playwright já vem no ambiente)
pip install numpy scipy pillow               # áudio e imagens
python3 -m motor_edicao instalar-transcricao # (da raiz do repositório) Whisper local
python3 tools/simular.py                     # confere as contas (≈ 20 s)
python3 tools/montar.py                      # linha do tempo + legendas
node render.js --workers 4                   # quadros (≈ 10 min com 4 CPUs)
python3 tools/mixar.py                       # áudio (≈ 1 min 30 s)
python3 tools/exportar.py                    # entrega/VIDEO_INTER_FINAL.mp4
python3 tools/conferir.py                    # conferência (precisa dar 0 erro)
```

- Trocar um texto da tela ou uma foto: edite `dados/roteiro_visual.json`, rode `montar.py` e
  re-renderize só o trecho: `node render.js --de 120 --ate 140 --refazer 1`.
- Trocar uma fala: edite `dados/narracao.json`, apague `audio/voz/cXX.mp3` e `cXX.palavras.json`,
  rode `gerar_voz.py cXX` e `transcrever_voz.py`; todos os planos presos às frases se recalculam.
- Revisar um quadro: `node render.js --quadros "12.5,300" --out build/teste`.
- Depois do jogo, uma versão "resultado real" só exige trocar o selo de SIMULAÇÃO e os placares em
  `roteiro_visual.json`. As contas já são feitas pelo mesmo código da simulação.
