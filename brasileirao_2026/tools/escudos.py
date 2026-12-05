#!/usr/bin/env python3
"""Banco de escudos: baixa do Wikimedia Commons o arquivo ORIGINAL (SVG sempre que existir) do escudo
atual de cada clube, confere a licença, grava o crédito e gera um PNG transparente em alta resolução
(lado maior = 1024 px, proporção original preservada) renderizado pelo Chromium a partir do SVG.
Nada é redesenhado, recortado ou recolorido.
  python3 tools/escudos.py            (baixa o que falta e gera os PNGs)
Saídas: assets/escudos/<SIGLA>.svg|png, assets/escudos/<SIGLA>.png, dados/creditos_escudos.json"""
import json, os, sys, time, urllib.parse, urllib.request, subprocess

RAIZ = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
DEST = os.path.join(RAIZ, "assets", "escudos")
CRED = os.path.join(RAIZ, "dados", "creditos_escudos.json")
UA = {"User-Agent": "DocumentarioEsportivo/1.0 (producao de video; uso editorial com credito)"}
API = "https://commons.wikimedia.org/w/api.php"
# arquivo do Commons usado na infobox do artigo do clube na Wikipédia (escudo atual)
ARQ = {
    "ATP": "File:Athletico Paranaense (Logo 2019).svg",
    "CAM": "File:Clube Atlético Mineiro logo.svg",
    "BAH": "File:Esporte Clube Bahia logo.svg",
    "BOT": "File:Botafogo de Futebol e Regatas logo.svg",
    "CHA": "File:Logo Associação Chapecoense de Futebol.svg",
    "COR": "pt:Ficheiro:Corinthians simbolo.png",
    "CTB": "File:Coritiba Foot Ball Club logo.svg",
    "CRU": "File:Cruzeiro Esporte Clube (logo).svg",
    "FLA": "File:Clube de Regatas do Flamengo logo.svg",
    "FLU": "File:Fluminense Football Club.svg",
    "GRE": "File:Gremio logo.svg",
    "INT": "File:Sport Club Internacional logo.svg",
    "MIR": "File:Mirassol Futebol Clube logo.svg",
    "PAL": "File:Palmeiras logo.svg",
    "RBB": "pt:Ficheiro:RedBullBragantino.png",
    "REM": "File:Clube do Remo.svg",
    "SAN": "File:Santos Futebol Clube logo (with two stars and a golden crown).svg",
    "SPA": "File:São Paulo Futebol Clube logo (2022).svg",
    "VAS": "pt:Ficheiro:EscudoDoVascoDaGama.svg",
    "VIT": "File:Esporte Clube Vitória (2024).svg",
}
LIVRES = ("public domain", "domínio público", "pd", "cc0", "cc by", "cc-by")
# Escudo atual que NÃO tem versão livre no Commons (só a versão da Wikipédia em português, marcada como
# "conteúdo restrito"): usado sem nenhuma alteração apenas para identificar o clube (uso editorial/nominativo
# da marca, Lei 9.279/96, art. 132, IV). Fica registrado como NÃO LIVRE em dados/creditos_escudos.json; para
# trocar pelo selo de sigla nas cores do clube, ponha "usar_selo": true no clube em dados/clubes.json.
RESTRITO_OK = "uso editorial: marca do clube, sem alteração (Lei 9.279/96, art. 132, IV)"


def abrir(url):
    import socket
    socket.setdefaulttimeout(60)
    for t in range(8):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120)
        except urllib.error.HTTPError as e:
            if e.code != 429:
                raise
            espera = min(90, int(e.headers.get("retry-after") or 20) + 5 * t)
            print(f"  (limite do servidor, aguardando {espera}s)", flush=True)
            time.sleep(espera)
    raise SystemExit("Commons recusou repetidamente")


def meta(titulos, api=API):
    p = dict(action="query", titles="|".join(titulos), prop="imageinfo", iiprop="url|size|extmetadata|mime",
             iiurlwidth=1280, format="json", formatversion=2)
    d = json.load(abrir(api + "?" + urllib.parse.urlencode(p)))
    norm = {n["to"]: n["from"] for n in d["query"].get("normalized", [])}
    out = {}
    for pg in d["query"]["pages"]:
        if "imageinfo" not in pg:
            out[norm.get(pg["title"], pg["title"])] = None
            continue
        ii = pg["imageinfo"][0]
        m = ii.get("extmetadata", {})
        g = lambda k: __import__("re").sub(r"<[^>]+>", "", m.get(k, {}).get("value", "")).strip()
        out[norm.get(pg["title"], pg["title"])] = {
            "titulo": pg["title"], "url_original": ii["url"], "url_png": ii.get("thumburl"), "mime": ii["mime"], "w": ii["width"], "h": ii["height"],
            "pagina": ii["descriptionurl"], "licenca": g("LicenseShortName"), "licenca_url": g("LicenseUrl"),
            "autor": g("Artist"), "credito": g("Credit"), "uso": g("UsageTerms"), "restricoes": g("Restrictions")}
    return out


def rasterizar(svg, png, lado=1024):
    """Chromium desenha o SVG num canvas transparente com o lado maior = `lado` (proporção intacta)."""
    js = r"""
const {chromium}=require('playwright');(async()=>{const fs=require('fs');const [svg,png,lado]=process.argv.slice(2);
const b=await chromium.launch();const p=await b.newPage();
const data='data:image/svg+xml;base64,'+fs.readFileSync(svg).toString('base64');
const out=await p.evaluate(async([data,lado])=>{const im=new Image();im.src=data;await im.decode();
 let w=im.naturalWidth||im.width,h=im.naturalHeight||im.height;if(!w||!h){w=h=1;}
 const k=lado/Math.max(w,h);const c=document.createElement('canvas');c.width=Math.round(w*k);c.height=Math.round(h*k);
 c.getContext('2d').drawImage(im,0,0,c.width,c.height);return c.toDataURL('image/png');},[data,+lado]);
fs.writeFileSync(png,Buffer.from(out.split(',')[1],'base64'));await b.close();})();"""
    tmp = os.path.join(RAIZ, "build", "_raster.js")
    os.makedirs(os.path.dirname(tmp), exist_ok=True)
    open(tmp, "w").write(js)
    subprocess.run(["node", tmp, svg, png, str(lado)], check=True, env={**os.environ, "NODE_PATH": subprocess.run(["npm", "root", "-g"], capture_output=True, text=True).stdout.strip()})


def main():
    cred = json.load(open(CRED, encoding="utf-8")) if os.path.exists(CRED) else {}
    m = meta([t for t in ARQ.values() if not t.startswith("pt:")])
    m.update({"pt:" + k: v for k, v in meta([t[3:] for t in ARQ.values() if t.startswith("pt:")],
                                             "https://pt.wikipedia.org/w/api.php").items()})
    for sig, tit in ARQ.items():
        i = m.get(tit)
        if not i:
            print("NÃO ACHADO no Commons:", sig, tit)
            continue
        livre = any(k in i["licenca"].lower() for k in LIVRES) and not tit.startswith("pt:")
        if not livre and not tit.startswith("pt:"):
            print("LICENÇA NÃO LIVRE, pulado:", sig, i["licenca"])
            continue
        i["livre"] = livre
        if not livre:
            i["uso"] = RESTRITO_OK
        ext = ".svg" if "svg" in i["mime"] else ".png"
        orig = os.path.join(DEST, sig + "_original" + ext)
        png = os.path.join(DEST, sig + ".png")
        if ext == ".svg" and not os.path.exists(png):
            # PNG transparente de 1280 px que o próprio Commons gera a partir do SVG original (largura padrão,
            # sem limite de robô); o SVG original fica guardado quando o servidor deixa baixar
            if i.get("url_png") and i["w"] < 1280:
                open(png, "wb").write(abrir(i["url_png"].replace("https://thumb.wikimedia.org/", "https://upload.wikimedia.org/")).read())
                time.sleep(2)
            else:
                open(orig, "wb").write(abrir(i["url_original"].split("?")[0]).read())
                rasterizar(orig, png)
        elif ext != ".svg" and not os.path.exists(png):
            if not os.path.exists(orig) or os.path.getsize(orig) == 0:
                open(orig, "wb").write(abrir(i["url_original"].split("?")[0]).read())
            # PNG original: só copia (sem reamostrar para não inventar detalhe)
            open(png, "wb").write(open(orig, "rb").read())
        i["arquivo_local"] = os.path.relpath(orig, RAIZ)
        cred[sig] = i
        print(f"ok {sig} {i['mime']:<14} {i['w']}x{i['h']} {i['licenca']} | {i['autor'][:40]}")
    json.dump(cred, open(CRED, "w", encoding="utf-8"), ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
