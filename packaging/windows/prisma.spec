# -*- mode: python ; coding: utf-8 -*-
"""
Receita do PyInstaller para o Prisma (Windows).

Gera dist/Prisma/ (pasta com Prisma.exe + dependências), que o Inno Setup
empacota no instalador. Use o build.ps1 em vez de chamar isto direto:

    powershell -ExecutionPolicy Bypass -File packaging\\windows\\build.ps1

Variável de ambiente opcional:
    PRISMA_FFMPEG_DIR  pasta com ffmpeg.exe e ffprobe.exe para embutir
"""
import os
from PyInstaller.utils.hooks import collect_all

ROOT = os.path.abspath(os.path.join(SPECPATH, "..", ".."))

datas = [
    (os.path.join(ROOT, "templates"), "templates"),
    (os.path.join(ROOT, "static"), "static"),
]
binaries = []
hiddenimports = [
    "defusedxml", "defusedxml.ElementTree",
    "win32com.client", "pythoncom", "pywintypes",
    "openpyxl", "xlsxwriter", "chardet", "charset_normalizer",
    "pdfplumber", "pypdfium2", "pytesseract", "qrcode", "qrcode.image.pil",
    "cv2", "fitz", "pymupdf", "pandas", "numpy",
    "routes", "core",
]

# Pacotes com dados/DLLs/submódulos carregados dinamicamente
for pacote in [
    "pdf2docx", "docx", "pptx", "pillow_heif", "pyzbar", "pyzipper", "extcolors",
    "speech_recognition", "yt_dlp",
    "faster_whisper", "ctranslate2", "av", "onnxruntime", "tokenizers",
]:
    try:
        d, b, h = collect_all(pacote)
        datas += d
        binaries += b
        hiddenimports += h
    except Exception as e:  # pacote opcional ausente
        print(f"[prisma.spec] aviso: {pacote} não coletado ({e})")

ffmpeg_dir = os.environ.get("PRISMA_FFMPEG_DIR")
if ffmpeg_dir:
    for exe in ("ffmpeg.exe", "ffprobe.exe"):
        caminho = os.path.join(ffmpeg_dir, exe)
        if not os.path.isfile(caminho):
            raise SystemExit(f"[prisma.spec] {caminho} não encontrado")
        binaries.append((caminho, "ffmpeg"))
else:
    print("[prisma.spec] aviso: PRISMA_FFMPEG_DIR não definido — o .exe ficará sem FFmpeg embutido")

a = Analysis(
    [os.path.join(ROOT, "app.py")],
    pathex=[ROOT],
    binaries=binaries,
    datas=datas,
    hiddenimports=hiddenimports,
    excludes=[
        "tkinter", "matplotlib", "IPython", "pytest", "static_ffmpeg", "torch", "tensorflow",
        # Puxados indiretamente e não usados pelo Prisma (~200 MB):
        "numba", "llvmlite", "imageio", "imageio_ffmpeg",
    ],
    noarchive=False,
)
pyz = PYZ(a.pure)

exe = EXE(
    pyz,
    a.scripts,
    [],
    exclude_binaries=True,
    name="Prisma",
    icon=os.path.join(ROOT, "static", "logo.ico"),
    console=False,  # app de janela: sem prompt preto
    upx=False,      # UPX aumenta falsos positivos de antivírus
)

coll = COLLECT(exe, a.binaries, a.datas, name="Prisma", upx=False)
