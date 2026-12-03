"""Gera dados/roteiro_visual.json: cada plano preso a uma frase da narração (dados/narracao.json).
Editar aqui e rodar: python3 tools/gerar_roteiro_visual.py && python3 tools/montar.py"""
import json
import os
FOTOS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "fotos")
tem = lambda nome: os.path.exists(os.path.join(FOTOS, nome))   # fotos do Commons que podem não ter baixado
AZ = '#2F74E8'; AMB = '#F5B700'; VERM = '#C8102E'
def foto(em, img, grade, kb=None, **k):
    d = {"em": em, "tipo": "foto", "img": img, "grade": grade, "kb": kb or [0.5, 0.5, 1.03, 0.5, 0.5, 1.14]}
    d.update(k); return d
def P(em, tipo, **k):
    d = {"em": em, "tipo": tipo}; d.update(k); return d
M = lambda *ems: [{"em": e} for e in ems]
GRUPO = "agrupados por resultado, não pela ordem das rodadas"

caps = {}
caps["c01"] = [
    P("Março de 2026.", "numeros", titulo="MARÇO DE 2026 · 8 RODADAS", itens=[["0", "VITÓRIAS"], ["4", "PONTOS"], ["20º", "LUGAR"]], cor="red", bg="mineirao_2022.jpg"),
    P("Dezembro de 2026.", "numeros", titulo="DEZEMBRO DE 2026 · 38 RODADAS", itens=[["3º", "LUGAR"], ["72", "PONTOS"], ["1º", "NO RETURNO"]], bg="mineirao_noite.jpg"),
    foto("Vaga direta na fase de grupos", "torcida_cruzeiro.jpg", "blue", [0.5, 0.5, 1.02, 0.5, 0.45, 1.12], texto={"t": "LIBERTADORES 2027", "sub": "direto na fase de grupos"}),
    P("Entre uma cena e a outra,", "subida", de=["20º", "4 PONTOS", "MARÇO"], para=["3º", "72 PONTOS", "DEZEMBRO"], rotulo="DO ÚLTIMO LUGAR AO PÓDIO", bg="mineirao_2022.jpg"),
    P("chamado de burro e de covarde", "faixas", palavras=["BURRO", "COVARDE"], marcos=M("burro e de", "covarde em faixas"), bg="mineirao_noite.jpg",
      legenda="Recriação gráfica · faixas em Belo Horizonte, setembro de 2026"),
    P("E que terminou o campeonato com o melhor aproveitamento", "ranking", titulo="APROVEITAMENTO DOS TÉCNICOS · SÉRIE A 2026", pos=True, max=100, unid="%", dec=1,
      itens=[{"r": "ARTUR JORGE", "s": "Cruzeiro", "v": 75.6, "c": "CRU", "foco": True},
             {"r": "LEONARDO JARDIM", "s": "Flamengo", "v": 74.3, "c": "FLA", "m": 0, "tag": "CAMPEÃO", "tagCor": AMB}],
      marcos=M("Melhor, inclusive, do que"), fonte="Mix Vale, 03/12/2026 (conta: 68 de 90 pontos = 75,6%)"),
    P("O Flamengo levantou a taça de 2026.", "clube", c="FLA", t="CAMPEÃO BRASILEIRO 2026", sub="82 pontos", bg="maracana.jpg", grade="neutral", brilho=False),
    P("Mas o time que passou o segundo semestre", "clube", c="CRU", t="O TIME DO SEGUNDO SEMESTRE", sub="melhor campanha do returno", bg="mineirao_noite.jpg"),
    P("Esta é a história de como o Cruzeiro", "titulo", linhas=["NINGUÉM VAI QUERER", "ENFRENTAR ESSE", "CRUZEIRO EM 2027"],
      sub="BRASILEIRÃO 2026 · DO ÚLTIMO LUGAR AO PÓDIO", bg="mineirao_noite.jpg"),
]
caps["c02"] = [
    foto("Para entender essa virada,", "mineirao_2022.jpg", "sepia", texto={"t": "2025", "sub": "o ano antes da virada"}),
    P("Com Leonardo Jardim,", "ficha", img="jardim.jpg", nome="LEONARDO JARDIM", cargo="TÉCNICO DO CRUZEIRO EM 2025", escudo="CRU",
      sub="Português · temporada forte em Belo Horizonte", kb=[0.5, 0.3, 1.0, 0.5, 0.3, 1.08], mItens=True,
      itens=[["3º", "NO BRASILEIRÃO"], ["SEMI", "COPA DO BRASIL"], ["LIB", "VAGA DIRETA"]],
      marcos=M("Terceiro lugar no Brasileirão,", "semifinal da Copa do Brasil", "vaga direta na Libertadores.")),
    P("Kaio Jorge foi o artilheiro", "numeros", titulo="KAIO JORGE · BRASILEIRÃO 2025", itens=[["21", "GOLS"], ["1º", "ARTILHEIRO"], ["55", "ANOS DE JEJUM"]], bg="torcida_cruzeiro.jpg"),
    foto("Mas, em dezembro, Jardim usou", "jardim.jpg", "neutral", [0.5, 0.32, 1.0, 0.5, 0.3, 1.1], carimbo={"t": "SAIU"}, marcos=M("contrato e foi embora."), legenda="Leonardo Jardim"),
    foto("Um dia depois, o Cruzeiro anunciou Tite.", "tite.jpg", "natural", [0.5, 0.35, 1.0, 0.5, 0.33, 1.1], carimbo={"t": "CONTRATADO", "cor": AZ}, marcos=M("anunciou Tite."), legenda="Tite")
    if tem("tite.jpg") else
    P("Um dia depois, o Cruzeiro anunciou Tite.", "clube", c="CRU", t="TITE", sub="técnico do Cruzeiro para 2026", bg="mineirao_2022.jpg", grade="neutral",
      carimbo={"t": "CONTRATADO", "cor": AZ}, marcos=M("anunciou Tite.")),
    P("O clube também foi forte ao mercado.", "transferencia", de="ZEN", para="CRU", img="gerson.jpg", kbImg=[0.47, 0.2, 2.4, 0.47, 0.2, 2.5], rotulo="GERSON",
      valor="≈ € 27 MILHÕES", sub="valor estimado da negociação", bg="mineirao_2022.jpg"),
    P("Elenco caro.", "frase", linhas=["ELENCO CARO.", "TÉCNICO DE SELEÇÃO.", "MIRA NO TÍTULO."], fino=True, bg="torcida_cruzeiro.jpg"),
    P("No dia 8 de março,", "resultado", casa="CRU", fora="CAM", gc=1, gf=0, info="FINAL DO MINEIRO · 8/3/2026 · GOL: KAIO JORGE",
      selo="CAMPEÃO MINEIRO 2026", marcos=M("venceu o Atlético por um a zero,"), bg="mineirao_2022.jpg"),
    foto("Uma semana depois, Tite estava demitido.", "tite.jpg", "neutral", [0.5, 0.33, 1.1, 0.5, 0.35, 1.0], carimbo={"t": "DEMITIDO"}, marcos=M("estava demitido."), legenda="Tite")
    if tem("tite.jpg") else
    P("Uma semana depois, Tite estava demitido.", "clube", c="CRU", t="TITE", sub="março de 2026 · seis rodadas de Brasileirão", bg="mineirao_2022.jpg", grade="neutral",
      brilho=False, carimbo={"t": "DEMITIDO"}, marcos=M("estava demitido.")),
]
caps["c03"] = [
    foto("Porque, no Brasileirão,", "mineirao_2022.jpg", "red", texto={"t": "NADA FUNCIONAVA", "sub": "Brasileirão 2026, primeiras rodadas"}),
    P("Foram seis rodadas com Tite.", "grade", seq="EEEDDD", titulo="TITE NO BRASILEIRÃO 2026 · 6 RODADAS", sub=GRUPO, marcos=M("Nenhuma vitória."), bg="tite.jpg" if tem("tite.jpg") else "mineirao_2022.jpg", grade="neutral"),
    P("O último jogo foi um três a três", "resultado", casa="CRU", fora="VAS", gc=3, gf=3, info="6ª RODADA · MINEIRÃO", marcos=M("três a três com o Vasco,"),
      selo="VICE-LANTERNA", seloCor=VERM, bg="mineirao_2022.jpg", cor="neutral"),
    P("No dia seguinte, o clube demitiu", "resultado", casa="CRU", fora="VAS", gc=3, gf=3, info="6ª RODADA · MINEIRÃO", bg="mineirao_2022.jpg", cor="neutral",
      manchete={"t": "Cruzeiro demite Tite após empate com o Vasco e início ruim no Brasileirão", "fonte": "CNN Brasil · 15/03/2026 · reprodução do título"}),
    P("O auxiliar Wesley Carvalho", "grade", seq="EEEDDDED", ja=6, titulo="AS 8 PRIMEIRAS RODADAS", sub="Tite (6) e o interino Wesley Carvalho (2) · " + GRUPO,
      marcos=M("Um empate e uma derrota."), nota="4 DE 24 PONTOS · LANTERNA", notaCor=VERM, bg="mineirao_2022.jpg"),
    P("Um elenco montado para brigar", "frase", linhas=["MONTADO PARA O TÍTULO,", "NA LANTERNA."], fino=True, cor="red", bg="mineirao_noite.jpg"),
    P("o assunto deixava de ser título", "frase", linhas=["O ASSUNTO AGORA ERA", "SOBREVIVÊNCIA"], cor="red", bg="torcida_cruzeiro.jpg"),
]
caps["c04"] = [
    foto("Foi aí que o Cruzeiro foi buscar", "mineirao_noite.jpg", "night", texto={"t": "A APOSTA", "sub": "março de 2026"}),
    P("Artur Jorge. Português.", "ficha", img="artur_jorge_2023.png", grade="blue", nome="ARTUR JORGE", cargo="TREINADOR", sub="Português · passou por Braga, Botafogo e Al-Rayyan",
      kb=[0.43, 0.32, 1.0, 0.43, 0.3, 1.06]),
    P("Em 2024, ele assumiu o Botafogo", "clube", c="BOT", t="LIBERTADORES E BRASILEIRÃO", sub="Botafogo de Artur Jorge, 2024", bg="botafogo_nunez.jpg" if tem("botafogo_nunez.jpg") else None, grade="neutral",
      brilho=False, tags=["LIBERTADORES 2024", "BRASILEIRÃO 2024"], tagCor=AMB),
    P("A estreia dele no Brasileirão,", "resultado", casa="CRU", fora="BOT", gc=3, gf=2, info="BRASILEIRÃO 2024 · MINEIRÃO", marcos=M("E ele perdeu, por três a dois."),
      selo="A ESTREIA DELE NO BRASIL", seloCor=AMB, bg="mineirao_2022.jpg"),
    P("Em março de 2026, Artur Jorge trabalhava", "transferencia", de="RAY", para="CRU", img="artur_jorge_2023.png", kbImg=[0.46, 0.33, 2.2, 0.46, 0.33, 2.3], rotulo="ARTUR JORGE",
      valor="≈ R$ 15 MILHÕES", sub="para tirá-lo do Al-Rayyan · contrato até o fim de 2027", bg="mineirao_noite.jpg"),
    P("A estreia foi na nona rodada,", "resultado", casa="CRU", fora="VIT", gc=3, gf=0, info="9ª RODADA · MINEIRÃO", marcos=M("Três a zero."), selo="ESTREIA COM VITÓRIA", bg="mineirao_2022.jpg"),
    P("E então veio uma decisão", "contrato", de="2027", para="2030", nota="RENOVADO DEPOIS DE 4 JOGOS", marcos=M("até o fim de 2030."), bg="mineirao_2022.jpg"),
    P("Na época, pareceu pressa.", "frase", linhas=["NA ÉPOCA, PRESSA.", "HOJE, VISÃO."], bg="mineirao_noite.jpg"),
]
caps["c05"] = [
    foto("O efeito foi imediato.", "torcida_cruzeiro.jpg", "blue", texto={"t": "EFEITO IMEDIATO", "sub": "Artur Jorge no 1º turno"}),
    P("Nos onze jogos que comandou", "grade", seq="VVVVVVVEEDD", base=4, titulo="ARTUR JORGE NO 1º TURNO · 11 JOGOS", sub="o contador parte dos 4 pontos que o time tinha · " + GRUPO,
      marcos=M("Sete vitórias,"), nota="FECHOU O 1º TURNO COM 27 PONTOS", bg="mineirao_2022.jpg"),
    P("Pra ter uma ideia:", "medidores", titulo="APROVEITAMENTO NO BRASILEIRÃO",
      itens=[{"r": "ANTES DELE", "s": "4 de 24 pontos", "v": 16.7, "cor": "red"}, {"r": "COM ARTUR JORGE", "s": "1º turno · 23 de 33 pontos", "v": 69.7}],
      marcos=M("era de dezessete por cento.", "chegou perto de setenta"), nota="Contas nossas a partir dos resultados: 16,7% e 69,7%", bg="mineirao_noite.jpg"),
    P("O time deixou a lanterna para trás", "subida", de=["20º", "4 PONTOS", "8ª RODADA"], para=["27", "PONTOS", "FIM DO 1º TURNO"], rotulo="RODADA APÓS RODADA", bg="mineirao_2022.jpg"),
    P("Mas o segundo semestre ainda guardava", "frase", linhas=["O MOMENTO MAIS DIFÍCIL", "AINDA ESTAVA POR VIR"], fino=True, cor="red", bg="mineirao_noite.jpg"),
]
caps["c06"] = [
    foto("Agosto e setembro foram cruéis.", "mineirao_noite.jpg", "red", texto={"t": "AGOSTO E SETEMBRO", "sub": "duas copas em menos de duas semanas"}),
    P("Nas oitavas de final da Libertadores,", "eliminacao", comp="LIBERTADORES 2026 · OITAVAS DE FINAL", casa="CRU", fora="FLA",
      ida="1 × 1 · MINEIRÃO · 12/8", volta="DERROTA NO MARACANÃ · 19/8 · ARRASCAETA E SAMUEL LINO",
      marcos=M("Empate por um a um", "Na volta, no Maracanã,", "estava eliminado."), bg="maracana.jpg"),
    P("Seis dias depois,", "eliminacao", comp="COPA DO BRASIL 2026 · QUARTAS DE FINAL", casa="CRU", fora="CAM",
      ida="1 × 1 · MINEIRÃO · 25/8", volta="DERROTA NA ARENA MRV · 1/9",
      marcos=M("Um a um com o Atlético", "Na volta, na Arena MRV,", "Eliminado de novo."), bg="arena_mrv.jpg"),
    P("Em menos de duas semanas,", "numeros", titulo="DE 19 DE AGOSTO A 1º DE SETEMBRO", itens=[["13", "DIAS"], ["2", "ELIMINAÇÕES"]], cor="red", bg="mineirao_noite.jpg"),
    P("E a paciência acabou.", "faixas", palavras=["BURRO", "COVARDE"], marcos=M("de burro e", "de covarde."), bg="mineirao_noite.jpg",
      legenda="Recriação gráfica · faixas em Belo Horizonte, início de setembro de 2026"),
    P("O detalhe é que, no Brasileirão,", "clube", c="CRU", t="APROVEITAMENTO DE VICE-LÍDER", sub="no Brasileirão até 16/9 · 12 V, 2 E e 5 D com Artur Jorge (O Tempo)", bg="mineirao_2022.jpg"),
    foto("Mas o futebol brasileiro raramente perdoa", "artur_jorge_2023.png", "neutral", [0.44, 0.32, 1.0, 0.46, 0.3, 1.12], legenda="Artur Jorge"),
    P("O Cruzeiro não trocou.", "frase", linhas=["O CRUZEIRO", "NÃO TROCOU."], bg="mineirao_noite.jpg"),
]
caps["c07"] = [
    foto("O que veio depois", "torcida_cruzeiro.jpg", "blue", texto={"t": "A ARRANCADA", "sub": "o segundo turno do Brasileirão 2026"}),
    P("No returno, o Cruzeiro jogou", "grade", seq="VVVVVVVVVVVVVVVDDDD", cols=10, tam=118, titulo="O RETURNO DO CRUZEIRO · 19 JOGOS", sub=GRUPO,
      marcos=M("Venceu quinze vezes."), passo=0.17, nota="45 DE 57 PONTOS · 78,9%", bg="mineirao_noite.jpg"),
    P("Melhor campanha do segundo turno.", "ranking", titulo="RETURNO DO BRASILEIRÃO 2026", max=50, unid=" PTS", dec=0,
      itens=[{"r": "CRUZEIRO", "s": "melhor campanha do 2º turno", "v": 45, "c": "CRU", "foco": True},
             {"r": "FLAMENGO", "s": "já campeão", "v": 42, "c": "FLA", "m": 0}],
      marcos=M("O Flamengo, que já era campeão,"), fonte="Mix Vale e Metrópoles, 03/12/2026"),
    P("Foi a primeira vez desde 2013,", "clube", c="CRU", t="1º NO RETURNO PELA 1ª VEZ DESDE 2013", sub="e o melhor returno do clube na era dos pontos corridos com 20 times",
      bg="mineirao_2022.jpg", tags=["DESDE 2013", "RECORDE DO CLUBE"]),
    P("Agora pensa nisso.", "ranking", titulo="PONTOS NO BRASILEIRÃO 2026", sub="o Cruzeiro só no returno × a campanha inteira dos outros", max=50, dec=0,
      itens=[{"r": "CRUZEIRO", "s": "só o returno · 19 jogos", "v": 45, "c": "CRU", "foco": True},
             {"r": "GRÊMIO", "s": "38 jogos", "v": 44, "c": "GRE", "m": 1},
             {"r": "MIRASSOL", "s": "38 jogos", "v": 44, "c": "MIR", "m": 1},
             {"r": "BOTAFOGO", "s": "38 jogos", "v": 43, "c": "BOT", "m": 0, "tag": "SÉRIE B"},
             {"r": "INTERNACIONAL", "s": "38 jogos", "v": 41, "c": "INT", "m": 0, "tag": "SÉRIE B"},
             {"r": "REMO", "s": "38 jogos", "v": 32, "c": "REM", "m": 0, "tag": "SÉRIE B"},
             {"r": "CHAPECOENSE", "s": "38 jogos", "v": 25, "c": "CHA", "m": 0, "tag": "SÉRIE B"}],
      marcos=M("qualquer um dos quatro rebaixados", "Mais até do que Grêmio")),
    P("E a reta final foi ainda mais absurda.", "numeros", titulo="DA METADE DE SETEMBRO AO FIM", itens=[["11", "JOGOS"], ["10", "VITÓRIAS"], ["1", "DERROTA"]], bg="mineirao_noite.jpg"),
    P("As últimas oito vitórias vieram em sequência.", "sequencia", n=8, rotulo="VITÓRIAS SEGUIDAS",
      sub="a maior sequência do Brasileirão 2026 · igual às de 2003 e 2013, anos de título", bg="mineirao_noite.jpg"),
]
caps["c08"] = [
    P("Agora, olha o tamanho do trabalho", "ficha", img="artur_jorge_2023.png", grade="blue", nome="ARTUR JORGE", cargo="BRASILEIRÃO 2026", escudo="CRU",
      sub="No comando do Cruzeiro desde a 9ª rodada", kb=[0.45, 0.3, 1.05, 0.43, 0.32, 1.12], mItens=True,
      itens=[["30", "JOGOS"], ["22", "VITÓRIAS"], ["2", "EMPATES"], ["6", "DERROTAS"], ["75,6%", "APROVEITAMENTO", True]],
      marcos=M("foram trinta jogos", "Vinte e duas vitórias,", "dois empates e", "seis derrotas.", "Setenta e cinco vírgula seis")),
    P("Foi o melhor aproveitamento entre todos os técnicos", "ranking", titulo="APROVEITAMENTO DOS TÉCNICOS · SÉRIE A 2026", pos=True, max=100, unid="%", dec=1,
      itens=[{"r": "ARTUR JORGE", "s": "Cruzeiro", "v": 75.6, "c": "CRU", "foco": True},
             {"r": "LEONARDO JARDIM", "s": "Flamengo · campeão", "v": 74.3, "c": "FLA", "m": 0, "tag": "SAIU DO CRUZEIRO EM DEZ/2025", "tagCor": AMB, "mt": 1}],
      marcos=M("À frente até de Leonardo Jardim,", "O mesmo Jardim que"), fonte="Mix Vale, 03/12/2026"),
    P("E, no fim dessa mesma lista,", "ficha", img="tite.jpg" if tem("tite.jpg") else None, grade="neutral", nome="TITE", cargo="O PIOR APROVEITAMENTO DA LISTA", escudo="BOT",
      sub="Botafogo desde setembro · primeiro rebaixamento da carreira", kb=[0.3, 0.35, 1.0, 0.3, 0.33, 1.06], mItens=True,
      itens=[["11", "JOGOS"], ["2", "VITÓRIAS"], ["2", "EMPATES"], ["7", "DERROTAS"]],
      marcos=M("Depois de sair do Cruzeiro,", "Venceu dois de onze jogos", "Venceu dois de onze jogos", "primeiro rebaixamento da carreira.")),
    P("Tem mais.", "ranking", titulo="APROVEITAMENTO DO CRUZEIRO NO BRASILEIRÃO", sub="os três títulos × o time de Artur Jorge", max=100, unid="%", dec=1,
      itens=[{"r": "ARTUR JORGE", "s": "2026 · 30 jogos", "v": 75.6, "c": "CRU", "foco": True},
             {"r": "CAMPEÃO DE 2003", "s": "100 pontos em 46 jogos", "v": 72.5, "c": "CRU", "m": 0},
             {"r": "CAMPEÃO DE 2014", "s": "80 pontos em 38 jogos", "v": 70.2, "c": "CRU", "m": 0},
             {"r": "CAMPEÃO DE 2013", "s": "76 pontos em 38 jogos", "v": 66.7, "c": "CRU", "m": 0}],
      marcos=M("2003, 2013 e 2014.")),
    P("Na era dos pontos corridos, só um campeão", "ranking", passo=0, titulo="CAMPEÕES DOS PONTOS CORRIDOS", sub="aproveitamento numa temporada", max=100, unid="%", dec=1,
      itens=[{"r": "FLAMENGO 2019", "s": "campeão · 90 pontos em 38 jogos", "v": 78.9, "c": "FLA", "tag": "O ÚNICO ACIMA", "tagCor": AMB, "m": 0},
             {"r": "CRUZEIRO DE ARTUR JORGE", "s": "2026 · 30 jogos (não foi campeão)", "v": 75.6, "c": "CRU", "foco": True}],
      marcos=M("o Flamengo de 2019,")),
    P("E, se o Cruzeiro tivesse jogado", "ranking", titulo="E SE FOSSEM AS 38 RODADAS?", sub="75,6% de 114 pontos possíveis", max=90, unid=" PTS", dec=0, projecao=True,
      itens=[{"r": "CRUZEIRO NESSE RITMO", "s": "projeção", "v": 86, "pre": "≈ ", "c": "CRU", "foco": True},
             {"r": "FLAMENGO", "s": "campeão de 2026", "v": 82, "c": "FLA", "m": 0, "tag": "CAMPEÃO", "tagCor": AMB}],
      marcos=M("Quatro a mais do que o campeão.")),
]
caps["c09"] = [
    foto("A última rodada resumiu", "mineirao_noite.jpg", "night", texto={"t": "38ª RODADA", "sub": "a noite que resumiu o semestre"}),
    P("Quarta-feira, 2 de dezembro.", "confronto", casa="CRU", fora="INT", info="QUARTA · 2/12/2026 · MINEIRÃO · 59.928 PRESENTES", nota="O INTER PRECISAVA VENCER", bg="mineirao_noite.jpg"),
    P("O Cruzeiro não precisava de nada.", "clube", c="CRU", t="3º LUGAR JÁ GARANTIDO", sub="o Cruzeiro não precisava de nada", bg="mineirao_2022.jpg"),
    P("No nosso vídeo sobre o Internacional,", "citacao", t="Contar com um Cruzeiro desmotivado pode ser um grande erro.", autor="NOSSO VÍDEO SOBRE O INTER",
      fonte="publicado antes da 38ª rodada", bg="beirario_2015.jpg", grade="neutral"),
    P("Aos 24 minutos,", "virada", casa="CRU", fora="INT", info="BRASILEIRÃO 2026 · 38ª RODADA · MINEIRÃO", bg="mineirao_noite.jpg",
      marcos=[{"em": "Alerrandro abriu o placar", "min": "24'", "autor": "ALERRANDRO", "lado": "fora", "placar": [0, 1]},
              {"em": "Gabriel Rojas empatou.", "min": "60'", "autor": "GABRIEL ROJAS", "lado": "casa", "placar": [1, 1]},
              {"em": "E o Kaio Jorge virou o jogo.", "min": "68'", "autor": "KAIO JORGE", "lado": "casa", "placar": [2, 1]},
              {"em": "Carbonero deixou tudo igual", "min": "77'", "autor": "CARBONERO", "lado": "fora", "placar": [2, 2]},
              {"em": "Wesley fez o gol da vitória.", "min": "90+2'", "autor": "WESLEY", "lado": "casa", "placar": [3, 2]}]),
    P("Oitava vitória seguida.", "numeros", titulo="CRUZEIRO 3 × 2 INTERNACIONAL", itens=[["8ª", "VITÓRIA SEGUIDA"], ["72", "PONTOS"], ["1º", "NO RETURNO"]], bg="mineirao_noite.jpg"),
    P("E o Internacional rebaixado", "clube", c="INT", t="REBAIXADO PARA A SÉRIE B", sub="Internacional, 41 pontos", bg="beirario_2015.jpg", grade="neutral", brilho=False),
    foto("O Cruzeiro tinha todos os motivos", "torcida_cruzeiro.jpg", "blue", legenda="Torcida do Cruzeiro no Mineirão (arquivo)"),
    P("Não tirou.", "frase", linhas=["NÃO TIROU."], bg="mineirao_noite.jpg"),
]
caps["c10"] = [
    foto("E é aqui que o resto do Brasil", "mineirao_noite.jpg", "blue", texto={"t": "POR QUE 2027 ASSUSTA", "sub": "quatro motivos"}),
    P("Primeiro motivo: continuidade.", "motivo", n=1, t="CONTINUIDADE", escudo="CRU", mItens=True, bg="mineirao_2022.jpg",
      itens=["ARTUR JORGE: CONTRATO ATÉ 2030", "FLAMENGO COMEÇA 2027 SEM JARDIM"], marcos=M("Artur Jorge tem contrato", "o campeão Flamengo vai começar")),
    P("Segundo motivo:", "motivo", n=2, t="UM TIME PRONTO", mItens=True, bg="torcida_cruzeiro.jpg",
      itens=["KAIO JORGE: 27 GOLS EM 2026", "16 DELES NO BRASILEIRÃO", "MATHEUS PEREIRA, GERSON E UM ELENCO QUE APRENDEU A GANHAR"],
      marcos=M("Kaio Jorge foi o artilheiro", "dezesseis deles no Brasileirão.", "Ao redor dele,")),
    P("Terceiro motivo:", "motivo", n=3, t="CALENDÁRIO", mItens=True, bg="mineirao_noite.jpg",
      itens=["LIBERTADORES 2027: DIRETO NA FASE DE GRUPOS", "SEM FASE PRELIMINAR NO COMEÇO DO ANO"], marcos=M("o Cruzeiro vai direto", "sem fase preliminar")),
    P("Quarto motivo:", "motivo", n=4, t="O PRÓPRIO TREINADOR", mItens=True, bg="botafogo_nunez.jpg" if tem("botafogo_nunez.jpg") else "artur_jorge_2023.png",
      itens=["BOTAFOGO 2024: LIBERTADORES E BRASILEIRÃO", "2026: SÓ CHEGOU NA 9ª RODADA", "2027: O CAMPEONATO INTEIRO"],
      marcos=M("No Botafogo, Artur Jorge", "Em 2026, ele não esteve", "Em 2027, vai ter")),
    P("Durante a arrancada,", "citacao", t="Temos que continuar a saber ganhar, mas nunca nos cansarmos de ganhar.", autor="ARTUR JORGE",
      fonte="após vitória do Cruzeiro no Brasileirão · Terra", bg="artur_jorge_2023.png", retrato=True, grade="blue", kb=[0.47, 0.35, 1.0, 0.47, 0.33, 1.06]),
    P("E, no balanço da temporada,", "citacao", t="Não fui tão burro nem cobarde como cheguei a ser exposto.", autor="ARTUR JORGE",
      fonte="balanço da temporada · Bola na Rede, 03/12/2026", bg="mineirao_noite.jpg"),
]
caps["c11"] = [
    P("Do último lugar ao pódio.", "subida", de=["20º", "LANTERNA", "MARÇO"], para=["3º", "PÓDIO", "DEZEMBRO"], rotulo="DO ÚLTIMO LUGAR AO PÓDIO", bg="mineirao_2022.jpg", ritmo=0.5),
    P("Das faixas de protesto", "faixas", palavras=["BURRO", "COVARDE"], marcos=M("Das faixas", "de protesto"), bg="mineirao_noite.jpg", legenda="Recriação gráfica"),
    P("ao melhor returno da história do clube.", "clube", c="CRU", t="O MELHOR RETURNO DA HISTÓRIA DO CLUBE", sub="45 pontos · 15 vitórias em 19 jogos", bg="mineirao_2022.jpg"),
    P("De técnico contestado", "ranking", titulo="O MELHOR APROVEITAMENTO DO BRASILEIRÃO 2026", pos=True, max=100, unid="%", dec=1, passo=0.25,
      itens=[{"r": "ARTUR JORGE", "s": "Cruzeiro", "v": 75.6, "c": "CRU", "foco": True},
             {"r": "LEONARDO JARDIM", "s": "Flamengo · campeão", "v": 74.3, "c": "FLA"}]),
    P("O Flamengo foi o campeão de 2026.", "clube", c="FLA", t="CAMPEÃO BRASILEIRO 2026", sub="e isso ninguém tira", bg="maracana.jpg", grade="neutral", brilho=False),
    P("Mas 2027 começa do zero.", "clube", c="CRU", t="EMBALADO PARA 2027", sub="8 vitórias seguidas no fim de 2026", bg="mineirao_noite.jpg"),
    P("E aí?", "cta"),
    P("Se inscreve no canal", "fim"),
]

pausas = [
    {"cap": "c01", "depois": "enfrentá-lo em 2027.", "s": 2.8},
    {"cap": "c02", "depois": "Tite estava demitido.", "s": 0.6},
    {"cap": "c03", "depois": "passava a ser sobrevivência.", "s": 0.5},
    {"cap": "c04", "depois": "Hoje, parece visão.", "s": 0.6},
    {"cap": "c05", "depois": "passagem dele.", "s": 0.8},
    {"cap": "c06", "depois": "trocariam de treinador outra vez.", "s": 0.5},
    {"cap": "c06", "depois": "O Cruzeiro não trocou.", "s": 0.9},
    {"cap": "c07", "depois": "nos últimos anos.", "s": 0.3},
    {"cap": "c09", "depois": "para tirar o pé.", "s": 0.4},
    {"cap": "c09", "depois": "Não tirou.", "s": 0.9},
    {"cap": "c10", "depois": "chegou a ser exposto.", "s": 0.5},
    {"cap": "c11", "depois": "um grande fim de temporada?", "s": 0.4},
]
out = {"_leia": "Cada plano começa na frase em da narração (dados/narracao.json); marcos prendem animações internas a outras frases. Gerado por tools/gerar_roteiro_visual.py (edite lá).",
       "pausas": pausas, "capitulos": caps}
import os
RAIZ = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
json.dump(out, open(os.path.join(RAIZ, "dados", "roteiro_visual.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print({k: len(v) for k, v in caps.items()})
