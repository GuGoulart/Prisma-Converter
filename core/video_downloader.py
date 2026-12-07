"""
core/video_downloader.py — Módulo para baixar vídeos via URL (YouTube, Twitter, Instagram, TikTok, etc.)
usando a biblioteca yt-dlp.
"""
import os
import re
import uuid
import time
import threading
import logging
import yt_dlp
from werkzeug.utils import secure_filename

from core.utils import caminho_download, formatar_tamanho, erro_seguro, DOWNLOAD_FOLDER


log = logging.getLogger(__name__)

_PROGRESS_STORE = {}
_PROGRESS_LOCK = threading.Lock()


def obter_progresso_download(task_id: str) -> dict:
    """Retorna o progresso em tempo real (porcentagem, velocidade, ETA) de um download."""
    if not task_id:
        return {'status': 'idle', 'pct': 0.0, 'pct_str': '0%', 'speed': '', 'eta': ''}
    with _PROGRESS_LOCK:
        return _PROGRESS_STORE.get(task_id, {
            'status': 'starting',
            'pct': 0.0,
            'pct_str': '0%',
            'speed': '',
            'eta': ''
        })


def _limpar_progresso_antigo():
    now = time.time()
    with _PROGRESS_LOCK:
        keys_to_del = [k for k, v in _PROGRESS_STORE.items() if now - v.get('time', now) > 600]
        for k in keys_to_del:
            del _PROGRESS_STORE[k]


MAX_DOWNLOAD_BYTES = 2 * 1024 ** 3   # 2 GB por download
RE_TASK_ID = re.compile(r"^[A-Za-z0-9-]{8,64}$")


def _url_publica(url: str) -> bool:
    """Aceita só http(s) para hosts públicos — bloqueia localhost e IPs de rede interna (SSRF)."""
    import ipaddress
    import socket
    from urllib.parse import urlparse
    try:
        p = urlparse((url or "").strip())
        if p.scheme not in ("http", "https") or not p.hostname:
            return False
        host = p.hostname.lower()
        if host in ("localhost",) or host.endswith((".local", ".localhost", ".internal")):
            return False
        for info in socket.getaddrinfo(host, None):
            ip = ipaddress.ip_address(info[4][0])
            if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved or ip.is_multicast:
                return False
        return True
    except (ValueError, OSError):
        return False


RESOLUCOES = (2160, 1440, 1080, 720, 480, 360)
FORMAT_SORT = ['res', 'vcodec:h264', 'acodec:aac', 'ext:mp4:m4a']


def formato_video(qualidade: str) -> str:
    """Seletor do yt-dlp para a resolução escolhida ("1080p", "4k", "best"...).

    Pega a maior versão até a altura pedida. Se o vídeo não tiver nenhuma tão pequena,
    pega a menor que existir (nunca uma MAIOR que a pedida quando há opção menor)."""
    q = str(qualidade or "").lower().strip()
    if q in ("4k", "2160", "2160p"):
        altura = 2160
    else:
        m = re.fullmatch(r"(\d{3,4})p?", q)
        altura = int(m.group(1)) if m and int(m.group(1)) in RESOLUCOES else None
    if altura is None:
        return "bv*+ba/b"
    h = f"[height<={altura}]"
    return f"bv*{h}+ba/b{h}/wv*+ba/w"


def baixar_video_por_link(
    url: str,
    formato_saida: str = "mp4",
    qualidade: str = "best",
    task_id: str = None
) -> tuple[bool, str, str, str]:
    """
    Baixa vídeo ou áudio de um link fornecido (YouTube, Twitter/X, Instagram, etc.)
    e transmite progresso em tempo real via task_id.
    Retorna (sucesso, mensagem_erro, caminho_saida, nome_original_ou_titulo).
    """
    if not _url_publica(url):
        return False, "Informe uma URL pública válida (ex: https://youtube.com/watch?...)", "", ""

    _limpar_progresso_antigo()
    if task_id and not RE_TASK_ID.match(task_id):
        task_id = None

    formato_saida = formato_saida.lower().strip()
    if formato_saida not in ["mp4", "mp3"]:
        formato_saida = "mp4"

    id_unico = uuid.uuid4().hex
    template_saida = os.path.join(DOWNLOAD_FOLDER, f"{id_unico}_%(title)s.%(ext)s")

    def progress_hook(d):
        if not task_id:
            return
        if d['status'] == 'downloading':
            downloaded = d.get('downloaded_bytes', 0)
            total = d.get('total_bytes') or d.get('total_bytes_estimate', 0)
            pct = (downloaded / total * 100) if total > 0 else 0.0
            
            raw_pct_str = d.get('_percent_str', f'{pct:.1f}%').strip()
            pct_str = re.sub(r'\x1b\[[0-9;]*m', '', raw_pct_str)
            
            raw_speed = d.get('_speed_str', '').strip()
            speed = re.sub(r'\x1b\[[0-9;]*m', '', raw_speed)
            
            raw_eta = d.get('_eta_str', '').strip()
            eta = re.sub(r'\x1b\[[0-9;]*m', '', raw_eta)

            with _PROGRESS_LOCK:
                _PROGRESS_STORE[task_id] = {
                    'status': 'downloading',
                    'pct': round(pct, 1),
                    'pct_str': pct_str,
                    'speed': speed,
                    'eta': eta,
                    'time': time.time()
                }
        elif d['status'] == 'finished':
            with _PROGRESS_LOCK:
                _PROGRESS_STORE[task_id] = {
                    'status': 'finished',
                    'pct': 100.0,
                    'pct_str': '100%',
                    'speed': '',
                    'eta': '',
                    'time': time.time()
                }

    ydl_opts = {
        'outtmpl': template_saida,
        'noplaylist': True,
        'quiet': True,
        'no_warnings': True,
        'overwrites': True,
        'progress_hooks': [progress_hook],
        # Só sites com extrator próprio: o extrator "generic" baixaria QUALQUER URL e
        # seguiria links achados dentro da página (que podem apontar para a rede
        # interna, driblando a checagem de _url_publica feita só na URL inicial)
        'allowed_extractors': ['default', '-generic'],
        'max_filesize': MAX_DOWNLOAD_BYTES,   # um link não pode encher o disco
        'restrictfilenames': True,
        'socket_timeout': 30,
        'retries': 10,
        'fragment_retries': 10,
        'http_headers': {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
            'Accept-Language': 'en-US,en;q=0.9,pt-BR;q=0.8,pt;q=0.7',
        },
        # Sem 'player_client' fixo: os clientes padrão do yt-dlp são os que ele mantém
        # funcionando. A lista antiga (android/ios/web/mweb) só recebia até 360p do YouTube.
    }

    if formato_saida == "mp3":
        qualidade_limpa = str(qualidade or "320").lower().replace("k", "").strip()
        if qualidade_limpa in ["320", "max", "best"]:
            bitrate_mp3 = "320"
        elif qualidade_limpa in ["256"]:
            bitrate_mp3 = "256"
        elif qualidade_limpa in ["128"]:
            bitrate_mp3 = "128"
        elif qualidade_limpa in ["192"]:
            bitrate_mp3 = "192"
        else:
            bitrate_mp3 = "320"

        ydl_opts.update({
            'format': 'bestaudio/best',
            'postprocessors': [{
                'key': 'FFmpegExtractAudio',
                'preferredcodec': 'mp3',
                'preferredquality': bitrate_mp3,
            }],
        })
    else:
        format_spec = formato_video(qualidade)
        ydl_opts.update({
            'format': format_spec,
            # Na mesma resolução, prefere H.264 + AAC em MP4: abre em qualquer player e
            # celular. Acima de 1080p o YouTube só tem VP9/AV1, e aí vem um deles.
            'format_sort': FORMAT_SORT,
            'merge_output_format': 'mp4',
        })

    try:
        log.info(f"[video_downloader] Baixando URL: {url} ({formato_saida}) - Task: {task_id}")
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            info = ydl.extract_info(url, download=True)
            titulo = info.get('title', 'video_baixado')
            
            arquivo_gerado = None
            for nome_arq in os.listdir(DOWNLOAD_FOLDER):
                if nome_arq.startswith(id_unico):
                    caminho_bruto = os.path.join(DOWNLOAD_FOLDER, nome_arq)
                    ext = nome_arq.rsplit('.', 1)[-1].lower() if '.' in nome_arq else formato_saida
                    nome_limpo_base = secure_filename(titulo) or "media_baixada"
                    novo_nome = f"{id_unico}_{nome_limpo_base}.{ext}"
                    novo_caminho = os.path.join(DOWNLOAD_FOLDER, novo_nome)
                    try:
                        if caminho_bruto != novo_caminho:
                            if os.path.exists(novo_caminho):
                                os.remove(novo_caminho)
                            os.rename(caminho_bruto, novo_caminho)
                            arquivo_gerado = novo_caminho
                        else:
                            arquivo_gerado = caminho_bruto
                    except Exception as e:
                        log.warning(f"[video_downloader] Falha ao renomear {caminho_bruto}: {e}")
                        arquivo_gerado = caminho_bruto
                    break

            if arquivo_gerado and os.path.exists(arquivo_gerado) and os.path.getsize(arquivo_gerado) > 0:
                log.info(f"[video_downloader] Download concluído: {arquivo_gerado}")
                return True, "", arquivo_gerado, titulo
            else:
                return False, "O arquivo baixado não pôde ser encontrado no servidor.", "", ""

    except yt_dlp.utils.DownloadError as de:
        log.error(f"[video_downloader] Erro no download: {de}")
        msg = str(de)
        if "Unsupported URL" in msg or "No suitable extractor" in msg:
            return False, "URL não suportada ou privada. Verifique o link enviado.", "", ""
        # Detalhes (caminhos, URLs internas) ficam só no log do servidor
        return False, f"Erro ao baixar o vídeo: {erro_seguro(msg.split(';')[-1])}", "", ""
    except Exception as e:
        log.exception("[video_downloader] Exceção inesperada no download")
        return False, f"Erro no processamento da URL: {erro_seguro(e)}", "", ""
