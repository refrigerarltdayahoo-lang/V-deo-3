# Engenharia reversa do reel de referência

Reel: `instagram.com/reel/DgJehDbt5bf` — série **"LIA EM 30 DIAS"** (@viradadalia), episódio *Dia 1/30*.
Postado em 25/11/2026 · **38.235 curtidas · 1.464 comentários** · 65 s · 720×1280 · 30 fps.

Legenda do post: *"Dia 1/30: a Lia curtiu a foto do ex sem querer… às 3 da manhã 😭📱 E ele respondeu. Faltam 30 dias pro
reencontro da turma. A palavra mais comentada decide o que ela arruma primeiro 👇"*

## Como foi analisado

O Instagram é bloqueado na rede desta sessão, então o vídeo foi baixado e medido no sandbox do Composio:
detecção de corte de cena (ffmpeg, limiar 0,22), um quadro do meio de cada plano, leitura do texto na tela (OCR),
transcrição com tempo de cada palavra (Whisper), quanto cada plano se mexe, brilho, paleta e altura da voz.
O Whisper "base" ouviu algumas palavras errado; as falas abaixo foram reconstruídas pelo contexto e pelo texto na tela
(ex.: "humilho" = "ou milho").

## Plano a plano (26 planos, um corte a cada ~2,5 s)

| # | Tempo | Fala | Na tela (OCR) | Movimento |
|---|---|---|---|---|
| 1 | 0,00–2,00 | "A Lia curtiu a foto do ex sem querer." | legenda "A FOTO DO" | zoom lento |
| 2 | 2,00–3,23 | (Lia) "Descurti! Descurti!" | "DESCURTE" | tremida |
| 3 | 3,23–6,27 | "O ex virou doutor. Lindo, formado." | post "dr.diego · FORMEI! · 481 curtidas" | quase parado |
| 4 | 6,27–7,53 | "Ela curtiu. Às três da manhã," | faixa "3º ANO B — a que mais vai DAR CERTO", caixa "PIZZA" | zoom lento |
| 5 | 7,53–9,03 | "com um pastel na mão." | "NA MÃO" | zoom lento |
| 6 | 9,03–16,57 | "Ele viu. E ele respondeu: Você curtiu minha foto? Tá viva ainda? Dia 30 tem reencontro da turma do terceiro ano, você vai, né?" | conversa "Diego": "Lia?? kkkk", "vc curtiu minha foto?" | plano mais longo (7,5 s), quase parado |
| 7 | 16,57–18,57 | "O reencontro." | **"30 DIAS?!"**, "COM A TURMA" | **reengajamento 1 (25%)** |
| 8 | 18,57–19,63 | "…gente, olha pra ela." | "OLHA PRA ELA" | maior movimento do vídeo (chicote) |
| 9 | 19,63–21,03 | "O último banho foi no carnaval." | rótulo "CHEIRO: NÍVEL MOSCA" | lista de deboche, 1,5 s por piada |
| 10 | 21,03–22,50 | "O cabelo já fritou o pastel." | rótulo "ÓLEO DE 2ª MÃO" | |
| 11 | 22,50–23,97 | "O sorriso tem mais vaga do que dente." | "MAIS VAGA DO" | |
| 12 | 23,97–25,83 | "E a meia fica em pé sozinha." | "FICA EM PÉ" | plano mais claro |
| 13 | 25,83–28,70 | (ex) "Ah, manda uma selfie. Sorrindo, pra ver." | conversa: "vc vai né?", "manda uma selfie" | |
| 14 | 28,70–29,50 | (Lia) "Sorrindo…" | "SORRINDO" | 0,8 s |
| 15 | 29,50–32,10 | "Em 2018, ela tinha dente." | "2018", "formatura" | flashback |
| 16 | 32,10–33,70 | "Todo mundo achava que ela ia dar mais certo da turma." | "CERTO DA TURMA" | |
| 17 | 33,70–35,13 | "Hoje, ela tira a foto." | "ELA TIRA A" | |
| 18 | 35,13–40,33 | "Fechou o olho. E ele: Lia, isso é dente ou milho? Tô sentindo cheiro daqui." | conversa: "ISSO É DENTE" | **reengajamento 2 (~55%)** |
| 19 | 40,33–42,23 | "Será que dá pra sentir pela tela?" | "PRA SENTIR PELA" | |
| 20 | 42,23–43,60 | "O gato confirma que dá." | rótulos "BOLETO", "SOCORRO", "PIZZA" | |
| 21 | 43,60–46,33 | "E a turma toda vai. Oitenta e sete confirmados." | grupo "3ºB Reencontro": "Marcão: vou!", "Bia: tô dentro", "Tati: confirmadíssima", "87 CONFIRMADOS" | aposta sobe |
| 22 | 46,33–47,43 | "Todos com nariz." | "87 NARIZES" | movimento forte |
| 23 | 47,43–50,40 | "Faltam 30 dias. Virada: zero por cento." | "VIRADA" | |
| 24 | 50,40–51,70 | "Por onde a gente começa?" | "GENTE COMEÇA" | |
| 25 | 51,70–61,70 | "Comenta uma palavra. Banho ou sorriso? Banho, porque a meia já atende pelo nome. Ou sorriso, porque o milho tá virando pipoca. Escolhe um e eu conserto primeiro. A mais votada decide o dia 2." | cartão **"VOCÊ ESCOLHE O DIA 2"**: BANHO × SORRISO, cada um com uma piada, "COMENTE UMA PALAVRA" | 10 s quase parado |
| 26 | 61,70–64,99 | (Lia) "Não, não, não!" | "NÃO" | movimento forte, **corte seco** (volta ao começo) |

## O que faz o vídeo funcionar

* **HUD fixo da série no topo** (y ≈ 9–15% da altura), igual em todo episódio: caixa "FALTAM **30** PRO REENCONTRO",
  "DIA 1/30" e barra "VIRADA **0%**". Branco com contorno escuro e destaque rosa (#d04c71 / #c55f87).
  Dá contexto em 1 segundo para quem cai no meio da série e cria a promessa de acompanhar.
* **Legenda grande de 2–3 palavras**, maiúsculas, branca com contorno escuro (#2a2935), palavra falada em verde-limão
  (#98da7a), em ~65–70% da altura. No cartão final ela desce para não cobrir as opções.
* **Rótulos "do mundo"** colados nos objetos ("CHEIRO: NÍVEL MOSCA", "ÓLEO DE 2ª MÃO", "87 NARIZES"): a piada é lida e vista.
* **Conversa de celular na tela** para as falas do outro personagem (interface genérica, mensagens curtas).
* **Narradora em 3ª pessoa debochando** da protagonista + falas curtas dos personagens. Voz feminina (~200–300 Hz).
* **Arte 2D**: ilustrações quase paradas com zoom lento (movimento médio baixo) e "socos" de câmera nas piadas;
  traço limpo, cores saturadas (pele #e1b092, teal #5dbda2, lilás #cec1f7, roxo #8e65d0, laranja #ea995c).
* **Áudio**: trilha contínua ~7,4 dB abaixo da fala (−25,0 vs −17,6 dB).
* **Estrutura**: incidente em 1 frase → reação → consequência (mensagem) → prazo ("30 DIAS?!", 25%) → lista de deboche em
  ritmo rápido → novo pedido que piora tudo → flashback de contraste → piada mais forte (~55%) → aposta sobe
  (87 confirmados) → "Virada: 0%" → **voto nos comentários** (duas opções, cada uma com piada) → reação final e corte seco.
* **Comentário como motor**: "comente uma palavra" + "a mais votada decide o dia 2" — 1.464 comentários em um Dia 1.

## O que foi reaproveitado × o que é nosso

Reaproveitado: a **estrutura** (série diária com contagem regressiva, HUD, legenda, rótulos, celular, voto) e o ritmo.
Nosso: personagem (Adrian, do canal), história (a namorada inventada para a ceia de Natal), todas as piadas, a arte e o som.
Nada da Lia, do Diego, das falas ou dos desenhos do reel foi copiado.
