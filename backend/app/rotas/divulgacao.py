"""A divulgação paga de uma publicação (desde 2026-12-26; as regras e os preços em servicos/divulgacao.py)."""
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.banco import obter_sessao
from app.deps import usuario_atual
from app.esquemas import CheckoutOut
from app.esquemas_social import PostOut
from app.modelos import Divulgacao, Pedido, Post, Usuario
from app.rotas.loja import _maior_de_idade, _volta
from app.servicos import divulgacao as servico
from app.servicos import pagamento, penalidades
from app.servicos.social import montar_posts, ms

router = APIRouter(prefix="/divulgacao", tags=["divulgação"])


class PlanoOut(BaseModel):
    dias: int
    valor: int          # em centavos de real


class DivulgacaoOut(BaseModel):
    id: int
    pedido: int | None
    post: PostOut
    dias: int
    situacao: str       # no_ar, na_fila (começa quando a anterior da mesma publicação terminar) ou terminou
    inicio: int         # ms desde 1970
    fim: int
    vistas: int


class EstadoOut(BaseModel):
    aparece: bool       # o app mostra a opção de divulgar. Todo mundo vê (2026-12-26, pedido do dono: por enquanto só o visual)
    pode: bool          # dá para pagar agora; sem isso, o botão diz "Em breve"
    teste: bool         # com a chave de teste da Stripe: nada é cobrado
    planos: list[PlanoOut]
    minhas: list[DivulgacaoOut]


class DivulgarIn(BaseModel):
    post_id: int = Field(gt=0)
    dias: int


def _situacao(d: Divulgacao) -> str:
    agora = servico._agora()
    if servico._utc(d.fim) <= agora:
        return "terminou"
    return "no_ar" if servico._utc(d.inicio) <= agora else "na_fila"


@router.get("", response_model=EstadoOut)
def estado(usuario: Usuario = Depends(usuario_atual), sessao: Session = Depends(obter_sessao)):
    # quem voltou do pagamento não espera o aviso da Stripe: o servidor pergunta pelos últimos pedidos ainda abertos
    for pedido in sessao.scalars(select(Pedido).where(Pedido.usuario_id == usuario.id, Pedido.item == "divulgacao", Pedido.status == "aberto").order_by(Pedido.id.desc()).limit(2)).all():
        pagamento.conferir(sessao, pedido)
    # só as pagas: quem abriu o pagamento e desistiu não vê nada
    validas = sessao.execute(
        select(Divulgacao, Post).join(Post, Post.id == Divulgacao.post_id)
        .where(Divulgacao.usuario_id == usuario.id, Divulgacao.inicio.is_not(None)).order_by(Divulgacao.id.desc()).limit(30)
    ).all()
    posts = {p.id: p for p in montar_posts(sessao, usuario.id, list({p.id: p for _, p in validas}.values()))}
    return EstadoOut(
        aparece=True, pode=pagamento.pode_divulgar(usuario.papel), teste=pagamento.modo_teste(),
        planos=[PlanoOut(dias=d, valor=v) for d, v in servico.PLANOS.items()],
        minhas=[DivulgacaoOut(
            id=d.id, pedido=d.pedido_id, post=posts[p.id], dias=d.dias, situacao=_situacao(d),
            inicio=ms(d.inicio), fim=ms(d.fim), vistas=d.vistas,
        ) for d, p in validas],
    )


@router.post("/checkout", response_model=CheckoutOut, status_code=201)
def checkout(dados: DivulgarIn, request: Request, usuario: Usuario = Depends(usuario_atual), sessao: Session = Depends(obter_sessao)):
    """Começa o pagamento da divulgação de uma publicação da pessoa."""
    if not pagamento.pode_divulgar(usuario.papel):
        raise HTTPException(403, "A divulgação ainda não está aberta.")
    _maior_de_idade(usuario)
    if dados.dias not in servico.PLANOS:
        raise HTTPException(422, "Escolha um dos planos de divulgação.")
    post = servico.pode_divulgar(sessao, usuario.id, dados.post_id)
    if post is None:
        raise HTTPException(404, "Só dá para divulgar uma publicação sua que todo mundo pode ver. As de clube privado ficam de fora.")
    penalidades.conferir_texto(sessao, usuario, post.texto, post.destaque)   # conta suspensa não divulga, nem o que a regra de hoje barra
    try:
        pedido, segredo = pagamento.criar_checkout_divulgacao(sessao, usuario, post, dados.dias, _volta(request))
    except pagamento.PagamentoIndisponivel:
        raise HTTPException(503, "O pagamento está fora do ar agora. Tente de novo daqui a pouco.")
    return CheckoutOut(pedido=pedido.id, client_secret=segredo, chave=pagamento.chave_publica())


class PagoOut(BaseModel):
    status: str
    fim: int | None = None


@router.get("/pedido/{pedido_id}", response_model=PagoOut)
def ver_pedido(pedido_id: int, usuario: Usuario = Depends(usuario_atual), sessao: Session = Depends(obter_sessao)):
    """Como está o pagamento: ainda aberto, o servidor confere direto na Stripe e, se já caiu, põe a divulgação no ar."""
    pedido = sessao.get(Pedido, pedido_id)
    if pedido is None or pedido.usuario_id != usuario.id or pedido.item != "divulgacao":
        raise HTTPException(404, "Pedido não encontrado.")
    pedido = pagamento.conferir(sessao, pedido)
    d = sessao.scalar(select(Divulgacao).where(Divulgacao.pedido_id == pedido.id))
    return PagoOut(status=pedido.status, fim=ms(d.fim) if d and d.fim else None)
