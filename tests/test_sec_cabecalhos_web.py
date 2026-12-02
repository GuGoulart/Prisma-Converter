"""
OWASP A02 — Cabeçalhos de segurança do site (Cloudflare e Vercel) completos e iguais nas duas hospedagens.
"""
import importlib.util
import json
import os
import unittest

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

OBRIGATORIOS = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "SAMEORIGIN",
    "Referrer-Policy": "same-origin",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Resource-Policy": "same-origin",
}


def _cabecalhos_do_build():
    spec = importlib.util.spec_from_file_location("web_build", os.path.join(RAIZ, "web", "build.py"))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod.CABECALHOS


class TestCabecalhosWeb(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.cf = _cabecalhos_do_build()
        with open(os.path.join(RAIZ, "web", "vercel.json"), encoding="utf-8") as f:
            v = json.load(f)
        cls.vercel = {h["key"]: h["value"] for h in v["headers"][0]["headers"]}

    def test_obrigatorios(self):
        for k, v in OBRIGATORIOS.items():
            with self.subTest(cabecalho=k):
                self.assertEqual(self.cf.get(k), v)

    def test_hsts_de_um_ano(self):
        hsts = self.cf.get("Strict-Transport-Security", "")
        self.assertIn("max-age=", hsts)
        self.assertGreaterEqual(int(hsts.split("max-age=")[1].split(";")[0]), 31536000)

    def test_csp(self):
        csp = self.cf["Content-Security-Policy"]
        for d in ("default-src 'self'", "object-src 'none'", "base-uri 'self'", "frame-ancestors 'self'", "form-action 'self'"):
            with self.subTest(diretiva=d):
                self.assertIn(d, csp)
        script = next(p for p in csp.split(";") if p.strip().startswith("script-src"))
        self.assertNotIn("'unsafe-inline'", script)
        self.assertNotIn("'unsafe-eval'", script)

    def test_cloudflare_e_vercel_iguais(self):
        for k, v in self.cf.items():
            with self.subTest(cabecalho=k):
                self.assertEqual(self.vercel.get(k), v, "web/vercel.json desatualizado em relação a web/build.py")

    def test_permissoes_do_navegador_desligadas(self):
        pp = self.cf["Permissions-Policy"]
        for p in ("camera=()", "microphone=()", "geolocation=()"):
            self.assertIn(p, pp)


if __name__ == "__main__":
    unittest.main()
