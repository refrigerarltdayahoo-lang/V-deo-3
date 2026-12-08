# Melhorias do motor

Regra do usuário: **todo vídeo novo melhora o motor em pelo menos um ponto** (skill `/roblox`, passo 4). A
melhoria vai no motor, para valer em todas as histórias, e é conferida nos quadros antes de entrar aqui.

## Feitas

| data | vídeo | problema | correção | conferido em |
|---|---|---|---|---|
| 2026-12-08 | cidade_preocupacao | legenda sobre a boca em close extremo (235 quadros) | sem altura livre, a legenda fica onde cobre menos olhos e boca; nuca não conta como rosto | 24,5 s e 63,5 s; aviso caiu para 59 quadros |
| 2026-12-08 | cidade_preocupacao | sobre o ombro com o braço do pai tapando o quadro | troca para plano de dois quando quem está de frente gesticula | 59,5 s |
| 2026-12-08 | cidade_preocupacao | "quadro sem personagem" acusado no giro rápido entre cenas | validação ignora transição (chicote/escuro) | aviso sumiu do relatório |
| 2026-12-08 | cidade_preocupacao | abraço sem nenhum rosto por 5 s (braços cruzados na frente do rosto da criança) | mais alto agacha, braços cada um do seu lado, rostos colados virados para o mesmo lado | 69,6–73 s |
| 2026-12-08 | cidade_preocupacao | placa de número em cima do rosto do outro (abraço) e do próprio dono (close apertado) | placa testa ao lado e acima e fica onde cobre menos rostos e placas | 67,3 s, 70,5 s, 73,8 s |
| 2026-12-08 | cidade_preocupacao | PUF importante visto de costas: cômodo pequeno fazia a câmera abrir demais a lente e o ângulo de frente perdia | plano de uma pessoa fecha o quadro em vez de abrir a lente; dois ou mais mantêm a lente aberta (senão alguém sai do quadro) | uma imagem por plano (48 planos) |
| 2026-12-08 | nessa_cidade_mentiras | painel de habilidade e alerta vermelho em cima do rosto do Lucas (altura fixa no meio da tela) e notificação escondendo a placa ∞ | interface escolhe, em cada plano, a altura que menos cobre rostos e placas (só muda no corte; plano curto junta com o vizinho); placas descem para debaixo da notificação; legenda desvia das interfaces; `window.depurarInterfaces()` | 34 s, 38,6–44,5 s, 89–91,2 s |
| 2026-12-08 | nessa_cidade_mentiras | no close, a placa do amigo atrás (15) tomava o lugar e ficava por cima da placa do Lucas (∞): as duas batiam no tamanho máximo e o empate ia para quem vinha primeiro | prioridade pela escala real e rosto cortado na borda vem depois; a principal é desenhada por cima; a de trás que ainda encosta encolhe e procura outro lugar | 89,0 s e 90,2 s; demonstração 67,3 s e 70,5 s iguais |
| 2026-12-08 | nessa_cidade_mentiras | todas as fontes (legenda, placas, onomatopeias) saíam com fonte de sistema: o servidor do render mandava o CSS das fontes como binário | tipo `text/css` no servidor e o render para com erro se uma fonte não carregar | quadros de todas as cenas e da demonstração |
| 2026-12-08 | nessa_cidade_mentiras | módulo de diálogo: uma voz só para todos | `vozes` por personagem (Edge, cache, prefixo "Bom," para as vozes multilíngues não lerem em inglês, efeito digital), pausas de conversa, boca pela energia de cada fala, legenda por fala, `legenda: false` | transcrição do vídeo final |
| 2026-12-08 | nessa_cidade_mentiras | cidade vazia de gente | `figurantes` (avatares aleatórios, faixas que não acabam no meio da cena, reações em grupo, placas) | 0 a 9 s, escola |
| 2026-12-08 | nessa_cidade_mentiras | personagem que começa deitado levantava dentro da cama | começa ao lado livre da cama, voltado para fora | 9,5–22 s sem `atravessando_objeto` |
| 2026-12-08 | nessa_cidade_mentiras | câmera escolhia ângulo com ombro de outro personagem na frente do rosto | teste de oclusão com caixa maior e raio também para o topo da cabeça (placa) | planos do quarto e da escola |
| 2026-12-08 | nessa_cidade_mentiras | final com fade e acorde | `final`: corte seco para tela preta com texto, música corta junto, som de suspense | 92–94,8 s |

## Próximas

- Legenda ainda toca rosto em close extremo (24 s da demonstração) e quando o personagem se levanta durante
  a legenda (49 s): considerar o rosto em todo o intervalo do grupo, não só em 3 instantes.
- `camera_sem_angulo_livre` em 3 quadros (56,6 s): close perto de parede e de outro personagem.
- `pe_deslizando` em 2 quadros (Davi, 12,4 s) na passagem de andar para parado.
- Agachar só existe dentro do abraço: virar ação própria (`agachar`) para adulto falar com criança.
- Gerador só tem a família `cidade_regra`: criar outras (ex.: objeto mágico, troca de corpos, profissão
  estranha).
- Render lento (~15 s de máquina por segundo de vídeo): reaproveitar quadros de planos que não mudaram.
- Título, descrição e tags do YouTube gerados a partir da história (hoje são escritos à mão).
- Sobre o ombro com o ombro de quem está de costas ocupando 1/3 do quadro (76 s de nessa_cidade_mentiras):
  limitar o tamanho do ombro na tela.
- Braço na frente da boca no contra-plongée de comemoração (11,6 s de nessa_cidade_mentiras).
- Close extremo ainda põe a legenda no queixo (`legenda_sobre_rosto` em 5 planos): reduzir a letra ou
  abrir um pouco o quadro quando não há altura livre.
- Vozes: a ElevenLabs estava sem créditos; com créditos, testar vozes mais expressivas para os gritos.
- Render a 60 fps leva o dobro: reaproveitar quadros parados ajudaria mais aqui.
- Ouvir cada fala curta com o Whisper já no `storyboard` (o "QUEEEEE?!" saía como "Ué" e só a transcrição
  do vídeo final mostrou; a correção foi `pronuncia` "Quéééé?!" e alongar a partir de 45% da palavra).
