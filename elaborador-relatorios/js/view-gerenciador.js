/* ============ Render: Gerenciador de Relatórios (Estilo GitHub Contributions + Matriz de Produtos + Catálogo) ============ */
function renderGerenciador(v){
  const bento=h("div",{class:"home-bento"});
  let state=null;
  let anoHeat=2026;
  let filtroProdHeat="ALL";
  let diaSelecionado=null;
  let filtroGrupoMat="RECORRENTES"; // RECORRENTES | ESPECIAIS | TODOS
  let filtroAnoMat="ALL";
  let buscaArq="";
  let filtroProdCat="ALL";

  const MESES_CURTOS=["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];
  const DIAS_SEMANA=["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"];

  const stat=(k,n,sub,pill)=>h("div",{class:"stat"},h("div",{class:"k"},h("span",null,k),pill||null),h("div",{class:"n"},n),h("div",{class:"s"},sub));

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

  // Hero superior
  const hero=h("section",{class:"home-hero"},
    h("div",{class:"home-hero-main"},
      h("div",{class:"home-hero-info"},
        h("div",{class:"home-hero-top"},
          h("span",{class:"home-hero-tag"},"GERENCIADOR DE RELATÓRIOS · GITHUB ACTIVITY & MATRIZ DE PRODUTOS · UL ALTAMIRA")),
        h("h1",null,"Gerenciador Geral de Relatórios Feitos"),
        h("p",null,"Mapeamento completo das pastas do OneDrive, Pacotes de Medição (1ª a 51ª MP), Relatórios Semanais, Planilhas ICM e banco local — com gráfico diário de atividade estilo GitHub.")),
      h("div",{class:"home-hero-actions"},
        h("button",{class:"btn primary",onclick:()=>carregarDados(true)},"↻ Reindexar Pastas Agora"),
        h("button",{class:"btn",onclick:()=>abrirNoWindows("%USERPROFILE%\\OneDrive\\COORDENAÇÃO ALTAMIRA\\2 - ENGENHARIA\\09 - RELATÓRIO MENSAL - ATM")},"📂 Abrir Pasta Relatórios Mensais"),
        h("button",{class:"btn",onclick:()=>abrirNoWindows("%USERPROFILE%\\OneDrive\\COORDENAÇÃO ALTAMIRA\\2 - ENGENHARIA\\09 - RELATÓRIO MENSAL - ATM\\RELÁTORIOS PRONTOS PARA ENTREGA")},"📦 Abrir Prontos p/ Entrega"),
        h("button",{class:"btn",onclick:()=>irHome()},"← Painel do Mês"))));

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

    const heat=state.heatmap||{};
    const anos=(state.kpis?.anos_ativos||[2022,2023,2024,2025,2026]);
    if(!anos.includes(anoHeat))anoHeat=anos[anos.length-1]||2026;

    // Filtra contagem por dia considerando filtroProdHeat
    const countDia=dayIso=>{
      const slot=heat[dayIso];
      if(!slot)return 0;
      if(filtroProdHeat==="ALL")return slot.count||0;
      return (slot.items||[]).filter(it=>it.prod===filtroProdHeat).length;
    };

    // Constrói as 53 semanas do ano selecionado (Dom a Sáb, igual ao GitHub)
    const dtIni=new Date(anoHeat,0,1);
    const dtFim=new Date(anoHeat,11,31);
    const startPad=dtIni.getDay(); // 0=Dom..6=Sáb
    const cursor=new Date(anoHeat,0,1-startPad);

    const semanas=[];
    const monthLabels=[];
    let lastMonth=-1;
    let totalNoAno=0;
    let diasAtivosAno=0;
    let maiorDia={day:"",count:0};

    for(let w=0;w<53;w++){
      const col=[];
      let mesCol=null;
      for(let d=0;d<7;d++){
        const y=cursor.getFullYear();
        const m=cursor.getMonth();
        const dayNum=cursor.getDate();
        const iso=`${y}-${String(m+1).padStart(2,"0")}-${String(dayNum).padStart(2,"0")}`;
        const inYear=(y===anoHeat);
        const cnt=inYear?countDia(iso):0;
        if(inYear&&cnt>0){
          totalNoAno+=cnt;
          diasAtivosAno++;
          if(cnt>maiorDia.count)maiorDia={day:iso,count:cnt};
        }
        if(inYear&&dayNum<=7&&m!==lastMonth&&mesCol===null){
          mesCol=MESES_CURTOS[m];
          lastMonth=m;
        }
        col.push({iso,inYear,cnt,lvl:inYear?nivelGithub(cnt):-1,dateBr:`${String(dayNum).padStart(2,"0")}/${String(m+1).padStart(2,"0")}/${y}`});
        cursor.setDate(cursor.getDate()+1);
      }
      semanas.push(col);
      monthLabels.push(mesCol||"");
      if(cursor>dtFim&&cursor.getDay()===0)break;
    }

    // Seletor de Ano + Filtro de Tipo
    const yearBtns=anos.map(y=>
      h("button",{type:"button",class:"med-pill-btn","aria-pressed":String(y===anoHeat),onclick:()=>{anoHeat=y;diaSelecionado=null;renderHeatmapGithub();}},String(y))
    );

    const prodSelect=h("select",{class:"gh-prod-select","aria-label":"Filtrar produto no gráfico de dias",onchange:e=>{filtroProdHeat=e.target.value;diaSelecionado=null;renderHeatmapGithub();}},
      h("option",{value:"ALL",selected:filtroProdHeat==="ALL"},"Todos os Tipos de Relatório"),
      ...(state.catalogo||[]).map(c=>h("option",{value:c.code,selected:filtroProdHeat===c.code},`${c.label} — ${c.nome} (${c.total_arquivos})`)));

    // Grade SVG/HTML estilo GitHub
    const monthsRow=h("div",{class:"gh-months-row"},
      h("span",{class:"gh-dow-spacer"}),
      ...monthLabels.map(m=>h("span",{class:"gh-month-lbl"},m)));

    const dowCol=h("div",{class:"gh-dow-col"},
      DIAS_SEMANA.map((d,idx)=>h("span",null,idx%2===1?d:"")));

    const weeksGrid=h("div",{class:"gh-weeks-grid"},
      ...semanas.map(col=>h("div",{class:"gh-week-col"},
        ...col.map(cell=>{
          if(!cell.inYear)return h("span",{class:"gh-day-cell is-out"});
          const isSel=diaSelecionado===cell.iso;
          const tip=cell.cnt>0
            ? `${cell.cnt} relatório(s)/arquivo(s) em ${cell.dateBr} — clique para ver`
            : `Nenhuma entrega registrada em ${cell.dateBr}`;
          return h("button",{
            type:"button",
            class:`gh-day-cell lvl-${cell.lvl}${isSel?" is-sel":""}`,
            title:tip,
            onclick:()=>{
              diaSelecionado=(diaSelecionado===cell.iso)?null:cell.iso;
              renderHeatmapGithub();
            }
          });
        }))));

    // Detalhe do dia clicado (estilo GitHub Contribution Activity abaixo do calendário)
    let dayDetailEl=null;
    if(diaSelecionado&&heat[diaSelecionado]){
      const slot=heat[diaSelecionado];
      const items=(slot.items||[]).filter(it=>filtroProdHeat==="ALL"||it.prod===filtroProdHeat);
      const [yy,mm,dd]=diaSelecionado.split("-");
      dayDetailEl=h("div",{class:"gh-day-drawer"},
        h("div",{class:"gh-day-drawer-hd"},
          h("div",null,
            h("span",{class:"home-pcode"},`ATIVIDADE DO DIA · ${dd}/${mm}/${yy}`),
            h("b",{style:"margin-left:10px;font-size:14px"},`${items.length} arquivo(s) de relatório criado(s) ou atualizado(s) neste dia`)),
          h("button",{type:"button",class:"btn small",onclick:()=>{diaSelecionado=null;renderHeatmapGithub();}},"Fechar ×")),
        h("div",{class:"gh-day-items"},
          ...items.map(it=>renderLinhaArquivo(it))));
    }

    ghHeatSlot.append(h("section",{class:"home-bento-sec"},
      h("div",{class:"home-sec-hd"},
        h("div",null,
          h("div",{class:"rt"},`MAPA DE ATIVIDADE DIÁRIA (ESTILO GITHUB) · ${anoHeat}`),
          h("h2",null,`${totalNoAno} relatórios e arquivos registrados em ${anoHeat} (${diasAtivosAno} dias de produção)`),
          h("div",{class:"sub"},"Cada quadradinho representa um dia do ano. Quanto mais verde, mais relatórios foram gerados ou atualizados naquele dia. Clique em qualquer dia para inspecionar e abrir os arquivos.")),
        h("div",{style:"display:flex;gap:8px;align-items:center;flex-wrap:wrap"},
          prodSelect,
          h("div",{class:"med-pills"},yearBtns))),
      h("div",{class:"gh-cal-wrap"},
        monthsRow,
        h("div",{class:"gh-cal-body"},dowCol,weeksGrid),
        h("div",{class:"gh-cal-footer"},
          h("span",{class:"hint"},maiorDia.count?`Pico em ${anoHeat}: ${maiorDia.day.split("-").reverse().join("/")} (${maiorDia.count} relatórios no mesmo dia)`:"Clique em um quadradinho colorido para listar os relatórios daquele dia."),
          h("div",{class:"gh-legend"},
            h("span",null,"Menos"),
            h("i",{class:"gh-day-cell lvl-0"}),
            h("i",{class:"gh-day-cell lvl-1"}),
            h("i",{class:"gh-day-cell lvl-2"}),
            h("i",{class:"gh-day-cell lvl-3"}),
            h("i",{class:"gh-day-cell lvl-4"}),
            h("span",null,"Mais")))),
      dayDetailEl));
  }

  function renderLinhaArquivo(it){
    const badgeCls=it.ext==="pdf"?"pill":it.ext==="docx"||it.ext==="doc"?"pill mid":it.ext==="xlsx"?"pill":"pill mid";
    const canEditInApp=["01","02","05A","05B","06","07","08A","08B"].includes(it.prod)&&it.ym;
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
          canEditInApp?h("button",{type:"button",class:"btn small",title:"Abrir este mês e produto no Elaborador RT",onclick:async()=>{await irMes(it.ym);await irProd(it.prod);}},"Editar no App →"):null)));
  }

  function renderCatalogoTipos(){
    catSlot.innerHTML="";
    if(!state)return;
    const cat=state.catalogo||[];

    const cards=cat.map(tp=>{
      const isRec=tp.grupo==="Mensal Recorrente";
      const totalEsp=isRec?51:Math.max(tp.competencias_cobertas,1);
      const pct=Math.min(100,Math.round((tp.competencias_cobertas/totalEsp)*100));
      const canOpenEditor=["01","02","05A","05B","06","07","08A","08B"].includes(tp.code);

      // Mini barra estilo GitHub dos últimos 24 meses (da 28ª até a 51ª medição)
      const comps24=(state.competencias||[]).slice(-24);
      const miniSquares=comps24.map(comp=>{
        const cel=comp.celulas?.[tp.code];
        const st=cel?cel.status:"pendente";
        const cls=st==="entregue"?"lvl-4":st==="completo"?"lvl-3":st==="parcial"?"lvl-2":st==="rascunho"?"lvl-1":"lvl-0";
        return h("span",{
          class:`gh-mini-sq ${cls}`,
          title:`${tp.label} · ${comp.med}ª Medição (${comp.label}): ${st.toUpperCase()} (${cel?.count||0} arq.)`,
          onclick:e=>{
            e.stopPropagation();
            abrirModalCelula(comp,tp,cel);
          }
        });
      });

      return h("article",{class:"ger-type-card"},
        h("div",{class:"ger-type-top"},
          h("div",{style:"display:flex;align-items:center;gap:8px"},
            h("span",{class:"home-pcode",style:`background:color-mix(in srgb, ${tp.cor} 16%, var(--panel));color:${tp.cor}`},tp.label),
            h("span",{class:"tag"},tp.grupo)),
          h("span",{class:"pill"+(tp.total_arquivos>0?"":" mid")},`${tp.total_arquivos} arq.`)),
        h("div",{class:"ger-type-title",title:tp.nome},tp.nome),
        h("div",{class:"home-pmetrics"},
          h("div",{class:"home-pm"},h("span",null,"Competências"),h("b",null,isRec?`${tp.competencias_cobertas} / 51`:`${tp.competencias_cobertas} mês(es)`)),
          h("div",{class:"home-pm"},h("span",null,"PDFs Prontos"),h("b",null,String(tp.n_pdf))),
          h("div",{class:"home-pm"},h("span",null,"Word / Excel"),h("b",null,`${tp.n_docx}W · ${tp.n_xlsx}X`))),
        h("div",{class:"ger-mini-strip-wrap"},
          h("div",{class:"ger-mini-strip-lbl"},
            h("span",null,"Últimas 24 medições (clique no mês):"),
            h("b",null,tp.ultimo_ym?`Últ.: ${tp.ultimo_ym}`:"—")),
          h("div",{class:"ger-mini-strip"},...miniSquares)),
        h("div",{class:"home-pfoot"},
          h("span",{class:"home-pmeta",title:tp.ultimo_arquivo||""},tp.ultima_data?`Atualizado ${tp.ultima_data}`:"Sem arquivos"),
          h("div",{class:"home-pbtns"},
            h("button",{type:"button",class:"btn small",title:"Abrir pasta física deste produto no Windows Explorer",onclick:()=>abrirNoWindows(tp.pasta_fisica)},"📂 Pasta"),
            h("button",{type:"button",class:"btn small",onclick:()=>{filtroProdCat=tp.code;feedSlot.scrollIntoView({behavior:"smooth"});renderExploradorArquivos();}},"Arquivos"),
            canOpenEditor?h("button",{type:"button",class:"btn small primary",onclick:()=>irProd(tp.code)},"Elaborar"):null)));
    });

    catSlot.append(h("section",{class:"home-bento-sec"},
      h("div",{class:"home-sec-hd"},
        h("div",null,
          h("div",{class:"rt"},"CATÁLOGO POR TIPO DE RELATÓRIO (20 PRODUTOS E RELATÓRIOS MAPEADOS)"),
          h("h2",null,"Controle por Tipo de Relatório & Mini-Timeline das Últimas 24 Medições"),
          h("div",{class:"sub"},"Todos os relatórios encontrados nas pastas do OneDrive e no computador separados por tipo. Clique em qualquer quadradinho da faixa de cada card para abrir os arquivos daquele mês, ou em '📂 Pasta' para abrir no Windows Explorer.")),
        h("div",{class:"gh-legend"},
          h("span",null,"Status no mês:"),
          h("i",{class:"gh-mini-sq lvl-4"}),"Entregue/Final",
          h("i",{class:"gh-mini-sq lvl-3"}),"Word + PDF",
          h("i",{class:"gh-mini-sq lvl-2"}),"Só PDF ou Word",
          h("i",{class:"gh-mini-sq lvl-1"}),"Planilha/Rascunho",
          h("i",{class:"gh-mini-sq lvl-0"}),"Não localizado")),
      h("div",{class:"ger-types-grid"},...cards)));
  }

  function abrirModalCelula(comp,tp,cel){
    document.querySelectorAll(".med-modal-bg").forEach(el=>el.remove());
    const bg=h("div",{class:"med-modal-bg"});
    const fechar=()=>{bg.remove();document.removeEventListener("keydown",onEsc);};
    const onEsc=e=>{if(e.key==="Escape")fechar();};
    document.addEventListener("keydown",onEsc);
    bg.addEventListener("click",e=>{if(e.target===bg)fechar();});

    const files=cel?.files||[];
    const canEdit=["01","02","05A","05B","06","07","08A","08B"].includes(tp.code);

    const modal=h("div",{class:"med-modal",role:"dialog","aria-modal":"true"},
      h("div",{class:"med-modal-hd"},
        h("div",null,
          h("div",{style:"display:flex;align-items:center;gap:8px;flex-wrap:wrap"},
            h("span",{class:"home-hero-tag"},`${comp.med}ª MEDIÇÃO · ${comp.label_full.toUpperCase()}`),
            h("span",{class:"pill"},(cel?.status||"pendente").toUpperCase())),
          h("h2",null,`${tp.label} — ${tp.nome}`),
          h("div",{class:"sub"},`${files.length} arquivo(s) localizado(s) para a competência ${comp.ym}`)),
        h("button",{type:"button",class:"rt-modal-close","aria-label":"Fechar",onclick:fechar},"×")),
      h("div",{class:"med-modal-bd"},
        files.length
          ? h("div",{class:"gh-day-items"},...files.map(f=>renderLinhaArquivo({...f,prod:tp.code,ym:comp.ym,med:comp.med})))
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
          canEdit?h("button",{type:"button",class:"btn small primary",onclick:async()=>{fechar();await irMes(comp.ym);await irProd(tp.code);}},`Abrir ${tp.label} (${comp.label}) no Elaborador →`):null,
          h("button",{type:"button",class:"btn small",onclick:fechar},"Fechar"))));

    bg.append(modal);
    document.body.append(bg);
  }

  function renderMatrizCompetencias(){
    matSlot.innerHTML="";
    if(!state)return;

    const cat=(state.catalogo||[]).filter(tp=>{
      if(filtroGrupoMat==="RECORRENTES")return tp.grupo==="Mensal Recorrente"||tp.code==="SEM";
      if(filtroGrupoMat==="ESPECIAIS")return tp.grupo==="Especial / Demanda";
      return true;
    });

    const comps=[...(state.competencias||[])].reverse().filter(c=>{
      if(filtroAnoMat==="ALL")return true;
      return String(c.ano)===String(filtroAnoMat);
    });

    const grpBtns=[
      ["RECORRENTES","Mensais Recorrentes + Semanal (9)"],
      ["ESPECIAIS","Especiais / Por Demanda (11)"],
      ["TODOS","Todos os 20 Tipos"]
    ].map(([k,lbl])=>h("button",{type:"button",class:"med-pill-btn","aria-pressed":String(filtroGrupoMat===k),onclick:()=>{filtroGrupoMat=k;renderMatrizCompetencias();}},lbl));

    const anoBtns=["ALL",2026,2025,2024,2023,2022].map(y=>
      h("button",{type:"button",class:"med-pill-btn","aria-pressed":String(String(filtroAnoMat)===String(y)),onclick:()=>{filtroAnoMat=String(y);renderMatrizCompetencias();}},y==="ALL"?"Todos os Anos (1ª a 51ª)":String(y))
    );

    const thead=h("thead",null,
      h("tr",null,
        h("th",{style:"position:sticky;left:0;z-index:2;background:var(--soft)"},"Medição / Mês"),
        h("th",null,"Progresso"),
        h("th",null,"Pasta MP"),
        ...cat.map(tp=>h("th",{style:"text-align:center;min-width:64px",title:tp.nome},tp.label))));

    const tbody=h("tbody",null,
      ...comps.map(comp=>{
        return h("tr",null,
          h("td",{style:"position:sticky;left:0;z-index:1;background:var(--panel);font-weight:800;white-space:nowrap"},
            h("button",{type:"button",class:"btn link small",style:"font-weight:800;padding:0",onclick:()=>irMes(comp.ym)},
              `${comp.med}ª · ${comp.label}`)),
          h("td",{style:"white-space:nowrap"},
            h("span",{class:"pill"+(comp.pct_recorrentes===100?"":comp.pct_recorrentes>=50?" mid":" bad")},
              `${comp.prontos_recorrentes}/8 (${comp.pct_recorrentes}%)`)),
          h("td",{style:"white-space:nowrap"},
            comp.pacote_entrega
              ? h("button",{type:"button",class:"btn small",style:"padding:2px 8px;font-size:11px",title:`Abrir ${comp.pacote_entrega.folder_name}`,onclick:()=>abrirNoWindows(comp.pacote_entrega.folder_path)},
                  `📦 ${comp.pacote_entrega.total_files} arq.`)
              : h("span",{class:"hint"},"—")),
          ...cat.map(tp=>{
            const cel=comp.celulas?.[tp.code];
            const st=cel?cel.status:"pendente";
            let txt="—", cls="mat-badge lvl-0";
            if(st==="entregue"){txt="✔ MP";cls="mat-badge lvl-4";}
            else if(st==="completo"){txt="W+PDF";cls="mat-badge lvl-3";}
            else if(st==="parcial"){txt=cel.has_pdf?"PDF":"DOCX";cls="mat-badge lvl-2";}
            else if(st==="rascunho"){txt=cel.has_xlsx?"XLSX":"APP";cls="mat-badge lvl-1";}
            return h("td",{style:"text-align:center;padding:4px"},
              h("button",{
                type:"button",
                class:cls,
                title:`${tp.label} · ${comp.med}ª Medição (${comp.label}): ${cel?.count||0} arquivo(s) — clique para abrir`,
                onclick:()=>abrirModalCelula(comp,tp,cel)
              },txt));
          }));
      }));

    matSlot.append(h("section",{class:"home-bento-sec"},
      h("div",{class:"home-sec-hd"},
        h("div",null,
          h("div",{class:"rt"},"MATRIZ HISTÓRICA DE ENTREGAS · 1ª A 51ª MEDIÇÃO (AGO/2022 A OUT/2026)"),
          h("h2",null,"Mapa Geral de Relatórios Feitos por Competência × Produto"),
          h("div",{class:"sub"},"Clique em qualquer célula (✔ MP, W+PDF, PDF, DOCX, XLSX) para ver e abrir os arquivos daquele relatório imediatamente.")),
        h("div",{style:"display:flex;flex-direction:column;gap:6px;align-items:flex-end"},
          h("div",{class:"med-pills"},...grpBtns),
          h("div",{class:"med-pills"},...anoBtns))),
      h("div",{class:"tblwrap",style:"max-height:540px;overflow:auto"},
        h("table",{class:"t ger-mat-table"},thead,tbody))));
  }

  function renderExploradorArquivos(){
    feedSlot.innerHTML="";
    if(!state)return;

    const todos=(state.competencias||[]).flatMap(comp=>
      Object.entries(comp.celulas||{}).flatMap(([pCode,cel])=>
        (cel.files||[]).map(f=>({...f,prod:pCode,ym:comp.ym,med:comp.med}))
      )
    );
    // Combina com timeline recente para incluir arquivos sem ym fixo
    const vistos=new Set();
    const listaUnica=[];
    for(const it of [...(state.timeline||[]),...todos]){
      const k=it.path||`${it.prod}_${it.name}_${it.mtime_br}`;
      if(vistos.has(k))continue;
      vistos.add(k);
      listaUnica.push(it);
    }

    const q=buscaArq.trim().toLowerCase();
    const filtrados=listaUnica.filter(it=>{
      if(filtroProdCat!=="ALL"&&it.prod!==filtroProdCat)return false;
      if(!q)return true;
      return (it.name||"").toLowerCase().includes(q) ||
             (it.origem||"").toLowerCase().includes(q) ||
             (it.ym||"").toLowerCase().includes(q) ||
             (`rt-${it.prod}`).toLowerCase().includes(q);
    }).slice(0,80);

    const inpSearch=h("input",{
      type:"search",
      class:"med-search",
      placeholder:"Buscar por nome, mês (2026-06), contrato, RT…",
      value:buscaArq,
      style:"min-width:280px",
      oninput:e=>{buscaArq=e.target.value;renderExploradorArquivos();}
    });

    const selProd=h("select",{class:"gh-prod-select",onchange:e=>{filtroProdCat=e.target.value;renderExploradorArquivos();}},
      h("option",{value:"ALL",selected:filtroProdCat==="ALL"},"Todos os Tipos"),
      ...(state.catalogo||[]).map(c=>h("option",{value:c.code,selected:filtroProdCat===c.code},`${c.label} — ${c.nome}`)));

    feedSlot.append(h("section",{class:"home-bento-sec"},
      h("div",{class:"home-sec-hd"},
        h("div",null,
          h("div",{class:"rt"},"EXPLORADOR DE ARQUIVOS & ATIVIDADE RECENTE (COMMITS DE RELATÓRIOS)"),
          h("h2",null,filtroProdCat==="ALL"?"Últimos Relatórios Produzidos / Modificados nas Pastas":`Arquivos Encontrados — RT-${filtroProdCat}`),
          h("div",{class:"sub"},`Exibindo ${filtrados.length} de ${listaUnica.length} relatórios indexados. Abra o PDF no navegador, baixe ou abra direto no Word/Excel do computador.`)),
        h("div",{style:"display:flex;gap:8px;align-items:center;flex-wrap:wrap"},
          selProd,
          inpSearch)),
      h("div",{class:"gh-day-items"},
        ...(filtrados.length?filtrados.map(renderLinhaArquivo):[h("p",{class:"empty"},"Nenhum relatório encontrado para este filtro.")]))));
  }

  async function carregarDados(force=false){
    try{
      if(force)toast("Vasculhando pastas do OneDrive e atualizando índice…");
      const r=await fetch(`/api/gerenciador/overview${force?"?force=1":""}`);
      const d=await r.json();
      if(cur.view!=="ger")return;
      if(!d.ok){
        kpiWrap.innerHTML="";
        kpiWrap.append(h("div",{class:"banner"},d.error||"Erro ao carregar Gerenciador de Relatórios."));
        return;
      }
      state=d;
      const k=d.kpis||{};
      kpiWrap.innerHTML="";
      kpiWrap.append(
        stat("Total de Relatórios Indexados",k.total_arquivos?.toLocaleString("pt-BR")||"0",`${k.total_pdfs||0} PDFs finais · ${k.total_docxs||0} Word (.docx) · ${k.total_xlsxs||0} Planilhas`,
          h("span",{class:"pill"},`Scan: ${d.scan_ms} ms`)),
        stat("Pacotes Prontos p/ Entrega",`${k.total_pacotes_mp||0} / 51`,`Medições com pasta consolidada em 'RELÁTORIOS PRONTOS PARA ENTREGA'`,
          h("span",{class:"pill"},"1ª a 51ª MP")),
        stat("Dias com Produção (GitHub)",`${k.dias_ativos||0} dias`,`Histórico diário distribuído entre ${(k.anos_ativos||[]).join(", ")}`,
          h("span",{class:"pill"},`${(k.anos_ativos||[]).length} anos`)),
        stat("Tipos de Relatórios Ativos",`${(d.catalogo||[]).filter(x=>x.total_arquivos>0).length} tipos`,`8 Mensais Recorrentes + Semanal UL + 11 Produtos Especiais`,
          h("span",{class:"pill"},"100% mapeado"))
      );

      renderHeatmapGithub();
      renderCatalogoTipos();
      renderMatrizCompetencias();
      renderExploradorArquivos();
      if(force)toast(`Índice atualizado em ${d.scan_ms} ms: ${k.total_arquivos} relatórios encontrados!`);
    }catch(e){
      kpiWrap.innerHTML="";
      kpiWrap.append(h("div",{class:"banner"},"Erro ao conectar ao Gerenciador: "+(e.message||e)));
    }
  }

  carregarDados(false);
}
