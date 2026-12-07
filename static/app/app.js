/* Prisma — frontend (app Windows, versão web e app Android).
   Mesma interface nas três versões: no app Windows as chamadas /api/... vão para o
   Flask; na web e no Android são atendidas dentro do aparelho por web/engine/api.js.
   Design: temas, idiomas (PT/EN/ES), busca rápida (Ctrl+K), reordenar arquivos,
   soltar/colar em qualquer lugar, cancelar e cartões de erro. */
{
const CFG = JSON.parse(document.getElementById("prisma-config").textContent);
const WEB = CFG.modo === "web";
const APP = !!CFG.app;   // app Android (Capacitor): versão web empacotada, sem landing page
const CSRF = document.querySelector('meta[name="csrf-token"]')?.content || "";
const CONVERSOES = CFG.conversoes;     // o que dá pra converter AQUI (motores instalados / navegador)
const TODAS = CFG.todas || CONVERSOES; // formatos que o Prisma conhece (para explicar o que falta)

const KIND = {pdf:"doc",docx:"doc",ppt:"doc",pptx:"doc",txt:"doc",srt:"doc",xlsx:"data",csv:"data",json:"data",png:"img",jpg:"img",jpeg:"img",webp:"img",heic:"img",mp3:"media",wav:"media",flac:"media",aac:"media",ogg:"media",opus:"media",m4a:"media",mp4:"media",mkv:"media",avi:"media",mov:"media",webm:"media",gif:"img",zip:"data",enc:"data",gz:"data"};

const ICON = {
  converter:'<rect x="2.5" y="3" width="9" height="11" fill="var(--ic)"/><rect x="12.5" y="10" width="9" height="11" fill="none" stroke="currentColor" stroke-width="2"/><path d="M14 6h4.5v3M10 18H5.5v-3" fill="none" stroke="currentColor" stroke-width="2"/>',
  pdf:'<path d="M4 2.5h10l6 6v13H4z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M14 2.5v6h6z" fill="var(--ic)"/><path d="M8 13h8M8 17h5" stroke="currentColor" stroke-width="2"/>',
  arquivos:'<path d="M8 11V7.5a4 4 0 0 1 8 0V11" fill="none" stroke="currentColor" stroke-width="2"/><rect x="4" y="11" width="16" height="10.5" fill="var(--ic)"/><rect x="11" y="14.5" width="2" height="4" fill="currentColor"/>',
  imagem:'<rect x="3" y="3" width="7" height="7" fill="none" stroke="currentColor" stroke-width="2"/><rect x="14" y="3" width="7" height="7" fill="var(--ic)"/><rect x="3" y="14" width="7" height="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="M14 14h3v3h-3zM18 18h3v3h-3zM18 14h3v2h-3z" fill="currentColor"/>',
  audio:'<path d="M3 10v4M7 7v10M19 9v6" stroke="currentColor" stroke-width="2.2"/><path d="M10 3.5h3.2v17H10zM14.8 6.5H18v11h-3.2z" fill="var(--ic)"/>',
  video:'<rect x="2.5" y="4.5" width="19" height="15" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 8.5v7l6-3.5z" fill="var(--ic)"/>',
  historico:'<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 12V3a9 9 0 0 1 9 9z" fill="var(--ic)"/><path d="M12 7v5h4" fill="none" stroke="currentColor" stroke-width="2"/>'
};
const HB={converter:"pink",pdf:"blue",arquivos:"night",imagem:"pink",audio:"blue",video:"night",historico:"outline"};
const head=(sec,title,desc,meta)=>`<header class="head hb-${HB[sec]}"><div><h1>${title}</h1>${desc?`<p>${desc}</p>`:""}${meta?`<p class="hmeta">${meta}</p>`:""}</div><svg class="glyph" viewBox="0 0 24 24" aria-hidden="true">${ICON[sec]}</svg></header>`;
const ico = k=>`<span class="ico" aria-hidden="true"><svg viewBox="0 0 24 24">${ICON[k]}</svg></span>`;
const SECTIONS = [
  ["inicio","Início"],["converter","Converter"],["pdf","PDF"],["arquivos","Arquivos"],
  ["imagem","Imagem e QR"],["audio","Áudio"],["video","Vídeo"],["historico","Histórico"]
];

const sel = (l,opts,v)=>({type:"select",label:l,opts,val:v??opts[0]});
const rng = (l,min,max,step,val,unit)=>({type:"range",label:l,min,max,step,val,unit});
const txt = (l,ph,extra={})=>({type:"text",label:l,ph,...extra});
const pwd = (l)=>({type:"password",label:l,req:true});
const seg = (l,opts,v)=>({type:"seg",label:l,opts,val:v??opts[0]});

/* Cada ferramenta: campos da tela + como montar o pedido para a rota `api`. */
const fd = (campos, arquivos=[], chave="arquivo")=>{
  const f=new FormData();
  arquivos.forEach(a=>f.append(chave,a));
  Object.entries(campos).forEach(([k,v])=>{ if(v!==undefined&&v!==null) f.append(k,v); });
  return f;
};
const um = (campos)=>(v,files)=>fd(campos(v),files.slice(0,1));
const varios = (campos)=>(v,files)=>fd(campos(v),files,"arquivos");
const kbps = s=>String(s).replace(/\D/g,"")+"k";
const listaPaginas = s=>String(s||"").split(",").map(x=>x.trim()).filter(x=>/^\d+$/.test(x));

/* Transcrição: o áudio só vai para a nuvem (Google) se o usuário marcar esta opção */
const NUVEM = "Se a IA local falhar, enviar o áudio para o Google transcrever";
const TOOLS = {
  pdf:{title:"Ferramentas de PDF",desc:"Junte, separe, proteja e ajuste PDFs.",items:[
    {id:"mesclar",name:"Mesclar PDFs",desc:"Junta vários PDFs em um só, na ordem da lista.",accept:".pdf",multi:true,min:2,verb:"Mesclar PDFs",api:"/api/pdf/mesclar",fields:[],form:varios(()=>({}))},
    {id:"dividir",name:"Dividir PDF",desc:"Separa páginas ou intervalos em arquivos novos.",accept:".pdf",verb:"Dividir PDF",api:"/api/pdf/dividir",fields:[txt("Páginas ou intervalos","1-3, 5, 8-10",{hint:"Separe por vírgula. Deixe vazio pra separar todas as páginas."})],
      form:um(v=>v["Páginas ou intervalos"].trim()?{modo:"custom",parametro:v["Páginas ou intervalos"]}:{modo:"individual"})},
    {id:"proteger",name:"Proteger com senha",desc:"Exige senha pra abrir o PDF.",accept:".pdf",verb:"Proteger PDF",api:"/api/pdf/proteger",fields:[pwd("Senha")],form:um(v=>({senha:v["Senha"]}))},
    {id:"desproteger",name:"Remover senha",desc:"Remove a senha de um PDF que você consegue abrir.",accept:".pdf",verb:"Remover senha",api:"/api/pdf/desproteger",fields:[pwd("Senha atual")],form:um(v=>({senha:v["Senha atual"]}))},
    {id:"comprimir",name:"Comprimir PDF",desc:"Reduz o tamanho do arquivo.",accept:".pdf",verb:"Comprimir PDF",api:"/api/pdf/comprimir",fields:[seg("Nível",["Leve","Equilibrado","Máximo"],"Equilibrado")],
      form:um(v=>({nivel:{Leve:"baixa",Equilibrado:"media","Máximo":"alta"}[v["Nível"]]}))},
    {id:"marca",name:"Marca d'água",desc:"Escreve um texto sobre todas as páginas.",accept:".pdf",verb:"Aplicar marca d'água",api:"/api/pdf/marca-dagua",fields:[txt("Texto","CONFIDENCIAL",{req:true}),rng("Opacidade",10,100,5,30,"%")],
      form:um(v=>({texto:v["Texto"],opacidade:(+v["Opacidade"]/100).toFixed(2)}))},
    {id:"extrair",name:"Extrair imagens",desc:"Salva todas as imagens do PDF num .zip.",accept:".pdf",verb:"Extrair imagens",api:"/api/pdf/extrair-imagens",fields:[],form:um(()=>({}))},
    {id:"paginas",name:"Remover e girar páginas",desc:"Tira páginas e gira as que estiverem de lado.",accept:".pdf",verb:"Aplicar mudanças",api:"/api/pdf/manipular-paginas",fields:[txt("Remover páginas","2, 7"),txt("Girar páginas","1, 4"),seg("Rotação",["90°","180°","270°"])],
      form:um(v=>({remover:v["Remover páginas"],rotacionar:listaPaginas(v["Girar páginas"]).map(p=>`${p}:${parseInt(v["Rotação"])}`).join(",")}))}
  ]},
  arquivos:{title:"Ferramentas de arquivos",desc:"Compacte, criptografe e organize qualquer tipo de arquivo.",items:[
    {id:"zip",name:"Compactar em .zip",desc:"Junta os arquivos num .zip.",multi:true,verb:"Compactar",api:"/api/file/comprimir",fields:[],form:varios(()=>({formato:"zip"}))},
    {id:"zipsenha",name:"ZIP com senha",desc:"Compacta e protege o .zip com senha.",multi:true,verb:"Criar ZIP com senha",api:"/api/file/zip-senha",fields:[pwd("Senha")],form:varios(v=>({senha:v["Senha"]}))},
    {id:"cripto",name:"Criptografar",desc:"Gera uma cópia criptografada que só abre com a senha.",verb:"Criptografar",api:"/api/file/criptografar",fields:[pwd("Senha")],form:um(v=>({senha:v["Senha"]}))},
    {id:"descripto",name:"Descriptografar",desc:"Abre um arquivo criptografado pelo Prisma.",accept:".enc",verb:"Descriptografar",api:"/api/file/descriptografar",fields:[pwd("Senha")],form:um(v=>({senha:v["Senha"]}))},
    {id:"hash",name:"Calcular hash",desc:"Calcula o hash pra conferir se o arquivo é íntegro.",verb:"Calcular hash",fields:[seg("Algoritmo",["SHA-256","SHA-1","SHA-512"])],local:"hash"},
    {id:"renomear",name:"Renomear em lote",desc:"Dá nomes em sequência a vários arquivos.",multi:true,verb:"Renomear",api:"/api/file/renomear-lote",fields:[txt("Padrão do nome","foto_{n}",{req:true,hint:"{n} vira o número da sequência."}),{type:"number",label:"Começar em",val:1}],
      form:varios(v=>({padrao:v["Padrão do nome"],inicio:Math.max(0,parseInt(v["Começar em"])||1)}))},
    {id:"planilhas",name:"Mesclar planilhas",desc:"Junta várias planilhas numa só.",accept:".xlsx,.csv,.json",multi:true,min:2,verb:"Mesclar planilhas",api:"/api/data/mesclar-planilhas",fields:[],form:varios(()=>({formato:"xlsx"}))}
  ]},
  imagem:{title:"Imagem e QR Code",desc:"Gere e leia QR Codes e tire a paleta de cores de uma imagem.",items:[
    {id:"qrgerar",name:"Gerar QR Code",desc:"Cria um QR Code a partir de um link ou texto.",nofile:true,verb:"Gerar QR Code",api:"/api/qr/gerar",fields:[{type:"textarea",label:"Link ou texto",ph:"https://seusite.com.br",req:true},seg("Tamanho",["Pequeno","Médio","Grande"],"Médio")],
      form:(v)=>fd({texto:v["Link ou texto"],tamanho:{Pequeno:"p","Médio":"m",Grande:"g"}[v["Tamanho"]]})},
    {id:"qrler",name:"Ler QR Code",desc:"Lê o conteúdo de um QR Code numa imagem.",accept:"image/*",verb:"Ler QR Code",api:"/api/qr/ler",fields:[],form:um(()=>({})),resultado:"qr"},
    {id:"paleta",name:"Paleta de cores",desc:"Tira as cores principais de uma imagem.",accept:"image/*",verb:"Extrair paleta",fields:[],local:"paleta"}
  ]},
  audio:{title:"Ferramentas de áudio",desc:"Converta, corte, junte e ajuste áudios.",items:[
    {id:"aconv",name:"Converter áudio",desc:"Troca o formato e a qualidade do áudio.",accept:"audio/*,.opus,.m4b,.wma,.ape",verb:"Converter áudio",api:"/api/converter",fields:[seg("Formato",["MP3","WAV","FLAC","AAC","OGG","M4A","OPUS"]),sel("Taxa de bits",["128 kbps","192 kbps","256 kbps","320 kbps"],"192 kbps"),seg("Canais",["Estéreo","Mono"])],
      form:um(v=>({formato:v["Formato"].toLowerCase(),bitrate:kbps(v["Taxa de bits"]),canais:v["Canais"]==="Mono"?"1":"2"}))},
    {id:"cortar",name:"Cortar áudio",desc:"Mantém só o trecho entre início e fim.",accept:"audio/*",verb:"Cortar áudio",api:"/api/cortar",fields:[txt("Início","00:00:15",{req:true}),txt("Fim","00:01:30",{hint:"Deixe vazio pra ir até o final."})],
      form:um(v=>({inicio:v["Início"],fim:v["Fim"]}))},
    {id:"juntar",name:"Juntar áudios",desc:"Emenda vários áudios na ordem da lista.",accept:"audio/*",multi:true,min:2,verb:"Juntar áudios",api:"/api/juntar",fields:[seg("Formato",["MP3","WAV","M4A"])],
      form:varios(v=>({formato:v["Formato"].toLowerCase()}))},
    {id:"volume",name:"Volume e normalização",desc:"Aumenta o volume ou deixa tudo no mesmo nível.",accept:"audio/*",verb:"Ajustar volume",api:"/api/volume",fields:[rng("Ganho",-10,20,1,6," dB"),{type:"check",label:"Normalizar volume",val:false}],
      form:um(v=>({ajuste:v["Normalizar volume"]?"normalizar":String(v["Ganho"])}))},
    {id:"velocidade",name:"Velocidade",desc:"Deixa o áudio mais rápido ou mais lento.",accept:"audio/*",verb:"Mudar velocidade",api:"/api/velocidade",fields:[rng("Velocidade",0.5,2,0.05,1.25,"×")],form:um(v=>({fator:v["Velocidade"]}))},
    {id:"inverter",name:"Inverter",desc:"Toca o áudio de trás pra frente.",accept:"audio/*",verb:"Inverter áudio",api:"/api/inverter",fields:[],form:um(()=>({}))},
    {id:"transcrever",name:"Transcrever",desc:APP?"Transforma fala em texto. Na 1ª vez o modelo de IA (~80 MB) é baixado e fica guardado no app.":WEB?"Transforma fala em texto. Na 1ª vez o modelo de IA (~80 MB) é baixado e fica guardado no navegador.":"Transforma fala em texto com IA (Whisper).",accept:"audio/*",verb:"Transcrever",api:"/api/transcrever",
      fields:[sel("Idioma da fala",["Português (Brasil)","Inglês","Espanhol","Detectar automaticamente"]),seg("Formato",["Texto (TXT)","Legenda (SRT)"]),
        ...(WEB?[]:[{type:"check",label:NUVEM,val:false}])],
      form:um(v=>({idioma:{"Português (Brasil)":"pt","Inglês":"en","Espanhol":"es"}[v["Idioma da fala"]]||"auto",formato:v["Formato"].includes("SRT")?"srt":"txt",
        ...(!WEB&&v[NUVEM]?{permitir_nuvem:"1"}:{})})),resultado:"texto"}
  ]},
  video:{title:"Ferramentas de vídeo",desc:"Converta, comprima, extraia o áudio e baixe vídeos por link.",items:[
    {id:"vconv",name:"Converter vídeo",desc:"Troca o formato e a resolução.",accept:"video/*,.mkv,.avi,.flv,.wmv",verb:"Converter vídeo",api:"/api/video/converter",fields:[seg("Formato",["MP4","MKV","AVI","MOV","WEBM"]),sel("Resolução",["Original","1080p","720p","480p"])],
      form:um(v=>({formato:v["Formato"].toLowerCase(),resolucao:parseInt(v["Resolução"])||""}))},
    {id:"vcomp",name:"Comprimir vídeo",desc:"Diminui o tamanho mantendo boa qualidade.",accept:"video/*,.mkv,.avi",verb:"Comprimir vídeo",api:"/api/video/compressor",fields:[rng("Qualidade",10,100,5,70,"%")],form:um(v=>({qualidade:v["Qualidade"]}))},
    {id:"mp3",name:"Extrair áudio",desc:"Salva a trilha de áudio do vídeo.",accept:"video/*,.mkv,.avi",verb:"Extrair áudio",api:"/api/video/mp4-para-mp3",fields:[seg("Formato",["MP3","WAV"])],form:um(v=>({formato:v["Formato"].toLowerCase()}))},
    {id:"gif",name:"Vídeo para GIF",desc:"Transforma um trecho do vídeo em GIF.",accept:"video/*,.mkv,.avi",verb:"Criar GIF",api:"/api/video/mp4-para-gif",fields:[txt("Início","00:00:05",{req:true}),rng("Duração",1,15,1,4," s"),seg("Quadros por segundo",["10","15","24"],"15")],
      form:um(v=>({inicio:segundos(v["Início"]),duracao:v["Duração"],fps:v["Quadros por segundo"]}))},
    {id:"mudo",name:"Remover áudio",desc:"Deixa o vídeo sem som.",accept:"video/*,.mkv,.avi",verb:"Remover áudio",api:"/api/video/remover-audio",fields:[],form:um(()=>({}))},
    {id:"foto",name:"Capturar quadro",desc:"Salva um quadro do vídeo como imagem.",accept:"video/*,.mkv,.avi",verb:"Capturar quadro",api:"/api/video/capturar-foto",fields:[txt("Momento","00:00:12",{req:true})],form:um(v=>({tempo:segundos(v["Momento"]),formato:"png"}))},
    {id:"link",name:"Baixar por link",desc:"Baixa vídeo ou áudio a partir de um link.",nofile:true,soWindows:true,verb:"Baixar",api:"/api/video/baixar-link",fields:[{type:"url",label:"Link do vídeo",ph:"https://…",req:true},seg("Salvar como",["Vídeo (MP4)","Só áudio (MP3)"]),
        {...sel("Resolução do vídeo",["Melhor disponível","2160p (4K)","1440p","1080p","720p","480p","360p"],"1080p"),se:["Salvar como","Vídeo (MP4)"],hint:"Se o vídeo não tiver essa resolução, vem a mais próxima abaixo dela."},
        {...sel("Qualidade do MP3",["320 kbps","256 kbps","192 kbps","128 kbps"]),se:["Salvar como","Só áudio (MP3)"]}],
      form:(v)=>{const mp3=v["Salvar como"].includes("MP3");
        return fd({url:v["Link do vídeo"],formato:mp3?"mp3":"mp4",qualidade:mp3?parseInt(v["Qualidade do MP3"])+"k":(parseInt(v["Resolução do vídeo"])?parseInt(v["Resolução do vídeo"])+"p":"best")});}}
  ]}
};

/* ---------- Utilidades ---------- */
const $ = s=>document.querySelector(s);
const esc = s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const ext = n=>(n.split(".").pop()||"").toLowerCase();
const base = n=>n.includes(".")?n.slice(0,n.lastIndexOf(".")):n;
const kind = e=>KIND[e]||"data";
const size = b=>b<1024?b+" B":b<1048576?(b/1024).toFixed(0)+" KB":(b/1048576).toFixed(1).replace(".",LANG==="en"?".":",")+" MB";
const ago = t=>{const m=Math.round((Date.now()-t)/60000);return m<1?"agora":m<60?`há ${m} min`:m<1440?`há ${Math.round(m/60)} h`:`há ${Math.round(m/1440)} d`;};
let LANG="pt";
const store = {get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
let toastT;
function toast(msg){const t=$("#toast");t.textContent=msg;t.classList.add("on");clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove("on"),3200);}
const extBadge = (n,big)=>{const e=ext(n);return `<span class="ext k-${kind(e)}${big?" big":""}">${esc(e.slice(0,4))}</span>`;};
const sortRow=(f,i,n)=>`<li class="file srt" data-i="${i}"><span class="ord" aria-hidden="true">${i+1}</span><button class="hdl" type="button" data-hdl="${i}" aria-label="Mover ${esc(f.name)}, posição ${i+1} de ${n}. Use as setas pra cima e pra baixo."><svg viewBox="0 0 16 22" fill="currentColor" aria-hidden="true"><circle cx="5" cy="5" r="1.8"/><circle cx="11" cy="5" r="1.8"/><circle cx="5" cy="11" r="1.8"/><circle cx="11" cy="11" r="1.8"/><circle cx="5" cy="17" r="1.8"/><circle cx="11" cy="17" r="1.8"/></svg></button>${extBadge(f.name)}<div><b>${esc(f.name)}</b><span>${size(f.size)}</span></div><span class="mv"><button type="button" data-up="${i}" aria-label="Subir ${esc(f.name)}" ${i===0?"disabled":""}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="m6 14 6-6 6 6"/></svg></button><button type="button" data-down="${i}" aria-label="Descer ${esc(f.name)}" ${i===n-1?"disabled":""}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="m6 10 6 6 6-6"/></svg></button></span><button class="x" type="button" data-rm="${i}" aria-label="Remover ${esc(f.name)}">✕</button></li>`;
const fileRow = (f,i,removable)=>`<li class="file">${extBadge(f.name)}<div><b>${esc(f.name)}</b><span>${size(f.size)}</span></div>${removable?`<button class="x" type="button" data-rm="${i}" aria-label="Remover ${esc(f.name)}">✕</button>`:""}</li>`;
/* "00:01:30", "1:30" ou "90" → segundos */
function segundos(s){
  const p=String(s||"0").trim().split(":").map(Number);
  if(p.some(isNaN)) throw new Error(`Tempo inválido: "${s}". Use o formato 00:01:30.`);
  return p.reduce((a,x)=>a*60+x,0);
}
const LINK_WINDOWS = `<a href="#inicio" data-baixar-windows>app gratuito para Windows</a>`;

/* ---------- Comunicação com o "servidor" (Flask ou motor web) ---------- */
async function motorPronto(){
  if(!WEB) return;
  for(let i=0;i<100&&!window.PrismaWeb;i++) await new Promise(r=>setTimeout(r,100));
  if(!window.PrismaWeb) throw new Error("O motor do Prisma não carregou. Recarregue a página.");
}
function nomeDoCabecalho(r,padrao){
  const d=r.headers.get("Content-Disposition")||"";
  const m=/filename\*=UTF-8''([^;]+)/i.exec(d)||/filename="?([^";]+)"?/i.exec(d);
  return m?decodeURIComponent(m[1]):padrao;
}
const semPrefixo = n=>String(n||"arquivo").replace(/^[a-f0-9]{32}_/,"");
/** POST com CSRF. Retorna {json} ou {blob,nome}. Lança Error com a mensagem do servidor. */
async function chamar(url,corpo,signal){
  await motorPronto();
  if(corpo instanceof FormData) corpo.append("csrf_token",CSRF);
  const r=await fetch(url,{method:"POST",body:corpo,signal,headers:{"X-CSRFToken":CSRF,"Accept":"application/json"}});
  const tipo=r.headers.get("Content-Type")||"";
  if(tipo.includes("json")){
    const j=await r.json();
    if(!r.ok||j.erro) throw new Error(j.erro||`Erro ${r.status}`);
    return {json:j};
  }
  if(!r.ok) throw new Error(r.status===413?"Arquivo grande demais.":`Erro ${r.status} no processamento.`);
  return {blob:await r.blob(),nome:nomeDoCabecalho(r,"resultado")};
}
/** Baixa o arquivo indicado numa resposta JSON (url_download / download_url). */
async function buscar(url,nome,signal){
  const r=await fetch(url,{signal});
  if(!r.ok) throw new Error("O arquivo gerado não pôde ser baixado. Tente de novo.");
  return {blob:await r.blob(),nome:semPrefixo(nomeDoCabecalho(r,nome))};
}


/* ---------- Histórico (fica no navegador; pode sobreviver ao fechar) ---------- */
const POLITICAS = {"Ao fechar o app":0,"Depois de 1 hora":3600e3,"Depois de 24 horas":86400e3,"Nunca":Infinity};
const IDB = {
  _db:null,
  abrir(){ if(this._db) return this._db; this._db=new Promise((ok,err)=>{const r=indexedDB.open("prisma",1);r.onupgradeneeded=()=>r.result.createObjectStore("hist",{keyPath:"id"});r.onsuccess=()=>ok(r.result);r.onerror=()=>err(r.error);}); return this._db; },
  async op(modo,fn){ try{const db=await this.abrir();return await new Promise((ok,err)=>{const tx=db.transaction("hist",modo);const q=fn(tx.objectStore("hist"));tx.oncomplete=()=>ok(q&&q.result);tx.onerror=()=>err(tx.error);});}catch(e){return null;} },
  put(e){return this.op("readwrite",s=>s.put(e));}, del(id){return this.op("readwrite",s=>s.delete(id));},
  limpar(){return this.op("readwrite",s=>s.clear());}, todos(){return this.op("readonly",s=>s.getAll());}
};
const S = {
  conv:{file:null,target:null,orient:"Retrato"},
  tool:{}, files:[], vals:{}, history:[],
  policy:POLITICAS[store.get("prisma_politica")]!==undefined?store.get("prisma_politica"):"Ao fechar o app"
};
const persistir = ()=>POLITICAS[S.policy]>0;
/* Os arquivos guardados ficam sem cifra no navegador (IndexedDB) */
const avisoPolitica = ()=>persistir()
  ? (APP?"Os arquivos ficam salvos no app, sem senha: qualquer pessoa que use este celular desbloqueado pode abri-los.":`Os arquivos ficam salvos ${WEB?"neste navegador":"no navegador do app"}, sem senha: qualquer pessoa com acesso a este perfil do computador pode abri-los.`)
  : "Os arquivos só ficam na memória e somem quando você fecha o app.";
function addHist(blob,name,tool){
  const e={id:crypto.randomUUID?crypto.randomUUID():String(Date.now()+Math.random()),name,tool,size:blob.size,t:Date.now(),blob};
  S.history.unshift(e);
  if(persistir()) IDB.put(e);
  renderMeter();
  return e;
}
/* Resumo do histórico por tipo (medidor da barra lateral e topo do Histórico) */
const KLAB={doc:"Documentos",img:"Imagens",data:"Dados",media:"Áudio e vídeo"};
function byKind(){const t={doc:0,img:0,data:0,media:0};S.history.forEach(r=>t[kind(ext(r.name))]+=r.size);return t;}
function renderMeter(){
  const m=$("#meter"); if(!m) return; const h=S.history;
  if(!h.length){m.innerHTML=`<span class="mt">No histórico</span><b>Nenhum arquivo ainda</b>`;return;}
  const t=byKind(), tot=Object.values(t).reduce((a,b)=>a+b,0)||1;
  m.innerHTML=`<span class="mt">No histórico</span><b>${h.length} ${h.length===1?"arquivo":"arquivos"}, ${size(tot)}</b><span class="mbar">${Object.entries(t).filter(e=>e[1]).map(([k,v])=>`<i class="k-${k}" style="width:${v/tot*100}%" title="${KLAB[k]}"></i>`).join("")}</span>`;
}
async function carregarHistorico(){
  if(!persistir()){ IDB.limpar(); return; }
  const lim=POLITICAS[S.policy], agora=Date.now();
  for(const e of (await IDB.todos())||[]){
    if(agora-e.t>lim) IDB.del(e.id); else S.history.push(e);
  }
  S.history.sort((a,b)=>b.t-a.t);
  renderMeter();
  if(route==="historico") render();
}
function salvarBlob(blob,nome){
  // App Android: a WebView ignora downloads; a ponte nativa abre "salvar/compartilhar"
  if(window.PrismaNativo){
    window.PrismaNativo.salvar(blob,nome).catch(e=>{ if(!/cancel/i.test(e?.message||"")) toast("Não foi possível salvar: "+(e?.message||e)); });
    return;
  }
  const url=URL.createObjectURL(blob);
  const a=Object.assign(document.createElement("a"),{href:url,download:nome});
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}
/* ZIP sem compressão (os resultados já são formatos comprimidos), com nomes UTF-8 */
async function zipar(entradas){
  const crcT=new Uint32Array(256).map((_,n)=>{let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;return c>>>0;});
  const crc=b=>{let c=0xFFFFFFFF;for(let i=0;i<b.length;i++)c=crcT[(c^b[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0;};
  const enc=new TextEncoder(), partes=[], centrais=[]; let off=0; const usados=new Set();
  for(const e of entradas){
    let nome=e.name,k=1; while(usados.has(nome)){k++;nome=`${base(e.name)} (${k})${e.name.includes(".")?"."+ext(e.name):""}`;} usados.add(nome);
    const dados=new Uint8Array(await e.blob.arrayBuffer()), n=enc.encode(nome), c=crc(dados);
    const loc=new DataView(new ArrayBuffer(30));
    [[0,0x04034b50,4],[4,20,2],[6,0x0800,2],[14,c,4],[18,dados.length,4],[22,dados.length,4],[26,n.length,2]].forEach(([o,v,t])=>t===4?loc.setUint32(o,v,true):loc.setUint16(o,v,true));
    const cen=new DataView(new ArrayBuffer(46));
    [[0,0x02014b50,4],[4,20,2],[6,20,2],[8,0x0800,2],[16,c,4],[20,dados.length,4],[24,dados.length,4],[28,n.length,2],[42,off,4]].forEach(([o,v,t])=>t===4?cen.setUint32(o,v,true):cen.setUint16(o,v,true));
    partes.push(loc,n,dados); centrais.push(cen,n); off+=30+n.length+dados.length;
  }
  const tamCentral=centrais.reduce((a,p)=>a+p.byteLength,0), fim=new DataView(new ArrayBuffer(22));
  [[0,0x06054b50,4],[8,entradas.length,2],[10,entradas.length,2],[12,tamCentral,4],[16,off,4]].forEach(([o,v,t])=>t===4?fim.setUint32(o,v,true):fim.setUint16(o,v,true));
  return new Blob([...partes,...centrais,fim],{type:"application/zip"});
}


/* ---------- Temas ---------- */
// Temas extras: pink = destaque, blue = cor de bloco (texto claro por cima), cream = claro, night = escuro.
// Temas extras: pink = destaque, blue = cor de bloco (texto claro por cima), cream = claro, night = escuro.
const XT=[
 {id:"roxo",name:"Roxo",mode:"light",dots:["#723AD9","#FBFBFD","#EBAD58"],v:{pink:"#EBAD58","pink-ink":"#1E0F3D",blue:"#723AD9",cream:"#FBFBFD",night:"#1E0F3D",bg:"#F7F5FC",surf:"#FFFFFF",ink:"#5A2DBE",soft:"#5E4C8F",line:"rgba(114,58,217,.2)",btn:"#723AD9","btn-ink":"#FFFFFF",sel:"#723AD9","sel-ink":"#FFFFFF",hot:"#EBAD58","hot-ink":"#1E0F3D",b3:"#C7B1F3",side:"#723AD9","side-ink":"#FBFBFD"}},
 {id:"petroleo",name:"Petróleo",mode:"dark",dots:["#06293D","#E9E4DE","#BAEA26"],v:{pink:"#BAEA26","pink-ink":"#06293D",blue:"#0F4C6E",cream:"#E9E4DE",night:"#031A27",bg:"#06293D",surf:"#0B3652",ink:"#E9E4DE",soft:"#A7B8C2",line:"rgba(233,228,222,.16)",btn:"#BAEA26","btn-ink":"#06293D",sel:"#E9E4DE","sel-ink":"#06293D",hot:"#BAEA26","hot-ink":"#06293D",b3:"#E9E4DE",side:"#031C2B","side-ink":"#E9E4DE"}},
 {id:"amarelo",name:"Amarelo",mode:"dark",dots:["#1A1B1F","#E8E8E8","#FCB71B"],v:{pink:"#FCB71B","pink-ink":"#1A1B1F",blue:"#3A3C44",cream:"#E8E8E8",night:"#0F1013",bg:"#1A1B1F",surf:"#24262C",ink:"#E8E8E8",soft:"#9EA0A8",line:"rgba(232,232,232,.14)",btn:"#FCB71B","btn-ink":"#1A1B1F",sel:"#FCB71B","sel-ink":"#1A1B1F",hot:"#FCB71B","hot-ink":"#1A1B1F",b3:"#E8E8E8",side:"#121316","side-ink":"#E8E8E8"}},
 {id:"cafe",name:"Café",mode:"light",dots:["#422623","#F6EDDA","#B74203"],v:{pink:"#B74203","pink-ink":"#FFF8EC",blue:"#422623",cream:"#F6EDDA",night:"#2A1714",bg:"#F6EDDA",surf:"#FBF6EA",ink:"#422623",soft:"#6D534E",line:"rgba(66,38,35,.18)",btn:"#B74203","btn-ink":"#FFF8EC",sel:"#422623","sel-ink":"#F6EDDA",hot:"#B74203","hot-ink":"#FFF8EC",b3:"#D9A47E",side:"#422623","side-ink":"#F6EDDA"}},
 {"id":"lilas","name":"Lilás","mode":"dark","dots":["#05061A","#D6B9FC","#838CE5"],"v":{"pink":"#838CE5","pink-ink":"#05061A","blue":"#262A6E","cream":"#D6B9FC","night":"#05061A","bg":"#05061A","surf":"#0E1030","ink":"#E9DEFE","soft":"#ABA5CC","line":"rgba(214,185,252,.18)","btn":"#D6B9FC","btn-ink":"#05061A","sel":"#838CE5","sel-ink":"#05061A","hot":"#D6B9FC","hot-ink":"#05061A","b3":"#D6B9FC","side":"#030414","side-ink":"#E9DEFE"}},
 {"id":"pessego","name":"Pêssego","mode":"light","dots":["#F9D9C2","#1C626C","#E94E87"],"v":{"pink":"#E94E87","pink-ink":"#2A0716","blue":"#1C626C","cream":"#FFF4EC","night":"#0B2E33","bg":"#F9D9C2","surf":"#FCE9DB","ink":"#164F57","soft":"#2E5A60","line":"rgba(28,98,108,.22)","btn":"#1C626C","btn-ink":"#FFF4EC","sel":"#1C626C","sel-ink":"#FFF4EC","hot":"#E94E87","hot-ink":"#2A0716","b3":"#F3A6C3","side":"#1C626C","side-ink":"#FFF4EC"}},
 {"id":"areia","name":"Areia","mode":"dark","dots":["#000000","#ECD3B4","#72021C"],"v":{"pink":"#ECD3B4","pink-ink":"#000000","blue":"#72021C","cream":"#ECD3B4","night":"#000000","bg":"#000000","surf":"#100B09","ink":"#ECD3B4","soft":"#B9A58C","line":"rgba(236,211,180,.18)","btn":"#72021C","btn-ink":"#ECD3B4","sel":"#ECD3B4","sel-ink":"#000000","hot":"#72021C","hot-ink":"#ECD3B4","b3":"#B8576A","side":"#0A0505","side-ink":"#ECD3B4"}},
 {"id":"papel","name":"Papel","mode":"light","dots":["#FFFFFF","#111111","#2F5BFF"],"v":{"pink":"#2F5BFF","pink-ink":"#FFFFFF","blue":"#111111","cream":"#FFFFFF","night":"#000000","bg":"#FFFFFF","surf":"#F5F5F3","ink":"#111111","soft":"#555555","line":"rgba(17,17,17,.14)","btn":"#2F5BFF","btn-ink":"#FFFFFF","sel":"#111111","sel-ink":"#FFFFFF","hot":"#2F5BFF","hot-ink":"#FFFFFF","b3":"#9DB1FF","side":"#F5F5F3","side-ink":"#111111"}},
 {"id":"nordico","name":"Nórdico","mode":"light","dots":["#F2F4F7","#1F2A44","#E85D4A"],"v":{"pink":"#E85D4A","pink-ink":"#250B06","blue":"#1F2A44","cream":"#F2F4F7","night":"#121A2E","bg":"#F2F4F7","surf":"#FFFFFF","ink":"#1F2A44","soft":"#4E5A72","line":"rgba(31,42,68,.16)","btn":"#1F2A44","btn-ink":"#F2F4F7","sel":"#1F2A44","sel-ink":"#F2F4F7","hot":"#E85D4A","hot-ink":"#250B06","b3":"#9FB3D1","side":"#1F2A44","side-ink":"#F2F4F7"}},
 {"id":"cereja","name":"Cereja","mode":"light","dots":["#FFF1F1","#7A0F2F","#F2557F"],"v":{"pink":"#F2557F","pink-ink":"#2A0A12","blue":"#7A0F2F","cream":"#FFF1F1","night":"#2A0A12","bg":"#FFF1F1","surf":"#FFFFFF","ink":"#5C0B24","soft":"#6B4049","line":"rgba(122,15,47,.16)","btn":"#7A0F2F","btn-ink":"#FFF1F1","sel":"#2A0A12","sel-ink":"#FFF1F1","hot":"#F2557F","hot-ink":"#2A0A12","b3":"#F9A8BD","side":"#7A0F2F","side-ink":"#FFF1F1"}},
 {"id":"neon","name":"Neon","mode":"dark","dots":["#140A2E","#FF3EA5","#3EF0FF"],"v":{"pink":"#FF3EA5","pink-ink":"#140A2E","blue":"#3B1F7A","cream":"#F5E9FF","night":"#0B0520","bg":"#140A2E","surf":"#1E1240","ink":"#F5E9FF","soft":"#BBA9D6","line":"rgba(245,233,255,.16)","btn":"#FF3EA5","btn-ink":"#140A2E","sel":"#3EF0FF","sel-ink":"#140A2E","hot":"#3EF0FF","hot-ink":"#140A2E","b3":"#3EF0FF","side":"#0B0520","side-ink":"#F5E9FF"}},
 {"id":"oliva","name":"Oliva","mode":"dark","dots":["#1F2418","#EDEBD7","#C7D36F"],"v":{"pink":"#C7D36F","pink-ink":"#1F2418","blue":"#46512F","cream":"#EDEBD7","night":"#141810","bg":"#1F2418","surf":"#2A3021","ink":"#EDEBD7","soft":"#B5B39C","line":"rgba(237,235,215,.16)","btn":"#C7D36F","btn-ink":"#1F2418","sel":"#EDEBD7","sel-ink":"#1F2418","hot":"#C7D36F","hot-ink":"#1F2418","b3":"#EDEBD7","side":"#141810","side-ink":"#EDEBD7"}}
];
const THEMES=[
  {id:"prisma",name:"Prisma",note:"claro ou escuro",group:"auto",dots:["#FC3B7F","#FEF1CF","#0032A8"]},
  {id:"classico",name:"Clássico",group:"dark",dots:["#0a0a0a","#f5f5f5","#c8ff00"]},
  ...XT.map(t=>({...t,group:t.mode}))
];
const TGROUPS=[["auto","Automático"],["light","Claros"],["dark","Escuros"]];
{ const st=document.createElement("style"); st.id="xt";
  st.textContent=XT.map(t=>`[data-skin=${t.id}]{color-scheme:${t.mode};${Object.entries(t.v).map(([k,v])=>`--${k}:${v}`).join(";")}}`).join("\n");
  document.head.appendChild(st); }
let theme = THEMES.some(t=>t.id===store.get("prisma_theme"))?store.get("prisma_theme"):"prisma";
const PRISM_SVG='<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="6" y="9" width="13" height="20" rx="2" transform="rotate(-14 12.5 19)" fill="var(--pink)" stroke="currentColor" stroke-width="1.8"/><rect x="13.5" y="8" width="13" height="20" rx="2" fill="var(--cream)" stroke="currentColor" stroke-width="1.8"/><rect x="21" y="9" width="13" height="20" rx="2" transform="rotate(14 27.5 19)" fill="var(--blue)" stroke="currentColor" stroke-width="1.8"/></svg>';
const tpickBtn=()=>`<button class="tpick" type="button" data-tpick aria-haspopup="dialog" aria-expanded="false" aria-label="Trocar tema" title="Trocar tema">${PRISM_SVG}</button>`;
function renderThemeList(){
  $("#lslot").innerHTML=langSeg();
  $("#tcount").textContent=`${THEMES.length} opções`;
  const opt=t=>`<button class="topt" type="button" data-theme-set="${t.id}" aria-pressed="${t.id===theme}"><span class="tsw" aria-hidden="true">${t.dots.map(c=>`<i style="background:${c}"></i>`).join("")}</span><span class="tn">${t.name}${t.note?`<small>${t.note}</small>`:""}</span></button>`;
  $("#tlist").innerHTML=TGROUPS.map(([g,label])=>{const list=THEMES.filter(t=>t.group===g);return `<div class="tgrp" role="group" aria-label="${label}"><span class="tgl">${label}</span><div class="tg ${g==="auto"?"one":""}">${list.map(opt).join("")}</div></div>`;}).join("");
}
function applySkin(){
  const root=document.documentElement, t=root.getAttribute("data-theme");
  const dark = t?t==="dark":matchMedia("(prefers-color-scheme: dark)").matches;
  const skin = theme==="prisma"?(dark?"mare":"prisma"):theme;
  const x = XT.find(z=>z.id===skin);
  root.setAttribute("data-skin",skin);
  { const cs=getComputedStyle(root), g=k=>cs.getPropertyValue(k).trim();
    const hx=c=>{c=c.replace("#","");if(c.length===3)c=[...c].map(x=>x+x).join("");return [0,2,4].map(i=>parseInt(c.slice(i,i+2),16));};
    const mix=(a,b)=>{try{const A=hx(a),B=hx(b);return "#"+A.map((v,i)=>Math.round((v+B[i])/2).toString(16).padStart(2,"0")).join("");}catch(e){return a;}};
    const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" rx="7" fill="${g("--night")}"/><path d="M20 7 33 31H7z" fill="${g("--pink")}"/><path d="M20 7 33 31H20z" fill="${g("--cream")}"/><path d="M20 7 26.5 31H20z" fill="${mix(g("--pink"),g("--night"))}"/></svg>`;
    const f=document.getElementById("fav"); if(f) f.href="data:image/svg+xml,"+encodeURIComponent(svg); }
  const tn=document.getElementById("tname"); if(tn) tn.textContent=(THEMES.find(z=>z.id===theme)||{}).name||"";
  root.setAttribute("data-mode", x?x.mode:(skin==="prisma"?"light":"dark"));
}
let popBtn=null;
function openPop(btn){
  const pop=$("#tpop"); renderThemeList(); pop.style.maxHeight=""; pop.classList.add("on");
  const r=btn.getBoundingClientRect(), w=pop.offsetWidth, h=pop.offsetHeight, H=innerHeight;
  let left=Math.min(Math.max(8,r.left),innerWidth-w-8); if(r.left>innerWidth/2) left=Math.max(8,r.right-w);
  // Abaixo do botão se couber; senão acima; senão onde houver mais espaço, com rolagem interna.
  let top=r.bottom+8;
  if(top+h>H-8){ if(r.top-h-8>=8) top=r.top-h-8; else if(H-r.bottom<r.top) top=8; }
  const maxH=top<r.top?Math.min(H-16,r.top-16):H-top-8;
  pop.style.left=left+"px"; pop.style.top=top+"px"; pop.style.maxHeight=Math.max(160,maxH)+"px";
  if(popBtn) popBtn.setAttribute("aria-expanded","false");
  popBtn=btn; btn.setAttribute("aria-expanded","true");
  const cur=pop.querySelector('[aria-pressed="true"]'); if(cur) cur.focus();
}
function closePop(focus){
  const pop=$("#tpop"); if(!pop.classList.contains("on")) return;
  pop.classList.remove("on");
  if(popBtn){popBtn.setAttribute("aria-expanded","false"); if(focus) popBtn.focus();}
  popBtn=null;
}
function setTheme(id){theme=id;store.set("prisma_theme",id);applySkin();renderThemeList();const b=$(`#tlist [data-theme-set="${id}"]`);if(b)b.focus();}
matchMedia("(prefers-color-scheme: dark)").addEventListener("change",applySkin);
new MutationObserver(applySkin).observe(document.documentElement,{attributeFilter:["data-theme"]});

/* ---------- Idioma (PT, EN, ES) ---------- */
// Tradução por dicionário: os textos do código ficam em português e o tradutor troca o que aparece na tela.
const I18N_ROWS=[["Início", "Home", "Inicio"], ["Converter", "Convert", "Convertir"], ["Arquivos", "Files", "Archivos"], ["Imagem e QR", "Image and QR", "Imagen y QR"], ["Áudio", "Audio", "Audio"], ["Vídeo", "Video", "Video"], ["Histórico", "History", "Historial"], ["Seções", "Sections", "Secciones"], ["Seção", "Section", "Sección"], ["Prisma, início", "Prisma, home", "Prisma, inicio"], ["Buscar", "Search", "Buscar"], ["Buscar ferramenta", "Search tools", "Buscar herramienta"], ["Tema", "Theme", "Tema"], ["Trocar tema", "Change theme", "Cambiar tema"], ["Escolher tema", "Choose theme", "Elegir tema"], ["Tema e idioma", "Theme and language", "Tema e idioma"], ["https://seusite.com.br", "https://yoursite.com", "https://tusitio.com"], ["Idioma", "Language", "Idioma"], ["Nesta sessão", "This session", "En esta sesión"], ["Nenhum arquivo ainda", "No files yet", "Ningún archivo aún"], ["Tudo roda no seu computador. Nenhum arquivo sai da máquina.", "Everything runs on your computer. No file leaves your machine.", "Todo funciona en tu computadora. Ningún archivo sale de tu equipo."], ["Fechar", "Close", "Cerrar"], ["Resultados", "Results", "Resultados"], ["Setas pra navegar, Enter pra abrir, Esc pra fechar", "Arrows to move, Enter to open, Esc to close", "Flechas para moverte, Enter para abrir, Esc para cerrar"], ["Comprimir, mp3, senha, pdf para docx", "Compress, mp3, password, pdf to docx", "Comprimir, mp3, contraseña, pdf a docx"], ["Automático", "Automatic", "Automático"], ["Claros", "Light", "Claros"], ["Escuros", "Dark", "Oscuros"], ["claro ou escuro", "light or dark", "claro u oscuro"], ["Prisma", "Prisma", "Prisma"], ["Clássico", "Classic", "Clásico"], ["Roxo", "Purple", "Morado"], ["Laranja", "Orange", "Naranja"], ["Petróleo", "Petrol", "Petróleo"], ["Céu", "Sky", "Cielo"], ["Amarelo", "Yellow", "Amarillo"], ["Café", "Coffee", "Café"], ["Floresta", "Forest", "Bosque"], ["Alto contraste", "High contrast", "Alto contraste"], ["Vinho", "Wine", "Vino"], ["Ferramentas", "Tools", "Herramientas"], ["Como funciona", "How it works", "Cómo funciona"], ["Privacidade", "Privacy", "Privacidad"], ["Nesta página", "On this page", "En esta página"], ["Abrir o Prisma", "Open Prisma", "Abrir Prisma"], ["Ver ferramentas", "See tools", "Ver herramientas"], ["Converta, edite e proteja arquivos sem tirar nada do seu computador.", "Convert, edit and protect files without anything leaving your computer.", "Convierte, edita y protege archivos sin que nada salga de tu computadora."], ["PDF, planilhas, imagens, áudio e vídeo num app só. Tudo é processado na sua máquina, sem upload e sem limite de tamanho.", "PDFs, spreadsheets, images, audio and video in one app. Everything is processed on your machine, with no upload and no size limit.", "PDF, hojas de cálculo, imágenes, audio y video en una sola app. Todo se procesa en tu equipo, sin subir nada y sin límite de tamaño."], ["Um feixe entra no prisma e sai dividido em três formatos", "A beam enters the prism and leaves split into three formats", "Un haz entra en el prisma y sale dividido en tres formatos"], ["Seis áreas, cada uma com as ferramentas que você usa no dia a dia. Clique em uma pra abrir direto nela.", "Six areas, each with the tools you use every day. Click one to jump straight in.", "Seis áreas, cada una con las herramientas que usas a diario. Haz clic en una para abrir directo en ella."], ["PDF, Word, Excel, PowerPoint, CSV, JSON e imagens, um no outro.", "PDF, Word, Excel, PowerPoint, CSV, JSON and images, into each other.", "PDF, Word, Excel, PowerPoint, CSV, JSON e imágenes, de uno a otro."], ["Abrir o conversor", "Open the converter", "Abrir el convertidor"], ["Abrir ferramentas de PDF", "Open PDF tools", "Abrir herramientas de PDF"], ["Abrir ferramentas de arquivos", "Open file tools", "Abrir herramientas de archivos"], ["Abrir imagem e QR Code", "Open image and QR code", "Abrir imagen y código QR"], ["Abrir ferramentas de áudio", "Open audio tools", "Abrir herramientas de audio"], ["Abrir ferramentas de vídeo", "Open video tools", "Abrir herramientas de video"], ["O mesmo caminho em qualquer ferramenta.", "The same steps in every tool.", "Los mismos pasos en cualquier herramienta."], ["Solte o arquivo", "Drop the file", "Suelta el archivo"], ["Arraste pra área de envio ou clique pra escolher. Algumas ferramentas aceitam vários de uma vez.", "Drag it onto the upload area or click to choose. Some tools take several at once.", "Arrástralo al área de carga o haz clic para elegir. Algunas herramientas aceptan varios a la vez."], ["Escolha o resultado", "Choose the result", "Elige el resultado"], ["Formato de saída, qualidade, senha, páginas: só aparecem as opções que fazem sentido pra aquele arquivo.", "Output format, quality, password, pages: only the options that make sense for that file show up.", "Formato de salida, calidad, contraseña, páginas: solo aparecen las opciones que tienen sentido para ese archivo."], ["Baixe", "Download", "Descarga"], ["O arquivo pronto vai pro histórico da sessão, onde dá pra baixar de novo ou apagar.", "The finished file goes to the session history, where you can download it again or delete it.", "El archivo listo va al historial de la sesión, donde puedes descargarlo de nuevo o borrarlo."], ["Seus arquivos não saem do computador", "Your files never leave your computer", "Tus archivos no salen de tu computadora"], ["O Prisma roda localmente. Nada é enviado pra servidores externos.", "Prisma runs locally. Nothing is sent to external servers.", "Prisma funciona localmente. Nada se envía a servidores externos."], ["Processamento local", "Local processing", "Procesamiento local"], ["Conversões feitas na sua máquina, com LibreOffice e FFmpeg.", "Conversions run on your machine, with LibreOffice and FFmpeg.", "Las conversiones se hacen en tu equipo, con LibreOffice y FFmpeg."], ["Sem limite de tamanho", "No size limit", "Sin límite de tamaño"], ["Arquivos grandes são aceitos, sem teto de upload.", "Large files are welcome, with no upload cap.", "Se aceptan archivos grandes, sin tope de carga."], ["Janela própria", "Its own window", "Ventana propia"], ["Abre como app, sem abas nem barra de endereço.", "Opens as an app, without tabs or an address bar.", "Se abre como app, sin pestañas ni barra de direcciones."], ["Autodestruição", "Self-destruct", "Autodestrucción"], ["Os arquivos da sessão podem ser apagados sozinhos.", "Session files can delete themselves.", "Los archivos de la sesión pueden borrarse solos."], ["Tem um arquivo pra converter?", "Got a file to convert?", "¿Tienes un archivo para convertir?"], ["Software livre sob a licença GNU GPL v3", "Free software under the GNU GPL v3 license", "Software libre bajo la licencia GNU GPL v3"], ["Prisma Converter", "Prisma Converter", "Prisma Converter"], ["Converter arquivo", "Convert file", "Convertir archivo"], ["Um arquivo por vez. O resultado fica no histórico da sessão.", "One file at a time. The result goes to the session history.", "Un archivo a la vez. El resultado queda en el historial de la sesión."], ["Arquivo", "File", "Archivo"], ["Converter para", "Convert to", "Convertir a"], ["Escolha um arquivo pra ver os formatos disponíveis.", "Choose a file to see the available formats.", "Elige un archivo para ver los formatos disponibles."], ["Formato de saída", "Output format", "Formato de salida"], ["Documentos", "Documents", "Documentos"], ["Imagens", "Images", "Imágenes"], ["Dados e planilhas", "Data and spreadsheets", "Datos y hojas de cálculo"], ["Dados", "Data", "Datos"], ["Áudio e vídeo", "Audio and video", "Audio y video"], ["Orientação do PDF", "PDF orientation", "Orientación del PDF"], ["Retrato", "Portrait", "Vertical"], ["Paisagem", "Landscape", "Horizontal"], ["Escolha um formato", "Choose a format", "Elige un formato"], ["Formatos aceitos", "Supported formats", "Formatos admitidos"], ["De", "From", "De"], ["Para", "To", "A"], ["Solte o arquivo que você quer converter", "Drop the file you want to convert", "Suelta el archivo que quieres convertir"], ["Solte outro pra trocar", "Drop another to replace it", "Suelta otro para cambiarlo"], ["Solte o arquivo aqui", "Drop the file here", "Suelta el archivo aquí"], ["Solte os arquivos aqui", "Drop the files here", "Suelta los archivos aquí"], ["Adicionar mais", "Add more", "Agregar más"], ["ou clique pra escolher", "or click to choose", "o haz clic para elegir"], ["Solte pra converter", "Drop to convert", "Suelta para convertir"], ["Um arquivo por vez", "One file at a time", "Un archivo a la vez"], ["Qualquer arquivo", "Any file", "Cualquier archivo"], ["Pronto", "Done", "Listo"], ["Pronto.", "Done.", "Listo."], ["Baixar", "Download", "Descargar"], ["Fazer outro", "Do another", "Hacer otro"], ["Cancelar", "Cancel", "Cancelar"], ["Cancelado", "Canceled", "Cancelado"], ["Nenhum arquivo foi gerado.", "No file was created.", "No se generó ningún archivo."], ["Tentar de novo", "Try again", "Intentar de nuevo"], ["Escolher outro arquivo", "Choose another file", "Elegir otro archivo"], ["Detalhes técnicos", "Technical details", "Detalles técnicos"], ["Corrigir a senha", "Fix the password", "Corregir la contraseña"], ["Abrir Remover senha", "Open Remove password", "Abrir Quitar contraseña"], ["O arquivo está vazio", "The file is empty", "El archivo está vacío"], ["Não deu pra ler o arquivo", "Couldn't read the file", "No se pudo leer el archivo"], ["O Prisma não respondeu", "Prisma didn't respond", "Prisma no respondió"], ["O serviço de conversão parou de responder. Feche e abra o Prisma de novo; se continuar, reinicie o computador.", "The conversion service stopped responding. Close and reopen Prisma; if it keeps happening, restart your computer.", "El servicio de conversión dejó de responder. Cierra y abre Prisma de nuevo; si sigue pasando, reinicia la computadora."], ["Esse PDF tem senha", "This PDF has a password", "Este PDF tiene contraseña"], ["Senha incorreta", "Wrong password", "Contraseña incorrecta"], ["A senha não abriu o arquivo. Confira maiúsculas e minúsculas e tente de novo.", "That password didn't open the file. Check upper and lower case and try again.", "Esa contraseña no abrió el archivo. Revisa mayúsculas y minúsculas e inténtalo de nuevo."], ["Antes", "Before", "Antes"], ["Depois", "After", "Después"], ["Conteúdo do QR Code:", "QR code content:", "Contenido del código QR:"], ["Ler outro", "Read another", "Leer otro"], ["Copiar hash", "Copy hash", "Copiar hash"], ["Calcular outro", "Hash another", "Calcular otro"], ["Copiar cores", "Copy colors", "Copiar colores"], ["Outra imagem", "Another image", "Otra imagen"], ["Hash copiado.", "Hash copied.", "Hash copiado."], ["Cores copiadas.", "Colors copied.", "Colores copiados."], ["Adicione os arquivos antes de continuar.", "Add the files before continuing.", "Agrega los archivos antes de continuar."], ["Adicione um arquivo antes de continuar.", "Add a file before continuing.", "Agrega un archivo antes de continuar."], ["Adicione um arquivo.", "Add a file.", "Agrega un archivo."], ["Adicione um ou mais arquivos.", "Add one or more files.", "Agrega uno o más archivos."], ["A ordem da lista é a ordem do resultado. Arraste pela alça pra mudar.", "The list order is the result order. Drag by the handle to change it.", "El orden de la lista es el orden del resultado. Arrastra por el asa para cambiarlo."], ["O conversor usa um arquivo por vez. Usei o primeiro.", "The converter takes one file at a time. I used the first one.", "El convertidor usa un archivo a la vez. Usé el primero."], ["Baixando todos os arquivos em .zip…", "Downloading all files as .zip…", "Descargando todos los archivos en .zip…"], ["Todos os arquivos foram apagados.", "All files were deleted.", "Se borraron todos los archivos."], ["Arquivos gerados nesta sessão. Eles ficam só no seu computador.", "Files created in this session. They stay on your computer only.", "Archivos generados en esta sesión. Se quedan solo en tu computadora."], ["Tudo o que você gerar nesta sessão aparece aqui.", "Everything you create in this session shows up here.", "Todo lo que generes en esta sesión aparece aquí."], ["Resumo da sessão", "Session summary", "Resumen de la sesión"], ["arquivos", "files", "archivos"], ["arquivo", "file", "archivo"], ["no total", "in total", "en total"], ["Apagar arquivos automaticamente", "Delete files automatically", "Borrar archivos automáticamente"], ["Ao fechar o app", "When the app closes", "Al cerrar la app"], ["Depois de 1 hora", "After 1 hour", "Después de 1 hora"], ["Depois de 24 horas", "After 24 hours", "Después de 24 horas"], ["Nunca", "Never", "Nunca"], ["Baixar tudo (.zip)", "Download all (.zip)", "Descargar todo (.zip)"], ["Apagar tudo", "Delete all", "Borrar todo"], ["Apagar", "Delete", "Borrar"], ["Ferramenta", "Tool", "Herramienta"], ["Tamanho", "Size", "Tamaño"], ["Quando", "When", "Cuándo"], ["Ações", "Actions", "Acciones"], ["Apagar todos os arquivos?", "Delete all files?", "¿Borrar todos los archivos?"], ["agora", "just now", "ahora"], ["Nada por aqui ainda", "Nothing here yet", "Nada por aquí todavía"], ["Tudo o que você converter ou processar nesta sessão aparece aqui.", "Everything you convert or process in this session shows up here.", "Todo lo que conviertas o proceses en esta sesión aparece aquí."], ["Converter um arquivo", "Convert a file", "Convertir un archivo"], ["Ferramentas de PDF", "PDF tools", "Herramientas de PDF"], ["Junte, separe, proteja e ajuste PDFs.", "Merge, split, protect and adjust PDFs.", "Une, separa, protege y ajusta PDF."], ["Ferramentas de arquivos", "File tools", "Herramientas de archivos"], ["Compacte, criptografe e organize qualquer tipo de arquivo.", "Compress, encrypt and organize any kind of file.", "Comprime, cifra y organiza cualquier tipo de archivo."], ["Imagem e QR Code", "Image and QR code", "Imagen y código QR"], ["Gere e leia QR Codes e tire a paleta de cores de uma imagem.", "Create and read QR codes and pull the color palette from an image.", "Crea y lee códigos QR y saca la paleta de colores de una imagen."], ["Ferramentas de áudio", "Audio tools", "Herramientas de audio"], ["Converta, corte, junte e ajuste áudios.", "Convert, trim, join and adjust audio.", "Convierte, corta, une y ajusta audios."], ["Ferramentas de vídeo", "Video tools", "Herramientas de video"], ["Converta, comprima, extraia o áudio e baixe vídeos por link.", "Convert, compress, extract audio and download videos from a link.", "Convierte, comprime, extrae el audio y descarga videos desde un enlace."], ["Mesclar PDFs", "Merge PDFs", "Unir PDF"], ["Junta vários PDFs em um só, na ordem da lista.", "Combines several PDFs into one, in list order.", "Une varios PDF en uno solo, en el orden de la lista."], ["Dividir PDF", "Split PDF", "Dividir PDF"], ["Separa páginas ou intervalos em arquivos novos.", "Splits pages or ranges into new files.", "Separa páginas o rangos en archivos nuevos."], ["Páginas ou intervalos", "Pages or ranges", "Páginas o rangos"], ["Separe por vírgula.", "Separate with commas.", "Separa con comas."], ["Proteger com senha", "Protect with password", "Proteger con contraseña"], ["Exige senha pra abrir o PDF.", "Requires a password to open the PDF.", "Pide contraseña para abrir el PDF."], ["Senha", "Password", "Contraseña"], ["Proteger PDF", "Protect PDF", "Proteger PDF"], ["Remover senha", "Remove password", "Quitar contraseña"], ["Remove a senha de um PDF que você consegue abrir.", "Removes the password from a PDF you can open.", "Quita la contraseña de un PDF que puedes abrir."], ["Senha atual", "Current password", "Contraseña actual"], ["Comprimir PDF", "Compress PDF", "Comprimir PDF"], ["Reduz o tamanho do arquivo.", "Makes the file smaller.", "Reduce el tamaño del archivo."], ["Nível", "Level", "Nivel"], ["Leve", "Light", "Ligero"], ["Equilibrado", "Balanced", "Equilibrado"], ["Máximo", "Maximum", "Máximo"], ["Marca d'água", "Watermark", "Marca de agua"], ["Escreve um texto sobre todas as páginas.", "Writes text across every page.", "Escribe un texto sobre todas las páginas."], ["Texto", "Text", "Texto"], ["Opacidade", "Opacity", "Opacidad"], ["Aplicar marca d'água", "Apply watermark", "Aplicar marca de agua"], ["CONFIDENCIAL", "CONFIDENTIAL", "CONFIDENCIAL"], ["Extrair imagens", "Extract images", "Extraer imágenes"], ["Salva todas as imagens do PDF num .zip.", "Saves every image in the PDF to a .zip.", "Guarda todas las imágenes del PDF en un .zip."], ["Remover e girar páginas", "Remove and rotate pages", "Quitar y girar páginas"], ["Tira páginas e gira as que estiverem de lado.", "Removes pages and rotates the sideways ones.", "Quita páginas y gira las que estén de lado."], ["Remover páginas", "Remove pages", "Quitar páginas"], ["Girar páginas", "Rotate pages", "Girar páginas"], ["Rotação", "Rotation", "Rotación"], ["Aplicar mudanças", "Apply changes", "Aplicar cambios"], ["Compactar em .zip", "Compress to .zip", "Comprimir en .zip"], ["Junta os arquivos num .zip.", "Bundles the files into a .zip.", "Junta los archivos en un .zip."], ["Compactar", "Compress", "Comprimir"], ["ZIP com senha", "Password-protected ZIP", "ZIP con contraseña"], ["Compacta e protege o .zip com senha.", "Compresses and locks the .zip with a password.", "Comprime y protege el .zip con contraseña."], ["Criar ZIP com senha", "Create protected ZIP", "Crear ZIP con contraseña"], ["Criptografar", "Encrypt", "Cifrar"], ["Gera uma cópia criptografada que só abre com a senha.", "Creates an encrypted copy that only opens with the password.", "Crea una copia cifrada que solo se abre con la contraseña."], ["Descriptografar", "Decrypt", "Descifrar"], ["Abre um arquivo criptografado pelo Prisma.", "Opens a file encrypted by Prisma.", "Abre un archivo cifrado por Prisma."], ["Calcular hash", "Calculate hash", "Calcular hash"], ["Calcula o hash pra conferir se o arquivo é íntegro.", "Calculates the hash to check the file's integrity.", "Calcula el hash para comprobar que el archivo está íntegro."], ["Algoritmo", "Algorithm", "Algoritmo"], ["Renomear em lote", "Batch rename", "Renombrar en lote"], ["Dá nomes em sequência a vários arquivos.", "Gives several files sequential names.", "Pone nombres en secuencia a varios archivos."], ["Padrão do nome", "Name pattern", "Patrón del nombre"], ["{n} vira o número da sequência.", "{n} becomes the sequence number.", "{n} se vuelve el número de la secuencia."], ["Começar em", "Start at", "Empezar en"], ["Renomear", "Rename", "Renombrar"], ["Mesclar planilhas", "Merge spreadsheets", "Unir hojas de cálculo"], ["Junta várias planilhas numa só.", "Combines several spreadsheets into one.", "Une varias hojas de cálculo en una sola."], ["Gerar QR Code", "Create QR code", "Crear código QR"], ["Cria um QR Code a partir de um link ou texto.", "Creates a QR code from a link or text.", "Crea un código QR a partir de un enlace o texto."], ["Link ou texto", "Link or text", "Enlace o texto"], ["Tamanho", "Size", "Tamaño"], ["Pequeno", "Small", "Pequeño"], ["Médio", "Medium", "Mediano"], ["Grande", "Large", "Grande"], ["Ler QR Code", "Read QR code", "Leer código QR"], ["Lê o conteúdo de um QR Code numa imagem.", "Reads the content of a QR code in an image.", "Lee el contenido de un código QR en una imagen."], ["Paleta de cores", "Color palette", "Paleta de colores"], ["Tira as cores principais de uma imagem.", "Pulls the main colors from an image.", "Saca los colores principales de una imagen."], ["Extrair paleta", "Extract palette", "Extraer paleta"], ["Converter áudio", "Convert audio", "Convertir audio"], ["Troca o formato e a qualidade do áudio.", "Changes the audio format and quality.", "Cambia el formato y la calidad del audio."], ["Formato", "Format", "Formato"], ["Taxa de bits", "Bitrate", "Tasa de bits"], ["Canais", "Channels", "Canales"], ["Estéreo", "Stereo", "Estéreo"], ["Mono", "Mono", "Mono"], ["Cortar áudio", "Trim audio", "Cortar audio"], ["Mantém só o trecho entre início e fim.", "Keeps only the part between start and end.", "Deja solo el tramo entre inicio y fin."], ["Início", "Start", "Inicio"], ["Fim", "End", "Fin"], ["Juntar áudios", "Join audio", "Unir audios"], ["Emenda vários áudios na ordem da lista.", "Joins several audio files in list order.", "Une varios audios en el orden de la lista."], ["Volume e normalização", "Volume and normalization", "Volumen y normalización"], ["Aumenta o volume ou deixa tudo no mesmo nível.", "Raises the volume or evens it out.", "Sube el volumen o lo deja todo al mismo nivel."], ["Ganho", "Gain", "Ganancia"], ["Normalizar volume", "Normalize volume", "Normalizar volumen"], ["Ajustar volume", "Adjust volume", "Ajustar volumen"], ["Velocidade", "Speed", "Velocidad"], ["Deixa o áudio mais rápido ou mais lento.", "Makes the audio faster or slower.", "Hace el audio más rápido o más lento."], ["Mudar velocidade", "Change speed", "Cambiar velocidad"], ["Inverter", "Reverse", "Invertir"], ["Toca o áudio de trás pra frente.", "Plays the audio backwards.", "Reproduce el audio al revés."], ["Inverter áudio", "Reverse audio", "Invertir audio"], ["Transcrever", "Transcribe", "Transcribir"], ["Transforma fala em texto.", "Turns speech into text.", "Convierte voz en texto."], ["Idioma da fala", "Spoken language", "Idioma del audio"], ["Português (Brasil)", "Portuguese (Brazil)", "Portugués (Brasil)"], ["Inglês", "English", "Inglés"], ["Espanhol", "Spanish", "Español"], ["Converter vídeo", "Convert video", "Convertir video"], ["Troca o formato e a resolução.", "Changes the format and resolution.", "Cambia el formato y la resolución."], ["Resolução", "Resolution", "Resolución"], ["Original", "Original", "Original"], ["Comprimir vídeo", "Compress video", "Comprimir video"], ["Diminui o tamanho mantendo boa qualidade.", "Shrinks the size while keeping good quality.", "Reduce el tamaño manteniendo buena calidad."], ["Qualidade", "Quality", "Calidad"], ["Extrair áudio", "Extract audio", "Extraer audio"], ["Salva a trilha de áudio do vídeo.", "Saves the video's audio track.", "Guarda la pista de audio del video."], ["Vídeo para GIF", "Video to GIF", "Video a GIF"], ["Transforma um trecho do vídeo em GIF.", "Turns part of the video into a GIF.", "Convierte un tramo del video en GIF."], ["Duração", "Duration", "Duración"], ["Quadros por segundo", "Frames per second", "Cuadros por segundo"], ["Criar GIF", "Create GIF", "Crear GIF"], ["Remover áudio", "Remove audio", "Quitar audio"], ["Deixa o vídeo sem som.", "Makes the video silent.", "Deja el video sin sonido."], ["Capturar quadro", "Capture frame", "Capturar fotograma"], ["Salva um quadro do vídeo como imagem.", "Saves a video frame as an image.", "Guarda un fotograma del video como imagen."], ["Momento", "Timestamp", "Momento"], ["Baixar por link", "Download from link", "Descargar desde enlace"], ["Resolução do vídeo", "Video resolution", "Resolución del video"], ["Melhor disponível", "Best available", "Mejor disponible"], ["Qualidade do MP3", "MP3 quality", "Calidad del MP3"], ["Se o vídeo não tiver essa resolução, vem a mais próxima abaixo dela.", "If the video isn't available in this resolution, you get the closest one below it.", "Si el video no tiene esa resolución, se descarga la más cercana por debajo."], ["Baixa vídeo ou áudio a partir de um link.", "Downloads video or audio from a link.", "Descarga video o audio desde un enlace."], ["Link do vídeo", "Video link", "Enlace del video"], ["Salvar como", "Save as", "Guardar como"], ["Vídeo (MP4)", "Video (MP4)", "Video (MP4)"], ["Só áudio (MP3)", "Audio only (MP3)", "Solo audio (MP3)"], ["Início *", "Start *", "Inicio *"], ["Fim *", "End *", "Fin *"], ["imagens", "images", "imágenes"], ["áudios", "audio files", "audios"], ["vídeos", "videos", "videos"], ["Tema e idioma", "Theme and language", "Tema e idioma"], ["Não foi possível calcular o hash desse arquivo.", "Couldn't calculate this file's hash.", "No se pudo calcular el hash de este archivo."], ["Não consegui abrir essa imagem. Tente um PNG, JPG ou WEBP.", "Couldn't open this image. Try a PNG, JPG or WEBP.", "No se pudo abrir esta imagen. Prueba con PNG, JPG o WEBP."], ["Não deu pra copiar. Selecione o texto e copie.", "Couldn't copy. Select the text and copy it.", "No se pudo copiar. Selecciona el texto y cópialo."]];
const I18N_PATS=[["^O Prisma ainda não converte arquivos \\.(.+)\\. Veja abaixo os formatos aceitos\\.$", "Prisma can't convert .$1 files yet. See the supported formats below.", "Prisma todavía no convierte archivos .$1. Mira abajo los formatos admitidos."], ["^(\\d+) formatos de entrada$", "$1 input formats", "$1 formatos de entrada"], ["^(\\d+) ferramentas$", "$1 tools", "$1 herramientas"], ["^(\\d+) opções$", "$1 options", "$1 opciones"], ["^(\\d+) arquivos?, (.+)$", "$1 files, $2", "$1 archivos, $2"], ["^há (\\d+) min$", "$1 min ago", "hace $1 min"], ["^há (\\d+) h$", "$1 h ago", "hace $1 h"], ["^(Documentos|Imagens|Dados|Áudio e vídeo), (.+)$", "~1, $2", "~1, $2"], ["^Converter para ([A-Z0-9]+)$", "Convert to $1", "Convertir a $1"], ["^([A-Z0-9]+) para ([A-Z0-9]+)$", "$1 to $2", "$1 a $2"], ["^([A-Z0-9]+) para formato a escolher$", "$1 to a format to pick", "$1 a un formato por elegir"], ["^Convertendo (.+) para ([A-Z0-9]+)…$", "Converting $1 to $2…", "Convirtiendo $1 a $2…"], ["^Solte um arquivo \\.([A-Z0-9]+) pra converter pra ([A-Z0-9]+)$", "Drop a .$1 file to convert to $2", "Suelta un archivo .$1 para convertir a $2"], ["^Solte pra adicionar em (.+)$", "Drop to add to ~1", "Suelta para agregar a ~1"], ["^Solte pra usar em (.+)$", "Drop to use in ~1", "Suelta para usar en ~1"], ["^Aceita (.+)$", "Accepts ~1", "Acepta ~1"], ["^ou clique pra escolher \\((.+)\\)$", "or click to choose (~1)", "o haz clic para elegir (~1)"], ["^(.+) \\*$", "~1 *", "~1 *"], ["^(.+) de novo$", "~1 again", "~1 de nuevo"], ["^(.+)…$", "~1…", "~1…"], ["^Apagar (.+)$", "Delete $1", "Borrar $1"], ["^Remover (.+)$", "Remove $1", "Quitar $1"], ["^Subir (.+)$", "Move $1 up", "Subir $1"], ["^Descer (.+)$", "Move $1 down", "Bajar $1"], ["^Mover (.+), posição (\\d+) de (\\d+)\\. Use as setas pra cima e pra baixo\\.$", "Move $1, position $2 of $3. Use the up and down arrows.", "Mover $1, posición $2 de $3. Usa las flechas arriba y abajo."], ["^(.+) agora é o (\\d+)º da lista\\.$", "$1 is now number $2 in the list.", "$1 ahora es el $2.º de la lista."], ["^(\\d+) arquivos adicionados\\.$", "$1 files added.", "$1 archivos agregados."], ["^(.+) adicionado\\.$", "$1 added.", "$1 agregado."], ["^(.+) colad[oa]\\.$", "$1 pasted.", "$1 pegado."], ["^Baixando (.+)…$", "Downloading $1…", "Descargando $1…"], ["^(.+) foi apagado\\.$", "$1 was deleted.", "$1 fue borrado."], ["^Política salva: (.+)\\.$", "Setting saved: ~1.", "Configuración guardada: ~1."], ["^Preencha o campo \"(.+)\"\\.$", "Fill in \"~1\".", "Completa el campo \"~1\"."], ["^Essa ferramenta precisa de pelo menos (\\d+) arquivos\\.$", "This tool needs at least $1 files.", "Esta herramienta necesita al menos $1 archivos."], ["^Adicione pelo menos (\\d+) arquivos\\.$", "Add at least $1 files.", "Agrega al menos $1 archivos."], ["^(.+) aceita só (.+)\\.$", "~1 only accepts ~2.", "~1 solo acepta ~2."], ["^(.+) tem 0 bytes\\. Confira se ele foi salvo direito e tente de novo\\.$", "$1 is 0 bytes. Check that it was saved properly and try again.", "$1 tiene 0 bytes. Revisa que se haya guardado bien e inténtalo de nuevo."], ["^(.+) parece corrompido ou incompleto\\. Abra no programa original, salve de novo e tente outra vez\\.$", "$1 looks corrupted or incomplete. Open it in its original app, save it again and retry.", "$1 parece dañado o incompleto. Ábrelo en el programa original, guárdalo de nuevo e inténtalo otra vez."], ["^O Prisma precisa abrir (.+) pra converter\\. Remova a senha primeiro e depois converta\\.$", "Prisma needs to open $1 to convert it. Remove the password first, then convert.", "Prisma necesita abrir $1 para convertirlo. Quita la contraseña primero y después convierte."], ["^Os (\\d+) arquivos da sessão serão apagados do computador\\. Não dá pra desfazer\\.$", "The $1 session files will be deleted from your computer. This can't be undone.", "Los $1 archivos de la sesión se borrarán de la computadora. No se puede deshacer."], ["^Antes (.+), depois (.+), (\\d+)% menor$", "Before $1, after $2, $3% smaller", "Antes $1, después $2, $3% menos"], ["^Nenhuma ferramenta pra “(.+)”\\. Tente “pdf”, “mp3” ou “senha”\\.$", "No tools for “$1”. Try “pdf”, “mp3” or “password”.", "Ninguna herramienta para “$1”. Prueba “pdf”, “mp3” o “contraseña”."], ["^(SHA-\\d+) de (.+)$", "$1 of $2", "$1 de $2"], ["^Paleta de (.+)$", "Palette of $1", "Paleta de $1"], ["^Código: (.+)$", "Code: $1", "Código: $1"]].map(([re,en,es])=>[new RegExp(re),en,es]);
const I18N={en:new Map(I18N_ROWS.map(r=>[r[0],r[1]])),es:new Map(I18N_ROWS.map(r=>[r[0],r[2]]))};
{ const sv=store.get("prisma_lang"), nav=(navigator.language||"pt").slice(0,2);
  LANG=["pt","en","es"].includes(sv)?sv:(["en","es"].includes(nav)?nav:"pt"); }
function tr(str){
  if(LANG==="pt"||!str) return str;
  const m=I18N[LANG].get(str); if(m!=null) return m;
  for(const [re,en,es] of I18N_PATS){ const g=str.match(re); if(!g) continue;
    const tpl=LANG==="en"?en:es;
    return tpl.replace(/([$~])(\d)/g,(_,k,n)=>k==="$"?g[+n]:tr(g[+n])); }
  return str;
}
const I18N_ATTRS=["aria-label","placeholder","title"];
function trNode(n){
  if(n.__pt===undefined) n.__pt=n.nodeValue;
  const src=n.__pt, core=src.replace(/\s+/g," ").trim(); if(!core) return;
  const out=tr(core); const v=out===core?src:src.replace(src.trim(),out); if(n.nodeValue!==v) n.nodeValue=v;
}
function trEl(el){
  if(!el.__pta){el.__pta={};I18N_ATTRS.forEach(a=>{if(el.hasAttribute(a))el.__pta[a]=el.getAttribute(a);});}
  for(const a in el.__pta){const v=tr(el.__pta[a]); if(el.getAttribute(a)!==v) el.setAttribute(a,v);}
}
function translateAll(root){
  if(!root) return;
  if(root.nodeType===3){ if(!(root.parentElement&&root.parentElement.closest("[data-noi18n],script,style"))) trNode(root); return; }
  if(root.nodeType!==1||root.closest("[data-noi18n],script,style")) return;
  trEl(root); root.querySelectorAll("*").forEach(e=>{ if(!e.closest("[data-noi18n],script,style")) trEl(e); });
  const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT); let n;
  while(n=w.nextNode()){ const pe=n.parentElement; if(pe&&!pe.closest("[data-noi18n],script,style")) trNode(n); }
}
new MutationObserver(ms=>{ if(LANG==="pt") return; for(const m of ms) m.addedNodes.forEach(translateAll); })
  .observe(document.body,{childList:true,subtree:true});
const LANGS=[["pt","Português","PT"],["en","English","EN"],["es","Español","ES"]];
function syncLangUI(){
  document.documentElement.lang=LANG==="pt"?"pt-BR":LANG;
  document.title=tr("Prisma Converter");
  const ck=document.getElementById("ckl"); if(ck) ck.setAttribute("aria-label",tr("Resultados"));
  document.querySelectorAll("[data-lang]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.lang===LANG));
  const lc=document.getElementById("lcode"); if(lc) lc.textContent=LANGS.find(l=>l[0]===LANG)[2];
}
function setLang(l){
  if(l===LANG) return; LANG=l; store.set("prisma_lang",l); CK=[];
  // Com uma tarefa rodando ou um resultado na tela, só traduz o que está na tela: redesenhar apagaria o progresso e o resultado
  if(!document.querySelector("#view .prog, #view .done, #view .fail")) render();
  translateAll(document.body); renderThemeList(); syncLangUI();
}
const langSeg=()=>`<div class="lseg" role="group" aria-label="Idioma" data-noi18n>${LANGS.map(([k,n])=>`<button type="button" data-lang="${k}" lang="${k}" aria-pressed="${k===LANG}">${n}</button>`).join("")}</div>`;
/* Textos da integração (versão web, app Android, apps, avisos, erros reais).
   Mesmo formato do I18N_ROWS: [português, inglês, espanhol]. */
const I18N_EXTRA=[
 ["No histórico","In history","En el historial"],
 ["Pesado demais para este aparelho","Too heavy for this device","Demasiado pesado para este dispositivo"],
 ["O celular ficou sem memória para processar este arquivo. Tente uma resolução menor (720p ou 480p) ou um arquivo mais curto.","The phone ran out of memory processing this file. Try a lower resolution (720p or 480p) or a shorter file.","El celular se quedó sin memoria al procesar este archivo. Prueba una resolución menor (720p o 480p) o un archivo más corto."],
 ["O navegador ficou sem memória para processar este arquivo. Tente uma resolução menor (720p ou 480p) ou um arquivo mais curto.","The browser ran out of memory processing this file. Try a lower resolution (720p or 480p) or a shorter file.","El navegador se quedó sin memoria al procesar este archivo. Prueba una resolución menor (720p o 480p) o un archivo más corto."],
 ["Este arquivo é um vídeo. Use a seção","This file is a video. Use the","Este archivo es un video. Usa la sección"],
 [", que converte, comprime e extrai o áudio.","section, which converts, compresses and extracts the audio.",", que convierte, comprime y extrae el audio."],
 ["Este arquivo é um áudio. Use a seção","This file is audio. Use the","Este archivo es un audio. Usa la sección"],
 [", que converte, corta e junta áudios.","section, which converts, trims and joins audio.",", que convierte, corta y une audios."],
 ["Lilás","Lilac","Lila"],
 ["Pêssego","Peach","Durazno"],
 ["Areia","Sand","Arena"],
 ["Papel","Paper","Papel"],
 ["Nórdico","Nordic","Nórdico"],
 ["Cereja","Cherry","Cereza"],
 ["Neon","Neon","Neón"],
 ["Oliva","Olive","Oliva"],
 ["Política de privacidade","Privacy policy","Política de privacidad"],
 ["Segurança","Security","Seguridad"],
 ["Tudo roda no seu navegador. Nenhum arquivo sai do aparelho.","Everything runs in your browser. No file leaves your device.","Todo funciona en tu navegador. Ningún archivo sale de tu dispositivo."],
 ["Tudo roda no seu celular. Nenhum arquivo sai do aparelho.","Everything runs on your phone. No file leaves your device.","Todo funciona en tu celular. Ningún archivo sale de tu dispositivo."],
 ["Os arquivos ficam salvos neste navegador, sem senha: qualquer pessoa com acesso a este perfil do computador pode abri-los.","Files are saved in this browser without a password: anyone with access to this computer profile can open them.","Los archivos se guardan en este navegador sin contraseña: cualquiera con acceso a este perfil de la computadora puede abrirlos."],
 ["Os arquivos ficam salvos no navegador do app, sem senha: qualquer pessoa com acesso a este perfil do computador pode abri-los.","Files are saved in the app's browser without a password: anyone with access to this computer profile can open them.","Los archivos se guardan en el navegador de la app sin contraseña: cualquiera con acceso a este perfil de la computadora puede abrirlos."],
 ["Os arquivos só ficam na memória e somem quando você fecha o app.","Files only stay in memory and disappear when you close the app.","Los archivos solo quedan en la memoria y desaparecen al cerrar la app."],
 ["Se a IA local falhar, enviar o áudio para o Google transcrever","If the local AI fails, send the audio to Google to transcribe","Si la IA local falla, enviar el audio a Google para transcribir"],
 ["Separe por vírgula. Deixe vazio pra separar todas as páginas.","Separate with commas. Leave empty to split every page.","Separa con comas. Déjalo vacío para separar todas las páginas."],
 ["Deixe vazio pra ir até o final.","Leave empty to go to the end.","Déjalo vacío para ir hasta el final."],
 ["Detectar automaticamente","Detect automatically","Detectar automáticamente"],
 ["Texto (TXT)","Text (TXT)","Texto (TXT)"],["Legenda (SRT)","Subtitles (SRT)","Subtítulos (SRT)"],
 ["Transforma fala em texto com IA (Whisper).","Turns speech into text with AI (Whisper).","Convierte voz en texto con IA (Whisper)."],
 ["Transforma fala em texto. Na 1ª vez o modelo de IA (~80 MB) é baixado e fica guardado no navegador.","Turns speech into text. The first time, the AI model (~80 MB) is downloaded and kept in the browser.","Convierte voz en texto. La primera vez se descarga el modelo de IA (~80 MB) y queda guardado en el navegador."],
 ["Baixar por link não funciona dentro do navegador: os sites bloqueiam. Essa ferramenta está no","Downloading from a link doesn't work inside the browser: websites block it. This tool is in the","Descargar desde un enlace no funciona dentro del navegador: los sitios lo bloquean. Esta herramienta está en la"],
 ["app gratuito para Windows","free Windows app","app gratuita para Windows"],
 ["Um arquivo por vez. O resultado fica no histórico.","One file at a time. The result goes to the history.","Un archivo a la vez. El resultado queda en el historial."],
 ["Formatos aceitos nesta versão","Formats supported in this version","Formatos admitidos en esta versión"],
 ["Formatos aceitos neste computador","Formats supported on this computer","Formatos admitidos en esta computadora"],
 ["Word, Excel e PowerPoint para PDF e imagem funcionam no","Word, Excel and PowerPoint to PDF and image work in the","Word, Excel y PowerPoint a PDF e imagen funcionan en la"],
 ["Esta conversão precisa do Microsoft Office ou do LibreOffice (gratuito).","This conversion needs Microsoft Office or LibreOffice (free).","Esta conversión necesita Microsoft Office o LibreOffice (gratuito)."],
 ["Converta, edite e proteja arquivos sem tirar nada do seu aparelho.","Convert, edit and protect files without anything leaving your device.","Convierte, edita y protege archivos sin que nada salga de tu dispositivo."],
 ["Converta, edite e proteja arquivos sem tirar nada do seu computador.","Convert, edit and protect files without anything leaving your computer.","Convierte, edita y protege archivos sin que nada salga de tu computadora."],
 ["PDF, planilhas, imagens, áudio e vídeo num app só. Tudo é processado no seu navegador, sem upload e sem cadastro.","PDFs, spreadsheets, images, audio and video in one app. Everything is processed in your browser, with no upload and no sign-up.","PDF, hojas de cálculo, imágenes, audio y video en una sola app. Todo se procesa en tu navegador, sin subir nada y sin registro."],
 ["PDF, planilhas, imagens, áudio e vídeo num app só. Tudo é processado na sua máquina, sem upload e sem limite de tamanho.","PDFs, spreadsheets, images, audio and video in one app. Everything is processed on your machine, with no upload and no size limit.","PDF, hojas de cálculo, imágenes, audio y video en una sola app. Todo se procesa en tu equipo, sin subir nada y sin límite de tamaño."],
 ["PDF, planilhas, CSV, JSON e imagens, um no outro.","PDF, spreadsheets, CSV, JSON and images, into each other.","PDF, hojas de cálculo, CSV, JSON e imágenes, de uno a otro."],
 ["PDF, planilhas, CSV, JSON e imagens, um no outro. Word e PowerPoint com o LibreOffice.","PDF, spreadsheets, CSV, JSON and images, into each other. Word and PowerPoint with LibreOffice.","PDF, hojas de cálculo, CSV, JSON e imágenes, de uno a otro. Word y PowerPoint con LibreOffice."],
 ["O arquivo pronto vai pro histórico, onde dá pra baixar de novo ou apagar.","The finished file goes to the history, where you can download it again or delete it.","El archivo listo va al historial, donde puedes descargarlo de nuevo o borrarlo."],
 ["Seus arquivos não saem do seu aparelho","Your files never leave your device","Tus archivos no salen de tu dispositivo"],
 ["Seus arquivos não saem do seu computador","Your files never leave your computer","Tus archivos no salen de tu computadora"],
 ["O Prisma roda dentro do navegador. Nada é enviado pra servidores.","Prisma runs inside the browser. Nothing is sent to servers.","Prisma funciona dentro del navegador. Nada se envía a servidores."],
 ["Processamento no navegador","In-browser processing","Procesamiento en el navegador"],
 ["Os arquivos são abertos e convertidos no próprio aparelho, com FFmpeg e MuPDF em WebAssembly.","Files are opened and converted on the device itself, with FFmpeg and MuPDF in WebAssembly.","Los archivos se abren y convierten en el propio dispositivo, con FFmpeg y MuPDF en WebAssembly."],
 ["Sem cadastro","No sign-up","Sin registro"],["Abra e use. Sem conta, sem upload e sem anúncio.","Open and use it. No account, no upload, no ads.","Ábrelo y úsalo. Sin cuenta, sin subir nada y sin anuncios."],
 ["Funciona no celular","Works on your phone","Funciona en el celular"],
 ["No Android use ⋮ → Instalar app; no iPhone, Compartilhar → Adicionar à Tela de Início.","On Android use ⋮ → Install app; on iPhone, Share → Add to Home Screen.","En Android usa ⋮ → Instalar app; en iPhone, Compartir → Agregar a inicio."],
 ["O histórico fica só no seu navegador e pode se apagar sozinho.","The history stays only in your browser and can delete itself.","El historial queda solo en tu navegador y puede borrarse solo."],
 ["Apps","Apps","Apps"],
 ["Leve o Prisma com você","Take Prisma with you","Lleva Prisma contigo"],
 ["Tudo continua funcionando aqui no site. Os apps são opcionais: abrem mais rápido, funcionam sem o navegador e o do Windows faz o que o navegador não consegue.","Everything keeps working here on the site. The apps are optional: they open faster, work without the browser, and the Windows one does what the browser can't.","Todo sigue funcionando aquí en el sitio. Las apps son opcionales: abren más rápido, funcionan sin el navegador y la de Windows hace lo que el navegador no puede."],
 ["Windows 10 e 11 · 64 bits","Windows 10 and 11 · 64-bit","Windows 10 y 11 · 64 bits"],
 ["Completo","Full","Completo"],
 ["Se você quiser, baixa o LibreOffice (grátis) durante a instalação.","If you want, it downloads LibreOffice (free) during setup.","Si quieres, descarga LibreOffice (gratis) durante la instalación."],
 ["Já vem com o LibreOffice. Instala sem internet, bom pra levar no pendrive.","Comes with LibreOffice. Installs offline, great for a USB stick.","Ya trae LibreOffice. Se instala sin internet, ideal para llevar en un pendrive."],
 ["Baixar Leve","Download Light","Descargar Ligero"],["Baixar Completo","Download Full","Descargar Completo"],
 ["Sobre o aviso do Windows","About the Windows warning","Sobre el aviso de Windows"],
 ["Por não ter um certificado digital pago, o Windows pode mostrar","Because it doesn't have a paid digital certificate, Windows may show","Por no tener un certificado digital pago, Windows puede mostrar"],
 ["\"O Windows protegeu o computador\"","\"Windows protected your PC\"","\"Windows protegió tu PC\""],
 ["Como conferir se o instalador é o original?","How to check that the installer is the original?","¿Cómo comprobar que el instalador es el original?"],
 ["Android 8 ou mais novo · 9 MB","Android 8 or newer · 9 MB","Android 8 o más nuevo · 9 MB"],
 ["As ferramentas deste site num app. Tudo é processado no próprio celular.","This site's tools in an app. Everything is processed on the phone itself.","Las herramientas de este sitio en una app. Todo se procesa en el propio celular."],
 ["Baixar para Android","Download for Android","Descargar para Android"],
 ["Fora da Play Store: o Android pede pra permitir \"instalar apps desta fonte\".","Outside the Play Store: Android asks you to allow \"install apps from this source\".","Fuera de la Play Store: Android pide permitir \"instalar apps de esta fuente\"."],
 ["No computador? Aponte a câmera do celular.","On a computer? Point your phone's camera.","¿En la computadora? Apunta la cámara del celular."],
 ["Sobre a memória do app","About the app's storage","Sobre la memoria de la app"],
 ["Baixou mas não instala?","Downloaded but won't install?","¿Se descargó pero no se instala?"],
 ["Tudo o que você gerar aparece aqui.","Everything you create shows up here.","Todo lo que generes aparece aquí."],
 ["Tudo o que você converter ou processar aparece aqui.","Everything you convert or process shows up here.","Todo lo que conviertas o proceses aparece aquí."],
 ["Arquivos gerados por você. Eles ficam só neste navegador.","Files you created. They stay in this browser only.","Archivos que generaste. Se quedan solo en este navegador."],
 ["Arquivos gerados por você. Eles ficam só no seu computador.","Files you created. They stay on your computer only.","Archivos que generaste. Se quedan solo en tu computadora."],
 ["Resumo do histórico","History summary","Resumen del historial"],
 ["Esse arquivo não está mais disponível.","This file is no longer available.","Este archivo ya no está disponible."],
 ["Preparando o .zip…","Preparing the .zip…","Preparando el .zip…"],
 ["Baixando o resultado…","Downloading the result…","Descargando el resultado…"],
 ["Baixando o motor de áudio e vídeo (só na 1ª vez)…","Downloading the audio and video engine (first time only)…","Descargando el motor de audio y video (solo la 1.ª vez)…"],
 ["Baixando o motor de IA (só na 1ª vez)…","Downloading the AI engine (first time only)…","Descargando el motor de IA (solo la 1.ª vez)…"],
 ["Baixando o modelo de IA (só na 1ª vez)…","Downloading the AI model (first time only)…","Descargando el modelo de IA (solo la 1.ª vez)…"],
 ["Processando…","Processing…","Procesando…"],["Baixando…","Downloading…","Descargando…"],
 ["Finalizando o arquivo…","Finishing the file…","Terminando el archivo…"],
 ["Calculando hash…","Calculating hash…","Calculando hash…"],
 ["Copiar","Copy","Copiar"],["Conteúdo copiado.","Content copied.","Contenido copiado."],
 ["Não deu certo","It didn't work","No funcionó"],
 ["Sem conexão","No connection","Sin conexión"],
 ["Não foi possível baixar uma parte do Prisma. Confira a internet e tente de novo.","Couldn't download part of Prisma. Check your internet and try again.","No se pudo descargar una parte de Prisma. Revisa la internet e inténtalo de nuevo."],
 ["Arquivo grande demais.","File too large.","Archivo demasiado grande."],
 ["Transforma fala em texto. Na 1ª vez o modelo de IA (~80 MB) é baixado e fica guardado no app.","Turns speech into text. The first time, the AI model (~80 MB) is downloaded and kept in the app.","Convierte voz en texto. La primera vez se descarga el modelo de IA (~80 MB) y queda guardado en la app."],
 ["Os arquivos ficam salvos no app, sem senha: qualquer pessoa que use este celular desbloqueado pode abri-los.","Files are saved in the app without a password: anyone using this phone while it's unlocked can open them.","Los archivos se guardan en la app sin contraseña: cualquier persona que use este celular desbloqueado puede abrirlos."],
 ["Baixar por link ainda não está disponível no app Android. Por enquanto, essa ferramenta existe só no","Downloading from a link isn't available in the Android app yet. For now, this tool is only in the","Descargar desde un enlace aún no está disponible en la app de Android. Por ahora, esta herramienta solo está en la"],
 ["Arquivos gerados por você. Eles ficam só neste celular.","Files you created. They stay on this phone only.","Archivos que generaste. Se quedan solo en este celular."],
 ["Formatos aceitos no app","Formats supported in the app","Formatos admitidos en la app"]
];
for(const [pt,en,es] of I18N_EXTRA){ I18N.en.set(pt,en); I18N.es.set(pt,es); }
// Singular antes do padrão geral "N arquivos, X" (senão sairia "1 files")
I18N_PATS.unshift([/^1 arquivo, (.+)$/,"1 file, $1","1 archivo, $1"]);
I18N_PATS.push(...[
 ["^Os (\\d+) arquivos do histórico serão apagados\\. Não dá pra desfazer\\.$","The $1 files in the history will be deleted. This can't be undone.","Los $1 archivos del historial se borrarán. No se puede deshacer."],
 ["^O Prisma ainda não converte arquivos \\.(.+)\\. Veja abaixo os formatos aceitos\\.$","Prisma can't convert .$1 files yet. See the supported formats below.","Prisma todavía no convierte archivos .$1. Mira abajo los formatos admitidos."],
 ["^Converter arquivos \\.(.+) precisa do Office/LibreOffice, então só funciona no$","Converting .$1 files needs Office/LibreOffice, so it only works in the","Convertir archivos .$1 necesita Office/LibreOffice, así que solo funciona en la"],
 ["^faltam (.+)$","$1 left","faltan $1"],
 ["^Não foi possível salvar: (.+)$","Couldn't save: $1","No se pudo guardar: $1"],
 ["^há (\\d+) d$","$1 d ago","hace $1 d"]
].map(([re,en,es])=>[new RegExp(re),en,es]));

/* "audio/*,.opus,.m4b" → "áudios" (só o primeiro tipo, legível) */
const aceiteLegivel = a=>String(a||"").split(",")[0].replace("image/*","imagens").replace("audio/*","áudios").replace("video/*","vídeos");
/* ---------- Componentes ---------- */
function dropzone(id,{accept="",multi=false,label}){
  return `<label class="drop" id="${id}" tabindex="0">
    <svg class="ill" viewBox="0 0 80 64" aria-hidden="true"><g class="s1"><rect x="36" y="8" width="28" height="38" rx="2" transform="rotate(12 50 27)"/></g><g class="s2"><rect x="16" y="10" width="28" height="38" rx="2" transform="rotate(-11 30 29)"/></g><g class="s3"><path d="M26 5h19l9 9v42H26z" fill="var(--surf)" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/><path d="M45 5v9h9" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M40 46V25m0 0-7 7m7-7 7 7" fill="none" stroke="currentColor" stroke-width="2.8"/></g></svg>
    <span class="big">${label||(multi?"Solte os arquivos aqui":"Solte o arquivo aqui")}</span>
    <small>ou clique pra escolher${accept?" ("+esc(aceiteLegivel(accept))+")":""}</small>
    <input type="file" ${accept?`accept="${accept}"`:""} ${multi?"multiple":""}>
  </label>`;
}
function bindDrop(el,onFiles){
  const inp=el.querySelector("input");
  ["dragenter","dragover"].forEach(e=>el.addEventListener(e,ev=>{ev.preventDefault();el.classList.add("over")}));
  ["dragleave","drop"].forEach(e=>el.addEventListener(e,ev=>{ev.preventDefault();el.classList.remove("over")}));
  el.addEventListener("drop",ev=>{ev.stopPropagation();hideG();const f=[...ev.dataTransfer.files];if(f.length)onFiles(f)});
  el.addEventListener("keydown",ev=>{if(ev.key==="Enter"||ev.key===" "){ev.preventDefault();inp.click()}});
  inp.addEventListener("change",()=>{if(inp.files.length)onFiles([...inp.files])});
}
/* Progresso real. Começa "correndo" (sem porcentagem) até o servidor ou o motor
   informarem o andamento. o.onCancel mostra o botão Cancelar. */
function progresso(host,label,o={}){
  host.innerHTML=`<div class="prog"><div class="bar indet"><i></i><i></i><i></i></div><div class="prow"><span>${esc(label)}</span><b class="pct"></b></div>${o.onCancel?`<button class="btn2 pcancel" type="button">${o.cancelLabel||"Cancelar"}</button>`:""}</div>`;
  const bar=host.querySelector(".bar"), bars=bar.querySelectorAll("i"), span=host.querySelector(".prow span"), pct=host.querySelector(".pct");
  const api={
    pct(p,texto){
      const v=Math.max(0,Math.min(1,Number(p)||0));
      bar.classList.remove("indet"); bars.forEach((b,i)=>b.style.width=(Math.max(0,Math.min(1,v*3-i))*33.34)+"%");
      if(texto) span.textContent=texto;
      pct.textContent=Math.floor(v*100)+"%";
    },
    texto(t){ span.textContent=t; }
  };
  const cb=host.querySelector(".pcancel"); if(cb) cb.onclick=()=>o.onCancel();
  // O motor (web/Android) avisa o progresso de downloads e do FFmpeg por um evento global
  const ouvir=e=>{
    if(!host.contains(span)){ removeEventListener("prisma:progresso",ouvir); return; }
    const {p,texto}=e.detail||{};
    if(typeof p==="number") api.pct(p,texto); else if(texto) api.texto(texto);
  };
  addEventListener("prisma:progresso",ouvir);
  return api;
}
const ERRS={
  vazio:n=>({title:"O arquivo está vazio",msg:`${n} tem 0 bytes. Confira se ele foi salvo direito e tente de novo.`,code:"arquivo_vazio"}),
  corrompido:n=>({title:"Não deu pra ler o arquivo",msg:`${n} parece corrompido ou incompleto. Abra no programa original, salve de novo e tente outra vez.`,code:"leitura_falhou"}),
  offline:()=>({title:"O Prisma não respondeu",msg:"O serviço de conversão parou de responder. Feche e abra o Prisma de novo; se continuar, reinicie o computador.",code:"servidor_indisponivel"}),
  protegido:n=>({title:"Esse PDF tem senha",msg:`O Prisma precisa abrir ${n} pra converter. Remova a senha primeiro e depois converta.`,code:"pdf_protegido",link:{label:"Abrir Remover senha",sec:"pdf",tool:"desproteger"}}),
  senha:()=>({title:"Senha incorreta",msg:"A senha não abriu o arquivo. Confira maiúsculas e minúsculas e tente de novo.",code:"senha_invalida",field:true})
};
const ERRO_GERAL=(msg,code="erro")=>({title:"Não deu certo",msg,code});
/* Converte o erro real (do servidor ou do motor web) num cartão com o que fazer */
function cartaoDeErro(err,ctx,arquivos=[]){
  const msg=String(err?.message||err||"");
  const nome=arquivos[0]?.name||"o arquivo";
  if(err?.name==="TypeError"||/Failed to fetch|NetworkError|Load failed/i.test(msg))
    return WEB?{title:"Sem conexão",msg:"Não foi possível baixar uma parte do Prisma. Confira a internet e tente de novo.",code:"sem_conexao"}:ERRS.offline();
  if(/senha incorreta|wrong password|invalid password|adulterado/i.test(msg)) return ERRS.senha();
  if(ctx==="conv"&&/encrypt|criptograf|protegido por senha|password/i.test(msg)) return ERRS.protegido(nome);
  if(/0 bytes|arquivo vazio|empty file/i.test(msg)) return ERRS.vazio(nome);
  if(/sem memória/i.test(msg)) return {title:"Pesado demais para este aparelho",msg,code:"sem_memoria"};
  if(/grande demais|arquivos-bomba|ZIP suspeito|excede o limite/i.test(msg)) return {title:"Arquivo recusado por segurança",msg,code:"limite_seguranca"};
  if(/corromp|inválid|invalid|não parece|não é um|não foi possível ler|cannot open|failed to open/i.test(msg))
    return {title:"Não deu pra ler o arquivo",msg,code:"leitura_falhou"};
  return ERRO_GERAL(msg);
}
function failBox(e){
  return `<div class="fail" role="alert"><div class="ftop"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 22 20H2z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><path d="M12 10v4.5" stroke="currentColor" stroke-width="2.4"/><circle cx="12" cy="17.2" r="1.3" fill="currentColor"/></svg><div><b>${esc(e.title)}</b><p>${esc(e.msg)}</p></div></div>
  <div class="row">${e.link?`<button class="go" type="button" data-jumpto="${e.link.sec}|${e.link.tool}">${e.link.label}</button>`:e.field?`<button class="go" type="button" data-fixfield>Corrigir a senha</button>`:`<button class="go" type="button" data-retry>Tentar de novo</button>`}<button class="btn2" type="button" data-again>Escolher outro arquivo</button></div>
  <details><summary>Detalhes técnicos</summary><code>Código: ${e.code}</code></details></div>`;
}
const cancelBox=verb=>`<div class="cancelled" role="status"><b>Cancelado</b><p>Nenhum arquivo foi gerado.</p><div class="row"><button class="go" type="button" data-retry>${esc(verb)} de novo</button></div></div>`;
function compareBox(before,after){
  const pc=Math.round((1-after/before)*100);
  return `<div class="cmp" aria-label="Antes ${size(before)}, depois ${size(after)}, ${pc}% menor"><div class="cmp-top"><b>−${pc}%</b><span>${size(before)} → ${size(after)}</span></div>
  <div class="cmp-row before"><span>Antes</span><i style="width:100%"></i></div><div class="cmp-row"><span>Depois</span><i style="width:${Math.max(3,100-pc)}%"></i></div></div>`;
}
function doneBox(e,extra=""){
  return `<div class="done" role="status"><div class="dtop">${extBadge(e.name,true)}<div class="dtx"><span class="dok">Pronto</span><b>${esc(e.name)}</b><span>${size(e.size)}</span></div><svg class="stamp" viewBox="0 0 42 42" aria-hidden="true"><circle cx="21" cy="21" r="19" fill="currentColor"/><path d="m12 21 6.5 6.5L31 15" fill="none" stroke="var(--hot)" stroke-width="4.2"/></svg></div>${extra}<div class="row"><button class="go" type="button" data-dl="${e.id}">Baixar</button><button class="btn2" type="button" data-again>Fazer outro</button></div></div>`;
}
const erroBox = (m,html=false)=>`<p class="err" role="alert">${html?m:esc(m)}</p>`;

/* ---------- Telas ---------- */
function vInicio(){
  const OPEN={converter:"Abrir o conversor",pdf:"Abrir ferramentas de PDF",arquivos:"Abrir ferramentas de arquivos",imagem:"Abrir imagem e QR Code",audio:"Abrir ferramentas de áudio",video:"Abrir ferramentas de vídeo"};
  const groups=[["converter","Converter",`${Object.keys(CONVERSOES).filter(k=>CONVERSOES[k].length).length} formatos de entrada`,"PDF, planilhas, CSV, JSON e imagens, um no outro."+(WEB?"":" Word e PowerPoint com o LibreOffice.")],
    ...["pdf","arquivos","imagem","audio","video"].map(k=>[k,TOOLS[k].title,`${TOOLS[k].items.length} ferramentas`,TOOLS[k].items.map(i=>tr(i.name)).join(", ")+"."])];
  const lugar = WEB?"do seu aparelho":"do seu computador";
  const facts = WEB
    ? [["Processamento no navegador","Os arquivos são abertos e convertidos no próprio aparelho, com FFmpeg e MuPDF em WebAssembly."],
       ["Sem cadastro","Abra e use. Sem conta, sem upload e sem anúncio."],
       ["Funciona no celular","No Android use ⋮ → Instalar app; no iPhone, Compartilhar → Adicionar à Tela de Início."],
       ["Autodestruição","O histórico fica só no seu navegador e pode se apagar sozinho."]]
    : [["Processamento local","Conversões feitas na sua máquina, com LibreOffice e FFmpeg."],
       ["Sem limite de tamanho","Arquivos grandes são aceitos, sem teto de upload."],
       ["Janela própria","Abre como app, sem abas nem barra de endereço."],
       ["Autodestruição","Os arquivos da sessão podem ser apagados sozinhos."]];
  const D=CFG.downloads||{};
  return `<header class="lp-top"><div class="wrap">
    <a class="brand" href="#inicio" aria-label="Prisma, início"><span class="mark" aria-hidden="true"><svg viewBox="0 0 40 40"><path d="M20 4 36 34H4z" fill="var(--pink)"/><path d="M20 4 36 34H20z" fill="var(--cream)"/><path d="M20 4 28 34H20z" class="f3"/></svg></span>Prisma</a>
    <nav class="lp-links" aria-label="Nesta página"><button type="button" data-jump="lp-tools">Ferramentas</button><button type="button" data-jump="lp-how">Como funciona</button><button type="button" data-jump="lp-priv">Privacidade</button>${WEB?'<button type="button" data-jump="lp-dl">Apps</button>':""}</nav>
    ${tpickBtn()}
    <a class="go cta lp-topcta" href="#converter">Abrir o Prisma</a>
  </div></header>

  <section class="band lp-hero"><div class="wrap">
    <div>
      <h1>Converta, edite e proteja arquivos sem tirar nada ${lugar}.</h1>
      <p class="lead">PDF, planilhas, imagens, áudio e vídeo num app só. Tudo é processado ${WEB?"no seu navegador, sem upload e sem cadastro":"na sua máquina, sem upload e sem limite de tamanho"}.</p>
      <div class="ctas"><a class="go cta" href="#converter">Abrir o Prisma</a><button class="go cta alt" type="button" data-jump="lp-tools">Ver ferramentas</button></div>
    </div>
    <svg class="prism" viewBox="0 0 520 400" role="img" aria-label="Um feixe entra no prisma e sai dividido em três formatos">
      <line class="beam in" x1="0" y1="232" x2="214" y2="200" stroke="var(--ink)" stroke-width="10"/>
      <path class="beam o1" d="M300 186 C360 160 400 110 446 92" stroke="var(--pink)" stroke-width="22" fill="none"/>
      <path class="beam o2" d="M306 206 C370 204 410 200 446 200" stroke="var(--blue)" stroke-width="22" fill="none"/>
      <path class="beam o3" d="M300 226 C360 250 400 290 446 308" stroke="var(--b3)" stroke-width="22" fill="none"/>
      <path d="M262 70 352 300H172z" fill="var(--surf)" stroke="var(--ink)" stroke-width="4" stroke-linejoin="miter"/>
      <path d="M262 70 352 300H262z" fill="var(--ink)" opacity=".12"/>
      <path d="M262 70 300 300" stroke="var(--ink)" stroke-width="2" opacity=".35"/>
      <g class="tag" font-family="Unbounded,sans-serif" font-weight="700" font-size="17">
        <rect x="446" y="72" width="72" height="40" rx="2" fill="var(--pink)"/><text x="482" y="98" text-anchor="middle" fill="var(--pink-ink)">PDF</text>
        <rect x="446" y="180" width="72" height="40" rx="2" fill="var(--blue)"/><text x="482" y="206" text-anchor="middle" fill="var(--cream)">DOCX</text>
        <rect x="446" y="288" width="72" height="40" rx="2" fill="var(--cream)" stroke="var(--blue)" stroke-width="2"/><text x="482" y="314" text-anchor="middle" fill="var(--blue)">PNG</text>
      </g>
    </svg>
  </div></section>

  <section class="band lp-tools" id="lp-tools"><div class="wrap">
    <div class="sec-head"><h2>Ferramentas</h2><p>Seis áreas, cada uma com as ferramentas que você usa no dia a dia. Clique em uma pra abrir direto nela.</p></div>
    <div class="tgrid">${groups.map(g=>`<a class="tcell" href="#${g[0]}"><div class="top">${ico(g[0])}<span class="n">${g[2]}</span></div><h3>${g[1]}</h3><p>${esc(g[3])}</p><span class="open">${OPEN[g[0]]}<span class="arr" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M4 12h15M13 6l6 6-6 6"/></svg></span></span></a>`).join("")}</div>
  </div></section>

  <section class="band" id="lp-how"><div class="wrap">
    <div class="sec-head"><h2>Como funciona</h2><p>O mesmo caminho em qualquer ferramenta.</p></div>
    <ol class="steps">
      <li><h3>Solte o arquivo</h3><p>Arraste pra área de envio ou clique pra escolher. Algumas ferramentas aceitam vários de uma vez.</p></li>
      <li><h3>Escolha o resultado</h3><p>Formato de saída, qualidade, senha, páginas: só aparecem as opções que fazem sentido pra aquele arquivo.</p></li>
      <li><h3>Baixe</h3><p>O arquivo pronto vai pro histórico, onde dá pra baixar de novo ou apagar.</p></li>
    </ol>
  </div></section>

  <section class="band lp-priv" id="lp-priv"><div class="wrap">
    <div class="sec-head"><h2>Seus arquivos não saem ${lugar}</h2><p>${WEB?"O Prisma roda dentro do navegador. Nada é enviado pra servidores.":"O Prisma roda localmente. Nada é enviado pra servidores externos."}</p></div>
    <div class="facts">${facts.map(f=>`<div><b>${f[0]}</b><span>${f[1]}</span></div>`).join("")}</div>
  </div></section>

  ${WEB?`<section class="band lp-dl" id="lp-dl"><div class="wrap">
    <div class="sec-head"><h2>Leve o Prisma com você</h2><p>Tudo continua funcionando aqui no site. Os apps são opcionais: abrem mais rápido, funcionam sem o navegador e o do Windows faz o que o navegador não consegue.</p></div>
    <div class="ap-grid">
      <article class="ap ap-win" aria-labelledby="ap-win-t">
        <header class="ap-top">
          <span class="ap-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M3 5.5 10.5 4.4v7.1H3zM11.5 4.3 21 3v8.5h-9.5zM3 12.5h7.5v7.1L3 18.5zM11.5 12.5H21V21l-9.5-1.3z" fill="currentColor"/></svg></span>
          <div><h3 id="ap-win-t">Windows</h3><span class="ap-req">Windows 10 e 11 · 64 bits</span></div>
        </header>
        <p class="ap-txt">Faz também Word, Excel e PowerPoint → PDF, baixar vídeos por link, OCR e arquivos acima de ${CFG.limiteMb||500} MB.</p>
        <div class="ap-acao ap-opcoes">
          <div class="ap-op">
            <div class="ap-op-top"><b>Leve</b><span class="ap-peso">278 MB</span></div>
            <p>Se você quiser, baixa o LibreOffice (grátis) durante a instalação.</p>
            <a class="go" href="${esc(D.leve||"#")}">Baixar Leve</a>
          </div>
          <div class="ap-op">
            <div class="ap-op-top"><b>Completo</b><span class="ap-peso">637 MB</span></div>
            <p>Já vem com o LibreOffice. Instala sem internet, bom pra levar no pendrive.</p>
            <a class="go alt" href="${esc(D.completo||"#")}">Baixar Completo</a>
          </div>
        </div>
        <div class="ap-nota" role="note">
          <b>Sobre o aviso do Windows</b>
          <p>Por não ter um certificado digital pago, o Windows pode mostrar <b>"O Windows protegeu o computador"</b>. Isso é normal para programas novos: confira o arquivo como explicado abaixo e depois clique em <b>Mais informações → Executar assim mesmo</b>.</p>
        </div>
        <details class="ap-ajuda"><summary>Como conferir se o instalador é o original?</summary>
          <p>Esse aviso aparece pra qualquer programa novo sem certificado digital pago. Não quer dizer que o arquivo é perigoso, mas também não prova que é o original. Confira antes: no PowerShell, rode <code>Get-FileHash .\\Prisma-Setup-Leve.exe</code> (ou <code>-Completo</code>) e compare com o <b>SHA256SUMS.txt</b> da <a href="${esc(D.pagina||"#")}" target="_blank" rel="noopener">página de versões</a>. Se for igual, clique em <b>Mais informações → Executar assim mesmo</b>. Se for diferente, não execute.</p>
        </details>
      </article>
      ${D.apk?`<article class="ap ap-and" aria-labelledby="ap-and-t">
        <header class="ap-top">
          <span class="ap-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="6" y="2.5" width="12" height="19" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 18.5h4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></span>
          <div><h3 id="ap-and-t">Android</h3><span class="ap-req">Android 8 ou mais novo · 9 MB</span></div>
        </header>
        <p class="ap-txt">As ferramentas deste site num app. Tudo é processado no próprio celular.</p>
        <div class="ap-acao ap-baixar">
          <div class="ap-baixar-txt">
            <a class="go" href="${esc(D.apk)}">Baixar para Android</a>
            <p class="ap-mini">Fora da Play Store: o Android pede pra permitir "instalar apps desta fonte".</p>
          </div>
          <figure class="ap-qr"><img src="/static/app/android-qr.svg" width="132" height="132" alt="QR Code para baixar o Prisma no celular"><figcaption>No computador? Aponte a câmera do celular.</figcaption></figure>
        </div>
        <div class="ap-nota" role="note">
          <b>Sobre a memória do app</b>
          <p>Ao salvar ou compartilhar um resultado, o app guarda uma cópia no cache dele. Pra apagar tudo: <b>Configurações → Apps → Prisma → Armazenamento → Limpar cache</b>. Limpar o cache não apaga nada que você já salvou em outro lugar.</p>
        </div>
        <details class="ap-ajuda"><summary>Baixou mas não instala?</summary><ol>
          <li>Abriu este site por um link no WhatsApp, Teams ou Gmail? O download pode ficar parado em "Fazendo o download…": toque em <b>⋮ → Abrir no Chrome</b> e baixe por lá.</li>
          <li>Abra o arquivo pelo app <b>Arquivos → Downloads</b> e toque em <b>Prisma-Android.apk</b>.</li>
          <li>Se o Android perguntar, permita que esse app <b>instale apps desconhecidos</b> (Configurações → Apps → Chrome ou Arquivos).</li>
          <li>Samsung: desligue o <b>Bloqueador automático</b> (Configurações → Segurança e privacidade) durante a instalação.</li>
          <li>Se aparecer o Play Protect, toque em <b>Mais detalhes → Instalar mesmo assim</b>.</li>
          <li>"App não instalado"? Desinstale uma versão antiga do Prisma e tente de novo.</li></ol></details>
      </article>`:""}
    </div>
  </div></section>`:""}

  <section class="band lp-end"><div class="wrap"><h2>Tem um arquivo pra converter?</h2><a class="go cta" href="#converter">Abrir o Prisma</a></div></section>
  <footer class="lp-foot"><div class="wrap"><span class="lp-docs"><span>Prisma Converter</span><a href="https://github.com/GuGoulart/Prisma-Converter/blob/main/docs/PRIVACIDADE.md" target="_blank" rel="noopener noreferrer">Privacidade</a><a href="https://github.com/GuGoulart/Prisma-Converter/blob/main/docs/SEGURANCA.md" target="_blank" rel="noopener noreferrer">Segurança</a></span><span class="lp-autor"><a href="https://github.com/GuGoulart" target="_blank" rel="noopener noreferrer"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.69 5.38-5.25 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z"/></svg>GitHub</a><a href="https://www.linkedin.com/in/gugoulart" target="_blank" rel="noopener noreferrer"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.34V9h3.42v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13ZM7.12 20.45H3.56V9h3.56v11.45ZM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0Z"/></svg>LinkedIn</a></span></div></footer>`;
}


function motivoSemConversao(e){
  if(TODAS[e]&&TODAS[e].length){
    return WEB
      ? `Converter arquivos .${esc(e)} precisa do Office/LibreOffice, então só funciona no ${LINK_WINDOWS}.`
      : esc(CFG.motivoSemMotor||"Esta conversão precisa do Microsoft Office ou do LibreOffice (gratuito).");
  }
  if(["mp4","mkv","avi","mov","webm","m4v","3gp","flv","wmv"].includes(e)) return `Este arquivo é um vídeo. Use a seção <a href="#video">Vídeo</a>, que converte, comprime e extrai o áudio.`;
  if(["mp3","wav","m4a","aac","ogg","opus","flac","wma"].includes(e)) return `Este arquivo é um áudio. Use a seção <a href="#audio">Áudio</a>, que converte, corta e junta áudios.`;
  return `O Prisma ainda não converte arquivos .${esc(e)}. Veja abaixo os formatos aceitos.`;
}

function vConverter(){
  const c=S.conv, e=c.file?ext(c.file.name).replace("jpeg","jpg"):null, alvos=e?CONVERSOES[e]||[]:[];
  const right = !c.file
    ? `<p class="note" style="margin:0">Escolha um arquivo pra ver os formatos disponíveis.</p>`
    : !alvos.length
    ? erroBox(motivoSemConversao(e),true)
    : `<div class="route" id="route" aria-label="${e.toUpperCase()} para ${c.target?c.target.toUpperCase():"formato a escolher"}">${extBadge(c.file.name,true)}<span class="rail"><i class="rin"></i><svg class="rprism" viewBox="0 0 38 38" aria-hidden="true"><path d="M19 4 34 33H4z"/></svg><i class="rout ${c.target?"k-"+kind(c.target):"none"}"></i></span>${c.target?`<span class="ext big k-${kind(c.target)}">${c.target}</span>`:`<span class="ext big ghost">?</span>`}</div>
       <div class="swatches" role="group" aria-label="Formato de saída">${alvos.map(a=>`<button type="button" class="sw" data-target="${a}" aria-pressed="${c.target===a}">${a}</button>`).join("")}</div>
       ${c.target==="pdf"&&["csv","xlsx","json"].includes(e)?`<div class="field"><span class="lab">Orientação do PDF</span><div class="seg" data-orient>${["Retrato","Paisagem"].map(o=>`<button type="button" data-v="${o}" aria-pressed="${c.orient===o}">${o}</button>`).join("")}</div></div>`:""}
       <div id="convOut"><button class="go" type="button" id="convGo" ${c.target?"":"disabled"}>${c.target?"Converter para "+c.target.toUpperCase():"Escolha um formato"}</button></div>`;
  const nEntrada=Object.values(CONVERSOES).filter(v=>v.length).length;
  return `${head("converter","Converter arquivo","Um arquivo por vez. O resultado fica no histórico.",`${nEntrada} formatos de entrada`)}
  ${!c.file
    ? `<div class="work one"><section class="panel">${dropzone("convDrop",{label:c.want?`Solte um arquivo .${c.want.from.toUpperCase()} pra converter pra ${c.want.to.toUpperCase()}`:"Solte o arquivo que você quer converter",accept:c.want?"."+c.want.from+(c.want.from==="jpg"?",.jpeg":""):""})}</section></div>`
    : `<div class="work conv">
    <section class="panel"><span class="t">Arquivo</span>
      <ul class="files">${fileRow(c.file,0,true)}</ul>${dropzone("convDrop",{label:"Solte outro pra trocar"})}
    </section>
    <section class="panel"><span class="t">Converter para</span>${right}</section>
  </div>`}
  <details class="formats" ${c.file?"":"open"}><summary>Formatos aceitos${APP?" no app":WEB?" nesta versão":" neste computador"}</summary>
    <table class="stack"><thead><tr><th>De</th><th>Para</th></tr></thead><tbody>
    ${Object.entries(CONVERSOES).filter(([,v])=>v.length).map(([k,v])=>`<tr><td data-l="De"><b>${k.toUpperCase()}</b></td><td data-l="Para">${v.map(x=>x.toUpperCase()).join(", ")}</td></tr>`).join("")}
    </tbody></table>
    ${WEB?`<p class="note">Word, Excel e PowerPoint para PDF e imagem funcionam no ${LINK_WINDOWS}.</p>`:""}</details>`;
}


function fieldHTML(f,i){
  if(f.se) return `<div data-se="${esc(f.se[0])}" data-se-v="${esc(f.se[1])}">${fieldHTML({...f,se:null},i)}</div>`;
  const id="f"+i, v=S.vals[f.label]??f.val;
  if(f.type==="select") return `<div class="field"><label for="${id}">${f.label}</label><select class="inp" id="${id}" data-f="${esc(f.label)}">${f.opts.map(o=>`<option value="${esc(o)}" ${o===v?"selected":""}>${o}</option>`).join("")}</select>${f.hint?`<span class="hint">${f.hint}</span>`:""}</div>`;
  if(f.type==="seg") return `<div class="field"><span class="lab">${f.label}</span><div class="seg" data-seg="${esc(f.label)}">${f.opts.map(o=>`<button type="button" data-v="${esc(o)}" aria-pressed="${o===v}">${o}</button>`).join("")}</div></div>`;
  if(f.type==="range") return `<div class="field"><label for="${id}">${f.label}</label><div class="rangebox"><input type="range" id="${id}" min="${f.min}" max="${f.max}" step="${f.step}" value="${v}" data-f="${esc(f.label)}" data-unit="${f.unit}"><output>${String(v).replace(".",LANG==="en"?".":",")}${f.unit}</output></div></div>`;
  if(f.type==="check") return `<label class="check"><input type="checkbox" data-f="${esc(f.label)}" ${v?"checked":""}>${f.label}</label>`;
  if(f.type==="textarea") return `<div class="field"><label for="${id}">${f.label}${f.req?" *":""}</label><textarea class="inp" id="${id}" rows="3" placeholder="${esc(f.ph||"")}" data-f="${esc(f.label)}">${esc(v||"")}</textarea></div>`;
  const type=f.type==="password"?"password":f.type==="number"?"number":f.type==="url"?"url":"text";
  return `<div class="field"><label for="${id}">${f.label}${f.req?" *":""}</label><input class="inp" id="${id}" type="${type}" placeholder="${esc(f.ph||"")}" value="${esc(v??"")}" data-f="${esc(f.label)}" ${type==="password"?'autocomplete="new-password"':""}>${f.hint?`<span class="hint">${f.hint}</span>`:""}</div>`;
}

function vTools(sec){
  const g=TOOLS[sec], cur=g.items.find(i=>i.id===S.tool[sec])||g.items[0]; S.tool[sec]=cur.id;
  const need=cur.nofile?"":cur.multi?`Adicione ${cur.min?"pelo menos "+cur.min:"um ou mais"} arquivos.`:"Adicione um arquivo.";
  const soWin = WEB&&cur.soWindows;
  return `${head(sec,g.title,g.desc,`${g.items.length} ferramentas`)}
  <div class="chips" role="tablist" aria-label="Ferramentas">${g.items.map(i=>`<button class="chip" role="tab" type="button" data-tool="${i.id}" aria-selected="${i.id===cur.id}">${i.name}</button>`).join("")}</div>
  <div class="work">
    ${cur.nofile?"":`<section class="panel"><span class="t">${cur.multi?"Arquivos":"Arquivo"}</span>
      ${S.files.length?(cur.multi&&S.files.length>1?`<ul class="files srtl" id="srtl">${S.files.map((f,i)=>sortRow(f,i,S.files.length)).join("")}</ul><p class="ordnote">A ordem da lista é a ordem do resultado. Arraste pela alça pra mudar.</p>`:`<ul class="files">${S.files.map((f,i)=>fileRow(f,i,true)).join("")}</ul>`):""}
      ${dropzone("toolDrop",{accept:cur.accept,multi:cur.multi,label:S.files.length?(cur.multi?"Adicionar mais":"Solte outro pra trocar"):undefined})}
    </section>`}
    <section class="panel" ${cur.nofile?'style="grid-column:1/-1;max-width:640px"':""}>
      <div><h2 style="font-size:22px">${cur.name}</h2><p class="note" style="margin-top:6px">${cur.desc}</p></div>
      ${soWin?(APP?`<div class="aviso">Baixar por link ainda não está disponível no app Android. Por enquanto, essa ferramenta existe só no ${LINK_WINDOWS}.</div>`:`<div class="aviso">Baixar por link não funciona dentro do navegador: os sites bloqueiam. Essa ferramenta está no ${LINK_WINDOWS}.</div>`):cur.fields.map(fieldHTML).join("")}
      ${soWin?"":`<div id="toolOut"><button class="go" type="button" id="toolGo">${cur.verb}</button>${need?`<p class="note">${need}</p>`:""}</div>`}
    </section>
  </div>`;
}

function vHistorico(){
  const h=S.history;
  if(!h.length) return `${head("historico","Histórico","Tudo o que você gerar aparece aqui.")}<div class="panel empty"><h2>Nada por aqui ainda</h2><p class="note">Tudo o que você converter ou processar aparece aqui.</p><a class="go" href="#converter" style="text-decoration:none">Converter um arquivo</a></div>`;
  const t=byKind(), tot=Object.values(t).reduce((a,b)=>a+b,0)||1;
  return `${head("historico","Histórico",`Arquivos gerados por você. Eles ficam só ${APP?"neste celular":WEB?"neste navegador":"no seu computador"}.`)}
  <section class="hsum" aria-label="Resumo do histórico">
    <div class="hn"><b>${h.length}</b><span>${h.length===1?"arquivo":"arquivos"}</span></div>
    <div class="hn"><b>${size(tot)}</b><span>no total</span></div>
    <div class="hk"><div class="kbar">${Object.entries(t).filter(e=>e[1]).map(([k,v])=>`<i class="k-${k}" style="width:${v/tot*100}%"></i>`).join("")}</div>
      <div class="legend">${Object.entries(t).filter(e=>e[1]).map(([k,v])=>`<span><i class="k-${k}"></i>${KLAB[k]}, ${size(v)}</span>`).join("")}</div></div>
  </section>
  <div class="histbar">
    <div class="field" style="min-width:240px"><label for="pol">Apagar arquivos automaticamente</label>
      <select class="inp" id="pol">${Object.keys(POLITICAS).map(o=>`<option value="${o}" ${o===S.policy?"selected":""}>${o}</option>`).join("")}</select>
      <span class="hint" id="polAviso">${avisoPolitica()}</span></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn2" type="button" id="zipAll">Baixar tudo (.zip)</button><button class="btn2 danger" type="button" id="wipe">Apagar tudo</button></div>
  </div>
  <div class="panel" style="padding:8px 18px">
  <table class="stack"><thead><tr><th>Arquivo</th><th>Ferramenta</th><th style="text-align:right">Tamanho</th><th>Quando</th><th><span class="sr">Ações</span></th></tr></thead><tbody>
  ${h.map((r,i)=>`<tr><td><div style="display:flex;gap:10px;align-items:center">${extBadge(r.name)}<b style="overflow-wrap:anywhere">${esc(r.name)}</b></div></td><td data-l="Ferramenta">${esc(r.tool)}</td><td class="num" data-l="Tamanho">${size(r.size)}</td><td data-l="Quando">${ago(r.t)}</td><td><div class="mini"><button class="btn2" type="button" data-dl="${r.id}">Baixar</button><button class="btn2 danger" type="button" data-del="${i}" aria-label="Apagar ${esc(r.name)}">Apagar</button></div></td></tr>`).join("")}
  </tbody></table></div>
  <div class="veil" id="wipeDlg" role="dialog" aria-modal="true" aria-labelledby="wipeT"><div class="dlg"><h2 id="wipeT">Apagar todos os arquivos?</h2><p>Os ${h.length} arquivos do histórico serão apagados. Não dá pra desfazer.</p><div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap"><button class="btn2" type="button" data-close>Cancelar</button><button class="go" type="button" id="wipeOk" style="width:auto;background:#C4001F;color:#fff">Apagar tudo</button></div></div></div>`;
}


/* ---------- Roteador ---------- */
const VIEWS={inicio:vInicio,converter:vConverter,historico:vHistorico};
let route="inicio";
/* Campos que dependem de outro (ex.: Resolução só aparece com "Vídeo (MP4)") */
function syncSe(){
  document.querySelectorAll("#view [data-se]").forEach(el=>{
    const b=document.querySelector(`#view [data-seg="${CSS.escape(el.dataset.se)}"] [aria-pressed="true"]`);
    el.hidden=!b||b.dataset.v!==el.dataset.seV;
  });
}
function render(){
  const v=$("#view");
  document.body.classList.toggle("landing",route==="inicio");
  v.innerHTML = VIEWS[route]?VIEWS[route]():vTools(route);
  $("#nav").innerHTML = SECTIONS.filter(x=>x[0]!=="inicio").map(([k,n])=>`<a href="#${k}" ${k===route?'aria-current="page"':""}>${ico(k)}${n}</a>`).join("");
  wire();
  syncSe();
  renderMeter();
  syncTrack(true);
}
/* A página de apresentação (landing) só existe no site; o app Windows abre direto no Conversor */
const COM_LANDING = WEB && !APP;
const INICIAL = COM_LANDING ? "inicio" : "converter";
const rotaDe = h => (SECTIONS.some(s=>s[0]===h) && (COM_LANDING || h!=="inicio")) ? h : INICIAL;
function go(){
  const h=location.hash.slice(1);
  const next=rotaDe(h);
  if(next!==route){S.files=[];S.vals={};}
  route=next; render(); $("#view").focus({preventScroll:true}); window.scrollTo(0,0);
}


/* ---------- Barrinha de rolagem do menu (celular) ---------- */
function syncTrack(center){
  const n=$("#nav"), t=$("#navtrack"); if(!n||!t) return;
  if(center){const a=n.querySelector('[aria-current="page"]'); if(a&&n.scrollWidth>n.clientWidth) n.scrollLeft=a.offsetLeft-(n.clientWidth-a.offsetWidth)/2;}
  const max=n.scrollWidth-n.clientWidth;
  t.classList.toggle("off",max<=1);
  if(max<=1) return;
  const w=n.clientWidth/n.scrollWidth*100;
  t.firstElementChild.style.width=w+"%";
  t.firstElementChild.style.left=(n.scrollLeft/max)*(100-w)+"%";
}
$("#nav").addEventListener("scroll",()=>syncTrack(false),{passive:true});
addEventListener("resize",()=>syncTrack(false));

/* ---------- Eventos ---------- */
function wire(){
  const v=$("#view");
  const cd=$("#convDrop"); if(cd) bindDrop(cd,f=>{const w=S.conv.want;S.conv.file=f[0];S.conv.target=(w&&ext(f[0].name).replace("jpeg","jpg")===w.from)?w.to:null;render();});
  const td=$("#toolDrop"); if(td) bindDrop(td,f=>{const cur=TOOLS[route].items.find(i=>i.id===S.tool[route]);S.files=cur.multi?[...S.files,...f]:[f[0]];render();});
  const cg=$("#convGo"); if(cg) cg.onclick=runConvert;
  const tg=$("#toolGo"); if(tg) tg.onclick=runTool;
  const pol=$("#pol"); if(pol) pol.onchange=async()=>{
    S.policy=pol.value; store.set("prisma_politica",S.policy);
    if(persistir()){ for(const e of S.history) await IDB.put(e); } else await IDB.limpar();
    toast("Política salva: "+pol.value+".");
    const av=$("#polAviso"); if(av) av.textContent=avisoPolitica();
  };
  const za=$("#zipAll"); if(za) za.onclick=async()=>{toast("Preparando o .zip…");salvarBlob(await zipar(S.history),"prisma_arquivos.zip");};
  const wp=$("#wipe"); if(wp) wp.onclick=()=>{$("#wipeDlg").classList.add("on");$("#wipeOk").focus();};
  const wo=$("#wipeOk"); if(wo) wo.onclick=()=>{S.history=[];IDB.limpar();render();toast("Todos os arquivos foram apagados.");};
  v.querySelectorAll("input[type=range]").forEach(r=>r.oninput=()=>{r.nextElementSibling.textContent=String(r.value).replace(".",LANG==="en"?".":",")+r.dataset.unit;S.vals[r.dataset.f]=+r.value;});
  v.querySelectorAll("input[data-f]:not([type=range]),textarea[data-f],select[data-f]").forEach(i=>i.oninput=i.onchange=()=>{S.vals[i.dataset.f]=i.type==="checkbox"?i.checked:i.value;});
}

document.addEventListener("click",ev=>{
  const link=ev.target.closest("[data-baixar-windows]");
  if(link&&APP){ev.preventDefault();location.href=(CFG.downloads||{}).pagina||"https://github.com/GuGoulart/Prisma-Converter/releases/latest";return;}
  if(link){ev.preventDefault();location.hash="inicio";setTimeout(()=>document.getElementById("lp-dl")?.scrollIntoView({behavior:"smooth"}),50);return;}
  const t=ev.target.closest("button"); if(!t) return;
  if(t.dataset.lang){setLang(t.dataset.lang);return;}
  if(t.dataset.themeSet){if(t.dataset.themeSet!==theme)setTheme(t.dataset.themeSet);return;}
  if(t.hasAttribute("data-tpick")){ (popBtn===t&&$("#tpop").classList.contains("on"))?closePop(true):openPop(t); return; }
  if(t.dataset.jump){document.getElementById(t.dataset.jump).scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});return;}
  if(t.dataset.target){S.conv.target=t.dataset.target;render();$(`[data-target="${t.dataset.target}"]`).focus();}
  else if(t.closest("[data-orient]")){S.conv.orient=t.dataset.v||t.textContent;render();}
  else if(t.closest("[data-seg]")){const g=t.closest("[data-seg]");S.vals[g.dataset.seg]=t.dataset.v||t.textContent;g.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",b===t));syncSe();}
  else if(t.dataset.tool){S.tool[route]=t.dataset.tool;S.files=[];S.vals={};render();$(`[data-tool="${t.dataset.tool}"]`).focus();}
  else if(t.hasAttribute("data-retry")){route==="converter"?runConvert():runTool();}
  else if(t.dataset.jumpto){const [sec,tool]=t.dataset.jumpto.split("|");S.tool[sec]=tool;location.hash=sec;}
  else if(t.hasAttribute("data-fixfield")){const i=document.querySelector('#view input[type=password]');if(i){i.focus();i.select();}}
  else if(t.dataset.up!==undefined){moveFile(+t.dataset.up,+t.dataset.up-1,"up");}
  else if(t.dataset.down!==undefined){moveFile(+t.dataset.down,+t.dataset.down+1,"down");}
  else if(t.dataset.search!==undefined){openCk(t);}
  else if(t.hasAttribute("data-ck-close")){closeCk();}
  else if(t.dataset.rm!==undefined){if(route==="converter"){S.conv.file=null;S.conv.target=null;}else S.files.splice(+t.dataset.rm,1);render();}
  else if(t.dataset.del!==undefined){const r=S.history.splice(+t.dataset.del,1)[0];IDB.del(r.id);render();toast(`${r.name} foi apagado.`);}
  else if(t.dataset.dl){const e=S.history.find(x=>x.id===t.dataset.dl); if(e) salvarBlob(e.blob,e.name); else toast("Esse arquivo não está mais disponível.");}
  else if(t.hasAttribute("data-again")){if(route==="converter"){S.conv={file:null,target:null,orient:"Retrato"};}else{S.files=[];}render();}
  else if(t.hasAttribute("data-close")){t.closest(".veil").classList.remove("on");}
});
document.addEventListener("keydown",e=>{if(e.key==="Escape"){closeCk();}if(e.key==="Escape")closePop(true);if(e.key==="Escape")document.querySelectorAll(".veil.on").forEach(x=>x.classList.remove("on"));});
document.addEventListener("click",e=>{if(e.target.classList.contains("veil"))e.target.classList.remove("on");if(e.target.isConnected&&!e.target.closest("#tpop,[data-tpick]"))closePop(false);});
addEventListener("resize",()=>closePop(false));
addEventListener("scroll",()=>closePop(false),{passive:true});

/* ---------- Reordenar arquivos (toque, mouse e teclado) ---------- */
function moveFile(from,to,focusOn){
  if(to<0||to>=S.files.length||from===to) return;
  const [f]=S.files.splice(from,1); S.files.splice(to,0,f); render();
  const sel=focusOn==="up"?`[data-up="${to}"]`:focusOn==="down"?`[data-down="${to}"]`:`[data-hdl="${to}"]`;
  const el=$(sel)&&!$(sel).disabled?$(sel):$(`[data-hdl="${to}"]`); if(el) el.focus();
  const live=$("#toast"); toast(`${f.name} agora é o ${to+1}º da lista.`);
}
document.addEventListener("keydown",e=>{
  const h=e.target.closest&&e.target.closest(".hdl"); if(!h) return;
  const i=+h.dataset.hdl;
  if(e.key==="ArrowUp"){e.preventDefault();moveFile(i,i-1);}
  if(e.key==="ArrowDown"){e.preventDefault();moveFile(i,i+1);}
});
document.addEventListener("pointerdown",e=>{
  const h=e.target.closest(".hdl"); if(!h||e.button>0) return;
  e.preventDefault();
  const li=h.closest("li"), list=li.parentElement, items=[...list.children], from=items.indexOf(li);
  const rects=items.map(x=>x.getBoundingClientRect()), step=rects.length>1?rects[1].top-rects[0].top:li.offsetHeight+6;
  const y0=e.clientY; let to=from;
  li.classList.add("dragging"); items.forEach(x=>{if(x!==li)x.classList.add("shift");});
  try{h.setPointerCapture(e.pointerId);}catch(_){}
  try{navigator.vibrate&&navigator.vibrate(8);}catch(_){}
  const mvh=ev=>{
    const dy=ev.clientY-y0;
    li.style.transform=`translateY(${dy}px)`;
    to=Math.max(0,Math.min(items.length-1,from+Math.round(dy/step)));
    items.forEach((x,j)=>{ if(x===li) return;
      let off=0; if(from<to&&j>from&&j<=to) off=-step; if(from>to&&j<from&&j>=to) off=step;
      x.style.transform=off?`translateY(${off}px)`:""; });
  };
  const up=()=>{
    h.removeEventListener("pointermove",mvh); h.removeEventListener("pointerup",up); h.removeEventListener("pointercancel",up);
    items.forEach(x=>{x.style.transform="";x.classList.remove("shift","dragging");});
    if(to!==from) moveFile(from,to); 
  };
  h.addEventListener("pointermove",mvh); h.addEventListener("pointerup",up); h.addEventListener("pointercancel",up);
});

/* ---------- Soltar em qualquer lugar e colar (Ctrl+V) ---------- */
function accepts(f,accept){
  if(!accept) return true;
  return accept.split(",").some(a=>{a=a.trim().toLowerCase();
    if(a.endsWith("/*")) return (f.type||"").toLowerCase().startsWith(a.slice(0,-1));
    return f.name.toLowerCase().endsWith(a);});
}
function dropTarget(){
  if(TOOLS[route]){const cur=TOOLS[route].items.find(i=>i.id===S.tool[route])||TOOLS[route].items[0];
    if(!cur.nofile&&!(WEB&&cur.soWindows)) return {kind:"tool",cur,label:cur.multi?`Solte pra adicionar em ${cur.name}`:`Solte pra usar em ${cur.name}`};}
  return {kind:"conv",label:"Solte pra converter",sub:"Um arquivo por vez"};
}
function takeFiles(files,how){
  if(!files.length) return;
  const t=dropTarget();
  if(t.kind==="tool"){
    const ok=files.filter(f=>accepts(f,t.cur.accept));
    if(!ok.length){toast(`${t.cur.name} aceita só ${aceiteLegivel(t.cur.accept)}.`);return;}
    S.files=t.cur.multi?[...S.files,...ok]:[ok[0]]; render();
    toast(ok.length===1?`${ok[0].name} ${how==="paste"?"colado":"adicionado"}.`:`${ok.length} arquivos adicionados.`);
    return;
  }
  const f=files[0], w=S.conv.want; S.conv={file:f,target:(w&&ext(f.name).replace("jpeg","jpg")===w.from)?w.to:null,orient:"Retrato"};
  if(route!=="converter") location.hash="converter"; else render();
  if(files.length>1) toast("O conversor usa um arquivo por vez. Usei o primeiro.");
  else if(how==="paste") toast(`${f.name||"Imagem"} colada.`);
}
let dragDepth=0;
const hasFiles=e=>e.dataTransfer&&[...(e.dataTransfer.types||[])].includes("Files");
function hideG(){dragDepth=0;$("#gdrop").classList.remove("on");}
addEventListener("dragenter",e=>{ if(!hasFiles(e)) return; e.preventDefault(); dragDepth++;
  const t=dropTarget(); $("#gdt").textContent=t.label; $("#gds").textContent=t.kind==="tool"?(t.cur.accept?"Aceita "+aceiteLegivel(t.cur.accept):"Qualquer arquivo"):t.sub;
  $("#gdrop").classList.add("on"); });
addEventListener("dragover",e=>{ if(hasFiles(e)) e.preventDefault(); });
addEventListener("dragleave",e=>{ if(!hasFiles(e)) return; dragDepth=Math.max(0,dragDepth-1); if(!dragDepth) hideG(); });
addEventListener("drop",e=>{ if(!hasFiles(e)) return; e.preventDefault(); hideG(); takeFiles([...e.dataTransfer.files],"drop"); });
document.addEventListener("paste",e=>{
  if(e.target.closest&&e.target.closest("input,textarea")) return;
  const fs=[...((e.clipboardData&&e.clipboardData.files)||[])].map(f=>f.name&&f.name!=="image.png"?f:new File([f],`colado_${new Date().toTimeString().slice(0,8).replace(/:/g,"")}.${(f.type.split("/")[1]||"png").replace("jpeg","jpg")}`,{type:f.type}));
  if(fs.length){e.preventDefault();takeFiles(fs,"paste");}
});

/* ---------- Busca rápida (Ctrl+K) ---------- */
const norm=t=>String(t).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"");
const SYN={mesclar:"juntar unir combinar",juntar:"mesclar unir combinar",comprimir:"reduzir diminuir tamanho menor compactar",vcomp:"reduzir diminuir tamanho menor",proteger:"senha cadeado bloquear",zipsenha:"senha proteger",cripto:"senha seguranca proteger",mp3:"audio musica som extrair",gif:"animacao",qrgerar:"qr code criar link",qrler:"qr code escanear",paleta:"cores cor",transcrever:"texto fala legenda",link:"youtube download url",cortar:"recortar trecho",hash:"sha256 integridade checksum",renomear:"nomes sequencia lote"};
let CK=[];
function buildIndex(){
  CK=[];
  CK.push({k:"sec",sec:"converter",label:"Converter arquivo",sub:"Seção",icon:"converter",txt:"converter conversor formato"});
  ["pdf","arquivos","imagem","audio","video"].forEach(sec=>{
    CK.push({k:"sec",sec,label:TOOLS[sec].title,sub:"Seção",icon:sec,txt:TOOLS[sec].title+" "+TOOLS[sec].desc});
    TOOLS[sec].items.forEach(t=>CK.push({k:"tool",sec,id:t.id,label:t.name,sub:TOOLS[sec].title,icon:sec,txt:[t.name,t.desc,t.id,SYN[t.id]||""].join(" ")}));
  });
  CK.push({k:"sec",sec:"historico",label:"Histórico",sub:"Seção",icon:"historico",txt:"historico arquivos gerados baixar apagar"});
  Object.entries(CONVERSOES).forEach(([a,bs])=>(bs||[]).forEach(b=>CK.push({k:"conv",sec:"converter",from:a,to:b,label:`${a.toUpperCase()} para ${b.toUpperCase()}`,sub:"Converter",icon:"converter",txt:`${a} ${b} ${a} para ${b}`})));
  CK.forEach(c=>{const pt=c.label;c.label=tr(c.label);c.sub=tr(c.sub);c.n=norm(c.label);c.t=norm(c.txt+" "+pt+" "+c.label+" "+tr(c.txt));});
}
let ckSel=0, ckRes=[], ckReturn=null;
function score(c,q,toks){
  if(!q) return c.k==="sec"?100:0;
  if(c.k==="conv"){ const f=toks.filter(x=>x!=="para"&&x!=="pra"&&x!=="em"); if(f.length<2) return 0;
    return (f[0]===c.from&&f[1]===c.to)?90:0; }
  let s=0; if(c.n.startsWith(q)) s=80; else if(c.n.includes(q)) s=60;
  if(!s){ if(toks.every(x=>c.t.includes(x))) s=40; }
  return s?s+(c.k==="tool"?5:0):0;
}
const hl=(label,q)=>{ if(!q) return esc(label); const i=norm(label).indexOf(q); return i<0?esc(label):esc(label.slice(0,i))+"<mark>"+esc(label.slice(i,i+q.length))+"</mark>"+esc(label.slice(i+q.length)); };
function renderCk(){
  const raw=$("#ckq").value.trim(), q=norm(raw), toks=q.split(/\s+/).filter(Boolean);
  ckRes=CK.map(c=>({c,s:score(c,q,toks)})).filter(x=>x.s>0).sort((a,b)=>b.s-a.s).slice(0,q?9:8).map(x=>x.c);
  ckSel=Math.min(ckSel,Math.max(0,ckRes.length-1));
  const L=$("#ckl");
  if(!ckRes.length){L.innerHTML=`<li class="ck-empty">${esc(tr(`Nenhuma ferramenta pra “${raw}”. Tente “pdf”, “mp3” ou “senha”.`))}</li>`;$("#ckq").removeAttribute("aria-activedescendant");return;}
  L.innerHTML=(q?"":`<li class="ck-grp" role="presentation">${tr("Seções")}</li>`)+ckRes.map((c,i)=>`<li class="ck-it" role="option" id="ck${i}" data-ck="${i}" aria-selected="${i===ckSel}">${ico(c.icon)}<span><b>${hl(c.label,q)}</b><small>${esc(c.sub)}</small></span></li>`).join("");
  $("#ckq").setAttribute("aria-activedescendant","ck"+ckSel);
}
function openCk(from){
  if(!CK.length) buildIndex(); closePop(false);
  ckReturn=from||document.activeElement; $("#cmdk").classList.add("on"); $("#ckq").value=""; ckSel=0; renderCk();
  setTimeout(()=>$("#ckq").focus(),0); document.body.style.overflow="hidden";
}
function closeCk(){ if(!$("#cmdk").classList.contains("on")) return; $("#cmdk").classList.remove("on"); document.body.style.overflow=""; if(ckReturn&&ckReturn.focus) ckReturn.focus(); }
function runCk(i){
  const c=ckRes[i]; if(!c) return; closeCk();
  if(c.k==="tool"){ S.tool[c.sec]=c.id; S.files=[]; S.vals={}; }
  if(c.k==="conv"){ S.conv={file:null,target:null,orient:"Retrato"}; S.conv.want={from:c.from,to:c.to}; }
  if(c.k==="sec"&&c.sec==="converter") S.conv.want=null;
  if(location.hash==="#"+c.sec){ route=c.sec; render(); } else location.hash=c.sec;
  if(c.k==="tool") setTimeout(()=>{const b=$(`[data-tool="${c.id}"]`); if(b) b.scrollIntoView({block:"nearest"});},0);
}
$("#ckq").addEventListener("input",()=>{ckSel=0;renderCk();});
$("#ckq").addEventListener("keydown",e=>{
  if(e.key==="ArrowDown"){e.preventDefault();ckSel=Math.min(ckRes.length-1,ckSel+1);renderCk();$("#ck"+ckSel)?.scrollIntoView({block:"nearest"});}
  else if(e.key==="ArrowUp"){e.preventDefault();ckSel=Math.max(0,ckSel-1);renderCk();$("#ck"+ckSel)?.scrollIntoView({block:"nearest"});}
  else if(e.key==="Enter"){e.preventDefault();runCk(ckSel);}
  else if(e.key==="Escape"){e.preventDefault();closeCk();}
});
$("#ckl").addEventListener("click",e=>{const it=e.target.closest("[data-ck]"); if(it) runCk(+it.dataset.ck);});
$("#cmdk").addEventListener("click",e=>{ if(e.target.id==="cmdk") closeCk(); });
document.addEventListener("keydown",e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){e.preventDefault(); $("#cmdk").classList.contains("on")?closeCk():openCk();}
  else if(e.key==="/"&&!(e.target.closest&&e.target.closest("input,textarea,select"))&&!$("#cmdk").classList.contains("on")){e.preventDefault();openCk();}
});
if(/Mac|iPhone|iPad/.test(navigator.platform||navigator.userAgent)) $("#kbd").textContent="⌘ K";

/* ---------- Ações ---------- */
const cancelou = e=>e?.name==="AbortError";
async function runConvert(){
  const c=S.conv, host=$("#convOut");
  if(!c.file.size){ host.innerHTML=failBox(ERRS.vazio(c.file.name)); return; }
  const ctl=new AbortController(); let cancelado=false;
  const rt=$("#route"); if(rt) rt.classList.add("run");
  const p=progresso(host,`Convertendo ${c.file.name} para ${c.target.toUpperCase()}…`,
    {onCancel:()=>{cancelado=true;ctl.abort();if(rt)rt.classList.remove("run");host.innerHTML=cancelBox("Converter");}});
  try{
    const f=fd({destino:c.target,orientacao:c.orient==="Paisagem"?"paisagem":"retrato",autodestruicao:"instant"},[c.file]);
    const {json}=await chamar("/api/converter/arquivo",f,ctl.signal);
    let st;
    for(;;){
      await new Promise(r=>setTimeout(r,700));
      if(cancelado) return;
      st=await (await fetch("/api/converter/status/"+json.job_id,{signal:ctl.signal})).json();
      if(st.erro) throw new Error(st.erro);
      if(st.concluido) break;
      p.pct((st.percent||5)/100,st.status);
    }
    p.pct(1,"Baixando o resultado…");
    const {blob,nome}=await buscar(st.download_url,st.nome||base(c.file.name)+"."+c.target,ctl.signal);
    if(cancelado) return;
    host.innerHTML=doneBox(addHist(blob,nome,"Converter"));
  }catch(e){
    if(cancelado||cancelou(e)) return;
    host.innerHTML=failBox(cartaoDeErro(e,"conv",[c.file]));
  }finally{
    if(rt) rt.classList.remove("run");
  }
}
/* Ferramentas que reduzem o tamanho mostram o antes e depois (tamanhos reais) */
const COMPARA=["comprimir","vcomp","zip","zipsenha"];
async function runTool(){
  const cur=TOOLS[route].items.find(i=>i.id===S.tool[route]), host=$("#toolOut");
  const vals={}; cur.fields.forEach(f=>vals[f.label]=S.vals[f.label]??f.val??"");
  const old=host.querySelector(".err"); if(old) old.remove();
  const fail=m=>{const n=host.querySelector(".note");if(n)n.remove();host.insertAdjacentHTML("beforeend",erroBox(m));};
  if(!cur.nofile&&!S.files.length) return fail(cur.multi?"Adicione os arquivos antes de continuar.":"Adicione um arquivo antes de continuar.");
  if(cur.min&&S.files.length<cur.min) return fail(`Essa ferramenta precisa de pelo menos ${cur.min} arquivos.`);
  const miss=cur.fields.find(f=>f.req&&!String(vals[f.label]).trim()); if(miss) return fail(`Preencha o campo "${miss.label}".`);
  const vazio=S.files.find(f=>!f.size); if(vazio){ host.innerHTML=failBox(ERRS.vazio(vazio.name)); return; }
  if(cur.local==="hash") return doHash(host,vals["Algoritmo"]);
  if(cur.local==="paleta") return doPalette(host);
  const ctl=new AbortController(); let cancelado=false, consulta=null;
  const total=S.files.reduce((a,f)=>a+f.size,0);
  const prog=progresso(host,`${cur.verb}…`,
    {onCancel:()=>{cancelado=true;clearInterval(consulta);ctl.abort();host.innerHTML=cancelBox(cur.verb);}});
  try{
    const corpo=cur.form(vals,S.files);
    if(cur.id==="link"&&!WEB){
      const tid=crypto.randomUUID(); corpo.append("task_id",tid);
      consulta=setInterval(async()=>{
        try{
          const j=await (await fetch("/api/video/progresso/"+tid)).json();
          if(j.status==="downloading") prog.pct(j.pct/100,["Baixando…",j.speed,j.eta?`faltam ${j.eta}`:""].filter(Boolean).join(" · "));
          else if(j.status==="finished") prog.texto("Finalizando o arquivo…");
        }catch{ /* a próxima consulta tenta de novo */ }
      },800);
    }
    const resp=await chamar(cur.api,corpo,ctl.signal);
    clearInterval(consulta);
    if(cancelado) return;
    if(cur.resultado==="qr"){
      const cods=resp.json.codigos||[];
      host.innerHTML=`<div class="done" role="status"><b>Pronto.</b><p>Conteúdo do QR Code:</p>${cods.map(c=>`<div class="out">${esc(c.dados)}</div>`).join("")}<div class="row"><button class="go" type="button" id="cp">Copiar</button><button class="btn2" type="button" data-again>Ler outro</button></div></div>`;
      $("#cp").onclick=()=>copiar(cods.map(c=>c.dados).join("\n"),"Conteúdo copiado.");
      return;
    }
    let arq=resp.blob?resp:null;
    if(!arq&&resp.json.url_download) arq=await buscar(resp.json.url_download,semPrefixo(resp.json.nome_download),ctl.signal);
    if(!arq) throw new Error("Nenhum arquivo foi gerado.");
    if(cancelado) return;
    const e=addHist(arq.blob,semPrefixo(arq.nome),cur.name);
    const cmp=COMPARA.includes(cur.id)&&total>0&&e.size<total?compareBox(total,e.size):"";
    const texto=cur.resultado==="texto"&&resp.json?.texto?`<textarea class="out" readonly aria-label="Texto transcrito">${esc(resp.json.texto)}</textarea>`:"";
    host.innerHTML=doneBox(e,cmp+texto);
  }catch(err){
    clearInterval(consulta);
    if(cancelado||cancelou(err)) return;
    host.innerHTML=failBox(cartaoDeErro(err,"tool",S.files));
  }
}
async function copiar(texto,msg){try{await navigator.clipboard.writeText(texto);toast(msg);}catch(e){toast("Não deu pra copiar. Selecione o texto e copie.");}}
async function doHash(host,alg){
  const f=S.files[0];
  progresso(host,"Calculando hash…");
  try{
    const buf=await f.arrayBuffer(), d=await crypto.subtle.digest(alg,buf);
    const hex=[...new Uint8Array(d)].map(b=>b.toString(16).padStart(2,"0")).join("");
    host.innerHTML=`<div class="done" role="status"><b>${alg} de ${esc(f.name)}</b><div class="out" id="hashv" data-noi18n>${hex}</div><div class="row"><button class="go" type="button" id="cp">Copiar hash</button><button class="btn2" type="button" data-again>Calcular outro</button></div></div>`;
    $("#cp").onclick=()=>copiar(hex,"Hash copiado.");
  }catch(e){host.innerHTML=erroBox("Não foi possível calcular o hash desse arquivo.");}
}
function doPalette(host){
  const f=S.files[0], url=URL.createObjectURL(f), img=new Image();
  img.onload=()=>{
    // Bomba de pixels: as dimensões já vêm do cabeçalho; decodificar (drawImage) só se couber
    if(img.naturalWidth*img.naturalHeight>120e6){URL.revokeObjectURL(url);host.innerHTML=failBox({title:"Arquivo recusado por segurança",msg:`A imagem é grande demais: tem ${Math.round(img.naturalWidth*img.naturalHeight/1e6)} megapixels. O limite do Prisma é 120 megapixels, para proteger o aparelho de arquivos-bomba.`,code:"imagem_grande_demais"});return;}
    const c=document.createElement("canvas"), W=64, H=Math.max(1,Math.round(64*img.height/img.width));
    c.width=W;c.height=H;const x=c.getContext("2d");x.drawImage(img,0,0,W,H);
    const px=x.getImageData(0,0,W,H).data, buckets={};
    for(let i=0;i<px.length;i+=4){if(px[i+3]<128)continue;const k=(px[i]>>5)+","+(px[i+1]>>5)+","+(px[i+2]>>5);(buckets[k]=buckets[k]||[0,0,0,0]);buckets[k][0]+=px[i];buckets[k][1]+=px[i+1];buckets[k][2]+=px[i+2];buckets[k][3]++;}
    const top=Object.values(buckets).sort((a,b)=>b[3]-a[3]).slice(0,5).map(b=>[0,1,2].map(j=>Math.round(b[j]/b[3])));
    const hex=top.map(r=>"#"+r.map(v=>v.toString(16).padStart(2,"0")).join("").toUpperCase());
    const ink=r=>(r[0]*299+r[1]*587+r[2]*114)/1000>140?"var(--night)":"var(--cream)";
    host.innerHTML=`<div class="done" role="status"><b>Paleta de ${esc(f.name)}</b><div class="pal" data-noi18n>${hex.map((h,i)=>`<div style="background:${h};color:${ink(top[i])}">${h}</div>`).join("")}</div><div class="row"><button class="go" type="button" id="cp">Copiar cores</button><button class="btn2" type="button" data-again>Outra imagem</button></div></div>`;
    $("#cp").onclick=()=>copiar(hex.join(", "),"Cores copiadas.");
    URL.revokeObjectURL(url);
  };
  img.onerror=()=>{host.innerHTML=erroBox("Não consegui abrir essa imagem. Tente um PNG, JPG ou WEBP.");URL.revokeObjectURL(url);};
  img.src=url;
}

applySkin();
addEventListener("hashchange",go);
route = rotaDe(location.hash.slice(1));
render();
carregarHistorico();
// App Windows: o arquivo já vem pro navegador, então o servidor pode apagar o dele logo depois
// App Windows: avisa o servidor que a janela continua aberta; ele se encerra sozinho
// alguns minutos depois que todas as janelas do Prisma forem fechadas
if(!WEB){ const vivo=()=>fetch("/api/heartbeat",{method:"POST",headers:{"X-CSRFToken":CSRF}}).catch(()=>{}); vivo(); setInterval(vivo,30000); }
if(!WEB) fetch("/api/historico/set-politica",{method:"POST",headers:{"Content-Type":"application/json","X-CSRFToken":CSRF},body:JSON.stringify({politica:"instant"})}).catch(()=>{});
translateAll(document.body); syncLangUI();
}
