/* ============ Render: Home (Painel Geral Sincronizado) ============ */
async function exportarProdDireto(prod,fmt){
  await flushSave();
  cur.prod=prod;
  LS.set("rt.prod",prod);
  await carregarRel();
  await exportar(fmt);
}

async function inicializarTodosMesAnterior(){
  if(!DB){toast("Armazenamento ainda não disponível.");return;}
  await flushSave();
  let criados=0;
  for(const p of ORDEM){
    try{
      const atual=await DB.doc(`relatorios/${p}_${cur.ym}`).get();
      if(atual.exists)continue;
      const ant=await ultimoAnterior(p,cur.ym);
      if(!ant)continue;
      const novoRel={
        prod:p,ym:cur.ym,
        sec:montarCopia(ant.data,ant.ym,cur.ym,false),
        inc:ant.data.inc??null,paginas:"",origem:ant.ym,
        atualizadoEm:new Date().toISOString()
      };
      await DB.doc(`relatorios/${p}_${cur.ym}`).set(clonar(novoRel));
      criados++;
    }catch(e){console.warn(e);}
  }
  await carregarRel();
  render();
  toast(criados?`${criados} relatório(s) de ${MESES[ymParts(cur.ym).m-1]}/${ymParts(cur.ym).y} inicializados a partir do mês anterior!`:"Todos os produtos possíveis deste mês já estavam inicializados.");
}


function renderHome(v){
  const {y,m}=ymParts(cur.ym);
  const mesNome=MESES[m-1];
  const nRel=numRel(cur.ym);
  let profNome="Matheus Nascimento Rosa";
  try{const pr=JSON.parse(localStorage.getItem("rt.user.profile")||"null");if(pr&&pr.nome)profNome=pr.nome;}catch{}

  const bento=h("div",{class:"home-bento"});
  const progTxtEl=h("span",{id:"heroProgTxt"},"Calculando progresso…");
  const progPctEl=h("span",{id:"heroProgPct"},"0%");
  const progBarFill=h("i",{style:"width:0%"});

  // 1. LINHA SUPERIOR: Hero de largura total (100%) + 4 cards de KPI abaixo lado a lado
  const hero=h("section",{class:"home-hero"},
    h("div",{class:"home-hero-main"},
      h("div",{class:"home-hero-info"},
        h("div",{class:"home-hero-top"},
          h("span",{class:"home-hero-tag"},`PAINEL DE CONTROLE · ${nRel}º RELATÓRIO · ${mesNome}/${y}`)),
        h("h1",null,`Visão Geral — ${mesNome[0]+mesNome.slice(1).toLowerCase()} de ${y}`),
        h("p",null,`Contrato ${cfg.contratoSup||"02 00393/2022"} · ${cfg.sigla||"Consórcio Magna-Enecon"} · Resp.: ${profNome}`)),
      h("div",{class:"home-hero-actions"},
        h("button",{class:"btn primary",onclick:()=>irGerenciador()},"🟩 Abrir Gerenciador Geral (GitHub)"),
        h("button",{class:"btn",onclick:()=>sincronizarTudoOneDrive()},"Sincronizar Tudo do OneDrive"),
        h("button",{class:"btn",onclick:()=>window.abrirConectorSEI&&window.abrirConectorSEI({ym:cur.ym})},"Buscar no SEI"),
        h("button",{class:"btn",onclick:()=>inicializarTodosMesAnterior()},"Inicializar mês p/ todos os RTs"),
        h("button",{class:"btn",onclick:()=>{cur.view="comuns";LS.set("rt.view","comuns");render();}},"Áreas comuns"),
        h("button",{class:"btn",onclick:()=>{cur.view="cad";LS.set("rt.view","cad");render();}},"Cadastro de contratos"))),
    h("div",{class:"home-hero-prog"},
      h("div",{class:"home-hero-prog-top"},progTxtEl,progPctEl),
      h("div",{class:"home-hero-bar"},progBarFill)));

  const kpiWrap=h("div",{class:"home-kpi-grid"});

  // 1.5 BLOCO MEDIÇÃO DO MÊS (Ponte SGM-DNIT: valor medido, acumulado, saldo, auditoria e dossiê físico OneDrive)
  const sgmSlot=h("div",{id:"homeSgmSlot"});

  // 2. BLOCO CENTRAL BENTO: Matriz 4x2 dos 8 Produtos Encaixados
  const prodGrid=h("div",{class:"home-pgrid"},h("p",{class:"empty"},"Sincronizando status dos 8 produtos…"));
  const prodBlock=h("section",{class:"home-bento-sec"},
    h("div",{class:"home-sec-hd"},
      h("div",null,
        h("div",{class:"rt"},`8 PRODUTOS MENSAIS · ${nRel}º RELATÓRIO (${mesNome}/${y})`),
        h("h2",null,"Matriz de Produtos da Competência"),
        h("div",{class:"sub"},"Grade 4×2 sincronizada — clique em Abrir para editar ou baixe Word/PDF direto do bloco."))),
    prodGrid);

  // 3. LINHA INFERIOR BENTO: Insumos (5 cols) + Contratos (7 cols)
  const splitWrap=h("div",{class:"home-split"});

  bento.append(hero,kpiWrap,sgmSlot,prodBlock,splitWrap);
  v.append(bento);

  // Busca dados financeiros da medição e dossiê OneDrive do SGM-DNIT para este mês
  fetch(`/api/sgm/medicao?num=${nRel}`).then(r=>r.ok?r.json():null).then(sgm=>{
    if(!sgm||!sgm.ok||cur.view!=="home"||numRel(cur.ym)!==nRel)return;
    const m=sgm.medicao;
    const dos=sgm.dossie&&!sgm.dossie.error?sgm.dossie:null;
    const aud=sgm.auditoria;
    if(!m&&!dos)return;
    const pillSt=m?(String(m.status||"").toLowerCase().includes("aprov")||String(m.status||"").toLowerCase().includes("pag")?"pill":"pill mid"):"pill mid";
    const itensResumo=m
      ? `${fmtMoeda(m.valor_mes_pi)} no mês (PI) · Acumulado ${fmtMoeda(m.valor_acumulado_pi)} (${m.valor_global_pi?((m.valor_acumulado_pi/m.valor_global_pi)*100).toFixed(1)+"%":""}) · ${m.qtd_itens_medidos||sgm.itens?.length||0} produto(s) medido(s)`
      : "Medição ainda não lançada no histórico oficial do contrato.";
    const dosResumo=dos&&dos.resumo
      ? `OneDrive físico: ${dos.resumo.prontos||0} pronto(s) (.docx+.pdf), ${dos.resumo.em_andamento||0} em andamento, ${dos.resumo.faltantes||0} faltante(s)`
      : "";
    const audBadge=aud
      ? h("span",{class:"pill "+(aud.total_erros_criticos?"bad":aud.total_alertas?"mid":"")},
          aud.total_erros_criticos?`Auditoria: ${aud.total_erros_criticos} crítico(s) · ${aud.total_alertas} alerta(s)`:"Auditoria OK")
      : null;

    sgmSlot.innerHTML="";
    sgmSlot.append(h("section",{class:"card",style:"border-radius:18px"},
      h("div",{class:"ch",style:"padding:14px 18px;flex-wrap:wrap;gap:10px"},
        h("div",{style:"display:flex;align-items:center;gap:10px;flex-wrap:wrap"},
          h("span",{class:"home-pcode"},`${nRel}ª MEDIÇÃO · SGM-DNIT`),
          h("h3",null,m?`Medição ${m.numero}ª (${m.mes_label||m.competencia})`:`Dossiê da ${nRel}ª Medição`),
          m?h("span",{class:pillSt},m.status||"Registrada"):null,
          audBadge),
        h("button",{class:"btn small primary",onclick:()=>irHistorico()},"Ver Histórico de Medições →")),
      h("div",{class:"cb",style:"padding:0 18px 14px;gap:6px"},
        h("div",{style:"font-size:13.5px;font-weight:600;color:var(--ink)"},itensResumo),
        dosResumo?h("div",{class:"hint"},dosResumo):null)));
  }).catch(()=>{});

  // Compute live synchronized metrics
  (async()=>{
    const ymSnap=cur.ym;
    const savedMap={};
    if(DB){
      try{
        const q=await DB.collection("relatorios").get();
        for(const d of q.docs){
          if(d.id)savedMap[d.id]=d.data();
        }
      }catch(e){console.warn(e);}
    }
    if(cur.view!=="home"||cur.ym!==ymSnap)return;

    let salvosNoMes=0, prontosSemErro=0, totalErrosMes=0, totalAvisosMes=0, totalImgsMes=0;
    const cards=[];

    for(const p of ORDEM){
      const P=PROD[p];
      const key=`${p}_${ymSnap}`;
      const salvo=savedMap[key]||null;
      const rObj=salvo
        ? {...salvo,prod:p,ym:ymSnap}
        : (rel&&rel.prod===p&&rel.ym===ymSnap ? rel : {prod:p,ym:ymSnap,sec:{},inc:null,paginas:""});
      if(salvo)salvosNoMes++;

      const checks=verificar(rObj);
      const erros=checks.filter(x=>x.nivel==="erro").length;
      const avisos=checks.length-erros;
      const nContratos=incluidos(rObj).length;
      const nImgs=contarImagensRel(rObj);
      totalErrosMes+=erros;
      totalAvisosMes+=avisos;
      totalImgsMes+=nImgs;

      let ultAnt=null;
      for(let i=1;i<=12;i++){
        const a=ymAdd(ymSnap,-i);
        if(savedMap[`${p}_${a}`]){ultAnt=a;break;}
      }

      let pillCls="pill mid", pillTxt="Não salvo", pctBar=salvo?70:15;
      if(salvo&&erros===0){
        prontosSemErro++;
        pillCls="pill";
        pillTxt=avisos===0?"100% pronto":`Pronto (${avisos} av.)`;
        pctBar=avisos===0?100:88;
      }else if(salvo&&erros>0){
        pillCls="pill bad";
        pillTxt=`${erros} erro(s)`;
        pctBar=55;
      }else if(!salvo&&erros===0){
        pillTxt="Automático";
        pctBar=35;
      }

      const dtStr=salvo&&salvo.atualizadoEm
        ? "Salvo "+new Date(salvo.atualizadoEm).toLocaleDateString("pt-BR",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"})
        : (ultAnt?`Base: ${perDe(ultAnt)}`:"Sem rascunho");

      cards.push(h("article",{class:"home-pcard"},
        h("div",{class:"home-pcard-top"},
          h("span",{class:"home-pcode"},`RT-${p}`),
          h("span",{class:pillCls},pillTxt)),
        h("div",{class:"home-pname",title:P.nome},P.nome),
        h("div",{class:"home-pdesc",title:P.titulo},P.titulo),
        h("div",{class:"home-pmetrics"},
          h("div",{class:"home-pm"},h("span",null,"Contratos"),h("b",null,String(nContratos))),
          h("div",{class:"home-pm"},h("span",null,"Fig./Tab."),h("b",null,String(nImgs))),
          h("div",{class:"home-pm"},h("span",null,"Revisão"),h("b",{style:erros?"color:var(--err)":avisos?"color:var(--warn)":"color:var(--ok)"},erros?`${erros} erro(s)`:`${avisos} av.`))),
        h("div",{class:"home-pbar"},h("i",{style:`width:${pctBar}%`})),
        h("div",{class:"home-pfoot"},
          h("span",{class:"home-pmeta",title:dtStr},dtStr),
          h("div",{class:"home-pbtns"},
            h("button",{class:"btn small",title:"Baixar Word (.docx)",onclick:()=>exportarProdDireto(p,"docx")},"Word"),
            h("button",{class:"btn small",title:"Baixar PDF",onclick:()=>exportarProdDireto(p,"pdf")},"PDF"),
            h("button",{class:"btn small primary",onclick:()=>irProd(p)},"Abrir")))));
    }

    const pctMes=Math.round((salvosNoMes/ORDEM.length)*100);
    progTxtEl.textContent=`${salvosNoMes} de ${ORDEM.length} relatórios salvos em ${mesNome.toLowerCase()}/${y}`;
    progPctEl.textContent=`${pctMes}%`;
    progBarFill.style.width=`${Math.max(6,pctMes)}%`;

    const iniMes=`${ymSnap}-01`;
    const ctsAtivos=sortContratos(contratos);
    const extTotalMalha=ctsAtivos.reduce((a,c)=>a+(extensao(c)||0),0);
    const ctsVencidos=ctsAtivos.filter(c=>c.termino&&c.termino<iniMes);

    const F=finPara(ymSnap);
    const temMalha=!!(comuns.lote?.malha?.imagens?.length);
    const temArtSup=!!(comuns.lote?.art?.imagens?.length);
    const ctsComMapa=ctsAtivos.filter(c=>comuns.contratos?.[c.id]?.mapa?.imagens?.length).length;
    const temFin=!!(F&&Object.values(F.itens||{}).some(it=>it.fin||it.emp));
    const temCk02=!!(F&&Object.values(F.itens||{}).some(it=>it.aval||it.geral||it.dren||it.amb));
    const temCurvaPluv=!!(F&&Object.values(F.itens||{}).some(it=>it.curva||it.pluv));
    const insumosOk=[temMalha,temArtSup,ctsComMapa===ctsAtivos.length&&ctsAtivos.length>0,temFin,temCk02,temCurvaPluv].filter(Boolean).length;

    const stat=(k,n,sub,pill)=>h("div",{class:"stat"},h("div",{class:"k"},h("span",null,k),pill||null),h("div",{class:"n"},n),h("div",{class:"s"},sub));
    kpiWrap.innerHTML="";
    kpiWrap.append(
      stat("Relatórios no Mês",`${salvosNoMes} / ${ORDEM.length}`,`${prontosSemErro} pronto(s) sem erros em ${mesNome.toLowerCase()}/${y}`,
        h("span",{class:"pill"+(salvosNoMes===ORDEM.length?"":salvosNoMes>0?" mid":" bad")},`${pctMes}% salvos`)),
      stat("Verificação Geral",String(totalErrosMes+totalAvisosMes),`${totalErrosMes} erro(s) · ${totalAvisosMes} aviso(s) nos 8 RTs`,
        h("span",{class:"pill"+(totalErrosMes?" bad":totalAvisosMes?" mid":"")},totalErrosMes?`${totalErrosMes} erro(s)`:"0 erros")),
      stat("Contratos Supervisionados",String(ctsAtivos.length),`${fmt2(extTotalMalha)} km somados na BR-230/PA`,
        h("span",{class:"pill"+(ctsVencidos.length?" bad":"")},ctsVencidos.length?`${ctsVencidos.length} vencido(s)`:"vigentes")),
      stat("Insumos & Áreas Comuns",`${insumosOk} / 6`,`${totalImgsMes} figura(s)/tabela(s) nos relatórios do mês`,
        h("span",{class:"pill"+(insumosOk===6?"":insumosOk>=3?" mid":" bad")},insumosOk===6?"completo":"ver pendências"))
    );

    prodGrid.innerHTML="";
    prodGrid.append(...cards);

    // Bottom Left: Checklist de Insumos Compartilhados
    const irCom=()=>{cur.view="comuns";LS.set("rt.view","comuns");render();};
    const ckRow=(ok,tit,sub)=>h("button",{class:"home-ckitem",onclick:irCom},
      h("div",{class:"home-ck-l"},
        h("span",{class:"home-ck-dot "+(ok?"ok":"warn")}),
        h("div",null,h("div",{class:"home-ck-title"},tit),h("div",{class:"home-ck-sub"},sub))),
      h("span",{class:"pill"+(ok?"":" mid")},ok?"OK":"Configurar →"));

    const cardInsumos=h("section",{class:"card"},
      h("div",{class:"ch"},h("h3",null,"Insumos Compartilhados (Áreas Comuns)"),h("span",{class:"tag"},`${mesNome}/${y}`)),
      h("div",{class:"cb"},
        h("p",{class:"hint",style:"margin:0"},"Estes itens alimentam vários produtos ao mesmo tempo. Clique para abrir Áreas Comuns:"),
        h("div",{class:"home-cklist"},
          ckRow(temMalha,"Mapa da Malha Referencial (Lote Único)","Usado no RT-01, RT-08A e RT-08B"),
          ckRow(temArtSup,"ART de Obra da Supervisora","Usada na abertura do RT-01"),
          ckRow(ctsComMapa===ctsAtivos.length&&ctsAtivos.length>0,"Mapas de Localização por Contrato",`${ctsComMapa} de ${ctsAtivos.length} contratos com mapa anexado`),
          ckRow(temFin,"Planilhas Financeiras (HM, Empenhos e Quadros)","Alimentam RT-01, RT-02 e RT-06"),
          ckRow(temCk02,"Fichas de Avaliação & Check Lists (RT-02)",temCk02?`Importado (${perDe(F.ym||ymSnap)})`:"Não importado para o período"),
          ckRow(temCurvaPluv,"Curva S & Pluviômetro das Construtoras (RT-02)",temCurvaPluv?"PDFs de medição importados":"Aguardando PDFs das medições"))));

    // Bottom Right: Carteira de Contratos Supervisionados
    const cardContratos=h("section",{class:"card"},
      h("div",{class:"ch"},
        h("h3",null,"Carteira de Contratos Supervisionados"),
        h("button",{class:"btn small",onclick:()=>{cur.view="cad";LS.set("rt.view","cad");render();}},"Gerenciar Cadastro →")),
      h("div",{class:"cb"},
        ctsAtivos.length?h("div",{class:"tblwrap"},
          h("table",{class:"t"},
            h("thead",null,h("tr",null,["Contrato","Construtora","Trecho (km)","Ext.","Produtos","Vigência no Mês"].map(x=>h("th",null,x)))),
            h("tbody",null,ctsAtivos.map(c=>{
              const venc=c.termino&&c.termino<iniMes;
              return h("tr",{style:"cursor:pointer",title:"Clique para abrir no Cadastro",onclick:()=>irAviso({view:"cad",id:c.id})},
                h("td",{style:"font-weight:700;white-space:nowrap"},c.numero),
                h("td",null,(c.empresa||"").split(" ").slice(0,2).join(" ")),
                h("td",{class:"num",style:"white-space:nowrap"},`${fmt2(c.kmIni)} – ${fmt2(c.kmFim)}`),
                h("td",{class:"num"},`${fmt2(extensao(c))} km`),
                h("td",null,h("div",{class:"chips"},(c.produtos||[]).map(p=>h("span",{class:"tag",style:"font-size:10.5px;padding:1px 6px"},"RT-"+p)))),
                h("td",null,h("span",{class:"pill"+(venc?" bad":"")},venc?`Vencido (${fmtData(c.termino)})`:(c.termino?`Até ${fmtData(c.termino)}`:"Sem data"))));
            }))))
        :h("p",{class:"empty"},"Nenhum contrato cadastrado.")));

    splitWrap.innerHTML="";
    splitWrap.append(cardInsumos,cardContratos);
  })();
}

