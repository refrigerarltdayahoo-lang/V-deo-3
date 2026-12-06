"""Monta a narração contínua e a linha do tempo do vídeo.

Lê audio/voz/<id>.mp3 + .palavras.json, corta o silêncio das pontas, encurta pausas longas
dentro de cada fala e encosta as falas com um respiro curto (ritmo de Reels).

Saídas:
  build/audio/voice.wav   narração montada (48 kHz, mono)
  src/timeline.js         window.TL = {dur, falas:[{id, quem, texto, t0, t1, palavras:[{p,t0,t1}]}]}

Uso: python3 tools/montar_linha.py
"""
import json
import os
import subprocess

import numpy as np
from scipy.io import wavfile

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SR = 48000
LEAD = 0.12          # entrada antes da primeira palavra
GAP = 0.13           # respiro padrão entre falas
PAUSA_MAX = 0.22     # pausa interna máxima (vírgula/ponto dentro da fala)
TAIL = 0.0           # o vídeo corta seco no fim da última fala (+ CAUDA abaixo)
CAUDA = 0.55
# respiros especiais antes de certas falas (efeito dramático ou troca de personagem)
GAP_ANTES = {"L02": 0.06, "L03": 0.16, "L07": 0.15, "L08": 0.32, "L09": 0.14, "L11": 0.18, "L14": 0.25, "L15": 0.10, "L16": 0.22,
             "L17": 0.10, "L18": 0.18, "L19": 0.28, "L20": 0.32, "L22": 0.30, "L26": 0.35, "L27": 0.08}


def ler(idf):
    mp3 = os.path.join(RAIZ, "audio", "voz", f"{idf}.mp3")
    tmp = os.path.join(RAIZ, "build", "audio", f"_{idf}.wav")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", mp3, "-ac", "1", "-ar", str(SR), tmp], check=True)
    _, x = wavfile.read(tmp)
    os.remove(tmp)
    return x.astype(np.float32) / 32768.0


def trechos_com_som(x, lim_db=-42, janela=0.01):
    n = int(janela * SR)
    m = len(x) // n
    e = 20 * np.log10(np.sqrt((x[: m * n].reshape(m, n) ** 2).mean(1)) + 1e-9)
    on = e > lim_db
    segs, i = [], 0
    while i < m:
        if on[i]:
            j = i
            while j < m and on[j]:
                j += 1
            segs.append([i * janela, j * janela])
            i = j
        else:
            i += 1
    # junta pedaços separados por menos de 60 ms
    out = []
    for s in segs:
        if out and s[0] - out[-1][1] < 0.06:
            out[-1][1] = s[1]
        else:
            out.append(s)
    return out


def main():
    rot = json.load(open(os.path.join(RAIZ, "dados", "roteiro.json"), encoding="utf-8"))
    os.makedirs(os.path.join(RAIZ, "build", "audio"), exist_ok=True)
    pedacos, falas, t = [], [], LEAD
    for k, f in enumerate(rot["falas"]):
        x = ler(f["id"])
        pal = json.load(open(os.path.join(RAIZ, "audio", "voz", f"{f['id']}.palavras.json"), encoding="utf-8"))["palavras"]
        segs = trechos_com_som(x)
        a = max(0.0, segs[0][0] - 0.03)
        b = min(len(x) / SR, segs[-1][1] + 0.06)
        # mapa por partes: tempo dentro do clipe -> tempo comprimido
        mapa, y, cur = [], [], 0.0
        blocos = []
        for i, s in enumerate(segs):
            s0 = a if i == 0 else s[0]
            s1 = b if i == len(segs) - 1 else s[1]
            if i > 0:
                pausa = s0 - segs[i - 1][1]
                nova = min(pausa, PAUSA_MAX)
                blocos.append(("sil", segs[i - 1][1], s0, nova))
            blocos.append(("som", s0, s1, s1 - s0))
        for tipo, s0, s1, d in blocos:
            mapa.append((s0, s1, cur, cur + d))
            if tipo == "som":
                seg = x[int(s0 * SR): int(s1 * SR)].copy()
                fd = int(0.006 * SR)
                if len(seg) > 2 * fd:
                    seg[:fd] *= np.linspace(0, 1, fd)
                    seg[-fd:] *= np.linspace(1, 0, fd)
                y.append(seg)
            else:
                y.append(np.zeros(int(round(d * SR)), np.float32))
            cur += d

        def M(tc):
            for s0, s1, c0, c1 in mapa:
                if tc <= s1:
                    if tc <= s0:
                        return c0
                    return c0 + (tc - s0) * (c1 - c0) / max(1e-6, (s1 - s0))
            return mapa[-1][3]

        clip = np.concatenate(y)
        if k > 0:
            t += GAP_ANTES.get(f["id"], GAP)
        t0 = t
        palavras = [{"p": w["p"], "t0": round(t0 + M(w["t0"]), 3), "t1": round(t0 + M(w["t1"]), 3)} for w in pal]
        pedacos.append((t0, clip))
        t = t0 + len(clip) / SR
        falas.append({"id": f["id"], "quem": f["quem"], "texto": f["texto"], "t0": round(t0, 3), "t1": round(t, 3),
                      "palavras": palavras})
    dur = round((t + CAUDA) * 30) / 30
    voz = np.zeros(int(round(dur * SR)) + SR, np.float32)
    for t0, c in pedacos:
        i = int(round(t0 * SR))
        voz[i: i + len(c)] += c
    voz = voz[: int(round(dur * SR))]
    wavfile.write(os.path.join(RAIZ, "build", "audio", "voice.wav"), SR, (np.clip(voz, -1, 1) * 32767).astype(np.int16))
    tl = {"dur": dur, "dia": rot.get("dia", 1), "dias": rot["dias_para_ceia"], "falas": falas}
    with open(os.path.join(RAIZ, "src", "timeline.js"), "w", encoding="utf-8") as fh:
        fh.write("// Gerado por tools/montar_linha.py. Não editar à mão.\nwindow.TL = ")
        json.dump(tl, fh, ensure_ascii=False, indent=1)
        fh.write(";\n")
    for f in falas:
        print(f"{f['id']} {f['t0']:6.2f}-{f['t1']:6.2f} ({f['t1']-f['t0']:4.2f}s) {f['quem']:<9} {f['texto']}")
    print("duração do vídeo:", dur)


if __name__ == "__main__":
    main()
