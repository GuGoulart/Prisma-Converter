import os
import time
from flask import Blueprint, render_template, redirect, send_file, jsonify, current_app

from core.converter import CONVERSOES, obter_conversoes, MSG_SEM_MOTOR

views_bp = Blueprint("views", __name__)

VERSAO_FRONTEND = str(int(time.time()))  # evita cache velho do app.js/app.css após atualizar


def config_frontend():
    """Configuração que o frontend (static/app/app.js) recebe ao abrir."""
    return {
        "modo": "desktop",
        # Só o que funciona NESTE computador (depende do Office/LibreOffice instalados)
        "conversoes": {ext: obter_conversoes(ext) for ext in CONVERSOES},
        "todas": CONVERSOES,
        "motivoSemMotor": MSG_SEM_MOTOR,
    }


@views_bp.route("/health")
@views_bp.route("/ping")
def health_check():
    return jsonify({"status": "ok", "service": "prisma-converter", "timestamp": time.time()}), 200


@views_bp.route("/")
def home():
    return render_template("app.html", config=config_frontend(), versao=VERSAO_FRONTEND)


# Endereços do frontend antigo → seção equivalente do app novo
_ANTIGAS = {
    "/conversor": "converter",
    "/ferramentas-avancadas": "pdf",
    "/ferramentas-pdf": "pdf",
    "/modificar-arquivos": "pdf",
    "/audio": "audio",
    "/ferramentas-audio": "audio",
    "/video": "video",
    "/ferramentas-video": "video",
    "/historico": "historico",
}
for _rota, _secao in _ANTIGAS.items():
    views_bp.add_url_rule(_rota, f"antiga_{_secao}_{_rota.strip('/')}",
                          (lambda s=_secao: redirect(f"/#{s}")))


@views_bp.route("/favicon.ico")
def favicon():
    return send_file(os.path.join(current_app.static_folder, "logo.ico"), mimetype="image/x-icon")


@views_bp.route("/manifest.json")
def serve_manifest():
    return send_file(os.path.join(current_app.static_folder, "manifest.json"), mimetype="application/manifest+json")


@views_bp.route("/sw.js")
def serve_sw():
    return send_file(os.path.join(current_app.static_folder, "sw.js"), mimetype="application/javascript")
