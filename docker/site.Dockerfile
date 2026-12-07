# Prisma Converter: versão web (a do site) servida por um nginx local.
# Tudo é processado no navegador; o contêiner só entrega os arquivos do site.
#
#   docker compose --profile site up -d      e abra http://localhost:8080

# 1) Motor web (esbuild)
FROM node:22-bookworm-slim AS motor
WORKDIR /src/web
COPY web/package.json web/package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY web/ ./
COPY templates /src/templates
COPY static /src/static
RUN node build-engine.mjs

# 2) Páginas + configuração do nginx gerada a partir do MESMO web/build.py do site
FROM python:3.12-slim-bookworm AS paginas
WORKDIR /src/web
COPY web/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY --from=motor /src /src
COPY docker/gerar_nginx.py /tmp/gerar_nginx.py
RUN python build.py && python /tmp/gerar_nginx.py /src/web /nginx

# 3) Imagem final: nginx sem root, só com os arquivos estáticos
FROM nginxinc/nginx-unprivileged:stable-alpine
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=paginas /nginx/ /etc/nginx/prisma/
COPY --from=paginas /src/web/dist/ /usr/share/nginx/html/
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1:8080/"]
