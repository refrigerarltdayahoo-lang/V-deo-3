# Academia Pulsar Saúde: site de demonstração

**Demonstração não oficial** feita pela Site Pronto BH como proposta comercial.
Não é o site oficial da academia. Não publique em domínio próprio nem libere para buscadores antes de a Pulsar autorizar por escrito.

## O que tem aqui

```
index.html              página única (todas as seções)
assets/css/site.css     estilos (sem framework)
assets/js/site.js       interações (sem bibliotecas, ~8 KB)
assets/fonts/           Big Shoulders Display e Instrument Sans (licença SIL OFL, hospedadas no próprio site)
assets/img/             favicon, imagem de compartilhamento e ilustrações próprias da galeria
robots.txt, sitemap.xml
```

O site inteiro pesa cerca de 240 KB e não tem dependência paga nem serviço externo além do mapa do Google.

## De onde vieram as informações

Tudo veio do perfil público da academia no Google Maps, consultado em 09/12/2026:

- nome, endereço, telefone, e-mail e horários;
- nota 4,8 em 507 avaliações e a distribuição das notas;
- movimento típico por hora;
- comodidades e acessibilidade;
- a descrição escrita pelo dono: mais de 1.000 m², estacionamento nas ruas ao redor, Muay Thai, Fit Dance, Funcional, Musculação e Studio de Pilates com fisioterapeutas.

Também foram usados trechos de avaliações públicas, sem o nome dos autores, e respostas da própria academia, de onde saíram "equipamentos novos", a ficha liberada pelo professor e as luvas próprias no Muay Thai.

O site não traz preços, planos, Instagram ou logotipo, porque nada disso está confirmado no perfil. Esses itens entram quando a academia enviar.

**Imagens:** não usamos fotos do Google nem de bancos de imagem. A galeria e a arte do Pilates são ilustrações próprias, marcadas como provisórias. Na versão oficial, troque pelos arquivos da academia:

1. salve as fotos em `assets/img/`, em WebP de até ~1600 px de largura e com menos de 250 KB cada;
2. em `site.css`, troque `url(../img/espaco-*.svg)` pelas fotos;
3. apague o parágrafo `.nota-demo` no `index.html`.

## Testar no computador

```
cd sites/pulsar-saude
python3 -m http.server 8000
# abra http://localhost:8000
```

Abrir o `index.html` com dois cliques também funciona. Só as fontes podem não carregar por `file://`.

## Publicar de graça (só depois da autorização)

**Opção A: Netlify Drop**, a mais simples.
1. Entre em https://app.netlify.com/drop (conta grátis).
2. Arraste a pasta `pulsar-saude` para a página.
3. Você recebe um endereço `https://nome.netlify.app` na hora.

**Opção B: GitHub Pages.**
1. Crie um repositório público com o conteúdo desta pasta na raiz.
2. Vá em Settings → Pages → Branch `main` / root → Save.
3. O endereço fica `https://usuario.github.io/repositorio/`.

**Opção C: Cloudflare Pages.** Em "Upload assets", envie a pasta. Também é grátis.

O domínio próprio (ex.: `pulsarsaude.com.br`, cerca de R$ 40/ano no registro.br) é contratado **pelo cliente**, no nome dele. Depois é só apontá-lo para a hospedagem escolhida.

## Checklist ao virar oficial

- [ ] Remover `<meta name="robots" content="noindex, nofollow">` do `index.html`.
- [ ] Trocar o `robots.txt` pela versão liberada (está comentada dentro dele).
- [ ] Trocar `https://www.exemplo-pulsarsaude.com.br/` pelo domínio real (no `canonical` e no `sitemap.xml`) e usar URL absoluta em `og:image`.
- [ ] Remover a faixa `.demo-flag` e o texto `.rodape__demo`.
- [ ] Inserir o logotipo oficial no lugar da marca em texto (`.marca`).
- [ ] Inserir as fotos reais (veja acima) e o Instagram, se a academia quiser.
- [ ] Conferir com a recepção se o WhatsApp (31) 98393-6075 é o número certo para agendar visitas.
- [ ] Cadastrar o site no Google Search Console e colocar o link no perfil do Google.

## O que já está pronto

- SEO local: título e descrição com bairro e cidade, dados estruturados `ExerciseGym` (endereço, coordenadas, horários, comodidades), Open Graph e `canonical`.
- Acessibilidade: link "pular para o conteúdo", foco visível, menu com `aria-expanded` e fechamento pela tecla Esc, mapa de calor navegável por teclado com rótulos, contraste AA e respeito a `prefers-reduced-motion`.
- Animações: entrada ao rolar, títulos que sobem, linha de pulso desenhada, parallax leve no "1.000 m²", contadores dos números reais, barras das avaliações, mapa de calor em cascata, menu em tela cheia animado e micro-interações nos botões.
- Utilidades: indicador "Aberto agora" no horário de Brasília, o dia de hoje destacado na tabela, mensagem do WhatsApp já preenchida e botão flutuante que aparece depois do topo e some no fim.
