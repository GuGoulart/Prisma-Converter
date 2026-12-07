<div align="center">

<img src="static/icon-192.png" alt="" width="96" height="96">

# Prisma Converter

**Convert, edit and protect files without anything leaving your device.**

PDFs, spreadsheets, images, audio and video in one app — for Windows, Android and right in the browser.<br>
Everything is processed locally: no uploads, no sign-up, no ads.

[![Open in the browser](https://img.shields.io/badge/Open_in_the_browser-prisma--converter-0033A0?style=for-the-badge&logo=cloudflare&logoColor=white)](https://prisma-converter.prismagbm.workers.dev)
[![Download for Windows](https://img.shields.io/badge/Windows-Download-0078D6?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/GuGoulart/Prisma-Converter/releases/latest)
[![Download for Android](https://img.shields.io/badge/Android-Download_APK-3DDC84?style=for-the-badge&logo=android&logoColor=white)](https://github.com/GuGoulart/Prisma-Converter/releases/latest/download/Prisma-Android.apk)

[![Tests](https://github.com/GuGoulart/Prisma-Converter/actions/workflows/testes.yml/badge.svg)](https://github.com/GuGoulart/Prisma-Converter/actions/workflows/testes.yml)
[![Release](https://img.shields.io/github/v/release/GuGoulart/Prisma-Converter?label=version)](https://github.com/GuGoulart/Prisma-Converter/releases/latest)
[![License GPL v3](https://img.shields.io/badge/license-GPL--3.0-blue)](LICENSE)

[Português](README.md) · **English** · [Español](README.es.md)

<br>

<img src="docs/img/inicio.png" alt="Prisma home page" width="860">

</div>

---

## Contents

- [Why Prisma](#why-prisma)
- [Screenshots](#screenshots)
- [Tools](#tools)
- [Where to use it](#where-to-use-it)
- [Security](#security)
- [Privacy](#privacy)
- [How it works](#how-it-works)
- [Running from source](#running-from-source)
- [Author](#author)
- [License](#license)

---

## Why Prisma

Online converters ask you to upload your files to their servers — contracts, personal documents, photos with location data. Prisma does the same job **on your own device**.

| | |
|---|---|
| 🔒 **Truly local** | On Windows, a server that only answers your own computer. In the browser and on Android, everything runs in JavaScript and WebAssembly on the device. No server ever receives your files. |
| 🧰 **33 tools** | Universal converter, PDF, files, image and QR code, audio (with AI transcription) and video. |
| 🛡️ **Built for files from strangers** | Pixel bombs, zip bombs, disguised executables, Office macros and remote links, and malicious formulas are all blocked — with an automated test for each. |
| 🎨 **Polished interface** | 12 light and dark themes, Portuguese, English and Spanish, <kbd>Ctrl</kbd>+<kbd>K</kbd> search, progress percentage and a cancel button. |
| 🧹 **No traces** | Temporary files are deleted automatically; generated photos and videos come out without GPS or phone details. |

---

## Screenshots

<table>
<tr>
<td width="50%"><img src="docs/img/converter.png" alt="Converter, dark theme"></td>
<td width="50%"><img src="docs/img/video.png" alt="Video tools, Yellow theme"></td>
</tr>
<tr>
<td align="center"><sub>Universal converter — Prisma dark theme</sub></td>
<td align="center"><sub>Video tools — Yellow theme</sub></td>
</tr>
</table>

<table>
<tr>
<td width="50%"><img src="docs/img/pdf.png" alt="PDF tools, Purple theme"></td>
<td width="25%"><img src="docs/img/celular.png" alt="Prisma on a phone"></td>
<td width="25%"><img src="docs/img/celular_escuro.png" alt="Prisma on a phone, dark theme"></td>
</tr>
<tr>
<td align="center"><sub>PDF — Purple theme</sub></td>
<td align="center" colspan="2"><sub>On a phone — Prisma and Petrol themes</sub></td>
</tr>
</table>

<sub>The interface is shown in Portuguese; it also runs in English and Spanish.</sub>

---

## Tools

<details open>
<summary><b>🔄 Universal converter</b></summary>

| From | To |
|---|---|
| **PDF** | DOCX, PPTX, XLSX, CSV, TXT, PNG, JPG, WEBP |
| **DOCX · XLSX · PPTX · PPT** | PDF, PNG, JPG <sub>(Windows, via Office or LibreOffice)</sub> |
| **CSV · XLSX · JSON** | between each other, and to PDF, DOCX, PPTX and images |
| **HEIC · JPG · PNG · WEBP** | PDF, PNG, JPG, WEBP, DOCX, PPTX |

</details>

<details>
<summary><b>📄 PDF</b> — 8 tools</summary>

Merge · Split · Password-protect · Remove password · Compress (with before/after comparison) · Watermark · Extract images · Remove and rotate pages

</details>

<details>
<summary><b>🗂️ Files</b> — 7 tools</summary>

Compress to .zip / .tar.gz · Password-protected ZIP · Encrypt · Decrypt (AES-256-GCM) · Hash (MD5, SHA-1, SHA-256) · Batch rename · Merge spreadsheets

</details>

<details>
<summary><b>🖼️ Image and QR code</b> — 3 tools</summary>

Generate QR code · Read QR code · Color palette from an image

</details>

<details>
<summary><b>🎵 Audio</b> — 7 tools</summary>

Convert (MP3, WAV, OGG, FLAC, M4A, OPUS, AAC) · Trim · Join · Volume and normalization · Speed · Reverse · **AI transcription** (Whisper, running on the device)

</details>

<details>
<summary><b>🎬 Video</b> — 7 tools</summary>

Convert (MP4, MKV, AVI, MOV, WEBM) · Compress (including to WhatsApp size) · Extract audio · Video to GIF · Remove audio · Capture frame · Download from a link <sub>(Windows)</sub>

</details>

Everything you create can be kept in a **history** for 1 hour or 24 hours, or deleted when you close the app — your choice.

---

## Where to use it

| | 🌐 Browser | 🪟 Windows | 📱 Android |
|---|:---:|:---:|:---:|
| Installation | none | `.exe` installer | `.apk` |
| Works offline | after first use | ✅ | ✅ |
| Convert Word/Excel/PowerPoint | — | ✅ | — |
| Download video from a link | — | ✅ | — |
| Maximum file size | 500 MB | 2 GB | 500 MB |
| Every other tool | ✅ | ✅ | ✅ |

### 🌐 In the browser

Open **[prisma-converter.prismagbm.workers.dev](https://prisma-converter.prismagbm.workers.dev)**. It is a static site: processing happens in your browser, and the heavy engines (FFmpeg, MuPDF, Whisper) are downloaded once and checked against SHA-256 hashes.

### 🪟 Windows

Download from the [Releases page](https://github.com/GuGoulart/Prisma-Converter/releases/latest):

| Installer | When to choose it |
|---|---|
| [**Prisma-Setup-Leve.exe**](https://github.com/GuGoulart/Prisma-Converter/releases/latest/download/Prisma-Setup-Leve.exe) | Good internet connection. The installer offers to download LibreOffice (~350 MB) from its official site. |
| [**Prisma-Setup-Completo.exe**](https://github.com/GuGoulart/Prisma-Converter/releases/latest/download/Prisma-Setup-Completo.exe) | Offline installation, LibreOffice included. |

LibreOffice is only used for Word/Excel/PowerPoint → PDF/image (skip it if you have Microsoft Office). FFmpeg is bundled with both. Prisma opens in its own window, without a browser bar, and shuts itself down when you close the window.

<details>
<summary><b>How to check that the installer is genuine</b></summary>

The installer is not digitally signed yet, so Windows may show "Windows protected your PC". That warning doesn't tell you whether the file was tampered with — the SHA-256 hash does:

1. Download only from the official Releases page.
2. In PowerShell, in the download folder:
   ```powershell
   Get-FileHash .\Prisma-Setup-Leve.exe -Algorithm SHA256
   ```
3. Compare it with `SHA256SUMS.txt` from the same release. If it differs, **don't run it**.
4. Optionally, with the GitHub CLI — proves the file was built by this repository:
   ```powershell
   gh attestation verify .\Prisma-Setup-Leve.exe -R GuGoulart/Prisma-Converter
   ```

Then: **More info → Run anyway**.

</details>

### 📱 Android

Download [**Prisma-Android.apk**](https://github.com/GuGoulart/Prisma-Converter/releases/latest/download/Prisma-Android.apk) on your phone (or scan the QR code in the Apps section of the site) and open the file. Since the app isn't on the Play Store, Android asks you to allow "install apps from this source". Results open Android's **Share** sheet (Files, Drive, WhatsApp…).

> The app keeps a copy of results in its cache so it can share them. To wipe everything: **Settings → Apps → Prisma → Storage → Clear cache**.

### 🐳 Docker (Linux, macOS and Windows)

The full version, the same as the Windows app with Word/PowerPoint → PDF via LibreOffice, runs on any system with Docker:

```bash
docker compose up -d                    # http://localhost:5000
docker compose --profile site up -d     # + web version at http://localhost:8080
```

No root, a read-only file system and ports reachable only from your own computer. Details in [docs/DOCKER.md](docs/DOCKER.md) (in Portuguese).

---

## Security

A converter opens files that came from anywhere, so every file is treated as potentially malicious. The project went through a full audit (24 items, `SEC-01` to `SEC-24`) and then a round of real upload attacks. **Every protection has an automated test**, and CI runs all of them on every commit.

### Attacks tested

| Attack | How Prisma defends | Test |
|---|---|---|
| **Pixel bomb** — a 1 MB PNG declaring 20,000 × 20,000 px that eats GBs of RAM | Reads dimensions from the header and refuses anything over 120 megapixels **before decoding** (Pillow, OpenCV and browser) | [`test_sec_ataques.py`](tests/test_sec_ataques.py) · web |
| **Zip bomb** — a 42 KB DOCX/XLSX that expands to 100 GB | Checks the ZIP central directory (total size, entry count, compression ratio) before any library opens it | [`test_sec_zipbomb.py`](tests/test_sec_zipbomb.py) · web |
| **Disguised executable** — an `.exe` renamed to `.jpeg` | Checks the file's real signature, not its extension | [`test_sec_tipos.py`](tests/test_sec_tipos.py), [`test_sec_ataques.py`](tests/test_sec_ataques.py) |
| **GPS and phone details** in photos and videos | EXIF/XMP stripped (orientation applied first); videos come out without location, make and model | [`test_sec_ataques.py`](tests/test_sec_ataques.py) · web |
| **Office macros and remote links** | Office opened read-only with macros disabled; remote templates, OLE and external images removed beforehand | [`test_sec_office.py`](tests/test_sec_office.py) |
| **Formula injection** (`=HYPERLINK(...)`) in CSV/XLSX | Third-party data never becomes a live formula in generated spreadsheets | [`test_sec_formula.py`](tests/test_sec_formula.py) · web |
| **FFmpeg fetching URLs** (SSRF via playlist) | `-protocol_whitelist file,pipe` on every command | [`test_sec_ffmpeg.py`](tests/test_sec_ffmpeg.py) |
| **Another site calling the local server** (CSRF / DNS rebinding) | `127.0.0.1` only, Host/Origin checks, CSRF token and Content-Security-Policy | [`test_sec_csrf.py`](tests/test_sec_csrf.py), [`test_sec_headers.py`](tests/test_sec_headers.py) |
| **Tampered encrypted file** | Authenticated AES-256-GCM: wrong passwords and tampering are detected | [`test_sec_crypto.py`](tests/test_sec_crypto.py) · web |
| **Exhausting the computer** (huge PDFs, many jobs) | Page and size limits, uploads rejected before the body is read, queue for heavy jobs | [`test_sec_recursos.py`](tests/test_sec_recursos.py) |
| **Concurrent conversions mixing files** | LibreOffice gets its own profile and output folder per call | [`test_sec_libreoffice.py`](tests/test_sec_libreoffice.py) |
| **Abusive link downloads** | Supported sites only, size limit, errors without internal details | [`test_sec_downloader.py`](tests/test_sec_downloader.py) |
| **Audio sent to the cloud without permission** | Transcription only uses Google if you tick that option | [`test_sec_transcricao.py`](tests/test_sec_transcricao.py) |
| **Tampered CDN** (web version) | Every downloaded engine is checked against SHA-256 before it runs | web |

<sub>"web" = also covered by the end-to-end tests in [`web/tests`](web/tests), which run the site in a real Chromium.</sub>

### Supply chain

- Python dependencies **pinned with hashes** (`--require-hashes`) and audited with `pip-audit`; `npm audit` on the site and the Android app.
- Static analysis with **bandit** in CI.
- GitHub Actions pinned by commit SHA, not by tag.
- The installer's FFmpeg and LibreOffice are checked against their official SHA-256.
- Releases ship with `SHA256SUMS` and a **provenance attestation** (`gh attestation verify`).
- The APK is signed with a dedicated key kept only in GitHub Secrets.

### Compliance: OWASP, LGPD and ISO 27001

| Reference | What the project has |
|---|---|
| **OWASP Top 10:2025** | All 10 categories mapped to the code and the tests that cover them |
| **OWASP MASVS** | Android app configuration checked by tests: no backup, HTTPS only, minimal permissions, debugging off ([`test_sec_android.py`](tests/test_sec_android.py)) |
| **OWASP ZAP** | Weekly scan of the live website; fails if an essential security header is missing ([`zap.yml`](.github/workflows/zap.yml)) |
| **LGPD / GDPR** | [Privacy Policy](docs/PRIVACY.md) listing every third-party service, following the LGPD art. 6 principles |
| **ISO/IEC 27001:2022** | Practices inspired by 18 Annex A controls. *The project is not certified* |

Details and evidence for each item (in Portuguese): **[docs/SEGURANCA.md](docs/SEGURANCA.md)**. Found a vulnerability? See how to report it privately in **[SECURITY.md](SECURITY.md)**.

### Running the tests

```bash
pip install -r requirements.txt pytest
python -m pytest -q tests                      # Windows app: API, conversions and security

cd web && npm ci && npm run build
pip install -r requirements.txt pytest playwright && playwright install chromium
python -m pytest -q tests                      # the site, in a real browser
```

---

## Privacy

**Read the [full Privacy Policy](docs/PRIVACY.md).**

**Your files never leave your device.** What goes online, and why:

| What | When | What is sent |
|---|---|---|
| Transcription AI model (Whisper) | First transcription only; cached afterwards | Nothing of yours — just the model download |
| Google transcription | **Only if you tick** "If local AI fails, send the audio to Google" | The audio, in chunks |
| Download video from a link | When you use that tool | The URL you pasted |
| Web engines (FFmpeg, MuPDF…) | First use | Nothing of yours — a code download, checked by SHA-256 |

- 🗑️ The Windows app's temporary files live in `%LOCALAPPDATA%\Prisma` and are overwritten with zeros, then deleted (on SSDs and cloud-synced folders this doesn't guarantee they are unrecoverable).
- 🗂️ In the browser, if you choose to keep history, files are stored in the browser without a password — anyone using the same computer profile can open them.

---

## How it works

One frontend and one API, three ways to run:

```mermaid
flowchart LR
    UI["Frontend<br/>templates/app.html + static/app"]
    UI -- "fetch /api/..." --> F["Local Flask<br/>(Windows app)"]
    UI -- "fetch /api/... intercepted" --> E["JS + WebAssembly engine<br/>(browser and Android)"]
    F --> P["Python: PyMuPDF, Pillow,<br/>FFmpeg, LibreOffice, Whisper"]
    E --> W["ffmpeg.wasm, MuPDF wasm,<br/>SheetJS, transformers.js"]
```

The frontend calls the same `/api/...` routes on every platform. On Windows, Flask answers them; in the browser and on Android, a JavaScript shim ([`web/engine/api.js`](web/engine/api.js)) intercepts those calls and processes them on the device. A new tool is written once in the interface and gets both implementations.

| Layer | Technologies |
|---|---|
| Windows app | Python 3.12, Flask, PyMuPDF, Pillow, OpenCV, FFmpeg, LibreOffice, faster-whisper, yt-dlp |
| Browser | JavaScript (ES modules), esbuild, ffmpeg.wasm, MuPDF wasm, SheetJS, transformers.js |
| Android | Capacitor 9 (the web version packaged, with a native bridge for cache and sharing) |
| Packaging | PyInstaller + Inno Setup (Windows), Gradle (Android), Cloudflare Workers (site) |
| Quality | pytest, Playwright, pip-audit, bandit, npm audit, GitHub Actions, Dependabot |

<details>
<summary><b>Folder structure</b></summary>

```text
Prisma-Converter/
├── app.py                  # Windows app entry point (Flask + its own window)
├── core/                   # Processing logic
│   ├── converter.py        #   universal converter
│   ├── pdf_tools.py        #   PDF tools (PyMuPDF)
│   ├── audio_processor.py  #   audio (FFmpeg) and transcription
│   ├── video_processor.py  #   video (FFmpeg)
│   ├── imagens.py          #   safe image opening (pixels, EXIF)
│   ├── security.py         #   CSRF, zip bombs, encryption, hardened FFmpeg
│   ├── ooxml_sanitizer.py  #   cleans DOCX/XLSX/PPTX before opening
│   └── ...
├── routes/                 # Flask API (blueprints) — the one the web version mirrors
├── templates/, static/     # Single frontend: Windows app, site and Android
├── web/                    # Web version: JS engine (engine/), build and browser tests
├── mobile/                 # Android app (Capacitor)
├── packaging/windows/      # Installers (PyInstaller + Inno Setup)
├── tests/                  # Windows app tests (including test_sec_*.py)
└── .github/workflows/      # Tests, Windows release and Android release
```

</details>

---

## Running from source

**Windows app**

```bash
git clone https://github.com/GuGoulart/Prisma-Converter.git
cd Prisma-Converter
pip install -r requirements.txt
python app.py            # or double-click Prisma.bat, which also creates a shortcut
```

**Site**

```bash
cd web
npm ci && pip install -r requirements.txt
npm run build
python -m http.server 8080 -d dist     # http://localhost:8080
```

**Android** (Node 24, Python 3, JDK 21 and the Android SDK)

```bash
cd web && npm ci && cd ../mobile && npm ci
npm run build && npx cap sync android
cd android && ./gradlew assembleDebug
```

**Publishing a release:** `git tag vX.Y.Z && git push origin vX.Y.Z`. GitHub Actions runs the tests, builds the Windows installers and the APK, and publishes them all to the same release. Cloudflare deploys the site on every push to `main`.

---

## Author

Made by **Gustavo Goulart** — [GitHub](https://github.com/GuGoulart) · [LinkedIn](https://www.linkedin.com/in/gugoulart)

---

## License

Copyright © 2026 Gustavo Goulart Bretas.

Free software under the **GNU General Public License v3.0**: you may use, study, modify and redistribute it, as long as modified versions stay open, under the same license and with credit to the author. See [LICENSE](LICENSE).

The bundled fonts (Unbounded, Atkinson Hyperlegible and Space Grotesk) are under the SIL Open Font License; their licenses are in [`static/fonts`](static/fonts).
