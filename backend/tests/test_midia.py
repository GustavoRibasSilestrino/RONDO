import os

os.environ["DATABASE_URL"] = "sqlite://"  # memória; precisa vir antes de importar o app

import httpx
import pytest
from fastapi.testclient import TestClient

from app.banco import Base, engine
from app.config import config
from app.main import app
from app.servicos import midia as servico

STORAGE = "https://x.supabase.co"


@pytest.fixture()
def cliente(monkeypatch):
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    monkeypatch.setattr(config(), "supabase_url", STORAGE)
    monkeypatch.setattr(config(), "supabase_service_key", "chave")
    chamadas = []

    def falso_post(url, headers=None, json=None, timeout=None):
        chamadas.append(("POST", url, headers))
        if "/object/list/" in url:   # o que há na pasta da pessoa
            return httpx.Response(200, json=[{"name": "f" * 32 + ".jpg"}], request=httpx.Request("POST", url))
        return httpx.Response(200, json={"url": "/object/upload/sign/midia/" + url.split("/midia/")[1] + "?token=abc"}, request=httpx.Request("POST", url))

    def falso_request(metodo, url, headers=None, json=None, timeout=None):
        chamadas.append((metodo, url, json))
        return httpx.Response(200, json=[], request=httpx.Request(metodo, url))

    monkeypatch.setattr(servico.httpx, "post", falso_post)
    monkeypatch.setattr(servico.httpx, "request", falso_request)
    c = TestClient(app)
    c.chamadas = chamadas
    return c


def conta(c, email, nome):
    r = c.post("/auth/cadastro", json={"nome": nome, "email": email, "senha": "Segredo#2026", "nascimento": "1995-04-10", "aceita_termos": True, "aceita_privacidade": True}).json()
    return {"Authorization": f"Bearer {r['token']}"}


def test_upload_exige_login_e_devolve_endereco_assinado(cliente):
    assert cliente.post("/midia/upload", json={"tipo": "imagem", "ext": "jpg"}).status_code == 401
    a = conta(cliente, "ana@x.com", "Ana")
    r = cliente.post("/midia/upload", json={"tipo": "imagem", "ext": "JPG"}, headers=a)
    assert r.status_code == 200
    j = r.json()
    assert j["url_envio"].startswith(f"{STORAGE}/storage/v1/object/upload/sign/midia/1/") and "token=abc" in j["url_envio"]
    assert j["url"].startswith(f"{STORAGE}/storage/v1/object/public/midia/1/") and j["url"].endswith(".jpg")
    assert cliente.post("/midia/upload", json={"tipo": "imagem", "ext": "exe"}, headers=a).status_code == 422


def test_sem_storage_configurado(cliente, monkeypatch):
    monkeypatch.setattr(config(), "supabase_url", "")
    a = conta(cliente, "ana@x.com", "Ana")
    assert cliente.post("/midia/upload", json={"tipo": "imagem", "ext": "jpg"}, headers=a).status_code == 503


def test_foto_aparece_para_outra_pessoa_e_so_aceita_url_propria(cliente):
    a, b = conta(cliente, "ana@x.com", "Ana"), conta(cliente, "bia@x.com", "Bia")
    url = cliente.post("/midia/upload", json={"tipo": "imagem", "ext": "jpg"}, headers=a).json()["url"]
    m = {"id": "m1", "tipo": "imagem", "largura": 800, "altura": 600, "url": url, "extra": "lixo"}
    p = cliente.post("/social/posts", json={"texto": "foto", "midia": [m]}, headers=a)
    assert p.status_code == 201
    visto = cliente.get("/social/feed", headers=b).json()["itens"][0]
    assert visto["midia"] == [{"id": "m1", "tipo": "imagem", "largura": 800, "altura": 600, "url": url}]   # campo extra descartado

    # link externo, ou arquivo de outra pessoa, não vale
    assert cliente.post("/social/posts", json={"texto": "x", "midia": [{**m, "url": "https://evil.com/a.jpg"}]}, headers=a).status_code == 422
    assert cliente.post("/social/posts", json={"texto": "x", "midia": [m]}, headers=b).status_code == 422
    assert cliente.post("/social/posts", json={"texto": "x", "midia": [{"id": "m", "tipo": "pdf"}]}, headers=a).status_code == 422

    # apagar o post apaga o arquivo no Storage
    assert cliente.delete(f"/social/posts/{visto['id']}", headers=a).status_code == 200
    apagou = [c for c in cliente.chamadas if c[0] == "DELETE"]
    assert apagou and apagou[0][2] == {"prefixes": [url.split("/public/midia/")[1]]}


def test_endereco_de_midia_nao_aceita_pasta_de_outra_pessoa(cliente):
    """Antes bastava começar com `.../<seu id>/`: `../` levava para a pasta de outra pessoa."""
    a = conta(cliente, "ana@x.com", "Ana")
    url = cliente.post("/midia/upload", json={"tipo": "imagem", "ext": "jpg"}, headers=a).json()["url"]
    base = url.rsplit("/", 1)[0]   # .../public/midia/1
    nome = url.rsplit("/", 1)[1]
    ruins = [
        f"{base}/../2/{nome}", f"{base}/%2e%2e/2/{nome}", f"{base}/x/../{nome}", f"{base}/{nome}\n", f"{base}/{nome}?x=1",
        f"{base}//{nome}", f"{base}/{nome[:-4]}.svg", f"{base}0/{nome}",
    ]
    for ruim in ruins:
        m = {"id": "m1", "tipo": "imagem", "url": ruim}
        assert cliente.post("/social/posts", json={"texto": "x", "midia": [m]}, headers=a).status_code == 422, ruim
        if not ruim.endswith("\n"):   # no perfil o espaço e a quebra de linha das pontas são tirados antes
            assert cliente.patch("/me/perfil", json={"foto": ruim}, headers=a).status_code == 422, ruim
    # o endereço certo continua valendo
    assert cliente.patch("/me/perfil", json={"foto": url}, headers=a).status_code == 200


def test_capa_do_perfil_aparece_para_os_outros_e_so_aceita_url_propria(cliente):
    """A capa do perfil (2026-11-26): fica no perfil público, só aceita arquivo da pasta da própria pessoa, e a trocada ou
    removida é apagada do Storage."""
    a, b = conta(cliente, "ana@x.com", "Ana"), conta(cliente, "bia@x.com", "Bia")
    url = cliente.post("/midia/upload", json={"tipo": "imagem", "ext": "jpg"}, headers=a).json()["url"]
    eu = cliente.patch("/me/perfil", json={"capa": url}, headers=a)
    assert eu.status_code == 200 and eu.json()["capa"] == url
    assert cliente.get("/auth/eu", headers=a).json()["capa"] == url
    id_a = cliente.get("/pessoas", params={"q": "Ana"}, headers=b).json()["itens"][0]["id"]
    assert cliente.get(f"/pessoas/{id_a}", headers=b).json()["capa"] == url

    # endereço de fora, ou arquivo de outra pessoa, não vale
    assert cliente.patch("/me/perfil", json={"capa": "https://evil.com/a.jpg"}, headers=a).status_code == 422
    assert cliente.patch("/me/perfil", json={"capa": url}, headers=b).status_code == 422
    # mudar outra coisa não mexe na capa
    assert cliente.patch("/me/perfil", json={"bio": "oi"}, headers=a).json()["capa"] == url

    # tirar a capa (volta o cinza) apaga o arquivo
    assert cliente.patch("/me/perfil", json={"capa": None}, headers=a).json()["capa"] is None
    apagou = [c for c in cliente.chamadas if c[0] == "DELETE"]
    assert apagou and apagou[-1][2] == {"prefixes": [url.split("/public/midia/")[1]]}


def test_foto_de_capa_do_clube_e_do_desafio(cliente):
    """A foto de capa (2026-12-04): quem cria um clube ou um desafio pode pôr uma foto; só vale arquivo da pasta de quem cria;
    os outros veem; apagar o clube ou o desafio apaga o arquivo. Sem foto, tudo como antes."""
    from datetime import date, timedelta

    a, b = conta(cliente, "ana@x.com", "Ana"), conta(cliente, "bia@x.com", "Bia")
    url_clube = cliente.post("/midia/upload", json={"tipo": "imagem", "ext": "jpg"}, headers=a).json()["url"]
    url_desafio = cliente.post("/midia/upload", json={"tipo": "imagem", "ext": "gif"}, headers=a).json()["url"]
    amanha = (date.today() + timedelta(days=1)).isoformat()
    fim = (date.today() + timedelta(days=8)).isoformat()

    # sem foto: nulo
    sem = cliente.post("/clubes", json={"nome": "Sem foto"}, headers=a)
    assert sem.status_code == 201 and sem.json()["foto"] is None

    # com foto: guarda e mostra para os outros
    clube = cliente.post("/clubes", json={"nome": "Corrida da praça", "foto": url_clube}, headers=a)
    assert clube.status_code == 201 and clube.json()["foto"] == url_clube
    assert cliente.get(f"/clubes/{clube.json()['id']}", headers=b).json()["foto"] == url_clube
    desafio = cliente.post("/desafios", json={"titulo": "30 dias", "inicio": amanha, "fim": fim, "foto": url_desafio}, headers=a)
    assert desafio.status_code == 201 and desafio.json()["foto"] == url_desafio
    assert cliente.get(f"/desafios/{desafio.json()['id']}", headers=b).json()["foto"] == url_desafio

    # endereço de fora, ou arquivo de outra pessoa, não vale
    assert cliente.post("/clubes", json={"nome": "De fora", "foto": "https://evil.com/a.jpg"}, headers=a).status_code == 422
    assert cliente.post("/clubes", json={"nome": "De outra", "foto": url_clube}, headers=b).status_code == 422
    assert cliente.post("/desafios", json={"titulo": "De outra", "inicio": amanha, "fim": fim, "foto": url_desafio}, headers=b).status_code == 422

    # apagar leva o arquivo junto
    assert cliente.delete(f"/clubes/{clube.json()['id']}", headers=a).status_code == 200
    assert cliente.delete(f"/desafios/{desafio.json()['id']}", headers=a).status_code == 200
    apagados = [c[2]["prefixes"][0] for c in cliente.chamadas if c[0] == "DELETE"]
    assert url_clube.split("/public/midia/")[1] in apagados and url_desafio.split("/public/midia/")[1] in apagados


def test_capa_do_treino_trocada_sai_do_storage(cliente):
    """A foto de capa de um treino (2026-12-26): trocar ou tirar apaga a antiga; excluir o treino não (dá para desfazer)."""
    a, b = conta(cliente, "ana@x.com", "Ana"), conta(cliente, "bia@x.com", "Bia")
    subir = lambda h: cliente.post("/midia/upload", json={"tipo": "imagem", "ext": "jpg"}, headers=h).json()["url"]
    um, dois, da_bia = subir(a), subir(a), subir(b)
    salvar = lambda rotinas: cliente.put("/me/dados", json={"itens": {"rotinasProprias": rotinas}}, headers=a).status_code
    apagados = lambda: [p for c in cliente.chamadas if c[0] == "DELETE" for p in c[2]["prefixes"]]
    caminho = lambda url: url.split("/public/midia/")[1]
    assert salvar([{"id": "p1", "foto": um}, {"id": "p2"}]) == 200 and apagados() == []
    assert salvar([{"id": "p1", "foto": dois}, {"id": "p2"}]) == 200 and apagados() == [caminho(um)]
    assert salvar([{"id": "p2"}]) == 200 and apagados() == [caminho(um)]          # excluiu o treino: a foto espera um desfazer
    # o endereço vem do app: apontar para o arquivo de outra pessoa e trocar não apaga o arquivo dela
    assert salvar([{"id": "p1", "foto": da_bia}]) == 200 and salvar([{"id": "p1"}]) == 200
    assert caminho(da_bia) not in apagados()
    # apagar a conta limpa a pasta inteira
    assert cliente.request("DELETE", "/me", json={"senha": "Segredo#2026"}, headers=a).status_code == 200
    assert "1/" + "f" * 32 + ".jpg" in apagados()
