from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, false
from sqlalchemy.orm import Mapped, mapped_column

from app.banco import Base


class TrocaEmail(Base):
    """Um pedido de troca do e-mail da conta (desde 2026-12-01): o e-mail novo e o hash do código de 6 dígitos mandado para
    ele (nunca o código). Vale 15 minutos, aceita poucas tentativas e só se usa uma vez. Some junto com a conta."""

    __tablename__ = "trocas_email"

    id: Mapped[int] = mapped_column(primary_key=True)
    usuario_id: Mapped[int] = mapped_column(ForeignKey("usuarios.id", ondelete="CASCADE"), index=True)
    email_novo: Mapped[str] = mapped_column(String(254))
    codigo_hash: Mapped[str] = mapped_column(String(64))
    expira_em: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    tentativas: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    usado: Mapped[bool] = mapped_column(Boolean, default=False, server_default=false())
    criado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
