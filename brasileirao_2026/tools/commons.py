#!/usr/bin/env python3
"""Busca e baixa imagens do Wikimedia Commons guardando licença, autor e página de origem.
  python3 tools/commons.py buscar "Estádio Beira-Rio" [n]
  python3 tools/commons.py baixar "File:Nome.jpg" destino.jpg [largura]
Os créditos baixados vão para dados/creditos_imagens.json."""
import json, os, re, sys, urllib.parse, urllib.request
API = "https://commons.wikimedia.org/w/api.php"
UA = {"User-Agent": "DocumentarioEsportivo/1.0 (producao de video; uso editorial com credito)"}
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CRED = os.path.join(RAIZ, "dados", "creditos_imagens.json")
LIVRES = ("cc by", "cc-by", "cc0", "public domain", "pd", "attribution", "gfdl")

def _abrir(url):
    import time
    for t in range(8):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120)
        except urllib.error.HTTPError as e:
            if e.code != 429: raise
            espera = int(e.headers.get("retry-after") or 20) + 3 + 5 * t
            print(f"  (limite do Commons, aguardando {espera}s)", file=sys.stderr, flush=True)
            time.sleep(espera)
    raise SystemExit("Commons recusou repetidamente")

def api(**p):
    p.update(format="json", formatversion=2)
    with _abrir(API + "?" + urllib.parse.urlencode(p)) as r:
        return json.load(r)

def limpa(html):
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", html or "")).strip()

def info(titulos, largura=2400):
    d = api(action="query", titles="|".join(titulos), prop="imageinfo",
            iiprop="url|size|extmetadata|mime", iiurlwidth=largura)
    out = []
    for pg in d["query"]["pages"]:
        if "imageinfo" not in pg: continue
        ii = pg["imageinfo"][0]; m = ii.get("extmetadata", {})
        g = lambda k: limpa(m.get(k, {}).get("value", ""))
        out.append({"titulo": pg["title"], "w": ii["width"], "h": ii["height"], "mime": ii["mime"],
                    "url": ii.get("thumburl") or ii["url"], "pagina": ii["descriptionurl"],
                    "licenca": g("LicenseShortName"), "licenca_url": g("LicenseUrl"),
                    "autor": g("Artist"), "credito": g("Credit"), "data": g("DateTimeOriginal"),
                    "descricao": g("ImageDescription")[:300], "restricoes": g("Restrictions")})
    return out

def buscar(q, n=12):
    d = api(action="query", generator="search", gsrsearch=q, gsrnamespace=6, gsrlimit=n,
            prop="imageinfo", iiprop="url|size|extmetadata|mime", iiurlwidth=2400)
    pags = d.get("query", {}).get("pages", [])
    res = []
    for pg in pags:
        if "imageinfo" not in pg: continue
        ii = pg["imageinfo"][0]; m = ii.get("extmetadata", {})
        g = lambda k: limpa(m.get(k, {}).get("value", ""))
        res.append({"titulo": pg["title"], "w": ii["width"], "h": ii["height"], "licenca": g("LicenseShortName"),
                    "autor": g("Artist"), "data": g("DateTimeOriginal"), "descricao": g("ImageDescription")})
    for i in res:
        livre = any(k in i["licenca"].lower() for k in LIVRES)
        print(f"{'OK ' if livre else '-- '}{i['w']}x{i['h']} {i['licenca']:<16} {i['titulo']}\n      {i['autor'][:70]} | {i['data'][:20]} | {i['descricao'][:120]}")

def baixar(titulo, destino, largura=2400):
    i = info([titulo], largura)[0]
    if not any(k in i["licenca"].lower() for k in LIVRES):
        raise SystemExit(f"licença não livre: {i['licenca']}")
    with _abrir(i["url"]) as r:
        open(destino, "wb").write(r.read())
    cred = json.load(open(CRED, encoding="utf-8")) if os.path.exists(CRED) else {}
    cred[os.path.basename(destino)] = i
    json.dump(cred, open(CRED, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("baixado", destino, i["licenca"], "|", i["autor"][:60])

if __name__ == "__main__":
    if sys.argv[1] == "buscar": buscar(sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 12)
    else: baixar(sys.argv[2], sys.argv[3], int(sys.argv[4]) if len(sys.argv) > 4 else 2400)
