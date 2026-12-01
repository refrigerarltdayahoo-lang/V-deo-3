# Notas para o Claude

- Pedidos de edição de vídeo (cortar, juntar, legendar, música, texto, logo) usam o motor
  em `motor_edicao/`: escreva um projeto em `projetos/<nome>.json` e rode
  `python3 -m motor_edicao renderizar projetos/<nome>.json`. Referência: `MOTOR_EDICAO.md`.
- Antes de entregar, confira com `python3 -m motor_edicao quadros <video>` e olhe a imagem.
- Tempos de textos/legendas/áudios são do vídeo final; `python3 -m motor_edicao linha` mostra
  onde cada clipe cai.
- Vídeos renderizados vão para `saida/` (ignorada pelo git). Só versione um vídeo em
  `video_final/` se o usuário pedir.
- Testes: `python3 -m unittest discover -s tests`.
