"""A senha nova (desde 2026-11-30): pelo menos 10 caracteres, uma letra maiúscula, um número e um símbolo, no cadastro, na
troca da senha e em "Esqueci a senha". A senha de quem entra não é conferida (contas antigas podem ter senha mais simples)."""
import os

os.environ["DATABASE_URL"] = "sqlite://"  # memória; precisa vir antes de importar o app

import pytest
from fastapi.testclient import TestClient

from app.banco import Base, engine
from app.esquemas import AVISO_SENHA
from app.main import app

FRACAS = ["Curta#1", "semmaiuscula#2026", "SemNumero#Forte", "SemSimbolo2026", "SOMENTE MAIUSCULA 1"]


@pytest.fixture()
def cliente():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    return TestClient(app)


def _cadastro(senha, email="ana@x.com"):
    return {"nome": "Ana", "email": email, "senha": senha, "nascimento": "1995-04-10", "aceita_termos": True, "aceita_privacidade": True}


@pytest.mark.parametrize("senha", FRACAS)
def test_cadastro_recusa_senha_fraca(cliente, senha):
    r = cliente.post("/auth/cadastro", json=_cadastro(senha))
    assert r.status_code == 422 and AVISO_SENHA in str(r.json())


def test_cadastro_e_troca_com_senha_forte(cliente):
    r = cliente.post("/auth/cadastro", json=_cadastro("Forte!Ok#2026"))
    assert r.status_code == 201
    h = {"Authorization": f"Bearer {r.json()['token']}"}
    assert cliente.post("/auth/senha", json={"atual": "Forte!Ok#2026", "nova": "fraquinha"}, headers=h).status_code == 422
    assert cliente.post("/auth/senha", json={"atual": "Forte!Ok#2026", "nova": "Outra-Senha-9"}, headers=h).status_code == 200


def test_redefinir_recusa_senha_fraca(cliente):
    r = cliente.post("/auth/redefinir-senha", json={"email": "ana@x.com", "codigo": "123456", "nova": "fraquinha1"})
    assert r.status_code == 422 and AVISO_SENHA in str(r.json())
