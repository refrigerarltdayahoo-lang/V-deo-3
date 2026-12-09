# Prospecção de clientes para sites

1. Buscar empresas no Google Maps pelo Apify (ator `compass/crawler-google-places`), por ramo e cidade.
2. Separar as que não têm site próprio (sem site, só Instagram/Facebook/Linktree/WhatsApp/app de delivery).
3. Salvar a lista em `leads_<cidade>.py` (fora do git: são contatos de empresas) no formato
   `(nome, ramo, bairro, telefone, nota, avaliacoes, situacao, placeId, observacao)`.
4. `python3 prospeccao/gerar_planilha.py <pasta do leads> <saida.xlsx>`: gera prioridade, mensagem pronta e link
   "Enviar no WhatsApp" para cada empresa. Depois, subir no Google Drive (vira Planilha Google).

Site de portfólio: `sites/portfolio/barbearia/index.html`.
