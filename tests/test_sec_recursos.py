"""
SEC-13 — Limites de recursos: zero-fill sem alocar o arquivo, PDFs gigantes,
upload de mídia barrado antes de ler o corpo, tarefas pesadas simultâneas.
"""
import io
import os
import sys
import tempfile
import threading
import tracemalloc
import unittest
from unittest import mock

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
os.environ.setdefault("PRISMA_DATA_DIR", tempfile.mkdtemp(prefix="prisma_test_data_"))

import fitz  # noqa: E402

from app import app  # noqa: E402
from core import converter, limites  # noqa: E402
from core.storage import storage  # noqa: E402

TMP = tempfile.mkdtemp(prefix="prisma_sec13_")


class TestRecursos(unittest.TestCase):
    def setUp(self):
        app.config["TESTING"] = True
        self.c = app.test_client()
        self.c.get("/")
        with self.c.session_transaction() as s:
            self.tok = s["csrf_token"]

    def test_zero_fill_sem_carregar_o_arquivo(self):
        p = os.path.join(TMP, "grande.bin")
        with open(p, "wb") as f:
            f.truncate(300 * 1024 * 1024)
        tracemalloc.start()
        storage.remover(p, modo_seguro=True)
        _, pico = tracemalloc.get_traced_memory()
        tracemalloc.stop()
        self.assertFalse(os.path.exists(p))
        self.assertLess(pico, 20 * 1024 * 1024, f"pico de {pico / 1e6:.0f} MB")

    def test_pdf_com_paginas_demais(self):
        p = os.path.join(TMP, "muitas.pdf")
        doc = fitz.open()
        for _ in range(converter.MAX_PAGINAS_RENDER + 1):
            doc.new_page(width=100, height=100)
        doc.save(p)
        with self.assertRaisesRegex(ValueError, "limite para gerar imagens"):
            converter.pdf_para_png(p, os.path.join(TMP, "muitas.zip"))

    def test_pagina_gigante_sai_em_escala_menor(self):
        doc = fitz.open()
        pagina = doc.new_page(width=14400, height=14400)   # MediaBox máximo do PDF (5 m x 5 m)
        pix = converter._pixmap(pagina, 2)
        self.assertLessEqual(pix.width * pix.height, converter.MAX_PIXELS_PAGINA * 1.01)

    def test_upload_de_midia_barrado_antes_de_ler(self):
        corpo = b"x" * 1024
        r = self.c.post("/api/converter", data=corpo, content_type="multipart/form-data; boundary=x",
                        environ_overrides={"CONTENT_LENGTH": str(300 * 1024 * 1024)})
        self.assertEqual(r.status_code, 413)
        self.assertIn("200 MB", r.get_json()["erro"])

    def test_tarefas_pesadas_simultaneas(self):
        tomados = 0
        try:
            while limites._SEMAFORO.acquire(blocking=False):
                tomados += 1
            self.assertEqual(tomados, limites.MAX_TAREFAS_PESADAS)
            with mock.patch.object(limites, "ESPERA_SEGUNDOS", 0.2):
                r = self.c.post("/api/pdf/comprimir", data={"csrf_token": self.tok,
                                "arquivo": (io.BytesIO(b"%PDF-1.4"), "a.pdf")}, content_type="multipart/form-data")
            self.assertEqual(r.status_code, 503)
        finally:
            for _ in range(tomados):
                limites._SEMAFORO.release()
        # depois de liberar, volta a funcionar e o semáforo não vaza
        r = self.c.post("/api/pdf/comprimir", data={"csrf_token": self.tok,
                        "arquivo": (io.BytesIO(b"%PDF-1.4"), "a.pdf")}, content_type="multipart/form-data")
        self.assertNotEqual(r.status_code, 503)
        self.assertEqual(limites._SEMAFORO._value, limites.MAX_TAREFAS_PESADAS)


if __name__ == "__main__":
    unittest.main()
