# Brasileirão 2026: a história completa dos 20 clubes

Documentário esportivo longo (1920 × 1080, 30 fps, português do Brasil, ~48 min) sobre a Série A de 2026:
abertura, panorama, os 20 clubes do 20º ao 1º (cerca de 2 min cada), um capítulo sobre 2027 com as projeções
marcadas como projeção, e encerramento. Data de referência dos dados: 04/12/2026.

Mesma voz do documentário do Cruzeiro (`../cruzeiro_documentario/`): voz neural grátis da Microsoft
`en-US-BrianMultilingualNeural` via edge-tts, velocidade +5%, mesma cadeia de tratamento. Sem ElevenLabs e sem
serviço pago.

## Entrega (`entrega/`)

| arquivo | o que é |
|---|---|
| `../video_pronto/BRASILEIRAO_2026_DOCUMENTARIO.mp4` | vídeo final, fora do git (como pede o CLAUDE.md) |
| `../video_pronto/BRASILEIRAO_2026_DOCUMENTARIO_LEVE.mp4` | o mesmo vídeo em 1080p com menos de 400 MB, para envio (`exportar.py --leve`) |
| `MINIATURA_YOUTUBE.png` | miniatura 1280 × 720 escolhida (= `MINIATURA_V3.png`) |
| `MINIATURA_V1.png`, `_V2.png`, `_V3.png` | as três versões da miniatura (BRASILEIRÃO 2026 / O ANO DA LOUCURA) |
| `MINIATURAS.md` | avaliação das três, créditos e licenças de cada foto, retoques, limitações |
| `LEGENDAS.srt` | legendas sincronizadas com a narração |
| `ROTEIRO_COMPLETO.md` | narração integral, com o tempo de cada capítulo no vídeo |
| `ROTEIRO_COM_MARCADORES.md` | o mesmo texto com os marcadores `[[...]]` que montam as cenas |
| `YOUTUBE.md` | título, descrição, capítulos com tempo e tags |
| `FONTES_E_CREDITOS.md` | fontes de cada dado, contas nossas, licença de cada foto e de cada escudo |
| `licencas_imagens.json` | registro estruturado das imagens (origem, autor, licença, onde aparece) |

## Módulo de documentário longo

O motor é o mesmo desenho em canvas dos documentários do Inter e do Cruzeiro (nada deles foi alterado);
este projeto acrescenta o que um vídeo de 45 a 60 minutos com 20 clubes precisa:

- **Roteiro com marcadores** (`dados/roteiro.md`): cada capítulo é `# id | título | SIGLA`, e as cenas ficam no
  próprio texto (`[[tabela]]`, `[[jogo:a|b|rodada]]`, `[[jogador:nome]]`, `[[foto:arquivo]]` ...). O tempo de cada
  cena é o da primeira palavra falada depois do marcador (transcrição Whisper da narração), então as cenas
  acompanham a voz sem tempos fixos.
- **Identidade por clube** (`src/lib2.js`): cor oficial do clube em fundos, barras e destaques (com uma regra de
  legibilidade para cores escuras), banco de escudos em `assets/escudos/` sempre na proporção original, e placa
  com o nome para clubes estrangeiros (nenhum escudo inventado).
- **Cenas** (`src/cenas_a.js`, `cenas_b.js`, `cenas_c.js`): cartela de capítulo, abertura do clube, foto com
  paralaxe, tabela 3D, evolução rodada a rodada, corrida pelo título, sequências, turno e returno, casa e fora,
  confrontos diretos, desempate, mapa do Brasil inclinado, linha do tempo, regras, dinheiro, jogo, placar,
  outras competições, técnicos do ano, jogador, mercado, vagas, rebaixados, projeção (sempre com o selo
  "PROJEÇÃO · ANÁLISE NOSSA"), avaliação, prêmios, troféu, mosaico e créditos.
- **Render segmentado** (`render.js`): um MP4 por capítulo em `build/segmentos/`, com impressão digital (código
  das cenas + planos do capítulo + fotos usadas). Segmento já pronto e sem mudança é reaproveitado; um render
  interrompido nunca vira `.mp4` (fica `.tmp.mp4` e é refeito). Mesma qualidade em todos os segmentos: JPEG 95 do
  navegador, x264 CRF 18, perfil high, bt709.
- **Exportação com verificação** (`tools/exportar.py`): só junta os segmentos se cada um existir, tiver a
  impressão digital atual, o número certo de quadros, 1920 × 1080 a 30 fps e decodificar sem erro.
- **Trilha original** (`tools/sintese.py`, `tools/mixar.py`): instrumentos sintetizados extraídos do mixer do
  Cruzeiro, um clima por capítulo (tensão, drama, leve, virada, épico, esperança...), efeitos presos às cenas,
  ducking sob a voz e −14 LUFS.
- **Fotos** (`tools/baixar_fotos2.py`): metadados em lote pela API do Commons, só licenças livres, miniaturas
  nos tamanhos padrão do servidor e esperas respeitando o `retry-after` (o Commons limita downloads).

## Refazer

```bash
cd brasileirao_2026
npm install
pip install edge-tts scipy
python3 tools/roteiro.py                          # dados/roteiro.md -> dados/narracao.json
python3 tools/gerar_voz.py c00 c01 ... c23        # narração (voz grátis, pula o que já existe)
python3 tools/transcrever_voz.py                  # tempo de cada palavra
python3 tools/dados_visuais.py                    # src/dados.js
python3 tools/montar.py                           # linha do tempo, plano de áudio e legendas
node render.js --quadros "12.5,300"               # quadros soltos para conferir (build/teste)
node render.js --workers 3                        # segmentos (retoma de onde parou)
python3 tools/mixar.py                            # áudio
python3 tools/exportar.py                         # MP4 final em ../video_pronto/
python3 tools/exportar.py --leve [--mb 390]       # mesmo vídeo em 1080p cabendo em 390 MB (duas passadas)
python3 tools/conferir.py                         # conferência (0 erro)
python3 tools/entregaveis.py                      # textos de entrega
python3 tools/miniaturas_preparar.py              # recortes das miniaturas (build/miniatura/)
node tools/miniaturas.js                          # três miniaturas + MINIATURA_YOUTUBE.png (= V3)
node tools/miniatura.js                           # primeira miniatura, simples (MINIATURA_SIMPLES.png)
```
Fotos recusadas na conferência de licença ficam em `dados/fotos_recusadas.json`: `tools/montar.py` não as usa em nenhum plano.
