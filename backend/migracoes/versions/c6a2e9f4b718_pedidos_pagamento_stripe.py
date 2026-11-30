"""pedidos.stripe_pagamento: o pagamento da Stripe (PaymentIntent) de cada pedido pago, para achar o pedido nos avisos de
reembolso e de contestação (servicos/pagamento.py, desde 2026-11-30)

Revision ID: c6a2e9f4b718
Revises: b3f8d2c6a914
Create Date: 2026-11-30 18:00:00

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op


# revision identifiers, used by Alembic.
revision: str = 'c6a2e9f4b718'
down_revision: Union[str, Sequence[str], None] = 'b3f8d2c6a914'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('pedidos', sa.Column('stripe_pagamento', sa.String(length=255), nullable=True))
    op.create_index(op.f('ix_pedidos_stripe_pagamento'), 'pedidos', ['stripe_pagamento'], unique=False)


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index(op.f('ix_pedidos_stripe_pagamento'), table_name='pedidos')
    op.drop_column('pedidos', 'stripe_pagamento')
