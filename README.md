# 100 PORTAS

Série vertical (1080x1920, 30 fps) em primeira pessoa, inspirada no jogo DOORS do Roblox.
Você é o Leo. Com a Luna (melhor amiga) e o Rafa (irmão), ele precisa passar por 100 portas.

## Parte 1
`video_final/portas01_final.mp4` (69,7 s, com vozes). Na porta 1 as luzes piscam, o Rush vem pelo corredor
e só existem dois armários para três pessoas. Voto: **A · LUNA** ou **B · RAFA**.

## Parte 2: Você salvou a pessoa errada
`video_final/portas02_final.mp4` (112 s, com vozes). O público escolheu a Luna. O Rafa fica para trás,
alguém bate na porta 13, uma escrita na porta 20 e uma mensagem de um número desconhecido. Voto: **A · VOLTAR**
para salvar o Rafa ou **B · CONTINUAR** com a Luna até a porta 100.

## Motor de edição

`motor_edicao/` edita vídeos prontos a partir de um projeto `.json`: cortes, transições,
velocidade, zoom, textos, legendas palavra por palavra, música que abaixa com a voz,
narração, logo e corte automático de silêncio. Não gera animação.

```bash
python3 -m motor_edicao renderizar projetos/resumo_portas_1e2.json
```

Guia completo em [MOTOR_EDICAO.md](MOTOR_EDICAO.md).

## Roblox Cinematic Stories

`roblox_cinematic_stories/` gera histórias animadas em 3D de blocos (personagens originais) a partir de um
roteiro: narração, cenários, câmera de cinema, números flutuantes, legendas, trilha e efeitos, em MP4
1080x1920. Guia: [roblox_cinematic_stories/LEIA-ME.md](roblox_cinematic_stories/LEIA-ME.md).
