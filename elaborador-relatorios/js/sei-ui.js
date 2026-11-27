/* ============ Conector SEI-DNIT (Árvore do Processo + Visão ao Vivo + Downloads) ============ */
(function(){
  let seiContratosMap={};

  async function carregarMapaSEI(){
    if(Object.keys(seiContratosMap).length)return seiContratosMap;
    try{
      const r=await fetch("/api/sei/contratos");
      if(r.ok){
        const j=await r.json();
        if(j.ok&&j.contratos)seiContratosMap=j.contratos;
      }
    }catch{}
    return seiContratosMap;
  }

  function badgeCat(cat,cancelado){
    if(cancelado)return h("span",{class:"pill bad",style:"font-size:10.5px"},"CANCELADO");
    const map={
      despacho_oficio:["Ofício / Despacho","pill mid"],
      medicao:["Medição / Curva S","pill"],
      fotos:["Rel. Fotográfico","pill"],
      diario:["Diário de Obra (RDO)","pill mid"],
      tecnologico:["Controle Tec.","pill mid"],
      administrativo:["Administrativo","tag"],
      outros:["Documento","tag"]
    };
    const [lbl,cls]=map[cat]||map.outros;
    return h("span",{class:cls,style:"font-size:10.5px"},lbl);
  }

  window.abrirConectorSEI=async function(opts={}){
    await carregarMapaSEI();
    document.querySelectorAll(".med-modal-bg").forEach(el=>el.remove());

    const ctInicial=opts.contratoNum||"";
    const scopeInicial=opts.scope||null;
    const prodAtual=opts.prod||(typeof cur!=="undefined"?cur.prod:"01");
    const ymAtual=opts.ym||(typeof cur!=="undefined"?cur.ym:"2026-06");

    const bg=h("div",{class:"med-modal-bg"});
    let pollT=null;
    const fechar=()=>{clearInterval(pollT);bg.remove();document.removeEventListener("keydown",onEsc);};
    const onEsc=e=>{if(e.key==="Escape")fechar();};
    document.addEventListener("keydown",onEsc);
    bg.addEventListener("click",e=>{if(e.target===bg)fechar();});

    let seiState={open:false,logged_in:false,mode:"closed",url:"",screenshot:null};
    let docsList=[];
    let selectedIds=new Set();
    let filtroDoc="";

    const selContrato=h("select",{style:"max-width:300px;font-weight:700"},
      h("option",{value:""},"— Escolha o contrato ou digite o processo —"),
      ...Object.entries(seiContratosMap).map(([num,info])=>
        h("option",{value:num,selected:String(num)===String(ctInicial)},
          `${info.contrato} · ${(info.empresa||"").split(" ").slice(0,2).join(" ")}${info.processo_sei?" ("+info.processo_sei+")":""}`)));

    const inpProc=h("input",{
      type:"text",
      placeholder:"Nº do Processo SEI (ex: 50602.001849/2022-11)",
      value:ctInicial&&seiContratosMap[ctInicial]?seiContratosMap[ctInicial].processo_sei:"",
      style:"font-family:var(--f-mono);font-size:13px"
    });
    selContrato.addEventListener("change",()=>{
      const info=seiContratosMap[selContrato.value];
      if(info&&info.processo_sei)inpProc.value=info.processo_sei;
    });

    const statusBadge=h("span",{class:"pill mid"},"Verificando sessão SEI…");
    const previewImg=h("img",{alt:"Prévia ao vivo da tela do SEI",style:"width:100%;height:auto;border-radius:10px;border:1px solid var(--line);display:none"});
    const previewEmpty=h("div",{class:"empty",style:"padding:22px;text-align:center;border:1.5px dashed var(--line);border-radius:12px"},
      "Clique em “Abrir SEI (Interno)” ou “(Externo)” e faça login na janela do Chrome. Assim que entrar, clique em “Ver Árvore”, marque os documentos e baixe.");
    const docsWrap=h("div",{style:"display:flex;flex-direction:column;gap:8px"});
    const logSlot=h("div",{style:"display:flex;flex-direction:column;gap:8px"});

    const btnBaixar=h("button",{type:"button",class:"btn",disabled:true},"Baixar Marcados");

    function atualizarBotaoBaixar(){
      const n=selectedIds.size;
      btnBaixar.disabled=n===0||!seiState.logged_in;
      btnBaixar.textContent=n?`Baixar ${n} doc(s) marcados`:"Baixar Marcados";
    }

    function renderDocs(){
      docsWrap.innerHTML="";
      if(!docsList.length){
        docsWrap.append(h("p",{class:"empty"},"Clique em “Ver Árvore” acima para listar todos os documentos do processo."));
        atualizarBotaoBaixar();
        return;
      }
      const filtrados=docsList.filter(d=>{
        if(!filtroDoc)return true;
        return `${d.titulo} ${d.sei_id} ${d.pasta||""} ${d.categoria}`.toLowerCase().includes(filtroDoc.toLowerCase());
      });
      const hdr=h("div",{style:"display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap"},
        h("div",{style:"display:flex;align-items:center;gap:6px;flex-wrap:wrap"},
          h("span",{class:"tag"},`${filtrados.length} de ${docsList.length} doc(s)`),
          h("button",{type:"button",class:"btn small",onclick:()=>{selectedIds.clear();renderDocs();}},"Limpar seleção")),
        h("input",{type:"text",class:"med-search",placeholder:"Filtrar na árvore (ex: Retificada, RDO, 38)...",value:filtroDoc,oninput:e=>{filtroDoc=e.target.value;renderDocs();}}));

      const tbl=h("div",{class:"tblwrap",style:"max-height:270px;overflow:auto;border:1px solid var(--line);border-radius:10px"},
        h("table",{class:"t"},
          h("thead",null,h("tr",null,["","#","Nº SEI","Pasta","Documento na Árvore","Tipo"].map(x=>h("th",null,x)))),
          h("tbody",null,filtrados.map(d=>{
            const on=selectedIds.has(d.sei_id);
            const canc=!!d.cancelado;
            return h("tr",{style:(canc?"opacity:.45;text-decoration:line-through;":on?"background:var(--tint);":"")+"cursor:pointer",onclick:()=>{
              if(canc)return;
              if(selectedIds.has(d.sei_id))selectedIds.delete(d.sei_id);else selectedIds.add(d.sei_id);
              renderDocs();
            }},
              h("td",{style:"text-align:center;width:28px"},h("input",{type:"checkbox",disabled:canc,checked:on,style:"accent-color:var(--accent)",onclick:e=>e.stopPropagation(),onchange:e=>{
                if(e.target.checked)selectedIds.add(d.sei_id);else selectedIds.delete(d.sei_id);
                renderDocs();
              }})),
              h("td",{class:"num",style:"font-size:11px;color:var(--muted)"},String(d.ordem||"")),
              h("td",{class:"mono",style:"white-space:nowrap;font-size:11.5px"},d.sei_id),
              h("td",{style:"white-space:nowrap;font-size:11px;color:var(--muted)"},d.pasta||"—"),
              h("td",{style:"font-weight:600"},d.titulo),
              h("td",{style:"white-space:nowrap"},badgeCat(d.categoria,canc)));
          }))));

      docsWrap.append(hdr,tbl);
      atualizarBotaoBaixar();
    }

    async function checarStatus(comFoto=true){
      try{
        const r=await fetch(`/api/sei/status?screenshot=${comFoto?1:0}`);
        const j=await r.json();
        if(!document.body.contains(bg))return;
        seiState=j;
        if(!j.open){
          statusBadge.className="pill mid";statusBadge.textContent="SEI desconectado";
          previewImg.style.display="none";previewEmpty.style.display="block";
        }else if(j.logged_in){
          statusBadge.className="pill";statusBadge.textContent=`Conectado (${j.mode==="externo"?"Usuário Externo":"SEI Interno"})`;
          if(j.screenshot){previewImg.src=j.screenshot;previewImg.style.display="block";previewEmpty.style.display="none";}
        }else{
          statusBadge.className="pill mid";statusBadge.textContent="Aguardando login na janela do Chrome…";
          if(j.screenshot){previewImg.src=j.screenshot;previewImg.style.display="block";previewEmpty.style.display="none";}
        }
        atualizarBotaoBaixar();
      }catch{}
    }

    async function abrirJanelaSEI(modo){
      statusBadge.className="pill mid";statusBadge.textContent="Abrindo Chrome em sei.dnit.gov.br…";
      try{
        const r=await fetch("/api/sei/launch",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({modo})});
        const j=await r.json();
        if(!j.ok)throw new Error(j.error||"Falha ao abrir Chrome");
        toast("Janela do SEI aberta! Faça seu login lá e depois clique em “Ver Árvore”.","ok");
        await checarStatus(true);
      }catch(e){toast("Erro ao abrir SEI: "+(e.message||e),"err");}
    }

    async function buscarProcessoManual(){
      const proc=inpProc.value.trim();
      const ct=selContrato.value;
      if(!proc&&!ct){toast("Selecione um contrato ou informe o número do processo SEI.","warn");return;}
      progresso(`Abrindo processo ${proc||ct} e expandindo pastas no SEI…`);
      try{
        const r=await fetch("/api/sei/processo",{
          method:"POST",headers:{"Content-Type":"application/json"},
          body:JSON.stringify({processo:proc,contrato_num:ct})
        });
        const j=await r.json();
        progresso(null);
        if(!j.ok){toast(j.error||"Não foi possível abrir o processo.","err");return;}
        docsList=j.docs||[];
        selectedIds.clear();
        if(j.screenshot){previewImg.src=j.screenshot;previewImg.style.display="block";previewEmpty.style.display="none";}
        renderDocs();
        toast(`Processo aberto com todas as pastas expandidas: ${docsList.length} documento(s) na árvore.`,"ok");
      }catch(e){progresso(null);toast("Erro ao consultar processo: "+(e.message||e),"err");}
    }

    async function lerArvoreAtual(){
      progresso("Expandindo pastas e lendo árvore atual do SEI…");
      try{
        const r=await fetch("/api/sei/arvore");
        const j=await r.json();
        progresso(null);
        if(!j.ok){toast(j.error||"Não foi possível ler a árvore.","err");return;}
        docsList=j.docs||[];
        if(j.screenshot){previewImg.src=j.screenshot;previewImg.style.display="block";previewEmpty.style.display="none";}
        renderDocs();
        toast(`${docsList.length} documento(s) lido(s) da árvore do SEI.`,"ok");
      }catch(e){progresso(null);toast("Erro ao ler árvore: "+(e.message||e),"err");}
    }

    async function tratarArquivosBaixadosSEI(baixados,ct,scopeAlvo,destDir,erros){
      const filesMed=[], filesRdo=[], filesFotos=[], filesTec=[];
      for(const b of baixados||[]){
        if(!b.url||!/\.pdf$/i.test(b.name))continue;
        const respF=await fetch(b.url);
        if(!respF.ok)continue;
        const blob=await respF.blob();
        const fObj=new File([blob],b.name,{type:"application/pdf"});
        if(b.categoria==="medicao")filesMed.push(fObj);
        else if(b.categoria==="diario")filesRdo.push(fObj);
        else if(b.categoria==="fotos")filesFotos.push(fObj);
        else if(b.categoria==="tecnologico")filesTec.push(fObj);
      }
      const acoesFeitas=[];
      if(filesMed.length&&typeof importarMedicoes==="function"){
        progresso("Extraindo Curva S e Controle Pluviométrico das medições baixadas…");
        await importarMedicoes(filesMed);
        acoesFeitas.push(`${filesMed.length} medição(ões) -> Curva S / Pluviômetro`);
      }
      const targetScope=scopeAlvo||(ct&&typeof contratos!=="undefined"?(contratos.find(c=>numContrato(c.numero)===String(ct))?.id||null):null);
      if(targetScope&&typeof rel!=="undefined"&&rel&&typeof enviarImagens==="function"){
        if(filesRdo.length&&PROD[rel.prod]?.contrato?.some(s=>s.k==="diario")){
          progresso("Convertendo Diário de Obra (RDO) e extraindo serviços executados…");
          await enviarImagens(filesRdo,(im)=>{
            const o=sv(targetScope,"diario",true);(o.imagens=o.imagens||[]).push({...im,tipo:"Figura"});
          },(ativ)=>{if(ativ.length)somarServicos(targetScope,ativ);return "";},()=>{changed();});
          acoesFeitas.push(`${filesRdo.length} RDO -> Diário + Serviços`);
        }
        if(filesFotos.length&&PROD[rel.prod]?.contrato?.some(s=>s.k==="fotos")){
          progresso("Convertendo Relatório Fotográfico para o produto…");
          await enviarImagens(filesFotos,(im)=>{
            const o=sv(targetScope,"fotos",true);(o.imagens=o.imagens||[]).push({...im,tipo:"Figura"});
          },(ativ)=>{if(ativ.length)somarServicos(targetScope,ativ);return "";},()=>{changed();});
          acoesFeitas.push(`${filesFotos.length} Rel. Fotográfico -> Fotos`);
        }
        if(filesTec.length&&PROD[rel.prod]?.contrato?.some(s=>s.k==="tecnologico")){
          progresso("Convertendo Controle Tecnológico para o produto…");
          await enviarImagens(filesTec,(im)=>{
            const o=sv(targetScope,"tecnologico",true);(o.imagens=o.imagens||[]).push({...im,tipo:"Tabela"});
          },null,()=>{changed();});
          acoesFeitas.push(`${filesTec.length} Controle Tec.`);
        }
      }
      progresso(null);
      logSlot.innerHTML="";
      const cardRes=h("div",{class:"note",style:"display:flex;flex-direction:column;gap:8px"});
      if((baixados||[]).length){
        cardRes.append(h("div",{style:"font-size:12.5px;padding-top:6px;border-top:1px solid var(--line)"},
          h("b",null,`Arquivos salvos (${destDir||"OneDrive"}): `),
          baixados.map(b=>b.name).join(", "),
          acoesFeitas.length?` · Aplicado no RT-${prodAtual}: ${acoesFeitas.join(" · ")}`:""));
      }
      if(erros&&erros.length){
        cardRes.append(h("div",{style:"font-size:12px;color:var(--warn)"},`Avisos: ${erros.join(" | ")}`));
      }
      logSlot.append(cardRes);
      if(typeof render==="function")render();
      if((baixados||[]).length)toast(`${baixados.length} documento(s) baixado(s) e aplicado(s) no RT-${prodAtual}!`,"ok");
    }

    // Download manual se o usuário marcou checkboxes na tabela
    btnBaixar.addEventListener("click",async()=>{
      const ids=[...selectedIds];
      if(!ids.length)return;
      const ct=selContrato.value;
      progresso(`Baixando ${ids.length} documento(s) selecionado(s)…`);
      try{
        const r=await fetch("/api/sei/baixar",{
          method:"POST",headers:{"Content-Type":"application/json"},
          body:JSON.stringify({sei_ids:ids,contrato_num:ct,ym:ymAtual})
        });
        const j=await r.json();
        if(!j.ok){progresso(null);toast(j.error||"Falha ao baixar.","err");return;}
        await tratarArquivosBaixadosSEI(j.baixados||[],ct,scopeInicial,j.dest_dir,j.erros);
      }catch(e){progresso(null);toast("Erro: "+(e.message||e),"err");}
    });

    const modal=h("div",{class:"med-modal",style:"width:min(1160px,100%)",role:"dialog","aria-modal":"true"},
      h("div",{class:"med-modal-hd"},
        h("div",null,
          h("div",{style:"display:flex;align-items:center;gap:8px;flex-wrap:wrap"},
            h("span",{class:"home-hero-tag"},`SEI · RT-${prodAtual} · ${perDe(ymAtual)}`),
            statusBadge),
          h("h2",null,`Documentos do SEI — RT-${prodAtual} (${perDe(ymAtual)})`),
          h("div",{class:"sub"},"Abra o processo do contrato, confira a árvore de documentos, marque os que precisa e baixe.")),
        h("button",{type:"button",class:"rt-modal-close","aria-label":"Fechar",onclick:fechar},"×")),
      h("div",{class:"med-modal-bd"},
        h("div",{class:"prat-sim-grid",style:"align-items:end"},
          h("div",{class:"field",style:"flex:1 1 240px"},
            h("label",{class:"lbl"},"Contrato Supervisionado"),
            selContrato),
          h("div",{class:"field",style:"flex:1 1 200px"},
            h("label",{class:"lbl"},"Nº do Processo SEI"),
            inpProc),
          h("div",{style:"display:flex;gap:6px;flex-wrap:wrap"},
            h("button",{type:"button",class:"btn small",onclick:()=>abrirJanelaSEI("interno")},"Abrir SEI (Interno)"),
            h("button",{type:"button",class:"btn small",onclick:()=>abrirJanelaSEI("externo")},"Abrir SEI (Externo)"),
            h("button",{type:"button",class:"btn small primary",onclick:buscarProcessoManual},"Ver Árvore"))),
        logSlot,
        h("div",{class:"home-split",style:"grid-template-columns:7fr 5fr"},
          h("section",{class:"card",style:"box-shadow:none;border:1px solid var(--line)"},
            h("div",{class:"ch"},h("h3",null,"Árvore Completa do Processo no SEI"),h("span",{class:"tag"},"Ordem cronológica")),
            h("div",{class:"cb"},docsWrap)),
          h("section",{class:"card",style:"box-shadow:none;border:1px solid var(--line)"},
            h("div",{class:"ch"},
              h("h3",null,"Visão ao Vivo do SEI"),
              h("button",{type:"button",class:"btn small",onclick:()=>checarStatus(true)},"Atualizar visão")),
            h("div",{class:"cb"},previewEmpty,previewImg)))),
      h("div",{class:"med-modal-ft"},
        h("div",{style:"display:flex;gap:8px;align-items:center"},
          h("button",{type:"button",class:"btn small danger",onclick:async()=>{await fetch("/api/sei/close",{method:"POST"});await checarStatus(false);toast("Sessão do Chrome SEI encerrada.");}},"Fechar Chrome SEI")),
        h("div",{style:"display:flex;gap:8px"},
          h("button",{type:"button",class:"btn small",onclick:fechar},"Fechar"),
          btnBaixar)));

    bg.append(modal);
    document.body.append(bg);

    renderDocs();
    await checarStatus(true);
    pollT=setInterval(()=>{if(!seiState.logged_in&&document.body.contains(bg))checarStatus(true);},4000);
  };
})();
