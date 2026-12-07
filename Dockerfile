# Prisma Converter: versão completa (a mesma do app Windows) em um contêiner Linux.
#
#   docker compose up -d        e abra http://localhost:5000
#
# Tudo roda dentro do contêiner, no seu computador: nenhum arquivo vai para a internet.
# Detalhes, segurança e opções: docs/DOCKER.md
FROM python:3.12-slim-bookworm

# Programas que o Prisma chama: FFmpeg (áudio/vídeo), LibreOffice sem interface
# (DOCX/PPTX/XLSX -> PDF), Tesseract (OCR em português e inglês), zbar (QR Code),
# fontes métricas compatíveis com as do Office e tini (encerra os processos filhos).
RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      ffmpeg \
      libreoffice-writer-nogui libreoffice-calc-nogui libreoffice-impress-nogui \
      tesseract-ocr tesseract-ocr-por tesseract-ocr-eng \
      libzbar0 libglib2.0-0 \
      fonts-liberation2 fonts-crosextra-carlito fonts-crosextra-caladea fonts-dejavu-core \
      tini \
 && rm -rf /var/lib/apt/lists/*

# Dependências Python travadas com hash: o pip recusa qualquer pacote adulterado
COPY requirements.txt /tmp/requirements.txt
RUN pip install --no-cache-dir --require-hashes -r /tmp/requirements.txt \
 && rm /tmp/requirements.txt

WORKDIR /app
COPY app.py ./
COPY core ./core
COPY routes ./routes
COPY templates ./templates
COPY static ./static

# Usuário sem privilégios. /data guarda a chave da sessão, os arquivos temporários
# (apagados após 15 min), o perfil do LibreOffice e o modelo de transcrição.
RUN useradd --uid 10001 --create-home --home-dir /data prisma \
 && chown -R prisma:prisma /data
USER prisma
WORKDIR /data
VOLUME /data

ENV PYTHONPATH=/app \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PRISMA_DATA_DIR=/data \
    HOME=/data \
    HF_HOME=/data/modelos \
    MAX_UPLOAD_MB=2048

EXPOSE 5000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["python", "-c", "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:5000/health', timeout=4).status == 200 else 1)"]

# Waitress: servidor de produção (o do Flask é só para desenvolvimento).
# Um processo só, porque a fila de conversões fica na memória; 8 conversões em paralelo.
ENTRYPOINT ["tini", "--"]
CMD ["waitress-serve", "--host=0.0.0.0", "--port=5000", "--threads=8", \
     "--max-request-body-size=2147483648", "--channel-timeout=600", "--ident=Prisma", \
     "app:app"]
