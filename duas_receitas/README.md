# Duas receitas, o mesmo nome

Minidocumentário vertical de jornalismo visual (1080 × 1920, 30 fps, 95 s), em português do Brasil.
Vídeo final: [`../video_final/duas_receitas_o_mesmo_nome.mp4`](../video_final/duas_receitas_o_mesmo_nome.mp4)

Duas mulheres diferentes, duas receitas e a mesma palavra no campo do nome: **Bibi**.
O vídeo segue a narração enviada (voz ElevenLabs, em `audio/narracao.mp3`), e todos os cortes foram ajustados à fala.

## Sequência

| Tempo | Cena | O que aparece |
|---|---|---|
| 0:00 | Duas receitas | Plano fechado no balcão; duas mãos (mangas da Mariam e da Nadia) depositam as receitas; “Bibi” nas duas; sinal de igual; “?” sobre cada uma. Selo “Reconstituição ilustrada”. Som de papel no balcão. |
| 0:15 | Personagens | Cartela “Personagens ilustrativas” com Mariam e Nadia. |
| 0:17 | Mapa | A receita da direita se desdobra (duas dobras) e vira um mapa: Afeganistão e vizinhos → aproximação ao norte → contorno de Balkh → rótulo fixo “Balkh” → “Novembro de 2026”. |
| 0:25 | Balcão | Mariam entrega a receita no balcão (a farmacêutica a recolhe); Nadia dobra o papel duas vezes e guarda na bolsa. Quando a voz diz “Bibi”: “Bibi = forma respeitosa de tratamento”. |
| 0:31 | Nomes | Cartões separados: Mariam, Nadia, Sima, Roya, Parwana, Hadia; etiquetas “Bibi” cobrem cada nome. Nota na margem: “Ativistas também relataram insultos verbais, como ‘cabra’.” |
| 0:39 | Lápide | Corte por semelhança do cartão para a lápide; “filha de…/esposa de…/mãe de…”; “Mariam” chamada ao longo da vida; a inscrição “Esposa de Ahmad” é revelada devagar e fica ~0,7 s em silêncio total. |
| 0:53 | Campanha | 2017 · Lalah Osmany, ativista afegã · #WhereIsMyName · “Onde está o meu nome?” digitado no celular (sem posts, curtidas ou falas inventadas). |
| 1:02 | Conquista | 2020 · identidade ilustrativa: “Omid”, e a caneta preenche “Laila” no campo “Nome da mãe”, em plano aproximado. |
| 1:09 | Linha do tempo | 2021: Talibã volta ao poder · 2024: novas regras restringem o rosto e a voz das mulheres em público. |
| 1:20 | Final | Mesmo enquadramento da abertura (mesmo som de papel); “Mariam” e “Nadia” sobrepostos como explicação ao espectador; termina com “Onde está o meu nome?” por 3,7 s (2,3 s depois do fim da fala). |

## Decisões editoriais

* Mariam, Nadia e os demais nomes são **personagens ilustrativas**; nenhuma recebe depoimento.
* Documentos são **claramente ilustrativos** (“Documento ilustrativo”, “Modelo ilustrativo · sem dados reais”); textos das receitas são rabiscos ilegíveis.
* O insulto aparece apenas na nota de margem, nunca escrito nas receitas.
* Lalah Osmany aparece só pelo nome (sem retrato).
* Sem contagem de decretos, citações legais, “proibição em todo o país” ou supressão total da fala.
* Não há sugestão de que as clínicas corrigiram os documentos: “Bibi” continua nas receitas no final.
* Todo nome, data e legenda é tipografia composta na edição (SVG/HTML), não texto gerado em imagem.

## Mapa (limites verificados)

Limites provinciais e nacionais: **geoBoundaries CGAZ ADM1** (harmonizado, CC BY 4.0), crédito na tela.
Antes de usar, o polígono de Balkh foi comparado com outras duas fontes:
gbOpen AFG ADM1 (IoU 0,93) e Natural Earth 10m (IoU 0,85); Mazar-i-Sharif (36,71 N; 67,11 L) cai dentro dele.
Vizinhos de Balkh no dado: Jowzjan, Sar-e Pol, Samangan e Kunduz; ao norte, Uzbequistão. As âncoras dos rótulos dos países foram
conferidas ponto a ponto dentro de cada país. As demais províncias ficam neutras.
`tools/build_map.py` regenera `src/map_data.js` a partir do arquivo bruto (~360 MB, não versionado).

## Tempo e áudio

* Pausas da narração medidas por detecção de silêncio; `src/timeline.js` guarda os tempos e a função `V()`
  (0,7 s de entrada antes da fala; +0,25 s no silêncio depois de “Ahmad”; +0,22 s entre “Mariam.” e “Nadia.” no final).
* Trilha e efeitos sintetizados do zero (`tools/make_audio.py`): pad e drone em ré dórico, cordas dedilhadas (Karplus-Strong),
  papel no balcão (mesma amostra na abertura e no encerramento), dobra do mapa, digitação, caneta. A música some antes de “Ahmad”
  e só volta no corte para 2017.
* Mixagem (`tools/mix_audio.py`): música −5,5 dB com ducking sob a voz; loudness final −14 LUFS, pico −1,5 dBTP.

## Legendas

Blocos curtos de sentido (até duas linhas) numa faixa fixa no alto (y ≈ 262–420 px), longe da faixa inferior e da lateral
direita usadas pela interface do Shorts e do Reels. Quando o próprio texto composto na cena diz a frase
(inscrição da lápide, pergunta digitada, nomes finais, cartela final), a legenda é omitida para não duplicar.

## Como exportar

Requisitos: Node 18+, Playwright com Chromium, Python 3 com `numpy`, `scipy`, `Pillow` (e `shapely` só para regenerar o mapa), ffmpeg.

```bash
cd duas_receitas
npm install                      # instala o Playwright (ou use um já instalado)
npx playwright install chromium  # se o Chromium do Playwright ainda não estiver instalado
pip install numpy scipy pillow

node render.js --workers 3 --out build/frames                         # 2850 quadros PNG (~6 min com 4 CPUs)
python3 tools/make_audio.py audio/narracao.mp3 build/audio             # voz editada, efeitos e música
python3 tools/mix_audio.py build/audio                                 # mix.wav a -14 LUFS
ffmpeg -y -framerate 30 -i build/frames/f%05d.png -i build/audio/mix.wav -map 0:v -map 1:a \
  -c:v libx264 -preset slow -crf 18 -tune animation -pix_fmt yuv420p -profile:v high -level 4.2 -r 30 \
  -c:a aac -b:a 192k -ar 48000 -movflags +faststart -shortest ../video_final/duas_receitas_o_mesmo_nome.mp4
```

Capa (1080×1920, título e receitas dentro do recorte 3:4 e 1:1 da grade): `node tools/shot.js src/cover.html capa.png`.

Ou `npm run build`. Para conferir quadros avulsos: `node tools/stills.js <pasta> 12.5 22.9 84.6`.
Para re-renderizar só um trecho: `node render.js --from 17 --to 25.8`.

## Estrutura

```
src/index.html     página 1080×1920 com fontes, grão de papel e legendas
src/timeline.js    tempos da narração, legendas e cenas
src/lib.js         easing, keyframes e utilitários
src/art.js         desenhos: receitas, mãos, balcão, Mariam, Nadia, criança
src/scenes.js      as sete cenas (montagem e animação)
src/main.js        monta tudo e expõe renderFrame(t)
src/map_data.js    caminhos do mapa (gerado)
render.js          renderizador quadro a quadro (Playwright)
tools/             mapa, áudio, mixagem, textura de papel, quadros de teste
assets/fonts/      Fraunces, Inter e Caveat (SIL OFL)
audio/narracao.mp3 narração
```
