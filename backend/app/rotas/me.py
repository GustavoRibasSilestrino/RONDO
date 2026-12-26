"""Tudo o que é da própria pessoa logada: os dados do app (treinos, dieta, água...) e o perfil."""
import json
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.banco import obter_sessao
from app.deps import usuario_atual
from app.esquemas import ApagarContaIn, DadosIn, DadosOut, MarketingIn, PerfilIn, StatusOut, UsuarioOut
from app.legal import VERSAO_PRIVACIDADE
from app.modelos import Consentimento, DadoUsuario, Usuario
from app.seguranca import conferir_senha, passou_2fa_agora
from app.servicos import conta as servico_conta
from app.servicos import midia as servico_midia
from app.servicos import penalidades
from app.servicos.social import guardar_pontos

router = APIRouter(prefix="/me", tags=["me"])

# o que o app pode guardar. `xpExtra` e `pro` ficam de fora de propósito: quem define é o servidor (papel, selo e PRO)
CHAVES = {
    "perfil", "perfilFit", "treinos", "treinoAtual", "rotinasProprias", "refeicoes", "refeicoesConfig", "alimentosProprios", "agua", "checkins", "pesos",
    "perfilSocial",
    "recados", "notificacoes", "profissionais", "tema", "nivelAvisado", "medalhasAvisadas",
    "personagem", "missoesFeitas",   # o mascote (nome, corpo e looks) e as missões cumpridas (2026-12-22)
}
# chaves que o app já mandou e não manda mais: são ignoradas em silêncio, para um app antigo não ter a sincronia
# inteira recusada. "stories" e "storiesVistos" eram dos stories, que saíram do RONDO em 2026-11-26 (pedido do dono).
LEGADAS = {"stories", "storiesVistos"}
MAX_BYTES = 2_000_000   # por chave


def _capas(rotinas: Any) -> dict[str, str]:
    """A foto de capa de cada treino da pessoa (rotinasProprias[].foto), pelo id do treino."""
    if not isinstance(rotinas, list):
        return {}
    return {str(r.get("id")): r["foto"] for r in rotinas if isinstance(r, dict) and isinstance(r.get("foto"), str)}


@router.get("/dados", response_model=DadosOut)
def baixar_dados(usuario: Usuario = Depends(usuario_atual), sessao: Session = Depends(obter_sessao)):
    linhas = sessao.scalars(select(DadoUsuario).where(DadoUsuario.usuario_id == usuario.id)).all()
    return DadosOut(itens={x.chave: x.valor for x in linhas if x.chave in CHAVES})


@router.put("/dados", response_model=DadosOut)
def enviar_dados(dados: DadosIn, usuario: Usuario = Depends(usuario_atual), sessao: Session = Depends(obter_sessao)):
    dados.itens = {k: v for k, v in dados.itens.items() if k not in LEGADAS}
    desconhecidas = sorted(set(dados.itens) - CHAVES)
    if desconhecidas:
        raise HTTPException(422, f"Chaves não aceitas: {', '.join(desconhecidas)}.")
    for chave, valor in dados.itens.items():
        if len(json.dumps(valor, ensure_ascii=False)) > MAX_BYTES:
            raise HTTPException(413, f"O dado '{chave}' é grande demais.")
    existentes = {
        x.chave: x
        for x in sessao.scalars(
            select(DadoUsuario).where(DadoUsuario.usuario_id == usuario.id, DadoUsuario.chave.in_(list(dados.itens)))
        )
    }
    # a capa trocada ou tirada de um treino não fica sobrando no Storage. A de um treino excluído fica até a conta ser apagada, porque
    # dá para desfazer a exclusão. Só arquivo da pasta da própria pessoa: o endereço vem do app
    sobrou: list[str] = []
    if "rotinasProprias" in dados.itens and "rotinasProprias" in existentes:
        antes, agora = _capas(existentes["rotinasProprias"].valor), _capas(dados.itens["rotinasProprias"])
        ficam = {str(r.get("id")) for r in dados.itens["rotinasProprias"] or [] if isinstance(r, dict)}
        sobrou = [f for i, f in antes.items() if i in ficam and f not in agora.values() and servico_midia.url_da_pessoa(f, usuario.id)]
    for chave, valor in dados.itens.items():
        if chave in existentes:
            existentes[chave].valor = valor
        else:
            sessao.add(DadoUsuario(usuario_id=usuario.id, chave=chave, valor=valor))
    if "pontos_semana" in dados.model_fields_set:
        guardar_pontos(sessao, usuario.id, dados.pontos_semana)
    sessao.commit()
    servico_midia.apagar_arquivos(sobrou)
    return DadosOut(itens={chave: dados.itens[chave] for chave in dados.itens})


@router.patch("/perfil", response_model=UsuarioOut)
def mudar_perfil(dados: PerfilIn, usuario: Usuario = Depends(usuario_atual), sessao: Session = Depends(obter_sessao)):
    if dados.nome is not None or dados.arroba is not None or dados.bio is not None:   # o que aparece para os outros
        penalidades.conferir_texto(sessao, usuario, dados.nome, dados.arroba, dados.bio)
    if dados.nome is not None and dados.nome.strip() != usuario.nome:
        if servico_conta.nome_em_uso(sessao, dados.nome, ignorar_id=usuario.id):   # trocar o nome para o de outra conta também não vale
            raise HTTPException(409, servico_conta.MSG_NOME_EM_USO)
        usuario.nome = dados.nome.strip()
    if dados.arroba is not None:
        usuario.arroba = dados.arroba or None
    if dados.bio is not None:
        usuario.bio = dados.bio.strip()
    foto_antiga, capa_antiga = usuario.foto, usuario.capa
    if "capa" in dados.model_fields_set:
        nova_capa = (dados.capa or "").strip() or None
        if nova_capa and not servico_midia.url_da_pessoa(nova_capa, usuario.id):   # a capa também só da pasta da própria pessoa
            raise HTTPException(422, "Capa inválida.")
        usuario.capa = nova_capa
    if "foto" in dados.model_fields_set:
        nova = (dados.foto or "").strip() or None
        # só aceita arquivo da pasta do próprio usuário no Storage (não um endereço qualquer)
        if nova and not servico_midia.url_da_pessoa(nova, usuario.id):
            raise HTTPException(422, "Foto inválida.")
        usuario.foto = nova
    try:
        sessao.commit()
    except IntegrityError:
        sessao.rollback()
        raise HTTPException(409, "Esse @ já está em uso.")
    if foto_antiga and foto_antiga != usuario.foto:
        servico_midia.apagar_arquivos([foto_antiga])   # a foto trocada ou removida não fica sobrando no Storage
    if capa_antiga and capa_antiga != usuario.capa:
        servico_midia.apagar_arquivos([capa_antiga])   # a capa também
    return usuario


# ---------- direitos do titular (LGPD, art. 18) ----------

@router.get("/exportar")
def exportar(usuario: Usuario = Depends(usuario_atual), sessao: Session = Depends(obter_sessao)):
    """Uma cópia de tudo o que o servidor guarda da pessoa, para baixar."""
    return servico_conta.exportar(sessao, usuario)


@router.delete("", response_model=StatusOut)
def apagar_conta(dados: ApagarContaIn, request: Request, usuario: Usuario = Depends(usuario_atual), sessao: Session = Depends(obter_sessao)):
    """Apaga a conta e todos os dados dela no servidor. Pede a senha (com a mesma trava de tentativas da troca de senha) e, com a
    verificação em duas etapas ligada, também o código. Erro é 400, não 401: no app, 401 com token derruba a sessão."""
    from app.protecao import conta_travada, registrar_falha, zerar_falhas
    from app.rotas.auth import conferir_segundo_fator
    chave = f"senha:{usuario.id}"
    if conta_travada(chave):
        raise HTTPException(429, "Muitas tentativas. Espere 15 minutos e tente de novo.", headers={"Retry-After": "900"})
    if not conferir_senha(dados.senha, usuario.senha_hash):
        registrar_falha(chave)
        raise HTTPException(400, "Senha incorreta.")
    zerar_falhas(chave)
    token = request.headers.get("authorization", "").removeprefix("Bearer ").strip()
    if usuario.totp_ativo and not passou_2fa_agora(token):   # entrou com o código há pouco (site: entrar e apagar): não pede outro
        if not (dados.codigo or "").strip():
            raise HTTPException(400, "Digite também o código do aplicativo autenticador (ou um código de reserva).")
        chave2 = f"2fa:{usuario.id}"
        if conta_travada(chave2):
            raise HTTPException(429, "Muitos códigos errados. Espere 15 minutos e tente de novo.", headers={"Retry-After": "900"})
        if not conferir_segundo_fator(sessao, usuario, dados.codigo or ""):
            registrar_falha(chave2)
            raise HTTPException(400, "Código incorreto ou vencido. Confira o aplicativo e tente de novo.")
        zerar_falhas(chave2)
    servico_conta.apagar_conta(sessao, usuario)
    return StatusOut(status="ok")


@router.patch("/marketing", response_model=UsuarioOut)
def mudar_marketing(dados: MarketingIn, usuario: Usuario = Depends(usuario_atual), sessao: Session = Depends(obter_sessao)):
    """Receber ou não e-mails de novidades. Cada mudança fica registrada."""
    usuario.marketing = dados.marketing
    sessao.add(Consentimento(usuario_id=usuario.id, tipo="marketing", versao=VERSAO_PRIVACIDADE, aceito=dados.marketing, origem="app"))
    sessao.commit()
    return usuario
