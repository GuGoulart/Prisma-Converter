"""
SEC-10 / SEC-14 — Download por link: só sites suportados, com limite de tamanho,
e mensagens de erro sem detalhes internos.
"""
import os
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
os.environ.setdefault("PRISMA_DATA_DIR", tempfile.mkdtemp(prefix="prisma_test_data_"))

import yt_dlp  # noqa: E402

from app import app  # noqa: E402
from core import video_downloader as vd  # noqa: E402


class TestDownloader(unittest.TestCase):
    def test_opcoes_restritas(self):
        capturado = {}

        class Falso:
            def __init__(self, opts):
                capturado.update(opts)

            def __enter__(self):
                return self

            def __exit__(self, *a):
                return False

            def extract_info(self, *a, **k):
                raise yt_dlp.utils.DownloadError("parou aqui")

        with mock.patch.object(vd, "_url_publica", return_value=True), \
             mock.patch.object(vd.yt_dlp, "YoutubeDL", Falso):
            vd.baixar_video_por_link("https://www.youtube.com/watch?v=x")
        self.assertEqual(capturado["allowed_extractors"], ["default", "-generic"])
        self.assertEqual(capturado["max_filesize"], 2 * 1024 ** 3)
        self.assertTrue(capturado["restrictfilenames"])

    def test_pagina_generica_nao_e_baixada(self):
        # O extrator "generic" está desligado: nenhuma requisição é feita à página
        with mock.patch.object(vd, "_url_publica", return_value=True):
            ok, erro, _, _ = vd.baixar_video_por_link("http://example.com/pagina-generica")
        self.assertFalse(ok)
        self.assertIn("não suportada", erro)

    def test_task_id_invalido(self):
        c = app.test_client()
        self.assertEqual(c.get("/api/video/progresso/abc%2F..%2Fx").status_code, 404)
        self.assertEqual(c.get("/api/video/progresso/x").status_code, 400)
        self.assertEqual(c.get("/api/video/progresso/a1b2c3d4-e5f6").status_code, 200)


    def test_erros_nao_vazam_caminhos(self):
        segredo = r"C:\Users\fulano\AppData\Local\Prisma\downloads\abc.part"
        for exc in (yt_dlp.utils.DownloadError(f"ERROR: unable to write {segredo}"),
                    OSError(f"[Errno 13] Permission denied: '{segredo}'")):
            with self.subTest(exc=type(exc).__name__), \
                 mock.patch.object(vd, "_url_publica", return_value=True), \
                 mock.patch.object(vd.yt_dlp, "YoutubeDL", side_effect=exc):
                ok, erro, _, _ = vd.baixar_video_por_link("https://www.youtube.com/watch?v=x")
            self.assertFalse(ok)
            self.assertNotIn("fulano", erro)
            self.assertNotIn("AppData", erro)


if __name__ == "__main__":
    unittest.main()
