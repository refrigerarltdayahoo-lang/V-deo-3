"""Ferramentas de apoio: cortar silêncios, folha de quadros, linha do tempo, projeto novo."""

from __future__ import annotations

import os
import re
import subprocess

from .midia import sondar
from .projeto import Projeto
from .util import ErroProjeto, fmt_tempo, fn

# --------------------------------------------------------------------------- silêncios

_RE_INICIO = re.compile(r"silence_start:\s*(-?[\d.]+)")
_RE_FIM = re.compile(r"silence_end:\s*(-?[\d.]+)")


def detectar_silencios(arquivo: str, limiar_db: float = -35, minimo: float = 0.5) -> list[tuple[float, float]]:
    info = sondar(arquivo)
    if not info.tem_audio:
        raise ErroProjeto(f"{arquivo} não tem áudio para detectar silêncio")
    cmd = ["ffmpeg", "-hide_banner", "-nostats", "-i", arquivo, "-vn",
           "-af", f"silencedetect=noise={fn(limiar_db)}dB:d={fn(minimo)}", "-f", "null", "-"]
    proc = subprocess.run(cmd, capture_output=True, text=True)
    if proc.returncode != 0:
        raise ErroProjeto(f"falha ao analisar o áudio: {proc.stderr.strip()[-300:]}")
    silencios, inicio = [], None
    for linha in proc.stderr.splitlines():
        m = _RE_INICIO.search(linha)
        if m:
            inicio = max(0.0, float(m.group(1)))
            continue
        m = _RE_FIM.search(linha)
        if m and inicio is not None:
            silencios.append((inicio, float(m.group(1))))
            inicio = None
    if inicio is not None:
        silencios.append((inicio, info.duracao))
    return silencios


def trechos_com_som(arquivo: str, limiar_db: float = -35, minimo: float = 0.5,
                    margem: float = 0.12, menor_trecho: float = 0.25) -> list[tuple[float, float]]:
    """Os pedaços que sobram depois de tirar os silêncios (com uma folga em volta da fala)."""
    duracao = sondar(arquivo).duracao
    trechos, inicio = [], 0.0
    for a, b in detectar_silencios(arquivo, limiar_db, minimo):
        if a > inicio:
            trechos.append((inicio, a))
        inicio = b
    if inicio < duracao:
        trechos.append((inicio, duracao))
    com_folga: list[list[float]] = []
    for a, b in trechos:
        a, b = max(0.0, a - margem), min(duracao, b + margem)
        if com_folga and a <= com_folga[-1][1]:
            com_folga[-1][1] = max(com_folga[-1][1], b)
        else:
            com_folga.append([a, b])
    return [(round(a, 3), round(b, 3)) for a, b in com_folga if b - a >= menor_trecho]


def projeto_sem_silencios(arquivo: str, caminho_projeto: str, formato: str = "vertical",
                          zoom_alternado: float | None = None, **kwargs) -> tuple[dict, float, float]:
    """Monta um projeto (dict) com um clipe para cada trecho falado."""
    trechos = trechos_com_som(arquivo, **kwargs)
    if not trechos:
        raise ErroProjeto("o vídeo inteiro ficou abaixo do limiar de silêncio; tente --limiar -45")
    rel = os.path.relpath(os.path.abspath(arquivo), os.path.dirname(os.path.abspath(caminho_projeto)))
    clipes = []
    for i, (a, b) in enumerate(trechos):
        c = {"arquivo": rel, "inicio": a, "fim": b}
        if zoom_alternado and i % 2 == 1:
            c["zoom"] = zoom_alternado
        clipes.append(c)
    original = sondar(arquivo).duracao
    final = sum(b - a for a, b in trechos)
    nome = os.path.splitext(os.path.basename(caminho_projeto))[0]
    projeto = {"saida": {"arquivo": f"saida/{nome}.mp4", "formato": formato}, "clipes": clipes}
    return projeto, original, final


# --------------------------------------------------------------------------- folha de quadros

def folha_de_quadros(arquivo: str, saida: str, n: int = 8, largura: int = 270,
                     em: float | None = None) -> str:
    """Uma imagem com N quadros espalhados pelo vídeo (ou um só quadro em `em`)."""
    info = sondar(arquivo)
    os.makedirs(os.path.dirname(os.path.abspath(saida)), exist_ok=True)
    if em is not None:
        cmd = ["ffmpeg", "-hide_banner", "-v", "error", "-y", "-ss", fn(em), "-i", arquivo,
               "-frames:v", "1", saida]
    else:
        n = max(1, n)
        colunas = min(n, 4 if info.altura > info.largura else 3)
        linhas = -(-n // colunas)
        passo = info.duracao / n
        selecao = "+".join(f"eq(n,{round((k + 0.5) * passo * (info.fps or 30))})" for k in range(n))
        cmd = ["ffmpeg", "-hide_banner", "-v", "error", "-y", "-i", arquivo, "-vf",
               f"select='{selecao}',scale={largura}:-2,"
               f"drawtext=text='%{{pts\\:hms}}':x=8:y=8:fontsize={max(12, largura // 14)}:"
               f"fontcolor=white:box=1:boxcolor=black@0.6:boxborderw=4,"
               f"tile={colunas}x{linhas}:padding=6:margin=6:color=0x202020",
               "-fps_mode", "passthrough", "-frames:v", "1", saida]
    proc = subprocess.run(cmd, capture_output=True, text=True)
    if proc.returncode != 0:
        raise ErroProjeto(f"falha ao gerar os quadros: {proc.stderr.strip()[-400:]}")
    return saida


# --------------------------------------------------------------------------- linha do tempo

def linha_do_tempo(projeto: Projeto) -> list[dict]:
    """Onde cada clipe começa e termina no vídeo final."""
    resultado, t = [], 0.0
    for i, c in enumerate(projeto.clipes):
        resultado.append({"indice": i, "clipe": c, "inicio": t, "fim": t + c.duracao})
        t += c.duracao - (c.transicao[1] if c.transicao else 0)
    return resultado


def imprimir_linha_do_tempo(projeto: Projeto) -> None:
    s = projeto.saida
    print(f"Saída: {s.largura}x{s.altura} {s.fps} fps -> {s.arquivo}")
    print(f"Duração final: {fmt_tempo(projeto.duracao)} ({projeto.duracao:.2f}s)\n")
    print(f"{'#':>3}  {'no vídeo final':<21} {'trecho do arquivo':<21} arquivo")
    for item in linha_do_tempo(projeto):
        c = item["clipe"]
        fonte = "imagem" if c.info.eh_imagem else f"{fmt_tempo(c.inicio)} - {fmt_tempo(c.fim)}"
        extras = []
        if c.velocidade != 1:
            extras.append(f"{c.velocidade:g}x")
        if c.rotulo:
            extras.append(c.rotulo)
        print(f"{item['indice']:>3}  {fmt_tempo(item['inicio']):>9} - {fmt_tempo(item['fim']):<9} "
              f"{fonte:<21} {os.path.basename(c.arquivo)}"
              + (f"  ({', '.join(extras)})" if extras else ""))
        for ajuste in c.ajustes:
            print(f"     · {ajuste}")
        if c.transicao:
            print(f"     └─ transição {c.transicao[0]} ({c.transicao[1]:.2f}s)")
    extras = [f"{len(lista)} {nome}" for nome, lista in (
        ("áudios", projeto.audios), ("sobreposições", projeto.sobreposicoes), ("textos", projeto.textos),
        ("legendas", projeto.legendas.itens if projeto.legendas else [])) if lista]
    if extras:
        print("\n" + ", ".join(extras))


# --------------------------------------------------------------------------- projeto novo

def projeto_novo(caminho_projeto: str, videos: list[str], formato: str = "vertical",
                 musica: str | None = None) -> dict:
    base = os.path.dirname(os.path.abspath(caminho_projeto))
    nome = os.path.splitext(os.path.basename(caminho_projeto))[0]
    rel = lambda p: os.path.relpath(os.path.abspath(p), base)  # noqa: E731
    clipes = [{"arquivo": rel(v)} for v in videos] or [{"arquivo": "COLOQUE_SEU_VIDEO_AQUI.mp4"}]
    projeto: dict = {
        "saida": {"arquivo": f"saida/{nome}.mp4", "formato": formato, "qualidade": "alta"},
        "clipes": clipes,
        "textos": [
            {"texto": "TÍTULO DO VÍDEO", "em": 0, "ate": 3, "posicao": "topo", "animacao": "pop"}
        ],
    }
    if musica:
        projeto["audios"] = [{"arquivo": rel(musica), "tipo": "musica", "volume": 0.2,
                              "fade_entrada": 1, "fade_saida": 2}]
    return projeto
