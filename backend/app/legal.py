"""Versões dos documentos legais e prazos de retenção. Mudou o texto da política ou dos termos? Suba a versão:
os aceites ficam registrados com a versão que a pessoa viu (tabela consentimentos)."""
from datetime import timedelta

VERSAO_TERMOS = "2026-12-26"   # a divulgação paga de uma publicação. Antes: 2026-12-22   # saiu a coleção de mascotinhos, entrou o personagem com roupas. Antes: 2026-12-18   # idade mínima de 14 anos. Antes: 2026-12-01   # lápis pago e contato de pagamento. Antes: 2026-11-30   # compras de mascotinhos pela Stripe (preço final, arrependimento de 7 dias, só maiores). Antes: 2026-11-12
VERSAO_PRIVACIDADE = "2026-12-26"   # o ranking entre quem se segue, a capa dos treinos, o treino enviado e o pagamento da divulgação pela Stripe. Antes: 2026-12-22   # o personagem e a foto com ele pela câmera. Antes: 2026-12-18   # idade mínima de 14 anos. Antes: 2026-12-01   # pagamento dentro do site: script e cookies da Stripe. Antes: 2026-11-30   # pagamentos pela Stripe e os pedidos guardados 5 anos. Antes: 2026-11-26 (saíram os stories; entraram os desafios)

MAIORIDADE = 18   # abaixo disso, o cadastro só vale com o consentimento de um responsável (LGPD, art. 14)
IDADE_MINIMA = 14   # abaixo disso, nada: nem criar conta, nem entrar, nem usar uma conta que já existe (pedido do dono, 2026-12-18)
MSG_IDADE_MINIMA = "O RONDO é para pessoas com 14 anos ou mais."

# retenção: o que o servidor apaga sozinho (a política de privacidade promete estes prazos)
RETENCAO_NOTIFICACOES = timedelta(days=180)
RETENCAO_RESGATES = timedelta(days=7)   # o código de resgate de um pacote aberto na loja (servicos/loja.py)
RETENCAO_SUPORTE = timedelta(days=365)  # as mensagens escritas no suporte do site (rotas/suporte.py)
RETENCAO_PEDIDOS = timedelta(days=5 * 365 + 2)   # as compras da loja e as divulgações pagas (modelos/pedido.py): o registro das vendas que a lei manda guardar
