"""a divulgação paga de uma publicação

Desde 2026-12-26 (pedido do dono): a pessoa paga para uma publicação dela aparecer no Explorar por alguns dias, marcada como
"Patrocinado" (servicos/divulgacao.py). O pagamento é um Pedido comum (item "divulgacao").

Revision ID: d5a2e7c4b918
Revises: c3f8b1d6a249
Create Date: 2026-12-26 09:00:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op


# revision identifiers, used by Alembic.
revision: str = 'd5a2e7c4b918'
down_revision: Union[str, Sequence[str], None] = 'c3f8b1d6a249'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        'divulgacoes',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('pedido_id', sa.Integer(), sa.ForeignKey('pedidos.id', ondelete='SET NULL'), nullable=True, unique=True),
        sa.Column('usuario_id', sa.Integer(), sa.ForeignKey('usuarios.id', ondelete='CASCADE'), nullable=False),
        sa.Column('post_id', sa.Integer(), sa.ForeignKey('posts.id', ondelete='CASCADE'), nullable=False),
        sa.Column('dias', sa.Integer(), nullable=False),
        sa.Column('inicio', sa.DateTime(timezone=True), nullable=True),
        sa.Column('fim', sa.DateTime(timezone=True), nullable=True),
        sa.Column('vistas', sa.Integer(), nullable=False, server_default='0'),
    )
    op.create_index('ix_divulgacoes_usuario_id', 'divulgacoes', ['usuario_id'])
    op.create_index('ix_divulgacoes_post_id', 'divulgacoes', ['post_id'])
    op.create_index('ix_divulgacoes_fim', 'divulgacoes', ['fim'])


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_table('divulgacoes')
