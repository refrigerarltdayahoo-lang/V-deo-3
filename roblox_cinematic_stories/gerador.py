"""Gerador de histórias originais (roteiro + encenação completa) para o Roblox Cinematic Stories.

Família ``cidade_regra`` — a estrutura que segura retenção no formato:

  1. GANCHO (0–3 s): "Nessa cidade, <regra estranha>." Um desconhecido mostra a regra no ato (número
     subindo + PUF), antes de qualquer explicação.
  2. EXEMPLO EXTREMO: outro desconhecido no oposto da regra (piada visual).
  3. PROBLEMA: a criança protagonista e o responsável; a regra pesa no responsável, em escada (3 degraus
     com números) até a transformação.
  4. DECISÃO (quarto, noite): a criança tem uma ideia.
  5. TENTATIVAS: duas falham ("Nada."), a terceira piora (susto).
  6. VIRADA: a regra pega a própria criança (PUF absurdo) — e é isso que resolve: o responsável ri.
  7. VOLTA + ABRAÇO + frase de regra nova da casa.
  8. PIADA FINAL (quarto): a criança guarda algo na gaveta "pra emergências".

O que varia com a semente: a regra (idade × preocupação, dinheiro × reclamação, felicidade × celular),
nomes e gênero, quem é o responsável (pai, mãe, avô), visual de todo o elenco, cenários dos
desconhecidos, as tentativas, os números da escada e a cor de cada cena. Nenhum texto é copiado de
vídeo existente; as frases são escritas aqui e combinadas.

    python3 -m roblox_cinematic_stories gerar-historia --familia cidade_regra --semente 7 -o historias/x.json
"""
from __future__ import annotations

import copy
import random

FAMILIAS = ("cidade_regra",)

# ---------------------------------------------------------------- elenco
CRIANCAS = [("Davi", "m"), ("Léo", "m"), ("Theo", "m"), ("Caio", "m"), ("Enzo", "m"), ("Iago", "m"), ("Bento", "m"),
            ("Bia", "f"), ("Lara", "f"), ("Nina", "f"), ("Malu", "f"), ("Lia", "f"), ("Duda", "f"), ("Zoe", "f")]
RESPONSAVEIS = [("pai", "m", "adulto"), ("mãe", "f", "adulto"), ("avô", "m", "idoso")]
PELES = ["#f1c27d", "#e0a878", "#c68c5a", "#8d5524", "#ffdbac", "#d1a17a"]
CABELOS = ["#2b1a10", "#1d1410", "#5a3a22", "#a0522d", "#e2b04a", "#111111"]
CAMISAS = ["#ff8a1f", "#3d7be0", "#2e9e4f", "#e53935", "#8e44ad", "#00a6a6", "#f4c20d", "#ff5fa2"]
CALCAS = ["#2e4a7a", "#3a3a44", "#5d4037", "#1e88e5", "#455a64"]
ESTAMPAS = ["raio", "estrela", "coracao", "sorriso", "listras", ""]


def _crianca(r: random.Random, genero: str) -> dict:
    estilo = r.choice(["cacheado", "espetado", "topete", "franja"] if genero == "m" else ["rabo", "chiquinhas", "bob", "longo", "cacheado"])
    camisa = r.choice(CAMISAS)
    return {"idade": "crianca", "pele": r.choice(PELES), "cabelo": {"estilo": estilo, "cor": r.choice(CABELOS)},
            "roupa": {"camisa": camisa, "tipo": r.choice(["camiseta", "camiseta", "moletom"]), "estampa": r.choice(ESTAMPAS),
                      "detalhe": r.choice(["#ffe14d", "#ffffff", "#ff4081", "#40c4ff"]), "calca": r.choice(CALCAS),
                      "tipo_calca": r.choice(["bermuda", "calca"] if genero == "m" else ["saia", "bermuda", "calca"])}}


def _adulto(r: random.Random, genero: str, idade: str) -> dict:
    if idade == "idoso":
        cab = {"estilo": "calvo" if genero == "m" else "coque", "cor": "#e8e8e8"}
    else:
        cab = {"estilo": r.choice(["curto", "topete"]) if genero == "m" else r.choice(["longo", "coque", "bob", "rabo"]), "cor": r.choice(CABELOS)}
    roupa = {"camisa": r.choice(CAMISAS), "tipo": r.choice(["camisa", "polo", "trico"]) if genero == "m" else r.choice(["camisa", "trico", "vestido"]),
             "calca": r.choice(CALCAS), "tipo_calca": "tecido"}
    d = {"idade": idade, "pele": r.choice(PELES), "cabelo": cab, "roupa": roupa}
    if idade == "idoso":
        d["acessorios"] = ["oculos:#3a3a3a"]
    return d


# ---------------------------------------------------------------- regras (o "e se" da cidade)
# Em cada texto: {K} nome da criança, {o_K} "o Davi"/"a Bia", {ele_K}, {filho}; {o_R}/{O_R} "o pai"/"a mãe",
# {do_R} "do pai"/"da mãe", {R} "pai"/"mãe", {ele_R}. Números de cada degrau entram por {n1}, {n2}...
# Âncoras ("em") são palavras que estão no texto (com os mesmos marcadores).
REGRAS = {
    "preocupacao_idade": {
        "indicador": "idade",
        "gancho": {"texto": "Nessa cidade, a sua idade não depende de quando você nasceu.", "de": 22, "para": 70,
                   "em": "idade", "ate": "nasceu", "visual": "terno", "acao": "ler", "objeto": "celular"},
        "regra": ["Depende de quanto você se *preocupa*.", "Ela sobe cada vez que você se *preocupa*."],
        "extremo": {"texto": "O palhaço {do_lugar2} tem oitenta anos e nunca se preocupou na vida. Por isso, tem *cinco*.",
                    "de": 80, "para": 5, "em": "cinco", "visual": "palhaco", "gesto": "dancar", "ate_gesto": "isso"},
        "apresenta": "{O_K} tem {idade_k} anos de verdade. O problema era {o_R} {dele_K}.",
        "objeto_mesa": ("pilha_contas", "envelope"),
        "escada": ["Cada conta que chegava deixava {ele_R} mais {velho_R}. Luz, mais um. Aluguel, mais três.",
                   "Hora extra no sábado? Mais dez!",
                   "Em um mês, {o_R} {do_K} já tinha *{n3t}*."],
        "passos": [1, 3, 10],
        "sobe": True,
        "variante_R": "velho",
        "piora": "foi pra *{n4t}*",
        "virada_K": ("De tanto se preocupar com {o_R}, {o_K} sentiu o próprio número subir.", "{nkt} anos. Com *bigode*.", "bigode"),
        "variante_K": {"idade": "adolescente", "acessorios": ["bigode:#3a2416"]},
        "riso": "Quando {o_R} viu {o_filho} de {idade_k} anos com bigode de tio, {ele_R} *riu*.",
        "volta": "Riu tanto que foi voltando: {v1t}, {v2t}, {v3t}!",
        "volta_K": "E {o_K}, vendo {o_R} rir, voltou pros {idade_k}. Os dois se *abraçaram*.",
        "moral": ["Agora, nessa casa, sábado é proibido se preocupar.", "Agora, nessa casa, preocupação só com hora marcada.",
                  "Agora, nessa casa, quem se preocupa paga uma piada."],
        "final": ("Mas, por via das dúvidas, {o_K} guarda um bigode falso na gaveta. Pra *emergências*.", "bigode_falso", "bigode"),
    },
    "reclamar_dinheiro": {
        "indicador": "dinheiro",
        "gancho": {"texto": "Nessa cidade, cada reclamação sai direto do seu bolso.", "de": 900, "para": 40,
                   "em": "reclamacao", "ate": "bolso", "visual": "terno", "acao": "bravo", "objeto": None},
        "regra": ["E cada *obrigado* vira dinheiro.", "Mas agradecer *paga* bem."],
        "extremo": {"texto": "O sorveteiro {do_lugar2} agradece até a chuva. Por isso, é o homem mais *rico* do bairro.",
                    "de": 50, "para": 9000, "em": "rico", "visual": "sorveteiro", "gesto": "acenar", "ate_gesto": "isso"},
        "apresenta": "{O_K} tem {idade_k} anos e uma mesada de dez. O problema era {o_R} {dele_K}.",
        "objeto_mesa": ("pilha_contas", "envelope"),
        "escada": ["{O_R} reclamava de tudo. Do trânsito: menos cem. Do calor: menos duzentos.",
                   "Da comida fria? Menos quinhentos!",
                   "No fim do mês, {o_R} {do_K} tinha só *{n3t}*."],
        "passos": [-100, -200, -500],
        "sobe": False,
        "inicial_R": 1000,
        "variante_R": "pobre",
        "piora": "reclamou e ficou com *{n4t}*",
        "virada_K": ("{O_K} ficou tão {bravo_K} com aquilo que reclamou também. E a mesada sumiu.", "Zero. E uma cara de *rabugento*.", "rabugento"),
        "variante_K": {"idade": "idoso", "cabelo": {"estilo": "calvo", "cor": "#dcdcdc"}, "acessorios": ["oculos:#2a2a2a", "bengala"]},
        "riso": "Quando {o_R} viu {o_filho} de {idade_k} anos virar um velhinho rabugento, {ele_R} *riu*. E disse: obrigado.",
        "volta": "O dinheiro voltou na hora: trezentos, seiscentos, mil!",
        "volta_vals": [300, 600, 1000],
        "volta_K": "{O_K} agradeceu de volta e voltou ao normal. Os dois se *abraçaram*.",
        "moral": ["Agora, nessa casa, quem reclama lava a louça.", "Agora, nessa casa, cada reclamação custa um obrigado.",
                  "Agora, nessa casa, reclamar só cantando."],
        "final": ("Mas {o_K} guarda uma lista de obrigados na gaveta. Pra *emergências*.", "papel", "lista"),
    },
    "celular_felicidade": {
        "indicador": "felicidade",
        "gancho": {"texto": "Nessa cidade, cada minuto no celular apaga um pouco da sua alegria.", "de": 95, "para": 8,
                   "em": "minuto", "ate": "alegria", "visual": "jovem", "acao": "digitar", "objeto": "celular"},
        "regra": ["E tudo que é *de verdade* acende de novo.", "E só uma risada de *verdade* devolve."],
        "extremo": {"texto": "A vizinha de noventa anos nem sabe ligar um celular. Ela está sempre em *cem*.",
                    "de": 60, "para": 100, "em": "cem", "visual": "vovo", "gesto": "dancar", "ate_gesto": "sempre"},
        "apresenta": "{O_K} tem {idade_k} anos e queria brincar. O problema era {o_R} {dele_K}.",
        "objeto_mesa": ("laptop", "celular"),
        "escada": ["{O_R} trabalhava o dia inteiro no celular. Um e-mail: menos dez. Uma reunião: menos vinte.",
                   "Mensagem do chefe às dez da noite? Menos trinta!",
                   "Em uma semana, {o_R} {do_K} estava em *{n3t}*."],
        "passos": [-10, -20, -30],
        "sobe": False,
        "inicial_R": 80,
        "sufixo": "%",
        "variante_R": "cinza",
        "piora": "caiu pra *{n4t}*",
        "virada_K": ("Sem ninguém pra brincar, {o_K} pegou o tablet. E a cor foi sumindo.", "Ficou *cinza*. {Inteiro_K}.", "cinza"),
        "variante_K": {"pele": "#b8b8b8", "cabelo": {"cor": "#7a7a7a"}},
        "riso": "Quando {o_R} viu {o_filho} cinza, largou o celular e fez *cócegas*.",
        "volta": "As cores foram voltando: quarenta, setenta, noventa!",
        "volta_K": "E {o_K}, rindo, voltou a ter cor. Os dois se *abraçaram*.",
        "moral": ["Agora, nessa casa, o celular dorme na gaveta no sábado.", "Agora, nessa casa, o jantar é sem tela nenhuma.",
                  "Agora, nessa casa, quem pega o celular no almoço lava a louça."],
        "final": ("Mas {o_K} guarda o celular {do_R} na gaveta. Pra *emergências*.", "celular", "celular"),
        "volta_vals": [40, 70, 90],
    },
}

NUMEROS = {0: "zero", 1: "um", 2: "dois", 3: "três", 4: "quatro", 5: "cinco", 6: "seis", 7: "sete", 8: "oito", 9: "nove", 10: "dez",
           11: "onze", 12: "doze", 13: "treze", 14: "catorze", 15: "quinze", 16: "dezesseis", 17: "dezessete", 18: "dezoito",
           19: "dezenove", 20: "vinte", 30: "trinta", 40: "quarenta", 50: "cinquenta", 60: "sessenta", 70: "setenta", 80: "oitenta",
           90: "noventa", 100: "cem"}


def extenso(n: int) -> str:
    n = int(n)
    if n in NUMEROS:
        return NUMEROS[n]
    if n < 100:
        return f"{NUMEROS[n // 10 * 10]} e {NUMEROS[n % 10]}"
    if n < 1000:
        c = {1: "cento", 2: "duzentos", 3: "trezentos", 4: "quatrocentos", 5: "quinhentos", 6: "seiscentos", 7: "setecentos",
             8: "oitocentos", 9: "novecentos"}[n // 100]
        return c if n % 100 == 0 else f"{c} e {extenso(n % 100)}"
    if n < 1_000_000:
        m = "mil" if n // 1000 == 1 else f"{extenso(n // 1000)} mil"
        return m if n % 1000 == 0 else f"{m} e {extenso(n % 1000)}"
    return str(n)


# tentativas que falham (entram com "Primeiro," / "Depois,")
TENTATIVAS = [
    ("a piada do pavê. {O_R} nem piscou.", "falar_gestos", "piada", "nem"),
    ("a careta mais feia do mundo. Nada.", "careta", "careta", "nada"),
    ("uma dança ridícula. Nada.", "dancar", "danca", "nada"),
    ("uma mágica com moeda. {O_R} só suspirou.", "mostrar", "magica", "suspirou"),
    ("a imitação do chefe {do_R}. Nem um sorriso.", "maos_cintura", "imitacao", "sorriso"),
]


def _fmt(s: str, v: dict) -> str:
    return s.format(**v)


def gerar(familia: str = "cidade_regra", semente: int = 1, regra: str | None = None) -> dict:
    if familia not in FAMILIAS:
        raise ValueError(f"família desconhecida: {familia} (há: {', '.join(FAMILIAS)})")
    r = random.Random(semente)
    nome_regra = regra or r.choice(sorted(REGRAS))
    R = REGRAS[nome_regra]
    k_nome, k_gen = r.choice(CRIANCAS)
    resp, r_gen, r_idade = r.choice(RESPONSAVEIS)
    idade_k = r.choice([7, 8, 9, 10])
    v = {"K": k_nome, "o_K": ("o " if k_gen == "m" else "a ") + k_nome, "O_K": ("O " if k_gen == "m" else "A ") + k_nome,
         "do_K": ("do " if k_gen == "m" else "da ") + k_nome, "ele_K": "ele" if k_gen == "m" else "ela", "dele_K": "dele" if k_gen == "m" else "dela",
         "o_filho": ("o " if k_gen == "m" else "a ") + (("neto" if k_gen == "m" else "neta") if resp == "avô" else ("filho" if k_gen == "m" else "filha")),
         "bravo_K": "bravo" if k_gen == "m" else "brava", "a_K": "o" if k_gen == "m" else "a", "Inteiro_K": "Inteiro" if k_gen == "m" else "Inteira",
         "velho_R": "velho" if r_gen == "m" else "velha",
         "R": resp, "o_R": ("o " if r_gen == "m" else "a ") + resp, "O_R": ("O " if r_gen == "m" else "A ") + resp,
         "do_R": ("do " if r_gen == "m" else "da ") + resp, "ele_R": "ele" if r_gen == "m" else "ela", "idade_k": extenso(idade_k)}
    ind_tipo = R["indicador"]
    # números da escada do responsável
    if ind_tipo == "idade":
        n0 = 70 if r_idade == "idoso" else r.choice([32, 35, 38])
    else:
        n0 = R.get("inicial_R", 100)
    n1 = n0 + R["passos"][0]
    n2 = n1 + R["passos"][1]
    n_mais = n2 + R["passos"][2]
    n3 = (n_mais // 10 + (1 if R["sobe"] else 0)) * 10 if R["sobe"] else max(5, n_mais)
    if ind_tipo == "idade":
        n3 = max(n3, 60) if r_idade != "idoso" else 95
    n4 = n3 + 5 if R["sobe"] else max(1, n3 // 2)
    v.update(n3t=extenso(n3), n4t=extenso(n4))
    # elenco
    cr = _crianca(r, k_gen)
    cr["nome"] = k_nome
    cr["variantes"] = {"virada": copy.deepcopy(R["variante_K"])}
    re_ = _adulto(r, r_gen, r_idade)
    re_["nome"] = resp.capitalize()
    var_r = {"velho": {"idade": "idoso", "cabelo": {"estilo": "calvo" if r_gen == "m" else "coque", "cor": "#e8e8e8"}},
             "pobre": {"roupa": {**re_["roupa"], "camisa": "#9e9e9e", "estampa": "listras", "detalhe": "#757575"}, "acessorios": ["oculos:#3a3a3a"]},
             "cinza": {"pele": "#b0b0b0", "cabelo": {"cor": "#707070"}}}[R["variante_R"]]
    re_["variantes"] = {"mudou": var_r}
    estranho1 = {"terno": {"nome": "Gerente", "idade": "adulto", "pele": r.choice(PELES), "cabelo": {"estilo": "topete", "cor": "#1d1410"},
                           "roupa": {"camisa": "#37474f", "tipo": "terno", "gravata": r.choice(["#1565c0", "#c62828", "#2e7d32"]), "calca": "#37474f", "tipo_calca": "tecido"},
                           "acessorios": ["cracha"]},
                 "jovem": {"nome": "Rapaz", "idade": "adolescente", "pele": r.choice(PELES), "cabelo": {"estilo": "espetado", "cor": r.choice(CABELOS)},
                           "roupa": {"camisa": r.choice(CAMISAS), "tipo": "moletom", "calca": "#263238", "tipo_calca": "calca"}, "acessorios": ["fone:#212121"]}}[R["gancho"]["visual"]]
    estranho1["variantes"] = {"depois": {"idade": "idoso", "cabelo": {"estilo": "calvo", "cor": "#dcdcdc"}, "acessorios": ["oculos:#2a2a2a"]} if ind_tipo == "idade"
                              else {"pele": "#b0b0b0", "cabelo": {"cor": "#707070"}} if ind_tipo == "felicidade"
                              else {"roupa": {**estranho1["roupa"], "camisa": "#9e9e9e", "tipo": "camiseta", "estampa": "listras", "detalhe": "#757575"}, "acessorios": []}}
    estranho2 = {"palhaco": {"nome": "Palhaço", "idade": "crianca", "pele": "#ffe0bd", "cabelo": {"estilo": "cacheado", "cor": "#ff5722"},
                             "roupa": {"camisa": "#ffeb3b", "tipo": "camiseta", "estampa": "estrela", "detalhe": "#e53935", "calca": "#1e88e5", "tipo_calca": "calca"},
                             "acessorios": ["nariz_palhaco", "chapeu_festa:#e53935"]},
                 "sorveteiro": {"nome": "Sorveteiro", "idade": "adulto", "pele": r.choice(PELES), "cabelo": {"estilo": "curto", "cor": "#3a2416"},
                                "roupa": {"camisa": "#ffffff", "tipo": "uniforme", "detalhe": "#e53935", "calca": "#1e88e5", "tipo_calca": "tecido"},
                                "acessorios": ["bone:#e53935", "avental:#ffffff", "bigode:#3a2416"]},
                 "vovo": {"nome": "Vizinha", "idade": "idoso", "pele": r.choice(PELES), "cabelo": {"estilo": "coque", "cor": "#eeeeee"},
                          "roupa": {"camisa": "#ab47bc", "tipo": "vestido", "calca": "#7b1fa2", "tipo_calca": "saia"}, "acessorios": ["oculos:#5d4037", "cachecol:#ff7043"]}}[R["extremo"]["visual"]]
    elenco = {"estranho": estranho1, "extremo": estranho2, "crianca": cr, "resp": re_}
    ind_extra = {k: R[k] for k in ("sufixo",) if k in R}
    indicadores = {"estranho": {"tipo": ind_tipo, "inicial": R["gancho"]["de"], **ind_extra},
                   "extremo": {"tipo": ind_tipo, "inicial": R["extremo"]["de"], **ind_extra},
                   "crianca": {"tipo": ind_tipo, "inicial": idade_k if ind_tipo == "idade" else (10 if ind_tipo == "dinheiro" else 90), **ind_extra},
                   "resp": {"tipo": ind_tipo, "inicial": n0, **ind_extra}}
    if ind_tipo != "idade":
        for d in indicadores.values():
            d["bom"] = "subir"
    k_ini = indicadores["crianca"]["inicial"]
    # cenários dos desconhecidos (variam) e da casa
    lugar1 = r.choice(["rua", "rua", "praia"])
    lugar2 = r.choice([x for x in ("parque", "praia", "rua") if x != lugar1])
    hora = r.choice(["dia", "tarde"])
    v["do_lugar2"] = {"parque": "da praça", "praia": "da praia", "rua": "da rua"}[lugar2]

    def cena_estranho(cen, quem, anda):
        if cen == "rua":
            ini = {"pos": [-4.4, -4.6], "yaw": 90} if anda else {"marca": "calcada"}
        elif cen == "praia":
            ini = {"pos": [-3.5, 2.6], "yaw": 70} if anda else {"marca": "areia"}
        else:
            ini = {"pos": [-3.6, 6.2], "yaw": 90} if anda else {"marca": "fonte_frente"}
        return {"cenario": cen, "hora": hora, "atores": {quem: {"inicio": ini}}}

    cenas = {"lugar1": cena_estranho(lugar1, "estranho", True), "lugar2": cena_estranho(lugar2, "extremo", False)}
    destino1 = {"rua": [-0.8, -4.6], "praia": [0.2, 3.6], "parque": [-0.6, 6.2]}[lugar1]
    g = R["gancho"]
    if g.get("objeto"):
        cenas["lugar1"]["objetos"] = [{"id": "obj", "tipo": g["objeto"], "pos": [destino1[0], destino1[1] + 0.5]}]
    om1, om2 = R["objeto_mesa"]
    cenas["cozinha"] = {"cenario": "casa", "hora": "dia", "opcoes": {"parede": r.choice(["#f3e3c8", "#e3f0f7", "#f6e0e0", "#e8f3df"])},
                        "atores": {"resp": {"inicio": {"assento": "cadeira"}}, "crianca": {"inicio": {"pos": [-1.8, 1.5], "yaw": 120}}},
                        "objetos": [{"id": "coisa", "tipo": om1, "sobre": "mesa", "dx": -0.35, "dz": -0.15},
                                    {"id": "item", "tipo": om2, "sobre": "mesa", "dx": 0.15, "dz": -0.3}]}
    cenas["quarto_noite"] = {"cenario": "quarto", "hora": "noite", "atores": {"crianca": {"inicio": {"assento": "cama"}}}}
    cenas["sala"] = {"cenario": "casa", "hora": "tarde", "opcoes": cenas["cozinha"]["opcoes"],
                     "atores": {"resp": {"inicio": {"assento": "sofa"}}, "crianca": {"inicio": {"pos": [-1.35, -2.5], "yaw": -115}}}}
    ftxt, fobj, fpal = R["final"]
    cenas["quarto"] = {"cenario": "quarto", "hora": "dia", "atores": {"crianca": {"inicio": {"pos": [-0.6, -3.0], "yaw": -135}}},
                       "objetos": [{"id": "guardado", "tipo": fobj, "dentro": "criado_mudo"}]}

    T = []   # trechos
    acoes_g = [{"quem": "estranho", "tipo": "andar", "para": destino1, "em": -0.2},
               {"quem": "estranho", "tipo": g["acao"], "em": 0, "ate": "fim"}]
    if g.get("objeto"):
        acoes_g.insert(0, {"quem": "estranho", "tipo": "segurar", "objeto": "obj", "em": -1})
    T.append({"cena": "lugar1", "emocao": "gancho", "foco": ["estranho"], "texto": g["texto"], "acoes": acoes_g,
              "expressoes": {"estranho": "preocupado" if ind_tipo == "idade" else "bravo" if ind_tipo == "dinheiro" else "cansado"},
              "indicadores": [{"quem": "estranho", "valor": g["para"], "em": g["em"], "ate": g["ate"]}],
              "transformar": [{"quem": "estranho", "para": "depois", "em": g["ate"]}]})
    T.append({"emocao": "misterio", "foco": ["estranho"], "texto": r.choice(R["regra"]),
              "acoes": [{"quem": "estranho", "tipo": "olhar", "alvo": "camera", "em": "inicio", "ate": "fim"},
                        {"quem": "estranho", "tipo": "cansado", "em": 0.4, "ate": "fim"}],
              "expressoes": {"estranho": "cansado"}, "efeitos": [{"tipo": "suor", "quem": "estranho", "em": "fim"}]})
    e = R["extremo"]
    T.append({"cena": "lugar2", "emocao": "humor", "foco": ["extremo"], "texto": _fmt(e["texto"], v),
              "acoes": [{"quem": "extremo", "tipo": e["gesto"], "em": 0.3, "ate": e["ate_gesto"]},
                        {"quem": "extremo", "tipo": "comemorar", "em": e["em"], "dur": 1.6}],
              "expressoes": {"extremo": "rindo"},
              "indicadores": [{"quem": "extremo", "valor": e["para"], "em": e["em"], "dur": 0.7}],
              "efeitos": [{"tipo": "dinheiro" if ind_tipo == "dinheiro" else "brilhos", "quem": "extremo", "em": e["em"]}]})
    # casa: apresentação + escada
    gesto_mesa = "digitar" if om1 == "laptop" else "ler"
    T.append({"cena": "cozinha", "emocao": "apresentacao", "foco": ["crianca"], "texto": _fmt(R["apresenta"], v),
              "acoes": [{"quem": "crianca", "tipo": "andar", "para": "lado_mesa", "em": "inicio"},
                        {"quem": "crianca", "tipo": "olhar", "alvo": "resp", "em": "problema", "ate": 40},
                        {"quem": "resp", "tipo": gesto_mesa, "em": "problema", "ate": "fim"}],
              "expressoes": {"crianca": "feliz", "resp": "preocupado"},
              "planos": [{"tipo": "corpo", "mov": "seguir", "sujeitos": ["crianca"]},
                         {"em": "problema", "tipo": "medio", "mov": "push", "sujeitos": ["resp"]}]})
    e1, e2, e3 = [_fmt(x, v) for x in R["escada"]]
    pal = [w.strip(".,:?!*").lower() for w in e1.split()]
    # os dois números do 1º degrau: âncoras nas palavras "mais"/"menos" que vêm depois de ":" ou ","
    marcadores = [i for i, w in enumerate(e1.split()) if w.strip(".,:?!*").lower() in ("mais", "menos")]
    anc = [" ".join(e1.split()[i:i + 2]).strip(".,:?!*") for i in marcadores[:2]] or ["fim", "fim"]
    T.append({"emocao": "preocupacao", "foco": ["resp"], "texto": e1,
              "acoes": ([{"quem": "resp", "tipo": "pegar", "objeto": "item", "em": 0.2, "ate": 60}] if gesto_mesa == "ler" else []) +
                       [{"quem": "resp", "tipo": gesto_mesa, "em": 1.0, "ate": "fim"}],
              "expressoes": {"resp": "preocupado", "crianca": "preocupado"},
              "indicadores": [{"quem": "resp", "valor": n1, "em": anc[0], "dur": 0.4}, {"quem": "resp", "valor": n2, "em": anc[-1], "dur": 0.6}],
              "efeitos": [{"tipo": "suor", "quem": "resp", "em": anc[-1]}]})
    w2 = [w.strip(".,:?!*") for w in e2.split()]
    m2 = next((" ".join(w2[i:i + 2]) for i, w in enumerate(w2) if w.lower() in ("mais", "menos")), "fim")
    T.append({"emocao": "reviravolta", "foco": ["resp"], "impacto": m2, "texto": e2,
              "acoes": [{"quem": "resp", "tipo": "facepalm", "em": m2.split()[0] if m2 != "fim" else 0.5, "dur": 1.6}],
              "expressoes": {"resp": "chocado"},
              "indicadores": [{"quem": "resp", "valor": n_mais, "em": m2, "dur": 0.8}],
              "efeitos": [{"tipo": "exclamacao", "quem": "resp", "em": "inicio"}]})
    T.append({"emocao": "surpresa", "foco": ["resp", "crianca"], "texto": e3,
              "acoes": [{"quem": "crianca", "tipo": "surpreso", "em": {"palavra": extenso(n3).split()[0], "mais": 0.25}, "dur": 1.4}],
              "expressoes": {"resp": "cansado", "crianca": "chocado"},
              "indicadores": [{"quem": "resp", "valor": n3, "em": extenso(n3).split()[0], "dur": 0.5}],
              "transformar": [{"quem": "resp", "para": "mudou", "em": extenso(n3).split()[0]}]})
    # decisão
    T.append({"cena": "quarto_noite", "emocao": "misterio", "foco": ["crianca"], "passagem_de_tempo": True,
              "texto": _fmt(r.choice(["Naquela noite, {o_K} pensou: alguém precisa salvar {o_R} dessa regra.",
                                      "Naquela noite, {o_K} pensou muito e decidiu: precisa salvar {o_R} dessa regra.",
                                      "Deitad{a_K} na cama, {o_K} pensou num plano: precisa salvar {o_R} dessa regra."]), v),
              "acoes": [{"quem": "crianca", "tipo": "pensar", "em": "pensou", "ate": "precisa"},
                        {"quem": "crianca", "tipo": "levantar", "em": "salvar"},
                        {"quem": "crianca", "tipo": "comemorar", "em": "regra", "dur": 1.0}],
              "expressoes": {"crianca": "pensativo"}, "efeitos": [{"tipo": "lampada", "quem": "crianca", "em": "regra"}]})
    # tentativas
    ts = r.sample(TENTATIVAS, 2)
    for k, (txt, gesto, a0, a1) in enumerate(ts):
        txt = ("Primeiro, " if k == 0 else "Depois, ") + _fmt(txt, v)
        tr = {"emocao": "humor", "foco": ["crianca", "resp"] if k == 0 else ["crianca"], "texto": txt,
              "acoes": [{"quem": "crianca", "tipo": gesto, "em": a0, "ate": a1}],
              "expressoes": {"crianca": "alegre", "resp": "cansado"}}
        if gesto == "careta":
            tr["acoes"].append({"quem": "crianca", "tipo": "expressao", "valor": "careta", "em": a0, "ate": a1})
        if k == 0:
            tr["cena"] = "sala"
            tr["acoes"] += [{"quem": "resp", "tipo": "olhar", "alvo": "crianca", "em": -0.5, "ate": 30},
                            {"quem": "crianca", "tipo": "olhar", "alvo": "resp", "em": -0.5, "ate": 30}]
        T.append(tr)
    T.append({"emocao": "medo", "foco": ["crianca", "resp"],
              "texto": _fmt("Aí " + "{ele_K} fingiu um tombo, e {o_R}, de susto, " + R["piora"] + ".", v),
              "acoes": [{"quem": "crianca", "tipo": "cair_sentado", "em": "tombo"},
                        {"quem": "resp", "tipo": "assustado", "em": "susto", "dur": 1.3}],
              "expressoes": {"resp": "assustado"},
              "indicadores": [{"quem": "resp", "valor": n4, "em": extenso(n4).split()[0], "dur": 0.6}],
              "efeitos": [{"tipo": "exclamacao", "quem": "resp", "em": "susto"}]})
    vk1, vk2, vk_pal = R["virada_K"]
    n_k = (k_ini + 10) if ind_tipo == "idade" else 0 if ind_tipo == "dinheiro" else 5
    v["nkt"] = extenso(n_k).capitalize()
    vk1, vk2 = _fmt(vk1, v), _fmt(vk2, v)
    T.append({"emocao": "tristeza", "foco": ["crianca"], "texto": vk1,
              "acoes": [{"quem": "crianca", "tipo": "levantar", "em": 0.3}, {"quem": "crianca", "tipo": "triste", "em": 1.2, "ate": "fim"}],
              "expressoes": {"crianca": "preocupado", "resp": "preocupado"},
              "indicadores": [{"quem": "crianca", "valor": n_k, "em": 1.0, "ate": "fim"}],
              "efeitos": [{"tipo": "suor", "quem": "crianca", "em": 1.5}]})
    T.append({"emocao": "surpresa", "foco": ["crianca"], "texto": vk2, "expressoes": {"crianca": "surpreso"},
              "transformar": [{"quem": "crianca", "para": "virada", "em": vk_pal}]})
    riso = _fmt(R["riso"], v)
    gatilho = [w.strip(".,:?!*") for w in riso.split() if "*" in w][0]
    T.append({"emocao": "reviravolta", "foco": ["resp", "crianca"], "impacto": gatilho, "texto": riso,
              "acoes": [{"quem": "resp", "tipo": "surpreso", "em": 1.0, "dur": 1.0},
                        {"quem": "resp", "tipo": "expressao", "valor": "rindo", "em": gatilho, "dur": 7},
                        {"quem": "resp", "tipo": "rir", "em": gatilho, "dur": 5}],
              "expressoes": {"crianca": "envergonhado"}})
    # 3 valores de volta, do pior até o inicial (a regra pode fixar os números que o texto diz)
    alvo_vals = R.get("volta_vals") or [int(round((n4 + (n0 - n4) * f) / 10.0)) * 10 for f in (0.35, 0.7)] + [n0]
    v.update(v1t=extenso(alvo_vals[0]), v2t=extenso(alvo_vals[1]), v3t=extenso(alvo_vals[2]))
    volta = _fmt(R["volta"], v)
    vals = [w.strip(".,:?!*").lower() for w in volta.split(":")[-1].split(",")]
    T.append({"emocao": "alegria", "foco": ["resp"], "texto": volta,
              "indicadores": [{"quem": "resp", "valor": alvo_vals[j], "em": vals[j].split()[0], "dur": 0.35 if j < 2 else 0.5} for j in range(3)],
              "transformar": [{"quem": "resp", "para": "base", "em": vals[2].split()[0]}],
              "expressoes": {"crianca": "feliz"}})
    vk = _fmt(R["volta_K"], v)
    T.append({"emocao": "emocao", "foco": ["crianca", "resp"], "texto": vk,
              "acoes": [{"quem": "resp", "tipo": "levantar", "em": "inicio"},
                        {"quem": "resp", "tipo": "andar", "para": "crianca", "distancia": 0.55, "em": 0.6},
                        {"quem": "crianca", "tipo": "rir", "em": 0.5, "dur": 1.6},
                        {"quem": "crianca", "tipo": "abracar", "com": "resp", "em": "abracaram", "dur": 4.5},
                        {"quem": "resp", "tipo": "abracar", "com": "crianca", "em": "abracaram", "dur": 4.5}],
              "expressoes": {"crianca": "alegre", "resp": "feliz"},
              "indicadores": [{"quem": "crianca", "valor": k_ini, "em": 1.2, "dur": 0.6}],
              "transformar": [{"quem": "crianca", "para": "base", "em": 1.4}]})
    T.append({"emocao": "conclusao", "foco": ["crianca", "resp"], "texto": _fmt(r.choice(R["moral"]), v),
              "expressoes": {"crianca": "feliz", "resp": "feliz"}, "efeitos": [{"tipo": "coracoes", "quem": "resp", "em": 0.5}]})
    ftxt = _fmt(ftxt, v)
    T.append({"cena": "quarto", "emocao": "humor", "foco": ["crianca"], "texto": ftxt,
              "acoes": [{"quem": "crianca", "tipo": "abrir", "objeto": "criado_mudo", "em": 0.4},
                        {"quem": "crianca", "tipo": "pegar", "objeto": "guardado", "em": fpal},
                        {"quem": "crianca", "tipo": "virar", "para": 0, "em": {"palavra": fpal, "mais": 0.6}},
                        {"quem": "crianca", "tipo": "mostrar", "em": {"palavra": fpal, "mais": 0.6}, "dur": 5},
                        {"quem": "crianca", "tipo": "olhar", "alvo": "camera", "em": "pra", "dur": 3},
                        {"quem": "crianca", "tipo": "expressao", "valor": "piscando", "em": "emergencias", "dur": 2}],
              "expressoes": {"crianca": "esperto"}, "efeitos": [{"tipo": "brilhos", "quem": "crianca", "em": "emergencias"}],
              "planos": [{"tipo": "medio", "mov": "push", "sujeitos": ["crianca"]},
                         {"em": fpal, "tipo": "plongee", "mov": "push", "sujeitos": ["crianca"]},
                         {"em": "pra", "tipo": "close", "mov": "push", "sujeitos": ["crianca"], "angulo": 0}]})
    titulo = {"preocupacao_idade": "A cidade onde preocupação envelhece", "reclamar_dinheiro": "A cidade onde reclamar custa caro",
              "celular_felicidade": "A cidade onde o celular apaga as cores"}[nome_regra]
    chaves = sorted({w.strip(".,:?!*").lower() for tr in T for w in tr["texto"].split() if "*" in w})
    return {"nome": f"{nome_regra}_{semente}", "titulo": titulo, "familia": familia, "regra": nome_regra, "semente": semente,
            "narracao": {"fonte": "edge", "voz": "pt-BR-AntonioNeural", "velocidade": "+14%"}, "musica": {"semente": semente},
            "palavras_chave": chaves, "elenco": elenco, "indicadores": indicadores, "cenas": cenas, "trechos": T}


def conferir(h: dict) -> list[str]:
    """Monta o storyboard com uma narração FALSA (tempo uniforme) para pegar âncora inválida, ator fora de cena etc.
    Devolve a lista de erros (vazia = ok). Não precisa de voz nem de renderer."""
    from . import diretor, historia, validacao
    from .narracao import tokens
    historia.validar(h)
    palavras, t = [], 0.3
    for tr in h["trechos"]:
        for w in tokens(tr["texto"]):
            palavras.append({"texto": w, "t0": round(t, 3), "t1": round(t + 0.3, 3)})
            t += 0.39
        t += 0.4
    narr = {"duracao": t, "palavras": palavras, "arquivo": "", "fonte": "teste"}
    try:
        sb = diretor.montar(copy.deepcopy(h), narr)
    except Exception as ex:  # âncora que não existe, ator fora de cena...
        return [str(ex)]
    return validacao.storyboard(sb)["erros"]
