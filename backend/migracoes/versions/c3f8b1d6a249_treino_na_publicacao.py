"""o treino compartilhado (no perfil ou com outra pessoa) e o ranking da semana

Desde 2026-12-26 (pedidos do dono):
- posts.treino: o treino concluído que a pessoa publicou (nome e minutos). Nula = publicação sem treino, como antes;
- notificacoes.treino: o treino concluído que alguém mandou para a pessoa;
- pontos_semana: os pontos de constância da semana de cada pessoa, para o ranking entre quem se segue.

Revision ID: c3f8b1d6a249
Revises: b7d4e1f9a362
Create Date: 2026-12-26 04:30:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op


# revision identifiers, used by Alembic.
revision: str = 'c3f8b1d6a249'
down_revision: Union[str, Sequence[str], None] = 'b7d4e1f9a362'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('posts', sa.Column('treino', sa.JSON(), nullable=True))
    op.add_column('notificacoes', sa.Column('treino', sa.JSON(), nullable=True))
    op.create_table(
        'pontos_semana',
        sa.Column('usuario_id', sa.Integer(), sa.ForeignKey('usuarios.id', ondelete='CASCADE'), primary_key=True),
        sa.Column('semana', sa.Date(), nullable=False),
        sa.Column('pontos', sa.Integer(), nullable=False),
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_table('pontos_semana')
    op.drop_column('notificacoes', 'treino')
    op.drop_column('posts', 'treino')
