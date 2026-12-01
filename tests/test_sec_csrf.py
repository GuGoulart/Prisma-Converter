"""
SEC-11 — Toda rota que recebe arquivo ou muda estado exige o token CSRF; GET não tem efeito colateral.
"""
import io
import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
os.environ.setdefault("PRISMA_DATA_DIR", tempfile.mkdtemp(prefix="prisma_test_data_"))

from app import app  # noqa: E402

WAV = b"RIFF\x24\x00\x00\x00WAVEfmt " + b"\x10\x00\x00\x00\x01\x00\x01\x00\x80\x3e\x00\x00\x00\x7d\x00\x00\x02\x00\x10\x00" + b"data\x00\x00\x00\x00"


class TestCsrf(unittest.TestCase):
    def setUp(self):
        app.config["TESTING"] = True
        self.c = app.test_client()
        self.c.get("/")
        with self.c.session_transaction() as s:
            self.tok = s["csrf_token"]

    def test_duracao_sem_token(self):
        for url, nome in [("/api/duracao", "a.wav"), ("/api/video/duracao", "v.mp4")]:
            with self.subTest(url=url):
                r = self.c.post(url, data={"arquivo": (io.BytesIO(WAV), nome)}, content_type="multipart/form-data")
                self.assertIn(r.status_code, (400, 403))

    def test_zip_todos_nao_aceita_get(self):
        self.assertEqual(self.c.get("/api/historico/zip-todos").status_code, 405)
        self.assertEqual(self.c.post("/api/historico/zip-todos").status_code, 400)       # sem token
        r = self.c.post("/api/historico/zip-todos", data={"csrf_token": self.tok})
        self.assertIn(r.status_code, (200, 404))                                        # 404 = histórico vazio

    def test_heartbeat_so_post(self):
        self.assertEqual(self.c.get("/api/heartbeat").status_code, 405)
        self.assertEqual(self.c.post("/api/heartbeat").status_code, 200)


if __name__ == "__main__":
    unittest.main()
