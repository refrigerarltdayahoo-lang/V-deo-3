# Instalar o motor de edição (o "prompt que instala tudo sozinho")

Abra o **Claude Code** na pasta deste repositório e mande:

```
Instale tudo deste repositório para eu editar vídeos: rode ./instalar.sh (FFmpeg, Whisper,
Remotion e os modelos), confira com python3 -m unittest discover -s tests e me diga se
alguma coisa faltou. Depois leia o CLAUDE.md e o MOTOR_EDICAO.md.
```

O que fica instalado:

| ferramenta | para quê |
|---|---|
| **FFmpeg** | cortes, zoom, áudio, marca d'água, exportação |
| **Whisper** (faster-whisper, local) | transcrição: legendas no tempo da fala, cortes sem comer palavra |
| **Remotion** (pasta `remotion/`) | animações: legenda com palavra-chave, cartões de vidro, telas cheias |
| MODNet (recorte de pessoa) | texto gigante atrás de você |

## Depois, para cada vídeo

1. **Estilo:** jogue em `referencias/` umas 15-20 edições que você curte, **só coisas que combinam
   entre si** (senão o estilo sai misturado). Peça: *"analisa minhas referências e ajusta o estilo"*
   (`python3 -m motor_edicao analisar-referencia referencias/`).
2. **Grave**, jogue o arquivo em `video_bruto/` e mande o prompt:
   *"edita o vídeo video_bruto/meu_video.mp4 no estilo reels_vidro"*.
3. O vídeo sai em `video_pronto/`. Não gostou de algo? É só pedir para ajustar
   ("segura esse plano mais um segundo", "troca essa palavra da legenda", "tira essa parte").

## Histórias animadas 3D (Roblox Cinematic Stories)

Opcional, só para gerar animação a partir de roteiro (precisa de Node.js 18+):

```bash
python3 -m roblox_cinematic_stories instalar    # three.js, Chromium sem tela (se faltar), edge-tts
python3 -m roblox_cinematic_stories catalogo    # confere a instalação
```

Guia: [roblox_cinematic_stories/LEIA-ME.md](roblox_cinematic_stories/LEIA-ME.md).
