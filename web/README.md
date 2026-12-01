# Prisma — versão web

Site estático em que **todo o processamento acontece no navegador** do usuário:
nenhum arquivo é enviado para servidor. Funciona no computador e no celular.

| Pasta/arquivo | O que é |
|---|---|
| `engine/` | O "servidor" reescrito em JavaScript. Atende as mesmas rotas `/api/...` que o frontend do app Windows chama. |
| `engine/midia.js` | Áudio e vídeo com **ffmpeg.wasm** (mesmos comandos do `core/audio_processor.py`). |
| `engine/pdf.js` | Ferramentas de PDF com **MuPDF** (mesmo motor do PyMuPDF do app Windows). |
| `engine/dados.js` | Planilhas (SheetJS), DOCX, PPTX, imagens, ZIP, criptografia, QR Code, hash, paleta. |
| `engine/transcricao.js` | Whisper no navegador (transformers.js). |
| `build.py` | Gera `dist/` renderizando os **mesmos templates** de `../templates` com `modo_web=True`. |
| `build-engine.mjs` | Empacota o motor com esbuild (cada biblioteca só é baixada quando usada). |
| `tests/` | Testes de ponta a ponta num Chromium real (Playwright). |

Os motores pesados (FFmpeg ~31 MB, MuPDF ~10 MB, transformers.js e modelos do Whisper)
vêm do **jsDelivr/Hugging Face** e ficam no cache do navegador, então a hospedagem
entrega só ~1–2 MB por visita.

## Rodar localmente

```bash
cd web
npm ci
pip install -r requirements.txt
npm run build
python -m http.server 8080 -d dist      # abra http://localhost:8080
```

Testes: `pip install pytest playwright pymupdf pillow && python -m playwright install chromium && python -m pytest -q tests`

## Publicar (grátis)

**Cloudflare Pages (recomendado: banda ilimitada)** — Workers & Pages → Create → Pages → conectar o repositório:
- Build command: `cd web && npm ci && pip install -r requirements.txt && npm run build`
- Build output directory: `web/dist`
- Os arquivos `_headers` e `_redirects` gerados no `dist/` já configuram cabeçalhos e redirecionamentos.

**Vercel** — Add New → Project → importar o repositório → **Root Directory: `web`**.
O `web/vercel.json` já define instalação, build, cabeçalhos e redirecionamentos.
Lembrete: o plano Hobby da Vercel é só para uso não comercial e tem 100 GB/mês de banda.

## O que só o app Windows faz

- Word/Excel/PowerPoint → PDF/imagem (precisa do Office ou LibreOffice)
- Baixar vídeos por link (os sites bloqueiam isso no navegador)
- OCR de documentos digitalizados
- Arquivos acima de 500 MB (limite de memória do WebAssembly)

Essas ferramentas mostram um aviso com o link para baixar o app (`/#baixar`).

## Segurança do código de terceiros

- O MuPDF e o worker do ffmpeg.wasm são servidos pelo próprio site (`/vendor`).
- Os arquivos grandes demais para a hospedagem (núcleo do FFmpeg, transformers.js e
  onnxruntime) vêm do jsDelivr com **versão fixa** e só rodam se o SHA-256 bater com
  `engine/integridade.json` (o navegador confere com `fetch(..., { integrity })`).
- O site manda uma `Content-Security-Policy` (ver `build.py` e `vercel.json`).

Ao trocar a versão de algum desses arquivos em `engine/cdn.js`, rode `node gerar-integridade.mjs`
(ele confere a CDN contra o pacote npm quando possível) e depois `npm run build`.
