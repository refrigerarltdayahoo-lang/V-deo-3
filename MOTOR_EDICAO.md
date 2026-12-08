# Motor de edição

Edita vídeos que já existem: corta, junta, acelera, faz transições, coloca texto,
legenda, música, narração, logo e efeitos sobre a filmagem. **Não gera animação.**
Você descreve a edição em um `.json` (o "projeto") e o motor monta tudo com o ffmpeg.

> Para **gerar** histórias animadas em 3D (personagens de blocos, cenários, câmera, números
> flutuantes) a partir de um roteiro, use o módulo `roblox_cinematic_stories/`
> ([guia](roblox_cinematic_stories/LEIA-ME.md)). Ele usa este motor na mixagem final.

## Instalação

Tudo de uma vez: `./instalar.sh` (FFmpeg, Whisper, Remotion e modelos). Veja [INSTALAR.md](INSTALAR.md),
que tem também o prompt para o Claude Code instalar sozinho.

Pastas do fluxo: `video_bruto/` (gravações), `referencias/` (edições que você curte), `video_pronto/` (saída).

- Python 3.10+ e ffmpeg 6+ (com libass).
- Fala (transcrição local, cortes que respeitam palavras, legendas automáticas) e efeitos:
  `python3 -m motor_edicao instalar-transcricao` (instala `faster-whisper` e
  `opencv-python-headless` do PyPI e baixa o modelo Whisper *small* do npm; ~240 MB,
  roda na CPU, sem serviço pago). Sem isso o motor funciona, só não ajusta cortes pela fala.
- Com acesso ao Hugging Face dá para trocar por um modelo maior e mais preciso:
  `MOTOR_WHISPER_MODELO=large-v3-turbo`.

## Fluxo de trabalho

```bash
python3 -m motor_edicao transcrever bruto.mp4              # o que é falado e quando
python3 -m motor_edicao renderizar projetos/x.json --previa # rascunho rápido (metade da resolução)
python3 -m motor_edicao linha projetos/x.json              # onde cada clipe caiu e o que o motor ajustou
python3 -m motor_edicao falas projetos/x.json              # falas no tempo do vídeo final
python3 -m motor_edicao renderizar projetos/x.json         # exportação final
python3 -m motor_edicao conferir projetos/x.json           # confere o arquivo que saiu
```

## Comandos

```bash
python3 -m motor_edicao renderizar projetos/meu_video.json            # vídeo final
python3 -m motor_edicao renderizar projetos/meu_video.json --previa   # metade da resolução, rápido
python3 -m motor_edicao renderizar projetos/meu_video.json --de 10 --ate 20   # só um trecho
python3 -m motor_edicao renderizar projetos/meu_video.json --so-audio   # mexeu só em áudio/música: troca o som sem refazer a imagem
python3 -m motor_edicao conferir projetos/meu_video.json [video.mp4] [--previa p.mp4] [--rapido]
python3 -m motor_edicao linha projetos/meu_video.json      # onde cada clipe cai no vídeo final
python3 -m motor_edicao falas projetos/meu_video.json      # falas do vídeo final com tempos
python3 -m motor_edicao transcrever bruto.mp4 [--palavras] [--srt falas.srt]
python3 -m motor_edicao info video.mp4                     # duração, resolução, fps
python3 -m motor_edicao novo projetos/x.json --video bruto.mp4 --musica fundo.mp3
python3 -m motor_edicao silencios bruto.mp4 -o projetos/x.json --zoom-alternado 1.12
python3 -m motor_edicao quadros saida/x.mp4                # imagem com 8 quadros p/ conferir
python3 -m motor_edicao analisar-referencia referencia.mp4    # mede o estilo de um vídeo de referência
python3 -m motor_edicao instalar-transcricao
```

Testes: `python3 -m unittest discover -s tests -v`

Exemplos:
- [`projetos/resumo_portas_1e2.json`](projetos/resumo_portas_1e2.json): resumo das partes 1 e 2
  de 100 PORTAS (Short de 43 s, textos presos aos clipes).
- [`projetos/buraco_negro.json`](projetos/buraco_negro.json): vídeo de selfie com legendas
  automáticas, buraco negro que nasce no estalo de dedo, some/reaparece e efeito final.
- [`projetos/reels_editar_com_claude.json`](projetos/reels_editar_com_claude.json): vídeo falado no
  estilo salvo `reels_falado` (sem pausas, zoom alternado, cartões, sem marca d'água).

## Como pensar o projeto

- **`clipes`** formam a trilha principal, um depois do outro.
- **Todo o resto** (`textos`, `legendas`, `audios`, `sobreposicoes`) usa o tempo do
  **vídeo final**. Use `linha` para ver onde cada clipe começou.
- Caminhos de arquivo são relativos à pasta do `.json`.
- Tempos aceitam `12`, `12.5`, `"1:23.5"` ou `"00:01:23,5"`.
- Cores aceitam `"#FFE000"`, `"#000000AA"` (com transparência) ou nomes:
  branco, preto, amarelo, vermelho, verde, azul, laranja, rosa, roxo, ciano, cinza.
- Posições aceitam nomes (`"topo"`, `"centro"`, `"baixo"`, `"topo-direita"`, ...)
  ou `[x, y]` em frações da tela (`[0.5, 0.2]` = centro horizontal, 20% do topo).
- Chaves que começam com `_` são ignoradas (servem de comentário).

## Referência

### `saida`

| chave | padrão | o que faz |
|---|---|---|
| `arquivo` | `saida/<nome do projeto>.mp4` | onde salvar |
| `formato` | `vertical` | `vertical` 1080x1920 · `horizontal` 1920x1080 · `quadrado` 1080x1080 · `retrato` 1080x1350 |
| `largura`, `altura` | do formato | tamanho personalizado |
| `fps` | `30` | |
| `qualidade` | `alta` | `maxima` · `alta` · `media` · `rascunho` |
| `normalizar_audio` | `true` | deixa o volume no padrão do YouTube/TikTok |
| `lufs` | `-14` | alvo de volume quando normaliza |
| `cor_fundo` | `preto` | cor das bordas no modo `caber` |
| `area_segura` | `true` | texto e legenda ficam longe dos botões do app (`false` ou `[esq, dir, topo, baixo]`) |
| `tratar_voz` | `false` | voz crua de celular: tira ronco e comprime os picos antes de normalizar |

### `clipes` (trilha principal)

| chave | padrão | o que faz |
|---|---|---|
| `arquivo` | — | vídeo ou imagem (png, jpg, webp) |
| `inicio`, `fim` | 0, fim do arquivo | trecho do arquivo original |
| `duracao` | 3 para imagem | duração (imagem) ou alternativa ao `fim` |
| `velocidade` | `1` | `2` = 2x mais rápido, `0.5` = câmera lenta (áudio acompanha sem ficar fino) |
| `enquadrar` | `preencher` | `preencher` (corta sobras) · `caber` (bordas) · `caber_desfocado` (fundo borrado, ótimo p/ horizontal→vertical) · `esticar` |
| `ancora` | `centro` | qual parte manter ao cortar/dar zoom (`"esquerda"`, `"topo"`, `[0.3, 0.5]`...) |
| `zoom` | `1` | `1.15` (zoom fixo) ou `{"de": 1, "para": 1.2}` (zoom lento, efeito Ken Burns) |
| `recorte` | — | `[x, y, largura, altura]` em frações, recorta antes de enquadrar |
| `girar` | `0` | 90, 180, 270 |
| `espelhar` | `false` | espelha na horizontal |
| `reverso` | `false` | toca de trás pra frente (use em trechos curtos) |
| `congelar` | `0` | segura o último quadro por N segundos |
| `cor` | — | `{"brilho": 0.05, "contraste": 1.1, "saturacao": 1.2, "gama": 1}` |
| `filtro` | — | `preto_e_branco`, `sepia`, `vinheta`, `nitido`, `quente`, `frio`, `vintage`, `contraste_forte` (um ou lista) |
| `lut` | — | arquivo `.cube` de correção de cor |
| `volume` | `1` | volume do áudio do clipe |
| `mudo` | `false` | |
| `fade`, `fade_entrada`, `fade_saida` | `0` | escurece/clareia (imagem e som) |
| `transicao` | corte seco | transição para o **próximo** clipe: `"flash"` ou `{"tipo": "dissolver", "duracao": 0.5}` |
| `rotulo` | — | nome do clipe: aparece no `linha` e serve de âncora (`{"clipe": "nome"}`) |
| `de_fala`, `ate_fala` | — | escolhe o trecho pela frase falada (`"de_fala": "só tem dois", "ate_fala": "somos três"`) |
| `depois_de` | — | procura a frase só depois deste tempo do arquivo |
| `segurar` / `antecipar` | `0` | estica o fim / adianta o início em N segundos ("segura esse plano por mais um segundo") |
| `respeitar_fala` | `true` | corte dentro de palavra vai para a pausa mais próxima (preferindo fim de frase) |
| `respeitar_cenas` | `true` | corte a poucos quadros de uma troca de cena do original vai para a troca |
| `preservar_interface` | `true` | com zoom, selo/contador/logo queimados no vídeo ficam no tamanho e lugar originais |

Transições: `dissolver`, `fade`, `preto`, `branco`, `flash`, `deslizar_esquerda/direita/cima/baixo`,
`empurrar_esquerda/direita/cima/baixo`, `limpar_esquerda/direita/cima/baixo`,
`cobrir_esquerda/direita`, `revelar_esquerda/direita`, `cortina`, `circulo`,
`fechar_circulo`, `zoom`, `desfoque`, `pixelizar`, `radial` (ou qualquer nome do xfade do ffmpeg).
A transição sobrepõe os dois clipes, então o vídeo fica mais curto pela duração dela.

### `audios`

| chave | padrão | o que faz |
|---|---|---|
| `arquivo` | — | mp3, wav, m4a, ou até um vídeo (usa o som dele) |
| `som` | — | no lugar de `arquivo`: som sintetizado (`grave`, `zumbido`, `sugar`, `devolver`, `explosao`, `whoosh`, `pop`) |
| `trilha` | — | no lugar de `arquivo`: música original composta pelo motor, do tamanho exato do vídeo (intro, groove, subida no terço final e acorde final no último quadro). `{"clima": "leve"\|"animado"\|"suspense", "bpm": 100, "semente": 1}` (troque a `semente` para outra variação). Sem serviço pago. |
| `tipo` | `musica` | `musica` · `voz` (narração, ex. ElevenLabs) · `efeito` |
| `em` | `0` | quando começa no vídeo final |
| `ate` | fim do vídeo | quando para |
| `inicio`, `fim` | todo | trecho do arquivo de áudio |
| `volume` | 0.25 música, 1 resto | |
| `repetir` | `true` p/ música | repete até o fim |
| `fade`, `fade_entrada`, `fade_saida` | `0` | |
| `abaixar_com_voz` | `true` p/ música | a música abaixa sozinha quando alguém fala (áudio dos clipes + `voz`) |
| `trechos` | — | volume diferente em trechos: `[{"em": {"fala": "agora"}, "ate": ..., "volume": 0.05}]` ("abaixa a música nessa fala") |

### `sobreposicoes` (logo, foto, vídeo por cima, green screen)

| chave | padrão | o que faz |
|---|---|---|
| `arquivo` | — | imagem ou vídeo |
| `em`, `ate` | o vídeo todo | |
| `inicio` | `0` | trecho do vídeo sobreposto |
| `posicao` | `centro` | nome (encosta na borda, com `margem`) ou `[x, y]` (onde fica o centro) |
| `largura` / `altura` | tamanho original | em pixels (`200`) ou fração da tela (`0.4`) |
| `margem` | `40` | distância da borda |
| `opacidade` | `1` | |
| `fade` | `0` | aparece/some suave |
| `redondo` | `false` | recorta em círculo (foto de perfil, facecam) |
| `chroma` | — | cor do fundo a remover, ex. `"#00FF00"` (green screen) |
| `volume` | `0` | som do vídeo sobreposto (0 = mudo) |

### `textos` (títulos, chamadas)

| chave | padrão |
|---|---|
| `texto` | — (use `\n` para quebrar linha) |
| `em`, `ate` | 0, fim do vídeo |
| `posicao` | `centro` |
| `tamanho` | `90` |
| `fonte` | `Inter Black` (qualquer fonte instalada; veja `fontes`) |
| `negrito`, `italico` | `false` |
| `cor` | `branco` |
| `contorno`, `cor_contorno` | `6`, `preto` |
| `sombra` | `0` |
| `caixa` | — cor de uma tarja atrás do texto, ex. `"#000000B0"` |
| `fade` | `0.25` |
| `animacao` | — `pop` (cresce), `subir`, `digitar` (máquina de escrever) |
| `rotacao` | `0` graus |

### `legendas`

```json
"legendas": {
  "arquivo_srt": "falas.srt",
  "itens": [{"em": 1.2, "ate": 3.5, "texto": "Fala galera!"}],
  "deslocamento": 0,
  "estilo": {"palavra_por_palavra": true, "max_palavras": 3, "destaque": "amarelo"}
}
```

Estilo padrão é o de Shorts: letra grossa, maiúscula, contorno preto, 3 palavras por
vez e a palavra falada em amarelo. Chaves do `estilo`: `fonte`, `tamanho` (82), `negrito`,
`cor`, `destaque`, `contorno`, `cor_contorno`, `sombra`, `caixa`, `posicao` (`[0.5, 0.72]`),
`maiusculas`, `palavra_por_palavra`, `max_palavras`, `animacao` (`pop` ou `null`).
Com `palavra_por_palavra: false` cada item aparece inteiro.

### `fontes`

`"fontes": ["minhas_fontes"]`: pasta(s) com `.ttf`/`.otf` extras. Depois use o nome da
família em `fonte`.

## Âncoras: tempos que acompanham a edição

Qualquer `em`/`ate` (textos, legendas, áudios, sobreposições, efeitos) pode ser preso a algo:

```json
"em": {"clipe": "P2 votação", "mais": 2.1}                 // 2,1 s depois que o clipe começa
"ate": {"clipe": "P2 votação", "ponto": "fim", "mais": -0.3}
"em": {"fala": "buraco negro", "ponto": "fim"}              // quando a frase termina de ser dita
"em": {"estalo": true, "depois_de": {"fala": "buraco negro", "ponto": "fim"}}   // estalo de dedo/palma
```

Se você segurar um plano, trocar uma tomada ou trocar a narração, tudo que está preso a ele
recalcula sozinho. A transcrição fica em cache e é refeita quando o arquivo muda.

## Fala, cortes e legendas automáticas

- Cada ponto de corte é conferido contra o detector de voz: se cair dentro de palavra, vai para
  a pausa mais próxima, preferindo fim de frase (evita "...somos três! Leo," com a palavra solta).
  O `linha` mostra cada ajuste e o motivo.
- `"legendas": {"automatico": true}` gera as legendas das falas reais do vídeo final, em blocos
  curtos (quebram em pausa, pontuação e corte; não terminam em "o", "pra", "que"...; nada de
  palavra sozinha piscando), com a palavra falada destacada no tempo real.
- `"correcoes": {"esse talo": "nesse estalo", "Leão": "Leo"}` corrige o que o reconhecimento errou
  (nomes, gírias); acentos e maiúsculas são preservados.
- `"estilo": {"modelo": "explicacao"}` muda para legenda calma (frase inteira, tarja discreta);
  o padrão é `shorts` (3 palavras, caixa alta, destaque amarelo).
- `"ocultar": [{"em": ..., "ate": ...}]` tira a legenda automática de um trecho.

## Áudio

A mixagem sai num WAV, o motor mede a loudness integrada e aplica **um ganho fixo** até o alvo
(`lufs`, padrão -14) com limitador de picos (pico verdadeiro abaixo de -1 dBTP depois do AAC).
Não há compressor "bombeando" a música. Cortes secos recebem micro-fades de 12 ms contra estalos.

## Efeitos sobre a filmagem (`efeitos`)

```json
{"tipo": "buraco_negro",
 "em": {"estalo": true, "depois_de": {"fala": "buraco negro", "ponto": "fim"}},
 "de": [0.78, 0.44], "para": [0.72, 0.17], "tamanho": 0.075,
 "engolir":  {"em": {"fala": "suma"}, "duracao": 1.0},
 "devolver": {"em": {"fala": "reapareça"}, "duracao": 0.9},
 "explodir": {"em": {"estalo": true, "depois_de": {"fala": "terminar"}}, "duracao": 1.25}}
```

`buraco_negro` nasce em `de` (ex.: na mão), vai para `para` preso ao cenário (acompanha o
movimento da câmera), distorce a luz em volta e tem disco girando. `engolir` suga a cena inteira
em espiral; `devolver` traz de volta; `explodir` implode, dá clarão, onda de choque, tremor e
escurece. Também há `tremor` (`intensidade` em px) e `flash` (`cor`, `intensidade`).
Textos e legendas ficam sempre por cima dos efeitos.

Limite: sem um plano do cenário vazio, o motor não consegue apagar uma pessoa do quadro
mantendo o fundo; o `engolir` resolve sugando a cena toda. Para um "sumiço" com o cômodo
vazio, grave 3 s do mesmo enquadramento sem ninguém (celular apoiado).

## Conferência (`conferir`)

Decodifica o arquivo exportado e verifica: duração e formato; telas pretas/brancas fora de
transição; congelamentos criados pela edição; pedaços de outro plano piscando nos cortes;
cortes dentro de palavra; falas que sumiram (retranscreve o áudio final e confere com voz
presente); estalos; loudness e pico verdadeiro; ganho constante por plano; buracos de silêncio;
texto fora da área segura; e, com `--previa`, diferença entre prévia e final. Separa o que a
edição causou do que já vem do original e gera `<video>_cortes.png` com antes/depois de cada corte.

## Camada animada no Remotion (`graficos`)

Com `"graficos"` no projeto (o estilo `reels_vidro` já liga), o motor faz a base (cortes, zoom,
áudio, sem marca d'água) e o Remotion (pasta `remotion/`) desenha por cima, no visual do Reels de
referência:

| chave | o que desenha |
|---|---|
| `destaques` | palavras-chave da legenda em serifa itálica verde-limão (`["editar seus vídeos"]`) |
| `posicao_legenda` | altura da legenda (a legenda sobe sozinha quando há cartão embaixo) |
| `capitulos` | pílula "1/4 · PASSO 01 · título" no topo, com barra de progresso |
| `cartoes` | vidro fosco: `selo`, `lista`, `chips` (cada item aparece na sua fala), `prompt` (digitando), `comentario` |
| `cenas` | tela cheia com fundo pastel: `pastas` (título + palavra em tarja + janela com pastas que acendem) |
| `atras` | texto gigante ATRÁS da pessoa (recorte automático da pessoa) |
| `sons` | pop/whoosh discretos quando cada coisa aparece |

A legenda é palavra a palavra (as que ainda não foram ditas ficam apagadas), sai da frente das telas
cheias e não repete a palavra que está gigante atrás da pessoa. Todos os tempos aceitam âncoras.

## Estilos salvos (`estilos/`)

Um estilo guarda um jeito de editar e vale para qualquer projeto: `"estilo": "reels_falado"`.
O estilo entra como padrão e o que estiver escrito no projeto sempre vence. Chaves do estilo:
`saida`, `clipe` (padrão de todo clipe), `cortes`, `legendas`, `sobreposicoes`, `textos`, `audios`.

`cortes` faz o jump cut sozinho a partir da voz:

| chave | o que faz |
|---|---|
| `cortar_pausas` | corta as pausas da fala (cada trecho falado vira um clipe) |
| `pausa_minima`, `folga` | pausa a partir da qual corta; respiro mantido em volta da fala |
| `zoom_alternado` | zoom de cada corte, em ciclo (ex. `[1.0, 1.14]`) |
| `zoom_lento` | aproximação leve dentro de cada trecho (ex. `0.03`) |
| `ancora_zoom` | ponto que o zoom mantém (o rosto, ex. `[0.5, 0.32]`) |
| `trocar_zoom_a_cada` | em fala corrida, troca o enquadramento a cada N s numa fronteira de palavra (sem tirar tempo) |

No clipe: `"remover_falas": ["ensinar, a"]` tira gaguejadas e repetições pela frase, e
`"remover": [[26.9, 28.6]]` tira trechos do original. As pontas vão para o vale de energia
entre as palavras, para não sobrar nem faltar sílaba.

**Estilo a partir de referências:** `python3 -m motor_edicao analisar-referencia referencias/` (pasta
inteira: média das 15-20 edições, avisa se elas não combinam entre si) ou um arquivo só:
`python3 -m motor_edicao analisar-referencia ref.mp4`
mede ritmo de cortes, saltos de zoom, zoom lento, velocidade da fala, pausas, música, volume,
altura e cor da legenda, e sugere os números do estilo (mais uma folha de quadros para olhar).

## Marca d'água

`"marca_dagua": "auto"` no clipe (ou no `clipe` do estilo) acha elementos fixos encostados na borda,
como "clideo.com" ou "CapCut", inclusive semitransparentes. Se a marca estiver numa faixa da borda,
o motor recorta essa faixa antes de enquadrar (resultado limpo). Se estiver no meio, preenche com o
entorno. Para forçar: `{"caixas": [[x, y, largura, altura]], "modo": "apagar"}` em frações.
Não use em vídeo com interface de propósito (selo, contador): ela também é "fixa".

## Cartões e "pop"

Sobreposição pode ser um cartão desenhado pelo motor em vez de arquivo:
`"cartao": {"tipo": "selo" | "lista" | "comentario" | "texto", ...}`, com `"animacao": "pop"`
(entra crescendo com um leve passar do ponto e sai encolhendo) e `"som": "pop"` (efeito sonoro no
mesmo instante).

## Sincronia de arquivos de editores online

Alguns arquivos (ex.: exportados pelo clideo) têm o áudio começando depois do vídeo (0,6 s no caso
testado). O motor alinha tudo ao tempo do vídeo: análise de fala, cortes e o som dos clipes.

## Receitas

**Vídeo falado sem os silêncios (jump cut):**
`python3 -m motor_edicao silencios bruto.mp4 -o projetos/aula.json --zoom-alternado 1.12`
gera um projeto com um clipe por trecho falado (alternando zoom para disfarçar o corte).
Depois é só acrescentar textos/música e renderizar. Ajuste `--limiar` (-35 dB) se cortar
demais (-45) ou de menos (-30).

**Vídeo horizontal num Short:** `"enquadrar": "caber_desfocado"` no clipe.

**Narração da ElevenLabs por cima do vídeo:**
`{"arquivo": "voz_cena1.mp3", "tipo": "voz", "em": 2.5}` em `audios`, e a música abaixa
sozinha enquanto a voz fala.

**Juntar episódios com vinheta:** coloque a vinheta como primeiro clipe com
`"transicao": "flash"` e os episódios depois.
