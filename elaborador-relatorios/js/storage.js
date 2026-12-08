/* Armazenamento Híbrido Inteligente (Disco Local + IndexedDB + Supabase).
   Prioridade automática:
     1) Se window.RT_NUVEM estiver ativo -> Nuvem (Supabase + cache local)
     2) Se o servidor local Python responder em /api/storage/health -> Disco Local real (data_local/rt_local.db + data_local/blobs/)
        * Migra automaticamente dados/fotos que estavam só no IndexedDB na 1ª vez!
     3) Fallback (ex.: GitHub Pages / Vercel sem Supabase) -> IndexedDB do navegador
*/
(function(){
  if(window.claude)return;
  const NUVEM=window.RT_NUVEM&&window.RT_NUVEM.url&&window.supabase?window.RT_NUVEM:null;
  const NOME="elaborador-rt";let dbp=null;
  const abrir=()=>dbp||(dbp=new Promise((res,rej)=>{const r=indexedDB.open(NOME,1);r.onupgradeneeded=()=>{r.result.createObjectStore("docs");r.result.createObjectStore("blobs");};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);}));
  const tx=async(loja,modo,fn)=>{const d=await abrir();return new Promise((res,rej)=>{const t=d.transaction(loja,modo);let out;const r=fn(t.objectStore(loja));if(r)r.onsuccess=()=>{out=r.result;};t.oncomplete=()=>res(out);t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error);});};

  /* 1. Armazenamento IndexedDB (cache e fallback) */
  const IDB={
    ler:k=>tx("docs","readonly",s=>s.get(k)),
    gravar:(k,v)=>tx("docs","readwrite",s=>s.put(v,k)),
    apagar:k=>tx("docs","readwrite",s=>s.delete(k)),
    chaves:()=>tx("docs","readonly",s=>s.getAllKeys()),
    blobGet:id=>tx("blobs","readonly",s=>s.get(id)),
    blobPut:(id,b)=>tx("blobs","readwrite",s=>s.put(b,id)),
    blobKeys:()=>tx("blobs","readonly",s=>s.getAllKeys())
  };

  /* 2. Armazenamento Persistente em Disco Local (via server_local.py -> data_local/) */
  const DISCO={
    ler:async k=>{
      const r=await fetch("/api/storage/doc?path="+encodeURIComponent(k));
      if(!r.ok)throw new Error("Erro HTTP "+r.status);
      const j=await r.json();
      return j.exists?j.data:undefined;
    },
    gravar:async(k,v)=>{
      const r=await fetch("/api/storage/doc?path="+encodeURIComponent(k),{
        method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(v)
      });
      if(!r.ok)throw new Error("Erro ao gravar em disco ("+r.status+")");
      IDB.gravar(k,v).catch(()=>{});
    },
    apagar:async k=>{
      const r=await fetch("/api/storage/doc?path="+encodeURIComponent(k),{method:"DELETE"});
      if(!r.ok)throw new Error("Erro ao apagar do disco ("+r.status+")");
      IDB.apagar(k).catch(()=>{});
    },
    chaves:async()=>{
      const r=await fetch("/api/storage/list?keysOnly=1");
      if(!r.ok)throw new Error("Erro ao listar chaves");
      return (await r.json()).keys||[];
    },
    docsCom:async pre=>{
      const r=await fetch("/api/storage/list?prefix="+encodeURIComponent(pre));
      if(!r.ok)throw new Error("Erro ao listar coleção");
      return (await r.json()).docs||[];
    },
    blobGet:async id=>{
      let b=await IDB.blobGet(id).catch(()=>null);
      if(b&&b.size)return b;
      const r=await fetch("/api/storage/blob/"+encodeURIComponent(id));
      if(!r.ok)return null;
      b=await r.blob();
      if(b&&b.size)IDB.blobPut(id,b).catch(()=>{});
      return b;
    },
    blobPut:async(id,b)=>{
      const r=await fetch("/api/storage/blob/"+encodeURIComponent(id),{
        method:"POST",headers:{"Content-Type":b.type||"application/octet-stream"},body:b
      });
      if(!r.ok)throw new Error("Erro ao salvar imagem em disco ("+r.status+")");
      IDB.blobPut(id,b).catch(()=>{});
    },
    blobKeys:async()=>{
      const r=await fetch("/api/storage/blobs");
      if(!r.ok)throw new Error("Erro ao listar imagens ("+r.status+")");
      return (await r.json()).ids||[];
    }
  };

  /* 3. Armazenamento na Nuvem (Supabase) */
  let sb=null;const T="rt_docs",BK="rt-imagens";
  const ok=({data,error})=>{if(error)throw new Error(error.message||String(error));return data;};
  const NUV={
    ler:async k=>{const r=ok(await sb.from(T).select("data").eq("path",k).maybeSingle());return r?r.data:undefined;},
    gravar:async(k,v)=>{ok(await sb.from(T).upsert({path:k,data:v,updated_at:new Date().toISOString()}));},
    apagar:async k=>{ok(await sb.from(T).delete().eq("path",k));},
    chaves:async()=>{const out=[];for(let i=0;;i+=1000){const r=ok(await sb.from(T).select("path").order("path").range(i,i+999));out.push(...r.map(x=>x.path));if(r.length<1000)break;}return out;},
    docsCom:async pre=>{const out=[];for(let i=0;;i+=500){const r=ok(await sb.from(T).select("path,data").like("path",pre+"%").order("path").range(i,i+499));out.push(...r);if(r.length<500)break;}return out;},
    blobGet:async id=>{let b=await IDB.blobGet(id).catch(()=>null);if(b)return b;
      const{data,error}=await sb.storage.from(BK).download(id);if(error||!data)return null;IDB.blobPut(id,data).catch(()=>{});return data;},
    blobPut:async(id,b)=>{ok(await sb.storage.from(BK).upload(id,b,{contentType:b.type||"image/jpeg",upsert:true}));IDB.blobPut(id,b).catch(()=>{});},
    blobKeys:async()=>{const out=[];for(let i=0;;i+=1000){const r=ok(await sb.storage.from(BK).list("",{limit:1000,offset:i}));out.push(...r.map(x=>x.name));if(r.length<1000)break;}return out;}
  };

  let MODO="idb"; // "nuvem" | "disk" | "idb"
  let B=NUVEM?NUV:IDB;

  /* Interface padrão esperada pelo núcleo */
  const docRef=p=>({
    get:async()=>{const v=await B.ler(p);return{exists:v!==undefined&&v!==null,data:()=>v};},
    set:async d=>B.gravar(p,JSON.parse(JSON.stringify(d))),
    delete:async()=>B.apagar(p)
  });
  const db={
    doc:docRef,
    collection:c=>({
      doc:id=>docRef(c+"/"+id),
      get:async()=>{
        if(MODO==="nuvem"||MODO==="disk"){
          const rs=(await B.docsCom(c+"/")).filter(r=>r.path.split("/").length===2);
          return{docs:rs.map(r=>({id:r.path.split("/")[1],data:()=>r.data}))};
        }
        const ks=(await IDB.chaves()).filter(k=>k.startsWith(c+"/")&&k.split("/").length===2);
        const docs=[];for(const k of ks){const v=await IDB.ler(k);docs.push({id:k.split("/")[1],data:()=>v});}
        return{docs};
      }
    })
  };
  const novoId=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,"0")).join("");
  const assets={
    upload:async(blob,o)=>{
      const id=novoId();
      const b=o&&o.type&&blob.type!==o.type?new Blob([blob],{type:o.type}):blob;
      await B.blobPut(id,b);
      const url=MODO==="disk"?("/api/storage/blob/"+id):(MODO==="nuvem"?"":"/_blob/"+id);
      return{id,url};
    }
  };
  window.__rtLerBlob=id=>B.blobGet(id);
  const baixar=(blob,nome)=>{const u=URL.createObjectURL(blob);const a=document.createElement("a");a.href=u;a.download=nome;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);};
  const downloads={save:async({filename,data})=>{baixar(data instanceof Blob?data:new Blob([data]),filename);return{status:"saved"};}};

  /* Migra silenciosamente dados/fotos que já existiam no IndexedDB para o Disco Local na 1ª execução */
  async function migrarIdbParaDisco(){
    try{
      if(localStorage.getItem("rt.migrated.disk.v1")==="1")return;
      const ks=await IDB.chaves().catch(()=>[]);
      const bks=await IDB.blobKeys().catch(()=>[]);
      if(!ks.length&&!bks.length){localStorage.setItem("rt.migrated.disk.v1","1");return;}
      // sem saber o que já está no disco não se migra nada: o erro cai no catch e tenta de novo depois
      const diskKeys=new Set(await DISCO.chaves());
      const diskBlobs=new Set(await DISCO.blobKeys());
      let falhas=0;
      const falhou=e=>{falhas++;console.warn("migração disco:",e);};
      // Migra documentos que tenham sido editados (relatorios, financeiro, config/comuns, contratos)
      for(const k of ks){
        if(!diskKeys.has(k)||k.startsWith("relatorios/")||k.startsWith("financeiro/")||k==="config/comuns"){
          const v=await IDB.ler(k).catch(()=>null);
          if(v!=null)await DISCO.gravar(k,v).catch(falhou);
        }
      }
      for(const id of bks){
        if(!diskBlobs.has(id)){
          const b=await IDB.blobGet(id).catch(()=>null);
          if(b&&b.size)await DISCO.blobPut(id,b).catch(falhou);
        }
      }
      if(!falhas)localStorage.setItem("rt.migrated.disk.v1","1");
    }catch(e){console.warn("migração disco:",e);}
  }

  const semeia=async()=>{
    try{
      if(MODO==="disk")return; // server_local.py já semeia rt_local.db automaticamente
      if(NUVEM&&(await IDB.chaves().catch(()=>[])).length)return;
      if(!(await B.chaves()).length){
        const r=await fetch("/seed.json");
        if(r.ok){const s=await r.json();for(const k in s)await B.gravar(k,s[k]);}
      }
    }catch(e){console.warn("dados iniciais",e);}
  };

  /* ---------- Login (só no modo nuvem) ---------- */
  const el=(t,a,...k)=>{const e=document.createElement(t);for(const x in a||{}){if(x==="style")e.style.cssText=a[x];else if(x.startsWith("on"))e[x]=a[x];else e.setAttribute(x,a[x]);}e.append(...k.filter(v=>v!=null));return e;};
  const naTela=n=>{if(document.body)document.body.append(n);else document.addEventListener("DOMContentLoaded",()=>document.body.append(n),{once:true});};
  const cobertura=filho=>el("div",{class:"overlay",style:"background:var(--bg);z-index:30;padding:16px"},filho);
  let usuario=null;
  function telaLogin(){return new Promise(resolve=>{
    const msg=el("div",{class:"status",role:"status",style:"min-height:1.2em"});
    const email=el("input",{type:"email",id:"lg-email",autocomplete:"email",required:""}),senha=el("input",{type:"password",id:"lg-senha",autocomplete:"current-password"});
    const entrar=el("button",{class:"btn primary",type:"submit"},"Entrar");
    const linkBt=el("button",{class:"btn link",type:"button",onclick:async()=>{if(!email.value){msg.textContent="Informe o e-mail.";return;}
      msg.textContent="Enviando…";const{error}=await sb.auth.signInWithOtp({email:email.value,options:{emailRedirectTo:location.origin,shouldCreateUser:true}});
      msg.textContent=error?"Não foi possível enviar: "+error.message:"Enviamos um link de acesso para o seu e-mail. Abra-o neste navegador.";}},"Receber link de acesso por e-mail");
    const form=el("form",{class:"card",style:"width:min(380px,100%);padding:24px;display:flex;flex-direction:column;gap:12px;text-align:left",onsubmit:async e=>{e.preventDefault();
      if(!senha.value){linkBt.click();return;}msg.textContent="Entrando…";entrar.disabled=true;
      const{data,error}=await sb.auth.signInWithPassword({email:email.value,password:senha.value});entrar.disabled=false;
      if(error){msg.textContent=error.message==="Invalid login credentials"?"E-mail ou senha incorretos.":"Erro: "+error.message;return;}
      cobre.remove();resolve(data.user);}},
      el("h2",{style:"font-size:22px"},"Elaborador RT"),
      el("p",{class:"hint",style:"margin:0"},"Entre com a sua conta para acessar os relatórios da equipe."),
      el("div",{class:"field"},el("label",{class:"lbl",for:"lg-email"},"E-mail"),email),
      el("div",{class:"field"},el("label",{class:"lbl",for:"lg-senha"},"Senha"),senha),
      entrar,linkBt,msg);
    const cobre=cobertura(form);naTela(cobre);setTimeout(()=>email.focus(),50);});}
  async function entrarNuvem(){
    sb=window.supabase.createClient(NUVEM.url,NUVEM.key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
    const{data}=await sb.auth.getSession();usuario=data.session?data.session.user:await telaLogin();
    let membro=false;try{membro=ok(await sb.rpc("rt_sou_membro"));}catch(e){console.warn(e);}
    if(!membro)await new Promise(()=>naTela(cobertura(el("div",{class:"card",style:"max-width:380px;padding:24px;display:flex;flex-direction:column;gap:12px;text-align:left"},el("b",null,"Sem acesso"),
      el("p",{class:"hint",style:"margin:0"},`A conta ${usuario.email} ainda não foi liberada para o elaborador. Peça ao administrador para incluir este e-mail.`),
      el("button",{class:"btn",onclick:async()=>{await sb.auth.signOut();location.reload();}},"Sair")))));}

  const pronto=(async()=>{
    if(NUVEM){
      MODO="nuvem";B=NUV;
      await entrarNuvem();
    }else{
      // Detecta se o servidor local com disco está ativo
      try{
        let h=await fetch("/api/storage/health",{cache:"no-store"});
        // erro 500 é o servidor ocupado (ex.: banco travado por um instante): insiste antes de cair no navegador
        for(let i=0;i<4&&h.status>=500;i++){
          await new Promise(r=>setTimeout(r,500));
          h=await fetch("/api/storage/health",{cache:"no-store"});
        }
        if(h.ok){
          const j=await h.json();
          if(j&&j.ok){
            MODO="disk";B=DISCO;
            await migrarIdbParaDisco();
          }
        }
      }catch(e){}
      if(MODO==="idb"&&"serviceWorker" in navigator){
        try{await Promise.race([(async()=>{await navigator.serviceWorker.register("/sw.js");await navigator.serviceWorker.ready;
          if(!navigator.serviceWorker.controller)await new Promise(r=>navigator.serviceWorker.addEventListener("controllerchange",r,{once:true}));})(),new Promise(r=>setTimeout(r,4000))]);}catch(e){console.warn("service worker",e);}
      }
    }
    window.__rtStorageMode=MODO;
    const badge=document.getElementById("tbModeBadge");
    if(badge)badge.textContent=MODO==="nuvem"?"Nuvem Supabase":MODO==="disk"?"Disco Local + OneDrive":"Navegador (Offline)";
    await semeia();
  })();

  window.claude={use:async n=>{await pronto;return({db,assets,downloads})[n]||null;}};

  /* ---------- Cópia de segurança ---------- */
  const b64=blob=>new Promise(res=>{const fr=new FileReader();fr.onload=()=>res(fr.result);fr.readAsDataURL(blob);});
  async function exportarBackup(){
    const docs={};
    if(MODO==="nuvem"||MODO==="disk"){for(const r of await B.docsCom(""))docs[r.path]=r.data;}
    else for(const k of await IDB.chaves())docs[k]=await IDB.ler(k);
    const blobs={};let faltando=0;
    for(const id of await B.blobKeys()){const b=await B.blobGet(id);if(b)blobs[id]=await b64(b);else faltando++;}
    const hoje=new Date().toISOString().slice(0,10);
    baixar(new Blob([JSON.stringify({versao:1,docs,blobs})],{type:"application/json"}),`elaborador-backup-${hoje}.json`);
    return faltando;
  }
  async function importarBackup(file,aviso){
    const j=JSON.parse(await file.text());if(!j.docs)throw new Error("arquivo inválido");
    const ks=Object.keys(j.docs),ids=Object.keys(j.blobs||{});let n=0;
    for(const k of ks){aviso(`Gravando dados ${++n} de ${ks.length}…`);await B.gravar(k,j.docs[k]);}
    n=0;for(const id of ids){aviso(`Enviando imagem ${++n} de ${ids.length}…`);const b=await (await fetch(j.blobs[id])).blob();await B.blobPut(id,b);}
  }

  document.addEventListener("DOMContentLoaded",()=>{
    const st=document.getElementById("saveStatus");if(!st)return;
    const box=el("div",{style:"display:flex;gap:6px;flex-wrap:wrap;margin-top:8px"});
    const bt=(t,f)=>el("button",{class:"btn small",type:"button",onclick:f},t);
    const nota=el("div",{class:"status",style:"margin-top:6px"});
    const aviso=t=>{nota.textContent=t;};
    const inp=el("input",{type:"file",accept:".json,application/json",hidden:""});
    inp.onchange=async()=>{const f=inp.files[0];if(!f)return;if(!confirm("Importar este backup? Os dados com o mesmo nome serão substituídos."))return;try{await importarBackup(f,aviso);location.reload();}catch(e){alert("Não foi possível importar: "+e.message);}};
    box.append(bt("Baixar backup",()=>{aviso("Preparando backup…");exportarBackup().then(n=>aviso(n?`Backup baixado, mas ${n} imagem(ns) não foram encontradas e ficaram de fora.`:""),e=>{aviso("");alert("Erro no backup: "+e.message);});}),bt("Restaurar backup",()=>inp.click()),inp);
    st.after(box,nota);
    pronto.then(()=>{
      if(MODO==="disk"){
        nota.textContent="Salvo em disco local (data_local/) com fotos e mapas permanentes.";
      }else if(MODO==="idb"){
        nota.textContent="Os dados ficam salvos neste navegador. Faça backup com frequência.";
      }else{
        box.before(el("div",{class:"status",style:"margin-top:6px;display:flex;gap:8px;align-items:center;flex-wrap:wrap"},el("span",null,"Na nuvem · "+(usuario?.email||"")),
          bt("Sair",async()=>{await sb.auth.signOut();location.reload();})));
      }
    });
  });
})();
