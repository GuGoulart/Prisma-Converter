/**
 * dados.js — Conversões de documentos/planilhas/imagens e utilitários de arquivo no navegador.
 * Espelha core/converter.py, core/file_tools.py, core/qr_tools.py e core/image_tools.py.
 */
import { ErroUsuario, ext, base, bytesDe, zipar, carregarImagem, canvasDe, canvasParaBlob, formatarTamanho, checarZip } from "./util.js";
import * as PDF from "./pdf.js";

const IMAGENS = ["png", "jpg", "jpeg", "webp", "heic"];

/** O que dá para converter 100% no navegador. DOCX/PPT/PPTX precisam do Office/LibreOffice (app Windows). */
export const CONVERSOES_WEB = {
    csv: ["xlsx", "pdf", "png", "jpg", "docx", "pptx", "json", "webp"],
    xlsx: ["csv", "pdf", "png", "jpg", "docx", "pptx", "json", "webp"],
    json: ["csv", "xlsx", "pdf", "png", "jpg", "webp"],
    pdf: ["docx", "pptx", "png", "jpg", "webp", "xlsx", "csv", "txt"],
    png: ["pdf", "jpg", "webp", "docx", "pptx"],
    jpg: ["pdf", "png", "webp", "docx", "pptx"],
    webp: ["pdf", "png", "jpg", "docx", "pptx"],
    heic: ["pdf", "png", "jpg", "webp", "docx", "pptx"],
    docx: [], ppt: [], pptx: [],
};
export const conversoesWeb = (e) => CONVERSOES_WEB[e === "jpeg" ? "jpg" : e] || [];

// ── Leitura de planilhas ──────────────────────────────────────────────────────
const XLSX = () => import("xlsx");

function decodificarTexto(bytes) {
    if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
    if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
    try { return new TextDecoder("utf-8", { fatal: true }).decode(bytes).replace(/^﻿/, ""); }
    catch { return new TextDecoder("windows-1252").decode(bytes); }
}

function detectarSeparador(texto) {
    const amostra = texto.split(/\r?\n/).slice(0, 20).join("\n");
    let melhor = ",", max = 0;
    for (const sep of [",", ";", "\t", "|"]) {
        const n = amostra.split(sep).length;
        if (n > max) { max = n; melhor = sep; }
    }
    return melhor;
}

/** Arquivo → matriz de linhas (primeira linha = cabeçalho). */
export async function lerTabela(arquivo) {
    const e = ext(arquivo.name);
    const bytes = await bytesDe(arquivo);
    if (e === "json") return jsonParaLinhas(JSON.parse(decodificarTexto(bytes)));
    const X = await XLSX();
    let wb;
    if (e === "csv") {
        const texto = decodificarTexto(bytes);
        wb = X.read(texto, { type: "string", FS: detectarSeparador(texto), raw: true });
    } else {
        if (bytes[0] === 0x50 && bytes[1] === 0x4b) checarZip(bytes);   // XLSX é um ZIP: zip bomb
        wb = X.read(bytes, { type: "array" });
    }
    const ws = wb.Sheets[wb.SheetNames[0]];
    const linhas = X.utils.sheet_to_json(ws, { header: 1, defval: "", raw: false });
    return linhas.filter((l) => l.some((c) => String(c).trim() !== ""));
}

function jsonParaLinhas(dados) {
    if (Array.isArray(dados)) {
        if (dados.every(Array.isArray)) return dados.map((l) => l.map(valorCelula));
        const chaves = [...new Set(dados.flatMap((o) => (o && typeof o === "object" ? Object.keys(o) : ["valor"])))];
        return [chaves, ...dados.map((o) => chaves.map((k) => valorCelula(o && typeof o === "object" ? o[k] : o)))];
    }
    if (dados && typeof dados === "object") {
        const chaves = Object.keys(dados);
        if (chaves.every((k) => Array.isArray(dados[k]))) {  // formato "colunas" do pandas
            const n = Math.max(...chaves.map((k) => dados[k].length));
            return [chaves, ...Array.from({ length: n }, (_, i) => chaves.map((k) => valorCelula(dados[k][i])))];
        }
        return [chaves, chaves.map((k) => valorCelula(dados[k]))];
    }
    throw new ErroUsuario("JSON sem dados tabulares.");
}

const valorCelula = (v) => (v == null ? "" : typeof v === "object" ? JSON.stringify(v) : v);

// ── Escrita de planilhas ──────────────────────────────────────────────────────
async function linhasParaXlsx(linhas) {
    const X = await XLSX();
    const wb = X.utils.book_new();
    const ws = X.utils.aoa_to_sheet(linhas);
    ws["!cols"] = (linhas[0] || []).map((_, j) => ({
        wch: Math.min(Math.max(...linhas.map((l) => String(l[j] ?? "").length), 6) + 2, 50),
    }));
    X.utils.book_append_sheet(wb, ws, "Planilha1");
    return new Uint8Array(X.write(wb, { type: "array", bookType: "xlsx" }));
}

// CSV/Formula Injection (OWASP): texto que começa com = + - @ TAB ou CR vira fórmula ao
// abrir no Excel. Prefixamos ' (como o app Windows); números como -5 não mudam.
const NUMERO = /^[+-]?(\d+([.,]\d*)?|[.,]\d+)([eE][+-]?\d+)?$/;
export const neutralizarCelula = (v) =>
    typeof v === "string" && /^[=+\-@\t\r]/.test(v) && !NUMERO.test(v.trim()) ? "'" + v : v;

function linhasParaCsv(linhas) {
    const esc = (v) => { const s = String(neutralizarCelula(v) ?? ""); return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    return "﻿" + linhas.map((l) => l.map(esc).join(",")).join("\r\n");  // BOM: o Excel abre com acentos certos
}

function linhasParaJson(linhas) {
    const [cab, ...resto] = linhas;
    return JSON.stringify(resto.map((l) => Object.fromEntries(cab.map((c, j) => [c || `Col_${j}`, l[j] ?? ""]))), null, 2);
}

async function linhasParaDocx(linhas) {
    const d = await import("docx");
    const n = Math.max(...linhas.map((l) => l.length));
    const tabela = new d.Table({
        width: { size: 100, type: d.WidthType.PERCENTAGE },
        rows: linhas.map((l, i) => new d.TableRow({
            tableHeader: i === 0,
            children: Array.from({ length: n }, (_, j) => new d.TableCell({
                children: [new d.Paragraph({ children: [new d.TextRun({ text: String(l[j] ?? ""), bold: i === 0 })] })],
            })),
        })),
    });
    return await d.Packer.toBlob(new d.Document({ sections: [{ children: [tabela] }] }));
}

/** Tabela → PDF (A4, cabeçalho repetido, ajustada à largura como o "fit to page" do Excel). */
export async function linhasParaPdf(linhas, orientacao = "retrato") {
    const m = await PDF.mupdf();
    const doc = new m.PDFDocument();
    const [W, H] = orientacao === "paisagem" ? [842, 595] : [595, 842];
    const margem = 30, n = Math.max(...linhas.map((l) => l.length));
    const chars = Array.from({ length: n }, (_, j) => Math.min(Math.max(...linhas.map((l) => String(l[j] ?? "").length), 4) + 2, 35));
    const fonte = Math.max(5, Math.min(10, (W - 2 * margem) / (chars.reduce((a, b) => a + b, 0) * 0.55)));
    const larg = chars.map((c) => c * fonte * 0.55);
    const alturaLinha = fonte * 1.6;
    const porPagina = Math.floor((H - 2 * margem) / alturaLinha) - 1;
    const recursos = () => ({ Font: {
        F1: doc.addObject({ Type: doc.newName("Font"), Subtype: doc.newName("Type1"), BaseFont: doc.newName("Helvetica"), Encoding: doc.newName("WinAnsiEncoding") }),
        F2: doc.addObject({ Type: doc.newName("Font"), Subtype: doc.newName("Type1"), BaseFont: doc.newName("Helvetica-Bold"), Encoding: doc.newName("WinAnsiEncoding") }),
    } });
    const corta = (s, c) => (s.length > c ? s.slice(0, Math.max(1, c - 1)) + "…" : s);
    const [cab, ...corpo] = linhas;
    for (let p = 0; p === 0 || p * porPagina < corpo.length; p++) {
        const bloco = [cab, ...corpo.slice(p * porPagina, (p + 1) * porPagina)];
        let c = "";
        bloco.forEach((l, i) => {
            const y = H - margem - (i + 1) * alturaLinha;
            if (i === 0) c += `0.9 0.9 0.9 rg ${margem} ${y - fonte * 0.4} ${larg.reduce((a, b) => a + b, 0)} ${alturaLinha} re f `;
            c += `0.8 0.8 0.8 RG 0.3 w ${margem} ${y - fonte * 0.4} m ${margem + larg.reduce((a, b) => a + b, 0)} ${y - fonte * 0.4} l S `;
            let x = margem + 2;
            for (let j = 0; j < n; j++) {
                const txt = PDF.textoPdf(corta(String(l[j] ?? ""), chars[j] - 1));
                c += `0 0 0 rg BT /${i === 0 ? "F2" : "F1"} ${fonte.toFixed(2)} Tf ${x.toFixed(2)} ${y.toFixed(2)} Td (${txt}) Tj ET `;
                x += larg[j];
            }
        });
        doc.insertPage(-1, doc.addPage([0, 0, W, H], 0, recursos(), c));
    }
    return doc.saveToBuffer("garbage=compact,compress").asUint8Array().slice();
}

// ── PDF → tabela (mesma ideia do _extrair_por_posicao_palavras do Python) ────
async function pdfParaLinhas(arquivo) {
    const paginas = await PDF.palavrasPorPagina(arquivo);
    const linhas = [];
    for (const palavras of paginas) {
        let atual = [];
        for (const p of palavras) {
            if (atual.length && Math.abs(p.top - atual[0].top) >= 6) { linhas.push(atual); atual = []; }
            atual.push(p);
        }
        if (atual.length) linhas.push(atual);
    }
    if (!linhas.length) throw new ErroUsuario("Nenhum dado extraível. O PDF pode ser uma imagem escaneada.");
    linhas.forEach((l) => l.sort((a, b) => a.x0 - b.x0));
    // Colunas = posições de "vão" entre palavras que se repetem em muitas linhas
    const gaps = {};
    for (const l of linhas) for (let i = 0; i < l.length - 1; i++) {
        if (l[i + 1].x0 - l[i].x1 > 10) {
            const pos = Math.round((l[i].x1 + l[i + 1].x0) / 2 / 15) * 15;
            gaps[pos] = (gaps[pos] || 0) + 1;
        }
    }
    const minFreq = Math.max(2, linhas.length * 0.15);
    const seps = [];
    for (const pos of Object.keys(gaps).map(Number).filter((p) => gaps[p] >= minFreq).sort((a, b) => a - b)) {
        if (!seps.length || pos - seps[seps.length - 1] > 35) seps.push(pos);
    }
    if (seps.length) {
        const limites = [-Infinity, ...seps, Infinity];
        const matriz = linhas.map((l) => {
            const row = Array(limites.length - 1).fill("");
            for (const p of l) {
                const meio = (p.x0 + p.x1) / 2;
                const i = limites.findIndex((lim, k) => meio >= lim && meio < limites[k + 1]);
                row[i] = (row[i] + " " + p.text).trim();
            }
            return row;
        }).filter((r) => r.some(Boolean));
        if (matriz.length >= 2) return matriz.map((r, i) => (i === 0 ? r.map((c, j) => c || `Col_${j}`) : r));
    }
    // Reserva: texto dividido por 2+ espaços
    const texto = linhas.map((l) => l.map((p) => p.text).join(" "));
    return [["Conteúdo"], ...texto.map((t) => [t])];
}

// ── Imagens ───────────────────────────────────────────────────────────────────
async function converterImagem(arquivo, destino) {
    const bmp = await carregarImagem(arquivo);
    const tipo = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" }[destino];
    return await canvasParaBlob(canvasDe(bmp, bmp.width, bmp.height, destino === "jpg"), tipo, 0.92);
}

async function imagemPng(arquivo) {
    const bmp = await carregarImagem(arquivo);
    return { png: await canvasParaBlob(canvasDe(bmp), "image/png"), w: bmp.width, h: bmp.height };
}

async function imagemParaDocx(arquivo) {
    const d = await import("docx");
    const { png, w, h } = await imagemPng(arquivo);
    const larg = Math.min(600, w), alt = Math.round(h * (larg / w));
    const img = new d.ImageRun({ type: "png", data: new Uint8Array(await png.arrayBuffer()), transformation: { width: larg, height: alt } });
    return await d.Packer.toBlob(new d.Document({ sections: [{ children: [new d.Paragraph({ children: [img] })] }] }));
}

/** Lista de imagens (Blob PNG/JPG) → PPTX, uma por slide, no formato da 1ª imagem. */
async function imagensParaPptx(imagens) {
    const Pptx = (await import("pptxgenjs")).default;
    const pptx = new Pptx();
    const primeira = await createImageBitmap(imagens[0]);
    const largura = 10, altura = +(10 * (primeira.height / primeira.width)).toFixed(3);
    pptx.defineLayout({ name: "PRISMA", width: largura, height: altura });
    pptx.layout = "PRISMA";
    for (const img of imagens) {
        const dataUrl = await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(img); });
        pptx.addSlide().addImage({ data: dataUrl, x: 0, y: 0, w: largura, h: altura });
    }
    return await pptx.write({ outputType: "blob" });
}

const blobPdf = (bytes, nome = "doc.pdf") => new File([bytes], nome, { type: "application/pdf" });

/** Converte `arquivo` para `destino`. Retorna Blob/Uint8Array. */
export async function converter(arquivo, destino, { orientacao = "retrato" } = {}) {
    let origem = ext(arquivo.name);
    if (origem === "jpeg") origem = "jpg";
    if (!conversoesWeb(origem).includes(destino)) {
        throw new ErroUsuario(["docx", "ppt", "pptx"].includes(origem)
            ? "Converter Word/PowerPoint precisa do Office ou LibreOffice — disponível no app para Windows."
            : `Conversão ${origem.toUpperCase()}→${destino.toUpperCase()} não suportada.`);
    }
    // Planilhas
    if (["csv", "xlsx", "json"].includes(origem)) {
        const linhas = await lerTabela(arquivo);
        if (!linhas.length) throw new ErroUsuario("A planilha está vazia.");
        if (destino === "xlsx") return await linhasParaXlsx(linhas);
        if (destino === "csv") return linhasParaCsv(linhas);
        if (destino === "json") return linhasParaJson(linhas);
        if (destino === "docx") return await linhasParaDocx(linhas);
        const pdf = await linhasParaPdf(linhas, orientacao);
        if (destino === "pdf") return pdf;
        return await deUmPdf(blobPdf(pdf), destino);
    }
    if (origem === "pdf") return await deUmPdf(arquivo, destino);
    // Imagens
    if (["png", "jpg", "webp"].includes(destino)) return await converterImagem(arquivo, destino);
    if (destino === "pdf") return await PDF.imagensParaPdf([arquivo]);
    if (destino === "docx") return await imagemParaDocx(arquivo);
    if (destino === "pptx") return await imagensParaPptx([(await imagemPng(arquivo)).png]);
    throw new ErroUsuario("Conversão não suportada.");
}

async function deUmPdf(pdf, destino) {
    if (["png", "jpg", "webp"].includes(destino)) return await zipar(await PDF.paraImagens(pdf, destino));
    if (destino === "pptx") {
        const imgs = (await PDF.paraImagens(pdf, "png")).map((i) => new Blob([i.dados], { type: "image/png" }));
        return await imagensParaPptx(imgs);
    }
    if (destino === "txt") {
        const paginas = await PDF.textoPorPagina(pdf);
        const texto = paginas.map((p) => p.join("\n\n")).join("\n\n---\n\n").trim();
        if (!texto) throw new ErroUsuario("Este PDF não tem texto selecionável (provavelmente é digitalizado). O OCR está disponível no app para Windows.");
        return texto;
    }
    if (destino === "docx") {
        const paginas = await PDF.textoPorPagina(pdf);
        if (!paginas.some((p) => p.length)) {
            throw new ErroUsuario("Este PDF parece ser um documento digitalizado (imagem). Não é possível extrair texto. Tente um PDF com texto selecionável.");
        }
        const d = await import("docx");
        const filhos = [];
        paginas.forEach((blocos, i) => {
            if (i > 0) filhos.push(new d.Paragraph({ children: [new d.PageBreak()] }));
            for (const b of blocos) filhos.push(new d.Paragraph({ children: [new d.TextRun({ text: b, font: "Calibri", size: 22 })] }));
        });
        return await d.Packer.toBlob(new d.Document({ sections: [{ children: filhos }] }));
    }
    const linhas = await pdfParaLinhas(pdf);
    if (destino === "xlsx") return await linhasParaXlsx(linhas);
    if (destino === "csv") return linhasParaCsv(linhas);
    throw new ErroUsuario("Conversão não suportada.");
}

/** Nome do arquivo convertido, com a mesma regra do servidor (várias imagens → ZIP). */
export function nomeConvertido(nomeOriginal, origem, destino) {
    const b = base(nomeOriginal).replace(/[^\w\-. ]/g, "_").trim() || "arquivo";
    return ["png", "jpg", "webp"].includes(destino) && !IMAGENS.includes(origem) ? `${b}_${destino.toUpperCase()}s.zip` : `${b}.${destino}`;
}

/** Linhas de uma planilha ou de um PDF (detecção de tabela), para a prévia. */
export async function linhasDe(arquivo) {
    return ext(arquivo.name) === "pdf" ? await pdfParaLinhas(arquivo) : await lerTabela(arquivo);
}

/** Prévia em HTML (até `limite` linhas, 10 colunas), no mesmo formato do pandas.to_html do servidor. */
export function htmlTabela(linhas, limite = 100) {
    const esc = (v) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const curta = (v) => { const t = String(v ?? ""); return t.length > 60 ? t.slice(0, 60) + "…" : t; };
    const [cab = [], ...corpo] = linhas.slice(0, limite + 1);
    const cols = cab.slice(0, 10);
    return `<table class="tabela-preview"><thead><tr>${cols.map((c) => `<th>${esc(curta(c))}</th>`).join("")}</tr></thead>` +
        `<tbody>${corpo.map((l) => `<tr>${cols.map((_, j) => `<td>${esc(curta(l[j]))}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
}

// ── Utilitários de arquivo ────────────────────────────────────────────────────
export async function comprimirArquivos(arquivos, formato = "zip") {
    if (!arquivos.length) throw new ErroUsuario("Selecione pelo menos 1 arquivo");
    if (formato !== "tar.gz") return { dados: await zipar(arquivos.map((a) => ({ nome: a.name, dados: a }))), nome: "Prisma_Comprimido.zip" };
    // TAR (ustar) montado à mão + gzip nativo do navegador
    const partes = [];
    const cabecalho = (nome, tamanho) => {
        const h = new Uint8Array(512), enc = new TextEncoder();
        const escreve = (s, off, len) => h.set(enc.encode(s).slice(0, len), off);
        escreve(nome, 0, 100); escreve("0000644\0", 100, 8); escreve("0000000\0", 108, 8); escreve("0000000\0", 116, 8);
        escreve(tamanho.toString(8).padStart(11, "0") + "\0", 124, 12);
        escreve(Math.floor(Date.now() / 1000).toString(8).padStart(11, "0") + "\0", 136, 12);
        escreve("        ", 148, 8); escreve("0", 156, 1); escreve("ustar\0", 257, 6); escreve("00", 263, 2);
        const soma = h.reduce((a, b) => a + b, 0);
        escreve(soma.toString(8).padStart(6, "0") + "\0 ", 148, 8);
        return h;
    };
    for (const a of arquivos) {
        const dados = await bytesDe(a);
        const nome = new TextEncoder().encode(a.name).length > 99 ? `arquivo_${partes.length}.${ext(a.name)}` : a.name;
        partes.push(cabecalho(nome, dados.length), dados, new Uint8Array((512 - (dados.length % 512)) % 512));
    }
    partes.push(new Uint8Array(1024));
    const gz = new Blob(partes).stream().pipeThrough(new CompressionStream("gzip"));
    return { dados: await new Response(gz).blob(), nome: "Prisma_Comprimido.tar.gz" };
}

export async function zipComSenha(arquivos, senha) {
    if (!arquivos.length) throw new ErroUsuario("Selecione pelo menos 1 arquivo");
    if (!senha || !senha.trim()) throw new ErroUsuario("A senha é obrigatória");
    return { dados: await zipar(arquivos.map((a) => ({ nome: a.name, dados: a })), { senha }), nome: "Prisma_Protegido.zip" };
}

// Mesmo formato do core/file_tools.py (o arquivo cifrado num lado abre no outro).
// v2 (atual): "PRSM" | 0x02 | iterações uint32 BE | salt 16 | prefixo do nonce 7  (cabeçalho = 32 bytes)
//   blocos de 1 MiB: AES-256-GCM(nonce = prefixo || índice uint32 BE || 1 se último, aad = cabeçalho)
// v1 (antigo, só leitura): salt 16 | IV 16 | AES-256-CBC/PKCS7, PBKDF2-SHA256 480000x
const ENC_MAGIC = [0x50, 0x52, 0x53, 0x4d], ENC_ITER = 600000, ENC_BLOCO = 1024 * 1024, ENC_CAB = 32;
const MSG_ENC_INVALIDO = "Senha incorreta ou arquivo adulterado/corrompido.";

async function chaveAes(senha, salt, algoritmo, iteracoes) {
    const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(senha), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations: iteracoes },
        material, { name: algoritmo, length: 256 }, false, ["encrypt", "decrypt"]);
}
function nonceGcm(prefixo, indice, ultimo) {
    const n = new Uint8Array(12);
    n.set(prefixo, 0);
    new DataView(n.buffer).setUint32(7, indice, false);
    n[11] = ultimo ? 1 : 0;
    return n;
}

export async function criptografar(arquivo, senha) {
    if (!senha || !senha.trim()) throw new ErroUsuario("A senha é obrigatória");
    const salt = crypto.getRandomValues(new Uint8Array(16)), prefixo = crypto.getRandomValues(new Uint8Array(7));
    const cab = new Uint8Array(ENC_CAB);
    cab.set(ENC_MAGIC, 0); cab[4] = 2; new DataView(cab.buffer).setUint32(5, ENC_ITER, false);
    cab.set(salt, 9); cab.set(prefixo, 25);
    const chave = await chaveAes(senha, salt, "AES-GCM", ENC_ITER);
    const partes = [cab], total = arquivo.size, nBlocos = Math.max(1, Math.ceil(total / ENC_BLOCO));
    for (let i = 0; i < nBlocos; i++) {
        const texto = new Uint8Array(await arquivo.slice(i * ENC_BLOCO, (i + 1) * ENC_BLOCO).arrayBuffer());
        partes.push(new Uint8Array(await crypto.subtle.encrypt(
            { name: "AES-GCM", iv: nonceGcm(prefixo, i, i === nBlocos - 1), additionalData: cab }, chave, texto)));
    }
    return { dados: new Blob(partes), nome: `Prisma_${arquivo.name}.enc` };
}

async function descriptografarV2(arquivo, senha) {
    const cab = new Uint8Array(await arquivo.slice(0, ENC_CAB).arrayBuffer());
    const iter = new DataView(cab.buffer).getUint32(5, false);
    if (cab[4] !== 2 || iter < 100000 || iter > 10000000) throw new ErroUsuario("Arquivo criptografado inválido ou de uma versão desconhecida.");
    const chave = await chaveAes(senha, cab.slice(9, 25), "AES-GCM", iter);
    const prefixo = cab.slice(25, 32), tam = ENC_BLOCO + 16, corpo = arquivo.size - ENC_CAB;
    const nBlocos = Math.max(1, Math.ceil(corpo / tam)), partes = [];
    if (corpo < 16) throw new ErroUsuario(MSG_ENC_INVALIDO);
    for (let i = 0; i < nBlocos; i++) {
        const ini = ENC_CAB + i * tam;
        const bloco = new Uint8Array(await arquivo.slice(ini, ini + tam).arrayBuffer());
        try {
            partes.push(new Uint8Array(await crypto.subtle.decrypt(
                { name: "AES-GCM", iv: nonceGcm(prefixo, i, i === nBlocos - 1), additionalData: cab }, chave, bloco)));
        } catch { throw new ErroUsuario(MSG_ENC_INVALIDO); }
    }
    return new Blob(partes);
}

async function descriptografarV1(arquivo, senha) {
    const bytes = await bytesDe(arquivo);
    try {
        return new Blob([await crypto.subtle.decrypt({ name: "AES-CBC", iv: bytes.slice(16, 32) },
            await chaveAes(senha, bytes.slice(0, 16), "AES-CBC", 480000), bytes.slice(32))]);
    } catch { throw new ErroUsuario("Senha incorreta ou arquivo corrompido."); }
}

export async function descriptografar(arquivo, senha) {
    if (!senha || !senha.trim()) throw new ErroUsuario("A senha é obrigatória");
    if (arquivo.size < 48) throw new ErroUsuario("Arquivo criptografado inválido ou corrompido.");
    const ini = new Uint8Array(await arquivo.slice(0, 4).arrayBuffer());
    const v2 = ENC_MAGIC.every((b, i) => ini[i] === b);
    const dados = v2 ? await descriptografarV2(arquivo, senha) : await descriptografarV1(arquivo, senha);
    const n = arquivo.name;
    return { dados, nome: n.endsWith(".enc") ? n.slice(0, -4) : `descriptografado_${n}` };
}

export async function calcularHashes(arquivo) {
    const SparkMD5 = (await import("spark-md5")).default;
    const buf = await arquivo.arrayBuffer();
    const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
    const [sha1, sha256] = await Promise.all([crypto.subtle.digest("SHA-1", buf), crypto.subtle.digest("SHA-256", buf)]);
    const fmt = (v) => { const u = ["B", "KB", "MB", "GB"]; let i = 0; while (v >= 1024 && i < 3) { v /= 1024; i++; } return `${v.toFixed(1)} ${u[i]}`; };
    return { md5: SparkMD5.ArrayBuffer.hash(buf), sha1: hex(sha1), sha256: hex(sha256), tamanho_bytes: buf.byteLength, tamanho_formatado: fmt(buf.byteLength), nome: arquivo.name };
}

export async function renomearEmLote(arquivos, padrao, inicio = 1) {
    inicio = Number.isFinite(inicio) ? Math.max(0, inicio) : 1;
    if (!arquivos.length) throw new ErroUsuario("Selecione pelo menos 1 arquivo");
    padrao = (padrao || "").replace(/[^\w\-_ {}]/gu, "").trim().slice(0, 100) || "arquivo_{n}";
    const itens = arquivos.map((a, i) => {
        const num = String(i + inicio).padStart(3, "0");
        const e = ext(a.name) ? "." + ext(a.name) : "";
        return { nome: (padrao.includes("{n}") ? padrao.replace(/\{n\}/g, num) : `${padrao}_${num}`) + e, dados: a };
    });
    return { dados: await zipar(itens), nome: "Prisma_Renomeados.zip" };
}

export async function mesclarPlanilhas(arquivos, formato = "xlsx") {
    if (arquivos.length < 2) throw new ErroUsuario("Selecione pelo menos 2 arquivos");
    if (!["xlsx", "csv", "json"].includes(formato)) formato = "xlsx";
    const colunas = [], registros = [];
    for (const a of arquivos) {
        if (!["csv", "xlsx", "xls", "json"].includes(ext(a.name))) continue;
        const [cab = [], ...corpo] = await lerTabela(a);
        cab.forEach((c) => { if (!colunas.includes(c)) colunas.push(c); });
        for (const l of corpo) registros.push(Object.fromEntries(cab.map((c, j) => [c, l[j]])));
    }
    if (!registros.length) throw new ErroUsuario("Nenhum dado válido para mesclar.");
    const linhas = [colunas, ...registros.map((r) => colunas.map((c) => r[c] ?? ""))];
    const dados = formato === "csv" ? linhasParaCsv(linhas) : formato === "json" ? linhasParaJson(linhas) : await linhasParaXlsx(linhas);
    return { dados, nome: `Prisma_Planilhas_Mescladas.${formato}` };
}

export async function gerarQr(texto, corFrente = "#000000", corFundo = "#FFFFFF", escala = 10) {
    if (!texto || !texto.trim()) throw new ErroUsuario("Digite um texto ou URL para gerar o QR Code.");
    const QR = (await import("qrcode")).default;
    const cor = (c, padrao) => (/^#[0-9a-f]{6}$/i.test(c || "") ? c : padrao);
    const url = await QR.toDataURL(texto.trim(), { errorCorrectionLevel: "H", margin: 4, scale: escala,
        color: { dark: cor(corFrente, "#000000"), light: cor(corFundo, "#FFFFFF") } });
    return { dados: await (await fetch(url)).blob(), nome: "Prisma_QRCode.png" };
}

export async function lerQr(arquivo) {
    const jsQR = (await import("jsqr")).default;
    const bmp = await carregarImagem(arquivo);
    for (const escala of [1, 0.5, 2]) {  // tenta tamanhos diferentes: ajuda com fotos grandes/pequenas
        const w = Math.round(bmp.width * escala), h = Math.round(bmp.height * escala);
        if (w < 40 || w * h > 16e6) continue;
        const ctx = canvasDe(bmp, w, h, true).getContext("2d");
        const r = jsQR(ctx.getImageData(0, 0, w, h).data, w, h);
        if (r?.data?.trim()) return [{ tipo: "QRCODE", dados: r.data.trim() }];
    }
    throw new ErroUsuario("Nenhum QR Code legível foi encontrado na imagem. Certifique-se de enviar uma imagem nítida contendo um QR Code.");
}

/** Cores dominantes (agrupamento por tolerância, como o extcolors). */
export async function extrairPaleta(arquivo, nCores = 8, tolerancia = 32) {
    nCores = Math.min(Math.max(parseInt(nCores, 10) || 8, 3), 16);
    const bmp = await carregarImagem(arquivo);
    const esc = Math.min(1, 250 / Math.max(bmp.width, bmp.height));
    const w = Math.max(1, Math.round(bmp.width * esc)), h = Math.max(1, Math.round(bmp.height * esc));
    const px = canvasDe(bmp, w, h, true).getContext("2d").getImageData(0, 0, w, h).data;
    const grupos = [];
    for (let i = 0; i < px.length; i += 4) {
        const r = px[i], g = px[i + 1], b = px[i + 2];
        let alvo = null;
        for (const gr of grupos) {
            if (Math.abs(gr.r - r) <= tolerancia && Math.abs(gr.g - g) <= tolerancia && Math.abs(gr.b - b) <= tolerancia) { alvo = gr; break; }
        }
        if (alvo) { alvo.sr += r; alvo.sg += g; alvo.sb += b; alvo.n++; }
        else if (grupos.length < 512) grupos.push({ r, g, b, sr: r, sg: g, sb: b, n: 1 });
    }
    const total = w * h;
    return grupos.sort((a, b) => b.n - a.n).slice(0, nCores).map((gr) => {
        const r = Math.round(gr.sr / gr.n), g = Math.round(gr.sg / gr.n), b = Math.round(gr.sb / gr.n);
        const hex = "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
        return { hex, rgb: `rgb(${r}, ${g}, ${b})`, r, g, b, percentual: Math.round((gr.n / total) * 1000) / 10 };
    });
}

export { formatarTamanho };
