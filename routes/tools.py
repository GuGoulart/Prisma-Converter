import os
import uuid
import shutil
import logging
from flask import Blueprint, request, send_file, jsonify

from core.limites import limitar_concorrencia
from core.security import rate_limit_required, validar_csrf, parece_imagem
from core.qr_tools import gerar_qrcode, ler_qrcode
from core.image_tools import extrair_paleta
from core.utils import (
    criar_pasta, pasta_path, limpar_pasta_upload,
    erro_seguro, erro_json, registrar_saida_historico, nome_upload_seguro, DOWNLOAD_FOLDER
)

log = logging.getLogger(__name__)
tools_bp = Blueprint("tools", __name__)
limitar_concorrencia(tools_bp)


@tools_bp.route("/api/qr/gerar", methods=["POST"])
@rate_limit_required
def api_gerar_qr():
    if not validar_csrf(request.form.get('csrf_token', '')):
        return erro_json("Token inválido. Recarregue a página.", 403)

    texto = request.form.get("texto", "").strip()
    if not texto:
        return erro_json("Digite um texto ou URL para gerar o QR Code.", 400)

    cor_frente = request.form.get("cor_frente", "#000000")
    cor_fundo = request.form.get("cor_fundo", "#FFFFFF")

    uid = criar_pasta()
    pp = pasta_path(uid)
    saida = os.path.join(DOWNLOAD_FOLDER, f"{uuid.uuid4().hex}_Prisma_QRCode.png")
    try:
        tamanho_box = {"p": 6, "m": 10, "g": 16}.get(request.form.get("tamanho", "m"), 10)
        gerar_qrcode(texto, saida, cor_frente=cor_frente, cor_fundo=cor_fundo, tamanho_box=tamanho_box)
        registrar_saida_historico(saida, "Prisma_QRCode.png", "TXT", "PNG", pasta_uid=uid)
        limpar_pasta_upload(pp)
        resp = send_file(saida, as_attachment=True, download_name="Prisma_QRCode.png")
        resp.headers["Cache-Control"] = "no-store"
        return resp
    except Exception as e:
        log.warning(f"api_gerar_qr error: {e}")
        return erro_json(erro_seguro(e), 400)


@tools_bp.route("/api/qr/ler", methods=["POST"])
@rate_limit_required
def api_ler_qr():
    if not validar_csrf(request.form.get('csrf_token', '')):
        return erro_json("Token inválido. Recarregue a página.", 403)

    f = request.files.get("arquivo")
    if not f or not f.filename:
        return erro_json("Selecione uma imagem contendo um QR Code.", 400)

    uid = criar_pasta()
    pp = pasta_path(uid)
    nome_seguro = nome_upload_seguro(f.filename, pp)
    entrada = os.path.join(pp, nome_seguro)
    f.save(entrada)

    try:
        if not parece_imagem(entrada):
            return erro_json("O arquivo enviado não é uma imagem (PNG, JPG, WEBP, GIF, BMP ou HEIC).", 400)
        resultados = ler_qrcode(entrada)
        return jsonify({"codigos": resultados})
    except Exception as e:
        log.warning(f"api_ler_qr error: {e}")
        return erro_json(erro_seguro(e), 400)
    finally:
        shutil.rmtree(pp, ignore_errors=True)


@tools_bp.route("/api/img/paleta", methods=["POST"])
@rate_limit_required
def api_paleta_cores():
    if not validar_csrf(request.form.get('csrf_token', '')):
        return erro_json("Token inválido. Recarregue a página.", 403)

    f = request.files.get("arquivo")
    if not f or not f.filename:
        return erro_json("Selecione uma imagem para extrair a paleta de cores.", 400)

    n_cores = request.form.get("n_cores", "8")
    try:
        n_cores = min(max(int(n_cores), 3), 16)
    except ValueError:
        n_cores = 8

    uid = criar_pasta()
    pp = pasta_path(uid)
    nome_seguro = nome_upload_seguro(f.filename, pp)
    entrada = os.path.join(pp, nome_seguro)
    f.save(entrada)

    try:
        if not parece_imagem(entrada):
            return erro_json("O arquivo enviado não é uma imagem (PNG, JPG, WEBP, GIF, BMP ou HEIC).", 400)
        paleta = extrair_paleta(entrada, n_cores=n_cores)
        return jsonify({"paleta": paleta})
    except Exception as e:
        log.warning(f"api_paleta_cores error: {e}")
        return erro_json(erro_seguro(e), 400)
    finally:
        shutil.rmtree(pp, ignore_errors=True)
