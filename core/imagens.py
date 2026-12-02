"""
imagens.py — Abertura segura de imagens enviadas pelo usuário.

1. Bomba de pixels: um PNG de 1 MB pode declarar 20.000 × 20.000 px e ocupar
   gigabytes de RAM ao ser decodificado. Toda imagem tem as dimensões conferidas
   pelo CABEÇALHO (sem decodificar) antes de abrir, com teto de LIMITE_PIXELS.
   O Pillow e o OpenCV também recebem esse teto como segunda barreira.
2. Metadados: fotos de celular trazem GPS, modelo do aparelho e data no EXIF/XMP.
   Toda imagem GERADA pelo Prisma sai sem esses metadados (a orientação do EXIF é
   aplicada aos pixels antes, para a foto não sair de lado).
"""
import os
import warnings

# 120 MP: cabe qualquer foto de celular (48 MP) e panoramas comuns
LIMITE_PIXELS = 120_000_000

# OpenCV lê esta variável ao ser importado (cv2.imread recusa acima disso)
os.environ.setdefault("OPENCV_IO_MAX_IMAGE_PIXELS", str(LIMITE_PIXELS))

from PIL import Image, ImageOps  # noqa: E402

# Pillow: acima do limite é erro (por padrão seria só um aviso até 2x o limite)
Image.MAX_IMAGE_PIXELS = LIMITE_PIXELS
warnings.simplefilter("error", Image.DecompressionBombWarning)

MSG_GRANDE = ("A imagem é grande demais: tem {mp} megapixels ({l} × {a} px). O limite do Prisma é "
              f"{LIMITE_PIXELS // 1_000_000} megapixels, para proteger o computador de arquivos-bomba.")

# Chaves do info do Pillow que carregam metadados pessoais
_META = ("exif", "xmp", "XML:com.adobe.xmp", "Raw profile type exif", "Raw profile type xmp",
         "comment", "photoshop")


class ImagemGrandeDemais(ValueError):
    pass


def checar_pixels(caminho: str):
    """Lê só o cabeçalho e recusa imagens acima de LIMITE_PIXELS (antes de decodificar)."""
    try:
        with Image.open(caminho) as im:
            largura, altura = im.size
    except (Image.DecompressionBombError, Image.DecompressionBombWarning) as e:
        # Grande demais até para ler as dimensões: o Pillow informa o total de pixels
        import re
        m = re.search(r"\((\d+) pixels\)", str(e))
        mp = f"{round(int(m.group(1)) / 1e6)}" if m else f"mais de {LIMITE_PIXELS // 1_000_000}"
        raise ImagemGrandeDemais(f"A imagem é grande demais: tem {mp} megapixels. O limite do Prisma é "
                                 f"{LIMITE_PIXELS // 1_000_000} megapixels, para proteger o computador de "
                                 "arquivos-bomba.") from None
    if largura * altura > LIMITE_PIXELS:
        raise ImagemGrandeDemais(MSG_GRANDE.format(mp=round(largura * altura / 1e6), l=f"{largura:,}".replace(",", "."),
                                                   a=f"{altura:,}".replace(",", ".")))
    return largura, altura


def abrir(caminho: str) -> Image.Image:
    """Abre uma imagem do usuário já conferida, com a orientação aplicada e SEM metadados."""
    checar_pixels(caminho)
    img = Image.open(caminho)
    try:
        img = ImageOps.exif_transpose(img)
    except Exception:
        pass
    return sem_metadados(img)


def sem_metadados(img: Image.Image) -> Image.Image:
    for k in _META:
        img.info.pop(k, None)
    return img
