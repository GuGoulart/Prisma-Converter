"""
limites.py — Proteções contra consumo excessivo de recursos (DoS local).

- Tarefas pesadas síncronas (áudio, vídeo, PDF, arquivos) rodam no máximo
  MAX_TAREFAS_PESADAS por vez; as demais esperam até ESPERA_SEGUNDOS e depois
  recebem 503 com uma mensagem clara.
- Rotas de mídia recusam uploads maiores que o limite delas ANTES de ler o corpo
  (o limite global do Flask é de 2 GB por envio).
"""
import os
import threading

from flask import g, jsonify, request

MAX_TAREFAS_PESADAS = int(os.environ.get("PRISMA_MAX_TAREFAS", "4"))
ESPERA_SEGUNDOS = 120
_SEMAFORO = threading.BoundedSemaphore(MAX_TAREFAS_PESADAS)

# Rotas longas que não disputam CPU/RAM (só esperam a rede)
_FORA_DO_LIMITE = {"video.api_baixar_link"}


def limitar_concorrencia(bp):
    """Aplica o limite de tarefas simultâneas a todas as rotas POST do blueprint."""

    @bp.before_request
    def _entrar():
        if request.method != "POST" or request.endpoint in _FORA_DO_LIMITE:
            return None
        if not _SEMAFORO.acquire(timeout=ESPERA_SEGUNDOS):
            return jsonify({"erro": "O Prisma está ocupado com outras tarefas. Tente de novo em instantes."}), 503
        g._prisma_tarefa = True
        return None

    @bp.teardown_request
    def _sair(_exc=None):
        if g.pop("_prisma_tarefa", False):
            _SEMAFORO.release()


def limitar_upload(bp, max_mb: int, excecoes: dict = None):
    """Recusa (413) uploads maiores que `max_mb` antes de o Werkzeug ler o arquivo.
    `excecoes`: {endpoint: max_mb} para rotas que recebem vários arquivos."""
    excecoes = excecoes or {}

    @bp.before_request
    def _checar_tamanho():
        if request.method != "POST":
            return None
        mb = excecoes.get(request.endpoint, max_mb)
        if (request.content_length or 0) > (mb + 1) * 1024 * 1024:   # folga para os campos do formulário
            return jsonify({"erro": f"Arquivo muito grande. O limite desta ferramenta é {mb} MB."}), 413
        return None
