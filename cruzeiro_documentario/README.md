# Ninguém Vai Querer Enfrentar Esse Cruzeiro em 2027

Documentário esportivo horizontal (1920 × 1080, 30 fps, português do Brasil, ~13 min) sobre o Cruzeiro
no Brasileirão 2026: lanterna depois de 8 rodadas, a chegada de Artur Jorge, a crise de agosto e setembro,
o melhor returno da história do clube e o 3º lugar. Mesmo formato e mesmo motor do vídeo do Internacional
(`inter_documentario/`). Narração com a voz neural grátis da Microsoft (Brian, multilíngue), porque o plano grátis da
ElevenLabs (voz George, usada no Inter) acabou. Dados conferidos em 03/12/2026.

Roteiro completo, título, ideia da miniatura e fontes: `ROTEIRO_CRUZEIRO.md`.

## Entrega (`entrega/`)

| arquivo | o que é |
|---|---|
| `../video_pronto/VIDEO_CRUZEIRO_FINAL.mp4` | vídeo final, fora do git (como pede o CLAUDE.md) |
| `THUMBNAIL_CRUZEIRO.png` | miniatura 1280 × 720 ("PERIGO") |
| `LEGENDAS_CRUZEIRO.srt` | legendas sincronizadas (sai com o vídeo final) |
| `FONTES_E_CREDITOS.md` | fontes de cada dado, contas nossas, manchetes, autor e licença de cada foto |
| `ROTEIRO_ELEVENLABS.txt` | narração pronta para colar num gerador de voz |

Enquanto faltar narração de algum capítulo, o pipeline gera uma **prévia** só com os capítulos gravados,
em `../video_pronto/cruzeiro_previa.mp4` (fora do git), terminando numa cartela "CONTINUA…".

## Como é feito

```
dados/narracao.json          texto de cada capítulo (o que se ouve) e ajustes da voz
tools/gerar_roteiro_visual.py  planos de cada capítulo, presos a frases da narração -> dados/roteiro_visual.json
dados/lista_imagens.json     fotos e escudos do Wikimedia Commons (créditos em dados/creditos_imagens.json)
tools/gerar_voz.py           narração por capítulo: voz neural grátis da Microsoft (Brian) ou ElevenLabs (George)
tools/transcrever_voz.py     tempo de cada palavra (Whisper do motor)
tools/montar.py              linha do tempo (src/timeline.js), plano de áudio e legendas
src/                         desenho em canvas: lib.js (identidade azul, escudos), cenas.js, cenas2.js, cenas3.js
render.js                    quadros (build/quadros/f00000.jpg ...)
tools/mixar.py               trilha original, efeitos, de-esser na voz, ducking e loudness (−14 LUFS); sem ruído de torcida (soava como chiado)
tools/exportar.py            MP4 (prévia ou final)
tools/conferir.py            controle de qualidade do MP4 (precisa dar 0 erro)
tools/fontes.py              entrega/FONTES_E_CREDITOS.md
src/thumb.html + tools/miniatura.js + tools/recortar_foto.py   miniatura (recorte da pessoa com o MODNet do motor)
```

Cenas novas deste vídeo (`src/cenas3.js`): grade de resultados, ranking em barras, transferência,
faixas de protesto (recriação gráfica), contrato com ano riscado, medidores de aproveitamento,
placar gol a gol, eliminação em mata-mata, motivos numerados, citação, ficha de treinador, clube em destaque,
título e chamada final.

## Refazer

```bash
cd cruzeiro_documentario
npm install
python3 tools/gerar_voz.py --contar        # caracteres por capítulo
pip install edge-tts                       # voz grátis (rede: speech.platform.bing.com)
python3 tools/gerar_voz.py c01 c02 c03 c04 c05 c06 c07 c08 c09 c10 c11   # narra (pula o que já existe)
(cd .. && python3 cruzeiro_documentario/tools/transcrever_voz.py)   # tempo de cada palavra
python3 tools/montar.py                    # linha do tempo + legendas
node render.js --workers 4                 # quadros
python3 tools/mixar.py                     # áudio
python3 tools/exportar.py                  # MP4
python3 tools/conferir.py                  # conferência (0 erro)
python3 tools/fontes.py                    # fontes e créditos
node tools/miniatura.js                    # miniatura
```

- Conferir as cenas antes de ter toda a narração: `python3 tools/montar.py --estimar` (tempos estimados,
  sem voz) e `node render.js --out build/teste --quadros "10,95,300"`. Nunca exporte nesse modo.
- Foto do Commons que não baixou (o servidor limita robôs): `gerar_roteiro_visual.py` troca o plano sozinho
  (`tem("arquivo.jpg")`) por uma cartela com escudo e carimbo, sem pôr foto errada com legenda de pessoa.
  Quando a foto chegar, rode `python3 tools/creditos_faltando.py`, o roteiro visual e o `montar.py` de novo.
- Trocar um texto ou foto: edite `tools/gerar_roteiro_visual.py`, rode-o, rode `montar.py` e re-renderize
  só o trecho: `node render.js --de 120 --ate 140 --refazer 1`.
