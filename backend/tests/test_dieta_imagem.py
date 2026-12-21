"""A imagem do prato na Dieta: pede login, fica desligada sem a chave e devolve só fotos da Pexels, com o crédito."""
import os

os.environ["DATABASE_URL"] = "sqlite://"  # memória; precisa vir antes de importar o app

import httpx
import pytest
from fastapi.testclient import TestClient

from app.banco import Base, engine
from app.config import config
from app.main import app
from app.servicos import imagem_prato


@pytest.fixture()
def cliente(monkeypatch):
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    imagem_prato._GUARDADAS.clear()
    pedidos = []

    def falso_get(url, params=None, headers=None, timeout=None):
        pedidos.append(params)
        corpo = {"photos": [
            {"src": {"medium": "https://images.pexels.com/photos/1/prato.jpeg"}, "photographer": "Ana", "url": "https://www.pexels.com/photo/1/"},
            {"src": {"medium": "https://outro.site/foto.jpg"}, "photographer": "X", "url": "https://outro.site"},
        ]}
        return httpx.Response(200, json=corpo, request=httpx.Request("GET", url))

    monkeypatch.setattr(imagem_prato.httpx, "get", falso_get)
    c = TestClient(app)
    c.pedidos = pedidos
    return c


def conta(c):
    r = c.post("/auth/cadastro", json={"nome": "Ana", "email": "ana@exemplo.com", "senha": "Segredo#2026", "nascimento": "1995-04-10", "aceita_termos": True, "aceita_privacidade": True}).json()
    return {"Authorization": f"Bearer {r['token']}"}


def test_pede_login(cliente):
    assert cliente.get("/dieta/imagem", params={"alimentos": ["Arroz"]}).status_code == 401


def test_sem_chave_fica_desligada(cliente, monkeypatch):
    monkeypatch.setattr(config(), "pexels_chave", "")
    r = cliente.get("/dieta/imagem", params={"alimentos": ["Arroz"]}, headers=conta(cliente))
    assert r.status_code == 503
    assert not cliente.pedidos


def test_busca_com_palavras_limpas_e_so_fotos_da_pexels(cliente, monkeypatch):
    monkeypatch.setattr(config(), "pexels_chave", "chave-de-teste")
    h = conta(cliente)
    r = cliente.get("/dieta/imagem", params={"alimentos": ["Arroz, tipo 1, cozido", "Feijão, carioca, cozido", "Frango, peito, sem pele, grelhado"]}, headers=h)
    assert r.status_code == 200
    assert r.json()["itens"] == [{"url": "https://images.pexels.com/photos/1/prato.jpeg", "autor": "Ana", "link": "https://www.pexels.com/photo/1/"}]
    assert cliente.pedidos[0]["query"].startswith("arroz feijão frango")
    # a mesma refeição de novo não gasta outra busca
    cliente.get("/dieta/imagem", params={"alimentos": ["Arroz, tipo 1, cozido", "Feijão, carioca, cozido", "Frango, peito, sem pele, grelhado"]}, headers=h)
    assert len(cliente.pedidos) == 1


def test_erro_da_pexels_vira_502(cliente, monkeypatch):
    monkeypatch.setattr(config(), "pexels_chave", "chave-de-teste")

    def quebrado(*a, **k):
        raise httpx.ConnectError("fora do ar")

    monkeypatch.setattr(imagem_prato.httpx, "get", quebrado)
    r = cliente.get("/dieta/imagem", params={"alimentos": ["Banana"]}, headers=conta(cliente))
    assert r.status_code == 502
