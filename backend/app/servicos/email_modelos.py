"""Os e-mails que o RONDO manda, cada um com uma versão em HTML (com a logo) e uma só de texto (para os programas que não mostram
HTML e para os filtros de spam, que desconfiam de e-mail só com HTML).

O HTML segue as regras de e-mail: tabelas para o layout, estilos escritos em cada elemento (o Gmail descarta boa parte do <style>),
nada de script nem de SVG, as imagens com endereço público (o site) e uma tabela fixa de 560 px só para o Outlook do Windows
(que ignora max-width). Tudo o que vem da pessoa (nome, e-mail, mensagem) passa por `html.escape`.

O desenho é PIXEL ART desde 2026-11-30 (pedido do dono: "nessa pegada de pixel art igual ao site"; antes, no mesmo dia, era
preto e branco): o mundo da loja do site (vitrine/src/styles/loja.css), com a noite roxa, o dourado de lanterna, o contorno
quase preto e as bordas em degraus (luz em cima e à esquerda, sombra embaixo e à direita, sem cantos arredondados). Cada e-mail
tem: a logo, a imagem do mascote (nos que têm uma: o mago do cadeado em "Esqueci a senha" e o mago do suporte), o quadro roxo
com o título em letra 8-bit, o texto, a assinatura e a faixa "Precisa de ajuda?", e o rodapé com o motivo, os links e o ©.

As imagens (mascotes e títulos) ficam no site, em vitrine/public/assets/email/. Os títulos são imagens porque o Gmail não carrega
fontes; para criar ou mudar um, edite TITULOS e rode backend/scripts/gerar_titulos_email.py. As letras de pixel do texto
(Pixelify Sans e Press Start 2P, servidas pelo site) aparecem no Apple Mail e no iPhone; no Gmail ficam as letras de reserva
(Verdana e Courier), sem estragar o desenho.

Há dois tipos: os das pessoas (código, avisos de segurança, a confirmação do suporte) e os da equipe (mensagem nova no suporte,
denúncia nova), que usam o mesmo desenho, sem a assinatura nem a faixa de ajuda."""
from dataclasses import dataclass
from datetime import datetime
from html import escape
from urllib.parse import quote

from app.config import config

# ---------- as cores e as letras do mundo de pixel ----------
PX_NOITE = "#120a26"       # o fundo
PX_PAINEL = "#1a1035"      # o quadro
PX_LUZ = "#33205e"         # a borda clara do quadro (em cima e à esquerda)
PX_SOMBRA = "#0b0618"      # a borda escura do quadro (embaixo e à direita) e a faixa de ajuda
PX_FUNDO_CAIXA = "#120a28"  # as caixas dentro do quadro (detalhes, mensagem): afundadas
PX_CONTORNO = "#1b0d06"
PX_TINTA = "#fff4dc"       # o texto (15:1 sobre o quadro)
PX_TINTA2 = "#cbb8e8"      # o texto apagado (9:1)
PX_TINTA3 = "#9d8cc4"      # rótulos e rodapé (6:1 sobre a noite)
PX_OURO = "#ffc83d"
PX_OURO_LUZ = "#ffe9a0"
PX_OURO_SOMBRA = "#d2921a"
PX_MARROM = "#2a1505"      # o texto sobre o dourado (11:1)
PX_LETRA = "'Pixelify Sans', Verdana, Geneva, sans-serif"
PX_8BIT = "'Press Start 2P', 'Courier New', Courier, monospace"

# os títulos em letra 8-bit: chave -> (texto, cor). Cada um é a imagem vitrine/public/assets/email/titulo-<chave>.png, feita por
# backend/scripts/gerar_titulos_email.py (Press Start 2P de 40 px, mostrada pela metade: cada letra ocupa 20 x 24 px)
TITULOS: dict[str, tuple[str, str]] = {
    "esqueci": ("ESQUECEU A SENHA?", PX_OURO),
    "senha-alterada": ("SENHA ALTERADA", PX_OURO),
    "entrada-nova": ("ENTRADA NOVA", PX_OURO),
    "2fa-ligada": ("DUAS ETAPAS: ON", PX_OURO),
    "2fa-desligada": ("DUAS ETAPAS: OFF", PX_OURO),
    "recebido": ("MENSAGEM RECEBIDA", PX_OURO),
    "confirme-email": ("CONFIRME O E-MAIL", PX_OURO),
    "email-alterado": ("E-MAIL ALTERADO", PX_OURO),
    "suporte": ("NOVA MENSAGEM", PX_TINTA),
    "denuncia": ("NOVA DENUNCIA", PX_TINTA),
}
# as imagens dos mascotes (1120 px de largura, mostradas com 536): chave -> texto alternativo
IMAGENS = {
    "esqueci-senha": "Um mascote mago do RONDO, de chapéu roxo e cajado, pensando ao lado de um cadeado dourado com uma senha "
                     "escondida, numa floresta ao pôr do sol.",
    "suporte": "Um mascote mago do RONDO, de chapéu e fone de ouvido, acenando atrás de um notebook do suporte, numa floresta ao "
               "pôr do sol.",
}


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


# ---------- as peças ----------
def _quadro_pixel(conteudo: str, face: str, luz: str, sombra: str, contorno: str = PX_CONTORNO, borda: int = 4,
                  folga: str = "0", cheio: bool = True) -> str:
    """um quadro de pixel: o contorno escuro por fora e, por dentro, a luz em cima/à esquerda e a sombra embaixo/à direita"""
    largura = ' width="100%"' if cheio else ""
    return (f'<table role="presentation"{largura} cellpadding="0" cellspacing="0" border="0"><tr>'
            f'<td bgcolor="{contorno}" style="background:{contorno};padding:{borda}px;">'
            f'<table role="presentation"{largura} cellpadding="0" cellspacing="0" border="0"><tr>'
            f'<td bgcolor="{face}" style="background:{face};border-top:{borda}px solid {luz};border-left:{borda}px solid {luz};'
            f'border-bottom:{borda}px solid {sombra};border-right:{borda}px solid {sombra};padding:{folga};">{conteudo}</td>'
            f'</tr></table></td></tr></table>')


def _caixa(conteudo: str, folga: str = "14px 18px") -> str:
    """uma caixa afundada dentro do quadro (sombra em cima/à esquerda, luz embaixo/à direita)"""
    return (f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px;"><tr>'
            f'<td bgcolor="{PX_FUNDO_CAIXA}" style="background:{PX_FUNDO_CAIXA};border-top:4px solid {PX_SOMBRA};border-left:4px solid {PX_SOMBRA};'
            f'border-bottom:4px solid {PX_LUZ};border-right:4px solid {PX_LUZ};padding:{folga};">{conteudo}</td></tr></table>')


def _titulo(chave: str) -> str:
    texto = TITULOS[chave][0]
    largura = 20 * len(texto) + 4
    return (f'<img src="{_site()}/assets/email/titulo-{chave}.png" width="{largura}" height="24" alt="{escape(texto, quote=True)}" '
            f'style="display:block;border:0;outline:none;width:{largura}px;max-width:100%;height:auto;margin:0 0 24px;">')


def _p(texto_html: str, margem: int = 16, fraco: bool = False) -> str:
    tam, linha, cor = (15, 23, PX_TINTA2) if fraco else (17, 26, PX_TINTA)
    return f'<p style="margin:0 0 {margem}px;font-family:{PX_LETRA};font-size:{tam}px;line-height:{linha}px;color:{cor};">{texto_html}</p>'


def _forte(texto: str) -> str:
    return f'<strong style="color:{PX_TINTA};">{escape(texto)}</strong>'


def _rotulo(texto: str) -> str:
    """o rótulo pequeno em letra 8-bit acima de uma caixa ("SUA MENSAGEM")"""
    return f'<p style="margin:0 0 10px;font-family:{PX_8BIT};font-size:10px;line-height:14px;letter-spacing:1px;color:{PX_TINTA3};">{escape(texto)}</p>'


def _paragrafos(texto: str) -> str:
    """o texto livre de alguém (a mensagem do suporte), escapado e com as quebras de linha mantidas"""
    return escape(texto).replace("\r\n", "\n").replace("\n", "<br>")


def _divisor() -> str:
    return f'<div style="height:4px;line-height:4px;font-size:0;background:{PX_LUZ};margin:28px 0 22px;">&nbsp;</div>'


def _assinatura() -> str:
    return (f'<p style="margin:28px 0 0;font-family:{PX_LETRA};font-size:17px;line-height:26px;color:{PX_TINTA};">Abraços,<br>'
            f'<strong style="font-family:{PX_8BIT};font-size:11px;line-height:22px;color:{PX_OURO};font-weight:400;">EQUIPE RONDO</strong></p>')


def _detalhes(linhas: list[tuple[str, str]], html: dict[str, str] | None = None) -> str:
    """a caixa com "rótulo: valor" (quando, onde, protocolo...); `html` troca o valor de um rótulo por um HTML pronto (um e-mail)"""
    html = html or {}
    tabela = "".join(
        f'<tr><td style="padding:6px 0;font-family:{PX_LETRA};font-size:14px;line-height:20px;color:{PX_TINTA3};width:96px;vertical-align:top;">{escape(k)}</td>'
        f'<td style="padding:6px 0;font-family:{PX_LETRA};font-size:15px;line-height:20px;color:{PX_TINTA};font-weight:600;word-break:break-word;">{html.get(k, escape(v))}</td></tr>'
        for k, v in linhas
    )
    return _caixa(f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">{tabela}</table>', "10px 18px")


def _citacao(texto: str) -> str:
    """a mensagem de alguém, numa caixa afundada com o fio dourado à esquerda"""
    return _caixa(f'<div style="border-left:4px solid {PX_OURO};padding-left:14px;font-family:{PX_LETRA};font-size:16px;line-height:24px;'
                  f'color:{PX_TINTA};word-break:break-word;">{_paragrafos(texto)}</div>', "16px 18px")


def _botao(texto: str, link: str) -> str:
    """o botão de pixel da loja: dourado, com o contorno e as bordas em degrau (o link ocupa todo o botão, até no Outlook)"""
    a = (f'<a href="{escape(link, quote=True)}" target="_blank" style="display:inline-block;padding:14px 22px 12px;font-family:{PX_8BIT};'
         f'font-size:12px;line-height:16px;letter-spacing:1px;color:{PX_MARROM};text-decoration:none;">{escape(texto.upper())}</a>')
    return f'<div style="margin:8px 0 4px;">{_quadro_pixel(a, PX_OURO, PX_OURO_LUZ, PX_OURO_SOMBRA, cheio=False)}</div>'


def _pagina(previa: str, corpo: str, rodape: str, ajuda: bool = True, imagem: str | None = None) -> str:
    """O esqueleto comum: a logo, a imagem do mascote (se houver), o quadro roxo com o conteúdo e a faixa de ajuda, e o rodapé."""
    site, contato = _site(), config().email_contato
    ano = datetime.now().year
    link = f"color:{PX_TINTA3};text-decoration:underline;"
    bloco_imagem = (
        f"""    <tr><td bgcolor="{PX_CONTORNO}" style="background:{PX_CONTORNO};padding:4px;"><img src="{site}/assets/email/{imagem}.jpg" width="512" alt="{escape(IMAGENS[imagem], quote=True)}" style="display:block;border:0;outline:none;width:100%;max-width:512px;height:auto;"></td></tr>
    <tr><td style="height:14px;line-height:14px;font-size:0;">&nbsp;</td></tr>"""
        if imagem else ""
    )
    faixa_ajuda = (
        f'<tr><td class="borda" bgcolor="{PX_SOMBRA}" style="background:{PX_SOMBRA};padding:18px 32px;">'
        f'<p style="margin:0;font-family:{PX_LETRA};font-size:15px;line-height:22px;color:{PX_TINTA2};">'
        f'<strong style="color:{PX_TINTA};">Precisa de ajuda?</strong> Fale com a gente em '
        f'<a href="mailto:{escape(contato, quote=True)}" style="color:{PX_OURO};font-weight:600;text-decoration:none;">{escape(contato)}</a>.</p></td></tr>'
        if ajuda else ""
    )
    cartao = (f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">'
              f'<tr><td class="borda" style="padding:34px 32px 30px;">{corpo}</td></tr>{faixa_ajuda}</table>')
    return f"""<!DOCTYPE html>
<html lang="pt-BR" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<meta name="x-apple-disable-message-reformatting">
<meta name="format-detection" content="telephone=no, date=no, address=no, email=no">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>RONDO</title>
<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->
<style>
  @font-face {{ font-family: 'Press Start 2P'; font-style: normal; font-weight: 400; src: url('{site}/assets/email/press-start-2p.woff2') format('woff2'); }}
  @font-face {{ font-family: 'Pixelify Sans'; font-style: normal; font-weight: 400 700; src: url('{site}/assets/email/pixelify-sans.woff2') format('woff2'); }}
  @font-face {{ font-family: 'Pixelify Sans'; font-style: normal; font-weight: 400 700; src: url('{site}/assets/email/pixelify-sans-ext.woff2') format('woff2'); unicode-range: U+0100-024F; }}
  @media only screen and (max-width: 600px) {{
    .borda {{ padding-left: 20px !important; padding-right: 20px !important; }}
    .fora {{ padding: 16px 8px !important; }}
    .caixa {{ padding: 22px 12px 24px !important; }}
  }}
</style>
</head>
<body style="margin:0;padding:0;background:#ffffff;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;mso-hide:all;font-size:1px;line-height:1px;color:#ffffff;">{escape(previa)}&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="background:#ffffff;">
<tr><td align="center" class="fora" style="padding:32px 16px;">
  <!--[if mso]><table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" align="center"><tr><td><![endif]-->
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;"><tr>
  <td bgcolor="{PX_NOITE}" class="caixa" style="background:{PX_NOITE};border:4px solid {PX_CONTORNO};padding:30px 20px 30px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
    <tr><td align="center" style="padding:0 0 22px;">
      <a href="{site}" target="_blank" style="text-decoration:none;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
        <td style="vertical-align:middle;padding-right:12px;"><img src="{_logo_url()}" width="30" height="27" alt="RONDO" style="display:block;border:0;outline:none;width:30px;height:27px;"></td>
        <td style="vertical-align:middle;font-family:{PX_8BIT};font-size:14px;line-height:18px;letter-spacing:3px;color:{PX_TINTA};">RONDO</td>
      </tr></table></a>
    </td></tr>
{bloco_imagem}
    <tr><td>{_quadro_pixel(cartao, PX_PAINEL, PX_LUZ, PX_SOMBRA)}</td></tr>
    <tr><td style="padding:28px 24px 0;font-family:{PX_LETRA};font-size:12px;line-height:19px;color:{PX_TINTA3};" align="center">{rodape}</td></tr>
    <tr><td style="padding:16px 24px 0;font-family:{PX_LETRA};font-size:12px;line-height:19px;color:{PX_TINTA3};" align="center">
      <a href="{site}" target="_blank" style="{link}">userondo.com.br</a>&nbsp;&nbsp;·&nbsp;&nbsp;<a href="{site}/termos" target="_blank" style="{link}">Termos de Uso</a>&nbsp;&nbsp;·&nbsp;&nbsp;<a href="{site}/privacidade" target="_blank" style="{link}">Política de Privacidade</a>
    </td></tr>
    <tr><td style="padding:10px 24px 0;font-family:{PX_8BIT};font-size:9px;line-height:16px;letter-spacing:1px;color:{PX_TINTA3};" align="center">© {ano} RONDO <span style="font-family:{PX_LETRA};font-size:12px;letter-spacing:0;">· Vença o você de ontem.</span></td></tr>
  </table>
  </td></tr></table>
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


def _span(email: str, cor: str = PX_TINTA2) -> str:
    """um e-mail no meio do texto: já como link na cor do texto, senão o Gmail o transforma num link azul sublinhado"""
    return f'<a href="mailto:{escape(email, quote=True)}" style="color:{cor};text-decoration:none;">{escape(email)}</a>'


# ---------- o código de "Esqueci a senha" (com o mago do cadeado) ----------
def codigo_redefinicao(nome: str, email: str, codigo: str, minutos: int = 15) -> Mensagem:
    """O código de 6 dígitos de "Esqueci a senha"."""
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
    codigo_html = _quadro_pixel(
        f'<div style="font-family:{PX_8BIT};font-size:30px;line-height:38px;letter-spacing:10px;color:{PX_MARROM};padding-left:10px;font-weight:700;">{escape(codigo)}</div>'
        f'<div style="margin-top:12px;font-family:{PX_8BIT};font-size:9px;line-height:14px;letter-spacing:1px;color:#6b3a08;">VALE {minutos} MIN · 1 USO</div>',
        PX_OURO, PX_OURO_LUZ, PX_OURO_SOMBRA, folga="22px 12px 18px",
    )
    corpo = f"""
          {_titulo("esqueci")}
          {_p(escape(_ola(nome)))}
          {_p("Sem problema: até os magos esquecem. Use este código no app ou no site para criar uma senha nova:", 22)}
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" style="text-align:center;">{codigo_html}</td></tr></table>
          <div style="height:22px;line-height:22px;font-size:0;">&nbsp;</div>
          {_p("Por segurança, não compartilhe este código com ninguém. A equipe do RONDO nunca pede o seu código ou a sua senha.", 0, fraco=True)}
          {_divisor()}
          {_p(f'{_forte("Não foi você?")} É só ignorar este e-mail: a sua senha continua a mesma.', 0, fraco=True)}
          {_assinatura()}"""
    rodape = (f"Você recebeu este e-mail porque alguém pediu para redefinir a senha da conta RONDO ligada a {_span(email)}. "
              "Este é um e-mail automático, não é preciso responder.")
    previa = f"Seu código é {codigo}. Ele vale por {minutos} minutos."
    return Mensagem(assunto, texto, _pagina(previa, corpo, rodape, imagem="esqueci-senha"))


# ---------- a troca do e-mail da conta: o código vai para o e-mail novo ----------
def codigo_troca_email(nome: str, email_novo: str, codigo: str, minutos: int = 15) -> Mensagem:
    """O código de 6 dígitos que confirma o e-mail novo da conta (o pedido foi feito no app, com a senha)."""
    assunto = "Confirme o seu novo e-mail no RONDO"
    texto = _texto(
        _ola(nome),
        "Você pediu para trocar o e-mail da sua conta do RONDO para este endereço. Use este código no app para confirmar:",
        f"Seu código é: {codigo}",
        f"Ele vale por {minutos} minutos e só pode ser usado uma vez. Não compartilhe este código com ninguém.",
        "Não foi você? É só ignorar este e-mail: nada muda na conta.",
        "Abraços,\nEquipe RONDO",
        _rodape_texto(),
        f"Você recebeu este e-mail porque alguém pediu para usar {email_novo} numa conta do RONDO. "
        "Este é um e-mail automático, não é preciso responder.",
    )
    codigo_html = _quadro_pixel(
        f'<div style="font-family:{PX_8BIT};font-size:30px;line-height:38px;letter-spacing:10px;color:{PX_MARROM};padding-left:10px;font-weight:700;">{escape(codigo)}</div>'
        f'<div style="margin-top:12px;font-family:{PX_8BIT};font-size:9px;line-height:14px;letter-spacing:1px;color:#6b3a08;">VALE {minutos} MIN · 1 USO</div>',
        PX_OURO, PX_OURO_LUZ, PX_OURO_SOMBRA, folga="22px 12px 18px",
    )
    corpo = f"""
          {_titulo("confirme-email")}
          {_p(escape(_ola(nome)))}
          {_p("Você pediu para trocar o e-mail da sua conta do RONDO para este endereço. Use este código no app para confirmar:", 22)}
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" style="text-align:center;">{codigo_html}</td></tr></table>
          <div style="height:22px;line-height:22px;font-size:0;">&nbsp;</div>
          {_p("Por segurança, não compartilhe este código com ninguém. A equipe do RONDO nunca pede o seu código ou a sua senha.", 0, fraco=True)}
          {_divisor()}
          {_p(f'{_forte("Não foi você?")} É só ignorar este e-mail: nada muda na conta.', 0, fraco=True)}
          {_assinatura()}"""
    rodape = (f"Você recebeu este e-mail porque alguém pediu para usar {_span(email_novo)} numa conta do RONDO. "
              "Este é um e-mail automático, não é preciso responder.")
    return Mensagem(assunto, texto, _pagina(f"Seu código é {codigo}. Ele vale por {minutos} minutos.", corpo, rodape))


# ---------- avisos de segurança (com o botão "Proteger minha conta") ----------
def _aviso(assunto: str, titulo: str, chave_titulo: str, nome: str, email: str, linhas: list[tuple[str, str]], explicacao: str,
           link_proteger: str, motivo: str) -> Mensagem:
    """Um aviso de segurança: o que aconteceu (com quando e onde), "se foi você, tudo certo" e o botão de proteger a conta."""
    corpo = f"""
          {_titulo(chave_titulo)}
          {_p(escape(_ola(nome)))}
          {_p(escape(explicacao), 22)}
          {_detalhes(linhas)}
          {_p(f'{_forte("Foi você?")} Então está tudo certo, não precisa fazer nada.', 0)}
          {_divisor()}
          {_p(f'{_forte("Não foi você?")} Proteja a sua conta agora: todos os aparelhos saem da conta na hora e você cria uma senha nova.', 18)}
          {_botao("Proteger minha conta", link_proteger)}
          <p style="margin:16px 0 0;font-family:{PX_LETRA};font-size:13px;line-height:19px;color:{PX_TINTA3};">O botão vale por 7 dias. Se ele não abrir, copie este endereço no navegador:<br>
            <span style="color:{PX_TINTA2};word-break:break-all;">{escape(link_proteger)}</span></p>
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
    rodape = (f"Você recebeu este e-mail porque {escape(motivo)} na conta RONDO ligada a {_span(email)}. "
              "É um aviso de segurança automático e não dá para desligar; não é preciso responder.")
    return Mensagem(assunto, texto, _pagina(f"{titulo}. Foi você? Se não foi, proteja a sua conta.", corpo, rodape))


def senha_alterada(nome: str, email: str, quando: str, aparelho: str, link_proteger: str) -> Mensagem:
    return _aviso(
        "A senha da sua conta RONDO foi alterada", "Sua senha foi alterada", "senha-alterada", nome, email,
        [("Quando", quando), ("Onde", aparelho)],
        "A senha da sua conta no RONDO acabou de ser trocada. Os outros aparelhos saíram da conta e precisam da senha nova para entrar.",
        link_proteger, "a senha foi alterada",
    )


def email_alterado(nome: str, email_antigo: str, email_novo: str, quando: str, aparelho: str, link_proteger: str) -> Mensagem:
    """O aviso mandado ao e-mail ANTIGO quando o e-mail da conta muda. O botão devolve a conta a este e-mail (por 7 dias)."""
    return _aviso(
        "O e-mail da sua conta RONDO foi alterado", "O e-mail da sua conta foi alterado", "email-alterado", nome, email_antigo,
        [("Novo e-mail", email_novo), ("Quando", quando), ("Onde", aparelho)],
        "O e-mail da sua conta no RONDO acabou de ser trocado. A partir de agora, a conta entra e recebe os avisos pelo e-mail "
        "novo. Se não foi você, o botão abaixo devolve a conta para este e-mail e tira ela de todos os aparelhos.",
        link_proteger, "o e-mail foi alterado",
    )


def entrada_nova(nome: str, email: str, quando: str, aparelho: str, link_proteger: str) -> Mensagem:
    return _aviso(
        "Entrada nova na sua conta RONDO", "Entrada nova na sua conta", "entrada-nova", nome, email,
        [("Quando", quando), ("Onde", aparelho)],
        "Alguém entrou na sua conta do RONDO por um aparelho ou navegador que ela ainda não tinha usado.",
        link_proteger, "houve uma entrada por um aparelho novo",
    )


def dois_fatores_mudou(nome: str, email: str, ligou: bool, quando: str, aparelho: str, link_proteger: str) -> Mensagem:
    if ligou:
        return _aviso(
            "Verificação em duas etapas ligada na sua conta RONDO", "Verificação em duas etapas ligada", "2fa-ligada", nome, email,
            [("Quando", quando), ("Onde", aparelho)],
            "A verificação em duas etapas foi ligada na sua conta. A partir de agora, para entrar com a senha, também é preciso o código do aplicativo autenticador.",
            link_proteger, "a verificação em duas etapas foi ligada",
        )
    return _aviso(
        "Verificação em duas etapas desligada na sua conta RONDO", "Verificação em duas etapas desligada", "2fa-desligada", nome, email,
        [("Quando", quando), ("Onde", aparelho)],
        "A verificação em duas etapas foi desligada na sua conta. Para entrar, agora basta a senha.",
        link_proteger, "a verificação em duas etapas foi desligada",
    )


# ---------- o suporte do site (rotas/suporte.py), com o mago do suporte ----------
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
    corpo = f"""
          {_titulo("recebido")}
          {_p(escape(ola))}
          {_p("Recebemos a sua mensagem no suporte do RONDO e ela já está com a nossa equipe. Vamos responder por e-mail, neste "
               f"endereço ({_span(email, PX_TINTA)}).", 22)}
          {_detalhes(linhas)}
          {(_rotulo("SUA MENSAGEM") + _citacao(mensagem)) if mensagem else ""}
          {_p(escape(dica), 0, fraco=True)}
          {_assinatura()}"""
    texto = _texto(
        ola, explicacao, "\n".join(f"{k}: {v}" for k, v in linhas),
        f"Sua mensagem:\n{mensagem}" if mensagem else "",
        dica, "Abraços,\nEquipe RONDO", _rodape_texto(),
        f"Você recebeu este e-mail porque uma mensagem foi enviada ao suporte do RONDO informando {email} para a resposta.",
    )
    rodape = f"Você recebeu este e-mail porque uma mensagem foi enviada ao suporte do RONDO informando {_span(email)} para a resposta."
    return Mensagem(assunto, texto, _pagina(f"Protocolo {numero}: a sua mensagem chegou à equipe do RONDO.", corpo, rodape, imagem="suporte"))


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
    corpo = f"""
          {_titulo("suporte")}
          {_detalhes(linhas, {"De": (f"{escape(nome)} &lt;{_span(email, PX_TINTA)}&gt;" if nome else _span(email, PX_TINTA))})}
          {_rotulo("MENSAGEM")}
          {_citacao(mensagem)}
          {_botao("Responder", link)}
          <p style="margin:16px 0 0;font-family:{PX_LETRA};font-size:14px;line-height:21px;color:{PX_TINTA2};">Ou use o "Responder" do próprio e-mail: a resposta vai direto para {_span(email)}. Para sair pelo endereço do suporte, escolha {_span(config().email_contato)} no campo "De".</p>"""
    texto = _texto(
        "Nova mensagem no suporte do site.",
        "\n".join(f"{k}: {v}" for k, v in linhas),
        f"Mensagem:\n{mensagem}",
        f"Para responder, escreva para {email} (ou use o Responder deste e-mail).",
    )
    rodape = "Aviso interno da equipe RONDO: chegou uma mensagem no suporte do site."
    return Mensagem(assunto, texto, _pagina(f"{rotulo}: {mensagem[:90]}", corpo, rodape, ajuda=False, imagem="suporte"))


# ---------- denúncia nova (rotas/moderacao.py) ----------
def denuncia_equipe(tipo: str, motivo: str) -> Mensagem:
    """O aviso para a equipe de que chegou uma denúncia. Não leva o conteúdo denunciado: ele é analisado no app."""
    assunto = "RONDO: nova denúncia para analisar"
    explicacao = "Chegou uma denúncia nova. Abra o app em Perfil › Configurações › Denúncias para analisar."
    corpo = f"""
          {_titulo("denuncia")}
          {_p(escape(explicacao), 22)}
          {_detalhes([("Tipo", tipo), ("Motivo", motivo)])}
          {_p("O conteúdo denunciado não vai neste e-mail: ele fica no app, junto com as ações de moderação.", 0, fraco=True)}"""
    texto = _texto(f"Chegou uma denúncia ({tipo}, motivo: {motivo}).", "Abra o app em Perfil > Configurações > Denúncias para analisar.")
    rodape = "Aviso interno da equipe RONDO: chegou uma denúncia para a moderação."
    return Mensagem(assunto, texto, _pagina(f"Denúncia nova: {tipo}, {motivo}.", corpo, rodape, ajuda=False))
