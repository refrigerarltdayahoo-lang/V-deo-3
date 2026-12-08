"""Mapa de fala de cada arquivo: onde há voz (detector acústico) e quais palavras (transcrição).

Serve para:
  - não cortar palavras: os pontos de corte vão para a pausa mais próxima;
  - escolher trechos pela frase ("de_fala": "só tem dois", "ate_fala": "somos três");
  - marcar eventos na palavra falada e gerar legendas no tempo do vídeo final.

O detector de voz (Silero VAD, vem dentro do faster-whisper) manda no "tem voz aqui?";
a transcrição dá a estrutura (palavras, fim de frase). A transcrição sozinha às vezes
estica uma palavra por cima de um silêncio, então ela não decide sozinha onde cortar.
"""

from __future__ import annotations

import json
import os
import sys
from dataclasses import dataclass, field

from . import transcricao
from .transcricao import Palavra
from .util import ErroProjeto

FIM_DE_FRASE = ".!?…"
PAUSA_DE_FRASE = ",;:"


@dataclass
class MapaFala:
    arquivo: str
    duracao: float
    voz: list[tuple[float, float]]                 # regiões com voz (segundos do arquivo)
    palavras: list[Palavra] = field(default_factory=list)

    # ---------------------------------------------------------------- consultas
    def silencios(self) -> list[tuple[float, float]]:
        lacunas, t = [], 0.0
        for a, b in self.voz:
            if a > t:
                lacunas.append((t, a))
            t = max(t, b)
        if t < self.duracao:
            lacunas.append((t, self.duracao))
        return lacunas

    def tem_voz(self, t: float, folga: float = 0.0) -> bool:
        return any(a - folga < t < b + folga for a, b in self.voz)

    def palavras_confiaveis(self) -> list[Palavra]:
        """Palavras que o detector de voz confirma (corta 'palavras' inventadas no silêncio)."""
        boas = []
        for p in self.palavras:
            sobra = sum(max(0.0, min(b, p.fim) - max(a, p.inicio)) for a, b in self.voz)
            dur = max(0.01, p.fim - p.inicio)
            if p.prob >= 0.85 or sobra / dur >= 0.5 or (sobra >= 0.05 and p.prob >= 0.5):
                boas.append(p)
        return boas

    def _qualidade(self, c: float, lado: str) -> float:
        """Quanto vale cortar em c do ponto de vista da frase (positivo = bom).

        Prefere fim de frase; evita que o clipe termine com o começo solto de outra frase
        ("...somos três! Leo,") ou comece com o finalzinho da anterior.
        """
        palavras = self.palavras_confiaveis()
        if not palavras:
            return 0.0
        antes = [p for p in palavras if p.fim <= c + 0.1]
        depois = [p for p in palavras if p.inicio >= c - 0.1]

        def termina(p):
            return bool(p.texto) and p.texto[-1] in FIM_DE_FRASE

        if not antes or termina(antes[-1]):
            return 0.3
        if lado == "fim":
            soltas = 0
            for p in reversed(antes):
                if termina(p):
                    break
                soltas += 1
            else:
                soltas = 99
        else:
            soltas = 99
            for k, p in enumerate(depois, 1):
                if termina(p):
                    soltas = k
                    break
        if soltas <= 2:
            return -0.35
        return 0.12 if antes[-1].texto[-1] in PAUSA_DE_FRASE else 0.0

    # ---------------------------------------------------------------- cortes
    def ajustar_corte(self, t: float, lado: str, limite: float = 0.9,
                      minimo: float | None = None, maximo: float | None = None) -> tuple[float, str | None]:
        """Leva o ponto de corte para uma pausa. lado = 'inicio' ou 'fim' do clipe.

        Devolve (tempo, motivo) — motivo é None quando não precisou mexer.
        """
        respiro_antes, respiro_depois = (0.03, 0.06) if lado == "inicio" else (0.06, 0.03)
        for g0, g1 in self.silencios():
            if g0 + (0 if g0 == 0 else respiro_antes) <= t <= g1 - (0 if g1 >= self.duracao else respiro_depois):
                return t, None
        candidatos = []
        for g0, g1 in self.silencios():
            largura = g1 - g0
            if lado == "fim":
                c = g0 + min(0.12, largura / 2) if g0 > 0 else g0
            else:
                c = g1 - min(0.10, largura / 2) if g1 < self.duracao else g1
            if minimo is not None and c < minimo:
                continue
            if maximo is not None and c > maximo:
                continue
            custo = abs(c - t) - self._qualidade(c, lado) + (0.15 if largura < 0.08 else 0.0)
            if abs(c - t) <= limite:
                candidatos.append((custo, c))
        if not candidatos:
            return t, f"corte em {t:.2f}s cai dentro da fala e não há pausa a menos de {limite:.1f}s"
        _, c = min(candidatos)
        return round(c, 3), f"{t:.2f}s → {c:.2f}s (pausa da fala)"

    def trecho_da_frase(self, frase: str, depois_de: float = -1.0, ocorrencia: int = 1,
                        ate_frase: str | None = None) -> tuple[float, float, str]:
        """Início e fim (com respiro) da frase falada; devolve também o texto encontrado."""
        palavras = self.palavras
        achado = transcricao.achar_frase(palavras, frase, depois_de, ocorrencia)
        if achado is None:
            raise ErroProjeto(f"não achei a fala {frase!r} em {os.path.basename(self.arquivo)}. "
                              f"Veja a transcrição com: python3 -m motor_edicao transcrever {self.arquivo}")
        i, j = achado
        if ate_frase:
            fim = transcricao.achar_frase(palavras, ate_frase, palavras[i].inicio - 0.01)
            if fim is None:
                raise ErroProjeto(f"não achei a fala {ate_frase!r} depois de {frase!r} "
                                  f"em {os.path.basename(self.arquivo)}")
            j = fim[1]
        inicio, _ = self.ajustar_corte(palavras[i].inicio - 0.02, "inicio", limite=0.6,
                                       maximo=palavras[i].inicio + 0.05)
        fim_t, _ = self.ajustar_corte(palavras[j].fim + 0.02, "fim", limite=0.6,
                                      minimo=palavras[j].fim - 0.05)
        return inicio, fim_t, " ".join(p.texto for p in palavras[i:j + 1])


# --------------------------------------------------------------------------- carga com cache

_mapas: dict[str, MapaFala | None] = {}
_avisou = False


def _vad(arquivo: str, duracao: float) -> list[tuple[float, float]]:
    pasta = os.path.join(transcricao.PASTA_BASE, "voz")
    os.makedirs(pasta, exist_ok=True)
    cache = os.path.join(pasta, transcricao._assinatura(arquivo, "vad") + ".json")
    if os.path.isfile(cache):
        with open(cache) as f:
            return [tuple(r) for r in json.load(f)]
    from faster_whisper.vad import VadOptions, get_speech_timestamps
    audio = transcricao._audio_16k(arquivo)
    regioes = get_speech_timestamps(audio, VadOptions(
        threshold=0.5, min_silence_duration_ms=80, speech_pad_ms=30, min_speech_duration_ms=60))
    voz = [(round(r["start"] / 16000, 3), round(min(duracao, r["end"] / 16000), 3)) for r in regioes]
    with open(cache, "w") as f:
        json.dump(voz, f)
    return voz


def estalos(arquivo: str) -> list[tuple[float, float]]:
    """Sons secos e curtos (estalo de dedo, palma, batida): [(tempo, força x mediana)]."""
    import numpy as np
    pasta = os.path.join(transcricao.PASTA_BASE, "estalos")
    os.makedirs(pasta, exist_ok=True)
    cache = os.path.join(pasta, transcricao._assinatura(arquivo, "estalos") + ".json")
    if os.path.isfile(cache):
        with open(cache) as f:
            return [tuple(x) for x in json.load(f)]
    import subprocess
    proc = subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-i", arquivo, "-vn", "-ac", "1", "-ar", "48000",
                           "-af", transcricao.ALINHAR_AUDIO.format(taxa=48000) + ",highpass=f=2500", "-f", "f32le", "-"],
                          capture_output=True)
    sinal = np.frombuffer(proc.stdout, np.float32)
    passo = 240  # 5 ms
    n = len(sinal) // passo
    energia = np.sqrt((sinal[: n * passo].reshape(n, passo) ** 2).mean(1)) if n else np.zeros(0)
    base = float(np.median(energia)) + 1e-9
    picos = []
    for i in range(2, n - 2):
        e = energia[i]
        if e > 3 * base and e == energia[i - 2:i + 3].max() and e > 2.5 * energia[i - 2]:
            picos.append((round(i * passo / 48000, 3), round(float(e / base), 1)))
    with open(cache, "w") as f:
        json.dump(picos, f)
    return picos


def vale_mais_proximo(arquivo: str, t: float, raio: float = 0.12, antes: float | None = None,
                      depois: float | None = None) -> float:
    """Instante de menor energia perto de t (junção entre sílabas): bom lugar para cortar fala corrida.

    antes/depois limitam a busca (ex.: o fim de um trecho removido só pode andar para frente).
    """
    import subprocess
    import numpy as np
    proc = subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-ss", f"{max(0.0, t - raio - 0.02):.3f}",
                           "-t", f"{2 * raio + 0.04:.3f}", "-i", arquivo, "-vn", "-ac", "1",
                           "-af", transcricao.ALINHAR_AUDIO.format(taxa=16000), "-f", "f32le", "-"],
                          capture_output=True)
    x = np.frombuffer(proc.stdout, np.float32)
    q = 160  # 10 ms
    if len(x) < 4 * q:
        return t
    e = np.array([np.mean(x[i:i + q] ** 2) for i in range(0, len(x) - q + 1, q // 2)])
    e = np.convolve(e, np.ones(3) / 3, mode="same")
    base = max(0.0, t - raio - 0.02)
    tempos = base + (np.arange(len(e)) * (q // 2) + q / 2) / 16000
    validos = np.abs(tempos - t) <= raio          # só dentro da janela pedida (sem a margem de leitura)
    if antes is not None:
        validos &= tempos <= t + antes
    if depois is not None:
        validos &= tempos >= t - depois
    if not validos.any():
        return t
    k = int(np.argmin(np.where(validos, e, np.inf)))
    return round(float(tempos[k]), 3)


def _unir(regioes: list[tuple[float, float]]) -> list[tuple[float, float]]:
    unidas: list[list[float]] = []
    for a, b in sorted(regioes):
        if unidas and a <= unidas[-1][1]:
            unidas[-1][1] = max(unidas[-1][1], b)
        else:
            unidas.append([a, b])
    return [(round(a, 3), round(b, 3)) for a, b in unidas]


def mapa(arquivo: str, com_palavras: bool = True) -> MapaFala | None:
    """Mapa de fala do arquivo, ou None se a análise de fala não estiver instalada."""
    global _avisou
    chave = f"{os.path.abspath(arquivo)}|{com_palavras}"
    if chave in _mapas:
        return _mapas[chave]
    ok, motivo = transcricao.disponivel()
    resultado = None
    if not ok:
        try:
            import faster_whisper  # noqa: F401
            ok_vad = True
        except ImportError:
            ok_vad = False
        if not _avisou:
            print(f"aviso: análise de fala limitada ({motivo}); cortes não serão ajustados às palavras",
                  file=sys.stderr)
            _avisou = True
        if not ok_vad:
            _mapas[chave] = None
            return None
        com_palavras = False
    from .midia import sondar
    info = sondar(os.path.abspath(arquivo))
    if info.tem_audio:
        palavras = transcricao.transcrever(arquivo) if com_palavras else []
        voz = _vad(arquivo, info.duracao)
        # palavra com alta confiança também conta como voz (o detector às vezes perde um grito)
        nucleos = [(p.inicio + 0.04, p.fim - 0.04) for p in palavras if p.prob >= 0.85 and p.fim - p.inicio > 0.1]
        resultado = MapaFala(arquivo=arquivo, duracao=info.duracao, voz=_unir(voz + nucleos), palavras=palavras)
    _mapas[chave] = resultado
    return resultado
