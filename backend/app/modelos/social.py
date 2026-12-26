"""A parte social: clubes, publicações, curtidas, comentários, seguidores e notificações."""
from datetime import date, datetime, timezone

from sqlalchemy import JSON, Boolean, CheckConstraint, Date, DateTime, ForeignKey, Index, Integer, String, false
from sqlalchemy.orm import Mapped, mapped_column

from app.banco import Base


def _agora() -> datetime:
    return datetime.now(timezone.utc)


class Clube(Base):
    __tablename__ = "clubes"

    id: Mapped[int] = mapped_column(primary_key=True)
    nome: Mapped[str] = mapped_column(String(40))
    descricao: Mapped[str] = mapped_column(String(160), default="", server_default="")
    categoria: Mapped[str] = mapped_column(String(12), default="outro", server_default="outro")
    privado: Mapped[bool] = mapped_column(Boolean, default=False, server_default=false())
    cor: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    meta: Mapped[str | None] = mapped_column(String(120), nullable=True)
    # a foto de capa do clube (desde 2026-12-04): o endereço público no Storage, na pasta de quem criou; nulo = só a cor
    foto: Mapped[str | None] = mapped_column(String(300), nullable=True)
    codigo: Mapped[str] = mapped_column(String(6), unique=True, index=True)   # convite
    dono_id: Mapped[int] = mapped_column(ForeignKey("usuarios.id", ondelete="CASCADE"), index=True)
    criado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_agora)


class Membro(Base):
    __tablename__ = "clube_membros"

    clube_id: Mapped[int] = mapped_column(ForeignKey("clubes.id", ondelete="CASCADE"), primary_key=True)
    usuario_id: Mapped[int] = mapped_column(ForeignKey("usuarios.id", ondelete="CASCADE"), primary_key=True, index=True)
    entrou_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_agora)


class Post(Base):
    __tablename__ = "posts"
    __table_args__ = (Index("ix_posts_clube_id_id", "clube_id", "id"), Index("ix_posts_autor_id_id", "autor_id", "id"))

    id: Mapped[int] = mapped_column(primary_key=True)
    autor_id: Mapped[int] = mapped_column(ForeignKey("usuarios.id", ondelete="CASCADE"), index=True)
    clube_id: Mapped[int | None] = mapped_column(ForeignKey("clubes.id", ondelete="CASCADE"), nullable=True)
    texto: Mapped[str] = mapped_column(String(600), default="")
    destaque: Mapped[str | None] = mapped_column(String(120), nullable=True)
    # só as referências (ids e medidas): os arquivos de foto e vídeo ainda ficam no aparelho de quem publicou
    midia: Mapped[object | None] = mapped_column(JSON, nullable=True)
    treino: Mapped[object | None] = mapped_column(JSON(none_as_null=True), nullable=True)   # o treino concluído compartilhado: nome e minutos (TreinoPost)
    criado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_agora)


class Curtida(Base):
    __tablename__ = "curtidas"

    post_id: Mapped[int] = mapped_column(ForeignKey("posts.id", ondelete="CASCADE"), primary_key=True)
    usuario_id: Mapped[int] = mapped_column(ForeignKey("usuarios.id", ondelete="CASCADE"), primary_key=True, index=True)
    criado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_agora)


class Comentario(Base):
    __tablename__ = "comentarios"
    __table_args__ = (Index("ix_comentarios_post_id_id", "post_id", "id"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    post_id: Mapped[int] = mapped_column(ForeignKey("posts.id", ondelete="CASCADE"), index=True)
    autor_id: Mapped[int] = mapped_column(ForeignKey("usuarios.id", ondelete="CASCADE"), index=True)
    texto: Mapped[str] = mapped_column(String(280))
    criado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_agora)


class Seguidor(Base):
    __tablename__ = "seguidores"
    __table_args__ = (CheckConstraint("seguidor_id <> seguido_id", name="ck_nao_seguir_a_si"),)

    seguidor_id: Mapped[int] = mapped_column(ForeignKey("usuarios.id", ondelete="CASCADE"), primary_key=True)
    seguido_id: Mapped[int] = mapped_column(ForeignKey("usuarios.id", ondelete="CASCADE"), primary_key=True, index=True)
    criado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_agora)


class Notificacao(Base):
    __tablename__ = "notificacoes"
    __table_args__ = (Index("ix_notificacoes_usuario_id_id", "usuario_id", "id"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    usuario_id: Mapped[int] = mapped_column(ForeignKey("usuarios.id", ondelete="CASCADE"), index=True)   # quem recebe
    ator_id: Mapped[int] = mapped_column(ForeignKey("usuarios.id", ondelete="CASCADE"))
    tipo: Mapped[str] = mapped_column(String(12))   # cheers | comentario | seguidor | treino | troca | troca_ok
    post_id: Mapped[int | None] = mapped_column(ForeignKey("posts.id", ondelete="CASCADE"), nullable=True)
    treino: Mapped[object | None] = mapped_column(JSON(none_as_null=True), nullable=True)   # tipo "treino": o treino concluído que a pessoa mandou
    lida: Mapped[bool] = mapped_column(Boolean, default=False, server_default=false())
    criado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_agora)


class PontosSemana(Base):
    """Os pontos de constância da semana, para o ranking entre quem se segue. Uma linha por pessoa: a semana nova escreve por cima.
    Quem desliga "Aparecer no ranking" não tem linha."""

    __tablename__ = "pontos_semana"

    usuario_id: Mapped[int] = mapped_column(ForeignKey("usuarios.id", ondelete="CASCADE"), primary_key=True)
    semana: Mapped[date] = mapped_column(Date)   # a segunda-feira
    pontos: Mapped[int] = mapped_column(Integer)


class Bloqueio(Base):
    """Quem bloqueou quem. O bloqueio vale nos dois sentidos: nenhum dos dois vê o outro (publicações, comentários,
    perfil, busca) nem recebe aviso dele, e quem se seguia deixa de se seguir."""

    __tablename__ = "bloqueios"
    __table_args__ = (CheckConstraint("quem_id <> bloqueado_id", name="ck_nao_bloquear_a_si"),)

    quem_id: Mapped[int] = mapped_column(ForeignKey("usuarios.id", ondelete="CASCADE"), primary_key=True)
    bloqueado_id: Mapped[int] = mapped_column(ForeignKey("usuarios.id", ondelete="CASCADE"), primary_key=True, index=True)
    em: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_agora)


class Denuncia(Base):
    """Uma denúncia de publicação, comentário ou pessoa. Fica `pendente` até o dono do RONDO decidir: `removido`
    (o conteúdo sai do ar) ou `mantido`. O texto denunciado é copiado para a análise não depender de o conteúdo ainda existir.
    Denúncias antigas podem ter o tipo `story` (os stories saíram do RONDO em 2026-11-26): continuam na fila e no histórico da moderação."""

    __tablename__ = "denuncias"
    __table_args__ = (
        Index("ix_denuncias_situacao_id", "situacao", "id"),
        Index("ux_denuncia_unica", "denunciante_id", "tipo", "alvo_id", unique=True),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    denunciante_id: Mapped[int] = mapped_column(ForeignKey("usuarios.id", ondelete="CASCADE"), index=True)
    tipo: Mapped[str] = mapped_column(String(12))            # post | comentario | pessoa (story: só nas antigas)
    alvo_id: Mapped[int] = mapped_column(Integer)
    autor_id: Mapped[int | None] = mapped_column(ForeignKey("usuarios.id", ondelete="SET NULL"), nullable=True, index=True)
    motivo: Mapped[str] = mapped_column(String(16))          # spam | ofensa | odio | nudez | violencia | golpe | outro
    detalhe: Mapped[str | None] = mapped_column(String(300), nullable=True)
    trecho: Mapped[str | None] = mapped_column(String(600), nullable=True)
    situacao: Mapped[str] = mapped_column(String(10), default="pendente", server_default="pendente")
    criado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_agora)
    resolvido_em: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
