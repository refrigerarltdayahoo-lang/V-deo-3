"""Analisa um vídeo de referência e mede o estilo de edição dele (o que dá para observar).

    python3 -m motor_edicao analisar-referencia referencia.mp4 [-o estilos/meu_estilo_analise.json]

Mede: ritmo de cortes, zoom nos cortes (punch-in) e zoom lento dentro dos planos, velocidade da
fala e pausas que sobraram, música por baixo da voz, volume, onde fica a legenda e a cor do
destaque. Sugere os números de um estilo (estilos/*.json) e gera uma folha de quadros para olhar.
"""

from __future__ import annotations

import colorsys
import json
import os
import re
import subprocess

from .midia import sondar
from .util import fmt_tempo, fn


def _quadro(arquivo: str, t: float, w: int = 360):
    import cv2
    import numpy as np
    info = sondar(arquivo)
    h = int(round(w * info.altura / max(1, info.largura))) // 2 * 2
    proc = subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-ss", fn(max(0.0, t)), "-i", arquivo, "-frames:v", "1",
                           "-vf", f"scale={w}:{h}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True)
    dados = np.frombuffer(proc.stdout, np.uint8)
    if len(dados) < w * h * 3:
        return None
    return cv2.cvtColor(dados[: w * h * 3].reshape(h, w, 3), cv2.COLOR_RGB2GRAY), dados[: w * h * 3].reshape(h, w, 3)


def _escala_entre(a, b) -> float | None:
    """Quanto a imagem b está ampliada em relação à a (mesma cena), por pontos em comum."""
    import cv2
    import numpy as np
    orb = cv2.ORB_create(800)
    ka, da = orb.detectAndCompute(a, None)
    kb, db = orb.detectAndCompute(b, None)
    if da is None or db is None or len(ka) < 20 or len(kb) < 20:
        return None
    pares = cv2.BFMatcher(cv2.NORM_HAMMING, crossCheck=True).match(da, db)
    if len(pares) < 25:
        return None
    pa = np.float32([ka[m.queryIdx].pt for m in pares])
    pb = np.float32([kb[m.trainIdx].pt for m in pares])
    M, ok = cv2.estimateAffinePartial2D(pa, pb, ransacReprojThreshold=4)
    if M is None or ok is None or ok.sum() < 18:
        return None
    return float(np.hypot(M[0, 0], M[1, 0]))


def _nome_cor(rgb) -> str:
    h, s, v = colorsys.rgb_to_hsv(*(x / 255 for x in rgb))
    if s < 0.25:
        return "branco" if v > 0.7 else "cinza"
    nomes = [(0.04, "vermelho"), (0.10, "laranja"), (0.19, "amarelo"), (0.45, "verde"), (0.55, "ciano"),
             (0.72, "azul"), (0.85, "roxo"), (0.95, "rosa"), (1.01, "vermelho")]
    return next(n for lim, n in nomes if h < lim)


def analisar(arquivo: str) -> dict:
    import cv2
    import numpy as np
    from . import fala

    arquivo = os.path.abspath(arquivo)
    info = sondar(arquivo)
    T = info.duracao
    r: dict = {"arquivo": arquivo, "duracao": round(T, 2), "resolucao": f"{info.largura}x{info.altura}",
               "fps": round(info.fps, 2)}

    # ---- cortes
    proc = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", arquivo, "-an", "-vf",
                           "scale=240:-2,scdet=threshold=9,metadata=print:file=-", "-f", "null", "-"],
                          capture_output=True, text=True)
    cortes = [float(t) for t in re.findall(r"lavfi\.scd\.time=([\d.]+)", proc.stdout)]
    cortes = [t for k, t in enumerate(cortes) if k == 0 or t - cortes[k - 1] > 0.12]
    planos = np.diff([0.0] + cortes + [T])
    r["cortes"] = {"quantidade": len(cortes), "por_minuto": round(len(cortes) / max(T, 1) * 60, 1),
                   "plano_medio_s": round(float(np.mean(planos)), 2),
                   "plano_mediano_s": round(float(np.median(planos)), 2), "tempos": [round(t, 2) for t in cortes]}

    # ---- zoom nos cortes (punch-in de jump cut) e zoom lento dentro dos planos
    saltos = []
    for t in cortes[:60]:
        a, b = _quadro(arquivo, t - 0.06), _quadro(arquivo, t + 0.06)
        if a and b:
            s = _escala_entre(a[0], b[0])
            if s and 0.6 < s < 1.8 and abs(s - 1) > 0.035:
                saltos.append(round(s, 3))
    lento = []
    for k in range(len(planos)):
        ini = ([0.0] + cortes)[k]
        if planos[k] >= 1.2:
            a, b = _quadro(arquivo, ini + 0.2), _quadro(arquivo, ini + planos[k] - 0.2)
            if a and b:
                s = _escala_entre(a[0], b[0])
                if s and 0.8 < s < 1.3:
                    lento.append((s - 1) / max(0.2, planos[k] - 0.4))
    r["zoom"] = {
        "cortes_com_salto_de_zoom": len(saltos),
        "fracao_dos_cortes": round(len(saltos) / max(1, min(len(cortes), 60)), 2),
        "saltos": saltos[:20],
        "nivel_tipico": round(float(np.median([max(s, 1 / s) for s in saltos])), 3) if saltos else 1.0,
        "zoom_lento_por_segundo": round(float(np.median(lento)), 4) if lento else 0.0,
    }

    # ---- fala, pausas e música
    m = fala.mapa(arquivo)
    if m:
        palavras = m.palavras_confiaveis()
        tempo_voz = sum(b - a for a, b in m.voz)
        vaos = [palavras[k + 1].inicio - palavras[k].fim for k in range(len(palavras) - 1)]
        vaos = [v for v in vaos if v > 0.02]
        r["fala"] = {
            "palavras": len(palavras),
            "palavras_por_minuto": round(len(palavras) / max(1.0, tempo_voz) * 60),
            "fracao_do_video_com_voz": round(tempo_voz / max(T, 1), 2),
            "maior_pausa_s": round(max(vaos), 2) if vaos else 0,
            "pausas_maiores_que_0_3s": sum(1 for v in vaos if v > 0.3),
            "texto": " ".join(p.texto for p in palavras),
        }
        sinal = np.frombuffer(subprocess.run(
            ["ffmpeg", "-v", "error", "-i", arquivo, "-vn", "-ac", "1", "-af", "aresample=16000:async=1:first_pts=0",
             "-f", "f32le", "-"], capture_output=True).stdout, np.float32)
        def nivel(trechos):
            amostras = [sinal[int(a * 16000):int(b * 16000)] for a, b in trechos if b - a > 0.05]
            amostras = [x for x in amostras if len(x)]
            if not amostras:
                return None
            x = np.concatenate(amostras)
            return float(20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9))
        silencios = [(a + 0.05, b - 0.05) for a, b in m.silencios() if b - a > 0.25]
        nv, ns = nivel(m.voz), nivel(silencios)
        r["audio"] = {"voz_db": round(nv, 1) if nv is not None else None,
                      "entre_falas_db": round(ns, 1) if ns is not None else None,
                      "musica_de_fundo_provavel": bool(ns is not None and nv is not None and ns > -42 and nv - ns < 22)}
    proc = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", arquivo, "-vn", "-af", "ebur128", "-f", "null",
                           "-"], capture_output=True, text=True)
    i = re.search(r"I:\s*(-?[\d.]+) LUFS", proc.stderr[proc.stderr.rfind("Summary"):])
    r.setdefault("audio", {})["lufs"] = float(i.group(1)) if i else None

    # ---- legenda: texto claro com contorno escuro (ou destaque colorido) e onde ele fica
    alturas, cores, com_texto = [], [], 0
    amostras = max(8, min(60, int(T * 2)))
    for k in range(amostras):
        q = _quadro(arquivo, (k + 0.5) * T / amostras)
        if not q:
            continue
        cinza, rgb = q
        escuro = cv2.dilate((cinza < 55).astype(np.uint8), np.ones((5, 5), np.uint8))
        hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV)
        claro = (cinza > 205) | ((hsv[..., 1] > 120) & (hsv[..., 2] > 190))
        letras = claro & (escuro > 0)
        linhas = letras.sum(1)
        faixa = np.where(linhas > cinza.shape[1] * 0.04)[0]
        if len(faixa) >= 4:
            com_texto += 1
            alturas.append(float(np.median(faixa)) / cinza.shape[0])
            colorido = letras & (hsv[..., 1] > 120)
            if colorido.sum() > 30:
                cores.append(np.median(rgb[colorido], axis=0))
    r["texto_na_tela"] = {
        "fracao_dos_quadros": round(com_texto / amostras, 2),
        "altura_tipica": round(float(np.median(alturas)), 2) if alturas else None,
        "cor_destaque": _nome_cor(np.median(cores, axis=0)) if len(cores) >= 3 else None,
        "cor_destaque_rgb": "#%02X%02X%02X" % tuple(int(x) for x in np.median(cores, axis=0)) if len(cores) >= 3 else None,
    }

    # ---- sugestão de estilo
    fala_r = r.get("fala", {})
    sug: dict = {"cortes": {}, "legendas": {"estilo": {}}}
    sug["cortes"]["cortar_pausas"] = bool(fala_r) and fala_r.get("maior_pausa_s", 9) < 0.6
    sug["cortes"]["pausa_minima"] = 0.22 if fala_r.get("pausas_maiores_que_0_3s", 9) <= 2 else 0.35
    if r["zoom"]["fracao_dos_cortes"] >= 0.25:
        sug["cortes"]["zoom_alternado"] = [1.0, r["zoom"]["nivel_tipico"]]
    else:
        sug["cortes"]["zoom_alternado"] = [1.0]
    sug["cortes"]["zoom_lento"] = round(max(0.0, r["zoom"]["zoom_lento_por_segundo"]) * r["cortes"]["plano_mediano_s"], 3)
    tt = r["texto_na_tela"]
    if tt["altura_tipica"] is not None and tt["fracao_dos_quadros"] > 0.4:
        sug["legendas"]["automatico"] = True
        sug["legendas"]["estilo"]["posicao"] = [0.5, tt["altura_tipica"]]
    if tt["cor_destaque_rgb"]:
        sug["legendas"]["estilo"]["destaque"] = tt["cor_destaque_rgb"]
    if r["audio"].get("musica_de_fundo_provavel"):
        sug["_musica"] = "a referência tem música por baixo da voz: coloque uma trilha em \"audios\" (tipo musica)"
    r["sugestao_de_estilo"] = sug
    return json.loads(json.dumps(r, default=lambda o: o.item() if hasattr(o, "item") else str(o)))


def resumo_em_texto(r: dict) -> str:
    c, z, t = r["cortes"], r["zoom"], r["texto_na_tela"]
    linhas = [f"Referência: {os.path.basename(os.path.normpath(r['arquivo']))} — {fmt_tempo(r['duracao'])}, {r['resolucao']}",
              f"Cortes: {c['quantidade']} ({c['por_minuto']}/min), plano médio {c['plano_medio_s']}s "
              f"(mediana {c['plano_mediano_s']}s)",
              f"Zoom: salto em {z['cortes_com_salto_de_zoom']} cortes ({z['fracao_dos_cortes']:.0%}), nível típico "
              f"{z['nivel_tipico']}x; zoom lento {z['zoom_lento_por_segundo'] * 100:.1f}%/s"]
    if "fala" in r:
        f = r["fala"]
        linhas.append(f"Fala: {f['palavras_por_minuto']} palavras/min, voz em {f['fracao_do_video_com_voz']:.0%} do "
                      f"vídeo, maior pausa {f['maior_pausa_s']}s, {f['pausas_maiores_que_0_3s']} pausas > 0,3s")
    a = r["audio"]
    linhas.append(f"Áudio: {a.get('lufs')} LUFS; música por baixo da voz: "
                  f"{'provável' if a.get('musica_de_fundo_provavel') else 'não'}")
    linhas.append(f"Texto na tela em {t['fracao_dos_quadros']:.0%} dos quadros"
                  + (f", na altura {t['altura_tipica']:.0%}" if t["altura_tipica"] is not None else "")
                  + (f", destaque {t['cor_destaque']} ({t['cor_destaque_rgb']})" if t["cor_destaque"] else ""))
    linhas.append("Sugestão para o estilo: " + json.dumps(r["sugestao_de_estilo"], ensure_ascii=False))
    return "\n".join(linhas)


EXTENSOES = (".mp4", ".mov", ".m4v", ".webm", ".mkv")


def analisar_pasta(pasta: str) -> dict:
    """Junta a análise de várias referências (a pasta de 15-20 edições que combinam entre si)."""
    import statistics
    from .transcricao import PASTA_BASE, _assinatura
    arquivos = sorted(os.path.join(pasta, f) for f in os.listdir(pasta) if f.lower().endswith(EXTENSOES))
    if not arquivos:
        raise ValueError(f"nenhum vídeo em {pasta}")
    cache_dir = os.path.join(PASTA_BASE, "referencias")
    os.makedirs(cache_dir, exist_ok=True)
    analises = []
    for a in arquivos:
        cache = os.path.join(cache_dir, _assinatura(a, "referencia") + ".json")
        if os.path.isfile(cache):
            with open(cache) as f:
                analises.append(json.load(f))
            continue
        print(f"  analisando {os.path.basename(a)}...", flush=True)
        r = analisar(a)
        with open(cache, "w") as f:
            json.dump(r, f)
        analises.append(r)

    def med(caminho):
        vals = []
        for r in analises:
            v = r
            for k in caminho:
                v = v.get(k) if isinstance(v, dict) else None
            if isinstance(v, (int, float)) and not isinstance(v, bool):
                vals.append(v)
        return round(statistics.median(vals), 3) if vals else None

    cores = [r["texto_na_tela"].get("cor_destaque_rgb") for r in analises if r["texto_na_tela"].get("cor_destaque_rgb")]
    musica = sum(1 for r in analises if r.get("audio", {}).get("musica_de_fundo_provavel"))
    juntas = {
        "arquivo": pasta, "videos": len(analises), "duracao": med(["duracao"]), "resolucao": "várias",
        "cortes": {"quantidade": med(["cortes", "quantidade"]), "por_minuto": med(["cortes", "por_minuto"]),
                   "plano_medio_s": med(["cortes", "plano_medio_s"]), "plano_mediano_s": med(["cortes", "plano_mediano_s"])},
        "zoom": {"cortes_com_salto_de_zoom": med(["zoom", "cortes_com_salto_de_zoom"]),
                 "fracao_dos_cortes": med(["zoom", "fracao_dos_cortes"]) or 0.0,
                 "nivel_tipico": med(["zoom", "nivel_tipico"]) or 1.0,
                 "zoom_lento_por_segundo": med(["zoom", "zoom_lento_por_segundo"]) or 0.0},
        "fala": {"palavras_por_minuto": med(["fala", "palavras_por_minuto"]),
                 "fracao_do_video_com_voz": med(["fala", "fracao_do_video_com_voz"]) or 0,
                 "maior_pausa_s": med(["fala", "maior_pausa_s"]) or 0,
                 "pausas_maiores_que_0_3s": med(["fala", "pausas_maiores_que_0_3s"]) or 0},
        "audio": {"lufs": med(["audio", "lufs"]), "musica_de_fundo_provavel": musica > len(analises) / 2},
        "texto_na_tela": {"fracao_dos_quadros": med(["texto_na_tela", "fracao_dos_quadros"]) or 0,
                          "altura_tipica": med(["texto_na_tela", "altura_tipica"]),
                          "cor_destaque": max(set(cores), key=cores.count) if cores else None,
                          "cor_destaque_rgb": max(set(cores), key=cores.count) if cores else None},
        "por_video": [{"arquivo": os.path.basename(r["arquivo"]), "cortes_por_minuto": r["cortes"]["por_minuto"],
                       "zoom": r["zoom"]["nivel_tipico"], "musica": r.get("audio", {}).get("musica_de_fundo_provavel")}
                      for r in analises],
    }
    # coerência: se as referências brigam entre si, o estilo fica misturado (o Reels avisa disso)
    ritmos = [r["cortes"]["por_minuto"] for r in analises]
    juntas["coerencia"] = ("as referências combinam entre si" if len(ritmos) < 2 or
                           max(ritmos) <= 2.5 * max(1, min(ritmos)) else
                           "ATENÇÃO: ritmos muito diferentes entre as referências (o estilo vai sair misturado)")
    base = dict(analises[0])
    base.update({k: v for k, v in juntas.items()})
    base["sugestao_de_estilo"] = analises[0]["sugestao_de_estilo"]
    sug = base["sugestao_de_estilo"]
    sug["cortes"]["zoom_alternado"] = [1.0, juntas["zoom"]["nivel_tipico"]] if juntas["zoom"]["fracao_dos_cortes"] >= 0.25 else [1.0]
    if juntas["texto_na_tela"]["altura_tipica"] is not None:
        sug.setdefault("legendas", {}).setdefault("estilo", {})["posicao"] = [0.5, juntas["texto_na_tela"]["altura_tipica"]]
    return base
