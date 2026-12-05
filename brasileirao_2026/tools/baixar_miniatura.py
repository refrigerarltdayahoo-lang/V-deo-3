#!/usr/bin/env python3
"""Baixa do Wikimedia Commons as fotos usadas nas miniaturas do YouTube (pasta assets/miniatura/),
com licença, autor e página registrados em dados/creditos_miniatura.json. Só licenças livres.
Usa miniaturas nos tamanhos padrão do servidor (500, 960, 1280, 1920) e espera o retry-after quando limitado.
  python3 tools/baixar_miniatura.py            baixa o que falta da lista FOTOS abaixo"""
import json
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from commons import LIVRES, _abrir, info  # noqa: E402

RAIZ = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
DEST = os.path.join(RAIZ, "assets", "miniatura")
CRED = os.path.join(RAIZ, "dados", "creditos_miniatura.json")
FOTOS = {
    "trofeu_brasileirao.jpg": "File:Troféu Campeonato Brasileiro 2024.jpg",
    "neymar_comemora.jpg": "File:Neymar - Santos vs Juventude - 04-08-2025.jpg",
    "sosa_2026.jpg": "File:Ramon-Sosa-Palmeiras-Jacuipense-abr26.jpg",
    "sosa_2026_b.jpg": "File:Ramon-Sosa-Palmeiras-Jacuipense-abr26-2.jpg",
    "arias_2026.jpg": "File:Jhon Arias en Palmeiras - Copa Libertadores 2026.jpg",
    "flaco_2026.jpg": "File:Flaco-Lopez-Palmeiras-Santos-mai26.jpg",
    "trofeu_2023.jpg": "File:Brasileirão - 2023 (53801239814).jpg",
    "neymar_santos_24.jpg": "File:Santos x Fortaleza - 02-11-2025 24.jpg",
    "neymar_santos_25.jpg": "File:Santos x Fortaleza - 02-11-2025 25.jpg",
    "neymar_novorizontino.jpg": "File:Estádio Doutor Jorge Ismael de Biasi 2025 Novorizontino x Santos 10 (Neymar).jpg",
}
PASSOS = (1920, 1280, 960, 500)


def main():
    os.makedirs(DEST, exist_ok=True)
    cred = json.load(open(CRED, encoding="utf-8")) if os.path.exists(CRED) else {}
    for arq, titulo in FOTOS.items():
        if os.path.exists(os.path.join(DEST, arq)):
            continue
        w0 = info([titulo], 500)[0]["w"]
        passo = next((q for q in PASSOS if q < w0), None) or 500
        i = info([titulo], passo)[0]
        if not any(k in i["licenca"].lower() for k in LIVRES):
            print("PULADO (licença não livre):", arq, i["licenca"]); continue
        # a API passou a devolver miniaturas em thumb.wikimedia.org (fora da rede liberada aqui): o mesmo arquivo
        # está em upload.wikimedia.org; sem os parâmetros ?utm_ no fim
        url = i["url"].split("?")[0].replace("//thumb.wikimedia.org/", "//upload.wikimedia.org/")
        with _abrir(url) as r:
            open(os.path.join(DEST, arq), "wb").write(r.read())
        i = {k: (v.split("?utm_")[0] if isinstance(v, str) and v.startswith("http") else v) for k, v in i.items()}
        cred[arq] = i
        json.dump(cred, open(CRED, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        print("ok", arq, i["licenca"], "|", i["autor"][:50], "|", passo, "px", flush=True)
        time.sleep(15)


if __name__ == "__main__":
    main()
