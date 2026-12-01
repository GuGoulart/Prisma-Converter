"""
SEC-19 — Rotas de PDF só aceitam PDF de verdade; rotas de imagem só aceitam imagem.
"""
import io
import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
os.environ.setdefault("PRISMA_DATA_DIR", tempfile.mkdtemp(prefix="prisma_test_data_"))

import fitz  # noqa: E402

from app import app  # noqa: E402

SVG = b'<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><text>oi</text></svg>'
HTML = b"<html><body><h1>nao sou pdf</h1></body></html>"


def _pdf():
    d = fitz.open()
    d.new_page().insert_text((72, 72), "PDF de verdade")
    return d.tobytes()


class TestTipos(unittest.TestCase):
    def setUp(self):
        app.config["TESTING"] = True
        self.c = app.test_client()
        self.c.get("/")
        with self.c.session_transaction() as s:
            self.tok = s["csrf_token"]

    def _post(self, url, nome, dados, **extra):
        data = {"csrf_token": self.tok, "arquivo": (io.BytesIO(dados), nome), **extra}
        return self.c.post(url, data=data, content_type="multipart/form-data")

    def test_pdf_falso_recusado(self):
        for dados in (SVG, HTML):
            for url, extra in [("/api/pdf/comprimir", {"nivel": "media"}), ("/api/pdf/marca-dagua", {"texto": "X"}),
                               ("/api/pdf/proteger", {"senha": "1"})]:
                with self.subTest(url=url, tipo=dados[:5]):
                    r = self._post(url, "falso.pdf", dados, **extra)
                    self.assertEqual(r.status_code, 400)
                    self.assertIn("PDF válido", r.get_json()["erro"])

    def test_pdf_verdadeiro_aceito(self):
        r = self._post("/api/pdf/comprimir", "ok.pdf", _pdf(), nivel="media")
        self.assertEqual(r.status_code, 200, r.data[:200])
        self.assertTrue(r.data.startswith(b"%PDF"))

    def test_imagem_falsa_recusada(self):
        for url in ("/api/qr/ler", "/api/img/paleta"):
            with self.subTest(url=url):
                r = self._post(url, "foto.png", HTML)
                self.assertEqual(r.status_code, 400)
                self.assertIn("não é uma imagem", r.get_json()["erro"])


if __name__ == "__main__":
    unittest.main()
