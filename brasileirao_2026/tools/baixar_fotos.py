#!/usr/bin/env python3
"""Baixa as fotos de dados/lista_imagens.json UMA POR VEZ (o Commons limita lotes), em largura padrão
de miniatura (1920, ou o original quando a foto é menor), só com licença livre, e grava autor, licença
e página de origem em dados/creditos_imagens.json. Pode ser rodado de novo: pula o que já existe.
Se o servidor pedir para esperar muito, passa para a próxima e tenta de novo no fim."""
import json, os, sys, time, urllib.parse, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from commons import limpa, LIVRES, RAIZ, CRED, UA, API
lista = json.load(open(os.path.join(RAIZ, "dados", "lista_imagens.json"), encoding="utf-8"))
dest = os.path.join(RAIZ, "assets", "fotos")
cred = json.load(open(CRED, encoding="utf-8")) if os.path.exists(CRED) else {}

class Espera(Exception):
    pass

def abrir(url):
    for t in range(3):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=90)
        except urllib.error.HTTPError as e:
            if e.code != 429: raise
            ra = int(e.headers.get("retry-after") or 20)
            if ra > 90: raise Espera(ra)
            time.sleep(ra + 3)
    raise Espera(60)

def meta(t):
    u = API + "?" + urllib.parse.urlencode(dict(action="query", titles=t, prop="imageinfo", iiprop="url|size|extmetadata",
                                                 iiurlwidth=1920, format="json", formatversion=2))
    with abrir(u) as r:
        pg = json.load(r)["query"]["pages"][0]
    ii = pg["imageinfo"][0]; m = ii.get("extmetadata", {})
    g = lambda k: limpa(m.get(k, {}).get("value", ""))
    return {"titulo": pg["title"], "w": ii["width"], "h": ii["height"], "url": ii.get("thumburl") or ii["url"],
            "pagina": ii["descriptionurl"], "licenca": g("LicenseShortName"), "licenca_url": g("LicenseUrl"),
            "autor": g("Artist"), "credito": g("Credit"), "data": g("DateTimeOriginal"),
            "descricao": g("ImageDescription")[:300]}

pend = [k for k in lista if not os.path.exists(os.path.join(dest, k))]
for rodada in range(4):
    adiadas = []
    for local in pend:
        try:
            i = meta(lista[local])
            if not any(k in i["licenca"].lower() for k in LIVRES):
                print("PULADO (licença):", local, i["licenca"], flush=True); continue
            with abrir(i["url"].replace("https://thumb.wikimedia.org/", "https://upload.wikimedia.org/")) as r:
                open(os.path.join(dest, local), "wb").write(r.read())
            cred[local] = i
            json.dump(cred, open(CRED, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
            print("ok", local, "|", i["licenca"], "|", i["autor"][:40], flush=True)
        except Espera as e:
            print("adiada", local, f"(servidor pediu {e.args[0]}s)", flush=True); adiadas.append(local)
            time.sleep(30)
        except Exception as e:
            print("FALHOU", local, type(e).__name__, e, flush=True); adiadas.append(local)
        time.sleep(4)
    pend = adiadas
    if not pend: break
    print(f"rodada {rodada + 1}: {len(pend)} adiadas; aguardando 3 min", flush=True)
    time.sleep(180)
print("faltando:", pend)
