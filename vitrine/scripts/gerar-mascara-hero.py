"""A silhueta do rapaz da primeira tela (assets/cenas/hero-oculos.webp), para a luz passar ATRÁS dele e para só ele se desfazer
no cursor (src/lib/heroCena.ts). O fundo da foto é preto puro: o que não é preto, com os buracos escuros de dentro (rosto,
peito) preenchidos, é o rapaz. Rodar de novo se a foto mudar: python scripts/gerar-mascara-hero.py"""
import numpy as np
from PIL import Image
from scipy import ndimage as nd

CENAS = "src/assets/cenas/"
foto = np.asarray(Image.open(CENAS + "hero-oculos.webp").convert("RGB")).astype(int).max(2)
# 14, e não 1: em volta do contorno a compressão deixa blocos quase pretos (1 a 10), que viravam uma borda serrilhada
m = nd.gaussian_filter(foto.astype(float), 0.8) > 14
m = nd.binary_closing(np.pad(m, 40), nd.generate_binary_structure(2, 1), iterations=16)[40:-40, 40:-40]
# o pé da foto corta o corpo: fecha embaixo, preenche, e fica só com a peça maior
m = np.vstack([m, np.zeros((1, m.shape[1]), bool)])
xs = np.where(m[-12:-1].any(0))[0]
m[-1, xs.min():xs.max() + 1] = True
m = nd.binary_fill_holes(m)[:-1]
rot, n = nd.label(m)
m = rot == (np.bincount(rot.ravel())[1:].argmax() + 1)
m = nd.gaussian_filter(m.astype(float), 3, mode="nearest") > .5   # alisa os degraus
borda = nd.gaussian_filter(m.astype(float), 1.6, mode="nearest")
Image.fromarray((borda * 255).round().astype("uint8")).resize((1152, 768), Image.LANCZOS).save(CENAS + "hero-oculos-mascara.webp", lossless=True)
