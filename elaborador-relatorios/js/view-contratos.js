/* ============ Contratos: cartões + página de cada contrato (edição pelo lápis) ============ */
const ICO_LAPIS='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4ZM13.5 6.5l4 4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const CT_FILTRO={busca:"",situacao:"todos"};
let CT_REDESENHAR=null;
let CT_PAG=null;          // contrato aberto na página: {id,novo,base,rascunho,alterado,aviso}
let CT_ROLAGEM=0;         // posição da lista, para voltar ao mesmo lugar

/* Ícones de traço usados na página do contrato */
const CT_ICONES={
  empresa:'<path d="M4 21V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v16M15 9h3a2 2 0 0 1 2 2v10M2.5 21h19M8 7.5h3M8 11.5h3M8 15.5h3"/>',
  cnpj:'<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="8.5" cy="11" r="2"/><path d="M5.8 16c.6-1.6 4.8-1.6 5.4 0M14 10h4M14 14h4"/>',
  contrato:'<path d="M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h4"/>',
  objeto:'<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8"/>',
  processo:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  edital:'<rect x="5" y="4.5" width="14" height="16.5" rx="2"/><path d="M9 4.5V3h6v1.5M9 10h6M9 14h6M9 17.5h3"/>',
  pessoa:'<circle cx="12" cy="8" r="3.8"/><path d="M4.5 20.5c1-4.6 14-4.6 15 0"/>',
  local:'<path d="M12 21.5s-6.8-6-6.8-11.3a6.8 6.8 0 0 1 13.6 0C18.8 15.500 12 21.500 12 21.500Z"/><circle cx="12" cy="10" r="2.4"/>',
  tipo:'<path d="M3.5 11.5V4.5a1 1 0 0 1 1-1h7l9 9-8 8z"/><circle cx="8" cy="8" r="1.3"/>',
  obra:'<path d="M14.5 6.5a4 4 0 0 0 5 5L11 20a2.5 2.5 0 0 1-3.5-3.5l8.500-8.500M14.5 6.5a4 4 0 0 1 3.500-3.500l-2 3 1.500 1.500 3-2"/>',
  situacao:'<circle cx="12" cy="12" r="8.5"/><path d="m8 12.3 2.7 2.7 5.3-5.6"/>',
  data:'<rect x="4" y="5" width="16" height="16" rx="2.5"/><path d="M4 10h16M8.5 3v4M15.5 3v4"/>',
  info:'<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.500M12 7.800v.100"/>',
  trecho:'<path d="M8 3 4 21M16 3l4 18M12 4v3M12 10.500v3M12 17v3"/>',
  produtos:'<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
  execucao:'<path d="M4 20V4M4 20h16M8.500 16v-4M13 16V8M17.500 16v-6"/>',
  empenho:'<path d="M4 7.500A2.500 2.500 0 0 1 6.500 5H18v3M4 7.500V18a2 2 0 0 0 2 2h14V8H6.500A2.500 2.500 0 0 1 4 7.500ZM16 14h.100"/>',
  reajuste:'<path d="M6 18 18 6"/><circle cx="7.500" cy="7.500" r="2.300"/><circle cx="16.500" cy="16.500" r="2.300"/>',
  desempenho:'<path d="M4 17a8.500 8.500 0 1 1 16 0M12 15l4-5"/><circle cx="12" cy="15.500" r="1.300"/>',
  nota:'<path d="M5 4h14v11l-5 5H5zM14 20v-5h5M8.500 9h7M8.500 12.500h4"/>',
  imagem:'<rect x="3.500" y="4.500" width="17" height="15" rx="2.500"/><circle cx="9" cy="10" r="1.700"/><path d="m5 18 5-5 3 3 3-3 4.500 4.500"/>',
  art:'<circle cx="12" cy="9" r="5.500"/><path d="m9.500 9 1.800 1.800 3.200-3.200M8.500 13.500 7 21l5-2.500 5 2.500-1.500-7.500"/>'
};
function ctIco(nome){const s=h("span",{class:"ct-ico","aria-hidden":"true"});s.innerHTML=`<svg viewBox="0 0 24 24">${CT_ICONES[nome]}</svg>`;return s;}

/* Logos: um por empresa, valendo para todos os contratos dela (documento config/empresas) */
let LOGOS={};
/* "LCM CONSTRUÇÃO E COMÉRCIO S/A" e "LCM CONSTRUCAO E COMERCIO S.A" são a mesma empresa; um consórcio é outra */
const chaveEmpresa=nome=>normT(nome).replace(/\bS\s*[\/.]?\s*A\b\.?|\bLTDA\b\.?|\bEIRELI\b|\bEPP\b|\bME\b/g,"").replace(/[^0-9A-Z]/g,"");
const logoDe=c=>LOGOS[chaveEmpresa(c.empresa)]||null;
async function carregarLogos(){if(!DB)return;try{const s=await DB.doc("config/empresas").get();LOGOS=(s.exists&&s.data().logos)||{};}catch(e){console.warn(e);}}
/* Relê o documento antes de gravar, para não apagar o logo de outra empresa salvo em outra aba */
async function gravarLogo(chave,logo){
  const s=await DB.doc("config/empresas").get();
  const logos={...((s.exists&&s.data().logos)||{})};
  if(logo)logos[chave]=logo;else delete logos[chave];
  await DB.doc("config/empresas").set({...(s.exists?s.data():{}),logos});
  LOGOS=logos;
}
async function enviarLogo(c,arquivo){
  if(!/^image\/(png|jpeg|webp|svg\+xml|gif|bmp)$/.test(arquivo.type))return toast("Atenção: escolha uma imagem (PNG, JPG, WEBP ou SVG).");
  if(!ASSETS||!DB||!dbReady)return toast("Não foi possível anexar: o armazenamento está indisponível.","err");
  try{
    const p=await prepararImagem(arquivo);
    if(!p.w||!p.h||!p.blob)throw new Error("a imagem veio sem tamanho; envie em PNG ou JPG");
    const up=await ASSETS.upload(p.blob,{type:p.blob.type||"image/png"});
    await gravarLogo(chaveEmpresa(c.empresa),{id:up.id,url:up.url||"",nome:c.empresa});
    toast("Logo anexado.");return true;
  }catch(e){toast(`Não foi possível anexar o logo (${e.message||e.code||"arquivo não reconhecido"}).`,"err");}
}
function logoImg(logo,nome,classe){return imgMostra(logo.id,logo.url,{alt:`Logo de ${nome}`,class:classe});}

/* Empresas supervisoras que a ficha do SIAC lista ("contrato: nome | contrato: nome"); a do nosso contrato vem primeiro */
function supervisorasDe(c){
  const nosso=numContrato(cfg.contratoSup);
  return String(c.ficha?.campos?.["Empresa Supervisora"]||"").split("|").map(t=>t.trim()).filter(Boolean).map(t=>{
    const m=t.match(/^(\d{2}\s*\d{5}\/\d{4})\s*:\s*(.+)$/);return m?{contrato:m[1],nome:m[2].trim()}:{contrato:"",nome:t};
  }).sort((a,b)=>(numContrato(b.contrato)===nosso)-(numContrato(a.contrato)===nosso));
}

/* Quadro do logo na página do contrato: ao lado, a empresa, o contrato e a supervisora; embaixo, trocar e remover */
function quadroLogo(c){
  const caixa=h("div",{class:"ctp-logo"});
  const desenhar=()=>{
    const logo=logoDe(c),chave=chaveEmpresa(c.empresa);
    const mesmos=contratos.filter(x=>chaveEmpresa(x.empresa)===chave).length;
    const inp=h("input",{type:"file",accept:"image/png,image/jpeg,image/webp,image/svg+xml",hidden:true,
      onchange:async e=>{const f=e.target.files[0];e.target.value="";if(f&&await enviarLogo(c,f))desenhar();}});
    const escolher=()=>inp.click();
    const quadro=h("button",{type:"button",class:"ctp-logo-quadro"+(logo?" cheio":""),disabled:!chave,onclick:escolher,
      "aria-label":logo?"Trocar o logo da empresa":"Anexar o logo da empresa",title:logo?"Clique para trocar o logo":"Clique para anexar o logo"},
      logo?logoImg(logo,c.empresa,"ctp-logo-img"):[ctIco("imagem"),h("span",null,"Anexar logo")]);
    const confirmar=h("div",{role:"alert"});
    const supervisoras=supervisorasDe(c);
    caixa.replaceChildren(quadro,
      h("div",{class:"ctp-logo-info"},
        h("b",{class:"ctp-logo-nome"},c.empresa||"Empresa não informada"),
        h("span",{class:"ctp-logo-ct"},`Contrato ${c.numero||"sem número"}`),
        h("div",{class:"ctp-logo-sup"},
          h("small",null,supervisoras.length>1?"Empresas supervisoras":"Empresa supervisora"),
          supervisoras.length?supervisoras.map(s=>h("span",null,h("b",null,s.nome),s.contrato?` contrato ${s.contrato}`:"")):h("span",{class:"vazio"},"Não informada na ficha"))),
      h("div",{class:"ctp-logo-pe"},
        h("small",null,!chave?"Informe a empresa para anexar um logo.":mesmos>1?`O logo vale para os ${mesmos} contratos desta empresa.`:"O logo fica guardado para esta empresa."),
        logo?h("div",{class:"ctp-logo-acoes"},
          h("button",{type:"button",class:"btn small",onclick:escolher},"Trocar logo"),
          h("button",{type:"button",class:"btn small danger",onclick:()=>confirmar.replaceChildren(h("div",{class:"confirm"},"Remover o logo desta empresa?",
            h("button",{type:"button",class:"btn small danger",onclick:async()=>{try{await gravarLogo(chave,null);desenhar();}catch(e){toast("Não foi possível remover o logo.","err");}}},"Remover"),
            h("button",{type:"button",class:"btn small",onclick:()=>confirmar.replaceChildren()},"Voltar")))},"Remover")):null,
        confirmar),
      inp);
  };
  desenhar();return caixa;
}

/* Fiscais da U.L. de Altamira, com o nome como sai na ficha do SIAC */
const FISCAIS_UL=[
  {id:"paulo",curto:"Paulo",nome:"PAULO ROBERTO FONTES DA SILVA",cargo:"Chefe da Unidade Local"},
  {id:"odir",curto:"Odir",nome:"ODIR LOURINHO NASCIMENTO"},
  {id:"gabriel",curto:"Gabriel",nome:"GABRIEL FELIPE ROCHA DA FONSECA"}
];
const chaveNome=n=>normT(n).replace(/[^A-Z]/g,"");
const nomeProprio=n=>String(n||"").toLocaleLowerCase("pt-BR").replace(/\p{L}+/gu,p=>/^(da|das|de|do|dos|e)$/.test(p)?p:p[0].toLocaleUpperCase("pt-BR")+p.slice(1));
function pessoaFiscal(nome){
  const k=chaveNome(nome);if(!k)return null;
  const daUL=FISCAIS_UL.find(f=>chaveNome(f.nome)===k||chaveNome(f.curto)===k);
  return daUL||{id:k,curto:nomeProprio(String(nome).trim().split(/\s+/)[0]),nome:String(nome).trim()};
}
const listaNomes=t=>String(t||"").split(/[,;\n]/).map(x=>x.trim()).filter(Boolean);
const ehExtraFiscal=x=>/^FISCAL DO CONTRATO/.test(normT(x.k));
/* Titular: o item "Fiscal do Contrato" do cadastro (a importação da ficha atualiza) ou a ficha do SIAC.
   Substitutos: os escolhidos no cadastro ou, se ninguém mexeu, os da ficha. */
function fiscaisDe(c){
  const titular=pessoaFiscal((c.extras||[]).find(ehExtraFiscal)?.v||c.ficha?.fiscal);
  const nomes=Array.isArray(c.fiscalSubst)?c.fiscalSubst:listaNomes(c.ficha?.fiscalSubst);
  const substitutos=[];
  for(const p of nomes.map(pessoaFiscal))if(p&&p.id!==titular?.id&&!substitutos.some(x=>x.id===p.id))substitutos.push(p);
  return{titular,substitutos};
}
function avatarFiscal(p,classe){
  const partes=nomeProprio(p.nome).split(/\s+/).filter(Boolean);
  const iniciais=(partes[0]?.[0]||"")+(partes.length>1?partes[partes.length-1][0]:"");
  return h("span",{class:`fiscal-av f-${p.id} ${classe||""}`.trim(),"aria-hidden":"true"},iniciais.toUpperCase());
}
const noPapel=(c,id,papel)=>{const f=fiscaisDe(c);return papel==="subst"?f.substitutos.some(p=>p.id===id):f.titular?.id===id;};
function verContratosDoFiscal(id,papel){
  CT_FILTRO.fiscal={id,papel};CT_FILTRO.situacao="todos";CT_FILTRO.busca="";CT_PAG=null;CT_ROLAGEM=0;cur.view="cad";render();window.scrollTo(0,0);
}

/* Quadro dos fiscais na lista: quantos contratos cada um tem; o clique filtra os cartões */
function painelFiscais(aoFiltrar){
  const todos=sortContratos(contratos);
  const pessoas=[...FISCAIS_UL];
  for(const x of todos){const t=fiscaisDe(x).titular;if(t&&!pessoas.some(p=>p.id===t.id))pessoas.push(t);}
  const botao=(p,papel,rotulo)=>{
    const n=todos.filter(x=>noPapel(x,p.id,papel)).length,ativo=CT_FILTRO.fiscal?.id===p.id&&CT_FILTRO.fiscal.papel===papel;
    return h("button",{type:"button",class:"chip ct-filtro","data-fiscal":`${p.id}-${papel}`,"aria-pressed":String(ativo),disabled:!n&&!ativo,
      "aria-label":`${rotulo} em ${n} contrato(s): ${nomeProprio(p.nome)}`,onclick:()=>{CT_FILTRO.fiscal=ativo?null:{id:p.id,papel};aoFiltrar(`${p.id}-${papel}`);}},`${rotulo} em ${n}`);
  };
  const sup=fichaSup(),supT=pessoaFiscal((cfg.dadosSup||[]).find(ehExtraFiscal)?.v||sup?.fiscal),supS=listaNomes(sup?.fiscalSubst).map(pessoaFiscal);
  return[h("div",{class:"ct-fiscais",role:"group","aria-label":"Fiscais da Unidade Local de Altamira"},pessoas.map(p=>
    h("div",{class:`ct-fiscal f-${p.id}`},avatarFiscal(p),
      h("div",null,h("b",null,nomeProprio(p.nome)),
        h("small",null,p.cargo||(FISCAIS_UL.includes(p)?"Fiscal da U.L. de Altamira":"Fora da equipe da U.L.")),
        h("div",{class:"chips"},botao(p,"titular","Fiscal"),botao(p,"subst","Substituto")))))),
    supT?h("p",{class:"hint ct-fiscal-sup"},`Contrato de supervisão ${cfg.contratoSup||""}: fiscal ${nomeProprio(supT.nome)}${supS.length?`; substituto ${supS.map(p=>nomeProprio(p.nome)).join(", ")}`:""}.`):null];
}

/* Fiscais na página do contrato. Vale o que está na ficha do SIAC, mesmo que a planilha financeira traga outro nome */
function blocoFiscais(c){
  const{titular,substitutos}=fiscaisDe(c);
  const linha=(p,papel,rotulo)=>h("button",{type:"button",class:`ctp-fiscal f-${p.id}`,title:`Ver os contratos em que ${p.curto} é ${rotulo.toLowerCase()}`,onclick:()=>verContratosDoFiscal(p.id,papel)},
    avatarFiscal(p),h("span",null,h("small",null,rotulo),h("b",null,nomeProprio(p.nome)),p.cargo?h("span",{class:"tag"},p.cargo):null));
  return[
    titular?linha(titular,"titular","Fiscal do contrato"):h("p",{class:"hint"},"Fiscal não informado. Use “Editar” para escolher."),
    ...substitutos.map(p=>linha(p,"subst","Substituto"))];
}

/* Escolha dos fiscais no formulário */
function escolhaFiscais(r,mudou){
  const caixa=h("div",{class:"ct-escolha"});
  const desenhar=foco=>{
    const{titular,substitutos}=fiscaisDe(r);
    const pessoas=[...FISCAIS_UL];
    for(const p of[titular,...substitutos])if(p&&!pessoas.some(x=>x.id===p.id))pessoas.push(p);
    const gravarSubst=lista=>{
      const daFicha=listaNomes(r.ficha?.fiscalSubst).map(pessoaFiscal).filter(p=>p.id!==fiscaisDe(r).titular?.id).map(p=>p.id).sort().join();
      if(lista.map(p=>p.id).sort().join()===daFicha)delete r.fiscalSubst;else r.fiscalSubst=lista.map(p=>p.nome);
    };
    const sel=h("select",{id:"ct-fiscal",onchange:e=>{
        const novo=pessoas.find(p=>p.id===e.target.value),extras=r.extras=r.extras||[];
        let x=extras.find(ehExtraFiscal);if(!x){x={k:"Fiscal do Contrato",v:""};extras.push(x);}
        x.v=novo?novo.nome:"";
        if(Array.isArray(r.fiscalSubst))r.fiscalSubst=r.fiscalSubst.filter(n=>pessoaFiscal(n)?.id!==novo?.id);
        mudou();desenhar("ct-fiscal");}},
      titular&&r.ficha?.fiscal?null:h("option",{value:"",selected:!titular},"Não informado"),
      pessoas.map(p=>h("option",{value:p.id,selected:titular?.id===p.id},nomeProprio(p.nome))));
    caixa.replaceChildren(
      h("div",{class:"field"},h("label",{class:"lbl",for:"ct-fiscal"},"Fiscal do contrato"),sel),
      h("div",{class:"field"},h("span",{class:"lbl"},"Substitutos"),
        h("div",{class:"chips"},pessoas.filter(p=>p.id!==titular?.id).map(p=>h("label",{class:"chip"},
          h("input",{type:"checkbox",id:"ct-subst-"+p.id,checked:substitutos.some(x=>x.id===p.id),onchange:e=>{
            const atuais=fiscaisDe(r).substitutos.filter(x=>x.id!==p.id);
            gravarSubst(e.target.checked?[...atuais,p]:atuais);mudou();desenhar("ct-subst-"+p.id);}}),nomeProprio(p.nome))))));
    if(foco)caixa.querySelector("#"+foco)?.focus();
  };
  desenhar();return caixa;
}

/* Situação do contrato no mês de referência (a mesma regra do painel inicial) */
function situacaoContrato(c,ym){
  const ini=`${ym}-01`;
  if(!c.termino)return{vencido:false,cls:"mid",texto:"Sem data de término"};
  if(c.termino<ini)return{vencido:true,cls:"bad",texto:`Vencido em ${fmtData(c.termino)}`};
  if(diasEntre(ini,c.termino)<=90)return{vencido:false,cls:"mid",texto:`Termina em ${fmtData(c.termino)}`};
  return{vencido:false,cls:"",texto:`Vigente até ${fmtData(c.termino)}`};
}

/* Travessia urbana tem quilometragem própria (SNV 230U...) e não entra na régua da rodovia */
const ehTravessia=c=>/^\d{3}U/.test(c.snvIni||"");
const temKm=c=>extensao(c)!=null;
const textoTrecho=c=>temKm(c)?`km ${fmt2(c.kmIni)} a ${fmt2(c.kmFim)}`:"km não cadastrado";

/* Régua: onde o trecho do contrato fica dentro do total supervisionado na mesma rodovia */
function reguaKm(c,comEscala){
  if(!temKm(c)||ehTravessia(c))return null;
  const base=[...contratos.filter(x=>x.id!==c.id),c].filter(x=>temKm(x)&&!ehTravessia(x)&&x.rodovia===c.rodovia);
  const kms=base.flatMap(x=>[parseFloat(x.kmIni),parseFloat(x.kmFim)]);
  const min=Math.min(...kms),max=Math.max(...kms);
  if(!(max>min))return null;
  const a=Math.min(parseFloat(c.kmIni),parseFloat(c.kmFim)),b=Math.max(parseFloat(c.kmIni),parseFloat(c.kmFim));
  const largura=Math.max(1.2,(b-a)/(max-min)*100),esquerda=Math.min(100-largura,(a-min)/(max-min)*100);
  const rotulo=`Trecho do ${textoTrecho(c)}, dentro do intervalo supervisionado do km ${fmt2(min)} ao km ${fmt2(max)}`;
  const barra=h("span",{class:"ct-regua",role:"img","aria-label":rotulo,title:rotulo},h("i",{style:`left:${esquerda}%;width:${largura}%`}));
  return comEscala?h("div",{class:"ct-regua-bloco"},barra,h("div",{class:"ct-escala"},h("span",null,`km ${fmt2(min)}`),h("span",null,`km ${fmt2(max)}`))):barra;
}

function cartaoResumo(c){
  const s=situacaoContrato(c,cur.ym);
  return h("button",{type:"button",class:"ct-card"+(s.vencido?" vencido":""),id:"cad-"+c.id,onclick:()=>abrirContrato(c)},
    h("span",{class:"ct-topo"},h("span",{class:"ct-num"},c.numero||"Sem número"),h("span",{class:("pill "+s.cls).trim()},s.texto)),
    h("span",{class:"ct-quem"},logoDe(c)?logoImg(logoDe(c),c.empresa,"ct-logo"):h("span",{class:"ct-logo vazio"},ctIco("empresa")),
      h("span",{class:"ct-emp",title:c.empresa||null},c.empresa||"Empresa não informada")),
    h("span",{class:"ct-trecho"},h("span",null,textoTrecho(c)),h("b",null,temKm(c)?`${fmt2(extensao(c))} km`:"")),
    reguaKm(c)||h("span",{class:"ct-sem-regua"},ehTravessia(c)?"Travessia urbana":""),
    h("span",{class:"ct-valor"},h("span",null,"Valor PI"),h("b",null,fmtMoeda(c.valorPI)||"Não informado")),
    fiscaisDe(c).titular?h("span",{class:"ct-resp"},avatarFiscal(fiscaisDe(c).titular,"mini"),h("span",null,"Fiscal: ",h("b",null,fiscaisDe(c).titular.curto))):h("span",{class:"ct-resp hint"},"Fiscal não informado"),
    h("span",{class:"ct-prods"},(c.produtos||[]).length?ORDEM.filter(p=>c.produtos.includes(p)).map(p=>h("span",{class:"tag"},"RT-"+p)):h("span",{class:"hint"},"Nenhum produto marcado")));
}

/* Cabeçalho da página, busca, filtro e grade de cartões. `previa` = conferência de fichas em andamento */
function secaoContratos(previa){
  const {y,m}=ymParts(cur.ym);
  const resumo=h("div",{class:"sub","aria-live":"polite"});
  const grade=h("div",{class:"ct-grade"});
  const painel=h("div",{class:"ct-painel"});
  const filtros=h("div",{class:"chips",role:"group","aria-label":"Filtrar por situação"});
  const busca=h("input",{type:"search",class:"ct-busca",value:CT_FILTRO.busca,placeholder:"Buscar por número, empresa, fiscal ou SNV","aria-label":"Buscar contrato"});
  const desenhar=focoFiscal=>{
    painel.replaceChildren(...painelFiscais(desenhar).filter(Boolean));
    if(typeof focoFiscal==="string")painel.querySelector(`[data-fiscal="${focoFiscal}"]`)?.focus({preventScroll:true});
    const todos=sortContratos(contratos),vencidos=todos.filter(c=>situacaoContrato(c,cur.ym).vencido);
    const grupos=[["todos","Todos",todos],["vigentes","Vigentes",todos.filter(c=>!vencidos.includes(c))],["vencidos","Vencidos",vencidos]];
    filtros.replaceChildren(...grupos.map(([k,t,l])=>h("button",{type:"button",class:"chip ct-filtro","aria-pressed":String(CT_FILTRO.situacao===k),
      onclick:()=>{CT_FILTRO.situacao=k;desenhar();}},`${t} (${l.length})`)));
    const q=normT(CT_FILTRO.busca.trim()),qn=q.replace(/[^0-9A-Z]/g,"");
    const lista=grupos.find(g=>g[0]===CT_FILTRO.situacao)[2].filter(c=>{
      if(CT_FILTRO.fiscal&&!noPapel(c,CT_FILTRO.fiscal.id,CT_FILTRO.fiscal.papel))return false;
      if(!q)return true;
      const alvo=normT([c.numero,c.empresa,c.snvIni,c.snvFim,fiscaisDe(c).titular?.nome].join(" "));
      return alvo.includes(q)||(qn&&alvo.replace(/[^0-9A-Z]/g,"").includes(qn));});
    resumo.textContent=`${lista.length===todos.length?`${todos.length} contrato(s)`:`${lista.length} de ${todos.length} contrato(s)`}. Situação na medição de ${MESES[m-1].toLowerCase()}/${y}. Clique em um cartão para abrir o contrato.`;
    grade.replaceChildren(...(lista.length?lista.map(cartaoResumo):[h("p",{class:"empty"},todos.length?"Nenhum contrato com esse filtro.":"Nenhum contrato cadastrado ainda. Use “Adicionar contrato”.")]));
  };
  busca.addEventListener("input",()=>{CT_FILTRO.busca=busca.value;desenhar();});
  CT_REDESENHAR=desenhar;desenhar();
  return h("section",{class:"ct-secao"},
    h("div",{class:"head"},h("div",null,h("h1",null,"Contratos"),resumo),
      h("button",{type:"button",class:"btn primary",onclick:()=>abrirContrato({id:"novo-"+Date.now(),numero:"",empresa:"",rodovia:"BR-230/PA",produtos:[]},true)},"Adicionar contrato")),
    previa||null,
    painel,
    h("div",{class:"ct-barra"},busca,filtros),
    grade);
}

/* ---- Página do contrato: leitura ---- */
const ctDado=(rotulo,valor)=>h("div",{class:"ct-dado"},h("dt",null,rotulo),h("dd",{class:valor?null:"vazio"},valor||"Não informado"));
const ctDados=(...itens)=>h("dl",{class:"ct-dados"},...itens);
const ctCartao=(titulo,...filhos)=>h("section",{class:"ctp-cartao"},h("h2",null,titulo),...filhos);
const ctSecao=(icone,titulo,...filhos)=>h("section",{class:"ctp-cartao"},h("h2",null,ctIco(icone),titulo),...filhos);
const ctLinha=(icone,rotulo,valor,classe)=>h("div",{class:("ctp-linha "+(classe||"")).trim()},ctIco(icone),
  h("div",null,h("dt",null,rotulo),h("dd",{class:valor?null:"vazio"},valor||"Não informado")));
const ctNum=v=>parseFloat(v)||0;
const ctPct=v=>v.toLocaleString("pt-BR",{maximumFractionDigits:1})+"%";
const ctBarra=(rotulo,pct,cls)=>h("div",{class:"ctp-prog"},h("div",{class:"ctp-prog-txt"},h("span",null,rotulo),h("b",null,ctPct(pct))),
  h("div",{class:"ctp-barra "+(cls||""),role:"progressbar","aria-label":rotulo,"aria-valuemin":"0","aria-valuemax":"100","aria-valuenow":String(Math.round(pct))},h("i",{style:`width:${Math.max(0,Math.min(100,pct))}%`})));
const ctBloco=(cor,rotulo,valor,extra)=>h("div",{class:"ctp-tile "+cor},h("span",null,rotulo),h("b",null,valor),extra?h("small",null,extra):null);
const ctTabela=(colunas,linhas,numericas)=>h("div",{class:"tblwrap"},h("table",{class:"t"},
  h("thead",null,h("tr",null,colunas.map((t,i)=>h("th",{class:numericas.includes(i)?"num":null},t)))),
  h("tbody",null,linhas.map(l=>h("tr",null,l.map((v,i)=>h("td",{class:numericas.includes(i)?"num":null},v)))))));

/* Valores do contrato, no cartão com a cor do tema */
function cartaoValores(c){
  const pi=ctNum(c.valorPI),reaj=ctNum(c.valorR),total=pi+reaj,f=c.ficha||{};
  /* preço inicial e aditivos vêm da ficha; só aparecem se ela ainda bate com o PI vigente do cadastro */
  const fichaConfere=f.pi!=null&&Math.abs(ctNum(f.piVigente)-pi)<0.01;
  const parte=(rotulo,valor)=>h("div",null,h("span",null,rotulo),h("b",null,valor||"Não informado"));
  const grupo=(titulo,...partes)=>[h("h3",null,titulo),h("div",{class:"ctp-partes"},...partes)];
  return h("section",{class:"ctp-valores"},
    h("h2",null,ctIco("empenho"),"Valores"),
    h("div",{class:"ctp-total"},h("span",null,"Valor total do contrato"),h("b",null,total?fmtMoeda(total):"Não informado"),h("small",null,"PI vigente mais reajuste")),
    h("div",{class:"ctp-partes"},
      fichaConfere?parte("Preço inicial (PI)",fmtMoeda(f.pi)):null,
      fichaConfere?parte("Aditivos",fmtMoeda(ctNum(f.aditivos))):null,
      parte("PI vigente",fmtMoeda(c.valorPI)),
      parte("Reajuste",fmtMoeda(c.valorR))),
    f.pi!=null&&!fichaConfere?h("p",null,"O PI vigente do cadastro é diferente do que está na ficha do SIAC importada."):null,
    f.campos?[...grupo("Fonte de recursos",parte("Percentual do OGU",daFicha(c,"Percentual do OGU")),parte("Entidade externa",daFicha(c,"Entidade Externa")),parte("Percentual da entidade",daFicha(c,"Percentual da Entidade"))),
      ...grupo("Garantia de execução do contrato",parte("Tipo",daFicha(c,"Garantia - Tipo")),parte("Percentual",daFicha(c,"Garantia - Percentual")))]:null);
}

/* Execução e empenhos pela planilha financeira (Áreas comuns), até o mês de referência */
function cartoesExecucao(c){
  const F=finPara(cur.ym),it=F?.itens?.[numContrato(c.numero)];
  const linhas=(it?.fin||[]).filter(x=>x.ym<=cur.ym).sort((a,b)=>a.ym.localeCompare(b.ym));
  const u=linhas[linhas.length-1],emp=it?.emp||[],saida=[];
  const pi=ctNum(c.valorPI);
  const detalhes=(titulo,...filhos)=>h("details",null,h("summary",{class:"lbl",style:"cursor:pointer"},titulo),...filhos);
  if(u){
    const saldo=pi-ctNum(u.exeAc);
    const todas=[...linhas].reverse();
    const resumida=ctTabela(["Medição","Medido (PI)","Reajuste","Total no mês"],
      todas.slice(0,6).map(x=>[`${x.med}ª · ${ymRot(x.ym)}`,fmtMoeda(x.exe),fmtMoeda(x.rm),fmtMoeda(x.tot)]),[1,2,3]);
    const completa=ctTabela(["Medição","Mês","Previsto (PI)","Medido (PI)","Reajuste","Total no mês","Total acumulado"],
      todas.map(x=>[`${x.med}ª`,ymRot(x.ym),fmtMoeda(x.prev),fmtMoeda(x.exe),fmtMoeda(x.rm),fmtMoeda(x.tot),fmtMoeda(x.totAc)]),[2,3,4,5,6]);
    saida.push(ctSecao("execucao","Execução financeira",
      h("p",{class:"hint"},`Pela planilha financeira, até a ${u.med}ª medição (${ymRot(u.ym)}).`),
      pi?ctBarra("Quanto do PI vigente já foi medido",ctNum(u.exeAc)/pi*100):null,
      h("div",{class:"ctp-tiles"},
        ctBloco("azul","Medido a preços iniciais",fmtMoeda(u.exeAc)),
        ctBloco(saldo<0?"vermelho":"ambar","Saldo a medir (PI)",pi?fmtMoeda(saldo):"Sem PI"),
        ctBloco("azul","Reajuste acumulado",fmtMoeda(u.ra)),
        ctBloco("verde","Total medido com reajuste",fmtMoeda(u.totAc))),
      h("h3",null,"Últimas medições"),resumida,
      detalhes(`Tabela completa (${todas.length} medições)`,completa)));
  }else saida.push(ctSecao("execucao","Execução financeira",h("p",{class:"hint"},"Não há medições deste contrato na planilha financeira até este mês. Importe em Áreas comuns.")));
  if(emp.length){
    const soma=f=>emp.reduce((a,e)=>a+f(e),0);
    const empenhado=soma(e=>ctNum(e.val)+ctNum(e.aj)),usado=soma(e=>ctNum(e.cons)),saldo=soma(e=>ctNum(e.saldo));
    saida.push(ctSecao("empenho","Empenhos",
      h("p",{class:"hint"},`Situação da planilha financeira importada${F.ym?` em ${ymRot(F.ym)}`:""}.`),
      h("div",{class:"ctp-tiles"},ctBloco("azul","Empenhado",fmtMoeda(empenhado)),ctBloco("azul","Utilizado",fmtMoeda(usado),empenhado?ctPct(usado/empenhado*100)+" do empenhado":""),ctBloco(saldo<0?"vermelho":"verde","Saldo de empenho",fmtMoeda(saldo))),
      detalhes(`Notas de empenho (${emp.length})`,
        ctTabela(["Nota de empenho","Valor com ajuste","Utilizado","Saldo"],emp.map(e=>[e.doc,fmtMoeda(ctNum(e.val)+ctNum(e.aj)),fmtMoeda(e.cons),fmtMoeda(e.saldo)]),[1,2,3]))));
  }else saida.push(ctSecao("empenho","Empenhos",h("p",{class:"hint"},"Não há empenhos deste contrato na planilha financeira importada. Importe em Áreas comuns.")));
  return saida;
}

/* Dado do contrato: vale o que está no cadastro ("outros dados", editável) e, na falta dele, a ficha do SIAC */
const CT_CAMPOS_EXTRA={cnpj:/^CNPJ/,processo:/PROCESSO/,edital:/^EDITAL/,fiscal:/^FISCAL DO CONTRATO/,dataBase:/^DATA.?BASE/,assinatura:/^DATA DE ASSINATURA/};
function infoContrato(c){
  const f=c.ficha||{},extras=(c.extras||[]).filter(x=>x.k||x.v),usados=new Set();
  const de=(chave,daFicha)=>{const e=extras.find(x=>CT_CAMPOS_EXTRA[chave].test(normT(x.k)));if(e)usados.add(e);return(e&&e.v)||daFicha||"";};
  const dados={
    cnpj:de("cnpj",f.cnpj),processo:de("processo",f.processo),edital:de("edital",f.edital),fiscal:de("fiscal",f.fiscal),
    dataBase:de("dataBase",f.dataBase?fmtDB(f.dataBase):""),assinatura:de("assinatura",fmtData(f.assinatura)),
    objeto:c.objeto||f.objeto||""
  };
  dados.outros=extras.filter(x=>!usados.has(x));
  return dados;
}

/* Um campo da ficha do SIAC, como está escrito nela */
const daFicha=(c,rotulo)=>c.ficha?.campos?.[rotulo]||"";
const ctLargo=(rotulo,valor)=>{const d=ctDado(rotulo,valor);d.classList.add("largo");return d;};
const ctGrupo=(titulo,...itens)=>[h("h3",null,titulo),ctDados(...itens)];
const origemFicha=c=>{const f=c.ficha;if(!f)return"Sem ficha do SIAC importada para este contrato.";
  if(!f.campos)return"A ficha guardada é de uma leitura antiga. Importe o PDF de novo, em Contratos, para ver todos os campos.";
  return`Ficha do SIAC${f.emitidaEm?` emitida em ${fmtData(f.emitidaEm)}`:""}: ${f.arquivo||""}`;};

function cartaoCadastro(c){
  const f=c.ficha||{},d=infoContrato(c),v=r=>daFicha(c,r);
  return ctSecao("contrato","Cadastro básico",
    quadroLogo(c),
    h("dl",{class:"ctp-linhas"},
      ctLinha("empresa","Empresa executora",c.empresa),
      ctLinha("cnpj","CNPJ",d.cnpj),
      ctLinha("contrato","Número do contrato",c.numero),
      ctLinha("objeto","Objeto do contrato",d.objeto,"longo")),
    ctGrupo("Licitação",
      ctDado("Lei",v("LICITAÇÃO")),ctDado("Tipo de licitação",v("Tipo de Licitação")),ctDado("Modalidade",v("Modalidade")),
      ctDado("Nº do edital",d.edital),ctDado("Número do processo",d.processo),ctLargo("Motivo",v("Motivo"))),
    ctGrupo("Classificação",
      ctDado("Órgão de origem",v("Orgão de Origem")),ctDado("Modal do contrato",v("Modal do Contrato")),ctDado("Tipo do contrato",v("Tipo do Contrato")||f.tipo),
      ctLargo("Tipo de intervenção",v("Tipo de Intervenção")||f.intervencao),
      ctDado("Programa DNIT",v("Programa DNIT")),ctDado("Regime de execução",v("Regime Execução")),ctDado("Administração do contrato",v("Administração Contrato")),
      ctDado("Lotes",v("Lotes")),ctDado("PIN",v("PIN"))),
    ctGrupo("Situação",
      ctDado("Situação do contrato",v("Situação do Contrato")||f.situacao),ctDado("Situação da obra/serviço",v("Situação da Obra/Serviço")),ctDado("Situação no TCU",v("Situação TCU"))),
    ctGrupo("Convênio",ctDado("Órgão convenente",v("Órgão Convenente")),ctDado("Nº do convênio",v("Nº do Convênio"))),
    d.outros.length?ctGrupo("Outros dados do cadastro",d.outros.map(x=>ctDado(x.k||"Item",x.v))):null,
    h("p",{class:"hint"},origemFicha(c)));
}

function cartaoUnidades(c){
  const v=r=>daFicha(c,r),pessoa=r=>nomeProprio(v(r));
  return ctSecao("local","Unidades responsáveis",
    ctDados(
      ctLargo("Unidade de lavratura",v("Unid. de Lavratura")),ctLargo("Unidade gestora",v("Unidade Gestora")),
      ctLargo("Unidade responsável pela fiscalização",v("Unid. Resp. Fiscalização")),ctLargo("Unidade responsável pela gestão do pagamento",v("Unid. Resp. Gestão Pag.")),
      ctLargo("Unidade local (UL)",v("Unidade Local (UL)")||c.ficha?.ul)),
    h("h3",null,"Fiscais do contrato"),...blocoFiscais(c),
    ctGrupo("Gestão e fiscalização administrativa",
      ctDado("Fiscal administrativo",pessoa("Fiscal Administrativo")),ctDado("Fiscal administrativo substituto",pessoa("Fiscal Adm. Substituto")),
      ctDado("Gestor titular",pessoa("Gestor Titular")),ctDado("Gestor substituto",pessoa("Gestor Substituto"))));
}

function cartaoLocalizacao(c){
  const f=c.ficha||{},segs=f.segs||[];
  return ctSecao("trecho","Localização da obra",
    ctDados(ctDado("Rodovia",c.rodovia),ctDado("Trecho",temKm(c)?textoTrecho(c):""),ctDado("Extensão",temKm(c)?`${fmt2(extensao(c))} km`:""),ctDado("SNV inicial",c.snvIni),ctDado("SNV final",c.snvFim),
      ctDado("Extensão total na ficha",f.extTotal!=null?`${fmt2(f.extTotal)} km`:"")),
    reguaKm(c,true),
    segs.length?[h("h3",null,segs.length>1?`Segmentos na ficha do SIAC (${segs.length})`:"Segmento na ficha do SIAC"),
      h("div",{class:"ctp-segs"},segs.map(s=>h("div",{class:"ctp-seg"},
        h("div",{class:"ctp-seg-topo"},h("b",null,`${s.via||""} ${s.uf||""}`.trim()),h("span",null,`km ${fmt2(s.kmIni)} a ${fmt2(s.kmFim)}`),h("span",{class:"tag"},`${fmt2(s.ext)} km`)),
        ctDados(ctDado("Subtrecho",s.subtrecho),ctDado("PNV inicial",s.pnvIni),ctDado("PNV final",s.pnvFim),ctDado("Município(s)",s.municipios))))),
      h("p",{class:"hint"},"Fichas antigas podem usar o km de uma versão anterior do SNV. Os relatórios usam o trecho do cadastro, mostrado acima.")]:null);
}

function cartaoDatas(c){
  const f=c.ficha||{},d=infoContrato(c),v=r=>daFicha(c,r),dias=prazo(c),{y,m}=ymParts(cur.ym);
  const fimMes=new Date(Date.UTC(y,m,0)).toISOString().slice(0,10);
  const corridos=dias>0?(diasEntre(c.inicio,fimMes)+1)/dias*100:null;
  const qtd=r=>v(r)?`${v(r)} dias`:"";
  const difere=(f.iniServ&&c.inicio!==f.iniServ)||(f.fimServ&&c.termino!==f.fimServ);
  return ctSecao("data","Datas",
    ctGrupo("Formalização",ctDado("Data da proposta",v("Data da Proposta")),ctDado("Data da aprovação",v("Data da Aprovação")),ctDado("Data da assinatura",d.assinatura),ctDado("Data da publicação",v("Data da Publicação"))),
    ctGrupo("Prazo de execução",
      ctDado("Início dos serviços",fmtData(c.inicio)),ctDado("Término dos serviços (com aditivos)",fmtData(c.termino)),ctDado("Previsão inicial do término",v("Prev. Inicial do Término")),
      ctDado("Prazo de execução inicial",qtd("Nº dias (Prazo de Execução)")),ctDado("Dias prorrogados",qtd("Nº de Dias Prorrogados")),ctDado("Dias paralisados",qtd("Nº de Dias Paralisados")),
      ctDado("Dias para a execução",qtd("Nº dias para a Execução")||(dias!=null?`${dias} dias`:"")),ctDado("Contagem",v("Contagem"))),
    corridos!=null?ctBarra(`Prazo decorrido até o fim de ${MESES[m-1].toLowerCase()}/${y}`,Math.max(0,Math.min(100,corridos)),corridos>=100?"vermelho":corridos>=80?"ambar":"verde"):null,
    difere?h("p",{class:"hint"},`Na ficha do SIAC: início ${fmtData(f.iniServ)} e término ${fmtData(f.fimServ)}.`):null,
    ctGrupo("Vigência",ctDado("Início da vigência",v("Início da Vigência")||fmtData(f.iniVig)),ctDado("Término da vigência",v("Término da Vigência")||fmtData(f.fimVig)),ctDado("Prazo de vigência",qtd("Prazo de Vigência"))),
    ctGrupo("Ordem de serviço",ctDado("Número da OS/OF",v("Número da OS/OF")),ctDado("Emissão da OS/OF",v("Data Emissão da OS/OF")),ctDado("Assinatura da OS",v("Data Assinatura da OS"))));
}

function cartaoReajuste(c){
  const d=infoContrato(c),v=r=>daFicha(c,r);
  return ctSecao("reajuste","Reajustamento",
    ctDados(ctDado("Forma de cálculo",v("Forma de Cálculo")),ctDado("Data-base",d.dataBase),ctDado("Data dos índices iniciais",v("Data dos Índices Iniciais")),ctDado("Mês de mudança dos índices",v("Mês Mudança Índices")),
      ctDado("Total reajustamento",fmtMoeda(c.valorR))));
}

function cartaoDesempenho(c){
  const idc=daFicha(c,"Desempenho Contratual Parcial"),em=c.ficha?.emitidaEm;
  return ctSecao("desempenho","Índice de desempenho contratual",
    idc?h("div",{class:"ctp-idc"},h("b",null,idc),h("span",null,"Desempenho contratual parcial",em?h("small",null,`Valor na ficha emitida em ${fmtData(em)}`):null))
       :h("p",{class:"hint"},c.ficha?.campos?"A ficha não informa o índice.":origemFicha(c)));
}

function cartaoObservacoes(c){
  const obs=c.ficha?.obs||[];
  return ctSecao("nota","Observações",
    obs.length?h("ul",{class:"ctp-obs"},obs.map(t=>h("li",null,t))):h("p",{class:"hint"},c.ficha?.campos?"A ficha não traz observações.":origemFicha(c)));
}

/* ART de obra da construtora, lida do PDF do CREA por extrair_arts.py (c.art) */
function cartaoArt(c){
  const a=c.art;
  if(!a)return ctSecao("art","ART de obra",h("p",{class:"hint"},"Nenhuma ART de obra lida para este contrato. Coloque o PDF na pasta ARTs e rode a leitura das ARTs (extrair_arts.py)."));
  const r=a.responsavel||{};
  return ctSecao("art","ART de obra",
    ctDados(ctDado("Responsável técnico",r.nome),ctDado("Título profissional",r.titulo),ctDado("Registro no CREA",r.registro),ctDado("RNP",r.rnp)),
    ctGrupo("Registro da ART",
      ctDado("Número",a.numero),ctDado("Registrada em",fmtData(a.registradaEm)),ctDado("Taxa",a.taxa===0?"Isenta":a.taxa!=null?fmtMoeda(a.taxa):""),
      ctDado("Forma",a.forma),ctDado("Vínculo",a.vinculo)),
    ctGrupo("O que a ART declara",
      ctDado("Empresa contratada",a.empresa),ctDado("Contrato",a.contratoNaArt),ctDado("Celebrado em",fmtData(a.celebradoEm)),
      ctDado("Valor do contrato",a.valorContrato!=null?fmtMoeda(a.valorContrato):""),ctDado("Início",fmtData(a.inicio)),ctDado("Previsão de término",fmtData(a.previsaoTermino))),
    (a.atividades||[]).length?[h("h3",null,`Atividades técnicas (${a.atividades.length})`),
      ctTabela(["Atividade","Item","Quantidade","Unidade"],a.atividades.map(x=>[x.atividade,x.item,fmt2(x.quantidade),x.unidade]),[2])]:null,
    a.observacoes?ctDados(ctLargo("Observações da ART",a.observacoes)):null,
    (a.conferir||[]).length?[h("h3",null,"Conferir"),h("ul",{class:"ctp-obs"},a.conferir.map(t=>h("li",null,t)))]:null,
    h("p",{class:"hint"},`Arquivo: ${a.arquivo||""}. As páginas da ART ficam em Áreas comuns e entram no RT-01.`));
}

/* Modelo único, igual para todos os contratos (a posição de um cartão nunca muda de um contrato para outro):
   1ª linha: cadastro à esquerda; valores e o que os acompanha à direita
   2ª linha: unidades responsáveis e datas
   depois, em largura inteira: localização, ART de obra, execução financeira e empenhos
   Os cartões de uma mesma linha esticam até a mesma altura. Em tela estreita vira uma coluna, nessa ordem. */
function paginaDados(c){
  const prods=ORDEM.filter(p=>(c.produtos||[]).includes(p));
  const inteiro=cartao=>{cartao.classList.add("inteiro");return cartao;};
  return[h("div",{class:"ctp-modelo"},
    h("div",{class:"ctp-coluna"},cartaoCadastro(c)),
    h("div",{class:"ctp-coluna"},cartaoValores(c),cartaoReajuste(c),cartaoDesempenho(c),cartaoObservacoes(c),
      ctSecao("produtos","Aparece nos produtos",prods.length?h("div",{class:"chips"},prods.map(p=>h("button",{type:"button",class:"chip",title:"Abrir "+PROD[p].nome,onclick:()=>irProd(p)},"RT-"+p))):h("p",{class:"hint"},"Nenhum produto marcado."))),
    cartaoUnidades(c),cartaoDatas(c),
    inteiro(cartaoLocalizacao(c)),
    inteiro(cartaoArt(c)),
    ...cartoesExecucao(c).map(inteiro))];
}

function formularioContrato(r,mudou){
  const set=k=>x=>{r[k]=x;mudou();};
  const f=(rot,k,o)=>campo(rot,`ct-${k}`,r[k],set(k),o);
  const num={type:"number",step:"0.01"},data={type:"date"};
  const bloco=ctCartao;
  return[
    bloco("Identificação",h("div",{class:"grid2"},f("Nº do contrato","numero"),f("Empresa","empresa"),f("Rodovia","rodovia")),
      campo("Objeto do contrato","ct-objeto",r.objeto??r.ficha?.objeto,set("objeto"),{area:true,rows:3})),
    bloco("Trecho",h("div",{class:"grid2"},f("km inicial","kmIni",num),f("km final","kmFim",num),f("SNV inicial","snvIni"),f("SNV final","snvFim"))),
    bloco("Prazo e valores",h("div",{class:"grid2"},f("Data de início","inicio",data),f("Data de término (com aditivos)","termino",data),f("Valor PI (R$)","valorPI",num),f("Reajuste (R$)","valorR",num))),
    bloco("Aparece nos produtos",h("div",{class:"chips"},ORDEM.map(p=>h("label",{class:"chip"},h("input",{type:"checkbox",checked:(r.produtos||[]).includes(p),
      onchange:e=>{r.produtos=(r.produtos||[]).filter(x=>x!==p);if(e.target.checked)r.produtos.push(p);mudou();}}),"RT-"+p)))),
    bloco("Fiscalização",escolhaFiscais(r,mudou)),
    bloco("Outros dados (CNPJ, processo…)",extrasEditor(r,mudou,ehExtraFiscal))
  ];
}

/* ---- Página do contrato: abrir, editar, salvar e excluir ---- */
function abrirContrato(contrato,editar=false){
  if(CT_PAG?.alterado&&CT_PAG.id!==contrato.id){
    toast(`Atenção: salve ou cancele as alterações do contrato ${CT_PAG.rascunho.numero||"novo"} antes de abrir outro.`);
  }else if(!(CT_PAG?.alterado&&CT_PAG.id===contrato.id)){
    CT_PAG={id:contrato.id,novo:!contratos.some(x=>x.id===contrato.id),base:contrato,rascunho:editar?clonar(contrato):null,alterado:false,aviso:null};
  }
  if(cur.view==="cad")CT_ROLAGEM=window.scrollY;
  cur.view="contrato";render();window.scrollTo(0,0);
  if(CT_PAG.rascunho)document.querySelector(".ctp input")?.focus();
}

const ICO_VOLTAR='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function voltarContratos(){
  const id=CT_PAG?.id;CT_PAG=null;cur.view="cad";render();
  window.scrollTo(0,CT_ROLAGEM);document.getElementById("cad-"+id)?.focus({preventScroll:true});
}

function renderContrato(v){
  const P=CT_PAG;
  const original=P&&(P.novo?P.base:contratos.find(x=>x.id===P.id));
  if(!original){CT_PAG=null;cur.view="cad";render();return;}
  const editando=!!P.rascunho,s=situacaoContrato(original,cur.ym);
  const redesenhar=()=>{if(cur.view==="contrato")render();};
  const aviso=h("div",{role:"alert"});
  const confirmar=(texto,rotulo,acao)=>{aviso.replaceChildren(h("div",{class:"confirm"},texto,
    h("button",{type:"button",class:"btn small danger",onclick:acao},rotulo),
    h("button",{type:"button",class:"btn small",onclick:()=>aviso.replaceChildren()},"Continuar editando")));aviso.scrollIntoView({block:"nearest"});};
  const erro=texto=>{aviso.replaceChildren(h("div",{class:"confirm"},texto));aviso.scrollIntoView({block:"nearest"});};
  const desistir=depois=>{if(P.novo)return voltarContratos();P.rascunho=null;P.alterado=false;depois();};
  const comConfirmacao=async depois=>{
    if(!P.alterado||await avisoPerda({itens:[`Alterações não salvas no contrato ${P.rascunho.numero||"novo"}.`],sair:"Descartar alterações",ficar:"Continuar editando"}))desistir(depois);};

  async function salvar(){
    const r=P.rascunho;r.numero=String(r.numero||"").trim();
    if(!r.numero)return erro("Preencha o número do contrato.");
    const repetido=contratos.find(x=>x.id!==original.id&&(idDe(x.numero)===idDe(r.numero)||x.id===idDe(r.numero)));
    if(repetido)return erro(`Já existe um contrato com o número ${repetido.numero}.`);
    if(!DB||!dbReady)return erro("O armazenamento não está disponível. Nada foi salvo.");
    const id=P.novo?idDe(r.numero):original.id;
    const{id:_,...dados}=r;
    try{await DB.doc("contratos/"+id).set(clonar(dados));}
    catch(e){return erro(`Não foi possível salvar (${e.code||e.message}). As alterações continuam na tela.`);}
    const atual=contratos.find(x=>x.id===id);
    const salvo={...clonar(dados),id};
    if(atual)contratos[contratos.indexOf(atual)]=salvo;else contratos.push(salvo);
    const era=P.novo;
    CT_PAG={id,novo:false,base:salvo,rascunho:null,alterado:false,aviso:null};
    redesenhar();toast(era?"Contrato adicionado.":"Contrato salvo.");
  }
  function excluir(){
    confirmar("Excluir este contrato do cadastro? Os relatórios já salvos mantêm o conteúdo, mas o contrato sai das listas.","Excluir",async()=>{
      try{await DB.doc("contratos/"+original.id).delete();}catch(e){return erro("Não foi possível excluir o contrato.");}
      contratos=contratos.filter(x=>x.id!==original.id);voltarContratos();toast("Contrato excluído.");});
  }

  const lapis=Object.assign(h("button",{type:"button",class:"btn primary ct-lapis",onclick:()=>{P.rascunho=clonar(original);P.alterado=false;redesenhar();document.querySelector(".ctp input")?.focus();}}),{innerHTML:ICO_LAPIS+"<span>Editar</span>"});
  const botoes=()=>[h("button",{type:"button",class:"btn",onclick:()=>comConfirmacao(redesenhar)},"Cancelar"),
    h("button",{type:"button",class:"btn primary",onclick:salvar},P.novo?"Adicionar contrato":"Salvar alterações")];
  v.append(h("div",{class:"ctp"},
    h("div",{class:"ctp-topo"},Object.assign(h("button",{type:"button",class:"ct-voltar",onclick:()=>editando&&P.alterado?comConfirmacao(voltarContratos):voltarContratos()}),{innerHTML:ICO_VOLTAR+"<span>Voltar aos contratos</span>"})),
    h("div",{class:"head"},
      h("div",{class:"ctp-nome"},h("h1",null,P.novo?"Novo contrato":original.numero),
        P.novo?null:h("span",{class:("pill "+s.cls).trim()},s.texto)),
      h("div",{class:"actions"},editando?botoes():lapis)),
    aviso,
    ...(editando?formularioContrato(P.rascunho,()=>{P.alterado=true;}):paginaDados(original)),
    editando?h("div",{class:"ctp-pe"},P.novo?null:h("button",{type:"button",class:"btn danger ct-excluir",onclick:excluir},"Excluir contrato"),...botoes()):null));
}

