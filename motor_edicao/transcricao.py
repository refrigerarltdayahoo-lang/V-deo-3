"""Transcrição local com tempo por palavra (faster-whisper, roda na CPU, sem serviço pago).

A transcrição de cada arquivo fica em cache (~/.cache/motor_edicao/transcricoes), então só
é refeita quando o arquivo muda: trocar a narração recalcula tudo sozinho.

Modelo: pasta no formato CTranslate2. Ordem de busca:
  1. variável de ambiente MOTOR_WHISPER_MODELO
  2. ~/.cache/motor_edicao/modelos/whisper-small  (instale com: python3 -m motor_edicao instalar-transcricao)
Com acesso ao Hugging Face dá para usar um modelo maior (ex. "large-v3-turbo"), que erra menos.
"""

from __future__ import annotations

import hashlib
import json
import os
import subprocess
import sys
from dataclasses import asdict, dataclass

from .util import ErroProjeto

PASTA_BASE = os.path.expanduser(os.environ.get("MOTOR_EDICAO_CACHE", "~/.cache/motor_edicao"))
MODELO_PADRAO = os.path.join(PASTA_BASE, "modelos", "whisper-small")
PACOTES_NPM = [f"@tabatajahoda/clapia-whisper-small-p{i}" for i in range(4)]
# Alguns arquivos (ex.: exportados por editores online) têm o áudio começando depois do vídeo.
# Decodificar "do primeiro som" deslocaria todos os tempos; isto põe o áudio no tempo do vídeo.
ALINHAR_AUDIO = "aresample={taxa}:async=1:first_pts=0"
VERSAO_CACHE = 3   # 3: análise alinhada ao tempo do contêiner (áudio que começa atrasado)


@dataclass
class Palavra:
    texto: str
    inicio: float
    fim: float
    prob: float = 1.0

    def __post_init__(self):
        self.texto = self.texto.strip()


def caminho_modelo() -> str:
    return os.environ.get("MOTOR_WHISPER_MODELO", MODELO_PADRAO)


def disponivel() -> tuple[bool, str]:
    try:
        import faster_whisper  # noqa: F401
    except ImportError:
        return False, "falta o pacote faster-whisper (pip install faster-whisper)"
    modelo = caminho_modelo()
    if os.path.isdir(modelo) and not os.path.isfile(os.path.join(modelo, "model.bin")):
        return False, f"modelo incompleto em {modelo}"
    if not os.path.isdir(modelo) and os.sep in modelo:
        return False, f"modelo não encontrado em {modelo} (rode: python3 -m motor_edicao instalar-transcricao)"
    return True, modelo


def _assinatura(arquivo: str, idioma: str) -> str:
    st = os.stat(arquivo)
    chave = f"{os.path.abspath(arquivo)}|{st.st_size}|{int(st.st_mtime)}|{idioma}|{caminho_modelo()}|{VERSAO_CACHE}"
    # o conteúdo do começo/fim também entra, para pegar arquivo trocado com o mesmo tamanho
    h = hashlib.sha1(chave.encode())
    with open(arquivo, "rb") as f:
        h.update(f.read(1 << 20))
        if st.st_size > 1 << 21:
            f.seek(-(1 << 20), os.SEEK_END)
            h.update(f.read(1 << 20))
    return h.hexdigest()[:20]


def _audio_16k(arquivo: str):
    import numpy as np
    proc = subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-i", arquivo, "-vn", "-ac", "1",
                           "-af", ALINHAR_AUDIO.format(taxa=16000), "-f", "f32le", "-"], capture_output=True)
    if proc.returncode != 0:
        raise ErroProjeto(f"não consegui ler o áudio de {arquivo}: {proc.stderr.decode()[-300:]}")
    return np.frombuffer(proc.stdout, np.float32)


_modelo_carregado = None


def _modelo():
    global _modelo_carregado
    if _modelo_carregado is None:
        ok, info = disponivel()
        if not ok:
            raise ErroProjeto(f"transcrição indisponível: {info}")
        from faster_whisper import WhisperModel
        _modelo_carregado = WhisperModel(caminho_modelo(), device="cpu", compute_type="int8",
                                         cpu_threads=os.cpu_count() or 4)
    return _modelo_carregado


def transcrever(arquivo: str, idioma: str = "pt", avisar: bool = True) -> list[Palavra]:
    """Lista de palavras com início/fim (segundos do arquivo). Usa cache."""
    arquivo = os.path.abspath(arquivo)
    pasta = os.path.join(PASTA_BASE, "transcricoes")
    os.makedirs(pasta, exist_ok=True)
    cache = os.path.join(pasta, _assinatura(arquivo, idioma) + ".json")
    if os.path.isfile(cache):
        with open(cache, encoding="utf-8") as f:
            return [Palavra(**p) for p in json.load(f)["palavras"]]
    if avisar:
        print(f"  transcrevendo {os.path.basename(arquivo)}...", file=sys.stderr, flush=True)
    audio = _audio_16k(arquivo)
    segmentos, _ = _modelo().transcribe(
        audio, language=idioma, word_timestamps=True, beam_size=5,
        condition_on_previous_text=False, vad_filter=True,
        vad_parameters={"min_silence_duration_ms": 400, "speech_pad_ms": 300})
    palavras = [Palavra(w.word, round(w.start, 3), round(w.end, 3), round(w.probability, 3))
                for s in segmentos for w in (s.words or []) if w.word.strip()]
    with open(cache, "w", encoding="utf-8") as f:
        json.dump({"arquivo": arquivo, "idioma": idioma, "palavras": [asdict(p) for p in palavras]},
                  f, ensure_ascii=False, indent=0)
    return palavras


def texto_corrido(palavras: list[Palavra]) -> str:
    return " ".join(p.texto for p in palavras)


# --------------------------------------------------------------------------- busca de frases

def _normalizar(texto: str) -> str:
    import unicodedata
    texto = unicodedata.normalize("NFD", texto.lower())
    texto = "".join(c for c in texto if unicodedata.category(c) != "Mn")
    return "".join(c for c in texto if c.isalnum())


def achar_frase(palavras: list[Palavra], frase: str, depois_de: float = -1.0,
                ocorrencia: int = 1) -> tuple[int, int] | None:
    """Índices (primeira, última) da frase na transcrição; ignora acento, pontuação e maiúsculas.

    Aceita pequenas diferenças (palavra errada pelo reconhecimento) se a maior parte bater.
    """
    alvo = [_normalizar(t) for t in frase.split() if _normalizar(t)]
    if not alvo:
        return None
    norm = [_normalizar(p.texto) for p in palavras]
    n = len(alvo)
    achadas = 0
    melhor = None
    for i in range(len(palavras) - n + 1):
        if palavras[i].inicio < depois_de:
            continue
        iguais = sum(1 for k in range(n) if norm[i + k] == alvo[k])
        if iguais == n or (n >= 3 and iguais >= n - 1 and norm[i] == alvo[0]):
            achadas += 1
            if achadas == ocorrencia:
                return i, i + n - 1
        elif n >= 2 and iguais >= max(1, n - 1) and melhor is None:
            melhor = (i, i + n - 1)
    return melhor if ocorrencia == 1 else None


# --------------------------------------------------------------------------- instalação

def instalar_modelo(destino: str = MODELO_PADRAO) -> str:
    """Baixa o Whisper small (CTranslate2 int8) publicado no npm em 4 partes e confere o sha256.

    O npm é usado só como depósito de arquivos: nenhum script do pacote é executado.
    """
    import shutil
    import tarfile
    import tempfile
    import urllib.request

    if os.path.isfile(os.path.join(destino, "model.bin")):
        return destino
    tmp = tempfile.mkdtemp(prefix="modelo_whisper_")
    try:
        partes = []
        for i, pacote in enumerate(PACOTES_NPM):
            nome = pacote.split("/")[-1]
            url = f"https://registry.npmjs.org/{pacote}/-/{nome}-1.0.0.tgz"
            print(f"  baixando parte {i + 1}/4...", file=sys.stderr, flush=True)
            tgz = os.path.join(tmp, f"p{i}.tgz")
            urllib.request.urlretrieve(url, tgz)
            pasta = os.path.join(tmp, f"x{i}")
            with tarfile.open(tgz) as t:
                t.extractall(pasta, filter="data")
            partes.append(os.path.join(pasta, "package"))
        os.makedirs(destino, exist_ok=True)
        with open(os.path.join(destino, "model.bin"), "wb") as saida:
            for i, p in enumerate(partes):
                with open(os.path.join(p, f"model.bin.part{i}"), "rb") as f:
                    shutil.copyfileobj(f, saida)
        for nome in ("config.json", "preprocessor_config.json", "tokenizer.json", "vocabulary.json", "LICENSE"):
            shutil.copy(os.path.join(partes[0], nome), destino)
        esperado = open(os.path.join(partes[0], "model.sha256")).read().split()[0]
        h = hashlib.sha256()
        with open(os.path.join(destino, "model.bin"), "rb") as f:
            for bloco in iter(lambda: f.read(1 << 20), b""):
                h.update(bloco)
        if h.hexdigest() != esperado:
            shutil.rmtree(destino, ignore_errors=True)
            raise ErroProjeto("o modelo baixado não confere com o sha256 publicado")
        return destino
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
