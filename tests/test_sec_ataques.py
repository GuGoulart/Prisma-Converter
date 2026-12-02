"""
Ataques por upload (validação de 2026-12):
  1. Bomba de pixels — PNG pequeno que declara 20.000 × 20.000 px
  2. Extensão falsa — executável (MZ) com nome .jpeg
  3. Metadados — foto/vídeo com GPS não pode sair com GPS
(Zip bomb: tests/test_sec_zipbomb.py)
"""
import io
import json
import os
import shutil
import struct
import subprocess
import sys
import tempfile
import time
import unittest
import zlib

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
os.environ.setdefault("PRISMA_DATA_DIR", tempfile.mkdtemp(prefix="prisma_test_data_"))

from PIL import Image  # noqa: E402

from app import app  # noqa: E402
from core.imagens import ImagemGrandeDemais, abrir, checar_pixels  # noqa: E402

TMP = tempfile.mkdtemp(prefix="prisma_atk_")
TEM_FFMPEG = shutil.which("ffmpeg") is not None and shutil.which("ffprobe") is not None


def png_declarando(lado_x, lado_y):
    """PNG válido no cabeçalho com dimensões enormes e quase nenhum dado (o ataque só precisa do cabeçalho)."""
    def chunk(t, d):
        return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xffffffff)
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", lado_x, lado_y, 8, 2, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(b"\x00" * 64)) + chunk(b"IEND", b""))


def jpg_com_gps():
    img = Image.new("RGB", (64, 48), (40, 90, 200))
    exif = Image.Exif()
    exif[0x0110] = "iPhone 15 Pro"
    exif[0x0112] = 6  # orientação: girar 90°
    exif[0x8825] = {1: "N", 2: (34.0, 0.0, 25.56), 3: "W", 4: (118.0, 25.0, 55.2)}
    b = io.BytesIO()
    img.save(b, "JPEG", exif=exif.tobytes())
    return b.getvalue()


def tem_gps(dados):
    try:
        if Image.open(io.BytesIO(dados)).getexif().get_ifd(0x8825):
            return True
    except Exception:
        pass
    return b"iPhone 15 Pro" in dados


EXE = b"MZ\x90\x00\x03\x00\x00\x00" + b"\x00" * 56 + b"This program cannot be run in DOS mode.\r\r\n$" + b"\x00" * 2000


class Base(unittest.TestCase):
    def setUp(self):
        app.config["TESTING"] = True
        self.c = app.test_client()
        self.c.get("/")
        with self.c.session_transaction() as s:
            self.tok = s["csrf_token"]

    def _post(self, url, nome, dados, **extra):
        return self.c.post(url, data={"csrf_token": self.tok, "arquivo": (io.BytesIO(dados), nome), **extra},
                           content_type="multipart/form-data")

    def _converter(self, nome, dados, destino):
        r = self._post("/api/converter/arquivo", nome, dados, destino=destino)
        if r.status_code != 200:
            return None, (r.get_json(silent=True) or {}).get("erro", f"HTTP {r.status_code}")
        jid = r.get_json()["job_id"]
        for _ in range(300):
            st = self.c.get(f"/api/converter/status/{jid}").get_json()
            if st.get("concluido"):
                break
            time.sleep(0.1)
        if st.get("erro"):
            return None, st["erro"]
        return self.c.get(f"/api/converter/download/{jid}").data, None


class TestBombaDePixels(Base):
    def test_checagem_so_pelo_cabeco(self):
        for lx, ly in [(20000, 20000), (11000, 11000)]:   # 400 MP e 121 MP
            p = os.path.join(TMP, f"bomba_{lx}.png")
            open(p, "wb").write(png_declarando(lx, ly))
            with self.assertRaises(ImagemGrandeDemais) as ctx:
                checar_pixels(p)
            self.assertIn("megapixels", str(ctx.exception))
        p = os.path.join(TMP, "ok.png")
        Image.new("RGB", (4000, 3000)).save(p)
        self.assertEqual(checar_pixels(p), (4000, 3000))

    def test_rotas_recusam_sem_decodificar(self):
        bomba = png_declarando(20000, 20000)
        for url, extra in [("/api/qr/ler", {}), ("/api/img/paleta", {"n_cores": "5"})]:
            r = self._post(url, "panorama.png", bomba, **extra)
            self.assertNotEqual(r.status_code, 200, url)
            self.assertIn("grande demais", (r.get_json() or {}).get("erro", ""), url)
        for destino in ("jpg", "pdf", "webp"):
            dados, erro = self._converter("panorama.png", bomba, destino)
            self.assertIsNone(dados, destino)
            self.assertIn("grande demais", erro, destino)


class TestExtensaoFalsa(Base):
    def test_exe_com_nome_de_imagem_e_recusado(self):
        dados, erro = self._converter("oia_pordosol.jpeg", EXE, "pdf")
        self.assertIsNone(dados)
        for url, nome, extra in [("/api/qr/ler", "a.jpeg", {}), ("/api/img/paleta", "a.jpeg", {}),
                                 ("/api/pdf/comprimir", "a.pdf", {"nivel": "media"}),
                                 ("/api/converter", "a.mp3", {"formato": "wav"}),
                                 ("/api/video/converter", "a.mp4", {"formato": "mkv"})]:
            r = self._post(url, nome, EXE, **extra)
            j = r.get_json(silent=True) or {}
            self.assertTrue(r.status_code != 200 or j.get("erro") or j.get("ok") is False, (url, r.status_code, j))
            self.assertFalse(j.get("url_download"), url)


class TestMetadados(Base):
    def test_abrir_aplica_orientacao_e_tira_exif(self):
        p = os.path.join(TMP, "gps.jpg")
        open(p, "wb").write(jpg_com_gps())
        img = abrir(p)
        self.assertEqual(img.size, (48, 64))   # orientação aplicada aos pixels
        self.assertNotIn("exif", img.info)

    def test_imagem_convertida_sai_sem_gps(self):
        foto = jpg_com_gps()
        self.assertTrue(tem_gps(foto))
        for destino in ("png", "webp", "pdf", "heic"):
            dados, erro = self._converter("porta_azul.jpg", foto, destino)
            if erro and "heic" == destino and "indispon" in erro.lower():
                continue
            self.assertIsNone(erro, destino)
            self.assertFalse(tem_gps(dados), destino)

    @unittest.skipUnless(TEM_FFMPEG, "FFmpeg não instalado")
    def test_video_sai_sem_localizacao(self):
        v = os.path.join(TMP, "passeio.mp4")
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc=duration=1:size=160x120:rate=10",
                        "-metadata", "location=+34.0071-118.4320/", "-metadata", "make=Apple",
                        "-metadata", "model=iPhone 15 Pro", "-movflags", "use_metadata_tags", "-pix_fmt", "yuv420p", v], check=True)
        dados = open(v, "rb").read()

        def tags(b, ext):
            p = os.path.join(TMP, "saida." + ext)
            open(p, "wb").write(b)
            out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format_tags", "-of", "json", p],
                                 capture_output=True, text=True).stdout
            t = json.loads(out or "{}").get("format", {}).get("tags", {})
            return {k: v for k, v in t.items() if "location" in k.lower() or k.lower() in ("make", "model")}

        self.assertTrue(tags(dados, "mp4"))
        for url, extra, ext in [("/api/video/converter", {"formato": "mkv"}, "mkv"),
                                ("/api/video/compressor", {"nivel": "whatsapp"}, "mp4"),
                                ("/api/video/remover-audio", {}, "mp4")]:
            r = self._post(url, "passeio.mp4", dados, **extra)
            j = r.get_json(silent=True) or {}
            self.assertTrue(j.get("url_download"), (url, j))
            self.assertEqual(tags(self.c.get(j["url_download"]).data, ext), {}, url)


if __name__ == "__main__":
    unittest.main()
