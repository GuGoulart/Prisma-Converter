<div align="center">

<img src="static/icon-192.png" alt="" width="96" height="96">

# Prisma Converter

**Convierte, edita y protege archivos sin que nada salga de tu dispositivo.**

PDF, hojas de cálculo, imágenes, audio y video en una sola app — para Windows, Android y directamente en el navegador.<br>
Todo se procesa localmente: sin subir archivos, sin registro, sin anuncios.

[![Abrir en el navegador](https://img.shields.io/badge/Abrir_en_el_navegador-prisma--converter-0033A0?style=for-the-badge&logo=cloudflare&logoColor=white)](https://prisma-converter.prismagbm.workers.dev)
[![Descargar para Windows](https://img.shields.io/badge/Windows-Descargar-0078D6?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/GuGoulart/Prisma-Converter/releases/latest)
[![Descargar para Android](https://img.shields.io/badge/Android-Descargar_APK-3DDC84?style=for-the-badge&logo=android&logoColor=white)](https://github.com/GuGoulart/Prisma-Converter/releases/latest/download/Prisma-Android.apk)

[![Pruebas](https://github.com/GuGoulart/Prisma-Converter/actions/workflows/testes.yml/badge.svg)](https://github.com/GuGoulart/Prisma-Converter/actions/workflows/testes.yml)
[![Release](https://img.shields.io/github/v/release/GuGoulart/Prisma-Converter?label=versi%C3%B3n)](https://github.com/GuGoulart/Prisma-Converter/releases/latest)
[![Licencia GPL v3](https://img.shields.io/badge/licencia-GPL--3.0-blue)](LICENSE)

[Português](README.md) · [English](README.en.md) · **Español**

<br>

<img src="docs/img/inicio.png" alt="Página de inicio de Prisma" width="860">

</div>

---

## Contenido

- [Por qué Prisma](#por-qué-prisma)
- [Capturas](#capturas)
- [Herramientas](#herramientas)
- [Dónde usarlo](#dónde-usarlo)
- [Seguridad](#seguridad)
- [Privacidad](#privacidad)
- [Cómo funciona por dentro](#cómo-funciona-por-dentro)
- [Ejecutar desde el código](#ejecutar-desde-el-código)
- [Autor](#autor)
- [Licencia](#licencia)

---

## Por qué Prisma

Los conversores en línea te piden subir tus archivos a sus servidores — contratos, documentos personales, fotos con ubicación. Prisma hace el mismo trabajo **dentro de tu dispositivo**.

| | |
|---|---|
| 🔒 **Local de verdad** | En Windows, un servidor que solo responde a tu propia computadora. En el navegador y en Android, todo corre en JavaScript y WebAssembly en el dispositivo. Ningún servidor recibe tus archivos. |
| 🧰 **33 herramientas** | Conversor universal, PDF, archivos, imagen y código QR, audio (con transcripción por IA) y video. |
| 🛡️ **Hecho para archivos de terceros** | Bombas de píxeles, zip bombs, ejecutables disfrazados, macros y enlaces remotos de Office y fórmulas maliciosas se bloquean — con una prueba automatizada para cada caso. |
| 🎨 **Interfaz cuidada** | 12 temas claros y oscuros, portugués, inglés y español, búsqueda con <kbd>Ctrl</kbd>+<kbd>K</kbd>, progreso en porcentaje y botón de cancelar. |
| 🧹 **Sin rastro** | Los temporales se borran automáticamente; las fotos y videos generados salen sin GPS ni datos del celular. |

---

## Capturas

<table>
<tr>
<td width="50%"><img src="docs/img/converter.png" alt="Conversor, tema oscuro"></td>
<td width="50%"><img src="docs/img/video.png" alt="Herramientas de video, tema Amarillo"></td>
</tr>
<tr>
<td align="center"><sub>Conversor universal — tema Prisma oscuro</sub></td>
<td align="center"><sub>Herramientas de video — tema Amarillo</sub></td>
</tr>
</table>

<table>
<tr>
<td width="50%"><img src="docs/img/pdf.png" alt="Herramientas de PDF, tema Morado"></td>
<td width="25%"><img src="docs/img/celular.png" alt="Prisma en el celular"></td>
<td width="25%"><img src="docs/img/celular_escuro.png" alt="Prisma en el celular, tema oscuro"></td>
</tr>
<tr>
<td align="center"><sub>PDF — tema Morado</sub></td>
<td align="center" colspan="2"><sub>En el celular — temas Prisma y Petróleo</sub></td>
</tr>
</table>

<sub>La interfaz aparece en portugués; también funciona en inglés y español.</sub>

---

## Herramientas

<details open>
<summary><b>🔄 Conversor universal</b></summary>

| De | A |
|---|---|
| **PDF** | DOCX, PPTX, XLSX, CSV, TXT, PNG, JPG, WEBP |
| **DOCX · XLSX · PPTX · PPT** | PDF, PNG, JPG <sub>(Windows, con Office o LibreOffice)</sub> |
| **CSV · XLSX · JSON** | entre sí, y a PDF, DOCX, PPTX e imagen |
| **HEIC · JPG · PNG · WEBP** | PDF, PNG, JPG, WEBP, DOCX, PPTX |

</details>

<details>
<summary><b>📄 PDF</b> — 8 herramientas</summary>

Unir · Dividir · Proteger con contraseña · Quitar contraseña · Comprimir (con comparación antes/después) · Marca de agua · Extraer imágenes · Quitar y girar páginas

</details>

<details>
<summary><b>🗂️ Archivos</b> — 7 herramientas</summary>

Comprimir en .zip / .tar.gz · ZIP con contraseña · Cifrar · Descifrar (AES-256-GCM) · Calcular hash (MD5, SHA-1, SHA-256) · Renombrar en lote · Unir hojas de cálculo

</details>

<details>
<summary><b>🖼️ Imagen y código QR</b> — 3 herramientas</summary>

Generar código QR · Leer código QR · Paleta de colores de una imagen

</details>

<details>
<summary><b>🎵 Audio</b> — 7 herramientas</summary>

Convertir (MP3, WAV, OGG, FLAC, M4A, OPUS, AAC) · Recortar · Unir · Volumen y normalización · Velocidad · Invertir · **Transcribir con IA** (Whisper, en el dispositivo)

</details>

<details>
<summary><b>🎬 Video</b> — 7 herramientas</summary>

Convertir (MP4, MKV, AVI, MOV, WEBM) · Comprimir (incluso al tamaño de WhatsApp) · Extraer audio · Video a GIF · Quitar audio · Capturar fotograma · Descargar por enlace <sub>(Windows)</sub>

</details>

Todo lo que generas puede quedar en un **historial** por 1 hora o 24 horas, o borrarse al cerrar — tú eliges.

---

## Dónde usarlo

| | 🌐 Navegador | 🪟 Windows | 📱 Android |
|---|:---:|:---:|:---:|
| Instalación | ninguna | instalador `.exe` | `.apk` |
| Funciona sin conexión | tras el 1er uso | ✅ | ✅ |
| Convertir Word/Excel/PowerPoint | — | ✅ | — |
| Descargar video por enlace | — | ✅ | — |
| Tamaño máximo por archivo | 500 MB | 2 GB | 500 MB |
| Todas las demás herramientas | ✅ | ✅ | ✅ |

### 🌐 En el navegador

Abre **[prisma-converter.prismagbm.workers.dev](https://prisma-converter.prismagbm.workers.dev)**. Es un sitio estático: el procesamiento ocurre en tu navegador, y los motores pesados (FFmpeg, MuPDF, Whisper) se descargan una vez y se verifican con SHA-256.

### 🪟 Windows

Descarga desde la [página de Releases](https://github.com/GuGoulart/Prisma-Converter/releases/latest):

| Instalador | Cuándo elegirlo |
|---|---|
| [**Prisma-Setup-Leve.exe**](https://github.com/GuGoulart/Prisma-Converter/releases/latest/download/Prisma-Setup-Leve.exe) | Buena conexión a internet. El instalador ofrece descargar LibreOffice (~350 MB) de su sitio oficial. |
| [**Prisma-Setup-Completo.exe**](https://github.com/GuGoulart/Prisma-Converter/releases/latest/download/Prisma-Setup-Completo.exe) | Instalación sin conexión, con LibreOffice incluido. |

LibreOffice solo se usa para Word/Excel/PowerPoint → PDF/imagen (si tienes Microsoft Office puedes omitirlo). FFmpeg viene en ambos. Prisma se abre en su propia ventana, sin barra de navegador, y se cierra solo cuando cierras la ventana.

<details>
<summary><b>Cómo comprobar que el instalador es el original</b></summary>

El instalador aún no tiene firma digital, así que Windows puede mostrar "Windows protegió tu PC". Ese aviso no dice si el archivo fue alterado — el SHA-256 sí:

1. Descarga solo desde la página oficial de Releases.
2. En PowerShell, en la carpeta de la descarga:
   ```powershell
   Get-FileHash .\Prisma-Setup-Leve.exe -Algorithm SHA256
   ```
3. Compáralo con el `SHA256SUMS.txt` de la misma release. Si es diferente, **no lo ejecutes**.
4. Opcional, con GitHub CLI — prueba que el archivo fue generado por este repositorio:
   ```powershell
   gh attestation verify .\Prisma-Setup-Leve.exe -R GuGoulart/Prisma-Converter
   ```

Después: **Más información → Ejecutar de todas formas**.

</details>

### 📱 Android

Descarga [**Prisma-Android.apk**](https://github.com/GuGoulart/Prisma-Converter/releases/latest/download/Prisma-Android.apk) en el celular (o escanea el código QR en la sección Apps del sitio) y abre el archivo. Como la app no está en Play Store, Android pide permitir "instalar apps de esta fuente". Los resultados abren la pantalla **Compartir** de Android (Archivos, Drive, WhatsApp…).

> La app guarda una copia de los resultados en su caché para poder compartirlos. Para borrar todo: **Ajustes → Apps → Prisma → Almacenamiento → Borrar caché**.

### 🐳 Docker (Linux, macOS y Windows)

La versión completa, la misma de Windows con Word/PowerPoint → PDF vía LibreOffice, funciona en cualquier sistema con Docker:

```bash
docker compose up -d                    # http://localhost:5000
docker compose --profile site up -d     # + versión web en http://localhost:8080
```

Sin root, con sistema de archivos de solo lectura y puertos accesibles solo desde tu propio equipo. Detalles en [docs/DOCKER.md](docs/DOCKER.md) (en portugués).

---

## Seguridad

Un conversor abre archivos que vienen de cualquier lugar, así que cada archivo se trata como potencialmente malicioso. El proyecto pasó por una auditoría completa (24 puntos, `SEC-01` a `SEC-24`) y luego por una ronda de ataques reales por subida de archivos. **Cada protección tiene una prueba automatizada**, y el CI las ejecuta todas en cada commit.

### Ataques probados

| Ataque | Cómo se defiende Prisma | Prueba |
|---|---|---|
| **Bomba de píxeles** — PNG de 1 MB que declara 20.000 × 20.000 px y ocupa GB de RAM | Lee las dimensiones del encabezado y rechaza más de 120 megapíxeles **antes de decodificar** (Pillow, OpenCV y navegador) | [`test_sec_ataques.py`](tests/test_sec_ataques.py) · web |
| **Zip bomb** — DOCX/XLSX de 42 KB que se expanden a 100 GB | Revisa el directorio central del ZIP (total, n.º de entradas, tasa de compresión) antes de que cualquier biblioteca lo abra | [`test_sec_zipbomb.py`](tests/test_sec_zipbomb.py) · web |
| **Ejecutable disfrazado** — un `.exe` renombrado a `.jpeg` | Revisa la firma real del archivo, no la extensión | [`test_sec_tipos.py`](tests/test_sec_tipos.py), [`test_sec_ataques.py`](tests/test_sec_ataques.py) |
| **GPS y datos del celular** en fotos y videos | EXIF/XMP eliminados (con la orientación aplicada); los videos salen sin ubicación, marca ni modelo | [`test_sec_ataques.py`](tests/test_sec_ataques.py) · web |
| **Macros y enlaces remotos en Office** | Office abierto en solo lectura con macros desactivadas; plantillas remotas, OLE e imágenes externas eliminadas antes | [`test_sec_office.py`](tests/test_sec_office.py) |
| **Inyección de fórmulas** (`=HYPERLINK(...)`) en CSV/XLSX | Los datos de terceros nunca se convierten en fórmulas activas en las hojas generadas | [`test_sec_formula.py`](tests/test_sec_formula.py) · web |
| **FFmpeg leyendo URLs** (SSRF por playlist) | `-protocol_whitelist file,pipe` en cada comando | [`test_sec_ffmpeg.py`](tests/test_sec_ffmpeg.py) |
| **Otro sitio llamando al servidor local** (CSRF / DNS rebinding) | Solo `127.0.0.1`, verificación de Host/Origin, token CSRF y Content-Security-Policy | [`test_sec_csrf.py`](tests/test_sec_csrf.py), [`test_sec_headers.py`](tests/test_sec_headers.py) |
| **Archivo cifrado alterado** | AES-256-GCM autenticado: se detectan contraseñas incorrectas y alteraciones | [`test_sec_crypto.py`](tests/test_sec_crypto.py) · web |
| **Agotar la computadora** (PDF gigantes, muchas tareas) | Límites de páginas y tamaño, subida rechazada antes de leer el cuerpo, cola de tareas pesadas | [`test_sec_recursos.py`](tests/test_sec_recursos.py) |
| **Conversiones simultáneas mezclando archivos** | LibreOffice con perfil y carpeta propios en cada llamada | [`test_sec_libreoffice.py`](tests/test_sec_libreoffice.py) |
| **Descarga por enlace abusiva** | Solo sitios compatibles, límite de tamaño, errores sin detalles internos | [`test_sec_downloader.py`](tests/test_sec_downloader.py) |
| **Audio enviado a la nube sin permiso** | La transcripción solo usa Google si marcas esa opción | [`test_sec_transcricao.py`](tests/test_sec_transcricao.py) |
| **CDN alterada** (versión web) | Cada motor descargado se verifica con SHA-256 antes de ejecutarse | web |

<sub>"web" = también cubierto por las pruebas de extremo a extremo en [`web/tests`](web/tests), que ejecutan el sitio en un Chromium real.</sub>

### Cadena de suministro

- Dependencias de Python **fijadas con hash** (`--require-hashes`) y auditadas con `pip-audit`; `npm audit` en el sitio y en la app Android.
- Análisis estático con **bandit** en el CI.
- GitHub Actions fijadas por commit (SHA), no por tag.
- FFmpeg y LibreOffice del instalador verificados con su SHA-256 oficial.
- Releases con `SHA256SUMS` y **atestación de procedencia** (`gh attestation verify`).
- APK firmado con una clave propia, guardada solo en los Secrets de GitHub.

### Cumplimiento: OWASP, LGPD e ISO 27001

| Referencia | Lo que tiene el proyecto |
|---|---|
| **OWASP Top 10:2025** | Las 10 categorías relacionadas con el código y las pruebas que las cubren |
| **OWASP MASVS** | Configuración de la app Android comprobada por pruebas: sin copia de seguridad, solo HTTPS, permisos mínimos, depuración desactivada ([`test_sec_android.py`](tests/test_sec_android.py)) |
| **OWASP ZAP** | Escaneo semanal del sitio publicado; falla si falta un encabezado de seguridad esencial ([`zap.yml`](.github/workflows/zap.yml)) |
| **LGPD / RGPD** | [Política de privacidad](docs/PRIVACY.md) (en inglés) con todos los servicios de terceros, siguiendo los principios del art. 6 de la LGPD |
| **ISO/IEC 27001:2022** | Prácticas inspiradas en 18 controles del Anexo A. *El proyecto no está certificado* |

Detalles y evidencias de cada punto (en portugués): **[docs/SEGURANCA.md](docs/SEGURANCA.md)**. ¿Encontraste una vulnerabilidad? Mira cómo reportarla en privado en **[SECURITY.md](SECURITY.md)**.

### Ejecutar las pruebas

```bash
pip install -r requirements.txt pytest
python -m pytest -q tests                      # app Windows: API, conversiones y seguridad

cd web && npm ci && npm run build
pip install -r requirements.txt pytest playwright && playwright install chromium
python -m pytest -q tests                      # el sitio, en un navegador real
```

---

## Privacidad

**Lee la [política de privacidad completa](docs/PRIVACY.md)** (en inglés).

**Tus archivos no salen de tu dispositivo.** Qué se conecta a internet, y por qué:

| Qué | Cuándo | Qué se envía |
|---|---|---|
| Modelo de IA de transcripción (Whisper) | Solo en la 1.ª transcripción; luego queda en caché | Nada tuyo — solo la descarga del modelo |
| Transcripción con Google | **Solo si marcas** "Si la IA local falla, enviar el audio a Google" | El audio, en fragmentos |
| Descargar video por enlace | Cuando usas esa herramienta | La URL que pegaste |
| Motores de la versión web (FFmpeg, MuPDF…) | 1er uso | Nada tuyo — descarga de código, verificada con SHA-256 |

- 🗑️ Los temporales de la app de Windows están en `%LOCALAPPDATA%\Prisma` y se sobrescriben con ceros antes de borrarse (en SSD y carpetas sincronizadas con la nube esto no garantiza que sean irrecuperables).
- 🗂️ En el navegador, si eliges guardar el historial, los archivos quedan en el navegador sin contraseña — quien use el mismo perfil de la computadora puede abrirlos.

---

## Cómo funciona por dentro

Un solo frontend y una sola API, tres formas de ejecutarlo:

```mermaid
flowchart LR
    UI["Frontend<br/>templates/app.html + static/app"]
    UI -- "fetch /api/..." --> F["Flask local<br/>(app Windows)"]
    UI -- "fetch /api/... interceptado" --> E["Motor JS + WebAssembly<br/>(navegador y Android)"]
    F --> P["Python: PyMuPDF, Pillow,<br/>FFmpeg, LibreOffice, Whisper"]
    E --> W["ffmpeg.wasm, MuPDF wasm,<br/>SheetJS, transformers.js"]
```

El frontend llama a las mismas rutas `/api/...` en todas las plataformas. En Windows responde Flask; en el navegador y en Android, un *shim* en JavaScript ([`web/engine/api.js`](web/engine/api.js)) intercepta esas llamadas y las procesa en el propio dispositivo. Así, una herramienta nueva se escribe una vez en la interfaz y obtiene las dos implementaciones.

| Capa | Tecnologías |
|---|---|
| App Windows | Python 3.12, Flask, PyMuPDF, Pillow, OpenCV, FFmpeg, LibreOffice, faster-whisper, yt-dlp |
| Navegador | JavaScript (ES modules), esbuild, ffmpeg.wasm, MuPDF wasm, SheetJS, transformers.js |
| Android | Capacitor 9 (la versión web empaquetada, con un puente nativo para caché y compartir) |
| Empaquetado | PyInstaller + Inno Setup (Windows), Gradle (Android), Cloudflare Workers (sitio) |
| Calidad | pytest, Playwright, pip-audit, bandit, npm audit, GitHub Actions, Dependabot |

<details>
<summary><b>Estructura de carpetas</b></summary>

```text
Prisma-Converter/
├── app.py                  # Punto de entrada de la app Windows (Flask + ventana propia)
├── core/                   # Lógica de procesamiento
│   ├── converter.py        #   conversor universal
│   ├── pdf_tools.py        #   herramientas de PDF (PyMuPDF)
│   ├── audio_processor.py  #   audio (FFmpeg) y transcripción
│   ├── video_processor.py  #   video (FFmpeg)
│   ├── imagens.py          #   apertura segura de imágenes (píxeles, EXIF)
│   ├── security.py         #   CSRF, zip bombs, cifrado, FFmpeg reforzado
│   ├── ooxml_sanitizer.py  #   limpieza de DOCX/XLSX/PPTX antes de abrir
│   └── ...
├── routes/                 # API Flask (blueprints) — la que imita la versión web
├── templates/, static/     # Frontend único: app Windows, sitio y Android
├── web/                    # Versión web: motor JS (engine/), build y pruebas en navegador
├── mobile/                 # App Android (Capacitor)
├── packaging/windows/      # Instaladores (PyInstaller + Inno Setup)
├── tests/                  # Pruebas de la app Windows (incluye test_sec_*.py)
└── .github/workflows/      # Pruebas, release Windows y release Android
```

</details>

---

## Ejecutar desde el código

**App Windows**

```bash
git clone https://github.com/GuGoulart/Prisma-Converter.git
cd Prisma-Converter
pip install -r requirements.txt
python app.py            # o doble clic en Prisma.bat, que también crea el acceso directo
```

**Sitio**

```bash
cd web
npm ci && pip install -r requirements.txt
npm run build
python -m http.server 8080 -d dist     # http://localhost:8080
```

**Android** (Node 24, Python 3, JDK 21 y Android SDK)

```bash
cd web && npm ci && cd ../mobile && npm ci
npm run build && npx cap sync android
cd android && ./gradlew assembleDebug
```

**Publicar una versión:** `git tag vX.Y.Z && git push origin vX.Y.Z`. GitHub Actions ejecuta las pruebas, genera los instaladores de Windows y el APK y publica todo en la misma release. Cloudflare publica el sitio en cada push a `main`.

---

## Autor

Hecho por **Gustavo Goulart** — [GitHub](https://github.com/GuGoulart) · [LinkedIn](https://www.linkedin.com/in/gugoulart)

---

## Licencia

Copyright © 2026 Gustavo Goulart Bretas.

Software libre bajo la **GNU General Public License v3.0**: puedes usarlo, estudiarlo, modificarlo y redistribuirlo, siempre que las versiones modificadas sigan abiertas, bajo la misma licencia y con el crédito del autor. Ver [LICENSE](LICENSE).

Las fuentes incluidas (Unbounded, Atkinson Hyperlegible y Space Grotesk) están bajo la SIL Open Font License; sus licencias están en [`static/fonts`](static/fonts).
