/**
 * cdn.js — Arquivos de código baixados do jsDelivr em tempo de execução (versões FIXAS).
 *
 * Ficam na CDN só os que passam do limite de 25 MiB por arquivo da hospedagem
 * (ffmpeg-core.wasm tem 31 MB; o wasm do onnxruntime, 26 MB). Cada um é verificado
 * pelo SHA-256 de engine/integridade.json antes de ser usado (ver util.js:urlVerificada).
 * O MuPDF é servido pelo próprio site (/vendor/mupdf).
 *
 * Ao trocar uma versão aqui, rode:  node gerar-integridade.mjs
 */
export const CDN = {
    ffmpegCore: "https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/esm",
    transformers: "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js",
    // Versão do onnxruntime-web embutida no transformers 4.3.2 (variante "asyncify":
    // serve tanto para WebGPU quanto para CPU)
    ort: "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.0-dev.20260914-8d85527a0/dist",
};

/** [url, cópia local no node_modules para conferência (ou null)] */
export const ARQUIVOS_CDN = [
    [`${CDN.ffmpegCore}/ffmpeg-core.js`, "node_modules/@ffmpeg/core/dist/esm/ffmpeg-core.js"],
    [`${CDN.ffmpegCore}/ffmpeg-core.wasm`, "node_modules/@ffmpeg/core/dist/esm/ffmpeg-core.wasm"],
    [CDN.transformers, null],
    [`${CDN.ort}/ort-wasm-simd-threaded.asyncify.mjs`, null],
    [`${CDN.ort}/ort-wasm-simd-threaded.asyncify.wasm`, null],
];
