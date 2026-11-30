"""Os e-mails que o RONDO manda, cada um com uma versão em HTML (com a logo) e uma só de texto (para os programas que não mostram
HTML e para os filtros de spam, que desconfiam de e-mail só com HTML).

O HTML segue as regras de e-mail: tabelas para o layout, estilos escritos em cada elemento (o Gmail descarta boa parte do <style>),
nada de script nem de SVG, a logo como PNG com endereço público (o site) e uma tabela fixa de 560 px só para o Outlook do Windows
(que ignora max-width). Tudo o que vem da pessoa (nome, e-mail, mensagem) passa por `html.escape`.

O desenho (refeito em 2026-11-30, pedido do dono: "o mais profissional possível"): faixa preta com a logo e um selo do tipo de
e-mail à direita, um fio verde (o verde dos botões do app), o cartão branco com o título, o texto e a assinatura da equipe, a faixa
"Precisa de ajuda?" com o contato e o rodapé com o motivo do e-mail, os links e o ©.

Há dois tipos: os das pessoas (código, avisos de segurança, a confirmação do suporte) e os da equipe (mensagem nova no suporte,
denúncia nova), que usam o mesmo desenho, sem a assinatura."""
from dataclasses import dataclass
from datetime import datetime
from html import escape
from urllib.parse import quote

from app.config import config

# as cores do app (preto, cinza e branco, com o verde só nos destaques): ver app/src/tema.ts
PRETO = "#070707"
FUNDO = "#f4f4f5"
CARTAO = "#ffffff"
CAIXA = "#f6f6f7"        # as caixas dentro do cartão (o código, os detalhes, a mensagem)
TEXTO = "#111111"
TEXTO2 = "#3f3f46"       # 10:1 sobre o branco
TEXTO3 = "#71717a"       # 4,8:1 sobre o branco e 4,5:1 sobre o FUNDO
LINHA = "#e4e4e7"
VERDE = "#15803d"        # o verde dos botões do app (VERDE.botao em tema.ts): 5:1 com branco
FONTE = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Helvetica, Arial, sans-serif"
MONO = "'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace"


@dataclass(frozen=True)
class Mensagem:
    assunto: str
    texto: str
    html: str


def _site() -> str:
    return config().site_url.rstrip("/")


def _logo_url() -> str:
    return _site() + "/assets/logo/rondo-simbolo.png"


def _ola(nome: str | None) -> str:
    """a saudação com o primeiro nome ("Olá, Ana!"), mais próxima e curta no celular; sem nome, só "Olá!" """
    primeiro = (nome or "").strip().split(" ")[0]
    return f"Olá, {primeiro}!" if primeiro else "Olá!"


def _p(texto_html: str, margem: int = 16) -> str:
    return f'<p style="margin:0 0 {margem}px;font-family:{FONTE};font-size:16px;line-height:26px;color:{TEXTO2};">{texto_html}</p>'


def _titulo(texto: str) -> str:
    return f'<h1 style="margin:0 0 20px;font-family:{FONTE};font-size:24px;line-height:32px;font-weight:700;letter-spacing:-0.2px;color:{TEXTO};">{escape(texto)}</h1>'


def _paragrafos(texto: str) -> str:
    """o texto livre de alguém (a mensagem do suporte), escapado e com as quebras de linha mantidas"""
    return escape(texto).replace("\r\n", "\n").replace("\n", "<br>")


def _assinatura() -> str:
    return (f'<p style="margin:28px 0 0;font-family:{FONTE};font-size:16px;line-height:24px;color:{TEXTO2};">Abraços,<br>'
            f'<strong style="color:{TEXTO};">Equipe RONDO</strong></p>')


def _detalhes(linhas: list[tuple[str, str]]) -> str:
    """a caixa cinza com "rótulo: valor" (quando, onde, protocolo...)"""
    tabela = "".join(
        f'<tr><td style="padding:6px 0;font-family:{FONTE};font-size:14px;line-height:20px;color:{TEXTO3};width:104px;vertical-align:top;">{escape(k)}</td>'
        f'<td style="padding:6px 0;font-family:{FONTE};font-size:14px;line-height:20px;color:{TEXTO};font-weight:600;word-break:break-word;">{escape(v)}</td></tr>'
        for k, v in linhas
    )
    return (f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px;background:{CAIXA};'
            f'border:1px solid {LINHA};border-radius:12px;"><tr><td style="padding:12px 18px;">'
            f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">{tabela}</table></td></tr></table>')


def _citacao(texto: str) -> str:
    """a mensagem de alguém, numa caixa com o fio verde à esquerda"""
    return (f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px;"><tr>'
            f'<td style="width:4px;background:{VERDE};border-radius:4px 0 0 4px;font-size:0;line-height:0;">&nbsp;</td>'
            f'<td style="background:{CAIXA};border:1px solid {LINHA};border-left:0;border-radius:0 12px 12px 0;padding:16px 20px;'
            f'font-family:{FONTE};font-size:15px;line-height:24px;color:{TEXTO};word-break:break-word;">{_paragrafos(texto)}</td></tr></table>')


def _botao(texto: str, link: str, cor: str = PRETO) -> str:
    """botão que funciona até no Outlook (o link ocupa toda a célula)"""
    return (
        f'<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 4px;"><tr>'
        f'<td align="center" bgcolor="{cor}" style="background:{cor};border-radius:10px;">'
        f'<a href="{escape(link, quote=True)}" target="_blank" style="display:inline-block;padding:14px 28px;font-family:{FONTE};font-size:15px;'
        f'line-height:20px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:10px;">{escape(texto)}</a></td></tr></table>'
    )


def _pagina(previa: str, selo: str, corpo: str, rodape: str, ajuda: bool = True) -> str:
    """O esqueleto comum: faixa preta com a logo e o selo, o fio verde, o cartão branco, a faixa de ajuda e o rodapé."""
    site, contato = _site(), config().email_contato
    ano = datetime.now().year
    link = f"color:{TEXTO3};text-decoration:underline;"
    faixa_ajuda = (
        f"""    <tr><td style="background:{CAIXA};border-top:1px solid {LINHA};border-radius:0 0 16px 16px;padding:20px 36px;font-family:{FONTE};font-size:14px;line-height:21px;color:{TEXTO2};" class="borda">
      <strong style="color:{TEXTO};">Precisa de ajuda?</strong> Fale com a gente em
      <a href="mailto:{escape(contato, quote=True)}" style="color:{VERDE};font-weight:600;text-decoration:none;">{escape(contato)}</a>.
    </td></tr>"""
        if ajuda else ""
    )
    raio_cartao = "0" if ajuda else "0 0 16px 16px"
    return f"""<!DOCTYPE html>
<html lang="pt-BR" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<meta name="x-apple-disable-message-reformatting">
<meta name="format-detection" content="telephone=no, date=no, address=no, email=no">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light">
<title>RONDO</title>
<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->
<style>
  @media only screen and (max-width: 600px) {{
    .borda {{ padding-left: 24px !important; padding-right: 24px !important; }}
    .fora {{ padding: 16px 8px !important; }}
  }}
</style>
</head>
<body style="margin:0;padding:0;background:{FUNDO};-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;mso-hide:all;font-size:1px;line-height:1px;color:{FUNDO};">{escape(previa)}&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="{FUNDO}" style="background:{FUNDO};">
<tr><td align="center" class="fora" style="padding:40px 16px;">
  <!--[if mso]><table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" align="center"><tr><td><![endif]-->
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
    <tr><td bgcolor="{PRETO}" style="background:{PRETO};border-radius:16px 16px 0 0;padding:26px 36px;" class="borda">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
        <td style="vertical-align:middle;">
          <a href="{site}" target="_blank" style="text-decoration:none;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
            <td style="vertical-align:middle;padding-right:12px;"><img src="{_logo_url()}" width="34" height="31" alt="RONDO" style="display:block;border:0;outline:none;width:34px;height:31px;"></td>
            <td style="vertical-align:middle;font-family:{FONTE};font-size:20px;line-height:24px;font-weight:800;letter-spacing:5px;color:#ffffff;">RONDO</td>
          </tr></table></a>
        </td>
        <td align="right" style="vertical-align:middle;font-family:{FONTE};font-size:11px;line-height:16px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:#a1a1aa;">{escape(selo)}</td>
      </tr></table>
    </td></tr>
    <tr><td bgcolor="{VERDE}" style="background:{VERDE};height:3px;font-size:0;line-height:0;">&nbsp;</td></tr>
    <tr><td bgcolor="{CARTAO}" style="background:{CARTAO};border-radius:{raio_cartao};padding:40px 36px 36px;font-family:{FONTE};color:{TEXTO};" class="borda">
{corpo}
    </td></tr>
{faixa_ajuda}
    <tr><td style="padding:28px 24px 0;font-family:{FONTE};font-size:12px;line-height:19px;color:{TEXTO3};" align="center">
      {rodape}
    </td></tr>
    <tr><td style="padding:16px 24px 0;font-family:{FONTE};font-size:12px;line-height:19px;color:{TEXTO3};" align="center">
      <a href="{site}" target="_blank" style="{link}">userondo.com.br</a>&nbsp;&nbsp;·&nbsp;&nbsp;<a href="{site}/termos" target="_blank" style="{link}">Termos de Uso</a>&nbsp;&nbsp;·&nbsp;&nbsp;<a href="{site}/privacidade" target="_blank" style="{link}">Política de Privacidade</a>
    </td></tr>
    <tr><td style="padding:10px 24px 0;font-family:{FONTE};font-size:12px;line-height:19px;color:{TEXTO3};" align="center">
      © {ano} RONDO · Vença o você de ontem.
    </td></tr>
  </table>
  <!--[if mso]></td></tr></table><![endif]-->
</td></tr>
</table>
</body>
</html>"""


def _texto(*partes: str) -> str:
    """a versão só de texto: os blocos separados por linha em branco, a assinatura e o rodapé"""
    return "\n\n".join(p for p in partes if p)


def _rodape_texto() -> str:
    return f"Precisa de ajuda? Fale com a gente em {config().email_contato}.\n{_site()}"


# ---------- o código de "Esqueci a senha", em PIXEL ART (pedido do dono, 2026-11-30: "nessa pegada de pixel art igual ao site") ----------
# O mundo da loja do site (vitrine/src/styles/loja.css): a noite roxa, o dourado de lanterna, o contorno quase preto e as bordas
# em degraus (luz em cima e à esquerda, sombra embaixo e à direita, sem cantos arredondados). A imagem do mago com o cadeado e o
# título "ESQUECEU A SENHA?" (desenhado em Press Start 2P) são arquivos do site, em vitrine/public/assets/email/. As letras de
# pixel (Pixelify Sans e Press Start 2P, também servidas pelo site) aparecem no Apple Mail e no iPhone; o Gmail não carrega
# fontes, e lá ficam as letras de reserva (Verdana e Courier), sem estragar o desenho.
PX_NOITE = "#120a26"       # o fundo
PX_PAINEL = "#1a1035"      # o quadro
PX_LUZ = "#33205e"         # a borda clara do quadro (em cima e à esquerda)
PX_SOMBRA = "#0b0618"      # a borda escura do quadro (embaixo e à direita) e a faixa de ajuda
PX_CONTORNO = "#1b0d06"
PX_TINTA = "#fff4dc"       # o texto (15:1 sobre o quadro)
PX_TINTA2 = "#cbb8e8"      # o texto apagado (9:1)
PX_TINTA3 = "#9d8cc4"      # o rodapé (6:1 sobre a noite)
PX_OURO = "#ffc83d"
PX_LETRA = "'Pixelify Sans', Verdana, Geneva, sans-serif"
PX_8BIT = "'Press Start 2P', 'Courier New', Courier, monospace"


def _quadro_pixel(conteudo: str, face: str, luz: str, sombra: str, contorno: str = PX_CONTORNO, borda: int = 4, folga: str = "0") -> str:
    """um quadro de pixel: o contorno escuro por fora e, por dentro, a luz em cima/à esquerda e a sombra embaixo/à direita"""
    return (f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>'
            f'<td bgcolor="{contorno}" style="background:{contorno};padding:{borda}px;">'
            f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>'
            f'<td bgcolor="{face}" style="background:{face};border-top:{borda}px solid {luz};border-left:{borda}px solid {luz};'
            f'border-bottom:{borda}px solid {sombra};border-right:{borda}px solid {sombra};padding:{folga};">{conteudo}</td>'
            f'</tr></table></td></tr></table>')


def codigo_redefinicao(nome: str, email: str, codigo: str, minutos: int = 15) -> Mensagem:
    """O código de 6 dígitos de "Esqueci a senha", no desenho de pixel art."""
    site, contato = _site(), config().email_contato
    assunto = "Seu código para redefinir a senha do RONDO"
    texto = _texto(
        _ola(nome),
        "Esqueceu a senha? Sem problema: até os magos esquecem. Use este código no app ou no site para criar uma senha nova.",
        f"Seu código é: {codigo}",
        f"Ele vale por {minutos} minutos e só pode ser usado uma vez. Não compartilhe este código com ninguém: a equipe do RONDO nunca pede o seu código ou a sua senha.",
        "Não foi você? É só ignorar este e-mail: a sua senha continua a mesma.",
        "Abraços,\nEquipe RONDO",
        _rodape_texto(),
        f"Você recebeu este e-mail porque alguém pediu para redefinir a senha da conta RONDO ligada a {email}. "
        "Este é um e-mail automático, não é preciso responder.",
    )
    p = f"margin:0 0 16px;font-family:{PX_LETRA};font-size:17px;line-height:26px;color:{PX_TINTA};"
    codigo_html = _quadro_pixel(
        f'<div style="font-family:{PX_8BIT};font-size:30px;line-height:38px;letter-spacing:10px;color:#2a1505;padding-left:10px;font-weight:700;">{escape(codigo)}</div>'
        f'<div style="margin-top:12px;font-family:{PX_8BIT};font-size:9px;line-height:14px;letter-spacing:1px;color:#6b3a08;">VALE {minutos} MIN · 1 USO</div>',
        PX_OURO, "#ffe9a0", "#d2921a", folga="22px 12px 18px",
    )
    divisor = f'<div style="height:4px;line-height:4px;font-size:0;background:{PX_LUZ};margin:28px 0 22px;">&nbsp;</div>'
    painel = f"""
          <img src="{site}/assets/email/titulo-esqueci.png" width="344" height="24" alt="ESQUECEU A SENHA?" style="display:block;border:0;outline:none;width:344px;max-width:100%;height:auto;margin:0 0 24px;">
          <p style="{p}">{escape(_ola(nome))}</p>
          <p style="{p}margin-bottom:22px;">Sem problema: até os magos esquecem. Use este código no app ou no site para criar uma senha nova:</p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" style="text-align:center;">{codigo_html}</td></tr></table>
          <p style="{p}margin:22px 0 0;font-size:15px;line-height:23px;color:{PX_TINTA2};">Por segurança, não compartilhe este código com ninguém. A equipe do RONDO nunca pede o seu código ou a sua senha.</p>
          {divisor}
          <p style="{p}font-size:15px;line-height:23px;color:{PX_TINTA2};"><strong style="color:{PX_TINTA};">Não foi você?</strong> É só ignorar este e-mail: a sua senha continua a mesma.</p>
          <p style="{p}margin:24px 0 0;">Abraços,<br><strong style="font-family:{PX_8BIT};font-size:11px;line-height:22px;color:{PX_OURO};font-weight:400;">EQUIPE RONDO</strong></p>"""
    ajuda = (f'<p style="margin:0;font-family:{PX_LETRA};font-size:15px;line-height:22px;color:{PX_TINTA2};">'
             f'<strong style="color:{PX_TINTA};">Precisa de ajuda?</strong> Fale com a gente em '
             f'<a href="mailto:{escape(contato, quote=True)}" style="color:{PX_OURO};font-weight:600;text-decoration:none;">{escape(contato)}</a>.</p>')
    link = f"color:{PX_TINTA3};text-decoration:underline;"
    rodape = (f"Você recebeu este e-mail porque alguém pediu para redefinir a senha da conta RONDO ligada a "
              f'<span style="color:{PX_TINTA2};">{escape(email)}</span>. Este é um e-mail automático, não é preciso responder.')
    previa = f"Seu código é {codigo}. Ele vale por {minutos} minutos."
    imagem = (f'<img src="{site}/assets/email/esqueci-senha.jpg" width="536" alt="Um mascote mago do RONDO, de chapéu roxo e cajado, '
              f'pensando ao lado de um cadeado dourado com uma senha escondida, numa floresta ao pôr do sol." '
              f'style="display:block;border:0;outline:none;width:100%;max-width:536px;height:auto;">')
    cartao = (f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">'
              f'<tr><td class="borda" style="padding:34px 32px 30px;">{painel}</td></tr>'
              f'<tr><td class="borda" bgcolor="{PX_SOMBRA}" style="background:{PX_SOMBRA};padding:18px 32px;">{ajuda}</td></tr></table>')
    html = f"""<!DOCTYPE html>
<html lang="pt-BR" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<meta name="x-apple-disable-message-reformatting">
<meta name="format-detection" content="telephone=no, date=no, address=no, email=no">
<meta name="color-scheme" content="dark">
<meta name="supported-color-schemes" content="dark">
<title>RONDO</title>
<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->
<style>
  @font-face {{ font-family: 'Press Start 2P'; font-style: normal; font-weight: 400; src: url('{site}/assets/email/press-start-2p.woff2') format('woff2'); }}
  @font-face {{ font-family: 'Pixelify Sans'; font-style: normal; font-weight: 400 700; src: url('{site}/assets/email/pixelify-sans.woff2') format('woff2'); }}
  @font-face {{ font-family: 'Pixelify Sans'; font-style: normal; font-weight: 400 700; src: url('{site}/assets/email/pixelify-sans-ext.woff2') format('woff2'); unicode-range: U+0100-024F; }}
  @media only screen and (max-width: 600px) {{
    .borda {{ padding-left: 20px !important; padding-right: 20px !important; }}
    .fora {{ padding: 20px 10px !important; }}
  }}
</style>
</head>
<body style="margin:0;padding:0;background:{PX_NOITE};-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;mso-hide:all;font-size:1px;line-height:1px;color:{PX_NOITE};">{escape(previa)}&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="{PX_NOITE}" style="background:{PX_NOITE};">
<tr><td align="center" class="fora" style="padding:36px 16px;">
  <!--[if mso]><table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" align="center"><tr><td><![endif]-->
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
    <tr><td align="center" style="padding:0 0 22px;">
      <a href="{site}" target="_blank" style="text-decoration:none;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
        <td style="vertical-align:middle;padding-right:12px;"><img src="{_logo_url()}" width="30" height="27" alt="RONDO" style="display:block;border:0;outline:none;width:30px;height:27px;"></td>
        <td style="vertical-align:middle;font-family:{PX_8BIT};font-size:14px;line-height:18px;letter-spacing:3px;color:{PX_TINTA};">RONDO</td>
      </tr></table></a>
    </td></tr>
    <tr><td bgcolor="{PX_CONTORNO}" style="background:{PX_CONTORNO};padding:4px;">{imagem}</td></tr>
    <tr><td style="height:14px;line-height:14px;font-size:0;">&nbsp;</td></tr>
    <tr><td>{_quadro_pixel(cartao, PX_PAINEL, PX_LUZ, PX_SOMBRA)}</td></tr>
    <tr><td style="padding:28px 24px 0;font-family:{PX_LETRA};font-size:12px;line-height:19px;color:{PX_TINTA3};" align="center">{rodape}</td></tr>
    <tr><td style="padding:16px 24px 0;font-family:{PX_LETRA};font-size:12px;line-height:19px;color:{PX_TINTA3};" align="center">
      <a href="{site}" target="_blank" style="{link}">userondo.com.br</a>&nbsp;&nbsp;·&nbsp;&nbsp;<a href="{site}/termos" target="_blank" style="{link}">Termos de Uso</a>&nbsp;&nbsp;·&nbsp;&nbsp;<a href="{site}/privacidade" target="_blank" style="{link}">Política de Privacidade</a>
    </td></tr>
    <tr><td style="padding:10px 24px 0;font-family:{PX_8BIT};font-size:9px;line-height:16px;letter-spacing:1px;color:{PX_TINTA3};" align="center">© {datetime.now().year} RONDO <span style="font-family:{PX_LETRA};font-size:12px;letter-spacing:0;">· Vença o você de ontem.</span></td></tr>
  </table>
  <!--[if mso]></td></tr></table><![endif]-->
</td></tr>
</table>
</body>
</html>"""
    return Mensagem(assunto, texto, html)


# ---------- avisos de segurança (com o botão "Proteger minha conta") ----------
def _aviso(assunto: str, titulo: str, nome: str, email: str, linhas: list[tuple[str, str]], explicacao: str,
           link_proteger: str, motivo: str) -> Mensagem:
    """Um aviso de segurança: o que aconteceu (com quando e onde), "se foi você, tudo certo" e o botão de proteger a conta."""
    corpo = f"""      {_titulo(titulo)}
      {_p(escape(_ola(nome)))}
      {_p(escape(explicacao), 20)}
      {_detalhes(linhas)}
      {_p(f'<strong style="color:{TEXTO};">Foi você?</strong> Então está tudo certo, não precisa fazer nada.')}
      <p style="margin:0 0 16px;padding-top:20px;border-top:1px solid {LINHA};font-family:{FONTE};font-size:16px;line-height:26px;color:{TEXTO2};">
        <strong style="color:{TEXTO};">Não foi você?</strong> Proteja a sua conta agora: todos os aparelhos saem da conta na hora e você cria uma senha nova.
      </p>
      {_botao("Proteger minha conta", link_proteger)}
      <p style="margin:14px 0 0;font-family:{FONTE};font-size:12px;line-height:18px;color:{TEXTO3};">O botão vale por 7 dias. Se ele não abrir, copie este endereço no navegador:<br>
        <span style="color:{TEXTO2};word-break:break-all;">{escape(link_proteger)}</span></p>
      {_assinatura()}"""
    detalhes = "\n".join(f"{k}: {v}" for k, v in linhas)
    texto = _texto(
        _ola(nome), explicacao, detalhes,
        "Foi você? Então está tudo certo, não precisa fazer nada.",
        "Não foi você? Proteja a sua conta agora: todos os aparelhos saem da conta na hora e você cria uma senha nova.\n"
        f"Proteger minha conta (vale por 7 dias): {link_proteger}",
        "Abraços,\nEquipe RONDO",
        _rodape_texto(),
        f"Você recebeu este e-mail porque {motivo} na conta RONDO ligada a {email}. "
        "É um aviso de segurança automático e não dá para desligar; não é preciso responder.",
    )
    rodape = (
        f"Você recebeu este e-mail porque {escape(motivo)} na conta RONDO ligada a "
        f'<span style="color:{TEXTO2};">{escape(email)}</span>. É um aviso de segurança automático e não dá para desligar; '
        "não é preciso responder."
    )
    return Mensagem(assunto, texto, _pagina(f"{titulo}. Foi você? Se não foi, proteja a sua conta.", "Segurança", corpo, rodape))


def senha_alterada(nome: str, email: str, quando: str, aparelho: str, link_proteger: str) -> Mensagem:
    return _aviso(
        "A senha da sua conta RONDO foi alterada", "Sua senha foi alterada", nome, email,
        [("Quando", quando), ("Onde", aparelho)],
        "A senha da sua conta no RONDO acabou de ser trocada. Os outros aparelhos saíram da conta e precisam da senha nova para entrar.",
        link_proteger, "a senha foi alterada",
    )


def entrada_nova(nome: str, email: str, quando: str, aparelho: str, link_proteger: str) -> Mensagem:
    return _aviso(
        "Entrada nova na sua conta RONDO", "Entrada nova na sua conta", nome, email,
        [("Quando", quando), ("Onde", aparelho)],
        "Alguém entrou na sua conta do RONDO por um aparelho ou navegador que ela ainda não tinha usado.",
        link_proteger, "houve uma entrada por um aparelho novo",
    )


def dois_fatores_mudou(nome: str, email: str, ligou: bool, quando: str, aparelho: str, link_proteger: str) -> Mensagem:
    if ligou:
        return _aviso(
            "Verificação em duas etapas ligada na sua conta RONDO", "Verificação em duas etapas ligada", nome, email,
            [("Quando", quando), ("Onde", aparelho)],
            "A verificação em duas etapas foi ligada na sua conta. A partir de agora, para entrar com a senha, também é preciso o código do aplicativo autenticador.",
            link_proteger, "a verificação em duas etapas foi ligada",
        )
    return _aviso(
        "Verificação em duas etapas desligada na sua conta RONDO", "Verificação em duas etapas desligada", nome, email,
        [("Quando", quando), ("Onde", aparelho)],
        "A verificação em duas etapas foi desligada na sua conta. Para entrar, agora basta a senha.",
        link_proteger, "a verificação em duas etapas foi desligada",
    )


# ---------- o suporte do site (rotas/suporte.py) ----------
def suporte_recebido(protocolo: int, rotulo: str, email: str, nome: str | None = None, mensagem: str | None = None) -> Mensagem:
    """A confirmação para quem escreveu no suporte, com o protocolo. A cópia da mensagem e o nome só vão para quem estava na
    conta (e-mail confirmado): sem conta, qualquer um poderia digitar o e-mail de outra pessoa e fazer o RONDO mandar a ela um
    texto escrito por ele. As respostas a este e-mail vão para o contato do RONDO (o suporte responde por ele)."""
    numero = f"#{protocolo}"
    assunto = f"Recebemos sua mensagem (protocolo {numero})"
    ola = _ola(nome)
    explicacao = ("Recebemos a sua mensagem no suporte do RONDO e ela já está com a nossa equipe. "
                  f"Vamos responder por e-mail, neste endereço ({email}).")
    dica = "Se quiser acrescentar alguma coisa, é só responder a este e-mail e citar o protocolo."
    linhas = [("Protocolo", numero), ("Assunto", rotulo)]
    corpo = f"""      {_titulo("Recebemos sua mensagem")}
      {_p(escape(ola))}
      {_p(escape(explicacao), 20)}
      {_detalhes(linhas)}
      {(f'<p style="margin:0 0 10px;font-family:{FONTE};font-size:13px;line-height:18px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:{TEXTO3};">Sua mensagem</p>' + _citacao(mensagem)) if mensagem else ""}
      {_p(escape(dica), 0)}
      {_assinatura()}"""
    texto = _texto(
        ola, explicacao, "\n".join(f"{k}: {v}" for k, v in linhas),
        f"Sua mensagem:\n{mensagem}" if mensagem else "",
        dica, "Abraços,\nEquipe RONDO", _rodape_texto(),
        f"Você recebeu este e-mail porque uma mensagem foi enviada ao suporte do RONDO informando {email} para a resposta.",
    )
    rodape = (f'Você recebeu este e-mail porque uma mensagem foi enviada ao suporte do RONDO informando '
              f'<span style="color:{TEXTO2};">{escape(email)}</span> para a resposta.')
    return Mensagem(assunto, texto, _pagina(f"Protocolo {numero}: a sua mensagem chegou à equipe do RONDO.", "Suporte", corpo, rodape))


def suporte_equipe(protocolo: int, rotulo: str, email: str, nome: str | None, conta: str | None, mensagem: str, quando: str) -> Mensagem:
    """A mensagem nova do suporte, para a equipe. Ao responder no Gmail, a resposta vai direto para a pessoa (o servidor manda
    este e-mail com "responder para" o e-mail dela)."""
    numero = f"#{protocolo}"
    de = f"{nome} <{email}>" if nome else email
    assunto = f"[Suporte {numero}] {rotulo}: {nome or email}"
    linhas = [("Protocolo", numero), ("Assunto", rotulo), ("De", de),
              ("Conta", conta or "sem conta no site"), ("Recebida", quando)]
    resposta = f"Re: [Suporte {numero}] {rotulo}"
    link = f"mailto:{email}?subject={quote(resposta)}"
    corpo = f"""      {_titulo("Nova mensagem no suporte")}
      {_detalhes(linhas)}
      <p style="margin:0 0 10px;font-family:{FONTE};font-size:13px;line-height:18px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:{TEXTO3};">Mensagem</p>
      {_citacao(mensagem)}
      {_botao("Responder", link, VERDE)}
      <p style="margin:14px 0 0;font-family:{FONTE};font-size:13px;line-height:20px;color:{TEXTO3};">Ou use o "Responder" do próprio e-mail: a resposta vai direto para {escape(email)}. Para sair pelo endereço do suporte, escolha {escape(config().email_contato)} no campo "De".</p>"""
    texto = _texto(
        "Nova mensagem no suporte do site.",
        "\n".join(f"{k}: {v}" for k, v in linhas),
        f"Mensagem:\n{mensagem}",
        f"Para responder, escreva para {email} (ou use o Responder deste e-mail).",
    )
    rodape = "Aviso interno da equipe RONDO: chegou uma mensagem no suporte do site."
    return Mensagem(assunto, texto, _pagina(f"{rotulo}: {mensagem[:90]}", "Suporte · Equipe", corpo, rodape, ajuda=False))


# ---------- denúncia nova (rotas/moderacao.py) ----------
def denuncia_equipe(tipo: str, motivo: str) -> Mensagem:
    """O aviso para a equipe de que chegou uma denúncia. Não leva o conteúdo denunciado: ele é analisado no app."""
    assunto = "RONDO: nova denúncia para analisar"
    explicacao = "Chegou uma denúncia nova. Abra o app em Perfil › Configurações › Denúncias para analisar."
    corpo = f"""      {_titulo("Nova denúncia")}
      {_p(escape(explicacao), 20)}
      {_detalhes([("Tipo", tipo), ("Motivo", motivo)])}
      {_p("O conteúdo denunciado não vai neste e-mail: ele fica no app, junto com as ações de moderação.", 0)}"""
    texto = _texto(f"Chegou uma denúncia ({tipo}, motivo: {motivo}).", "Abra o app em Perfil > Configurações > Denúncias para analisar.")
    rodape = "Aviso interno da equipe RONDO: chegou uma denúncia para a moderação."
    return Mensagem(assunto, texto, _pagina(f"Denúncia nova: {tipo}, {motivo}.", "Moderação · Equipe", corpo, rodape, ajuda=False))
