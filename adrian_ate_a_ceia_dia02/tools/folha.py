"""Folha de contato: python3 tools/folha.py saida.png img1.png img2.png ... (3 por linha, 360x640 cada)"""
import sys
from PIL import Image, ImageDraw
out, imgs = sys.argv[1], sys.argv[2:]
cols = 3; w, h = 360, 640
rows = (len(imgs) + cols - 1) // cols
sheet = Image.new("RGB", (cols * w, rows * (h + 30)), "white")
d = ImageDraw.Draw(sheet)
for i, p in enumerate(imgs):
    im = Image.open(p).convert("RGB").resize((w, h))
    x, y = (i % cols) * w, (i // cols) * (h + 30)
    sheet.paste(im, (x, y + 30))
    d.text((x + 8, y + 8), p.split("/")[-1], fill="black")
sheet.save(out)
