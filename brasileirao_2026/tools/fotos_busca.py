#!/usr/bin/env python3
"""Busca em lote no Wikimedia Commons (só arquivos com licença livre) e guarda os candidatos em
build/candidatos_fotos.json para escolha. Uso: python3 tools/fotos_busca.py "consulta 1" "consulta 2" ..."""
import json, os, re, sys, time, urllib.parse, urllib.request
RAIZ = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
UA = {"User-Agent": "DocumentarioEsportivo/1.0 (producao de video; uso editorial com credito)"}
API = "https://commons.wikimedia.org/w/api.php"
LIVRES = ("cc by", "cc-by", "cc0", "public domain", "domínio público", "attribution", "gfdl")
def api(**p):
    p.update(format="json", formatversion=2)
    for t in range(6):
        try:
            return json.load(urllib.request.urlopen(urllib.request.Request(API + "?" + urllib.parse.urlencode(p), headers=UA), timeout=60))
        except urllib.error.HTTPError as e:
            if e.code != 429: raise
            time.sleep(min(60, int(e.headers.get("retry-after") or 15) + 5 * t))
    raise SystemExit("429")
limpa = lambda h: re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", h or "")).strip()
arq = os.path.join(RAIZ, "build", "candidatos_fotos.json")
cand = json.load(open(arq, encoding="utf-8")) if os.path.exists(arq) else {}
for q in sys.argv[1:]:
    d = api(action="query", generator="search", gsrsearch=q + " filetype:bitmap", gsrnamespace=6, gsrlimit=14,
            prop="imageinfo", iiprop="size|extmetadata|mime")
    res = []
    for pg in d.get("query", {}).get("pages", []):
        if "imageinfo" not in pg: continue
        ii = pg["imageinfo"][0]; m = ii.get("extmetadata", {})
        g = lambda k: limpa(m.get(k, {}).get("value", ""))
        lic = g("LicenseShortName")
        if not any(k in lic.lower() for k in LIVRES) or ii["width"] < 900: continue
        res.append({"t": pg["title"], "w": ii["width"], "h": ii["height"], "lic": lic, "autor": g("Artist")[:50],
                    "data": g("DateTimeOriginal")[:10], "desc": g("ImageDescription")[:110]})
    cand[q] = res
    print(f"### {q}")
    for r in res[:10]:
        print(f"  {r['w']}x{r['h']} {r['lic'][:14]:<14} {r['data']:<10} {r['t'][5:80]} | {r['desc'][:70]}")
    time.sleep(1.2)
json.dump(cand, open(arq, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
