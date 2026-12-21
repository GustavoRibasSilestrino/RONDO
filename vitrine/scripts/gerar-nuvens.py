"""Monta as nuvens da passagem do site (vitrine/src/assets/cenas) a partir das 3 nuvens do dono (2026-12-21).
Uso: python scripts/gerar-nuvens.py <pasta com as 3 nuvens, 201.webp, 202.webp e 203.webp> src/assets/cenas"""
import random, sys
from PIL import Image, ImageEnhance, ImageOps

ORIG, SAIDA = sys.argv[1], sys.argv[2]
fontes = [Image.open(f"{ORIG}/{n}.webp").convert("RGBA") for n in (201, 202, 203)]
# recorta a sobra transparente em volta
fontes = [im.crop(im.getbbox()) for im in fontes]


def escurecer(im, f):
    """multiplica a cor (não a transparência) por f, com um leve tom frio no escuro"""
    r, g, b, a = im.split()
    rgb = Image.merge("RGB", (r, g, b))
    rgb = ImageEnhance.Brightness(rgb).enhance(f)
    r, g, b = rgb.split()
    return Image.merge("RGBA", (r, g, b, a))


def tamanho(im, largura):
    return im.resize((largura, round(im.height * largura / im.width)), Image.LANCZOS)


def colar(tela, im, x, y):
    W = tela.width
    for dx in (-W, 0, W):
        xx = x + dx
        if xx + im.width <= 0 or xx >= W:
            continue
        # recorta o que sai da tela (alpha_composite não aceita posição negativa)
        cx0, cy0 = max(0, -xx), max(0, -y)
        pedaco = im.crop((cx0, cy0, min(im.width, W - xx), min(im.height, tela.height - y)))
        tela.alpha_composite(pedaco, (xx + cx0, y + cy0))


def preto_embaixo(tela, comeco, cheio):
    """do `comeco` (fração da altura) até `cheio`, o preto vai cobrindo; dali para baixo é preto puro"""
    W, H = tela.size
    grad = Image.new("L", (1, H))
    for y in range(H):
        t = (y / H - comeco) / (cheio - comeco)
        grad.putpixel((0, y), round(255 * max(0, min(1, t)) ** 1.4))
    preto = Image.new("RGBA", (W, H), (0, 0, 0, 255))
    preto.putalpha(grad.resize((W, H)))
    tela.alpha_composite(preto)


def faixa(W, H, fileiras, semente, comeco_preto, cheio_preto):
    rnd = random.Random(semente)
    tela = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    # o preto por trás das fileiras de baixo: não sobra vão transparente entre as nuvens e o pé preto
    preto_embaixo(tela, comeco_preto - 0.12, comeco_preto + 0.08)
    for (y_base, larg, brilho, passo) in fileiras:
        x = rnd.randint(0, passo)
        while x < W:
            im = fontes[rnd.randrange(3)]
            if rnd.random() < 0.5:
                im = ImageOps.mirror(im)
            l = round(larg * rnd.uniform(0.8, 1.15))
            n = escurecer(tamanho(im, l), brilho * rnd.uniform(0.93, 1.05))
            colar(tela, n, x - l // 2, round(y_base * H - n.height * 0.78))
            x += round(passo * rnd.uniform(0.75, 1.2))
    preto_embaixo(tela, comeco_preto, cheio_preto)
    return tela


# a muralha da frente: seis fileiras, de trás (clara, no alto) para a frente (escura, embaixo)
muralha = faixa(2400, 1500, [
    (0.30, 900, 1.00, 520),
    (0.40, 1000, 0.86, 560),
    (0.50, 1100, 0.72, 600),
    (0.60, 1150, 0.58, 620),
    (0.70, 1200, 0.44, 640),
    (0.80, 1250, 0.32, 660),
], semente=7, comeco_preto=0.62, cheio_preto=0.9)
muralha.save(f"{SAIDA}/nuvens-muralha.webp", "WEBP", quality=80, method=6)

# a faixa de trás: duas fileiras baixas, mais apagadas
tras = faixa(2400, 700, [
    (0.55, 700, 0.62, 520),
    (0.68, 800, 0.46, 560),
], semente=3, comeco_preto=0.62, cheio_preto=0.92)
tras.save(f"{SAIDA}/nuvens-tras.webp", "WEBP", quality=80, method=6)

# as nuvens soltas (n-a a n-g no CSS usam nuvem-1 a nuvem-5)
soltas = [(0, 1600, False), (1, 1300, False), (2, 1100, False), (0, 900, True), (1, 700, True)]
for i, (f, l, espelho) in enumerate(soltas, start=1):
    im = fontes[f]
    if espelho:
        im = ImageOps.mirror(im)
    tamanho(im, l).save(f"{SAIDA}/nuvem-{i}.webp", "WEBP", quality=82, method=6)
print("ok")
