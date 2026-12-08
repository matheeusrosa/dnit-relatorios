/* ============ Render: Histórico & Medições (Visual: Cards Clicáveis + Gráfico + Modal Detalhado) ============ */
function renderHistorico(v){
  const nRelAtual=numRel(cur.ym);
  const {y,m}=ymParts(cur.ym);
  const mesNome=MESES[m-1];
  const bento=h("div",{class:"home-bento"});
  let ultimaNum=0; // número da última medição do histórico

  const hero=h("section",{class:"home-hero"},
    h("div",{class:"home-hero-main"},
      h("div",{class:"home-hero-info"},
        h("div",{class:"home-hero-top"},
          h("span",{class:"home-hero-tag"},"PAINEL FINANCEIRO & HISTÓRICO · CONTRATO 02 00393/2022")),
        h("h1",null,"Histórico de Medições"),
        h("p",null,`Visão completa de valores medidos, acumulado do contrato, saldo disponível e dossiê físico no OneDrive. Clique em qualquer card para abrir todos os detalhes.`)),
      h("div",{class:"home-hero-actions"},
        h("button",{class:"btn primary",onclick:()=>irHome()},"← Voltar ao Painel Geral"),
        h("button",{class:"btn",onclick:()=>window.open("http://127.0.0.1:8050","_blank")},"Abrir SGM-DNIT Completo ↗"))));

  const kpiWrap=h("div",{class:"home-kpi-grid kpi-valores"},h("p",{class:"empty"},"Carregando base histórica de medições…"));
  const finBarSlot=h("div",{id:"histFinBar"});
  const chartSlot=h("div",{id:"histChart"});
  const gridSlot=h("div",{id:"histGrid"});
  const extraSlot=h("div",{class:"home-split empilha"});

  bento.append(hero,kpiWrap,finBarSlot,chartSlot,gridSlot,extraSlot);
  v.append(bento);

  const stat=(k,n,sub,pill)=>h("div",{class:"stat"},h("div",{class:"k"},h("span",null,k),pill||null),h("div",{class:"n"},n),h("div",{class:"s"},sub));
  const fmtCurto=val=>{
    const n=Number(val)||0;
    if(Math.abs(n)>=1e6)return "R$ "+(n/1e6).toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2})+" mi";
    if(Math.abs(n)>=1e3)return "R$ "+(n/1e3).toLocaleString("pt-BR",{minimumFractionDigits:1,maximumFractionDigits:1})+" mil";
    return fmtMoeda(n);
  };

  // Modal rico de detalhes ao clicar em qualquer card ou barra do gráfico
  async function abrirModalMedicao(num){
    document.querySelectorAll(".med-modal-bg").forEach(el=>el.remove());
    const bg=h("div",{class:"med-modal-bg"});
    const fechar=()=>{bg.remove();document.removeEventListener("keydown",onEsc);};
    const onEsc=e=>{if(e.key==="Escape"||!bg.isConnected)fechar();};
    document.addEventListener("keydown",onEsc);
    bg.addEventListener("click",e=>{if(e.target===bg)fechar();});

    const modal=h("div",{class:"med-modal",role:"dialog","aria-modal":"true"},
      h("div",{class:"med-modal-hd"},
        h("div",null,
          h("span",{class:"home-hero-tag"},`DETALHAMENTO DA ${num}ª MEDIÇÃO · CONTRATO 02 00393/2022`),
          h("h2",null,`Carregando ${num}ª Medição…`),
          h("div",{class:"sub"},"Buscando itens medidos no banco e arquivos físicos no OneDrive…")),
        h("button",{type:"button",class:"rt-modal-close","aria-label":"Fechar",onclick:fechar},"×")),
      h("div",{class:"med-modal-bd"},h("p",{class:"empty"},"Carregando informações…")));
    bg.append(modal);
    document.body.append(bg);

    try{
      const r=await fetch(`/api/sgm/medicao?num=${num}`);
      const d=await r.json();
      if(!document.body.contains(bg))return;
      if(!d.ok){
        modal.querySelector(".med-modal-bd").innerHTML="";
        modal.querySelector(".med-modal-bd").append(h("div",{class:"banner"},d.error||"Erro ao carregar medição."));
        return;
      }
      const md=d.medicao||{};
      const itens=d.itens||[];
      const dos=d.dossie&&!d.dossie.error?d.dossie:null;
      const aud=d.auditoria;
      const ymMed=ymAdd(cfg.mesBase||"2022-08",num-1);
      const isAprov=/aprov|pag/i.test(md.status||"");
      const pctAc=md.valor_global_pi?((md.valor_acumulado_pi/md.valor_global_pi)*100).toFixed(2)+"%":"—";
      const valPir=md.valor_mes_pi_r||(md.valor_mes_pi?md.valor_mes_pi*(md.fator_reajuste||1.225):0);

      modal.innerHTML="";
      modal.append(
        h("div",{class:"med-modal-hd"},
          h("div",null,
            h("div",{style:"display:flex;align-items:center;gap:8px;flex-wrap:wrap"},
              h("span",{class:"home-hero-tag"},`${num}ª MEDIÇÃO · ${md.mes_label||md.competencia||perDe(ymMed)}`),
              h("span",{class:"pill"+(isAprov?"":" mid")},md.status||"Registrada")),
            h("h2",null,`${num}ª Medição Parcial — ${md.mes_label||md.competencia||perDe(ymMed)}`),
            h("div",{class:"sub"},`${md.periodo_texto?md.periodo_texto+" · ":""}Arquivo: ${md.arquivo_origem||"—"}`)),
          h("button",{type:"button",class:"rt-modal-close","aria-label":"Fechar",onclick:fechar},"×")),
        h("div",{class:"med-modal-bd"},
          // 4 KPIs internos do modal
          h("div",{class:"med-modal-kpis"},
            h("div",{class:"med-modal-kpi"},h("span",null,"Valor da Medição (PI)"),h("b",null,fmtMoeda(md.valor_mes_pi))),
            h("div",{class:"med-modal-kpi"},h("span",null,"Valor c/ Reajuste (PI+R)"),h("b",null,fmtMoeda(valPir))),
            h("div",{class:"med-modal-kpi"},h("span",null,`Acumulado (${pctAc})`),h("b",null,fmtMoeda(md.valor_acumulado_pi))),
            h("div",{class:"med-modal-kpi"},h("span",null,"Saldo Contratual (PI)"),h("b",null,fmtMoeda(md.saldo_pi)))),
          // Alerta de auditoria (se houver)
          aud?h("div",{class:"note",style:aud.total_erros_criticos?"border-left-color:var(--err);background:var(--err-bg)":""},
            h("b",null,`Auditoria Automática (${aud.arquivo_nome}): `),
            `${aud.total_erros_criticos} erro(s) crítico(s) · ${aud.total_alertas} alerta(s) · ${aud.total_ok} OK.`):null,
          // Tabela de Produtos Medidos
          h("section",{class:"card",style:"box-shadow:none;border:1px solid var(--line)"},
            h("div",{class:"ch"},
              h("h3",null,`Produtos Medidos na ${num}ª Medição (${itens.length})`),
              h("span",{class:"tag"},`Total PI: ${fmtMoeda(md.valor_mes_pi)}`)),
            h("div",{class:"cb"},
              itens.length?h("div",{class:"tblwrap"},
                h("table",{class:"t"},
                  h("thead",null,h("tr",null,["Produto","Bloco","Descrição","Qtd.","Unid.","Unitário (PI)","Total Mês (PI)"].map(x=>h("th",null,x)))),
                  h("tbody",null,
                    itens.map(it=>h("tr",null,
                      h("td",{style:"font-weight:800;white-space:nowrap"},it.codigo||"—"),
                      h("td",{style:"white-space:nowrap"},it.bloco||"—"),
                      h("td",null,it.descricao||"—"),
                      h("td",{class:"num"},fmt2(it.qtd_mes)),
                      h("td",null,it.unidade||""),
                      h("td",{class:"num"},fmtMoeda(it.preco_unitario)),
                      h("td",{class:"num",style:"font-weight:800"},fmtMoeda(it.valor_mes_pi)))),
                    h("tr",{style:"background:var(--soft);font-weight:800"},
                      h("td",{colspan:6,style:"text-align:right"},"TOTAL DA MEDIÇÃO (PI)"),
                      h("td",{class:"num"},fmtMoeda(md.valor_mes_pi))))))
              :h("p",{class:"empty"},"Nenhum item medido registrado para esta competência."))),
          // Dossiê Físico no OneDrive
          h("section",{class:"card",style:"box-shadow:none;border:1px solid var(--line)"},
            h("div",{class:"ch"},
              h("h3",null,`Dossiê Físico no OneDrive (${num}ª)`),
              dos&&dos.resumo?h("span",{class:"pill"+(dos.resumo.faltantes?" mid":"")},`${dos.resumo.prontos||0} pronto(s) · ${dos.resumo.em_andamento||0} andamento · ${dos.resumo.faltantes||0} faltante(s)`):null),
            h("div",{class:"cb"},
              dos&&dos.produtos&&dos.produtos.length?h("div",{class:"tblwrap"},
                h("table",{class:"t"},
                  h("thead",null,h("tr",null,["Produto","DOCX","PDF","Situação no OneDrive"].map(x=>h("th",null,x)))),
                  h("tbody",null,dos.produtos.map(p=>{
                    const ok=p.status==="pronto"||p.status==="entregue";
                    const mid=p.status==="em_andamento"||p.status==="parcial";
                    return h("tr",null,
                      h("td",{style:"font-weight:700;white-space:nowrap"},p.codigo||p.nome||"—"),
                      h("td",{style:"text-align:center"},p.tem_docx?(p.docx_url?h("a",{href:p.docx_url,class:"btn small",style:"text-decoration:none;display:inline-block",title:"Baixar Word (.docx)"},"DOCX ⬇"):"✔"):"—"),
                      h("td",{style:"text-align:center"},p.tem_pdf?(p.pdf_url?h("a",{href:p.pdf_url,target:"_blank",class:"btn small primary",style:"text-decoration:none;display:inline-block",title:"Abrir PDF no navegador"},"Abrir PDF ↗"):"✔"):"—"),
                      h("td",null,h("span",{class:"pill"+(ok?"":mid?" mid":" bad")},p.status_label||p.status||"—")));
                  }))))
              :h("p",{class:"empty"},"Nenhum arquivo de dossiê detectado no OneDrive para esta competência.")))),
        h("div",{class:"med-modal-ft"},
          h("div",{style:"display:flex;gap:6px"},
            num>1?h("button",{class:"btn small",onclick:()=>abrirModalMedicao(num-1)},`‹ ${num-1}ª Medição`):null,
            num<ultimaNum?h("button",{class:"btn small",onclick:()=>abrirModalMedicao(num+1)},`${num+1}ª Medição ›`):null),
          h("div",{style:"display:flex;gap:8px"},
            h("button",{class:"btn small",onclick:fechar},"Fechar"),
            h("button",{class:"btn small primary",onclick:async()=>{fechar();await irMes(ymMed);irHome();}},`Abrir ${md.mes_label||perDe(ymMed)} no Elaborador →`))));
    }catch(e){
      if(!document.body.contains(bg))return;
      modal.querySelector(".med-modal-bd").innerHTML="";
      modal.querySelector(".med-modal-bd").append(h("div",{class:"banner"},"Erro ao consultar medição: "+(e.message||e)));
    }
  }

  fetch("/api/sgm/historico").then(r=>r.json()).then(data=>{
    if(cur.view!=="hist")return;
    if(!data.ok){
      kpiWrap.innerHTML="";
      kpiWrap.append(h("div",{class:"banner"},data.error||"Não foi possível conectar à base SGM-DNIT."));
      return;
    }

    const meds=data.medicoes||[];
    const ult=data.ultima_aprovada||{};
    const pend=data.medicao_pendente;
    ultimaNum=Math.max(0,...meds.map(x=>x.numero));
    const globalPI=Number(ult.valor_global_pi||28402298.31);
    const acumAprovPI=Number(ult.valor_acumulado_pi||0);
    const pendPI=Number(pend?.valor_mes_pi||0);
    const somaTodasPI=meds.reduce((a,x)=>a+(Number(x.valor_mes_pi)||0),0);
    const saldoAprovPI=Math.max(0,globalPI-acumAprovPI);
    const pctAprov=globalPI?((acumAprovPI/globalPI)*100):0;
    const pctPend=globalPI?((pendPI/globalPI)*100):0;
    const mediaMensal=meds.length?somaTodasPI/meds.length:0;

    // 1. 4 KPIs Executivos
    kpiWrap.innerHTML="";
    kpiWrap.append(
      stat("Valor Global do Contrato (PI)",fmtMoeda(globalPI),`Contrato 02 00393/2022 · 2ª Adequação vigente`,
        h("span",{class:"pill"},"100% teto")),
      stat("Total Medido Aprovado (PI)",fmtMoeda(acumAprovPI),`1ª a ${ult.numero||"—"}ª aprovadas · Média ${fmtCurto(mediaMensal)}/mês`,
        h("span",{class:"pill"},`${pctAprov.toFixed(2)}%`)),
      stat(`Total Geral Somado (1ª–${ultimaNum}ª)`,fmtMoeda(somaTodasPI),pend?`Inclui ${pend.numero}ª pendente (${fmtMoeda(pendPI)} PI)`:"Todas as medições aprovadas",
        h("span",{class:"pill mid"},`${((somaTodasPI/globalPI)*100).toFixed(2)}%`)),
      stat("Saldo Contratual Restante (PI)",fmtMoeda(saldoAprovPI),`Saldo de empenho: ${fmtMoeda(data.saldo_empenho)} · Prateleira: ${fmtCurto(data.total_prateleira_pi)}`,
        h("span",{class:"pill"+(data.saldo_empenho<=0?" bad":"")},data.saldo_empenho<=0?"Empenho zerado":"Saldo livre"))
    );

    // 2. Barra Visual de Execução do Contrato (Aprovado + Pendente + Saldo)
    finBarSlot.innerHTML="";
    finBarSlot.append(h("section",{class:"med-fin-bar"},
      h("div",{class:"med-fin-top"},
        h("div",null,
          h("div",{class:"rt"},"TERMÔMETRO FINANCEIRO DO CONTRATO"),
          h("h3",{style:"font-size:16px;font-weight:800;margin-top:2px"},"Execução Acumulada vs. Valor Global (PI)")),
        h("div",{class:"med-fin-nums"},
          h("span",null,"Aprovado: ",h("b",null,`${fmtMoeda(acumAprovPI)} (${pctAprov.toFixed(1)}%)`)),
          pend?h("span",null,`${pend.numero}ª Pendente: `,h("b",null,`${fmtMoeda(pendPI)} (+${pctPend.toFixed(1)}%)`)):null,
          h("span",null,"Saldo: ",h("b",null,fmtMoeda(saldoAprovPI))))),
      h("div",{class:"med-fin-track",title:`Aprovado ${pctAprov.toFixed(2)}% · Pendente ${pctPend.toFixed(2)}%`},
        h("div",{class:"med-fin-seg-aprov",style:`width:${Math.min(100,pctAprov)}%`}),
        h("div",{class:"med-fin-seg-pend",style:`width:${Math.min(100-pctAprov,pctPend)}%`})),
      h("div",{class:"med-fin-legend"},
        h("span",null,h("i",{style:"background:var(--accent)"}),`Medições Aprovadas (1ª a ${ult.numero||"—"}ª)`),
        pend?h("span",null,h("i",{style:"background:var(--warn)"}),`${pend.numero}ª Medição (${pend.status||"Em fechamento"})`):null,
        h("span",null,h("i",{style:"background:var(--line)"}),"Saldo Contratual a Medir"))));

    // 3. Gráfico Interativo de Evolução Mensal
    const maxVal=Math.max(1,...meds.map(x=>Number(x.valor_mes_pi)||0));
    chartSlot.innerHTML="";
    chartSlot.append(h("section",{class:"med-chart-card"},
      h("div",{class:"med-fin-top"},
        h("div",null,
          h("div",{class:"rt"},`CURVA DE FATURAMENTO MENSAL · ${meds.length} MEDIÇÕES`),
          h("h3",{style:"font-size:16px;font-weight:800;margin-top:2px"},"Evolução por Medição (clique em qualquer barra para abrir detalhes)")),
        h("span",{class:"tag"},`Pico: ${fmtMoeda(maxVal)}`)),
      h("div",{class:"med-chart"},
        meds.map(md=>{
          const val=Number(md.valor_mes_pi)||0;
          const hPct=Math.max(4,Math.round((val/maxVal)*100));
          const isPend=!/aprov|pag/i.test(md.status||"");
          const isSel=md.numero===nRelAtual;
          return h("div",{
            class:["med-bar-col",isPend?"is-pend":"",isSel?"is-sel":""].filter(Boolean).join(" "),
            title:`${md.numero}ª Medição (${md.mes_label||md.competencia}) — ${fmtMoeda(val)} PI · Clique para detalhes`,
            onclick:()=>abrirModalMedicao(md.numero)
          },
            h("div",{class:"med-bar-fill",style:`height:${hPct}%`}),
            h("span",{class:"med-bar-lbl"},String(md.numero)));
        }))));

    // 4. Grade Visual de Cards Clicáveis (com filtro por Ano e Busca)
    const anos=[...new Set(meds.map(x=>{
      const mY=String(x.competencia||x.mes_label||"").match(/20\d{2}/);
      return mY?mY[0]:"Outros";
    }))].sort((a,b)=>b.localeCompare(a));

    let filtroAno="TODOS", filtroTxt="";
    const cardsContainer=h("div",{class:"med-cards-grid"});
    const countTag=h("span",{class:"tag"});

    function renderCards(){
      const lista=[...meds].reverse().filter(md=>{
        if(filtroAno!=="TODOS"){
          const txtY=String(md.competencia||md.mes_label||"");
          if(!txtY.includes(filtroAno))return false;
        }
        if(filtroTxt){
          const q=filtroTxt.toLowerCase();
          const hay=`${md.numero} ${md.mes_label||""} ${md.competencia||""} ${md.status||""}`.toLowerCase();
          if(!hay.includes(q))return false;
        }
        return true;
      });
      const somaFiltro=lista.reduce((a,x)=>a+(Number(x.valor_mes_pi)||0),0);
      countTag.textContent=`${lista.length} medição(ões) · Soma: ${fmtMoeda(somaFiltro)}`;
      cardsContainer.innerHTML="";
      if(!lista.length){
        cardsContainer.append(h("p",{class:"empty"},"Nenhuma medição encontrada para este filtro."));
        return;
      }
      for(const md of lista){
        const val=Number(md.valor_mes_pi)||0;
        const ac=Number(md.valor_acumulado_pi)||0;
        const pct=globalPI?Math.min(100,(ac/globalPI)*100):0;
        const isAprov=/aprov|pag/i.test(md.status||"");
        const isAtual=md.numero===nRelAtual;
        cardsContainer.append(h("button",{
          type:"button",
          class:"med-card"+(isAtual?" is-atual":""),
          onclick:()=>abrirModalMedicao(md.numero)
        },
          h("div",{class:"med-card-top"},
            h("span",{class:"med-card-num"},`${md.numero}ª MEDIÇÃO`),
            h("span",{class:"pill"+(isAprov?"":" mid")},md.status||"Registrada")),
          h("div",{class:"med-card-comp"},md.mes_label||md.competencia||`Medição ${md.numero}ª`),
          h("div",{class:"med-card-val"},fmtMoeda(val)),
          h("div",{class:"med-card-sub"},`Acumulado: ${fmtCurto(ac)} (${pct.toFixed(1)}%) · ${md.qtd_itens_medidos||0} prod.`),
          h("div",{class:"med-card-bar"},h("i",{style:`width:${pct.toFixed(1)}%`})),
          h("div",{class:"med-card-ft"},
            h("span",null,`Saldo: ${fmtCurto(md.saldo_pi)}`),
            h("b",null,"Ver detalhes →"))));
      }
    }

    const pillsWrap=h("div",{class:"med-pills"});
    const drawPills=()=>{
      pillsWrap.innerHTML="";
      for(const an of ["TODOS",...anos]){
        pillsWrap.append(h("button",{
          type:"button",class:"med-pill-btn","aria-pressed":String(filtroAno===an),
          onclick:()=>{filtroAno=an;drawPills();renderCards();}
        },an==="TODOS"?`Todas (${meds.length})`:an));
      }
    };
    const searchInp=h("input",{type:"text",class:"med-search",placeholder:"Buscar nº ou mês (ex: 46, Jun)..."});
    searchInp.addEventListener("input",()=>{filtroTxt=searchInp.value.trim();renderCards();});

    drawPills();
    renderCards();

    gridSlot.innerHTML="";
    gridSlot.append(h("section",{class:"home-bento-sec"},
      h("div",{class:"home-sec-hd"},
        h("div",null,
          h("div",{class:"rt"},"EXPLORADOR DE MEDIÇÕES"),
          h("h2",null,"Todas as Medições do Contrato"),
          h("div",{class:"sub"},"Clique em qualquer card para abrir os produtos medidos, valores PI/PI+R e arquivos no OneDrive.")),
        countTag),
      h("div",{class:"med-filters"},pillsWrap,searchInp),
      cardsContainer));

    // 5. Linha Inferior: Notas de Empenho + Prateleira
    extraSlot.innerHTML="";
    extraSlot.append(
      h("section",{class:"card"},
        h("div",{class:"ch"},h("h3",null,"Notas de Empenho (Contrato 393/2022)"),h("span",{class:"tag"},`${(data.empenhos||[]).length} registro(s)`)),
        h("div",{class:"cb"},
          (data.empenhos||[]).length?h("div",{class:"tblwrap"},
            h("table",{class:"t"},
              h("thead",null,h("tr",null,["NE","Exercício","Empenhado","Utilizado","Saldo","Status"].map(x=>h("th",null,x)))),
              h("tbody",null,data.empenhos.map(e=>h("tr",null,
                h("td",{style:"font-weight:700"},e.numero_ne||"—"),
                h("td",null,String(e.exercicio||"—")),
                h("td",{class:"num"},fmtMoeda(e.valor_empenhado)),
                h("td",{class:"num"},fmtMoeda(e.valor_utilizado)),
                h("td",{class:"num",style:"font-weight:700"},fmtMoeda(e.saldo_disponivel)),
                h("td",null,h("span",{class:"pill"+((e.saldo_disponivel||0)<=0?" bad":"")},e.status||"—")))))))
          :h("p",{class:"empty"},"Nenhum empenho cadastrado."))),
      h("section",{class:"card"},
        h("div",{class:"ch"},h("h3",null,"Serviços na Prateleira"),h("span",{class:"tag"},`${(data.prateleira||[]).length} item(ns)`)),
        h("div",{class:"cb"},
          (data.prateleira||[]).length?h("div",{class:"tblwrap"},
            h("table",{class:"t"},
              h("thead",null,h("tr",null,["Comp.","Produto","Descrição","Valor PI","Prioridade"].map(x=>h("th",null,x)))),
              h("tbody",null,data.prateleira.map(p=>h("tr",null,
                h("td",{style:"white-space:nowrap"},p.competencia||"—"),
                h("td",{style:"font-weight:700;white-space:nowrap"},p.produto_codigo||"—"),
                h("td",null,p.descricao||"—"),
                h("td",{class:"num"},fmtMoeda(p.valor_pi)),
                h("td",null,h("span",{class:"pill mid"},p.prioridade||p.status||"—")))))))
          :h("p",{class:"empty"},"Nenhum serviço na prateleira."))));
  }).catch(e=>{
    kpiWrap.innerHTML="";
    kpiWrap.append(h("div",{class:"banner"},"Erro ao carregar histórico do SGM-DNIT: "+(e.message||e)));
  });
}

