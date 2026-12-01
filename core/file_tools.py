"""
file_tools.py — Ferramentas de manipulação de arquivos.
Compressão, ZIP com senha, criptografia AES, hash, scrubber de metadados,
renomear em lote.
"""

import os
import io
import zipfile
import tarfile
import hashlib
import logging

log = logging.getLogger(__name__)


# ─── Comprimir Arquivos ───────────────────────────────────────

def comprimir_arquivos(caminhos: list, saida: str, formato: str = "zip"):
    """
    Comprime múltiplos arquivos em um ZIP ou TAR.GZ.

    Args:
        caminhos: Lista de caminhos de arquivos.
        saida: Caminho do arquivo comprimido de saída.
        formato: "zip" ou "tar.gz".
    """
    if not caminhos:
        raise ValueError("Nenhum arquivo fornecido para compressão.")

    if formato == "tar.gz":
        with tarfile.open(saida, "w:gz") as tar:
            for caminho in caminhos:
                if os.path.exists(caminho):
                    tar.add(caminho, arcname=os.path.basename(caminho))
    else:
        with zipfile.ZipFile(saida, "w", zipfile.ZIP_DEFLATED) as zf:
            for caminho in caminhos:
                if os.path.exists(caminho):
                    zf.write(caminho, arcname=os.path.basename(caminho))

    if not os.path.exists(saida) or os.path.getsize(saida) == 0:
        raise RuntimeError("Erro ao gerar o arquivo comprimido.")

    log.info(f"Compressão OK: {len(caminhos)} arquivo(s) -> {formato}")


# ─── ZIP com Senha (AES-256) ─────────────────────────────────

def zip_com_senha(caminhos: list, saida: str, senha: str):
    """
    Cria um ZIP protegido com criptografia AES-256.

    Args:
        caminhos: Lista de caminhos de arquivos.
        saida: Caminho do arquivo ZIP de saída.
        senha: Senha para proteger o ZIP.
    """
    try:
        import pyzipper
    except ImportError:
        raise RuntimeError("pyzipper não instalado.")

    if not caminhos:
        raise ValueError("Nenhum arquivo fornecido.")
    if not senha or not senha.strip():
        raise ValueError("A senha não pode ser vazia.")

    with pyzipper.AESZipFile(
        saida, "w",
        compression=pyzipper.ZIP_LZMA,
        encryption=pyzipper.WZ_AES,
    ) as zf:
        zf.setpassword(senha.encode("utf-8"))
        for caminho in caminhos:
            if os.path.exists(caminho):
                zf.write(caminho, arcname=os.path.basename(caminho))

    if not os.path.exists(saida) or os.path.getsize(saida) == 0:
        raise RuntimeError("Erro ao gerar o ZIP protegido.")

    log.info(f"ZIP com senha OK: {len(caminhos)} arquivo(s)")


# ─── Criptografia de arquivos (.enc) ─────────────────────────
#
# Formato v2 (atual) — AES-256-GCM autenticado, em blocos, lido/escrito em streaming:
#
#   "PRSM" (4) | versão 0x02 (1) | iterações PBKDF2 uint32 BE (4) | salt (16) | prefixo do nonce (7)
#   blocos: AES-256-GCM(chave, nonce = prefixo || índice uint32 BE || 1 se último senão 0,
#                       aad = cabeçalho de 32 bytes)  ->  cifrado || tag (16)
#
# A tag de cada bloco detecta qualquer alteração (senha errada também falha na hora).
# O byte "último bloco" no nonce impede truncar o arquivo; a AAD amarra o cabeçalho.
# A mesma lógica existe em web/engine/dados.js: arquivos cifrados num lado abrem no outro.
#
# Formato v1 (antigo, só leitura): salt (16) | IV (16) | AES-256-CBC/PKCS7, PBKDF2 480000x.

ENC_MAGIC = b"PRSM"
ENC_VERSAO = 2
ENC_ITERACOES = 600_000            # OWASP 2023 para PBKDF2-HMAC-SHA256
ENC_BLOCO = 1024 * 1024            # 1 MiB de texto por bloco
ENC_CABECALHO = 32
_ENC_ITER_MIN, _ENC_ITER_MAX = 100_000, 10_000_000   # evita DoS com cabeçalho forjado
MSG_ENC_INVALIDO = "Senha incorreta ou arquivo adulterado/corrompido."


def _derivar_chave(senha: str, salt: bytes, iteracoes: int) -> bytes:
    from cryptography.hazmat.primitives import hashes
    from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
    return PBKDF2HMAC(algorithm=hashes.SHA256(), length=32, salt=salt,
                      iterations=iteracoes).derive(senha.encode("utf-8"))


def _nonce(prefixo: bytes, indice: int, ultimo: bool) -> bytes:
    return prefixo + indice.to_bytes(4, "big") + (b"\x01" if ultimo else b"\x00")


def _validar_senha(senha):
    if not senha or not senha.strip():
        raise ValueError("A senha não pode ser vazia.")


def criptografar_arquivo(entrada: str, saida: str, senha: str):
    """Criptografa `entrada` em `saida` no formato v2 (AES-256-GCM autenticado), em streaming."""
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM

    if not os.path.exists(entrada):
        raise FileNotFoundError(f"Arquivo não encontrado: {entrada}")
    _validar_senha(senha)

    salt, prefixo = os.urandom(16), os.urandom(7)
    cab = ENC_MAGIC + bytes([ENC_VERSAO]) + ENC_ITERACOES.to_bytes(4, "big") + salt + prefixo
    aes = AESGCM(_derivar_chave(senha, salt, ENC_ITERACOES))

    with open(entrada, "rb") as fin, open(saida, "wb") as fout:
        fout.write(cab)
        indice, atual = 0, fin.read(ENC_BLOCO)
        while True:
            proximo = fin.read(ENC_BLOCO) if len(atual) == ENC_BLOCO else b""
            ultimo = not proximo
            fout.write(aes.encrypt(_nonce(prefixo, indice, ultimo), atual, cab))
            if ultimo:
                break
            indice, atual = indice + 1, proximo
    log.info(f"Criptografia OK (v2): {os.path.basename(entrada)}")


def _descriptografar_v2(fin, fout, senha: str):
    from cryptography.exceptions import InvalidTag
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM

    cab = fin.read(ENC_CABECALHO)
    if len(cab) < ENC_CABECALHO or cab[4] != ENC_VERSAO:
        raise ValueError("Arquivo criptografado inválido ou de uma versão desconhecida.")
    iteracoes = int.from_bytes(cab[5:9], "big")
    if not _ENC_ITER_MIN <= iteracoes <= _ENC_ITER_MAX:
        raise ValueError("Arquivo criptografado inválido ou corrompido.")
    aes = AESGCM(_derivar_chave(senha, cab[9:25], iteracoes))
    prefixo, tam = cab[25:32], ENC_BLOCO + 16
    indice, atual = 0, fin.read(tam)
    if len(atual) < 16:
        raise ValueError(MSG_ENC_INVALIDO)
    while True:
        proximo = fin.read(tam) if len(atual) == tam else b""
        ultimo = not proximo
        try:
            fout.write(aes.decrypt(_nonce(prefixo, indice, ultimo), atual, cab))
        except InvalidTag:
            raise ValueError(MSG_ENC_INVALIDO) from None
        if ultimo:
            return
        indice, atual = indice + 1, proximo


def _descriptografar_v1(fin, fout, senha: str):
    """Formato antigo (CBC sem autenticação). Mantido só para abrir arquivos já existentes."""
    from cryptography.hazmat.primitives import padding
    from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes

    salt, iv = fin.read(16), fin.read(16)
    if len(iv) < 16:
        raise ValueError("Arquivo criptografado inválido ou corrompido.")
    dec = Cipher(algorithms.AES(_derivar_chave(senha, salt, 480000)), modes.CBC(iv)).decryptor()
    unpad = padding.PKCS7(128).unpadder()
    try:
        while bloco := fin.read(ENC_BLOCO):
            fout.write(unpad.update(dec.update(bloco)))
        fout.write(unpad.update(dec.finalize()) + unpad.finalize())
    except ValueError:
        raise ValueError("Senha incorreta ou arquivo corrompido.") from None


def descriptografar_arquivo(entrada: str, saida: str, senha: str):
    """Descriptografa um .enc (v2 ou o antigo v1). Só grava `saida` se tudo for autêntico."""
    if not os.path.exists(entrada):
        raise FileNotFoundError(f"Arquivo não encontrado: {entrada}")
    _validar_senha(senha)
    if os.path.getsize(entrada) < 48:
        raise ValueError("Arquivo criptografado inválido ou corrompido.")

    temp = saida + ".parcial"
    try:
        with open(entrada, "rb") as fin, open(temp, "wb") as fout:
            v2 = fin.read(4) == ENC_MAGIC
            fin.seek(0)
            (_descriptografar_v2 if v2 else _descriptografar_v1)(fin, fout, senha)
        os.replace(temp, saida)
    finally:
        if os.path.exists(temp):
            os.remove(temp)   # nada de texto parcial de um arquivo adulterado
    log.info(f"Descriptografia OK: {os.path.basename(entrada)}")


# ─── Calculadora de Hash ─────────────────────────────────────

def calcular_hashes(caminho: str) -> dict:
    """
    Calcula hashes MD5, SHA-1 e SHA-256 de um arquivo.

    Args:
        caminho: Caminho do arquivo.

    Returns:
        Dict com {md5, sha1, sha256, tamanho_bytes, tamanho_formatado}.
    """
    if not os.path.exists(caminho):
        raise FileNotFoundError(f"Arquivo não encontrado: {caminho}")

    # MD5/SHA1 só para conferir checksums que o usuário já tem (não é uso de segurança)
    md5 = hashlib.md5(usedforsecurity=False)
    sha1 = hashlib.sha1(usedforsecurity=False)
    sha256 = hashlib.sha256()

    tamanho = 0
    with open(caminho, "rb") as f:
        while True:
            bloco = f.read(8192)
            if not bloco:
                break
            md5.update(bloco)
            sha1.update(bloco)
            sha256.update(bloco)
            tamanho += len(bloco)

    return {
        "md5": md5.hexdigest(),
        "sha1": sha1.hexdigest(),
        "sha256": sha256.hexdigest(),
        "tamanho_bytes": tamanho,
        "tamanho_formatado": _formatar_tamanho(tamanho),
    }


def _formatar_tamanho(bytes_val: int) -> str:
    """Formata bytes em formato legível."""
    for unidade in ["B", "KB", "MB", "GB"]:
        if bytes_val < 1024:
            return f"{bytes_val:.1f} {unidade}"
        bytes_val /= 1024
    return f"{bytes_val:.1f} TB"


# ─── Renomear em Lote ────────────────────────────────────────

def renomear_em_lote(caminhos: list, padrao: str, saida_zip: str, inicio: int = 1):
    """
    Renomeia múltiplos arquivos com um padrão e empacota em ZIP.
    O padrão pode conter {n} para numeração sequencial.

    Args:
        caminhos: Lista de caminhos dos arquivos.
        padrao: Padrão de nome (ex: "foto_{n}", "documento_{n}").
        saida_zip: Caminho do ZIP de saída.

    Exemplo:
        padrao="relatorio_{n}" → "relatorio_001.pdf", "relatorio_002.pdf", ...
    """
    if not caminhos:
        raise ValueError("Nenhum arquivo fornecido.")
    if not padrao or not padrao.strip():
        raise ValueError("O padrão de nome não pode ser vazio.")

    padrao = padrao.strip()

    with zipfile.ZipFile(saida_zip, "w", zipfile.ZIP_DEFLATED) as zf:
        for i, caminho in enumerate(caminhos, start=max(0, inicio)):
            if not os.path.exists(caminho):
                continue

            ext = os.path.splitext(caminho)[1]  # Mantém a extensão original
            num = str(i).zfill(3)

            if "{n}" in padrao:
                novo_nome = padrao.replace("{n}", num) + ext
            else:
                novo_nome = f"{padrao}_{num}{ext}"

            zf.write(caminho, arcname=novo_nome)

    if not os.path.exists(saida_zip) or os.path.getsize(saida_zip) == 0:
        raise RuntimeError("Erro ao gerar o ZIP com arquivos renomeados.")

    log.info(f"Renomear em lote OK: {len(caminhos)} arquivo(s)")
