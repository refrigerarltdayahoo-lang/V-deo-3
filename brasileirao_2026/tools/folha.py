#!/usr/bin/env python3
"""Junta quadros de teste numa folha (2 colunas) para conferência rápida: python3 tools/folha.py saida.jpg q1.jpg q2.jpg ..."""
import sys
from PIL import Image, ImageDraw
saida, arqs = sys.argv[1], sys.argv[2:]
w, h = 960, 540
cols = 2
linhas = (len(arqs) + cols - 1) // cols
f = Image.new("RGB", (w * cols, h * linhas), "black")
d = ImageDraw.Draw(f)
for i, a in enumerate(arqs):
    im = Image.open(a).convert("RGB").resize((w, h))
    x, y = (i % cols) * w, (i // cols) * h
    f.paste(im, (x, y))
    d.rectangle([x + w - 150, y + h - 26, x + w, y + h], fill="black"); d.text((x + w - 144, y + h - 20), a.split("/")[-1], fill="yellow")
f.save(saida, quality=85)
print(saida)
