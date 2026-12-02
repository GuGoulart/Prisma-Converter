"""
utils.py — Utilitários compartilhados para rotas e manipuladores de arquivos.
"""

import os
import re
import time
import uuid
import datetime
import shutil
import threading
import logging
from flask import session
from core.storage import storage
from core.tasks import job_store

log = logging.getLogger(__name__)

# Caminhos ABSOLUTOS: o send_file do Flask resolve caminhos relativos a partir da
# pasta do programa (que no .exe é diferente da pasta de dados).
UPLOAD_FOLDER = os.path.abspath("uploads")
DOWNLOAD_FOLDER = os.path.abspath("downloads")


def gerar_nome_unico(extensao: str) -> str:
    """Gera nome de arquivo único com UUID."""
    return f"{uuid.uuid4().hex}.{extensao}"


def caminho_upload(nome: str) -> str:
    """Retorna caminho completo dentro de uploads/."""
    return os.path.join(UPLOAD_FOLDER, nome)


def caminho_download(nome: str) -> str:
    """Retorna caminho completo dentro de downloads/."""
    return os.path.join(DOWNLOAD_FOLDER, nome)

def criar_pasta():
    """Cria uma subpasta temporária com UUID v4 em uploads/."""
    uid = uuid.uuid4().hex
    os.makedirs(os.path.join(UPLOAD_FOLDER, uid), exist_ok=True)
    return uid


def pasta_path(uid):
    """Retorna o caminho absoluto/relativo da pasta de upload por UUID."""
    return os.path.join(UPLOAD_FOLDER, uid)


def nome_upload_seguro(nome_original: str, pasta: str) -> str:
    """Nome seguro e único dentro de `pasta`. Nunca vazio (nomes só com acentos/símbolos
    viram 'arquivo.ext') e nunca sobrescreve outro upload com o mesmo nome."""
    from werkzeug.utils import secure_filename
    nome_original = nome_original or ""
    ext = nome_original.rsplit(".", 1)[-1].lower() if "." in nome_original else ""
    nome = secure_filename(nome_original)
    if not nome or nome.startswith("."):
        nome = f"arquivo.{secure_filename(ext) or 'bin'}" if ext else "arquivo"
    base, extensao = os.path.splitext(nome)
    candidato, n = nome, 1
    while os.path.exists(os.path.join(pasta, candidato)):
        n += 1
        candidato = f"{base}_{n}{extensao}"
    return candidato


def limpar_pasta_upload(pp):
    """Remove a pasta temporária de upload em uma thread separada em segundo plano."""
    def _remov():
        shutil.rmtree(pp, ignore_errors=True)
    threading.Thread(target=_remov, daemon=True).start()


# Caminhos absolutos (C:\..., /home/...) ou relativos às pastas de trabalho
_RE_CAMINHO = re.compile(r"(?:[A-Za-z]:[\\/]|(?<![\w.])/|\b(?:uploads|downloads)[\\/])[^\s'\"<>|:]*")
MAX_HISTORICO = 20


def erro_seguro(e):
    """Sanitiza mensagens de erro internas para não expor paths ou detalhes do servidor."""
    msg = str(e or "")
    if "decompression bomb" in msg.lower():
        from core.imagens import LIMITE_PIXELS
        return (f"A imagem é grande demais (mais de {LIMITE_PIXELS // 1_000_000} megapixels). "
                "O limite existe para proteger o computador de arquivos-bomba.")
    if "Poppler" in msg or "tesseract" in msg or "ghostscript" in msg:
        return "Erro no processamento interno do servidor."
    msg = _RE_CAMINHO.sub("[arquivo]", msg)
    # stderr do FFmpeg costuma ser longo: mantém só a última linha útil
    linhas = [l.strip() for l in msg.splitlines() if l.strip()]
    if linhas:
        msg = linhas[-1]
    return msg[:200]


def erro_json(msg, status=400):
    """Erro no formato que o frontend entende: {"erro": "..."}."""
    from flask import jsonify
    return jsonify({"erro": msg}), status


def formatar_tamanho(b):
    """Formata bytes em texto legível (B, KB, MB)."""
    if not isinstance(b, (int, float)):
        return "Indisponível"
    if b < 1024:
        return f"{b} B"
    if b < 1048576:
        return f"{b / 1024:.1f} KB"
    return f"{b / 1048576:.1f} MB"


def adicionar_historico(item: dict):
    """Insere item no histórico da sessão (cookie), limitado a MAX_HISTORICO itens.
    Nunca guarda caminhos do disco na sessão — apenas o job_id."""
    hist = session.get("historico")
    if not isinstance(hist, list):
        hist = []
    hist.insert(0, item)
    session["historico"] = hist[:MAX_HISTORICO]
    session.modified = True


def caminho_do_job(job_id: str):
    """Resolve o arquivo de saída de um job pelo job_store (fonte de verdade no servidor)."""
    job = job_store.get(job_id) if job_id else None
    return job.get("caminho_saida") if job else None


def registrar_saida_historico(saida_path, nome_download, origem_fmt, destino_fmt, tamanho_orig=None, pasta_uid=None):
    """Registra qualquer arquivo gerado por ferramentas no histórico da sessão e no job_store."""
    job_id = uuid.uuid4().hex
    politica = session.get("prisma_retention_policy", "15min")
    agora = time.time()

    if politica == "instant":
        expira_em = None
    elif politica == "5min":
        expira_em = int(agora + 300)
    else:
        expira_em = int(agora + 900)

    job_data = {
        "job_id": job_id,
        "concluido": True,
        "percent": 100,
        "status": "Concluído",
        "erro": None,
        "caminho_saida": saida_path,
        "nome_download": nome_download,
        "origem": origem_fmt,
        "destino": destino_fmt,
        "pasta_uid": pasta_uid,
        "autodestruicao": politica,
    }
    job_store.salvar(job_id, job_data)

    item = {
        "job_id": job_id,
        "nome": nome_download,
        "origem": origem_fmt,
        "destino": destino_fmt,
        "hora": datetime.datetime.now().strftime("%H:%M"),
        "download_url": f"/api/converter/download/{job_id}",
        "tamanho": formatar_tamanho(os.path.getsize(saida_path)) if os.path.exists(saida_path) else "N/A",
        "tamanho_orig": formatar_tamanho(tamanho_orig) if tamanho_orig else None,
        "expira_em": expira_em,
        "autodestruicao": politica,
        "apagado": False,
        "baixado": False,
    }
    adicionar_historico(item)
    return job_id
