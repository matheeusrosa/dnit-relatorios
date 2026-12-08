/* ============ Continuar na mesma página ao atualizar e avisar antes de perder trabalho ============ */

/* ---- Página em que a pessoa está ----
   Fica no sessionStorage: sobrevive ao atualizar, mas uma aba nova abre no Início, como antes. */
const CHAVE_ROTA="rt.rota";
const PAGINAS=["home","produtos","prod","ger","hist","prat","cad","contrato","comuns"];
let ROTA_PRONTA=false; // só grava depois que a página foi restaurada, para a tela de abertura não apagar a rota

function lerRota(){
  try{
    const r=JSON.parse(sessionStorage.getItem(CHAVE_ROTA)||"null");
    return r&&PAGINAS.includes(r.view)&&/^\d{4}-\d{2}$/.test(r.ym||"")?r:null;
  }catch(e){return null;}
}
function guardarRota(){
  if(!ROTA_PRONTA)return;
  const noContrato=cur.view==="contrato"&&CT_PAG&&!CT_PAG.novo;
  try{sessionStorage.setItem(CHAVE_ROTA,JSON.stringify({
    view:cur.view,prod:cur.prod,tab:cur.tab,ym:cur.ym,
    contrato:noContrato?CT_PAG.id:null,editando:noContrato&&!!CT_PAG.rascunho,
    filtro:CT_FILTRO,y:Math.round(window.scrollY)}));}catch(e){}
}
/* Volta à posição da rolagem; as páginas que buscam dados demoram um pouco a ganhar altura */
function restaurarRolagem(y){
  if(!y)return;
  let desistiu=false,tentativas=0;
  const desistir=()=>{desistiu=true;};
  for(const ev of ["wheel","touchstart","mousedown","keydown"])window.addEventListener(ev,desistir,{once:true,passive:true});
  const tentar=()=>{
    if(desistiu)return;
    window.scrollTo({top:y,behavior:"instant"});
    if(Math.abs(window.scrollY-y)>2&&++tentativas<40)setTimeout(tentar,100);
  };
  tentar();
}
/* Abre a página guardada. Chamada uma vez, com o cadastro e o relatório já carregados. */
function abrirRota(r){
  if(r?.filtro)Object.assign(CT_FILTRO,r.filtro);
  cur.view=r?r.view:"home";
  if(cur.view==="contrato"){
    const c=cById(r.contrato);
    if(c){abrirContrato(c,r.editando);}else{cur.view="cad";render();}
  }else render();
  ROTA_PRONTA=true;
  restaurarRolagem(r?.y);
  guardarRota();
}
if("scrollRestoration" in history)history.scrollRestoration="manual";
window.addEventListener("pagehide",guardarRota);
let rotaT=null;window.addEventListener("scroll",()=>{clearTimeout(rotaT);rotaT=setTimeout(guardarRota,250);},{passive:true});

/* ---- Trilha no topo: onde a pessoa está, com os passos anteriores clicáveis ---- */
const NOME_PAGINA={produtos:"Produtos",ger:"Gerenciador de Relatórios",hist:"Histórico de medições",prat:"Prateleira & Empenho",comuns:"Áreas comuns",cad:"Contratos"};
function caminhoAtual(){
  const passo=(nome,ir)=>({nome,ir});
  const inicio=passo("Início",()=>irHome());
  if(cur.view==="prod")return[inicio,passo("Produtos",()=>irProdutos()),passo("RT-"+cur.prod)];
  if(cur.view==="contrato"){
    const c=CT_PAG&&!CT_PAG.novo?contratos.find(x=>x.id===CT_PAG.id):null;
    return[inicio,passo("Contratos",()=>voltarContratos()),passo(c?c.numero:"Novo contrato")];
  }
  return[inicio,passo(NOME_PAGINA[cur.view]||PROD[cur.prod]?.nome||"")];
}
function renderTrilha(){
  const t=document.getElementById("trilha");if(!t)return;
  t.hidden=cur.view==="home";
  if(t.hidden){t.replaceChildren();return;}
  t.replaceChildren(h("ol",null,caminhoAtual().map((p,i,todos)=>h("li",null,
    i<todos.length-1?h("button",{type:"button",onclick:p.ir},p.nome):h("span",{"aria-current":"page"},p.nome)))));
}

/* ---- Trabalho que ainda não está gravado ---- */
const TAREFAS=new Set(); // envios e processamentos em andamento
async function comTarefa(descricao,fazer){
  const t={descricao};TAREFAS.add(t);
  try{return await fazer();}finally{TAREFAS.delete(t);}
}
const FORMULARIOS=".med-modal-bg,.rt-modal-bg";
const formulariosPreenchidos=()=>[...document.querySelectorAll(FORMULARIOS)].filter(m=>!m.hidden&&m.dataset.sujo);
const contratoAlterado=()=>cur.view==="contrato"&&!!CT_PAG?.alterado;

/* Lista, em linguagem simples, o que se perde se a página for atualizada ou fechada */
function trabalhoEmRisco(){
  const itens=[];
  if(CT_PAG?.alterado)itens.push(`Alterações não salvas no contrato ${CT_PAG.rascunho?.numero||"novo"}.`);
  for(const m of formulariosPreenchidos())itens.push(`Formulário “${m.querySelector("h2,h3")?.textContent.trim()||"aberto"}” preenchido e ainda não salvo.`);
  if(FICHAS_PREVIA)itens.push("Fichas contratuais lidas e ainda não aplicadas no cadastro.");
  for(const t of TAREFAS)itens.push(t.descricao);
  const processando=document.querySelector(".overlay #progMsg");
  if(processando)itens.push(`Processamento em andamento: ${processando.textContent}`);
  if(saveT||pendingSnapshot||saving)itens.push("O relatório ainda não terminou de salvar.");
  if(docsPendentes.size)itens.push("Um cadastro ainda não terminou de salvar.");
  if(cur.view==="prat"&&document.querySelector("#view [data-simulou]"))itens.push("A simulação da Prateleira não fica gravada.");
  return itens;
}
/* Grava na hora o que está na fila de salvamento automático */
async function salvarPendentes(){
  await Promise.all([flushSave(),flushDocs()]);
  for(let i=0;i<30&&saving;i++)await new Promise(r=>setTimeout(r,100));
}

/* ---- Aviso na tela ---- */
function avisoPerda({itens,sair,ficar="Continuar aqui"}){
  document.querySelector("dialog.aviso-perda")?.remove();
  return new Promise(resolver=>{
    const responder=v=>{d.close();d.remove();resolver(v);};
    const continuar=h("button",{type:"button",class:"btn primary",onclick:()=>responder(false)},ficar);
    const d=h("dialog",{class:"aviso-perda",role:"alertdialog","aria-labelledby":"avisoPerdaTitulo","aria-describedby":"avisoPerdaTexto"},
      h("h2",{id:"avisoPerdaTitulo"},"Você pode perder o que está fazendo"),
      h("p",{id:"avisoPerdaTexto"},"Se sair agora, isto será perdido:"),
      h("ul",null,itens.map(t=>h("li",null,t))),
      h("div",{class:"aviso-perda-acoes"},h("button",{type:"button",class:"btn danger",onclick:()=>responder(true)},sair),continuar));
    d.addEventListener("cancel",e=>{e.preventDefault();responder(false);}); // Esc = continuar
    document.body.append(d);d.showModal();continuar.focus();
  });
}

/* ---- Atualizar ou fechar ---- */
let SAIDA_LIBERADA=false;
/* Botão de atualizar, fechar a aba ou a janela: o navegador só permite o aviso dele, sem texto próprio */
window.addEventListener("beforeunload",e=>{
  if(SAIDA_LIBERADA||!trabalhoEmRisco().length)return;
  salvarPendentes();
  e.preventDefault();e.returnValue="";
});
/* F5 e Ctrl+R: aqui dá para salvar o que está na fila e mostrar o aviso detalhado */
window.addEventListener("keydown",async e=>{
  const atualizar=e.key==="F5"||((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="r");
  if(!atualizar||!trabalhoEmRisco().length)return;
  e.preventDefault();
  await salvarPendentes();
  const itens=trabalhoEmRisco();
  if(!itens.length||await avisoPerda({itens,sair:"Atualizar mesmo assim"})){SAIDA_LIBERADA=true;guardarRota();location.reload();}
},true);

/* ---- Trocar de página dentro do sistema com algo por salvar ---- */
const MENU="#nav button,.brand,#trilha button";
const TROCA_MES="#mesPrev,#mesNext,.mp-grid button,#mpBtnToday,#mpBtnPrevMonth,#mpBtnTrabIr";
document.addEventListener("click",async e=>{
  const alvo=e.target.closest?.(`${MENU},${TROCA_MES}`);if(!alvo)return;
  const menu=alvo.matches(MENU);
  const editando=menu&&contratoAlterado();
  const itens=[...(editando?[`Alterações não salvas no contrato ${CT_PAG.rascunho?.numero||"novo"}.`]:[]),...[...TAREFAS].map(t=>t.descricao)];
  if(!itens.length)return;
  e.preventDefault();e.stopImmediatePropagation();
  if(!await avisoPerda({itens,sair:menu?"Sair sem salvar":"Trocar de mês mesmo assim"}))return;
  if(editando)CT_PAG=null;
  const envios=[...TAREFAS];TAREFAS.clear();
  alvo.click();
  for(const t of envios)TAREFAS.add(t);
},true);

/* Formulários em janela: fechar depois de digitar pede confirmação */
document.addEventListener("input",marcarSujo,true);
document.addEventListener("change",marcarSujo,true);
function marcarSujo(e){
  const m=e.target.closest?.(FORMULARIOS);
  if(m&&m.querySelector("form"))m.dataset.sujo="1";
  if(e.target.closest?.("[data-simulador]"))e.target.closest("[data-simulador]").dataset.simulou="1";
}
document.addEventListener("submit",e=>{const m=e.target.closest?.(".rt-modal-bg");if(m)delete m.dataset.sujo;},true);
async function fecharFormulario(m,alvo){
  const titulo=m.querySelector("h2,h3")?.textContent.trim()||"aberto";
  if(!await avisoPerda({itens:[`O que foi preenchido em “${titulo}”.`],sair:"Fechar sem salvar"}))return;
  delete m.dataset.sujo;alvo.click();
}
document.addEventListener("click",e=>{
  if(e.target.closest?.("#btnRemovePhoto")){const p=e.target.closest(".rt-modal-bg");if(p)p.dataset.sujo="1";return;}
  const m=e.target.closest?.(FORMULARIOS);if(!m?.dataset.sujo)return;
  const botao=e.target.closest("button");
  const fecha=e.target===m||botao&&(botao.matches(".rt-modal-close,#btnCancelProfile")||botao.textContent.trim()==="Cancelar");
  if(!fecha)return;
  e.preventDefault();e.stopImmediatePropagation();
  fecharFormulario(m,e.target===m?m:botao);
},true);
window.addEventListener("keydown",e=>{
  if(e.key!=="Escape"||document.querySelector("dialog.aviso-perda"))return;
  const m=formulariosPreenchidos()[0];if(!m)return;
  e.preventDefault();e.stopImmediatePropagation();
  fecharFormulario(m,m.querySelector(".rt-modal-close"));
},true);
