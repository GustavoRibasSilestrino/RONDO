"""O suporte do site (desde 2026-11-19, pedido do dono): a pessoa escreve o que quer (um problema, uma reclamação, uma
sugestão...) numa janela da seção "Precisa de ajuda?" e a mensagem é encaminhada para a equipe RONDO.

Quem está na conta manda com o e-mail da conta; quem não está informa um e-mail para a resposta. A mensagem fica guardada
(tabela mensagens_suporte, por até 1 ano) e vai por e-mail para a equipe: o EMAIL_SUPORTE (o contato do RONDO) e as contas
de dono. Sem o e-mail configurado (Brevo ou Resend), a mensagem fica só guardada no banco, e o servidor avisa no log.

Desde 2026-11-30 (pedido do dono: e-mails com visual profissional) os dois lados recebem um e-mail com o desenho do RONDO
(servicos/email_modelos.py) e o número da mensagem como protocolo: a equipe recebe a mensagem com "responder para" o e-mail da
pessoa (o Responder do Gmail já vai para ela), e a pessoa recebe a confirmação "Recebemos sua mensagem", com "responder para" o
contato do RONDO (EMAIL_CONTATO, suporte@userondo.com.br)."""
import logging
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.banco import obter_sessao
from app.config import config
from app.deps import usuario_opcional
from app.esquemas import ROTULOS_SUPORTE, StatusOut, SuporteIn
from app.modelos import MensagemSuporte, Usuario
from app.servicos import email as servico_email
from app.servicos import email_modelos

router = APIRouter(prefix="/suporte", tags=["suporte"])
log = logging.getLogger("rondo.suporte")


def _encaminhar(para: list[str], equipe: email_modelos.Mensagem, responder_a: str, pessoa: email_modelos.Mensagem) -> None:
    """manda a mensagem para a equipe e a confirmação para quem escreveu"""
    try:
        for destino in para:
            servico_email.enviar(destino, equipe.assunto, equipe.texto, html=equipe.html, responder_a=responder_a)
        servico_email.enviar(responder_a, pessoa.assunto, pessoa.texto, html=pessoa.html, responder_a=config().email_contato, nome="Suporte RONDO")
    except servico_email.EmailIndisponivel:
        log.warning("Mensagem de suporte guardada, mas o e-mail não está configurado para encaminhar à equipe.")


@router.post("", response_model=StatusOut, status_code=201)
def escrever(dados: SuporteIn, tarefas: BackgroundTasks, usuario: Usuario | None = Depends(usuario_opcional), sessao: Session = Depends(obter_sessao)):
    if usuario:
        email, nome, conta = usuario.email, usuario.nome, (f"@{usuario.arroba}" if usuario.arroba else usuario.nome)
    else:
        if not dados.email:
            raise HTTPException(422, "Informe o seu e-mail para a gente responder.")
        email, nome, conta = dados.email.lower(), (dados.nome or "").strip() or None, None
    texto = dados.mensagem.strip()
    registro = MensagemSuporte(assunto=dados.assunto, mensagem=texto, email=email, nome=nome, usuario_id=usuario.id if usuario else None)
    sessao.add(registro)
    sessao.commit()

    rotulo = ROTULOS_SUPORTE[dados.assunto]
    para = list(dict.fromkeys([config().email_suporte, *sessao.scalars(select(Usuario.email).where(Usuario.papel == "dono"))]))
    quando = datetime.now(timezone(timedelta(hours=-3))).strftime("%d/%m/%Y às %H:%M")   # Brasília (sem horário de verão desde 2019)
    equipe = email_modelos.suporte_equipe(registro.id, rotulo, email, nome, conta, texto, quando)
    # sem conta, a confirmação não repete o nome nem o texto (ver email_modelos.suporte_recebido)
    pessoa = (email_modelos.suporte_recebido(registro.id, rotulo, email, usuario.nome, texto) if usuario
              else email_modelos.suporte_recebido(registro.id, rotulo, email))
    tarefas.add_task(_encaminhar, [p for p in para if p], equipe, email, pessoa)
    return StatusOut(status="ok")
