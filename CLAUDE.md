# Notas para o Claude

- Pedidos de edição de vídeo (cortar, juntar, legendar, música, texto, logo) usam o motor
  em `motor_edicao/`: escreva um projeto em `projetos/<nome>.json` e rode
  `python3 -m motor_edicao renderizar projetos/<nome>.json`. Referência: `MOTOR_EDICAO.md`.
- Pastas do fluxo (como no Reels de referência): `video_bruto/` (gravações do usuário),
  `referencias/` (edições que ele curte), `video_pronto/` (saída). Vídeos dentro delas ficam fora do git.
  Comece com `python3 -m motor_edicao transcrever <arquivo>` para saber o que é dito e quando.
- Instalação completa: `./instalar.sh` (ou `python3 -m motor_edicao instalar`). Veja INSTALAR.md.
- Prenda textos, sons e efeitos a clipes/falas/estalos (âncoras) em vez de tempos fixos.
- Vídeo falado de selfie do usuário: use `"estilo": "reels_vidro"` por padrão (pedido dele: editar
  "dessa forma", igual ao Reels referencias/reel_DfC0FXtJPtv.mp4). Ele liga a camada animada no
  Remotion via "graficos": destaques (palavras-chave), capitulos, cartoes, cenas, atras.
  Exemplo completo: projetos/editar_com_claude_vidro.json. Tire o começo/fim que forem instruções
  para o editor, gaguejadas (`remover_falas`) e marca d'água de app (já no estilo).
- Referências novas em `referencias/`: `python3 -m motor_edicao analisar-referencia referencias/`
  (média de todas; avisa se não combinam) e ajuste o estilo em `estilos/`.
- Depois de renderizar, leia o que se ouve no arquivo final:
  `python3 -m motor_edicao transcrever <video exportado>` (a conferência compara com o plano; se o
  plano tirar uma palavra por engano, só a leitura mostra).
- Antes de entregar: `python3 -m motor_edicao conferir projetos/<nome>.json` (precisa dar 0 erros)
  e olhe a folha `<video>_cortes.png` e alguns quadros com `python3 -m motor_edicao quadros`.
- Se a transcrição não estiver instalada: `python3 -m motor_edicao instalar-transcricao`.
- Tempos de textos/legendas/áudios são do vídeo final; `python3 -m motor_edicao linha` mostra
  onde cada clipe cai.
- Vídeos prontos vão para `video_pronto/` (fora do git). Só versione um vídeo em `video_final/` se o
  usuário pedir. Render com camada Remotion leva ~5 min para 30 s; use `--previa` para rascunho.
- Música de fundo: `"audios": [{"trilha": {"clima": "leve"}, "volume": 0.2}]` (composta pelo motor, sem
  serviço pago; abaixa sozinha com a voz). Mudou só áudio/música? `renderizar ... --so-audio` (não refaz a imagem).
- Testes: `python3 -m unittest discover -s tests`.
