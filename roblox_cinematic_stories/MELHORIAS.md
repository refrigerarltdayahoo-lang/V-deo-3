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
