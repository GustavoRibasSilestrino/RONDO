"""O despertador (app/acordado.py) só liga no Render, que define RENDER_EXTERNAL_URL com https."""
import asyncio

from app import acordado


def test_nao_liga_fora_do_render(monkeypatch):
    monkeypatch.delenv("RENDER_EXTERNAL_URL", raising=False)
    assert asyncio.run(_iniciar()) is None
    monkeypatch.setenv("RENDER_EXTERNAL_URL", "http://localhost:8000")
    assert asyncio.run(_iniciar()) is None


def test_liga_no_render_e_chama_saude(monkeypatch):
    chamadas = []

    class Cliente:
        def __init__(self, **_):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *_):
            return False

        async def get(self, url):
            chamadas.append(url)

    monkeypatch.setenv("RENDER_EXTERNAL_URL", "https://rondo-api.exemplo.com/")
    monkeypatch.setattr(acordado, "INTERVALO_S", 0)
    monkeypatch.setattr(acordado.httpx, "AsyncClient", Cliente)

    async def rodar():
        tarefa = acordado.iniciar()
        assert tarefa is not None
        while len(chamadas) < 2:
            await asyncio.sleep(0)
        tarefa.cancel()

    asyncio.run(rodar())
    assert chamadas[:2] == ["https://rondo-api.exemplo.com/saude"] * 2


async def _iniciar():
    return acordado.iniciar()
