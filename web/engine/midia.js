/**
 * midia.js — Áudio e vídeo no navegador com ffmpeg.wasm.
 * Os argumentos do FFmpeg são os mesmos do core/audio_processor.py e core/video_processor.py.
 */
import { CDN, ErroUsuario, ext, base, ehCelular, urlVerificada, avisarProgresso } from "./util.js";

// Arquivos do @ffmpeg/ffmpeg copiados para /vendor/ffmpeg no build (o worker precisa
// ser do mesmo domínio). O núcleo (~31 MB) vem do jsDelivr, conferido pelo SHA-256.
const FFMPEG_JS = "/vendor/ffmpeg/index.js";

let _ffmpeg = null;
let _fila = Promise.resolve();
let _logs = [];
let _aoProgresso = null;

async function obterFFmpeg() {
    if (_ffmpeg) return _ffmpeg;
    const { FFmpeg } = await import(/* @vite-ignore */ FFMPEG_JS);
    const ff = new FFmpeg();
    ff.on("log", ({ message }) => { _logs.push(message); if (_logs.length > 400) _logs.shift(); });
    ff.on("progress", ({ progress }) => {
        const p = Math.max(0, Math.min(1, progress));
        _aoProgresso?.(p);
        avisarProgresso(p, "Processando…");
    });
    const [coreURL, wasmURL] = await Promise.all([
        urlVerificada(`${CDN.ffmpegCore}/ffmpeg-core.js`, "text/javascript"),
        urlVerificada(`${CDN.ffmpegCore}/ffmpeg-core.wasm`, "application/wasm", "Baixando o motor de áudio e vídeo (só na 1ª vez)…"),
    ]);
    await ff.load({ coreURL, wasmURL });
    _ffmpeg = ff;
    return ff;
}

/** Pré-carrega o motor (chamado quando o usuário abre a página de áudio/vídeo). */
export function preCarregar() { obterFFmpeg().catch(() => {}); }

/**
 * Executa o FFmpeg em fila (uma tarefa por vez).
 * entradas: { "nome_no_fs": File|Uint8Array }  saidas: ["arquivo.ext", ...]
 */
/* Metadados que expõem quem gravou e onde (o FFmpeg copia tudo por padrão):
   vídeo sai sem nenhum (GPS, marca/modelo do celular, data); áudio só perde a localização. */
const TAGS_LOCAL = ["location", "location-eng", "com.apple.quicktime.location.ISO6709",
    "com.apple.quicktime.location.accuracy.horizontal", "com.android.capture.fps"];
const EXT_VIDEO = ["mp4", "mkv", "avi", "mov", "webm", "gif", "m4v"];
function semMetadados(args, saidas) {
    const out = [...args];
    for (const s of saidas) {
        const i = out.lastIndexOf(s);
        if (i <= 0) continue;
        const extra = EXT_VIDEO.includes(ext(s)) ? ["-map_metadata", "-1"] : [];
        for (const t of TAGS_LOCAL) extra.push("-metadata", `${t}=`);
        out.splice(i, 0, ...extra);
    }
    return out;
}

export function rodar(args, entradas, saidas, { progresso } = {}) {
    args = semMetadados(args, saidas);
    const tarefa = _fila.then(async () => {
        const ff = await obterFFmpeg();
        _logs = [];
        _aoProgresso = progresso || null;
        const nomes = Object.keys(entradas);
        try {
            for (const nome of nomes) {
                const d = entradas[nome];
                await ff.writeFile(nome, d instanceof Uint8Array ? d : new Uint8Array(await d.arrayBuffer()));
            }
            let codigo;
            try {
                codigo = await ff.exec(["-hide_banner", "-y", ...args]);
            } catch (e) {
                // "Aborted()": o WebAssembly ficou sem memória. Esse motor morreu; o próximo uso cria outro.
                try { ff.terminate(); } catch { /* já encerrado */ }
                _ffmpeg = null;
                const onde = ehCelular() ? "O celular" : "O navegador";
                throw new ErroUsuario(`${onde} ficou sem memória para processar este arquivo. Tente uma resolução menor (720p ou 480p) ou um arquivo mais curto.`, 500);
            }
            const resultado = {};
            for (const s of saidas) {
                try { resultado[s] = await ff.readFile(s); } catch { resultado[s] = null; }
            }
            const ok = codigo === 0 && saidas.every((s) => resultado[s]?.length > 0);
            return { ok, codigo, saidas: resultado, log: _logs.join("\n") };
        } finally {
            _aoProgresso = null;
            for (const n of [...nomes, ...saidas]) { try { await ff.deleteFile(n); } catch { /* não existia */ } }
        }
    });
    _fila = tarefa.catch(() => {});
    return tarefa;
}

function ultimaLinhaErro(log) {
    const linhas = log.split("\n").map((l) => l.trim()).filter((l) => l && !/^\s*(Stream|Duration|Input|Output|Metadata|encoder|major_brand|minor_version|compatible_brands|title|  )/i.test(l));
    return linhas.slice(-1)[0] || "Erro desconhecido no FFmpeg.";
}

async function executar(args, entradas, saida, opts) {
    const r = await rodar(args, entradas, [saida], opts);
    if (!r.ok) throw new ErroUsuario(ultimaLinhaErro(r.log), 500);
    return { dados: r.saidas[saida], log: r.log };
}

/** Duração em segundos (via elemento de mídia do navegador; FFmpeg como reserva). */
export async function duracao(arquivo) {
    const url = URL.createObjectURL(arquivo);
    try {
        const d = await new Promise((ok) => {
            const el = document.createElement(arquivo.type.startsWith("video") ? "video" : "audio");
            el.preload = "metadata";
            el.onloadedmetadata = () => ok(el.duration);
            el.onerror = () => ok(NaN);
            el.src = url;
            setTimeout(() => ok(NaN), 8000);
        });
        if (Number.isFinite(d) && d > 0) return d;
    } finally { URL.revokeObjectURL(url); }
    const r = await rodar(["-i", "in." + (ext(arquivo.name) || "bin")], { ["in." + (ext(arquivo.name) || "bin")]: arquivo }, []);
    const m = /Duration:\s*(\d+):(\d+):(\d+\.\d+)/.exec(r.log);
    return m ? (+m[1]) * 3600 + (+m[2]) * 60 + parseFloat(m[3]) : 0;
}

// ── ÁUDIO ─────────────────────────────────────────────────────────────────────
export const FORMATOS_AUDIO = ["mp3", "wav", "aac", "ogg", "flac", "m4a", "opus"];
export const BITRATES = ["64k", "96k", "128k", "192k", "256k", "320k"];
const CODEC = { mp3: "libmp3lame", wav: "pcm_s16le", aac: "aac", ogg: "libvorbis", flac: "flac", m4a: "aac", opus: "libopus" };
export const EXT_AUDIO = ["mp3", "wav", "ogg", "flac", "aac", "m4a", "wma", "aiff", "aif", "ape", "opus", "webm", "mp4", "m4b", "3gp"];
export const DB_OPCOES = ["+3", "+6", "+12", "+18", "-3", "-6", "-12", "normalizar"];

export function validarAudio(arquivo) {
    if (!EXT_AUDIO.includes(ext(arquivo.name))) {
        throw new ErroUsuario(`Formato '${ext(arquivo.name).toUpperCase() || "desconhecido"}' não suportado. Use: ${FORMATOS_AUDIO.join(", ").toUpperCase()}`);
    }
}

const nomeEntrada = (arquivo, i = 0) => `in${i}.${ext(arquivo.name) || "bin"}`;
/** Efeitos mantêm o formato original quando o FFmpeg consegue gravar nele, senão MP3. */
export const extEfeito = (e) => (FORMATOS_AUDIO.includes(e) ? e : "mp3");
const codecDe = (e) => CODEC[e] || "libmp3lame";

export async function converterAudio(arquivo, { formato = "mp3", bitrate = "192k", canais = "2", sampleRate = "44100" }, opts) {
    if (!FORMATOS_AUDIO.includes(formato)) formato = "mp3";
    if (!BITRATES.includes(bitrate)) bitrate = "192k";
    const nCanais = ["1", "mono"].includes(String(canais).toLowerCase()) ? "1" : "2";
    let taxa = ["44100", "48000"].includes(String(sampleRate)) ? String(sampleRate) : "44100";
    if (formato === "opus") taxa = "48000";
    const ent = nomeEntrada(arquivo), sai = `out.${formato}`;
    const args = ["-i", ent, "-vn", "-codec:a", CODEC[formato], "-ac", nCanais, "-ar", taxa];
    if (!["wav", "flac"].includes(formato)) args.push("-b:a", bitrate);
    args.push(sai);
    const { dados } = await executar(args, { [ent]: arquivo }, sai, opts);
    return { dados, nome: `${base(arquivo.name)}.${formato}` };
}

export function parseTempo(s) {
    const partes = String(s || "").trim().split(":");
    if (!partes[0] || partes.length > 3 || partes.some((p) => p === "" || isNaN(Number(p)))) {
        throw new ErroUsuario(`Tempo inválido: '${s}'. Use formato MM:SS ou HH:MM:SS`);
    }
    return partes.reduce((acc, p) => acc * 60 + Number(p), 0);
}

export async function cortarAudio(arquivo, inicio, fim, opts) {
    inicio = Math.max(0, inicio || 0);
    if (fim != null && fim <= inicio) throw new ErroUsuario("O tempo final deve ser maior que o tempo inicial.");
    const e = extEfeito(ext(arquivo.name));
    const ent = nomeEntrada(arquivo), sai = `out.${e}`;
    const trecho = ["-ss", String(inicio), ...(fim != null ? ["-t", String(fim - inicio)] : [])];
    let r = await rodar(["-i", ent, ...trecho, "-acodec", "copy", "-vn", sai], { [ent]: arquivo }, [sai], opts);
    if (!r.ok) r = await rodar(["-i", ent, ...trecho, "-vn", sai], { [ent]: arquivo }, [sai], opts);
    if (!r.ok) throw new ErroUsuario(ultimaLinhaErro(r.log), 500);
    return { dados: r.saidas[sai], nome: `${base(arquivo.name)}_cortado.${e}` };
}

export async function juntarAudios(arquivos, { formato = "mp3", bitrate = "192k" }, opts) {
    if (arquivos.length < 2) throw new ErroUsuario("Envie pelo menos 2 arquivos de áudio para juntar.");
    if (arquivos.length > 20) throw new ErroUsuario("Máximo de 20 arquivos por operação.");
    if (!FORMATOS_AUDIO.includes(formato)) formato = "mp3";
    if (!BITRATES.includes(bitrate)) bitrate = "192k";
    const entradas = {}, args = [];
    arquivos.forEach((a, i) => { const n = nomeEntrada(a, i); entradas[n] = a; args.push("-i", n); });
    // filtro concat: funciona mesmo com arquivos de formatos/taxas diferentes
    const filtro = arquivos.map((_, i) => `[${i}:a]aresample=44100,aformat=channel_layouts=stereo[a${i}]`).join(";") +
        ";" + arquivos.map((_, i) => `[a${i}]`).join("") + `concat=n=${arquivos.length}:v=0:a=1[saida]`;
    const sai = `out.${formato}`;
    args.push("-filter_complex", filtro, "-map", "[saida]", "-codec:a", CODEC[formato]);
    if (!["wav", "flac"].includes(formato)) args.push("-b:a", bitrate);
    args.push(sai);
    const { dados } = await executar(args, entradas, sai, opts);
    return { dados, nome: `prisma_juntados_${arquivos.length}faixas.${formato}` };
}

export async function ajustarVolume(arquivo, ajuste, opts) {
    if (!DB_OPCOES.includes(ajuste)) throw new ErroUsuario("Ajuste de volume inválido.");
    const e = extEfeito(ext(arquivo.name));
    const ent = nomeEntrada(arquivo), sai = `out.${e}`;
    let af;
    if (ajuste === "normalizar") {
        // EBU R128 em dois passes: análise + aplicação com os valores medidos
        const analise = await rodar(["-i", ent, "-af", "loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"], { [ent]: arquivo }, []);
        const m = /\{[^{}]*"input_i"[^{}]*\}/s.exec(analise.log);
        af = "loudnorm=I=-16:TP=-1.5:LRA=11";
        if (m) {
            try {
                const d = JSON.parse(m[0]);
                af += `:measured_I=${d.input_i}:measured_TP=${d.input_tp}:measured_LRA=${d.input_lra}` +
                    `:measured_thresh=${d.input_thresh}:offset=${d.target_offset}:linear=true`;
            } catch { /* usa o passe único */ }
        }
    } else {
        af = `volume=${parseFloat(ajuste)}dB`;
    }
    const { dados } = await executar(["-i", ent, "-af", af, "-codec:a", codecDe(e), "-b:a", "192k", "-vn", sai], { [ent]: arquivo }, sai, opts);
    const sufixo = ajuste === "normalizar" ? "norm" : ajuste.replace("+", "mais").replace("-", "menos") + "dB";
    return { dados, nome: `${base(arquivo.name)}_${sufixo}.${e}` };
}

export async function alterarVelocidade(arquivo, fator, opts) {
    if (!(fator >= 0.5 && fator <= 2.0)) throw new ErroUsuario("Fator deve estar entre 0.5x e 2.0x.");
    const e = extEfeito(ext(arquivo.name));
    const ent = nomeEntrada(arquivo), sai = `out.${e}`;
    const { dados } = await executar(["-i", ent, "-af", `atempo=${fator.toFixed(4)}`, "-codec:a", codecDe(e), "-b:a", "192k", "-vn", sai], { [ent]: arquivo }, sai, opts);
    return { dados, nome: `${base(arquivo.name)}_${fator.toFixed(1).replace(".", "_")}x.${e}` };
}

export async function inverterAudio(arquivo, opts) {
    const e = extEfeito(ext(arquivo.name));
    const ent = nomeEntrada(arquivo), sai = `out.${e}`;
    const { dados } = await executar(["-i", ent, "-af", "areverse", "-codec:a", codecDe(e), "-b:a", "192k", "-vn", sai], { [ent]: arquivo }, sai, opts);
    return { dados, nome: `${base(arquivo.name)}_reversed.${e}` };
}

/** Áudio → WAV 16 kHz mono (entrada do Whisper). */
export async function paraWav16k(arquivo) {
    const ent = nomeEntrada(arquivo);
    const { dados } = await executar(["-i", ent, "-ar", "16000", "-ac", "1", "-codec:a", "pcm_s16le", "-vn", "out.wav"], { [ent]: arquivo }, "out.wav");
    return dados;
}

// ── VÍDEO ─────────────────────────────────────────────────────────────────────
export const FORMATOS_VIDEO = ["mp4", "mkv", "avi", "mov", "webm", "flv", "wmv", "m4v", "3gp"];
// No navegador o x264 roda bem mais devagar que nativo: presets mais rápidos.
const PRESET = () => (ehCelular() ? "ultrafast" : "veryfast");

export function validarVideo(arquivo) {
    if (!FORMATOS_VIDEO.includes(ext(arquivo.name))) {
        throw new ErroUsuario(`Formato '${ext(arquivo.name).toUpperCase() || "desconhecido"}' não suportado. Use: ${FORMATOS_VIDEO.join(", ").toUpperCase()}`);
    }
}

export async function videoParaMp3(arquivo, bitrate = "192k", opts, formato = "mp3") {
    if (!["128k", "192k", "256k", "320k"].includes(bitrate)) bitrate = "192k";
    const ent = nomeEntrada(arquivo), sai = formato === "wav" ? "out.wav" : "out.mp3";
    const codec = formato === "wav" ? ["-acodec", "pcm_s16le"] : ["-acodec", "libmp3lame", "-b:a", bitrate];
    const { dados } = await executar(["-i", ent, "-vn", ...codec, sai], { [ent]: arquivo }, sai, opts);
    return { dados, nome: `${base(arquivo.name)}.${formato === "wav" ? "wav" : "mp3"}` };
}

export async function videoParaGif(arquivo, { inicio = 0, duracao = 5, fps = 10, largura = 480 }, opts) {
    fps = Math.max(1, Math.min(fps, 30));
    largura = Math.max(160, Math.min(largura, 1080));
    const ent = nomeEntrada(arquivo);
    const ss = [...(inicio > 0 ? ["-ss", String(inicio)] : []), ...(duracao > 0 ? ["-t", String(duracao)] : [])];
    const filtro = `[0:v]fps=${fps},scale=${largura}:-1:flags=lanczos,split[s0][s1];[s0]palettegen=stats_mode=full[p];[s1][p]paletteuse=dither=sierra2_4a`;
    const { dados } = await executar([...ss, "-i", ent, "-filter_complex", filtro, "out.gif"], { [ent]: arquivo }, "out.gif", opts);
    return { dados, nome: `${base(arquivo.name)}.gif` };
}

export async function converterVideo(arquivo, formato = "mp4", opts, resolucao = null) {
    if (!FORMATOS_VIDEO.includes(formato)) formato = "mp4";
    let codec;
    // VP9 estoura a memória no ffmpeg.wasm single-thread: na web o WebM usa VP8 (toca em todo navegador)
    if (formato === "webm") codec = ["-c:v", "libvpx", "-crf", "10", "-b:v", "1M", "-deadline", "realtime", "-cpu-used", "8", "-c:a", "libopus"];
    else if (formato === "avi") codec = ["-c:v", "mpeg4", "-vtag", "xvid", "-q:v", "4", "-c:a", "libmp3lame"];
    else codec = ["-c:v", "libx264", "-preset", PRESET(), "-crf", "23", "-c:a", "aac"];
    const escala = [480, 720, 1080].includes(resolucao) ? ["-vf", `scale=-2:'min(ih,${resolucao})'`] : [];
    const ent = nomeEntrada(arquivo), sai = `out.${formato}`;
    // Sem mudar a resolução, MP4/MKV/MOV/M4V só trocam o "envelope": copia o vídeo e o áudio
    // como estão (instantâneo e sem estourar a memória). Se os codecs não couberem, recodifica.
    if (!escala.length && ["mp4", "mkv", "mov", "m4v"].includes(formato)) {
        const r = await rodar(["-i", ent, "-c", "copy", sai], { [ent]: arquivo }, [sai], opts);
        if (r.ok) return { dados: r.saidas[sai], nome: `${base(arquivo.name)}_converted.${formato}` };
    }
    const { dados } = await executar(["-i", ent, ...escala, ...codec, sai], { [ent]: arquivo }, sai, opts);
    return { dados, nome: `${base(arquivo.name)}_converted.${formato}` };
}

/** Qualidade 10–100% → CRF do x264 (mesma conta do app Windows). */
export const crfDaQualidade = (q) => Math.round(40 - (Math.max(10, Math.min(100, q)) - 10) * 22 / 90);

export async function comprimirVideo(arquivo, nivel = "medio", opts, qualidade = null) {
    const p = PRESET();
    const args = qualidade != null
        ? ["-c:v", "libx264", "-crf", String(crfDaQualidade(qualidade)), "-preset", p, "-c:a", "aac", "-b:a", "128k"]
        : nivel === "whatsapp"
        ? ["-vf", "scale='min(720,iw)':-2", "-c:v", "libx264", "-crf", "28", "-preset", p, "-c:a", "aac", "-b:a", "96k"]
        : nivel === "medio"
            ? ["-c:v", "libx264", "-crf", "26", "-preset", p, "-c:a", "aac", "-b:a", "128k"]
            : ["-c:v", "libx264", "-crf", "23", "-preset", p, "-c:a", "aac", "-b:a", "160k"];
    const ent = nomeEntrada(arquivo);
    const { dados } = await executar(["-i", ent, ...args, "out.mp4"], { [ent]: arquivo }, "out.mp4", opts);
    return { dados, nome: `${base(arquivo.name)}_compressed.mp4` };
}

export async function removerAudioVideo(arquivo, opts) {
    const e = ext(arquivo.name) || "mp4";
    const ent = nomeEntrada(arquivo), sai = `out.${e}`;
    const { dados } = await executar(["-i", ent, "-an", "-c:v", "copy", sai], { [ent]: arquivo }, sai, opts);
    return { dados, nome: `${base(arquivo.name)}_muted.${e}` };
}

export async function capturarFoto(arquivo, tempo = 1, formato = "png", opts) {
    if (!["png", "jpg", "jpeg"].includes(formato)) formato = "png";
    const ent = nomeEntrada(arquivo), sai = `out.${formato}`;
    const { dados } = await executar(["-ss", String(Math.max(0, tempo)), "-i", ent, "-vframes", "1", "-q:v", "2", sai], { [ent]: arquivo }, sai, opts);
    return { dados, nome: `${base(arquivo.name)}_snapshot.${formato}` };
}
