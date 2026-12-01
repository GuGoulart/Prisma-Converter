"""
routes/converter.py — Conversor de documentos/planilhas/imagens.

  POST /api/converter/arquivo         arquivo + destino → {job_id} (conversão em segundo plano)
  GET  /api/converter/status/<id>     progresso
  GET  /api/converter/download/<id>   resultado (só para a sessão que criou)
"""
import os
import re
import time
import uuid
import shutil
import logging
from datetime import datetime
from flask import Blueprint, request, send_file, jsonify, session
from werkzeug.utils import secure_filename

from core.security import (
    rate_limit_required, validar_csrf, validar_nome,
    validar_mime_type, validar_magic, verificar_zip_bomb, caminho_dentro_de
)
from core.converter import obter_conversoes, CONVERSOES, MSG_SEM_MOTOR
from core.storage import storage
from core.tasks import job_store, executar_conversao_async
from core.utils import criar_pasta, pasta_path, adicionar_historico, DOWNLOAD_FOLDER

log = logging.getLogger(__name__)
converter_bp = Blueprint("converter", __name__)

EXT_ZIP = {"zip", "docx", "xlsx", "pptx"}   # DOCX/XLSX/PPTX são ZIPs por dentro
TIMEOUT_CONV = 180   # segundos por conversão
MAX_PARALELAS = 5    # conversões simultâneas


@converter_bp.route("/api/converter/arquivo", methods=["POST"])
@rate_limit_required
def api_converter_arquivo():
    """Recebe o arquivo + destino numa chamada só e inicia a conversão em segundo plano.
    Responde {ok, job_id}; acompanhe em /api/converter/status/<job_id>."""
    if not validar_csrf():
        return jsonify({"erro": "Token inválido. Recarregue a página."}), 403

    arq = request.files.get("arquivo")
    if not arq or not arq.filename:
        return jsonify({"erro": "Selecione um arquivo."}), 400
    nome_original = arq.filename.strip()
    if not validar_nome(nome_original) or "." not in nome_original:
        return jsonify({"erro": "Nome de arquivo suspeito ou sem extensão."}), 400
    ext = nome_original.rsplit(".", 1)[1].lower()
    if not validar_mime_type(arq, {ext}):
        return jsonify({"erro": "Tipo de arquivo não permitido."}), 400

    conversoes = obter_conversoes(ext)
    if not conversoes:
        msg = MSG_SEM_MOTOR if (ext in CONVERSOES or ext == "jpeg") else f"Formato '.{ext}' não suportado."
        return jsonify({"erro": msg}), 400
    destino = request.form.get("destino", "").strip().lower()
    if destino not in conversoes:
        return jsonify({"erro": "Conversão indisponível neste computador."}), 400
    orientacao = "paisagem" if request.form.get("orientacao") == "paisagem" else "retrato"
    autodestruicao = request.form.get("autodestruicao", "instant")
    if autodestruicao not in ("instant", "5min", "15min"):
        autodestruicao = "instant"

    if job_store.ativos() >= MAX_PARALELAS:
        return jsonify({"erro": "Já existem conversões em andamento. Aguarde um momento e tente novamente."}), 503

    uid = criar_pasta()
    pp = pasta_path(uid)
    entrada = os.path.join(pp, f"arquivo.{ext}")
    arq.save(entrada)
    if not validar_magic(entrada, ext):
        shutil.rmtree(pp, ignore_errors=True)
        return jsonify({"erro": f"O arquivo não parece ser um '{ext.upper()}' válido."}), 400
    if ext in EXT_ZIP and not verificar_zip_bomb(entrada, ext):
        shutil.rmtree(pp, ignore_errors=True)
        return jsonify({"erro": "Arquivo ZIP suspeito: tamanho descomprimido excede o limite permitido."}), 400

    base = re.sub(r'[^\w\-_. ]', '_', os.path.splitext(secure_filename(nome_original))[0]).strip() or "arquivo"
    imagens = ("png", "jpg", "jpeg", "webp", "heic")
    nome_saida = f"{base}_{destino.upper()}s.zip" if destino in imagens and ext not in imagens else f"{base}.{destino}"
    saida = os.path.join(DOWNLOAD_FOLDER, f"{uuid.uuid4().hex}_{nome_saida}")

    job_id = executar_conversao_async(
        entrada=entrada, saida=saida, origem=ext, destino=destino, orientacao=orientacao,
        pasta_uid=uid, nome_download=nome_saida, timeout_segundos=TIMEOUT_CONV,
        autodestruicao=autodestruicao, tamanho_original=os.path.getsize(entrada),
    )
    # Só esta sessão pode baixar o resultado
    session["jobs_conv"] = (session.get("jobs_conv") or [])[-19:] + [job_id]
    session.modified = True
    log.info("[conversor] Job %s: %s -> %s (%s)", job_id[:8], ext, destino, nome_original)
    return jsonify({"ok": True, "job_id": job_id})


@converter_bp.route("/api/converter/status/<job_id>", methods=["GET"])
def api_converter_status(job_id):
    if not re.match(r'^[a-f0-9]{32}$', job_id):
        return jsonify({"erro": "Job ID inválido."}), 400

    job = job_store.get(job_id)
    if not job:
        return jsonify({"erro": "Job não encontrado ou expirado."}), 404

    return jsonify({
        "percent": job["percent"],
        "status": job["status"],
        "concluido": job["concluido"],
        "erro": job["erro"],
        "download_url": f"/api/converter/download/{job_id}" if job["concluido"] and not job["erro"] else None,
    })


@converter_bp.route("/api/converter/download/<job_id>", methods=["GET"])
def api_converter_download(job_id):
    if not re.match(r'^[a-f0-9]{32}$', job_id):
        return jsonify({"erro": "Job ID inválido."}), 400

    job = job_store.get(job_id)
    # Só quem gerou o arquivo (job no histórico desta sessão) pode baixá-lo
    historico_sessao = session.get("historico") if isinstance(session.get("historico"), list) else []
    if job and job.get("pasta_uid") != session.get("pasta_upload") and             job_id not in (session.get("jobs_conv") or []) and             not any(h.get("job_id") == job_id for h in historico_sessao):
        job = None

    if not job:
        return jsonify({"erro": "Download não encontrado ou expirado."}), 404
    if job.get("erro"):
        return jsonify({"erro": job["erro"]}), 400
    if not job.get("concluido") or not job.get("caminho_saida"):
        return jsonify({"erro": "Conversão ainda não concluída."}), 202

    saida = job["caminho_saida"]
    nome_download = job["nome_download"]
    pasta_uid = job["pasta_uid"]
    autodestruicao = job.get("autodestruicao", "15min")

    if not saida or not caminho_dentro_de(saida, DOWNLOAD_FOLDER) or not storage.existe(saida):
        job_store.remover(job_id)
        return jsonify({"erro": "O arquivo convertido expirou. Faça o processo novamente."}), 404

    ext_destino = nome_download.rsplit(".", 1)[-1].upper() if "." in nome_download else "?"
    ext_origem = job.get("origem", "?").upper()
    timestamp_job = job.get("timestamp", time.time())

    expira_em = None
    if autodestruicao == "5min":
        expira_em = int(timestamp_job + 300)
    elif autodestruicao == "15min":
        expira_em = int(timestamp_job + 900)

    apagado_agora = (autodestruicao == "instant")
    historico = session.get("historico") if isinstance(session.get("historico"), list) else []
    item_existente = next((h for h in historico if h.get("job_id") == job_id), None)

    if item_existente:
        item_existente["apagado"] = item_existente.get("apagado") or apagado_agora
        item_existente["baixado"] = True
        session.modified = True
    else:
        adicionar_historico({
            "job_id": job_id,
            "nome": nome_download,
            "origem": ext_origem,
            "destino": ext_destino,
            "hora": datetime.now().strftime("%H:%M"),
            "autodestruicao": autodestruicao,
            "expira_em": expira_em,
            "apagado": apagado_agora,
            "baixado": True,
            "download_url": f"/api/converter/download/{job_id}",
        })

    session["pasta_upload"] = ""
    session.modified = True

    resp = send_file(saida, as_attachment=True, download_name=nome_download)
    resp.headers["Cache-Control"] = "no-store"

    if autodestruicao == "instant":
        job_store.remover(job_id)
        modo_seguro = session.get("prisma_secure_wipe", True)

        def _limpar():
            shutil.rmtree(pasta_path(pasta_uid), ignore_errors=True)
            storage.remover(saida, modo_seguro=modo_seguro)

        resp.call_on_close(_limpar)
    return resp
