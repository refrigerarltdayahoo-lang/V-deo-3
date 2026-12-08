"""Etapas do vídeo, do roteiro ao MP4 final (cada etapa grava seu arquivo em saida/roblox/<nome>/)."""
from __future__ import annotations

import json
import os
import shutil
import subprocess
import sys
import time

from . import RENDERER
from . import parametros as PAR
from . import validacao, diretor, historia as H, narracao, trilha, sfx, dialogo

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def pasta_de(h: dict) -> str:
    nome = h.get("nome") or os.path.splitext(os.path.basename(h.get("_arquivo", "historia")))[0]
    p = os.path.join(RAIZ, "saida", "roblox", nome)
    os.makedirs(p, exist_ok=True)
    return p


def _node_ok() -> None:
    if not shutil.which("node"):
        raise SystemExit("Node.js não encontrado (precisa do node 18+). Rode: python3 -m roblox_cinematic_stories instalar")
    if not os.path.isdir(os.path.join(RENDERER, "node_modules", "three")):
        raise SystemExit("renderer sem dependências. Rode: python3 -m roblox_cinematic_stories instalar")


def instalar() -> None:
    _node_ok_parcial = shutil.which("npm")
    if not _node_ok_parcial:
        raise SystemExit("npm não encontrado: instale o Node.js 18+ primeiro")
    subprocess.run(["npm", "install", "--no-audit", "--no-fund"], cwd=RENDERER, check=True)
    r = subprocess.run(["node", "-e", "require('playwright')"], cwd=RENDERER, capture_output=True)
    if r.returncode != 0:
        print("instalando Playwright + Chromium (navegador sem tela para o WebGL)…")
        subprocess.run(["npm", "install", "--no-audit", "--no-fund", "playwright"], cwd=RENDERER, check=True)
        subprocess.run(["npx", "playwright", "install", "chromium"], cwd=RENDERER, check=True)
    subprocess.run([sys.executable, "-m", "pip", "install", "-q", "edge-tts", "numpy", "scipy"], check=False)
    print("ok: renderer pronto. Teste: python3 -m roblox_cinematic_stories catalogo")


def catalogo(forcar: bool = False) -> dict:
    _node_ok()
    arq = os.path.join(RAIZ, "saida", "roblox", "catalogo.json")
    fontes = [os.path.join(RENDERER, "src", f) for f in os.listdir(os.path.join(RENDERER, "src"))]
    if forcar or not os.path.isfile(arq) or os.path.getmtime(arq) < max(os.path.getmtime(f) for f in fontes):
        os.makedirs(os.path.dirname(arq), exist_ok=True)
        subprocess.run(["node", "render.js", "--catalogo", arq], cwd=RENDERER, check=True, stdout=subprocess.DEVNULL)
    return json.load(open(arq))


def preparar(caminho: str, opcoes: dict | None = None) -> tuple[dict, dict, dict, str]:
    """História → narração → storyboard (com validação). Devolve (historia, narracao, storyboard, pasta)."""
    o = opcoes or {}
    h = H.carregar(caminho)
    pasta = pasta_de(h)
    narr_opc = {**(h.get("narracao") or {}), **(o.get("narracao") or {})}
    if narr_opc.get("arquivo") and not os.path.isabs(narr_opc["arquivo"]):      # gravação: relativa à história (ou à raiz)
        perto = os.path.join(os.path.dirname(h["_arquivo"]), narr_opc["arquivo"])
        narr_opc["arquivo"] = perto if os.path.isfile(perto) else os.path.join(RAIZ, narr_opc["arquivo"])
    texto = H.texto_completo(h)
    t0 = time.time()
    if h.get("vozes"):            # diálogo: uma voz por personagem
        narr = dialogo.narrar(h, pasta)
        quem = sorted({f["quem"] for f in narr["falas"]})
        print(f"diálogo: {len(narr['falas'])} falas, {len(quem)} vozes ({', '.join(quem)})")
    else:
        narr = narracao.narrar(texto, narr_opc)
    print(f"narração: {narr['duracao']:.1f}s, {len(narr['palavras'])} palavras ({narr['fonte']}, {time.time() - t0:.0f}s)")
    json.dump(narr, open(os.path.join(pasta, "narracao.json"), "w"), ensure_ascii=False, indent=1)
    sb = diretor.montar(h, narr, fps=int(o.get("fps", h.get("fps", PAR.FPS))))
    arq_sb = os.path.join(pasta, "storyboard.json")
    json.dump(sb, open(arq_sb, "w"), ensure_ascii=False, indent=1)
    v = validacao.storyboard(sb, catalogo(), h.get("duracao_alvo"))
    print(f"storyboard: {len(sb['sequencias'])} sequências, {v['planos']} planos (médio {v['plano_medio']:.2f}s, "
          f"{v['plano_min']:.2f}–{v['plano_max']:.2f}s), {len(sb['legendas'])} legendas, duração {sb['meta']['duracao']:.1f}s")
    for a in v["avisos"]:
        print("  aviso:", a)
    if v["erros"]:
        for e in v["erros"]:
            print("  ERRO:", e)
        raise SystemExit("storyboard com erros: corrija a história e rode de novo")
    return h, narr, sb, pasta


def quadros(arq_sb: str, tempos: list[float], pasta: str) -> list[str]:
    _node_ok()
    r = subprocess.run(["node", "render.js", "--storyboard", arq_sb, "--quadros", ",".join(f"{t:.2f}" for t in tempos), "--pasta", pasta],
                       cwd=RENDERER, capture_output=True, text=True)
    if r.returncode != 0:
        raise SystemExit(r.stderr[-2000:])
    return [ln.split(" (")[0] for ln in r.stdout.splitlines() if ln.endswith("ms)")]


def renderizar_video(arq_sb: str, saida: str, workers: int = 3, de: float | None = None, ate: float | None = None, previa: bool = False) -> None:
    _node_ok()
    cmd = ["node", "render.js", "--storyboard", arq_sb, "--saida", saida, "--workers", str(workers)]
    if de is not None:
        cmd += ["--de", str(de)]
    if ate is not None:
        cmd += ["--ate", str(ate)]
    if previa:
        cmd += ["--preset", "veryfast", "--crf", "24"]
    t0 = time.time()
    subprocess.run(cmd, cwd=RENDERER, check=True)
    print(f"render 3D: {time.time() - t0:.0f}s")


def humores(h: dict) -> tuple[list, list]:
    segs, impactos = [], []
    trs = h["trechos"]
    for i, tr in enumerate(trs):
        a = 0.0 if i == 0 else tr["_t0"] - 0.3
        b = trs[i + 1]["_t0"] - 0.3 if i + 1 < len(trs) else 1e9
        hm = tr.get("trilha") or PAR.TRILHA_HUMOR.get(tr.get("emocao", "neutro"), "leve")
        if segs and segs[-1][2] == hm:
            segs[-1] = (segs[-1][0], b, hm)
        else:
            segs.append((a, b, hm))
        if tr.get("emocao") == "reviravolta" or tr.get("impacto"):
            impactos.append(round(H.ancora(tr, tr.get("impacto", "inicio")), 3))
    return segs, impactos


def montar_audio_e_video(h: dict, narr: dict, sb: dict, pasta: str, video_mudo: str, destino: str, so_audio: bool = False) -> str:
    dur = sb["meta"]["duracao"]
    # trilha: autorizada pelo usuário ou composta
    mus = h.get("musica") or {}
    if mus.get("arquivo"):
        if not mus.get("autorizada"):
            raise SystemExit("musica.arquivo exige \"autorizada\": true (só use música que você tem direito de usar)")
        arq_mus = os.path.join(os.path.dirname(h["_arquivo"]), mus["arquivo"])
        if not os.path.isfile(arq_mus):
            arq_mus = os.path.join(RAIZ, mus["arquivo"])
        if not os.path.isfile(arq_mus):
            raise SystemExit(f"música não encontrada: {mus['arquivo']}")
    else:
        segs, impactos = humores(h)
        fin = sb["meta"].get("final")
        if fin:      # tela final: a música corta seco junto com a imagem; o efeito de suspense fecha o vídeo
            arq_mus = trilha.arquivo(segs, fin["t0"], mus.get("bpm", PAR.BPM), mus.get("semente", 1), [i for i in impactos if i < fin["t0"]], corte_seco=True)
        else:
            arq_mus = trilha.arquivo(segs, dur, mus.get("bpm", PAR.BPM), mus.get("semente", 1), impactos)
    eventos = json.load(open(video_mudo.replace(".mp4", "_eventos.json")))
    arq_sfx, contagem = sfx.cama(eventos, dur, os.path.join(pasta, "efeitos.wav"))
    print(f"efeitos: {sum(contagem.values())} eventos {dict(sorted(contagem.items()))}")
    proj = {
        "_sobre": f"Mixagem final do Roblox Cinematic Stories: {h.get('titulo', '')}",
        "saida": {"arquivo": os.path.abspath(destino), "formato": "vertical", "fps": sb["meta"]["fps"], "qualidade": "alta", "lufs": PAR.LUFS},
        "clipes": [{"arquivo": os.path.abspath(video_mudo)}],
        "audios": [
            {"arquivo": narr["arquivo"], "tipo": "voz", "volume": 1.0},
            {"arquivo": arq_mus, "tipo": "musica", "volume": mus.get("volume", PAR.TRILHA_VOLUME), "abaixar_com_voz": True, "repetir": False,
             "fade_saida": 0.0 if sb["meta"].get("final") else 0.3},
            {"arquivo": arq_sfx, "tipo": "efeito", "volume": PAR.SFX_VOLUME},
        ],
    }
    arq_proj = os.path.join(pasta, "mixagem.json")
    json.dump(proj, open(arq_proj, "w"), ensure_ascii=False, indent=1)
    cmd = [sys.executable, "-m", "motor_edicao", "renderizar", arq_proj] + (["--so-audio"] if so_audio else [])
    subprocess.run(cmd, cwd=RAIZ, check=True)
    return destino


def gerar(caminho: str, workers: int = 3, previa: bool = False, so_audio: bool = False, de=None, ate=None) -> str:
    h, narr, sb, pasta = preparar(caminho)
    arq_sb = os.path.join(pasta, "storyboard.json")
    video_mudo = os.path.join(pasta, "video_mudo.mp4")
    if not so_audio:
        renderizar_video(arq_sb, video_mudo, workers, de, ate, previa)
    rel = json.load(open(video_mudo.replace(".mp4", "_validacao.json")))
    vr = validacao.render(rel, sb["meta"]["fps"])
    json.dump(vr, open(os.path.join(pasta, "validacao_render.json"), "w"), ensure_ascii=False, indent=1)
    for a in vr["avisos"]:
        print("  aviso do render:", a)
    for e in vr["erros"]:
        print("  ERRO do render:", e)
    nome = os.path.basename(pasta)
    destino = os.path.join(RAIZ, "video_pronto", f"{nome}{'_previa' if previa else ''}.mp4")
    os.makedirs(os.path.dirname(destino), exist_ok=True)
    if de is not None or ate is not None:
        print(f"trecho renderizado (sem mixagem): {video_mudo}")
        return video_mudo
    montar_audio_e_video(h, narr, sb, pasta, video_mudo, destino, so_audio)
    vf = validacao.arquivo_final(destino, sb["meta"]["duracao"], sb["meta"]["fps"])
    json.dump(vf, open(os.path.join(pasta, "validacao_final.json"), "w"), ensure_ascii=False, indent=1)
    for a in vf["avisos"]:
        print("  aviso do arquivo:", a)
    for e in vf["erros"]:
        print("  ERRO do arquivo:", e)
    print(f"\npronto: {destino}  ({vf['duracao']:.1f}s, {vf['lufs']} LUFS)")
    if vr["erros"] or vf["erros"]:
        print("ATENÇÃO: há erros de validação acima — confira antes de publicar.")
    return destino
