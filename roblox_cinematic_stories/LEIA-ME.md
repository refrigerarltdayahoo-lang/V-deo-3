# Roblox Cinematic Stories

Módulo do motor que transforma um **roteiro** em um vídeo vertical **1080×1920, 30 fps, MP4, 60–90 s**:
história animada em 3D com personagens de blocos (originais), cenários montados, câmera de cinema,
números flutuantes em cima dos personagens, legendas dinâmicas, narração, trilha emocional e efeitos
sonoros. É um formato independente: não usa nenhum personagem fixo do canal (nada de Zé Milionário ou
Nico); cada história traz o próprio elenco.

O `motor_edicao` continua igual. Este módulo só o usa no fim, para mixar voz + trilha + efeitos e
normalizar o volume (−14 LUFS).

```
história (JSON) ─► narração com o tempo de cada palavra (Edge TTS / ElevenLabs / sua gravação)
               ─► legendas (1–2 palavras, amarelo nas palavras-chave)
               ─► diretor: sequências, ações presas às palavras, planos de câmera (~2 s cada)
               ─► validação do storyboard (erros param aqui, antes de gastar render)
               ─► render 3D (Three.js no Chromium sem tela, 3 processos em paralelo)
               ─► validação quadro a quadro (pé deslizando, atravessar objeto, câmera na parede…)
               ─► trilha original + efeitos sincronizados aos eventos do render
               ─► mixagem no motor_edicao (voz, trilha que abaixa com a voz, efeitos, −14 LUFS)
               ─► video_pronto/<nome>.mp4
```

## Instalar

```bash
python3 -m roblox_cinematic_stories instalar   # npm (three.js), Playwright/Chromium se faltar, edge-tts, numpy, scipy
python3 -m roblox_cinematic_stories catalogo   # confere: lista cenários, marcas, assentos, objetos, expressões
```

Precisa de Node.js 18+, ffmpeg e Python 3.10+. O render usa WebGL por software (SwiftShader),
então funciona em servidor sem placa de vídeo.

Atalho: `/roblox` + roteiro numa sessão do Claude Code faz tudo abaixo, publica no YouTube e melhora o
motor a cada vídeo (`MELHORIAS.md` guarda o que foi feito e o que vem a seguir).

## Fazer um vídeo novo (5 passos)

1. **Roteiro.** Escreva `roblox_cinematic_stories/historias/<nome>.json` (formato abaixo) ou gere um
   rascunho completo e edite:
   ```bash
   python3 -m roblox_cinematic_stories gerar-historia --familia cidade_regra --semente 12 -o roblox_cinematic_stories/historias/minha.json
   ```
2. **Storyboard** (rápido, sem render): gera a narração, monta os planos e valida.
   ```bash
   python3 -m roblox_cinematic_stories storyboard roblox_cinematic_stories/historias/minha.json
   ```
   Erros param aqui (palavra-âncora que não existe, ator fora de cena, PUF faltando…).
3. **Quadros de conferência**: um quadro no meio de cada plano e uma folha com todos.
   ```bash
   python3 -m roblox_cinematic_stories quadros roblox_cinematic_stories/historias/minha.json
   # ou só alguns instantes: --tempos 12.5,30,41.2
   ```
   Olhe `saida/roblox/<nome>/quadros/folha.jpg`. Cada `quadro_*.json` traz o plano, o ângulo
   escolhido e os problemas que a validação viu naquele instante.
4. **Render completo** (~15–20 min para 80 s em 4 núcleos):
   ```bash
   python3 -m roblox_cinematic_stories renderizar roblox_cinematic_stories/historias/minha.json
   ```
   Opções: `--previa` (codificação rápida), `--workers 3`, `--de 10 --ate 20` (só um trecho, sem
   mixagem), `--so-audio` (refaz só trilha/efeitos/mixagem sobre a imagem que já existe).
5. **Conferir o arquivo final**: validações do render e do MP4 + transcrição do que se ouve.
   ```bash
   python3 -m roblox_cinematic_stories conferir roblox_cinematic_stories/historias/minha.json
   ```

Arquivos de trabalho ficam em `saida/roblox/<nome>/` (narração, storyboard, vídeo mudo, eventos,
relatório de validação, efeitos, mixagem). O vídeo pronto vai para `video_pronto/<nome>.mp4`
(fora do git).

## O formato da história

Exemplo completo e comentado pela própria estrutura: `historias/cidade_preocupacao.json`.

```jsonc
{
  "nome": "minha_historia",                 // nome dos arquivos de saída
  "titulo": "A cidade onde…",
  "narracao": {"fonte": "edge", "voz": "pt-BR-AntonioNeural", "velocidade": "+14%"},
  "musica": {"semente": 3},                 // trilha composta pelo motor (ou "arquivo" + "autorizada": true)
  "palavras_chave": ["sessenta", "bigode"], // legenda amarela (além de *palavra* e números)
  "elenco": {
    "davi": {"nome": "Davi", "idade": "crianca", "pele": "#f1c27d",
             "cabelo": {"estilo": "cacheado", "cor": "#2b1a10"},
             "roupa": {"camisa": "#ff8a1f", "tipo": "camiseta", "estampa": "raio", "detalhe": "#ffe14d",
                       "calca": "#2e4a7a", "tipo_calca": "bermuda"},
             "acessorios": [],
             "variantes": {"bigode": {"idade": "adolescente", "acessorios": ["bigode:#3a2416"]}}}
  },
  "indicadores": {"davi": {"tipo": "idade", "inicial": 9}},
  "cenas": {
    "cozinha": {"cenario": "casa", "hora": "dia",
                "atores": {"pai": {"inicio": {"assento": "cadeira"}}, "davi": {"inicio": {"pos": [-1.8, 1.5], "yaw": 120}}},
                "objetos": [{"id": "conta", "tipo": "envelope", "sobre": "mesa", "dx": 0.15, "dz": -0.3}]}
  },
  "trechos": [
    {"cena": "cozinha", "emocao": "preocupacao", "foco": ["pai"],
     "texto": "Cada conta deixava o pai mais velho. Luz, mais um.",
     "acoes": [{"quem": "pai", "tipo": "pegar", "objeto": "conta", "em": "cada", "ate": 60},
               {"quem": "pai", "tipo": "ler", "em": "deixava", "ate": "fim"}],
     "expressoes": {"pai": "preocupado"},
     "indicadores": [{"quem": "pai", "valor": 36, "em": "mais um", "dur": 0.35}],
     "transformar": [{"quem": "pai", "para": "velho", "em": "velho"}],
     "efeitos": [{"tipo": "suor", "quem": "pai", "em": "luz"}]}
  ]
}
```

### Trechos e âncoras (a regra de ouro)

Cada trecho é um pedaço da narração. **Tudo é preso a palavras** do texto, nunca a segundos fixos:
se a voz muda de velocidade, ações, números, PUFs e cortes acompanham.

- `"em"` / `"ate"`: palavra (`"velho"`), frase (`"mais um"`), `"inicio"`, `"fim"`, número (segundos
  a partir do começo do trecho; negativo = já começa fazendo) ou `{"palavra": "velho", "ponto": "fim", "mais": 0.2}`.
  Acentos e maiúsculas não importam; a palavra pode ser o começo (`"preocup"`).
- `"dur"`: duração em segundos (alternativa a `"ate"`).
- Trecho sem `"cena"` continua na cena anterior. Trocar de cena = corte (chicote nas emoções
  enérgicas, fade com `"passagem_de_tempo": true`).
- `"emocao"`: `gancho, apresentacao, neutro, misterio, suspense, preocupacao, tristeza, surpresa, medo,
  humor, alegria, emocao, reviravolta, conclusao` — escolhe enquadramentos, ritmo de cortes e o humor
  da trilha. `"impacto": "palavra"` põe uma batida na trilha.
- `"foco"`: quem a câmera prefere nesse trecho.
- `"fala": "davi"`: o personagem mexe a boca com a narração (vira a voz dele).
- `"planos"`: força os planos do trecho (opcional; o diretor decide sozinho):
  `[{"tipo": "medio", "mov": "push", "sujeitos": ["davi"]}, {"em": "careta", "tipo": "close", "mov": "zoom_rapido", "sujeitos": ["davi"], "angulo": 0}]`
- `"aparecer"` / `"sumir"`: `[{"id": "bolo", "em": "surpresa"}]` para objetos da cena.

### Elenco

- `idade`: `bebe, crianca, adolescente, adulto, idoso` (proporções do corpo mudam).
- `cabelo.estilo`: `curto, topete, espetado, longo, bob, rabo, coque, chiquinhas, cacheado, calvo, franja, moicano, careca`.
- `roupa.tipo`: `camiseta, regata, camisa, polo, uniforme, terno, jaqueta, moletom, trico, vestido`;
  `tipo_calca`: `calca, tecido, bermuda, saia`; `estampa`: `listras, estrela, coracao, raio, sorriso, numero:7, texto:OI`.
- `acessorios` (`nome` ou `nome:cor`): `oculos, bone, chapeu, chapeu_festa, coroa, laco, fone, bigode, barba,
  nariz_palhaco, touca, gravata, mochila, avental, cachecol, estetoscopio, bengala, cracha`.
- `variantes`: aparências alternativas (só as chaves que mudam). Troca de aparência **sempre** por
  `"transformar"` no trecho — o diretor coloca a nuvem PUF + "PUF!" + brilho e som. Mudar a aparência
  sem PUF é erro de validação. A variante continua nas cenas seguintes até outra transformação
  (`"para": "base"` volta ao original).

### Cenários, marcas e assentos

`python3 -m roblox_cinematic_stories catalogo` lista tudo. Hoje:

| cenário | marcas | assentos / objetos com id |
|---|---|---|
| `rua` | calcada, calcada_esq, calcada_dir, calcada_frente, meio_rua, porta_casa, frente_casa, jardim, loja | banco |
| `parque` | fonte, fonte_frente, centro, sorveteria, caminho, arvore, esq, dir | banco, banco2, banco3, sorveteria |
| `casa` / `festa` | porta, centro, sala, frente_sofa, mesa, cozinha, janela, jantar, tv, lado_mesa | sofa, cadeira, cadeira2, cadeira3, mesa, mesa_centro, balcao, geladeira (festa: bolo) |
| `quarto` | criado_mudo, cama, centro, porta, janela, escrivaninha, brinquedos | cama, cadeira, criado_mudo (gaveta), escrivaninha |
| `hospital` | cama, porta, centro, janela, pe_cama | cama, cadeira, mesa |
| `escola` | quadro, professor, porta, centro, corredor | carteira1…6 |
| `praia` | agua, guarda_sol, castelo, centro, areia | — |
| `escritorio` | porta, centro, balcao | cadeira_mesa, cliente_mesa, cadeira_mesa2, cliente_mesa2 |

`"hora"`: `dia, tarde, noite` (luz e cor mudam; em interiores, noite acende abajures).
Posição livre: `"inicio": {"pos": [x, z], "yaw": graus}`; `"para": [x, z]` nas ações.

### Ações

Movimento: `andar, correr, ir` (`para`: marca, ator, objeto ou `[x,z]`; `distancia`), `virar` (`para`: graus/alvo),
`sentar` (`em`: assento), `deitar` (`em`: cama), `cair_sentado`, `levantar`, `pular`.
Olhar: `olhar` (`alvo`: ator, marca, objeto ou `"camera"`; o corpo vira junto se precisar).
Gestos: `acenar, apontar, comemorar, rir, chorar, triste, surpreso, assustado, pensar, conversar, falar_gestos,
digitar, ler, segurar_frente, mostrar, bracos_cruzados, maos_cintura, cocar_cabeca, facepalm, encolher, bocejar,
dancar, bater_palmas, acenar_sim, negar, olhar_cima, careta, cansado, bravo, comer, entregar`.
Interação: `abracar` (`com`), `tocar`/`alcancar` (`alvo`), `pegar`/`segurar` (`objeto`; `guardar`/`largar`),
`abrir`/`fechar` (`objeto`: móvel com gaveta). Rosto: `expressao` (`valor`) ou `"expressoes"` no trecho:
`neutro, feliz, alegre, rindo, triste, chorando, surpreso, assustado, bravo, preocupado, pensativo, confiante,
cansado, determinado, envergonhado, apaixonado, careta, piscando, dormindo, chocado, orgulhoso, esperto`.

### Indicadores flutuantes

`"indicadores": {"davi": {"tipo": "idade", "inicial": 9}}` — tipos `idade, tempo, dinheiro, contador, vida,
felicidade`; opções `rotulo`, `prefixo`, `sufixo`, `bom: "subir"` (verde quando sobe), `escala`.
Mudanças no trecho: `{"quem": "pai", "valor": 49, "em": "mais dez", "dur": 0.8}` (conta de um valor ao
outro, pisca vermelho/verde, faz "tique" no som). A placa segue a cabeça, cresce no close, nunca cobre
o rosto, e duas placas próximas se afastam.

### Efeitos

`puf, confete, dinheiro, lagrimas, onomatopeia (texto), tremor` e ícones sobre a cabeça
`interrogacao, exclamacao, coracoes, suor, brilhos, zzz, raiva, lampada, tontura`.

### Música

Sem `musica.arquivo`, o motor **compõe** uma trilha original que segue o arco emocional (a emoção de
cada trecho escolhe progressão e instrumentos; a energia sobe até o clímax; batida nos `impacto`).
Para usar uma música sua: `"musica": {"arquivo": "minha_trilha.mp3", "autorizada": true}` — só música
que você tem direito de usar. A trilha abaixa sozinha quando a voz fala.

### Narração

- `edge` (padrão, grátis): voz neural com o tempo de cada palavra.
- `elevenlabs`: `{"fonte": "elevenlabs", "voz_id": "…"}` (cai para Edge se não houver créditos; a chave
  nunca fica em arquivo).
- `arquivo`: `{"fonte": "arquivo", "arquivo": "minha_voz.mp3"}` — sua gravação, alinhada palavra a palavra
  pelo Whisper do motor.

## O que o diretor e as validações garantem

- Um plano a cada ~1,7–2 s (média da referência: 2,06 s), cortes ~50 ms antes de uma palavra; momento
  forte (número mudando, PUF, susto, abraço) ganha plano que começa logo antes.
- Câmera nunca parada (push, pull, órbita, travelling, grua, zoom rápido, câmera na mão); nunca
  dentro de parede, móvel ou personagem: testa 12 ângulos por plano e, se preciso, aproxima pela linha
  de visão e abre a lente.
- Rosto visível: penaliza ângulos de costas e qualquer um (outro personagem, móvel) entre a câmera e o rosto;
  sobre o ombro vira plano de dois quando quem está de frente gesticula (braços não tampam o quadro).
- Legenda sobe/desce para não cobrir rosto nem placa; sem altura livre (close extremo), fica onde cobre
  menos o miolo do rosto (olhos e boca). Nuca não conta como rosto.
- Placa de número não fica em cima de rosto (de outro personagem no abraço, ou do próprio dono num close
  em que o topo da cabeça sai do quadro): testa ao lado e acima e fica onde cobre menos, perto da cabeça.
- Abraço: quem é mais alto agacha (pés plantados), as cabeças ficam na mesma altura e os dois viram o
  rosto para o mesmo lado, então de lado a câmera mostra os dois rostos colados.
- Cômodo apertado: em plano de uma pessoa a câmera fecha o quadro em vez de abrir demais a lente (rosto
  de frente vale mais que corpo inteiro); em plano de dois ou mais abre a lente para ninguém sair do quadro.
- Depurar: com o renderer aberto, `window.depurarLegenda(t)` mostra o grupo de legenda, a altura escolhida
  e as caixas de rosto; `window.depurarCena(t)` mostra o plano, a câmera, a nota de cada um dos 12 ângulos
  testados, para onde aponta cada rosto e onde estão as mãos.
- Render: relatório quadro a quadro com `pe_deslizando`, `perna_esticada`, `teletransporte`,
  `aparencia_mudou_sem_efeito`, `atravessando_objeto`, `personagens_se_atravessando`,
  `camera_dentro_de_objeto`, `camera_fora_do_comodo`, `camera_dentro_de_personagem`,
  `camera_parada_longa`, `quadro_sem_personagem`, `legenda_sobre_rosto`, `camera_sem_angulo_livre`.
- Arquivo final: resolução, fps, duração, trechos pretos, loudness.

## Gerador de histórias

`gerador.py`, família `cidade_regra`: "Nessa cidade, <regra estranha>" → um desconhecido mostra a regra
no ato → exemplo extremo → a regra pesa em alguém da família (escada de números até o PUF) → a criança
tenta resolver (duas falhas, uma piora) → a regra pega a própria criança (PUF absurdo) → isso resolve →
abraço → regra nova da casa → piada final na gaveta. Três regras (idade × preocupação, dinheiro ×
reclamação, felicidade × celular), elenco, responsável (pai, mãe, avô), cenários, tentativas e frases
variam pela semente (300 sementes = 300 roteiros diferentes, todos validados). Use como rascunho:
edite o texto, troque piadas, acrescente cenas.

## Arquivos

- `historia.py` formato e âncoras · `narracao.py` voz + tempos · `legendas.py` · `diretor.py` storyboard e
  planos · `validacao.py` · `trilha.py` trilha original · `sfx.py` efeitos sintetizados · `pipeline.py` etapas ·
  `gerador.py` · `parametros.py` números medidos na referência (mude aqui o "padrão" do formato).
- `renderer/src/`: `personagem.js` (modelo de blocos articulado), `rostos.js` (expressões e boca),
  `animacoes.js` (andar sem deslizar, sentar, abraço, gestos, IK de mãos e pés), `props.js` (objetos),
  `cenarios.js` (cenários, luzes, colisão), `camera.js` (diretor de câmera), `overlays.js` (legendas,
  indicadores, onomatopeias, ícones), `efeitos.js` (PUF, confete, lágrimas), `pos.js` (bloom, foco,
  cor, borrão de chicote), `main.js` (monta tudo e valida quadro a quadro).
- `renderer/teste.html`: folha de personagens/expressões para conferir o visual.
- Fontes (OFL, licenças em `renderer/fontes/`): Montserrat (legendas), Fredoka (números), Lilita One (onomatopeias).
- `ANALISE_REFERENCIA.md`: a engenharia reversa do vídeo de referência.
