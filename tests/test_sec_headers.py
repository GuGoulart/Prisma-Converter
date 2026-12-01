"""
SEC-12 — CSP no app Windows e nenhuma dependência externa (fontes servidas localmente).
"""
import glob
import os
import sys
import tempfile
import unittest
import unittest.mock

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
os.environ.setdefault("PRISMA_DATA_DIR", tempfile.mkdtemp(prefix="prisma_test_data_"))

from app import app  # noqa: E402

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class TestCabecalhos(unittest.TestCase):
    def setUp(self):
        self.c = app.test_client()

    def test_csp_e_cabecalhos(self):
        r = self.c.get("/")
        csp = r.headers.get("Content-Security-Policy", "")
        for diretiva in ("default-src 'self'", "script-src 'self'", "object-src 'none'",
                         "frame-ancestors 'self'", "font-src 'self'", "connect-src 'self'"):
            self.assertIn(diretiva, csp)
        self.assertNotIn("unsafe-eval", csp)
        self.assertEqual(r.headers.get("Cross-Origin-Opener-Policy"), "same-origin")
        self.assertIn("camera=()", r.headers.get("Permissions-Policy", ""))

    def test_sem_recursos_externos_nos_templates(self):
        for t in glob.glob(os.path.join(RAIZ, "templates", "*.html")):
            texto = open(t, encoding="utf-8").read()
            with self.subTest(template=os.path.basename(t)):
                self.assertNotIn("googleapis", texto)
                self.assertNotIn("gstatic", texto)
                self.assertNotIn("<script>", texto, "script inline seria bloqueado pela CSP")

    def test_fontes_locais(self):
        css = self.c.get("/static/fonts/fonts.css")
        self.assertEqual(css.status_code, 200)
        urls = [u for u in css.get_data(as_text=True).split("url(")[1:]]
        self.assertGreaterEqual(len(urls), 4)
        for u in urls:
            caminho = u.split(")")[0]
            self.assertTrue(caminho.startswith("/static/fonts/"), caminho)
            self.assertEqual(self.c.get(caminho).status_code, 200, caminho)



class TestIpCliente(unittest.TestCase):
    """SEC-15 — X-Forwarded-For só é aceito com PRISMA_TRUST_PROXY=1."""

    def test_ignora_x_forwarded_for_por_padrao(self):
        from core import security
        with app.test_request_context("/", headers={"X-Forwarded-For": "1.2.3.4"},
                                      environ_base={"REMOTE_ADDR": "127.0.0.1"}):
            from flask import request
            self.assertEqual(security.extrair_ip_cliente(request), "127.0.0.1")
            with unittest.mock.patch.object(security, "_CONFIA_PROXY", True):
                self.assertEqual(security.extrair_ip_cliente(request), "1.2.3.4")



class TestCookieSessao(unittest.TestCase):
    """SEC-21 — O cookie de sessão (assinado, não cifrado) não pode passar de ~4 KB,
    senão o navegador o descarta e o token CSRF some junto."""

    def test_historico_cheio_cabe_no_cookie(self):
        import secrets
        from flask.sessions import SecureCookieSessionInterface
        from core.utils import DOWNLOAD_FOLDER, MAX_HISTORICO, registrar_saida_historico
        os.makedirs(DOWNLOAD_FOLDER, exist_ok=True)
        with app.test_request_context("/"):
            from flask import session
            session["csrf_token"] = secrets.token_hex(32)
            for i in range(MAX_HISTORICO + 5):
                nome = f"{secrets.token_hex(16)}_{secrets.token_urlsafe(48)}.pdf"   # pior caso: nomes longos e únicos
                p = os.path.join(DOWNLOAD_FOLDER, nome)
                open(p, "wb").write(b"x")
                registrar_saida_historico(p, nome, "DOCX", "PDF", tamanho_orig=123456)
            self.assertEqual(len(session["historico"]), MAX_HISTORICO)
            cookie = SecureCookieSessionInterface().get_signing_serializer(app).dumps(dict(session))
        self.assertLess(len(cookie), 4000, f"cookie com {len(cookie)} bytes")


if __name__ == "__main__":
    unittest.main()
