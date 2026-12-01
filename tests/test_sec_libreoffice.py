"""
SEC-09 — Cada chamada do LibreOffice usa perfil e pasta de saída exclusivos:
conversões simultâneas não falham nem trocam arquivos entre si.
"""
import os
import sys
import tempfile
import threading
import time
import unittest
from concurrent.futures import ThreadPoolExecutor
from unittest import mock

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from core import converter  # noqa: E402

TMP = tempfile.mkdtemp(prefix="prisma_sec09_")


class _SofficeFalso:
    """Imita o soffice: grava <outdir>/<nome da entrada>.<fmt> com o conteúdo da entrada."""
    chamadas = []
    trava = threading.Lock()

    def __init__(self, cmd, **kw):
        self.cmd, self.returncode, self.pid = cmd, None, 0
        with self.trava:
            _SofficeFalso.chamadas.append(cmd)

    def communicate(self, timeout=None):
        outdir = self.cmd[self.cmd.index("--outdir") + 1]
        fmt = self.cmd[self.cmd.index("--convert-to") + 1].split(":")[0]
        entrada = self.cmd[-1]
        time.sleep(0.2)   # sobrepõe as duas conversões
        os.makedirs(outdir, exist_ok=True)
        nome = os.path.splitext(os.path.basename(entrada))[0] + "." + fmt
        with open(entrada, "rb") as fi, open(os.path.join(outdir, nome), "wb") as fo:
            fo.write(b"PDF de: " + fi.read())
        self.returncode = 0
        return b"", b""


def _entrada(pasta, conteudo):
    os.makedirs(pasta, exist_ok=True)
    p = os.path.join(pasta, "arquivo.docx")   # o conversor sempre salva a entrada com esse nome
    open(p, "wb").write(conteudo)
    return p


class TestLibreOfficeIsolado(unittest.TestCase):
    def setUp(self):
        _SofficeFalso.chamadas = []

    @mock.patch.object(converter, "SOFFICE", "soffice")
    def test_simultaneas_nao_trocam_arquivos(self):
        downloads = os.path.join(TMP, "downloads")
        os.makedirs(downloads, exist_ok=True)
        a = _entrada(os.path.join(TMP, "job_a"), b"AAAA")
        b = _entrada(os.path.join(TMP, "job_b"), b"BBBB")
        sa, sb = os.path.join(downloads, "a.pdf"), os.path.join(downloads, "b.pdf")
        with mock.patch.object(converter.subprocess, "Popen", _SofficeFalso):
            with ThreadPoolExecutor(2) as ex:
                list(ex.map(lambda x: converter._soffice_convert(*x), [(a, sa, "pdf"), (b, sb, "pdf")]))
        self.assertEqual(open(sa, "rb").read(), b"PDF de: AAAA")
        self.assertEqual(open(sb, "rb").read(), b"PDF de: BBBB")
        self.assertEqual(sorted(os.listdir(downloads)), ["a.pdf", "b.pdf"], "nada de arquivo.pdf em downloads/")
        perfis = [next(c for c in cmd if c.startswith("-env:UserInstallation=")) for cmd in _SofficeFalso.chamadas]
        self.assertEqual(len(set(perfis)), 2, "cada chamada precisa do próprio perfil")
        for cmd in _SofficeFalso.chamadas:
            self.assertNotEqual(os.path.abspath(cmd[cmd.index("--outdir") + 1]), os.path.abspath(downloads))

    @mock.patch.object(converter, "SOFFICE", "soffice")
    def test_timeout_encerra_o_processo(self):
        class Lento(_SofficeFalso):
            def communicate(self, timeout=None):
                raise converter.subprocess.TimeoutExpired(self.cmd, timeout)
        with mock.patch.object(converter.subprocess, "Popen", Lento), \
             mock.patch.object(converter, "_matar_arvore") as matar:
            with self.assertRaisesRegex(RuntimeError, "excedeu"):
                converter._soffice_convert(_entrada(os.path.join(TMP, "lento"), b"x"),
                                           os.path.join(TMP, "lento.pdf"), "pdf", timeout=1)
        matar.assert_called_once()


@unittest.skipUnless(converter.SOFFICE, "LibreOffice não instalado")
class TestLibreOfficeReal(unittest.TestCase):
    def test_duas_conversoes_docx_simultaneas(self):
        from docx import Document
        saidas = []
        for nome, texto in [("a", "CONTEUDO AAAAAAAAAA"), ("b", "CONTEUDO BBBBBBBBBB")]:
            pasta = os.path.join(TMP, f"real_{nome}")
            os.makedirs(pasta, exist_ok=True)
            d = Document(); d.add_paragraph(texto); d.save(os.path.join(pasta, "arquivo.docx"))
            saidas.append((os.path.join(pasta, "arquivo.docx"), os.path.join(TMP, f"real_{nome}.pdf"), texto))
        with ThreadPoolExecutor(2) as ex:
            list(ex.map(lambda x: converter._soffice_convert(x[0], x[1], "pdf"), saidas))
        import fitz
        for _, saida, texto in saidas:
            self.assertIn(texto, fitz.open(saida)[0].get_text())


if __name__ == "__main__":
    unittest.main()
