"""
SEC-02 — A transcrição nunca envia o áudio para a nuvem sem consentimento explícito.
"""
import io
import os
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
os.environ.setdefault("PRISMA_DATA_DIR", tempfile.mkdtemp(prefix="prisma_test_data_"))

from app import app  # noqa: E402
from core import audio_processor  # noqa: E402

WAV = b"RIFF\x24\x00\x00\x00WAVEfmt " + b"\x10\x00\x00\x00\x01\x00\x01\x00\x80\x3e\x00\x00\x00\x7d\x00\x00\x02\x00\x10\x00" + b"data\x00\x00\x00\x00"


def _ffmpeg_ok(args, *a, **kw):
    open(args[-1], "wb").write(WAV)   # simula o WAV 16 kHz gerado pelo FFmpeg
    return True, ""


class TestTranscricaoLocal(unittest.TestCase):
    def setUp(self):
        app.config["TESTING"] = True
        self.c = app.test_client()
        self.c.get("/")
        with self.c.session_transaction() as s:
            self.tok = s["csrf_token"]
        patches = [
            mock.patch.object(audio_processor, "_run_ffmpeg", side_effect=_ffmpeg_ok),
            mock.patch.object(audio_processor, "obter_duracao", return_value=10.0),
            mock.patch("speech_recognition.Recognizer.recognize_google",
                       side_effect=AssertionError("o áudio foi enviado ao Google")),
        ]
        self.google = None
        for p in patches:
            m = p.start()
            self.addCleanup(p.stop)
            if "recognize_google" in str(p.attribute):
                self.google = m

    def _transcrever(self, **extra):
        data = {"csrf_token": self.tok, "arquivo": (io.BytesIO(WAV), "fala.wav"), **extra}
        r = self.c.post("/api/transcrever", data=data, content_type="multipart/form-data")
        return r, r.get_json(silent=True) or {}

    def test_whisper_falhou_nao_envia_para_nuvem(self):
        with mock.patch.object(audio_processor, "_transcrever_com_whisper",
                               return_value=(False, "modelo não encontrado", [], [])):
            r, j = self._transcrever()
        self.assertEqual(r.status_code, 500)
        self.assertIn("Nenhum áudio foi enviado", j.get("erro", ""))
        self.google.assert_not_called()

    def test_sem_fala_nao_envia_para_nuvem(self):
        # Música/ruído: Whisper funciona mas não encontra fala
        with mock.patch.object(audio_processor, "_transcrever_com_whisper", return_value=(True, "", [], [])):
            r, j = self._transcrever()
        self.assertEqual(r.status_code, 200, j)
        self.assertIn("Nenhuma fala", j.get("texto", ""))
        self.google.assert_not_called()

    def test_nuvem_so_com_consentimento(self):
        self.google.side_effect = None
        self.google.return_value = "texto da nuvem"
        with mock.patch.object(audio_processor, "_transcrever_com_whisper",
                               return_value=(False, "modelo não encontrado", [], [])):
            r, j = self._transcrever(permitir_nuvem="1")
        self.assertEqual(r.status_code, 200, j)
        self.assertTrue(self.google.called)


if __name__ == "__main__":
    unittest.main()
