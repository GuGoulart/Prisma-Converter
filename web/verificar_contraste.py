"""
Verifica o contraste (WCAG AA: 4,5:1 texto normal, 3:1 texto grande) de todo texto
visível em todos os temas, em telas e fluxos reais do site (web/dist).

    cd web && npm run build
    python verificar_contraste.py dist <pasta com d.csv e q.png>

Rode depois de mexer em cores ou criar um tema novo (array XT em static/app/app.js).
"""
import asyncio, sys, threading, functools, http.server, os
from playwright.async_api import async_playwright
DIST, SP = sys.argv[1], sys.argv[2]
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".wasm": "application/wasm"}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8197), functools.partial(Q, directory=DIST))
threading.Thread(target=srv.serve_forever, daemon=True).start()
U = "http://127.0.0.1:8197/#"
IDS=["prisma-light","prisma-dark","classico","roxo","petroleo","amarelo","cafe","lilas","pessego","areia","papel","nordico","cereja","neon","oliva"]
CHECK=r"""(ctx)=>{
const P=s=>{const m=s.match(/rgba?\(([^)]+)\)/);if(!m)return null;const v=m[1].split(/[ ,\/]+/).filter(Boolean).map(Number);return [v[0],v[1],v[2],v.length>3?v[3]:1];};
const lum=c=>{const f=x=>{x/=255;return x<=.03928?x/12.92:Math.pow((x+.055)/1.055,2.4)};return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2]);};
const over=(top,bot)=>{const a=top[3];return [top[0]*a+bot[0]*(1-a),top[1]*a+bot[1]*(1-a),top[2]*a+bot[2]*(1-a),1];};
const bgOf=el=>{const stack=[];for(let e=el;e;e=e.parentElement){const c=P(getComputedStyle(e).backgroundColor);if(c&&c[3]>0){stack.push(c);if(c[3]>=1)break;}}
  let base=P(getComputedStyle(document.body).backgroundColor)||[255,255,255,1];if(base[3]<1)base=[255,255,255,1];
  for(let i=stack.length-1;i>=0;i--)base=stack[i][3]>=1?stack[i]:over(stack[i],base);return base;};
const out=[];const seen=new Set();
const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;
while(n=w.nextNode()){const t=n.nodeValue.trim();if(!t||t.length<1)continue;const el=n.parentElement;if(!el)continue;
 const cs=getComputedStyle(el);if(cs.visibility==="hidden"||+cs.opacity===0)continue;
 const r=el.getBoundingClientRect();if(r.width<1||r.height<1)continue;
 let hidden=false;for(let e=el;e;e=e.parentElement){const s=getComputedStyle(e);if(s.display==="none"||s.visibility==="hidden"){hidden=true;break;}}if(hidden)continue;
 if(el.closest(".sr,[aria-hidden=true],button:disabled,.go:disabled"))continue;
 let fg=P(cs.color);if(!fg)continue;let op=1;for(let e=el;e;e=e.parentElement)op*=+getComputedStyle(e).opacity;
 const bg=bgOf(el);fg=over([fg[0],fg[1],fg[2],fg[3]*op],bg);
 const L1=lum(fg),L2=lum(bg),ratio=(Math.max(L1,L2)+.05)/(Math.min(L1,L2)+.05);
 const fs=parseFloat(cs.fontSize),bold=+cs.fontWeight>=700,large=fs>=24||(bold&&fs>=18.66);
 const need=large?3:4.5;
 if(ratio<need){const k=t.slice(0,40)+"|"+el.className;if(seen.has(k))continue;seen.add(k);
   out.push({t:t.slice(0,45),cls:(el.className||el.tagName).toString().slice(0,30),r:+ratio.toFixed(2),need,fs});}
}
// SVG text (logos/prism tags)
document.querySelectorAll("svg text").forEach(tx=>{const r=tx.getBoundingClientRect();if(!r.width)return;});
return out;}"""

async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); allf={}; errs=[]
        for T in IDS:
            theme,cs=(("prisma","light") if T=="prisma-light" else ("prisma","dark") if T=="prisma-dark" else (T,"light"))
            pg=await b.new_page(viewport={"width":1280,"height":900}, locale="pt-BR"); pg.on("pageerror",lambda e:errs.append(str(e)))
            await pg.emulate_media(color_scheme=cs, reduced_motion="reduce")
            await pg.add_init_script(f"try{{localStorage.setItem('prisma_theme','{theme}');localStorage.setItem('prisma_lang','pt')}}catch(e){{}}")
            fails=[]
            async def chk(tag):
                for f in await pg.evaluate(CHECK,None): f["tela"]=tag; fails.append(f)
            await pg.goto(U+"inicio"); await pg.wait_for_function("window.PrismaWeb !== undefined", timeout=30000); await pg.wait_for_timeout(300); await chk("landing+apps")
            await pg.goto(U+"converter"); await pg.wait_for_timeout(200); await chk("conv-vazio")
            await pg.set_input_files("#convDrop input", os.path.join(SP,"d.csv")); await pg.click('[data-target="json"]'); await chk("conv-escolha")
            await pg.click("#convGo"); await pg.wait_for_selector(".done",timeout=60000); await chk("conv-pronto")
            await pg.goto(U+"pdf"); await pg.wait_for_timeout(150); await pg.click('[data-tool="comprimir"]')
            await pg.set_input_files("#toolDrop input", os.path.join(SP,"q.png")); await pg.click("#toolGo"); await pg.wait_for_selector(".fail",timeout=60000); await chk("erro-real")
            for sec in ["arquivos","imagem","audio","video"]:
                await pg.goto(U+sec); await pg.wait_for_timeout(150); await chk(sec)
            await pg.goto(U+"historico"); await pg.wait_for_timeout(200); await chk("historico")
            await pg.select_option("#pol","Nunca"); await chk("historico-aviso")
            await pg.click(".tpick.wide"); await pg.wait_for_timeout(150); await chk("painel-tema"); await pg.keyboard.press("Escape")
            await pg.keyboard.press("Control+k"); await pg.wait_for_timeout(150); await chk("busca"); await pg.keyboard.press("Escape")
            allf[T]=fails; await pg.close()
        await b.close()
        tot=0
        for T,f in allf.items():
            tot+=len(f); print(f"== {T}: {len(f)} falhas")
            for x in f[:30]: print(f"  [{x['tela']}] {x['r']} (mín {x['need']}) .{x['cls']} \"{x['t']}\"")
        print("TOTAL",tot,"| erros JS:",errs)
asyncio.run(main())
srv.shutdown()
