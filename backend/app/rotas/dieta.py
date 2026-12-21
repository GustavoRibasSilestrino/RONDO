"""Dieta: a imagem do prato pelos alimentos da refeição (a foto vem da Pexels; o app guarda só o endereço)."""
import httpx
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel

from app.deps import usuario_atual
from app.modelos import Usuario
from app.servicos import imagem_prato

router = APIRouter(prefix="/dieta", tags=["dieta"])


class FotoPrato(BaseModel):
    url: str     # a foto (https://images.pexels.com/...)
    autor: str   # o fotógrafo, para o crédito
    link: str    # a página da foto na Pexels


class FotosPrato(BaseModel):
    itens: list[FotoPrato]


@router.get("/imagem", response_model=FotosPrato)
def imagem_do_prato(
    alimentos: list[str] = Query(min_length=1, max_length=20),
    usuario: Usuario = Depends(usuario_atual),
):
    if not imagem_prato.ligada():
        raise HTTPException(503, "A busca de imagens ainda não está ligada. Tire a foto do prato.")
    q = imagem_prato.consulta([a[:80] for a in alimentos])
    if not q:
        return FotosPrato(itens=[])
    try:
        return FotosPrato(itens=[FotoPrato(**f) for f in imagem_prato.buscar(q)])
    except httpx.HTTPError:
        raise HTTPException(502, "Não deu para buscar a imagem agora. Tente de novo ou tire a foto do prato.")
