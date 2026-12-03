"""Camada gráfica animada com Remotion (pasta remotion/ do repositório).

O motor faz a base (cortes, zoom, marca d'água, áudio tratado) e escreve um JSON com tudo que a
camada precisa, com os tempos já resolvidos: legendas palavra a palavra com palavra-chave em
destaque, pílula de capítulo, cartões de vidro, cenas de tela cheia e texto atrás da pessoa.
O Remotion desenha por cima da base e o motor junta o áudio no final.

No projeto, a seção "graficos":
  "destaques": ["editar seus vídeos", "Claude"]     palavras-chave da legenda (serifa itálica limão)
  "posicao_legenda": 0.74                           altura da legenda (fração da tela)
  "capitulos": [{"em": ..., "titulo": "o que é"}]   pílula de passo no topo
  "cartoes": [{"tipo": "selo"|"lista"|"chips"|"prompt"|"comentario", "em", "ate", "posicao": "topo"|"baixo", ...}]
  "cenas": [{"tipo": "pastas", "em", "ate", "titulo", "destaque", "janela", "itens": [...], "realces": [...]}]
  "atras": [{"texto": "canal grande", "em", "ate", "y": 0.2}]   texto gigante atrás da pessoa
  "sons": true                                      pop/whoosh automáticos nos cartões e cenas
"""

from __future__ import annotations

import hashlib
import json
import os
import shutil
import subprocess
import sys

from .util import ErroProjeto, fmt_tempo

PASTA_REMOTION = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "remotion")
FIM = ".!?…"


def chromium() -> str | None:
    for c in (os.environ.get("MOTOR_CHROMIUM"), "/opt/pw-browsers/chromium", shutil.which("chromium"),
              shutil.which("chromium-browser"), shutil.which("google-chrome")):
        if c and os.path.exists(c):
            return c
    return None   # o Remotion baixa o próprio navegador na primeira vez


def disponivel() -> tuple[bool, str]:
    if not os.path.isdir(os.path.join(PASTA_REMOTION, "node_modules", "remotion")):
        return False, "Remotion não instalado (rode: python3 -m motor_edicao instalar)"
    if not shutil.which("npx"):
        return False, "Node.js/npx não encontrado"
    return True, ""


# --------------------------------------------------------------------------- legendas
def _norm(t: str) -> str:
    from .transcricao import _normalizar
    return _normalizar(t)


def legendas(projeto, g: dict) -> list[dict]:
    from .legendas import _corrigir
    palavras = projeto.palavras_saida()
    correcoes = dict(projeto.correcoes or {})
    correcoes.update(g.get("correcoes", {}))
    ws = _corrigir(palavras, correcoes) if correcoes else [(p.inicio, p.fim, p.texto) for p in palavras]
    cenas = [(c["em"], c["ate"]) for c in g.get("cenas", [])]
    ws = [w for w in ws if not any(a - 0.05 <= w[0] < b for a, b in cenas)]
    # a palavra que aparece gigante atrás da pessoa sai da legenda (como no Reels: "comenta" + "kit" gigante)
    quebra_antes = set()
    for a in g.get("atras", []):
        alvo = [_norm(x) for x in a["texto"].split() if _norm(x)]
        nw = [_norm(w[2]) for w in ws]
        for i in range(len(ws) - len(alvo) + 1):
            if nw[i:i + len(alvo)] == alvo and a["em"] - 0.6 <= ws[i][0] <= a["ate"]:
                ws = ws[:i] + ws[i + len(alvo):]
                quebra_antes.add(round(ws[i][0], 3) if i < len(ws) else None)
                break
    # marca as palavras-chave (primeira ocorrência de cada uma)
    chave = [None] * len(ws)
    norm = [_norm(w[2]) for w in ws]
    for k, frase in enumerate(g.get("destaques", [])):
        alvo = [_norm(x) for x in frase.split() if _norm(x)]
        for i in range(len(ws) - len(alvo) + 1):
            if norm[i:i + len(alvo)] == alvo and all(chave[i + j] is None for j in range(len(alvo))):
                for j in range(len(alvo)):
                    chave[i + j] = k
                break
    grupos, atual = [], []
    for i, w in enumerate(ws):
        if atual:
            ant = ws[i - 1]
            junto = len(" ".join(x[2] for x, c in atual if c is None) + " " + w[2])
            ant_chave, esta_chave = atual[-1][1], chave[i]
            quebra = (w[0] - ant[1] > 0.45 or ant[2][-1:] in FIM or (junto > 30 and esta_chave is None)
                      or (ant_chave is not None and esta_chave != ant_chave) or round(w[0], 3) in quebra_antes)
            if quebra:
                grupos.append(atual)
                atual = []
        atual.append((w, chave[i]))
    if atual:
        grupos.append(atual)
    # bloco não termina em palavra de ligação ("e", "o", "pra"...): ela vai para o bloco seguinte
    from .legendas import _fraca
    for k in range(len(grupos) - 1):
        while len(grupos[k]) > 1 and grupos[k][-1][1] is None and _fraca(grupos[k][-1][0][2]) \
                and grupos[k + 1][0][0][0] - grupos[k][-1][0][1] < 0.3:
            grupos[k + 1].insert(0, grupos[k].pop())
    baixos = [(c["em"], c["ate"]) for c in g.get("cartoes", []) if c.get("posicao", "baixo") == "baixo"]
    saida = []
    for k, gr in enumerate(grupos):
        normais = [(w, c) for w, c in gr if c is None]
        destaque = [w for w, c in gr if c is not None]
        em = gr[0][0][0]
        ate = gr[-1][0][1] + 0.25
        if k + 1 < len(grupos):
            prox = grupos[k + 1][0][0][0]
            ate = prox if prox - ate < 0.4 else ate
        ate = min(ate, projeto.duracao)
        for a, _ in cenas:                     # não invade a tela cheia
            if em < a < ate:
                ate = a
        tira = lambda s: s.rstrip(",;:")  # noqa: E731
        saida.append({
            "em": round(em, 3), "ate": round(ate, 3),
            "palavras": [{"t": round(w[0], 3), "fim": round(w[1], 3), "texto": tira(w[2]) if j == len(normais) - 1 else w[2]}
                         for j, (w, _) in enumerate(normais)],
            "destaque": {"texto": tira(" ".join(w[2] for w in destaque)).rstrip(".!?"), "t": round(destaque[0][0], 3)}
            if destaque else None,
            "posicao": "topo" if any(a - 0.1 < ate and em < b for a, b in baixos) else "baixo",
        })
    return saida


def montar_props(projeto, video: str, W: int, H: int, F: int) -> dict:
    g = projeto.graficos or {}
    return {
        "fps": F, "largura": W, "altura": H, "quadros": round(projeto.duracao * F), "video": video,
        "posicao_legenda": g.get("posicao_legenda", 0.74),
        "legendas": legendas(projeto, g),
        "capitulos": g.get("capitulos", []),
        "cartoes": g.get("cartoes", []),
        "cenas": g.get("cenas", []),
        "atras": g.get("atras", []),
        "pessoa": [],
    }


# --------------------------------------------------------------------------- renderização
def renderizar(projeto, base: str, arquivo: str, W: int, H: int, F: int, silencioso: bool = False,
               rascunho: bool = False) -> str:
    ok, motivo = disponivel()
    if not ok:
        raise ErroProjeto(motivo)
    chave = hashlib.sha1(f"{os.path.abspath(arquivo)}|{os.getpid()}".encode()).hexdigest()[:10]
    pasta_pub = os.path.join(PASTA_REMOTION, "public", "trabalhos", chave)
    os.makedirs(pasta_pub, exist_ok=True)
    try:
        shutil.copy(base, os.path.join(pasta_pub, "base.mp4"))
        props = montar_props(projeto, f"trabalhos/{chave}/base.mp4", W, H, F)
        # recorte da pessoa para cada texto gigante "atrás"
        from .recorte import recortar
        for k, a in enumerate(props["atras"]):
            em, ate = max(0.0, a["em"] - 0.1), min(projeto.duracao, a["ate"] + 0.1)
            nome = f"pessoa_{k}.webm"
            if not silencioso:
                print(f"  recorte da pessoa para \"{a['texto']}\" ({fmt_tempo(em)}-{fmt_tempo(ate)})", file=sys.stderr)
            recortar(base, em, ate, os.path.join(pasta_pub, nome), W, H, silencioso)
            props["pessoa"].append({"src": f"trabalhos/{chave}/{nome}", "em": em, "ate": ate})
        arq_props = os.path.join(pasta_pub, "props.json")
        with open(arq_props, "w", encoding="utf-8") as f:
            json.dump(props, f, ensure_ascii=False)
        sem_audio = os.path.join(pasta_pub, "camada.mp4")
        cmd = ["npx", "remotion", "render", "src/index.ts", "Reels", sem_audio, f"--props={arq_props}",
               "--codec=h264", f"--crf={26 if rascunho else 12}", "--muted", "--log=error",
               "--image-format=jpeg", f"--jpeg-quality={80 if rascunho else 94}"]
        navegador = chromium()
        if navegador:
            cmd.append(f"--browser-executable={navegador}")
        if not silencioso:
            print("  desenhando a camada gráfica (Remotion)...", file=sys.stderr, flush=True)
        proc = subprocess.run(cmd, cwd=PASTA_REMOTION, capture_output=True, text=True)
        if proc.returncode != 0 or not os.path.isfile(sem_audio):
            raise ErroProjeto("o Remotion falhou:\n  " + "\n  ".join((proc.stderr or proc.stdout).strip().splitlines()[-20:]))
        # áudio da base (já mixado e normalizado pelo motor); vídeo da camada convertido para a faixa de
        # cor padrão (o Remotion entrega "faixa cheia", que alguns celulares mostram lavado ou não abrem)
        s = projeto.saida
        proc = subprocess.run(["ffmpeg", "-v", "error", "-y", "-nostdin", "-i", sem_audio, "-i", base,
                               "-map", "0:v", "-map", "1:a", "-vf", "scale=in_range=pc:out_range=tv,format=yuv420p",
                               "-c:v", "libx264", "-preset", "veryfast" if rascunho else s.preset,
                               "-crf", "26" if rascunho else str(s.crf), "-color_range", "tv", "-colorspace", "bt709",
                               "-color_primaries", "bt709", "-color_trc", "bt709", "-c:a", "copy", "-shortest",
                               "-movflags", "+faststart", arquivo], capture_output=True, text=True)
        if proc.returncode != 0:
            raise ErroProjeto("falha ao juntar o áudio: " + proc.stderr.strip()[-300:])
        return arquivo
    finally:
        shutil.rmtree(pasta_pub, ignore_errors=True)
