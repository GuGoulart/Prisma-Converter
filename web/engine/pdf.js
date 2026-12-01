/**
 * pdf.js — Ferramentas de PDF no navegador com MuPDF (WebAssembly).
 * É o mesmo motor do PyMuPDF usado em core/pdf_tools.py, então os resultados batem.
 */
import { MUPDF_LOCAL, ErroUsuario, base, bytesDe, zipar, carregarImagem, canvasDe, canvasParaBlob } from "./util.js";

let _mupdf = null;
export async function mupdf() {
    if (!_mupdf) _mupdf = await import(/* @vite-ignore */ MUPDF_LOCAL);
    return _mupdf;
}

async function abrir(arquivo, senha = null) {
    const m = await mupdf();
    let doc;
    try {
        doc = new m.PDFDocument(await bytesDe(arquivo));
    } catch {
        throw new ErroUsuario(`'${arquivo.name}' não é um PDF válido ou está corrompido.`);
    }
    if (doc.needsPassword()) {
        if (!senha) throw new ErroUsuario(`'${arquivo.name}' está protegido por senha.`);
        if (!doc.authenticatePassword(senha)) throw new ErroUsuario("Senha incorreta.");
    }
    return doc;
}

const salvar = (doc, opcoes = "garbage=compact,compress") => doc.saveToBuffer(opcoes).asUint8Array().slice();

/** "1-3, 5" → [[0,2],[4,4]] (índices base 0), igual ao parser do Python. */
export function parseIntervalos(texto, total) {
    const intervalos = [];
    for (const parte of String(texto || "").split(",").map((p) => p.trim()).filter(Boolean)) {
        if (parte.includes("-")) {
            const [a, b] = parte.split("-").map((x) => parseInt(x, 10));
            if (Number.isNaN(a) || Number.isNaN(b)) continue;
            const ini = Math.max(0, a - 1), fim = Math.min(total - 1, b - 1);
            if (ini <= fim) intervalos.push([ini, fim]);
        } else {
            const p = parseInt(parte, 10) - 1;
            if (p >= 0 && p < total) intervalos.push([p, p]);
        }
    }
    return intervalos;
}

function novoDocCom(m, origem, paginas) {
    const novo = new m.PDFDocument();
    const mapa = novo.newGraftMap();
    for (const p of paginas) mapa.graftPage(-1, origem, p);
    return novo;
}

export async function mesclar(arquivos) {
    if (arquivos.length < 2) throw new ErroUsuario("Selecione pelo menos 2 arquivos");
    const m = await mupdf();
    const saida = new m.PDFDocument();
    for (const a of arquivos) {
        const doc = await abrir(a);
        const mapa = saida.newGraftMap();  // um mapa por origem: recursos compartilhados não duplicam
        for (let i = 0; i < doc.countPages(); i++) mapa.graftPage(-1, doc, i);
    }
    return { dados: salvar(saida), nome: "Prisma_Mesclado.pdf" };
}

export async function dividir(arquivo, modo = "individual", parametro = "") {
    const m = await mupdf();
    const doc = await abrir(arquivo);
    const total = doc.countPages();
    let intervalos;
    if (modo === "fixo") {
        const passo = Math.max(1, parseInt(parametro, 10) || 1);
        intervalos = [];
        for (let i = 0; i < total; i += passo) intervalos.push([i, Math.min(i + passo - 1, total - 1)]);
    } else if (modo === "custom") {
        intervalos = parseIntervalos(parametro, total);
        if (!intervalos.length) throw new ErroUsuario("Nenhum intervalo válido encontrado. Use o formato '1-3, 5, 7-10'.");
    } else {
        intervalos = Array.from({ length: total }, (_, i) => [i, i]);
    }
    const itens = intervalos.map(([ini, fim], idx) => {
        const paginas = Array.from({ length: fim - ini + 1 }, (_, k) => ini + k);
        return { nome: `parte_${idx + 1}.pdf`, dados: salvar(novoDocCom(m, doc, paginas)) };
    });
    return { dados: await zipar(itens), nome: "Prisma_Dividido.zip" };
}

export async function proteger(arquivo, senha) {
    if (!senha) throw new ErroUsuario("Arquivo e senha são obrigatórios");
    // A string de opções do MuPDF usa , e = como separadores: valida ANTES de montar
    if (/[,=]/.test(senha)) throw new ErroUsuario("A senha não pode conter vírgula (,) nem sinal de igual (=).");
    const doc = await abrir(arquivo);
    // Como no app Windows: senha para ABRIR (dono = usuário; sem restrições de permissão)
    const opts = `garbage=compact,compress,encrypt=aes-256,owner-password=${senha},user-password=${senha}`;
    return { dados: salvar(doc, opts), nome: "Prisma_Protegido.pdf" };
}

export async function desproteger(arquivo, senha) {
    if (!senha) throw new ErroUsuario("Arquivo e senha são obrigatórios");
    const doc = await abrir(arquivo, senha);
    return { dados: salvar(doc, "garbage=compact,compress,decrypt"), nome: "Prisma_Desprotegido.pdf" };
}

/** Percorre as imagens (XObject) de todas as páginas, sem repetir objetos. */
function* imagensDoDoc(doc) {
    const vistos = new Set();
    for (let i = 0; i < doc.countPages(); i++) {
        const xobjs = doc.findPage(i).getInheritable("Resources").get("XObject");
        if (!xobjs || xobjs.isNull() || !xobjs.isDictionary()) continue;
        const chaves = [];
        xobjs.forEach((valor, chave) => chaves.push([chave, valor]));
        for (const [, ref] of chaves) {
            if (!ref.isIndirect()) continue;
            const num = ref.asIndirect();
            if (vistos.has(num)) continue;
            vistos.add(num);
            const obj = ref.resolve();
            if (obj.get("Subtype").isName() && obj.get("Subtype").asName() === "Image") yield { ref, obj, num };
        }
    }
}

export async function comprimir(arquivo, nivel = "media") {
    const m = await mupdf();
    const doc = await abrir(arquivo);
    if (["media", "alta"].includes(nivel)) {
        const qualidade = nivel === "alta" ? 0.4 : 0.75;
        const maxDim = nivel === "alta" ? 1200 : 2000;
        for (const { ref, obj } of imagensDoDoc(doc)) {
            try {
                // Imagens com transparência/máscara ou 1 bit ficam como estão
                if (!obj.get("SMask").isNull() || !obj.get("Mask").isNull() || obj.get("ImageMask").isBoolean()) continue;
                const img = doc.loadImage(ref);
                if (img.getBitsPerComponent() < 8) continue;
                const pix = img.toPixmap();
                const bmp = await createImageBitmap(new Blob([pix.asPNG()], { type: "image/png" }));
                const esc = Math.min(1, maxDim / Math.max(bmp.width, bmp.height));
                const w = Math.max(1, Math.round(bmp.width * esc)), h = Math.max(1, Math.round(bmp.height * esc));
                const jpg = new Uint8Array(await (await canvasParaBlob(canvasDe(bmp, w, h, true), "image/jpeg", qualidade)).arrayBuffer());
                const antes = obj.readRawStream().getLength();
                if (jpg.length >= antes) continue;  // não piora imagens já pequenas
                obj.writeRawStream(jpg);
                for (const k of ["DecodeParms", "Decode", "Interpolate"]) obj.delete(k);
                obj.put("Filter", doc.newName("DCTDecode"));
                obj.put("Width", w);
                obj.put("Height", h);
                obj.put("ColorSpace", doc.newName("DeviceRGB"));
                obj.put("BitsPerComponent", 8);
            } catch { /* imagem com formato exótico: mantém a original */ }
        }
    }
    const dados = salvar(doc, "garbage=deduplicate,compress,compress-images,compress-fonts,clean");
    // Igual ao Python: se não diminuiu, devolve o original
    const original = await bytesDe(arquivo);
    return { dados: dados.length < original.length ? dados : original, nome: "Prisma_Comprimido.pdf" };
}

/** Texto → bytes WinAnsi (Latin-1) com parênteses e barras escapados para o content stream. */
export function textoPdf(texto) {
    let s = "";
    for (const ch of texto) {
        const c = ch.charCodeAt(0);
        const b = c < 256 ? c : 63; // '?' para caracteres fora do Latin-1
        if (b === 40 || b === 41 || b === 92) s += "\\" + String.fromCharCode(b);
        else if (b < 32 || b > 126) s += "\\" + b.toString(8).padStart(3, "0");
        else s += String.fromCharCode(b);
    }
    return s;
}

export async function marcaDagua(arquivo, texto, opacidade = 0.3) {
    opacidade = Math.max(0.05, Math.min(1, opacidade));
    if (!texto) throw new ErroUsuario("Arquivo e texto são obrigatórios");
    const m = await mupdf();
    const doc = await abrir(arquivo);
    for (let i = 0; i < doc.countPages(); i++) {
        const pagina = doc.findPage(i);
        const [x0, y0, x1, y1] = doc.loadPage(i).getBounds();
        const w = x1 - x0, h = y1 - y0;
        // Cabe na largura (Helvetica ≈ 0,55 × tamanho por caractere) e fica centralizado
        const tamanho = Math.max(8, Math.min(72, (w * 0.85) / (texto.length * 0.55)));
        const larguraTexto = texto.length * 0.55 * tamanho;
        let res = pagina.getInheritable("Resources");
        if (res.isNull()) { res = doc.newDictionary(); pagina.put("Resources", res); }
        for (const chave of ["Font", "ExtGState"]) {
            if (res.get(chave).isNull()) res.put(chave, doc.newDictionary());
        }
        res.get("Font").put("FPrisma", doc.addObject({ Type: doc.newName("Font"), Subtype: doc.newName("Type1"),
            BaseFont: doc.newName("Helvetica"), Encoding: doc.newName("WinAnsiEncoding") }));
        res.get("ExtGState").put("GPrisma", doc.addObject({ Type: doc.newName("ExtGState"), ca: opacidade, CA: opacidade }));
        // y = meio da página (a origem do PDF fica embaixo)
        const x = x0 + Math.max(0, (w - larguraTexto) / 2), y = y0 + h / 2;
        const conteudo = `q /GPrisma gs 0.5 0.5 0.5 rg BT /FPrisma ${tamanho.toFixed(2)} Tf ${x.toFixed(2)} ${y.toFixed(2)} Td (${textoPdf(texto)}) Tj ET Q`;
        const antes = doc.addStream("q\n", {});
        const depois = doc.addStream("\nQ\n" + conteudo + "\n", {});
        const atual = pagina.get("Contents");
        const lista = doc.newArray();
        lista.push(antes);
        if (atual.isArray()) atual.forEach((c) => lista.push(c));
        else if (!atual.isNull()) lista.push(atual);
        lista.push(depois);
        pagina.put("Contents", lista);
    }
    return { dados: salvar(doc), nome: "Prisma_Marcado.pdf" };
}

export async function extrairImagens(arquivo) {
    const doc = await abrir(arquivo);
    const itens = [];
    let n = 1;
    for (const { ref, obj } of imagensDoDoc(doc)) {
        try {
            const filtro = obj.get("Filter");
            if (filtro.isName() && filtro.asName() === "DCTDecode") {
                itens.push({ nome: `imagem_${n++}.jpg`, dados: obj.readRawStream().asUint8Array().slice() });
            } else {
                itens.push({ nome: `imagem_${n++}.png`, dados: doc.loadImage(ref).toPixmap().asPNG() });
            }
        } catch { /* ignora imagem ilegível */ }
    }
    if (!itens.length) throw new ErroUsuario("Este PDF não contém imagens para extrair.");
    return { dados: await zipar(itens), nome: "Prisma_Imagens_PDF.zip" };
}

export async function manipularPaginas(arquivo, remover = "", rotacionar = "") {
    const doc = await abrir(arquivo);
    const total = doc.countPages();
    const rotacoes = {};
    for (const parte of String(rotacionar).split(",").map((p) => p.trim()).filter((p) => p.includes(":"))) {
        const [pg, grau] = parte.split(":").map((x) => parseInt(x, 10));
        if (!Number.isNaN(pg) && !Number.isNaN(grau) && pg >= 1 && pg <= total) rotacoes[pg - 1] = Math.round(grau / 90) * 90;
    }
    const excluir = new Set();
    for (const [ini, fim] of parseIntervalos(remover, total)) for (let i = ini; i <= fim; i++) excluir.add(i);
    const manter = Array.from({ length: total }, (_, i) => i).filter((i) => !excluir.has(i));
    if (!manter.length) throw new ErroUsuario("Operação resultaria em um PDF sem páginas.");
    for (const [idx, grau] of Object.entries(rotacoes)) {
        const pagina = doc.findPage(Number(idx));
        const atual = pagina.getInheritable("Rotate");
        const base0 = atual.isNumber() ? atual.asNumber() : 0;
        pagina.put("Rotate", (((base0 + grau) % 360) + 360) % 360);
    }
    doc.rearrangePages(manter);
    return { dados: salvar(doc), nome: "Prisma_Paginas_Manipuladas.pdf" };
}

// ── Conversões a partir de PDF (usadas pelo conversor) ───────────────────────
export async function paraImagens(arquivo, formato = "png", { primeiraSo = false } = {}) {
    const m = await mupdf();
    const doc = await abrir(arquivo);
    const total = primeiraSo ? 1 : doc.countPages();
    const itens = [];
    for (let i = 0; i < total; i++) {
        const pix = doc.loadPage(i).toPixmap(m.Matrix.scale(2, 2), m.ColorSpace.DeviceRGB, false);
        let dados;
        if (formato === "jpg") dados = pix.asJPEG(92);
        else if (formato === "png") dados = pix.asPNG();
        else {
            const bmp = await createImageBitmap(new Blob([pix.asPNG()], { type: "image/png" }));
            dados = await canvasParaBlob(canvasDe(bmp), `image/${formato}`, 0.92);
        }
        itens.push({ nome: `pagina_${String(i + 1).padStart(3, "0")}.${formato}`, dados });
    }
    return itens;
}

export async function contarPaginas(arquivo) { return (await abrir(arquivo)).countPages(); }

/** Texto por página em blocos (para PDF → TXT/DOCX). */
export async function textoPorPagina(arquivo) {
    const doc = await abrir(arquivo);
    const paginas = [];
    for (let i = 0; i < doc.countPages(); i++) {
        const st = JSON.parse(doc.loadPage(i).toStructuredText("preserve-whitespace").asJSON());
        paginas.push(st.blocks.filter((b) => b.type === "text")
            .map((b) => b.lines.map((l) => l.text).join("\n").trim()).filter(Boolean));
    }
    return paginas;
}

/** Palavras com posição (para detectar tabelas em PDF → XLSX/CSV). */
export async function palavrasPorPagina(arquivo) {
    const doc = await abrir(arquivo);
    const paginas = [];
    for (let i = 0; i < doc.countPages(); i++) {
        const st = JSON.parse(doc.loadPage(i).toStructuredText().asJSON());
        const palavras = [];
        for (const b of st.blocks) {
            if (b.type !== "text") continue;
            for (const l of b.lines) {
                // Divide a linha em palavras mantendo a posição aproximada de cada uma
                const { x, y, w } = l.bbox;
                const texto = l.text;
                const larguraChar = texto.length ? w / texto.length : 0;
                let ini = 0;
                for (const m of texto.matchAll(/\S+/g)) {
                    ini = m.index;
                    palavras.push({ text: m[0], x0: x + ini * larguraChar, x1: x + (ini + m[0].length) * larguraChar, top: y });
                }
            }
        }
        paginas.push(palavras.sort((a, b) => a.top - b.top || a.x0 - b.x0));
    }
    return paginas;
}

/** Imagens → um PDF (uma página por imagem). */
export async function imagensParaPdf(arquivos) {
    const m = await mupdf();
    const doc = new m.PDFDocument();
    for (const a of arquivos) {
        const bmp = await carregarImagem(a);
        const jpg = new Uint8Array(await (await canvasParaBlob(canvasDe(bmp, bmp.width, bmp.height, true), "image/jpeg", 0.92)).arrayBuffer());
        const img = new m.Image(jpg);
        // 150 dpi, como o Pillow no Python
        const w = (bmp.width * 72) / 150, h = (bmp.height * 72) / 150;
        const res = { XObject: { Im0: doc.addImage(img) } };
        const pagina = doc.addPage([0, 0, w, h], 0, res, `q ${w} 0 0 ${h} 0 0 cm /Im0 Do Q`);
        doc.insertPage(-1, pagina);
    }
    return salvar(doc);
}

export { base as _base };
