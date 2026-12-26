"""O pagamento dos mascotinhos pela Stripe (desde 2026-11-30, pedido do dono).

Como funciona:
1. No site, "Comprar" chama POST /loja/checkout: o servidor cria um Pedido "aberto" e uma sessão do Checkout da Stripe no
   modo EMBUTIDO (ui_mode embedded_page, desde 2026-11-30, pedido do dono: o pagamento dentro do site) e devolve o
   client_secret dela e a chave publicável. O site monta o pagamento da Stripe (cartão, Pix, Apple Pay, Google Pay, Link)
   dentro da janela de compra da loja, sem sair do site.
2. Quando o pagamento termina ali, o site pergunta pelo pedido. Se a forma de pagamento precisar sair do site (raro), a
   pessoa volta para /loja?pedido=<id> (return_url).
3. A Stripe avisa o servidor (POST /pagamentos/stripe, o webhook, conferido pela assinatura) e o servidor marca o pedido
   como "pago" e põe o mascotinho na coleção. Quando a pessoa volta ao site, o site pergunta pelo pedido (GET
   /loja/pedido/<id>) e o servidor também confere direto na Stripe: assim a entrega acontece mesmo se o aviso atrasar.
   Os dois caminhos usam `confirmar`, que entrega o mascotinho uma vez só, por mais avisos que cheguem.
4. Reembolso (feito no painel da Stripe) e contestação no banco também chegam pelo aviso: o pedido vira "reembolsado" ou
   "contestado" e o mascotinho sai da coleção (como prometem os Termos de Uso). Contestação ganha devolve o mascotinho.

O preço é sempre o do servidor (servicos/loja.py, PRECOS): o site nunca diz quanto cobrar.
Desde 2026-12-26 o mesmo caminho cobra a divulgação de uma publicação (servicos/divulgacao.py): paga, ela entra no ar; no
reembolso ou na contestação, sai na hora.
Fala com a Stripe pela API HTTP (httpx, como o e-mail), sem a biblioteca dela. As chaves vêm de STRIPE_SECRET_KEY e
STRIPE_WEBHOOK_SECRET (config.py). Com a chave de teste (sk_test_...) nada é cobrado de verdade e, enquanto a loja está
fechada, só a conta do dono consegue comprar (para testar o caminho todo)."""
import hashlib
import hmac
import logging
import time
from datetime import datetime, timezone

import httpx
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.config import config
from app.modelos import Divulgacao, Pedido, Post, Usuario
from app.servicos import divulgacao as servico_divulgacao
from app.servicos import loja as servico_loja

log = logging.getLogger("rondo.pagamento")
API = "https://api.stripe.com/v1"
TOLERANCIA_S = 300   # o aviso da Stripe com mais de 5 minutos é recusado (contra quem repete um aviso antigo)
NOMES_RARIDADE = {"comum": "Comum", "incomum": "Incomum", "rara": "Raro", "epica": "Épico", "lendaria": "Lendário"}


class PagamentoIndisponivel(Exception):
    """A Stripe não está configurada ou não respondeu."""


class AssinaturaInvalida(Exception):
    pass


def ativo() -> bool:
    return bool(config().stripe_secret_key)


def chave_publica() -> str:
    return config().stripe_publishable_key


def modo_teste() -> bool:
    return config().stripe_secret_key.startswith(("sk_test_", "rk_test_"))


def pode_pagar(papel: str) -> bool:
    """quem pode comprar: com a loja aberta (LOJA_ABERTA), todo mundo; fechada, só o dono e só no modo de teste"""
    return ativo() and bool(chave_publica()) and (servico_loja.ABERTA or (modo_teste() and papel == "dono"))


def pode_divulgar(papel: str) -> bool:
    """quem pode pagar uma divulgação (servicos/divulgacao.py): com a chave de verdade, todo mundo, se o dono abriu; com a de
    teste, só o dono (cartão de teste não pode pôr anúncio no ar para ninguém mais)"""
    return ativo() and bool(chave_publica()) and (papel == "dono" if modo_teste() else servico_divulgacao.ABERTA)


def _stripe(metodo: str, caminho: str, dados: dict | None = None) -> dict:
    try:
        r = httpx.request(metodo, f"{API}{caminho}", data=dados, auth=(config().stripe_secret_key, ""), timeout=20)
    except httpx.HTTPError as e:
        raise PagamentoIndisponivel("A Stripe não respondeu.") from e
    if r.status_code >= 300:
        log.warning("Stripe respondeu %s em %s: %s", r.status_code, caminho, r.text[:300])
        raise PagamentoIndisponivel(f"A Stripe respondeu {r.status_code}.")
    return r.json()


def criar_checkout(sessao: Session, usuario: Usuario, linha: int, coluna: int, volta: str) -> tuple[Pedido, str]:
    """Cria o pedido de um mascotinho e o pagamento embutido da Stripe. Devolve (pedido, client_secret da sessão). `volta` é
    o site para onde a pessoa volta se a forma de pagamento precisar sair dele (o endereço do próprio site, conferido por
    quem chama)."""
    if not servico_loja.existe(linha, coluna):
        raise servico_loja.MascoteInexistente
    raridade = servico_loja.RARIDADES[linha][0]
    pedido = Pedido(usuario_id=usuario.id, email=usuario.email, item="mascote", linha=linha, coluna=coluna,
                    valor=servico_loja.PRECOS[linha], teste=modo_teste())
    return _abrir(sessao, usuario, pedido, f"Mascotinho de treino {NOMES_RARIDADE.get(raridade, raridade)}",
                  "Item digital colecionável do RONDO, entregue na hora na sua conta.", volta)


def criar_checkout_lapis(sessao: Session, usuario: Usuario, volta: str) -> tuple[Pedido, str]:
    """O mesmo, para um lápis de nome (desde 2026-12-01)."""
    pedido = Pedido(usuario_id=usuario.id, email=usuario.email, item="lapis", valor=servico_loja.PRECO_LAPIS, teste=modo_teste())
    return _abrir(sessao, usuario, pedido, "Lápis de nome",
                  "Item digital do RONDO: dá um nome próprio a um mascotinho da sua coleção. Entregue na hora na sua conta.", volta)


def criar_checkout_divulgacao(sessao: Session, usuario: Usuario, post: Post, dias: int, volta: str) -> tuple[Pedido, str]:
    """O mesmo, para divulgar uma publicação por alguns dias (desde 2026-12-26). A divulgação só entra no ar quando o pagamento
    cai (_entregar)."""
    pedido = Pedido(usuario_id=usuario.id, email=usuario.email, item="divulgacao", valor=servico_divulgacao.PLANOS[dias], teste=modo_teste())
    d = Divulgacao(usuario_id=usuario.id, post_id=post.id, dias=dias)
    return _abrir(sessao, usuario, pedido, f"Divulgação por {dias} dias",
                  "A sua publicação no Explorar do RONDO, marcada como Patrocinado.", volta, d)


def _abrir(sessao: Session, usuario: Usuario, pedido: Pedido, nome: str, descricao: str, volta: str, divulgacao: Divulgacao | None = None) -> tuple[Pedido, str]:
    sessao.add(pedido)
    if divulgacao is not None:
        sessao.flush()
        divulgacao.pedido_id = pedido.id
        sessao.add(divulgacao)
    sessao.commit()
    dados = {
        "mode": "payment",
        "locale": "pt-BR",
        "line_items[0][quantity]": "1",
        "line_items[0][price_data][currency]": "brl",
        "line_items[0][price_data][unit_amount]": str(pedido.valor),
        "line_items[0][price_data][product_data][name]": nome,
        "line_items[0][price_data][product_data][description]": descricao,
        "customer_email": usuario.email,
        "client_reference_id": str(pedido.id),
        "metadata[pedido]": str(pedido.id),
        "payment_intent_data[metadata][pedido]": str(pedido.id),
        "ui_mode": "embedded_page",
        "redirect_on_completion": "if_required",   # termina na própria janela da loja; só sai do site se a forma de pagamento exigir
        "return_url": f"{volta}/app" if divulgacao is not None else f"{volta}/loja?pedido={pedido.id}",
    }
    try:
        s = _stripe("POST", "/checkout/sessions", dados)
    except PagamentoIndisponivel:
        if divulgacao is not None:
            sessao.delete(divulgacao)
            sessao.flush()
        sessao.delete(pedido)
        sessao.commit()
        raise
    pedido.stripe_sessao = s["id"]
    sessao.commit()
    return pedido, s["client_secret"]


def confirmar(sessao: Session, sessao_stripe: dict) -> Pedido | None:
    """Aplica o que a Stripe diz de uma sessão do Checkout. Paga: marca o pedido e põe o mascotinho na coleção, uma vez só
    (a troca de "aberto" para "pago" é atômica: dois avisos juntos não entregam dois mascotes). Vencida: marca "vencido"."""
    pedido = sessao.scalar(select(Pedido).where(Pedido.stripe_sessao == sessao_stripe.get("id")))
    if pedido is None:
        return None
    if sessao_stripe.get("payment_status") in ("paid", "no_payment_required"):
        if sessao_stripe.get("amount_total") not in (None, pedido.valor):   # pago um valor diferente do pedido: não entrega
            log.warning("Pedido %s: a Stripe cobrou %s e o pedido era %s", pedido.id, sessao_stripe.get("amount_total"), pedido.valor)
            return pedido
        agora = datetime.now(timezone.utc)
        virou = sessao.execute(update(Pedido).where(Pedido.id == pedido.id, Pedido.status.in_(("aberto", "falhou", "vencido"))).values(
            status="pago", pago_em=agora, stripe_pagamento=sessao_stripe.get("payment_intent"))).rowcount
        if virou and pedido.usuario_id is not None:
            _entregar(sessao, pedido, agora)
        sessao.commit()
        sessao.refresh(pedido)
    elif sessao_stripe.get("status") == "expired" and pedido.status == "aberto":
        pedido.status = "vencido"
        sessao.commit()
    return pedido


def _entregar(sessao: Session, pedido: Pedido, agora: datetime) -> None:
    if pedido.item == "divulgacao":
        servico_divulgacao.comecar(sessao, pedido, agora)
    elif pedido.item == "lapis":
        sessao.execute(update(Usuario).where(Usuario.id == pedido.usuario_id).values(lapis=Usuario.lapis + 1))
    else:
        servico_loja._somar(sessao, pedido.usuario_id, pedido.linha, pedido.coluna, agora)


def conferir(sessao: Session, pedido: Pedido) -> Pedido:
    """Pergunta à Stripe como está o pagamento de um pedido ainda aberto (quando a pessoa volta ao site)."""
    if pedido.status != "aberto" or not pedido.stripe_sessao or not ativo():
        return pedido
    try:
        return confirmar(sessao, _stripe("GET", f"/checkout/sessions/{pedido.stripe_sessao}")) or pedido
    except PagamentoIndisponivel:
        return pedido


def ler_aviso(corpo: bytes, cabecalho: str) -> dict:
    """Confere a assinatura do aviso da Stripe (cabeçalho Stripe-Signature: t=<hora>,v1=<assinatura>) e devolve o evento."""
    import json

    segredo = config().stripe_webhook_secret
    if not segredo:
        raise AssinaturaInvalida("sem segredo do webhook")
    partes: dict[str, list[str]] = {}
    for item in (cabecalho or "").split(","):
        k, _, v = item.strip().partition("=")
        partes.setdefault(k, []).append(v)
    try:
        hora = int(partes["t"][0])
    except (KeyError, ValueError, IndexError) as e:
        raise AssinaturaInvalida("sem hora") from e
    if abs(time.time() - hora) > TOLERANCIA_S:
        raise AssinaturaInvalida("aviso antigo")
    esperada = hmac.new(segredo.encode(), f"{hora}.".encode() + corpo, hashlib.sha256).hexdigest()
    if not any(hmac.compare_digest(esperada, v) for v in partes.get("v1", [])):
        raise AssinaturaInvalida("assinatura não confere")
    return json.loads(corpo)


EVENTOS = {"checkout.session.completed", "checkout.session.async_payment_succeeded", "checkout.session.async_payment_failed", "checkout.session.expired",
           "charge.refunded", "charge.dispute.created", "charge.dispute.closed"}


def _trocar(sessao: Session, pagamento_id: str | None, de: tuple[str, ...], para: str, devolver: bool) -> None:
    """Reembolso ou contestação: muda a situação do pedido pago e tira o mascotinho da coleção (ou, na contestação ganha,
    devolve). A troca de situação é atômica: dois avisos iguais não tiram dois mascotes."""
    if not pagamento_id:
        return
    pedido = sessao.scalar(select(Pedido).where(Pedido.stripe_pagamento == pagamento_id))
    if pedido is None:
        return
    if not sessao.execute(update(Pedido).where(Pedido.id == pedido.id, Pedido.status.in_(de)).values(status=para)).rowcount:
        return
    if pedido.usuario_id is not None:
        if devolver:
            _entregar(sessao, pedido, datetime.now(timezone.utc))
        elif pedido.item == "divulgacao":
            servico_divulgacao.encerrar(sessao, pedido)
        elif pedido.item == "lapis":
            servico_loja.tirar_lapis(sessao, pedido.usuario_id)
        else:
            servico_loja.tirar_mascote(sessao, pedido.usuario_id, pedido.linha, pedido.coluna)
    sessao.commit()


def tratar_aviso(sessao: Session, evento: dict) -> None:
    tipo = evento.get("type")
    if tipo not in EVENTOS:
        return
    obj = evento.get("data", {}).get("object", {})
    if tipo == "charge.refunded":   # só o reembolso do valor todo tira o mascotinho (o parcial é um acerto de valor)
        if obj.get("refunded") or obj.get("amount_refunded", 0) >= obj.get("amount", 1):
            _trocar(sessao, obj.get("payment_intent"), ("pago", "contestado"), "reembolsado", devolver=False)
        return
    if tipo == "charge.dispute.created":
        _trocar(sessao, obj.get("payment_intent"), ("pago",), "contestado", devolver=False)
        return
    if tipo == "charge.dispute.closed":
        if obj.get("status") == "won":
            _trocar(sessao, obj.get("payment_intent"), ("contestado",), "pago", devolver=True)
        return
    if tipo == "checkout.session.async_payment_failed":
        sessao.execute(update(Pedido).where(Pedido.stripe_sessao == obj.get("id"), Pedido.status == "aberto").values(status="falhou"))
        sessao.commit()
        return
    confirmar(sessao, obj)
