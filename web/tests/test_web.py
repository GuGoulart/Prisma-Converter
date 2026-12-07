"""
Testes de ponta a ponta da versão web (web/dist) num Chromium real (Playwright).

    cd web && npm run build && python -m pytest -q tests

Precisa de internet (o FFmpeg e o MuPDF vêm do jsDelivr) e do FFmpeg local só para
gerar os arquivos de teste.
"""
import base64
import functools
import http.server
import io
import os
import re
import shutil
import subprocess
import tempfile
import threading
import zipfile

import pytest

playwright = pytest.importorskip("playwright.sync_api")

DIST = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "dist")
PORTA = 8765
# PRISMA_WEB_URL=http://127.0.0.1:8080 roda os mesmos testes contra outro servidor
# (por exemplo o contêiner Docker do site) em vez do servidor de teste local
EXTERNO = os.environ.get("PRISMA_WEB_URL", "").rstrip("/")
BASE = EXTERNO or f"http://127.0.0.1:{PORTA}"


# ── Servidor estático + arquivos de teste ─────────────────────────────────────
@pytest.fixture(scope="session")
def servidor():
    if EXTERNO:
        yield EXTERNO
        return
    if not os.path.isfile(os.path.join(DIST, "engine", "api.js")):
        pytest.skip("Rode 'npm run build' antes")

    # Aplica os mesmos cabeçalhos do Cloudflare (dist/_headers), inclusive a CSP
    regras, atual = [], None
    with open(os.path.join(DIST, "_headers"), encoding="utf-8") as f:
        for linha in f:
            if not linha.strip():
                continue
            if not linha[0].isspace():
                atual = (linha.strip().rstrip("*"), []); regras.append(atual)
            else:
                k, v = linha.strip().split(":", 1); atual[1].append((k.strip(), v.strip()))

    class Handler(http.server.SimpleHTTPRequestHandler):
        extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript",
                          ".mjs": "text/javascript", ".wasm": "application/wasm"}

        def end_headers(self):
            for prefixo, cabecalhos in regras:
                if self.path.startswith(prefixo):
                    for k, v in cabecalhos:
                        self.send_header(k, v)
            super().end_headers()

        def log_message(self, *a):
            pass

    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", PORTA), functools.partial(Handler, directory=DIST))
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    yield BASE
    httpd.shutdown()


@pytest.fixture(scope="session")
def arquivos():
    d = tempfile.mkdtemp(prefix="prisma_web_")
    if shutil.which("ffmpeg"):
        run = lambda *a: subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *a], check=True)
        run("-f", "lavfi", "-i", "sine=frequency=440:duration=3", os.path.join(d, "tom.wav"))
        run("-f", "lavfi", "-i", "testsrc=duration=2:size=320x240:rate=10", "-f", "lavfi", "-i", "sine=duration=2",
            "-shortest", "-pix_fmt", "yuv420p", os.path.join(d, "clip.mp4"))
    import fitz
    doc = fitz.open()
    for i in range(3):
        doc.new_page().insert_text((72, 72), f"Nome  Idade\nAna   30\nPagina {i + 1}")
    doc.save(os.path.join(d, "doc.pdf"))
    from PIL import Image
    Image.new("RGB", (64, 48), (200, 30, 30)).save(os.path.join(d, "img.png"))
    with open(os.path.join(d, "dados.csv"), "w", encoding="utf-8") as f:
        f.write("nome;idade;cidade\nAna;30;São Paulo\nBia;25;Brasília\n")
    yield d
    shutil.rmtree(d, ignore_errors=True)


@pytest.fixture(scope="session")
def navegador():
    with playwright.sync_playwright() as p:
        b = p.chromium.launch()
        yield b
        b.close()


@pytest.fixture
def pagina(navegador, servidor):
    ctx = navegador.new_context(accept_downloads=True, locale="pt-BR")   # sem escolha, o app segue o idioma do navegador
    pg = ctx.new_page()
    erros = []
    pg.on("pageerror", lambda e: erros.append(str(e)))
    # Qualquer bloqueio da Content-Security-Policy conta como erro
    pg.on("console", lambda m: erros.append("CSP: " + m.text) if "Content Security Policy" in m.text else None)
    pg.on("request", lambda r: erros.append(f"POST escapou para o servidor: {r.url}") if r.method == "POST" else None)
    pg.erros = erros
    yield pg
    ctx.close()


# ── Helper: chama a API local do motor com arquivos reais ─────────────────────
JS_CHAMAR = """
async ([url, campos]) => {
    const fd = new FormData();
    for (const [k, v] of campos) {
        if (v && v.b64) {
            const bin = Uint8Array.from(atob(v.b64), c => c.charCodeAt(0));
            fd.append(k, new File([bin], v.nome));
        } else fd.append(k, v);
    }
    const r = await fetch(url, { method: "POST", body: fd });
    const tipo = r.headers.get("Content-Type") || "";
    if (tipo.includes("json")) {
        const j = await r.json();
        let tamanho = null;
        if (j.url_download) tamanho = (await (await fetch(j.url_download)).blob()).size;
        return { status: r.status, json: j, tamanho };
    }
    const b = await r.blob();
    const bytes = new Uint8Array(await b.arrayBuffer());
    let s = ""; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return { status: r.status, disp: r.headers.get("Content-Disposition"), b64: btoa(s), tamanho: b.size };
}
"""


def arq(d, nome, enviar_como=None):
    with open(os.path.join(d, nome), "rb") as f:
        return {"b64": base64.b64encode(f.read()).decode(), "nome": enviar_como or nome}


def chamar(pg, url, campos):
    return pg.evaluate(JS_CHAMAR, [url, [[k, v] for k, v in campos]])


def abrir(pg, caminho="/"):
    pg.goto(BASE + caminho)
    pg.wait_for_function("window.PrismaWeb !== undefined", timeout=30000)


# ── Áudio e vídeo (ffmpeg.wasm) ───────────────────────────────────────────────
@pytest.mark.skipif(not shutil.which("ffmpeg"), reason="FFmpeg local necessário para gerar os arquivos")
def test_audio(pagina, arquivos):
    abrir(pagina, "/#audio")
    for fmt in ["mp3", "wav", "ogg", "flac", "m4a", "opus", "aac"]:
        r = chamar(pagina, "/api/converter", [("arquivo", arq(arquivos, "tom.wav")), ("formato", fmt), ("canais", "1"), ("sample_rate", "48000")])
        assert r["status"] == 200 and r["json"]["ok"] and r["tamanho"] > 0, (fmt, r)
        assert r["json"]["nome_download"] == f"tom.{fmt}"
    casos = [("/api/cortar", [("inicio", "0:01"), ("fim", "")]), ("/api/cortar", [("inicio", "0"), ("fim", "0:02")]),
             ("/api/volume", [("ajuste", "+6")]), ("/api/volume", [("ajuste", "normalizar")]),
             ("/api/velocidade", [("fator", "1.5")]), ("/api/inverter", [])]
    for url, extra in casos:
        r = chamar(pagina, url, [("arquivo", arq(arquivos, "tom.wav")), *extra])
        assert r["status"] == 200 and r["tamanho"] > 0, (url, extra, r)
    r = chamar(pagina, "/api/juntar", [("arquivos", arq(arquivos, "tom.wav")), ("arquivos", arq(arquivos, "tom.wav", "b.wav")), ("formato", "mp3")])
    assert r["status"] == 200 and r["tamanho"] > 0, r
    r = chamar(pagina, "/api/duracao", [("arquivo", arq(arquivos, "tom.wav"))])
    assert abs(r["json"]["duracao_s"] - 3) < 0.2, r
    assert chamar(pagina, "/api/volume", [("arquivo", arq(arquivos, "tom.wav")), ("ajuste", "+99")])["status"] == 400
    assert not pagina.erros, pagina.erros


@pytest.mark.skipif(not shutil.which("ffmpeg"), reason="FFmpeg local necessário para gerar os arquivos")
def test_video(pagina, arquivos):
    abrir(pagina, "/#video")
    casos = [("/api/video/mp4-para-mp3", []), ("/api/video/mp4-para-gif", [("duracao", "1")]),
             ("/api/video/converter", [("formato", "mkv")]), ("/api/video/converter", [("formato", "webm")]),
             ("/api/video/compressor", [("nivel", "whatsapp")]), ("/api/video/remover-audio", []),
             ("/api/video/capturar-foto", [("tempo", "1")])]
    for url, extra in casos:
        r = chamar(pagina, url, [("arquivo", arq(arquivos, "clip.mp4")), *extra])
        assert r["status"] == 200 and r["tamanho"] > 0, (url, extra, r)
    r = chamar(pagina, "/api/video/baixar-link", [("url", "https://youtube.com/watch?v=x")])
    assert r["status"] == 400 and "Windows" in r["json"]["erro"]


# ── PDF (MuPDF wasm) ──────────────────────────────────────────────────────────
def _pdf(r):
    import fitz
    assert r["status"] == 200, r
    return fitz.open(stream=base64.b64decode(r["b64"]), filetype="pdf")


def _zip(r):
    assert r["status"] == 200, r
    return zipfile.ZipFile(io.BytesIO(base64.b64decode(r["b64"])))


def test_pdf(pagina, arquivos):
    abrir(pagina)
    pdf = lambda nome="doc.pdf": ("arquivo", arq(arquivos, "doc.pdf", nome))
    assert _pdf(chamar(pagina, "/api/pdf/mesclar", [("arquivos", arq(arquivos, "doc.pdf")), ("arquivos", arq(arquivos, "doc.pdf"))])).page_count == 6
    assert len(_zip(chamar(pagina, "/api/pdf/dividir", [pdf(), ("modo", "individual")])).namelist()) == 3
    assert len(_zip(chamar(pagina, "/api/pdf/dividir", [pdf(), ("modo", "custom"), ("parametro", "1-2, 3")])).namelist()) == 2
    protegido = chamar(pagina, "/api/pdf/proteger", [pdf(), ("senha", "123")])
    import fitz
    doc = fitz.open(stream=base64.b64decode(protegido["b64"]), filetype="pdf")
    assert doc.needs_pass and doc.authenticate("123")
    # desproteger com o PDF protegido
    r = pagina.evaluate("""async (b64) => {
        const fd = new FormData();
        fd.append("arquivo", new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], "p.pdf"));
        fd.append("senha", "123");
        const r = await fetch("/api/pdf/desproteger", { method: "POST", body: fd });
        const errada = new FormData(); errada.append("arquivo", fd.get("arquivo")); errada.append("senha", "x");
        const r2 = await fetch("/api/pdf/desproteger", { method: "POST", body: errada });
        return [r.status, r2.status, (await r2.json()).erro];
    }""", protegido["b64"])
    assert r[0] == 200 and r[1] == 400 and "incorreta" in r[2], r
    assert _pdf(chamar(pagina, "/api/pdf/comprimir", [pdf(), ("nivel", "alta")])).page_count == 3
    marcado = _pdf(chamar(pagina, "/api/pdf/marca-dagua", [pdf(), ("texto", "CONFIDENCIAL ção")]))
    assert "CONFIDENCIAL" in marcado[0].get_text()
    manip = _pdf(chamar(pagina, "/api/pdf/manipular-paginas", [pdf(), ("remover", "2"), ("rotacionar", "1:90")]))
    assert manip.page_count == 2 and manip[0].rotation == 90
    assert chamar(pagina, "/api/pdf/extrair-imagens", [pdf()])["status"] == 400  # PDF de teste não tem imagens
    assert not pagina.erros, pagina.erros


# ── Arquivos, QR, paleta, hash, criptografia ─────────────────────────────────
def test_utilitarios(pagina, arquivos):
    abrir(pagina)
    img = lambda: ("arquivo", arq(arquivos, "img.png"))
    assert "img.png" in _zip(chamar(pagina, "/api/file/comprimir", [("arquivos", arq(arquivos, "img.png")), ("formato", "zip")])).namelist()
    r = chamar(pagina, "/api/file/comprimir", [("arquivos", arq(arquivos, "img.png")), ("formato", "tar.gz")])
    import tarfile
    assert tarfile.open(fileobj=io.BytesIO(base64.b64decode(r["b64"])), mode="r:gz").getnames() == ["img.png"]
    zs = _zip(chamar(pagina, "/api/file/zip-senha", [("arquivos", arq(arquivos, "img.png")), ("senha", "abc")]))
    assert zs.infolist()[0].flag_bits & 0x1  # criptografado
    r = chamar(pagina, "/api/file/renomear-lote", [("arquivos", arq(arquivos, "img.png")), ("arquivos", arq(arquivos, "img.png")), ("padrao", "foto_{n}")])
    assert _zip(r).namelist() == ["foto_001.png", "foto_002.png"]
    h = chamar(pagina, "/api/file/hash", [img()])["json"]
    import hashlib
    with open(os.path.join(arquivos, "img.png"), "rb") as f:
        dados = f.read()
    assert h["md5"] == hashlib.md5(dados).hexdigest() and h["sha256"] == hashlib.sha256(dados).hexdigest()
    qr = chamar(pagina, "/api/qr/gerar", [("texto", "https://prisma.exemplo")])
    lido = pagina.evaluate("""async (b64) => {
        const fd = new FormData(); fd.append("arquivo", new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], "qr.png"));
        return (await (await fetch("/api/qr/ler", { method: "POST", body: fd })).json());
    }""", qr["b64"])
    assert lido["codigos"][0]["dados"] == "https://prisma.exemplo", lido
    paleta = chamar(pagina, "/api/img/paleta", [img(), ("n_cores", "3")])["json"]["paleta"]
    assert paleta[0]["hex"] == "#c81e1e", paleta
    r = chamar(pagina, "/api/data/mesclar-planilhas", [("arquivos", arq(arquivos, "dados.csv")), ("arquivos", arq(arquivos, "dados.csv")), ("formato", "csv")])
    linhas = base64.b64decode(r["b64"]).decode("utf-8-sig").strip().splitlines()
    assert linhas[0] == "nome,idade,cidade" and len(linhas) == 5, linhas


def test_criptografia_compativel_com_app_windows(pagina, arquivos):
    """Um .enc criado na web abre no app Windows (core/file_tools.py) e vice-versa."""
    import sys
    sys.path.insert(0, os.path.dirname(os.path.dirname(DIST)))
    from core.file_tools import descriptografar_arquivo, criptografar_arquivo
    abrir(pagina)
    r = chamar(pagina, "/api/file/criptografar", [("arquivo", arq(arquivos, "dados.csv")), ("senha", "Senh@123")])
    enc = os.path.join(arquivos, "web.enc")
    with open(enc, "wb") as f:
        f.write(base64.b64decode(r["b64"]))
    saida = os.path.join(arquivos, "volta.csv")
    descriptografar_arquivo(enc, saida, "Senh@123")
    assert open(saida, encoding="utf-8").read().startswith("nome;idade")
    criptografar_arquivo(os.path.join(arquivos, "dados.csv"), os.path.join(arquivos, "py.enc"), "Senh@123")
    r = chamar(pagina, "/api/file/descriptografar", [("arquivo", arq(arquivos, "py.enc")), ("senha", "Senh@123")])
    assert base64.b64decode(r["b64"]).decode().startswith("nome;idade")


def test_criptografia_v2_autenticada(pagina, arquivos):
    """SEC-05: formato v2 (AES-GCM em blocos) igual nos dois lados, adulteração detectada, v1 ainda abre."""
    import sys
    sys.path.insert(0, os.path.dirname(os.path.dirname(DIST)))
    from core import file_tools as ft
    abrir(pagina)
    grande = os.urandom(ft.ENC_BLOCO * 2 + 777)        # vários blocos
    with open(os.path.join(arquivos, "grande.bin"), "wb") as f:
        f.write(grande)
    # web -> Python
    r = chamar(pagina, "/api/file/criptografar", [("arquivo", arq(arquivos, "grande.bin")), ("senha", "s3nha")])
    enc_web = base64.b64decode(r["b64"])
    assert enc_web[:5] == b"PRSM\x02", enc_web[:8]
    with open(os.path.join(arquivos, "web2.enc"), "wb") as f:
        f.write(enc_web)
    ft.descriptografar_arquivo(os.path.join(arquivos, "web2.enc"), os.path.join(arquivos, "web2.out"), "s3nha")
    assert open(os.path.join(arquivos, "web2.out"), "rb").read() == grande
    # Python -> web
    ft.criptografar_arquivo(os.path.join(arquivos, "grande.bin"), os.path.join(arquivos, "py2.enc"), "s3nha")
    r = chamar(pagina, "/api/file/descriptografar", [("arquivo", arq(arquivos, "py2.enc")), ("senha", "s3nha")])
    assert r["status"] == 200 and base64.b64decode(r["b64"]) == grande
    # 1 byte alterado no meio do 2º bloco -> erro, sem devolver nada
    ruim = bytearray(open(os.path.join(arquivos, "py2.enc"), "rb").read())
    ruim[32 + ft.ENC_BLOCO + 16 + 500] ^= 1
    with open(os.path.join(arquivos, "ruim.enc"), "wb") as f:
        f.write(ruim)
    r = chamar(pagina, "/api/file/descriptografar", [("arquivo", arq(arquivos, "ruim.enc")), ("senha", "s3nha")])
    assert r["status"] == 400 and "adulterado" in r["json"]["erro"], r
    # formato antigo (v1, AES-CBC) continua abrindo na web
    from cryptography.hazmat.primitives import padding
    from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes
    salt, iv = os.urandom(16), os.urandom(16)
    pad = padding.PKCS7(128).padder()
    e = Cipher(algorithms.AES(ft._derivar_chave("s3nha", salt, 480000)), modes.CBC(iv)).encryptor()
    with open(os.path.join(arquivos, "v1.enc"), "wb") as f:
        f.write(salt + iv + e.update(pad.update(b"formato antigo") + pad.finalize()) + e.finalize())
    r = chamar(pagina, "/api/file/descriptografar", [("arquivo", arq(arquivos, "v1.enc")), ("senha", "s3nha")])
    assert base64.b64decode(r["b64"]) == b"formato antigo", r
    assert not pagina.erros, pagina.erros


def test_csv_sem_formula(pagina, arquivos):
    """SEC-03: CSV gerado na web neutraliza fórmulas (números negativos ficam)."""
    abrir(pagina)
    with open(os.path.join(arquivos, "formula.json"), "w", encoding="utf-8") as f:
        f.write('[{"a": "=HYPERLINK(\\"http://evil.example\\")", "b": "-5"}]')
    r = chamar(pagina, "/api/converter/arquivo", [("arquivo", arq(arquivos, "formula.json")), ("destino", "csv")])
    job = r["json"]["job_id"]
    st = pagina.evaluate("async (id) => (await (await fetch('/api/converter/status/' + id)).json())", job)
    for _ in range(60):
        if st.get("concluido"):
            break
        pagina.wait_for_timeout(250)
        st = pagina.evaluate("async (id) => (await (await fetch('/api/converter/status/' + id)).json())", job)
    texto = pagina.evaluate("async (u) => await (await fetch(u)).text()", st["download_url"])
    linhas = texto.lstrip("﻿").splitlines()
    assert linhas[1].startswith("\"'=HYPERLINK") and linhas[1].endswith(",-5"), linhas


# ── Interface do app (o mesmo frontend do app Windows), como um usuário ─────
def _baixar_resultado(pagina):
    with pagina.expect_download(timeout=60000) as dl:
        pagina.click(".done [data-dl]")
    return dl.value


def test_conversor_interface(pagina, arquivos):
    abrir(pagina, "/#converter")
    pagina.set_input_files("#convDrop input", os.path.join(arquivos, "dados.csv"))
    alvos = pagina.eval_on_selector_all("[data-target]", "els => els.map(e => e.dataset.target)")
    assert alvos == ["xlsx", "pdf", "png", "jpg", "docx", "pptx", "json", "webp"]
    for destino, nome in [("xlsx", "dados.xlsx"), ("pdf", "dados.pdf"), ("png", "dados_PNGs.zip"), ("pptx", "dados.pptx")]:
        pagina.click(f'[data-target="{destino}"]')
        if destino == "pdf":
            pagina.click('[data-orient] button:has-text("Paisagem")')
        pagina.click("#convGo")
        pagina.wait_for_selector(".done", timeout=60000)
        assert _baixar_resultado(pagina).suggested_filename == nome
    # PDF → texto
    pagina.set_input_files("#convDrop input", os.path.join(arquivos, "doc.pdf"))
    pagina.click('[data-target="txt"]'); pagina.click("#convGo")
    pagina.wait_for_selector(".done", timeout=60000)
    assert _baixar_resultado(pagina).suggested_filename == "doc.txt"
    # DOCX: explica que precisa do app Windows
    with open(os.path.join(arquivos, "x.docx"), "wb") as f:
        f.write(b"PK")
    pagina.set_input_files("#convDrop input", os.path.join(arquivos, "x.docx"))
    assert "Windows" in pagina.inner_text(".err")
    assert not pagina.erros, pagina.erros


def test_ferramenta_pdf_e_historico(pagina, arquivos):
    abrir(pagina, "/#pdf")
    pagina.click('[data-tool="marca"]')
    pagina.set_input_files("#toolDrop input", os.path.join(arquivos, "doc.pdf"))
    pagina.fill('input[data-f="Texto"]', "RASCUNHO")
    pagina.click("#toolGo")
    pagina.wait_for_selector(".done", timeout=60000)
    assert _baixar_resultado(pagina).suggested_filename == "Prisma_Marcado.pdf"
    # Erro do motor aparece na tela (senha vazia não chega a ir; PDF inválido sim)
    pagina.click('[data-tool="comprimir"]')
    pagina.set_input_files("#toolDrop input", os.path.join(arquivos, "img.png"))
    pagina.click("#toolGo")
    assert "PDF válido" in pagina.wait_for_selector(".fail").inner_text()   # cartão de erro com a mensagem real
    # Histórico tem o arquivo gerado e baixa de novo
    pagina.click('a[href="#historico"]')
    pagina.wait_for_selector('main h1:has-text("Histórico")')
    assert "Prisma_Marcado.pdf" in pagina.inner_text("main")
    assert _baixar_resultado_hist(pagina) == "Prisma_Marcado.pdf"
    assert not pagina.erros, pagina.erros


def _baixar_resultado_hist(pagina):
    with pagina.expect_download(timeout=30000) as dl:
        pagina.click("table [data-dl]")
    return dl.value.suggested_filename


@pytest.mark.skipif(not shutil.which("ffmpeg"), reason="FFmpeg local necessário para gerar os arquivos")
def test_ferramenta_audio_interface(pagina, arquivos):
    abrir(pagina, "/#audio")
    pagina.set_input_files("#toolDrop input", os.path.join(arquivos, "tom.wav"))
    pagina.click('[data-seg="Formato"] button:has-text("OGG")')
    pagina.click("#toolGo")
    pagina.wait_for_selector(".done", timeout=90000)
    assert _baixar_resultado(pagina).suggested_filename == "tom.ogg"
    assert not pagina.erros, pagina.erros


def test_paginas_abrem_sem_erros(pagina):
    for secao in ["inicio", "converter", "pdf", "arquivos", "imagem", "audio", "video", "historico"]:
        pagina.goto(f"{BASE}/#{secao}")
        pagina.wait_for_function("window.PrismaWeb !== undefined", timeout=30000)
        assert pagina.locator("main h1").count() >= 1, secao
    assert not pagina.erros, pagina.erros
    pagina.goto(BASE + "/")
    links = pagina.eval_on_selector_all("#lp-dl a[href$='.exe']", "els => els.map(e => e.href)")
    assert links == ["https://github.com/GuGoulart/Prisma-Converter/releases/latest/download/Prisma-Setup-Leve.exe",
                     "https://github.com/GuGoulart/Prisma-Converter/releases/latest/download/Prisma-Setup-Completo.exe"]
    pagina.goto(BASE + "/#video")
    pagina.click('[data-tool="link"]')
    assert "Windows" in pagina.inner_text(".aviso")


@pytest.mark.skipif(os.name != "nt", reason="usa a voz sintetizada do Windows para gerar a fala de teste")
@pytest.mark.skipif(not shutil.which("powershell"), reason="A fala de teste é sintetizada com o Windows (System.Speech)")
def test_transcricao_whisper(pagina, arquivos):
    """Whisper (modelo tiny, ~40 MB da Hugging Face) transcreve uma fala sintetizada."""
    wav = os.path.join(arquivos, "fala.wav")
    script = (f"Add-Type -AssemblyName System.Speech; $s=New-Object System.Speech.Synthesis.SpeechSynthesizer; "
              f"$s.SetOutputToWaveFile('{wav}'); $s.Speak('Hello, this is a test of the Prisma transcription tool.'); $s.Dispose()")
    subprocess.run(["powershell", "-NoProfile", "-Command", script], check=True)
    abrir(pagina, "/#audio")
    r = chamar(pagina, "/api/transcrever", [("arquivo", arq(arquivos, "fala.wav")), ("modelo", "tiny"), ("idioma", "en"), ("formato", "srt")])
    assert r["status"] == 200, r
    assert "transcription" in r["json"]["texto"].lower(), r["json"]["texto"]
    assert r["json"]["nome_download"] == "transcricao_fala.srt"


# ── SEC-08: código da CDN só roda se o SHA-256 bater ─────────────────────────
def test_csp_ativa(pagina):
    r = pagina.goto(BASE + "/")
    csp = r.headers.get("content-security-policy", "")
    assert "script-src 'self'" in csp and "object-src 'none'" in csp, csp


@pytest.mark.skipif(not shutil.which("ffmpeg"), reason="FFmpeg local necessário para gerar os arquivos")
def test_cdn_adulterada_e_recusada(pagina, arquivos):
    """Se a CDN entregar um ffmpeg-core.js diferente do esperado, o Prisma não o executa."""
    def adulterar(route):
        resp = route.fetch()
        route.fulfill(response=resp, body=resp.body() + b";globalThis.__adulterado = 1;")
    pagina.route("**/ffmpeg-core.js", adulterar)
    abrir(pagina, "/#audio")
    r = chamar(pagina, "/api/converter", [("arquivo", arq(arquivos, "tom.wav")), ("formato", "mp3")])
    assert r["status"] == 503 and "integridade" in r["json"]["erro"], r
    assert not pagina.evaluate("globalThis.__adulterado === 1")


def test_mupdf_vem_do_proprio_site(pagina, arquivos):
    urls = []
    pagina.on("request", lambda req: urls.append(req.url))
    abrir(pagina)
    r = chamar(pagina, "/api/pdf/comprimir", [("arquivo", arq(arquivos, "doc.pdf")), ("nivel", "media")])
    assert r["status"] == 200, r
    assert any(u.endswith("/vendor/mupdf/mupdf-wasm.wasm") for u in urls)
    assert not any("cdn.jsdelivr.net/npm/mupdf" in u for u in urls)
    assert not pagina.erros, pagina.erros


def test_aviso_historico_salvo(pagina, arquivos):
    """SEC-22: ao guardar o histórico, a tela avisa que os arquivos ficam sem senha no navegador."""
    abrir(pagina, "/#converter")
    pagina.set_input_files("#convDrop input", os.path.join(arquivos, "dados.csv"))
    pagina.click('[data-target="json"]')
    pagina.click("#convGo")
    pagina.wait_for_selector(".done", timeout=60000)
    pagina.goto(BASE + "/#historico")
    pagina.wait_for_selector("#pol")
    assert "somem quando você fecha" in pagina.inner_text("#polAviso")
    pagina.select_option("#pol", "Nunca")
    assert "sem senha" in pagina.inner_text("#polAviso")
    assert not pagina.erros, pagina.erros


@pytest.mark.skipif(not shutil.which("ffmpeg"), reason="FFmpeg local necessário para gerar os arquivos")
def test_progresso_com_porcentagem(pagina, arquivos):
    """Downloads do motor e o processamento mostram a porcentagem na barra."""
    abrir(pagina, "/#audio")
    pagina.evaluate("""() => { window.__textos = [];
        new MutationObserver(() => document.querySelectorAll('.prog').forEach(p => window.__textos.push((p.querySelector('.prow span')?.textContent || '') + ' ' + (p.querySelector('.pct')?.textContent || ''))))
          .observe(document.body, { subtree: true, childList: true, characterData: true }); }""")
    pagina.set_input_files("#toolDrop input", os.path.join(arquivos, "tom.wav"))
    pagina.click("#toolGo")
    pagina.wait_for_selector(".done", timeout=120000)
    textos = pagina.evaluate("window.__textos")
    com_pct = [t for t in textos if re.search(r"\d+%$", t)]
    assert com_pct, textos[-10:]
    assert any("motor de áudio e vídeo" in t for t in com_pct), sorted(set(com_pct))[:10]
    assert not pagina.erros, pagina.erros



# ── Design v3: cartões de erro, cancelar, reordenar, busca, tema e idioma ─────
def test_senha_errada_vira_cartao(pagina, arquivos):
    import fitz
    p = os.path.join(arquivos, "com_senha.pdf")
    d = fitz.open(); d.new_page().insert_text((72, 72), "x")
    d.save(p, encryption=fitz.PDF_ENCRYPT_AES_256, owner_pw="certa", user_pw="certa")
    abrir(pagina, "/#pdf")
    pagina.click('[data-tool="desproteger"]')
    pagina.set_input_files("#toolDrop input", p)
    pagina.fill('input[data-f="Senha atual"]', "errada")
    pagina.click("#toolGo")
    pagina.wait_for_selector(".fail", timeout=60000)
    assert "Senha incorreta" in pagina.inner_text(".fail")
    pagina.click("[data-fixfield]")
    assert pagina.evaluate("document.activeElement.type") == "password"
    assert not pagina.erros, pagina.erros


@pytest.mark.skipif(not shutil.which("ffmpeg"), reason="FFmpeg local necessário para gerar os arquivos")
def test_cancelar(pagina, arquivos):
    abrir(pagina, "/#audio")
    pagina.set_input_files("#toolDrop input", os.path.join(arquivos, "tom.wav"))
    pagina.click("#toolGo")
    pagina.click(".pcancel", timeout=10000)
    assert pagina.inner_text(".cancelled").startswith("Cancelado")
    pagina.wait_for_timeout(3000)            # mesmo que o motor termine depois, nada é gerado
    assert not pagina.query_selector(".done")
    assert not pagina.erros, pagina.erros


def test_reordenar_arquivos(pagina, arquivos):
    abrir(pagina, "/#pdf")
    a, b = os.path.join(arquivos, "a.pdf"), os.path.join(arquivos, "b.pdf")
    import shutil as sh
    sh.copy(os.path.join(arquivos, "doc.pdf"), a); sh.copy(os.path.join(arquivos, "doc.pdf"), b)
    pagina.set_input_files("#toolDrop input", [a, b])
    nomes = lambda: [x.inner_text() for x in pagina.query_selector_all("#srtl li b")]
    assert nomes() == ["a.pdf", "b.pdf"]
    pagina.click('[data-down="0"]')
    assert nomes() == ["b.pdf", "a.pdf"]
    pagina.focus('[data-hdl="1"]'); pagina.keyboard.press("ArrowUp")
    assert nomes() == ["a.pdf", "b.pdf"]


def test_busca_tema_e_idioma(pagina, arquivos):
    abrir(pagina, "/#converter")
    pagina.keyboard.press("Control+k")
    pagina.fill("#ckq", "pdf docx")
    pagina.keyboard.press("Enter")
    assert ".PDF" in pagina.inner_text("#convDrop")      # já espera um PDF para virar DOCX
    pagina.click(".side-foot [data-tpick]")
    pagina.click('[data-theme-set="petroleo"]')
    pagina.click('[data-lang="es"]')
    pagina.reload(); pagina.wait_for_function("window.PrismaWeb !== undefined", timeout=30000)
    assert pagina.evaluate("document.documentElement.dataset.skin") == "petroleo"
    assert pagina.evaluate("document.documentElement.lang") == "es"
    assert "Convertir archivo" in pagina.inner_text("h1")
    assert not pagina.erros, pagina.erros


# ── Ataques por upload: bomba de pixels, zip bomb, metadados (GPS) ───────────
def _png_declarando(lado):
    import struct, zlib
    ch = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xffffffff)
    return (b"\x89PNG\r\n\x1a\n" + ch(b"IHDR", struct.pack(">IIBBBBB", lado, lado, 8, 2, 0, 0, 0))
            + ch(b"IDAT", zlib.compress(b"\x00" * 64)) + ch(b"IEND", b""))


def _b64(dados, nome):
    return {"b64": base64.b64encode(dados).decode(), "nome": nome}


def _resultado_conversao(pagina, r):
    if r["status"] != 200 or not r["json"].get("job_id"):
        return None, r["json"].get("erro")
    job = r["json"]["job_id"]
    for _ in range(240):
        st = pagina.evaluate("async (id) => (await (await fetch('/api/converter/status/' + id)).json())", job)
        if st.get("concluido"):
            break
        pagina.wait_for_timeout(250)
    if st.get("erro"):
        return None, st["erro"]
    b64 = pagina.evaluate("""async (u) => { const b = new Uint8Array(await (await fetch(u)).arrayBuffer());
        let s = ""; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); }""",
                          st["download_url"])
    return base64.b64decode(b64), None


def test_bomba_de_pixels_recusada(pagina):
    abrir(pagina)
    bomba = _b64(_png_declarando(20000), "panorama.png")
    for url, extra in [("/api/qr/ler", []), ("/api/img/paleta", [("n_cores", "5")])]:
        r = chamar(pagina, url, [("arquivo", bomba), *extra])
        assert r["status"] != 200 and "grande demais" in r["json"].get("erro", ""), (url, r)
    dados, erro = _resultado_conversao(pagina, chamar(pagina, "/api/converter/arquivo", [("arquivo", bomba), ("destino", "jpg")]))
    assert dados is None and "grande demais" in erro, erro


def test_zip_bomb_recusada(pagina):
    import zipfile
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("[Content_Types].xml", "<Types/>")
        with z.open("xl/worksheets/sheet1.xml", "w") as f:
            for _ in range(48):
                f.write(b"\x00" * (1 << 20))   # 48 MB que viram ~50 KB
    assert len(b.getvalue()) < 200_000
    abrir(pagina)
    r = chamar(pagina, "/api/data/mesclar-planilhas", [("arquivos", _b64(b.getvalue(), "a.xlsx")), ("arquivos", _b64(b.getvalue(), "b.xlsx")), ("formato", "csv")])
    assert r["status"] != 200 and "ZIP suspeito" in r["json"].get("erro", ""), r


def test_foto_convertida_sai_sem_gps(pagina):
    from PIL import Image
    img = Image.new("RGB", (64, 48), (40, 90, 200))
    ex = Image.Exif()
    ex[0x0110] = "iPhone 15 Pro"
    ex[0x8825] = {1: "N", 2: (34.0, 0.0, 25.56), 3: "W", 4: (118.0, 25.0, 55.2)}
    b = io.BytesIO()
    img.save(b, "JPEG", exif=ex.tobytes())
    abrir(pagina)
    for destino in ("png", "webp", "pdf"):
        dados, erro = _resultado_conversao(pagina, chamar(pagina, "/api/converter/arquivo", [("arquivo", _b64(b.getvalue(), "porta.jpg")), ("destino", destino)]))
        assert erro is None, (destino, erro)
        assert b"iPhone 15 Pro" not in dados and b"GPS" not in dados, destino


@pytest.mark.skipif(not shutil.which("ffprobe"), reason="FFmpeg local necessário")
def test_video_sai_sem_localizacao(pagina, arquivos):
    import json as _j
    v = os.path.join(arquivos, "passeio.mp4")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc=duration=1:size=160x120:rate=10",
                    "-metadata", "location=+34.0071-118.4320/", "-metadata", "make=Apple", "-metadata", "model=iPhone 15 Pro",
                    "-movflags", "use_metadata_tags", "-pix_fmt", "yuv420p", v], check=True)
    abrir(pagina)
    for fmt in ("mkv", "mp4"):
        r = chamar(pagina, "/api/video/converter", [("arquivo", arq(arquivos, "passeio.mp4")), ("formato", fmt)])
        assert r["status"] == 200 and r["json"].get("url_download"), r
        b64 = pagina.evaluate("""async (u) => { const b = new Uint8Array(await (await fetch(u)).arrayBuffer());
            let s = ""; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); }""",
                              r["json"]["url_download"])
        p = os.path.join(arquivos, "saida." + fmt)
        open(p, "wb").write(base64.b64decode(b64))
        tags = _j.loads(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format_tags", "-of", "json", p],
                                       capture_output=True, text=True).stdout or "{}").get("format", {}).get("tags", {})
        vaz = {k: x for k, x in tags.items() if "location" in k.lower() or k.lower() in ("make", "model")}
        assert vaz == {}, (fmt, vaz)
