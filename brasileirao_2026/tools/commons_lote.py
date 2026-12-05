#!/usr/bin/env python3
"""Baixa em lote as imagens de dados/lista_imagens.json (nome local -> arquivo no Commons),
com uma única consulta de metadados, e grava créditos/licenças em dados/creditos_imagens.json."""
import json, os, sys, time, urllib.parse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from commons import api, limpa, _abrir, LIVRES, RAIZ, CRED
lista = json.load(open(os.path.join(RAIZ, "dados", "lista_imagens.json"), encoding="utf-8"))
destdir = os.path.join(RAIZ, "assets", "fotos")
cred = json.load(open(CRED, encoding="utf-8")) if os.path.exists(CRED) else {}
pend = {k: v for k, v in lista.items() if not os.path.exists(os.path.join(destdir, k))}
tit = list(dict.fromkeys(pend.values()))
meta = {}
for i in range(0, len(tit), 40):
    d = api(action="query", titles="|".join(tit[i:i+40]), prop="imageinfo",
            iiprop="url|size|extmetadata|mime", iiurlwidth=1920)  # larguras padrão do Commons evitam o limite 429
    norm = {n["to"]: n["from"] for n in d["query"].get("normalized", [])}
    for pg in d["query"]["pages"]:
        if "imageinfo" not in pg:
            print("NÃO ACHADO", pg.get("title")); continue
        ii = pg["imageinfo"][0]; m = ii.get("extmetadata", {})
        g = lambda k: limpa(m.get(k, {}).get("value", ""))
        meta[norm.get(pg["title"], pg["title"])] = meta[pg["title"]] = {
            "titulo": pg["title"], "w": ii["width"], "h": ii["height"], "url": ii.get("thumburl") or ii["url"],
            "pagina": ii["descriptionurl"], "licenca": g("LicenseShortName"), "licenca_url": g("LicenseUrl"),
            "autor": g("Artist"), "credito": g("Credit"), "data": g("DateTimeOriginal"),
            "descricao": g("ImageDescription")[:300]}
for local, t in pend.items():
    i = meta.get(t)
    if not i: continue
    if not any(k in i["licenca"].lower() for k in LIVRES):
        print("PULADO (licença):", local, i["licenca"]); continue
    url = i["url"].replace("https://thumb.wikimedia.org/", "https://upload.wikimedia.org/")  # só upload.* é liberado na rede
    try:
        with _abrir(url) as r:
            open(os.path.join(destdir, local), "wb").write(r.read())
    except Exception as e:
        print("FALHOU", local, e); continue
    cred[local] = i
    json.dump(cred, open(CRED, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("ok", local, i["licenca"], "|", i["autor"][:50]); time.sleep(1.5)
json.dump(cred, open(CRED, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
