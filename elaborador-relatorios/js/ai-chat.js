/* ============ Assistente IA Gemini (Gaveta Lateral + Config Chave + Execução de Ferramentas SEI/OneDrive/SGM) ============ */
(function(){
  const LS_HIST="rt.ai.chat.history.v1";
  let open=false, busy=false, showCfg=false;
  let aiCfg={configured:false,model:"gemini-2.5-flash",key_masked:"",models_available:["gemini-2.5-flash","gemini-2.5-pro","gemini-2.5-flash-lite"]};
  let msgs=[];
  try{const raw=localStorage.getItem(LS_HIST);if(raw)msgs=JSON.parse(raw);}catch{}

  function saveMsgs(){try{localStorage.setItem(LS_HIST,JSON.stringify(msgs.slice(-24)));}catch{}}

  // Cria a gaveta lateral (drawer) do Assistente IA
  const drawer=document.createElement("aside");
  drawer.id="aiChatDrawer";
  drawer.className="ai-drawer";
  drawer.setAttribute("aria-label","Assistente IA Gemini");
  drawer.hidden=true;
  drawer.innerHTML=`
    <div class="ai-hd">
      <div class="ai-hd-l">
        <span class="ai-spark" aria-hidden="true">✦</span>
        <div>
          <div class="ai-title">Assistente IA · DNIT</div>
          <div class="ai-sub" id="aiModelSub">Gemini · SEI + OneDrive + SGM</div>
        </div>
      </div>
      <div class="ai-hd-r">
        <button type="button" class="ai-ic-btn" id="aiBtnClear" title="Limpar conversa">↺</button>
        <button type="button" class="ai-ic-btn" id="aiBtnCfg" title="Configurar chave Gemini API">⚙</button>
        <button type="button" class="ai-ic-btn" id="aiBtnClose" title="Fechar assistente">×</button>
      </div>
    </div>
    <div class="ai-cfg" id="aiCfgPane" hidden>
      <div class="ai-cfg-title">Configuração da Chave Gemini (Google AI Studio)</div>
      <p class="hint" style="margin:0">Sua chave fica salva apenas localmente em <code>data_local/ai_config.json</code> (nunca vai para o GitHub). Gere grátis ou com sua conta em <a href="https://aistudio.google.com/apikey" target="_blank" style="color:var(--accent);font-weight:700">aistudio.google.com/apikey</a>.</p>
      <div class="field">
        <label class="lbl" for="aiKeyInp">GEMINI_API_KEY</label>
        <input type="password" id="aiKeyInp" placeholder="Cole sua chave AIza..." autocomplete="off" />
      </div>
      <div class="field">
        <label class="lbl" for="aiModelSel">Modelo Gemini</label>
        <select id="aiModelSel">
          <option value="gemini-2.5-flash">gemini-2.5-flash (Rápido e Inteligente)</option>
          <option value="gemini-2.5-pro">gemini-2.5-pro (Raciocínio Profundo)</option>
          <option value="gemini-2.5-flash-lite">gemini-2.5-flash-lite (Ultra-leve)</option>
        </select>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
        <span class="hint" id="aiKeyStatus"></span>
        <button type="button" class="btn small primary" id="aiBtnSaveCfg">Salvar configuração</button>
      </div>
    </div>
    <div class="ai-msgs" id="aiMsgs"></div>
    <div class="ai-quick" id="aiQuick">
      <button type="button" class="med-pill-btn" data-q="O que está faltando para fechar a 47ª Medição no OneDrive?">O que falta na 47ª?</button>
      <button type="button" class="med-pill-btn" data-q="Se entrar R$ 2.000.000 de empenho novo, o que sai da prateleira?">Simular R$ 2M empenho</button>
      <button type="button" class="med-pill-btn" data-q="Verifique o status do robô do SEI e me diga o que está aberto.">Status do SEI</button>
    </div>
    <form class="ai-form" id="aiForm">
      <textarea id="aiInput" rows="2" placeholder="Peça algo (ex: Abra o processo do contrato 264 no SEI e baixe o RDO de Junho/2026)..."></textarea>
      <button type="submit" class="btn primary" id="aiSendBtn">Enviar</button>
    </form>
  `;
  document.body.appendChild(drawer);

  const msgsEl=drawer.querySelector("#aiMsgs");
  const cfgPane=drawer.querySelector("#aiCfgPane");
  const keyInp=drawer.querySelector("#aiKeyInp");
  const modelSel=drawer.querySelector("#aiModelSel");
  const keyStatus=drawer.querySelector("#aiKeyStatus");
  const modelSub=drawer.querySelector("#aiModelSub");
  const aiInput=drawer.querySelector("#aiInput");
  const sendBtn=drawer.querySelector("#aiSendBtn");

  function fmtMdLight(txt){
    const esc=s=>String(s||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
    return esc(txt)
      .replace(/\*\*(.+?)\*\*/g,"<strong>$1</strong>")
      .replace(/`([^`]+)`/g,"<code>$1</code>")
      .replace(/\n/g,"<br>");
  }

  function renderMsgs(){
    msgsEl.innerHTML="";
    if(!msgs.length){
      msgsEl.innerHTML=`
        <div class="ai-welcome">
          <div class="ai-welcome-ic">✦</div>
          <b>Olá, Matheus! Sou o seu Assistente IA conectado ao SEI, OneDrive e SGM-DNIT.</b>
          <p class="hint" style="margin:6px 0 0">Posso abrir processos no SEI, ler a árvore de documentos, baixar medições/RDOs/fotos direto para o OneDrive, consultar as 47 medições ou simular empenhos na prateleira.</p>
        </div>`;
      return;
    }
    for(const m of msgs){
      const wrap=document.createElement("div");
      wrap.className="ai-msg "+(m.role==="user"?"user":"bot");
      if(m.actions&&m.actions.length){
        const acts=document.createElement("div");
        acts.className="ai-acts";
        for(const a of m.actions){
          const pill=document.createElement("span");
          pill.className="ai-act-pill";
          pill.textContent=`⚡ ${a.tool}: ${a.summary}`;
          acts.appendChild(pill);
        }
        wrap.appendChild(acts);
      }
      const bub=document.createElement("div");
      bub.className="ai-bub";
      bub.innerHTML=fmtMdLight(m.content);
      wrap.appendChild(bub);
      msgsEl.appendChild(wrap);
    }
    msgsEl.scrollTop=msgsEl.scrollHeight;
  }

  async function loadCfg(){
    try{
      const r=await fetch("/api/ai/config");
      if(r.ok){
        aiCfg=await r.json();
        modelSel.value=aiCfg.model||"gemini-2.5-flash";
        modelSub.textContent=`${aiCfg.model||"gemini-2.5-flash"} · ${aiCfg.configured?"Conectado":"Sem chave"}`;
        keyStatus.textContent=aiCfg.configured?`Chave ativa: ${aiCfg.key_masked}`:"Nenhuma chave configurada";
        if(!aiCfg.configured){showCfg=true;cfgPane.hidden=false;}
      }
    }catch{}
  }

  async function toggleDrawer(force){
    open=typeof force==="boolean"?force:!open;
    drawer.hidden=!open;
    document.body.classList.toggle("ai-open",open);
    if(open){
      await loadCfg();
      renderMsgs();
      setTimeout(()=>aiInput.focus(),80);
    }
  }
  window.abrirAssistenteIA=()=>toggleDrawer(true);

  drawer.querySelector("#aiBtnClose").addEventListener("click",()=>toggleDrawer(false));
  drawer.querySelector("#aiBtnCfg").addEventListener("click",()=>{showCfg=!showCfg;cfgPane.hidden=!showCfg;});
  drawer.querySelector("#aiBtnClear").addEventListener("click",()=>{msgs=[];saveMsgs();renderMsgs();});

  drawer.querySelector("#aiBtnSaveCfg").addEventListener("click",async()=>{
    const body={model:modelSel.value};
    if(keyInp.value.trim())body.api_key=keyInp.value.trim();
    const r=await fetch("/api/ai/config",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
    const j=await r.json();
    if(j.ok){
      keyInp.value="";
      await loadCfg();
      showCfg=false;cfgPane.hidden=true;
      if(typeof toast==="function")toast("Configuração do Assistente Gemini salva!","ok");
    }
  });

  drawer.querySelectorAll("#aiQuick button").forEach(b=>{
    b.addEventListener("click",()=>{aiInput.value=b.dataset.q;enviarMensagem();});
  });

  async function enviarMensagem(){
    const txt=aiInput.value.trim();
    if(!txt||busy)return;
    aiInput.value="";
    msgs.push({role:"user",content:txt});
    saveMsgs();
    renderMsgs();

    busy=true;
    sendBtn.disabled=true;
    sendBtn.textContent="Pensando…";
    const thinking=document.createElement("div");
    thinking.className="ai-msg bot";
    thinking.innerHTML='<div class="ai-bub"><em>Analisando e consultando ferramentas…</em></div>';
    msgsEl.appendChild(thinking);
    msgsEl.scrollTop=msgsEl.scrollHeight;

    try{
      const ctx={
        view:typeof cur!=="undefined"?cur.view:"home",
        prod:typeof cur!=="undefined"?cur.prod:"01",
        ym:typeof cur!=="undefined"?cur.ym:"2026-06",
        nRel:typeof numRel==="function"&&typeof cur!=="undefined"?numRel(cur.ym):47,
        contratoAtivo:typeof cById==="function"&&typeof cur!=="undefined"&&cById(cur.tab)?cById(cur.tab).numero:null
      };
      const r=await fetch("/api/ai/chat",{
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({
          messages:msgs.map(m=>({role:m.role,content:m.content})),
          context:ctx
        })
      });
      const j=await r.json();
      thinking.remove();
      if(!j.ok){
        msgs.push({role:"assistant",content:"⚠️ "+(j.error||"Erro ao processar resposta."),actions:j.actions||[]});
        if(/chave/i.test(j.error||"")){showCfg=true;cfgPane.hidden=false;}
      }else{
        msgs.push({role:"assistant",content:j.reply,actions:j.actions||[]});
        // Se o agente baixou arquivos do SEI automaticamente, notifica e atualiza o Elaborador!
        if(j.downloaded_files&&j.downloaded_files.length&&typeof toast==="function"){
          toast(`Assistente baixou ${j.downloaded_files.length} arquivo(s) do SEI para o OneDrive!`,"ok");
        }
      }
      saveMsgs();
      renderMsgs();
    }catch(e){
      thinking.remove();
      msgs.push({role:"assistant",content:"⚠️ Erro de comunicação com o servidor local: "+(e.message||e)});
      renderMsgs();
    }finally{
      busy=false;
      sendBtn.disabled=false;
      sendBtn.textContent="Enviar";
    }
  }

  drawer.querySelector("#aiForm").addEventListener("submit",e=>{e.preventDefault();enviarMensagem();});
  aiInput.addEventListener("keydown",e=>{
    if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();enviarMensagem();}
  });

  // Liga o botão "Assistente IA" no Header
  document.addEventListener("DOMContentLoaded",()=>{
    document.getElementById("btnAiChat")?.addEventListener("click",()=>toggleDrawer());
  });
  document.getElementById("btnAiChat")?.addEventListener("click",()=>toggleDrawer());
})();
