"""A divulgação paga (desde 2026-12-26, pedido do dono: "algum plano que dê para divulgar as coisas, só que eu quero que eu seja
remunerado"). A pessoa escolhe uma publicação dela, paga por alguns dias e ela aparece no Explorar de quem usa o RONDO, sempre
marcada como "Patrocinado". O dinheiro vai para a conta da Stripe do dono, como as outras vendas (servicos/pagamento.py).

- Os preços são daqui (PLANOS): o app nunca diz quanto cobrar.
- Aparece uma por vez, na primeira página do Explorar, sorteada entre as que estão no ar. Não usa nenhum dado de quem vê
  para escolher (a política de privacidade promete isso), e quem vê pode denunciar e bloquear, como em qualquer publicação.
- Não fura as regras de quem vê o quê: clube privado, bloqueio e denúncia valem do mesmo jeito (condicao_post_visivel).
- Fica FECHADA até o dono abrir: todo mundo vê a tela, com o botão em "Em breve", e ninguém paga. Para abrir, DIVULGACAO_ABERTA=true no painel do Render, com a chave de verdade da Stripe. Com a chave de
  teste, só a conta do dono compra, para testar o caminho todo sem cobrar."""
import os
from datetime import datetime, timedelta, timezone

from sqlalchemy import false, func, or_, select, update
from sqlalchemy.orm import Session

from app.modelos import Clube, Divulgacao, Pedido, Post

ABERTA = os.environ.get("DIVULGACAO_ABERTA", "").strip().lower() in {"1", "true", "sim"}
PLANOS = {3: 1990, 7: 3990, 30: 11990}   # dias no ar -> preço em centavos de real, com a tarifa do cartão já dentro
LUGAR = 2   # entra depois de duas publicações comuns


def _agora() -> datetime:
    return datetime.now(timezone.utc)


def _utc(d: datetime) -> datetime:   # o SQLite dos testes devolve a data sem fuso
    return d if d.tzinfo else d.replace(tzinfo=timezone.utc)


def no_ar():
    agora = _agora()
    return (Divulgacao.inicio <= agora) & (Divulgacao.fim > agora)


def pode_divulgar(sessao: Session, uid: int, post_id: int) -> Post | None:
    """a publicação, se é da pessoa e se todo mundo pode ver (fora de clube privado)"""
    return sessao.scalar(select(Post).where(
        Post.id == post_id, Post.autor_id == uid,
        or_(Post.clube_id.is_(None), Post.clube_id.in_(select(Clube.id).where(Clube.privado == false()))),
    ))


def comecar(sessao: Session, pedido: Pedido, agora: datetime) -> None:
    """O pagamento caiu: põe no ar. Se a mesma publicação já está sendo divulgada, os dias novos entram depois dos que faltam."""
    d = sessao.scalar(select(Divulgacao).where(Divulgacao.pedido_id == pedido.id))
    if d is None:   # a publicação foi apagada no meio do pagamento
        return
    ate = sessao.scalar(select(func.max(Divulgacao.fim)).where(Divulgacao.post_id == d.post_id, Divulgacao.id != d.id))
    d.inicio = max(agora, _utc(ate)) if ate else agora
    d.fim = d.inicio + timedelta(days=d.dias)


def encerrar(sessao: Session, pedido: Pedido) -> None:
    """Reembolso ou contestação: sai do ar na hora."""
    agora = _agora()
    sessao.execute(update(Divulgacao).where(Divulgacao.pedido_id == pedido.id, Divulgacao.fim > agora).values(fim=agora))


def patrocinada(sessao: Session, uid: int, visivel) -> int | None:
    """Sorteia uma publicação divulgada para esta pessoa ver e conta mais uma vez que ela apareceu."""
    achada = sessao.execute(
        select(Divulgacao.id, Divulgacao.post_id).join(Post, Post.id == Divulgacao.post_id)
        .where(no_ar(), Divulgacao.usuario_id != uid, visivel).order_by(func.random()).limit(1)
    ).first()
    if achada is None:
        return None
    sessao.execute(update(Divulgacao).where(Divulgacao.id == achada.id).values(vistas=Divulgacao.vistas + 1))
    sessao.commit()
    return achada.post_id


def ate_quando(sessao: Session, posts: list[int]) -> dict[int, datetime]:
    """até quando cada publicação está sendo divulgada (para o dono dela)"""
    if not posts:
        return {}
    linhas = sessao.execute(select(Divulgacao.post_id, func.max(Divulgacao.fim)).where(Divulgacao.post_id.in_(posts), Divulgacao.fim > _agora()).group_by(Divulgacao.post_id))
    return {p: _utc(f) for p, f in linhas}
