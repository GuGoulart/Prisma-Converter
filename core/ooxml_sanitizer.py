"""
ooxml_sanitizer.py — Remove referências externas perigosas de arquivos DOCX/XLSX/PPTX
antes de entregá-los ao Microsoft Office ou ao LibreOffice.

Um documento pode apontar para recursos remotos que o Office baixa ao abrir: um
template (MITRE ATT&CK T1221, "Template Injection"), objetos OLE, frames, subdocumentos,
links de planilha e imagens. Isso permite baixar conteúdo malicioso e vazar o hash
NTLM do Windows (URL SMB/HTTP). Hyperlinks normais (clicáveis) são mantidos.

Só os arquivos *.rels são reescritos (esquema simples); o restante do pacote é copiado
byte a byte. Referências órfãs a um template removido são tiradas do settings.xml.
"""
import os
import re
import shutil
import tempfile
import zipfile
from xml.etree import ElementTree as ET

import defusedxml.ElementTree as DET

NS_RELS = "http://schemas.openxmlformats.org/package/2006/relationships"
ET.register_namespace("", NS_RELS)

# Sufixo do atributo Type das relações que o Office busca sozinho ao abrir
TIPOS_BLOQUEADOS = ("attachedTemplate", "oleObject", "frame", "subDocument",
                    "externalLinkPath", "aFChunk", "image")

EXT_OOXML = {"docx", "xlsx", "pptx", "docm", "xlsm", "pptm"}


def _relacao_perigosa(rel) -> bool:
    return (rel.get("TargetMode") == "External"
            and rel.get("Type", "").rsplit("/", 1)[-1] in TIPOS_BLOQUEADOS)


def limpar_rels(xml_bytes: bytes):
    """Retorna (xml_limpo, ids_removidos, tipos_removidos)."""
    raiz = DET.fromstring(xml_bytes)
    removidos, tipos = [], []
    for rel in list(raiz):
        if _relacao_perigosa(rel):
            removidos.append(rel.get("Id"))
            tipos.append(rel.get("Type", "").rsplit("/", 1)[-1])
            raiz.remove(rel)
    if not removidos:
        return xml_bytes, [], []
    return ET.tostring(raiz, encoding="UTF-8", xml_declaration=True), removidos, tipos


def _parte_de_origem(nome_rels: str) -> str:
    """word/_rels/settings.xml.rels -> word/settings.xml"""
    pasta, arq = os.path.split(nome_rels)
    return os.path.join(os.path.dirname(pasta), arq[:-len(".rels")]).replace("\\", "/")


def sanitizar_ooxml(entrada: str, pasta_saida: str = None) -> str:
    """Cria uma cópia sanitizada de `entrada` e devolve o caminho dela.
    Se o arquivo não for um pacote OOXML válido, devolve `entrada` sem alterar."""
    ext = entrada.rsplit(".", 1)[-1].lower() if "." in entrada else ""
    if ext not in EXT_OOXML or not zipfile.is_zipfile(entrada):
        return entrada
    pasta_saida = pasta_saida or tempfile.mkdtemp(prefix="prisma_ooxml_")
    saida = os.path.join(pasta_saida, os.path.basename(entrada))

    with zipfile.ZipFile(entrada) as zin:
        novos, template_removido = {}, {}
        for info in zin.infolist():
            if info.filename.endswith(".rels"):
                limpo, ids, tipos = limpar_rels(zin.read(info))
                if ids:
                    novos[info.filename] = limpo
                    if "attachedTemplate" in tipos:
                        template_removido[_parte_de_origem(info.filename)] = True
        if not novos:
            shutil.copy2(entrada, saida)
            return saida
        with zipfile.ZipFile(saida, "w", zipfile.ZIP_DEFLATED) as zout:
            for info in zin.infolist():
                dados = novos.get(info.filename)
                if dados is None:
                    dados = zin.read(info)
                    if info.filename in template_removido:
                        # <w:attachedTemplate r:id="..."/> ficaria apontando para nada
                        dados = re.sub(rb"<w:attachedTemplate\b[^>]*/>", b"", dados)
                zout.writestr(info, dados)
    return saida
