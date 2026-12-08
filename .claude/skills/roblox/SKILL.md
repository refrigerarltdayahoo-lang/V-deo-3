---
name: roblox
description: Transforma um roteiro em vídeo "Roblox Cinematic Stories" (história animada 3D com personagens de blocos, vertical 1080×1920, 60–90 s, legendas, placas de número, trilha), confere quadro a quadro, melhora o motor e publica no YouTube pelo Composio. Use sempre que o usuário digitar /roblox ou /Roblox, colar um roteiro pedindo "vídeo roblox", "história em blocos", "faz esse roteiro no formato roblox", ou pedir um vídeo novo do formato Roblox Cinematic Stories, mesmo sem citar o nome do módulo. Não use para vídeos do Zé Milionário/Nico (outro formato) nem para editar gravações reais.
---

# /roblox: roteiro → vídeo → YouTube, e o motor melhora a cada vídeo

O pedido do usuário, nas palavras dele: "toda vez que eu falar /Roblox e mandar o roteiro vc gerar o vídeo e
todo vídeo vc tem que melhorar". Ele também quer o vídeo postado no YouTube. Então cada execução entrega três
coisas: o vídeo pronto, o vídeo publicado e **uma melhoria real no motor** (que vale para os próximos vídeos,
não só para este).

Um vídeo de 80 s leva ~20 min de render. Avise o usuário em uma linha quando começar cada etapa longa.

## 0. Preparar

- O motor fica no repositório V-deo-3, pasta `roblox_cinematic_stories/`. Se ela não existir no checkout, a
  branch atual ainda não tem o módulo: `git fetch origin`, ache a branch que tem a pasta
  (`git log --all --oneline -1 -- roblox_cinematic_stories`, depois `git branch -r --contains <commit>`) e
  faça merge dela na branch desta sessão.
- Se `roblox_cinematic_stories/renderer/node_modules` não existir: `python3 -m roblox_cinematic_stories instalar`.
- Leia `roblox_cinematic_stories/LEIA-ME.md` (formato da história, ações, câmera, validações) e
  `roblox_cinematic_stories/MELHORIAS.md` (o que já foi melhorado e a lista de próximas melhorias).

## 1. Roteiro → história (JSON)

Crie `roblox_cinematic_stories/historias/<nome>.json` (nome em snake_case pelo tema). Use
`historias/cidade_preocupacao.json` como modelo e `python3 -m roblox_cinematic_stories catalogo` para ver
cenários, marcas, assentos, objetos e expressões.

- **O texto do usuário é a narração: mantenha palavra por palavra.** Só divida em trechos (uma ideia por
  trecho, 1–2 frases) e marque palavras-chave com `*asterisco*` (ficam amarelas na legenda). Indicações para o
  editor no roteiro (ex.: "[cena: cozinha]") viram direção, não narração.
- Elenco original (idade, roupa, cabelo, acessórios, `variantes` para cada mudança de aparência). Nada de Zé
  Milionário, Nico, logotipos ou itens do jogo Roblox: o formato é próprio.
- Tudo preso a palavras do texto (âncoras), nunca a segundos fixos: ações, número que muda na placa, troca de
  aparência (`transformar`, sempre com PUF), expressão de cada trecho, efeitos.
- Toda informação dita precisa de uma imagem (número na placa, expressão, ação): o vídeo tem que ser entendido
  sem som. Nos 2 primeiros segundos já tem que haver movimento e número mudando.

## 2. Storyboard e quadros de teste

```
python3 -m roblox_cinematic_stories storyboard roblox_cinematic_stories/historias/<nome>.json
python3 -m roblox_cinematic_stories quadros     roblox_cinematic_stories/historias/<nome>.json
```

- O storyboard precisa dar **0 erros**. Duração alvo 60–90 s; fora disso, ajuste `narracao.velocidade`.
- Olhe a folha `saida/roblox/<nome>/quadros/folha.jpg` e corrija a encenação (quem olha para onde, quem fica
  de costas, cenário vazio) antes do render longo.

## 3. Render e conferência

```
python3 -m roblox_cinematic_stories renderizar roblox_cinematic_stories/historias/<nome>.json --workers 3
python3 -m roblox_cinematic_stories conferir   roblox_cinematic_stories/historias/<nome>.json
python3 <pasta desta skill>/scripts/folha_planos.py roblox_cinematic_stories/historias/<nome>.json
```

- Rode o render em segundo plano e espere a notificação (não use `sleep`).
- `conferir` precisa dar 0 erros. Leia a transcrição do arquivo final: uma palavra faltando só aparece ali.
- `folha_planos.py` gera uma imagem por plano, em folhas de 12 (`saida/roblox/<nome>/planos_N.jpg`). Olhe
  todas: tem personagem no quadro? O rosto aparece nos momentos fortes (PUF, número mudando, abraço, final)?
  Legenda ou placa em cima de olho e boca? Câmera dentro de parede ou móvel? Esses problemas o código não
  acusa sozinho; só olhando.

## 4. Melhorar o motor (em todo vídeo)

O usuário quer que o formato fique melhor a cada vídeo. Por isso a melhoria vai **no motor** (renderer,
diretor de câmera, legendas, animações, áudio, gerador), não só em um ajuste no JSON desta história.

1. Escolha pelo menos uma melhoria: de preferência um problema visto no passo 3; senão, um item de "Próximas"
   em `MELHORIAS.md` ou um aviso que se repete no render (`legenda_sobre_rosto`, `camera_sem_angulo_livre`,
   `pe_deslizando`).
2. Implemente de forma geral (vale para qualquer história) e confira nos quadros onde o problema aparecia.
3. Confira que não piorou o que já funcionava: `quadros` da demonstração
   (`historias/cidade_preocupacao.json`) em alguns momentos-chave (24.5, 39.3, 67.3, 70.5, 79.5), comparando
   com o vídeo anterior.
4. `python3 -m unittest discover -s tests` (acrescente um teste quando a melhoria for testável em Python).
5. Se a melhoria muda o vídeo atual, renderize de novo (mudou só som: `renderizar ... --so-audio`).
6. Registre em `roblox_cinematic_stories/MELHORIAS.md`: data, vídeo, problema, correção e como foi
   conferido. Tire da lista "Próximas" o que foi feito e acrescente o que você notou e não deu tempo de fazer.

## 5. Publicar no YouTube (Composio)

O usuário pediu para postar. Se ele disser para não postar, ou pedir privado/não listado, siga o pedido.

1. `COMPOSIO_SEARCH_TOOLS` com o caso "upload video to YouTube" (dá a sessão e confirma a conta conectada).
2. O vídeo precisa estar no armazenamento do próprio Composio. Peça um link de envio no workbench
   (`COMPOSIO_REMOTE_WORKBENCH`):
   ```python
   import os, requests, json
   r = requests.post(os.environ.get("BACKEND_URL", "https://backend.composio.dev") + "/api/v3/tool_router/internal/presigned_url", json={"operation": "upload"})
   r.raise_for_status(); d = r.json(); print(json.dumps({"key": d["key"], "upload_url": d["upload_url"]}))
   ```
   e envie daqui (espera `200`):
   `curl -s -o /dev/null -w '%{http_code}' -X PUT -H "Content-Type: video/mp4" --upload-file video_pronto/<nome>.mp4 "<upload_url>"`.
   Não use sites de hospedagem de terceiros: não são do usuário e a permissão bloqueia.
3. `YOUTUBE_MULTIPART_UPLOAD_VIDEO` **uma vez só** (repetir cria vídeo duplicado):
   `videoFile = {"name": "<nome>.mp4", "mimetype": "video/mp4", "s3key": "<key>"}`, `categoryId "1"`,
   `privacyStatus "public"`, título até 100 caracteres com o gancho + `#shorts`, descrição de 2–3 linhas +
   hashtags, tags em português. Não escreva "Roblox" no título nem nas tags: os personagens são originais, não
   do jogo, e o YouTube trata isso como metadado enganoso.
4. Link para o usuário: `https://youtube.com/shorts/<id>`.

Se o envio falhar (endpoint mudou, conta desconectada), entregue o arquivo e diga o que bloqueou. Erro
`quotaExceeded` é a cota diária da API do YouTube (um upload gasta boa parte dela; renova à meia-noite do
horário do Pacífico): não insista, avise e publique no dia seguinte. Pelo mesmo motivo, não gaste cota com
consultas depois do upload; a resposta do upload (`status.uploadStatus: uploaded`) já confirma o envio.

## 6. Entregar

- Commit e push na branch da sessão (o vídeo fica em `video_pronto/`, fora do git).
- Mande o vídeo com `SendUserFile`.
- Resposta curta em português: link do YouTube, duração e loudness, **o que melhorou no motor desta vez** e o
  que ainda não está bom.
