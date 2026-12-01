"""
app.py — Ponto de entrada principal do Prisma Converter.

Integra as ferramentas do Prisma Converter (documentos, PDF, imagens, QR Code)
com as do Prisma Audio (áudio, vídeo, download por link).
"""
# core.desktop precisa vir primeiro: prepara pastas, log, FFmpeg e o .exe
from core import desktop

import os
import sys
import secrets
import logging
import threading
import time

from urllib.parse import urlparse

from flask import Flask, render_template, jsonify, request, abort, session
from dotenv import load_dotenv

load_dotenv(os.path.join(desktop.DATA_DIR, ".env"))  # config do usuário instalado
load_dotenv()                                        # .env do projeto (desenvolvimento)

from core.security import gerar_csrf
from core.cleanup import iniciar_limpeza
from core.converter import CONVERSOES
from core.tasks import job_store
from routes import registrar_blueprints

log = logging.getLogger(__name__)
DATA_DIR = desktop.DATA_DIR


# ── Criar app Flask ───────────────────────────────────────────────────────────
app = Flask(__name__,
            template_folder=os.path.join(desktop.PASTA_RECURSOS, "templates"),
            static_folder=os.path.join(desktop.PASTA_RECURSOS, "static"))

app.config['TEMPLATES_AUTO_RELOAD'] = True
app.config['SEND_FILE_MAX_AGE_DEFAULT'] = 0

# ── Chave secreta: aleatória por instalação, gerada na 1ª execução ───────────
def _carregar_secret_key() -> str:
    chave = (os.environ.get("SECRET_KEY") or "").strip()
    if chave and chave != "SUBSTITUA_POR_UMA_CHAVE_REAL_AQUI":
        return chave
    arquivo = os.path.join(DATA_DIR, "secret.key")
    try:
        with open(arquivo, "r", encoding="utf-8") as f:
            chave = f.read().strip()
        if len(chave) >= 32:
            return chave
    except OSError:
        pass
    chave = secrets.token_hex(32)
    with open(arquivo, "w", encoding="utf-8") as f:
        f.write(chave)
    log.info("[seguranca] Nova SECRET_KEY gerada em %s", arquivo)
    return chave


app.secret_key = _carregar_secret_key()
app.config.update(
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE="Lax",
    # Limite de upload por requisição (padrão 2 GB, ajustável via MAX_UPLOAD_MB)
    MAX_CONTENT_LENGTH=int(os.environ.get("MAX_UPLOAD_MB", "2048")) * 1024 * 1024,
)

# ── Diretórios de trabalho ────────────────────────────────────────────────────
from core.utils import UPLOAD_FOLDER, DOWNLOAD_FOLDER
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
os.makedirs(DOWNLOAD_FOLDER, exist_ok=True)

MAX_MB = app.config["MAX_CONTENT_LENGTH"] // (1024 * 1024)


# ── Verificar FFmpeg ──────────────────────────────────────────────────────────
def _verificar_ffmpeg():
    import subprocess
    try:
        result = subprocess.run(
            ["ffmpeg", "-version"],
            capture_output=True, text=True, timeout=5
        )
        if result.returncode == 0:
            log.info("[ffmpeg] FFmpeg encontrado e funcional.")
            return True
    except (FileNotFoundError, subprocess.TimeoutExpired):
        pass
    log.warning("[ffmpeg] FFmpeg nao encontrado no PATH. Ferramentas de audio/video podem nao funcionar.")
    return False


_ffmpeg_ok = _verificar_ffmpeg()


# ── Inicializar módulos ───────────────────────────────────────────────────────
iniciar_limpeza(UPLOAD_FOLDER, DOWNLOAD_FOLDER)
registrar_blueprints(app)


# ── Context Processor ─────────────────────────────────────────────────────────
@app.context_processor
def inject_globals():
    return dict(
        csrf_token=gerar_csrf(),
        max_mb=MAX_MB,
        ffmpeg_ok=_ffmpeg_ok,
        todas_conversoes=CONVERSOES,
        historico=session.get("historico") or [],
    )


# ── Proteção contra outros sites / DNS rebinding ─────────────────────────────
# O Prisma roda em 127.0.0.1: qualquer site aberto no navegador poderia tentar
# mandar requisições para ele. Só aceitamos o próprio host e a própria origem.
_HOSTS_PERMITIDOS = {"127.0.0.1", "localhost"} | {
    h.strip().lower() for h in os.environ.get("PRISMA_ALLOWED_HOSTS", "").split(",") if h.strip()
}


@app.before_request
def bloquear_origens_externas():
    host = (request.host or "").rsplit(":", 1)[0].strip("[]").lower()
    if host not in _HOSTS_PERMITIDOS:
        abort(403)
    if request.method not in ("GET", "HEAD", "OPTIONS"):
        origem = request.headers.get("Origin")
        if origem is not None and urlparse(origem).netloc.lower() != request.host.lower():
            abort(403)


# ── Security Headers ──────────────────────────────────────────────────────────
@app.after_request
def aplicar_headers_seguranca(response):
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "SAMEORIGIN"
    response.headers["Referrer-Policy"] = "same-origin"
    # Defesa em profundidade: só o próprio Prisma carrega código, fontes e dados
    response.headers["Content-Security-Policy"] = (
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self'; connect-src 'self'; media-src 'self' blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'self'; form-action 'self'")
    response.headers["Cross-Origin-Opener-Policy"] = "same-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    return response


# ── Error Handlers ────────────────────────────────────────────────────────────
@app.errorhandler(413)
def arquivo_grande(e):
    return jsonify({"erro": f"Arquivo muito grande. Limite: {MAX_MB} MB por envio."}), 413


@app.errorhandler(404)
def pagina_nao_encontrada(e):
    return render_template("404.html"), 404


@app.errorhandler(500)
def erro_interno_servidor(e):
    return render_template("500.html"), 500


# ── Heartbeat: as páginas avisam que a janela do app continua aberta ─────────
@app.route('/api/heartbeat', methods=['POST'])
def api_heartbeat():
    desktop.registrar_heartbeat()
    return jsonify({"status": "ok"})


def _abrir_janela_app(url):
    """Abre o Prisma em modo aplicativo de desktop (sem barra de URL do navegador)."""
    import subprocess
    import shutil
    import webbrowser

    time.sleep(1.0)

    # Navegadores compatíveis com --app (modo janela nativa desktop)
    candidatos = [
        os.path.expandvars(r"%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"),
        os.path.expandvars(r"%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"),
        shutil.which("msedge"),
        os.path.expandvars(r"%ProgramFiles%\Google\Chrome\Application\chrome.exe"),
        os.path.expandvars(r"%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"),
        os.path.expandvars(r"%LocalAppData%\Google\Chrome\Application\chrome.exe"),
        shutil.which("chrome"),
    ]

    for executavel in candidatos:
        if executavel and os.path.isfile(executavel):
            try:
                subprocess.Popen([executavel, f"--app={url}"])
                return
            except Exception as e:
                log.debug(f"Falha ao abrir via {executavel}: {e}")

    # Fallback para navegador padrao caso Edge/Chrome nao estejam disponiveis
    webbrowser.open(url)


# ── Ponto de entrada (Modo App Local) ─────────────────────────────────────────
if __name__ == "__main__":
    debug_mode = os.environ.get("FLASK_DEBUG") == "1" and not desktop.CONGELADO
    port, ja_rodando = desktop.escolher_porta(int(os.environ.get("PORT", 5000)))
    url = f"http://127.0.0.1:{port}"

    # Se outra instância do Prisma já estiver rodando, só abre uma nova janela
    if ja_rodando:
        log.info(f"Prisma ja em execucao na porta {port}. Abrindo janela...")
        _abrir_janela_app(url)
        sys.exit(0)

    desktop.iniciar_desligamento_automatico(job_store.ativos)
    log.info(f"Prisma iniciado em {url} (dados em {DATA_DIR})")

    if os.environ.get("NO_BROWSER") != "1":
        is_reloader = os.environ.get("WERKZEUG_RUN_MAIN") == "true"
        if (not debug_mode) or is_reloader:
            threading.Thread(target=_abrir_janela_app, args=(url,), daemon=True).start()

    app.run(debug=debug_mode, host="127.0.0.1", port=port, threaded=True)

