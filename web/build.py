"""
build.py — Gera a versão web estática do Prisma em web/dist/.

Usa o MESMO frontend do app Windows (templates/app.html + static/app/), só que
com a configuração da versão web. O motor de processamento (web/engine) é
empacotado antes por build-engine.mjs. Requer apenas: pip install jinja2

    cd web && npm ci && npm run build
"""
import os
import re
import shutil
import sys
import time

from jinja2 import Environment, FileSystemLoader, select_autoescape

WEB = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(WEB)
DIST = os.path.join(WEB, "dist")
RELEASES = "https://github.com/GuGoulart/Prisma-Converter/releases"

# Espelho de CONVERSOES_WEB (web/engine/dados.js): o que converte dentro do navegador
CONVERSOES_WEB = {
    "csv": ["xlsx", "pdf", "png", "jpg", "docx", "pptx", "json", "webp"],
    "xlsx": ["csv", "pdf", "png", "jpg", "docx", "pptx", "json", "webp"],
    "json": ["csv", "xlsx", "pdf", "png", "jpg", "webp"],
    "pdf": ["docx", "pptx", "png", "jpg", "webp", "xlsx", "csv", "txt"],
    "png": ["pdf", "jpg", "webp", "docx", "pptx"],
    "jpg": ["pdf", "png", "webp", "docx", "pptx"],
    "webp": ["pdf", "png", "jpg", "docx", "pptx"],
    "heic": ["pdf", "png", "jpg", "webp", "docx", "pptx"],
    "docx": [], "ppt": [], "pptx": [],
}
# Formatos que o app Windows converte (para a web explicar o que falta)
CONVERSOES_WINDOWS = {
    "docx": ["pdf", "png", "jpg", "webp", "heic", "xlsx", "csv", "pptx"],
    "ppt": ["pdf", "docx", "xlsx", "csv", "png", "jpg", "webp", "heic", "pptx"],
    "pptx": ["pdf", "docx", "xlsx", "csv", "png", "jpg", "webp", "heic", "ppt"],
}

CONFIG = {
    "modo": "web",
    "conversoes": CONVERSOES_WEB,
    "todas": {**CONVERSOES_WEB, **CONVERSOES_WINDOWS},
    "limiteMb": 500,
    "downloads": {
        "leve": f"{RELEASES}/latest/download/Prisma-Setup-Leve.exe",
        "completo": f"{RELEASES}/latest/download/Prisma-Setup-Completo.exe",
        "pagina": f"{RELEASES}/latest",
        "apk": f"{RELEASES}/latest/download/Prisma-Android.apk",
    },
}

# PRISMA_APP=1: build para o app Android (mobile/). Sem landing page e com a ponte
# nativa (salvar/compartilhar arquivos), que o mobile/build-mobile.mjs gera.
APP = os.environ.get("PRISMA_APP") == "1"
if APP:
    CONFIG["app"] = True

# Endereços do frontend antigo → seção do app novo
REDIRECIONAMENTOS = {
    "/conversor": "/#converter", "/ferramentas-avancadas": "/#pdf", "/ferramentas-pdf": "/#pdf",
    "/modificar-arquivos": "/#pdf", "/audio": "/#audio", "/ferramentas-audio": "/#audio",
    "/video": "/#video", "/ferramentas-video": "/#video", "/historico": "/#historico",
}

# O motor web (que atende as chamadas /api/...) entra antes do app.js
MOTOR = '<script type="module" src="/engine/api.js"></script>\n'
if APP:
    MOTOR = '<script type="module" src="/engine/nativo.js"></script>\n' + MOTOR

CSP = (
    "default-src 'self'; script-src 'self' 'wasm-unsafe-eval' blob:; worker-src 'self' blob:; "
    "connect-src 'self' blob: data: https://cdn.jsdelivr.net https://huggingface.co https://*.huggingface.co https://*.hf.co; "
    "img-src 'self' blob: data:; media-src 'self' blob:; "
    "style-src 'self' 'unsafe-inline'; font-src 'self'; "
    "object-src 'none'; base-uri 'self'; frame-ancestors 'self'; form-action 'self'"
)

# Cabeçalhos de segurança. COOP/COEP não são usados de propósito: exigiriam CORP em
# todos os recursos externos (CDN) e não são necessários para o ffmpeg.wasm single-thread.
CABECALHOS = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "SAMEORIGIN",
    "Referrer-Policy": "same-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    # Só o próprio site roda código. Da CDN vêm apenas arquivos conferidos por SHA-256
    # (viram blob:); a Hugging Face entrega os modelos da transcrição.
    "Content-Security-Policy": CSP,
    # Só HTTPS (o domínio .dev já é HSTS-preload; o cabeçalho deixa isso explícito)
    "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
    # Isola a janela e os arquivos do site de outras origens (Spectre / XS-Leaks)
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Resource-Policy": "same-origin",
}


def limpar_paginas_antigas():
    """Remove do dist/ tudo que não é gerado pelo build-engine (engine/ e vendor/)."""
    for nome in os.listdir(DIST):
        if nome in ("engine", "vendor"):
            continue
        caminho = os.path.join(DIST, nome)
        shutil.rmtree(caminho) if os.path.isdir(caminho) else os.remove(caminho)


def renderizar():
    env = Environment(loader=FileSystemLoader(os.path.join(RAIZ, "templates")), autoescape=select_autoescape(["html"]))
    html = env.get_template("app.html").render(config=CONFIG, csrf_token="web", versao=str(int(time.time())))
    if '<script src="/static/app/app.js' not in html:
        sys.exit("[build] templates/app.html mudou: não encontrei o <script> do app.js")
    html = re.sub(r'(<script src="/static/app/app\.js)', MOTOR + r"\1", html, count=1)
    with open(os.path.join(DIST, "index.html"), "w", encoding="utf-8") as f:
        f.write(html)
    with open(os.path.join(DIST, "404.html"), "w", encoding="utf-8") as f:
        f.write(env.get_template("404.html").render())
    print("[build] index.html, 404.html <- templates/")


def copiar_estaticos():
    shutil.copytree(os.path.join(RAIZ, "static"), os.path.join(DIST, "static"), dirs_exist_ok=True)
    for nome in ("manifest.json", "sw.js", "favicon.svg"):
        shutil.copy2(os.path.join(RAIZ, "static", nome), os.path.join(DIST, nome))
    shutil.copy2(os.path.join(RAIZ, "static", "logo.ico"), os.path.join(DIST, "favicon.ico"))


def configuracoes_hospedagem():
    # Cloudflare Pages: _headers e _redirects (a Vercel usa o web/vercel.json)
    with open(os.path.join(DIST, "_headers"), "w", encoding="utf-8") as f:
        f.write("/*\n" + "".join(f"  {k}: {v}\n" for k, v in CABECALHOS.items()))
        # Só os pedaços com hash no nome são imutáveis; api.js muda a cada versão
        f.write("/engine/chunks/*\n  Cache-Control: public, max-age=31536000, immutable\n")
    with open(os.path.join(DIST, "_redirects"), "w", encoding="utf-8") as f:
        f.write("".join(f"{de} {para} 301\n" for de, para in REDIRECIONAMENTOS.items()))


if __name__ == "__main__":
    if not os.path.isfile(os.path.join(DIST, "engine", "api.js")):
        sys.exit("[build] Rode antes: node build-engine.mjs (ou npm run build)")
    limpar_paginas_antigas()
    renderizar()
    copiar_estaticos()
    configuracoes_hospedagem()
    print(f"[build] Pronto: {DIST}")
