"""Mantém a API acordada no plano grátis do Render (pedido do dono, 2026-11-30: a coleção de mascotes ficava "carregando").

O Render desliga o servidor grátis depois de 15 minutos sem acesso, e o primeiro acesso depois disso leva até um minuto. A
automação do GitHub (.github/workflows/manter-api-acordada.yml) deveria chamar a cada 10 minutos, mas o agendamento grátis
do GitHub atrasa horas (em 2026-11-28 e 29 rodou só a cada 5 a 9 horas). Então o próprio servidor, enquanto está de pé,
chama o seu endereço PÚBLICO (/saude) a cada 10 minutos: o pedido entra pelo Render como um acesso de fora e o servidor não
dorme. A automação do GitHub continua como reserva, para acordá-lo se ele cair ou reiniciar.

Só liga no Render, que define RENDER_EXTERNAL_URL (o endereço público do serviço); no computador e nos testes não faz nada.
Um servidor ligado o mês todo cabe nas 750 horas grátis do Render. Para desligar: tirar a chamada em main.py."""
import asyncio
import logging
import os

import httpx

INTERVALO_S = 10 * 60
log = logging.getLogger("rondo.acordado")


async def _cutucar(url: str) -> None:
    async with httpx.AsyncClient(timeout=30) as cliente:
        while True:
            await asyncio.sleep(INTERVALO_S)
            try:
                await cliente.get(f"{url}/saude")
            except Exception as erro:   # sem rede por um instante: tenta de novo na próxima volta
                log.warning("não deu para chamar /saude: %s", erro)


def iniciar() -> "asyncio.Task[None] | None":
    """Começa a chamar o endereço público a cada 10 minutos (só no Render). Devolve a tarefa, ou None fora do Render."""
    url = os.getenv("RENDER_EXTERNAL_URL", "").rstrip("/")
    if not url.startswith("https://"):
        return None
    return asyncio.get_running_loop().create_task(_cutucar(url))
