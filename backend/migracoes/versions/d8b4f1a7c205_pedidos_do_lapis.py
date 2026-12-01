"""pedidos: o lápis de nome também é pago pela Stripe (desde 2026-12-01). Coluna nova `item` (mascote ou lapis) e linha e
coluna passam a aceitar vazio (o pedido do lápis não tem mascotinho).

Revision ID: d8b4f1a7c205
Revises: c6a2e9f4b718
Create Date: 2026-12-01 12:00:00

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op


# revision identifiers, used by Alembic.
revision: str = 'd8b4f1a7c205'
down_revision: Union[str, Sequence[str], None] = 'c6a2e9f4b718'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    with op.batch_alter_table('pedidos') as t:
        t.add_column(sa.Column('item', sa.String(length=10), server_default='mascote', nullable=False))
        t.alter_column('linha', existing_type=sa.Integer(), nullable=True)
        t.alter_column('coluna', existing_type=sa.Integer(), nullable=True)


def downgrade() -> None:
    """Downgrade schema."""
    op.execute("DELETE FROM pedidos WHERE item = 'lapis'")
    with op.batch_alter_table('pedidos') as t:
        t.alter_column('coluna', existing_type=sa.Integer(), nullable=False)
        t.alter_column('linha', existing_type=sa.Integer(), nullable=False)
        t.drop_column('item')
