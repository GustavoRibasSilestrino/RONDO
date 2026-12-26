from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer
from sqlalchemy.orm import Mapped, mapped_column

from app.banco import Base


class Divulgacao(Base):
    """Uma publicação que a pessoa pagou para mostrar a mais gente (desde 2026-12-26, pedido do dono; servicos/divulgacao.py).

    Nasce junto com o Pedido, sem `inicio` nem `fim`. Quando a Stripe confirma o pagamento, ganha os dois e a publicação passa a
    aparecer no Explorar, marcada como "Patrocinado", até o `fim`. Reembolso ou contestação encerram na hora."""

    __tablename__ = "divulgacoes"

    id: Mapped[int] = mapped_column(primary_key=True)
    # o pedido pode sair do banco depois de 5 anos (retenção); a divulgação já terminou há muito
    pedido_id: Mapped[int | None] = mapped_column(ForeignKey("pedidos.id", ondelete="SET NULL"), nullable=True, unique=True)
    usuario_id: Mapped[int] = mapped_column(ForeignKey("usuarios.id", ondelete="CASCADE"), index=True)
    post_id: Mapped[int] = mapped_column(ForeignKey("posts.id", ondelete="CASCADE"), index=True)
    dias: Mapped[int] = mapped_column(Integer)
    inicio: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    fim: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True, index=True)
    # quantas vezes apareceu no Explorar de alguém. Só o número: não fica guardado quem viu
    vistas: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
