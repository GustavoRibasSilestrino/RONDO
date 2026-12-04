"""foto de capa de clube e de desafio

Desde 2026-12-04 (pedido do dono): quem cria um clube ou um desafio pode pôr uma foto de capa, além da cor. A coluna guarda o
endereço público da imagem no Storage (a pasta de quem criou, como a foto e a capa do perfil). Nula = só a cor, como antes.

Revision ID: b7d4e1f9a362
Revises: e5c9a3b7d126
Create Date: 2026-12-04 17:30:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op


# revision identifiers, used by Alembic.
revision: str = 'b7d4e1f9a362'
down_revision: Union[str, Sequence[str], None] = 'e5c9a3b7d126'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('clubes', sa.Column('foto', sa.String(length=300), nullable=True))
    op.add_column('desafios', sa.Column('foto', sa.String(length=300), nullable=True))


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column('desafios', 'foto')
    op.drop_column('clubes', 'foto')
