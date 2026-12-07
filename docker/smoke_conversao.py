"""Teste rápido dentro do contêiner: converte arquivos de verdade com as ferramentas da imagem.

    docker exec -i <contêiner> python - < docker/smoke_conversao.py
"""
import os
import shutil
import subprocess
import sys
import tempfile

sys.path.insert(0, "/app")
from core import converter  # noqa: E402

pasta = tempfile.mkdtemp()
try:
    csv = os.path.join(pasta, "dados.csv")
    with open(csv, "w", encoding="utf-8") as f:
        f.write("nome,valor\nAna,10\nBruno,20\n")
    converter.csv_para_xlsx(csv, os.path.join(pasta, "dados.xlsx"))
    assert os.path.getsize(os.path.join(pasta, "dados.xlsx")) > 0
    print("CSV -> XLSX ok")

    import docx
    d = docx.Document()
    d.add_heading("Prisma no Docker", 1)
    d.add_paragraph("Convertido pelo LibreOffice dentro do contêiner.")
    entrada = os.path.join(pasta, "doc.docx")
    d.save(entrada)
    assert converter.MOTOR == "libreoffice", f"motor inesperado: {converter.MOTOR}"
    saida = os.path.join(pasta, "doc.pdf")
    converter.docx_para_pdf(entrada, saida)
    with open(saida, "rb") as f:
        assert f.read(5) == b"%PDF-"
    print("DOCX -> PDF (LibreOffice) ok")

    for prog in ("ffmpeg", "tesseract"):
        assert shutil.which(prog), f"{prog} ausente"
    langs = subprocess.run(["tesseract", "--list-langs"], capture_output=True, text=True).stdout
    assert "por" in langs, "OCR em português ausente"
    print("FFmpeg e Tesseract (por) ok")
finally:
    shutil.rmtree(pasta, ignore_errors=True)
