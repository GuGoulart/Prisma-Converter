/**
 * util.js — utilitários do motor web do Prisma (tudo roda no navegador).
 */

import INTEGRIDADE from "./integridade.json";
export { CDN } from "./cdn.js";

/** MuPDF servido pelo próprio site (copiado do node_modules no build). */
export const MUPDF_LOCAL = "/vendor/mupdf/mupdf.js";

/** Avisa a interface do progresso (0 a 1) de um download ou processamento. */
export function avisarProgresso(p, texto) {
    try { dispatchEvent(new CustomEvent("prisma:progresso", { detail: { p, texto } })); } catch { /* sem interface */ }
}

const MSG_INTEGRIDADE = "Não foi possível baixar um componente do Prisma, ou ele não passou na verificação de " +
    "integridade (por segurança, não foi usado). Verifique a internet e tente de novo.";
const _b64 = (buf) => { let s = ""; const b = new Uint8Array(buf); for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); };

const _verificadas = {};
/**
 * Baixa um arquivo de código da CDN e SÓ o entrega se o SHA-256 bater com
 * engine/integridade.json (mesma garantia do SRI; o hash é conferido aqui para dar
 * para mostrar a porcentagem do download). Devolve um endereço blob: local: um
 * pacote adulterado na CDN é recusado antes de rodar.
 */
export function urlVerificada(url, tipo, rotulo) {
    if (!_verificadas[url]) {
        _verificadas[url] = (async () => {
            const integrity = INTEGRIDADE[url];
            if (!integrity) throw new Error(`Sem hash de integridade para ${url}`);
            let buf;
            try {
                const r = await fetch(url, { credentials: "omit", cache: "force-cache" });
                if (!r.ok) throw new ErroUsuario(`Não foi possível baixar um componente do Prisma (erro ${r.status}).`, 503);
                const total = Number(r.headers.get("content-length")) || 0, partes = [];
                let recebido = 0;
                for (const leitor = r.body.getReader(); ;) {
                    const { done, value } = await leitor.read();
                    if (done) break;
                    partes.push(value); recebido += value.length;
                    if (rotulo && total) avisarProgresso(Math.min(0.99, recebido / total), rotulo);
                }
                buf = await new Blob(partes).arrayBuffer();
            } catch (e) {
                if (e instanceof ErroUsuario) throw e;
                throw new ErroUsuario(MSG_INTEGRIDADE, 503);
            }
            const hash = "sha256-" + _b64(await crypto.subtle.digest("SHA-256", buf));
            if (hash !== integrity) throw new ErroUsuario(MSG_INTEGRIDADE, 503);
            if (rotulo) avisarProgresso(1, rotulo);
            return URL.createObjectURL(new Blob([buf], { type: tipo }));
        })();
        _verificadas[url].catch(() => { delete _verificadas[url]; });
    }
    return _verificadas[url];
}

/** Limite prático de arquivo no navegador (a memória do WebAssembly é limitada). */
export const LIMITE_MB = 500;

export class ErroUsuario extends Error {
    constructor(msg, status = 400) { super(msg); this.status = status; }
}

export const ehCelular = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

export function ext(nome) {
    const i = (nome || "").lastIndexOf(".");
    return i >= 0 ? nome.slice(i + 1).toLowerCase() : "";
}

export function base(nome) {
    const n = (nome || "arquivo").replace(/^.*[\\/]/, "");
    const i = n.lastIndexOf(".");
    return (i > 0 ? n.slice(0, i) : n) || "arquivo";
}

/** Nome seguro para download (mesma ideia do secure_filename do Python, mas mantém acentos). */
export function nomeSeguro(nome) {
    return (nome || "arquivo").replace(/[\\/:*?"<>|\x00-\x1f]+/g, "_").replace(/^\.+/, "").slice(0, 180) || "arquivo";
}

export function formatarTamanho(b) {
    if (typeof b !== "number") return "Indisponível";
    if (b < 1024) return `${b} B`;
    if (b < 1048576) return `${(b / 1024).toFixed(1)} KB`;
    return `${(b / 1048576).toFixed(1)} MB`;
}

export const uid = () => crypto.randomUUID().replace(/-/g, "");

const MIME = {
    mp3: "audio/mpeg", wav: "audio/wav", aac: "audio/aac", ogg: "audio/ogg", flac: "audio/flac",
    m4a: "audio/mp4", opus: "audio/ogg", mp4: "video/mp4", mkv: "video/x-matroska", webm: "video/webm",
    avi: "video/x-msvideo", mov: "video/quicktime", gif: "image/gif", png: "image/png", jpg: "image/jpeg",
    jpeg: "image/jpeg", webp: "image/webp", heic: "image/heic", pdf: "application/pdf", zip: "application/zip",
    txt: "text/plain", srt: "text/plain", json: "application/json", csv: "text/csv",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};
export const mimeDe = (nome) => MIME[ext(nome)] || "application/octet-stream";

export const blobDe = (dados, nome) => dados instanceof Blob ? dados : new Blob([dados], { type: mimeDe(nome) });

export async function bytesDe(arquivo) {
    return new Uint8Array(await arquivo.arrayBuffer());
}

export function validarTamanho(arquivo) {
    if (arquivo && arquivo.size > LIMITE_MB * 1024 * 1024) {
        throw new ErroUsuario(`Arquivo muito grande para processar no navegador (${formatarTamanho(arquivo.size)}). ` +
            `Limite: ${LIMITE_MB} MB. Para arquivos maiores, use o app para Windows.`);
    }
}

export function exigirArquivo(arquivo, msg = "Nenhum arquivo enviado.") {
    if (!(arquivo instanceof File) || !arquivo.name) throw new ErroUsuario(msg);
    validarTamanho(arquivo);
    return arquivo;
}

/** Dispara o download de um Blob no navegador. */
export function baixar(blob, nome) {
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement("a"), { href: url, download: nome, style: "display:none" });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 120_000);
}

// ── Respostas no formato que o frontend já espera do servidor ─────────────────
export const json = (obj, status = 200) =>
    new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json" } });

export function arquivoResposta(blob, nome) {
    return new Response(blob, {
        status: 200,
        headers: {
            "Content-Type": blob.type || mimeDe(nome),
            "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(nome)}`,
        },
    });
}

/** ZIP simples (sem senha) a partir de [{nome, dados}] — usado por PDF→imagens, dividir PDF etc. */
export async function zipar(itens, { senha = null } = {}) {
    const { ZipWriter, BlobWriter, BlobReader, Uint8ArrayReader } = await import("@zip.js/zip.js");
    const zw = new ZipWriter(new BlobWriter("application/zip"),
        senha ? { password: senha, encryptionStrength: 3 } : {});
    const usados = new Set();
    for (const { nome, dados } of itens) {
        let n = nome, k = 1;
        while (usados.has(n)) { k += 1; n = `${base(nome)} (${k})${ext(nome) ? "." + ext(nome) : ""}`; }
        usados.add(n);
        const leitor = dados instanceof Blob ? new BlobReader(dados) : new Uint8ArrayReader(dados);
        await zw.add(n, leitor);
    }
    return await zw.close();
}

/** Imagem (Blob) → canvas, com suporte a HEIC via heic2any. */
export async function carregarImagem(arquivo) {
    let blob = arquivo;
    if (["heic", "heif"].includes(ext(arquivo.name))) {
        const heic2any = (await import("heic2any")).default;
        blob = await heic2any({ blob: arquivo, toType: "image/png" });
        if (Array.isArray(blob)) blob = blob[0];
    }
    try {
        return await createImageBitmap(blob);
    } catch {
        throw new ErroUsuario("Não foi possível ler esta imagem. Verifique se o arquivo não está corrompido.");
    }
}

export function canvasDe(bitmap, largura = bitmap.width, altura = bitmap.height, fundoBranco = false) {
    const c = document.createElement("canvas");
    c.width = largura; c.height = altura;
    const ctx = c.getContext("2d");
    if (fundoBranco) { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, largura, altura); }
    ctx.drawImage(bitmap, 0, 0, largura, altura);
    return c;
}

export function canvasParaBlob(canvas, tipo, qualidade = 0.92) {
    return new Promise((ok, falha) => canvas.toBlob(
        (b) => b ? ok(b) : falha(new ErroUsuario(`Seu navegador não consegue gerar ${tipo}.`)), tipo, qualidade));
}
