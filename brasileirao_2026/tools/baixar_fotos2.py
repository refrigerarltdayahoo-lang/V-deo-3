#!/usr/bin/env python3
"""Baixa do Wikimedia Commons as fotos de dados/lista_imagens.json que ainda faltam, respeitando o limite do
servidor: metadados em lote (uma chamada para até 25 arquivos) e downloads um a um, esperando exatamente o
tempo que o servidor pede (retry-after) antes de tentar de novo. Só licenças livres; crédito completo em
dados/creditos_imagens.json. Log: build/fotos2.log"""
import json, os, re, sys, time, urllib.parse, urllib.request, urllib.error
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://commons.wikimedia.org/w/api.php"
UA = {"User-Agent": "DocumentarioEsportivo/1.0 (producao de video; uso editorial com credito)"}
LIVRES = ("cc by", "cc-by", "cc0", "public domain", "pd", "attribution", "gfdl")
CRED = os.path.join(RAIZ, "dados", "creditos_imagens.json")
DEST = os.path.join(RAIZ, "assets", "fotos")
lista = json.load(open(os.path.join(RAIZ, "dados", "lista_imagens.json"), encoding="utf-8"))
cred = json.load(open(CRED, encoding="utf-8")) if os.path.exists(CRED) else {}
log = lambda *a: print(time.strftime("%H:%M:%S"), *a, flush=True)
limpa = lambda h: re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", h or "")).strip()

def pegar(url, tentativas=12):
    for t in range(tentativas):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code not in (429, 503):
                raise
            ra = int(e.headers.get("retry-after") or 30)
            espera = max(ra, 5 * (t + 1)) + 2
            log(f"  servidor pediu {ra}s; esperando {espera}s")
            time.sleep(espera)
    raise RuntimeError("desisti depois de várias esperas")

ESPERA_INICIAL = int(sys.argv[1]) if len(sys.argv) > 1 else 0
if ESPERA_INICIAL:
    log(f"aguardando {ESPERA_INICIAL}s (fim do bloqueio anterior do servidor)")
    time.sleep(ESPERA_INICIAL)
PASSOS = (1920, 1280, 960, 500)  # larguras padrão de miniatura (o servidor limita tamanhos fora da lista)

def url_miniatura(orig, w):
    """Miniatura num tamanho padrão menor que o original (nunca o arquivo original)."""
    orig = orig.split("?")[0]  # a API passou a anexar ?utm_source=...; fora do caminho da miniatura
    passo = next((q for q in PASSOS if q < w), None)
    if not passo:
        return orig
    base, nome = orig.split("/wikipedia/commons/")[0], orig.split("/wikipedia/commons/")[1]
    arq = nome.split("/")[-1]
    ext = ".png" if arq.lower().endswith((".svg", ".tif", ".tiff")) else ""
    return f"{base}/wikipedia/commons/thumb/{nome}/{passo}px-{arq}{ext}"

pend = [k for k in lista if not os.path.exists(os.path.join(DEST, k))]
log(len(pend), "faltando")
meta = {}
for i in range(0, len(pend), 25):
    lote = pend[i:i + 25]
    titulos = [lista[k] for k in lote]
    u = API + "?" + urllib.parse.urlencode(dict(action="query", titles="|".join(titulos), prop="imageinfo",
                                                 iiprop="url|size|extmetadata", format="json", formatversion=2))
    d = json.loads(pegar(u))
    norm = {n["from"]: n["to"] for n in d["query"].get("normalized", [])}
    por_titulo = {pg["title"]: pg for pg in d["query"]["pages"]}
    for k in lote:
        pg = por_titulo.get(norm.get(lista[k], lista[k]))
        if not pg or "imageinfo" not in pg:
            log("SEM METADADOS:", k, lista[k]); continue
        ii = pg["imageinfo"][0]; m = ii.get("extmetadata", {})
        g = lambda q: limpa(m.get(q, {}).get("value", ""))
        meta[k] = {"titulo": pg["title"], "w": ii["width"], "h": ii["height"], "url": url_miniatura(ii["url"], ii["width"]), "original": ii["url"].split("?")[0],
                   "pagina": ii["descriptionurl"].split("?")[0], "licenca": g("LicenseShortName"), "licenca_url": g("LicenseUrl"),
                   "autor": g("Artist"), "credito": g("Credit"), "data": g("DateTimeOriginal"), "descricao": g("ImageDescription")[:300]}
    time.sleep(6)
log(len(meta), "com metadados")
json.dump(meta, open(os.path.join(RAIZ, "build", "meta_fotos.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
for k in pend:
    i = meta.get(k)
    if not i:
        continue
    if not any(q in i["licenca"].lower() for q in LIVRES):
        log("PULADO (licença não livre):", k, i["licenca"]); continue
    try:
        dados = pegar(i["url"])
    except Exception as e:
        log("FALHOU", k, e); continue
    open(os.path.join(DEST, k), "wb").write(dados)
    cred[k] = i
    json.dump(cred, open(CRED, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    log("ok", k, "|", i["licenca"], "|", i["autor"][:40], "|", i["url"].split("/")[-1][:40])
    time.sleep(15)
log("faltando:", [k for k in lista if not os.path.exists(os.path.join(DEST, k))])
