"""troca do e-mail da conta (desde 2026-12-01): tabela trocas_email (o código mandado ao e-mail novo) e, em usuarios, o
e-mail anterior e quando mudou (para o "Proteger minha conta" desfazer). RLS ligado na tabela nova, como nas outras.

Revision ID: e5c9a3b7d126
Revises: d8b4f1a7c205
Create Date: 2026-12-01 15:00:00

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op


# revision identifiers, used by Alembic.
revision: str = 'e5c9a3b7d126'
down_revision: Union[str, Sequence[str], None] = 'd8b4f1a7c205'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

_FECHAR = """
DO $$
BEGIN
  ALTER TABLE public.trocas_email ENABLE ROW LEVEL SECURITY;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON public.trocas_email FROM anon';
    EXECUTE 'REVOKE ALL ON SEQUENCE public.trocas_email_id_seq FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON public.trocas_email FROM authenticated';
    EXECUTE 'REVOKE ALL ON SEQUENCE public.trocas_email_id_seq FROM authenticated';
  END IF;
END $$;
"""


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        'trocas_email',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('usuario_id', sa.Integer(), nullable=False),
        sa.Column('email_novo', sa.String(length=254), nullable=False),
        sa.Column('codigo_hash', sa.String(length=64), nullable=False),
        sa.Column('expira_em', sa.DateTime(timezone=True), nullable=False),
        sa.Column('tentativas', sa.Integer(), server_default='0', nullable=False),
        sa.Column('usado', sa.Boolean(), server_default=sa.text('false'), nullable=False),
        sa.Column('criado_em', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['usuario_id'], ['usuarios.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_trocas_email_usuario_id'), 'trocas_email', ['usuario_id'], unique=False)
    with op.batch_alter_table('usuarios') as t:
        t.add_column(sa.Column('email_anterior', sa.String(length=254), nullable=True))
        t.add_column(sa.Column('email_trocado_em', sa.DateTime(timezone=True), nullable=True))
    if op.get_bind().dialect.name == "postgresql":
        op.execute(_FECHAR)


def downgrade() -> None:
    """Downgrade schema."""
    with op.batch_alter_table('usuarios') as t:
        t.drop_column('email_trocado_em')
        t.drop_column('email_anterior')
    op.drop_index(op.f('ix_trocas_email_usuario_id'), table_name='trocas_email')
    op.drop_table('trocas_email')
