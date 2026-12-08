"""Validações automáticas: do storyboard (antes de gastar tempo renderizando) e do render
(relatório que o renderer grava quadro a quadro) e do arquivo final.

Erros bloqueiam a entrega; avisos aparecem no relatório."""
from __future__ import annotations

import json
import subprocess
from collections import Counter, defaultdict

from . import parametros as PAR

ACOES = {"andar", "correr", "ir", "virar", "sentar", "deitar", "cair_sentado", "levantar", "olhar", "expressao", "falar", "segurar",
         "pegar", "transformar", "pular", "acenar", "apontar", "comemorar", "rir", "chorar", "triste", "surpreso", "assustado", "pensar",
         "conversar", "falar_gestos", "digitar", "ler", "segurar_frente", "mostrar", "bracos_cruzados", "maos_cintura", "cocar_cabeca",
         "facepalm", "encolher", "bocejar", "dancar", "bater_palmas", "acenar_sim", "negar", "olhar_cima", "careta", "cansado", "bravo",
         "comer", "entregar", "abracar", "tocar", "alcancar", "abrir", "fechar"}
EFEITOS = {"puf", "confete", "dinheiro", "lagrimas", "onomatopeia", "tremor", "interrogacao", "exclamacao", "coracoes", "suor", "brilhos",
           "zzz", "raiva", "lampada", "tontura", "som"}
# tipos de problema do render: (gravidade, quadros tolerados antes de virar erro)
RENDER = {
    "pe_deslizando": ("erro", 3), "perna_esticada": ("aviso", 6), "teletransporte": ("erro", 0), "aparencia_mudou_sem_efeito": ("erro", 0),
    "atravessando_objeto": ("erro", 2), "personagens_se_atravessando": ("erro", 2), "camera_dentro_de_objeto": ("erro", 0),
    "camera_fora_do_comodo": ("erro", 0), "camera_dentro_de_personagem": ("erro", 0), "camera_parada_longa": ("aviso", 0),
    "quadro_sem_personagem": ("aviso", 8), "legenda_sobre_rosto": ("aviso", 0), "camera_sem_angulo_livre": ("aviso", 0),
}


def storyboard(sb: dict, catalogo: dict | None = None, duracao_alvo=None) -> dict:
    erros, avisos = [], []
    dur = sb["meta"]["duracao"]
    alvo = tuple(duracao_alvo or PAR.DURACAO_ALVO)
    if not (alvo[0] <= dur <= alvo[1]):
        avisos.append(f"duração {dur:.1f}s fora de {alvo[0]:.0f}–{alvo[1]:.0f}s")
    seqs = {s["id"]: s for s in sb["sequencias"]}
    cats = (catalogo or {}).get("cenarios", {})
    objs_cat = set((catalogo or {}).get("objetos", []))
    for s in sb["sequencias"]:
        onde = f"sequência {s['id']} ({s.get('nome', s['cenario'])})"
        c = cats.get(s["cenario"])
        if catalogo and not c:
            erros.append(f"{onde}: cenário '{s['cenario']}' não existe ({', '.join(cats)})")
            continue
        atores = set(s["atores"])
        for a, d in s["atores"].items():
            ini = d.get("inicio", {})
            for k in ("marca",):
                if c and ini.get(k) and ini[k] not in c["marcas"]:
                    erros.append(f"{onde}: marca '{ini[k]}' de {a} não existe (há: {', '.join(c['marcas'])})")
            for k in ("assento", "deitado"):
                if c and ini.get(k) and ini[k] not in c["assentos"]:
                    erros.append(f"{onde}: assento '{ini[k]}' de {a} não existe (há: {', '.join(c['assentos'])})")
        ids_obj = {o["id"] for o in s.get("objetos", [])}
        for o in s.get("objetos", []):
            if catalogo and o["tipo"] not in objs_cat:
                erros.append(f"{onde}: objeto do tipo '{o['tipo']}' não existe")
        for a in s["acoes"]:
            if a["tipo"] not in ACOES:
                erros.append(f"{onde}: ação '{a['tipo']}' desconhecida (t={a['t0']:.2f})")
            if a.get("quem") and a["quem"] not in atores:
                erros.append(f"{onde}: '{a['quem']}' age mas não está na cena")
            for chave in ("para", "alvo", "com"):
                v = a.get(chave)
                if isinstance(v, str) and c and a["tipo"] != "transformar":
                    if v not in atores and v not in c["marcas"] and v not in ids_obj and v not in c["objetos"] and v not in c["assentos"] and v != "camera":
                        erros.append(f"{onde}: '{v}' ({a['tipo']} de {a.get('quem')}) não é ator, marca ou objeto desta cena")
            if a["tipo"] in ("sentar", "deitar") and c and a.get("em") not in c["assentos"]:
                erros.append(f"{onde}: assento '{a.get('em')}' não existe (há: {', '.join(c['assentos'])})")
            if a["tipo"] == "transformar" and a["para"] not in (sb["elenco"][a["quem"]].get("variantes") or {}) and a["para"] != "base":
                erros.append(f"{onde}: {a['quem']} não tem a variante '{a['para']}'")
            if not (s["t0"] - 3.0 <= a["t0"] <= s["t1"] + 0.05):     # começar antes do corte é válido (já entra fazendo)
                avisos.append(f"{onde}: ação {a['tipo']} de {a.get('quem')} em {a['t0']:.2f}s fica fora da sequência ({s['t0']:.2f}–{s['t1']:.2f})")
        for e in s["efeitos"]:
            if e["tipo"] not in EFEITOS:
                erros.append(f"{onde}: efeito '{e['tipo']}' desconhecido")
        # transformação sem PUF por perto
        for a in s["acoes"]:
            if a["tipo"] == "transformar" and not any(e["tipo"] == "puf" and e.get("quem") == a["quem"] and abs(e["t"] - a["t0"]) < 0.5 for e in s["efeitos"]):
                erros.append(f"{onde}: {a['quem']} muda de aparência em {a['t0']:.2f}s sem PUF (mudança sem explicação)")
    # planos
    pl = sb["planos"]
    duracoes = [p["t1"] - p["t0"] for p in pl]
    for i, p in enumerate(pl):
        d = p["t1"] - p["t0"]
        if p["seq"] not in seqs:
            erros.append(f"plano {i}: sequência {p['seq']} não existe")
        if d < 0.4:
            erros.append(f"plano {i} ({p['t0']:.2f}s) dura só {d:.2f}s")
        if d > PAR.PLANO_MAX + 0.6:
            avisos.append(f"plano {i} ({p['t0']:.2f}s) longo: {d:.1f}s")
        if d > PAR.PLANO_MAX_FIXO and p.get("mov", "fixo") == "fixo":
            avisos.append(f"plano {i} ({p['t0']:.2f}s): câmera parada por {d:.1f}s")
        if i and abs(pl[i - 1]["t1"] - p["t0"]) > 1e-3:
            erros.append(f"planos {i - 1}/{i} não emendam ({pl[i - 1]['t1']} → {p['t0']})")
    fim_planos = (sb["meta"].get("final") or {}).get("t0", dur)     # tela final (CONTINUA...) não tem plano: é só o cartão
    if pl and (abs(pl[0]["t0"]) > 1e-3 or abs(pl[-1]["t1"] - fim_planos) > 1e-3):
        erros.append("os planos não cobrem o vídeo inteiro")
    # gancho: algo acontece nos 2 primeiros segundos
    cedo = any(e["t"] < 2.2 for s in sb["sequencias"] for e in s["efeitos"]) or any(
        len(i["valores"]) > 1 and i["valores"][1][0] < 2.2 for s in sb["sequencias"] for i in s["indicadores"]) or any(
        s["indicadores"] for s in sb["sequencias"] if s["t0"] < 0.1) or pl[0]["mov"] in ("zoom_rapido", "push")
    if not cedo:
        avisos.append("gancho fraco: nada acontece nos 2 primeiros segundos")
    # legendas sincronizadas com as palavras
    for g in sb["legendas"]:
        if len(g["palavras"]) > 3:
            avisos.append(f"legenda com {len(g['palavras'])} palavras em {g['t0']:.2f}s")
        if abs(g["t0"] - g["palavras"][0]["t0"]) > 0.02:
            erros.append(f"legenda em {g['t0']:.2f}s não começa com a palavra")
    return {"erros": erros, "avisos": avisos, "planos": len(pl), "plano_medio": sum(duracoes) / max(1, len(pl)),
            "plano_min": min(duracoes) if duracoes else 0, "plano_max": max(duracoes) if duracoes else 0}


def render(relatorio: list[dict], fps: int) -> dict:
    por_tipo = defaultdict(list)
    for r in relatorio:
        por_tipo[r["tipo"]].append(r)
    erros, avisos = [], []
    for tipo, lst in sorted(por_tipo.items()):
        grav, tol = RENDER.get(tipo, ("aviso", 0))
        quem = Counter(str(r.get("quem", r.get("objeto", ""))) for r in lst)
        tempos = sorted({round(r["t"], 1) for r in lst})
        msg = f"{tipo}: {len(lst)} quadro(s) {dict(quem)} em {tempos[:8]}{'…' if len(tempos) > 8 else ''}"
        (erros if grav == "erro" and len(lst) > tol else avisos).append(msg)
    return {"erros": erros, "avisos": avisos, "contagem": {k: len(v) for k, v in por_tipo.items()}}


def arquivo_final(caminho: str, duracao: float, fps: int) -> dict:
    erros, avisos = [], []
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=codec_type,width,height,r_frame_rate:format=duration", "-of", "json", caminho],
                       capture_output=True, text=True)
    d = json.loads(r.stdout or "{}")
    v = [s for s in d.get("streams", []) if s["codec_type"] == "video"]
    a = [s for s in d.get("streams", []) if s["codec_type"] == "audio"]
    if not v:
        erros.append("sem vídeo")
    else:
        if (v[0]["width"], v[0]["height"]) != (PAR.LARGURA, PAR.ALTURA):
            erros.append(f"resolução {v[0]['width']}x{v[0]['height']}")
        num, den = map(int, v[0]["r_frame_rate"].split("/"))
        if abs(num / den - fps) > 0.01:
            erros.append(f"fps {num / den:.2f}")
    if not a:
        erros.append("sem áudio")
    dur = float(d.get("format", {}).get("duration", 0))
    if abs(dur - duracao) > 0.25:
        avisos.append(f"duração {dur:.2f}s (esperado {duracao:.2f}s)")
    # quadros pretos
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", caminho, "-vf", "blackdetect=d=0.2:pix_th=0.06", "-an", "-f", "null", "-"],
                       capture_output=True, text=True)
    pretos = [ln for ln in r.stderr.splitlines() if "black_start" in ln]
    if pretos:
        avisos.append(f"trechos pretos: {len(pretos)}")
    # loudness
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", caminho, "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True)
    lufs = None
    for ln in r.stderr.splitlines()[::-1]:
        if ln.strip().startswith("I:") and "LUFS" in ln:
            lufs = float(ln.split()[1])
            break
    if lufs is not None and abs(lufs - PAR.LUFS) > 1.0:
        avisos.append(f"loudness {lufs:.1f} LUFS (alvo {PAR.LUFS})")
    return {"erros": erros, "avisos": avisos, "duracao": dur, "lufs": lufs}
