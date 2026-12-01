"""
SEC-04 — Zip bomb em DOCX/XLSX/PPTX é barrada antes de qualquer biblioteca abrir.
"""
import io
import os
import sys
import tempfile
import unittest
import zipfile

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
os.environ.setdefault("PRISMA_DATA_DIR", tempfile.mkdtemp(prefix="prisma_test_data_"))

import openpyxl  # noqa: E402

from app import app  # noqa: E402
from core.security import verificar_zip_bomb  # noqa: E402
from core.utils import UPLOAD_FOLDER  # noqa: E402

TMP = tempfile.mkdtemp(prefix="prisma_sec04_")


def _bomba_xlsx(mb=300):
    p = os.path.join(TMP, f"bomba_{mb}.xlsx")
    if os.path.exists(p):
        return p
    bloco = b"\x00" * (1024 * 1024)
    with zipfile.ZipFile(p, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("[Content_Types].xml", "<Types/>")
        with z.open("xl/worksheets/sheet1.xml", "w", force_zip64=True) as f:
            for _ in range(mb):
                f.write(bloco)
    return p


def _xlsx_normal():
    p = os.path.join(TMP, "normal.xlsx")
    wb = openpyxl.Workbook()
    for i in range(2000):
        wb.active.append([f"linha {i}", i, i * 1.5])
    wb.save(p)
    return p


class TestZipBomb(unittest.TestCase):
    def setUp(self):
        app.config["TESTING"] = True
        self.c = app.test_client()
        self.c.get("/")
        with self.c.session_transaction() as s:
            self.tok = s["csrf_token"]

    def test_funcao(self):
        self.assertLess(os.path.getsize(_bomba_xlsx()), 2 * 1024 * 1024)
        self.assertFalse(verificar_zip_bomb(_bomba_xlsx(), "xlsx"))
        self.assertTrue(verificar_zip_bomb(_xlsx_normal(), "xlsx"))

    def test_office_que_nao_e_zip_e_invalido(self):
        p = os.path.join(TMP, "falso.docx")
        open(p, "wb").write(b"isto nao e um zip")
        self.assertFalse(verificar_zip_bomb(p, "docx"))

    def test_muitas_entradas(self):
        p = os.path.join(TMP, "muitas.zip")
        with zipfile.ZipFile(p, "w") as z:
            for i in range(10_001):
                z.writestr(f"{i}.txt", b"")
        self.assertFalse(verificar_zip_bomb(p, "docx"))

    def _antes(self):
        return set(os.listdir(UPLOAD_FOLDER)) if os.path.isdir(UPLOAD_FOLDER) else set()

    def test_conversor_recusa_bomba(self):
        antes = self._antes()
        with open(_bomba_xlsx(), "rb") as f:
            r = self.c.post("/api/converter/arquivo", content_type="multipart/form-data",
                            data={"csrf_token": self.tok, "destino": "json", "arquivo": (f, "bomba.xlsx")})
        self.assertEqual(r.status_code, 400, r.get_data(as_text=True))
        self.assertIn("ZIP suspeito", r.get_json()["erro"])
        self.assertEqual(self._antes(), antes, "a pasta do upload recusado deve ser apagada")

    def test_mesclar_recusa_bomba(self):
        with open(_bomba_xlsx(), "rb") as f1, open(_xlsx_normal(), "rb") as f2:
            r = self.c.post("/api/data/mesclar-planilhas", content_type="multipart/form-data",
                            data={"csrf_token": self.tok, "formato": "xlsx",
                                  "arquivos": [(f1, "bomba.xlsx"), (f2, "normal.xlsx")]})
        self.assertEqual(r.status_code, 400, r.get_data(as_text=True)[:200])

    def test_mesclar_aceita_normais(self):
        with open(_xlsx_normal(), "rb") as f1, open(_xlsx_normal(), "rb") as f2:
            r = self.c.post("/api/data/mesclar-planilhas", content_type="multipart/form-data",
                            data={"csrf_token": self.tok, "formato": "csv",
                                  "arquivos": [(f1, "a.xlsx"), (f2, "b.xlsx")]})
        self.assertEqual(r.status_code, 200, r.get_data(as_text=True)[:200])

    def test_openpyxl_usa_defusedxml(self):
        self.assertTrue(openpyxl.DEFUSEDXML)


if __name__ == "__main__":
    unittest.main()
