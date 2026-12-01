/**
 * nativo.js — Ponte entre o Prisma (versão web) e o Android, via Capacitor.
 *
 * A WebView do Android ignora <a download>, então os resultados são gravados no cache
 * do app e entregues à tela "Compartilhar" do Android (salvar em Arquivos, Drive,
 * WhatsApp...). Links externos abrem no navegador do celular.
 */
import { Capacitor } from "@capacitor/core";
import { Directory, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";

const BLOCO = 3 * 1024 * 1024;   // múltiplo de 3: cada pedaço vira base64 sem padding no meio

function paraBase64(bytes) {
    let s = "";
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(s);
}

const nomeSeguro = (n) => (n || "arquivo").replace(/[\\/:*?"<>|\x00-\x1f]+/g, "_").slice(0, 150);

async function salvar(blob, nome) {
    const path = `Prisma/${Date.now()}_${nomeSeguro(nome)}`;
    // Grava em pedaços para não montar uma string base64 gigante na memória
    for (let ini = 0; ini < Math.max(blob.size, 1); ini += BLOCO) {
        const pedaco = new Uint8Array(await blob.slice(ini, ini + BLOCO).arrayBuffer());
        const op = ini === 0 ? Filesystem.writeFile : Filesystem.appendFile;
        await op({ path, data: paraBase64(pedaco), directory: Directory.Cache, recursive: true });
    }
    const { uri } = await Filesystem.getUri({ path, directory: Directory.Cache });
    await Share.share({ title: nome, files: [uri], dialogTitle: `Salvar ou enviar ${nome}` });
}

if (Capacitor.isNativePlatform()) {
    window.PrismaNativo = { salvar };
    // Links para fora do app (GitHub, Hugging Face...) abrem no navegador do celular
    document.addEventListener("click", (ev) => {
        const a = ev.target.closest?.("a[href^='http']");
        if (a && new URL(a.href).origin !== location.origin) {
            ev.preventDefault();
            location.href = a.href;   // o Capacitor entrega URLs externas ao navegador do sistema
        }
    }, true);
}
