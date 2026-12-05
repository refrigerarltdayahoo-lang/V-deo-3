#!/usr/bin/env python3
"""Folhas de contato das fotos candidatas (miniaturas de 500 px do Commons) para escolher olhando.
Uso: python3 tools/previas.py build/candidatos_fotos.json [grupo ...]  -> build/previas/<grupo>.jpg"""
import json, os, sys, time, urllib.parse, urllib.request
from PIL import Image, ImageDraw, ImageFont
RAIZ = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
UA = {"User-Agent": "DocumentarioEsportivo/1.0 (producao de video; uso editorial com credito)"}
def api(**p):
    p.update(format="json", formatversion=2)
    u = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(p)
    for t in range(6):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60))
        except urllib.error.HTTPError as e:
            if e.code != 429: raise
            time.sleep(10 + 10 * t)
def baixa(url):
    url = url.replace("https://thumb.wikimedia.org/", "https://upload.wikimedia.org/")
    for t in range(6):
        try: return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read()
        except urllib.error.HTTPError as e:
            if e.code != 429: raise
            time.sleep(10 + 10 * t)
cand = json.load(open(sys.argv[1], encoding="utf-8"))
grupos = sys.argv[2:] or list(cand)
os.makedirs(os.path.join(RAIZ, "build", "previas"), exist_ok=True)
fonte = ImageFont.load_default(size=16) if hasattr(ImageFont, "load_default") else None
for g in grupos:
    itens = cand[g] if isinstance(cand[g], list) else [cand[g]] if cand[g] else []
    itens = [c for c in itens if c][:9]
    tits = [c.get("t") or c.get("arquivo") for c in itens]
    if not tits: continue
    info = {}
    for i in range(0, len(tits), 20):
        r = api(action="query", titles="|".join(tits[i:i+20]), prop="imageinfo", iiprop="url", iiurlwidth=500)
        for p in r["query"]["pages"]:
            if "imageinfo" in p: info[p["title"]] = p["imageinfo"][0]["thumburl"]
    cel = []
    for i, t in enumerate(tits):
        u = info.get(t.replace("_", " ")) or info.get(t)
        if not u: continue
        from io import BytesIO
        im = Image.open(BytesIO(baixa(u))).convert("RGB"); im.thumbnail((500, 360))
        c = Image.new("RGB", (510, 400), (25, 25, 25)); c.paste(im, ((510 - im.width) // 2, 5))
        ImageDraw.Draw(c).text((6, 372), f"{i}: {t[5:60]}", fill=(255, 255, 0), font=fonte)
        cel.append(c)
    n = len(cel); cols = 3; rows = (n + cols - 1) // cols
    folha = Image.new("RGB", (cols * 510, rows * 400))
    for i, c in enumerate(cel): folha.paste(c, ((i % cols) * 510, (i // cols) * 400))
    nome = "".join(ch if ch.isalnum() else "_" for ch in g)[:40]
    folha.save(os.path.join(RAIZ, "build", "previas", nome + ".jpg"), quality=80)
    print(g, "->", n, "miniaturas", flush=True)
