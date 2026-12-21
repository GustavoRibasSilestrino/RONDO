"""A imagem do prato na Dieta (pedido do dono, 2026-12-21): com os alimentos que a pessoa registrou numa refeição, buscamos uma
foto de um prato parecido na Pexels (fotos gratuitas, com crédito ao fotógrafo). A chave fica só aqui no servidor.
As buscas iguais ficam guardadas na memória por um dia: a cota gratuita (200 por hora) dura e a resposta volta na hora."""
import re
import time
import unicodedata

import httpx

from app.config import config

URL = "https://api.pexels.com/v1/search"
_GUARDADAS: dict[str, tuple[float, list[dict]]] = {}
_VALIDADE = 24 * 3600
_MAX_GUARDADAS = 2000

# palavras das tabelas (TACO/IBGE) que não ajudam a achar a foto: "Arroz, tipo 1, cozido" vira "arroz"
_RUIDO = {
    "tipo", "cozido", "cozida", "cru", "crua", "grelhado", "grelhada", "assado", "assada", "frito", "frita", "refogado", "refogada",
    "integral", "light", "diet", "com", "sem", "sal", "de", "da", "do", "das", "dos", "e", "em", "a", "o", "ao", "natural", "industrializado",
    "industrializada", "pele", "file", "filé", "peito", "polpa", "inteiro", "inteira", "moido", "moída", "moida", "fresco", "fresca", "g",
}


def consulta(alimentos: list[str]) -> str:
    """Os alimentos viram poucas palavras-chave: a primeira palavra útil de cada um, sem repetir, no máximo quatro."""
    vistas: list[str] = []
    for a in alimentos:
        for p in re.split(r"[^\wÀ-ÿ]+", a.lower()):
            if len(p) >= 3 and p not in _RUIDO and not p.isdigit():
                if p not in vistas:
                    vistas.append(p)
                break
        if len(vistas) >= 4:
            break
    return " ".join(vistas)


def _chave(q: str) -> str:
    return unicodedata.normalize("NFKD", q).encode("ascii", "ignore").decode().lower().strip()


def ligada() -> bool:
    return bool(config().pexels_chave)


def buscar(q: str) -> list[dict]:
    """Até 6 fotos: o endereço da foto (tamanho médio), o nome do fotógrafo e o link da foto na Pexels (o crédito)."""
    k = _chave(q)
    agora = time.time()
    if k in _GUARDADAS and agora - _GUARDADAS[k][0] < _VALIDADE:
        return _GUARDADAS[k][1]
    r = httpx.get(
        URL, params={"query": f"{q} prato comida", "per_page": 6, "locale": "pt-BR"},
        headers={"Authorization": config().pexels_chave}, timeout=8,
    )
    r.raise_for_status()
    fotos = [
        {"url": f["src"]["medium"], "autor": f.get("photographer") or "", "link": f.get("url") or "https://www.pexels.com"}
        for f in r.json().get("photos", [])
        if f.get("src", {}).get("medium", "").startswith("https://images.pexels.com/")
    ]
    if len(_GUARDADAS) >= _MAX_GUARDADAS:
        _GUARDADAS.clear()
    _GUARDADAS[k] = (agora, fotos)
    return fotos
