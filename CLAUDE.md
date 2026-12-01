# Notas para o Claude

- Pedidos de edição de vídeo (cortar, juntar, legendar, música, texto, logo) usam o motor
  em `motor_edicao/`: escreva um projeto em `projetos/<nome>.json` e rode
  `python3 -m motor_edicao renderizar projetos/<nome>.json`. Referência: `MOTOR_EDICAO.md`.
- Material bruto do usuário vai em `materiais/` (fora do git). Comece com
  `python3 -m motor_edicao transcrever <arquivo>` para saber o que é dito e quando.
- Prenda textos, sons e efeitos a clipes/falas/estalos (âncoras) em vez de tempos fixos.
- Vídeo falado de selfie do usuário: use `"estilo": "reels_falado"` por padrão (pedido dele: "sempre
  editar mais ou menos assim"). Tire o começo/fim que forem instruções para o editor, gaguejadas
  (`remover_falas`) e marca d'água de app (`marca_dagua: auto`, já no estilo).
- Quando ele mandar um vídeo de referência: `python3 -m motor_edicao analisar-referencia <arquivo>`,
  olhe a folha de quadros e ajuste/crie um estilo em `estilos/`. O Reels
  https://www.instagram.com/reel/DfC0FXtJPtv/ ainda não foi analisado (Instagram bloqueado na rede).
- Depois de renderizar, leia o que se ouve no arquivo final:
  `python3 -m motor_edicao transcrever <video exportado>` (a conferência compara com o plano; se o
  plano tirar uma palavra por engano, só a leitura mostra).
- Antes de entregar: `python3 -m motor_edicao conferir projetos/<nome>.json` (precisa dar 0 erros)
  e olhe a folha `<video>_cortes.png` e alguns quadros com `python3 -m motor_edicao quadros`.
- Se a transcrição não estiver instalada: `python3 -m motor_edicao instalar-transcricao`.
- Tempos de textos/legendas/áudios são do vídeo final; `python3 -m motor_edicao linha` mostra
  onde cada clipe cai.
- Vídeos renderizados vão para `saida/` (ignorada pelo git). Só versione um vídeo em
  `video_final/` se o usuário pedir.
- Testes: `python3 -m unittest discover -s tests`.
