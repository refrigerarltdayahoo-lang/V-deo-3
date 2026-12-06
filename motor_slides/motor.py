#!/usr/bin/env python3
"""Motor de slides: lê um deck JSON e gera os argumentos do create-design do Canva.
Uso: python3 motor_slides/motor.py motor_slides/decks/<deck>.json
"""
import json, sys

def carregar(path):
    d = json.load(open(path, encoding="utf-8"))
    for k in ("titulo", "slides"):
        if k not in d:
            sys.exit(f"deck inválido: falta '{k}'")
    for i, s in enumerate(d["slides"], 1):
        if "titulo" not in s:
            sys.exit(f"slide {i} sem título")
    return d

def para_canva(d):
    return {
        "format": d.get("formato", "Presentation"),
        "brief": f"{d['titulo']}. Tom: {d.get('tom', 'limpo e moderno')}. Identidade visual consistente, títulos grandes, pouco texto por slide. {d.get('regras_visuais', '')}",
        "outline": {"sections": [
            {"title": s["titulo"], "description": s.get("descricao", ""), "points": s.get("pontos", [])}
            for s in d["slides"]]},
    }

if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    print(json.dumps(para_canva(carregar(sys.argv[1])), ensure_ascii=False, indent=2))
