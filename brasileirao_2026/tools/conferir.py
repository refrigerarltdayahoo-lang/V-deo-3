#!/usr/bin/env python3
"""Controle de qualidade do vídeo final (sem passar pelo olho humano não se entrega).

Confere: formato/duração/fps/codecs; quadros pretos ou brancos fora das transições previstas;
congelamentos; loudness e pico verdadeiro; sincronia voz x imagem (retranscreve o áudio final com o
Whisper do motor e compara com o tempo planejado de cada palavra); legendas (ordem, sobreposição,
duração, tamanho de linha); imagens que faltaram no render; e gera folhas de quadros para olhar.
Uso: python3 tools/conferir.py   (vídeo em ../video_pronto/BRASILEIRAO_2026_DOCUMENTARIO.mp4)
     python3 tools/conferir.py --reaproveitar   refaz só as checagens de render e imagens, reaproveitando as medições
                                               (pretos, loudness, retranscrição) de build/qc/relatorio.json se o MP4
                                               não mudou desde então
"""
import json
import os
import re
import subprocess
import sys
import difflib
import unicodedata

RAIZ = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
sys.path.insert(0, os.path.dirname(RAIZ))
erros, avisos, ok = [], [], []


def run(cmd):
    return subprocess.run(cmd, capture_output=True, text=True)


def norm(p):
    p = unicodedata.normalize("NFD", p.lower())
    return re.sub(r"[^a-z0-9]", "", "".join(c for c in p if unicodedata.category(c) != "Mn"))


tl_txt = open(os.path.join(RAIZ, "src", "timeline.js"), encoding="utf-8").read()
TL = json.loads(tl_txt[tl_txt.index("{"):tl_txt.rstrip().rstrip(";").rindex("}") + 1])
PLANO = json.load(open(os.path.join(RAIZ, "build", "plano_audio.json"), encoding="utf-8"))
PREVIA = bool(PLANO.get("previa"))
VID = os.path.join(os.path.dirname(RAIZ), "video_pronto", "BRASILEIRAO_2026_DOCUMENTARIO.mp4")
SRT = os.path.join(RAIZ, "entrega", "LEGENDAS.srt")

REL = os.path.join(RAIZ, "build", "qc", "relatorio.json")
if "--reaproveitar" in sys.argv and os.path.exists(REL) and os.path.getmtime(VID) < os.path.getmtime(REL):
    rel = json.load(open(REL, encoding="utf-8"))
    antigos = ("render ", "imagens usadas", "fotos recusadas", "logs do render", "texto das legendas", "legendas diferem")
    ok = [x for x in rel["ok"] if not x.startswith(antigos)]
    avisos = [x for x in rel["avisos"] if not re.match(r"\d+ legendas;", x)]
    erros = [x for x in rel["erros"] if not x.startswith(antigos)]
    REAPROVEITADO = True
    dur = float(json.loads(run(["ffprobe", "-v", "error", "-show_format", "-of", "json", VID]).stdout)["format"]["duration"])
else:
    REAPROVEITADO = False

if not REAPROVEITADO:
    # 1. formato
    pr = json.loads(run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", VID]).stdout)
    v = [s for s in pr["streams"] if s["codec_type"] == "video"][0]
    a = [s for s in pr["streams"] if s["codec_type"] == "audio"][0]
    dur = float(pr["format"]["duration"])
    fps = eval(v["r_frame_rate"])
    (ok if (v["width"], v["height"]) == (1920, 1080) else erros).append(f"resolução {v['width']}x{v['height']}")
    (ok if v["codec_name"] == "h264" and a["codec_name"] == "aac" else erros).append(f"codecs {v['codec_name']} + {a['codec_name']}")
    (ok if abs(fps - 30) < 0.01 else erros).append(f"{fps:.2f} fps")
    faixa = (45 * 60, 60 * 60)
    (ok if faixa[0] <= dur <= faixa[1] else erros).append(f"duração {dur:.2f}s ({int(dur // 60)}:{dur % 60:04.1f}){' · prévia' if PREVIA else ''}")
    dv, da = float(v.get("duration", dur)), float(a.get("duration", dur))
    (ok if abs(dv - da) < 0.1 else erros).append(f"vídeo {dv:.2f}s x áudio {da:.2f}s")
    (ok if abs(dur - TL["duracao"]) < 0.1 else erros).append(f"duração planejada {TL['duracao']:.2f}s")

    # 2. pretos / brancos / congelamentos
    r = run(["ffmpeg", "-hide_banner", "-i", VID, "-vf", "blackdetect=d=0.2:pix_th=0.06,freezedetect=n=0.0008:d=2.5,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-",
             "-an", "-f", "null", "-"])
    pretos = re.findall(r"black_start:([\d.]+) black_end:([\d.]+)", r.stderr)
    pretos = [(float(x), float(y)) for x, y in pretos if not (float(x) < 0.4 or float(y) > dur - 1.0)]
    (ok if not pretos else erros).append(f"telas pretas inesperadas: {pretos or 'nenhuma'}")
    cong = re.findall(r"freeze_start: ([\d.]+)", r.stderr)
    cong_d = re.findall(r"freeze_duration: ([\d.]+)", r.stderr)
    (ok if not cong else avisos).append(f"trechos sem movimento > 2,5 s: {list(zip(cong, cong_d)) or 'nenhum'}")
    yavg = [float(x) for x in re.findall(r"YAVG=([\d.]+)", r.stdout)]
    brancos = [i / 30 for i, y in enumerate(yavg) if y > 225]
    (ok if not brancos else erros).append(f"quadros brancos: {len(brancos)}")
    escuros = sum(1 for y in yavg if y < 6)
    ok.append(f"quadros quase pretos (inclui abertura/fim): {escuros}")

    # 3. loudness
    r = run(["ffmpeg", "-hide_banner", "-i", VID, "-af", "ebur128=peak=true", "-vn", "-f", "null", "-"]).stderr
    res = r[r.rindex("Summary:"):]
    I = float(res.split("I:")[1].split("LUFS")[0]); TP = float(res.split("Peak:")[1].split("dBFS")[0])
    (ok if abs(I + 14) <= 0.6 else erros).append(f"loudness integrada {I} LUFS")
    (ok if TP <= -1.0 else erros).append(f"pico verdadeiro {TP} dBTP")

    # 4. sincronia: retranscreve o áudio final
    from motor_edicao.transcricao import transcrever  # noqa: E402
    ouvidas = transcrever(VID, "pt", avisar=False)
    plan = PLANO["palavras"]
    A = [norm(p["w"]) for p in plan]
    B = [norm(p.texto) for p in ouvidas]
    sm = difflib.SequenceMatcher(a=A, b=B, autojunk=False)
    difs = []
    for blk in sm.get_matching_blocks():
        for k in range(blk.size):
            if len(A[blk.a + k]) >= 4:
                difs.append(ouvidas[blk.b + k].inicio - plan[blk.a + k]["a"])
    difs.sort()
    med = difs[len(difs) // 2] if difs else 99
    casadas = sum(b.size for b in sm.get_matching_blocks())
    (ok if abs(med) < 0.12 else erros).append(f"sincronia voz x plano: mediana {med * 1000:+.0f} ms em {len(difs)} palavras")
    (ok if casadas / len(A) > 0.85 else erros).append(f"palavras do roteiro reconhecidas no áudio final: {casadas}/{len(A)} ({100 * casadas / len(A):.0f}%)")
    # falas que sumiram: trechos longos do roteiro sem nenhuma palavra reconhecida
    falt, run_ = [], 0
    casa = set()
    for blk in sm.get_matching_blocks():
        casa.update(range(blk.a, blk.a + blk.size))
    for i in range(len(A)):
        run_ = run_ + 1 if i not in casa else 0
        if run_ == 6:
            falt.append(" ".join(p["w"] for p in plan[i - 5:i + 1]))
    (ok if not falt else avisos).append(f"sequências de 6+ palavras não reconhecidas: {falt or 'nenhuma'}")

# 5. legendas (rápido: roda também com --reaproveitar)
cues = re.findall(r"(\d+)\n(\d\d:\d\d:\d\d,\d{3}) --> (\d\d:\d\d:\d\d,\d{3})\n(.*?)(?:\n\n|\Z)", open(SRT, encoding="utf-8").read(), re.S)
def seg(s):
    h, m, r_ = s.split(":"); s2, ms = r_.split(",")
    return int(h) * 3600 + int(m) * 60 + int(s2) + int(ms) / 1000
prob = []
fim_ant = 0
for n, a_, b_, txt in cues:
    txt = txt.strip()
    ta, tb = seg(a_), seg(b_)
    if ta < fim_ant - 1e-3: prob.append(f"{n}: sobrepõe a anterior")
    if not (0.85 <= tb - ta <= 7.5): prob.append(f"{n}: dura {tb - ta:.2f}s")
    if any(len(l) > 44 for l in txt.split("\n")): prob.append(f"{n}: linha longa")
    if len(txt.split("\n")) > 2: prob.append(f"{n}: mais de 2 linhas")
    if tb > dur: prob.append(f"{n}: passa do fim do vídeo")
    fim_ant = tb
texto_srt = " ".join(t.replace("\n", " ") for *_, t in cues)
narr = json.load(open(os.path.join(RAIZ, "dados", "narracao.json"), encoding="utf-8"))
texto_rot = " ".join(re.sub(r"\[\[[^\]]*\]\]\s*", "", c["texto"]) for c in narr["capitulos"])
igual = texto_srt.split() == texto_rot.split()
(ok if igual else erros).append("texto das legendas = roteiro final" if igual else "legendas diferem do roteiro")
(ok if not prob else avisos).append(f"{len(cues)} legendas; problemas: {prob[:8] or 'nenhum'}")

# 6. imagens e erros do render. Vale o estado final: o render é retomado em várias rodadas e um log antigo pode
# avisar de uma foto que ainda não tinha baixado, num capítulo deixado de fora e renderizado depois.
# (tools/exportar.py já recusa segmento cuja impressão digital, que inclui o tamanho de cada foto, não bate com a atual.)
def checar_render():
    usadas = set()
    for p in TL["planos"]:
        for k in [p.get("img")] + list(p.get("fotos") or []):
            if k:
                usadas.add(k)
    faltam = sorted(k for k in usadas if not os.path.exists(os.path.join(RAIZ, "assets", "fotos", k)))
    rec_arq = os.path.join(RAIZ, "dados", "fotos_recusadas.json")
    rec = set(json.load(open(rec_arq, encoding="utf-8"))) if os.path.exists(rec_arq) else set()
    recusadas_usadas = sorted(usadas & rec)
    logs = [os.path.join(RAIZ, "build", f) for f in os.listdir(os.path.join(RAIZ, "build")) if f.startswith("render") and f.endswith(".log")]
    pag = [l for f in logs for l in open(f, encoding="utf-8") if "ERRO NA PÁGINA" in l]
    ainda = sorted({n.strip() for f in logs for l in open(f, encoding="utf-8") if "IMAGENS FALTANDO" in l
                    for n in l.split(":", 1)[1].split(",") if not os.path.exists(os.path.join(RAIZ, "assets", "fotos", n.strip()))})
    res = []
    res.append((not faltam, f"imagens usadas no vídeo presentes: {len(usadas) - len(faltam)}/{len(usadas)}" + (f" · faltam {faltam}" if faltam else "")))
    res.append((not recusadas_usadas, f"fotos recusadas fora do vídeo: {recusadas_usadas or 'ok'}"))
    res.append((not pag and not ainda, f"logs do render: {len(pag)} erro(s) de página; imagens que continuam faltando: {ainda or 'nenhuma'}"))
    return res


for bom, msg in checar_render():
    (ok if bom else erros).append(msg)

if not REAPROVEITADO:
    # 7. folhas de quadros (uma imagem a cada 12 s)
    os.makedirs(os.path.join(RAIZ, "build", "qc"), exist_ok=True)
    run(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", VID, "-vf", "fps=1/20,scale=480:-1,tile=5x5", os.path.join(RAIZ, "build", "qc", "folha_%02d.jpg")])

print("\n== CONFERÊNCIA DO VÍDEO FINAL ==" + (" (medições reaproveitadas: o MP4 não mudou)" if REAPROVEITADO else ""))
for s in ok: print("  ok   ", s)
for s in avisos: print("  aviso", s)
for s in erros: print("  ERRO ", s)
print(f"\n{len(erros)} erro(s), {len(avisos)} aviso(s)")
json.dump({"ok": ok, "avisos": avisos, "erros": erros}, open(os.path.join(RAIZ, "build", "qc", "relatorio.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
sys.exit(1 if erros else 0)
