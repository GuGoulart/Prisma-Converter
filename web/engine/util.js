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

/** Dentro do app Android (Capacitor) as mensagens falam do app, não do navegador. */
export const noApp = () => !!globalThis.PrismaNativo;

export function validarTamanho(arquivo) {
    if (arquivo && arquivo.size > LIMITE_MB * 1024 * 1024) {
        throw new ErroUsuario(`Arquivo muito grande para processar ${noApp() ? "no celular" : "no navegador"} (${formatarTamanho(arquivo.size)}). ` +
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
/* Bomba de pixels: um PNG de 1 MB pode declarar 20.000 × 20.000 px e ocupar gigabytes
   ao ser decodificado. As dimensões são lidas do CABEÇALHO antes de decodificar. */
export const LIMITE_PIXELS = 120_000_000;
export async function dimensoesImagem(arquivo) {
    const b = new Uint8Array(await arquivo.slice(0, 512 * 1024).arrayBuffer());
    const dv = new DataView(b.buffer);
    const u16 = (o, le) => dv.getUint16(o, le), u32 = (o, le) => dv.getUint32(o, le);
    const txt = (o, n) => String.fromCharCode(...b.subarray(o, o + n));
    try {
        if (b[0] === 0x89 && txt(1, 3) === "PNG") return [u32(16), u32(20)];
        if (txt(0, 3) === "GIF") return [u16(6, true), u16(8, true)];
        if (txt(0, 2) === "BM") return [u32(18, true), Math.abs(dv.getInt32(22, true))];
        if (txt(0, 4) === "RIFF" && txt(8, 4) === "WEBP") {
            const t = txt(12, 4);
            if (t === "VP8X") return [1 + (b[24] | b[25] << 8 | b[26] << 16), 1 + (b[27] | b[28] << 8 | b[29] << 16)];
            if (t === "VP8L") { const v = u32(21, true); return [1 + (v & 0x3fff), 1 + ((v >> 14) & 0x3fff)]; }
            if (t === "VP8 ") return [u16(26, true) & 0x3fff, u16(28, true) & 0x3fff];
        }
        if (b[0] === 0xff && b[1] === 0xd8) {               // JPEG: procura o marcador SOF
            for (let i = 2; i + 9 < b.length;) {
                if (b[i] !== 0xff) { i++; continue; }
                const m = b[i + 1];
                if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return [u16(i + 7), u16(i + 5)];
                i += 2 + u16(i + 2);
            }
        }
        if (txt(4, 4) === "ftyp") {                          // HEIC/HEIF: maior caixa "ispe"
            let max = null;
            for (let i = 0; i + 16 < b.length; i++) if (b[i] === 0x69 && txt(i, 4) === "ispe") {
                const w = u32(i + 8), h = u32(i + 12); if (!max || w * h > max[0] * max[1]) max = [w, h];
            }
            if (max) return max;
        }
    } catch { /* cabeçalho truncado: o decodificador do navegador decide */ }
    return null;
}
export async function checarPixels(arquivo) {
    const d = await dimensoesImagem(arquivo);
    if (d && d[0] * d[1] > LIMITE_PIXELS)
        throw new ErroUsuario(`A imagem é grande demais: tem ${Math.round(d[0] * d[1] / 1e6)} megapixels ` +
            `(${d[0].toLocaleString("pt-BR")} × ${d[1].toLocaleString("pt-BR")} px). O limite do Prisma é ` +
            `${LIMITE_PIXELS / 1e6} megapixels, para proteger o aparelho de arquivos-bomba.`);
}

/* Zip bomb: XLSX/DOCX/PPTX são ZIPs; 42 KB podem virar 100 GB ao descompactar.
   Confere o diretório central (só cabeçalhos) antes de entregar à biblioteca.
   Mesmos limites do app Windows (core/security.py). */
const ZIP_MAX_TOTAL = 512 * 1024 * 1024, ZIP_MAX_ENTRADAS = 10000, ZIP_MAX_RAZAO = 200, ZIP_MIN_ANALISE = 10 * 1024 * 1024;
export function checarZip(bytes) {
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let eocd = -1;
    for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new ErroUsuario("O arquivo não é um documento válido (o ZIP interno está corrompido).");
    const n = dv.getUint16(eocd + 10, true);
    if (n > ZIP_MAX_ENTRADAS) throw new ErroUsuario("Arquivo ZIP suspeito: tem arquivos internos demais.");
    let p = dv.getUint32(eocd + 16, true), total = 0;
    for (let k = 0; k < n && p + 46 <= bytes.length; k++) {
        if (dv.getUint32(p, true) !== 0x02014b50) break;
        const comp = dv.getUint32(p + 20, true), real = dv.getUint32(p + 24, true);
        total += real;
        if (total > ZIP_MAX_TOTAL || (real > ZIP_MIN_ANALISE && real / Math.max(comp, 1) > ZIP_MAX_RAZAO))
            throw new ErroUsuario("Arquivo ZIP suspeito: o tamanho descompactado excede o limite permitido.");
        p += 46 + dv.getUint16(p + 28, true) + dv.getUint16(p + 30, true) + dv.getUint16(p + 32, true);
    }
}

export async function carregarImagem(arquivo) {
    await checarPixels(arquivo);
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
        (b) => b ? ok(b) : falha(new ErroUsuario(`${noApp() ? "Este celular" : "Seu navegador"} não consegue gerar ${tipo}.`)), tipo, qualidade));
}
