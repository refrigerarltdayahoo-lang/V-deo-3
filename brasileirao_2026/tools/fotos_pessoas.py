#!/usr/bin/env python3
"""Foto de pessoas (jogadores, técnicos): pega a imagem principal do artigo da Wikipédia (pt, depois en),
confere no Commons se a licença é livre e lista o candidato. Saída: build/candidatos_pessoas.json"""
import json, os, re, sys, time, urllib.parse, urllib.request
RAIZ = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
UA = {"User-Agent": "DocumentarioEsportivo/1.0 (producao de video; uso editorial com credito)"}
LIVRES = ("cc by", "cc-by", "cc0", "public domain", "domínio público", "attribution")
def get(url, **p):
    p.update(format="json", formatversion=2)
    for t in range(6):
        try:
            return json.load(urllib.request.urlopen(urllib.request.Request(url + "?" + urllib.parse.urlencode(p), headers=UA), timeout=60))
        except urllib.error.HTTPError as e:
            if e.code != 429: raise
            time.sleep(min(60, int(e.headers.get("retry-after") or 15) + 5 * t))
limpa = lambda h: re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", h or "")).strip()
PESSOAS = json.loads(sys.argv[1]) if len(sys.argv) > 1 else {}
out = {}
for chave, titulos in PESSOAS.items():
    achou = None
    for lang_t in titulos:
        lang, t = lang_t.split(":", 1)
        d = get(f"https://{lang}.wikipedia.org/w/api.php", action="query", titles=t, prop="pageimages", piprop="name", redirects=1)
        pg = d["query"]["pages"][0]
        nome = pg.get("pageimage")
        if not nome: continue
        m = get("https://commons.wikimedia.org/w/api.php", action="query", titles="File:" + nome, prop="imageinfo", iiprop="size|extmetadata")
        cp = m["query"]["pages"][0]
        if "imageinfo" not in cp: 
            print(f"  {chave}: {nome} não está no Commons (arquivo local, não livre)"); continue
        ii = cp["imageinfo"][0]; md = ii.get("extmetadata", {})
        g = lambda k: limpa(md.get(k, {}).get("value", ""))
        lic = g("LicenseShortName")
        if not any(k in lic.lower() for k in LIVRES):
            print(f"  {chave}: {nome} licença {lic}"); continue
        achou = {"arquivo": "File:" + nome, "w": ii["width"], "h": ii["height"], "lic": lic, "autor": g("Artist")[:60],
                 "data": g("DateTimeOriginal")[:10], "desc": g("ImageDescription")[:140], "artigo": lang_t}
        break
    out[chave] = achou
    print(f"{chave:<16} {'—' if not achou else achou['arquivo'][5:70]:<66} {'' if not achou else achou['lic'][:14]:<14} {'' if not achou else achou['data']} {'' if not achou else str(achou['w'])+'x'+str(achou['h'])}", flush=True)
    time.sleep(0.6)
arq = os.path.join(RAIZ, "build", "candidatos_pessoas.json")
old = json.load(open(arq, encoding="utf-8")) if os.path.exists(arq) else {}
old.update(out)
json.dump(old, open(arq, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
