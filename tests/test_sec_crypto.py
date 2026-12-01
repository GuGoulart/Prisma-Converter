"""
SEC-05 — .enc v2: AES-256-GCM autenticado, em streaming, lendo também o formato v1.
"""
import os
import sys
import tempfile
import tracemalloc
import unittest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from core import file_tools as ft  # noqa: E402

TMP = tempfile.mkdtemp(prefix="prisma_sec05_")
SENHA = "correta horse battery"


def _arq(nome, dados):
    p = os.path.join(TMP, nome)
    open(p, "wb").write(dados)
    return p


def _cifrar_v1(dados: bytes, senha: str) -> bytes:
    """Gera um .enc no formato antigo (como o Prisma fazia antes)."""
    from cryptography.hazmat.primitives import padding
    from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes
    salt, iv = os.urandom(16), os.urandom(16)
    chave = ft._derivar_chave(senha, salt, 480000)
    pad = padding.PKCS7(128).padder()
    enc = Cipher(algorithms.AES(chave), modes.CBC(iv)).encryptor()
    return salt + iv + enc.update(pad.update(dados) + pad.finalize()) + enc.finalize()


class TestCriptografiaV2(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # 2,5 blocos: cobre bloco cheio, bloco final parcial e a marcação de "último"
        cls.dados = os.urandom(ft.ENC_BLOCO * 2 + ft.ENC_BLOCO // 2)
        cls.orig = _arq("orig.bin", cls.dados)
        cls.enc = os.path.join(TMP, "orig.bin.enc")
        ft.criptografar_arquivo(cls.orig, cls.enc, SENHA)
        cls.bytes_enc = open(cls.enc, "rb").read()

    def _decifrar(self, conteudo: bytes, senha=SENHA):
        p = _arq("teste.enc", conteudo)
        saida = os.path.join(TMP, "saida.bin")
        if os.path.exists(saida):
            os.remove(saida)
        ft.descriptografar_arquivo(p, saida, senha)
        return open(saida, "rb").read()

    def test_cabecalho_v2(self):
        self.assertEqual(self.bytes_enc[:5], b"PRSM\x02")
        self.assertEqual(int.from_bytes(self.bytes_enc[5:9], "big"), 600_000)

    def test_ida_e_volta(self):
        self.assertEqual(self._decifrar(self.bytes_enc), self.dados)

    def test_tamanhos_de_borda(self):
        for n in (0, 1, ft.ENC_BLOCO - 1, ft.ENC_BLOCO, ft.ENC_BLOCO + 1):
            with self.subTest(tamanho=n):
                d = os.urandom(n)
                e = os.path.join(TMP, f"b{n}.enc")
                ft.criptografar_arquivo(_arq(f"b{n}", d), e, SENHA)
                self.assertEqual(self._decifrar(open(e, "rb").read()), d)

    def test_qualquer_byte_alterado_e_detectado(self):
        bloco = ft.ENC_BLOCO + 16
        posicoes = [0, 4, 6, 10, 26, 32, 33, 32 + bloco - 1, 32 + bloco, len(self.bytes_enc) - 1]
        for pos in posicoes:
            with self.subTest(posicao=pos):
                ruim = bytearray(self.bytes_enc)
                ruim[pos] ^= 0x01
                saida = os.path.join(TMP, "saida.bin")
                with self.assertRaises(ValueError):
                    self._decifrar(bytes(ruim))
                self.assertFalse(os.path.exists(saida), "não pode sobrar texto parcial")

    def test_truncar_ultimo_bloco_e_detectado(self):
        sem_ultimo = self.bytes_enc[:32 + 2 * (ft.ENC_BLOCO + 16)]
        with self.assertRaises(ValueError):
            self._decifrar(sem_ultimo)

    def test_senha_errada(self):
        with self.assertRaisesRegex(ValueError, "Senha incorreta"):
            self._decifrar(self.bytes_enc, "senha errada")

    def test_iteracoes_forjadas_sao_recusadas(self):
        ruim = bytearray(self.bytes_enc)
        ruim[5:9] = (4_000_000_000).to_bytes(4, "big")
        with self.assertRaises(ValueError):
            self._decifrar(bytes(ruim))

    def test_formato_antigo_v1_ainda_abre(self):
        d = b"arquivo cifrado com a versao antiga do Prisma" * 1000
        self.assertEqual(self._decifrar(_cifrar_v1(d, SENHA)), d)

    def test_memoria_constante(self):
        grande = os.path.join(TMP, "grande.bin")
        with open(grande, "wb") as f:
            for _ in range(64):
                f.write(os.urandom(1024 * 1024))
        enc, volta = grande + ".enc", grande + ".volta"
        tracemalloc.start()
        ft.criptografar_arquivo(grande, enc, SENHA)
        ft.descriptografar_arquivo(enc, volta, SENHA)
        _, pico = tracemalloc.get_traced_memory()
        tracemalloc.stop()
        self.assertLess(pico, 20 * 1024 * 1024, f"pico de {pico / 1e6:.0f} MB para 64 MB")
        self.assertEqual(os.path.getsize(volta), 64 * 1024 * 1024)


if __name__ == "__main__":
    unittest.main()
