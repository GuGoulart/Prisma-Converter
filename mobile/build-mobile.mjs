// Monta mobile/www: a versão web do Prisma em modo app (PRISMA_APP=1, sem landing page)
// + a ponte nativa (nativo.js). Depois: npx cap sync android && cd android && ./gradlew assembleRelease
//
//   cd web && npm ci && cd ../mobile && npm ci && npm run build
import { build } from "esbuild";
import { execSync } from "node:child_process";
import { cpSync, existsSync, rmSync } from "node:fs";

const raiz = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const web = `${raiz}web`;
const www = new URL("./www/", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");

execSync("node build-engine.mjs", { cwd: web, stdio: "inherit" });
const py = process.platform === "win32" ? "python" : "python3";
execSync(`${py} build.py`, { cwd: web, stdio: "inherit", env: { ...process.env, PRISMA_APP: "1" } });

rmSync(www, { recursive: true, force: true });
cpSync(`${web}/dist`, www, { recursive: true, filter: (s) => !s.endsWith(".map") });
for (const f of ["_headers", "_redirects", "404.html"]) rmSync(`${www}${f}`, { force: true });

await build({
    entryPoints: ["nativo.js"],
    outfile: `${www}engine/nativo.js`,
    bundle: true,
    format: "esm",
    minify: true,
    target: ["es2022"],
    logLevel: "info",
});
if (!existsSync(`${www}index.html`)) throw new Error("www/index.html não foi gerado");
console.log("[mobile] www pronto");

// O site (web/dist) ficou em modo app: refaça "npm run build" em web/ antes de publicar o site
execSync(`${py} build.py`, { cwd: web, stdio: "inherit" });
