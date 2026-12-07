"""
Baixar por link: a resolução escolhida vira um seletor válido do yt-dlp, nunca pega uma
versão MAIOR que a pedida quando existe uma menor, e o MP3 respeita a qualidade.
"""
import os
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
os.environ.setdefault("PRISMA_DATA_DIR", tempfile.mkdtemp(prefix="prisma_test_data_"))

import yt_dlp  # noqa: E402

from core import video_downloader as vd  # noqa: E402


def _formatos(*alturas):
    """Formatos falsos no estilo do YouTube: vídeo sem áudio + uma trilha de áudio."""
    fs = [{"format_id": f"v{h}", "height": h, "width": h * 16 // 9, "ext": "mp4", "vcodec": "avc1.4d401f",
           "acodec": "none", "url": "https://x", "protocol": "https"} for h in alturas]
    fs.append({"format_id": "a", "ext": "m4a", "vcodec": "none", "acodec": "mp4a.40.2", "abr": 128,
               "url": "https://x", "protocol": "https"})
    return fs


def _escolhido(qualidade, alturas):
    """Roda o seletor de formato de verdade do yt-dlp sobre uma lista de formatos."""
    ydl = yt_dlp.YoutubeDL({"quiet": True, "format": vd.formato_video(qualidade), "format_sort": vd.FORMAT_SORT})
    info = {"id": "x", "title": "x", "extractor": "teste", "extractor_key": "Teste",
            "webpage_url": "https://x", "formats": _formatos(*alturas)}
    info = ydl.process_ie_result(info, download=False)
    reqs = info.get("requested_formats") or [info]
    return next(f.get("height") for f in reqs if f.get("height"))


class TestFormatoVideo(unittest.TestCase):
    def test_mapeamento(self):
        self.assertIn("[height<=1080]", vd.formato_video("1080p"))
        self.assertIn("[height<=720]", vd.formato_video("720"))
        self.assertIn("[height<=2160]", vd.formato_video("4k"))
        self.assertIn("[height<=2160]", vd.formato_video("2160p"))
        self.assertIn("[height<=360]", vd.formato_video("360p"))
        for qualquer in ("best", "", None, "abc", "999999p", "100p", "1080p; rm -rf /"):
            with self.subTest(qualidade=qualquer):
                self.assertEqual(vd.formato_video(qualquer), "bv*+ba/b")

    def test_seletores_validos_no_yt_dlp(self):
        ydl = yt_dlp.YoutubeDL({"quiet": True})
        for q in ("best", "2160p", "1440p", "1080p", "720p", "480p", "360p"):
            with self.subTest(qualidade=q):
                ydl.build_format_selector(vd.formato_video(q))

    def test_pega_a_resolucao_pedida(self):
        alturas = (360, 480, 720, 1080, 1440, 2160)
        for q, esperado in (("360p", 360), ("720p", 720), ("1080p", 1080), ("2160p", 2160), ("best", 2160)):
            with self.subTest(qualidade=q):
                self.assertEqual(_escolhido(q, alturas), esperado)

    def test_sem_a_resolucao_vem_a_mais_proxima_abaixo(self):
        self.assertEqual(_escolhido("1080p", (360, 720, 1440)), 720)

    def test_so_tem_maiores_vem_a_menor(self):
        self.assertEqual(_escolhido("360p", (720, 1080)), 720)


class TestOpcoesDoDownload(unittest.TestCase):
    def _opcoes(self, formato, qualidade):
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
            vd.baixar_video_por_link("https://www.youtube.com/watch?v=x", formato, qualidade)
        return capturado

    def test_video_usa_a_resolucao(self):
        o = self._opcoes("mp4", "720p")
        self.assertEqual(o["format"], vd.formato_video("720p"))
        self.assertEqual(o["format_sort"], vd.FORMAT_SORT)
        self.assertEqual(o["merge_output_format"], "mp4")

    def test_sem_cliente_fixo_do_youtube(self):
        # A lista fixa android/ios/web/mweb só recebia até 360p
        self.assertNotIn("player_client", str(self._opcoes("mp4", "1080p").get("extractor_args", {})))

    def test_mp3_usa_a_qualidade(self):
        for q, esperado in (("128k", "128"), ("192k", "192"), ("256k", "256"), ("320k", "320"), ("best", "320")):
            with self.subTest(qualidade=q):
                pp = self._opcoes("mp3", q)["postprocessors"][0]
                self.assertEqual(pp["preferredquality"], esperado)


if __name__ == "__main__":
    unittest.main()
