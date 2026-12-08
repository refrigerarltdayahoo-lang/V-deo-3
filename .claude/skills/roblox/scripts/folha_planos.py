"""Uma imagem por plano do storyboard, em folhas de 12, para revisar a câmera do vídeo inteiro.

Rode da raiz do repositório (V-deo-3):
    python3 <pasta da skill>/scripts/folha_planos.py roblox_cinematic_stories/historias/<nome>.json

Gera saida/roblox/<nome>/planos_0.jpg, planos_1.jpg, ... (cada quadro com o tempo no canto).
"""
import glob
import json
import os
import subprocess
import sys


def main() -> None:
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    hist = sys.argv[1]
    if not os.path.isdir("roblox_cinematic_stories"):
        raise SystemExit("rode da raiz do repositório V-deo-3 (onde fica roblox_cinematic_stories/)")
    nome = json.load(open(hist, encoding="utf-8"))["nome"]
    saida = os.path.join("saida", "roblox", nome)
    arq_sb = os.path.join(saida, "storyboard.json")
    if not os.path.exists(arq_sb):
        subprocess.run([sys.executable, "-m", "roblox_cinematic_stories", "storyboard", hist], check=True)
    planos = json.load(open(arq_sb, encoding="utf-8"))["planos"]
    tempos = [f"{(p['t0'] + p['t1']) / 2:.2f}" for p in planos]

    pasta = os.path.join(saida, "quadros")
    for f in glob.glob(os.path.join(pasta, "quadro_*")):          # quadros de rodadas antigas confundem a folha
        os.remove(f)
    subprocess.run([sys.executable, "-m", "roblox_cinematic_stories", "quadros", hist, "--tempos", ",".join(tempos)], check=True)

    def tempo(arq: str) -> float:
        return float(os.path.basename(arq)[len("quadro_"):-len(".png")].replace("_", "."))
    pngs = sorted(glob.glob(os.path.join(pasta, "quadro_*.png")), key=tempo)

    folhas = []
    for k in range(0, len(pngs), 12):
        grupo = pngs[k:k + 12]
        entradas = [a for f in grupo for a in ("-i", f)]
        filtro = "".join(
            f"[{i}]scale=240:427,drawtext=text='{tempo(f):.2f}':fontcolor=white:fontsize=22:box=1:boxcolor=black@0.6:x=4:y=4[v{i}];"
            for i, f in enumerate(grupo))
        if len(grupo) == 1:                                     # xstack precisa de 2 entradas ou mais
            filtro = filtro.rstrip(";").rsplit("[v0]", 1)[0]
        else:
            filtro += "".join(f"[v{i}]" for i in range(len(grupo)))
            filtro += f"xstack=inputs={len(grupo)}:layout=" + "|".join(f"{(i % 6) * 240}_{(i // 6) * 427}" for i in range(len(grupo))) + ":fill=black"
        destino = os.path.join(saida, f"planos_{k // 12}.jpg")
        subprocess.run(["ffmpeg", "-v", "error", "-y", *entradas, "-filter_complex", filtro, destino], check=True)
        folhas.append(destino)
    print(f"{len(pngs)} planos")
    for f in folhas:
        print(os.path.abspath(f))


if __name__ == "__main__":
    main()
