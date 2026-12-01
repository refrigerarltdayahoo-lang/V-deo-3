"""Testes do motor de edição. Rode com:  python3 -m unittest discover -s tests -v

Gera mídias sintéticas com o ffmpeg (barras de cor e tons), então não depende
dos vídeos do canal. Usa resolução pequena para ser rápido.
"""

from __future__ import annotations

import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, RAIZ)

from motor_edicao import ErroProjeto, carregar, renderizar  # noqa: E402
from motor_edicao.ferramentas import linha_do_tempo, trechos_com_som  # noqa: E402
from motor_edicao.legendas import gerar_ass, ler_srt  # noqa: E402
from motor_edicao.midia import sondar  # noqa: E402
from motor_edicao.util import cor_ass, tempo  # noqa: E402


def ff(*args):
    subprocess.run(["ffmpeg", "-hide_banner", "-v", "error", "-y", *args], check=True)


class TestMotor(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.dir = tempfile.mkdtemp(prefix="teste_motor_")
        d = cls.dir
        ff("-f", "lavfi", "-i", "testsrc2=s=640x360:r=30:d=6", "-f", "lavfi", "-i", "sine=f=440:d=6",
           "-c:v", "libx264", "-preset", "ultrafast", "-c:a", "aac", "-shortest", f"{d}/horiz.mp4")
        ff("-f", "lavfi", "-i", "smptebars=s=360x640:r=25:d=4", "-c:v", "libx264", "-preset", "ultrafast",
           f"{d}/vertical_sem_audio.mp4")
        ff("-f", "lavfi", "-i", "sine=f=220:d=3", f"{d}/musica.wav")
        ff("-f", "lavfi", "-i", "sine=f=880:d=1.5", f"{d}/voz.wav")
        ff("-f", "lavfi", "-i", "color=c=orange:s=400x400:d=1", "-frames:v", "1", f"{d}/foto.png")
        ff("-f", "lavfi", "-i", "sine=f=300:d=8",
           "-af", "volume='if(between(t,1,2.5)+between(t,5,6.5),1,0)':eval=frame", f"{d}/fala.wav")
        with open(f"{d}/legendas.srt", "w", encoding="utf-8") as f:
            f.write("1\n00:00:00,500 --> 00:00:02,000\nOlá <i>mundo</i>\n\n"
                    "2\n00:00:02,200 --> 00:00:03,900\nSegunda linha\ncom quebra\n")

    @classmethod
    def tearDownClass(cls):
        shutil.rmtree(cls.dir, ignore_errors=True)

    def projeto(self, dados, nome="p.json"):
        caminho = os.path.join(self.dir, nome)
        dados.setdefault("saida", {}).update({"largura": 270, "altura": 480, "qualidade": "rascunho"})
        with open(caminho, "w", encoding="utf-8") as f:
            json.dump(dados, f)
        return carregar(caminho)

    def render(self, projeto, **kw):
        return renderizar(projeto, silencioso=True, **kw)

    # ------------------------------------------------------------------ utilidades
    def test_tempo(self):
        self.assertEqual(tempo("1:23.5"), 83.5)
        self.assertEqual(tempo("00:01:02,5"), 62.5)
        self.assertEqual(tempo(7), 7.0)
        self.assertEqual(tempo("12s"), 12.0)
        with self.assertRaises(ErroProjeto):
            tempo("abc")

    def test_cor_ass(self):
        self.assertEqual(cor_ass("#FF0000"), "&H000000FF")
        self.assertEqual(cor_ass("#00000080"), "&H7F000000")
        self.assertEqual(cor_ass("amarelo"), "&H0000E0FF")

    def test_srt(self):
        itens = ler_srt(os.path.join(self.dir, "legendas.srt"))
        self.assertEqual(len(itens), 2)
        self.assertEqual(itens[0], (0.5, 2.0, "Olá mundo"))
        self.assertEqual(itens[1][2], "Segunda linha\ncom quebra")

    # ------------------------------------------------------------------ duração exata
    def test_duracao_com_transicoes_e_velocidade(self):
        p = self.projeto({"clipes": [
            {"arquivo": "horiz.mp4", "inicio": 1, "fim": 3, "transicao": {"tipo": "dissolver", "duracao": 0.5}},
            {"arquivo": "horiz.mp4", "inicio": 0, "fim": 4, "velocidade": 2},
            {"arquivo": "foto.png", "duracao": 1.5, "transicao": "flash"},
            {"arquivo": "vertical_sem_audio.mp4", "fim": 1, "congelar": 0.5},
        ]})
        # 2 - 0.5 + 2 + 1.5 - 0.2 + 1.5
        self.assertAlmostEqual(p.duracao, 6.3, places=6)
        linha = linha_do_tempo(p)
        self.assertAlmostEqual(linha[1]["inicio"], 1.5)
        saida = self.render(p)
        info = sondar(saida)
        self.assertAlmostEqual(info.duracao, 6.3, delta=0.05)
        self.assertEqual((info.largura, info.altura), (270, 480))
        self.assertTrue(info.tem_audio)

    def test_muitos_cortes_sem_dessincronizar(self):
        # 30 pedacinhos de 0.11 s: cada um é arredondado para quadros inteiros, sem acumular erro
        clipes = [{"arquivo": "horiz.mp4", "inicio": 0.1 * k, "fim": 0.1 * k + 0.11} for k in range(30)]
        p = self.projeto({"clipes": clipes})
        saida = self.render(p)
        r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=codec_type,duration",
                            "-of", "json", saida], capture_output=True, text=True)
        duracoes = {s["codec_type"]: float(s["duration"]) for s in json.loads(r.stdout)["streams"]}
        self.assertAlmostEqual(duracoes["video"], p.duracao, delta=0.04)
        self.assertAlmostEqual(duracoes["audio"], duracoes["video"], delta=0.05)

    # ------------------------------------------------------------------ recursos
    def test_tudo_junto(self):
        p = self.projeto({
            "saida": {"formato": "vertical"},
            "clipes": [
                {"arquivo": "horiz.mp4", "fim": 2, "enquadrar": "caber_desfocado",
                 "transicao": "deslizar_cima"},
                {"arquivo": "horiz.mp4", "inicio": 2, "fim": 4, "zoom": {"de": 1, "para": 1.3},
                 "filtro": ["preto_e_branco", "vinheta"], "cor": {"contraste": 1.2}, "reverso": True},
                {"arquivo": "foto.png", "duracao": 1, "enquadrar": "caber", "girar": 90, "espelhar": True,
                 "fade": 0.2},
                {"arquivo": "vertical_sem_audio.mp4", "recorte": [0.25, 0, 0.5, 1], "ancora": "topo"},
            ],
            "audios": [
                {"arquivo": "musica.wav", "tipo": "musica", "volume": 0.3, "repetir": True, "fade_saida": 1},
                {"arquivo": "voz.wav", "tipo": "voz", "em": 1},
                {"arquivo": "voz.wav", "tipo": "efeito", "em": 3, "volume": 0.5},
            ],
            "sobreposicoes": [
                {"arquivo": "foto.png", "posicao": "topo-direita", "largura": 60, "redondo": True, "fade": 0.2},
                {"arquivo": "horiz.mp4", "posicao": [0.5, 0.8], "largura": 0.5, "em": 1, "ate": 3, "volume": 0.5},
            ],
            "textos": [
                {"texto": "TÍTULO {com chaves}", "ate": 2, "posicao": "topo", "animacao": "pop"},
                {"texto": "com caixa", "em": 1, "caixa": "#000000AA", "animacao": "subir"},
                {"texto": "digitando", "em": 2, "ate": 4, "animacao": "digitar"},
            ],
            "legendas": {"arquivo_srt": "legendas.srt",
                         "itens": [{"em": 4, "ate": 5.5, "texto": "uma fala bem longa aqui, viu?"}]},
        })
        saida = self.render(p, previa=True)
        self.assertTrue(saida.endswith("_previa.mp4"))
        self.assertAlmostEqual(sondar(saida).duracao, p.duracao, delta=0.05)

    def test_legenda_palavra_por_palavra(self):
        p = self.projeto({
            "clipes": [{"arquivo": "horiz.mp4"}],
            "legendas": {"itens": [{"em": 0, "ate": 3, "texto": "um dois três quatro"}],
                         "estilo": {"max_palavras": 2}},
        })
        ass = gerar_ass(p)
        dialogos = [l for l in ass.splitlines() if l.startswith("Dialogue")]
        self.assertEqual(len(dialogos), 4)               # uma linha por palavra destacada
        limpo = dialogos[0].replace(r"{\1c&H00E0FF&}", "").replace(r"{\1c&HFFFFFF&}", "").replace(r"\N", " ")
        self.assertIn("UM DOIS", limpo)
        self.assertNotIn("TRÊS", limpo)
        self.assertIn(r"\1c&H00E0FF&", dialogos[0])      # destaque amarelo

    def test_trecho(self):
        p = self.projeto({"clipes": [{"arquivo": "horiz.mp4"}]})
        saida = self.render(p, arquivo=os.path.join(self.dir, "trecho.mp4"), de=2, ate=3.5)
        self.assertAlmostEqual(sondar(saida).duracao, 1.5, delta=0.1)

    # ------------------------------------------------------------------ silêncios
    def test_trechos_com_som(self):
        trechos = trechos_com_som(os.path.join(self.dir, "fala.wav"), margem=0.1)
        self.assertEqual(len(trechos), 2)
        self.assertAlmostEqual(trechos[0][0], 0.9, delta=0.08)
        self.assertAlmostEqual(trechos[0][1], 2.6, delta=0.08)
        self.assertAlmostEqual(trechos[1][0], 4.9, delta=0.08)

    # ------------------------------------------------------------------ erros amigáveis
    def test_erros(self):
        casos = [
            ({"clipes": []}, "pelo menos um clipe"),
            ({"clipes": [{"arquivo": "nao_existe.mp4"}]}, "não encontrado"),
            ({"clipes": [{"arquivo": "horiz.mp4", "inicio": 3, "fim": 2}]}, "depois do início"),
            ({"clipes": [{"arquivo": "horiz.mp4", "transicao": "explodir"}, {"arquivo": "horiz.mp4"}]}, "não existe"),
            ({"clipes": [{"arquivo": "horiz.mp4", "fim": 1, "transicao": {"duracao": 2}},
                         {"arquivo": "horiz.mp4"}]}, "longa demais"),
            ({"clipes": [{"arquivo": "horiz.mp4"}], "textos": [{"texto": "x", "cor": "#12"}]}, "cor inválida"),
            ({"clipes": [{"arquivo": "horiz.mp4"}], "saida": {"formato": "cinema"}}, "não existe"),
        ]
        for dados, trecho in casos:
            with self.subTest(trecho=trecho):
                with self.assertRaises(ErroProjeto) as ctx:
                    self.projeto(dados)
                self.assertIn(trecho, str(ctx.exception))


    # ------------------------------------------------------------------ montagem editável
    def test_ancora_acompanha_o_clipe(self):
        base = {"clipes": [{"rotulo": "A", "arquivo": "horiz.mp4", "fim": 2},
                           {"rotulo": "B", "arquivo": "horiz.mp4", "inicio": 2, "fim": 4}],
                "textos": [{"texto": "oi", "em": {"clipe": "B", "mais": 0.5},
                            "ate": {"clipe": "B", "ponto": "fim"}}]}
        p = self.projeto(json.loads(json.dumps(base)), "ancora1.json")
        self.assertAlmostEqual(p.textos[0].em, 2.5, places=2)
        base["clipes"][0]["segurar"] = 1          # "segura esse plano por mais um segundo"
        p = self.projeto(base, "ancora2.json")
        self.assertAlmostEqual(p.textos[0].em, 3.5, places=2)
        self.assertAlmostEqual(p.textos[0].ate, 5.0, places=2)

    def test_volume_por_trecho(self):
        import numpy as np
        p = self.projeto({"saida": {"normalizar_audio": False},
                          "clipes": [{"arquivo": "vertical_sem_audio.mp4", "fim": 4}],
                          "audios": [{"arquivo": "musica.wav", "volume": 0.5, "repetir": True,
                                      "trechos": [{"em": 1.5, "ate": 2.5, "volume": 0.05}]}]})
        saida = self.render(p)
        pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", saida, "-ac", "1", "-ar", "48000", "-f", "f32le", "-"],
                             capture_output=True).stdout
        a = np.frombuffer(pcm, np.float32)
        nivel = lambda x, y: 20 * np.log10(np.sqrt(np.mean(a[int(x * 48000):int(y * 48000)] ** 2)) + 1e-9)
        self.assertGreater(nivel(0.5, 1.0) - nivel(1.8, 2.2), 15)   # música abaixou ~20 dB no trecho
        self.assertLess(abs(nivel(0.5, 1.0) - nivel(3.0, 3.5)), 1.5)

    def test_efeitos_e_sons(self):
        from motor_edicao.sons import arquivo_som
        som = arquivo_som("grave", {}, "teste")
        self.assertAlmostEqual(sondar(som).duracao, 1.8, delta=0.05)
        p = self.projeto({"clipes": [{"arquivo": "horiz.mp4", "fim": 3}],
                          "efeitos": [{"tipo": "buraco_negro", "em": 0.3, "de": [0.5, 0.5], "para": [0.7, 0.2],
                                       "engolir": {"em": 1.0, "duracao": 0.5},
                                       "devolver": {"em": 1.8, "duracao": 0.5}},
                                      {"tipo": "tremor", "em": 0.3, "duracao": 0.4},
                                      {"tipo": "flash", "em": 2.5}],
                          "audios": [{"som": "grave", "em": 0.3}, {"som": "sugar", "em": 1.0, "duracao": 0.5}]})
        saida = self.render(p)
        self.assertAlmostEqual(sondar(saida).duracao, 3.0, delta=0.05)

    def test_ajuste_de_corte_prefere_fim_de_frase(self):
        from motor_edicao.fala import MapaFala
        from motor_edicao.transcricao import Palavra
        m = MapaFala("x", 10.0, voz=[(1.0, 2.4), (2.6, 3.0), (3.15, 5.0)],
                     palavras=[Palavra("Somos", 1.0, 1.5), Palavra("três!", 1.5, 2.4),
                               Palavra("Leo,", 2.6, 3.0), Palavra("você", 3.15, 3.5), Palavra("vem.", 3.5, 5.0)])
        t, motivo = m.ajustar_corte(2.8, "fim")            # dentro do "Leo,"
        self.assertIsNotNone(motivo)
        self.assertLess(t, 2.6)                             # termina depois de "três!", não com "Leo," solto
        self.assertEqual(m.ajustar_corte(2.5, "fim"), (2.5, None))   # já está na pausa

    def test_agrupamento_de_legenda(self):
        from motor_edicao.legendas import agrupar_palavras
        from motor_edicao.projeto import ESTILO_LEGENDA
        from motor_edicao.transcricao import Palavra
        texto = "apareça um buraco negro depois eu quero que você coloque o efeito final"
        palavras = [Palavra(w, 0.3 * k, 0.3 * k + 0.28) for k, w in enumerate(texto.split())]
        blocos = [it.texto for it in agrupar_palavras(palavras, dict(ESTILO_LEGENDA), {}, [], 10)]
        for b in blocos:
            self.assertNotIn(b.split()[-1], {"um", "o", "que", "eu"}, blocos)   # não termina em ligação
        self.assertTrue(all(len(b.split()) > 1 for b in blocos), blocos)        # nada sozinho piscando

    def test_ancora_na_fala(self):
        from motor_edicao import transcricao
        if not transcricao.disponivel()[0]:
            self.skipTest("transcrição não instalada")
        narr = os.path.join(self.dir, "narracao.wav")
        ff("-ss", "25.5", "-t", "3", "-i", os.path.join(RAIZ, "video_final", "portas01_final.mp4"), "-vn", narr)
        dados = {"clipes": [{"arquivo": "foto.png", "duracao": 6}],
                 "audios": [{"arquivo": "narracao.wav", "tipo": "voz", "em": 1.0}],
                 "textos": [{"texto": "!", "em": {"fala": "esconderijos"}}]}
        t1 = self.projeto(json.loads(json.dumps(dados)), "fala1.json").textos[0].em
        dados["audios"][0]["em"] = 2.0                     # a narração mudou de lugar: o texto acompanha
        t2 = self.projeto(dados, "fala2.json").textos[0].em
        self.assertAlmostEqual(t2 - t1, 1.0, delta=0.02)
        self.assertTrue(1.5 < t1 < 3.0, t1)


if __name__ == "__main__":
    unittest.main()
