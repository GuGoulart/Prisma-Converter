"""
Testes de ponta a ponta: cada ferramenta recebe um arquivo real e precisa devolver
o resultado. Também cobre as correções de segurança (download, CSRF, origem).

Áudio/vídeo são pulados se o FFmpeg não estiver instalado.
"""
import io
import os
import time
import shutil
import subprocess
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
os.environ.setdefault("PRISMA_DATA_DIR", tempfile.mkdtemp(prefix="prisma_test_data_"))

import fitz  # noqa: E402
from PIL import Image  # noqa: E402

from app import app  # noqa: E402
from core.converter import TEM_HEIC  # noqa: E402

TEM_FFMPEG = shutil.which("ffmpeg") is not None
TMP = tempfile.mkdtemp(prefix="prisma_test_")


def _ffmpeg(*args):
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *args], check=True)


def setUpModule():
    if TEM_FFMPEG:
        _ffmpeg("-f", "lavfi", "-i", "sine=frequency=440:duration=3", os.path.join(TMP, "tom.wav"))
        _ffmpeg("-f", "lavfi", "-i", "testsrc=duration=2:size=320x240:rate=10",
                "-f", "lavfi", "-i", "sine=duration=2", "-shortest", os.path.join(TMP, "clip.mp4"))
    doc = fitz.open()
    for i in range(3):
        doc.new_page().insert_text((72, 72), f"Pagina {i + 1}")
    doc.save(os.path.join(TMP, "doc.pdf"))
    Image.new("RGB", (64, 64), (200, 30, 30)).save(os.path.join(TMP, "img.png"))
    with open(os.path.join(TMP, "dados.csv"), "w", encoding="utf-8") as f:
        f.write("nome,idade\nAna,30\nBia,25\n")


def tearDownModule():
    shutil.rmtree(TMP, ignore_errors=True)


def _arquivo(nome, nome_envio=None):
    with open(os.path.join(TMP, nome), "rb") as f:
        return (io.BytesIO(f.read()), nome_envio or nome)


class BaseCase(unittest.TestCase):
    def setUp(self):
        app.config["TESTING"] = True
        self.c = app.test_client()
        self.c.get("/")  # gera o token CSRF na sessão
        with self.c.session_transaction() as s:
            self.tok = s["csrf_token"]

    def post_json(self, url, data):
        data = dict(data, csrf_token=self.tok)
        r = self.c.post(url, data=data, content_type="multipart/form-data")
        return r, (r.get_json(silent=True) or {})

    def post_arquivo(self, url, data):
        data = dict(data, csrf_token=self.tok)
        return self.c.post(url, data=data, content_type="multipart/form-data")

    def assert_download(self, body):
        """Confere que a resposta JSON aponta para um download que funciona."""
        self.assertTrue(body.get("ok"), body)
        r = self.c.get(body["url_download"])
        self.assertEqual(r.status_code, 200, body)
        self.assertGreater(len(r.data), 0)
        return r


@unittest.skipUnless(TEM_FFMPEG, "FFmpeg não instalado")
class TestAudio(BaseCase):
    def test_converter_para_todos_formatos(self):
        for fmt in ["mp3", "wav", "aac", "ogg", "flac", "m4a", "opus"]:
            with self.subTest(fmt=fmt):
                r, b = self.post_json("/api/converter", {"arquivo": _arquivo("tom.wav"), "formato": fmt,
                                                         "bitrate": "192k", "canais": "1", "sample_rate": "48000"})
                self.assertEqual(r.status_code, 200, b)
                self.assert_download(b)

    def test_cortar_sem_fim_e_com_fim(self):
        for fim in ["", "0:02"]:
            with self.subTest(fim=fim):
                r, b = self.post_json("/api/cortar", {"arquivo": _arquivo("tom.wav"), "inicio": "0:01", "fim": fim})
                self.assertEqual(r.status_code, 200, b)
                self.assert_download(b)

    def test_volume_velocidade_inverter(self):
        casos = [("/api/volume", {"ajuste": "+6"}), ("/api/volume", {"ajuste": "normalizar"}),
                 ("/api/velocidade", {"fator": "1.5"}), ("/api/inverter", {})]
        for url, extra in casos:
            with self.subTest(url=url, extra=extra):
                r, b = self.post_json(url, {"arquivo": _arquivo("tom.wav"), **extra})
                self.assertEqual(r.status_code, 200, b)
                self.assert_download(b)

    def test_juntar(self):
        r, b = self.post_json("/api/juntar", {"arquivos": [_arquivo("tom.wav"), _arquivo("tom.wav", "b.wav")],
                                              "formato": "mp3"})
        self.assertEqual(r.status_code, 200, b)
        self.assert_download(b)

    def test_volume_invalido(self):
        r, _ = self.post_json("/api/volume", {"arquivo": _arquivo("tom.wav"), "ajuste": "+999"})
        self.assertEqual(r.status_code, 400)

    def test_bloqueia_playlist_disfarcada(self):
        falso = (io.BytesIO(b"#EXTM3U\n#EXTINF:1,\nfile:///C:/Windows/win.ini\n"), "musica.mp3")
        r, b = self.post_json("/api/converter", {"arquivo": falso, "formato": "mp3"})
        self.assertEqual(r.status_code, 400, b)


@unittest.skipUnless(TEM_FFMPEG, "FFmpeg não instalado")
class TestVideo(BaseCase):
    def test_ferramentas_de_video(self):
        casos = [
            ("/api/video/mp4-para-mp3", {"bitrate": "192k"}),
            ("/api/video/mp4-para-gif", {"duracao": "1"}),
            ("/api/video/converter", {"formato": "mkv"}),
            ("/api/video/compressor", {"nivel": "whatsapp"}),
            ("/api/video/remover-audio", {}),
            ("/api/video/capturar-foto", {"tempo": "1"}),
        ]
        for url, extra in casos:
            with self.subTest(url=url):
                r, b = self.post_json(url, {"arquivo": _arquivo("clip.mp4"), **extra})
                self.assertEqual(r.status_code, 200, b)
                self.assert_download(b)

    def test_baixar_link_bloqueia_rede_interna(self):
        for url in ["http://127.0.0.1:5000/", "http://localhost/", "http://192.168.0.1/", "file:///C:/x"]:
            with self.subTest(url=url):
                r, _ = self.post_json("/api/video/baixar-link", {"url": url})
                self.assertEqual(r.status_code, 400)


class TestPdfEArquivos(BaseCase):
    def _ok(self, url, data):
        r = self.post_arquivo(url, data)
        self.assertEqual(r.status_code, 200, r.data[:300])
        self.assertIn("attachment", r.headers.get("Content-Disposition", ""))
        return r

    def test_ferramentas_pdf(self):
        self._ok("/api/pdf/mesclar", {"arquivos": [_arquivo("doc.pdf"), _arquivo("doc.pdf")]})
        self._ok("/api/pdf/dividir", {"arquivo": _arquivo("doc.pdf"), "modo": "individual"})
        self._ok("/api/pdf/proteger", {"arquivo": _arquivo("doc.pdf"), "senha": "123"})
        self._ok("/api/pdf/comprimir", {"arquivo": _arquivo("doc.pdf"), "nivel": "media"})
        self._ok("/api/pdf/marca-dagua", {"arquivo": _arquivo("doc.pdf"), "texto": "PRISMA"})
        self._ok("/api/pdf/extrair-imagens", {"arquivo": _arquivo("doc.pdf")})
        self._ok("/api/pdf/manipular-paginas", {"arquivo": _arquivo("doc.pdf"), "remover": "2", "rotacionar": "1:90"})

    def test_mesclar_mesmo_nome_nao_sobrescreve(self):
        r = self._ok("/api/pdf/mesclar", {"arquivos": [_arquivo("doc.pdf"), _arquivo("doc.pdf")]})
        self.assertEqual(fitz.open(stream=r.data, filetype="pdf").page_count, 6)

    def test_ferramentas_arquivos(self):
        self._ok("/api/file/comprimir", {"arquivos": [_arquivo("img.png")], "formato": "zip"})
        self._ok("/api/file/zip-senha", {"arquivos": [_arquivo("img.png")], "senha": "abc"})
        self._ok("/api/file/criptografar", {"arquivo": _arquivo("img.png"), "senha": "abc"})
        self._ok("/api/file/renomear-lote", {"arquivos": [_arquivo("img.png")], "padrao": "foto_{n}"})
        self._ok("/api/data/mesclar-planilhas", {"arquivos": [_arquivo("dados.csv"), _arquivo("dados.csv")],
                                                  "formato": "xlsx"})
        self._ok("/api/qr/gerar", {"texto": "https://exemplo.com"})

    def test_mesclar_planilhas_formato_malicioso_vira_xlsx(self):
        r = self._ok("/api/data/mesclar-planilhas", {"arquivos": [_arquivo("dados.csv"), _arquivo("dados.csv")],
                                                      "formato": "/../../../evil.py"})
        self.assertIn(".xlsx", r.headers["Content-Disposition"])

    def test_nome_so_com_acentos(self):
        self._ok("/api/pdf/comprimir", {"arquivo": _arquivo("doc.pdf", "ççç.pdf"), "nivel": "baixa"})


class TestConversor(BaseCase):
    def converter(self, nome, destino, cliente=None, **extra):
        """Fluxo do app novo: envia → acompanha o status → baixa."""
        c = cliente or self.c
        r = c.post("/api/converter/arquivo", data={"csrf_token": self.tok, "destino": destino, "arquivo": _arquivo(nome), **extra},
                   content_type="multipart/form-data")
        if r.status_code != 200:
            return r, None
        job = r.get_json()["job_id"]
        for _ in range(300):
            st = c.get(f"/api/converter/status/{job}").get_json()
            if st["concluido"]:
                break
            time.sleep(0.1)
        self.assertIsNone(st["erro"], st)
        return r, c.get(st["download_url"])

    def test_csv_para_formatos_sem_office(self):
        for destino in ["xlsx", "json", "docx"]:
            with self.subTest(destino=destino):
                _, dl = self.converter("dados.csv", destino)
                self.assertEqual(dl.status_code, 200)
                self.assertIn(f"dados.{destino}", dl.headers["Content-Disposition"])

    def test_imagens(self):
        for destino in ["jpg", "webp", "pdf"] + (["heic"] if TEM_HEIC else []):
            with self.subTest(destino=destino):
                _, dl = self.converter("img.png", destino)
                self.assertEqual(dl.status_code, 200, destino)

    def test_pdf_para_imagens_vira_zip(self):
        _, dl = self.converter("doc.pdf", "png")
        self.assertIn(".zip", dl.headers["Content-Disposition"])

    def test_destino_invalido_e_erro_em_json(self):
        r, _ = self.converter("dados.csv", "exe")
        self.assertEqual(r.status_code, 400)
        self.assertIn("erro", r.get_json())

    def test_download_so_para_quem_converteu(self):
        r = self.c.post("/api/converter/arquivo", data={"csrf_token": self.tok, "destino": "json", "arquivo": _arquivo("dados.csv")},
                        content_type="multipart/form-data")
        job = r.get_json()["job_id"]
        time.sleep(1.5)
        self.assertEqual(app.test_client().get(f"/api/converter/download/{job}").status_code, 404)


class TestOpcoesNovas(BaseCase):
    def test_marca_dagua_opacidade_e_renomear_inicio(self):
        r = self.post_arquivo("/api/pdf/marca-dagua", {"arquivo": _arquivo("doc.pdf"), "texto": "X", "opacidade": "0.8"})
        self.assertEqual(r.status_code, 200)
        r = self.post_arquivo("/api/file/renomear-lote", {"arquivos": [_arquivo("img.png")], "padrao": "f_{n}", "inicio": "7"})
        import zipfile
        self.assertEqual(zipfile.ZipFile(io.BytesIO(r.data)).namelist(), ["f_007.png"])

    def test_qr_tamanho(self):
        p = self.post_arquivo("/api/qr/gerar", {"texto": "abc", "tamanho": "p"}).data
        g = self.post_arquivo("/api/qr/gerar", {"texto": "abc", "tamanho": "g"}).data
        self.assertLess(Image.open(io.BytesIO(p)).width, Image.open(io.BytesIO(g)).width)

    def test_erros_das_ferramentas_em_json(self):
        r = self.post_arquivo("/api/pdf/proteger", {"arquivo": _arquivo("doc.pdf")})
        self.assertEqual(r.status_code, 400)
        self.assertIn("erro", r.get_json())

    @unittest.skipUnless(TEM_FFMPEG, "FFmpeg não instalado")
    def test_volume_livre_video_resolucao_qualidade_wav(self):
        r, b = self.post_json("/api/volume", {"arquivo": _arquivo("tom.wav"), "ajuste": "-4"})
        self.assertEqual(r.status_code, 200, b)
        r, b = self.post_json("/api/video/converter", {"arquivo": _arquivo("clip.mp4"), "formato": "mp4", "resolucao": "120"})
        self.assertEqual(r.status_code, 200, b)
        r, b = self.post_json("/api/video/compressor", {"arquivo": _arquivo("clip.mp4"), "qualidade": "40"})
        self.assertEqual(r.status_code, 200, b)
        r, b = self.post_json("/api/video/mp4-para-mp3", {"arquivo": _arquivo("clip.mp4"), "formato": "wav"})
        self.assertTrue(b["nome_download"].endswith(".wav"), b)
        self.assertEqual(self.c.get(b["url_download"]).data[:4], b"RIFF")


class TestSeguranca(BaseCase):
    def test_download_traversal_bloqueado(self):
        for nome in ["..%5Capp.py", "..%5C..%5Capp.py", "app.py", "f"]:
            with self.subTest(nome=nome):
                self.assertEqual(self.c.get(f"/download/{nome}").status_code, 404)

    def test_download_de_outra_sessao_bloqueado(self):
        if not TEM_FFMPEG:
            self.skipTest("FFmpeg não instalado")
        _, b = self.post_json("/api/converter", {"arquivo": _arquivo("tom.wav"), "formato": "mp3"})
        outro = app.test_client()
        self.assertEqual(outro.get(b["url_download"]).status_code, 404)

    def test_csrf_sem_sessao_rejeitado(self):
        c = app.test_client()  # nunca abriu uma página: sem token na sessão
        r = c.post("/api/pdf/comprimir", data={"arquivo": _arquivo("doc.pdf"), "csrf_token": "x"},
                   content_type="multipart/form-data")
        self.assertEqual(r.status_code, 403)

    def test_origem_externa_rejeitada(self):
        r = self.c.post("/api/historico/destruir-tudo", headers={"Origin": "https://site-malicioso.com",
                                                                  "X-CSRFToken": self.tok})
        self.assertEqual(r.status_code, 403)

    def test_host_externo_rejeitado(self):  # DNS rebinding
        self.assertEqual(self.c.get("/", headers={"Host": "evil.com"}).status_code, 403)

    def test_sessao_nao_guarda_caminhos(self):
        if not TEM_FFMPEG:
            self.skipTest("FFmpeg não instalado")
        self.post_json("/api/converter", {"arquivo": _arquivo("tom.wav"), "formato": "mp3"})
        with self.c.session_transaction() as s:
            self.assertNotIn("caminho_saida", str(s.get("historico")))

    def test_historico_link_so_para_a_sessao(self):
        self.post_arquivo("/api/qr/gerar", {"texto": "historico"})
        with self.c.session_transaction() as s:
            item = s["historico"][0]
        self.assertEqual(self.c.get(item["download_url"]).status_code, 200)
        self.assertEqual(app.test_client().get(item["download_url"]).status_code, 404)  # outra sessão

    def test_historico_limitado(self):
        for _ in range(25):
            self.post_arquivo("/api/qr/gerar", {"texto": "x"})
        with self.c.session_transaction() as s:
            self.assertLessEqual(len(s["historico"]), 20)


if __name__ == "__main__":
    unittest.main()
