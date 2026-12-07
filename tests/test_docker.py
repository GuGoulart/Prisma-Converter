"""
Docker: a imagem roda sem root, com dependências conferidas por hash, portas só no
próprio computador e o nginx com os MESMOS cabeçalhos de segurança do site publicado.
Testes estáticos (não precisam do Docker instalado). O build real roda no CI (docker.yml).
"""
import os
import re
import subprocess
import sys
import tempfile
import unittest
import importlib.util

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def _ler(*partes):
    with open(os.path.join(RAIZ, *partes), encoding="utf-8") as f:
        return f.read()


class TestDockerfile(unittest.TestCase):
    def setUp(self):
        self.app = _ler("Dockerfile")
        self.site = _ler("docker", "site.Dockerfile")

    def test_nao_roda_como_root(self):
        usuarios = re.findall(r"^USER\s+(\S+)", self.app, re.M)
        self.assertTrue(usuarios, "Dockerfile sem USER")
        self.assertNotIn(usuarios[-1], ("root", "0"))
        # nginx-unprivileged já roda como usuário comum
        self.assertIn("nginx-unprivileged", self.site)

    def test_dependencias_com_hash(self):
        self.assertIn("--require-hashes", self.app)

    def test_sem_download_sem_verificacao(self):
        for nome, texto in (("Dockerfile", self.app), ("site.Dockerfile", self.site)):
            with self.subTest(arquivo=nome):
                self.assertNotRegex(texto, r"^ADD\s+https?://", "ADD de URL não confere integridade")
                self.assertNotRegex(texto, r"curl[^\n]*\|\s*(ba)?sh", "curl | sh executa código sem conferir")

    def test_servidor_de_producao(self):
        self.assertIn("waitress-serve", self.app)
        self.assertNotIn("FLASK_DEBUG=1", self.app)

    def test_healthcheck(self):
        self.assertIn("HEALTHCHECK", self.app)
        self.assertIn("HEALTHCHECK", self.site)


class TestCompose(unittest.TestCase):
    def setUp(self):
        self.compose = _ler("docker-compose.yml")

    def test_portas_so_no_proprio_computador(self):
        portas = re.findall(r'ports:\s*\[([^\]]*)\]', self.compose)
        self.assertTrue(portas)
        for p in portas:
            for mapa in re.findall(r'"([^"]+)"', p):
                with self.subTest(porta=mapa):
                    self.assertTrue(mapa.startswith("127.0.0.1:"), "porta exposta para a rede")

    def test_endurecimento(self):
        for trecho in ("read_only: true", "cap_drop: [ALL]", "no-new-privileges:true", "pids_limit", "mem_limit"):
            with self.subTest(trecho=trecho):
                self.assertIn(trecho, self.compose)


class TestDockerignore(unittest.TestCase):
    def test_segredos_e_lixo_ficam_de_fora(self):
        linhas = set(_ler(".dockerignore").split())
        for item in (".git", ".env", "*.keystore", "*.jks", "uploads", "downloads", "**/node_modules"):
            with self.subTest(item=item):
                self.assertIn(item, linhas)


class TestNginx(unittest.TestCase):
    def test_cabecalhos_iguais_ao_site(self):
        spec = importlib.util.spec_from_file_location("web_build", os.path.join(RAIZ, "web", "build.py"))
        build = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(build)
        with tempfile.TemporaryDirectory() as saida:
            subprocess.run([sys.executable, os.path.join(RAIZ, "docker", "gerar_nginx.py"),
                            os.path.join(RAIZ, "web"), saida], check=True, capture_output=True)
            with open(os.path.join(saida, "cabecalhos.conf"), encoding="utf-8") as f:
                conf = f.read()
            with open(os.path.join(saida, "redirecionamentos.conf"), encoding="utf-8") as f:
                redir = f.read()
        for nome, valor in build.CABECALHOS.items():
            with self.subTest(cabecalho=nome):
                self.assertIn(f'add_header {nome} "{valor}" always;', conf)
        for de, para in build.REDIRECIONAMENTOS.items():
            self.assertIn(f"location = {de} {{ return 301 {para}; }}", redir)

    def test_config(self):
        conf = _ler("docker", "nginx.conf")
        for trecho in ("server_tokens off;", "absolute_redirect off;", "application/wasm wasm;",
                       "application/javascript js mjs;", "include /etc/nginx/prisma/cabecalhos.conf;"):
            with self.subTest(trecho=trecho):
                self.assertIn(trecho, conf)
        # add_header não é herdado: todo location com add_header próprio repete os cabeçalhos
        for bloco in re.findall(r"location[^{]*\{([^}]*)\}", conf):
            if "add_header" in bloco:
                self.assertIn("cabecalhos.conf", bloco)


if __name__ == "__main__":
    unittest.main()
