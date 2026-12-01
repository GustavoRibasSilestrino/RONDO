"""O pagamento dos mascotinhos pela Stripe (servicos/pagamento.py): a Stripe é simulada aqui (nada sai para a internet).

Confere: quem pode comprar (loja fechada: só o dono e só no modo de teste), o preço sempre do servidor, a entrega do mascotinho
uma vez só (pelo aviso da Stripe e pela conferência na volta), a assinatura do aviso, a compra grátis bloqueada com a Stripe
ligada, o pedido de outra conta escondido e os pedidos guardados (sem o vínculo) quando a conta é apagada."""
import os

os.environ["DATABASE_URL"] = "sqlite://"  # memória; precisa vir antes de importar o app

import hashlib
import hmac
import json
import time

import pytest
from fastapi.testclient import TestClient

from app.banco import Base, Sessao, engine
from app.config import config
from app.main import app
from app.modelos import Mascote, Pedido, Usuario
from app.servicos import loja as servico_loja
from app.servicos import pagamento

SEGREDO = "whsec_teste"


@pytest.fixture()
def cliente(monkeypatch):
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    monkeypatch.setattr(config(), "stripe_secret_key", "sk_test_simulada")
    monkeypatch.setattr(config(), "stripe_webhook_secret", SEGREDO)
    monkeypatch.setattr(config(), "stripe_publishable_key", "pk_test_simulada")
    monkeypatch.setattr(servico_loja, "ABERTA", False)
    return TestClient(app)


@pytest.fixture()
def stripe(monkeypatch):
    """a Stripe de mentira: guarda as sessões criadas e responde às consultas"""
    sessoes: dict[str, dict] = {}
    chamadas: list[tuple[str, str, dict | None]] = []

    def falso(metodo, caminho, dados=None):
        chamadas.append((metodo, caminho, dados))
        if metodo == "POST" and caminho == "/checkout/sessions":
            sid = f"cs_test_{len(sessoes) + 1}"
            sessoes[sid] = {"id": sid, "url": f"https://checkout.stripe.com/c/pay/{sid}", "payment_status": "unpaid", "status": "open",
                            "payment_intent": f"pi_test_{len(sessoes) + 1}", "client_secret": f"cs_test_{len(sessoes) + 1}_secret_x",
                            "amount_total": int(dados["line_items[0][price_data][unit_amount]"])}
            return sessoes[sid]
        if metodo == "GET" and caminho.startswith("/checkout/sessions/"):
            return sessoes[caminho.rsplit("/", 1)[1]]
        raise AssertionError(caminho)

    monkeypatch.setattr(pagamento, "_stripe", falso)
    return sessoes, chamadas


def _conta(cliente, email="ana@x.com", dono=False):
    corpo = {"nome": email.split("@")[0].title(), "email": email, "senha": "Segredo#2026", "nascimento": "1995-04-10",
             "aceita_termos": True, "aceita_privacidade": True}
    r = cliente.post("/auth/cadastro", json=corpo)
    assert r.status_code == 201
    if dono:
        with Sessao() as s:
            s.query(Usuario).filter(Usuario.email == email).update({"papel": "dono"})
            s.commit()
    return {"Authorization": f"Bearer {r.json()['token']}"}


def _aviso(cliente, evento: dict, segredo: str = SEGREDO, hora: int | None = None):
    corpo = json.dumps(evento).encode()
    t = hora or int(time.time())
    assinatura = hmac.new(segredo.encode(), f"{t}.".encode() + corpo, hashlib.sha256).hexdigest()
    return cliente.post("/pagamentos/stripe", content=corpo, headers={"stripe-signature": f"t={t},v1={assinatura}", "content-type": "application/json"})


def _quantos(email, linha, coluna):
    with Sessao() as s:
        uid = s.query(Usuario.id).filter(Usuario.email == email).scalar()
        m = s.get(Mascote, (uid, linha, coluna))
        return m.quantidade if m else 0


def test_loja_fechada_so_o_dono_compra_no_modo_teste(cliente, stripe, monkeypatch):
    ana = _conta(cliente)
    assert cliente.post("/loja/checkout", json={"linha": 2, "coluna": 0}, headers=ana).status_code == 403
    assert cliente.get("/loja/colecao", headers=ana).json()["pode_comprar_mascote"] is False
    dono = _conta(cliente, "dono@x.com", dono=True)
    col = cliente.get("/loja/colecao", headers=dono).json()
    assert col["pode_comprar_mascote"] is True and col["pagamento_teste"] is True
    assert cliente.post("/loja/checkout", json={"linha": 2, "coluna": 0}, headers=dono).status_code == 201
    # com a chave de verdade, a loja fechada não vende nem para o dono
    monkeypatch.setattr(config(), "stripe_secret_key", "sk_live_simulada")
    assert cliente.post("/loja/checkout", json={"linha": 2, "coluna": 0}, headers=dono).status_code == 403
    # aberta, todo mundo compra
    monkeypatch.setattr(servico_loja, "ABERTA", True)
    assert cliente.post("/loja/checkout", json={"linha": 2, "coluna": 0}, headers=ana).status_code == 201


def test_checkout_usa_o_preco_do_servidor_e_a_volta_do_site(cliente, stripe):
    sessoes, chamadas = stripe
    dono = _conta(cliente, "dono@x.com", dono=True)
    r = cliente.post("/loja/checkout", json={"linha": 4, "coluna": 0}, headers={**dono, "origin": "https://evil.example"})
    assert r.status_code == 201 and r.json()["client_secret"] == "cs_test_1_secret_x" and r.json()["chave"] == "pk_test_simulada"
    dados = chamadas[-1][2]
    assert dados["line_items[0][price_data][unit_amount]"] == str(servico_loja.PRECOS[4])
    assert dados["line_items[0][price_data][currency]"] == "brl" and dados["customer_email"] == "dono@x.com"
    assert dados["ui_mode"] == "embedded_page" and "success_url" not in dados and "cancel_url" not in dados
    assert dados["return_url"].startswith(config().site_url)   # origem desconhecida: volta para o site oficial
    with Sessao() as s:
        p = s.query(Pedido).one()
        assert (p.status, p.valor, p.teste, p.stripe_sessao) == ("aberto", servico_loja.PRECOS[4], True, "cs_test_1")
    assert cliente.post("/loja/checkout", json={"linha": 0, "coluna": 1}, headers=dono).status_code == 404   # mascote tirado


def test_aviso_da_stripe_entrega_uma_vez_so(cliente, stripe):
    sessoes, _ = stripe
    dono = _conta(cliente, "dono@x.com", dono=True)
    pedido = cliente.post("/loja/checkout", json={"linha": 1, "coluna": 0}, headers=dono).json()["pedido"]
    assert cliente.get(f"/loja/pedido/{pedido}", headers=dono).json()["status"] == "aberto"   # ainda não pagou
    assert _quantos("dono@x.com", 1, 0) == 0
    sessoes["cs_test_1"].update(payment_status="paid", status="complete")
    evento = {"type": "checkout.session.completed", "data": {"object": sessoes["cs_test_1"]}}
    assert _aviso(cliente, evento).status_code == 200
    assert _aviso(cliente, evento).status_code == 200   # a Stripe repete o aviso: não entrega de novo
    assert _quantos("dono@x.com", 1, 0) == 1
    r = cliente.get(f"/loja/pedido/{pedido}", headers=dono).json()
    assert (r["status"], r["linha"], r["coluna"], r["quantidade"]) == ("pago", 1, 0, 1)
    assert _quantos("dono@x.com", 1, 0) == 1


def test_volta_do_site_confere_na_stripe_sem_o_aviso(cliente, stripe):
    sessoes, _ = stripe
    dono = _conta(cliente, "dono@x.com", dono=True)
    pedido = cliente.post("/loja/checkout", json={"linha": 3, "coluna": 0}, headers=dono).json()["pedido"]
    sessoes["cs_test_1"].update(payment_status="paid", status="complete")
    assert cliente.get(f"/loja/pedido/{pedido}", headers=dono).json()["status"] == "pago"
    assert cliente.get(f"/loja/pedido/{pedido}", headers=dono).json()["quantidade"] == 1   # perguntar de novo não soma


def test_aviso_sem_assinatura_certa_e_recusado(cliente, stripe):
    sessoes, _ = stripe
    dono = _conta(cliente, "dono@x.com", dono=True)
    cliente.post("/loja/checkout", json={"linha": 1, "coluna": 0}, headers=dono)
    sessoes["cs_test_1"].update(payment_status="paid")
    evento = {"type": "checkout.session.completed", "data": {"object": sessoes["cs_test_1"]}}
    assert _aviso(cliente, evento, segredo="whsec_outro").status_code == 400
    assert _aviso(cliente, evento, hora=int(time.time()) - 3600).status_code == 400   # aviso velho (repetido por alguém)
    assert cliente.post("/pagamentos/stripe", content=b"{}", headers={"stripe-signature": ""}).status_code == 400
    assert _quantos("dono@x.com", 1, 0) == 0


def test_valor_diferente_nao_entrega_e_vencido_marca(cliente, stripe):
    sessoes, _ = stripe
    dono = _conta(cliente, "dono@x.com", dono=True)
    a = cliente.post("/loja/checkout", json={"linha": 1, "coluna": 0}, headers=dono).json()["pedido"]
    b = cliente.post("/loja/checkout", json={"linha": 1, "coluna": 1}, headers=dono).json()["pedido"]
    sessoes["cs_test_1"].update(payment_status="paid", amount_total=1)
    _aviso(cliente, {"type": "checkout.session.completed", "data": {"object": sessoes["cs_test_1"]}})
    assert cliente.get(f"/loja/pedido/{a}", headers=dono).json()["status"] == "aberto" and _quantos("dono@x.com", 1, 0) == 0
    sessoes["cs_test_2"].update(status="expired")
    _aviso(cliente, {"type": "checkout.session.expired", "data": {"object": sessoes["cs_test_2"]}})
    assert cliente.get(f"/loja/pedido/{b}", headers=dono).json()["status"] == "vencido"


def test_compra_gratis_bloqueada_e_pedido_de_outro_escondido(cliente, stripe, monkeypatch):
    monkeypatch.setattr(servico_loja, "ABERTA", True)
    ana = _conta(cliente)
    r = cliente.post("/loja/comprar", json={"linha": 0, "coluna": 0}, headers=ana)
    assert r.status_code == 403 and _quantos("ana@x.com", 0, 0) == 0   # com a Stripe ligada, nada sai de graça
    pedido = cliente.post("/loja/checkout", json={"linha": 0, "coluna": 0}, headers=ana).json()["pedido"]
    bia = _conta(cliente, "bia@x.com")
    assert cliente.get(f"/loja/pedido/{pedido}", headers=bia).status_code == 404


def test_conta_apagada_guarda_a_compra_sem_o_vinculo(cliente, stripe):
    sessoes, _ = stripe
    dono = _conta(cliente, "dono@x.com", dono=True)
    cliente.post("/loja/checkout", json={"linha": 1, "coluna": 0}, headers=dono)
    sessoes["cs_test_1"].update(payment_status="paid")
    _aviso(cliente, {"type": "checkout.session.completed", "data": {"object": sessoes["cs_test_1"]}})
    compras = cliente.get("/me/exportar", headers=dono).json()["compras_na_loja"]
    assert [(c["status"], c["valor_centavos"]) for c in compras] == [("pago", servico_loja.PRECOS[1])]
    assert cliente.request("DELETE", "/me", json={"senha": "Segredo#2026"}, headers=dono).status_code == 200
    with Sessao() as s:
        p = s.query(Pedido).one()
        assert p.usuario_id is None and p.email == "dono@x.com" and p.status == "pago"


def test_menor_de_idade_nao_compra(cliente, stripe, monkeypatch):
    monkeypatch.setattr(servico_loja, "ABERTA", True)
    corpo = {"nome": "Teen", "email": "teen@x.com", "senha": "Segredo#2026", "nascimento": "2012-01-10", "aceita_termos": True,
             "aceita_privacidade": True, "responsavel": {"nome": "Mae", "email": "mae@x.com", "autoriza": True}}
    r = cliente.post("/auth/cadastro", json=corpo)
    assert r.status_code == 201, r.text
    h = {"Authorization": f"Bearer {r.json()['token']}"}
    r = cliente.post("/loja/checkout", json={"linha": 0, "coluna": 0}, headers=h)
    assert r.status_code == 403 and "18 anos" in r.json()["detail"]



def _pagar(cliente, sessoes, dono, linha=1, coluna=0):
    pedido = cliente.post("/loja/checkout", json={"linha": linha, "coluna": coluna}, headers=dono).json()["pedido"]
    sid = f"cs_test_{len(sessoes)}"
    sessoes[sid].update(payment_status="paid", status="complete")
    _aviso(cliente, {"type": "checkout.session.completed", "data": {"object": sessoes[sid]}})
    return pedido, sessoes[sid]["payment_intent"]


def test_reembolso_tira_o_mascotinho_uma_vez_so(cliente, stripe):
    sessoes, _ = stripe
    dono = _conta(cliente, "dono@x.com", dono=True)
    a, pi_a = _pagar(cliente, sessoes, dono)
    b, _ = _pagar(cliente, sessoes, dono)   # dois do mesmo mascote
    assert _quantos("dono@x.com", 1, 0) == 2
    parcial = {"type": "charge.refunded", "data": {"object": {"payment_intent": pi_a, "amount": 459, "amount_refunded": 100, "refunded": False}}}
    _aviso(cliente, parcial)
    assert _quantos("dono@x.com", 1, 0) == 2   # reembolso parcial não tira
    total = {"type": "charge.refunded", "data": {"object": {"payment_intent": pi_a, "amount": 459, "amount_refunded": 459, "refunded": True}}}
    _aviso(cliente, total)
    _aviso(cliente, total)   # repetido
    assert _quantos("dono@x.com", 1, 0) == 1
    assert cliente.get(f"/loja/pedido/{a}", headers=dono).json()["status"] == "reembolsado"
    assert cliente.get(f"/loja/pedido/{b}", headers=dono).json()["status"] == "pago"


def test_contestacao_tira_e_a_ganha_devolve(cliente, stripe):
    sessoes, _ = stripe
    dono = _conta(cliente, "dono@x.com", dono=True)
    pedido, pi = _pagar(cliente, sessoes, dono, 2, 0)
    assert cliente.get("/loja/colecao", headers=dono).json()["escolhido"] == "2-0"
    _aviso(cliente, {"type": "charge.dispute.created", "data": {"object": {"payment_intent": pi}}})
    assert _quantos("dono@x.com", 2, 0) == 0
    assert cliente.get("/loja/colecao", headers=dono).json()["escolhido"] is None   # era o último: a conta deixa de mostrá-lo
    assert cliente.get(f"/loja/pedido/{pedido}", headers=dono).json()["status"] == "contestado"
    _aviso(cliente, {"type": "charge.dispute.closed", "data": {"object": {"payment_intent": pi, "status": "won"}}})
    assert _quantos("dono@x.com", 2, 0) == 1
    assert cliente.get(f"/loja/pedido/{pedido}", headers=dono).json()["status"] == "pago"


def test_pedidos_saem_depois_de_5_anos(cliente, stripe):
    from datetime import datetime, timedelta, timezone

    from app.servicos.conta import limpar_vencidos

    sessoes, _ = stripe
    dono = _conta(cliente, "dono@x.com", dono=True)
    _pagar(cliente, sessoes, dono)
    with Sessao() as s:
        limpar_vencidos(s, forcar=True)
        s.commit()
        assert s.query(Pedido).count() == 1
        s.query(Pedido).update({"criado_em": datetime.now(timezone.utc) - timedelta(days=5 * 365 + 3)})
        s.commit()
        limpar_vencidos(s, forcar=True)
        s.commit()
        assert s.query(Pedido).count() == 0


def test_lapis_nao_sai_de_graca_e_estado_da_loja(cliente, stripe, monkeypatch):
    ana = _conta(cliente)
    dono = _conta(cliente, "dono@x.com", dono=True)
    assert cliente.get("/loja/estado").json() == {"aberta": False}   # chave de teste: não é venda de verdade
    monkeypatch.setattr(servico_loja, "ABERTA", True)
    assert cliente.get("/loja/estado").json() == {"aberta": False}
    monkeypatch.setattr(config(), "stripe_secret_key", "sk_live_simulada")
    assert cliente.get("/loja/estado").json() == {"aberta": True}
    # com a Stripe ligada, o lápis só sai pago: o de graça recusa para todos, até o dono
    assert cliente.post("/loja/lapis", headers=ana).status_code == 403
    assert cliente.post("/loja/lapis", headers=dono).status_code == 403
    assert cliente.get("/loja/colecao", headers=ana).json()["pode_comprar"] is True   # aberta: compra pelo pagamento



def test_sem_chave_publicavel_nao_vende(cliente, stripe, monkeypatch):
    monkeypatch.setattr(config(), "stripe_publishable_key", "")
    dono = _conta(cliente, "dono@x.com", dono=True)
    assert cliente.get("/loja/colecao", headers=dono).json()["pode_comprar_mascote"] is False
    assert cliente.post("/loja/checkout", json={"linha": 0, "coluna": 0}, headers=dono).status_code == 403



def _lapis(email):
    with Sessao() as s:
        return s.query(Usuario.lapis).filter(Usuario.email == email).scalar()


def test_lapis_pago_entrega_uma_vez_e_reembolso_tira(cliente, stripe):
    sessoes, chamadas = stripe
    dono = _conta(cliente, "dono@x.com", dono=True)
    r = cliente.post("/loja/checkout-lapis", headers=dono)
    assert r.status_code == 201
    dados = chamadas[-1][2]
    assert dados["line_items[0][price_data][unit_amount]"] == str(servico_loja.PRECO_LAPIS)
    assert dados["line_items[0][price_data][product_data][name]"] == "Lápis de nome"
    pedido = r.json()["pedido"]
    assert cliente.get(f"/loja/pedido/{pedido}", headers=dono).json()["status"] == "aberto" and _lapis("dono@x.com") == 0
    sessoes["cs_test_1"].update(payment_status="paid", status="complete")
    evento = {"type": "checkout.session.completed", "data": {"object": sessoes["cs_test_1"]}}
    _aviso(cliente, evento)
    _aviso(cliente, evento)   # repetido
    assert _lapis("dono@x.com") == 1
    p = cliente.get(f"/loja/pedido/{pedido}", headers=dono).json()
    assert (p["status"], p["item"], p["linha"], p["quantidade"]) == ("pago", "lapis", None, 1)
    assert cliente.get("/loja/colecao", headers=dono).json()["lapis"] == 1
    reembolso = {"type": "charge.refunded", "data": {"object": {"payment_intent": "pi_test_1", "amount": 1089, "amount_refunded": 1089, "refunded": True}}}
    _aviso(cliente, reembolso)
    assert _lapis("dono@x.com") == 0
    _aviso(cliente, reembolso)
    assert _lapis("dono@x.com") == 0   # não fica negativo
    compras = cliente.get("/me/exportar", headers=dono).json()["compras_na_loja"]
    assert [(c["item"], c["status"]) for c in compras] == [("lapis", "reembolsado")]


def test_lapis_fechado_e_menor_de_idade(cliente, stripe, monkeypatch):
    ana = _conta(cliente)
    assert cliente.post("/loja/checkout-lapis", headers=ana).status_code == 403   # loja fechada
    monkeypatch.setattr(servico_loja, "ABERTA", True)
    corpo = {"nome": "Teen", "email": "teen@x.com", "senha": "Segredo#2026", "nascimento": "2012-01-10", "aceita_termos": True,
             "aceita_privacidade": True, "responsavel": {"nome": "Mae", "email": "mae@x.com", "autoriza": True}}
    h = {"Authorization": f"Bearer {cliente.post('/auth/cadastro', json=corpo).json()['token']}"}
    r = cliente.post("/loja/checkout-lapis", headers=h)
    assert r.status_code == 403 and "18 anos" in r.json()["detail"]
