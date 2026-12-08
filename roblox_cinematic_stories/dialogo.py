"""Diálogo com uma voz por personagem (narrador, falas, "sistema"), montado numa trilha de voz só.

Quando a história tem "vozes", cada TRECHO é uma fala: "fala" diz quem fala (um ator do elenco,
"narrador" ou qualquer outro nome de "vozes", ex. "sistema"). Cada fala é sintetizada com a voz de quem
fala, aparada (sem o silêncio que o TTS põe antes e depois), nivelada (todas as vozes no mesmo volume)
e colocada na linha do tempo com uma pausa curta entre falas (diálogo rápido, sem buracos).

    "vozes": {
      "narrador": {"voz": "pt-BR-AntonioNeural", "velocidade": "+10%"},
      "lucas":    {"voz": "en-US-BrianMultilingualNeural", "velocidade": "+12%", "tom": "+30Hz"},
      "sistema":  {"voz": "en-US-AvaMultilingualNeural", "efeito": "digital"}
    },
    "dialogo": {"pausa": 0.16, "pausa_mesma_voz": 0.08, "pausa_cena": 0.38},
    "trechos": [
      {"cena": "quarto", "fala": "lucas", "texto": "QUEEEEE?!", "pronuncia": "Quê?!",
       "alongar": [{"palavra": "quê", "fator": 3}], "voz": {"tom": "+60Hz"}, "pausa_antes": 0.05}
    ]

- "pronuncia": o texto que vai para a voz quando o escrito na legenda não se lê bem ("QUEEEEE" → "Quê").
  A legenda continua com o texto do roteiro, palavra por palavra.
- "alongar": estica a vogal final da palavra (grito "QUEEEEE", "MÃÃÃE"), que o TTS não alonga sozinho.
- "voz": ajusta a voz só nesta fala (tom, velocidade, volume). Fala em MAIÚSCULAS ou com "!" ganha
  ênfase automática (um pouco mais rápida, mais aguda e mais alta), a não ser com "enfase": false.
- "efeito": "digital" (voz de sistema: metálica, limpa e sem grave) ou "radio" (telefone).

Também devolve, por fala, o ENVELOPE do áudio (50 por segundo, 0–1): o renderer abre a boca de quem
fala de acordo com a energia real da voz (sincronização labial).
"""
from __future__ import annotations

import hashlib
import json
import math
import os
import re
import subprocess
import wave

import numpy as np

from . import narracao as N
from . import parametros as PAR

TAXA = 44100
ENV_HZ = 50
NIVEL_DB = -19.0          # RMS das partes com voz (antes da mixagem final a −14 LUFS)


# ---------------------------------------------------------------- áudio
def _pcm(arq: str) -> np.ndarray:
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", arq, "-ac", "1", "-ar", str(TAXA), "-f", "f32le", "-"], capture_output=True, check=True)
    return np.frombuffer(r.stdout, dtype=np.float32).astype(np.float64)


def salvar_wav(x: np.ndarray, arq: str) -> str:
    y = np.clip(x, -1, 1)
    with wave.open(arq, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(TAXA)
        w.writeframes((y * 32767).astype("<i2").tobytes())
    return arq


def _rms_janelas(x: np.ndarray, hz: int = 100) -> np.ndarray:
    n = TAXA // hz
    k = len(x) // n
    if k == 0:
        return np.zeros(1)
    return np.sqrt(np.mean(x[: k * n].reshape(k, n) ** 2, axis=1) + 1e-12)


def _db(v):
    return 20 * np.log10(np.maximum(v, 1e-9))


def _fim_da_voz(x: np.ndarray, depois_de: float, limite: float = 0.5) -> float:
    """Onde a voz realmente acaba depois de 'depois_de' (a marca de fim da palavra às vezes corta a vogal)."""
    r = _rms_janelas(x, 100)
    pico = _db(np.percentile(r, 95))
    i0 = int(depois_de * 100)
    fim = depois_de
    for i in range(i0, min(len(r), i0 + int(limite * 100))):
        if _db(r[i]) > pico - 32:
            fim = (i + 1) / 100
    return min(len(x) / TAXA, fim + 0.04)


def _esticar(seg: np.ndarray, fator: float) -> np.ndarray:
    """Estica o trecho mantendo o tom (WSOLA do ffmpeg, atempo encadeado)."""
    if fator <= 1.01 or len(seg) < 200:
        return seg
    tempos, f = [], 1 / fator
    while f < 0.5:
        tempos.append(0.5)
        f /= 0.5
    tempos.append(f)
    filtro = ",".join(f"atempo={v:.4f}" for v in tempos)
    r = subprocess.run(["ffmpeg", "-v", "error", "-f", "f32le", "-ar", str(TAXA), "-ac", "1", "-i", "-", "-filter:a", filtro,
                        "-f", "f32le", "-"], input=seg.astype(np.float32).tobytes(), capture_output=True, check=True)
    return np.frombuffer(r.stdout, dtype=np.float32).astype(np.float64)


def _filtro(x, tipo, f):
    from scipy.signal import butter, sosfilt
    sos = butter(2, np.array(f) / (TAXA / 2), btype=tipo, output="sos")
    return sosfilt(sos, x)


def efeito_digital(x: np.ndarray) -> np.ndarray:
    """Voz de sistema: corpo metálico (pente curto), leve modulação em anel, sem grave, brilho no topo.
    Continua clara: a voz original domina e o efeito só colore."""
    t = np.arange(len(x)) / TAXA
    seco = _filtro(x, "highpass", 170)
    anel = seco * np.sin(2 * math.pi * 62 * t)
    pente = seco.copy()
    d = int(0.0061 * TAXA)
    for _ in range(3):                                   # pente de realimentação (timbre de "lata" fina)
        pente[d:] += 0.42 * pente[:-d]
    pente = pente / (np.max(np.abs(pente)) + 1e-9) * (np.max(np.abs(seco)) + 1e-9)
    brilho = _filtro(seco, "highpass", 3200)
    eco = np.zeros_like(seco)
    k = int(0.085 * TAXA)
    eco[k:] = seco[:-k] * 0.18
    y = 0.62 * seco + 0.38 * pente + 0.16 * anel + 0.35 * brilho + eco
    return _filtro(y, "lowpass", 9000)


def efeito_radio(x: np.ndarray) -> np.ndarray:
    y = _filtro(_filtro(x, "highpass", 380), "lowpass", 3400)
    return np.tanh(y * 2.2) / 2.2


def nivelar(x: np.ndarray, ganho_db: float = 0.0) -> np.ndarray:
    r = _rms_janelas(x, 100)
    voz = r[_db(r) > _db(np.max(r)) - 30]
    if not len(voz):
        return x
    atual = _db(np.sqrt(np.mean(voz ** 2)))
    y = x * 10 ** ((NIVEL_DB + ganho_db - atual) / 20)
    pico = np.max(np.abs(y))
    if pico > 0.97:                                      # limitador suave só nos picos
        y = np.where(np.abs(y) > 0.8, np.sign(y) * (0.8 + 0.17 * np.tanh((np.abs(y) - 0.8) / 0.17)), y)
    return y


def envelope(x: np.ndarray) -> list[float]:
    """Abertura da boca (0–1) a 50 Hz: energia da voz com ataque rápido e soltura de ~60 ms."""
    r = _rms_janelas(x, ENV_HZ)
    ref = np.percentile(r, 92) + 1e-9
    v = np.clip((_db(r) - (_db(ref) - 30)) / 30, 0, 1) ** 1.3
    out, ant = [], 0.0
    for a in v:
        ant = a if a > ant else ant + (a - ant) * 0.45
        out.append(round(float(ant), 2))
    return out


# ---------------------------------------------------------------- voz de cada fala
def _somar_param(base: str, extra: str | None, unidade: str) -> str:
    def num(s):
        m = re.match(r"\s*([+-]?\d+(?:\.\d+)?)", str(s or "0"))
        return float(m.group(1)) if m else 0.0
    v = num(base) + num(extra)
    return f"{'+' if v >= 0 else '-'}{abs(round(v))}{unidade}"


def grito(texto: str) -> bool:
    letras = [c for c in texto if c.isalpha()]
    maius = sum(c.isupper() for c in letras)
    return bool(letras) and maius / len(letras) > 0.6 and len(letras) >= 3


PREFIXO_MULTI = "Bom,"


def _multi_estrangeira(voz: str) -> bool:
    """Voz multilíngue de outro idioma (en-US-...Multilingual): precisa do prefixo que ancora o português."""
    return "Multilingual" in voz and not voz.startswith("pt-")


def voz_da_fala(h: dict, tr: dict) -> dict:
    vozes = h.get("vozes") or {}
    quem = tr.get("fala") or "narrador"
    base = {**(h.get("narracao") or {}), **(vozes.get("narrador") or {})} if quem == "narrador" else dict(vozes.get(quem) or {})
    if not base:
        raise ValueError(f"'{quem}' fala mas não tem voz em 'vozes'")
    v = {"voz": base.get("voz", PAR.VOZ_PADRAO), "velocidade": base.get("velocidade", "+0%"), "tom": base.get("tom", "+0Hz"),
         "volume": base.get("volume", "+0%"), "efeito": base.get("efeito"), "ganho": float(base.get("ganho", 0)),
         "prefixo": tr.get("prefixo", base.get("prefixo", PREFIXO_MULTI if _multi_estrangeira(base.get("voz", "")) else None))}
    extra = tr.get("voz") or {}
    enfase = tr.get("enfase", grito(tr["texto"].replace("*", "")) or tr["texto"].rstrip().endswith("!"))
    if enfase:
        forte = grito(tr["texto"].replace("*", ""))
        v["velocidade"] = _somar_param(v["velocidade"], "+8%" if forte else "+4%", "%")
        v["tom"] = _somar_param(v["tom"], "+10Hz" if forte else "+4Hz", "Hz")
        v["ganho"] += 2.5 if forte else 1.0
    for k, u in (("velocidade", "%"), ("tom", "Hz"), ("volume", "%")):
        if k in extra:
            v[k] = _somar_param(v[k], extra[k], u)
    if "efeito" in extra:
        v["efeito"] = extra["efeito"]
    v["ganho"] += float(extra.get("ganho", 0))
    v["quem"] = quem
    return v


def _sintetizar(texto_tts: str, v: dict) -> tuple[str, list[dict]]:
    """Edge TTS com o tempo de cada palavra (cacheado por texto + voz)."""
    return N.edge(texto_tts, v["voz"], v["velocidade"], v["tom"])


def fala_audio(tr: dict, v: dict) -> dict:
    """Uma fala pronta: áudio aparado/esticado/com efeito/nivelado + palavras ouvidas (tempo local)."""
    texto_tts = tr.get("pronuncia") or N.limpar(tr["texto"])
    # vozes multilíngues erram o idioma em frase curta ("Eu recebi infinito" sai em inglês): um prefixo em
    # português ("Bom,") ancora o idioma e é cortado do áudio depois (as marcas de palavra dizem onde ele acaba)
    pref = (v.get("prefixo") or "").strip()
    n_pref = len(N.tokens(pref)) if pref else 0
    if pref:
        texto_tts = f"{pref} {texto_tts}"
    mp3, ouvidas = _sintetizar(texto_tts, v)
    x = _pcm(mp3)
    if pref and len(ouvidas) > n_pref:
        corte = ouvidas[n_pref]["t0"] - 0.03
        x = x.copy()
        x[: max(0, int(corte * TAXA))] = 0.0
        ouvidas = ouvidas[n_pref:]
    if not ouvidas:
        raise RuntimeError(f"sem marcas de palavra na fala {tr['texto']!r}")
    ini = max(0.0, ouvidas[0]["t0"] - 0.035)
    fim = _fim_da_voz(x, ouvidas[-1]["t1"])
    x = x[int(ini * TAXA): int(fim * TAXA)]
    pal = [{"texto": p["texto"], "t0": p["t0"] - ini, "t1": min(p["t1"], fim) - ini} for p in ouvidas]
    # alongar vogais (gritos): estica a parte final da palavra e empurra o resto
    for al in tr.get("alongar", []):
        alvo = N.normalizar(al["palavra"])
        for i, p in enumerate(pal):
            if N.normalizar(p["texto"]) != alvo:
                continue
            fim_p = _fim_da_voz(x, p["t1"], 0.3) if i == len(pal) - 1 else p["t1"]
            a = p["t0"] + (fim_p - p["t0"]) * float(al.get("inicio", 0.4))
            ia, ib = int(a * TAXA), int(fim_p * TAXA)
            esticado = _esticar(x[ia:ib], float(al.get("fator", 2.5)))
            # emendas suaves (10 ms) para não estalar
            k = min(441, len(esticado) // 4)
            if k > 8:
                rampa = np.linspace(0, 1, k)
                esticado[:k] = esticado[:k] * rampa + x[ia:ia + k] * (1 - rampa)
            dt = len(esticado) / TAXA - (fim_p - a)
            x = np.concatenate([x[:ia], esticado, x[ib:]])
            p["t1"] = fim_p + dt
            for q in pal[i + 1:]:
                q["t0"] += dt
                q["t1"] += dt
            break
    if v.get("efeito") == "digital":
        x = efeito_digital(x)
    elif v.get("efeito") == "radio":
        x = efeito_radio(x)
    x = nivelar(x, v.get("ganho", 0.0))
    # bordas sem estalo
    k = min(len(x) // 2, int(0.008 * TAXA))
    if k:
        x[:k] *= np.linspace(0, 1, k)
        x[-k:] *= np.linspace(1, 0, k)
    return {"x": x, "palavras": pal, "duracao": len(x) / TAXA}


def _pausa(h: dict, ant: dict | None, tr: dict, nova_cena: bool) -> float:
    if ant is None:
        return 0.0
    cfg = {"pausa": 0.16, "pausa_mesma_voz": 0.08, "pausa_cena": 0.38, **(h.get("dialogo") or {})}
    if "pausa_antes" in tr:
        return max(-0.2, float(tr["pausa_antes"]))
    if nova_cena:
        return cfg["pausa_cena"]
    if (ant.get("fala") or "narrador") == (tr.get("fala") or "narrador"):
        return cfg["pausa_mesma_voz"]
    return cfg["pausa"]


def narrar(h: dict, pasta: str) -> dict:
    """Todas as falas da história numa trilha só. Devolve o mesmo formato de narracao.narrar() e mais
    'falas': [{quem, t0, t1, trecho, env}] (env = abertura da boca a 50 Hz)."""
    falas, palavras, pedacos = [], [], []
    t = 0.0
    ant, cena = None, None
    for i, tr in enumerate(h["trechos"]):
        nova = bool(tr.get("cena")) and tr.get("cena") != cena
        cena = tr.get("cena") or cena
        v = voz_da_fala(h, tr)
        fa = fala_audio(tr, v)
        t += _pausa(h, ant, tr, nova and i > 0)
        t = max(t, 0.0)
        roteiro = N.tokens(tr["texto"])
        locais = N.alinhar(roteiro, fa["palavras"], fa["duracao"])
        for p in locais:
            palavras.append({"texto": p["texto"], "t0": round(t + p["t0"], 3), "t1": round(t + p["t1"], 3)})
        pedacos.append((t, fa["x"]))
        falas.append({"quem": v["quem"], "trecho": i, "t0": round(t, 3), "t1": round(t + fa["duracao"], 3), "voz": v["voz"],
                      "env": envelope(fa["x"])})
        t += fa["duracao"]
        ant = tr
    total = np.zeros(int((t + 0.1) * TAXA))
    for t0, x in pedacos:                    # pausas negativas (interrupção) somam por cima
        i = int(t0 * TAXA)
        total[i:i + len(x)] += x[: len(total) - i]
    arq = os.path.join(pasta, "voz_dialogo.wav")
    salvar_wav(total, arq)
    assinatura = hashlib.sha1(json.dumps([f["voz"] for f in falas] + [p["texto"] for p in palavras]).encode()).hexdigest()[:10]
    return {"arquivo": arq, "duracao": round(len(total) / TAXA, 3), "palavras": palavras, "fonte": "dialogo", "falas": falas,
            "assinatura": assinatura}
