"""Trocar o e-mail da conta (desde 2026-12-01): senha (e 2FA, se ligada) para pedir, código no e-mail novo, aviso no antigo e o
"Proteger minha conta" do aviso devolvendo a conta ao e-mail de antes."""
import os

os.environ["DATABASE_URL"] = "sqlite://"  # memória; precisa vir antes de importar o app

import re

import pytest
from fastapi.testclient import TestClient

from app.banco import Base, Sessao, engine
from app.main import app
from app.modelos import TrocaEmail, Usuario
from app.servicos import avisos_conta
from app.servicos import dois_fatores as d2f

SENHA = "Segredo#2026"


@pytest.fixture()
def cliente():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    return TestClient(app)


@pytest.fixture()
def caixa(monkeypatch):
    enviados = []
    pegar = lambda para, assunto, texto, html=None: enviados.append((para, assunto, texto, html))
    monkeypatch.setattr("app.servicos.avisos_conta.enviar", pegar)
    monkeypatch.setattr("app.rotas.auth.enviar", pegar)
    return enviados


def _conta(cliente, email="ana@x.com"):
    r = cliente.post("/auth/cadastro", json={"nome": email.split("@")[0].title(), "email": email, "senha": SENHA, "nascimento": "1995-04-10",
                                             "aceita_termos": True, "aceita_privacidade": True})
    assert r.status_code == 201
    return {"Authorization": f"Bearer {r.json()['token']}"}


def _codigo(caixa, para):
    texto = next(t for p, a, t, h in reversed(caixa) if p == para and "novo e-mail" in a)
    return re.search(r"Seu código é: (\d{6})", texto).group(1)


def test_troca_o_email_com_codigo_e_avisa_o_antigo(cliente, caixa):
    h = _conta(cliente)
    assert cliente.post("/auth/email/pedir", json={"novo": "Ana.Nova@X.com", "senha": SENHA}, headers=h).status_code == 200
    codigo = _codigo(caixa, "ana.nova@x.com")   # o código vai para o e-mail NOVO, em minúsculas
    errado = "000000" if codigo != "000000" else "111111"
    assert cliente.post("/auth/email/confirmar", json={"codigo": errado}, headers=h).status_code == 400
    r = cliente.post("/auth/email/confirmar", json={"codigo": codigo}, headers=h)
    assert r.status_code == 200 and r.json() == {"email": "ana.nova@x.com"}
    assert cliente.get("/auth/eu", headers=h).json()["email"] == "ana.nova@x.com"   # a sessão continua valendo
    aviso = [(p, a) for p, a, t, html in caixa if "alterado" in a]
    assert aviso == [("ana@x.com", "O e-mail da sua conta RONDO foi alterado")]   # o aviso vai para o ANTIGO
    assert cliente.post("/auth/email/confirmar", json={"codigo": codigo}, headers=h).status_code == 400   # uso único
    # entra com o e-mail novo; o antigo não entra mais
    assert cliente.post("/auth/login", json={"email": "ana.nova@x.com", "senha": SENHA}).status_code == 200
    assert cliente.post("/auth/login", json={"email": "ana@x.com", "senha": SENHA}).status_code == 401


def test_pedido_recusa_senha_errada_email_igual_e_email_de_outra_conta(cliente, caixa):
    h = _conta(cliente)
    _conta(cliente, "bia@x.com")
    r = cliente.post("/auth/email/pedir", json={"novo": "nova@x.com", "senha": "errada"}, headers=h)
    assert r.status_code == 400   # 400, não 401: não derruba a sessão no app
    assert cliente.post("/auth/email/pedir", json={"novo": "ana@x.com", "senha": SENHA}, headers=h).status_code == 422
    assert cliente.post("/auth/email/pedir", json={"novo": "bia@x.com", "senha": SENHA}, headers=h).status_code == 409
    assert not [c for c in caixa if "novo e-mail" in c[1]]   # nenhum código saiu
    assert cliente.post("/auth/email/confirmar", json={"codigo": "123456"}, headers=h).status_code == 400   # sem pedido


def test_com_2fa_pede_o_codigo_do_aplicativo(cliente, caixa):
    h = _conta(cliente)
    segredo = cliente.post("/auth/2fa/iniciar", json={"senha": SENHA}, headers=h).json()["segredo"]
    agora = d2f._codigo(segredo, d2f.passo_atual())
    assert cliente.post("/auth/2fa/ativar", json={"codigo": agora}, headers=h).status_code == 200
    r = cliente.post("/auth/email/pedir", json={"novo": "nova@x.com", "senha": SENHA}, headers=h)
    assert r.status_code == 400 and r.json()["detail"]["dois_fatores"] is True
    proximo = d2f._codigo(segredo, d2f.passo_atual() + 1)
    assert cliente.post("/auth/email/pedir", json={"novo": "nova@x.com", "senha": SENHA, "codigo": proximo}, headers=h).status_code == 200


def test_codigo_morre_depois_de_5_erros_e_so_vale_o_ultimo_pedido(cliente, caixa):
    h = _conta(cliente)
    cliente.post("/auth/email/pedir", json={"novo": "um@x.com", "senha": SENHA}, headers=h)
    primeiro = _codigo(caixa, "um@x.com")
    cliente.post("/auth/email/pedir", json={"novo": "dois@x.com", "senha": SENHA}, headers=h)
    assert cliente.post("/auth/email/confirmar", json={"codigo": primeiro}, headers=h).status_code == 400 or primeiro == _codigo(caixa, "dois@x.com")
    segundo = _codigo(caixa, "dois@x.com")
    errado = "000000" if segundo != "000000" else "111111"
    for _ in range(5):
        cliente.post("/auth/email/confirmar", json={"codigo": errado}, headers=h)
    assert cliente.post("/auth/email/confirmar", json={"codigo": segundo}, headers=h).status_code == 400   # morreu


def test_proteger_desfaz_a_troca(cliente, caixa):
    h = _conta(cliente)
    cliente.post("/auth/email/pedir", json={"novo": "invasor@x.com", "senha": SENHA}, headers=h)
    cliente.post("/auth/email/confirmar", json={"codigo": _codigo(caixa, "invasor@x.com")}, headers=h)
    with Sessao() as s:
        u = s.query(Usuario).one()
        token = avisos_conta.token_proteger(u)
    assert cliente.post("/auth/proteger", json={"token": token}).status_code == 200
    with Sessao() as s:
        u = s.query(Usuario).one()
        assert (u.email, u.email_anterior) == ("ana@x.com", None)
    assert cliente.get("/auth/eu", headers=h).status_code == 401   # todos os aparelhos saíram


def test_apagar_conta_leva_os_pedidos(cliente, caixa):
    h = _conta(cliente)
    cliente.post("/auth/email/pedir", json={"novo": "nova@x.com", "senha": SENHA}, headers=h)
    assert cliente.request("DELETE", "/me", json={"senha": SENHA}, headers=h).status_code == 200
    with Sessao() as s:
        assert s.query(TrocaEmail).count() == 0
