"""Testes do módulo Roblox Cinematic Stories (sem rede, sem renderer: só a parte Python).

    python3 -m unittest discover -s tests
"""
import copy
import json
import math
import os
import sys
import tempfile
import unittest

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, RAIZ)

from roblox_cinematic_stories import diretor, gerador, historia, legendas, narracao, validacao  # noqa: E402
from roblox_cinematic_stories import parametros as PAR  # noqa: E402

DEMO = os.path.join(RAIZ, "roblox_cinematic_stories", "historias", "cidade_preocupacao.json")


def narracao_falsa(h, passo=0.39, pausa=0.4):
    """Tempo uniforme por palavra (o que a voz faria, sem chamar a voz)."""
    palavras, t = [], 0.3
    for tr in h["trechos"]:
        for w in narracao.tokens(tr["texto"]):
            palavras.append({"texto": w, "t0": round(t, 3), "t1": round(t + passo * 0.8, 3)})
            t += passo
        t += pausa
    return {"duracao": t, "palavras": palavras, "arquivo": "", "fonte": "teste"}


class Legendas(unittest.TestCase):
    def setUp(self):
        textos = "Nessa cidade, a sua idade não *depende* de quando você nasceu. Tem 35 anos.".split()
        self.p = [{"texto": w, "t0": i * 0.4, "t1": i * 0.4 + 0.3} for i, w in enumerate(textos)]

    def test_poucas_palavras_e_sincronia(self):
        gs = legendas.agrupar(self.p)
        for g in gs:
            self.assertLessEqual(len(g["palavras"]), PAR.LEGENDA_MAX_PALAVRAS)
            self.assertAlmostEqual(g["t0"], g["palavras"][0]["t0"])        # entra junto com a palavra
            self.assertLessEqual(sum(len(p["texto"]) for p in g["palavras"]), PAR.LEGENDA_MAX_CARACTERES + 2)
        self.assertEqual(sum(len(g["palavras"]) for g in gs), len(self.p))   # nenhuma palavra perdida

    def test_destaques(self):
        gs = legendas.agrupar(self.p, ["idade"])
        dest = {p["texto"].strip(".,*").lower() for g in gs for p in g["palavras"] if p["destaque"]}
        self.assertIn("depende", dest)      # *asterisco*
        self.assertIn("35", dest)           # número
        self.assertIn("idade", dest)        # palavra-chave da história

    def test_destaque_abre_o_grupo(self):
        # a palavra destacada "salta": é sempre a primeira do seu grupo (uma curta pode levar a seguinte: "35 ANOS")
        for g in legendas.agrupar(self.p):
            for k, p in enumerate(g["palavras"]):
                if p["destaque"]:
                    self.assertEqual(k, 0)


class Ancoras(unittest.TestCase):
    def setUp(self):
        self.tr = {"texto": "Luz, mais um. Aluguel, mais três.", "_t0": 10.0, "_t1": 12.4,
                   "_palavras": [{"texto": w, "t0": 10.0 + i * 0.4, "t1": 10.3 + i * 0.4} for i, w in enumerate("Luz, mais um. Aluguel, mais três.".split())]}

    def test_formas(self):
        a = historia.ancora
        self.assertAlmostEqual(a(self.tr, 0.5), 10.5)
        self.assertAlmostEqual(a(self.tr, "inicio"), 10.0)
        self.assertAlmostEqual(a(self.tr, "fim"), 12.4)
        self.assertAlmostEqual(a(self.tr, "aluguel"), 11.2)
        self.assertAlmostEqual(a(self.tr, "mais tres"), 11.6)              # frase, sem acento
        self.assertAlmostEqual(a(self.tr, {"palavra": "mais um", "ponto": "fim", "mais": 0.1}), 10.8 + 0.3 + 0.1)

    def test_palavra_inexistente(self):
        with self.assertRaises(historia.ErroHistoria):
            historia.ancora(self.tr, "sessenta")


class Alinhamento(unittest.TestCase):
    def test_voz_diz_diferente_do_roteiro(self):
        roteiro = "Ele tinha 35 anos e um *bigode*.".split()
        ouvidas = [{"texto": w, "t0": i * 0.3, "t1": i * 0.3 + 0.25} for i, w in enumerate("ele tinha trinta e cinco anos e um bigode".split())]
        al = narracao.alinhar(roteiro, ouvidas, 3.0)
        self.assertEqual([p["texto"] for p in al], roteiro)                # o texto da legenda é o do roteiro
        self.assertAlmostEqual(al[-1]["t0"], ouvidas[-1]["t0"])           # o tempo é o do áudio
        self.assertTrue(all(b["t0"] >= a["t0"] for a, b in zip(al, al[1:])))
        self.assertLessEqual(al[2]["t0"], ouvidas[3]["t0"])               # "35" cobre "trinta e cinco"


class DiretorDemo(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.h = historia.carregar(DEMO)
        cls.narr = narracao_falsa(cls.h)
        cls.sb = diretor.montar(copy.deepcopy(cls.h), cls.narr)

    def test_planos_cobrem_o_video(self):
        pl = self.sb["planos"]
        self.assertEqual(pl[0]["t0"], 0.0)
        self.assertAlmostEqual(pl[-1]["t1"], self.sb["meta"]["duracao"])
        for a, b in zip(pl, pl[1:]):
            self.assertAlmostEqual(a["t1"], b["t0"])
            self.assertGreaterEqual(a["t1"] - a["t0"], 0.4)

    def test_ritmo_parecido_com_a_referencia(self):
        d = [p["t1"] - p["t0"] for p in self.sb["planos"]]
        self.assertLess(abs(sum(d) / len(d) - PAR.PLANO_MEDIO), 0.7)
        self.assertLessEqual(max(d), PAR.PLANO_MAX + 0.6)

    def test_cortes_antes_das_palavras(self):
        inicios = [p["t0"] for p in self.narr["palavras"]]
        for p in self.sb["planos"][1:]:
            self.assertTrue(any(abs(p["t0"] - (w - PAR.CORTE_ANTES_DA_PALAVRA)) < 0.32 for w in inicios), p)

    def test_toda_transformacao_tem_puf(self):
        for s in self.sb["sequencias"]:
            for a in s["acoes"]:
                if a["tipo"] == "transformar":
                    self.assertTrue(any(e["tipo"] == "puf" and e["quem"] == a["quem"] and 0 <= a["t0"] - e["t"] < 0.5 for e in s["efeitos"]))

    def test_estado_atravessa_as_cenas(self):
        # o pai vira "velho" na cozinha e entra assim na sala; o número continua de onde parou
        seqs = {s["nome"]: s for s in self.sb["sequencias"]}
        self.assertEqual(seqs["sala"]["atores"]["pai"]["variante"], "velho")
        ind = next(i for i in seqs["sala"]["indicadores"] if i["quem"] == "pai")
        self.assertEqual(ind["valores"][0][1], 60)

    def test_validacao_sem_erros(self):
        v = validacao.storyboard(self.sb)
        self.assertEqual(v["erros"], [])

    def test_validacao_pega_erro(self):
        sb = copy.deepcopy(self.sb)
        sb["sequencias"][0]["efeitos"] = [e for e in sb["sequencias"][0]["efeitos"] if e["tipo"] != "puf"]
        sb["sequencias"][0]["acoes"].append({"quem": "gerente", "tipo": "voar", "t0": 1.0})
        erros = " | ".join(validacao.storyboard(sb)["erros"])
        self.assertIn("sem PUF", erros)
        self.assertIn("voar", erros)

    def test_validacao_do_render(self):
        rel = [{"t": 1.0, "tipo": "pe_deslizando", "quem": "davi"}] * 5 + [{"t": 2.0, "tipo": "camera_parada_longa"}]
        v = validacao.render(rel, 30)
        self.assertTrue(any("pe_deslizando" in e for e in v["erros"]))
        self.assertTrue(any("camera_parada_longa" in a for a in v["avisos"]))


class Gerador(unittest.TestCase):
    def test_historias_validas_e_variadas(self):
        regras, nomes, textos = set(), set(), set()
        for s in range(1, 31):
            h = gerador.gerar("cidade_regra", s)
            self.assertEqual(gerador.conferir(h), [], f"semente {s}")
            regras.add(h["regra"]); nomes.add(h["elenco"]["crianca"]["nome"])
            texto = " ".join(t["texto"] for t in h["trechos"])
            textos.add(texto)
            n = len(texto.split())
            self.assertTrue(150 <= n <= 240, f"semente {s}: {n} palavras")
            self.assertTrue(texto.startswith("Nessa cidade"))
        self.assertEqual(regras, set(gerador.REGRAS))
        self.assertGreater(len(nomes), 6)
        self.assertEqual(len(textos), 30)                                  # nenhuma repetida

    def test_mesma_semente_mesma_historia(self):
        self.assertEqual(gerador.gerar("cidade_regra", 4), gerador.gerar("cidade_regra", 4))

    def test_extenso(self):
        self.assertEqual(gerador.extenso(65), "sessenta e cinco")
        self.assertEqual(gerador.extenso(200), "duzentos")
        self.assertEqual(gerador.extenso(1000), "mil")
        self.assertEqual(gerador.extenso(9000), "nove mil")


class Audio(unittest.TestCase):
    def test_trilha_e_efeitos(self):
        import numpy as np
        from roblox_cinematic_stories import sfx, trilha
        mix = trilha.compor([(0, 3, "misterio"), (3, 6, "alegre")], 6.0, 94, 1, [3.0])
        self.assertEqual(mix.ndim, 2)
        self.assertAlmostEqual(len(mix) / trilha.TAXA if hasattr(trilha, "TAXA") else len(mix) / 48000, 6.0, delta=0.6)
        self.assertFalse(np.isnan(mix).any())
        self.assertLessEqual(float(np.abs(mix).max()), 1.0)
        with tempfile.TemporaryDirectory() as d:
            ev = [{"tipo": "passo", "t": 0.5, "superficie": "madeira"}, {"tipo": "puf", "t": 1.0},
                  {"tipo": "contador", "t": 1.5, "dir": 1, "ultimo": True}, {"tipo": "corte", "t": 2.0, "transicao": "chicote"}]
            arq, cont = sfx.cama(ev, 3.0, os.path.join(d, "fx.wav"))
            self.assertTrue(os.path.getsize(arq) > 1000)
            self.assertEqual(cont["passo"], 1)


class Dialogo(unittest.TestCase):
    """Diálogo multivoz: legendas por fala, figurantes, interfaces, aparecer com PUF, tela final."""

    def historia(self):
        return {
            "nome": "teste_dialogo", "titulo": "t", "narracao": {"voz": "pt-BR-AntonioNeural"},
            "vozes": {"lucas": {"voz": "en-US-BrianMultilingualNeural"}, "sistema": {"voz": "en-US-AvaMultilingualNeural", "efeito": "digital"},
                      "mae": {"voz": "pt-BR-FranciscaNeural"}},
            "final": {"texto": "CONTINUA...", "pausa": 0.2, "dur": 2.0},
            "elenco": {"lucas": {"idade": "adolescente"}, "mae": {"idade": "adulto"}},
            "indicadores": {"lucas": {"tipo": "contador", "inicial": "?"}, "mae": {"tipo": "contador", "inicial": 9}},
            "cenas": {"rua": {"cenario": "rua", "atores": {"lucas": {"inicio": {"pos": [0, -4]}}, "mae": {"inicio": {"pos": [1, -4]}, "visivel": [[-1, 0]]}},
                              "figurantes": {"n": 4, "semente": 2, "parados": [[5, -4, 90]], "faixas": [[[-10, 4], [10, 4]]],
                                             "indicador": {"tipo": "contador", "valores": [3, 7, 9, 11]}}}},
            "trechos": [
                {"cena": "rua", "texto": "Nessa cidade todo mundo tinha um número.", "emocao": "gancho"},
                {"fala": "lucas", "texto": "Eu recebi infinito!", "emocao": "humor",
                 "indicadores": [{"quem": "lucas", "valor": "∞", "em": "recebi", "sorteio": True, "dur": 1.0}],
                 "figurantes": [{"tipo": "comemorar", "em": "infinito", "dur": 1.0}]},
                {"fala": "sistema", "texto": "Você desbloqueou uma habilidade.", "legenda": False,
                 "interfaces": [{"tipo": "painel", "em": "inicio", "ate": "fim", "titulo": "X", "sincronizar": True}],
                 "aparecer": [{"id": "mae", "em": "habilidade"}]},
                {"fala": "mae", "texto": "Que foi, menino?"},
            ]}

    def montar(self):
        h = self.historia()
        narr = narracao_falsa(h)
        k, falas = 0, []
        for i, tr in enumerate(h["trechos"]):
            n = len(narracao.tokens(tr["texto"]))
            ps = narr["palavras"][k:k + n]
            k += n
            if tr.get("fala"):
                falas.append({"quem": tr["fala"], "trecho": i, "t0": ps[0]["t0"], "t1": ps[-1]["t1"], "env": [0.5] * 20})
        narr["falas"] = falas
        return h, diretor.montar(h, narr)

    def test_legenda_por_fala_e_sem_sistema(self):
        h, sb = self.montar()
        textos = [" ".join(p["texto"] for p in g["palavras"]) for g in sb["legendas"]]
        self.assertFalse(any("habilidade" in t.lower() for t in textos))        # fala do sistema: só na interface
        sist = h["trechos"][2]["_palavras"]
        for g in sb["legendas"]:                                                 # nenhum grupo junta duas falas
            self.assertLessEqual(len({p.get("bloco") for p in g["palavras"]} - {None}), 1) if "bloco" in g["palavras"][0] else None
        self.assertTrue(all(g["t0"] < sist[0]["t0"] or g["t0"] >= sist[-1]["t1"] for g in sb["legendas"]))

    def test_grupos_nao_misturam_blocos(self):
        pal = [{"texto": "Oi", "t0": 0.0, "t1": 0.2, "bloco": 0}, {"texto": "mãe", "t0": 0.25, "t1": 0.4, "bloco": 1}]
        self.assertEqual(len(legendas.agrupar(pal)), 2)

    def test_figurantes_e_reacoes(self):
        h, sb = self.montar()
        s = sb["sequencias"][0]
        figs = [a for a, d in s["atores"].items() if d.get("figurante")]
        self.assertEqual(len(figs), 4)
        self.assertTrue(all(f in h["elenco"] for f in figs))
        self.assertEqual(sum(1 for a in s["acoes"] if a["tipo"] == "comemorar" and a["quem"] in figs), 4)
        self.assertEqual({i["quem"] for i in s["indicadores"]} >= set(figs), True)
        # a câmera não escolhe figurante como protagonista
        self.assertFalse(any(set(p["sujeitos"]) & set(figs) for p in sb["planos"]))
        # quem anda tem faixa para a cena inteira (não chega ao fim e não tromba no da frente)
        for a in s["acoes"]:
            if a["tipo"] == "andar" and a["quem"] in figs:
                x0, z0 = s["atores"][a["quem"]]["inicio"]["pos"]
                self.assertGreater(math.hypot(a["para"][0] - x0, a["para"][1] - z0), a["vel"] * (s["t1"] - s["t0"]))

    def test_interface_aparecer_sorteio_final(self):
        h, sb = self.montar()
        s = sb["sequencias"][0]
        painel = s["interfaces"][0]
        self.assertEqual(len(painel["palavras"]), len(painel["texto"].split()))
        self.assertEqual(s["atores"]["mae"]["visivel"][0][0], round(historia.ancora(h["trechos"][2], "habilidade"), 3))
        self.assertTrue(any(e["tipo"] == "puf" and e.get("quem") == "mae" for e in s["efeitos"]))
        luc = next(i for i in s["indicadores"] if i["quem"] == "lucas")
        self.assertTrue(luc["valores"][-1][3]["sorteio"])
        fin = sb["meta"]["final"]
        self.assertAlmostEqual(sb["planos"][-1]["t1"], fin["t0"], places=3)
        self.assertAlmostEqual(sb["meta"]["duracao"], fin["t0"] + 2.0, places=3)
        self.assertEqual(validacao.storyboard(sb)["erros"], [])

    def test_prefixo_das_vozes_multilingues(self):
        from roblox_cinematic_stories import dialogo
        h = self.historia()
        self.assertEqual(dialogo.voz_da_fala(h, h["trechos"][1])["prefixo"], dialogo.PREFIXO_MULTI)
        self.assertIsNone(dialogo.voz_da_fala(h, h["trechos"][3])["prefixo"])          # voz pt-BR não precisa
        self.assertIsNone(dialogo.voz_da_fala(h, {**h["trechos"][1], "prefixo": None})["prefixo"])
        v = dialogo.voz_da_fala(h, {"fala": "lucas", "texto": "MÃE! VEM AQUI!"})
        self.assertTrue(v["ganho"] > 0 and v["tom"] != "+0Hz")                          # grito ganha ênfase

    def test_trilha_corte_seco_e_efeitos_novos(self):
        import numpy as np
        from roblox_cinematic_stories import sfx, trilha
        mix = trilha.compor([(0, 4, "comico"), (4, 8, "tensao")], 8.0, 94, 2, [], corte_seco=True)
        self.assertEqual(len(mix), int(8.0 * trilha.TAXA))
        self.assertLess(float(np.abs(mix[-5:]).max()), 0.01)
        with tempfile.TemporaryDirectory() as d:
            ev = [{"tipo": "sorteio", "t": 0.2}, {"tipo": "revelacao", "t": 1.0}, {"tipo": "interface", "t": 1.5, "estilo": "notificacao", "icone": "dinheiro"},
                  {"tipo": "interface", "t": 2.0, "estilo": "painel"}, {"tipo": "interface", "t": 2.5, "estilo": "alerta"},
                  {"tipo": "final", "t": 3.0}, {"tipo": "som", "t": 0.5, "som": "buzina"}]
            arq, cont = sfx.cama(ev, 6.5, os.path.join(d, "fx.wav"))
            self.assertEqual(cont["interface"], 3)
            self.assertTrue(os.path.getsize(arq) > 1000)


if __name__ == "__main__":
    unittest.main()
