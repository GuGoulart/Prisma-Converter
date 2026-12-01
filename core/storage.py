"""
storage.py — Backend de armazenamento local para o Render.

Todos os arquivos são armazenados em disco no próprio servidor.
O Render usa discos efêmeros por padrão; configure um Render Disk
persistente se precisar de retenção entre deploys.
"""

import os
import logging

log = logging.getLogger(__name__)

_ZEROS = b"\x00" * (1024 * 1024)


def sobrescrever_com_zeros(caminho: str):
    """Sobrescreve o arquivo com zeros em blocos de 1 MiB antes de apagar.
    Atenção: em SSD (wear leveling), NTFS comprimido, snapshots/VSS ou pastas
    sincronizadas na nuvem isso NÃO garante que os dados fiquem irrecuperáveis."""
    restante = os.path.getsize(caminho)
    with open(caminho, "r+b") as f:
        while restante > 0:
            n = min(restante, len(_ZEROS))
            f.write(_ZEROS[:n])
            restante -= n
        f.flush()
        os.fsync(f.fileno())


class _LocalStorageBackend:
    def salvar(self, caminho_local: str, _nome: str = None) -> str:
        return caminho_local

    def ler(self, caminho: str) -> bytes:
        with open(caminho, "rb") as f:
            return f.read()

    def remover(self, caminho: str, modo_seguro: bool = True):
        try:
            if os.path.exists(caminho):
                if modo_seguro:
                    try:
                        sobrescrever_com_zeros(caminho)
                    except Exception as ex:
                        log.warning("[storage:local] Falha ao sobrescrever bytes em %s: %s", caminho, ex)
                os.remove(caminho)
        except OSError as e:
            log.warning("[storage:local] Erro ao remover %s: %s", caminho, e)

    def existe(self, caminho: str) -> bool:
        return os.path.exists(caminho)

    def gerar_url_temporaria(self, caminho: str, _expira_segundos: int = 3600) -> str | None:
        return None

    def __repr__(self):
        return "<LocalStorageBackend>"


# ─── Instância global ─────────────────────────────────────────────────────────
storage = _LocalStorageBackend()
log.info("[storage] Modo: armazenamento local em disco.")
