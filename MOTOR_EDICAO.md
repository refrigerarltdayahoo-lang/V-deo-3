# Motor de edição

Edita vídeos que já existem: corta, junta, acelera, faz transições, coloca texto,
legenda, música, narração e logo. **Não gera animação.** Você descreve a edição em
um arquivo `.json` (o "projeto") e o motor monta tudo num único comando do ffmpeg.

Precisa de Python 3.10+ e ffmpeg 6+ (com libass). Nada para instalar via pip.

## Comandos

```bash
python3 -m motor_edicao renderizar projetos/meu_video.json            # vídeo final
python3 -m motor_edicao renderizar projetos/meu_video.json --previa   # metade da resolução, rápido
python3 -m motor_edicao renderizar projetos/meu_video.json --de 10 --ate 20   # só um trecho
python3 -m motor_edicao linha projetos/meu_video.json      # onde cada clipe cai no vídeo final
python3 -m motor_edicao info video.mp4                     # duração, resolução, fps
python3 -m motor_edicao novo projetos/x.json --video bruto.mp4 --musica fundo.mp3
python3 -m motor_edicao silencios bruto.mp4 -o projetos/x.json --zoom-alternado 1.12
python3 -m motor_edicao quadros saida/x.mp4                # imagem com 8 quadros p/ conferir
python3 -m motor_edicao quadros saida/x.mp4 --em 12.5      # um quadro só
```

Testes: `python3 -m unittest discover -s tests -v`

Exemplo completo: [`projetos/resumo_portas_1e2.json`](projetos/resumo_portas_1e2.json)
(resumo das partes 1 e 2 de 100 PORTAS num Short de 45 s).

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
| `rotulo` | — | nome livre, aparece no `linha` |

Transições: `dissolver`, `fade`, `preto`, `branco`, `flash`, `deslizar_esquerda/direita/cima/baixo`,
`empurrar_esquerda/direita/cima/baixo`, `limpar_esquerda/direita/cima/baixo`,
`cobrir_esquerda/direita`, `revelar_esquerda/direita`, `cortina`, `circulo`,
`fechar_circulo`, `zoom`, `desfoque`, `pixelizar`, `radial` (ou qualquer nome do xfade do ffmpeg).
A transição sobrepõe os dois clipes, então o vídeo fica mais curto pela duração dela.

### `audios`

| chave | padrão | o que faz |
|---|---|---|
| `arquivo` | — | mp3, wav, m4a, ou até um vídeo (usa o som dele) |
| `tipo` | `musica` | `musica` · `voz` (narração, ex. ElevenLabs) · `efeito` |
| `em` | `0` | quando começa no vídeo final |
| `ate` | fim do vídeo | quando para |
| `inicio`, `fim` | todo | trecho do arquivo de áudio |
| `volume` | 0.25 música, 1 resto | |
| `repetir` | `true` p/ música | repete até o fim |
| `fade`, `fade_entrada`, `fade_saida` | `0` | |
| `abaixar_com_voz` | `true` p/ música | a música abaixa sozinha quando alguém fala (áudio dos clipes + `voz`) |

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
