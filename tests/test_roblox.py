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


if __name__ == "__main__":
    unittest.main()
