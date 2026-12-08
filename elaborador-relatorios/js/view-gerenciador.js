/* ============ Render: Gerenciador de Relatórios (Estilo GitHub Contributions + Matriz de Produtos + Catálogo) ============ */
function renderGerenciador(v){
  const bento=h("div",{class:"home-bento"});
  let state=null;
  let anoHeat=new Date().getFullYear();
  let filtroProdHeat="ALL";
  let diaSelecionado=null;
  let filtroGrupoMat="RECORRENTES"; // RECORRENTES | ESPECIAIS | TODOS
  let filtroAnoMat="ALL";
  let buscaArq="";
  let filtroProdCat="ALL";
  let explorador=null; // controles do explorador, montados uma vez só para a busca não perder o foco
  let fecharModal=null;

  const MESES_CURTOS=["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];
  const DIAS_SEMANA=["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"];
  const PRODUTOS_DO_APP=["01","02","05A","05B","06","07","08A","08B"];
  const POR_VEZ=60; // arquivos mostrados de cada vez no detalhe de um dia
  const PASTA_RELATORIOS="%USERPROFILE%\\OneDrive\\COORDENAÇÃO ALTAMIRA\\2 - ENGENHARIA\\09 - RELATÓRIO MENSAL - ATM";

  const stat=(k,n,sub,pill)=>h("div",{class:"stat"},h("div",{class:"k"},h("span",null,k),pill||null),h("div",{class:"n"},n),h("div",{class:"s"},sub));
  const semAcento=t=>String(t||"").normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase();
  const doisDigitos=n=>String(n).padStart(2,"0");

  /* O servidor manda cada arquivo uma única vez; aqui são montados os índices por dia e por competência */
  function preparar(d){
    const porDia=new Map(),porCelula=new Map();
    const juntar=(mapa,chave,item)=>{const lista=mapa.get(chave);if(lista)lista.push(item);else mapa.set(chave,[item]);};
    const arquivos=d.arquivos||[];
    for(const it of arquivos){
      it.url=it.id?`/api/onedrive/file?id=${it.id}`:"";
      it.inline_url=it.id?`${it.url}&inline=1`:"";
      it.folder=it.path?it.path.slice(0,Math.max(0,it.path.length-it.name.length-1)):"";
      const[data,hora=""]=String(it.mtime_br||"").split(" ");
      const[dd,mm,yy]=data.split("/");
      it.ordem=`${yy}-${mm}-${dd} ${hora}`;
      juntar(porDia,`${yy}-${mm}-${dd}`,it);
      if(it.ym)juntar(porCelula,`${it.prod}|${it.ym}`,it);
    }
    for(const r of d.rascunhos||[]){
      const quando=String(r.updated_at||"");
      juntar(porDia,r.day,{name:`Rascunho Salvo no Elaborador (RT-${r.prod} · ${r.ym})`,prod:r.prod,ext:"db",ym:r.ym,med:r.med,
        origem:"Banco Local do Elaborador RT",size_mb:0,mtime_br:quando.slice(0,16).replace("T"," "),url:"",inline_url:"",path:"",folder:""});
    }
    for(const lista of porCelula.values())lista.sort((a,b)=>(a.ext!=="pdf")-(b.ext!=="pdf")||a.name.localeCompare(b.name,"pt-BR"));
    d.porDia=porDia;d.porCelula=porCelula;
    d.recentes=[...arquivos].sort((a,b)=>b.ordem.localeCompare(a.ordem));
    return d;
  }
  const arquivosDa=(prod,ym)=>state.porCelula.get(`${prod}|${ym}`)||[];
  const itensDoDia=iso=>{
    const lista=state.porDia.get(iso)||[];
    return filtroProdHeat==="ALL"?lista:lista.filter(it=>it.prod===filtroProdHeat);
  };

  async function abrirNoWindows(caminho){
    if(!caminho)return;
    try{
      const r=await fetch("/api/gerenciador/open",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({path:caminho})});
      const d=await r.json();
      if(d.ok)toast("Aberto no Windows: "+caminho.split(/[\\/]/).pop());
      else toast("Não foi possível abrir: "+(d.error||"erro"),"err");
    }catch(e){
      toast("Erro ao abrir no Windows: "+(e.message||e),"err");
    }
  }
  async function abrirNoElaborador(ym,prod){fecharModal?.();await irMes(ym);await irProd(prod);}

  // Hero superior
  const btnReindexar=h("button",{type:"button",class:"btn primary",onclick:()=>carregarDados(true)},"↻ Reindexar Pastas Agora");
  const hero=h("section",{class:"home-hero"},
    h("div",{class:"home-hero-main"},
      h("div",{class:"home-hero-info"},
        h("div",{class:"home-hero-top"},
          h("span",{class:"home-hero-tag"},"GERENCIADOR DE RELATÓRIOS · GITHUB ACTIVITY & MATRIZ DE PRODUTOS · UL ALTAMIRA")),
        h("h1",null,"Gerenciador Geral de Relatórios Feitos"),
        h("p",null,"Mapeamento completo das pastas do OneDrive, Pacotes de Medição, Relatórios Semanais, Planilhas ICM e banco local — com gráfico diário de atividade estilo GitHub.")),
      h("div",{class:"home-hero-actions"},
        btnReindexar,
        h("button",{type:"button",class:"btn",onclick:()=>abrirNoWindows(PASTA_RELATORIOS)},"📂 Abrir Pasta Relatórios Mensais"),
        h("button",{type:"button",class:"btn",onclick:()=>abrirNoWindows(PASTA_RELATORIOS+"\\RELÁTORIOS PRONTOS PARA ENTREGA")},"📦 Abrir Prontos p/ Entrega"),
        h("button",{type:"button",class:"btn",onclick:()=>irHome()},"← Painel do Mês"))));

  const kpiWrap=h("div",{class:"home-kpi-grid"},h("p",{class:"empty"},"Vasculhando pastas de relatórios no OneDrive e disco local…"));
  const ghHeatSlot=h("div",{id:"gerHeatSlot"});
  const catSlot=h("div",{id:"gerCatSlot"});
  const matSlot=h("div",{id:"gerMatSlot"});
  const feedSlot=h("div",{id:"gerFeedSlot"});

  bento.append(hero,kpiWrap,ghHeatSlot,catSlot,matSlot,feedSlot);
  v.append(bento);

  function nivelGithub(cnt){
    if(!cnt||cnt<=0)return 0;
    if(cnt===1)return 1;
    if(cnt<=3)return 2;
    if(cnt<=7)return 3;
    return 4;
  }

  function renderHeatmapGithub(){
    ghHeatSlot.innerHTML="";
    if(!state)return;

    const anos=state.kpis?.anos_ativos?.length?state.kpis.anos_ativos:[new Date().getFullYear()];
    if(!anos.includes(anoHeat))anoHeat=anos[anos.length-1];

    // Uma coluna por semana (Dom a Sáb); um ano ocupa 53 ou 54 colunas
    const dtFim=new Date(anoHeat,11,31);
    const cursor=new Date(anoHeat,0,1-new Date(anoHeat,0,1).getDay());
    const celulas=[h("span"),...DIAS_SEMANA.map((d,i)=>h("span",{class:"gh-dow"},i%2===1?d:""))];
    let semanas=0,ultimoMes=-1,totalNoAno=0,diasAtivosAno=0,maiorDia={day:"",count:0};

    while(cursor<=dtFim){
      const rotulo=h("span",{class:"gh-month-lbl"});
      const dias=[];
      for(let d=0;d<7;d++){
        const y=cursor.getFullYear(),m=cursor.getMonth(),dia=cursor.getDate();
        if(y!==anoHeat)dias.push(h("span",{class:"gh-day-cell is-out"}));
        else{
          const iso=`${y}-${doisDigitos(m+1)}-${doisDigitos(dia)}`,br=`${doisDigitos(dia)}/${doisDigitos(m+1)}/${y}`;
          const cnt=itensDoDia(iso).length;
          if(cnt){totalNoAno+=cnt;diasAtivosAno++;if(cnt>maiorDia.count)maiorDia={day:br,count:cnt};}
          if(dia<=7&&m!==ultimoMes&&!rotulo.textContent){rotulo.textContent=MESES_CURTOS[m];ultimoMes=m;}
          const tip=cnt?`${cnt} relatório(s)/arquivo(s) em ${br} — clique para ver`:`Nenhuma entrega registrada em ${br}`;
          dias.push(h("button",{type:"button",class:`gh-day-cell lvl-${nivelGithub(cnt)}${diaSelecionado===iso?" is-sel":""}`,title:tip,"aria-label":tip,"data-dia":iso}));
        }
        cursor.setDate(cursor.getDate()+1);
      }
      celulas.push(rotulo,...dias);
      semanas++;
    }

    const detalhe=h("div");
    const grade=h("div",{class:"gh-grid",style:`--semanas:${semanas}`,onclick:e=>{
      const b=e.target.closest("button[data-dia]");if(!b)return;
      diaSelecionado=diaSelecionado===b.dataset.dia?null:b.dataset.dia;
      marcarDia();
    }},celulas);
    // troca só a marcação e o detalhe, sem redesenhar o calendário inteiro
    const marcarDia=()=>{
      grade.querySelector(".is-sel")?.classList.remove("is-sel");
      if(diaSelecionado)grade.querySelector(`[data-dia="${diaSelecionado}"]`)?.classList.add("is-sel");
      detalhe.replaceChildren(...detalheDoDia(()=>{diaSelecionado=null;marcarDia();}));
    };
    marcarDia();

    const prodSelect=h("select",{class:"gh-prod-select","aria-label":"Filtrar produto no gráfico de dias",onchange:e=>{filtroProdHeat=e.target.value;diaSelecionado=null;renderHeatmapGithub();}},
      h("option",{value:"ALL",selected:filtroProdHeat==="ALL"},"Todos os Tipos de Relatório"),
      (state.catalogo||[]).map(c=>h("option",{value:c.code,selected:filtroProdHeat===c.code},`${c.label} — ${c.nome} (${c.total_arquivos})`)));

    const anoBtns=anos.map(y=>
      h("button",{type:"button",class:"med-pill-btn","aria-pressed":String(y===anoHeat),onclick:()=>{anoHeat=y;diaSelecionado=null;renderHeatmapGithub();}},String(y)));

    ghHeatSlot.append(h("section",{class:"home-bento-sec"},
      h("div",{class:"home-sec-hd"},
        h("div",null,
          h("div",{class:"rt"},`MAPA DE ATIVIDADE DIÁRIA (ESTILO GITHUB) · ${anoHeat}`),
          h("h2",null,`${totalNoAno} relatórios e arquivos registrados em ${anoHeat} (${diasAtivosAno} dias de produção)`),
          h("div",{class:"sub"},"Cada quadradinho representa um dia do ano. Quanto mais forte a cor, mais relatórios foram gerados ou atualizados naquele dia. Clique em qualquer dia para inspecionar e abrir os arquivos.")),
        h("div",{class:"gh-filtros"},
          prodSelect,
          h("div",{class:"med-pills"},anoBtns))),
      h("div",{class:"gh-cal-wrap"},
        grade,
        h("div",{class:"gh-cal-footer"},
          h("span",{class:"hint"},maiorDia.count?`Pico em ${anoHeat}: ${maiorDia.day} (${maiorDia.count} relatórios no mesmo dia)`:`Nenhum registro em ${anoHeat} com esse filtro.`),
          h("div",{class:"gh-legend"},
            h("span",null,"Menos"),
            [0,1,2,3,4].map(n=>h("i",{class:`gh-day-cell lvl-${n}`})),
            h("span",null,"Mais")))),
      detalhe));
  }

  /* Detalhe do dia clicado (estilo GitHub Contribution Activity abaixo do calendário) */
  function detalheDoDia(fechar){
    if(!diaSelecionado)return[];
    const itens=itensDoDia(diaSelecionado);
    if(!itens.length)return[];
    const[yy,mm,dd]=diaSelecionado.split("-");
    const lista=h("div",{class:"gh-day-items"});
    let mostrados=0;
    const mais=h("button",{type:"button",class:"btn small",onclick:()=>mostrar()});
    const mostrar=()=>{
      lista.append(...itens.slice(mostrados,mostrados+POR_VEZ).map(renderLinhaArquivo));
      mostrados=Math.min(itens.length,mostrados+POR_VEZ);
      mais.hidden=mostrados>=itens.length;
      mais.textContent=`Mostrar mais ${Math.min(POR_VEZ,itens.length-mostrados)} de ${itens.length-mostrados} restantes`;
    };
    mostrar();
    return[h("div",{class:"gh-day-drawer"},
      h("div",{class:"gh-day-drawer-hd"},
        h("div",null,
          h("span",{class:"home-pcode"},`ATIVIDADE DO DIA · ${dd}/${mm}/${yy}`),
          h("b",{style:"margin-left:10px;font-size:14px"},`${itens.length} arquivo(s) de relatório criado(s) ou atualizado(s) neste dia`)),
        h("button",{type:"button",class:"btn small",onclick:fechar},"Fechar ×")),
      lista,mais)];
  }

  function renderLinhaArquivo(it){
    const badgeCls=it.ext==="pdf"||it.ext==="xlsx"?"pill":"pill mid";
    const canEditInApp=PRODUTOS_DO_APP.includes(it.prod)&&it.ym;
    return h("div",{class:"ger-file-row"},
      h("div",{class:"ger-file-main"},
        h("span",{class:"home-pcode"},it.prod==="SEM"?"SEMANAL":it.prod==="PACOTE"?"PACOTE MP":`RT-${it.prod}`),
        h("span",{class:badgeCls,style:"text-transform:uppercase;font-family:var(--f-mono)"},it.ext),
        h("b",{class:"ger-file-name",title:it.path||it.name},it.name),
        it.med?h("span",{class:"tag"},`${it.med}ª Med. (${it.ym})`):null),
      h("div",{class:"ger-file-meta"},
        h("span",{class:"hint"},`${it.origem} · ${it.mtime_br}${it.size_mb?` · ${it.size_mb} MB`:""}`),
        h("div",{class:"ger-file-btns"},
          it.ext==="pdf"&&it.inline_url?h("a",{class:"btn small primary",href:it.inline_url,target:"_blank",rel:"noopener"},"Ver PDF ↗"):null,
          it.url?h("a",{class:"btn small",href:it.url,download:it.name},"Baixar"):null,
          it.path?h("button",{type:"button",class:"btn small",title:"Abrir arquivo direto no Word / Excel / Acrobat do Windows",onclick:()=>abrirNoWindows(it.path)},"Abrir no PC"):null,
          it.folder?h("button",{type:"button",class:"btn small",title:"Abrir a pasta onde o arquivo está salvo no Windows Explorer",onclick:()=>abrirNoWindows(it.folder)},"📂 Pasta"):null,
          canEditInApp?h("button",{type:"button",class:"btn small",title:"Abrir este mês e produto no Elaborador RT",onclick:()=>abrirNoElaborador(it.ym,it.prod)},"Editar no App →"):null)));
  }

  function renderCatalogoTipos(){
    catSlot.innerHTML="";
    if(!state)return;
    const cat=state.catalogo||[];
    const total=(state.competencias||[]).length;
    const comps24=(state.competencias||[]).slice(-24);

    const cards=cat.map(tp=>{
      const isRec=tp.grupo==="Mensal Recorrente";

      // Mini barra estilo GitHub das últimas 24 medições
      const miniSquares=comps24.map(comp=>{
        const cel=comp.celulas?.[tp.code];
        const st=cel?cel.status:"pendente";
        const cls=st==="entregue"?"lvl-4":st==="completo"?"lvl-3":st==="parcial"?"lvl-2":st==="rascunho"?"lvl-1":"lvl-0";
        return h("button",{type:"button",
          class:`gh-mini-sq ${cls}`,
          title:`${tp.label} · ${comp.med}ª Medição (${comp.label}): ${st.toUpperCase()} (${cel?.count||0} arq.)`,
          "aria-label":`${tp.label}, ${comp.label}: ${st}`,
          onclick:()=>abrirModalCelula(comp,tp)});
      });

      return h("article",{class:"ger-type-card"},
        h("div",{class:"ger-type-top"},
          h("div",{style:"display:flex;align-items:center;gap:8px"},
            h("span",{class:"home-pcode",style:`background:color-mix(in srgb, ${tp.cor} 16%, var(--panel));color:${tp.cor}`},tp.label),
            h("span",{class:"tag"},tp.grupo)),
          h("span",{class:"pill"+(tp.total_arquivos>0?"":" mid")},`${tp.total_arquivos} arq.`)),
        h("div",{class:"ger-type-title",title:tp.nome},tp.nome),
        h("div",{class:"home-pmetrics"},
          h("div",{class:"home-pm"},h("span",null,"Competências"),h("b",null,isRec?`${tp.competencias_cobertas} / ${total}`:`${tp.competencias_cobertas} mês(es)`)),
          h("div",{class:"home-pm"},h("span",null,"PDFs Prontos"),h("b",null,String(tp.n_pdf))),
          h("div",{class:"home-pm"},h("span",null,"Word / Excel"),h("b",null,`${tp.n_docx}W · ${tp.n_xlsx}X`))),
        h("div",{class:"ger-mini-strip-wrap"},
          h("div",{class:"ger-mini-strip-lbl"},
            h("span",null,"Últimas 24 medições (clique no mês):"),
            h("b",null,tp.ultimo_ym?`Últ.: ${tp.ultimo_ym}`:"—")),
          h("div",{class:"ger-mini-strip"},miniSquares)),
        h("div",{class:"home-pfoot"},
          h("span",{class:"home-pmeta",title:tp.ultimo_arquivo||""},tp.ultima_data?`Atualizado ${tp.ultima_data}`:"Sem arquivos"),
          h("div",{class:"home-pbtns"},
            h("button",{type:"button",class:"btn small",title:"Abrir pasta física deste produto no Windows Explorer",onclick:()=>abrirNoWindows(tp.pasta_fisica)},"📂 Pasta"),
            h("button",{type:"button",class:"btn small",onclick:()=>{filtroProdCat=tp.code;explorador?.atualizar();feedSlot.scrollIntoView({behavior:"smooth"});}},"Arquivos"),
            PRODUTOS_DO_APP.includes(tp.code)?h("button",{type:"button",class:"btn small primary",onclick:()=>irProd(tp.code)},"Elaborar"):null)));
    });

    catSlot.append(h("section",{class:"home-bento-sec"},
      h("div",{class:"home-sec-hd"},
        h("div",null,
          h("div",{class:"rt"},`CATÁLOGO POR TIPO DE RELATÓRIO (${cat.length} PRODUTOS E RELATÓRIOS MAPEADOS)`),
          h("h2",null,"Controle por Tipo de Relatório & Mini-Timeline das Últimas 24 Medições"),
          h("div",{class:"sub"},"Todos os relatórios encontrados nas pastas do OneDrive e no computador separados por tipo. Clique em qualquer quadradinho da faixa de cada card para abrir os arquivos daquele mês, ou em '📂 Pasta' para abrir no Windows Explorer.")),
        h("div",{class:"gh-legend"},
          h("span",null,"Status no mês:"),
          [["4","Entregue/Final"],["3","Word + PDF"],["2","Só PDF ou Word"],["1","Planilha/Rascunho"],["0","Não localizado"]].map(([n,t])=>
            h("span",{class:"gh-legend-item"},h("i",{class:`gh-mini-sq lvl-${n}`}),t)))),
      h("div",{class:"ger-types-grid"},cards)));
  }

  function abrirModalCelula(comp,tp){
    fecharModal?.();
    document.querySelectorAll(".med-modal-bg").forEach(el=>el.remove());
    const cel=comp.celulas?.[tp.code];
    const bg=h("div",{class:"med-modal-bg"});
    const fechar=()=>{bg.remove();document.removeEventListener("keydown",onEsc);if(fecharModal===fechar)fecharModal=null;};
    const onEsc=e=>{if(e.key==="Escape"||!bg.isConnected)fechar();};
    document.addEventListener("keydown",onEsc);
    bg.addEventListener("click",e=>{if(e.target===bg)fechar();});
    fecharModal=fechar;

    const files=arquivosDa(tp.code,comp.ym);
    const btnFechar=h("button",{type:"button",class:"rt-modal-close","aria-label":"Fechar",onclick:fechar},"×");

    const modal=h("div",{class:"med-modal",role:"dialog","aria-modal":"true"},
      h("div",{class:"med-modal-hd"},
        h("div",null,
          h("div",{style:"display:flex;align-items:center;gap:8px;flex-wrap:wrap"},
            h("span",{class:"home-hero-tag"},`${comp.med}ª MEDIÇÃO · ${comp.label_full.toUpperCase()}`),
            h("span",{class:"pill"},(cel?.status||"pendente").toUpperCase())),
          h("h2",null,`${tp.label} — ${tp.nome}`),
          h("div",{class:"sub"},`${files.length} arquivo(s) localizado(s) para a competência ${comp.ym}`)),
        btnFechar),
      h("div",{class:"med-modal-bd"},
        files.length
          ? h("div",{class:"gh-day-items"},files.map(f=>renderLinhaArquivo({...f,med:comp.med})))
          : h("div",{class:"note"},
              h("b",null,"Nenhum arquivo físico (.docx / .pdf) localizado para este produto nesta competência. "),
              "Você pode abrir a pasta do produto no Windows Explorer ou iniciar a elaboração direto pelo aplicativo."),
        comp.pacote_entrega
          ? h("div",{class:"note"},
              h("b",null,`Pacote de Entrega da ${comp.med}ª MP: `),
              `Pasta '${comp.pacote_entrega.folder_name}' com ${comp.pacote_entrega.total_files} arquivo(s). `,
              h("button",{type:"button",class:"btn small",style:"margin-left:8px",onclick:()=>abrirNoWindows(comp.pacote_entrega.folder_path)},"📂 Abrir Pasta da MP"))
          : null),
      h("div",{class:"med-modal-ft"},
        h("button",{type:"button",class:"btn small",onclick:()=>abrirNoWindows(tp.pasta_fisica)},`📂 Abrir Pasta de ${tp.label} no Windows`),
        h("div",{style:"display:flex;gap:8px"},
          PRODUTOS_DO_APP.includes(tp.code)?h("button",{type:"button",class:"btn small primary",onclick:()=>abrirNoElaborador(comp.ym,tp.code)},`Abrir ${tp.label} (${comp.label}) no Elaborador →`):null,
          h("button",{type:"button",class:"btn small",onclick:fechar},"Fechar"))));

    bg.append(modal);
    document.body.append(bg);
    btnFechar.focus();
  }

  function renderMatrizCompetencias(){
    matSlot.innerHTML="";
    if(!state)return;

    const todosTipos=state.catalogo||[],competencias=state.competencias||[];
    const grupos={
      RECORRENTES:tp=>tp.grupo==="Mensal Recorrente"||tp.code==="SEM",
      ESPECIAIS:tp=>tp.grupo==="Especial / Demanda",
      TODOS:()=>true
    };
    const cat=todosTipos.filter(grupos[filtroGrupoMat]);

    const comps=competencias.filter(c=>filtroAnoMat==="ALL"||String(c.ano)===filtroAnoMat).reverse();

    const quantos=g=>todosTipos.filter(grupos[g]).length;
    const grpBtns=[
      ["RECORRENTES",`Mensais Recorrentes + Semanal (${quantos("RECORRENTES")})`],
      ["ESPECIAIS",`Especiais / Por Demanda (${quantos("ESPECIAIS")})`],
      ["TODOS",`Todos os ${todosTipos.length} Tipos`]
    ].map(([k,lbl])=>h("button",{type:"button",class:"med-pill-btn","aria-pressed":String(filtroGrupoMat===k),onclick:()=>{filtroGrupoMat=k;renderMatrizCompetencias();}},lbl));

    const intervalo=competencias.length?`1ª a ${competencias.length}ª`:"";
    const anos=["ALL",...[...new Set(competencias.map(c=>String(c.ano)))].reverse()];
    const anoBtns=anos.map(y=>
      h("button",{type:"button",class:"med-pill-btn","aria-pressed":String(filtroAnoMat===y),onclick:()=>{filtroAnoMat=y;renderMatrizCompetencias();}},y==="ALL"?`Todos os Anos (${intervalo})`:y));

    const thead=h("thead",null,
      h("tr",null,
        h("th",{style:"position:sticky;left:0;z-index:2;background:var(--soft)"},"Medição / Mês"),
        h("th",null,"Progresso"),
        h("th",null,"Pasta MP"),
        cat.map(tp=>h("th",{style:"text-align:center;min-width:64px",title:tp.nome},tp.label))));

    const tbody=h("tbody",null,
      comps.map(comp=>h("tr",null,
        h("td",{style:"position:sticky;left:0;z-index:1;background:var(--panel);font-weight:800;white-space:nowrap"},
          h("button",{type:"button",class:"btn link small",style:"font-weight:800;padding:0",title:"Trocar o mês de referência para esta competência",onclick:()=>irMes(comp.ym)},
            `${comp.med}ª · ${comp.label}`)),
        h("td",{style:"white-space:nowrap"},
          h("span",{class:"pill"+(comp.pct_recorrentes===100?"":comp.pct_recorrentes>=50?" mid":" bad")},
            `${comp.prontos_recorrentes}/${comp.total_recorrentes} (${comp.pct_recorrentes}%)`)),
        h("td",{style:"white-space:nowrap"},
          comp.pacote_entrega
            ? h("button",{type:"button",class:"btn small",style:"padding:2px 8px;font-size:11px",title:`Abrir ${comp.pacote_entrega.folder_name}`,onclick:()=>abrirNoWindows(comp.pacote_entrega.folder_path)},
                `📦 ${comp.pacote_entrega.total_files} arq.`)
            : h("span",{class:"hint"},"—")),
        cat.map(tp=>{
          const cel=comp.celulas?.[tp.code];
          const st=cel?cel.status:"pendente";
          let txt="—",cls="mat-badge lvl-0";
          if(st==="entregue"){txt="✔ MP";cls="mat-badge lvl-4";}
          else if(st==="completo"){txt="W+PDF";cls="mat-badge lvl-3";}
          else if(st==="parcial"){txt=cel.has_pdf?"PDF":"DOCX";cls="mat-badge lvl-2";}
          else if(st==="rascunho"){txt=cel.has_xlsx?"XLSX":"APP";cls="mat-badge lvl-1";}
          return h("td",{style:"text-align:center;padding:4px"},
            h("button",{
              type:"button",
              class:cls,
              title:`${tp.label} · ${comp.med}ª Medição (${comp.label}): ${cel?.count||0} arquivo(s) — clique para abrir`,
              onclick:()=>abrirModalCelula(comp,tp)
            },txt));
        }))));

    const periodo=competencias.length?` (${competencias[0].label.toUpperCase()} A ${competencias[competencias.length-1].label.toUpperCase()})`:"";
    matSlot.append(h("section",{class:"home-bento-sec"},
      h("div",{class:"home-sec-hd"},
        h("div",null,
          h("div",{class:"rt"},`MATRIZ HISTÓRICA DE ENTREGAS · ${intervalo.toUpperCase()} MEDIÇÃO${periodo}`),
          h("h2",null,"Mapa Geral de Relatórios Feitos por Competência × Produto"),
          h("div",{class:"sub"},"Clique em qualquer célula (✔ MP, W+PDF, PDF, DOCX, XLSX) para ver e abrir os arquivos daquele relatório imediatamente.")),
        h("div",{style:"display:flex;flex-direction:column;gap:6px;align-items:flex-end"},
          h("div",{class:"med-pills"},grpBtns),
          h("div",{class:"med-pills"},anoBtns))),
      h("div",{class:"tblwrap",style:"max-height:540px;overflow:auto"},
        h("table",{class:"t ger-mat-table"},thead,tbody))));
  }

  function montarExplorador(){
    feedSlot.innerHTML="";
    explorador=null;
    if(!state)return;
    const todos=state.recentes;
    const titulo=h("h2"),resumo=h("div",{class:"sub"}),lista=h("div",{class:"gh-day-items"});
    let espera=null;
    const busca=h("input",{type:"search",class:"med-search",placeholder:"Buscar por nome, mês (2026-06), contrato, RT…","aria-label":"Buscar arquivos",value:buscaArq,style:"min-width:280px",
      oninput:e=>{buscaArq=e.target.value;clearTimeout(espera);espera=setTimeout(atualizar,120);}});
    const selProd=h("select",{class:"gh-prod-select","aria-label":"Filtrar por tipo de relatório",onchange:e=>{filtroProdCat=e.target.value;atualizar();}},
      h("option",{value:"ALL"},"Todos os Tipos"),
      (state.catalogo||[]).map(c=>h("option",{value:c.code},`${c.label} — ${c.nome}`)));
    function atualizar(){
      selProd.value=filtroProdCat;
      const q=semAcento(buscaArq.trim());
      const achados=todos.filter(it=>{
        if(filtroProdCat!=="ALL"&&it.prod!==filtroProdCat)return false;
        if(!q)return true;
        return (it.busca??=semAcento(`${it.name}\n${it.origem}\n${it.ym||""}\nrt-${it.prod}`)).includes(q);
      });
      const vistos=achados.slice(0,80);
      titulo.textContent=filtroProdCat==="ALL"?"Últimos Relatórios Produzidos / Modificados nas Pastas":`Arquivos Encontrados — RT-${filtroProdCat}`;
      resumo.textContent=`Exibindo ${vistos.length} de ${achados.length} encontrado(s), entre ${todos.length} arquivos indexados. Abra o PDF no navegador, baixe ou abra direto no Word/Excel do computador.`;
      lista.replaceChildren(...(vistos.length?vistos.map(renderLinhaArquivo):[h("p",{class:"empty"},"Nenhum relatório encontrado para este filtro.")]));
    }
    feedSlot.append(h("section",{class:"home-bento-sec"},
      h("div",{class:"home-sec-hd"},
        h("div",null,
          h("div",{class:"rt"},"EXPLORADOR DE ARQUIVOS & ATIVIDADE RECENTE (COMMITS DE RELATÓRIOS)"),
          titulo,resumo),
        h("div",{class:"gh-filtros"},selProd,busca)),
      lista));
    explorador={atualizar};
    atualizar();
  }

  const erroNaTela=texto=>kpiWrap.replaceChildren(h("div",{class:"banner"},texto));

  async function carregarDados(force=false){
    btnReindexar.disabled=true;
    try{
      if(force)toast("Vasculhando pastas do OneDrive e atualizando índice…");
      const r=await fetch(`/api/gerenciador/overview${force?"?force=1":""}`);
      const d=await r.json();
      if(!bento.isConnected)return; // a pessoa já saiu desta página
      if(!d.ok)return erroNaTela(d.error||"Erro ao carregar Gerenciador de Relatórios.");
      state=preparar(d);
      const k=d.kpis||{};
      kpiWrap.replaceChildren(
        stat("Total de Relatórios Indexados",k.total_arquivos?.toLocaleString("pt-BR")||"0",`${k.total_pdfs||0} PDFs finais · ${k.total_docxs||0} Word (.docx) · ${k.total_xlsxs||0} Planilhas`,
          h("span",{class:"pill",title:"Tempo da última leitura das pastas"},`Scan: ${d.scan_ms} ms`)),
        stat("Pacotes Prontos p/ Entrega",`${k.total_pacotes_mp||0} / ${(d.competencias||[]).length}`,`Medições com pasta consolidada em 'RELÁTORIOS PRONTOS PARA ENTREGA'`,
          h("span",{class:"pill"},`1ª a ${(d.competencias||[]).length}ª MP`)),
        stat("Dias com Produção (GitHub)",`${k.dias_ativos||0} dias`,`Histórico diário distribuído entre ${(k.anos_ativos||[]).join(", ")}`,
          h("span",{class:"pill"},`${(k.anos_ativos||[]).length} anos`)),
        stat("Tipos de Relatórios Ativos",`${(d.catalogo||[]).filter(x=>x.total_arquivos>0).length} tipos`,`8 Mensais Recorrentes + Semanal UL + 11 Produtos Especiais`,
          h("span",{class:"pill"},"100% mapeado")));

      renderHeatmapGithub();
      renderCatalogoTipos();
      renderMatrizCompetencias();
      montarExplorador();
      if(force)toast(`Índice atualizado em ${d.scan_ms} ms: ${k.total_arquivos} relatórios encontrados!`);
    }catch(e){
      if(bento.isConnected)erroNaTela("Erro ao conectar ao Gerenciador: "+(e.message||e));
    }finally{
      btnReindexar.disabled=false;
    }
  }

  carregarDados(false);
}
