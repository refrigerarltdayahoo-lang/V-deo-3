"""Gera assets/paper_grain.png: textura de papel (multiplicada sobre o quadro)."""
import numpy as np
from PIL import Image, ImageFilter

rng = np.random.default_rng(7)
W, H = 1080, 1920
base = rng.normal(0, 1, (H // 4, W // 4))
img = Image.fromarray(((base - base.min()) / (base.max() - base.min()) * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC)
low = np.asarray(img.filter(ImageFilter.GaussianBlur(18)), dtype=np.float32) / 255.0
fine = rng.normal(0, 1, (H, W)).astype(np.float32)
fine = np.asarray(Image.fromarray(((fine * 30) + 128).clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.7)), dtype=np.float32) / 255.0
# fibras
fib = Image.new('L', (W, H), 0)
from PIL import ImageDraw
d = ImageDraw.Draw(fib)
for _ in range(900):
    x, y = rng.uniform(0, W), rng.uniform(0, H)
    a = rng.uniform(0, np.pi)
    L = rng.uniform(8, 40)
    d.line([(x, y), (x + np.cos(a) * L, y + np.sin(a) * L)], fill=int(rng.uniform(40, 110)), width=1)
fib = np.asarray(fib.filter(ImageFilter.GaussianBlur(0.6)), dtype=np.float32) / 255.0
v = 1.0 - 0.05 * (low - 0.5) * 2 - 0.035 * (fine - 0.5) * 2 - 0.06 * fib
v = v.clip(0.85, 1.0)
rgb = np.stack([v, v * 0.995, v * 0.985], -1)
Image.fromarray((rgb * 255).astype(np.uint8)).save('assets/paper_grain.png', optimize=True)
print('ok')
