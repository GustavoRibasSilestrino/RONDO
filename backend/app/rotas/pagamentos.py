"""O aviso de pagamento da Stripe (webhook), desde 2026-11-30: a Stripe chama POST /pagamentos/stripe quando um pagamento
do Checkout termina (pago, Pix caído, falhou ou venceu). O servidor confere a assinatura (STRIPE_WEBHOOK_SECRET) e entrega o
mascotinho (servicos/pagamento.py). No painel da Stripe: Desenvolvedores › Webhooks › endereço
https://rondo-api-mt29.onrender.com/pagamentos/stripe, com os eventos checkout.session.completed,
checkout.session.async_payment_succeeded, checkout.session.async_payment_failed, checkout.session.expired, charge.refunded,
charge.dispute.created e charge.dispute.closed (os três últimos tiram ou devolvem o mascotinho no reembolso e na contestação)."""
import logging

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session

from app.banco import obter_sessao
from app.servicos import pagamento

router = APIRouter(prefix="/pagamentos", tags=["pagamentos"])
log = logging.getLogger("rondo.pagamento")


@router.post("/stripe")
async def aviso_da_stripe(request: Request, sessao: Session = Depends(obter_sessao)):
    corpo = await request.body()
    try:
        evento = pagamento.ler_aviso(corpo, request.headers.get("stripe-signature", ""))
    except pagamento.AssinaturaInvalida as e:
        log.warning("Aviso da Stripe recusado: %s", e)
        raise HTTPException(400, "Assinatura inválida.")
    pagamento.tratar_aviso(sessao, evento)
    return {"recebido": True}
