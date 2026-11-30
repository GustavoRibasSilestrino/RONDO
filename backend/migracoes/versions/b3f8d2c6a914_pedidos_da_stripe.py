"""pedidos: as compras de mascotinho pagas pela Stripe (desde 2026-11-30; modelos/pedido.py, servicos/pagamento.py)

Tabela nova, com o RLS ligado e sem acesso para os papéis públicos do Supabase (anon e authenticated), como as outras.

Revision ID: b3f8d2c6a914
Revises: e1c7a4f9b352
Create Date: 2026-11-30 16:00:00

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op


# revision identifiers, used by Alembic.
revision: str = 'b3f8d2c6a914'
down_revision: Union[str, Sequence[str], None] = 'e1c7a4f9b352'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

_FECHAR = """
DO $$
BEGIN
  ALTER TABLE public.pedidos ENABLE ROW LEVEL SECURITY;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON public.pedidos FROM anon';
    EXECUTE 'REVOKE ALL ON SEQUENCE public.pedidos_id_seq FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON public.pedidos FROM authenticated';
    EXECUTE 'REVOKE ALL ON SEQUENCE public.pedidos_id_seq FROM authenticated';
  END IF;
END $$;
"""


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        'pedidos',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('usuario_id', sa.Integer(), nullable=True),
        sa.Column('email', sa.String(length=254), nullable=False),
        sa.Column('linha', sa.Integer(), nullable=False),
        sa.Column('coluna', sa.Integer(), nullable=False),
        sa.Column('valor', sa.Integer(), nullable=False),
        sa.Column('status', sa.String(length=12), server_default='aberto', nullable=False),
        sa.Column('stripe_sessao', sa.String(length=255), nullable=True),
        sa.Column('teste', sa.Boolean(), server_default=sa.text('false'), nullable=False),
        sa.Column('criado_em', sa.DateTime(timezone=True), nullable=False),
        sa.Column('pago_em', sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(['usuario_id'], ['usuarios.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('stripe_sessao'),
    )
    op.create_index(op.f('ix_pedidos_usuario_id'), 'pedidos', ['usuario_id'], unique=False)
    op.create_index(op.f('ix_pedidos_criado_em'), 'pedidos', ['criado_em'], unique=False)
    if op.get_bind().dialect.name == "postgresql":
        op.execute(_FECHAR)


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index(op.f('ix_pedidos_criado_em'), table_name='pedidos')
    op.drop_index(op.f('ix_pedidos_usuario_id'), table_name='pedidos')
    op.drop_table('pedidos')
