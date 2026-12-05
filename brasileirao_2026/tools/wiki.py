#!/usr/bin/env python3
"""Consulta à Wikipédia (pt/en) com espera automática quando o servidor limita (429).
  python3 tools/wiki.py buscar pt "texto"         -> títulos
  python3 tools/wiki.py baixar pt "Título" arquivo -> HTML do artigo em fontes_brutas/"""
import json, os, sys, time, urllib.parse, urllib.request
UA = {"User-Agent": "DocumentarioEsportivo/1.0 (producao de video editorial; contato via repositorio)"}
RAIZ = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))

def abrir(url):
    for t in range(8):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=90).read()
        except urllib.error.HTTPError as e:
            if e.code not in (429, 503): raise
            espera = int(e.headers.get("retry-after") or 10) + 5 * t
            print(f"  (limite da Wikipédia, aguardando {espera}s)", file=sys.stderr, flush=True)
            time.sleep(espera)
    raise SystemExit("Wikipédia recusou repetidamente")

def buscar(lang, s, n=20):
    u = f"https://{lang}.wikipedia.org/w/api.php?" + urllib.parse.urlencode({"action": "query", "list": "search", "srsearch": s, "srlimit": n, "format": "json"})
    return [r["title"] for r in json.loads(abrir(u))["query"]["search"]]

def baixar(lang, titulo, destino):
    u = f"https://{lang}.wikipedia.org/wiki/" + urllib.parse.quote(titulo.replace(" ", "_"))
    h = abrir(u)
    open(os.path.join(RAIZ, "fontes_brutas", destino), "wb").write(h)
    return u

if __name__ == "__main__":
    if sys.argv[1] == "buscar":
        for t in buscar(sys.argv[2], sys.argv[3], int(sys.argv[4]) if len(sys.argv) > 4 else 20): print(t)
    else:
        print(baixar(sys.argv[2], sys.argv[3], sys.argv[4]))
