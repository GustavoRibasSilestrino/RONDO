"""A loja de browniezinhos do site (/loja): comprar um mascote escolhido, resgatar um código e ver a coleção da conta.

Desde 2026-11-27 a loja vende cada mascote separado, por um preço fixo da raridade (antes eram pacotes sorteados; ver
servicos/loja.py). Comprar pede a conta do RONDO (no site, a mesma do app; quem não está na conta entra pela tela do RONDIN do site, /entrar)
e o mascote vai direto para a coleção, como nas lojas de jogos. Por enquanto a loja é uma prévia: aqui não há pagamento e
nada é cobrado (ver vitrine/PRODUCT.md). Quando a venda abrir, esta rota passa a exigir a compra confirmada pelo gateway.
O resgate de código fica pronto para vales-presente e promoções (hoje ninguém gera códigos).

Desde 2026-11-19: o lápis (comprado aqui, dá um nome próprio a um mascote da coleção) e a troca de repetidos entre duas
contas (proposta, aceite, recusa e cancelamento)."""
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session

from app.banco import obter_sessao
from app.config import config
from app.deps import usuario_atual
from app.esquemas import (
    CasaMascote, CheckoutOut, ColecaoOut, ComprarMascoteIn, EscolherMascoteIn, LapisOut, MascoteOut, NomeMascoteIn, NomeMascoteOut, PessoaDaTroca,
    PedidoOut, RecompensaIn, RecompensaOut, RepetidosOut, ResgatarIn, TrocaIn, TrocaOut, TrocasOut, XpTreinosIn, XpTreinosOut, idade_em,
)
from app.legal import MAIORIDADE
from app.modelos import Pedido, Troca, Usuario
from app.servicos import loja as servico_loja
from app.servicos import pagamento
from app.servicos.social import ha_bloqueio, notificar

router = APIRouter(prefix="/loja", tags=["loja"])


def _mascote(linha: int, coluna: int, quantidade: int, nome: str | None = None, xp: int = 0) -> MascoteOut:
    return MascoteOut(linha=linha, coluna=coluna, raridade=servico_loja.RARIDADES[linha][0], quantidade=quantidade, nome=nome, xp=xp)


@router.post("/comprar", response_model=MascoteOut, status_code=201)
def comprar(dados: ComprarMascoteIn, usuario: Usuario = Depends(usuario_atual), sessao: Session = Depends(obter_sessao)):
    if pagamento.ativo():   # com a Stripe ligada, o mascotinho só sai pago (POST /loja/checkout); nunca de graça por aqui
        raise HTTPException(403, "A compra é feita pelo pagamento. Atualize a página e tente de novo.")
    if not servico_loja.pode_comprar_mascote():   # fechada para todas as contas (até a do dono) enquanto a loja não abre
        raise HTTPException(403, servico_loja.MSG_FECHADA)
    try:
        return _mascote(*servico_loja.comprar_mascote(sessao, usuario.id, dados.linha, dados.coluna))
    except servico_loja.MascoteInexistente:
        raise HTTPException(404, "Esse mascotinho não está à venda.")


def _pode_lapis(papel: str) -> bool:
    """quem compra o lápis: com a Stripe ligada, a mesma regra dos mascotinhos (pago, POST /loja/checkout-lapis); sem ela, a
    regra antiga (loja aberta: todos; fechada: só o dono, de graça)"""
    return pagamento.pode_pagar(papel) if pagamento.ativo() else (servico_loja.ABERTA or papel == "dono")


def _maior_de_idade(usuario: Usuario) -> None:
    if usuario.nascimento and idade_em(usuario.nascimento, date.today()) < MAIORIDADE:
        raise HTTPException(403, "As compras no RONDO são só para maiores de 18 anos.")


@router.get("/estado")
def estado():
    """A loja está vendendo de verdade? (público: o site mostra ou tira o aviso de "prévia" antes de a pessoa entrar)"""
    return {"aberta": servico_loja.ABERTA and pagamento.ativo() and not pagamento.modo_teste()}


def _volta(request: Request) -> str:
    """para onde a pessoa volta depois de pagar: o site de onde ela veio, se for um dos endereços do RONDO; senão, o site"""
    origem = (request.headers.get("origin") or "").rstrip("/")
    permitidas = {o.strip().rstrip("/") for o in config().origens_permitidas.split(",") if o.strip()}
    return origem if origem in permitidas else config().site_url.rstrip("/")


@router.post("/checkout", response_model=CheckoutOut, status_code=201)
def checkout(dados: ComprarMascoteIn, request: Request, usuario: Usuario = Depends(usuario_atual), sessao: Session = Depends(obter_sessao)):
    """Começa a compra de um mascotinho: cria o pedido e devolve a página de pagamento da Stripe (servicos/pagamento.py)."""
    if not pagamento.pode_pagar(usuario.papel):
        raise HTTPException(403, servico_loja.MSG_FECHADA)
    _maior_de_idade(usuario)
    try:
        pedido, segredo = pagamento.criar_checkout(sessao, usuario, dados.linha, dados.coluna, _volta(request))
    except servico_loja.MascoteInexistente:
        raise HTTPException(404, "Esse mascotinho não está à venda.")
    except pagamento.PagamentoIndisponivel:
        raise HTTPException(503, "O pagamento está fora do ar agora. Tente de novo daqui a pouco.")
    return CheckoutOut(pedido=pedido.id, client_secret=segredo, chave=pagamento.chave_publica())


@router.post("/checkout-lapis", response_model=CheckoutOut, status_code=201)
def checkout_lapis(request: Request, usuario: Usuario = Depends(usuario_atual), sessao: Session = Depends(obter_sessao)):
    """Começa a compra de um lápis de nome, pelo mesmo pagamento embutido da Stripe (desde 2026-12-01)."""
    if not pagamento.pode_pagar(usuario.papel):
        raise HTTPException(403, servico_loja.MSG_FECHADA)
    _maior_de_idade(usuario)
    try:
        pedido, segredo = pagamento.criar_checkout_lapis(sessao, usuario, _volta(request))
    except pagamento.PagamentoIndisponivel:
        raise HTTPException(503, "O pagamento está fora do ar agora. Tente de novo daqui a pouco.")
    return CheckoutOut(pedido=pedido.id, client_secret=segredo, chave=pagamento.chave_publica())


@router.get("/pedido/{pedido_id}", response_model=PedidoOut)
def ver_pedido(pedido_id: int, usuario: Usuario = Depends(usuario_atual), sessao: Session = Depends(obter_sessao)):
    """Como está o pagamento de um pedido da conta (o site pergunta quando a pessoa volta da Stripe). Ainda aberto, o
    servidor confere direto na Stripe e, se já foi pago, entrega o mascotinho."""
    pedido = sessao.get(Pedido, pedido_id)
    if pedido is None or pedido.usuario_id != usuario.id:
        raise HTTPException(404, "Pedido não encontrado.")
    pedido = pagamento.conferir(sessao, pedido)
    quantidade = 0
    if pedido.status == "pago":
        sessao.refresh(usuario)
        quantidade = usuario.lapis if pedido.item == "lapis" else servico_loja._quantos(sessao, usuario.id, pedido.linha, pedido.coluna)
    return PedidoOut(id=pedido.id, status=pedido.status, item=pedido.item, linha=pedido.linha, coluna=pedido.coluna, quantidade=quantidade)


@router.post("/resgatar", response_model=MascoteOut)
def resgatar(dados: ResgatarIn, usuario: Usuario = Depends(usuario_atual), sessao: Session = Depends(obter_sessao)):
    try:
        linha, coluna, quantidade = servico_loja.resgatar(sessao, usuario.id, servico_loja.normalizar(dados.codigo))
    except servico_loja.CodigoInvalido:
        raise HTTPException(404, "Esse código não existe ou já venceu (ele vale 7 dias).")
    except servico_loja.CodigoDeOutraConta:
        raise HTTPException(409, "Esse código já foi resgatado por outra conta.")
    return _mascote(linha, coluna, quantidade)


@router.get("/colecao", response_model=ColecaoOut)
def colecao(usuario: Usuario = Depends(usuario_atual), sessao: Session = Depends(obter_sessao)):
    return ColecaoOut(
        total=servico_loja.TOTAL,
        mascotes=[_mascote(m.linha, m.coluna, m.quantidade, m.nome, m.xp) for m in servico_loja.colecao(sessao, usuario.id)],
        pode_comprar=_pode_lapis(usuario.papel),
        pode_comprar_mascote=pagamento.pode_pagar(usuario.papel) if pagamento.ativo() else servico_loja.pode_comprar_mascote(),
        pagamento_teste=pagamento.ativo() and pagamento.modo_teste(),
        escolhido=usuario.mascote,
        lapis=usuario.lapis,
    )


@router.post("/recompensa", response_model=RecompensaOut)
def recompensa(dados: RecompensaIn, usuario: Usuario = Depends(usuario_atual), sessao: Session = Depends(obter_sessao)):
    """O brownie de uma missão cumprida ou de um nível alcançado no app (no lugar das medalhas). Cada chave dá um só."""
    try:
        linha, coluna, quantidade, nova = servico_loja.recompensar(sessao, usuario.id, dados.chave)
    except servico_loja.LimiteDeRecompensas:
        raise HTTPException(429, "Essa conta já ganhou todos os mascotinhos de recompensa.")
    return RecompensaOut(chave=dados.chave, nova=nova, mascote=_mascote(linha, coluna, quantidade))


@router.post("/xp", response_model=XpTreinosOut)
def xp_dos_treinos(dados: XpTreinosIn, usuario: Usuario = Depends(usuario_atual), sessao: Session = Depends(obter_sessao)):
    """O XP dos treinos para o mascote escolhido (só ele ganha XP). O app manda a hora em que os últimos treinos terminaram;
    só os que ainda não contaram dão XP (30 cada). O XP das missões o servidor já dá junto com o brownie (/loja/recompensa)."""
    mascote, ganho, xp = servico_loja.contar_treinos(sessao, usuario.id, [f for f in dados.treinos if f > 0])
    return XpTreinosOut(mascote=mascote, ganho=ganho, xp=xp)


@router.put("/mascote", status_code=204)
def escolher_mascote(dados: EscolherMascoteIn, usuario: Usuario = Depends(usuario_atual), sessao: Session = Depends(obter_sessao)):
    """Troca o mascote que a conta mostra (ao lado da foto, nos posts e passeando pelo app) por outro da coleção dela."""
    if not servico_loja.escolher_mascote(sessao, usuario, dados.linha, dados.coluna):
        raise HTTPException(404, "Esse mascote não está na sua coleção.")


# ---------- o lápis: comprar na loja e dar um nome próprio a um mascote ----------
@router.post("/lapis", response_model=LapisOut, status_code=201)
def comprar_lapis(usuario: Usuario = Depends(usuario_atual), sessao: Session = Depends(obter_sessao)):
    """O lápis de graça, de antes do pagamento: só vale com a Stripe desligada (loja fechada: só o dono). Com a Stripe
    ligada, o lápis é pago (POST /loja/checkout-lapis) e esta rota recusa, como /loja/comprar."""
    if pagamento.ativo():
        raise HTTPException(403, "A compra é feita pelo pagamento. Atualize a página e tente de novo.")
    if not _pode_lapis(usuario.papel):
        raise HTTPException(403, servico_loja.MSG_FECHADA)
    return LapisOut(lapis=servico_loja.comprar_lapis(sessao, usuario.id))


@router.put("/nome", response_model=NomeMascoteOut)
def dar_nome(dados: NomeMascoteIn, usuario: Usuario = Depends(usuario_atual), sessao: Session = Depends(obter_sessao)):
    """Dá um nome próprio a um mascote da coleção da conta. Cada nome gasta um lápis."""
    try:
        nome, sobram = servico_loja.renomear(sessao, usuario, dados.linha, dados.coluna, dados.nome)
    except servico_loja.NomeInvalido as e:
        raise HTTPException(422, str(e))
    except servico_loja.NaoTemMascote:
        raise HTTPException(404, "Esse mascote não está na sua coleção.")
    except servico_loja.SemLapis:
        raise HTTPException(409, "Você não tem lápis. Compre um na loja do site para dar um nome ao mascote.")
    return NomeMascoteOut(linha=dados.linha, coluna=dados.coluna, nome=nome, lapis=sobram)


# ---------- troca de repetidos ----------
def _pessoa(u: Usuario) -> PessoaDaTroca:
    return PessoaDaTroca(id=u.id, nome=u.nome, arroba=u.arroba, foto=u.foto)


def _troca(t: Troca, eu: int, pessoas: dict[int, Usuario]) -> TrocaOut:
    recebida = t.para_id == eu
    oferecido, pedido = CasaMascote(linha=t.of_linha, coluna=t.of_coluna), CasaMascote(linha=t.pede_linha, coluna=t.pede_coluna)
    return TrocaOut(
        id=t.id, estado=t.estado, recebida=recebida, pessoa=_pessoa(pessoas[t.de_id if recebida else t.para_id]),
        # quem recebeu a proposta entrega o que foi pedido e ganha o que foi oferecido; quem propôs, o contrário
        dou=pedido if recebida else oferecido, recebo=oferecido if recebida else pedido, criada_em=t.criada_em,
    )


def _outra_pessoa(sessao: Session, pessoa_id: int, eu: Usuario) -> Usuario:
    """A outra conta da troca. Quem não existe, foi banido ou tem bloqueio com a conta dá o mesmo "não encontrada"."""
    u = sessao.get(Usuario, pessoa_id)
    if u is None or getattr(u, "banido", False) or ha_bloqueio(sessao, eu.id, pessoa_id):
        raise HTTPException(404, "Pessoa não encontrada.")
    return u


@router.get("/repetidos/{pessoa_id}", response_model=RepetidosOut)
def repetidos_da_pessoa(pessoa_id: int, usuario: Usuario = Depends(usuario_atual), sessao: Session = Depends(obter_sessao)):
    """Os mascotes que outra pessoa tem repetidos: é o que dá para pedir a ela numa troca."""
    u = _outra_pessoa(sessao, pessoa_id, usuario)
    return RepetidosOut(pessoa=_pessoa(u), mascotes=[_mascote(m.linha, m.coluna, m.quantidade) for m in servico_loja.repetidos(sessao, u.id)])


@router.get("/trocas", response_model=TrocasOut)
def trocas(usuario: Usuario = Depends(usuario_atual), sessao: Session = Depends(obter_sessao)):
    lista = servico_loja.trocas_de(sessao, usuario.id)
    ids = {t.de_id for t in lista} | {t.para_id for t in lista}
    pessoas = {u.id: u for u in sessao.query(Usuario).filter(Usuario.id.in_(ids))} if ids else {}
    saida = [_troca(t, usuario.id, pessoas) for t in lista if t.de_id in pessoas and t.para_id in pessoas]
    return TrocasOut(trocas=saida, pendentes_recebidas=sum(1 for t in saida if t.recebida and t.estado == "pendente"))


@router.post("/trocas", response_model=TrocaOut, status_code=201)
def propor_troca(dados: TrocaIn, usuario: Usuario = Depends(usuario_atual), sessao: Session = Depends(obter_sessao)):
    para = _outra_pessoa(sessao, dados.para_id, usuario)
    try:
        t = servico_loja.propor_troca(sessao, usuario, para, (dados.ofereco.linha, dados.ofereco.coluna), (dados.peco.linha, dados.peco.coluna))
    except servico_loja.TrocaInvalida as e:
        raise HTTPException(409, str(e))
    notificar(sessao, para.id, usuario, "troca")   # o aviso aparece nas notificações do app
    sessao.commit()
    return _troca(t, usuario.id, {usuario.id: usuario, para.id: para})


def _responder(troca_id: int, aceitar: bool, usuario: Usuario, sessao: Session) -> TrocaOut:
    try:
        t = servico_loja.responder_troca(sessao, troca_id, usuario.id, aceitar)
    except servico_loja.TrocaNaoEncontrada:
        raise HTTPException(404, "Essa proposta não existe ou já foi respondida.")
    except servico_loja.TrocaInvalida as e:
        raise HTTPException(409, str(e))
    de = sessao.get(Usuario, t.de_id)
    if aceitar and de is not None:
        notificar(sessao, de.id, usuario, "troca_ok")
        sessao.commit()
    return _troca(t, usuario.id, {usuario.id: usuario, t.de_id: de})


@router.post("/trocas/{troca_id}/aceitar", response_model=TrocaOut)
def aceitar_troca(troca_id: int, usuario: Usuario = Depends(usuario_atual), sessao: Session = Depends(obter_sessao)):
    return _responder(troca_id, True, usuario, sessao)


@router.post("/trocas/{troca_id}/recusar", response_model=TrocaOut)
def recusar_troca(troca_id: int, usuario: Usuario = Depends(usuario_atual), sessao: Session = Depends(obter_sessao)):
    return _responder(troca_id, False, usuario, sessao)


@router.post("/trocas/{troca_id}/cancelar", response_model=TrocaOut)
def cancelar_troca(troca_id: int, usuario: Usuario = Depends(usuario_atual), sessao: Session = Depends(obter_sessao)):
    try:
        t = servico_loja.cancelar_troca(sessao, troca_id, usuario.id)
    except servico_loja.TrocaNaoEncontrada:
        raise HTTPException(404, "Essa proposta não existe ou já foi respondida.")
    return _troca(t, usuario.id, {usuario.id: usuario, t.para_id: sessao.get(Usuario, t.para_id)})
