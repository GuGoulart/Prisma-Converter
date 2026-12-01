// Gera engine/integridade.json: o SHA-256 (formato SRI) de cada arquivo de código que o
// site baixa da CDN em tempo de execução. O navegador recusa o arquivo se o hash não bater
// (fetch com "integrity"), então um pacote adulterado na CDN nunca chega a rodar.
//
// Rode depois de trocar a versão de qualquer URL em engine/util.js:
//     node gerar-integridade.mjs
//
// Quando o mesmo arquivo existe no node_modules (instalado pelo package-lock, que já é
// verificado pelo npm), o script confere que a CDN entrega exatamente os mesmos bytes.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { CDN, ARQUIVOS_CDN } from "./engine/cdn.js";

const sri = (buf) => "sha256-" + createHash("sha256").update(buf).digest("base64");
const saida = {};
for (const [url, local] of ARQUIVOS_CDN) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${r.status} ${url}`);
    const buf = Buffer.from(await r.arrayBuffer());
    if (local && existsSync(local) && sri(readFileSync(local)) !== sri(buf)) {
        throw new Error(`A CDN entregou bytes diferentes do pacote npm: ${url}`);
    }
    saida[url] = sri(buf);
    console.log(`${saida[url]}  ${url}${local && existsSync(local) ? "  (= node_modules)" : ""}`);
}
writeFileSync(new URL("./engine/integridade.json", import.meta.url), JSON.stringify(saida, null, 2) + "\n");
console.log(`engine/integridade.json: ${Object.keys(saida).length} arquivos (${Object.keys(CDN).join(", ")})`);
