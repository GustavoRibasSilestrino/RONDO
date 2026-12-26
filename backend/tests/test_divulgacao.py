"""A divulgação paga de uma publicação (servicos/divulgacao.py): quem pode pagar, quando entra e sai do ar, e quem vê."""
from datetime import timedelta

import pytest

from app.banco import Sessao
from app.config import config
from app.modelos import Clube, Divulgacao, Pedido, Usuario
from app.servicos import divulgacao as servico
from test_pagamento import _aviso, _conta, cliente, stripe  # noqa: F401  (as fixtures da Stripe de mentira)


@pytest.fixture()
def aberta(monkeypatch):
    """a divulgação valendo para todo mundo: a chave de verdade e o dono abriu"""
    monkeypatch.setattr(config(), "stripe_secret_key", "sk_live_simulada")
    monkeypatch.setattr(servico, "ABERTA", True)


def _publicar(cliente, quem, texto="Aulas de corrida no parque", **mais):
    r = cliente.post("/social/posts", json={"texto": texto, **mais}, headers=quem)
    assert r.status_code == 201
    return r.json()["id"]


def _pagar(cliente, stripe, quem, post, dias=7):
    sessoes, _ = stripe
    r = cliente.post("/divulgacao/checkout", json={"post_id": post, "dias": dias}, headers=quem)
    assert r.status_code == 201, r.text
    sid = f"cs_test_{len(sessoes)}"
    sessoes[sid].update(payment_status="paid", status="complete")
    assert _aviso(cliente, {"type": "checkout.session.completed", "data": {"object": sessoes[sid]}}).status_code == 200
    return r.json()["pedido"], sid


def _feed(cliente, quem, filtro="todos"):
    return cliente.get(f"/social/feed?filtro={filtro}", headers=quem).json()["itens"]


def test_fechada_so_o_dono_testa(cliente, stripe, monkeypatch):
    ana, dono = _conta(cliente), _conta(cliente, "dono@x.com", dono=True)
    da_ana, do_dono = _publicar(cliente, ana), _publicar(cliente, dono)
    e = cliente.get("/divulgacao", headers=ana).json()
    assert (e["aparece"], e["pode"]) == (True, False)   # vê a tela, mas não paga
    assert cliente.post("/divulgacao/checkout", json={"post_id": da_ana, "dias": 7}, headers=ana).status_code == 403
    e = cliente.get("/divulgacao", headers=dono).json()
    assert (e["aparece"], e["pode"], e["teste"]) == (True, True, True)
    assert cliente.post("/divulgacao/checkout", json={"post_id": do_dono, "dias": 7}, headers=dono).status_code == 201
    # com a chave de verdade e ainda fechada, ninguém paga, nem o dono
    with monkeypatch.context() as m:
        m.setattr(config(), "stripe_secret_key", "sk_live_simulada")
        for quem, post in ((ana, da_ana), (dono, do_dono)):
            assert cliente.get("/divulgacao", headers=quem).json()["pode"] is False
            assert cliente.post("/divulgacao/checkout", json={"post_id": post, "dias": 7}, headers=quem).status_code == 403
    # aberta com a chave de TESTE: cartão de teste não pode pôr anúncio de graça no ar, então segue só o dono
    monkeypatch.setattr(servico, "ABERTA", True)
    assert cliente.post("/divulgacao/checkout", json={"post_id": da_ana, "dias": 7}, headers=ana).status_code == 403
    monkeypatch.setattr(config(), "stripe_secret_key", "sk_live_simulada")
    assert cliente.post("/divulgacao/checkout", json={"post_id": da_ana, "dias": 7}, headers=ana).status_code == 201


def test_o_preco_e_do_servidor_e_so_entra_no_ar_paga(cliente, stripe, aberta):
    sessoes, chamadas = stripe
    ana, bia = _conta(cliente), _conta(cliente, "bia@x.com")
    post = _publicar(cliente, ana)
    r = cliente.post("/divulgacao/checkout", json={"post_id": post, "dias": 7, "valor": 1}, headers=ana)
    pedido = r.json()["pedido"]
    dados = chamadas[-1][2]
    assert dados["line_items[0][price_data][unit_amount]"] == str(servico.PLANOS[7]) and dados["return_url"].endswith("/app")
    assert not any(p["patrocinado"] for p in _feed(cliente, bia))
    assert cliente.get("/divulgacao", headers=ana).json()["minhas"] == []
    # paga, sem o aviso da Stripe: a pergunta do app já põe no ar
    sessoes["cs_test_1"].update(payment_status="paid", status="complete")
    v = cliente.get(f"/divulgacao/pedido/{pedido}", headers=ana).json()
    assert v["status"] == "pago" and v["fim"]
    assert cliente.get(f"/divulgacao/pedido/{pedido}", headers=bia).status_code == 404
    minha = cliente.get("/divulgacao", headers=ana).json()["minhas"][0]
    assert (minha["situacao"], minha["dias"], minha["vistas"], minha["post"]["id"]) == ("no_ar", 7, 0, post)
    assert minha["fim"] - minha["inicio"] == 7 * 86400 * 1000


def test_aparece_no_explorar_marcada_uma_vez_e_conta(cliente, stripe, aberta):
    ana, bia = _conta(cliente), _conta(cliente, "bia@x.com")
    post = _publicar(cliente, ana)
    for i in range(25):   # empurra a publicação paga para fora da primeira página
        _publicar(cliente, bia, f"treino {i}")
    caio = _conta(cliente, "caio@x.com")
    assert post not in [p["id"] for p in _feed(cliente, caio)]
    _pagar(cliente, stripe, ana, post)
    itens = _feed(cliente, caio)
    assert itens[servico.LUGAR]["id"] == post and itens[servico.LUGAR]["patrocinado"] is True
    assert [p["patrocinado"] for p in itens].count(True) == 1
    assert cliente.get("/divulgacao", headers=ana).json()["minhas"][0]["vistas"] == 1
    # quem publicou vê a própria no lugar normal, com a data em que termina; os outros não recebem essa data
    propria = next(p for p in cliente.get(f"/social/feed?antes={post + 1}", headers=ana).json()["itens"] if p["id"] == post)
    assert propria["patrocinado"] is False and propria["divulgado_ate"] and itens[servico.LUGAR]["divulgado_ate"] is None
    # nas outras abas do feed e nas páginas seguintes, nada pago
    assert not any(p["patrocinado"] for f in ("seguindo", "clubes") for p in _feed(cliente, caio, f))
    assert not any(p["patrocinado"] for p in cliente.get(f"/social/feed?antes={itens[-1]['id']}", headers=caio).json()["itens"])


def test_ja_na_pagina_so_muda_de_lugar(cliente, stripe, aberta):
    ana, bia = _conta(cliente), _conta(cliente, "bia@x.com")
    post = _publicar(cliente, ana)
    _pagar(cliente, stripe, ana, post)
    outros = [_publicar(cliente, ana, f"treino {i}") for i in range(4)]
    ids = [p["id"] for p in _feed(cliente, bia)]
    assert ids == [outros[3], outros[2], post, outros[1], outros[0]]


def test_bloqueio_e_denuncia_valem_para_o_pago(cliente, stripe, aberta):
    ana, bia, caio = _conta(cliente), _conta(cliente, "bia@x.com"), _conta(cliente, "caio@x.com")
    post = _publicar(cliente, ana)
    _pagar(cliente, stripe, ana, post)
    with Sessao() as s:
        id_ana = s.query(Usuario.id).filter(Usuario.email == "ana@x.com").scalar()
    cliente.put(f"/bloqueios/{id_ana}", headers=bia)
    assert _feed(cliente, bia) == []
    cliente.post("/denuncias", json={"tipo": "post", "alvo_id": post, "motivo": "golpe"}, headers=caio)
    assert _feed(cliente, caio) == []


def test_so_a_propria_publicacao_aberta_a_todos(cliente, stripe, aberta):
    ana, bia = _conta(cliente), _conta(cliente, "bia@x.com")
    da_bia = _publicar(cliente, bia)
    assert cliente.post("/divulgacao/checkout", json={"post_id": da_bia, "dias": 7}, headers=ana).status_code == 404
    clube = cliente.post("/clubes", json={"nome": "Fechado", "descricao": "", "categoria": "treino", "privado": True}, headers=ana)
    assert clube.status_code == 201, clube.text
    no_clube = _publicar(cliente, ana, clube_id=clube.json()["id"])
    assert cliente.post("/divulgacao/checkout", json={"post_id": no_clube, "dias": 7}, headers=ana).status_code == 404
    meu = _publicar(cliente, ana)
    assert cliente.post("/divulgacao/checkout", json={"post_id": meu, "dias": 5}, headers=ana).status_code == 422
    with Sessao() as s:   # o clube público pode; se virar privado depois de pago, deixa de aparecer para quem está fora
        s.query(Clube).update({"privado": False})
        s.commit()
    _pagar(cliente, stripe, ana, no_clube)
    assert _feed(cliente, bia)[0]["patrocinado"] or any(p["patrocinado"] for p in _feed(cliente, bia))
    with Sessao() as s:
        s.query(Clube).update({"privado": True})
        s.commit()
    assert not any(p["patrocinado"] for p in _feed(cliente, bia))


def test_menor_de_idade_e_conta_suspensa_nao_divulgam(cliente, stripe, aberta):
    from datetime import date, datetime, timezone
    ana = _conta(cliente)
    post = _publicar(cliente, ana)
    with Sessao() as s:
        s.query(Usuario).update({"nascimento": date.today() - timedelta(days=16 * 365)})
        s.commit()
    assert cliente.post("/divulgacao/checkout", json={"post_id": post, "dias": 3}, headers=ana).status_code == 403
    with Sessao() as s:
        s.query(Usuario).update({"nascimento": date(1995, 4, 10), "suspenso_ate": datetime.now(timezone.utc) + timedelta(days=3)})
        s.commit()
    assert cliente.post("/divulgacao/checkout", json={"post_id": post, "dias": 3}, headers=ana).status_code == 403


def test_termina_no_dia_e_a_segunda_compra_soma(cliente, stripe, aberta):
    ana, bia = _conta(cliente), _conta(cliente, "bia@x.com")
    post = _publicar(cliente, ana)
    _pagar(cliente, stripe, ana, post, 3)
    _pagar(cliente, stripe, ana, post, 7)
    segunda, primeira = cliente.get("/divulgacao", headers=ana).json()["minhas"]
    assert (primeira["situacao"], segunda["situacao"]) == ("no_ar", "na_fila") and segunda["inicio"] == primeira["fim"]
    with Sessao() as s:   # 11 dias depois
        for d in s.query(Divulgacao):
            d.inicio, d.fim = d.inicio - timedelta(days=11), d.fim - timedelta(days=11)
        s.commit()
    assert not any(p["patrocinado"] for p in _feed(cliente, bia))
    assert {m["situacao"] for m in cliente.get("/divulgacao", headers=ana).json()["minhas"]} == {"terminou"}


def test_reembolso_tira_do_ar_e_contestacao_ganha_devolve(cliente, stripe, aberta):
    ana, bia = _conta(cliente), _conta(cliente, "bia@x.com")
    post = _publicar(cliente, ana)
    _, sid = _pagar(cliente, stripe, ana, post)
    pi = stripe[0][sid]["payment_intent"]
    no_ar = lambda: any(p["patrocinado"] for p in _feed(cliente, bia))
    assert no_ar()
    _aviso(cliente, {"type": "charge.dispute.created", "data": {"object": {"payment_intent": pi}}})
    assert not no_ar()
    _aviso(cliente, {"type": "charge.dispute.closed", "data": {"object": {"payment_intent": pi, "status": "won"}}})
    assert no_ar()
    _aviso(cliente, {"type": "charge.refunded", "data": {"object": {"payment_intent": pi, "refunded": True}}})
    assert not no_ar()


def test_apagar_a_publicacao_ou_a_conta_leva_a_divulgacao_e_guarda_a_venda(cliente, stripe, aberta):
    ana, bia = _conta(cliente), _conta(cliente, "bia@x.com")
    um, dois = _publicar(cliente, ana), _publicar(cliente, ana)
    _pagar(cliente, stripe, ana, um)
    _pagar(cliente, stripe, ana, dois)
    assert len(cliente.get("/me/exportar", headers=ana).json()["divulgacoes"]) == 2
    assert cliente.delete(f"/social/posts/{um}", headers=ana).status_code == 200
    with Sessao() as s:
        assert [d.post_id for d in s.query(Divulgacao)] == [dois]
    r = cliente.request("DELETE", "/me", json={"senha": "Segredo#2026"}, headers=ana)
    assert r.status_code == 200, r.text
    with Sessao() as s:
        assert s.query(Divulgacao).count() == 0
        assert [(p.item, p.status, p.usuario_id) for p in s.query(Pedido)] == [("divulgacao", "pago", None)] * 2
    assert _feed(cliente, bia) == []


def test_stripe_fora_do_ar_nao_deixa_pedido(cliente, aberta, monkeypatch):
    from app.servicos import pagamento

    def caiu(*a, **k):
        raise pagamento.PagamentoIndisponivel("fora")
    monkeypatch.setattr(pagamento, "_stripe", caiu)
    ana = _conta(cliente)
    post = _publicar(cliente, ana)
    assert cliente.post("/divulgacao/checkout", json={"post_id": post, "dias": 3}, headers=ana).status_code == 503
    with Sessao() as s:
        assert s.query(Pedido).count() == 0 and s.query(Divulgacao).count() == 0
