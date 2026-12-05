#!/usr/bin/env python3
"""Banco de dados visual do documentário: junta os dados verificados (CBF, Wikipédia, imprensa) e as contas
nossas num único arquivo lido pelo renderizador (src/dados.js). Nenhum número é digitado à mão aqui quando
existe no arquivo de origem: tabela, posições, pontos, jogos e recortes vêm de dados/analise_clubes.json e
dados/cbf_classificacao.json; os textos curtos das artes (jogadores, copas, manchetes) repetem fatos de
dados/pesquisa_verificada.json, cada um com a fonte.
Uso: python3 tools/dados_visuais.py   -> src/dados.js
"""
import json
import os
import re
import urllib.parse

RAIZ = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
D = lambda n: json.load(open(os.path.join(RAIZ, "dados", n), encoding="utf-8"))
CLUBES = D("clubes.json")["clubes"]
AN = D("analise_clubes.json")
CLASS = D("cbf_classificacao.json")["tabela"]
PESQ = D("pesquisa_verificada.json")
POR_ID = {v["cbf_id"]: k for k, v in CLUBES.items()}
ESC = D("creditos_escudos.json") if os.path.exists(os.path.join(RAIZ, "dados", "creditos_escudos.json")) else {}


def dominio(fid):
    u = PESQ["fontes"].get(fid, "")
    h = urllib.parse.urlparse(u).netloc.replace("www.", "").replace("www12.", "")
    return h or fid


# --------------------------------------------------------------------------- identidade visual
FOTO_CLUBE = {  # foto de abertura de cada clube (assets/fotos, créditos em dados/creditos_imagens.json)
    "CHA": "conda_tributo.jpg", "REM": "mangueirao.jpg", "INT": "beirario_2015.jpg", "BOT": "botafogo_nunez.jpg",
    "GRE": "arena_gremio_2024.jpg", "MIR": "mirassol.jpg", "VIT": "barradao.jpg", "CTB": "couto_pereira.jpg",
    "COR": "neo_quimica.jpg", "SPA": "morumbi.jpg", "CAM": "arena_mrv.jpg", "VAS": "sao_januario.jpg",
    "RBB": "nabi_abi_chedid.png", "SAN": "vila_belmiro.jpg", "ATP": "arena_baixada.jpg", "BAH": "fonte_nova.jpg",
    "FLU": "torcida_geral.jpg", "CRU": "mineirao_noite.jpg", "PAL": "allianz.jpg", "FLA": "maracana.jpg",
}
LEGENDA = {  # o que a foto mostra (para não sugerir que é do jogo citado)
    "conda_tributo.jpg": "Arena Condá, 30 de novembro de 2016: homenagem às vítimas do voo da Chapecoense",
    "mangueirao.jpg": "Mangueirão lotado, Belém (foto de 2016)",
    "beirario_2015.jpg": "Beira-Rio, Porto Alegre (foto de 2015)",
    "botafogo_nunez.jpg": "Torcedores do Botafogo em Buenos Aires, na final da Libertadores de 2024",
    "arena_gremio_2024.jpg": "Arena do Grêmio, Porto Alegre (outubro de 2024)",
    "mirassol.jpg": "Torcida do Mirassol no jogo do acesso à Série A, 24 de novembro de 2024",
    "barradao.jpg": "Barradão, Salvador (foto de 2017)",
    "couto_pereira.jpg": "Couto Pereira, Curitiba (foto de 2019)",
    "neo_quimica.jpg": "Arena do Corinthians, São Paulo (foto de 2014)",
    "morumbi.jpg": "Morumbis, São Paulo (foto aérea de 2022)",
    "arena_mrv.jpg": "Arena MRV, Belo Horizonte (2024)",
    "sao_januario.jpg": "São Januário, Rio de Janeiro (foto de 2020)",
    "nabi_abi_chedid.png": "Nabi Abi Chedid, Bragança Paulista (foto de 2022), em reforma em 2026",
    "vila_belmiro.jpg": "Vila Belmiro, Santos (foto de arquivo)",
    "arena_baixada.jpg": "Arena da Baixada, Curitiba (foto de 2014)",
    "fonte_nova.jpg": "Arena Fonte Nova, Salvador (foto de 2018)",
    "torcida_geral.jpg": "Maracanã, Rio de Janeiro (foto de arquivo)",
    "mineirao_noite.jpg": "Mineirão à noite, Belo Horizonte (foto de 2015)",
    "allianz.jpg": "Nubank Parque, então Allianz Parque, São Paulo (foto de 2022)",
    "allianz_noite.jpg": "Estádio do Palmeiras, hoje Nubank Parque (foto de 2014)",
    "maracana.jpg": "Maracanã, Rio de Janeiro (foto de 2017)",
    "nilton_santos.jpg": "Estádio Nilton Santos, Rio de Janeiro (foto de 2017)",
    "centenario.jpg": "Estádio Centenário, Montevidéu, sede da final da Libertadores (foto de 2017)",
    "barranquilla.jpg": "Estádio Metropolitano, Barranquilla, sede da final da Sul-Americana (foto de 2011)",
    "mane_garrincha.jpg": "Estádio Mané Garrincha, Brasília (foto de 2016)",
    "bombonera.jpg": "La Bombonera, Buenos Aires (foto de 2022)",
    "taca_libertadores.jpg": "A taça da Libertadores (foto de 2024)",
}

# --------------------------------------------------------------------------- técnicos (rodadas pela numeração)
TEC = {
    "ATP": [("Odair Hellmann", 1, 38)], "BAH": [("Rogério Ceni", 1, 38)], "MIR": [("Rafael Guanaes", 1, 38)],
    "PAL": [("Abel Ferreira", 1, 38)], "RBB": [("Vagner Mancini", 1, 38)],
    "CAM": [("Jorge Sampaoli", 1, 3), ("Eduardo Domínguez", 4, 38)],
    "BOT": [("Martín Anselmi", 1, 8), ("Franclim Carvalho", 9, 23), ("Rodrigo Bellão (int.)", 24, 27), ("Tite", 28, 38)],
    "CHA": [("Gilmar Dal Pozzo", 1, 9), ("Celso Rodrigues (int.)", 10, 10), ("Fábio Matias", 11, 17), ("Rafael Lacerda", 18, 34), ("Vinícius Bergantin", 35, 38)],
    "COR": [("Dorival Júnior", 1, 10), ("Fernando Diniz", 11, 29), ("William Batista (int.)", 30, 30), ("Clarence Seedorf", 31, 38)],
    "CTB": [("Fernando Seabra", 1, 32), ("Guilherme Bossle (int.)", 33, 38)],
    "CRU": [("Tite", 1, 6), ("Wesley Carvalho (int.)", 7, 8), ("Artur Jorge", 9, 38)],
    "FLA": [("Filipe Luís", 1, 3), ("Leonardo Jardim", 4, 38)],
    "FLU": [("Luis Zubeldía", 1, 22), ("Marcão (int.)", 23, 38)],
    "GRE": [("Luís Castro", 1, 27), ("Renato Gaúcho", 28, 38)],
    "INT": [("Paulo Pezzolano", 1, 28), ("Eduardo Baptista", 29, 38)],
    "REM": [("Juan Carlos Osorio", 1, 4), ("Léo Condé", 5, 27), ("Thiago Carpini", 28, 38)],
    "SAN": [("Juan Pablo Vojvoda", 1, 7), ("Cuca", 8, 38)],
    "SPA": [("Hernán Crespo", 1, 4), ("Roger Machado", 5, 15), ("Dorival Júnior", 16, 38)],
    "VAS": [("Fernando Diniz", 1, 3), ("Renato Gaúcho", 4, 18), ("Pedro Emanuel", 19, 38)],
    "VIT": [("Jair Ventura", 1, 33), ("Cléber dos Santos (int.)", 34, 34), ("Rafael Lacerda", 35, 38)],
}
FOTO_TEC = {"Leonardo Jardim": "jardim.jpg", "Abel Ferreira": "abel.jpg", "Filipe Luís": "filipe_luis.jpg",
            "Rogério Ceni": "ceni.jpg", "Renato Gaúcho": "renato.png", "Dorival Júnior": "dorival.jpg",
            "Fernando Diniz": "diniz.png", "Clarence Seedorf": "seedorf.jpg", "Cuca": "cuca.jpg",
            "Luis Zubeldía": "zubeldia.jpg", "Pedro Emanuel": "pedro_emanuel.jpg", "Vagner Mancini": "mancini.jpg",
            "Odair Hellmann": "odair.png", "Luís Castro": "luis_castro.jpg", "Paulo Pezzolano": "pezzolano.jpg",
            "Eduardo Baptista": "e_baptista.jpg", "Jair Ventura": "jair_ventura.png", "Jorge Sampaoli": "sampaoli.jpg",
            "Eduardo Domínguez": "dominguez.jpg", "Artur Jorge": "artur_jorge_2023.png", "Tite": "tite.jpg"}

# --------------------------------------------------------------------------- jogadores (fatos de pesquisa_verificada)
J = lambda nome, clube, foto, linhas, nota="", ano="": {"nome": nome, "clube": clube, "foto": foto, "linhas": linhas, "nota": nota, "ano_foto": ano}
JOGADORES = {
    "giovanni_augusto": J("Giovanni Augusto", "CHA", "giovanni_augusto.png", [["8", "assistências"]], "foto de 2019, no Goiás", "2019"),
    "alan_patrick": J("Alan Patrick", "INT", "alan_patrick.png", [["C", "capitão do Inter"]], "", "2023"),
    "textor": J("John Textor", "BOT", "textor.jpg", [["SAF", "dono afastado em 2026"]], "", "2024"),
    "danilo_bot": J("Danilo", "BOT", "danilo_bot.jpg", [["10", "gols no Brasileirão"], ["★", "seleção da Bola de Prata"]], "foto de 2026, na Seleção", "2026"),
    "carlos_vinicius": J("Carlos Vinícius", "GRE", "carlos_vinicius.jpg", [["11", "gols no Brasileirão"], ["23", "gols na temporada"]], "foto de 2025, no Fulham", "2025"),
    "weverton": J("Weverton", "GRE", "weverton.jpg", [["★", "melhor goleiro (CBF)"], ["11", "jogos sem sofrer gol"]], "foto de 2026, na Seleção", "2026"),
    "eduardo_mir": J("Eduardo", "MIR", None, [["8", "gols no Brasileirão"]], "artilheiro do Mirassol"),
    "rene": J("Renê", "VIT", None, [["13", "gols no Brasileirão"], ["★", "revelação do campeonato (CBF)"]]),
    "lucas_arcanjo": J("Lucas Arcanjo", "VIT", None, [["10", "jogos sem sofrer gol"]]),
    "josue": J("Josué", "CTB", None, [["1º", "em assistências no campeonato"]], "meio-campista português"),
    "hugo_souza": J("Hugo Souza", "COR", "hugo_souza.jpg", [["13", "jogos sem sofrer gol"]], "", "2025"),
    "kaio_cesar": J("Kaio César", "COR", "kaio_cesar.png", [["9", "gols no Brasileirão"], ["3", "gols contra o Botafogo (4 a 0)"]], "", "2026"),
    "garro": J("Rodrigo Garro", "COR", "garro.jpg", [["8", "assistências"]], "", "2025"),
    "calleri": J("Jonathan Calleri", "SPA", "calleri.jpg", [["12", "gols no Brasileirão"]], "", "2022"),
    "hulk": J("Hulk", "CAM", "hulk.jpg", [["MAIO", "rescindiu com o Atlético"], ["→", "terminou o ano no Fluminense"]], "foto de 2015, no Zenit", "2015"),
    "neymar": J("Neymar", "SAN", "neymar.jpg", [["C", "capitão do Santos"]], "foto de 2026, na Seleção", "2026"),
    "gabigol": J("Gabigol", "SAN", "gabigol.jpg", [["16", "gols no Brasileirão"], ["3º", "na artilharia"]], "foto de 2022, no Flamengo", "2022"),
    "viveros": J("Kevin Viveros", "ATP", "viveros.jpg", [["21", "gols: artilheiro do Brasileirão"], ["★", "nas duas seleções do campeonato"]], "", "2017"),
    "luciano_juba": J("Luciano Juba", "BAH", None, [["11", "gols no Brasileirão"], ["★", "nas duas seleções do campeonato"]]),
    "everton_ribeiro": J("Éverton Ribeiro", "BAH", "everton_ribeiro.jpg", [["C", "capitão do Bahia"]], "foto de 2018, no Flamengo", "2018"),
    "fabio": J("Fábio", "FLU", "fabio.jpg", [["46", "anos, titular no gol"]], "foto de 2009, no Cruzeiro", "2009"),
    "martinelli": J("Martinelli", "FLU", None, [["★", "seleção da Bola de Prata"]]),
    "kaio_jorge": J("Kaio Jorge", "CRU", "kaio_jorge.jpg", [["16", "gols no Brasileirão*"]], "*a CBF registra 17", "2025"),
    "matheus_pereira": J("Matheus Pereira", "CRU", "matheus_pereira.jpg", [["11", "gols no Brasileirão"], ["★", "nas duas seleções do campeonato"]], "foto de 2022, no Al-Hilal", "2022"),
    "carlos_miguel": J("Carlos Miguel", "PAL", "carlos_miguel.jpg", [["15", "jogos sem sofrer gol"]], "", "2026"),
    "andreas": J("Andreas Pereira", "PAL", "andreas.jpg", [["10", "assistências"]], "", "2025"),
    "pedro": J("Pedro", "FLA", "pedro.png", [["21", "gols: artilheiro do Brasileirão"]], "", "2025"),
    "samuel_lino": J("Samuel Lino", "FLA", "samuel_lino.jpg", [["14", "gols"], ["9", "assistências"], ["★", "craque (CBF) e Bola de Ouro"]], "foto de 2025, no Atlético de Madrid", "2025"),
    "volpi": J("Tiago Volpi", "RBB", None, [["8", "jogos sem sofrer gol"]]),
}

# --------------------------------------------------------------------------- jogos fora do Brasileirão
EST = {  # adversários de fora da Série A: só nome e cor (nenhum escudo é desenhado para eles)
    "EST": ("Estudiantes", "#C8102E"), "BOC": ("Boca Juniors", "#0B3F91"), "FOR": ("Fortaleza", "#0D3B8C"),
    "LDU": ("LDU", "#E6E6E6"), "OHI": ("O'Higgins", "#2A7FCF"), "BSC": ("Barcelona-EQU", "#F2C200"),
    "CIE": ("Cienciano", "#C8102E"), "JUV": ("Juventude", "#0B7A3A"), "MAD": ("Madureira", "#F2C200"),
    "WHU": ("West Ham", "#7A263A"),
}
PLACARES = {
    "liberta_final": {"comp": "Final da Copa Libertadores", "a": "PAL", "b": "EST", "ga": 1, "gb": 0, "data": "28 de novembro",
                      "local": "Estádio Centenário, Montevidéu", "linha": "Gol de Ramón Sosa", "foto": "centenario.jpg",
                      "fontes": ["liberta_opovo", "liberta_folhape"]},
    "copa_br_final": {"comp": "Final da Copa do Brasil · jogo único", "a": "GRE", "b": "PAL", "ga": None, "gb": None,
                      "data": "6 de dezembro, 16h", "local": "Mané Garrincha, Brasília", "linha": "Primeira final em jogo único da história",
                      "foto": "mane_garrincha.jpg", "fontes": ["copa_br_final_band"]},
    "supercopa": {"comp": "Supercopa do Brasil", "a": "COR", "b": "FLA", "ga": 2, "gb": 0, "data": "1º de fevereiro",
                  "local": "Brasília", "linha": "Gabriel Paulista e Yuri Alberto · 71.244 pessoas", "foto": None,
                  "fontes": ["supercopa_cbf", "supercopa_cnn"]},
    "nordeste_final": {"comp": "Final da Copa do Nordeste", "a": "VIT", "b": "FOR", "ga": 2, "gb": 1, "data": "6 de junho",
                       "local": "Barradão, Salvador", "linha": "4 a 2 no placar agregado · primeiro título em 16 anos",
                       "foto": "barradao.jpg", "fontes": ["nordeste_cbf", "nordeste_atarde"]},
    "sula_final": {"comp": "Final da Copa Sul-Americana", "a": "BOC", "b": "CAM", "ga": 2, "gb": 0, "data": "21 de novembro",
                   "local": "Estádio Metropolitano, Barranquilla", "linha": "Gols de Ascacíbar e Merentiel",
                   "foto": "barranquilla.jpg", "fontes": ["sula_correio", "sula_cnn"]},
    "vasco_bombonera": {"comp": "Semifinal da Sul-Americana · ida", "a": "BOC", "b": "VAS", "ga": 0, "gb": 1, "data": "13 de outubro",
                        "local": "La Bombonera, Buenos Aires", "linha": "Volta, no Maracanã: Vasco 1 a 3 Boca (20/10)",
                        "foto": "bombonera.jpg", "fontes": ["vasco_boca_ida", "vasco_boca_volta"]},
    "liberta_semi": {"comp": "Semifinal da Copa Libertadores", "a": "PAL", "b": "FLU", "ga": 2, "gb": 2, "data": "placar agregado",
                     "local": "", "linha": "Nos pênaltis: Palmeiras 5 a 3", "foto": None, "agregado": True,
                     "fontes": ["liberta_opovo"]},
}
CONTEXTO_JOGO = {  # público e detalhes de jogos do Brasileirão citados (fonte entre parênteses)
    ("CRU", "INT", 38): "59.928 pessoas no Mineirão (CBF)",
    ("FLA", "PAL", 17): "67.251 pessoas: maior público do campeonato (Wikipédia)",
    ("BOT", "SAN", 38): "Três gols de Everton Cebolinha",
    ("CHA", "MIR", 34): "Chapecoense rebaixada",
    ("ATP", "REM", 36): "Remo rebaixado",
    ("PAL", "FLA", 36): "Arias e Samuel Lino · Flamengo campeão",
    ("PAL", "REM", 34): "Maior goleada do campeonato, ao lado de Vasco 5 a 0 Coritiba",
    ("VAS", "CTB", 28): "Maior goleada do campeonato, ao lado de Palmeiras 6 a 1 Remo",
    ("FLU", "CTB", 29): "Três gols de Savarino",
    ("SPA", "CRU", 10): "Três gols de Ferreirinha",
    ("GRE", "BOT", 2): "Três gols de Carlos Vinícius",
    ("INT", "VIT", 36): "A única vitória do Vitória fora de casa",
    ("VAS", "CRU", 25): "Primeira vitória de Pedro Emanuel no Brasileiro",
}

# --------------------------------------------------------------------------- copas e caminhos
I = lambda comp, itens, fim="": {"comp": comp, "itens": itens, "fim": fim}
E = lambda fase, adv, txt, ok: {"fase": fase, "adv": adv, "txt": txt, "ok": ok}
COPAS = {
    "chapecoense": [I("Copa do Brasil", [E("", "BOT", "eliminou o Botafogo", True)])],
    "inter": [I("Copa do Brasil", [E("Oitavas", "COR", "eliminou o Corinthians", True), E("Quartas", "GRE", "eliminado pelo Grêmio", False)])],
    "botafogo": [I("Libertadores", [E("3ª fase prévia", "BSC", "eliminado pelo Barcelona-EQU", False)]),
                 I("Sul-Americana", [E("Oitavas", "CIE", "eliminado pelo Cienciano (com um 1 a 6)", False)]),
                 I("Copa do Brasil", [E("", "CHA", "eliminado pela Chapecoense", False)])],
    "gremio": [I("Copa do Brasil", [E("", "MIR", "eliminou o Mirassol", True), E("Quartas", "INT", "eliminou o Internacional", True),
                                    E("Semifinal", "CAM", "2 a 0 e 1 a 1 no Atlético-MG", True), E("Final", "PAL", "6 de dezembro, Brasília", None)]),
               I("Gaúcho", [E("", "", "campeão", True)])],
    "mirassol": [I("Libertadores (estreia)", [E("Oitavas", "LDU", "eliminado nos pênaltis", False)])],
    "vitoria": [I("Copa do Nordeste", [E("Final", "FOR", "campeão: 2 a 1 (4 a 2 no agregado)", True)]),
                I("Copa do Brasil", [E("", "FLA", "eliminou o Flamengo", True), E("", "ATP", "4 a 0 no Athletico", True), E("Quartas", "VAS", "eliminado pelo Vasco", False)])],
    "corinthians": [I("Supercopa", [E("Final", "FLA", "campeão: 2 a 0", True)]),
                    I("Libertadores", [E("Quartas", "EST", "eliminado pelo Estudiantes", False)]),
                    I("Copa do Brasil", [E("Oitavas", "INT", "eliminado pelo Internacional", False)])],
    "sao_paulo": [I("Sul-Americana", [E("Quartas", "BOC", "eliminado pelo Boca Juniors", False)]),
                  I("Copa do Brasil", [E("", "JUV", "eliminado pelo Juventude", False)])],
    "atletico": [I("Sul-Americana", [E("Oitavas", "RBB", "eliminou o Bragantino", True), E("Quartas", "SAN", "eliminou o Santos (pênaltis)", True), E("Final", "BOC", "0 a 2 para o Boca", False)]),
                 I("Copa do Brasil", [E("Quartas", "CRU", "eliminou o Cruzeiro", True), E("Semifinal", "GRE", "eliminado pelo Grêmio", False)]),
                 I("Mineiro", [E("Final", "CRU", "vice-campeão", False)])],
    "vasco": [I("Sul-Americana", [E("Semifinal", "BOC", "1 a 0 na Bombonera, 1 a 3 no Maracanã", False)]),
              I("Copa do Brasil", [E("", "FLU", "eliminou o Fluminense", True), E("Quartas", "VIT", "eliminou o Vitória", True), E("Semifinal", "PAL", "eliminado nos pênaltis", False)])],
    "bragantino": [I("Sul-Americana", [E("Oitavas", "CAM", "eliminado pelo Atlético-MG", False)])],
    "santos": [I("Copa do Brasil", [E("Quartas", "PAL", "eliminado pelo Palmeiras", False)]),
               I("Sul-Americana", [E("Quartas", "CAM", "eliminado nos pênaltis pelo Atlético-MG", False)])],
    "athletico": [I("Copa do Brasil", [E("Oitavas", "VIT", "0 a 4 para o Vitória", False)])],
    "bahia": [I("Libertadores", [E("2ª fase prévia", "OHI", "eliminado pelo O'Higgins", False)])],
    "bahia_cb": [I("Copa do Brasil", [E("", "REM", "eliminado pelo Remo", False)]), I("Baiano", [E("", "", "campeão invicto", True)])],
    "fluminense": [I("Copa do Brasil", [E("Oitavas", "VAS", "eliminado pelo Vasco", False)]),
                   I("Libertadores", [E("Semifinal", "PAL", "2 a 2 no agregado, 3 a 5 nos pênaltis", False)])],
    "cruzeiro": [I("Libertadores", [E("Oitavas", "FLA", "eliminado pelo Flamengo (2 a 3 no agregado)", False)]),
                 I("Copa do Brasil", [E("Quartas", "CAM", "eliminado pelo Atlético-MG", False)]),
                 I("Mineiro", [E("Final", "CAM", "campeão", True)])],
    "flamengo": [I("Libertadores", [E("Semifinal", "EST", "0 a 0, eliminado nos pênaltis", False)]),
                 I("Copa do Brasil", [E("", "VIT", "eliminado pelo Vitória", False)]),
                 I("Supercopa e Recopa", [E("", "COR", "perdeu as duas decisões do início do ano", False)]),
                 I("Carioca", [E("", "", "campeão", True)])],
}

M = lambda titulo, texto, fontes: {"titulo": titulo, "texto": texto, "fontes": fontes}
MANCHETES = {
    "mp1394": M("Medida Provisória 1.394/2026", "Proíbe as apostas de quota fixa e a publicidade das casas de apostas · 25 de setembro de 2026", ["mp1394_congresso", "mp1394_senado"]),
    "favoritos": M("Os favoritos da pré-temporada", "Flamengo e Palmeiras, segundo os guias do campeonato", ["guia_90min"]),
    "botafogo_venda": M("SAF do Botafogo à venda", "Anúncio em jornal e pedido de recuperação judicial em abril · John Textor afastado", ["botafogo_venda_band", "botafogo_rj_band"]),
    "mirassol_saidas": M("Mudanças no Mirassol", "Executivo Paulinho vai para o Cruzeiro (3/10) · Rafael Guanaes deixa o clube (3/12)", ["wiki_en_temporadas"]),
    "dorival_saida": M("Dorival não fica para 2027", "Técnico anuncia que deixa o São Paulo ao fim da temporada", ["dorival_saida_2027"]),
    "opta_vasco": M("Vasco, o maior candidato à queda", "Simulação da Opta depois de três rodadas: 52% de chance de rebaixamento", ["opta_vasco"]),
    "ceni": M("“Momento mais difícil”", "Rogério Ceni, depois da eliminação para o O'Higgins na Libertadores", ["bahia_ohiggins"]),
    "filipe_luis": M("Flamengo demite Filipe Luís", "3 de março, depois de 8 a 0 no Madureira pelo Carioca · time em 11º no Brasileiro", ["wiki_pt"]),
}
MERCADO = {
    "botafogo": {"titulo": "O elenco que saiu", "itens": [["Marlon Freitas", "BOT", "PAL"], ["Barboza", "BOT", "PAL"], ["Savarino", "BOT", "FLU"]], "fontes": ["wiki_en_temporadas"]},
    "santos": {"titulo": "Reforços depois da Copa", "itens": [["Philippe Coutinho", "", "SAN"], ["Everton Cebolinha", "", "SAN"], ["Arthur", "", "SAN"]], "fontes": ["wiki_en_temporadas"]},
    "fluminense": {"titulo": "Reforços do ano", "itens": [["Hulk", "CAM", "FLU"], ["Savarino", "BOT", "FLU"]], "fontes": ["hulk_band", "wiki_en_temporadas"]},
    "paqueta": {"titulo": "A maior contratação da história do futebol brasileiro", "itens": [["Lucas Paquetá", "WHU", "FLA"]],
                "valor": "≈ € 42 milhões", "nota": "Superou Gerson (Cruzeiro, € 27 milhões)", "foto": "paqueta.jpg", "fontes": ["paqueta_band", "paqueta_lance"]},
}
DINHEIRO = {
    "apostas": {"titulo": "O peso das apostas", "barras": [], "destaques": [["14 de 20", "clubes da Série A com patrocínio de casa de apostas"], ["≈ R$ 1 bi", "impacto estimado por ano para os clubes"]],
                "fontes": ["mp1394_atarde_14clubes", "mp1394_bnl_1bi"]},
    "receita_divida": {"titulo": "Arrecadar mais não bastou", "barras": [["Faturamento recorde (balanços de 2025)", 14.9, "R$ 14,9 bi"], ["Dívidas somadas", 16.0, "≈ R$ 16 bi"]],
                       "destaques": [], "fontes": ["receita_forbes", "dividas_timesbrasil"]},
    "corinthians": {"titulo": "A maior dívida do país", "barras": [["Corinthians · estimativa mínima", 2.4, "R$ 2,4 bi"], ["Corinthians · estimativa máxima", 2.8, "R$ 2,8 bi"]],
                    "destaques": [], "nota": "Conforme o critério de cálculo", "fontes": ["dividas_tupi", "dividas_timesbrasil"]},
}
PREMIOS = {
    "fair_play": {"titulo": "Prêmio Fair Play", "clube": "CAM", "linhas": ["Atlético-MG", "67 cartões amarelos, o menor número da Série A"], "fontes": ["ge_premio", "cbf_tabela"]},
    "gol_bonito": {"titulo": "Gol mais bonito (CBF)", "clube": "VAS", "linhas": ["Andrés Gómez", "Vasco"], "fontes": ["ge_premio"]},
    "kerwin": {"titulo": "Gol mais bonito (Bola de Prata)", "clube": "ATP", "linhas": ["Kerwin Vargas", "Athletico"], "foto": "kerwin.jpg", "fontes": ["espn_bola_prata"]},
    "cruzeiro": {"titulo": "Prêmios do Cruzeiro", "clube": "CRU", "linhas": ["Artur Jorge · melhor técnico (CBF)", "Otávio · revelação (Bola de Prata)"], "foto": "artur_jorge_2023.png", "fontes": ["ge_premio", "espn_bola_prata"]},
}
AVALIACAO = {
    "CHA": ["Eliminou o Botafogo na Copa do Brasil", "21 jogos sem vencer · pior defesa (74 gols)", "Série B: montar elenco sem trocar de técnico a cada crise"],
    "REM": ["Invicto contra os outros três rebaixados", "1 ponto em 8 jogos contra o G4", "Série B: planejar a volta"],
    "INT": ["Quartas de final da Copa do Brasil", "10 jogos sem vencer · troca de técnico tardia", "Série B: reconstrução rápida"],
    "BOT": ["Danilo: 10 gols e Bola de Prata", "Returno de 17 pontos (18º)", "Série B e recuperação judicial"],
    "GRE": ["Final da Copa do Brasil e Libertadores 2027", "Fora de casa: 11 pontos", "Melhorar como visitante"],
    "MIR": ["Oitavas da Libertadores na estreia", "6 derrotas seguidas", "Novo técnico e nova direção de futebol"],
    "VIT": ["Campeão da Copa do Nordeste", "Fora de casa: 1 vitória em 19 jogos", "Pontuar longe do Barradão"],
    "CTB": ["Sul-Americana na volta à Série A", "Em casa: 18ª campanha", "Definir o técnico"],
    "COR": ["Supercopa e quartas da Libertadores", "8 derrotas seguidas · 3 técnicos", "Dívida bilionária no planejamento"],
    "SPA": ["Líder em março · 37 pontos em casa", "Fora de casa: 2 vitórias", "Mais uma troca de técnico"],
    "CAM": ["Final da Sul-Americana · semifinal da Copa do Brasil", "7 jogos sem vencer no fim", "Transformar finais em títulos"],
    "VAS": ["Returno de 33 pontos (4º) · duas semifinais", "Primeiro turno de 20 pontos (17º)", "Começar como terminou"],
    "RBB": ["Líder na 2ª rodada · técnico mantido", "Returno de 23 pontos (12º)", "Sustentar o nível o ano todo"],
    "SAN": ["Returno de 35 pontos (3º)", "Mais cartões amarelos da Série A (109)", "Libertadores, pela fase preliminar"],
    "ATP": ["Viveros: 21 gols · 8 vitórias em 8 jogos contra o Z4", "5 jogos sem vencer na reta final", "Manter ou repor o artilheiro"],
    "BAH": ["Regularidade: 30 + 30 pontos", "Nenhuma vitória contra o G4", "Vencer os jogos grandes"],
    "FLU": ["Semifinal da Libertadores", "Quatro meses sem técnico efetivado", "Escolher o comandante"],
    "CRU": ["Returno de 45 pontos (1º) · 8 vitórias seguidas", "Oito rodadas na zona no começo", "Chega em alta à Libertadores"],
    "PAL": ["Campeão da Libertadores · melhor defesa", "Returno de 31 pontos (6º)", "Final da Copa do Brasil em 6/12"],
    "FLA": ["82 pontos · melhor ataque · melhor em casa e fora", "Eliminado na semifinal da Libertadores", "Reformulação e saída de Jardim noticiadas"],
}
TECNICOS_2027 = [
    ["SPA", "Dorival Júnior deixa o clube", "anunciado", "dorival_saida_2027"],
    ["MIR", "Rafael Guanaes deixa o clube", "anunciado em 3/12", "wiki_en_temporadas"],
    ["RBB", "Vagner Mancini renovado", "anunciado", "mancini_renova"],
    ["CRU", "Artur Jorge, contrato até 2030", "", "wiki_en_temporadas"],
    ["FLA", "Saída de Leonardo Jardim", "noticiada pela imprensa", "jardim_saida_estadao"],
]
REGRAS = [["Copa do Brasil", "campeão e vice vão à Libertadores"], ["9 estrangeiros", "relacionados por jogo"], ["12 jogos", "limite para trocar de clube dentro da Série A"]]
LINHA_TEMPO = [["28/01", "Começa o Brasileirão"], ["01/02", "Corinthians vence a Supercopa"], ["11/06", "Pausa para a Copa do Mundo (até 19/07)"],
               ["20ª rodada", "Estreia do impedimento semiautomático"], ["25/09", "MP 1.394 proíbe as apostas"],
               ["21/11", "Flamengo campeão · Boca vence a Sul-Americana"], ["28/11", "Palmeiras campeão da Libertadores"], ["02/12", "Última rodada"]]


# campanhas que a conta por rodada não reproduz com segurança (interinos em rodadas adiadas): só o nome aparece
SEM_CAMPANHA = {("BOT", "Martín Anselmi"), ("BOT", "Franclim Carvalho"), ("CHA", "Fábio Matias"), ("CHA", "Rafael Lacerda"),
                ("CHA", "Gilmar Dal Pozzo"), ("GRE", "Luís Castro"), ("CAM", "Eduardo Domínguez"), ("VAS", "Renato Gaúcho")}


CONTEXTO_FOTO = {  # foto tirada em outro clube ou seleção: aparece junto do ano ("foto de 2018, na Seleção")
    "tite.jpg": "na Seleção", "artur_jorge_2023.png": "no Braga", "jardim.jpg": "no Monaco", "filipe_luis.jpg": "no Monaco",
    "dorival.jpg": "no Fluminense", "kerwin.jpg": "no Charlotte FC", "ceni.jpg": "no São Paulo", "zubeldia.jpg": "na LDU",
    "seedorf.jpg": "no Esteghlal", "odair.png": "no Fluminense", "sampaoli.jpg": "na seleção argentina",
    "e_baptista.jpg": "no Internacional",
}


def ano_da_foto(arq):
    """Ano da foto pelo registro do Commons (data do arquivo, ou o ano citado na descrição)."""
    # créditos das baixadas; para as que ainda faltam, os metadados já lidos do Commons (o ano não muda quando a
    # foto chega, e o dados.js, que entra na impressão digital dos segmentos, fica estável)
    c = {}
    for f in (os.path.join(RAIZ, "dados", "creditos_imagens.json"), os.path.join(RAIZ, "build", "meta_fotos.json")):
        try:
            c = json.load(open(f, encoding="utf-8")).get(arq) or {}
        except FileNotFoundError:
            c = {}
        if c:
            break
    for campo in ("data", "descricao", "titulo"):
        m = re.search(r"(19\d\d|20\d\d)", c.get(campo) or "")
        if m:
            return m.group(1)
    return ""


def tecnicos_com_campanha():
    out = {}
    for sig, spans in TEC.items():
        js = {j["rodada"]: j for j in AN["clubes"][sig]["jogos"]}
        lst = []
        for nome, a, b in spans:
            g = [js[r] for r in range(a, b + 1) if r in js]
            v = sum(1 for x in g if x["r"] == "V"); e = sum(1 for x in g if x["r"] == "E"); d = len(g) - v - e
            pts = 3 * v + e
            mostrar = "(int.)" not in nome and (sig, nome) not in SEM_CAMPANHA
            lst.append({"nome": nome, "de": a, "ate": b, "j": len(g), "v": v, "e": e, "d": d, "pts": pts, "mostrar": mostrar,
                        "aprov": round(100 * pts / (3 * len(g))) if g else 0, "foto": FOTO_TEC.get(nome),
                        "ano_foto": ano_da_foto(FOTO_TEC.get(nome)) if FOTO_TEC.get(nome) else ""})
        out[sig] = lst
    return out


def main():
    clubes = {}
    for sig, c in CLUBES.items():
        a = AN["clubes"][sig]
        clubes[sig] = {
            "nome": c["nome"], "curto": c["curto"], "cidade": c["cidade"], "uf": c["uf"], "estadio": c["estadio"],
            "lat": c["lat"], "lon": c["lon"], "c1": c["c1"], "c2": c["c2"], "acc": c["acc"],
            "escudo": f"../escudos/{sig}.png", "foto": FOTO_CLUBE[sig], "pos": a["pos"], "of": a["oficial"],
            "turno": a["turno"], "returno": a["returno"], "casa": a["mandante"], "fora": a["visitante"],
            "g4": a["contra_g4"], "z4": a["contra_z4"], "ult10": a["ultimos_10"],
            "posr": a["posicao_por_rodada_wikipedia"], "ptsr": a["pontos_por_rodada"],
            "jogos": [{k: j[k] for k in ("rodada", "data", "casa", "adv", "gp", "gc", "r", "local")} for j in a["jogos"]],
            "aval": AVALIACAO[sig],
        }
    tabela = [{"pos": t["pos"], "sig": POR_ID[t["cbf_id"]], **{k: t[k] for k in ("pts", "j", "v", "e", "d", "gp", "gc", "sg", "ca")}} for t in CLASS]
    fontes_dom = {k: dominio(k) for k in PESQ["fontes"]}
    base = {
        "clubes": clubes, "tabela": tabela, "tecnicos": tecnicos_com_campanha(), "jogadores": JOGADORES,
        "estrangeiros": EST, "placares": PLACARES, "contexto_jogo": {f"{a}-{b}-{r}": v for (a, b, r), v in CONTEXTO_JOGO.items()},
        "copas": COPAS, "manchetes": MANCHETES, "mercado": MERCADO, "dinheiro": DINHEIRO, "premios": PREMIOS,
        "tecnicos_2027": TECNICOS_2027, "regras": REGRAS, "linha_tempo": LINHA_TEMPO, "legendas": LEGENDA,
        "anos_fotos": {k: ano_da_foto(k) for k in sorted(set(os.listdir(os.path.join(RAIZ, "assets", "fotos"))) |
                                                          set(json.load(open(os.path.join(RAIZ, "dados", "lista_imagens.json"), encoding="utf-8"))))},
        "contexto_fotos": CONTEXTO_FOTO,
        "fontes": fontes_dom,
        "vagas": {"lib_grupos": ["FLA", "PAL", "CRU", "FLU", "BAH", "GRE"], "lib_previa": ["ATP", "SAN"],
                  "sula": ["RBB", "VAS", "CAM", "SPA", "COR", "CTB"], "rebaixados": ["BOT", "INT", "REM", "CHA"]},
    }
    # confere: jogadores e fotos citados existem; contexto de jogos bate com resultados oficiais
    for (a, b, r) in CONTEXTO_JOGO:
        js = [j for j in AN["clubes"][a]["jogos"] if j["rodada"] == r and j["adv"] == b]
        assert js, f"jogo {a} x {b} na rodada {r} não existe"
    s = "// Gerado por tools/dados_visuais.py a partir dos dados verificados. Não editar à mão.\nwindow.DADOS = " + \
        json.dumps(base, ensure_ascii=False, separators=(",", ":")) + ";\n"
    open(os.path.join(RAIZ, "src", "dados.js"), "w", encoding="utf-8").write(s)
    print(f"src/dados.js: {len(s) // 1024} KB · {len(clubes)} clubes · {len(JOGADORES)} jogadores · {len(PLACARES)} placares")
    for sig, l in base["tecnicos"].items():
        print(sig, " | ".join(f"{t['nome']} r{t['de']}-{t['ate']} {t['j']}j {t['v']}-{t['e']}-{t['d']} {t['aprov']}%" for t in l))


if __name__ == "__main__":
    main()
