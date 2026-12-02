/**
 * api.js — "Servidor" da versão web do Prisma, rodando dentro do navegador.
 *
 * O frontend (os mesmos templates/JS do app Windows) continua chamando /api/...;
 * aqui essas chamadas são atendidas localmente, sem enviar nenhum arquivo para a internet:
 *   - window.fetch é interceptado para as rotas conhecidas;
 *   - formulários com action="/api/..." são processados e o resultado é baixado;
 *   - o "upload" do conversor vira leitura local do arquivo.
 */
import * as U from "./util.js";
import * as M from "./midia.js";
import * as P from "./pdf.js";
import * as D from "./dados.js";

const LINK_WINDOWS = "/#baixar";
const SITE = "https://prisma-converter.prismagbm.workers.dev";
const SO_WINDOWS = (recurso) => U.noApp()
    ? `${recurso} ainda não está disponível no app Android: por enquanto, só no app para Windows (${SITE}${LINK_WINDOWS}).`
    : `${recurso} precisa do app para Windows (o navegador não permite). Baixe grátis em ${location.origin}${LINK_WINDOWS}`;

// ── Histórico (memória desta aba) ────────────────────────────────────────────
const historico = [];
function registrar(blob, nome, origem, destino) {
    const job_id = U.uid();
    const url = URL.createObjectURL(blob);
    historico.unshift({ job_id, nome, origem: String(origem).toUpperCase(), destino: String(destino).toUpperCase(), blob, url,
        hora: new Date().toTimeString().slice(0, 5) });
    historico.splice(20);
    return { job_id, url };
}

async function respostaFerramenta(r, origem, destino) {
    const blob = U.blobDe(r.dados, r.nome);
    const { job_id, url } = registrar(blob, r.nome, origem, destino);
    return U.json({ ok: true, nome_download: r.nome, url_download: url, tamanho: U.formatarTamanho(blob.size), job_id });
}

const respostaArquivo = (r, origem, destino) => {
    const blob = U.blobDe(r.dados, r.nome);
    registrar(blob, r.nome, origem, destino);
    return U.arquivoResposta(blob, r.nome);
};

// ── Helpers de FormData ───────────────────────────────────────────────────────
const arq = (fd, chave = "arquivo") => U.exigirArquivo(fd.get(chave));
const arqs = (fd, chave = "arquivos") => fd.getAll(chave).filter((f) => f instanceof File && f.name).map((f) => { U.validarTamanho(f); return f; });
const txt = (fd, chave, padrao = "") => String(fd.get(chave) ?? padrao).trim();

// ── Rotas ─────────────────────────────────────────────────────────────────────
const ROTAS = [];
const rota = (metodo, padrao, fn) => ROTAS.push({ metodo, re: new RegExp("^" + padrao + "$"), fn });

rota("POST|GET", "/api/heartbeat", () => U.json({ status: "ok" }));
rota("GET", "/health", () => U.json({ status: "ok", service: "prisma-web" }));

// Áudio
rota("POST", "/api/duracao", async ({ fd }) => {
    const a = arq(fd); M.validarAudio(a);
    const d = await M.duracao(a);
    const s = Math.floor(d), h = Math.floor(s / 3600), mm = String(Math.floor((s % 3600) / 60)).padStart(2, "0"), ss = String(s % 60).padStart(2, "0");
    return U.json({ ok: true, duracao_s: d, duracao_fmt: h ? `${String(h).padStart(2, "0")}:${mm}:${ss}` : `${mm}:${ss}` });
});
rota("POST", "/api/converter", async ({ fd }) => {
    const a = arq(fd); M.validarAudio(a);
    const r = await M.converterAudio(a, { formato: txt(fd, "formato", "mp3").toLowerCase(), bitrate: txt(fd, "bitrate", "192k").toLowerCase(),
        canais: txt(fd, "canais", "2"), sampleRate: txt(fd, "sample_rate", "44100") });
    return respostaFerramenta(r, U.ext(a.name), U.ext(r.nome));
});
rota("POST", "/api/cortar", async ({ fd }) => {
    const a = arq(fd); M.validarAudio(a);
    const fim = txt(fd, "fim");
    const r = await M.cortarAudio(a, M.parseTempo(txt(fd, "inicio", "0") || "0"), fim ? M.parseTempo(fim) : null);
    return respostaFerramenta(r, U.ext(a.name), `${U.ext(a.name)} (CORTE)`);
});
rota("POST", "/api/juntar", async ({ fd }) => {
    const lista = arqs(fd); lista.forEach(M.validarAudio);
    const r = await M.juntarAudios(lista, { formato: txt(fd, "formato", "mp3").toLowerCase(), bitrate: txt(fd, "bitrate", "192k").toLowerCase() });
    return respostaFerramenta(r, `${lista.length} FAIXAS`, U.ext(r.nome));
});
rota("POST", "/api/volume", async ({ fd }) => {
    const a = arq(fd); M.validarAudio(a);
    let ajuste = txt(fd, "ajuste", "+6");
    if (!M.DB_OPCOES.includes(ajuste)) {  // ganho livre de -30 a +30 dB
        const g = parseFloat(ajuste);
        if (Number.isNaN(g) || g < -30 || g > 30) throw new U.ErroUsuario("Ajuste de volume inválido (use de -30 a +30 dB).");
        ajuste = (g >= 0 ? "+" : "") + g;
    }
    return respostaFerramenta(await M.ajustarVolume(a, ajuste), U.ext(a.name), `${U.ext(a.name)} (VOL)`);
});
rota("POST", "/api/velocidade", async ({ fd }) => {
    const a = arq(fd); M.validarAudio(a);
    const fator = parseFloat(txt(fd, "fator", "1.5"));
    if (Number.isNaN(fator)) throw new U.ErroUsuario("Fator de velocidade inválido.");
    return respostaFerramenta(await M.alterarVelocidade(a, fator), U.ext(a.name), `${U.ext(a.name)} (${fator.toFixed(1)}x)`);
});
rota("POST", "/api/inverter", async ({ fd }) => {
    const a = arq(fd); M.validarAudio(a);
    return respostaFerramenta(await M.inverterAudio(a), U.ext(a.name), `${U.ext(a.name)} (REVERSE)`);
});
rota("POST", "/api/transcrever", async ({ fd }) => {
    const a = arq(fd); M.validarAudio(a);
    const { transcrever } = await import("./transcricao.js");
    const formato = ["txt", "srt", "json"].includes(txt(fd, "formato", "txt")) ? txt(fd, "formato", "txt") : "txt";
    // No navegador o padrão é o modelo "base" (~80 MB): bom equilíbrio entre download e precisão
    const r = await transcrever(a, { idioma: txt(fd, "idioma", "auto"), formato, modelo: txt(fd, "modelo", "base") });
    const resp = await (await respostaFerramenta(r, U.ext(a.name), formato)).json();
    return U.json({ ...resp, texto: r.texto, formato });
});

// Vídeo
rota("POST", "/api/video/duracao", async ({ fd }) => { const a = arq(fd); M.validarVideo(a); return U.json({ ok: true, duracao_s: await M.duracao(a) }); });
rota("POST", "/api/video/mp4-para-mp3", async ({ fd }) => { const a = arq(fd); M.validarVideo(a); const f = txt(fd, "formato", "mp3") === "wav" ? "wav" : "mp3"; return respostaFerramenta(await M.videoParaMp3(a, txt(fd, "bitrate", "192k"), undefined, f), U.ext(a.name), f.toUpperCase()); });
rota("POST", "/api/video/mp4-para-gif", async ({ fd }) => {
    const a = arq(fd); M.validarVideo(a);
    const num = (k, p) => { const v = parseFloat(txt(fd, k, p)); if (Number.isNaN(v)) throw new U.ErroUsuario("Parâmetros de GIF inválidos."); return v; };
    return respostaFerramenta(await M.videoParaGif(a, { inicio: num("inicio", "0"), duracao: num("duracao", "5"), fps: Math.round(num("fps", "10")), largura: Math.round(num("largura", "480")) }), U.ext(a.name), "GIF");
});
rota("POST", "/api/video/converter", async ({ fd }) => { const a = arq(fd); M.validarVideo(a); const r = await M.converterVideo(a, txt(fd, "formato", "mp4").toLowerCase(), undefined, parseInt(txt(fd, "resolucao")) || null); return respostaFerramenta(r, U.ext(a.name), U.ext(r.nome)); });
rota("POST", "/api/video/compressor", async ({ fd }) => { const a = arq(fd); M.validarVideo(a); const n = txt(fd, "nivel", "medio").toLowerCase(); const q = fd.get("qualidade") ? parseFloat(txt(fd, "qualidade")) : null; return respostaFerramenta(await M.comprimirVideo(a, n, undefined, q), U.ext(a.name), q ? `MP4 (${q}%)` : `MP4 (${n.toUpperCase()})`); });
rota("POST", "/api/video/remover-audio", async ({ fd }) => { const a = arq(fd); M.validarVideo(a); return respostaFerramenta(await M.removerAudioVideo(a), U.ext(a.name), `${U.ext(a.name)} (MUTE)`); });
rota("POST", "/api/video/capturar-foto", async ({ fd }) => {
    const a = arq(fd); M.validarVideo(a);
    const r = await M.capturarFoto(a, parseFloat(txt(fd, "tempo", "1")) || 0, txt(fd, "formato", "png").toLowerCase());
    return respostaFerramenta(r, U.ext(a.name), U.ext(r.nome).toUpperCase());
});
rota("GET", "/api/video/progresso/[^/]+", () => U.json({ status: "idle", pct: 0, pct_str: "0%", speed: "", eta: "" }));
rota("POST", "/api/video/baixar-link", () => { throw new U.ErroUsuario(SO_WINDOWS("Baixar vídeos por link")); });

// PDF (formulários: a resposta é um arquivo para baixar)
rota("POST", "/api/pdf/mesclar", async ({ fd }) => respostaArquivo(await P.mesclar(arqs(fd)), "PDF", "PDF"));
rota("POST", "/api/pdf/dividir", async ({ fd }) => respostaArquivo(await P.dividir(arq(fd), txt(fd, "modo", "individual"), txt(fd, "parametro")), "PDF", "ZIP"));
rota("POST", "/api/pdf/proteger", async ({ fd }) => respostaArquivo(await P.proteger(arq(fd), String(fd.get("senha") || "")), "PDF", "PDF"));
rota("POST", "/api/pdf/desproteger", async ({ fd }) => respostaArquivo(await P.desproteger(arq(fd), String(fd.get("senha") || "")), "PDF", "PDF"));
rota("POST", "/api/pdf/comprimir", async ({ fd }) => respostaArquivo(await P.comprimir(arq(fd), txt(fd, "nivel", "media")), "PDF", "PDF"));
rota("POST", "/api/pdf/marca-dagua", async ({ fd }) => respostaArquivo(await P.marcaDagua(arq(fd), txt(fd, "texto"), parseFloat(txt(fd, "opacidade", "0.3")) || 0.3), "PDF", "PDF"));
rota("POST", "/api/pdf/extrair-imagens", async ({ fd }) => respostaArquivo(await P.extrairImagens(arq(fd)), "PDF", "ZIP"));
rota("POST", "/api/pdf/manipular-paginas", async ({ fd }) => respostaArquivo(await P.manipularPaginas(arq(fd), txt(fd, "remover"), txt(fd, "rotacionar")), "PDF", "PDF"));

// Arquivos e utilitários
rota("POST", "/api/file/comprimir", async ({ fd }) => { const f = txt(fd, "formato", "zip"); return respostaArquivo(await D.comprimirArquivos(arqs(fd), f === "tar.gz" ? f : "zip"), "FILE", f.toUpperCase()); });
rota("POST", "/api/file/zip-senha", async ({ fd }) => respostaArquivo(await D.zipComSenha(arqs(fd), String(fd.get("senha") || "")), "FILE", "ZIP"));
rota("POST", "/api/file/criptografar", async ({ fd }) => respostaArquivo(await D.criptografar(arq(fd), String(fd.get("senha") || "")), "FILE", "ENC"));
rota("POST", "/api/file/descriptografar", async ({ fd }) => respostaArquivo(await D.descriptografar(arq(fd), String(fd.get("senha") || "")), "ENC", "FILE"));
rota("POST", "/api/file/renomear-lote", async ({ fd }) => respostaArquivo(await D.renomearEmLote(arqs(fd), txt(fd, "padrao", "arquivo_{n}"), parseInt(txt(fd, "inicio", "1"))), "FILE", "ZIP"));
rota("POST", "/api/file/hash", async ({ fd }) => U.json(await D.calcularHashes(arq(fd, "arquivo"))));
rota("POST", "/api/data/mesclar-planilhas", async ({ fd }) => { const r = await D.mesclarPlanilhas(arqs(fd), txt(fd, "formato", "xlsx").toLowerCase()); return respostaArquivo(r, "XLSX", U.ext(r.nome)); });
rota("POST", "/api/qr/gerar", async ({ fd }) => respostaArquivo(await D.gerarQr(txt(fd, "texto"), txt(fd, "cor_frente"), txt(fd, "cor_fundo"), { p: 6, m: 10, g: 16 }[txt(fd, "tamanho", "m")] || 10), "TXT", "PNG"));
rota("POST", "/api/qr/ler", async ({ fd }) => U.json({ codigos: await D.lerQr(arq(fd)) }));
rota("POST", "/api/img/paleta", async ({ fd }) => U.json({ paleta: await D.extrairPaleta(arq(fd), txt(fd, "n_cores", "8")) }));

// Histórico
rota("POST", "/api/historico/set-politica", ({ corpo }) => U.json({ ok: true, politica: corpo?.politica || "15min" }));
rota("POST", "/api/historico/set-seguranca", () => U.json({ ok: true }));
rota("POST", "/api/historico/restaurar/[a-f0-9]+", () => U.json({ ok: true, mensagem: U.noApp() ? "No app os arquivos ficam no celular até você fechar o app." : "Na versão web os arquivos ficam no seu navegador até você fechar a aba." }));
rota("POST", "/api/historico/destruir-tudo", () => {
    historico.forEach((h) => URL.revokeObjectURL(h.url));
    const n = historico.length;
    historico.length = 0;
    return U.json({ ok: true, destruidos: n, mensagem: "Todos os arquivos foram destruídos permanentemente." });
});
rota("POST", "/api/historico/zip-todos", async () => {
    if (!historico.length) return U.json({ erro: "Nenhum arquivo ativo disponível para download em lote." }, 404);
    return U.arquivoResposta(await U.zipar(historico.map((h) => ({ nome: h.nome, dados: h.blob }))), "prisma_lote_arquivos.zip");
});

// ── Conversor: arquivo + destino numa chamada só (igual ao app Windows) ─────
const jobs = new Map();

rota("POST", "/api/converter/arquivo", async ({ fd }) => {
    const arquivo = arq(fd);
    let origem = U.ext(arquivo.name);
    if (origem === "jpeg") origem = "jpg";
    const destino = txt(fd, "destino").toLowerCase();
    if (!D.conversoesWeb(origem).includes(destino)) {
        throw new U.ErroUsuario(["docx", "ppt", "pptx"].includes(origem) ? SO_WINDOWS(`Converter arquivos ${origem.toUpperCase()}`) : (U.noApp() ? "Conversão indisponível no app." : "Conversão indisponível na versão web."));
    }
    const orientacao = txt(fd, "orientacao", "retrato") === "paisagem" ? "paisagem" : "retrato";
    const job_id = U.uid();
    const job = { percent: 10, status: U.noApp() ? "Convertendo no seu celular..." : "Convertendo no seu navegador...", concluido: false, erro: null, url: null };
    jobs.set(job_id, job);
    D.converter(arquivo, destino, { orientacao }).then((dados) => {
        const nome = D.nomeConvertido(arquivo.name, origem, destino);
        job.nome = nome;
        job.url = URL.createObjectURL(U.blobDe(dados, nome));
        Object.assign(job, { percent: 100, status: "Conversão concluída!", concluido: true });
    }).catch((e) => Object.assign(job, { percent: 0, status: "Erro na conversão.", concluido: true, erro: e.message || String(e) }));
    return U.json({ ok: true, job_id });
});

rota("GET", "/api/converter/status/[a-f0-9]+", ({ url }) => {
    const job = jobs.get(url.pathname.split("/").pop());
    if (!job) return U.json({ erro: "Job não encontrado ou expirado." }, 404);
    // O blob: URL não tem cabeçalho com o nome: vai no fragmento (#nome) para o frontend ler
    return U.json({ percent: job.percent, status: job.status, concluido: job.concluido, erro: job.erro,
        download_url: job.concluido && !job.erro ? job.url : null, nome: job.nome || null });
});

// ── Interceptação de fetch e formulários ─────────────────────────────────────
function encontrar(metodo, caminho) {
    for (const r of ROTAS) {
        if (r.metodo.split("|").includes(metodo) && r.re.test(caminho)) return r;
    }
    return null;
}

const fetchOriginal = window.fetch.bind(window);
window.fetch = async function (entrada, init = {}) {
    const req = entrada instanceof Request ? entrada : null;
    const url = new URL(req ? req.url : String(entrada), location.href);
    const metodo = String(init.method || req?.method || "GET").toUpperCase();
    const r = url.origin === location.origin ? encontrar(metodo, url.pathname) : null;
    if (!r) return fetchOriginal(entrada, init);
    let corpo = init.body ?? null, fd = corpo instanceof FormData ? corpo : new FormData();
    if (typeof corpo === "string") { try { corpo = JSON.parse(corpo); } catch { /* texto puro */ } }
    try {
        return await r.fn({ fd, url, corpo });
    } catch (e) {
        if (!(e instanceof U.ErroUsuario)) console.error("[prisma-web]", e);
        return U.json({ erro: e.message || "Erro ao processar o arquivo." }, e.status || 500);
    }
};

// ── Avisos na tela ────────────────────────────────────────────────────────────
function toast(msg, erro = false) {
    let el = document.getElementById("prismaWebToast");
    if (!el) {
        el = document.createElement("div");
        el.id = "prismaWebToast";
        el.setAttribute("role", "status");
        el.style.cssText = "position:fixed;left:50%;bottom:24px;transform:translateX(-50%);max-width:min(560px,calc(100vw - 32px));" +
            "padding:12px 18px;border-radius:10px;font:500 14px/1.4 var(--sans,system-ui);z-index:99999;box-shadow:0 8px 30px rgba(0,0,0,.35);transition:opacity .3s";
        document.body.appendChild(el);
    }
    el.style.background = erro ? "#7f1d1d" : "var(--surface2, #1e293b)";
    el.style.color = erro ? "#fee2e2" : "var(--text, #f1f5f9)";
    el.style.border = `1px solid ${erro ? "#ef4444" : "var(--border2, #334155)"}`;
    el.textContent = msg;
    el.style.opacity = "1";
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.style.opacity = "0"; }, erro ? 9000 : 3500);
}

// API pública usada pelo script.js (prévias) e pelas páginas
window.PrismaWeb = { toast, historico };

// Pré-carrega o FFmpeg quando o usuário abre Áudio ou Vídeo (o 1º uso fica mais rápido)
const preCarregarSeMidia = () => { if (/^#(audio|video)/.test(location.hash)) M.preCarregar(); };
addEventListener("hashchange", preCarregarSeMidia);
preCarregarSeMidia();
