"""
SEC-18 — O FFmpeg só lê arquivos locais (-protocol_whitelist file,pipe).
"""
import os
import shutil
import subprocess
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from core import audio_processor  # noqa: E402
from core.security import endurecer_ffmpeg  # noqa: E402

TEM_FFMPEG = shutil.which("ffmpeg") is not None
TMP = tempfile.mkdtemp(prefix="prisma_sec18_")


class TestFFmpegEndurecido(unittest.TestCase):
    def test_insere_whitelist_antes_de_cada_entrada(self):
        cmd = endurecer_ffmpeg(["ffmpeg", "-y", "-i", "a.wav", "-i", "b.wav", "out.mp3"], metadados=None)
        self.assertEqual(cmd, ["ffmpeg", "-y", "-protocol_whitelist", "file,pipe", "-i", "a.wav",
                               "-protocol_whitelist", "file,pipe", "-i", "b.wav", "out.mp3"])

    def test_metadados_de_local_sao_apagados(self):
        cmd = endurecer_ffmpeg(["ffmpeg", "-y", "-i", "a.mp4", "out.mp4"])
        self.assertEqual(cmd[-1], "out.mp4")
        self.assertIn("location=", cmd)
        self.assertNotIn("-map_metadata", cmd)
        cmd = endurecer_ffmpeg(["ffmpeg", "-y", "-i", "a.mp4", "out.mp4"], metadados="tudo")
        self.assertEqual(cmd[cmd.index("-map_metadata") + 1], "-1")
        self.assertLess(cmd.index("-map_metadata"), cmd.index("out.mp4"))
        self.assertEqual(endurecer_ffmpeg(["ffprobe", "-v", "error", "x.mp4"])[1:3], ["-protocol_whitelist", "file,pipe"])
        self.assertEqual(endurecer_ffmpeg(["outro", "-i", "x"]), ["outro", "-i", "x"])

    @unittest.skipUnless(TEM_FFMPEG, "FFmpeg não instalado")
    def test_url_e_recusada(self):
        ok, erro = audio_processor._run_ffmpeg(["-i", "http://127.0.0.1:9/x.mp3", os.path.join(TMP, "o.mp3")], timeout=30)
        self.assertFalse(ok)
        self.assertIn("whitelist", erro.lower())

    @unittest.skipUnless(TEM_FFMPEG, "FFmpeg não instalado")
    def test_playlist_disfarcada_nao_abre_rede(self):
        p = os.path.join(TMP, "falso.m3u8")
        open(p, "w").write("#EXTM3U\n#EXTINF:1,\nhttp://127.0.0.1:9/segmento.ts\n#EXT-X-ENDLIST\n")
        ok, erro = audio_processor._run_ffmpeg(["-i", p, os.path.join(TMP, "o2.mp3")], timeout=30)
        self.assertFalse(ok)

    @unittest.skipUnless(TEM_FFMPEG, "FFmpeg não instalado")
    def test_juntar_audios_continua_funcionando(self):
        a, b = os.path.join(TMP, "a.wav"), os.path.join(TMP, "b.wav")
        for f in (a, b):
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", "sine=duration=1", f], check=True)
        saida = os.path.join(TMP, "junto.mp3")
        ok, erro = audio_processor.juntar_audios([a, b], saida, "mp3")
        self.assertTrue(ok, erro)
        self.assertGreater(audio_processor.obter_duracao(saida), 1.8)


if __name__ == "__main__":
    unittest.main()
