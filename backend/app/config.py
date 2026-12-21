from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Config(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Postgres em produção (ex.: postgresql+psycopg://usuario:senha@host:5432/postgres).
    # Sem a variável, usa um SQLite local só para desenvolvimento.
    database_url: str = "sqlite:///./yesteryou.db"
    # conexões com o banco: poucas por processo, devolvidas logo e trocadas antes de o servidor do banco derrubá-las.
    # Com o pooler do Supabase em modo transação (porta 6543) milhares de pessoas dividem essas conexões.
    db_pool_tamanho: int = 8
    db_pool_extra: int = 6            # conexões além do tamanho, só nos picos (8 + 6 = 14, abaixo das 15 do pooler do Supabase em modo sessão)
    db_pool_espera: int = 10          # segundos esperando uma conexão livre antes de responder 503
    db_pool_reciclar: int = 280       # segundos: conexão mais velha que isso é trocada
    max_pedidos_simultaneos: int = 32  # pedidos em andamento ao mesmo tempo (tem de ser menor que as 40 threads das rotas)
    espera_fila: float = 10.0          # segundos na fila antes de responder 503
    db_conexao_timeout: int = 10      # segundos para abrir a conexão com o banco
    # limite de requisições por endereço, por minuto (0 desliga); entrar e criar conta têm um limite menor
    limite_req_minuto: int = 600
    limite_auth_minuto: int = 20
    max_corpo_bytes: int = 8_000_000   # corpo de pedido maior que isso é recusado (a sincronia do app manda até 2 MB por dado)
    jwt_segredo: str = "troque-em-producao"
    jwt_expira_minutos: int = 60 * 24 * 7
    origens_permitidas: str = "http://localhost:5173,http://localhost:5180,http://localhost:8081"
    # fotos e vídeos dos posts: bucket público do Supabase Storage; a chave de serviço só existe no servidor
    supabase_url: str = ""
    supabase_service_key: str = ""
    supabase_bucket: str = "midia"
    # e-mail (recuperar a senha). O plano grátis do Render bloqueia SMTP, então o envio é por API HTTP: Brevo (grátis, 300 por dia,
    # basta confirmar o e-mail remetente) ou Resend. Sem nenhuma chave, o código não é enviado (no modo de teste ele vai para o log).
    brevo_api_key: str = ""
    resend_api_key: str = ""
    email_remetente: str = ""          # ex.: nao-responda@userondo.com.br (tem de estar confirmado no provedor)
    email_remetente_nome: str = "RONDO"
    email_modo_teste: bool = False     # só em desenvolvimento: escreve a mensagem no log em vez de enviar
    site_url: str = "https://www.userondo.com.br"   # o site: a logo dos e-mails e o link da Política de Privacidade vêm dele
    email_suporte: str = "rondooficial.dev@gmail.com"   # para onde vão as mensagens do suporte do site (além das contas de dono)
    email_contato: str = "suporte@userondo.com.br"   # o contato que aparece nos e-mails e recebe as respostas (chega no Gmail do RONDO)
    # o pagamento dos mascotinhos pela Stripe (desde 2026-11-30; servicos/pagamento.py). STRIPE_SECRET_KEY é a chave secreta
    # (sk_test_... no modo de teste, sk_live_... de verdade) e STRIPE_WEBHOOK_SECRET, o segredo do aviso de pagamento (whsec_...).
    # Ficam só no painel do Render. Sem a chave, a loja não cobra (e não vende).
    stripe_secret_key: str = ""
    stripe_webhook_secret: str = ""
    # a chave PUBLICÁVEL (pk_test_... ou pk_live_..., do mesmo modo da secreta): o site precisa dela para montar o pagamento
    # embutido na janela da loja (Embedded Checkout, desde 2026-11-30). Não é segredo.
    stripe_publishable_key: str = ""
    # entrar com Google e com a Apple: o app manda o "id_token" que o provedor deu e o servidor confere a assinatura. Cada variável aceita
    # vários valores separados por vírgula (Google: IDs de cliente web, iOS e Android; Apple: o Services ID da web e o Bundle ID do app).
    google_client_ids: str = ""
    apple_client_ids: str = ""
    # voz do RONDIN para nomes e números (Azure Speech); sem as duas, o app usa a voz do aparelho nesses trechos
    # a busca de imagem do prato na Dieta (desde 2026-12-21): a chave gratuita da Pexels (pexels.com/api). Vazia = busca desligada
    # (o app oferece só a foto do prato)
    pexels_chave: str = ""
    azure_speech_key: str = ""
    azure_speech_region: str = ""


@lru_cache
def config() -> Config:
    return Config()
