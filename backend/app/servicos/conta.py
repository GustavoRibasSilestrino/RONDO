"""Direitos do titular (LGPD, art. 18): ver uma cópia de tudo o que o servidor guarda da pessoa e apagar a conta.
E a retenção: o que o servidor apaga sozinho, nos prazos de app/legal.py."""
from datetime import datetime, timedelta, timezone

from sqlalchemy import delete, or_, select, update
from sqlalchemy.orm import Session

from app.legal import RETENCAO_NOTIFICACOES, RETENCAO_PEDIDOS, RETENCAO_RESGATES, RETENCAO_SUPORTE
from app.modelos import (
    AparelhoConhecido, Assinatura, CodigoReserva, Bloqueio, Clube, Comentario, Consentimento, Curtida, DadoUsuario, Denuncia, Desafio, Divulgacao, Mascote, Membro, MensagemSuporte, Notificacao, Participante, Pedido, Penalidade, PontosSemana, Post, Recompensa, RedefinicaoSenha, Resgate, Seguidor, Troca, TrocaEmail, Usuario,
)
from app.servicos.loja import RARIDADES
from app.servicos import midia as servico_midia
from app.servicos.busca import normalizar


def _data(x) -> str | None:
    return x.isoformat() if x else None


def exportar(sessao: Session, u: Usuario) -> dict:
    """Tudo o que está no servidor e é da pessoa, num JSON só. Os recados de voz não entram: ficam só no aparelho."""
    uid = u.id
    todos = lambda modelo, *cond: list(sessao.scalars(select(modelo).where(*cond)))
    return {
        "gerado_em": datetime.now(timezone.utc).isoformat(),
        "conta": {
            "email": u.email, "nome": u.nome, "arroba": u.arroba, "bio": u.bio, "foto": u.foto, "capa": u.capa, "nascimento": _data(u.nascimento),
            "papel": u.papel, "pro": u.pro, "selo": u.selo, "mascote": u.mascote, "marketing": u.marketing, "criado_em": _data(u.criado_em),
        },
        "dados_do_app": {d.chave: d.valor for d in todos(DadoUsuario, DadoUsuario.usuario_id == uid)},
        "politica_de_conteudo": {
            "avisos": u.avisos, "suspensoes": u.suspensoes, "suspenso_ate": _data(u.suspenso_ate), "banido": u.banido,
            "historico": [{"tipo": x.tipo, "motivo": x.motivo, "trecho": x.trecho, "em": _data(x.em)} for x in todos(Penalidade, Penalidade.usuario_id == uid)],
        },
        "publicacoes": [
            {"id": p.id, "texto": p.texto, "destaque": p.destaque, "midia": p.midia, "treino": p.treino, "clube_id": p.clube_id, "criado_em": _data(p.criado_em)}
            for p in todos(Post, Post.autor_id == uid)
        ],
        "comentarios": [
            {"id": c.id, "post_id": c.post_id, "texto": c.texto, "criado_em": _data(c.criado_em)}
            for c in todos(Comentario, Comentario.autor_id == uid)
        ],
        "cheers_dados": [c.post_id for c in todos(Curtida, Curtida.usuario_id == uid)],
        "seguindo": [s.seguido_id for s in todos(Seguidor, Seguidor.seguidor_id == uid)],
        "seguidores": [s.seguidor_id for s in todos(Seguidor, Seguidor.seguido_id == uid)],
        "clubes_criados": [{"id": c.id, "nome": c.nome, "descricao": c.descricao} for c in todos(Clube, Clube.dono_id == uid)],
        "clubes_em_que_participa": [m.clube_id for m in todos(Membro, Membro.usuario_id == uid)],
        "desafios_criados": [
            {"id": d.id, "titulo": d.titulo, "descricao": d.descricao, "meta": d.meta, "inicio": _data(d.inicio), "fim": _data(d.fim)}
            for d in todos(Desafio, Desafio.dono_id == uid)
        ],
        "desafios_em_que_participa": [p.desafio_id for p in todos(Participante, Participante.usuario_id == uid)],
        "notificacoes": [
            {"tipo": n.tipo, "de_usuario_id": n.ator_id, "post_id": n.post_id, "treino": n.treino, "lida": n.lida, "criado_em": _data(n.criado_em)}
            for n in todos(Notificacao, Notificacao.usuario_id == uid)
        ],
        "pontos_da_semana": [{"semana": _data(x.semana), "pontos": x.pontos} for x in todos(PontosSemana, PontosSemana.usuario_id == uid)],
        "assinaturas": [
            {"plano": a.plano_id, "status": a.status, "criado_em": _data(a.criado_em)} for a in todos(Assinatura, Assinatura.usuario_id == uid)
        ],
        "mascotes_da_loja": [
            {"linha": m.linha, "coluna": m.coluna, "raridade": RARIDADES[m.linha][0], "quantidade": m.quantidade, "nome": m.nome, "xp": m.xp,
             "primeiro_em": _data(m.primeiro_em), "ultimo_em": _data(m.ultimo_em)}
            for m in todos(Mascote, Mascote.usuario_id == uid)
        ],
        "lapis_da_loja": u.lapis,
        "trocas_de_mascotes": [
            {"sentido": "enviada" if t.de_id == uid else "recebida", "estado": t.estado,
             "oferecido": {"linha": t.of_linha, "coluna": t.of_coluna}, "pedido": {"linha": t.pede_linha, "coluna": t.pede_coluna},
             "criada_em": _data(t.criada_em), "respondida_em": _data(t.respondida_em)}
            for t in todos(Troca, or_(Troca.de_id == uid, Troca.para_id == uid))
        ],
        "brownies_de_recompensa": [
            {"chave": r.chave, "linha": r.linha, "coluna": r.coluna, "em": _data(r.em)} for r in todos(Recompensa, Recompensa.usuario_id == uid)
        ],
        "mensagens_de_suporte": [
            {"assunto": m.assunto, "mensagem": m.mensagem, "email": m.email, "enviada_em": _data(m.criado_em)}
            for m in todos(MensagemSuporte, MensagemSuporte.usuario_id == uid)
        ],
        "compras_na_loja": [
            {"pedido": p.id, "item": p.item, "linha": p.linha, "coluna": p.coluna, "valor_centavos": p.valor, "status": p.status,
             "email": p.email, "criado_em": _data(p.criado_em), "pago_em": _data(p.pago_em)}
            for p in todos(Pedido, Pedido.usuario_id == uid)
        ],
        "divulgacoes": [
            {"pedido": d.pedido_id, "post_id": d.post_id, "dias": d.dias, "inicio": _data(d.inicio), "fim": _data(d.fim), "vezes_que_apareceu": d.vistas}
            for d in todos(Divulgacao, Divulgacao.usuario_id == uid)
        ],
        "codigos_resgatados_na_loja": [
            {"codigo": r.codigo, "pacote": r.pacote, "linha": r.linha, "coluna": r.coluna, "aberto_em": _data(r.criado_em), "resgatado_em": _data(r.resgatado_em)}
            for r in todos(Resgate, Resgate.usuario_id == uid)
        ],
        "consentimentos": [
            {"tipo": c.tipo, "versao": c.versao, "aceito": c.aceito, "origem": c.origem, "detalhe": c.detalhe, "em": _data(c.em)}
            for c in todos(Consentimento, Consentimento.usuario_id == uid)
        ],
    }


def apagar_conta(sessao: Session, u: Usuario) -> None:
    """Apaga a conta e tudo o que pende dela, inclusive as fotos no Storage. Não dá para desfazer.
    Faz na mão o que o CASCADE do Postgres faria (o SQLite dos testes não aplica sozinho)."""
    from app.rotas.social import apagar_posts   # aqui dentro: evita import circular

    uid = u.id
    meus_clubes = list(sessao.scalars(select(Clube.id).where(Clube.dono_id == uid)))
    posts = set(sessao.scalars(select(Post.id).where(or_(Post.autor_id == uid, Post.clube_id.in_(meus_clubes)))))
    apagar_posts(sessao, list(posts))
    # as fotos de capa dos clubes e desafios que a pessoa criou (2026-12-04)
    fotos = list(sessao.scalars(select(Clube.foto).where(Clube.dono_id == uid, Clube.foto.is_not(None))))
    fotos += list(sessao.scalars(select(Desafio.foto).where(Desafio.dono_id == uid, Desafio.foto.is_not(None))))
    if fotos:
        servico_midia.apagar_arquivos(fotos)
    if u.capa:
        servico_midia.apagar_arquivos([u.capa])
    if u.foto:
        servico_midia.apagar_arquivos([u.foto])
    servico_midia.apagar_pasta(uid)   # as capas dos treinos e o que mais tiver ficado na pasta dela
    sessao.execute(delete(PontosSemana).where(PontosSemana.usuario_id == uid))
    sessao.execute(delete(Comentario).where(Comentario.autor_id == uid))
    sessao.execute(delete(Curtida).where(Curtida.usuario_id == uid))
    sessao.execute(delete(Seguidor).where(or_(Seguidor.seguidor_id == uid, Seguidor.seguido_id == uid)))
    sessao.execute(delete(Notificacao).where(or_(Notificacao.usuario_id == uid, Notificacao.ator_id == uid)))
    sessao.execute(delete(Membro).where(or_(Membro.usuario_id == uid, Membro.clube_id.in_(meus_clubes))))
    sessao.execute(delete(Clube).where(Clube.id.in_(meus_clubes)))
    meus_desafios = select(Desafio.id).where(Desafio.dono_id == uid)
    sessao.execute(delete(Participante).where(or_(Participante.usuario_id == uid, Participante.desafio_id.in_(meus_desafios))))
    sessao.execute(delete(Desafio).where(Desafio.dono_id == uid))
    sessao.execute(delete(DadoUsuario).where(DadoUsuario.usuario_id == uid))
    sessao.execute(delete(Mascote).where(Mascote.usuario_id == uid))
    sessao.execute(delete(Recompensa).where(Recompensa.usuario_id == uid))
    sessao.execute(delete(Troca).where(or_(Troca.de_id == uid, Troca.para_id == uid)))
    sessao.execute(delete(Resgate).where(Resgate.usuario_id == uid))
    sessao.execute(delete(MensagemSuporte).where(MensagemSuporte.usuario_id == uid))
    # as compras ficam (são o registro das vendas, que a lei manda guardar), só sem o vínculo com a conta
    sessao.execute(update(Pedido).where(Pedido.usuario_id == uid).values(usuario_id=None))
    sessao.execute(delete(Divulgacao).where(Divulgacao.usuario_id == uid))
    sessao.execute(delete(Consentimento).where(Consentimento.usuario_id == uid))
    sessao.execute(delete(RedefinicaoSenha).where(RedefinicaoSenha.usuario_id == uid))
    sessao.execute(delete(TrocaEmail).where(TrocaEmail.usuario_id == uid))
    sessao.execute(delete(AparelhoConhecido).where(AparelhoConhecido.usuario_id == uid))
    sessao.execute(delete(CodigoReserva).where(CodigoReserva.usuario_id == uid))
    sessao.execute(delete(Penalidade).where(Penalidade.usuario_id == uid))
    sessao.execute(delete(Bloqueio).where(or_(Bloqueio.quem_id == uid, Bloqueio.bloqueado_id == uid)))
    sessao.execute(delete(Denuncia).where(Denuncia.denunciante_id == uid))
    # as denúncias contra a pessoa ficam (para o histórico da moderação), sem apontar para a conta apagada
    sessao.execute(update(Denuncia).where(Denuncia.autor_id == uid).values(autor_id=None))
    # pedidos de assinatura ficam sem dono (sem dado pessoal): o histórico de cobrança pode ser exigido por lei
    sessao.execute(update(Assinatura).where(Assinatura.usuario_id == uid).values(usuario_id=None))
    sessao.delete(u)
    sessao.commit()


_ultima_limpeza: datetime | None = None


def limpar_vencidos(sessao: Session, forcar: bool = False) -> None:
    """Retenção: apaga avisos com mais de 180 dias, os códigos de redefinição de senha com mais de 1 dia, os códigos de
    resgate da loja com mais de 7 dias (o mascote já resgatado continua na coleção da conta) e as mensagens do suporte
    com mais de 1 ano.
    Roda no máximo uma vez a cada 10 minutos por processo, pegando carona nas leituras."""
    global _ultima_limpeza
    agora = datetime.now(timezone.utc)
    if not forcar and _ultima_limpeza and (agora - _ultima_limpeza).total_seconds() < 600:
        return
    _ultima_limpeza = agora
    sessao.execute(delete(Notificacao).where(Notificacao.criado_em < agora - RETENCAO_NOTIFICACOES))
    sessao.execute(delete(RedefinicaoSenha).where(RedefinicaoSenha.criado_em < agora - timedelta(days=1)))   # códigos de redefinição velhos, usados ou não
    sessao.execute(delete(TrocaEmail).where(TrocaEmail.criado_em < agora - timedelta(days=1)))   # códigos de troca de e-mail velhos
    sessao.execute(delete(Resgate).where(Resgate.criado_em < agora - RETENCAO_RESGATES))
    sessao.execute(update(Divulgacao).where(Divulgacao.pedido_id.in_(select(Pedido.id).where(Pedido.criado_em < agora - RETENCAO_PEDIDOS))).values(pedido_id=None))
    sessao.execute(delete(Pedido).where(Pedido.criado_em < agora - RETENCAO_PEDIDOS))   # compras da loja: 5 anos
    sessao.execute(delete(MensagemSuporte).where(MensagemSuporte.criado_em < agora - RETENCAO_SUPORTE))   # suporte: 1 ano
    sessao.commit()


MSG_NOME_EM_USO = "Já existe uma conta com esse nome. Escolha outro, por exemplo com o sobrenome."


def nome_em_uso(sessao: Session, nome: str, ignorar_id: int | None = None) -> bool:
    """Já tem uma conta com esse nome? Compara sem maiúscula, sem acento e sem espaço sobrando: "Vinícius  Silva" e "vinicius silva" são o mesmo nome."""
    alvo = normalizar(nome)
    if not alvo:
        return False
    consulta = select(Usuario.id, Usuario.nome).where(Usuario.busca.contains(alvo, autoescape=True))
    if ignorar_id is not None:
        consulta = consulta.where(Usuario.id != ignorar_id)
    return any(normalizar(n) == alvo for _, n in sessao.execute(consulta))
