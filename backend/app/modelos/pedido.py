from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.banco import Base


class Pedido(Base):
    """Uma compra na loja paga pela Stripe (desde 2026-11-30): um mascotinho ou, desde 2026-12-01, um lápis; o valor e o
    estado do pagamento.

    O pedido nasce "aberto" quando a pessoa toca em Comprar e vai para a página de pagamento da Stripe (Checkout). Vira "pago"
    quando a Stripe confirma (pelo aviso dela, o webhook, ou pela conferência quando a pessoa volta ao site), e só então o
    mascotinho entra na coleção, uma vez só (servicos/pagamento.py). Pix pode demorar: fica "aberto" até cair ou vencer.

    Os pedidos são o registro das vendas e ficam guardados mesmo se a conta for apagada (a lei pede guardar os registros de
    venda): aí o vínculo com a conta some (usuario_id vazio) e fica só o e-mail usado na compra."""

    __tablename__ = "pedidos"

    id: Mapped[int] = mapped_column(primary_key=True)
    usuario_id: Mapped[int | None] = mapped_column(ForeignKey("usuarios.id", ondelete="SET NULL"), nullable=True, index=True)
    email: Mapped[str] = mapped_column(String(254))
    item: Mapped[str] = mapped_column(String(10), default="mascote", server_default="mascote")   # mascote, lapis ou divulgacao
    linha: Mapped[int | None] = mapped_column(Integer, nullable=True)    # o mascotinho comprado (vazio no lápis)
    coluna: Mapped[int | None] = mapped_column(Integer, nullable=True)
    valor: Mapped[int] = mapped_column(Integer)                  # em centavos de real
    # aberto, pago, falhou, vencido; depois de pago, reembolsado ou contestado (o mascotinho sai da coleção)
    status: Mapped[str] = mapped_column(String(12), default="aberto", server_default="aberto")
    stripe_sessao: Mapped[str | None] = mapped_column(String(255), unique=True, nullable=True)
    # o pagamento na Stripe (PaymentIntent, "pi_..."), guardado quando o pedido é pago: os avisos de reembolso e de
    # contestação chegam com ele
    stripe_pagamento: Mapped[str | None] = mapped_column(String(255), nullable=True, index=True)
    teste: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")   # feito com a chave de teste da Stripe
    criado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), index=True)
    pago_em: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
