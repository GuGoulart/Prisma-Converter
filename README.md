<div align="center">

# 💎 PRISMA CONVERTER

### **Aplicativo Desktop Local • Suíte Completa de Conversão, Áudio, Vídeo, PDF e Ferramentas de Arquivos**

[![Português](https://img.shields.io/badge/Idioma-Portugu%C3%Aas-blue?style=for-the-badge)](README.md)
[![English](https://img.shields.io/badge/Language-English-red?style=for-the-badge)](README.en.md)
[![Español](https://img.shields.io/badge/Idioma-Espa%C3%B1ol-yellow?style=for-the-badge)](README.es.md)

<br/>

[![Python Version](https://img.shields.io/badge/Python-3.11%2B-3776AB.svg?style=flat-square&logo=python&logoColor=white)](https://www.python.org/)
[![Framework](https://img.shields.io/badge/Framework-Flask-000000.svg?style=flat-square&logo=flask&logoColor=white)](https://flask.palletsprojects.com/)
[![Plataforma](https://img.shields.io/badge/Plataforma-Windows%20Desktop-0078D6.svg?style=flat-square&logo=windows&logoColor=white)](#-início-rápido-no-windows)
[![100% Local & Privado](https://img.shields.io/badge/Privacidade-100%25%20Local-success.svg?style=flat-square&logo=shield&logoColor=white)](#-privacidade--segurança)
[![Licença: GPL v3](https://img.shields.io/badge/Licen%C3%A7a-GNU%20GPL%20v3-blue.svg?style=flat-square&logo=gnu)](LICENSE)

[✨ Funcionalidades](#-funcionalidades) • [⚡ Início Rápido](#-início-rápido-no-windows) • [🏗️ Arquitetura](#%EF%B8%8F-arquitetura-do-projeto) • [🔒 Privacidade & Segurança](#-privacidade--segurança)

</div>

---

## 📖 Sobre o Projeto

O **Prisma Converter** é um aplicativo desktop local e suíte universal para **conversão de arquivos**, **manipulação avançada de PDFs**, **edição e processamento de áudio e vídeo**, **download de mídia por link** e **criptografia de dados**.

Ao contrário de serviços online comuns, o Prisma opera de forma **100% local no seu computador**:
* 🛡️ **Privacidade:** Seus arquivos não saem da sua máquina. A única exceção é opcional e só acontece se você autorizar (transcrição pelo Google quando a IA local falha) — veja [Privacidade & Segurança](#-privacidade--segurança).
* ⚡ **Sem Limite de Upload:** Processamento local sem limites de tamanho de arquivo (`MAX_MB = 0`).
* 🪟 **Janela Nativa de Aplicativo:** Executa em modo janela independente (*App Mode*), sem abas ou barra de URL do navegador.

---

## ✨ Funcionalidades

### 🔄 Conversor Universal de Documentos
* **Documentos & Planilhas:** `PDF ↔ DOCX, XLSX, CSV, PPTX, PNG, JPG`
* **Apresentações:** `PPT, PPTX → PDF, DOCX, PNG, JPG`
* **Estruturas de Dados:** `JSON ↔ CSV, XLSX, PDF`
* **Imagens:** `HEIC, WEBP, PNG, JPG → PDF, PNG, JPG`

### 🎵 Ferramentas de Áudio
* **Conversão de Áudio:** `MP3, WAV, FLAC, AAC, OGG, M4A` com ajuste de bitrate e canais.
* **Corte & Aparo:** Definição de início e fim com precisão para extrair trechos.
* **Ajustes:** Normalização de volume e controle de qualidade.
* **Auto-configuração de FFmpeg:** Pronto para uso sem complicações de PATH (`static-ffmpeg`).

### 🎬 Ferramentas de Vídeo & Download
* **Conversão de Vídeo:** `MP4, MKV, AVI, MOV, WEBM` com controle de resolução e codecs.
* **Compressão de Vídeo:** Redução do tamanho mantendo alta fidelidade visual.
* **Corte & Extração:** Corte de trechos e extração da trilha sonora para MP3/WAV.
* **Download por Link:** Download de vídeos e áudios a partir de URLs da internet via `yt-dlp`.

### 🛠️ Ferramentas Avançadas de PDF & Utilitários
| Categoria | Funcionalidades |
|---|---|
| 📄 **PDFs** | Mesclar múltiplos PDFs, Dividir por páginas, Proteger/Desproteger com senha, Comprimir e Aplicar Marca d'Água |
| 🖼️ **Imagens** | Extração de mídia em lote de PDFs, Gerador/Leitor de QR Code e Extrator de Paleta de Cores |
| 🔒 **Segurança** | Criptografia autenticada AES-256-GCM, Hashes de verificação (MD5, SHA1, SHA256) e criação de ZIP protegido por senha |
| 📁 **Utilitários** | Renomeação inteligente em lote e Mesclagem de planilhas Excel/CSV |

### 🎨 Design Moderno & Personalização
* **Temas Customizáveis:** Modo Escuro e Modo Claro com **10 cores simétricas** em pares.
* **Sidebar Unificada:** Acesso direto a todas as 6 seções (Início, Conversor, Ferramentas Avançadas, Áudio, Vídeo e Histórico).

---

## 📥 Instalar no Windows (sem precisar de Python)

Baixe um dos instaladores na [página de Releases](https://github.com/GuGoulart/Prisma-Converter/releases/latest):

| Instalador | Tamanho | Quando escolher |
|---|---|---|
| [**Prisma-Setup-Leve.exe**](https://github.com/GuGoulart/Prisma-Converter/releases/latest/download/Prisma-Setup-Leve.exe) | menor | Tem internet boa. Se quiser, o próprio instalador baixa o LibreOffice (~350 MB) do site oficial. |
| [**Prisma-Setup-Completo.exe**](https://github.com/GuGoulart/Prisma-Converter/releases/latest/download/Prisma-Setup-Completo.exe) | maior | Instalação offline: o LibreOffice já vem dentro. |

O LibreOffice só é usado para converter **Word/Excel/PowerPoint → PDF/imagem**. Todas as outras ferramentas funcionam sem ele, e quem tem Microsoft Office pode pular essa parte. O FFmpeg já vem embutido nos dois instaladores.

> **Antes de executar, confira se o instalador é o original.** Ele ainda não tem assinatura digital, então o Windows pode mostrar "O Windows protegeu o computador". Esse aviso não diz se o arquivo foi adulterado, mas o SHA-256 diz:
>
> 1. Baixe só pelos links acima (página oficial de Releases).
> 2. No PowerShell, na pasta do download: `Get-FileHash .\Prisma-Setup-Leve.exe -Algorithm SHA256`
> 3. Compare com o valor do `SHA256SUMS.txt` da mesma release. Se for diferente, **não execute**.
> 4. (Opcional) Com o GitHub CLI: `gh attestation verify .\Prisma-Setup-Leve.exe -R GuGoulart/Prisma-Converter` prova que o arquivo foi gerado por este repositório.
>
> Só depois disso clique em **Mais informações → Executar assim mesmo**.

O Prisma abre numa janela própria e se encerra sozinho alguns minutos depois que você fecha todas as janelas dele. Os arquivos temporários e o log ficam em `%LOCALAPPDATA%\Prisma`.

### Gerar uma nova versão (desenvolvedor)

```bash
git tag v1.0.0
git push origin v1.0.0
```

O GitHub Actions ([release-windows.yml](.github/workflows/release-windows.yml)) roda os testes, gera os dois instaladores e publica a release. Para gerar localmente: `powershell -ExecutionPolicy Bypass -File packaging\windows\build.ps1 -Version 1.0.0`. Requer Python 3.12, `pip install -r requirements.txt` (versões travadas com hash; para atualizar, edite o `requirements.in` e veja as instruções no topo dele), `pip install pyinstaller` e Inno Setup 6.

---

## 📱 App para Android

Baixe o [**Prisma-Android.apk**](https://github.com/GuGoulart/Prisma-Converter/releases/latest/download/Prisma-Android.apk) no celular e abra o arquivo. Como o app não está na Play Store, o Android pede para permitir "instalar apps desta fonte".

São as mesmas ferramentas da versão web, com todo o processamento feito no próprio celular. Os resultados abrem a tela "Compartilhar" do Android (salvar em Arquivos, Drive, WhatsApp...). Word/Excel/PowerPoint → PDF e baixar por link continuam só no app Windows.

Para gerar o APK: `cd web && npm ci && cd ../mobile && npm ci && npm run build && npx cap sync android && cd android && ./gradlew assembleDebug` (requer Node 24, Python 3, JDK 21 e Android SDK). Nas releases o GitHub Actions ([release-android.yml](.github/workflows/release-android.yml)) faz isso sozinho.

---

## ⚡ Rodar a partir do código-fonte

### 1-Clique com Atalho na Área de Trabalho

1. Clone o repositório ou baixe os arquivos:
   ```bash
   git clone https://github.com/GuGoulart/Prisma-Converter.git
   cd Prisma-Converter
   ```

2. Instale as dependências uma única vez:
   ```bash
   pip install -r requirements.txt
   ```

3. Dê **dois cliques em `Prisma.bat`**:
   * O sistema criará automaticamente o atalho **"Prisma Converter"** na sua Área de Trabalho com o ícone personalizado.
   * O aplicativo iniciará em segundo plano e abrirá em uma janela nativa dedicada.
   * Se o app já estiver aberto e você clicar novamente no atalho, ele focará na janela existente sem conflito de portas.

### Central de Controle (`Prisma.bat`)

O arquivo `Prisma.bat` oferece um menu prático:
* `[1] Iniciar Prisma Converter`: Inicialização silenciosa da janela do aplicativo.
* `[2] Encerrar Servidor Local`: Libera a porta e encerra os processos em segundo plano.
* `[3] Criar/Atualizar Atalho`: Recria o atalho na sua Área de Trabalho.

### Execução Direta via Terminal
```bash
python app.py
```
O aplicativo abrirá diretamente em modo janela (`http://127.0.0.1:5000`).

---

## 🏗️ Arquitetura do Projeto

```text
Prisma-Converter/
├── app.py                      # Ponto de entrada do aplicativo local desktop
├── Prisma.bat                  # Central de controle e inicializador 1-clique
├── requirements.txt            # Dependências Python locais
├── core/                       # Motores de processamento e segurança
│   ├── converter.py            # Conversor universal de documentos e imagens
│   ├── pdf_tools.py            # Manipulação de PDFs via PyMuPDF
│   ├── audio_processor.py      # Processamento, conversão e corte de áudio
│   ├── video_processor.py      # Processamento e compressão de vídeo via FFmpeg
│   ├── video_downloader.py     # Motor de download por link via yt-dlp
│   ├── desktop.py              # Ambiente do app instalado (.exe): pastas, log, FFmpeg
│   ├── security.py             # Validação CSRF, sanitização e criptografia
│   ├── cleanup.py              # Expurgo automático de arquivos temporários
│   └── utils.py                # Utilitários de sistema e arquivos
├── routes/                     # API (Flask Blueprints) — a mesma que a versão web imita
├── templates/app.html          # Frontend (página única) — usado pelo app E pela web
├── static/app/                 # app.js + app.css do frontend
├── web/                        # Versão web: motor em JavaScript + build do site estático
├── packaging/windows/          # Instaladores Windows (PyInstaller + Inno Setup)
├── tests/                      # Testes do app Windows
└── scripts/                    # Scripts de automação desktop
    └── criar_atalho.ps1        # Gerador do atalho na Área de Trabalho
```

---

## 🔒 Privacidade & Segurança

**Seus arquivos não saem do seu computador** (ou do seu navegador, na versão web). O que acessa a internet, e por quê:

| O quê | Quando | O que é enviado |
|---|---|---|
| Modelo de IA da transcrição (Whisper) | Só na 1ª transcrição, depois fica em cache | Nada seu: só o download do modelo (Hugging Face) |
| Transcrição pelo Google | **Só se você marcar** "Se a IA local falhar, enviar o áudio para o Google" | O áudio, em trechos |
| Baixar vídeo por link | Quando você usa essa ferramenta | A URL que você colou |
| Versão web: motores de áudio/vídeo e da transcrição | 1º uso | Nada seu: download do código (jsDelivr), conferido por SHA-256 |

Proteções principais:

* 🛡️ **Arquivos de terceiros:** o Office é aberto com macros bloqueadas e somente leitura; links externos perigosos (template remoto, OLE, imagens remotas) são removidos de DOCX/XLSX/PPTX antes de abrir; zip bombs são recusadas; o LibreOffice roda num perfil isolado por conversão; planilhas geradas nunca contêm fórmulas vindas dos dados; o FFmpeg só lê arquivos locais.
* 🔐 **Criptografia de arquivos:** AES-256-GCM autenticado (alteração ou senha errada são detectadas). Arquivos `.enc` antigos continuam abrindo.
* 🌐 **Servidor local:** só responde em `127.0.0.1`, recusa outros sites (Host/Origin + token CSRF) e envia Content-Security-Policy.
* 📦 **Cadeia de suprimentos:** dependências Python travadas com hash e auditadas (pip-audit), npm audit e bandit no CI, FFmpeg/LibreOffice do instalador conferidos pelo SHA-256 oficial, actions do GitHub fixadas por commit e atestado de proveniência nas releases.
* 🗑️ **Limpeza automática:** os temporários são sobrescritos com zeros e apagados. Em SSDs e pastas sincronizadas na nuvem a sobrescrita não garante que os dados fiquem irrecuperáveis.
* 🗂️ **Histórico na versão web:** se você escolher guardar os arquivos (1 h, 24 h ou "Nunca"), eles ficam no navegador sem senha; qualquer pessoa com acesso a esse perfil do computador pode abri-los.

---

## 📜 Licença

Distribuído sob a licença **GNU General Public License v3.0 (GPLv3)**.  
Veja o arquivo [LICENSE](LICENSE) para mais detalhes.
