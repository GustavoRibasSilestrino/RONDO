"""Regras e montagem de respostas da parte social (visibilidade, contagens, notificações)."""
from datetime import date, datetime, timedelta, timezone

from fastapi import HTTPException
from sqlalchemy import and_, false, func, or_, select, union
from sqlalchemy.orm import Session

from app.esquemas_social import ClubeOut, ClubeResumo, PessoaOut, PostOut
from app.modelos import Bloqueio, Clube, Denuncia, Comentario, Curtida, Membro, Notificacao, PontosSemana, Post, Seguidor, Usuario
from app.servicos import divulgacao as servico_divulgacao

LIMITE_PADRAO = 20
LIMITE_MAX = 50


def ms(d: datetime) -> int:
    if d.tzinfo is None:
        d = d.replace(tzinfo=timezone.utc)
    return int(d.timestamp() * 1000)


def limite_valido(n: int) -> int:
    return max(1, min(n, LIMITE_MAX))


def bloqueados(uid: int):
    """Os ids de quem a pessoa bloqueou e de quem a bloqueou (o bloqueio esconde nos dois sentidos), como subconsulta."""
    return union(
        select(Bloqueio.bloqueado_id).where(Bloqueio.quem_id == uid),
        select(Bloqueio.quem_id).where(Bloqueio.bloqueado_id == uid),
    )


def denunciados(uid: int, tipo: str):
    """Os ids do que a pessoa denunciou e ainda existe (some só para ela), como subconsulta. O que a moderação já tirou do ar
    não entra: o conteúdo não existe mais, e um id reaproveitado não pode sumir por engano."""
    return select(Denuncia.alvo_id).where(Denuncia.denunciante_id == uid, Denuncia.tipo == tipo, Denuncia.situacao != "removido")


def ha_bloqueio(sessao: Session, a: int, b: int) -> bool:
    return bool(sessao.get(Bloqueio, (a, b)) or sessao.get(Bloqueio, (b, a)))


def condicao_post_visivel(uid: int):
    """Post do feed geral, de clube público ou de clube em que a pessoa está, de quem não tem bloqueio com ela.
    Clube privado nunca vaza."""
    return and_(
        or_(
            Post.clube_id.is_(None),
            Post.clube_id.in_(select(Clube.id).where(Clube.privado == false())),
            Post.clube_id.in_(select(Membro.clube_id).where(Membro.usuario_id == uid)),
        ),
        Post.autor_id.not_in(bloqueados(uid)),
        Post.id.not_in(denunciados(uid, "post")),
    )


def clube_visivel(sessao: Session, uid: int, clube_id: int) -> Clube:
    """O clube, se a pessoa pode vê-lo; senão 404 (não revela que existe)."""
    c = sessao.get(Clube, clube_id)
    if not c or (c.privado and not sessao.get(Membro, (c.id, uid))):
        raise HTTPException(404, "Clube não encontrado.")
    return c


def post_visivel(sessao: Session, uid: int, post_id: int) -> Post:
    p = sessao.scalar(select(Post).where(Post.id == post_id, condicao_post_visivel(uid)))
    if not p:
        raise HTTPException(404, "Publicação não encontrada.")
    return p


def pessoas_out(sessao: Session, uid: int, ids: set[int]) -> dict[int, PessoaOut]:
    if not ids:
        return {}
    usuarios = sessao.scalars(select(Usuario).where(Usuario.id.in_(ids))).all()
    sigo = set(sessao.scalars(select(Seguidor.seguido_id).where(Seguidor.seguidor_id == uid, Seguidor.seguido_id.in_(ids))))
    return {
        u.id: PessoaOut(id=u.id, nome=u.nome, arroba=u.arroba, selo=u.selo, verificado=u.tem_selo, seguindo=u.id in sigo, voce=u.id == uid, foto=u.foto, mascote=u.mascote, mascote_nome=u.mascote_nome)
        for u in usuarios
    }


def montar_posts(sessao: Session, uid: int, posts: list[Post]) -> list[PostOut]:
    if not posts:
        return []
    ids = [p.id for p in posts]
    cheers = dict(sessao.execute(select(Curtida.post_id, func.count()).where(Curtida.post_id.in_(ids)).group_by(Curtida.post_id)).all())
    coments = dict(sessao.execute(select(Comentario.post_id, func.count()).where(Comentario.post_id.in_(ids)).group_by(Comentario.post_id)).all())
    curtidos = set(sessao.scalars(select(Curtida.post_id).where(Curtida.usuario_id == uid, Curtida.post_id.in_(ids))))
    pessoas = pessoas_out(sessao, uid, {p.autor_id for p in posts})
    clube_ids = {p.clube_id for p in posts if p.clube_id}
    clubes = {c.id: c for c in sessao.scalars(select(Clube).where(Clube.id.in_(clube_ids)))} if clube_ids else {}
    ate = servico_divulgacao.ate_quando(sessao, [p.id for p in posts if p.autor_id == uid])
    return [
        PostOut(
            id=p.id, autor=pessoas[p.autor_id], texto=p.texto, destaque=p.destaque, midia=p.midia, treino=p.treino,
            clube=ClubeResumo(id=p.clube_id, nome=clubes[p.clube_id].nome) if p.clube_id else None,
            quando=ms(p.criado_em), cheers=cheers.get(p.id, 0), comentarios=coments.get(p.id, 0),
            curtiu=p.id in curtidos, meu=p.autor_id == uid, divulgado_ate=ms(ate[p.id]) if p.id in ate else None,
        )
        for p in posts
    ]


def pagina_de_posts(sessao: Session, uid: int, consulta, antes: int | None, limite: int):
    """Mais novos primeiro; `antes` é o id do último post já recebido. Pede um a mais para saber se há próxima página."""
    limite = limite_valido(limite)
    if antes:
        consulta = consulta.where(Post.id < antes)
    linhas = sessao.scalars(consulta.order_by(Post.id.desc()).limit(limite + 1)).all()
    proximo = linhas[limite - 1].id if len(linhas) > limite else None
    return montar_posts(sessao, uid, list(linhas[:limite])), proximo


def clubes_out(sessao: Session, uid: int, clubes: list[Clube]) -> list[ClubeOut]:
    if not clubes:
        return []
    ids = [c.id for c in clubes]
    membros = dict(sessao.execute(select(Membro.clube_id, func.count()).where(Membro.clube_id.in_(ids)).group_by(Membro.clube_id)).all())
    meus = set(sessao.scalars(select(Membro.clube_id).where(Membro.usuario_id == uid, Membro.clube_id.in_(ids))))
    return [
        ClubeOut(
            id=c.id, nome=c.nome, descricao=c.descricao, categoria=c.categoria, privado=c.privado, cor=c.cor, meta=c.meta, foto=c.foto,
            membros=membros.get(c.id, 0), meu=c.id in meus, proprio=c.dono_id == uid, codigo=c.codigo if c.dono_id == uid else None,
        )
        for c in clubes
    ]


def notificar(sessao: Session, destino_id: int, ator: Usuario, tipo: str, post_id: int | None = None, treino: dict | None = None) -> None:
    if destino_id == ator.id or ha_bloqueio(sessao, destino_id, ator.id):
        return
    sessao.add(Notificacao(usuario_id=destino_id, ator_id=ator.id, tipo=tipo, post_id=post_id, treino=treino))


BRASILIA = timezone(timedelta(hours=-3))   # o Brasil não tem mais horário de verão
PONTOS_POR_DIA = 65   # treino 30, refeições 20, check-in 10 e água 5 (app/src/lib/calc.ts, pontosSemana)


def segunda_feira() -> date:
    """O primeiro dia da semana do ranking."""
    dia = datetime.now(BRASILIA).date()
    return dia - timedelta(days=dia.weekday())


def guardar_pontos(sessao: Session, uid: int, pontos: int | None) -> None:
    """Os pontos da semana que o app somou; None tira a pessoa do ranking. Nunca passa do que dá para somar até hoje."""
    linha = sessao.get(PontosSemana, uid)
    if pontos is None:
        if linha:
            sessao.delete(linha)
        return
    semana = segunda_feira()
    teto = PONTOS_POR_DIA * (datetime.now(BRASILIA).date().weekday() + 1)
    if not linha:
        linha = PontosSemana(usuario_id=uid)
        sessao.add(linha)
    linha.semana, linha.pontos = semana, min(pontos, teto)


TEXTOS = {
    "cheers": "{nome} curtiu a sua publicação.",
    "comentario": "{nome} comentou na sua publicação.",
    "seguidor": "{nome} começou a seguir você.",
    "treino": "{nome} concluiu um treino e mandou para você.",
    # trocas de mascotes repetidos, feitas na aba Coleção do app (rotas/loja.py)
    "troca": "{nome} propôs uma troca de mascotes. Veja em Perfil, Coleção, Trocas.",
    "troca_ok": "{nome} aceitou a sua troca de mascotes.",
}
