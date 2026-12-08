/* ============ Render: Produtos (os mensais em cartões + o que falta automatizar) ============ */
let CATALOGO_PRODUTOS=null;
async function carregarCatalogo(){
  if(!CATALOGO_PRODUTOS){const r=await fetch("catalogo_produtos.json");if(!r.ok)throw new Error("HTTP "+r.status);CATALOGO_PRODUTOS=await r.json();}
  return CATALOGO_PRODUTOS;
}

/* Grupos pela periodicidade da lista de produtos do contrato (null = campo vazio na lista) */
const PERIODICIDADES=[
  {valor:"Mensal",titulo:"Mensais",sub:"Entram em todas as medições."},
  {valor:"Por Demanda",titulo:"Por demanda",sub:"Entram na medição quando há serviço."},
  {valor:null,titulo:"Sem periodicidade na lista",sub:"A lista do contrato não informa."}
];

function renderProdutos(v){
  const ym=cur.ym,{y,m}=ymParts(ym);
  const mes=`${MESES[m-1].toLowerCase()}/${y}`;
  const corpo=h("div",{class:"wrap",style:"gap:12px"},h("p",{class:"empty"},"Conferindo a situação de cada produto…"));
  v.append(
    h("div",{class:"head"},h("div",null,h("div",{class:"rt"},`PRODUTOS · ${numRel(ym)}º RELATÓRIO · ${MESES[m-1]}/${y}`),h("h1",null,"Produtos"),
      h("div",{class:"sub"},"Abra um produto para editar ou baixe o Word e o PDF direto do cartão."))),
    corpo);

  (async()=>{
    const salvos={};
    if(DB){try{for(const d of (await DB.collection("relatorios").get()).docs)salvos[d.id]=d.data();}catch(e){console.warn(e);}}
    let cat=null,erro="";
    try{cat=await carregarCatalogo();}catch(e){erro=e.message;}
    if(cur.view!=="produtos"||cur.ym!==ym||!corpo.isConnected)return;
    corpo.innerHTML="";
    const secao=(titulo,sub,...filhos)=>h("section",{class:"home-bento-sec"},
      h("div",{class:"home-sec-hd"},h("div",null,h("h2",null,titulo),h("div",{class:"sub"},sub))),...filhos);
    const grade=codigos=>h("div",{class:"home-pgrid"},codigos.map(p=>cartaoProduto(p,ym,salvos).el));
    if(!cat){
      corpo.append(h("div",{class:"banner"},"Não foi possível ler o catálogo de produtos: "+erro),secao("Produtos no Elaborador",mes,grade(ORDEM)));
      return;
    }
    const todos=cat.itens.flatMap(i=>i.produtos);
    const periodo=codigo=>todos.find(p=>p.codigo===codigo)?.periodicidade??null;
    for(const g of PERIODICIDADES){
      const codigos=ORDEM.filter(p=>periodo(p)===g.valor);
      if(!codigos.length)continue;
      const prontos=codigos.filter(p=>salvos[`${p}_${ym}`]).length;
      corpo.append(secao(`${g.titulo} (${codigos.length})`,`${g.sub} ${prontos} de ${codigos.length} salvo(s) em ${mes}.`,grade(codigos)));
    }
    const pend=todos.filter(p=>p.situacao==="pendente");
    const cartao=p=>h("article",{class:"prod-pend"},
      h("div",{class:"home-pcard-top"},h("span",{class:"home-pcode"},p.codigo),
        h("span",{class:"pill"+(p.pastaOneDrive?"":" mid")},p.pastaOneDrive?"tem exemplos":"sem exemplos")),
      h("div",{class:"prod-pend-nome"},p.descricao),
      h("div",{class:"hint"},[p.periodicidade||"Sem periodicidade",p.unidade&&("Unidade: "+p.unidade)].filter(Boolean).join(" · ")));
    const blocos=PERIODICIDADES.flatMap(g=>{
      const itens=pend.filter(p=>(p.periodicidade??null)===g.valor);
      if(!itens.length)return[];
      const comEx=itens.filter(p=>p.pastaOneDrive),semEx=itens.filter(p=>!p.pastaOneDrive);
      return[h("h3",{class:"prod-pend-titulo"},`${g.titulo} (${itens.length})`),
        h("div",{class:"prod-pend-grade"},comEx.map(cartao)),
        semEx.length?h("details",null,h("summary",{class:"lbl",style:"cursor:pointer"},`Sem exemplos (${semEx.length})`),
          h("div",{class:"prod-pend-grade",style:"margin-top:10px"},semEx.map(cartao))):null];
    }).filter(Boolean);
    corpo.append(secao(`Falta automatizar (${pend.length})`,`${pend.filter(p=>p.pastaOneDrive).length} já têm pasta com exemplos no OneDrive.`,...blocos));
  })();
}
