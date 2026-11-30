"""Desenha os títulos dos e-mails em pixel art (Press Start 2P, a letra 8-bit da loja do site) e grava em
vitrine/public/assets/email/titulo-<chave>.png, que o site serve e os e-mails mostram (app/servicos/email_modelos.py, TITULOS).

Os títulos são imagens porque o Gmail não carrega fontes: em imagem, a letra de pixel aparece em qualquer programa de e-mail.
Cada um em 2x (40 px de letra, mostrado com 20 px), dourado (ou creme, nos e-mails da equipe) com a sombra de pixel escura.
A fonte vem do pacote do site (vitrine/node_modules/@fontsource/press-start-2p): rode `npm install` na vitrine antes.

Para mudar ou criar um título: edite TITULOS em email_modelos.py e rode, dentro de backend, com um Python que tenha o Pillow
(o do computador; o .venv do servidor não tem):
    python scripts/gerar_titulos_email.py
Os arquivos do site ficam em cache por um ano: ao mudar o desenho de um título que já existe, troque também o nome da chave."""
import os
import sys

from PIL import Image, ImageDraw, ImageFont

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(os.path.dirname(AQUI))
sys.path.insert(0, os.path.dirname(AQUI))
os.environ.setdefault("DATABASE_URL", "sqlite://")

from app.servicos.email_modelos import PX_CONTORNO, TITULOS  # noqa: E402

FONTES = os.path.join(RAIZ, "vitrine", "node_modules", "@fontsource", "press-start-2p", "files")
DESTINO = os.path.join(RAIZ, "vitrine", "public", "assets", "email")
TAMANHO, SOMBRA = 40, 8


def rgb(cor: str) -> tuple[int, int, int, int]:
    return int(cor[1:3], 16), int(cor[3:5], 16), int(cor[5:7], 16), 255


def main() -> None:
    latin = ImageFont.truetype(os.path.join(FONTES, "press-start-2p-latin-400-normal.woff"), TAMANHO)
    os.makedirs(DESTINO, exist_ok=True)
    for chave, (texto, cor) in TITULOS.items():
        x0, y0, x1, y1 = latin.getbbox(texto)
        img = Image.new("RGBA", (x1 + SOMBRA, y1 + SOMBRA), (0, 0, 0, 0))
        d = ImageDraw.Draw(img)
        d.text((SOMBRA, SOMBRA), texto, font=latin, fill=rgb(PX_CONTORNO))
        d.text((0, 0), texto, font=latin, fill=rgb(cor))
        caminho = os.path.join(DESTINO, f"titulo-{chave}.png")
        img.save(caminho, optimize=True)
        print(f"{caminho}  {img.size[0]}x{img.size[1]}")


if __name__ == "__main__":
    main()
