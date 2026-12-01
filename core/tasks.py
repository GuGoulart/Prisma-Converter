"""
tasks.py — Sistema de tarefas assíncronas para conversões pesadas.

As tarefas executam em threads do próprio processo (app desktop local).

Uso:
    from core.tasks import job_store, executar_conversao_async

    job_id = executar_conversao_async(
        entrada=..., saida=..., origem=..., destino=...,
        orientacao=..., pasta_uid=..., nome_download=...
    )
    job = job_store.get(job_id)
    # job["percent"], job["status"], job["concluido"], job["erro"], job["caminho_saida"]
"""

import os
import time
import uuid
import threading
import logging

log = logging.getLogger(__name__)

POLITICAS_VALIDAS = ("instant", "5min", "15min")


# ─── Job Store (armazenamento de estado em memória) ───────────────────────────

class _JobStore:
    """
    Dicionário thread-safe de jobs.

    Cada job tem (entre outros) os campos:
        percent, status, concluido, erro, caminho_saida,
        pasta_uid, nome_download, autodestruicao, timestamp
    """

    TTL = 30 * 60  # 30 minutos (fallback para política 'instant' não baixada)

    def __init__(self):
        self._store: dict[str, dict] = {}
        self._lock = threading.Lock()
        threading.Thread(target=self._limpeza_loop, daemon=True).start()

    @staticmethod
    def _defaults(autodestruicao: str) -> dict:
        if autodestruicao not in POLITICAS_VALIDAS:
            autodestruicao = "15min"
        return {
            "percent": 0.0,
            "status": "Aguardando processamento...",
            "concluido": False,
            "erro": None,
            "caminho_saida": None,
            "pasta_uid": None,
            "nome_download": None,
            "autodestruicao": autodestruicao,
            "origem": "",
            "destino": "",
            "tamanho_original": None,
            "timestamp": time.time(),
        }

    def criar(self, job_id: str, pasta_uid: str, nome_download: str, autodestruicao: str = "15min",
              origem: str = "", destino: str = "", tamanho_original: int | None = None) -> dict:
        job = self._defaults(autodestruicao)
        job.update(pasta_uid=pasta_uid, nome_download=nome_download, origem=origem,
                   destino=destino, tamanho_original=tamanho_original)
        with self._lock:
            self._store[job_id] = job
        return job

    def salvar(self, job_id: str, dados: dict) -> dict:
        """Registra um job já concluído (ferramentas síncronas de áudio/vídeo/PDF)."""
        job = self._defaults(dados.get("autodestruicao", "15min"))
        job.update({k: v for k, v in dados.items() if k != "autodestruicao"})
        with self._lock:
            self._store[job_id] = job
        return job

    def get(self, job_id: str) -> dict | None:
        with self._lock:
            return self._store.get(job_id)

    def atualizar(self, job_id: str, **kwargs):
        with self._lock:
            if job_id in self._store:
                self._store[job_id].update(kwargs)

    def remover(self, job_id: str):
        with self._lock:
            self._store.pop(job_id, None)

    def ativos(self) -> int:
        """Quantidade de jobs ainda em processamento."""
        with self._lock:
            return sum(1 for j in self._store.values() if not j.get("concluido"))

    def renovar_expiracao(self, job_id: str) -> bool:
        """Reinicia o timestamp do job para estender sua retenção."""
        with self._lock:
            if job_id in self._store:
                self._store[job_id]["timestamp"] = time.time()
                return True
            return False

    def _limpeza_loop(self):
        """Remove jobs e arquivos expirados conforme a política de autodestruição."""
        from core.storage import storage
        while True:
            time.sleep(30)
            agora = time.time()
            with self._lock:
                expirados = []
                for jid, j in list(self._store.items()):
                    if not j.get("concluido"):
                        continue  # nunca apaga um job em andamento
                    politica = j.get("autodestruicao", "15min")
                    limite = 300 if politica == "5min" else (900 if politica == "15min" else self.TTL)
                    if agora - j.get("timestamp", agora) > limite:
                        expirados.append((jid, j.get("caminho_saida"), j.get("pasta_uid")))
                for jid, _, _ in expirados:
                    self._store.pop(jid, None)

            for jid, caminho_saida, pasta_uid in expirados:
                if caminho_saida:
                    try:
                        storage.remover(caminho_saida)
                    except Exception:
                        pass
                if pasta_uid:
                    try:
                        from core.cleanup import _remover_item_seguro
                        from core.utils import UPLOAD_FOLDER
                        pasta = os.path.join(UPLOAD_FOLDER, pasta_uid)
                        if os.path.exists(pasta):
                            _remover_item_seguro(pasta)
                    except Exception:
                        pass
            if expirados:
                log.info("[tasks] Autodestruição: %d jobs/arquivos removidos por expiração", len(expirados))


job_store = _JobStore()


# ─── Execução da conversão ────────────────────────────────────────────────────

def _executar_conversao(job_id: str, entrada: str, saida: str, origem: str, destino: str, orientacao: str):
    from core.converter import converter_arquivo

    try:
        log.info("[tasks:%s] Iniciando: %s->%s (%s)", job_id[:8], origem, destino, os.path.basename(entrada))
        job_store.atualizar(job_id, percent=10.0, status="Preparando conversão...")

        converter_arquivo(entrada, saida, origem, destino, orientacao=orientacao)

        if not os.path.exists(saida) or os.path.getsize(saida) == 0:
            raise RuntimeError("Arquivo de saída não foi gerado ou está vazio.")

        job_store.atualizar(job_id, percent=100.0, status="Conversão concluída!",
                            concluido=True, caminho_saida=saida, timestamp=time.time())
        log.info("[tasks:%s] Concluído: %s", job_id[:8], os.path.basename(saida))

    except Exception as e:
        log.exception("[tasks:%s] Erro", job_id[:8])
        from core.utils import erro_seguro
        job_store.atualizar(job_id, percent=0.0, status="Erro na conversão.",
                            concluido=True, erro=erro_seguro(e), timestamp=time.time())


def executar_conversao_async(
    entrada: str,
    saida: str,
    origem: str,
    destino: str,
    orientacao: str,
    pasta_uid: str,
    nome_download: str,
    timeout_segundos: int = 120,
    autodestruicao: str = "15min",
    tamanho_original: int | None = None,
) -> str:
    """Inicia a conversão em background e retorna o job_id."""
    job_id = uuid.uuid4().hex
    job_store.criar(job_id, pasta_uid, nome_download, autodestruicao=autodestruicao,
                    origem=origem, destino=destino, tamanho_original=tamanho_original)

    t = threading.Thread(target=_executar_conversao,
                         args=(job_id, entrada, saida, origem, destino, orientacao), daemon=True)
    t.start()

    def _watchdog():
        t.join(timeout=timeout_segundos)
        if t.is_alive():
            log.warning("[tasks] Timeout (%ds) para job %s", timeout_segundos, job_id[:8])
            job_store.atualizar(job_id, percent=0.0, status="Tempo de conversão excedido.", concluido=True,
                                erro="A conversão demorou mais do que o esperado. Tente um arquivo menor.",
                                timestamp=time.time())

    threading.Thread(target=_watchdog, daemon=True).start()
    log.info("[tasks] Job %s iniciado em thread.", job_id[:8])
    return job_id
