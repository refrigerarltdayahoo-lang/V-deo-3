"""Linha de comando do Roblox Cinematic Stories.

    python3 -m roblox_cinematic_stories instalar
    python3 -m roblox_cinematic_stories catalogo                       # cenários, marcas, assentos, objetos, expressões
    python3 -m roblox_cinematic_stories gerar-historia --familia cidade_regra --semente 4 -o historias/x.json
    python3 -m roblox_cinematic_stories storyboard historias/x.json   # narração + storyboard + validação (sem render)
    python3 -m roblox_cinematic_stories quadros historias/x.json [--tempos 1,5,9]   # quadros-chave para conferir
    python3 -m roblox_cinematic_stories renderizar historias/x.json [--previa] [--workers 3] [--so-audio]
    python3 -m roblox_cinematic_stories conferir historias/x.json     # valida e transcreve o vídeo pronto
"""
from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys

from . import pipeline


def _folha(pngs: list[str], destino: str, colunas: int = 4) -> str:
    """Junta os quadros numa folha (para olhar tudo de uma vez)."""
    if not pngs:
        return ""
    n = len(pngs)
    linhas = (n + colunas - 1) // colunas
    entradas = sum((["-i", p] for p in pngs), [])
    filtros = "".join(f"[{i}]scale=270:480[v{i}];" for i in range(n))
    vazios = colunas * linhas - n
    for k in range(vazios):
        filtros += f"color=black:s=270x480:d=1[e{k}];"
    cel = [f"[v{i}]" for i in range(n)] + [f"[e{k}]" for k in range(vazios)]
    for li in range(linhas):
        filtros += "".join(cel[li * colunas:(li + 1) * colunas]) + f"hstack={colunas}[l{li}];"
    filtros += "".join(f"[l{li}]" for li in range(linhas)) + (f"vstack={linhas}" if linhas > 1 else "null")
    subprocess.run(["ffmpeg", "-v", "error", "-y", *entradas, "-filter_complex", filtros, "-frames:v", "1", destino], check=True)
    return destino


def main(argv=None):
    ap = argparse.ArgumentParser(prog="python3 -m roblox_cinematic_stories", description="Histórias animadas 3D em blocos, do roteiro ao MP4.")
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("instalar", help="instala o renderer (three.js, Playwright/Chromium) e o narrador")
    c = sub.add_parser("catalogo", help="mostra cenários, marcas, assentos, objetos e expressões disponíveis")
    c.add_argument("--json", action="store_true")
    g = sub.add_parser("gerar-historia", help="cria uma história original completa (JSON) a partir de uma família de premissas")
    g.add_argument("--familia", default="cidade_regra")
    g.add_argument("--semente", type=int, default=1)
    g.add_argument("-o", "--saida", required=True)
    s = sub.add_parser("storyboard", help="narração + storyboard + validação, sem render")
    s.add_argument("historia")
    q = sub.add_parser("quadros", help="renderiza quadros soltos para conferir (padrão: momentos-chave)")
    q.add_argument("historia")
    q.add_argument("--tempos", default="")
    r = sub.add_parser("renderizar", help="vídeo completo: render 3D + trilha + efeitos + mixagem")
    r.add_argument("historia")
    r.add_argument("--workers", type=int, default=3)
    r.add_argument("--previa", action="store_true", help="codificação rápida (mesma imagem, arquivo menor)")
    r.add_argument("--so-audio", action="store_true", help="refaz só trilha/efeitos/mixagem sobre o render que já existe")
    r.add_argument("--de", type=float)
    r.add_argument("--ate", type=float)
    k = sub.add_parser("conferir", help="valida o storyboard, o render e o arquivo final; transcreve o que se ouve")
    k.add_argument("historia")
    a = ap.parse_args(argv)

    if a.cmd == "instalar":
        pipeline.instalar()
    elif a.cmd == "catalogo":
        cat = pipeline.catalogo(forcar=True)
        if a.json:
            print(json.dumps(cat, ensure_ascii=False, indent=1))
            return
        for nome, c in cat["cenarios"].items():
            print(f"\n[{nome}] luz {c['luz']}{' (interior)' if c['interior'] else ''}")
            print("  marcas:   ", ", ".join(c["marcas"]))
            print("  assentos: ", ", ".join(x for x in c["assentos"] if not x.endswith("_1")))
            print("  objetos:  ", ", ".join(c["objetos"]))
        for k in ("objetos", "expressoes", "idades", "planos", "icones", "indicadores"):
            print(f"\n{k}: {', '.join(cat[k])}")
    elif a.cmd == "gerar-historia":
        from .gerador import gerar
        h = gerar(a.familia, a.semente)
        os.makedirs(os.path.dirname(os.path.abspath(a.saida)), exist_ok=True)
        json.dump(h, open(a.saida, "w"), ensure_ascii=False, indent=1)
        print(f"{a.saida}: \"{h['titulo']}\" ({len(h['trechos'])} trechos, ~{sum(len(t['texto'].split()) for t in h['trechos'])} palavras)")
    elif a.cmd == "storyboard":
        pipeline.preparar(a.historia)
    elif a.cmd == "quadros":
        h, narr, sb, pasta = pipeline.preparar(a.historia)
        if a.tempos:
            tempos = [float(x) for x in a.tempos.split(",")]
        else:   # meio de cada plano + momentos-chave (PUF, indicadores)
            tempos = sorted({round((p["t0"] + p["t1"]) / 2, 2) for p in sb["planos"]})
        pngs = pipeline.quadros(os.path.join(pasta, "storyboard.json"), tempos, os.path.join(pasta, "quadros"))
        folha = _folha(pngs, os.path.join(pasta, "quadros", "folha.jpg"), colunas=6)
        print(f"{len(pngs)} quadros; folha: {folha}")
    elif a.cmd == "renderizar":
        pipeline.gerar(a.historia, a.workers, a.previa, a.so_audio, a.de, a.ate)
    elif a.cmd == "conferir":
        h, narr, sb, pasta = pipeline.preparar(a.historia)
        nome = os.path.basename(pasta)
        final = os.path.join(pipeline.RAIZ, "video_pronto", f"{nome}.mp4")
        if not os.path.isfile(final):
            sys.exit(f"ainda não há vídeo pronto em {final}")
        from . import validacao
        rel = json.load(open(os.path.join(pasta, "video_mudo_validacao.json")))
        vr = validacao.render(rel, sb["meta"]["fps"])
        vf = validacao.arquivo_final(final, sb["meta"]["duracao"], sb["meta"]["fps"])
        for titulo, v in (("render", vr), ("arquivo", vf)):
            for e in v["erros"]:
                print(f"ERRO ({titulo}):", e)
            for w in v["avisos"]:
                print(f"aviso ({titulo}):", w)
        print(f"duração {vf['duracao']:.2f}s, {vf['lufs']} LUFS")
        try:   # o que se ouve no arquivo final x o roteiro
            from motor_edicao import transcricao
            ok, _ = transcricao.disponivel()
            if ok:
                ouvido = transcricao.texto_corrido(transcricao.transcrever(final))
                print("\nouvido no vídeo final:\n" + ouvido)
        except Exception as e:  # transcrição é opcional
            print("transcrição indisponível:", e)


if __name__ == "__main__":
    main()
