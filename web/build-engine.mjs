// Empacota o motor web (web/engine) em web/dist/engine com code-splitting:
// cada biblioteca pesada (docx, pptx, xlsx, zip...) só é baixada quando usada.
import { build } from "esbuild";
import { cpSync, mkdirSync, rmSync } from "node:fs";

const DIST = new URL("./dist/", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");

rmSync(`${DIST}engine`, { recursive: true, force: true });
await build({
    entryPoints: ["engine/api.js", "engine/transcricao.js"],
    outdir: `${DIST}engine`,
    bundle: true,
    splitting: true,
    format: "esm",
    minify: true,
    sourcemap: true,
    target: ["es2022", "safari16"],
    chunkNames: "chunks/[name]-[hash]",
    logLevel: "info",
});

// O worker do ffmpeg.wasm precisa estar no MESMO domínio do site
mkdirSync(`${DIST}vendor/ffmpeg`, { recursive: true });
cpSync("node_modules/@ffmpeg/ffmpeg/dist/esm", `${DIST}vendor/ffmpeg`, {
    recursive: true,
    filter: (src) => !src.endsWith(".d.ts") && !src.endsWith(".map"),
});
// MuPDF (~9 MB) servido pelo próprio site: nada de código de CDN sem verificação
mkdirSync(`${DIST}vendor/mupdf`, { recursive: true });
for (const f of ["mupdf.js", "mupdf-wasm.js", "mupdf-wasm.wasm"]) {
    cpSync(`node_modules/mupdf/dist/${f}`, `${DIST}vendor/mupdf/${f}`);
}
console.log("engine ok");
