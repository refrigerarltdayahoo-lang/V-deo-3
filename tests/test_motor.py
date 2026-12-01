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


if __name__ == "__main__":
    unittest.main()
