"""As luzes do app (assets/luzes), todas no verde da marca:
- cartao-1..8.webp: o cartão de cada treino na pilha da aba Treinos (componentes/PilhaTreinos.tsx): a cor no alto e nas bordas, o
  escuro no meio, onde fica o número;
- concluido.webp: o horizonte de luz da imagem de "treino concluído".
Um grão quase invisível evita as faixas que um degradê escuro mostra na tela.
Para refazer (precisa de numpy e pillow), na pasta app: python scripts/gerar-luzes.py"""
import os
import numpy as np
from PIL import Image

SAIDA = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'luzes')
VERDE = ['#090c0b', '#0b1f16', '#126b3c', '#2fb866', '#dcffe6']


def rampa(t, cores):
    """O degradê, em luz linear e com as passagens alisadas (sem a quina que marca uma faixa)."""
    pontos = np.array([[int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)] for c in cores]) ** 2.2
    eixo = np.linspace(0, 1, 1024)
    tab = np.stack([np.interp(eixo, [0, .22, .55, .82, 1], pontos[:, k]) for k in range(3)], -1)
    janela = np.hanning(261); janela /= janela.sum()
    lisa = np.stack([np.convolve(np.pad(tab[:, k], 130, mode='edge'), janela, 'valid') for k in range(3)], -1)
    lisa[-60:] += (pontos[-1] - lisa[-60:]) * np.linspace(0, 1, 60)[:, None]
    return np.stack([np.interp(np.clip(t, 0, 1), eixo, lisa[:, k]) for k in range(3)], -1) ** (1 / 2.2)


def horizonte(W, H, cx, topo, raio, cores, alcance=.5, foco=.6):
    """`cx` e `topo`: onde a luz é mais forte; `raio`: o quanto a linha curva; `alcance`: até onde o degradê sobe."""
    y, x = np.mgrid[0:H, 0:W].astype(float)
    x, y = x / W, y / W
    d = np.hypot(x - cx, y - (topo * H / W + raio)) - raio
    fora = np.clip(d, 0, None)
    ceu = .50 * np.exp(-fora / .035) + .30 * np.exp(-fora / (.25 * alcance)) + .20 * np.exp(-(fora / alcance) ** 1.6)
    chao = np.exp(np.clip(d, None, 0) / .016)
    t = np.where(d > 0, ceu, chao)
    t = t * (.16 + .84 * np.exp(-((x - cx) / foco) ** 2))
    r = np.random.default_rng(7)
    grao = (r.random((H, W)) - r.random((H, W)))[..., None] * (1.7 / 255)
    return Image.fromarray((np.clip(rampa(t, cores) + grao, 0, 1) * 255).round().astype('uint8'))


def linear(cor):
    return np.array([int(cor[i:i + 2], 16) / 255 for i in (1, 3, 5)]) ** 2.2


def mancha(x, y, cx, cy, rx, ry, dureza=2.0):
    return np.exp(-(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2) ** (dureza / 2))


def cartao(W, H, cor, luz, semente):
    """A cor cheia no alto (a faixa que aparece na pilha, onde fica o nome em branco) e a luz mais clara entrando pelos lados."""
    y, x = np.mgrid[0:H, 0:W].astype(float)
    x, y = x / W, y / H
    r = np.random.default_rng(semente)
    lado = r.uniform(-.06, .06)
    escuro = mancha(x, y, .5 + lado, .76, .48, .48, 2.6)              # o miolo escuro do número
    claro = .85 * mancha(x, y, -.05, .76 + lado, .20, .30) + .85 * mancha(x, y, 1.05, .70 - lado, .20, .34)
    base = linear(cor)[None, None] * (1 - .90 * escuro)[..., None]
    base = base * (1 - .32 * mancha(x, y, .24, .10, .50, .22))[..., None]   # o canto do nome, um pouco mais fundo: branco passa de 5:1
    cheio = base + (linear(luz)[None, None] - base) * np.clip(claro * (1 - .8 * escuro), 0, 1)[..., None] * .6
    g = (r.random((H, W)) - r.random((H, W)))[..., None] * (1.6 / 255)
    return Image.fromarray((np.clip(cheio ** (1 / 2.2) + g, 0, 1) * 255).round().astype('uint8'))


# a cor da faixa e a luz das bordas de cada cartão: verdes vizinhos, do musgo ao jade, e um grafite
CARTOES = [
    ('#137538', '#4ade80'), ('#0e6b63', '#2dd4bf'), ('#466f10', '#a3d94a'), ('#3a4a42', '#9fb8aa'),
    ('#056b4e', '#34d399'), ('#14532d', '#22c55e'), ('#52611a', '#b9d56a'), ('#115e59', '#5eead4'),
]

if __name__ == '__main__':
    os.makedirs(SAIDA, exist_ok=True)
    for i, (cor, luz) in enumerate(CARTOES):
        cartao(760, 500, cor, luz, i).save(os.path.join(SAIDA, f'cartao-{i + 1}.webp'), quality=86, method=6)
    horizonte(840, 528, cx=.5, topo=.50, raio=1.15, cores=VERDE, alcance=.34, foco=.42).save(os.path.join(SAIDA, 'concluido.webp'), quality=90, method=6)
    print({f: os.path.getsize(os.path.join(SAIDA, f)) for f in sorted(os.listdir(SAIDA))})
