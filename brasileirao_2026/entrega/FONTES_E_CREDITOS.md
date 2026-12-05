# Fontes e créditos

Documentário: **Brasileirão 2026: a história completa dos 20 clubes**. Data de referência: 2026-12-04.

## Método
- Classificação, pontos, vitórias, gols, cartões e os 380 resultados: CBF (cópias das páginas em `fontes_brutas/`).
- Posição rodada a rodada, turno e returno, mandante e visitante, sequências, confrontos com os 4 primeiros e com os 4 rebaixados: **cálculo nosso** a partir dos resultados oficiais da CBF (`tools/analisar.py`). Na tela aparecem como "cálculo nosso".
- Campanhas de técnicos: períodos da imprensa e da Wikipédia; o retrospecto só aparece na tela quando confere com os jogos (interinos e períodos sem fonte firme mostram só o número de jogos).
- Capítulo de 2027: o que já está definido (vagas, rebaixados, técnicos anunciados) vem das fontes abaixo; o resto é **projeção nossa**, marcada na tela com o selo "PROJEÇÃO · ANÁLISE NOSSA".
- Nenhum número foi inventado ou arredondado para a animação. Onde as fontes divergem, o vídeo diz (ex.: gols de Kaio Jorge: 16 pelos nossos dados, 17 pela CBF).
- Apostas: tratamento jornalístico da MP 1.394/2026. Sem patrocínio, sem código promocional, sem incentivo.

## Fontes dos dados
- `cbf_tabela`: https://www.cbf.com.br/futebol-brasileiro/tabelas/campeonato-brasileiro/serie-a/2026
- `cbf_clubes`: https://www.cbf.com.br/futebol-brasileiro/times/campeonato-brasileiro/serie-a/2026/<id do clube> (20 páginas, cópias em fontes_brutas/cbf_time_*.html)
- `wiki_pt`: https://pt.wikipedia.org/wiki/Campeonato_Brasileiro_de_Futebol_de_2026_-_S%C3%A9rie_A
- `wiki_en`: https://en.wikipedia.org/wiki/2026_Campeonato_Brasileiro_S%C3%A9rie_A
- `wiki_en_temporadas`: https://en.wikipedia.org/wiki/2026_<clube>_season (20 artigos; cópias em fontes_brutas/wiki_en_temporada_*.html)
- `wiki_en_copas`: https://en.wikipedia.org/wiki/2026_Copa_do_Brasil ; https://en.wikipedia.org/wiki/2026_Copa_Libertadores ; https://en.wikipedia.org/wiki/2026_Copa_Sudamericana
- `ge_premio`: https://ge.globo.com/futebol/brasileirao-serie-a/noticia/2026/12/03/selecao-do-brasileirao-2026-veja-os-vencedores-do-premio-futebol-do-brasil.ghtml
- `espn_bola_prata`: https://www.espn.com.br/futebol/bola-de-prata/artigo/_/id/17594140/flamengo-tem-samuel-lino-como-melhor-do-brasileirao-e-domina-premio-espn-bola-de-prata-veja-a-selecao
- `titulo_fla_diariodorio`: https://diariodorio.com/esporte/flamengo/2026/11/21/flamengo-e-decacampeao-brasileiro-apos-empate-com-o-palmeiras-em-sao-paulo.html
- `titulo_fla_flashscore`: https://www.flashscore.pt/noticias/brasileirao-flamengo-empata-em-casa-do-palmeiras-1-1-e-sagra-se-campeao/fXrbzFBi/
- `titulo_fla_correio`: https://www.correiodamanha.com.br/esporte/esportes/2026/11/336905-flamengo-conquista-o-brasileirao-com-duas-rodadas-de-antecedencia.html
- `liberta_opovo`: https://www.opovo.com.br/esportes/2026/11/28/amp/palmeiras-conquista-pela-quarta-vez-a-libertadores-da-america.html
- `liberta_folhape`: https://www.folhape.com.br/esportes/palmeiras-tem-sosa-com-heroi-improvavel-bate-o-estudiantes-e/526829/
- `liberta_bein`: https://www.beinsports.com/en-us/soccer/conmebol-libertadores/articles/palmeiras-1-0-estudiantes-sosa-goal-maintains-brazils-copa-libertadores-dominance-2026-11-28?un=0N
- `sula_correio`: https://www.correiodamanha.com.br/esporte/esportes/2026/11/336904-boca-juniors-bate-o-galo-e-conquista-a-sul-americana.html
- `sula_flashscore`: https://www.flashscore.com.br/noticias/atletico-mg-e-dominado-pelo-boca-e-amarga-mais-um-vice-na-sul-americana/8nZXDkzf/
- `sula_cnn`: https://cnnespanol.cnn.com/2026/11/21/deportes/boca-juniors-campeon-copa-sudamericana-titulo-efe
- `vasco_boca_ida`: https://www.correio24horas.com.br/esportes/vasco-vence-boca-juniors-fora-e-entra-para-grupo-historico-que-bateu-argentinos-na-bombonera-1026
- `vasco_boca_volta`: https://netvasco.com.br/n/394869/vasco-perde-para-o-boca-juniors-no-maracana-e-deixa-a-sul-americana-3-a-1
- `vasco_semi_2011`: https://netvasco.com.br/n/388655/vasco-nao-chega-a-semifinal-da-copa-sul-americana-desde-2011
- `copa_br_final_band`: https://www.band.com.br/esportes/futebol/copa-do-brasil/final-da-copa-do-brasil-data-local-e-regulamento-para-gremio-x-palmeiras
- `copa_br_final_abc`: https://abcdoabc.com.br/final-da-copa-do-brasil-sera-as-16h/
- `copa_br_final_correio`: https://www.correiodamanha.com.br/esporte/esportes/2026/11/333356-gremio-e-palmeiras-decidirao-a-copa-do-brasil-2026.html
- `supercopa_cbf`: https://www.cbf.com.br/futebol-brasileiro/noticias/supercopa-do-brasil/masculino/corinthians-vence-flamengo-e-conquista-supercopa-rei-superbet-2026
- `supercopa_cnn`: https://www.cnnbrasil.com.br/esportes/futebol/supercopa-do-brasil/corinthians-surpreende-flamengo-e-e-campeao-da-supercopa-do-brasil-2026/
- `nordeste_cbf`: https://www.cbf.com.br/futebol-brasileiro/noticias/copa-nordeste/copa-nordeste-masculino/vitoria-e-pentacampeao-da-copa-do-nordeste
- `nordeste_atarde`: https://atarde.com.br/esportes/ecvitoria/vitoria-derrota-o-fortaleza-e-conquista-copa-do-nordeste-apos-16-anos-1391316
- `mirassol_ldu`: https://www.opovo.com.br/esportes/2026/08/21/libertadores-mirassol-cai-nos-penaltis-e-ldu-sera-rival-do-palmeiras.html
- `bahia_ohiggins`: https://www.band.com.br/esportes/ao-cair-na-libertadores-ceni-diz-enfrentar-momento-mais-dificil-no-bahia-202602260023
- `bahia_inedito`: https://atarde.com.br/esportes/bahia-garante-vaga-na-libertadores-2026-e-alcanca-feito-inedito-veja-1370283
- `chape_rebaixada_atarde`: https://atarde.com.br/esportes/chapecoense-sofre-virada-e-e-o-primeiro-time-rebaixado-no-brasileirao-1408281
- `chape_rebaixada_abc`: https://abcdoabc.com.br/mirassol-vence-e-rebaixa-a-chapecoense-para-a-2/
- `remo_volta`: https://www.portaltela.com/esporte/futebol/2026/01/28/remo-volta-a-serie-a-apos-32-anos-e-busca-vaga-em-competicoes-sul-americanas/
- `remo_rebaixado`: https://www.oliberal.com/esportes/remo/o-sonho-virou-pesadelo-remo-passou-menos-de-um-ano-na-serie-a-do-brasileir-o-1.1197248
- `rodada_final_opovo`: https://mais.opovo.com.br/jornal/esportes/2026/12/01/serie-a-chega-a-rodada-final-com-grandes-equipes-lutando-contra-o-rebaixamento.html
- `botafogo_venda_band`: https://www.band.com.br/esportes/saf-do-botafogo-e-colocada-a-venda-em-anuncio-de-jornal-em-meio-a-crise-financeira-202604141318
- `botafogo_rj_band`: https://www.band.com.br/esportes/saf-do-botafogo-anuncia-pedido-de-recuperacao-judicial-entenda-202604221444
- `botafogo_rj_itatiaia`: https://www.itatiaia.com.br/esportes/futebol/futebol-nacional/futebol-carioca/botafogo/saf-do-botafogo-confirma-pedido-de-recuperacao-judicial-e-cita-perda-de-r-900-milhoes/
- `botafogo_divida_itatiaia`: https://www.itatiaia.com.br/esportes/futebol/futebol-nacional/futebol-carioca/botafogo/botafogo-se-posiciona-sobre-situacao-financeira-da-saf-e-estima-divida/
- `botafogo_jb`: https://www.jb.com.br/esportes/2026/05/1059646-botafogo-enfrenta-crise-com-textor-afastado-e-divida-bilionaria.html
- `botafogo_timesbrasil`: https://timesbrasil.com.br/esportes/botafogo-recuperacao-judicial-afastamento-textor-saf/
- `mp1394_congresso`: https://www.congressonacional.leg.br/en_US/materias/medidas-provisorias/-/mpv/175871
- `mp1394_senado`: https://www12.senado.leg.br/publicacoes/estudos-legislativos/tipos-de-estudos/sumarios-de-proposicoes/mpv1394
- `mp1394_meio`: https://www.meioemensagem.com.br/marketing/mp-das-bets-o-que-acontece-com-os-patrocinios-aos-clubes
- `mp1394_atarde_14clubes`: https://atarde.com.br/brasil/fim-das-bets-14-clubes-da-serie-a-podem-perder-patrocinadores-1403514
- `mp1394_bnl_1bi`: https://bnldata.com.br/?p=188200
- `mp1394_stf`: https://www.correiodamanha.com.br/politica/2026/09/amp/322861-em-inicio-de-guerra-judicial-bets-acionam-stf-e-agu-aciona-justica-contra-elas.html
- `mp1394_folhape_clubes`: https://www.folhape.com.br/esportes/veto-as-bets-veja-quais-clubes-do-brasileirao-ja-retiraram/515729/
- `dividas_tupi`: https://www.tupi.fm/esportes/corinthians-lidera-ranking-das-maiores-dividas-do-futebol-brasileiro/
- `dividas_timesbrasil`: https://timesbrasil.com.br/esportes/dividas-dos-clubes-brasileiros-batem-r-16-bilhoes-em-2025-veja-ranking/
- `receita_forbes`: https://forbes.com.br/forbes-money/2026/05/clubes-brasileiros-da-serie-a-registram-faturamento-recorde-de-r-149-bilhoes-mas-dividas-acompanham-crescimento/
- `paqueta_band`: https://www.band.com.br/esportes/paqueta-supera-gerson-em-contratacao-mais-cara-da-historia-do-futebol-brasileiro-veja-ranking-202601281509
- `paqueta_lance`: https://www.lance.com.br/lancebiz/paqueta-se-torna-a-contratacao-mais-cara-da-historia-do-futebol-brasileiro-veja-ranking.html
- `jardim_chegada`: https://observador.pt/2026/03/04/assinou-deu-o-primeiro-treino-e-pode-ganhar-um-titulo-na-estreia-leonardo-jardim-no-flamengo-ate-dezembro-de-2027/
- `jardim_saida_itatiaia`: https://www.maisgoias.com.br/esportes/futebol/campeonato-brasileiro/flamengo-e-leonardo-jardim-acertam-rescisao-e-tecnico-deixa-clube-apos-brasileiro-diz-itatiaia/
- `jardim_saida_estadao`: https://www.oliberal.com/esportes/flamengo-prepara-reformulacao-do-futebol-apos-titulo-do-brasileirao-sem-leonardo-jardim-e-boto-1.1200282
- `zubeldia_band`: https://www.band.com.br/esportes/diretoria-do-fluminense-anuncia-a-demissao-do-treinador-argentino-luis-zubeldia-202608130848
- `zubeldia_gazeta`: https://www.gazetaesportiva.com/times/fluminense/fluminense-demite-luis-zubeldia/
- `dorival_volta`: https://jovempan.com.br/esportes/futebol/sao-paulo-acerta-retorno-de-dorival-junior-como-tecnico/
- `dorival_saida_2027`: https://tribunadejundiai.com.br/mais/esportes/dorival-anuncia-saida-do-sao-paulo-para-2027-junto-a-rafinha/
- `mancini_renova`: https://www.lance.com.br/bragantino/red-bull-bragantino-renova-com-vagner-mancini.html
- `josue_bandab`: https://www.bandab.com.br/esporte/times/coritiba/josue-destaque-coritiba-melhores-garcons-brasileirao/amp/
- `viveros_renovacao`: https://www.itatiaia.com.br/esportes/futebol/futebol-nacional/futebol-do-sul/athletico-pr/odair-explica-situacao-de-viveros-no-athletico-pr-apos-impasse-na-renovacao/
- `opta_vasco`: https://www.flashscore.com.br/noticias/futebol-brasileirao-betano-vasco-e-maior-candidato-ao-rebaixamento-no-brasileirao-diz-simulacao-da-opta/bRff8iC5/
- `guia_90min`: https://www.90min.com/pt-BR/guia-brasileirao-2026-favoritos-titulo-candidatos-rebaixamento-jogos-1-rodada-mais
- `hulk_band`: https://www.band.com.br/esportes/hulk-e-atletico-mg-rescindem-contrato-jogador-tera-despedida-202605011739
- `neymar_folhape`: https://www.folhape.com.br/esportes/neymar-marca-dois-e-da-assistencia-no-triunfo-do-santos-sobre-o/526887/
- `inter_alan_patrick`: https://www.itatiaia.com.br/esportes/futebol/futebol-nacional/futebol-do-sul/internacional/veja-o-que-disse-alan-patrick-apos-o-inter-se-salvar-do-rebaixamento-no-brasileiro/

## Imagens (Wikimedia Commons, licenças livres)
Cada foto aparece com autor e licença na tela. Fotos antigas ou de outra fase da carreira têm o ano na tela (ex.: "foto de 2015").
Nenhuma foto é de transmissão esportiva, e nenhuma imagem foi gerada por inteligência artificial.

| Arquivo | Página no Commons | Autor | Licença | Capítulos |
|---|---|---|---|---|
| abel.jpg | [File:Audiência com Abel Ferreira, Técnico do Palmeiras (cropped).jpg](https://commons.wikimedia.org/wiki/File:Audi%C3%AAncia_com_Abel_Ferreira,_T%C3%A9cnico_do_Palmeiras_(cropped).jpg) | Governo do Estado de São Paulo | CC BY 2.0 | c20 |
| alan_patrick.png | [File:Alan Patrick at Internacional in 2023.png](https://commons.wikimedia.org/wiki/File:Alan_Patrick_at_Internacional_in_2023.png) | Lennon Haas | CC BY 3.0 | c04 |
| allianz.jpg | [File:Allianz Parque Copinha.jpg](https://commons.wikimedia.org/wiki/File:Allianz_Parque_Copinha.jpg) | Genaron | CC BY-SA 4.0 | c20 |
| allianz_noite.jpg | [File:Allianz Parque Inauguração.JPG](https://commons.wikimedia.org/wiki/File:Allianz_Parque_Inaugura%C3%A7%C3%A3o.JPG) | Leonef | CC BY-SA 4.0 | c00 |
| andreas.jpg | [File:Andreas-pereira-palmeiras-juventude-out2025.jpg](https://commons.wikimedia.org/wiki/File:Andreas-pereira-palmeiras-juventude-out2025.jpg) | NullReason | CC BY-SA 4.0 | c20 |
| arena_baixada.jpg | [File:Panoramica CAP x SEP.JPG](https://commons.wikimedia.org/wiki/File:Panoramica_CAP_x_SEP.JPG) | Gabriel Krassuski | CC0 | c16 |
| arena_gremio_2024.jpg | [File:Arena do Grêmio - 26out2024.jpg](https://commons.wikimedia.org/wiki/File:Arena_do_Gr%C3%AAmio_-_26out2024.jpg) | ElFerno | CC BY 4.0 | c06 |
| arena_mrv.jpg | [File:Atlético Mineiro v Bahia, Arena MRV, Belo Horizonte, 2024.jpg](https://commons.wikimedia.org/wiki/File:Atl%C3%A9tico_Mineiro_v_Bahia,_Arena_MRV,_Belo_Horizonte,_2024.jpg) | Felipebini | CC BY-SA 4.0 | c12 |
| artur_jorge_2023.png | [File:Artur jorge 06 2023.png](https://commons.wikimedia.org/wiki/File:Artur_jorge_06_2023.png) | Agencia LUSA | CC BY 3.0 | c19 |
| barradao.jpg | [File:Estádio Barradão - Esporte Clube Vitória 1.jpg](https://commons.wikimedia.org/wiki/File:Est%C3%A1dio_Barrad%C3%A3o_-_Esporte_Clube_Vit%C3%B3ria_1.jpg) | Jaorge | CC BY-SA 4.0 | c08 |
| barranquilla.jpg | [File:Estadio Metropolitano de Baranquilla 2011.jpg](https://commons.wikimedia.org/wiki/File:Estadio_Metropolitano_de_Baranquilla_2011.jpg) | Mkstillo | CC BY-SA 4.0 | c12 |
| beirario_2015.jpg | [File:Estádio Beira-Rio 4.JPG](https://commons.wikimedia.org/wiki/File:Est%C3%A1dio_Beira-Rio_4.JPG) | Eugenio Hansen, OFS | CC BY-SA 4.0 | c04 |
| bombonera.jpg | [File:La Bombonera 2.jpg](https://commons.wikimedia.org/wiki/File:La_Bombonera_2.jpg) | Matibro | CC BY-SA 4.0 | c13 |
| botafogo_nunez.jpg | [File:Torcedores do Botafogo no Monumental de Núñez.jpg](https://commons.wikimedia.org/wiki/File:Torcedores_do_Botafogo_no_Monumental_de_N%C3%BA%C3%B1ez.jpg) | Phill ad | CC BY-SA 4.0 | c05 |
| calleri.jpg | [File:Calleri (cropped).jpg](https://commons.wikimedia.org/wiki/File:Calleri_(cropped).jpg) | SOCCER DIGITAL | Public domain | c11 |
| carlos_miguel.jpg | [File:Carlos-Miguel-Palmeiras-Jacuipense-abr26.jpg](https://commons.wikimedia.org/wiki/File:Carlos-Miguel-Palmeiras-Jacuipense-abr26.jpg) | NullReason | CC BY-SA 4.0 | c20 |
| carlos_vinicius.jpg | [File:Carlos Vinícius 06042025 (1).jpg](https://commons.wikimedia.org/wiki/File:Carlos_Vin%C3%ADcius_06042025_(1).jpg) | Timmy96 | CC0 | c06 |
| ceni.jpg | [File:Rogerio-Ceni-Sao-Paulo-Juventude-jun-2022 (cropped).jpg](https://commons.wikimedia.org/wiki/File:Rogerio-Ceni-Sao-Paulo-Juventude-jun-2022_(cropped).jpg) | SOCCER DIGITAL | Public domain | c17 |
| centenario.jpg | [File:Estadio Centenario Montevideo Uruguay.jpg](https://commons.wikimedia.org/wiki/File:Estadio_Centenario_Montevideo_Uruguay.jpg) | TitiNicola | CC BY-SA 4.0 | c00, c20 |
| conda_tributo.jpg | [File:Arena Condá tem tributo pelas vítimas de voo da Chapecoense 01.jpg](https://commons.wikimedia.org/wiki/File:Arena_Cond%C3%A1_tem_tributo_pelas_v%C3%ADtimas_de_voo_da_Chapecoense_01.jpg) | Daniel Isaia/Agência Brasil | CC BY 3.0 br | c02 |
| couto_pereira.jpg | [File:Estádio Couto Pereira.jpg](https://commons.wikimedia.org/wiki/File:Est%C3%A1dio_Couto_Pereira.jpg) | Custodiotiago1986 | CC BY-SA 4.0 | c09 |
| cuca.jpg | [File:Cuca 2021.jpg](https://commons.wikimedia.org/wiki/File:Cuca_2021.jpg) | Show do Esporte | CC BY 3.0 | c15 |
| danilo_bot.jpg | [File:Danilo Santos Brazil V Morocco 13 June 2026-140 (cropped).jpg](https://commons.wikimedia.org/wiki/File:Danilo_Santos_Brazil_V_Morocco_13_June_2026-140_(cropped).jpg) | Bryan Berlin | CC BY-SA 4.0 | c05 |
| diniz.png | [File:Fernando Diniz 2026 (cropped).png](https://commons.wikimedia.org/wiki/File:Fernando_Diniz_2026_(cropped).png) | TV Central do Timão | CC BY 3.0 | c10, c13 |
| dominguez.jpg | [File:Eduardo Domínguez (84) (cropped).jpg](https://commons.wikimedia.org/wiki/File:Eduardo_Dom%C3%ADnguez_(84)_(cropped).jpg) | jmmuguerza | CC BY-SA 3.0 | c12 |
| dorival.jpg | [File:Dorival Junior com o Fluminense em 05 NOVEMBRO 2013 (cropped).jpg](https://commons.wikimedia.org/wiki/File:Dorival_Junior_com_o_Fluminense_em_05_NOVEMBRO_2013_(cropped).jpg) | Fotos Flu | CC BY 2.0 | c10, c11 |
| e_baptista.jpg | [File:Eduardo Baptista no Internacional.jpg](https://commons.wikimedia.org/wiki/File:Eduardo_Baptista_no_Internacional.jpg) | Sousa Colorado | CC0 | c04 |
| everton_ribeiro.jpg | [File:Everton Ribeiro em entrevista.jpg](https://commons.wikimedia.org/wiki/File:Everton_Ribeiro_em_entrevista.jpg) | Segue o baile | CC BY 3.0 | c17 |
| fabio.jpg | [File:Fábio Deivson Lopes Maciel of Cruzeiro EC (cropped).jpg](https://commons.wikimedia.org/wiki/File:F%C3%A1bio_Deivson_Lopes_Maciel_of_Cruzeiro_EC_(cropped).jpg) | Danielcuei. | Public domain | c18 |
| filipe_luis.jpg | [File:Filipe Luís.jpg](https://commons.wikimedia.org/wiki/File:Filipe_Lu%C3%ADs.jpg) | Biso | CC BY-SA 4.0 | c21 |
| fonte_nova.jpg | [File:Arena Fonte Nova - 1.jpg](https://commons.wikimedia.org/wiki/File:Arena_Fonte_Nova_-_1.jpg) | Ajmcbarreto | CC BY-SA 4.0 | c17 |
| gabigol.jpg | [File:Gabriel Barbosa 2022.jpg](https://commons.wikimedia.org/wiki/File:Gabriel_Barbosa_2022.jpg) | Arthur Miranda | CC0 | c15 |
| garro.jpg | [File:Rodrigo Garro 2025.jpg](https://commons.wikimedia.org/wiki/File:Rodrigo_Garro_2025.jpg) | TV Central do Timão | CC BY 4.0 | c10 |
| giovanni_augusto.png | [File:Giovanni Augusto 2019.png](https://commons.wikimedia.org/wiki/File:Giovanni_Augusto_2019.png) | Record TV Goiás | CC BY 3.0 | c02 |
| hugo_souza.jpg | [File:Hugo Souza 2025 (cropped).jpg](https://commons.wikimedia.org/wiki/File:Hugo_Souza_2025_(cropped).jpg) | TV Central do Timão | CC BY 4.0 | c10 |
| hulk.jpg | [File:Spar-Zen2015 (3).jpg](https://commons.wikimedia.org/wiki/File:Spar-Zen2015_(3).jpg) | Вячеслав Евдокимов | CC BY-SA 3.0 | c12 |
| jair_ventura.png | [File:Jair Ventura 2023.png](https://commons.wikimedia.org/wiki/File:Jair_Ventura_2023.png) | Record TV Goiás | CC BY 3.0 | c08 |
| jardim.jpg | [File:Leonardo Jardim sous les couleurs de l'AS Monaco en 2017.jpg](https://commons.wikimedia.org/wiki/File:Leonardo_Jardim_sous_les_couleurs_de_l%27AS_Monaco_en_2017.jpg) | Louis Dessvignesse | CC BY-SA 4.0 | c21 |
| kaio_cesar.png | [File:Kaio-cesar-press-conference-2026.png](https://commons.wikimedia.org/wiki/File:Kaio-cesar-press-conference-2026.png) | TV Central do Timão | CC BY 3.0 | c10 |
| kerwin.jpg | [File:Kerwin Vargas NYCFC v Charlotte 20 Sep 2025-055 (cropped).jpg](https://commons.wikimedia.org/wiki/File:Kerwin_Vargas_NYCFC_v_Charlotte_20_Sep_2025-055_(cropped).jpg) | Bryan Berlin | CC BY-SA 4.0 | c16 |
| luis_castro.jpg | [File:Luís Castro 2019.jpg](https://commons.wikimedia.org/wiki/File:Lu%C3%ADs_Castro_2019.jpg) | Olga Shcherbytska | CC BY-SA 4.0 | c06 |
| mancini.jpg | [File:Wagner Mancini.jpg](https://commons.wikimedia.org/wiki/File:Wagner_Mancini.jpg) | Show do Esporte | CC BY 3.0 | c14 |
| mane_garrincha.jpg | [File:Chegada dos torcedores ao Estádio Mané Garrincha (28482658780).jpg](https://commons.wikimedia.org/wiki/File:Chegada_dos_torcedores_ao_Est%C3%A1dio_Man%C3%A9_Garrincha_(28482658780).jpg) | Agência Brasília | CC BY 2.0 | c06, c20 |
| mangueirao.jpg | [File:Mangueirão cheio.jpg](https://commons.wikimedia.org/wiki/File:Mangueir%C3%A3o_cheio.jpg) | Jamesfrontier | CC BY-SA 4.0 | c00, c03 |
| maracana.jpg | [File:Estádio Maracanã by Diego Baravelli.jpg](https://commons.wikimedia.org/wiki/File:Est%C3%A1dio_Maracan%C3%A3_by_Diego_Baravelli.jpg) | Diego Baravelli | CC BY-SA 4.0 | c01, c21 |
| matheus_pereira.jpg | [File:Matheus Pereira, 6 February 2022 (cropped).jpg](https://commons.wikimedia.org/wiki/File:Matheus_Pereira,_6_February_2022_(cropped).jpg) | محمد أمين أنصاري | CC BY 4.0 | c19 |
| mineirao_noite.jpg | [File:Estádio Governador Magalhães Pinto à noite.jpg](https://commons.wikimedia.org/wiki/File:Est%C3%A1dio_Governador_Magalh%C3%A3es_Pinto_%C3%A0_noite.jpg) | Eduardo Gabão | CC BY-SA 4.0 | c19 |
| mirassol.jpg | [File:Torcida- Mirassol 1x0 Chapecoense 24-11-2024 Série B 2024.jpg](https://commons.wikimedia.org/wiki/File:Torcida-_Mirassol_1x0_Chapecoense_24-11-2024_S%C3%A9rie_B_2024.jpg) | Itinhosilva | CC BY-SA 4.0 | c07 |
| morumbi.jpg | [File:Estádio do Morumbi.jpg](https://commons.wikimedia.org/wiki/File:Est%C3%A1dio_do_Morumbi.jpg) | Arne Müseler | CC BY-SA 3.0 de | c11 |
| nabi_abi_chedid.png | [File:Estádio Nabi Abi Chedid.png](https://commons.wikimedia.org/wiki/File:Est%C3%A1dio_Nabi_Abi_Chedid.png) | Manto Juventino | CC BY 3.0 | c14 |
| neo_quimica.jpg | [File:Arena Corinthians Lighting.JPG](https://commons.wikimedia.org/wiki/File:Arena_Corinthians_Lighting.JPG) | Legionarius | CC BY-SA 3.0 | c10 |
| neymar.jpg | [File:Neymar Junior Brazil V Morocco 13 June 2026-40.jpg](https://commons.wikimedia.org/wiki/File:Neymar_Junior_Brazil_V_Morocco_13_June_2026-40.jpg) | Bryan Berlin | CC BY-SA 4.0 | c15 |
| nilton_santos.jpg | [File:Estádio Nilton Santos 2017.jpg](https://commons.wikimedia.org/wiki/File:Est%C3%A1dio_Nilton_Santos_2017.jpg) | Phill ad | CC BY-SA 4.0 | c00 |
| odair.png | [File:Odair Hellmann - 2020.png](https://commons.wikimedia.org/wiki/File:Odair_Hellmann_-_2020.png) | MENÚ DEPORTIVO | CC BY 3.0 | c16 |
| paqueta.jpg | [File:Lucas Paqueta Brazil V Morocco 13 June 2026-134 (cropped).jpg](https://commons.wikimedia.org/wiki/File:Lucas_Paqueta_Brazil_V_Morocco_13_June_2026-134_(cropped).jpg) | Bryan Berlin | CC BY-SA 4.0 | c21 |
| pedro.png | [File:Pedro in a match for Flamengo7658.png](https://commons.wikimedia.org/wiki/File:Pedro_in_a_match_for_Flamengo7658.png) | Jester77aa08 | CC BY-SA 4.0 | c21 |
| pedro_emanuel.jpg | [File:Pedro Emanuel 13981122001725637170554605776108.jpg](https://commons.wikimedia.org/wiki/File:Pedro_Emanuel_13981122001725637170554605776108.jpg) | Fars News Agency | CC BY 4.0 | c13 |
| pezzolano.jpg | [File:Paulo Pezzolano 12072025 (1) (portrait).jpg](https://commons.wikimedia.org/wiki/File:Paulo_Pezzolano_12072025_(1)_(portrait).jpg) | Timmy96 | CC0 | c04 |
| renato.png | [File:Renato Portaluppi - Grêmio.png](https://commons.wikimedia.org/wiki/File:Renato_Portaluppi_-_Gr%C3%AAmio.png) | TVE RS / TV Grenal | CC BY-SA 4.0 | c06, c13 |
| sampaoli.jpg | [File:Jorge Sampaoli 20180625.jpg](https://commons.wikimedia.org/wiki/File:Jorge_Sampaoli_20180625.jpg) | Кирилл Венедиктов | CC BY-SA 3.0 | c12 |
| samuel_lino.jpg | [File:Samuel Lino, FC Salzburg vs. Atletico Madrid (2025-01-29 UEFA Championsleague) 83 (cropped).jpg](https://commons.wikimedia.org/wiki/File:Samuel_Lino,_FC_Salzburg_vs._Atletico_Madrid_(2025-01-29_UEFA_Championsleague)_83_(cropped).jpg) | Werner100359 | CC BY-SA 4.0 | c21 |
| sao_januario.jpg | [File:São Januário 2020.jpg](https://commons.wikimedia.org/wiki/File:S%C3%A3o_Janu%C3%A1rio_2020.jpg) | Márcio Araujo | CC BY 3.0 | c13 |
| seedorf.jpg | [File:Clarence Seedorf Introductory Press Conferences, 2 June 2025 - 40 (cropped).jpg](https://commons.wikimedia.org/wiki/File:Clarence_Seedorf_Introductory_Press_Conferences,_2_June_2025_-_40_(cropped).jpg) | فاطمه عموزاد | CC BY 4.0 | c10 |
| textor.jpg | [File:John Textor (cropped).jpg](https://commons.wikimedia.org/wiki/File:John_Textor_(cropped).jpg) | Agência Senado | CC BY 2.0 | c05 |
| tite.jpg | [File:2018 Russia vs. Brazil - Adenor Leonardo Bacchi.jpg](https://commons.wikimedia.org/wiki/File:2018_Russia_vs._Brazil_-_Adenor_Leonardo_Bacchi.jpg) | Voltmetro | CC BY-SA 3.0 | c05, c19 |
| torcida_geral.jpg | [File:Estádio do Maracanã - panorama.jpg](https://commons.wikimedia.org/wiki/File:Est%C3%A1dio_do_Maracan%C3%A3_-_panorama.jpg) | Rodrigo Silveira Camargo (RodrigoCamargo on commons or RodrigoCamargo on en.wiki | Public domain | c00, c18, c23 |
| vila_belmiro.jpg | [File:Estádio Urbano Caldeira (Vila Belmiro) - vista interna.jpg](https://commons.wikimedia.org/wiki/File:Est%C3%A1dio_Urbano_Caldeira_%28Vila_Belmiro%29_-_vista_interna.jpg) | Nikolas Maciel Fabrício | Domínio público | c15 |
| viveros.jpg | [File:Kevinviveros.jpg](https://commons.wikimedia.org/wiki/File:Kevinviveros.jpg) | Ronald 2001 | CC BY-SA 4.0 | c16 |
| weverton.jpg | [File:Weverton Brazil V Morocco 13 June 2026-67 (cropped).jpg](https://commons.wikimedia.org/wiki/File:Weverton_Brazil_V_Morocco_13_June_2026-67_(cropped).jpg) | Bryan Berlin | CC BY-SA 4.0 | c06 |
| zubeldia.jpg | [File:Luis Zubeldia final primera etapa (cropped).jpg](https://commons.wikimedia.org/wiki/File:Luis_Zubeldia_final_primera_etapa_(cropped).jpg) | Xavoldu | CC BY-SA 4.0 | c18 |

**Fotos baixadas e depois recusadas na conferência de licença (não aparecem no vídeo nem na miniatura):**
- `kaio_jorge.jpg` ([File:IMG 5df5d644-bb82-4e53-ab9a-995ecb9f8b17.jpg](https://commons.wikimedia.org/wiki/File:IMG_5df5d644-bb82-4e53-ab9a-995ecb9f8b17.jpg)): Licença não verificável: a página do Commons dá como autor 'Cruzeiro football clube' e como fonte 'Site esportivo Tnt sports' (site de emissora). Quem enviou não aparenta ser o autor da foto, e não há revisão de licença. Pela regra do projeto (não presumir que uma foto pode ser reutilizada só porque está disponível), a foto não é usada: a cena do jogador mostra o escudo do clube no lugar.

## Escudos (banco `assets/escudos/`)
Desenhados sempre na proporção original, sem recolorir nem deformar. Clubes estrangeiros aparecem só com o nome (não inventamos escudos).

| Clube | Arquivo | Licença no Commons | Observação |
|---|---|---|---|
| Athletico Paranaense | [File:Athletico Paranaense (Logo 2019).svg](https://commons.wikimedia.org/wiki/File:Athletico_Paranaense_(Logo_2019).svg) | Public domain | logotipo simples (domínio público no Commons); marca registrada do clube |
| Bahia | [File:Esporte Clube Bahia logo.svg](https://commons.wikimedia.org/wiki/File:Esporte_Clube_Bahia_logo.svg) | Public domain | logotipo simples (domínio público no Commons); marca registrada do clube |
| Botafogo | [File:Botafogo de Futebol e Regatas logo.svg](https://commons.wikimedia.org/wiki/File:Botafogo_de_Futebol_e_Regatas_logo.svg) | Public domain | logotipo simples (domínio público no Commons); marca registrada do clube |
| Atlético Mineiro | [File:Clube Atlético Mineiro logo.svg](https://commons.wikimedia.org/wiki/File:Clube_Atl%C3%A9tico_Mineiro_logo.svg) | Public domain | logotipo simples (domínio público no Commons); marca registrada do clube |
| Chapecoense | [File:Logo Associação Chapecoense de Futebol.svg](https://commons.wikimedia.org/wiki/File:Logo_Associa%C3%A7%C3%A3o_Chapecoense_de_Futebol.svg) | Public domain | logotipo simples (domínio público no Commons); marca registrada do clube |
| Corinthians | [Ficheiro:Corinthians simbolo.png](https://pt.wikipedia.org/wiki/Ficheiro:Corinthians_simbolo.png) | Conteúdo restrito | não livre: marca registrada, uso editorial sem alteração |
| Cruzeiro | [File:Cruzeiro Esporte Clube (logo).svg](https://commons.wikimedia.org/wiki/File:Cruzeiro_Esporte_Clube_(logo).svg) | Public domain | logotipo simples (domínio público no Commons); marca registrada do clube |
| Coritiba | [File:Coritiba Foot Ball Club logo.svg](https://commons.wikimedia.org/wiki/File:Coritiba_Foot_Ball_Club_logo.svg) | Public domain | logotipo simples (domínio público no Commons); marca registrada do clube |
| Flamengo | [File:Clube de Regatas do Flamengo logo.svg](https://commons.wikimedia.org/wiki/File:Clube_de_Regatas_do_Flamengo_logo.svg) | Public domain | logotipo simples (domínio público no Commons); marca registrada do clube |
| Fluminense | [File:Fluminense Football Club.svg](https://commons.wikimedia.org/wiki/File:Fluminense_Football_Club.svg) | Public domain | logotipo simples (domínio público no Commons); marca registrada do clube |
| Grêmio | [File:Gremio logo.svg](https://commons.wikimedia.org/wiki/File:Gremio_logo.svg) | Public domain | logotipo simples (domínio público no Commons); marca registrada do clube |
| Internacional | [File:Sport Club Internacional logo.svg](https://commons.wikimedia.org/wiki/File:Sport_Club_Internacional_logo.svg) | Public domain | logotipo simples (domínio público no Commons); marca registrada do clube |
| Mirassol | [File:Mirassol Futebol Clube logo.svg](https://commons.wikimedia.org/wiki/File:Mirassol_Futebol_Clube_logo.svg) | Public domain | logotipo simples (domínio público no Commons); marca registrada do clube |
| Palmeiras | [File:Palmeiras logo.svg](https://commons.wikimedia.org/wiki/File:Palmeiras_logo.svg) | Public domain | logotipo simples (domínio público no Commons); marca registrada do clube |
| Red Bull Bragantino | [Ficheiro:RedBullBragantino.png](https://pt.wikipedia.org/wiki/Ficheiro:RedBullBragantino.png) | Conteúdo restrito | não livre: marca registrada, uso editorial sem alteração |
| Remo | [File:Clube do Remo.svg](https://commons.wikimedia.org/wiki/File:Clube_do_Remo.svg) | Public domain | logotipo simples (domínio público no Commons); marca registrada do clube |
| Santos | [File:Santos Futebol Clube logo (with two stars and a golden crown).svg](https://commons.wikimedia.org/wiki/File:Santos_Futebol_Clube_logo_(with_two_stars_and_a_golden_crown).svg) | Public domain | logotipo simples (domínio público no Commons); marca registrada do clube |
| São Paulo | [File:São Paulo Futebol Clube logo (2022).svg](https://commons.wikimedia.org/wiki/File:S%C3%A3o_Paulo_Futebol_Clube_logo_(2022).svg) | Public domain | logotipo simples (domínio público no Commons); marca registrada do clube |
| Vasco da Gama | [Ficheiro:EscudoDoVascoDaGama.svg](https://pt.wikipedia.org/wiki/Ficheiro:EscudoDoVascoDaGama.svg) | Conteúdo restrito | não livre: marca registrada, uso editorial sem alteração |
| Vitória | [File:Esporte Clube Vitória (2024).svg](https://commons.wikimedia.org/wiki/File:Esporte_Clube_Vit%C3%B3ria_(2024).svg) | Public domain | logotipo simples (domínio público no Commons); marca registrada do clube |

## Narração
Voz neural `en-US-BrianMultilingualNeural` (Microsoft Edge, via edge-tts), velocidade +5%, a mesma do documentário do Cruzeiro. Sem ElevenLabs e sem serviço pago.

## Trilha e efeitos
Compostos para este vídeo por síntese (`tools/sintese.py`, `tools/mixar.py`): nenhuma música ou efeito de terceiros. Mix a -14 LUFS.

## Mapa e tipografia
- Contorno do Brasil: Natural Earth (domínio público).
- Fontes: Barlow Condensed e Inter (SIL Open Font License), em `assets/fonts/`.
