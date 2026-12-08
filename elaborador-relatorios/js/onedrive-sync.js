/* ============ Sincronização Completa com o OneDrive (Ponte Local) ============ */
async function baixarArquivoOneDrive(item){
  const r=await fetch(item.url);
  if(!r.ok)throw new Error(`Falha ao ler ${item.name} (${r.status})`);
  const b=await r.blob();
  return new File([b],item.name,{type:item.mime||b.type||"application/octet-stream"});
}

async function sincronizarTudoOneDrive(){
  if(!DB){toast("Banco de dados indisponível.","err");return;}
  try{
    progresso("Conectando à pasta do OneDrive…");
    const ym=cur.ym; // o mês escolhido no início vale para a sincronização inteira
    const resp=await fetch(`/api/onedrive/manifest?ym=${encodeURIComponent(ym)}`);
    if(!resp.ok)throw new Error("Servidor ponte OneDrive não respondeu. Inicie pelo INICIAR_ELABORADOR_RT.bat.");
    const man=await resp.json();
    if(!man.ok)throw new Error(man.error||"Pasta do OneDrive inacessível.");

    const resumo=[];

    // 1. Fichas Contratuais SIAC (PDF) -> aplica automaticamente nos contratos e supervisora
    if(man.fichas&&man.fichas.length){
      progresso(`Lendo ${man.fichas.length} Fichas Contratuais do SIAC…`);
      const files=[];
      for(const it of man.fichas){files.push(await baixarArquivoOneDrive(it));}
      const resF=await lerFichas(files);
      let nUpd=0;
      for(const fi of resF.ok){
        const g=mudancasFicha(fi);
        if(g.tipo==="sup"){
          const ex=cfg.dadosSup=cfg.dadosSup||[];
          for(const it of g.itens){
            const k=it.k.slice(2);
            const e=ex.find(x=>normT(x.k)===normT(k));
            if(e)e.v=it.valor;else ex.push({k,v:it.valor});
          }
          cfg.fichaSup=fi;
          await DB.doc("config/supervisao").set(clonar(cfg));
          nUpd++;
        }else if(g.tipo==="contrato"&&g.c){
          const c=g.c;
          for(const it of g.itens){
            if(!it.marcado)continue;
            if(it.k.startsWith("x:")){
              const k=it.k.slice(2);
              const ex=c.extras=c.extras||[];
              const e=ex.find(x=>normT(x.k)===normT(k));
              if(e)e.v=it.valor;else ex.push({k,v:it.valor});
            }else c[it.k]=it.valor;
          }
          c.ficha=fi;
          const{id,...dados}=c;
          await DB.doc("contratos/"+c.id).set(clonar(dados));
          nUpd++;
        }
      }
      if(nUpd)resumo.push(`${nUpd} fichas SIAC`);
    }

    // 2. Planilhas Financeiras (HM, Empenhos, Info Adm CC, Quadros Equipe/Equip)
    if(man.planilhasFin&&man.planilhasFin.length){
      progresso(`Lendo ${man.planilhasFin.length} planilhas financeiras, CC e equipes…`);
      const files=[];
      for(const it of man.planilhasFin){files.push(await baixarArquivoOneDrive(it));}
      const res=await lerPlanilhasFin(files,"fin");
      const nums=Object.keys(res.itens);
      if(nums.length){
        const atual=FIN[ym]||finPara(ym)||{itens:{},arquivos:[]};
        const itens=clonar(atual.itens||{});
        for(const n of nums){
          const nv=res.itens[n],o=itens[n];
          if(!o){itens[n]=nv;continue;}
          o.fonteT=o.fonteT||{};o.oculto=o.oculto||{};
          for(const k of ["fin","emp","cc","equipe","equip",...CK_TIPOS,"bol"]){
            if(nv[k]==null)continue;
            if(o[k]!=null&&nv.oculto[k]&&!o.oculto[k])continue;
            o[k]=nv[k];o.oculto[k]=nv.oculto[k];o.fonteT[k]=nv.fonteT[k];
            if(k==="emp")o.empTitulo=nv.empTitulo;
            if(k==="fin"&&nv.titulo)o.titulo=nv.titulo;
          }
          if(!o.titulo)o.titulo=nv.titulo;
          o.fontes=Object.values(o.fonteT).flat();
        }
        const doc={...atual,ym,itens,importadoEm:new Date().toISOString(),arquivos:[...new Set([...(atual.arquivos||[]),...res.arquivos])]};
        FIN[ym]=doc;
        await DB.doc("financeiro/"+ym).set(clonar(doc));
        resumo.push(`financeiro/CC/equipes (${nums.length} cts)`);
      }
    }

    // 3. Avaliações Técnicas e Checklists (RT-02)
    if(man.planilhasCk&&man.planilhasCk.length){
      progresso(`Lendo ${man.planilhasCk.length} planilhas de avaliação e checklists (RT-02)…`);
      const files=[];
      for(const it of man.planilhasCk){files.push(await baixarArquivoOneDrive(it));}
      const res=await lerPlanilhasFin(files,"ck");
      const nums=Object.keys(res.itens);
      if(nums.length){
        const atual=FIN[ym]||finPara(ym)||{itens:{},arquivos:[]};
        const itens=clonar(atual.itens||{});
        for(const n of nums){
          const nv=res.itens[n],o=itens[n];
          if(!o){itens[n]=nv;continue;}
          o.fonteT=o.fonteT||{};o.oculto=o.oculto||{};
          for(const k of CK_TIPOS){
            if(nv[k]==null)continue;
            o[k]=nv[k];o.oculto[k]=nv.oculto[k];o.fonteT[k]=nv.fonteT[k];
          }
          o.fontes=Object.values(o.fonteT).flat();
        }
        const doc={...atual,ym,itens,ckImportadoEm:new Date().toISOString(),arquivosCk:[...new Set([...(atual.arquivosCk||[]),...res.arquivos])]};
        FIN[ym]=doc;
        await DB.doc("financeiro/"+ym).set(clonar(doc));
        resumo.push(`checklists RT-02 (${nums.length} cts)`);
      }
    }

    // 4. Boletins de Desempenho (RT-02)
    if(man.planilhasBol&&man.planilhasBol.length){
      progresso(`Lendo ${man.planilhasBol.length} boletim(ns) de desempenho…`);
      const files=[];
      for(const it of man.planilhasBol){files.push(await baixarArquivoOneDrive(it));}
      const res=await lerPlanilhasFin(files,"bol");
      const nums=Object.keys(res.itens);
      if(nums.length){
        const atual=FIN[ym]||finPara(ym)||{itens:{},arquivos:[]};
        const itens=clonar(atual.itens||{});
        for(const n of nums){
          const nv=res.itens[n],o=itens[n];
          if(!o){itens[n]=nv;continue;}
          o.fonteT=o.fonteT||{};o.oculto=o.oculto||{};
          if(nv.bol!=null){o.bol=nv.bol;o.oculto.bol=nv.oculto.bol;o.fonteT.bol=nv.fonteT.bol;}
          o.fontes=Object.values(o.fonteT).flat();
        }
        const doc={...atual,ym,itens,bolImportadoEm:new Date().toISOString(),arquivosBol:[...new Set([...(atual.arquivosBol||[]),...res.arquivos])]};
        FIN[ym]=doc;
        await DB.doc("financeiro/"+ym).set(clonar(doc));
        resumo.push(`${nums.length} boletim(ns)`);
      }
    }

    // 5. Mapa da Malha Referencial + Mapas de Todos os Contratos (Áreas Comuns)
    if(ASSETS){
      let nMapas=0;
      if(man.mapaMalha){
        progresso("Importando Mapa da Malha Referencial…");
        const f=await baixarArquivoOneDrive(man.mapaMalha);
        const prep=await prepararImagem(f);
        const up=await ASSETS.upload(prep.blob,{type:prep.blob.type||"image/jpeg"});
        const dMalha=COMUNS.find(x=>x.k==="malha");
        comumObj(dMalha,"geral",true).imagens=[{id:up.id,url:up.url||"",w:prep.w,h:prep.h,legenda:dMalha.legPad,tipo:"Figura"}];
        nMapas++;
      }
      if(man.mapasContratos&&man.mapasContratos.length){
        const dMapa=COMUNS.find(x=>x.k==="mapa");
        let idx=0;
        for(const mp of man.mapasContratos){
          const c=contratos.find(x=>numContrato(x.numero)===mp.contratoNum);
          if(!c)continue;
          idx++;
          progresso(`Importando mapas revisados (${idx}) — Contrato ${c.numero}…`);
          const f=await baixarArquivoOneDrive(mp);
          const prep=await prepararImagem(f);
          const up=await ASSETS.upload(prep.blob,{type:prep.blob.type||"image/jpeg"});
          comumObj(dMapa,c.id,true).imagens=[{id:up.id,url:up.url||"",w:prep.w,h:prep.h,legenda:`MAPA DE LOCALIZAÇÃO – CONTRATO Nº ${c.numero}`,tipo:"Figura"}];
          nMapas++;
        }
      }
      if(nMapas){
        await DB.doc("config/comuns").set(clonar(comuns));
        resumo.push(`${nMapas} mapas`);
      }
    }

    progresso(null);
    await carregarCadastro();
    await carregarRel();
    render();
    toast(resumo.length
      ? `OneDrive sincronizado com sucesso: ${resumo.join(" · ")}!`
      : "Nenhum arquivo novo encontrado na pasta do OneDrive.","ok");
  }catch(e){
    progresso(null);
    console.error(e);
    toast("Erro ao sincronizar com o OneDrive: "+(e.message||e),"err");
  }
}

