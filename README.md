<div align="center">

<img src="static/icon-192.png" alt="" width="96" height="96">

# Prisma Converter

**Converta, edite e proteja arquivos sem tirar nada do seu aparelho.**

PDF, planilhas, imagens, áudio e vídeo num app só — para Windows, Android e direto no navegador.<br>
Tudo é processado localmente: sem upload, sem cadastro, sem anúncios.

[![Abrir no navegador](https://img.shields.io/badge/Abrir_no_navegador-prisma--converter-0033A0?style=for-the-badge&logo=cloudflare&logoColor=white)](https://prisma-converter.prismagbm.workers.dev)
[![Baixar para Windows](https://img.shields.io/badge/Windows-Baixar-0078D6?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/GuGoulart/Prisma-Converter/releases/latest)
[![Baixar para Android](https://img.shields.io/badge/Android-Baixar_APK-3DDC84?style=for-the-badge&logo=android&logoColor=white)](https://github.com/GuGoulart/Prisma-Converter/releases/latest/download/Prisma-Android.apk)

[![Testes](https://github.com/GuGoulart/Prisma-Converter/actions/workflows/testes.yml/badge.svg)](https://github.com/GuGoulart/Prisma-Converter/actions/workflows/testes.yml)
[![Release](https://img.shields.io/github/v/release/GuGoulart/Prisma-Converter?label=vers%C3%A3o)](https://github.com/GuGoulart/Prisma-Converter/releases/latest)
[![Licença GPL v3](https://img.shields.io/badge/licen%C3%A7a-GPL--3.0-blue)](LICENSE)

**Português** · [English](README.en.md) · [Español](README.es.md)

<br>

<img src="docs/img/inicio.png" alt="Página inicial do Prisma" width="860">

</div>

---

## Sumário

- [Por que o Prisma](#por-que-o-prisma)
- [Telas](#telas)
- [Ferramentas](#ferramentas)
- [Onde usar](#onde-usar)
- [Segurança](#segurança)
- [Privacidade](#privacidade)
- [Como funciona por dentro](#como-funciona-por-dentro)
- [Rodar a partir do código](#rodar-a-partir-do-código)
- [Autor](#autor)
- [Licença](#licença)

---

## Por que o Prisma

Sites de conversão pedem que você envie seus arquivos para o servidor deles — contratos, documentos pessoais, fotos com localização. O Prisma faz o mesmo trabalho **dentro do seu aparelho**.

| | |
|---|---|
| 🔒 **Local de verdade** | No Windows, um servidor que só responde ao próprio computador. No navegador e no Android, tudo roda em JavaScript e WebAssembly no aparelho. Nenhum servidor recebe seus arquivos. |
| 🧰 **33 ferramentas** | Conversor universal, PDF, arquivos, imagem e QR Code, áudio (com transcrição por IA) e vídeo. |
| 🛡️ **Feito para arquivos de terceiros** | Bomba de pixels, zip bomb, executável disfarçado, macros, links remotos no Office e fórmulas maliciosas são barrados — com teste automatizado para cada um. |
| 🎨 **Interface cuidada** | 12 temas claros e escuros, português, inglês e espanhol, busca com <kbd>Ctrl</kbd>+<kbd>K</kbd>, progresso em porcentagem e botão de cancelar. |
| 🧹 **Sem rastro** | Temporários apagados automaticamente; fotos e vídeos gerados saem sem GPS e sem dados do celular. |

---

## Telas

<table>
<tr>
<td width="50%"><img src="docs/img/converter.png" alt="Conversor no tema escuro"></td>
<td width="50%"><img src="docs/img/video.png" alt="Ferramentas de vídeo no tema Amarelo"></td>
</tr>
<tr>
<td align="center"><sub>Conversor universal — tema Prisma escuro</sub></td>
<td align="center"><sub>Ferramentas de vídeo — tema Amarelo</sub></td>
</tr>
</table>

<table>
<tr>
<td width="50%"><img src="docs/img/pdf.png" alt="Ferramentas de PDF no tema Roxo"></td>
<td width="25%"><img src="docs/img/celular.png" alt="Prisma no celular"></td>
<td width="25%"><img src="docs/img/celular_escuro.png" alt="Prisma no celular, tema escuro"></td>
</tr>
<tr>
<td align="center"><sub>PDF — tema Roxo</sub></td>
<td align="center" colspan="2"><sub>No celular — temas Prisma e Petróleo</sub></td>
</tr>
</table>

---

## Ferramentas

<details open>
<summary><b>🔄 Conversor universal</b></summary>

| De | Para |
|---|---|
| **PDF** | DOCX, PPTX, XLSX, CSV, TXT, PNG, JPG, WEBP |
| **DOCX · XLSX · PPTX · PPT** | PDF, PNG, JPG <sub>(Windows, via Office ou LibreOffice)</sub> |
| **CSV · XLSX · JSON** | entre si, e para PDF, DOCX, PPTX e imagem |
| **HEIC · JPG · PNG · WEBP** | PDF, PNG, JPG, WEBP, DOCX, PPTX |

</details>

<details>
<summary><b>📄 PDF</b> — 8 ferramentas</summary>

Mesclar · Dividir · Proteger com senha · Remover senha · Comprimir (com comparação antes/depois) · Marca d'água · Extrair imagens · Remover e girar páginas

</details>

<details>
<summary><b>🗂️ Arquivos</b> — 7 ferramentas</summary>

Compactar em .zip / .tar.gz · ZIP com senha · Criptografar · Descriptografar (AES-256-GCM) · Calcular hash (MD5, SHA-1, SHA-256) · Renomear em lote · Mesclar planilhas

</details>

<details>
<summary><b>🖼️ Imagem e QR Code</b> — 3 ferramentas</summary>

Gerar QR Code · Ler QR Code · Paleta de cores de uma imagem

</details>

<details>
<summary><b>🎵 Áudio</b> — 7 ferramentas</summary>

Converter (MP3, WAV, OGG, FLAC, M4A, OPUS, AAC) · Cortar · Juntar · Volume e normalização · Velocidade · Inverter · **Transcrever com IA** (Whisper, rodando no aparelho)

</details>

<details>
<summary><b>🎬 Vídeo</b> — 7 ferramentas</summary>

Converter (MP4, MKV, AVI, MOV, WEBM) · Comprimir (inclusive no tamanho do WhatsApp) · Extrair áudio · Vídeo para GIF · Remover áudio · Capturar quadro · Baixar por link <sub>(Windows)</sub>

</details>

Tudo que você gera pode ficar num **histórico** por 1 hora, 24 horas, ou ser apagado ao fechar — você escolhe.

---

## Onde usar

| | 🌐 Navegador | 🪟 Windows | 📱 Android |
|---|:---:|:---:|:---:|
| Instalação | nenhuma | instalador `.exe` | `.apk` |
| Funciona offline | depois do 1º uso | ✅ | ✅ |
| Converter Word/Excel/PowerPoint | — | ✅ | — |
| Baixar vídeo por link | — | ✅ | — |
| Tamanho máximo por arquivo | 500 MB | 2 GB | 500 MB |
| Todas as outras ferramentas | ✅ | ✅ | ✅ |

### 🌐 No navegador

Abra **[prisma-converter.prismagbm.workers.dev](https://prisma-converter.prismagbm.workers.dev)**. É um site estático: o processamento acontece no seu navegador, e os motores pesados (FFmpeg, MuPDF, Whisper) são baixados uma vez e conferidos por SHA-256.

### 🪟 Windows

Baixe na [página de Releases](https://github.com/GuGoulart/Prisma-Converter/releases/latest):

| Instalador | Quando escolher |
|---|---|
| [**Prisma-Setup-Leve.exe**](https://github.com/GuGoulart/Prisma-Converter/releases/latest/download/Prisma-Setup-Leve.exe) | Tem internet boa. O instalador oferece baixar o LibreOffice (~350 MB) do site oficial. |
| [**Prisma-Setup-Completo.exe**](https://github.com/GuGoulart/Prisma-Converter/releases/latest/download/Prisma-Setup-Completo.exe) | Instalação offline, com o LibreOffice incluído. |

O LibreOffice só é usado para Word/Excel/PowerPoint → PDF/imagem (quem tem Microsoft Office pode pular). O FFmpeg já vem nos dois. O Prisma abre numa janela própria, sem barra de navegador, e se encerra sozinho quando você fecha a janela.

<details>
<summary><b>Como conferir se o instalador é o original</b></summary>

O instalador ainda não tem assinatura digital, então o Windows pode mostrar "O Windows protegeu o computador". Esse aviso não diz se o arquivo foi adulterado — o SHA-256 diz:

1. Baixe só pela página oficial de Releases.
2. No PowerShell, na pasta do download:
   ```powershell
   Get-FileHash .\Prisma-Setup-Leve.exe -Algorithm SHA256
   ```
3. Compare com o `SHA256SUMS.txt` da mesma release. Se for diferente, **não execute**.
4. Opcional, com o GitHub CLI — prova que o arquivo foi gerado por este repositório:
   ```powershell
   gh attestation verify .\Prisma-Setup-Leve.exe -R GuGoulart/Prisma-Converter
   ```

Depois disso: **Mais informações → Executar assim mesmo**.

</details>

### 📱 Android

Baixe o [**Prisma-Android.apk**](https://github.com/GuGoulart/Prisma-Converter/releases/latest/download/Prisma-Android.apk) no celular (ou escaneie o QR Code na seção Apps do site) e abra o arquivo. Como o app não está na Play Store, o Android pede para permitir "instalar apps desta fonte". Os resultados abrem a tela **Compartilhar** do Android (Arquivos, Drive, WhatsApp…).

> O app guarda uma cópia dos resultados no cache dele para poder compartilhar. Para apagar tudo: **Configurações → Apps → Prisma → Armazenamento → Limpar cache**.

### 🐳 Docker (Linux, macOS e Windows)

A versão completa, a mesma do Windows, com Word/PowerPoint → PDF via LibreOffice, roda em qualquer sistema com Docker:

```bash
docker compose up -d                    # http://localhost:5000
docker compose --profile site up -d     # + versão web em http://localhost:8080
```

Sem root, com sistema de arquivos só leitura e portas acessíveis só pelo próprio computador. Detalhes em [docs/DOCKER.md](docs/DOCKER.md).

---

## Segurança

Um conversor abre arquivos que vieram de qualquer lugar — então cada arquivo é tratado como potencialmente malicioso. O projeto passou por uma auditoria completa (24 itens, `SEC-01` a `SEC-24`) e depois por uma rodada de ataques reais por upload. **Cada proteção tem teste automatizado**, e o CI roda tudo a cada commit.

### Ataques testados

| Ataque | Como o Prisma se defende | Teste |
|---|---|---|
| **Bomba de pixels** — PNG de 1 MB que declara 20.000 × 20.000 px e ocupa GBs de RAM | Lê as dimensões pelo cabeçalho e recusa acima de 120 megapixels **antes de decodificar** (Pillow, OpenCV e navegador) | [`test_sec_ataques.py`](tests/test_sec_ataques.py) · web |
| **Zip bomb** — DOCX/XLSX de 42 KB que viram 100 GB | Confere o diretório central do ZIP (total, nº de arquivos, taxa de compressão) antes de qualquer biblioteca abrir | [`test_sec_zipbomb.py`](tests/test_sec_zipbomb.py) · web |
| **Executável disfarçado** — `.exe` renomeado para `.jpeg` | Confere a assinatura real do arquivo, não a extensão | [`test_sec_tipos.py`](tests/test_sec_tipos.py), [`test_sec_ataques.py`](tests/test_sec_ataques.py) |
| **GPS e dados do celular** em fotos e vídeos | EXIF/XMP removidos (com a orientação aplicada); vídeos saem sem localização, marca e modelo | [`test_sec_ataques.py`](tests/test_sec_ataques.py) · web |
| **Macros e links remotos no Office** | Office aberto com macros desligadas e só leitura; templates remotos, OLE e imagens externas removidos antes | [`test_sec_office.py`](tests/test_sec_office.py) |
| **Injeção de fórmula** (`=HYPERLINK(...)`) em CSV/XLSX | Dados de terceiros nunca viram fórmula ativa nas planilhas geradas | [`test_sec_formula.py`](tests/test_sec_formula.py) · web |
| **FFmpeg lendo URLs** (SSRF por playlist) | `-protocol_whitelist file,pipe` em todo comando | [`test_sec_ffmpeg.py`](tests/test_sec_ffmpeg.py) |
| **Outro site chamando o servidor local** (CSRF / DNS rebinding) | Só `127.0.0.1`, conferência de Host/Origin, token CSRF e Content-Security-Policy | [`test_sec_csrf.py`](tests/test_sec_csrf.py), [`test_sec_headers.py`](tests/test_sec_headers.py) |
| **Arquivo criptografado adulterado** | AES-256-GCM autenticado: senha errada ou alteração são detectadas | [`test_sec_crypto.py`](tests/test_sec_crypto.py) · web |
| **Esgotar o computador** (PDF gigante, muitas tarefas) | Limites de páginas e de tamanho, upload barrado antes de ler o corpo, fila de tarefas pesadas | [`test_sec_recursos.py`](tests/test_sec_recursos.py) |
| **Conversões simultâneas trocando arquivos** | LibreOffice com perfil e pasta exclusivos por chamada | [`test_sec_libreoffice.py`](tests/test_sec_libreoffice.py) |
| **Download por link abusivo** | Só sites suportados, limite de tamanho, erros sem detalhes internos | [`test_sec_downloader.py`](tests/test_sec_downloader.py) |
| **Áudio enviado para a nuvem sem permissão** | A transcrição só usa o Google se você marcar a opção | [`test_sec_transcricao.py`](tests/test_sec_transcricao.py) |
| **CDN adulterada** (versão web) | Todo motor baixado é conferido por SHA-256 antes de rodar | web |

<sub>"web" = coberto também pelos testes de ponta a ponta em [`web/tests`](web/tests), que rodam o site num Chromium real.</sub>

### Cadeia de suprimentos

- Dependências Python **travadas com hash** (`--require-hashes`) e auditadas com `pip-audit`; `npm audit` no site e no app Android.
- Análise estática com **bandit** no CI.
- GitHub Actions fixadas por commit (SHA), não por tag.
- FFmpeg e LibreOffice do instalador conferidos pelo SHA-256 oficial.
- Releases com `SHA256SUMS` e **atestado de proveniência** (`gh attestation verify`).
- APK assinado com chave própria, guardada só nos Secrets do GitHub.

### Conformidade: OWASP, LGPD e ISO 27001

| Referência | O que existe no projeto |
|---|---|
| **OWASP Top 10:2025** | As 10 categorias mapeadas para o código e os testes que as cobrem |
| **OWASP MASVS** | Configuração do app Android conferida por teste: sem backup, só HTTPS, permissão mínima, depuração desligada ([`test_sec_android.py`](tests/test_sec_android.py)) |
| **OWASP ZAP** | Varredura semanal do site publicado; reprova se faltar um cabeçalho de segurança essencial ([`zap.yml`](.github/workflows/zap.yml)) |
| **LGPD** | [Política de Privacidade](docs/PRIVACIDADE.md) com todos os serviços de terceiros listados e os princípios do art. 6º atendidos |
| **ISO/IEC 27001:2022** | Práticas inspiradas em 18 controles do Anexo A. *O projeto não é certificado* |

Detalhes e evidências de cada item: **[docs/SEGURANCA.md](docs/SEGURANCA.md)**. Achou uma falha? Veja como reportar com segurança no **[SECURITY.md](SECURITY.md)**.

### Rodar os testes

```bash
pip install -r requirements.txt pytest
python -m pytest -q tests                      # app Windows: API, conversões e segurança

cd web && npm ci && npm run build
pip install -r requirements.txt pytest playwright && playwright install chromium
python -m pytest -q tests                      # site, num navegador de verdade
```

---

## Privacidade

**Leia a [Política de Privacidade completa](docs/PRIVACIDADE.md)** (LGPD).

**Seus arquivos não saem do seu aparelho.** O que acessa a internet, e por quê:

| O quê | Quando | O que é enviado |
|---|---|---|
| Modelo de IA da transcrição (Whisper) | Só na 1ª transcrição; depois fica em cache | Nada seu — só o download do modelo |
| Transcrição pelo Google | **Só se você marcar** "Se a IA local falhar, enviar o áudio para o Google" | O áudio, em trechos |
| Baixar vídeo por link | Quando você usa essa ferramenta | A URL que você colou |
| Motores da versão web (FFmpeg, MuPDF…) | 1º uso | Nada seu — download do código, conferido por SHA-256 |

- 🗑️ Os temporários do app Windows ficam em `%LOCALAPPDATA%\Prisma` e são sobrescritos com zeros e apagados (em SSDs e pastas sincronizadas na nuvem isso não garante que fiquem irrecuperáveis).
- 🗂️ No navegador, se você escolher guardar o histórico, os arquivos ficam no navegador sem senha — quem usa o mesmo perfil do computador consegue abri-los.

---

## Como funciona por dentro

Um só frontend e uma só API, três formas de rodar:

```mermaid
flowchart LR
    UI["Frontend<br/>templates/app.html + static/app"]
    UI -- "fetch /api/..." --> F["Flask local<br/>(app Windows)"]
    UI -- "fetch /api/... interceptado" --> E["Motor JS + WebAssembly<br/>(navegador e Android)"]
    F --> P["Python: PyMuPDF, Pillow,<br/>FFmpeg, LibreOffice, Whisper"]
    E --> W["ffmpeg.wasm, MuPDF wasm,<br/>SheetJS, transformers.js"]
```

O frontend chama as mesmas rotas `/api/...` em qualquer plataforma. No Windows quem responde é o Flask; no navegador e no Android, um *shim* em JavaScript ([`web/engine/api.js`](web/engine/api.js)) intercepta essas chamadas e processa no próprio aparelho. Assim, uma ferramenta nova é escrita uma vez na interface e ganha as duas implementações.

| Camada | Tecnologias |
|---|---|
| App Windows | Python 3.12, Flask, PyMuPDF, Pillow, OpenCV, FFmpeg, LibreOffice, faster-whisper, yt-dlp |
| Navegador | JavaScript (ES modules), esbuild, ffmpeg.wasm, MuPDF wasm, SheetJS, transformers.js |
| Android | Capacitor 9 (a versão web empacotada, com ponte nativa para cache e compartilhamento) |
| Empacotamento | PyInstaller + Inno Setup (Windows), Gradle (Android), Cloudflare Workers (site) |
| Qualidade | pytest, Playwright, pip-audit, bandit, npm audit, GitHub Actions, Dependabot |

<details>
<summary><b>Estrutura de pastas</b></summary>

```text
Prisma-Converter/
├── app.py                  # Ponto de entrada do app Windows (Flask + janela própria)
├── core/                   # Lógica de processamento
│   ├── converter.py        #   conversor universal
│   ├── pdf_tools.py        #   ferramentas de PDF (PyMuPDF)
│   ├── audio_processor.py  #   áudio (FFmpeg) e transcrição
│   ├── video_processor.py  #   vídeo (FFmpeg)
│   ├── imagens.py          #   abertura segura de imagens (pixels, EXIF)
│   ├── security.py         #   CSRF, zip bomb, criptografia, FFmpeg endurecido
│   ├── ooxml_sanitizer.py  #   limpeza de DOCX/XLSX/PPTX antes de abrir
│   └── ...
├── routes/                 # API Flask (blueprints) — a mesma que a web imita
├── templates/, static/     # Frontend único: app Windows, site e Android
├── web/                    # Versão web: motor JS (engine/), build e testes no navegador
├── mobile/                 # App Android (Capacitor)
├── packaging/windows/      # Instaladores (PyInstaller + Inno Setup)
├── tests/                  # Testes do app Windows (inclui test_sec_*.py)
└── .github/workflows/      # Testes, release Windows e release Android
```

</details>

---

## Rodar a partir do código

**App Windows**

```bash
git clone https://github.com/GuGoulart/Prisma-Converter.git
cd Prisma-Converter
pip install -r requirements.txt
python app.py            # ou dois cliques em Prisma.bat, que também cria o atalho
```

**Site**

```bash
cd web
npm ci && pip install -r requirements.txt
npm run build
python -m http.server 8080 -d dist     # http://localhost:8080
```

**Android** (Node 24, Python 3, JDK 21 e Android SDK)

```bash
cd web && npm ci && cd ../mobile && npm ci
npm run build && npx cap sync android
cd android && ./gradlew assembleDebug
```

**Publicar uma versão:** `git tag vX.Y.Z && git push origin vX.Y.Z`. O GitHub Actions roda os testes, gera os instaladores do Windows e o APK e publica tudo na mesma release. O site é publicado pelo Cloudflare a cada push no `main`.

---

## Autor

Feito por **Gustavo Goulart** — [GitHub](https://github.com/GuGoulart) · [LinkedIn](https://www.linkedin.com/in/gugoulart)

---

## Licença

Copyright © 2026 Gustavo Goulart Bretas.

Software livre sob a **GNU General Public License v3.0**: você pode usar, estudar, modificar e redistribuir, desde que versões modificadas continuem abertas, sob a mesma licença e com o crédito do autor. Veja [LICENSE](LICENSE).

As fontes incluídas (Unbounded, Atkinson Hyperlegible e Space Grotesk) estão sob a SIL Open Font License; as licenças estão em [`static/fonts`](static/fonts).
