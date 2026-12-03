#!/usr/bin/env python3
"""Busca no Commons (uma consulta só) autor e licença das imagens baixadas que ainda não têm crédito
em dados/creditos_imagens.json. Útil quando o arquivo veio direto do servidor de imagens.
Uso: python3 tools/creditos_faltando.py"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from commons import api, limpa, RAIZ, CRED  # noqa: E402
lista = json.load(open(os.path.join(RAIZ, "dados", "lista_imagens.json"), encoding="utf-8"))
cred = json.load(open(CRED, encoding="utf-8")) if os.path.exists(CRED) else {}
fotos = os.path.join(RAIZ, "assets", "fotos")
falta = {k: v for k, v in lista.items() if k not in cred and os.path.exists(os.path.join(fotos, k))}
if not falta:
    raise SystemExit("todas as imagens baixadas já têm crédito")
d = api(action="query", titles="|".join(falta.values()), prop="imageinfo", iiprop="url|size|extmetadata|mime")
norm = {n["to"]: n["from"] for n in d["query"].get("normalized", [])}
meta = {}
for pg in d["query"]["pages"]:
    if "imageinfo" not in pg:
        continue
    ii = pg["imageinfo"][0]; m = ii.get("extmetadata", {})
    g = lambda k: limpa(m.get(k, {}).get("value", ""))
    meta[norm.get(pg["title"], pg["title"])] = meta[pg["title"]] = {
        "titulo": pg["title"], "w": ii["width"], "h": ii["height"], "url": ii["url"], "pagina": ii["descriptionurl"],
        "licenca": g("LicenseShortName"), "licenca_url": g("LicenseUrl"), "autor": g("Artist"), "credito": g("Credit"),
        "data": g("DateTimeOriginal"), "descricao": g("ImageDescription")[:300]}
for local, tit in falta.items():
    if tit in meta:
        cred[local] = meta[tit]
        print("crédito", local, "|", meta[tit]["licenca"], "|", meta[tit]["autor"][:60])
    else:
        print("SEM DADOS", local, tit)
json.dump(cred, open(CRED, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
