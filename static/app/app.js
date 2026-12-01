/* Prisma — frontend (app Windows e versão web).
   Mesma interface nas duas versões: no app Windows as chamadas /api/... vão para o
   Flask; na versão web são atendidas dentro do navegador por web/engine/api.js. */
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
const ico = k=>`<span class="ico" aria-hidden="true"><svg viewBox="0 0 24 24">${ICON[k]}</svg></span>`;
/* Cabeçalho colorido de cada seção, com o ícone grande à direita */
const HB={converter:"pink",pdf:"blue",arquivos:"night",imagem:"pink",audio:"blue",video:"night",historico:"outline"};
const head=(sec,title,desc,meta)=>`<header class="head hb-${HB[sec]}"><div><h1>${title}</h1>${desc?`<p>${desc}</p>`:""}${meta?`<p class="hmeta">${meta}</p>`:""}</div><svg class="glyph" viewBox="0 0 24 24" aria-hidden="true">${ICON[sec]}</svg></header>`;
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
    {id:"transcrever",name:"Transcrever",desc:WEB?"Transforma fala em texto. Na 1ª vez o modelo de IA (~80 MB) é baixado e fica guardado no navegador.":"Transforma fala em texto com IA (Whisper).",accept:"audio/*",verb:"Transcrever",api:"/api/transcrever",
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
    {id:"link",name:"Baixar por link",desc:"Baixa vídeo ou áudio a partir de um link.",nofile:true,soWindows:true,verb:"Baixar",api:"/api/video/baixar-link",fields:[{type:"url",label:"Link do vídeo",ph:"https://…",req:true},seg("Salvar como",["Vídeo (MP4)","Só áudio (MP3)"])],
      form:(v)=>fd({url:v["Link do vídeo"],formato:v["Salvar como"].includes("MP3")?"mp3":"mp4",qualidade:"best"})}
  ]}
};

/* ---------- Utilidades ---------- */
const $ = s=>document.querySelector(s);
const esc = s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const ext = n=>(n.split(".").pop()||"").toLowerCase();
const base = n=>n.includes(".")?n.slice(0,n.lastIndexOf(".")):n;
const kind = e=>KIND[e]||"data";
const size = b=>b<1024?b+" B":b<1048576?(b/1024).toFixed(0)+" KB":(b/1048576).toFixed(1).replace(".",",")+" MB";
const ago = t=>{const m=Math.round((Date.now()-t)/60000);return m<1?"agora":m<60?`há ${m} min`:m<1440?`há ${Math.round(m/60)} h`:`há ${Math.round(m/1440)} d`;};
const store = {get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
/* "00:01:30", "1:30" ou "90" → segundos */
function segundos(s){
  const p=String(s||"0").trim().split(":").map(Number);
  if(p.some(isNaN)) throw new Error(`Tempo inválido: "${s}". Use o formato 00:01:30.`);
  return p.reduce((a,x)=>a*60+x,0);
}
let toastT;
function toast(msg){const t=$("#toast");t.textContent=msg;t.classList.add("on");clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove("on"),3200);}
const extBadge = (n,big)=>{const e=ext(n);return `<span class="ext k-${kind(e)}${big?" big":""}">${esc(e.slice(0,4))}</span>`;};
const fileRow = (f,i,removable)=>`<li class="file">${extBadge(f.name)}<div><b>${esc(f.name)}</b><span>${size(f.size)}</span></div>${removable?`<button class="x" type="button" data-rm="${i}" aria-label="Remover ${esc(f.name)}">✕</button>`:""}</li>`;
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
async function chamar(url,corpo){
  await motorPronto();
  if(corpo instanceof FormData) corpo.append("csrf_token",CSRF);
  const r=await fetch(url,{method:"POST",body:corpo,headers:{"X-CSRFToken":CSRF,"Accept":"application/json"}});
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
async function buscar(url,nome){
  const r=await fetch(url);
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
  ? `Os arquivos ficam salvos ${WEB?"neste navegador":"no navegador do app"}, sem senha: qualquer pessoa com acesso a este perfil do computador pode abri-los.`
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

/* ---------- Tema: automático (claro = Creme, escuro = Noite) ---------- */
function applySkin(){
  const root=document.documentElement, t=root.getAttribute("data-theme");
  const dark = t?t==="dark":matchMedia("(prefers-color-scheme: dark)").matches;
  root.setAttribute("data-skin", dark?"mare":"prisma");
}
matchMedia("(prefers-color-scheme: dark)").addEventListener("change",applySkin);
new MutationObserver(applySkin).observe(document.documentElement,{attributeFilter:["data-theme"]});

/* ---------- Componentes ---------- */
function dropzone(id,{accept="",multi=false,label}){
  return `<label class="drop" id="${id}" tabindex="0">
    <svg class="ill" viewBox="0 0 80 64" aria-hidden="true"><g class="s1"><rect x="36" y="8" width="28" height="38" rx="2" transform="rotate(12 50 27)"/></g><g class="s2"><rect x="16" y="10" width="28" height="38" rx="2" transform="rotate(-11 30 29)"/></g><g class="s3"><path d="M26 5h19l9 9v42H26z" fill="var(--surf)" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/><path d="M45 5v9h9" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M40 46V25m0 0-7 7m7-7 7 7" fill="none" stroke="currentColor" stroke-width="2.8"/></g></svg>
    <span class="big">${label||(multi?"Solte os arquivos aqui":"Solte o arquivo aqui")}</span>
    <small>ou clique pra escolher${accept?" ("+esc(accept.split(",")[0].replace("image/*","imagens").replace("audio/*","áudios").replace("video/*","vídeos"))+")":""}</small>
    <input type="file" ${accept?`accept="${accept}"`:""} ${multi?"multiple":""}>
  </label>`;
}
function bindDrop(el,onFiles){
  const inp=el.querySelector("input");
  ["dragenter","dragover"].forEach(e=>el.addEventListener(e,ev=>{ev.preventDefault();el.classList.add("over")}));
  ["dragleave","drop"].forEach(e=>el.addEventListener(e,ev=>{ev.preventDefault();el.classList.remove("over")}));
  el.addEventListener("drop",ev=>{const f=[...ev.dataTransfer.files];if(f.length)onFiles(f)});
  el.addEventListener("keydown",ev=>{if(ev.key==="Enter"||ev.key===" "){ev.preventDefault();inp.click()}});
  inp.addEventListener("change",()=>{if(inp.files.length)onFiles([...inp.files])});
}
/* Progresso real: indeterminado até sabermos a porcentagem (conversor informa) */
function progresso(host,label){
  host.innerHTML=`<div class="prog"><div class="bar indet"><i></i><i></i><i></i></div><span>${esc(label)}</span></div>`;
  const bar=host.querySelector(".bar"), bars=bar.querySelectorAll("i"), span=host.querySelector("span");
  let base=label;
  const api={
    // Mostra a porcentagem sempre que o progresso é conhecido
    pct(p,texto){
      const v=Math.max(0,Math.min(1,Number(p)||0));
      bar.classList.remove("indet"); bars.forEach((b,i)=>b.style.width=(Math.max(0,Math.min(1,v*3-i))*33.34)+"%");
      if(texto) base=texto;
      span.textContent=`${base} ${Math.floor(v*100)}%`;
    },
    texto(t){ base=t; span.textContent=t; }
  };
  // O motor (web/Android) avisa o progresso de downloads e do FFmpeg por um evento global
  const ouvir=e=>{
    if(!host.contains(span)){ removeEventListener("prisma:progresso",ouvir); return; }
    const {p,texto}=e.detail||{};
    if(typeof p==="number") api.pct(p,texto); else if(texto) api.texto(texto);
  };
  addEventListener("prisma:progresso",ouvir);
  return api;
}
function doneBox(e,extra=""){
  return `<div class="done" role="status"><div class="dtop">${extBadge(e.name,true)}<div class="dtx"><span class="dok">Pronto</span><b>${esc(e.name)}</b><span>${size(e.size)}</span></div><svg class="stamp" viewBox="0 0 42 42" aria-hidden="true"><circle cx="21" cy="21" r="19" fill="currentColor"/><path d="m12 21 6.5 6.5L31 15" fill="none" stroke="var(--hot)" stroke-width="4.2"/></svg></div>${extra}<div class="row"><button class="go" type="button" data-dl="${e.id}">Baixar</button><button class="btn2" type="button" data-again>Fazer outro</button></div></div>`;
}
const erroBox = (m,html=false)=>`<p class="err" role="alert">${html?m:esc(m)}</p>`;

/* ---------- Telas ---------- */
function vInicio(){
  const OPEN={converter:"Abrir o conversor",pdf:"Abrir ferramentas de PDF",arquivos:"Abrir ferramentas de arquivos",imagem:"Abrir imagem e QR Code",audio:"Abrir ferramentas de áudio",video:"Abrir ferramentas de vídeo"};
  const groups=[["converter","Converter",`${Object.keys(CONVERSOES).filter(k=>CONVERSOES[k].length).length} formatos de entrada`,"PDF, planilhas, CSV, JSON e imagens, um no outro."+(WEB?"":" Word e PowerPoint com o LibreOffice.")],
    ...["pdf","arquivos","imagem","audio","video"].map(k=>[k,TOOLS[k].title,`${TOOLS[k].items.length} ferramentas`,TOOLS[k].items.map(i=>i.name).join(", ")+"."])];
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
    <a class="brand" href="#inicio" aria-label="Prisma, início"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 4 36 34H4z" fill="#FC3B7F"/><path d="M20 4 36 34H20z" fill="#FEF1CF" opacity=".9"/><path d="M20 4 28 34H20z" fill="#0032A8" opacity=".55"/></svg>Prisma</a>
    <nav class="lp-links" aria-label="Nesta página"><button type="button" data-jump="lp-tools">Ferramentas</button><button type="button" data-jump="lp-how">Como funciona</button><button type="button" data-jump="lp-priv">Privacidade</button>${WEB?'<button type="button" data-jump="lp-dl">Apps</button>':""}</nav>
    <a class="go cta" href="#converter">Abrir o Prisma</a>
  </div></header>

  <section class="band lp-hero"><div class="wrap">
    <div>
      <h1>Converta, edite e proteja arquivos sem tirar nada ${lugar}.</h1>
      <p class="lead">PDF, planilhas, imagens, áudio e vídeo num app só. Tudo é processado ${WEB?"no seu navegador, sem upload e sem cadastro":"na sua máquina, sem upload e sem limite de tamanho"}.</p>
      <div class="ctas"><a class="go cta" href="#converter">Abrir o Prisma</a><button class="go cta alt" type="button" data-jump="lp-tools">Ver ferramentas</button></div>
    </div>
    <svg class="prism" viewBox="0 0 520 400" role="img" aria-label="Um feixe entra no prisma e sai dividido em três formatos">
      <line class="beam in" x1="0" y1="232" x2="214" y2="200" stroke="var(--ink)" stroke-width="10"/>
      <path class="beam o1" d="M300 186 C360 160 400 110 446 92" stroke="#FC3B7F" stroke-width="22" fill="none"/>
      <path class="beam o2" d="M306 206 C370 204 410 200 446 200" stroke="#0032A8" stroke-width="22" fill="none"/>
      <path class="beam o3" d="M300 226 C360 250 400 290 446 308" stroke="var(--b3)" stroke-width="22" fill="none"/>
      <path d="M262 70 352 300H172z" fill="var(--surf)" stroke="var(--ink)" stroke-width="4" stroke-linejoin="miter"/>
      <path d="M262 70 352 300H262z" fill="var(--ink)" opacity=".12"/>
      <path d="M262 70 300 300" stroke="var(--ink)" stroke-width="2" opacity=".35"/>
      <g class="tag" font-family="Unbounded,sans-serif" font-weight="700" font-size="17">
        <rect x="446" y="72" width="72" height="40" rx="2" fill="#FC3B7F"/><text x="482" y="98" text-anchor="middle" fill="#001B57">PDF</text>
        <rect x="446" y="180" width="72" height="40" rx="2" fill="#0032A8"/><text x="482" y="206" text-anchor="middle" fill="#FEF1CF">DOCX</text>
        <rect x="446" y="288" width="72" height="40" rx="2" fill="#FEF1CF" stroke="#0032A8" stroke-width="2"/><text x="482" y="314" text-anchor="middle" fill="#0032A8">PNG</text>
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
  <footer class="lp-foot"><div class="wrap"><span>Prisma Converter</span><span>Software livre sob a licença GNU GPL v3</span></div></footer>`;
}

function motivoSemConversao(e){
  if(TODAS[e]&&TODAS[e].length){
    return WEB
      ? `Converter arquivos .${esc(e)} precisa do Office/LibreOffice, então só funciona no ${LINK_WINDOWS}.`
      : esc(CFG.motivoSemMotor||"Esta conversão precisa do Microsoft Office ou do LibreOffice (gratuito).");
  }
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
       ${c.target==="pdf"&&["csv","xlsx","json"].includes(e)?`<div class="field"><span class="lab">Orientação do PDF</span><div class="seg" data-orient>${["Retrato","Paisagem"].map(o=>`<button type="button" aria-pressed="${c.orient===o}">${o}</button>`).join("")}</div></div>`:""}
       <div id="convOut"><button class="go" type="button" id="convGo" ${c.target?"":"disabled"}>${c.target?"Converter para "+c.target.toUpperCase():"Escolha um formato"}</button></div>`;
  const nEntrada=Object.values(CONVERSOES).filter(v=>v.length).length;
  return `${head("converter","Converter arquivo","Um arquivo por vez. O resultado fica no histórico.",`${nEntrada} formatos de entrada`)}
  ${!c.file
    ? `<div class="work one"><section class="panel">${dropzone("convDrop",{label:"Solte o arquivo que você quer converter"})}</section></div>`
    : `<div class="work conv">
    <section class="panel"><span class="t">Arquivo</span>
      <ul class="files">${fileRow(c.file,0,true)}</ul>${dropzone("convDrop",{label:"Solte outro pra trocar"})}
    </section>
    <section class="panel"><span class="t">Converter para</span>${right}</section>
  </div>`}
  <details class="formats" ${c.file?"":"open"}><summary>Formatos aceitos${WEB?" nesta versão":" neste computador"}</summary>
    <table class="stack"><thead><tr><th>De</th><th>Para</th></tr></thead><tbody>
    ${Object.entries(CONVERSOES).filter(([,v])=>v.length).map(([k,v])=>`<tr><td data-l="De"><b>${k.toUpperCase()}</b></td><td data-l="Para">${v.map(x=>x.toUpperCase()).join(", ")}</td></tr>`).join("")}
    </tbody></table>
    ${WEB?`<p class="note">Word, Excel e PowerPoint para PDF e imagem funcionam no ${LINK_WINDOWS}.</p>`:""}</details>`;
}

function fieldHTML(f,i){
  const id="f"+i, v=S.vals[f.label]??f.val;
  if(f.type==="select") return `<div class="field"><label for="${id}">${f.label}</label><select class="inp" id="${id}" data-f="${esc(f.label)}">${f.opts.map(o=>`<option ${o===v?"selected":""}>${o}</option>`).join("")}</select></div>`;
  if(f.type==="seg") return `<div class="field"><span class="lab">${f.label}</span><div class="seg" data-seg="${esc(f.label)}">${f.opts.map(o=>`<button type="button" aria-pressed="${o===v}">${o}</button>`).join("")}</div></div>`;
  if(f.type==="range") return `<div class="field"><label for="${id}">${f.label}</label><div class="rangebox"><input type="range" id="${id}" min="${f.min}" max="${f.max}" step="${f.step}" value="${v}" data-f="${esc(f.label)}" data-unit="${f.unit}"><output>${String(v).replace(".",",")}${f.unit}</output></div></div>`;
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
      ${S.files.length?`<ul class="files">${S.files.map((f,i)=>fileRow(f,i,true)).join("")}</ul>`:""}
      ${dropzone("toolDrop",{accept:cur.accept,multi:cur.multi,label:S.files.length?(cur.multi?"Adicionar mais":"Solte outro pra trocar"):undefined})}
    </section>`}
    <section class="panel" ${cur.nofile?'style="grid-column:1/-1;max-width:640px"':""}>
      <div><h2 style="font-size:22px">${cur.name}</h2><p class="note" style="margin-top:6px">${cur.desc}</p></div>
      ${soWin?`<div class="aviso">Baixar por link não funciona dentro do navegador: os sites bloqueiam. Essa ferramenta está no ${LINK_WINDOWS}.</div>`:cur.fields.map(fieldHTML).join("")}
      ${soWin?"":`<div id="toolOut"><button class="go" type="button" id="toolGo">${cur.verb}</button>${need?`<p class="note">${need}</p>`:""}</div>`}
    </section>
  </div>`;
}

function vHistorico(){
  const h=S.history;
  if(!h.length) return `${head("historico","Histórico","Tudo o que você gerar aparece aqui.")}<div class="panel empty"><h2>Nada por aqui ainda</h2><p class="note">Tudo o que você converter ou processar aparece aqui.</p><a class="go" href="#converter" style="text-decoration:none">Converter um arquivo</a></div>`;
  const t=byKind(), tot=Object.values(t).reduce((a,b)=>a+b,0)||1;
  return `${head("historico","Histórico",`Arquivos gerados por você. Eles ficam só ${WEB?"neste navegador":"no seu computador"}.`)}
  <section class="hsum" aria-label="Resumo do histórico">
    <div class="hn"><b>${h.length}</b><span>${h.length===1?"arquivo":"arquivos"}</span></div>
    <div class="hn"><b>${size(tot)}</b><span>no total</span></div>
    <div class="hk"><div class="kbar">${Object.entries(t).filter(e=>e[1]).map(([k,v])=>`<i class="k-${k}" style="width:${v/tot*100}%"></i>`).join("")}</div>
      <div class="legend">${Object.entries(t).filter(e=>e[1]).map(([k,v])=>`<span><i class="k-${k}"></i>${KLAB[k]}, ${size(v)}</span>`).join("")}</div></div>
  </section>
  <div class="histbar">
    <div class="field" style="min-width:240px"><label for="pol">Apagar arquivos automaticamente</label>
      <select class="inp" id="pol">${Object.keys(POLITICAS).map(o=>`<option ${o===S.policy?"selected":""}>${o}</option>`).join("")}</select>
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
function render(){
  const v=$("#view");
  document.body.classList.toggle("landing",route==="inicio");
  v.innerHTML = VIEWS[route]?VIEWS[route]():vTools(route);
  $("#nav").innerHTML = SECTIONS.filter(x=>x[0]!=="inicio").map(([k,n])=>`<a href="#${k}" ${k===route?'aria-current="page"':""}>${ico(k)}${n}</a>`).join("");
  wire();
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
  const cd=$("#convDrop"); if(cd) bindDrop(cd,f=>{S.conv.file=f[0];S.conv.target=null;render();});
  const td=$("#toolDrop"); if(td) bindDrop(td,f=>{const cur=TOOLS[route].items.find(i=>i.id===S.tool[route]);S.files=cur.multi?[...S.files,...f]:[f[0]];render();});
  const cg=$("#convGo"); if(cg) cg.onclick=runConvert;
  const tg=$("#toolGo"); if(tg) tg.onclick=runTool;
  const pol=$("#pol"); if(pol) pol.onchange=async()=>{
    S.policy=pol.value; store.set("prisma_politica",S.policy);
    if(persistir()){ for(const e of S.history) await IDB.put(e); } else await IDB.limpar();
    toast("Política salva: "+pol.value.toLowerCase()+".");
    const av=$("#polAviso"); if(av) av.textContent=avisoPolitica();
  };
  const za=$("#zipAll"); if(za) za.onclick=async()=>{toast("Preparando o .zip…");salvarBlob(await zipar(S.history),"prisma_arquivos.zip");};
  const wp=$("#wipe"); if(wp) wp.onclick=()=>{$("#wipeDlg").classList.add("on");$("#wipeOk").focus();};
  const wo=$("#wipeOk"); if(wo) wo.onclick=()=>{S.history=[];IDB.limpar();render();toast("Todos os arquivos foram apagados.");};
  v.querySelectorAll("input[type=range]").forEach(r=>r.oninput=()=>{r.nextElementSibling.textContent=String(r.value).replace(".",",")+r.dataset.unit;S.vals[r.dataset.f]=+r.value;});
  v.querySelectorAll("input[data-f]:not([type=range]),textarea[data-f],select[data-f]").forEach(i=>i.oninput=i.onchange=()=>{S.vals[i.dataset.f]=i.type==="checkbox"?i.checked:i.value;});
}
document.addEventListener("click",ev=>{
  const link=ev.target.closest("[data-baixar-windows]");
  if(link&&APP){ev.preventDefault();location.href=(CFG.downloads||{}).pagina||"https://github.com/GuGoulart/Prisma-Converter/releases/latest";return;}
  if(link){ev.preventDefault();location.hash="inicio";setTimeout(()=>document.getElementById("lp-dl")?.scrollIntoView({behavior:"smooth"}),50);return;}
  const t=ev.target.closest("button"); if(!t) return;
  if(t.dataset.jump){document.getElementById(t.dataset.jump).scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});return;}
  if(t.dataset.target){S.conv.target=t.dataset.target;render();$(`[data-target="${t.dataset.target}"]`).focus();}
  else if(t.closest("[data-orient]")){S.conv.orient=t.textContent;render();}
  else if(t.closest("[data-seg]")){const g=t.closest("[data-seg]");S.vals[g.dataset.seg]=t.textContent;g.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",b===t));}
  else if(t.dataset.tool){S.tool[route]=t.dataset.tool;S.files=[];S.vals={};render();$(`[data-tool="${t.dataset.tool}"]`).focus();}
  else if(t.dataset.rm!==undefined){if(route==="converter"){S.conv.file=null;S.conv.target=null;}else S.files.splice(+t.dataset.rm,1);render();}
  else if(t.dataset.del!==undefined){const r=S.history.splice(+t.dataset.del,1)[0];IDB.del(r.id);render();toast(`${r.name} foi apagado.`);}
  else if(t.dataset.dl){const e=S.history.find(x=>x.id===t.dataset.dl); if(e) salvarBlob(e.blob,e.name); else toast("Esse arquivo não está mais disponível.");}
  else if(t.hasAttribute("data-again")){if(route==="converter"){S.conv={file:null,target:null,orient:"Retrato"};}else{S.files=[];}render();}
  else if(t.hasAttribute("data-close")){t.closest(".veil").classList.remove("on");}
});
document.addEventListener("keydown",e=>{if(e.key==="Escape")document.querySelectorAll(".veil.on").forEach(x=>x.classList.remove("on"));});
document.addEventListener("click",e=>{if(e.target.classList.contains("veil"))e.target.classList.remove("on");});

/* ---------- Ações ---------- */
async function runConvert(){
  const c=S.conv, host=$("#convOut");
  const p=progresso(host,`Convertendo ${c.file.name} para ${c.target.toUpperCase()}…`);
  const rt=$("#route"); if(rt) rt.classList.add("run");
  try{
    const f=fd({destino:c.target,orientacao:c.orient==="Paisagem"?"paisagem":"retrato",autodestruicao:"instant"},[c.file]);
    const {json}=await chamar("/api/converter/arquivo",f);
    let st;
    for(;;){
      await new Promise(r=>setTimeout(r,700));
      const r=await fetch("/api/converter/status/"+json.job_id);
      st=await r.json();
      if(st.erro) throw new Error(st.erro);
      if(st.concluido) break;
      p.pct((st.percent||5)/100,st.status);
    }
    p.pct(1,"Baixando o resultado…");
    const {blob,nome}=await buscar(st.download_url,st.nome||base(c.file.name)+"."+c.target);
    host.innerHTML=doneBox(addHist(blob,nome,"Converter"));
  }catch(e){
    host.innerHTML=erroBox(e.message)+`<button class="go" type="button" id="convGo">Tentar de novo</button>`;
    $("#convGo").onclick=runConvert;
  }finally{
    if(rt) rt.classList.remove("run");
  }
}
async function runTool(){
  const cur=TOOLS[route].items.find(i=>i.id===S.tool[route]), host=$("#toolOut");
  const vals={}; cur.fields.forEach(f=>vals[f.label]=S.vals[f.label]??f.val??"");
  const old=host.querySelector(".err"); if(old) old.remove();
  const fail=m=>{const n=host.querySelector(".note");if(n)n.remove();host.insertAdjacentHTML("beforeend",erroBox(m));};
  if(!cur.nofile&&!S.files.length) return fail(cur.multi?"Adicione os arquivos antes de continuar.":"Adicione um arquivo antes de continuar.");
  if(cur.min&&S.files.length<cur.min) return fail(`Essa ferramenta precisa de pelo menos ${cur.min} arquivos.`);
  const miss=cur.fields.find(f=>f.req&&!String(vals[f.label]).trim()); if(miss) return fail(`Preencha o campo "${miss.label}".`);
  if(cur.local==="hash") return doHash(host,vals["Algoritmo"]);
  if(cur.local==="paleta") return doPalette(host);
  const htmlAntes=host.innerHTML;
  const prog=progresso(host,`${cur.verb}…`);
  let consulta=null;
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
    const resp=await chamar(cur.api,corpo);
    clearInterval(consulta);
    if(cur.resultado==="qr"){
      const cods=resp.json.codigos||[];
      host.innerHTML=`<div class="done"><b>Pronto.</b><p>Conteúdo do QR Code:</p>${cods.map(c=>`<div class="out">${esc(c.dados)}</div>`).join("")}<div class="row"><button class="go" type="button" id="cp">Copiar</button><button class="btn2" type="button" data-again>Ler outro</button></div></div>`;
      $("#cp").onclick=()=>copiar(cods.map(c=>c.dados).join("\n"),"Conteúdo copiado.");
      return;
    }
    let arq=resp.blob?resp:null;
    if(!arq&&resp.json.url_download) arq=await buscar(resp.json.url_download,semPrefixo(resp.json.nome_download));
    if(!arq) throw new Error("Nenhum arquivo foi gerado.");
    const e=addHist(arq.blob,semPrefixo(arq.nome),cur.name);
    const extra=cur.resultado==="texto"&&resp.json?.texto?`<textarea class="out" readonly aria-label="Texto transcrito">${esc(resp.json.texto)}</textarea>`:"";
    host.innerHTML=doneBox(e,extra);
  }catch(err){
    clearInterval(consulta);
    host.innerHTML=htmlAntes; wire();
    $("#toolGo").onclick=runTool;
    fail(err.message||String(err));
  }
}
async function copiar(texto,msg){try{await navigator.clipboard.writeText(texto);toast(msg);}catch(e){toast("Não deu pra copiar. Selecione o texto e copie.");}}
async function doHash(host,alg){
  const f=S.files[0];
  progresso(host,"Calculando hash…");
  try{
    const buf=await f.arrayBuffer(), d=await crypto.subtle.digest(alg,buf);
    const hex=[...new Uint8Array(d)].map(b=>b.toString(16).padStart(2,"0")).join("");
    host.innerHTML=`<div class="done" role="status"><b>${alg} de ${esc(f.name)}</b><div class="out" id="hashv">${hex}</div><div class="row"><button class="go" type="button" id="cp">Copiar hash</button><button class="btn2" type="button" data-again>Calcular outro</button></div></div>`;
    $("#cp").onclick=()=>copiar(hex,"Hash copiado.");
  }catch(e){host.innerHTML=erroBox("Não foi possível calcular o hash desse arquivo.");}
}
function doPalette(host){
  const f=S.files[0], url=URL.createObjectURL(f), img=new Image();
  img.onload=()=>{
    const c=document.createElement("canvas"), W=64, H=Math.max(1,Math.round(64*img.height/img.width));
    c.width=W;c.height=H;const x=c.getContext("2d");x.drawImage(img,0,0,W,H);
    const px=x.getImageData(0,0,W,H).data, buckets={};
    for(let i=0;i<px.length;i+=4){if(px[i+3]<128)continue;const k=(px[i]>>5)+","+(px[i+1]>>5)+","+(px[i+2]>>5);(buckets[k]=buckets[k]||[0,0,0,0]);buckets[k][0]+=px[i];buckets[k][1]+=px[i+1];buckets[k][2]+=px[i+2];buckets[k][3]++;}
    const top=Object.values(buckets).sort((a,b)=>b[3]-a[3]).slice(0,5).map(b=>[0,1,2].map(j=>Math.round(b[j]/b[3])));
    const hex=top.map(r=>"#"+r.map(v=>v.toString(16).padStart(2,"0")).join("").toUpperCase());
    const ink=r=>(r[0]*299+r[1]*587+r[2]*114)/1000>140?"#001B57":"#FEF1CF";
    host.innerHTML=`<div class="done" role="status"><b>Paleta de ${esc(f.name)}</b><div class="pal">${hex.map((h,i)=>`<div style="background:${h};color:${ink(top[i])}">${h}</div>`).join("")}</div><div class="row"><button class="go" type="button" id="cp">Copiar cores</button><button class="btn2" type="button" data-again>Outra imagem</button></div></div>`;
    $("#cp").onclick=()=>copiar(hex.join(", "),"Cores copiadas.");
    URL.revokeObjectURL(url);
  };
  img.onerror=()=>{host.innerHTML=erroBox("Não consegui abrir essa imagem. Tente um PNG, JPG ou WEBP.");};
  img.src=url;
}

/* ---------- Início ---------- */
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
}
