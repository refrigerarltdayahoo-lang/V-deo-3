#!/usr/bin/env python3
"""Confere e junta os segmentos renderizados (build/segmentos/<cap>.mp4) e o mix (build/audio/mix.wav).
Antes de juntar, cada segmento é verificado: impressão digital igual à da linha do tempo atual, número de
quadros esperado, resolução, fps e decodificação sem erro. Só então a junção é feita sem recodificar
(concat -c copy) e o áudio entra como AAC 192 kbps.
Saída: ../video_pronto/BRASILEIRAO_2026_DOCUMENTARIO.mp4 (fora do git, como pede o CLAUDE.md).
Uso: python3 tools/exportar.py [--sem-decodificar]"""
import json
import os
import subprocess
import sys

RAIZ = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
SEG = os.path.join(RAIZ, "build", "segmentos")
_tl = open(os.path.join(RAIZ, "src", "timeline.js"), encoding="utf-8").read()
TL = json.loads(_tl[_tl.index("{"):_tl.rstrip().rstrip(";").rindex("}") + 1])
PLANO = json.load(open(os.path.join(RAIZ, "build", "plano_audio.json"), encoding="utf-8"))
if PLANO.get("previa"):
    raise SystemExit("a linha do tempo usa tempos estimados: rode tools/montar.py com as vozes transcritas")
SAIDA = os.path.join(os.path.dirname(RAIZ), "video_pronto", "BRASILEIRAO_2026_DOCUMENTARIO.mp4")
FPS = TL["fps"]


def impressao_atual():
    out = subprocess.run(["node", "render.js", "--impressoes"], cwd=RAIZ, capture_output=True, text=True, check=True).stdout
    return json.loads(out)


def main():
    imp = impressao_atual()
    erros, lista = [], []
    for i, cap in enumerate(TL["capitulos"]):
        mp4, meta = os.path.join(SEG, cap["id"] + ".mp4"), os.path.join(SEG, cap["id"] + ".json")
        f0 = round(cap["t0"] * FPS)
        f1 = round(TL["duracao"] * FPS) if i == len(TL["capitulos"]) - 1 else round(TL["capitulos"][i + 1]["t0"] * FPS)
        if not os.path.exists(mp4) or not os.path.exists(meta):
            erros.append(f"{cap['id']}: segmento não renderizado"); continue
        m = json.load(open(meta))
        if m["impressao"] != imp[cap["id"]]:
            erros.append(f"{cap['id']}: segmento desatualizado (a linha do tempo ou o motor mudou)"); continue
        pr = json.loads(subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-count_packets", "-show_entries",
                                        "stream=width,height,r_frame_rate,nb_read_packets", "-of", "json", mp4],
                                       capture_output=True, text=True).stdout)["streams"][0]
        n = int(pr["nb_read_packets"])
        if (pr["width"], pr["height"]) != (1920, 1080) or pr["r_frame_rate"] != f"{FPS}/1" or n != f1 - f0:
            erros.append(f"{cap['id']}: {pr['width']}x{pr['height']} {pr['r_frame_rate']} {n} quadros (esperado {f1 - f0})"); continue
        if "--sem-decodificar" not in sys.argv:
            r = subprocess.run(["ffmpeg", "-v", "error", "-i", mp4, "-f", "null", "-"], capture_output=True, text=True)
            if r.stderr.strip():
                erros.append(f"{cap['id']}: erro ao decodificar: {r.stderr.strip()[:200]}"); continue
        lista.append(mp4)
        print(f"ok {cap['id']}: {n} quadros", flush=True)
    if erros:
        print("\n".join(erros))
        raise SystemExit("segmentos com problema: renderize de novo (node render.js) antes de juntar")
    concat = os.path.join(RAIZ, "build", "segmentos.txt")
    open(concat, "w").write("".join(f"file '{p}'\n" for p in lista))
    so_video = os.path.join(RAIZ, "build", "video_sem_audio.mp4")
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", concat, "-c", "copy", so_video], check=True)
    os.makedirs(os.path.dirname(SAIDA), exist_ok=True)
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", so_video, "-i", os.path.join(RAIZ, "build", "audio", "mix.wav"),
                    "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
                    "-t", f"{TL['duracao']:.3f}", "-movflags", "+faststart",
                    "-metadata", "title=Brasileirão 2026: a história completa dos 20 clubes",
                    "-metadata", "comment=Fontes e licenças em FONTES_E_CREDITOS.md. Projeções de 2027 são análise nossa.",
                    SAIDA], check=True)
    os.remove(so_video)
    print("gravado", SAIDA, f"{os.path.getsize(SAIDA) / 1e6:.0f} MB")


if __name__ == "__main__":
    main()
