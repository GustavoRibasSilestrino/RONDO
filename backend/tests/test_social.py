import os

os.environ["DATABASE_URL"] = "sqlite://"  # memória; precisa vir antes de importar o app

from datetime import date

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import update

from app.banco import Base, Sessao, engine
from app.main import app
from app.modelos import PontosSemana


@pytest.fixture()
def cliente():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    return TestClient(app)


def conta(cliente, email, nome):
    r = cliente.post("/auth/cadastro", json={"nome": nome, "email": email, "senha": "Segredo#2026", "nascimento": "1995-04-10", "aceita_termos": True, "aceita_privacidade": True}).json()
    h = {"Authorization": f"Bearer {r['token']}"}
    return h, cliente.get("/auth/eu", headers=h).json()["email"]


def duas(cliente):
    a, _ = conta(cliente, "ana@x.com", "Ana")
    b, _ = conta(cliente, "bia@x.com", "Bia")
    ids = {}
    for nome, h in (("a", a), ("b", b)):
        ids[nome] = cliente.get("/social/resumo", headers=h).status_code
    return a, b


def id_de(cliente, h, nome):
    """O id da pessoa, achado pela busca vista por outra conta."""
    r = cliente.get("/pessoas", params={"q": nome}, headers=h).json()["itens"]
    return r[0]["id"]


def test_exige_login(cliente):
    for rota in ("/social/feed", "/social/resumo", "/social/notificacoes", "/clubes", "/pessoas"):
        assert cliente.get(rota).status_code == 401
    assert cliente.post("/social/posts", json={"texto": "oi"}).status_code == 401


def test_post_aparece_para_outra_pessoa_e_conta_vem_do_banco(cliente):
    a, b = duas(cliente)
    r = cliente.post("/social/posts", json={"texto": "  Treino de pernas  ", "destaque": "Recorde: 100 kg"}, headers=a)
    assert r.status_code == 201
    p = r.json()
    assert p["texto"] == "Treino de pernas" and p["meu"] is True and p["cheers"] == 0 and p["autor"]["nome"] == "Ana"
    assert "email" not in p["autor"]

    feed = cliente.get("/social/feed", headers=b).json()
    assert [x["id"] for x in feed["itens"]] == [p["id"]] and feed["itens"][0]["meu"] is False

    # curtir é idempotente e a contagem vem do banco
    assert cliente.put(f"/social/posts/{p['id']}/curtida", headers=b).json()["cheers"] == 1
    assert cliente.put(f"/social/posts/{p['id']}/curtida", headers=b).json()["cheers"] == 1
    assert cliente.get("/social/feed", headers=a).json()["itens"][0]["cheers"] == 1
    assert cliente.get("/social/feed", headers=a).json()["itens"][0]["curtiu"] is False
    assert cliente.delete(f"/social/posts/{p['id']}/curtida", headers=b).json()["cheers"] == 0

    c = cliente.post(f"/social/posts/{p['id']}/comentarios", json={"texto": "Boa!"}, headers=b)
    assert c.status_code == 201 and c.json()["autor"]["nome"] == "Bia"
    assert cliente.get("/social/feed", headers=a).json()["itens"][0]["comentarios"] == 1
    assert [x["texto"] for x in cliente.get(f"/social/posts/{p['id']}/comentarios", headers=a).json()["itens"]] == ["Boa!"]
    assert cliente.post(f"/social/posts/{p['id']}/comentarios", json={"texto": "   "}, headers=b).status_code == 422


def test_so_o_autor_apaga(cliente):
    a, b = duas(cliente)
    p = cliente.post("/social/posts", json={"texto": "meu"}, headers=a).json()
    c = cliente.post(f"/social/posts/{p['id']}/comentarios", json={"texto": "oi"}, headers=b).json()
    assert cliente.delete(f"/social/posts/{p['id']}", headers=b).status_code == 403
    assert cliente.delete(f"/social/comentarios/{c['id']}", headers=a).status_code == 403   # nem o dono do post apaga comentário alheio
    assert cliente.delete(f"/social/comentarios/{c['id']}", headers=b).status_code == 200
    cliente.put(f"/social/posts/{p['id']}/curtida", headers=b)
    assert cliente.delete(f"/social/posts/{p['id']}", headers=a).status_code == 200
    assert cliente.get("/social/feed", headers=b).json()["itens"] == []
    assert cliente.get("/social/notificacoes", headers=a).json()["itens"] == []   # as notificações do post somem junto
    assert cliente.delete(f"/social/posts/{p['id']}", headers=a).status_code == 404


def test_validacao_de_post(cliente):
    a, _ = duas(cliente)
    assert cliente.post("/social/posts", json={"texto": "   "}, headers=a).status_code == 422
    assert cliente.post("/social/posts", json={"texto": "x" * 601}, headers=a).status_code == 422
    assert cliente.post("/social/posts", json={"texto": "oi", "clube_id": 999}, headers=a).status_code == 404


def test_treino_na_publicacao(cliente):
    a, b = duas(cliente)
    # só o treino, sem texto nem foto, já é uma publicação; o campo desconhecido não é guardado
    r = cliente.post("/social/posts", json={"treino": {"nome": "Pernas", "minutos": 48, "exercicios": ["fora"]}}, headers=a)
    assert r.status_code == 201
    assert cliente.get("/social/feed", headers=b).json()["itens"][0]["treino"] == {"nome": "Pernas", "minutos": 48}
    # sem treino, o campo vem vazio
    assert cliente.post("/social/posts", json={"texto": "oi"}, headers=a).json()["treino"] is None
    for ruim in ({"nome": "", "minutos": 1}, {"nome": "x" * 61, "minutos": 1}, {"nome": "Pernas", "minutos": -1}, {"nome": "Pernas"}):
        assert cliente.post("/social/posts", json={"treino": ruim}, headers=a).status_code == 422
    # a política de palavras vale também para o nome do treino
    assert cliente.post("/social/posts", json={"treino": {"nome": "idiota", "minutos": 1}}, headers=a).status_code == 422
    # e sai na exportação da conta
    assert [p["treino"]["nome"] for p in cliente.get("/me/exportar", headers=a).json()["publicacoes"] if p["treino"]] == ["Pernas"]


def test_mandar_treino_para_uma_pessoa(cliente):
    a, b = duas(cliente)
    ia, ib = id_de(cliente, b, "Ana"), id_de(cliente, a, "Bia")
    treino = {"nome": "Costas", "minutos": 50}
    assert cliente.post(f"/pessoas/{ib}/treino", json=treino, headers=a).status_code == 200
    n = cliente.get("/social/notificacoes", headers=b).json()["itens"][0]
    assert n["tipo"] == "treino" and n["treino"] == treino and n["ator"]["nome"] == "Ana" and n["texto"].startswith("Ana concluiu um treino")
    assert cliente.get("/social/resumo", headers=b).json()["nao_lidas"] == 1
    # para si, para quem não existe, nome que a política não aceita
    assert cliente.post(f"/pessoas/{ia}/treino", json=treino, headers=a).status_code == 422
    assert cliente.post("/pessoas/999/treino", json=treino, headers=a).status_code == 404
    assert cliente.post(f"/pessoas/{ib}/treino", json={"nome": "idiota", "minutos": 1}, headers=a).status_code == 422
    # o limite do dia
    for _ in range(29):
        assert cliente.post(f"/pessoas/{ib}/treino", json=treino, headers=a).status_code == 200
    assert cliente.post(f"/pessoas/{ib}/treino", json=treino, headers=a).status_code == 429
    # quem bloqueou não recebe
    assert cliente.put(f"/bloqueios/{ia}", headers=b).status_code == 200
    assert cliente.post(f"/pessoas/{ib}/treino", json=treino, headers=a).status_code == 404


def test_busca_entre_seguidores_e_seguindo(cliente):
    a, b = duas(cliente)
    c, _ = conta(cliente, "caua@x.com", "Cauã Souza")
    ia = id_de(cliente, b, "Ana")
    for h in (b, c):
        assert cliente.put(f"/pessoas/{ia}/seguir", headers=h).status_code == 200
    nomes = lambda rota, q: [p["nome"] for p in cliente.get(f"/pessoas/{ia}/{rota}", params={"q": q}, headers=a).json()["itens"]]
    assert sorted(nomes("seguidores", "")) == ["Bia", "Cauã Souza"]
    assert nomes("seguidores", "caua") == ["Cauã Souza"] and nomes("seguidores", "SOUZA ca") == ["Cauã Souza"]
    assert nomes("seguidores", "zé") == [] and nomes("seguindo", "bia") == []


def test_ranking_da_semana(cliente):
    a, b = duas(cliente)
    c, _ = conta(cliente, "caio@x.com", "Caio")
    ib = id_de(cliente, a, "Bia")
    pontuar = lambda h, n: cliente.put("/me/dados", json={"itens": {"agua": {}}, "pontos_semana": n}, headers=h).status_code
    ver = lambda h: [(x["pessoa"]["nome"], x["pontos"]) for x in cliente.get("/social/ranking", headers=h).json()["itens"]]
    assert ver(a) == [("Ana", 0)]
    assert pontuar(a, 20) == 200 and pontuar(b, 45) == 200 and pontuar(c, 60) == 200
    assert ver(a) == [("Ana", 20)]                                  # só quem a pessoa segue entra
    cliente.put(f"/pessoas/{ib}/seguir", headers=a)
    assert ver(a) == [("Bia", 45), ("Ana", 20)] and ver(b) == [("Bia", 45)]
    # quem a pessoa segue entra sozinho, mesmo sem ter pontuado, e os pontos de outra semana não valem nesta
    cliente.put(f"/pessoas/{id_de(cliente, a, 'Caio')}/seguir", headers=a)
    with Sessao() as s:
        s.execute(update(PontosSemana).where(PontosSemana.pontos == 60).values(semana=date(2026, 1, 5)))
        s.commit()
    assert ver(a) == [("Bia", 45), ("Ana", 20), ("Caio", 0)]
    cliente.delete(f"/pessoas/{id_de(cliente, a, 'Caio')}/seguir", headers=a)
    # sem o campo não muda; com zero fica no fim; e ninguém passa do que dá para somar na semana
    assert cliente.put("/me/dados", json={"itens": {"agua": {}}}, headers=b).status_code == 200 and ver(b) == [("Bia", 45)]
    assert pontuar(b, 0) == 200 and ver(a) == [("Ana", 20), ("Bia", 0)]
    assert pontuar(b, 1000) == 200 and ver(b)[0][1] <= 455
    assert [x["pontos"] for x in cliente.get("/me/exportar", headers=a).json()["pontos_da_semana"]] == [20]
    # quem desligou "Aparecer no ranking" some da lista dos outros, e um valor estranho no lugar da escolha não quebra nada
    sair = lambda v, n: cliente.put("/me/dados", json={"itens": {"perfil": {"foraDoRanking": v}}, "pontos_semana": n}, headers=b).status_code
    assert sair(True, None) == 200 and ver(b) == [] and ver(a) == [("Ana", 20)]
    assert sair("abc", 10) == 200 and ver(a) == [("Ana", 20), ("Bia", 10)]
    assert sair(False, 30) == 200 and ver(a) == [("Bia", 30), ("Ana", 20)]


def test_paginacao_do_feed(cliente):
    a, b = duas(cliente)
    for i in range(5):
        cliente.post("/social/posts", json={"texto": f"p{i}"}, headers=a)
    p1 = cliente.get("/social/feed", params={"limite": 2}, headers=b).json()
    assert [x["texto"] for x in p1["itens"]] == ["p4", "p3"] and p1["proximo"]
    p2 = cliente.get("/social/feed", params={"limite": 2, "antes": p1["proximo"]}, headers=b).json()
    assert [x["texto"] for x in p2["itens"]] == ["p2", "p1"]
    p3 = cliente.get("/social/feed", params={"limite": 2, "antes": p2["proximo"]}, headers=b).json()
    assert [x["texto"] for x in p3["itens"]] == ["p0"] and p3["proximo"] is None


def test_seguir_filtro_e_notificacao(cliente):
    a, b = duas(cliente)
    ana = id_de(cliente, b, "Ana")
    bia = id_de(cliente, a, "Bia")
    cliente.post("/social/posts", json={"texto": "da Ana"}, headers=a)
    assert cliente.get("/social/feed", params={"filtro": "seguindo"}, headers=b).json()["itens"] == []
    assert cliente.put(f"/pessoas/{ana}/seguir", headers=b).status_code == 200
    assert cliente.put(f"/pessoas/{ana}/seguir", headers=b).status_code == 200   # repetir não duplica
    assert [x["texto"] for x in cliente.get("/social/feed", params={"filtro": "seguindo"}, headers=b).json()["itens"]] == ["da Ana"]
    assert cliente.put(f"/pessoas/{bia}/seguir", headers=b).status_code == 422   # a si mesma não

    perfil = cliente.get(f"/pessoas/{ana}", headers=b).json()
    assert (perfil["seguidores"], perfil["seguindo"], perfil["posts"]) == (1, True, 1)
    assert [x["nome"] for x in cliente.get(f"/pessoas/{ana}/seguidores", headers=a).json()["itens"]] == ["Bia"]
    assert [x["nome"] for x in cliente.get(f"/pessoas/{bia}/seguindo", headers=a).json()["itens"]] == ["Ana"]
    assert cliente.get(f"/pessoas/{ana}/posts", headers=b).json()["itens"][0]["texto"] == "da Ana"

    n = cliente.get("/social/notificacoes", headers=a).json()["itens"]
    assert [(x["tipo"], x["texto"]) for x in n] == [("seguidor", "Bia começou a seguir você.")]
    assert cliente.delete(f"/pessoas/{ana}/seguir", headers=b).status_code == 200
    assert cliente.get(f"/pessoas/{ana}", headers=b).json()["seguidores"] == 0
    assert cliente.get("/pessoas/9999", headers=b).status_code == 404


def test_busca_de_pessoas_sem_vazar_email(cliente):
    a, b = duas(cliente)
    cliente.patch("/me/perfil", json={"arroba": "ana.run"}, headers=a)
    r = cliente.get("/pessoas", params={"q": "@ana.r"}, headers=b).json()["itens"]
    assert [x["nome"] for x in r] == ["Ana"] and "email" not in r[0]
    assert cliente.get("/pessoas", params={"q": "%"}, headers=b).json()["itens"] == []   # % não vira curinga
    assert cliente.get("/pessoas", params={"q": "_"}, headers=b).json()["itens"] == []
    sug = cliente.get("/pessoas", headers=b).json()["itens"]
    assert [x["nome"] for x in sug] == ["Ana"]   # sugestão: quem ainda não segue, nunca a própria pessoa


def test_notificacoes_de_cheers_e_comentario(cliente):
    a, b = duas(cliente)
    p = cliente.post("/social/posts", json={"texto": "oi"}, headers=a).json()
    cliente.put(f"/social/posts/{p['id']}/curtida", headers=b)
    cliente.post(f"/social/posts/{p['id']}/comentarios", json={"texto": "legal"}, headers=b)
    cliente.put(f"/social/posts/{p['id']}/curtida", headers=a)   # a própria pessoa não notifica a si
    cliente.post(f"/social/posts/{p['id']}/comentarios", json={"texto": "valeu"}, headers=a)

    assert cliente.get("/social/resumo", headers=a).json()["nao_lidas"] == 2
    n = cliente.get("/social/notificacoes", headers=a).json()["itens"]
    assert [x["tipo"] for x in n] == ["comentario", "cheers"] and n[0]["post_id"] == p["id"]
    assert cliente.get("/social/notificacoes", headers=b).json()["itens"] == []   # só recebe quem é o alvo

    cliente.post("/social/notificacoes/lidas", headers=a)
    assert cliente.get("/social/resumo", headers=a).json()["nao_lidas"] == 0
    cliente.delete(f"/social/posts/{p['id']}/curtida", headers=b)   # tirar o cheers retira o aviso
    assert [x["tipo"] for x in cliente.get("/social/notificacoes", headers=a).json()["itens"]] == ["comentario"]
    cliente.delete("/social/notificacoes", headers=a)
    assert cliente.get("/social/notificacoes", headers=a).json()["itens"] == []


def test_clube_publico_entrar_sair_e_feed(cliente):
    a, b = duas(cliente)
    c = cliente.post("/clubes", json={"nome": "Corrida 5k", "categoria": "corrida", "descricao": "Toda manhã"}, headers=a)
    assert c.status_code == 201
    clube = c.json()
    assert clube["membros"] == 1 and clube["meu"] and clube["proprio"] and len(clube["codigo"]) == 6

    vistos = cliente.get("/clubes", headers=b).json()["itens"]
    assert [x["nome"] for x in vistos] == ["Corrida 5k"] and vistos[0]["meu"] is False and vistos[0]["codigo"] is None
    assert cliente.post(f"/clubes/{clube['id']}/entrar", headers=b).json()["membros"] == 2
    assert cliente.post(f"/clubes/{clube['id']}/entrar", headers=b).json()["membros"] == 2   # repetir não duplica

    cliente.post("/social/posts", json={"texto": "no clube", "clube_id": clube["id"]}, headers=b)
    cliente.post("/social/posts", json={"texto": "geral"}, headers=b)
    assert [x["texto"] for x in cliente.get("/social/feed", params={"filtro": "clubes"}, headers=a).json()["itens"]] == ["no clube"]
    assert [x["texto"] for x in cliente.get("/social/feed", params={"filtro": "geral"}, headers=a).json()["itens"]] == ["geral"]
    assert [x["texto"] for x in cliente.get("/social/feed", params={"clube_id": clube["id"]}, headers=a).json()["itens"]] == ["no clube"]
    assert cliente.get("/social/feed", params={"filtro": "clubes"}, headers=a).json()["itens"][0]["clube"]["nome"] == "Corrida 5k"

    assert cliente.post(f"/clubes/{clube['id']}/sair", headers=a).status_code == 409   # o dono não sai, apaga
    assert cliente.post(f"/clubes/{clube['id']}/sair", headers=b).status_code == 200
    assert cliente.get(f"/clubes/{clube['id']}", headers=b).json()["membros"] == 1
    # quem saiu não publica mais no clube
    assert cliente.post("/social/posts", json={"texto": "x", "clube_id": clube["id"]}, headers=b).status_code == 403
    assert [x["nome"] for x in cliente.get(f"/clubes/{clube['id']}/membros", headers=b).json()["itens"]] == ["Ana"]


def test_clube_privado_so_por_codigo(cliente):
    a, b = duas(cliente)
    clube = cliente.post("/clubes", json={"nome": "Segredo", "privado": True}, headers=a).json()
    cliente.post("/social/posts", json={"texto": "só do clube", "clube_id": clube["id"]}, headers=a)
    p = cliente.get("/social/feed", params={"clube_id": clube["id"]}, headers=a).json()["itens"][0]

    # quem está fora não vê o clube, o post, as pessoas, os comentários nem o perfil com esses posts
    assert cliente.get("/clubes", headers=b).json()["itens"] == []
    assert cliente.get(f"/clubes/{clube['id']}", headers=b).status_code == 404
    assert cliente.get(f"/clubes/{clube['id']}/membros", headers=b).status_code == 404
    assert cliente.post(f"/clubes/{clube['id']}/entrar", headers=b).status_code == 404   # nem confirma que existe
    assert cliente.get("/social/feed", headers=b).json()["itens"] == []
    assert cliente.get("/social/feed", params={"clube_id": clube["id"]}, headers=b).status_code == 404
    assert cliente.put(f"/social/posts/{p['id']}/curtida", headers=b).status_code == 404
    assert cliente.post(f"/social/posts/{p['id']}/comentarios", json={"texto": "oi"}, headers=b).status_code == 404
    assert cliente.get(f"/social/posts/{p['id']}/comentarios", headers=b).status_code == 404
    assert cliente.post("/social/posts", json={"texto": "x", "clube_id": clube["id"]}, headers=b).status_code == 404
    ana = id_de(cliente, b, "Ana")
    assert cliente.get(f"/pessoas/{ana}/posts", headers=b).json()["itens"] == []
    assert cliente.get(f"/pessoas/{ana}", headers=b).json()["posts"] == 0

    # código errado, depois o certo
    assert cliente.post("/clubes/entrar", json={"codigo": "ZZZZZZ"}, headers=b).status_code == 404
    assert cliente.post("/clubes/entrar", json={"codigo": clube["codigo"].lower()}, headers=b).json()["meu"] is True
    assert [x["texto"] for x in cliente.get("/social/feed", headers=b).json()["itens"]] == ["só do clube"]
    assert cliente.get(f"/clubes/{clube['id']}", headers=b).json()["codigo"] is None   # o código fica só com o dono


def test_apagar_clube_so_o_dono_e_leva_os_posts(cliente):
    a, b = duas(cliente)
    clube = cliente.post("/clubes", json={"nome": "Clube X"}, headers=a).json()
    cliente.post(f"/clubes/{clube['id']}/entrar", headers=b)
    p = cliente.post("/social/posts", json={"texto": "dentro", "clube_id": clube["id"]}, headers=b).json()
    cliente.post(f"/social/posts/{p['id']}/comentarios", json={"texto": "c"}, headers=a)
    assert cliente.delete(f"/clubes/{clube['id']}", headers=b).status_code == 403
    assert cliente.delete(f"/clubes/{clube['id']}", headers=a).status_code == 200
    assert cliente.get("/social/feed", headers=b).json()["itens"] == []
    assert cliente.get("/clubes", headers=b).json()["itens"] == []
    assert cliente.get("/social/notificacoes", headers=b).json()["itens"] == []


def test_validacao_de_clube(cliente):
    a, _ = duas(cliente)
    assert cliente.post("/clubes", json={"nome": "ab"}, headers=a).status_code == 422
    assert cliente.post("/clubes", json={"nome": "Valido", "categoria": "xyz"}, headers=a).status_code == 422
    assert cliente.post("/clubes/entrar", json={"codigo": "abc"}, headers=a).status_code == 422


def test_resumo(cliente):
    a, b = duas(cliente)
    ana = id_de(cliente, b, "Ana")
    p = cliente.post("/social/posts", json={"texto": "oi"}, headers=a).json()
    clube = cliente.post("/clubes", json={"nome": "Meu clube"}, headers=b).json()
    cliente.put(f"/social/posts/{p['id']}/curtida", headers=b)
    cliente.post(f"/social/posts/{p['id']}/comentarios", json={"texto": "oi"}, headers=b)
    cliente.put(f"/pessoas/{ana}/seguir", headers=b)
    r = cliente.get("/social/resumo", headers=b).json()
    assert cliente.get("/clubes", params={"meus": True}, headers=a).json()["itens"] == []
    assert [x["id"] for x in cliente.get("/clubes", params={"meus": True}, headers=b).json()["itens"]] == [clube["id"]]
    assert isinstance(r.pop("id"), int)
    assert r == {"posts": 0, "cheers_dados": 1, "seguindo": 1, "seguidores": 0, "comentarios": 1, "clubes_criados": 1, "clubes": [clube["id"]], "nao_lidas": 0}
    assert cliente.get("/social/resumo", headers=a).json()["seguidores"] == 1


def test_perfil_mostra_os_clubes_que_quem_olha_pode_ver(cliente):
    a, b = duas(cliente)
    publico = cliente.post("/clubes", json={"nome": "Corrida 5k"}, headers=a).json()
    privado = cliente.post("/clubes", json={"nome": "Segredo", "privado": True}, headers=a).json()
    ana = id_de(cliente, b, "Ana")
    # quem não está no clube privado vê só o público, e o privado não aparece nem como nome
    nomes = [c["nome"] for c in cliente.get(f"/pessoas/{ana}", headers=b).json()["clubes"]]
    assert nomes == ["Corrida 5k"]
    assert cliente.get(f"/pessoas/{ana}", headers=b).json()["clubes"][0]["id"] == publico["id"]
    # entrando no privado pelo código, passa a ver os dois
    cliente.post("/clubes/entrar", json={"codigo": privado["codigo"]}, headers=b)
    assert sorted(c["nome"] for c in cliente.get(f"/pessoas/{ana}", headers=b).json()["clubes"]) == ["Corrida 5k", "Segredo"]
    # e o contrário: a Ana vê no perfil da Bia o clube em que as duas estão
    bia = id_de(cliente, a, "Bia")
    assert cliente.get(f"/pessoas/{bia}", headers=a).json()["clubes"] == [{"id": privado["id"], "nome": "Segredo"}]


def test_pessoas_trazem_a_foto_de_perfil(cliente):
    from app.banco import Sessao
    from app.modelos import Usuario
    from sqlalchemy import select

    a, b = duas(cliente)
    with Sessao() as s:
        u = s.scalars(select(Usuario).where(Usuario.nome == "Ana")).first()
        u.foto = "https://exemplo.supabase.co/storage/v1/object/public/midia/1/foto.jpg"
        s.commit()
    ana = id_de(cliente, b, "Ana")
    assert cliente.get(f"/pessoas/{ana}", headers=b).json()["foto"].endswith("/1/foto.jpg")
    assert cliente.get("/pessoas", params={"q": "Ana"}, headers=b).json()["itens"][0]["foto"].endswith("/1/foto.jpg")
    cliente.post("/social/posts", json={"texto": "oi"}, headers=a)
    assert cliente.get("/social/feed", headers=b).json()["itens"][0]["autor"]["foto"].endswith("/1/foto.jpg")


def test_busca_parecida_com_a_do_instagram(cliente):
    eu, _ = conta(cliente, "eu@x.com", "Eu Mesmo")
    nomes = ["Vinícius Silva", "Vinicius Souza", "Vini Costa", "Marcos Vinícius", "Ana Vinhas", "Bruno Lima", "Viviane Dias"]
    for k, n in enumerate(nomes):
        conta(cliente, f"p{k}@x.com", n)
    vinicius_souza = id_de(cliente, eu, "Vinicius Souza")
    cliente.put(f"/pessoas/{vinicius_souza}/seguir", headers=eu)

    def buscar(q):
        return [x["nome"] for x in cliente.get("/pessoas", params={"q": q}, headers=eu).json()["itens"]]

    r = buscar("vinicius")
    # sem acento e sem maiúscula acha os dois Vinícius e o "Marcos Vinícius"; quem eu sigo vem primeiro
    assert r[0] == "Vinicius Souza" and {"Vinícius Silva", "Marcos Vinícius"} <= set(r[:4])
    assert "Bruno Lima" not in r
    assert "Vinícius Silva" in buscar("VINÍCIUS")
    assert "Vinícius Silva" in buscar("vini sil")        # cada palavra começa uma palavra do nome
    assert "Vinícius Silva" in buscar("vinicus")         # erro de digitação: perdoado
    assert "Vini Costa" in buscar("vin")                 # começo do nome
    assert "Vini Costa" in buscar("vinicius")            # "Vini" é um começo de "vinicius": parecido
    assert buscar("zzzzqq") == []
    assert "Eu Mesmo" not in buscar("eu mesmo")          # nunca a própria pessoa
    assert cliente.get("/pessoas", params={"q": "vini%"}, headers=eu).status_code == 200   # % não vira curinga


def test_busca_acha_pelo_novo_nome_e_arroba_depois_de_editar_o_perfil(cliente):
    a, b = duas(cliente)
    cliente.patch("/me/perfil", json={"nome": "Ana Carolina", "arroba": "carol.run"}, headers=a)
    assert [x["nome"] for x in cliente.get("/pessoas", params={"q": "carol"}, headers=b).json()["itens"]] == ["Ana Carolina"]
    assert [x["nome"] for x in cliente.get("/pessoas", params={"q": "@carol.run"}, headers=b).json()["itens"]] == ["Ana Carolina"]
