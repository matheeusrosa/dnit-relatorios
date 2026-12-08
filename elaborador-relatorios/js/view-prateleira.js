/* ============ Render: Prateleira, Empenho & Planejamento (Cálculos em Python) ============ */
function renderPrateleira(v){
  const bento=h("div",{class:"home-bento"});
  let stateData=null;
  let simNovoEmp=1500000;
  let simFator=1.225;
  let simSelected=null; // Set de IDs marcados para simulação
  let conhecidos=new Set(); // IDs já vistos: o que aparecer fora daqui é item novo
  let simPedido=0; // só a resposta da simulação mais recente vale

  const stat=(k,n,sub,pill)=>h("div",{class:"stat"},h("div",{class:"k"},h("span",null,k),pill||null),h("div",{class:"n"},n),h("div",{class:"s"},sub));
  const fmtCurto=val=>{
    const n=Number(val)||0;
    if(Math.abs(n)>=1e6)return "R$ "+(n/1e6).toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2})+" mi";
    if(Math.abs(n)>=1e3)return "R$ "+(n/1e3).toLocaleString("pt-BR",{minimumFractionDigits:1,maximumFractionDigits:1})+" mil";
    return fmtMoeda(n);
  };

  // Hero 100% largura
  const hero=h("section",{class:"home-hero"},
    h("div",{class:"home-hero-main"},
      h("div",{class:"home-hero-info"},
        h("div",{class:"home-hero-top"},
          h("span",{class:"home-hero-tag"},"GESTÃO ORÇAMENTÁRIA · MOTOR PYTHON · CONTRATO 02 00393/2022")),
        h("h1",null,"Prateleira, Empenho & Planejamento"),
        h("p",null,"Controle de serviços executados aguardando empenho, simulador exato de liberação financeira (PI e PI+R) e gestão de Notas de Empenho.")),
      h("div",{class:"home-hero-actions"},
        h("button",{class:"btn primary",onclick:()=>abrirModalNovoItem()},"+ Novo Item na Prateleira"),
        h("button",{class:"btn",onclick:()=>abrirModalNovaNE()},"+ Registrar Empenho (NE)"),
        h("button",{class:"btn",onclick:()=>irHistorico()},"Ver Histórico de Medições →"))));

  const kpiWrap=h("div",{class:"home-kpi-grid kpi-valores"},h("p",{class:"empty"},"Calculando cenário financeiro em Python…"));
  const simSlot=h("div",{id:"pratSimSlot"});
  const itemsSlot=h("div",{id:"pratItemsSlot"});
  const empSlot=h("div",{id:"pratEmpSlot"});

  bento.append(hero,kpiWrap,simSlot,itemsSlot,empSlot);
  v.append(bento);

  async function recarregarTudo(){
    try{
      const r=await fetch("/api/sgm/prateleira");
      const d=await r.json();
      if(!bento.isConnected)return; // a pessoa já saiu desta página
      if(!d.ok){
        kpiWrap.innerHTML="";
        kpiWrap.append(h("div",{class:"banner"},d.error||"Erro ao conectar ao motor Python."));
        return;
      }
      stateData=d;
      const ids=(d.prateleira||[]).map(x=>x.id);
      if(simSelected===null)simSelected=new Set(ids);
      else{
        const atuais=new Set(ids);
        for(const id of [...simSelected])if(!atuais.has(id))simSelected.delete(id);
        for(const id of ids)if(!conhecidos.has(id))simSelected.add(id); // item novo entra marcado
      }
      conhecidos=new Set(ids);

      const res=d.resumo||{};
      kpiWrap.innerHTML="";
      kpiWrap.append(
        stat("Total na Prateleira (PI)",fmtMoeda(res.total_pi),`${res.qtd_itens||0} serviço(s) aguardando medição/empenho`,
          h("span",{class:"pill mid"},`${res.qtd_itens||0} itens`)),
        stat("Prateleira Estimada (PI+R)",fmtMoeda(res.total_pir),`Fator de reajuste padrão: ${Number(res.fator_reajuste_padrao||1.225).toFixed(3)}`,
          h("span",{class:"pill mid"},"c/ reajuste")),
        stat("Saldo de Empenho Atual",fmtMoeda(res.saldo_empenho),`Empenhado: ${fmtCurto(res.total_empenhado)} · Utilizado: ${fmtCurto(res.total_utilizado)}`,
          h("span",{class:"pill"+((res.saldo_empenho||0)<=0?" bad":"")},res.saldo_empenho<=0?"Esgotado":"Disponível")),
        stat("Déficit p/ Zerar Prateleira",fmtMoeda(res.deficit_atual_pir),`Saldo contratual restante: ${fmtCurto(res.saldo_contratual_pi)} (PI)`,
          h("span",{class:"pill"+((res.deficit_atual_pir||0)>0?" bad":"")},res.deficit_atual_pir>0?"Requer NE":"Coberto"))
      );

      renderSimuladorUI();
      renderListaPrateleira();
      renderEmpenhosUI();
      await rodarSimulacaoPython();
    }catch(e){
      kpiWrap.innerHTML="";
      kpiWrap.append(h("div",{class:"banner"},"Erro ao carregar dados: "+(e.message||e)));
    }
  }

  async function enviar(url,method,body){
    const r=await fetch(url,{method,headers:{"Content-Type":"application/json"},body:body?JSON.stringify(body):undefined});
    const j=await r.json().catch(()=>({}));
    if(!j.ok)throw new Error(j.error||`erro ${r.status}`);
    return j;
  }
  /* Salva o formulário aberto; o botão fica travado para um segundo clique não duplicar o registro */
  async function gravar(botao,pedido,fechar,sucesso){
    if(botao)botao.disabled=true;
    try{await pedido();fechar();toast(sucesso);recarregarTudo();}
    catch(e){toast("Não foi possível salvar: "+(e.message||e),"err");}
    finally{if(botao)botao.disabled=false;}
  }

  let simResultEl=null;
  let simTimer=null;

  function renderSimuladorUI(){
    simSlot.innerHTML="";simSlot.dataset.simulador="1";
    const empInp=h("input",{type:"number",step:"50000",min:"0",value:String(simNovoEmp),style:"font-weight:800;font-size:15px"});
    const fatInp=h("input",{type:"number",step:"0.005",min:"1",max:"2",value:String(simFator),style:"font-weight:700"});

    const agendarSim=()=>{
      simNovoEmp=Math.max(0,parseFloat(empInp.value)||0);
      simFator=Math.max(1,parseFloat(fatInp.value)||1.225);
      clearTimeout(simTimer);
      simTimer=setTimeout(rodarSimulacaoPython,160);
    };
    empInp.addEventListener("input",agendarSim);
    fatInp.addEventListener("input",agendarSim);

    const atalhos=[0,550000,1000000,1500000,2500000,3500000].map(val=>
      h("button",{type:"button",class:"med-pill-btn",onclick:()=>{simSlot.dataset.simulou="1";simNovoEmp=val;empInp.value=String(val);rodarSimulacaoPython();}},
        val===0?"R$ 0":fmtCurto(val)));

    simResultEl=h("div",{id:"pratSimRes"},h("p",{class:"empty"},"Simulando cenários em Python…"));

    simSlot.append(h("section",{class:"home-bento-sec"},
      h("div",{class:"home-sec-hd"},
        h("div",null,
          h("div",{class:"rt"},"SIMULADOR DE LIBERAÇÃO DE EMPENHO (CÁLCULO PYTHON)"),
          h("h2",null,"Simular Novo Empenho / Reforço Orçamentário"),
          h("div",{class:"sub"},"Informe quanto de empenho deve entrar e marque abaixo quais serviços deseja priorizar — o motor Python calcula exatamente o que cabe em PI+R.")),
        h("button",{class:"btn small primary",onclick:rodarSimulacaoPython},"Recalcular agora")),
      h("div",{class:"prat-sim-grid"},
        h("div",{class:"field"},
          h("label",{class:"lbl"},"Valor do Novo Empenho / Reforço (R$ PI+R)"),
          empInp,
          h("div",{class:"med-pills",style:"margin-top:6px"},atalhos)),
        h("div",{class:"field",style:"max-width:210px"},
          h("label",{class:"lbl"},"Fator de Reajuste (PI+R)"),
          fatInp,
          h("div",{class:"hint"},"Ex.: 1,225 (+22,5%)"))),
      simResultEl));
  }

  async function rodarSimulacaoPython(){
    if(!simResultEl||!stateData)return;
    const pedido=++simPedido;
    try{
      const r=await fetch("/api/sgm/prateleira/simular",{
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({
          novo_empenho:simNovoEmp,
          fator_reajuste:simFator,
          ids_selecionados:[...simSelected]
        })
      });
      const sim=await r.json();
      if(pedido!==simPedido)return;
      if(!sim.ok)throw new Error(sim.error||`erro ${r.status}`);
      const pctUso=sim.orcamento_total>0?Math.min(100,(sim.consumo_pir/sim.orcamento_total)*100):0;

      simResultEl.innerHTML="";
      simResultEl.append(
        h("div",{class:"med-modal-kpis"},
          h("div",{class:"med-modal-kpi"},h("span",null,"Orçamento Disponível"),h("b",null,fmtMoeda(sim.orcamento_total))),
          h("div",{class:"med-modal-kpi"},h("span",null,`Liberados (${sim.qtd_liberados} itens)`),h("b",{style:"color:var(--ok)"},fmtMoeda(sim.consumo_pir))),
          h("div",{class:"med-modal-kpi"},h("span",null,"Saldo Após Liberação"),h("b",null,fmtMoeda(sim.saldo_pos_simulacao))),
          h("div",{class:"med-modal-kpi"},h("span",null,"Falta p/ Liberar Restante"),h("b",{style:sim.falta_para_liberar_tudo>0?"color:var(--err)":"color:var(--ok)"},fmtMoeda(sim.falta_para_liberar_tudo)))),
        h("div",{style:"margin-top:10px;display:flex;flex-direction:column;gap:5px"},
          h("div",{style:"display:flex;justify-content:space-between;font-size:12px;font-weight:700;color:var(--muted)"},
            h("span",null,`Consumo do orçamento simulado: ${pctUso.toFixed(1)}%`),
            h("span",null,`Liberados (PI): ${fmtMoeda(sim.consumo_pi)} · Retidos: ${sim.qtd_retidos}`)),
          h("div",{class:"med-fin-track",style:"height:10px"},
            h("div",{class:"med-fin-seg-aprov",style:`width:${pctUso}%`}))));

      // Atualiza badges "Cabe / Retido" nos cards da lista
      const mapCabe=new Map();
      for(const x of sim.liberados||[])mapCabe.set(x.id,true);
      for(const x of sim.retidos||[])mapCabe.set(x.id,false);
      document.querySelectorAll("[data-prat-badge]").forEach(el=>{
        const id=Number(el.getAttribute("data-prat-badge"));
        const cabe=mapCabe.get(id);
        if(cabe===true){el.className="pill";el.textContent="Cabe no empenho ✔";}
        else if(cabe===false){el.className="pill bad";el.textContent="Fica retido";}
      });
    }catch(e){
      console.warn(e);
      if(pedido===simPedido)simResultEl.replaceChildren(h("div",{class:"banner"},"Não foi possível simular: "+(e.message||e)));
    }
  }

  function renderListaPrateleira(){
    const lista=stateData?.prateleira||[];
    itemsSlot.innerHTML="";
    itemsSlot.append(h("section",{class:"home-bento-sec"},
      h("div",{class:"home-sec-hd"},
        h("div",null,
          h("div",{class:"rt"},"CARTEIRA DE SERVIÇOS NA PRATELEIRA"),
          h("h2",null,`Itens Executados Aguardando Medição (${lista.length})`),
          h("div",{class:"sub"},"Marque/desmarque os itens para testar na simulação acima ou clique para editar/excluir.")),
        h("button",{class:"btn small primary",onclick:()=>abrirModalNovoItem()},"+ Adicionar Serviço")),
      lista.length?h("div",{class:"med-cards-grid"},
        lista.map(it=>{
          const prioCls=/cr[ií]tica|alta/i.test(it.prioridade||"")?"pill bad":/m[eé]dia/i.test(it.prioridade||"")?"pill mid":"pill";
          const checked=simSelected.has(it.id);
          const vPi=Number(it.valor_pi)||0;
          const vPir=Number(it.valor_pi_r)||(vPi*(Number(it.fator_reajuste)||1.225));
          return h("div",{class:"med-card"+(checked?" is-atual":""),style:"cursor:default"},
            h("div",{class:"med-card-top"},
              h("label",{style:"display:inline-flex;align-items:center;gap:6px;cursor:pointer;font-weight:800;font-size:12px"},
                h("input",{type:"checkbox",checked,style:"width:16px;height:16px;accent-color:var(--accent)",onchange:e=>{
                  simSlot.dataset.simulou="1";if(e.target.checked)simSelected.add(it.id);else simSelected.delete(it.id);
                  rodarSimulacaoPython();
                }}),
                h("span",{class:"med-card-num"},it.produto_codigo||"ITEM")),
              h("span",{class:prioCls},it.prioridade||"Normal")),
            h("div",{class:"med-card-comp"},it.descricao||"—"),
            h("div",{class:"med-card-val"},fmtMoeda(vPi)),
            h("div",{class:"med-card-sub"},`PI+R est.: ${fmtMoeda(vPir)} · Comp.: ${it.competencia||"—"}`),
            h("div",{style:"display:flex;align-items:center;justify-content:space-between;gap:6px"},
              h("span",{class:"pill mid","data-prat-badge":String(it.id)},"Simulando…"),
              h("span",{class:"hint"},it.status||"Na Prateleira")),
            h("div",{class:"med-card-ft"},
              h("span",null,it.local_km?`Local: ${it.local_km}`:`${fmt2(it.quantidade||1)} ${it.unidade||""}`),
              h("div",{style:"display:flex;gap:4px"},
                h("button",{class:"btn small",onclick:()=>abrirModalNovoItem(it)},"Editar"),
                h("button",{class:"btn small danger ico ico-x",title:"Remover da prateleira","aria-label":"Remover da prateleira",onclick:async()=>{
                  if(!confirm(`Remover "${it.descricao}" da prateleira?`))return;
                  try{await enviar(`/api/sgm/prateleira/${it.id}`,"DELETE");toast("Item removido da prateleira.");recarregarTudo();}
                  catch(e){toast("Não foi possível remover: "+(e.message||e),"err");}
                }},"×"))));
        }))
      :h("p",{class:"empty"},"Nenhum serviço na prateleira no momento.")));
  }

  function renderEmpenhosUI(){
    const emps=stateData?.empenhos||[];
    empSlot.innerHTML="";
    empSlot.append(h("section",{class:"card",style:"border-radius:18px"},
      h("div",{class:"ch"},
        h("div",null,
          h("h3",null,"Notas de Empenho do Contrato 02 00393/2022"),
          h("div",{class:"hint"},"Histórico de NEs e saldos disponíveis integrados ao simulador.")),
        h("button",{class:"btn small primary",onclick:()=>abrirModalNovaNE()},"+ Nova NE")),
      h("div",{class:"cb"},
        emps.length?h("div",{class:"tblwrap"},
          h("table",{class:"t"},
            h("thead",null,h("tr",null,["Número NE","Emissão","Exercício","Empenhado (R$)","Utilizado (R$)","Saldo Disponível","Status","Observações"].map(x=>h("th",null,x)))),
            h("tbody",null,emps.map(e=>h("tr",null,
              h("td",{style:"font-weight:800;white-space:nowrap"},e.numero_ne||"—"),
              h("td",{style:"white-space:nowrap"},fmtData(e.data_emissao)||"—"),
              h("td",null,String(e.exercicio||"—")),
              h("td",{class:"num"},fmtMoeda(e.valor_empenhado)),
              h("td",{class:"num"},fmtMoeda(e.valor_utilizado)),
              h("td",{class:"num",style:"font-weight:800"},fmtMoeda(e.saldo_disponivel)),
              h("td",null,h("span",{class:"pill"+((e.saldo_disponivel||0)<=0?" bad":"")},e.status||"—")),
              h("td",null,e.observacoes||""))))))
        :h("p",{class:"empty"},"Nenhuma Nota de Empenho registrada."))));
  }

  function abrirModalNovoItem(editItem=null){
    document.querySelectorAll(".med-modal-bg").forEach(el=>el.remove());
    const bg=h("div",{class:"med-modal-bg"});
    const fechar=()=>bg.remove();
    bg.addEventListener("click",e=>{if(e.target===bg)fechar();});

    const fComp=h("input",{type:"text",value:editItem?.competencia||cur.ym,placeholder:"Ex: 2026-07 ou Jul/2026"});
    const fCod=h("input",{type:"text",value:editItem?.produto_codigo||"",placeholder:"Ex: PRODUTO 15E ou ROTINA"});
    const fDesc=h("input",{type:"text",value:editItem?.descricao||"",placeholder:"Descrição do serviço executado"});
    const fVal=h("input",{type:"number",step:"0.01",value:editItem?.valor_pi!=null?String(editItem.valor_pi):"",placeholder:"Ex: 448385.95"});
    // o valor já gravado aparece mesmo que não esteja na lista, para não ser trocado sem querer ao salvar
    const opcoes=(lista,atual)=>(lista.includes(atual)?lista:[atual,...lista]).map(o=>h("option",{value:o,selected:o===atual},o));
    const fPrio=h("select",null,opcoes(["Crítica","Alta","Média","Baixa"],editItem?.prioridade||"Alta"));
    const fSt=h("select",null,opcoes(["Na Prateleira","Em Elaboração","Pronto p/ Medir","Aguardando PDF","Incluído em Medição","Medido"],editItem?.status||"Na Prateleira"));
    const fLocal=h("input",{type:"text",value:editItem?.local_km||"",placeholder:"Ex: BR-230/PA km 743,40"});

    const salvar=async e=>{
      e.preventDefault();
      const body={
        competencia:fComp.value.trim(),
        produto_codigo:fCod.value.trim()||"PRODUTO",
        descricao:fDesc.value.trim()||"Serviço na prateleira",
        valor_pi:parseFloat(fVal.value)||0,
        prioridade:fPrio.value,
        status:fSt.value,
        local_km:fLocal.value.trim()
      };
      // editar um item mantém o fator de reajuste que ele já tinha
      if(!editItem)body.fator_reajuste=simFator;
      const url=editItem?`/api/sgm/prateleira/${editItem.id}`:"/api/sgm/prateleira";
      await gravar(e.submitter,()=>enviar(url,editItem?"PUT":"POST",body),fechar,
        editItem?"Item da prateleira atualizado!":"Novo item adicionado à prateleira!");
    };

    const form=h("form",{class:"med-modal",style:"width:min(560px,100%)",onsubmit:salvar},
      h("div",{class:"med-modal-hd"},
        h("div",null,h("h2",null,editItem?"Editar Item da Prateleira":"Novo Item na Prateleira")),
        h("button",{type:"button",class:"rt-modal-close",onclick:fechar},"×")),
      h("div",{class:"med-modal-bd"},
        h("div",{class:"row"},
          h("div",{class:"field"},h("label",{class:"lbl"},"Competência"),fComp),
          h("div",{class:"field"},h("label",{class:"lbl"},"Código / Produto"),fCod)),
        h("div",{class:"field"},h("label",{class:"lbl"},"Descrição do Serviço"),fDesc),
        h("div",{class:"row"},
          h("div",{class:"field"},h("label",{class:"lbl"},"Valor PI (R$)"),fVal),
          h("div",{class:"field"},h("label",{class:"lbl"},"Prioridade"),fPrio),
          h("div",{class:"field"},h("label",{class:"lbl"},"Status"),fSt)),
        h("div",{class:"field"},h("label",{class:"lbl"},"Local / km (opcional)"),fLocal)),
      h("div",{class:"med-modal-ft"},
        h("span",null),
        h("div",{style:"display:flex;gap:8px"},
          h("button",{type:"button",class:"btn small",onclick:fechar},"Cancelar"),
          h("button",{type:"submit",class:"btn small primary"},editItem?"Salvar Alterações":"Adicionar à Prateleira"))));

    bg.append(form);
    document.body.append(bg);
  }

  function abrirModalNovaNE(){
    document.querySelectorAll(".med-modal-bg").forEach(el=>el.remove());
    const bg=h("div",{class:"med-modal-bg"});
    const fechar=()=>bg.remove();
    bg.addEventListener("click",e=>{if(e.target===bg)fechar();});

    const fNe=h("input",{type:"text",placeholder:"Ex: 2026NE001234",required:true});
    const agora=new Date(); // data local: toISOString() pularia para o dia seguinte à noite
    const hoje=`${agora.getFullYear()}-${String(agora.getMonth()+1).padStart(2,"0")}-${String(agora.getDate()).padStart(2,"0")}`;
    const fData=h("input",{type:"date",value:hoje});
    const fVal=h("input",{type:"number",step:"0.01",placeholder:"Ex: 2500000.00",required:true});
    const fObs=h("input",{type:"text",placeholder:"Ex: Reforço orçamentário 2º semestre/2026"});

    const salvar=async e=>{
      e.preventDefault();
      const body={
        numero_ne:fNe.value.trim(),
        data_emissao:fData.value,
        exercicio:Number((fData.value||hoje).slice(0,4)),
        valor_empenhado:parseFloat(fVal.value)||0,
        valor_utilizado:0,
        observacoes:fObs.value.trim()
      };
      await gravar(e.submitter,()=>enviar("/api/sgm/empenhos","POST",body),fechar,"Nota de Empenho registrada com sucesso!");
    };

    const form=h("form",{class:"med-modal",style:"width:min(500px,100%)",onsubmit:salvar},
      h("div",{class:"med-modal-hd"},
        h("div",null,h("h2",null,"Registrar Nova Nota de Empenho")),
        h("button",{type:"button",class:"rt-modal-close",onclick:fechar},"×")),
      h("div",{class:"med-modal-bd"},
        h("div",{class:"row"},
          h("div",{class:"field"},h("label",{class:"lbl"},"Número da NE"),fNe),
          h("div",{class:"field"},h("label",{class:"lbl"},"Data de Emissão"),fData)),
        h("div",{class:"field"},h("label",{class:"lbl"},"Valor Empenhado (R$)"),fVal),
        h("div",{class:"field"},h("label",{class:"lbl"},"Observações"),fObs)),
      h("div",{class:"med-modal-ft"},
        h("span",null),
        h("div",{style:"display:flex;gap:8px"},
          h("button",{type:"button",class:"btn small",onclick:fechar},"Cancelar"),
          h("button",{type:"submit",class:"btn small primary"},"Registrar NE"))));

    bg.append(form);
    document.body.append(bg);
  }

  recarregarTudo();
}
