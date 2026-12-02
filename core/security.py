import os
import secrets
import zipfile
from flask import session
import time
from collections import defaultdict
from threading import Lock

_contagem_ip = defaultdict(list)
_lock_rate   = Lock()

# Só confie no X-Forwarded-For atrás de um proxy reverso SEU (qualquer cliente forja o header)
_CONFIA_PROXY = os.environ.get("PRISMA_TRUST_PROXY") == "1"

# Extensoes permitidas para audio e video
EXTENSOES_AUDIO_PERMITIDAS = {
    "mp3", "wav", "ogg", "flac", "aac", "m4a", "wma", "aiff",
    "aif", "ape", "opus", "webm", "mp4", "m4b", "3gp"
}

EXTENSOES_VIDEO_PERMITIDAS = {
    "mp4", "mkv", "avi", "mov", "webm", "flv", "wmv", "m4v", "3gp"
}

# ─── Limites de segurança ────────────────────────────────────────────────────

# Tamanho máximo descomprimido de um ZIP (100 MB).
# Protege contra Zip Bomb: um arquivo .zip de 1 KB pode se expandir para GBs.
# ARQUITETURA: Se no futuro o serviço usar Redis, migrar esta lógica para um
# middleware distribuído (ex: Flask-Limiter com Redis storage).
ZIP_BOMB_MAX_BYTES = 100 * 1024 * 1024   # 100 MB descomprimidos
ZIP_BOMB_MAX_RATIO = 100                 # Razão máxima comprimido/descomprimido


def extrair_ip_cliente(req=None):
    """IP do cliente. Usa a conexão (remote_addr); o X-Forwarded-For só vale com PRISMA_TRUST_PROXY=1."""
    if req is None:
        try:
            from flask import request
            req = request
        except RuntimeError:
            return "127.0.0.1"
    if not req:
        return "127.0.0.1"
    xf = req.headers.get("X-Forwarded-For") if _CONFIA_PROXY else None
    if xf:
        return xf.split(",")[0].strip()
    return getattr(req, 'remote_addr', None) or "127.0.0.1"


def verificar_rate_limit(ip):
    agora = time.time()
    with _lock_rate:
        _contagem_ip[ip] = [t for t in _contagem_ip[ip] if agora - t < 60]
        if len(_contagem_ip[ip]) >= 60:
            return False
        _contagem_ip[ip].append(agora)
        return True


def rate_limit_required(max_por_minuto=60):
    """Decorator de rate limit. Aceita @rate_limit_required ou @rate_limit_required(N)."""
    from functools import wraps
    from flask import request, jsonify

    def _make_decorator(max_req):
        def decorator(f):
            @wraps(f)
            def decorated_function(*args, **kwargs):
                # App local: todas as requisições vêm de 127.0.0.1, então limitar por IP
                # só bloquearia o próprio usuário. Ative com PRISMA_RATE_LIMIT=1.
                if os.environ.get("PRISMA_RATE_LIMIT") != "1":
                    return f(*args, **kwargs)
                ip = extrair_ip_cliente(request)
                agora = time.time()
                with _lock_rate:
                    _contagem_ip[ip] = [t for t in _contagem_ip[ip] if agora - t < 60]
                    if len(_contagem_ip[ip]) >= max_req:
                        return jsonify({"erro": "Muitas requisicoes. Tente novamente em instantes."}), 429
                    _contagem_ip[ip].append(agora)
                return f(*args, **kwargs)
            return decorated_function
        return decorator

    # Suporte a @rate_limit_required (sem parens) e @rate_limit_required(N) (com parens)
    import inspect
    if callable(max_por_minuto):
        # Usado como @rate_limit_required sem parenteses — max_por_minuto é a própria func
        func = max_por_minuto
        return _make_decorator(60)(func)
    else:
        # Usado como @rate_limit_required(20)
        return _make_decorator(max_por_minuto)


def validar_extensao_audio(nome_arquivo: str) -> bool:
    """Valida se o arquivo tem extensao de audio permitida."""
    ext = nome_arquivo.rsplit(".", 1)[-1].lower() if "." in nome_arquivo else ""
    return ext in EXTENSOES_AUDIO_PERMITIDAS


def validar_extensao_video(nome_arquivo: str) -> bool:
    """Valida se o arquivo tem extensao de video permitida."""
    ext = nome_arquivo.rsplit(".", 1)[-1].lower() if "." in nome_arquivo else ""
    return ext in EXTENSOES_VIDEO_PERMITIDAS


def obter_extensao(nome_arquivo: str) -> str:
    """Retorna a extensao do arquivo em lowercase."""
    return nome_arquivo.rsplit(".", 1)[-1].lower() if "." in nome_arquivo else ""



def gerar_csrf():
    if "csrf_token" not in session:
        session["csrf_token"] = secrets.token_hex(32)
        session.permanent = True
    return session["csrf_token"]


def validar_csrf(tok=None):
    from flask import request
    if not tok and request:
        tok = (
            request.form.get("csrf_token") or
            request.headers.get("X-CSRFToken") or
            request.headers.get("X-CSRF-Token")
        )
        if not tok and request.is_json:
            try:
                tok = request.json.get("csrf_token")
            except Exception:
                pass

    sess_tok = session.get("csrf_token")
    if not sess_tok or not tok:
        # Sem token na sessão = requisição que não veio de uma página do Prisma
        # (ex.: formulário de outro site postando em 127.0.0.1). Sempre rejeita.
        return False

    return secrets.compare_digest(str(tok), str(sess_tok))


def caminho_dentro_de(caminho: str, pasta_base: str) -> bool:
    """True se o caminho real (resolvendo .., \\ e links) estiver dentro de pasta_base."""
    try:
        base = os.path.realpath(pasta_base)
        alvo = os.path.realpath(caminho)
        return os.path.commonpath([base, alvo]) == base and alvo != base
    except (ValueError, OSError):
        return False


# Assinaturas de arquivos de texto que o FFmpeg interpreta como "listas" e que
# podem fazê-lo ler outros arquivos/URLs (playlist HLS, concat demuxer, etc.).
_ASSINATURAS_PLAYLIST = (b"#EXTM3U", b"#EXT-X", b"ffconcat", b"[playlist]", b"<?xml", b"<smil", b"#EXTINF")


def midia_parece_segura(caminho: str) -> bool:
    """Bloqueia uploads de 'áudio/vídeo' que na verdade são playlists/scripts/executáveis."""
    try:
        with open(caminho, "rb") as f:
            cabecalho = f.read(1024)
    except OSError:
        return False
    if not cabecalho:
        return False
    inicio = cabecalho.lstrip(b"\xef\xbb\xbf \t\r\n").lower()
    if any(inicio.startswith(a.lower()) for a in _ASSINATURAS_PLAYLIST):
        return False
    return not verificar_assinatura_maliciosa(caminho)


def csrf_required(f):
    from functools import wraps
    from flask import jsonify
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if not validar_csrf():
            return jsonify({"sucesso": False, "erro": "Token CSRF inválido ou expirado."}), 400
        return f(*args, **kwargs)
    return decorated_function



_EXT_PERIGOSAS = {
    "exe", "bat", "cmd", "com", "php", "sh", "ps1", "vbs", "js",
    "jar", "py", "rb", "pl", "asp", "jsp", "cgi", "msi", "dll"
}

_MAGIC = {
    "pdf":  [b"%PDF"],
    "docx": [b"PK\x03\x04"], "xlsx": [b"PK\x03\x04"], "pptx": [b"PK\x03\x04"],
    "ppt":  [b"\xd0\xcf\x11\xe0"], "doc": [b"\xd0\xcf\x11\xe0"], "xls": [b"\xd0\xcf\x11\xe0"],
    "png":  [b"\x89PNG"],
    "gif":  [b"GIF87a", b"GIF89a"],
    "jpg":  [b"\xff\xd8\xff"], "jpeg": [b"\xff\xd8\xff"],
    "mp4":  "special",
    "mp3":  [b"\xff\xfb", b"\xff\xf3", b"\xff\xf2", b"ID3"],
    "enc":  None,  # arquivo criptografado, sem magic definido
    # Formatos com validação especial (ver validar_magic abaixo)
    "webp": "special",
    "heic": "special",
    "json": "special",
    "csv":  None,   # texto puro — sem magic bytes confiáveis
    "txt":  None,   # texto puro
}


_EXPLICIT_EXECUTABLE_MAGIC = [
    b"MZ",                     # Windows PE Executable (.exe, .dll, .sys, .scr, .cpl)
    b"\x7fELF",                # Linux Executable (ELF)
    b"\xca\xfe\xba\xbe",        # Java Class File / Mach-O Fat Binary
    b"\xfe\xed\xfa\xce",        # Mach-O 32-bit (macOS)
    b"\xfe\xed\xfa\xcf",        # Mach-O 64-bit (macOS)
    b"\xce\xfa\xed\xfe",        # Mach-O 32-bit reverse (macOS)
    b"\xcf\xfa\xed\xfe",        # Mach-O 64-bit reverse (macOS)
    b"\x4d\x53\x43\x46",        # Microsoft CAB File (.cab)
]

_SCRIPT_TEXT_PATTERNS = [
    b"<?php",
    b"<script",
    b"#!/bin/sh",
    b"#!/bin/bash",
    b"#!/usr/bin/env",
    b"eval(base64_decode",
    b"wscript.shell",
    b"activexobject",
]


def verificar_assinatura_maliciosa(caminho: str) -> bool:
    """
    Varre os bytes iniciais do arquivo em busca de assinaturas maliciosas conhecidas.

    Returns:
        True se o arquivo for SUSPEITO/MALICIOSO (deve ser bloqueado);
        False se a varredura não encontrou nenhuma assinatura de risco.
    """
    try:
        with open(caminho, "rb") as f:
            header = f.read(512)

        if not header:
            return False

        # 1. Verifica magic bytes de executáveis binários
        for magic in _EXPLICIT_EXECUTABLE_MAGIC:
            if header.startswith(magic):
                return True

        # 2. Para scripts maliciosos embutidos
        header_lower = header.lower()
        for pat in _SCRIPT_TEXT_PATTERNS:
            if pat in header_lower:
                return True

        return False
    except Exception:
        return True


def validar_nome(nome):
    p = nome.split(".")
    if len(p) < 2:
        return True
    return not any(x.lower() in _EXT_PERIGOSAS for x in p[1:])


def validar_magic(caminho, ext):
    ext = (ext or "").lower()

    # 1. Bloqueia imediatamente se for identificado como assinatura de executável ou script malicioso
    if verificar_assinatura_maliciosa(caminho):
        return False

    m = _MAGIC.get(ext)

    # Sem validação definida (CSV, TXT, formatos desconhecidos)
    if m is None:
        return True

    # Validações especiais por formato
    if m == "special":
        try:
            with open(caminho, "rb") as f:
                header = f.read(16)
        except OSError:
            return False

        if ext == "webp":
            # WEBP: bytes 0-3 = "RIFF", bytes 8-11 = "WEBP"
            return len(header) >= 12 and header[:4] == b"RIFF" and header[8:12] == b"WEBP"

        if ext == "heic":
            # HEIC/HEIF: box 'ftyp' nos bytes 4-8
            return len(header) >= 8 and header[4:8] == b"ftyp"

        if ext == "json":
            # JSON deve começar com { ou [ (após possível BOM/espaço)
            try:
                with open(caminho, "r", encoding="utf-8", errors="ignore") as f:
                    first = f.read(4096).lstrip()
                return bool(first) and first[0] in ("{", "[")
            except OSError:
                return False

        if ext == "mp4":
            # MP4/M4A: box 'ftyp' nos bytes 4-8
            return len(header) >= 8 and header[4:8] == b"ftyp"

        return True  # fallback para "special" desconhecidos

    # Validação padrão por magic bytes (comparação de prefixo)
    try:
        with open(caminho, "rb") as f:
            h = f.read(8)
        return any(h.startswith(x) for x in m)
    except OSError:
        return False


def validar_mime_type(request_file, extensoes_permitidas: set) -> bool:
    """
    Valida o Content-Type HTTP do arquivo enviado.
    Previne que um cliente envie um arquivo perigoso com Content-Type forjado.
    Esta validação é complementar à validação de magic bytes — ambas devem ser usadas.

    Args:
        request_file: Objeto FileStorage do Flask (request.files[...]).
        extensoes_permitidas: Set de extensões aceitas (ex: {'pdf', 'docx'}).

    Returns:
        True se o Content-Type é plausível para a extensão; False caso contrário.
    """
    MIME_ACEITOS = {
        "application/pdf", "application/octet-stream",
        "application/msword", "application/vnd.ms-excel",
        "application/vnd.ms-powerpoint",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        "image/png", "image/jpeg", "image/webp", "image/heic", "image/gif",
        "video/mp4", "video/quicktime", "video/x-m4v",
        "audio/mpeg", "audio/mp3",
        "text/plain", "text/csv", "application/csv",
        "application/json", "text/json",
        "application/zip", "application/x-tar", "application/gzip",
        "application/x-zip-compressed", "multipart/x-zip",
        # Navegadores podem enviar tipos genéricos — sempre aceitar octet-stream
    }
    ct = (request_file.mimetype or "").lower().split(";")[0].strip()
    # Se Content-Type está ausente ou é genérico, permitir (será validado por magic bytes)
    if not ct or ct == "application/octet-stream":
        return True
    return ct in MIME_ACEITOS


# DOCX/XLSX/PPTX também são ZIPs: as bibliotecas e o Office descomprimem tudo ao abrir.
EXT_OOXML = {"docx", "xlsx", "pptx", "docm", "xlsm", "pptm"}
ZIP_BOMB_MAX_BYTES_OOXML = 512 * 1024 * 1024   # documentos grandes legítimos passam
ZIP_BOMB_MAX_ENTRADAS = 10_000
ZIP_BOMB_MAX_RATIO_ENTRADA = 200                # por arquivo interno grande
_ZIP_BOMB_MIN_ANALISE = 10 * 1024 * 1024        # arquivos pequenos podem ter razão alta à toa


def verificar_zip_bomb(caminho_zip: str, ext: str = "zip") -> bool:
    """
    Verifica se um ZIP (ou DOCX/XLSX/PPTX, que são ZIPs) é uma Zip Bomb.

    Rejeita se:
    - o total descomprimido passa do limite (100 MB para .zip, 512 MB para Office);
    - há mais de ZIP_BOMB_MAX_ENTRADAS arquivos internos;
    - a razão de compressão global passa de ZIP_BOMB_MAX_RATIO, ou a de um arquivo
      interno grande passa de ZIP_BOMB_MAX_RATIO_ENTRADA;
    - (Office) o arquivo nem é um ZIP válido.

    Returns:
        True se o arquivo é seguro; False se for suspeito.
    """
    ext = (ext or "zip").lower()
    limite = ZIP_BOMB_MAX_BYTES_OOXML if ext in EXT_OOXML else ZIP_BOMB_MAX_BYTES
    try:
        tamanho_zip = os.path.getsize(caminho_zip)
        total_descomprimido = 0
        with zipfile.ZipFile(caminho_zip, "r") as zf:
            infos = zf.infolist()
            if len(infos) > ZIP_BOMB_MAX_ENTRADAS:
                return False
            for info in infos:
                total_descomprimido += info.file_size
                if total_descomprimido > limite:
                    return False
                if info.file_size > _ZIP_BOMB_MIN_ANALISE and \
                        info.file_size / max(info.compress_size, 1) > ZIP_BOMB_MAX_RATIO_ENTRADA:
                    return False
        if tamanho_zip > 0 and total_descomprimido > _ZIP_BOMB_MIN_ANALISE:
            if total_descomprimido / tamanho_zip > ZIP_BOMB_MAX_RATIO:
                return False
        return True
    except zipfile.BadZipFile:
        # Documento Office que não é ZIP é inválido; outros formatos seguem para o magic bytes
        return ext not in EXT_OOXML
    except OSError:
        return False


# ── FFmpeg só lê arquivos locais (SEC-18) ─────────────────────────────────────
# O FFmpeg detecta o formato pelo conteúdo: uma playlist (HLS/concat) escondida
# dentro de um "vídeo" poderia fazê-lo abrir URLs ou outros arquivos. Com a
# whitelist ele só abre arquivos (e o pipe "-" de saída).
FFMPEG_PROTOCOLOS = "file,pipe"


# Metadados que expõem quem gravou e onde (o FFmpeg copia tudo por padrão)
_TAGS_LOCAL = ("location", "location-eng", "com.apple.quicktime.location.ISO6709",
               "com.apple.quicktime.location.accuracy.horizontal", "com.android.capture.fps")


def endurecer_ffmpeg(cmd: list, metadados: str = "local") -> list:
    """Insere -protocol_whitelist antes de cada entrada (-i) de um comando ffmpeg,
    ou logo após o executável no ffprobe (que recebe a entrada como último argumento).

    metadados (só ffmpeg com arquivo de saída):
      "local" — apaga as tags de localização (áudio: artista/título continuam)
      "tudo"  — não copia nenhum metadado (vídeo: GPS, marca/modelo do celular, data)
    """
    if not cmd:
        return cmd
    exe = os.path.basename(str(cmd[0])).lower()
    if exe.startswith("ffprobe"):
        return [cmd[0], "-protocol_whitelist", FFMPEG_PROTOCOLOS, *cmd[1:]]
    if not exe.startswith("ffmpeg"):
        return cmd
    saida = [cmd[0]]
    for arg in cmd[1:]:
        if arg == "-i":
            saida += ["-protocol_whitelist", FFMPEG_PROTOCOLOS]
        saida.append(arg)
    ultimo = str(saida[-1])
    tem_saida = "-i" in saida and ultimo != "-" and not ultimo.startswith("-") and saida[-2] != "-i"
    if tem_saida and metadados in ("local", "tudo"):
        extra = ["-map_metadata", "-1"] if metadados == "tudo" else []
        for tag in _TAGS_LOCAL:
            extra += ["-metadata", f"{tag}="]
        saida = saida[:-1] + extra + saida[-1:]
    return saida


# ── Imagens (SEC-19): confere a assinatura real, não a extensão do nome ─────
def parece_imagem(caminho: str) -> bool:
    try:
        with open(caminho, "rb") as f:
            h = f.read(16)
    except OSError:
        return False
    return (h.startswith(b"\x89PNG\r\n\x1a\n") or h.startswith(b"\xff\xd8\xff")
            or (h[:4] == b"RIFF" and h[8:12] == b"WEBP") or h[:6] in (b"GIF87a", b"GIF89a")
            or h[:2] == b"BM" or h[4:8] == b"ftyp")

