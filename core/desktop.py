"""
desktop.py — Preparação do ambiente quando o Prisma roda como app instalado (.exe).

Precisa ser importado ANTES de qualquer outro módulo do projeto (ver app.py):
  - multiprocessing.freeze_support() para o .exe (pdf→docx usa subprocessos);
  - pasta de dados gravável (%LOCALAPPDATA%\\Prisma) — Program Files é somente leitura;
  - log em arquivo (o .exe não tem console);
  - FFmpeg embutido no PATH;
  - desligamento automático quando a janela do app é fechada.
"""
import logging
import multiprocessing
import os
import sys
import threading
import time

CONGELADO = getattr(sys, "frozen", False)  # True quando roda pelo .exe do PyInstaller

# Obrigatório no .exe: processos filhos (multiprocessing/spawn) re-executam o programa.
multiprocessing.freeze_support()

# ── Pastas ────────────────────────────────────────────────────────────────────
PASTA_PROGRAMA = os.path.dirname(sys.executable) if CONGELADO else os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PASTA_RECURSOS = getattr(sys, "_MEIPASS", PASTA_PROGRAMA)  # templates/, static/, ffmpeg/

DATA_DIR = os.environ.get("PRISMA_DATA_DIR") or os.path.join(
    os.environ.get("LOCALAPPDATA") or os.path.expanduser("~"), "Prisma"
)
os.makedirs(DATA_DIR, exist_ok=True)

if CONGELADO:
    # uploads/ e downloads/ são relativos ao diretório atual em todo o projeto.
    os.chdir(DATA_DIR)
    # Sem console, sys.stdout/stderr são None e quebrariam prints/logs de bibliotecas.
    if sys.stdout is None:
        sys.stdout = open(os.devnull, "w", encoding="utf-8")
    if sys.stderr is None:
        sys.stderr = open(os.devnull, "w", encoding="utf-8")


# ── Sem janelas de console piscando ───────────────────────────────────────────
# O Prisma.exe é um app de janela (sem console). Quando ele chama um programa de linha
# de comando (ffmpeg, ffprobe, LibreOffice, tesseract, taskkill...), o Windows cria uma
# janela de console NOVA para esse programa, que pisca na tela. CREATE_NO_WINDOW evita
# isso para todo subprocesso, inclusive os abertos por bibliotecas (yt-dlp, pytesseract).
CREATE_NO_WINDOW = 0x08000000


def ocultar_janelas_de_console():
    import subprocess
    if getattr(subprocess.Popen, "_prisma_sem_janela", False):
        return
    original = subprocess.Popen.__init__

    def __init__(self, *args, **kwargs):
        if not kwargs.get("creationflags"):
            kwargs["creationflags"] = CREATE_NO_WINDOW
        original(self, *args, **kwargs)

    subprocess.Popen.__init__ = __init__
    subprocess.Popen._prisma_sem_janela = True


if os.name == "nt" and CONGELADO:
    ocultar_janelas_de_console()


# ── Logging ───────────────────────────────────────────────────────────────────
class _FiltroHeartbeat(logging.Filter):
    def filter(self, record):
        return "/api/heartbeat" not in record.getMessage()


def configurar_logging():
    handlers = [logging.StreamHandler()]
    if CONGELADO:
        from logging.handlers import RotatingFileHandler
        handlers = [RotatingFileHandler(os.path.join(DATA_DIR, "prisma.log"), maxBytes=2_000_000,
                                        backupCount=2, encoding="utf-8")]
    logging.basicConfig(level=logging.INFO, handlers=handlers,
                        format="[%(asctime)s] %(levelname)s in %(module)s: %(message)s")
    logging.getLogger("werkzeug").addFilter(_FiltroHeartbeat())


configurar_logging()
log = logging.getLogger(__name__)


# ── FFmpeg ────────────────────────────────────────────────────────────────────
def configurar_ffmpeg():
    """Prioriza o FFmpeg embutido no instalador; depois o do sistema; por último static-ffmpeg."""
    import shutil
    for pasta in (os.path.join(PASTA_RECURSOS, "ffmpeg"), os.path.join(PASTA_PROGRAMA, "ffmpeg")):
        if os.path.isfile(os.path.join(pasta, "ffmpeg.exe" if os.name == "nt" else "ffmpeg")):
            os.environ["PATH"] = pasta + os.pathsep + os.environ.get("PATH", "")
            log.info("[ffmpeg] Usando FFmpeg embutido: %s", pasta)
            return
    if shutil.which("ffmpeg"):
        return
    try:  # baixa um FFmpeg estático na 1ª execução (modo desenvolvimento)
        import static_ffmpeg
        static_ffmpeg.add_paths()
        log.info("[ffmpeg] FFmpeg configurado via static-ffmpeg.")
    except Exception as e:
        log.debug("[ffmpeg] static-ffmpeg indisponível: %s", e)


configurar_ffmpeg()


# ── Desligamento automático ───────────────────────────────────────────────────
_ultimo_heartbeat = None
# Navegadores reduzem timers de janelas minimizadas para ~1x/min, por isso a folga é grande.
TEMPO_SEM_JANELA = int(os.environ.get("PRISMA_SHUTDOWN_SEGUNDOS", "180"))


def registrar_heartbeat():
    global _ultimo_heartbeat
    _ultimo_heartbeat = time.time()


def iniciar_desligamento_automatico(jobs_ativos):
    """Encerra o processo quando nenhuma janela do Prisma manda sinal por TEMPO_SEM_JANELA
    segundos e não há conversões rodando. Ativo no .exe ou com PRISMA_AUTO_SHUTDOWN=1."""
    if not (CONGELADO or os.environ.get("PRISMA_AUTO_SHUTDOWN") == "1"):
        return

    def _vigiar():
        while True:
            time.sleep(15)
            if _ultimo_heartbeat is None:
                continue  # janela ainda não abriu
            if time.time() - _ultimo_heartbeat > TEMPO_SEM_JANELA and jobs_ativos() == 0:
                log.info("[desktop] Nenhuma janela aberta há %ds — encerrando o Prisma.", TEMPO_SEM_JANELA)
                logging.shutdown()
                os._exit(0)

    threading.Thread(target=_vigiar, daemon=True).start()


# ── Porta ─────────────────────────────────────────────────────────────────────
def porta_e_do_prisma(porta: int) -> bool:
    """True se já existe um Prisma respondendo nessa porta (2ª instância só abre a janela)."""
    import json
    import urllib.request
    try:
        # URL fixa em 127.0.0.1 com porta inteira (sem esquemas arbitrários)
        with urllib.request.urlopen(f"http://127.0.0.1:{int(porta)}/health", timeout=1.5) as r:  # nosec B310
            return json.loads(r.read().decode()).get("service") == "prisma-converter"
    except Exception:
        return False


def porta_livre(porta: int) -> bool:
    import socket
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        try:
            s.bind(("127.0.0.1", porta))
            return True
        except OSError:
            return False


def escolher_porta(preferida: int) -> tuple[int, bool]:
    """Retorna (porta, ja_rodando). Se a preferida estiver ocupada por OUTRO programa,
    procura a próxima livre."""
    if porta_e_do_prisma(preferida):
        return preferida, True
    for p in [preferida] + list(range(preferida + 1, preferida + 50)):
        if porta_livre(p):
            return p, False
        if porta_e_do_prisma(p):
            return p, True
    return preferida, False
