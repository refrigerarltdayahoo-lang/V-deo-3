# Engenharia reversa do vídeo de referência

Vídeo analisado: Reels vertical de história animada em 3D com personagens de blocos (enviado pelo
usuário). Medido quadro a quadro (detecção de corte, transcrição com tempo por palavra, EBU R128,
análise de cor e de posição das legendas). Os números viraram os padrões do módulo em
`parametros.py`; o roteiro e a música do vídeo **não** foram copiados — só a forma.

## Estrutura narrativa

- **Abertura "Nessa cidade…"**: a regra absurda do mundo é dita na primeira frase e mostrada no mesmo
  instante (número subindo em cima de um personagem). Nada de apresentação antes do gancho.
- **Escada**: a regra é aplicada em degraus com números (cada degrau = novo plano + som de contador).
- **Virada**: a regra se volta contra quem tentou contorná-la; uma troca de aparência com nuvem
  ("PUF") marca cada mudança grande.
- **Fecho emocional + piada final curta** (última imagem segura um sorriso/olhar para a câmera).
- Entendível sem som: toda informação dita tem uma imagem (número, expressão, ação).

## Ritmo e montagem

| medida | valor |
|---|---|
| duração | 74,3 s |
| planos | 36 (média 2,06 s; mediana ~2,0 s; mín. 0,57 s; máx. 8,3 s) |
| posição do corte | ~50 ms antes do início de uma palavra |
| narração | 2,58 palavras/s; pausa de fim de frase ~0,46 s |
| primeiros 2 s | já há movimento de câmera e número mudando |

Tipos de plano observados: close com a placa de número acima da cabeça, médio, plano de dois
(conversa/abraço), geral do cenário ao entrar em lugar novo, ângulos de cima e de baixo para reforçar
a emoção. Câmera quase sempre em movimento leve (aproximação, órbita curta, câmera na mão); troca de
cena com corte seco ou giro rápido. A `GRAMATICA` de `parametros.py` organiza isso por emoção.

## Visual

- Personagens de blocos com cabeça grande arredondada, rosto desenhado (olhos ovais, sobrancelhas,
  boca expressiva), roupas de cores chapadas, mãos em bloco. Reproduzido com modelos **originais**
  (proporções por idade, roupas, cabelos e acessórios próprios), sem logotipos nem itens de jogo.
- Cenários quentes e cheios (salas com móveis, quadros, plantas; ruas com casas, árvores, carros),
  luz de fim de tarde/interior amarelada, desfoque de fundo nos closes, brilho suave nas luzes.
- **Placa de número**: retângulo arredondado marrom-alaranjado com borda escura, número branco grosso
  com contorno; presa acima da cabeça, em escala de "objeto no mundo" (grande no close).
- **Nuvem PUF** branca + onomatopeia colorida a cada transformação.

## Legendas

| medida | valor |
|---|---|
| fonte | sem serifa muito pesada (tipo Montserrat Black), MAIÚSCULAS |
| cor | branco; palavra-chave em amarelo (#ffd60a) |
| contorno | escuro e fino + sombra leve |
| palavras por vez | 1 (às vezes 2 curtas) |
| altura | centro em ~72% da tela (desce/sobe para não cobrir rosto) |
| entrada | sem animação chamativa: aparece com a palavra |

## Som

| medida | valor |
|---|---|
| loudness integrado | −14,3 LUFS |
| trilha | 15–18 dB abaixo da voz, ~94 BPM, leve/cômica, fica mais tensa nas viradas |
| efeitos | "tique" de contador em cada número, PUF, passos, whoosh nos cortes rápidos |

## Como isso virou parâmetro

`parametros.py`: `PLANO_MEDIO = 2.05`, `PLANO_MIN = 0.75`, `PLANO_MAX_FIXO = 3.2`, `PLANO_MAX = 4.6`,
`CORTE_ANTES_DA_PALAVRA = 0.05`, `PALAVRAS_POR_SEGUNDO = 2.58`, `DURACAO_ALVO = (60, 90)`,
`LUFS = -14`, `BPM = 94`, `TRILHA_VOLUME = 0.24` (com abaixamento sob a voz), `LEGENDA_MAX_PALAVRAS = 2`,
`LEGENDA_ALTURA = 0.72` e a `GRAMATICA` emoção → enquadramento/movimento.

## Comparação com a demonstração (`historias/cidade_preocupacao.json`)

| | referência | demonstração |
|---|---|---|
| duração | 74,3 s | 81,5 s |
| planos | 36, média 2,06 s | 48, média 1,70 s (história com mais viradas) |
| corte antes da palavra | ~50 ms | 50 ms (regra do diretor) |
| gancho | número mudando nos 2 primeiros s | contador começa em ~1,3 s, PUF em ~2,7 s |
| legendas | 1–2 palavras, amarelo nas chaves | 1–2 palavras, amarelo nas chaves e números |
| loudness | −14,3 LUFS | −14,5 LUFS (medido pelo `conferir` no arquivo final) |
| conferência | — | 0 erros; transcrição do arquivo final = roteiro (só erros de audição do Whisper) |
| avisos do render | — | legenda tocando rosto em 59 de 2446 quadros (close extremo aos 24 s, personagem levantando aos 49 s), 3 quadros sem ângulo livre (56,6 s) |
