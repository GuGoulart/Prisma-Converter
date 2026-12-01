/**
 * transcricao.js — Áudio → texto/SRT/JSON com Whisper rodando no navegador (transformers.js).
 * O modelo é baixado da Hugging Face na 1ª vez e fica no cache do navegador.
 */
import { CDN, ErroUsuario, base, urlVerificada, avisarProgresso } from "./util.js";
import { paraWav16k } from "./midia.js";

// No navegador, "medium"/"large" seriam pesados demais (centenas de MB): usam o small.
const MODELOS = { tiny: "onnx-community/whisper-tiny", base: "onnx-community/whisper-base", small: "onnx-community/whisper-small" };
const IDIOMAS = { pt: "portuguese", en: "english", es: "spanish" };
const ROTULO_IDIOMA = { pt: "pt-BR", en: "en-US", es: "es-ES", auto: "auto" };

/** Progresso somado de todos os arquivos do modelo (são vários, baixados em paralelo). */
function progressoModelo() {
    const arquivos = {};
    return (ev) => {
        if (ev?.status !== "progress" || !ev.total) return;
        arquivos[ev.file] = [ev.loaded || 0, ev.total];
        const [feito, total] = Object.values(arquivos).reduce((a, [l, t]) => [a[0] + l, a[1] + t], [0, 0]);
        avisarProgresso(Math.min(0.99, feito / total), "Baixando o modelo de IA (só na 1ª vez)…");
    };
}

const _pipes = {};
async function obterPipeline(modelo) {
    if (!_pipes[modelo]) {
        _pipes[modelo] = (async () => {
            // transformers.js e o onnxruntime vêm do jsDelivr, conferidos pelo SHA-256
            const [modulo, ortMjs, ortWasm] = await Promise.all([
                urlVerificada(CDN.transformers, "text/javascript"),
                urlVerificada(`${CDN.ort}/ort-wasm-simd-threaded.asyncify.mjs`, "text/javascript"),
                urlVerificada(`${CDN.ort}/ort-wasm-simd-threaded.asyncify.wasm`, "application/wasm", "Baixando o motor de IA (só na 1ª vez)…"),
            ]);
            const { pipeline, env } = await import(/* @vite-ignore */ modulo);
            env.backends.onnx.wasm.wasmPaths = { mjs: ortMjs, wasm: ortWasm };
            // "gpu" in navigator não garante uma placa utilizável: pede o adaptador de verdade
            let temGpu = false;
            try { temGpu = !!(await navigator.gpu?.requestAdapter()); } catch { /* sem WebGPU */ }
            if (temGpu) {
                try { return await pipeline("automatic-speech-recognition", modelo, { dtype: "q8", device: "webgpu", progress_callback: progressoModelo() }); }
                catch (e) { console.warn("[transcricao] WebGPU falhou, usando CPU:", e); }
            }
            return await pipeline("automatic-speech-recognition", modelo, { dtype: "q8", device: "wasm", progress_callback: progressoModelo() });
        })();
        _pipes[modelo].catch(() => { delete _pipes[modelo]; });  // permite tentar de novo
    }
    return _pipes[modelo];
}

async function audio16k(arquivo) {
    const ctx = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 16000, 16000);
    let buf;
    try {
        buf = await ctx.decodeAudioData(await arquivo.arrayBuffer());
    } catch {
        // Formato que o navegador não decodifica (ex.: WMA/APE): converte com FFmpeg
        buf = await ctx.decodeAudioData((await paraWav16k(arquivo)).buffer);
    }
    if (buf.sampleRate === 16000 && buf.numberOfChannels === 1) return buf.getChannelData(0);
    const off = new OfflineAudioContext(1, Math.ceil(buf.duration * 16000), 16000);
    const src = off.createBufferSource();
    src.buffer = buf; src.connect(off.destination); src.start();
    return (await off.startRendering()).getChannelData(0);
}

const srt = (s) => {
    const ms = Math.round((s % 1) * 1000), t = Math.floor(s);
    const p = (n, k = 2) => String(n).padStart(k, "0");
    return `${p(Math.floor(t / 3600))}:${p(Math.floor((t % 3600) / 60))}:${p(t % 60)},${p(ms, 3)}`;
};
const fmtDur = (s) => { s = Math.floor(s); const m = String(Math.floor((s % 3600) / 60)).padStart(2, "0"), ss = String(s % 60).padStart(2, "0"); return s >= 3600 ? `${String(Math.floor(s / 3600)).padStart(2, "0")}:${m}:${ss}` : `${m}:${ss}`; };

export async function transcrever(arquivo, { idioma = "auto", formato = "txt", modelo = "small" } = {}) {
    const dados = await audio16k(arquivo);
    const duracao = dados.length / 16000;
    if (duracao < 0.3) throw new ErroUsuario("O áudio é curto demais para transcrever.");
    const asr = await obterPipeline(MODELOS[modelo] || MODELOS.small);
    const opcoes = { return_timestamps: true, chunk_length_s: 30, stride_length_s: 5, task: "transcribe" };
    if (IDIOMAS[idioma]) opcoes.language = IDIOMAS[idioma];
    const r = await asr(dados, opcoes);
    const trechos = (r.chunks || []).map((c) => ({ ini: c.timestamp?.[0] ?? 0, fim: c.timestamp?.[1] ?? duracao, texto: String(c.text || "").trim() }))
        .filter((c) => c.texto);
    const texto = (String(r.text || "").trim()) || "Nenhuma fala audível ou inteligível foi detectada no arquivo enviado.";

    let conteudo;
    if (formato === "srt") {
        conteudo = (trechos.length ? trechos : [{ ini: 0, fim: duracao, texto }])
            .map((c, i) => `${i + 1}\n${srt(c.ini)} --> ${srt(c.fim)}\n${c.texto}\n`).join("\n");
    } else if (formato === "json") {
        conteudo = JSON.stringify({ ok: true, transcricao: texto, idioma: ROTULO_IDIOMA[idioma] || idioma, duracao_segundos: +duracao.toFixed(2),
            segmentos: trechos.map((c, i) => ({ segmento: i + 1, inicio: +c.ini.toFixed(2), fim: +c.fim.toFixed(2), texto: c.texto })),
            motor: "Prisma Web · Whisper (transformers.js)" }, null, 2);
    } else {
        conteudo = `==================================================\n TRANSCRIÇÃO DE ÁUDIO — PRISMA\n==================================================\n` +
            `Idioma: ${ROTULO_IDIOMA[idioma] || idioma} | Duração: ${fmtDur(duracao)}\n\n${texto}\n`;
    }
    return { dados: new Blob([conteudo], { type: "text/plain;charset=utf-8" }), nome: `transcricao_${base(arquivo.name)}.${formato}`, texto };
}
