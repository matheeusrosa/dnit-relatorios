"use strict";
/* ============ Textos e estrutura dos produtos ============ */
const MESES=["JANEIRO","FEVEREIRO","MARÇO","ABRIL","MAIO","JUNHO","JULHO","AGOSTO","SETEMBRO","OUTUBRO","NOVEMBRO","DEZEMBRO"];
const OBS_SIAC="Observação: Estas são as informações disponíveis no SIAC até fechamento do presente relatório.";
const DIARIO="O diário de atividades é utilizado para registrar os principais acontecimentos de uma atividade, pois nele são registradas informações dos serviços executados, condições do tempo, ocorrência de acidentes, disponibilidade de recursos, tanto de pessoal quanto de maquinário, e todos os imprevistos ocorridos, como por exemplo uma tempestade ou a quebra de um equipamento.\n\nO diário de atividades é uma importante fonte de informações, pois pode contribuir para a gestão do contrato e esclarecer possíveis conflitos.\n\nO presente documento foi elaborado com base na norma DNIT 097/2007 – PRO: Elaboração de Diário de Obra do DNIT – Procedimento.";
const INSPECOES="As inspeções técnicas realizadas em campo, visando à supervisão das atividades de conservação e manutenção rodoviária, são realizadas por engenheiros e técnicos com experiência significativa no ramo rodoviário, em particular nos contratos de manutenção e restauração. Os profissionais possuem conhecimento detalhado sobre os trechos contratados, identificando não conformidades dos elementos rodoviários e problemas potenciais que possam comprometer a segurança do tráfego e a integridade do corpo estradal.\n\nTodos os problemas verificados durante as vistorias foram registrados em formulários para utilização nos relatórios de vistoria e, principalmente, nas reuniões de programação, na elaboração de planos de ação ou no encaminhamento de ofícios para ciência da fiscalização.";
const APRES_BASE="O {num}º Relatório Mensal do Produto {prodNome} foi elaborado pelo {consorcio}, em atendimento ao contrato {contratoSup}, firmado com o DEPARTAMENTO NACIONAL DE INFRAESTRUTURA DE TRANSPORTES – DNIT – SUPERINTENDÊNCIA REGIONAL DO ESTADO DO PARÁ. ";
const DADOS_TXT="Em {mes} de {ano}, a equipe técnica do {sigla} percorreu toda a malha supervisionada do Lote Único, realizando o levantamento das condições da manutenção do trecho.\n\nNa tabela seguinte são apresentados os trechos rodoviários constantes no Edital {edital} aos serviços de Supervisão, Lote Único.";
const IDENT_TXT="Os contratos do Lote Único de Supervisão englobam ações de manutenção e de restauração rodoviária, seja na malha pavimentada, seja na malha não pavimentada. As atividades de manutenção estão divididas em Contratos de Manutenção do tipo “PATO” – Plano Anual de Trabalho e Orçamento e Reconstrução.\n\nA seguir é apresentada a relação dos contratos fiscalizados por este Consórcio no presente relatório.";
const FINAL_PADRAO="A partir dos dados apresentados no presente relatório, evidencia-se que os contratos supervisionados, em andamento, estão executando os serviços contratados dentro do padrão técnico exigido. O presente relatório evidencia a situação da malha supervisionada em relação às características necessárias para que o tráfego ocorra de maneira segura e com conforto adequado.";
const SERV_INTRO="Durante o mês de {mes}, o {sigla} procedeu a visitas no trecho pertencente ao contrato Nº {contrato}, com início no km {kmIni} (SNV {snvIni}) e término no km {kmFim} (SNV {snvFim}), com extensão de {ext} km na {rodovia}, da empresa {empresa}.\n\nVerificou-se que foram executados no mês de {mes} os seguintes serviços:";
const LEV_TXT=(vel,ind)=>`A seguir são apresentadas as planilhas contendo as informações levantadas em campo. Para a realização do levantamento do ${ind} foram necessários dois avaliadores e um motorista. Por questões de segurança, o levantamento não foi realizado pelo condutor do veículo, que foi operado com velocidade média de ${vel} km/h.`;
const CONS_TEC="Durante o mês de {mes}, o {sigla} percorreu o trecho pertencente ao contrato Nº {contrato}, com início no km {kmIni} (SNV {snvIni}) e término no km {kmFim} (SNV {snvFim}), com extensão de {ext} km na {rodovia}, da empresa {empresa}.";

const SEC_0505=[
  {k:"mapa",t:"MAPA DO CONTRATO",img:"Figura",keep:true,legPad:"MAPA DE LOCALIZAÇÃO – CONTRATO Nº {contrato}"},
  {k:"servicos",t:"SERVIÇOS EXECUTADOS",txt:SERV_INTRO,lst:true},
  {k:"fotos",t:"REGISTRO FOTOGRÁFICO",img:"Figura"},
  {k:"diario",t:"DIÁRIO DE OBRA",txt:DIARIO,img:"Figura"},
  {k:"tecnologico",t:"CONTROLE TECNOLÓGICO",txt:"Não houve serviços que necessitassem de controle tecnológico no período.",img:"Tabela"},
  {k:"nc",t:"QUADRO DE NÃO CONFORMIDADE",txt:"Não houve não conformidades.",img:"Tabela"}
];
/* Medição ainda não disponível no SEI: o contrato sai com o mapa, o aviso e o que vier dos relatórios semanais da U.L. (serviços e fotos); o resto vai para o relatório seguinte */
const SEI_TXT="Em relação ao período de atividades do referido mês, a medição correspondente ainda não se encontra disponível no Sistema Eletrônico de Informações (SEI). Desta forma, em decorrência desta pendência, os seguintes itens serão inseridos de forma integral no relatório subsequente:";
const temSei=prod=>PROD[prod].contrato.some(s=>s.k==="servicos");
const semSei=(r,cid)=>!!(r&&r.semSei&&r.semSei[cid])&&temSei(r.prod);
/* Seções que ficam para o relatório seguinte */
const pendSei=prod=>PROD[prod].contrato.filter(s=>s.k!=="mapa"&&s.k!=="servicos"&&!s.grupo);
const nomeSec=t=>{const x=String(t).toLowerCase();return x.charAt(0).toUpperCase()+x.slice(1);};
const SEI_TXT_SEM="Em relação ao período de atividades do referido mês, a medição correspondente ainda não se encontra disponível no Sistema Eletrônico de Informações (SEI). Os serviços executados e o registro fotográfico apresentados neste relatório foram extraídos dos relatórios semanais de atividades da Unidade Local. Em decorrência desta pendência, os seguintes itens serão inseridos de forma integral no relatório subsequente:";
/* Relatórios semanais da U.L. importados para o contrato: só as semanas que tocam o mês do relatório */
function semDe(r,c){const it=finItem(r.ym,numContrato(c.numero));const ws=Object.values((it&&it.sem)||{}).filter(w=>[w.ini,w.fim].some(d=>d&&d.slice(0,7)===r.ym)).sort((a,b)=>String(a.ini).localeCompare(String(b.ini)));
  if(!ws.length)return null;const servicos=[],vistos=new Set();for(const w of ws)for(const x of w.servicos||[]){const k=normT(x);if(!vistos.has(k)){vistos.add(k);servicos.push(x);}}
  return{semanas:ws,servicos};}
function blocosSei(r,c,cx){const s=PROD[r.prod].contrato.find(x=>x.k==="servicos");const v=svOf(r,c.id,"servicos");const ps=String(v.texto??s.txt).split(/\n\s*\n/);const sm=semDe(r,c);
  const lista=a=>({type:"ul",items:a.map((x,i)=>x+(i===a.length-1?".":";"))});const B=[{type:"p",text:fill(ps[0],cx)}];
  const sf=PROD[r.prod].contrato.find(x=>x.k==="fotos");const temS=!!(sm&&sm.servicos.length),temF=!!(sf&&imagensSec(r,c.id,sf).length);
  if(temS){B.push({type:"p",text:fill(ps[1]||"Verificou-se que foram executados no mês de {mes} os seguintes serviços:",cx)});B.push(lista(sm.servicos));}
  const its=pendSei(r.prod).filter(x=>!(temF&&x.k==="fotos")).map(x=>nomeSec(x.t));
  B.push({type:"p",text:temS?SEI_TXT_SEM:SEI_TXT});B.push(lista(its));return B;}
const ICM_CRIT="O Índice de Condição de Manutenção (ICM) é calculado através da ponderação dos resultados do Índice do Pavimento (IP) e do Índice da Conservação (IC), conforme a Resolução Nº 5, de 27 de abril de 2022:\n\nICM = IP × 0,70 + IC × 0,30\n\nO cálculo do IP e do IC é realizado por meio da multiplicação dos valores obtidos por quilômetro pelos respectivos pesos, conforme os critérios e valores apresentados a seguir.";
const ICMNP_CRIT="A determinação do ICMNP baseia-se no registro das seguintes ocorrências: seção transversal imprópria, drenagem deficiente, corrugações, excesso de poeira, buracos e trilha de roda. A cada ocorrência é atribuído um valor conforme a frequência ou o nível de conservação, e o valor final do ICMNP é obtido pela fórmula ponderada apresentada a seguir.";


/* Produto 01: trechos do edital (tabela 1) e plano de trabalho padrão */
const SEG_EDITAL=[["230","PA","ENTR BR-422 (NOVO REPARTIMENTO)","RIO ARATAÚ","301,1","383,4","82,3","IMP","-"],["230","PA","RIO ARATAÚ","INÍCIO TRECHO PAVIMENTADO","383,4","388,4","5","IMP","-"],["230","PA","INÍCIO TRECHO PAVIMENTADO","RIO PACAJÁ (PACAJÁ)","388,4","406,7","18,3","PAV","-"],["230","PA","RIO PACAJÁ (PACAJÁ)","RIO ANAPÚ (ANAPÚ)","406,7","488,3","81,6","PAV","-"],["230","PA","RIO ANAPÚ (ANAPÚ)","ENTR PA-167(A)/258 (P/ SENADOR JOSÉ PORFÍRIO)","488,3","555,1","66,8","PAV","-"],["230","PA","ENTR PA-167(A)/258 (P/ SENADOR JOSÉ PORFÍRIO)","INÍCIO TRAVESSIA RIO XINGÚ (BELO MONTE)","555,1","563,5","8,4","PAV","-"],["230","PA","INÍCIO TRAVESSIA RIO XINGÚ (BELO MONTE)","FIM TRAVESSIA RIO XINGÚ","563,5","563,9","0,4","TRV","-"],["230","PA","FIM TRAVESSIA RIO XINGÚ","INÍCIO DA PONTE SOBRE O CANAL DE FUGA DA UHE BELO MONTE","563,9","573,2","9,3","PAV","-"],["230","PA","INÍCIO DA PONTE SOBRE O CANAL DE FUGA DA UHE BELO MONTE","FINAL DA PONTE SOBRE O CANAL DE FUGA DA UHE BELO MONTE","573,2","573,8","0,6","PAV","-"],["230","PA","FINAL DA PONTE SOBRE O CANAL DE FUGA DA UHE BELO MONTE","ENTR BR-158/PA-415(A)","573,8","624,5","50,7","PAV","-"],["230","PA","ENTR BR-158/PA-415(A)","ENTR PA-415(B) (P/VITÓRIA DO XINGU)","624,5","626,6","2,1","PLA","-"],["230","PA","ENTR PA-415(B) (P/VITÓRIA DO XINGU)","FIM TRAVESSIA URBANA DE ALTAMIRA","626,6","642,2","15,6","PLA","-"],["230","PA","FIM TRAVESSIA URBANA DE ALTAMIRA","BRASIL NOVO","642,2","697,6","55,4","PAV","-"],["230","PA","BRASIL NOVO","MEDICILÂNDIA","697,6","741,5","43,9","PAV","-"],["230","PA","MEDICILÂNDIA","FIM DA PAVIMENTAÇÃO","741,5","743,6","2,1","PAV","-"],["230","PA","FIM DA PAVIMENTAÇÃO","ENTR PA-370","743,6","776,6","33","IMP","-"],["230","PA","ENTR PA-370","URUARÁ","776,6","848,6","72","IMP","-"],["230","PA","URUARÁ","PLACAS","848,6","909,6","61","IMP","-"],["230","PA","PLACAS","ENTR BR-163(A) (RURÓPOLIS)","909,6","999,6","90","IMP","-"]];
const SEG_CAB=["BR","UF","Subtrecho – início","Subtrecho – fim","km início","km fim","Ext. (km)","Superfície","Federal coincidente"];
const PLANO_ATV=["Fiscalização da conservação de Rodovias","Acompanhamento do andamento técnico das obras abrangidas pelas Ações de Manutenção e de Restauração Rodoviária - Visitas de Inspeção","Levantamento da condição da rodovia - Fichas de Inspeção de Serviços","Análise e levantamento da Medição executado no período"];
const PLANO_CAB=["Atividade",..."12345".split("").flatMap(n=>[`${n}ª sem. PREV.`,`${n}ª sem. REAL.`])];
const PLANO_PAD=(()=>{const A=["0011001100","1100110000","0000001100","0000000011"],B=["0000000000","0000000000","0000001100","0000000000"];
  return[PLANO_CAB,...[A,A,A,A,A,B,B].flatMap(g=>g.map((m,i)=>[PLANO_ATV[i],...m.split("").map(x=>x==="1"?"X":"")]))];})();
const ORC_FIXAS=["01","02","05A","05B","08A","08B"].map(p=>({id:"tpl-orc-"+p,url:`tpl/01_orc_${p}.png`,leg:"RELAÇÃO DOS PROFISSIONAIS – COMPOSIÇÃO DO ORÇAMENTO REFERENCIAL – PRODUTO "+p}));
const PROD={
 "01":{nome:"Coordenação Geral",titulo:"RELATÓRIO DA COORDENAÇÃO GERAL",obj:"Relatório da Coordenação-Geral - Atividade A.1",
  apres:APRES_BASE.replace(/\.\s*$/,", ")+"visando um Relatório de Atividades da Supervisora, contendo discriminação da equipe técnica, dos veículos, equipamentos, imóvel e mobiliário para escritório mobilizado, bem como a descrição das ações desenvolvidas no período. Este relatório deverá apresentar todas as atividades desenvolvidas no mês e o acumulado até a data, bem como todo aspecto administrativo do contrato como medições, recursos utilizados, relatórios elaborados etc.",
  abertura:[
   {k:"_apres",t:"APRESENTAÇÃO",n:1,sign:true},
   {k:"_dados",t:"DADOS DO RELATÓRIO",txt:"Em {mes} de {ano}, a equipe técnica do {sigla} percorreu toda a malha supervisionada do Lote Único, realizando o levantamento das condições da manutenção do trecho.\n\nNa tabela seguinte serão apresentados os trechos rodoviários constantes no Edital {edital} aos serviços de Supervisão, Lote Único.",auto:"segLote",lista:true},
   {k:"_escopoG",t:"ESCOPO DO SERVIÇO DE SUPERVISÃO",grupo:true},
   {k:"_escopo",t:"PRODUTO 01 – COORDENAÇÃO GERAL",n:3,txt:"- Descrição do Produto:\nA execução do contrato é regida pela Coordenação Geral que fica encarregada da gestão integral das Atividades, incluindo a intermediação nas tratativas com o Órgão e demais entidades envolvidas, no âmbito de competência da Superintendência Regional.\n\nAlém de gerir o desenvolvimento dos serviços, a Coordenação Geral administra os recursos materiais e humanos que se fazem necessários à boa execução dos serviços."},
   {k:"art",t:"ART DE OBRA SUPERVISÃO",img:"Figura",keep:true},
   {k:"_recursosG",t:"RECURSOS MOBILIZADOS",grupo:true},
   {k:"recursos",t:"PRODUTO 01 – COORDENAÇÃO GERAL",n:3,txt:"As inspeções técnicas realizadas em campo, visando à supervisão das atividades de conservação e manutenção rodoviária, em rodovias, são realizadas por engenheiros e técnicos com experiência significativa no ramo rodoviário, em particular nos contratos de manutenção e restauração. Os profissionais possuem atualmente, conhecimento detalhado sobre os trechos contratados, identificando não conformidades dos elementos rodoviários e problemas potenciais que possam comprometer a segurança do tráfego e a integridade do corpo estradal.\n\nTodos os problemas verificados durante as vistorias foram registrados em formulários para utilização nos relatórios de vistoria e principalmente, nas reuniões de programação e na elaboração de planos de ação ou ainda do encaminhamento de ofícios para ciência da fiscalização."},
   {k:"_panorama",t:"PANORAMA E CARACTERÍSTICAS DOS EMPREENDIMENTOS",n:1,grupo:true},
   {k:"_ident",t:"IDENTIFICAÇÃO DOS CONTRATOS DAS OBRAS E PROJETOS",txt:"Os contratos do Lote Único de Supervisão englobam ações de manutenção e de restauração rodoviária, seja na malha pavimentada, seja na malha não pavimentada. As atividades de manutenção estão divididas em Contratos de Manutenção do tipo “PATO” – Plano Anual de Trabalho e Orçamento e Reconstrução.\n\nA seguir é apresentada a relação dos contratos fiscalizados por este Consórcio, Lote Único.",auto:"ident"},
   {k:"malha",t:"MAPA DA MALHA REFERENCIAL U.L. ALTAMIRA LOTE ÚNICO",txt:"No mapa da figura a seguir, visualiza-se, no contexto nacional e estadual, a inserção dos segmentos rodoviários pertencentes ao Lote Único de Supervisão.",img:"Figura",keep:true},
   {k:"_implantG",t:"SITUAÇÃO DA IMPLANTAÇÃO DO EMPREENDIMENTO",grupo:true},
   {k:"ctrlsup",n:3,fin:"ccsup",legPad:"INFORMAÇÕES ADMINISTRATIVAS – CONTRATO Nº {contratoSup}",t:"CONTROLE ADMINISTRATIVO DO CONTRATO",txt:"Na tabela a seguir são apresentados, além dos segmentos rodoviários, os dados administrativos e financeiros relevantes do Instrumento Contratual N. {contratoSup}, Lote Único de Supervisão.",img:"Tabela",obs:true},
   {k:"finsup",semTitulo:true,fin:"sup",t:"SITUAÇÃO FINANCEIRA E EMPENHOS DA SUPERVISÃO",txt:"Na tabela seguinte são apresentados os valores financeiros do Contrato de Supervisão (PI- Preço Inicial e R-Reajuste). Em seguida, a situação dos Empenhos respectivos a este Contrato.",img:"Tabela",obs:true},
   {k:"quadro",fin:"eqsup",t:"QUADRO DE EQUIPE E EQUIPAMENTOS",img:"Tabela"},
   {k:"_acompG",t:"ACOMPANHAMENTO, MONITORAMENTO E CONTROLE DO CONTRATO",n:1,grupo:true},
   {k:"equipe",t:"EQUIPE TÉCNICA MOBILIZADA",txt:"As inspeções em campo ao supervisionamento das atividades de conservação e manutenção rodoviária, em Rodovias, são realizadas por engenheiros e técnicos experientes, com capacidade para adquirir rapidamente conhecimento detalhado sobre os trechos contratados, identificando não conformidades dos elementos rodoviários e problemas potenciais que possam comprometer a segurança do tráfego e a integridade do corpo estradal.\n\nTodos os problemas verificados durante as vistorias foram registrados em formulários para utilização nos relatórios de vistoria e principalmente, nas reuniões de programação.\n\nNas tabelas a seguir são relacionados os profissionais alocados a este contrato de supervisão:",img:"Tabela",fixas:ORC_FIXAS},
   {k:"infra",t:"RECURSOS DE INFRAESTRUTURA",txt:"Escritório da coordenação do Consórcio Supervisor está localizado na Superintendência Regional DNIT no Estado do Pará, situado na BR 316/PA, km 0 S/N. Castanheira CEP 66645-000, Belém/PA, onde são desenvolvidos os serviços de escritório e onde se dá o apoio técnico e logístico aos serviços, objetivando o perfeito andamento dos mesmos.\n\nNa cidade de Altamira a empresa disponibiliza estrutura de alojamento para engenheiro e para pessoal, no endereço Rua Raimundo Lobato, nº 6010, APTO 03, bairro Don Lourenzo, CEP: 68370-001.\n\nNa cidade de Altamira/PA a empresa possui estrutura de apoio, localizada na Rodovia Transamazônica, Bairro Mutirão Km 04, CEP 68377-041 S/N, que funciona como escritório local, que abrange também os setores de apoio técnico e administrativo.\n\nPara realizar os deslocamentos necessários nos serviços de supervisão das obras e apoio aos serviços de campo na elaboração do projeto são utilizados veículos. São também disponibilizados todos os equipamentos necessários à perfeita execução dos serviços, tanto no campo como no escritório.\n\nA estrutura de apoio na cidade de Altamira/PA disponibiliza os equipamentos abaixo descritos, para execução dos serviços contratuais:\n- Microcomputador + Sistema operacional + Office + Nobreak\n- Impressora A3 Jato de Tinta Color, 24 PPM, 4800x1200 DPI - Inclusive Cartuchos e Papel.\n- Tablet: 10,5\", SO Android 9.0, 4GB de RAM, 64GB de armazenamento, suporte A-GPS e câmera 13MP."},
   {k:"acoes",t:"AÇÕES DESENVOLVIDAS NO PERÍODO",junto:true,txt:"Durante o presente mês, o Consórcio Supervisor promoveu avaliações periódicas das obras e serviços integrantes das ações de Manutenção, com relação à Qualidade Executiva, Qualidade Operacional e de Equipamentos, Produtividade, Cumprimento de Prazos e Análise Financeira, Análise e Verificação de Padrões de Desempenho das Obras, dentre outras.\n\nO Relatório Técnico do Produto 01 referente ao presente mês, foi desenvolvido com o objetivo de proporcionar à Superintendência Regional uma visão do andamento técnico das obras abrangidas pelas Ações de Manutenção e de Restauração Rodoviária, por meio de avaliações periódicas obtidas a partir do acompanhamento técnico e controle realizado pelas equipes do consórcio supervisor, de visitas de inspeção, de informações fornecidas pelas Unidades Locais de Altamira/PA e pela Superintendência Regional do DNIT/PA. Neste relatório também são relatados aspectos qualitativos e quantitativos referentes aos contratos de obra, indicando a evolução dos itens avaliados, bem como a tendência futura por meio da análise dos aspectos evidenciados.\n\nCom relação aos contratos cujo objeto trata-se execução PATO o consórcio supervisor mobilizou profissionais, equipamentos e veículos de forma a cumprir todas as exigências especificadas em Normas e/ou Instruções vigentes para este tipo de intervenção.\n\nOs profissionais desempenham a atividade de apoio técnico ao Setor de Manutenção da Superintendência Regional do DNIT no Estado do Pará."},
   {k:"plano",t:"PLANO DE TRABALHO",junto:true,txt:"A seguir são apresentados o Plano de Trabalho relativo, contendo, resumidamente, as atividades previstas e executadas pela supervisora.",auto:"plano"}
  ],
  contrato:[
   {k:"mapa",t:"MAPA DO CONTRATO",img:"Figura",keep:true,legPad:"MAPA DE LOCALIZAÇÃO – CONTRATO Nº {contrato}"},
   {k:"controle",n:3,fin:"cc",t:"CONTROLE DO CONTRATO",txt:"Na tabela a seguir são apresentados, além dos segmentos rodoviários, os dados administrativos e financeiros relevantes do Instrumento Contratual Nº {contrato}, da empresa {empresa}.",img:"Tabela",obs:true,legPad:"INFORMAÇÕES ADMINISTRATIVAS/FINANCEIRAS – CONTRATO Nº {contrato}"},
   {k:"financeiro",n:3,fin:"orc",t:"ACOMPANHAMENTO DA EXECUÇÃO ORÇAMENTÁRIA",txt:"As tabelas seguintes são apresentadas os valores financeiros do Contrato de manutenção (PI-Preço Inicial e R - Reajuste). Em seguida, a situação dos Empenhos respectivos a este Contrato.",img:"Tabela",obs:true},
   {k:"quadro",n:3,fin:"eq",t:"QUADRO DE EQUIPE E EQUIPAMENTOS – ART OBRA",img:"Tabela",legPad:"QUADRO DE RESUMO DE EQUIPE E EQUIPAMENTOS – CONTRATO Nº {contrato}"}
  ],
  depois:[],
  final:"As atividades de manutenção rodoviária, em rodovias pavimentadas, estão sendo executadas de acordo com os preceitos executivos do DNIT, de permitir aos usuários da rodovia uma trafegabilidade aceitável.",
  anexos:[
   {k:"_anexosG",t:"ANEXOS",grupo:true},
   {k:"corrEnv",n:2,t:"CORRESPONDÊNCIA ENVIADA",img:"Figura"},
   {k:"corrRec",n:2,t:"CORRESPONDÊNCIA RECEBIDA",img:"Figura"},
   {k:"declaracao",t:"DECLARAÇÃO DE PARTICIPAÇÃO",img:"Figura"},
   {k:"fotos",t:"RELATÓRIO FOTOGRÁFICO",img:"Figura"}
  ]},
 "02":{nome:"Acompanhamento Técnico, Ambiental e Controle de Obras",titulo:"RELATÓRIO DE ACOMPANHAMENTO TÉCNICO, AMBIENTAL E CONTROLE DE OBRAS",obj:"Relatório de Acompanhamento Técnico, Ambiental e Controle de Obras - Atividade A.2",
  apres:APRES_BASE.replace(/\.\s*$/,", ")+"visando O Relatório Técnico 02 deverá ser desenvolvido mensalmente, com o objetivo de proporcionar à Superintendência Regional uma visão do andamento técnico das obras abrangidas pelas Ações de Manutenção e de Restauração Rodoviária, por meio de avaliações periódicas obtidas a partir do Acompanhamento Técnico, Ambiental e Controle realizado pela equipe da supervisora mobilizada no produto, de Visitas de Inspeção, de informações fornecidas pelas Unidades Locais e pela Superintendência Regional. Deverão ser relatados aspectos qualitativos e quantitativos referentes aos contratos de obra, indicando a evolução dos itens avaliados bem como a tendência futura através da análise dos aspectos encontrados.",
  capContrato:"CONTRATO Nº {contrato}",
  abertura:[
   {k:"_apres",t:"APRESENTAÇÃO",n:1,sign:true},
   {k:"_dados",t:"DADOS DO RELATÓRIO",semTitulo:true,subt:"DADOS DO RELATÓRIO",txt:"Em {mes} de {ano}, a equipe técnica do {sigla} percorreu toda a malha supervisionada do Lote Único, realizando o levantamento das condições da manutenção do trecho.\n\nNa tabela seguinte serão apresentados os trechos rodoviários constantes no Edital {edital} aos serviços de Supervisão, Lote Único.",auto:"segLote",lista:true,
    fixas:[{id:"tpl-02-naopav",url:"tpl/02_tab_naopav.png",leg:"RESUMO SEGMENTOS RODOVIÁRIOS LOTE ÚNICO - PA"}]},
   {k:"_escopo",t:"ESCOPO DO SERVIÇO DE SUPERVISÃO",subt:"Produto 02 Acompanhamento Técnico e Controle De Obras",txt:"Relatório do Produto:\n\nO Relatório Técnico 02 é desenvolvido com o objetivo de proporcionar à Superintendência Regional uma visão do andamento técnico das obras abrangidas pelas Ações de Manutenção e de Restauração Rodoviária, por meio de avaliações periódicas obtidas a partir do acompanhamento técnico e controle realizado pelas equipes da Supervisora, de Visitas de Inspeção, de informações fornecidas pelas Unidades Locais e pela Superintendência Regional.\n\nSão relatados aspectos qualitativos e quantitativos referentes aos contratos de obra, indicando à evolução dos itens avaliados, bem como a tendência futura através da análise dos aspectos encontrados.\n\nNo Relatório são explicitados os seguintes elementos:\n- Avaliação dos procedimentos aplicados na Gestão da Qualidade;\n- Eficiência e qualidade dos procedimentos e da metodologia executiva, com foco na efetividade das ações de Manutenção e de Restauração;\n- Capacidade instalada da empresa, incluindo uma avaliação das condições técnicas e operacionais da execução das obras, bem como a suficiência dos seguintes elementos: equipamentos, operação, equipe técnica, padrão de execução, padrão de controle de qualidade, serviços e prazos.\n\nO Relatório contém informações detalhadas por rodovia, da situação constatada quando da inspeção realizada, quanto à condição:\n\nNeste relatório técnico é exposto a Ficha de Avaliações das condições técnicas e operacionais e dos serviços executados por cada contrato conforme modelo a seguir.",
    fixas:[{id:"tpl-02-ficha",url:"tpl/02_ficha.png",leg:"MODELO DE FICHA DE AVALIAÇÃO"}]},
   {k:"criterios",t:"CRITÉRIOS DE AVALIAÇÃO",semTitulo:true,txt:"As avaliações serão realizadas mensalmente a fim de qualificar as condições da obra como um todo. Para isso, é apresentada a ficha que deverá ser preenchida de acordo com os critérios adotados neste documento com notas variando de 0 a 3, como especificado na legenda.",
    fixas:[{id:"tpl-02-legenda",url:"tpl/02_legenda.png",w:150,h:69,leg:"LEGENDA PARA PREENCHIMENTO DA FICHA DE AVALIAÇÃO"},
     ...[["servicos","SERVIÇOS E PRAZOS"],["equipe","EQUIPE TÉCNICA"],["equipamentos","EQUIPAMENTOS"],["qualidade","CONTROLE DE QUALIDADE"],["ambiente","MEIO AMBIENTE"],["atendimento","ATENDIMENTO À SUPERVISORA"]].map(([a,b])=>({id:"tpl-02-"+a,url:`tpl/02_crit_${a}.png`,leg:`CRITÉRIOS PARA AVALIAÇÃO DAS CONDIÇÕES TÉCNICAS E OPERACIONAIS (${b})`})),
     ...[["terraplenagem","TERRAPLENAGEM"],["oac","OAC’s E OAE’s"],["pavimento","PAVIMENTO/CAPA"],["drenagem","DRENAGEM SUPERFICIAL"],["sinalizacao","SINALIZAÇÃO HORIZONTAL E VERTICAL"]].map(([a,b])=>({id:"tpl-02-"+a,url:`tpl/02_crit_${a}.png`,leg:`CRITÉRIOS PARA AVALIAÇÃO DOS SERVIÇOS EXECUTADOS (${b})`}))]},
   {k:"_ident",t:"IDENTIFICAÇÃO DOS CONTRATOS SUPERVISIONADOS",txt:"Os contratos do Lote Único de Supervisão englobam ações de manutenção e de restauração rodoviária, seja na malha pavimentada, seja na malha não pavimentada.\n\nAs atividades de manutenção estão divididas em Contratos de Manutenção do tipo “PATO” – Plano Anual de Trabalho e Orçamento e Reconstrução.\n\nA seguir é apresentada a relação dos contratos fiscalizados por este Consórcio, Lote Único.",auto:"ident"}
  ],
  contrato:[
   {k:"mapa",t:"MAPA DO CONTRATO",semTitulo:true,img:"Figura",keep:true,legPad:"MAPA DE LOCALIZAÇÃO – CONTRATO Nº {contrato}"},
   {k:"valores",fin:"valores",t:"TABELAS DE VALORES PREVISTOS E REALIZADOS, MENSAIS E ACUMULADOS",img:"Tabela",obs:true,legPad:"ACOMPANHAMENTO FINANCEIRO – CONTRATO Nº {contrato}"},
   {k:"curvaS",fin:"curva",t:"CURVA S",txt:"No quadro a seguir é demonstrado o gráfico de Curva “S” da construtora, onde é possível a visualização física dos serviços previstos e executados até {mes} de {ano}.",img:"Figura",legPad:"CURVA S – {empresa}",auto:"prazos",autoDepois:true,obs:true},
   {k:"checklist",fin:"ck",t:"AVALIAÇÕES, CHECK LIST DO CONTRATO",img:"Tabela",legSeq:["RESUMOS DAS AVALIAÇÕES","CHECK LIST GERAL","CHECK LIST DE ELEMENTOS DE DRENAGEM","CHECK LIST AMBIENTAL"]},
   {k:"boletim",fin:"bol",t:"BOLETIM DESEMPENHO",img:"Tabela",legPad:"BOLETIM DESEMPENHO",obs:true},
   {k:"pluvio",fin:"pluv",t:"CONTROLE PLUVIOMÉTRICO",txt:"O controle pluviométrico, objetiva informar diariamente as condições do tempo relativo às chuvas no trecho onde estão sendo executadas as obras e serviços.",img:"Tabela",legPad:"CONTROLE PLUVIOMÉTRICO – {empresa}"},
   {k:"ambiental",t:"COMPONENTE AMBIENTAL",txt:"Não foi disponibilizado a tabela com a situação das licenças pela construtora até o término da confecção deste relatório.",img:"Tabela"}
  ],
  depois:[],final:"A partir dos dados já apresentados no presente relatório, evidencia-se que os contratos supervisionados, em andamento, estão executando os serviços contratados dentro do padrão técnico exigido. Sobre a questão ambiental algumas empresas já começaram atender as demais estão providenciando.",anexos:[]},
 "05A":{nome:"Conservação em Rodovias Pavimentadas",titulo:"RELATÓRIO DE SUPERVISÃO DA EXECUÇÃO DAS OBRAS E SERVIÇOS DE CONSERVAÇÃO INTEGRANTES DAS AÇÕES DE MANUTENÇÃO EM RODOVIAS PAVIMENTADAS",obj:"Supervisão da Execução das Obras de Conservação Integrantes das Ações de Manutenção Rodoviária – Produto 5A",
  apres:APRES_BASE+"Os Relatórios Técnicos dos produtos 05A e 05B, de periodicidade mensal, contêm as informações detalhadas das ações desenvolvidas nas Atividades A.5.1 e A.5.2, relativas à Supervisão e Apoio à Fiscalização de Obras de Conservação em rodovias pavimentadas e não pavimentadas.",
  escopo:"O Relatório Técnico 5A contém informações detalhadas das ações desenvolvidas relativas à Supervisão da Execução das Obras e Serviços de Conservação Integrantes das Ações de Manutenção em Rodovias Pavimentadas, no que se refere a:\n- Conservação Rodoviária (PATO).\n\nO relatório contém informações detalhadas por rodovia da situação constatada quando da inspeção realizada.",
  antes:[],contrato:SEC_0505,depois:[],final:FINAL_PADRAO,anexos:[]},
 "05B":{nome:"Conservação em Rodovias Não Pavimentadas",titulo:"RELATÓRIO DE SUPERVISÃO DA EXECUÇÃO DAS OBRAS E SERVIÇOS DE CONSERVAÇÃO INTEGRANTES DAS AÇÕES DE MANUTENÇÃO EM RODOVIAS NÃO PAVIMENTADAS",obj:"Supervisão da Execução das Obras de Conservação Integrantes das Ações de Manutenção Rodoviária – Produto 5B",
  apres:APRES_BASE+"Os Relatórios Técnicos dos produtos 05A e 05B, de periodicidade mensal, contêm as informações detalhadas das ações desenvolvidas nas Atividades A.5.1 e A.5.2, relativas à Supervisão e Apoio à Fiscalização de Obras de Conservação em rodovias pavimentadas e não pavimentadas.",
  escopo:"O Relatório Técnico 5B contém informações detalhadas das ações desenvolvidas relativas à Supervisão da Execução das Obras e Serviços de Conservação Integrantes das Ações de Manutenção em Rodovias Não Pavimentadas, no que se refere a:\n- Conservação Rodoviária (PATO).\n\nO relatório contém informações detalhadas por rodovia da situação constatada quando da inspeção realizada.",
  antes:[],contrato:SEC_0505,depois:[],final:FINAL_PADRAO,anexos:[]},
 "06":{nome:"Sinalização e Segurança",titulo:"SUPERVISÃO DA EXECUÇÃO DOS PROGRAMAS DE SINALIZAÇÃO E SEGURANÇA INTEGRANTES DAS AÇÕES DE MANUTENÇÃO RODOVIÁRIA",obj:"Supervisão da Execução dos Programas de Sinalização e Segurança – Produto 06",
  apres:APRES_BASE+"O Relatório Técnico 06, de periodicidade mensal, contém as informações detalhadas da supervisão da execução dos programas de sinalização e segurança integrantes das ações de manutenção rodoviária.",
  escopo:"O relatório apresenta os dados da supervisora e da executora, as rodovias supervisionadas, os serviços inspecionados, as condições do trecho e o registro fotográfico da sinalização horizontal, da sinalização vertical e das defensas, além do controle físico-financeiro do contrato executor.",
  antes:[
   {k:"dadosSup",t:"DADOS DA EMPRESA SUPERVISORA",auto:"dadosSupervisora"},
   {k:"mapa",t:"MAPA DE LOCALIZAÇÃO",txt:"A figura a seguir apresenta a abrangência do contrato de sinalização rodoviária.",img:"Figura",keep:true},
   {k:"inspecionados",t:"SERVIÇOS INSPECIONADOS",img:"Tabela"},
   {k:"condicoes",t:"CONDIÇÕES DO TRECHO",img:"Figura"},
   {k:"horizontal",t:"RELATÓRIO FOTOGRÁFICO – SINALIZAÇÃO HORIZONTAL",img:"Figura"},
   {k:"vertical",t:"RELATÓRIO FOTOGRÁFICO – SINALIZAÇÃO VERTICAL",img:"Figura"},
   {k:"defensas",t:"RELATÓRIO FOTOGRÁFICO – DEFENSAS",img:"Figura"}
  ],
  contrato:[
   {k:"dados",t:"DADOS DA EMPRESA EXECUTORA",auto:"dadosEmpresa"},
   {k:"registro",t:"REGISTRO DE CAMPO",img:"Figura",obs:true},
   {k:"medicao",t:"RESUMO DA MEDIÇÃO",img:"Tabela",obs:true},
   {k:"curvaS",t:"CURVA S",img:"Figura",obs:true},
   {k:"checklist",t:"CHECKLIST DOS SERVIÇOS VERIFICADOS",img:"Tabela",obs:true},
   {k:"fisfin",t:"CONTROLE FÍSICO-FINANCEIRO – EXECUTOR",img:"Tabela",obs:true},
   {k:"servicos",t:"CONTROLE DOS SERVIÇOS EXECUTADOS",img:"Tabela",obs:true},
   {k:"pluvio",t:"RELATÓRIO PLUVIOMÉTRICO",img:"Tabela",obs:true}
  ],
  depois:[],final:"Os serviços de sinalização e segurança viária supervisionados no período foram executados de acordo com os padrões técnicos exigidos pelo DNIT.",anexos:[]},
 "07":{nome:"Reabilitação de OAE",titulo:"RELATÓRIO DE SUPERVISÃO E APOIO À FISCALIZAÇÃO DE OBRAS E SERVIÇOS DE REABILITAÇÃO DE OAE",obj:"Supervisão e Apoio à Fiscalização de Obras e Serviços de Reabilitação de OAE – Produto 7",
  apres:APRES_BASE+"O Relatório Técnico do Produto 07, de periodicidade mensal, contém as informações detalhadas das ações desenvolvidas na Atividade A.7, relativas à supervisão e ao apoio à fiscalização das obras de Reabilitação de Obras de Arte Especiais.",
  escopo:"O Relatório Técnico 7 contém informações detalhadas das ações desenvolvidas relativas à Supervisão e Apoio à Fiscalização de Obras e Serviços de Reabilitação de OAE, com informações por ponte da situação constatada quando da inspeção realizada.",
  antes:[{k:"pontes",t:"IDENTIFICAÇÃO DAS PONTES SUPERVISIONADAS",txt:"No segmento há um total de 60 pontes ao longo do trecho, relacionadas a seguir.",tab:true,img:"Tabela",keep:true}],
  contrato:[
   {k:"mapa",t:"MAPA DO CONTRATO",img:"Figura",keep:true,legPad:"MAPA DE LOCALIZAÇÃO – CONTRATO Nº {contrato}"},
   {k:"servicos",t:"SERVIÇOS EXECUTADOS",txt:"Durante o mês de {mes}, o {sigla} procedeu a visitas no trecho pertencente ao contrato Nº {contrato}, com início no km {kmIni} e término no km {kmFim}, com extensão de {ext} km na {rodovia}, da empresa {empresa}.\n\nNo mês de {mes}, não foi executado serviço de reforma de ponte.",tab:true,obs:true},
   {k:"fotos",t:"REGISTRO FOTOGRÁFICO",img:"Figura"},
   {k:"diario",t:"DIÁRIO DE OBRA",txt:DIARIO,img:"Figura"},
   {k:"nc",t:"QUADRO DE NÃO CONFORMIDADE",txt:"Não foi constatada nenhuma não conformidade.",img:"Tabela"}
  ],
  depois:[{k:"diarioSup",t:"DIÁRIO DE OBRA DA SUPERVISORA",txt:DIARIO,img:"Figura"}],
  final:"A partir dos dados apresentados no presente relatório, evidencia-se que os contratos supervisionados, em andamento, estão executando os serviços contratados dentro do padrão técnico exigido. O relatório evidencia a situação das pontes supervisionadas em relação às características necessárias para que o tráfego ocorra de maneira segura e com conforto adequado.",anexos:[]},
 "08A":{nome:"ICM – Malha Pavimentada",titulo:"RELATÓRIO DE LEVANTAMENTO DO ÍNDICE DE CONDIÇÃO DA MANUTENÇÃO DA MALHA RODOVIÁRIA PAVIMENTADA – ICM",obj:"Levantamento do Índice de Condição da Manutenção da Malha Rodoviária Pavimentada (ICM) – Produto 8A",
  apres:APRES_BASE+"O Relatório Técnico 8A, de periodicidade mensal, contém as informações detalhadas das ações desenvolvidas na Atividade A.8.1, relativas aos levantamentos de obtenção do Índice de Condição da Manutenção da Malha Rodoviária Pavimentada (ICM), contemplando os principais requisitos exigidos na Instrução Normativa vigente.",
  escopo:"O Relatório Técnico 8A contém informações detalhadas das ações desenvolvidas na Atividade A.8.1, relativas aos levantamentos expeditos de obtenção do Índice de Condição de Manutenção da Malha Rodoviária Pavimentada, assim como os critérios de cálculo das avaliações do IP e do IC e de cálculo e classificação do ICM.\n\n"+INSPECOES,
  antes:[
   {k:"malha",t:"MAPA DA MALHA REFERENCIAL U.L. ALTAMIRA – LOTE ÚNICO",img:"Figura",keep:true},
   {k:"criterios",t:"CRITÉRIOS DE AVALIAÇÃO – RODOVIA PAVIMENTADA",txt:ICM_CRIT,img:"Tabela",keep:true}
  ],
  contrato:[
   {k:"mapa",t:"MAPA DO CONTRATO",img:"Figura",keep:true,legPad:"MAPA DE LOCALIZAÇÃO – CONTRATO Nº {contrato}"},
   {k:"levantamento",t:"LEVANTAMENTO DE CAMPO",txt:LEV_TXT(80,"ICM"),img:"Tabela",legPad:"PLANILHA ICM – CONTRATO Nº {contrato}"},
   {k:"consideracoes",t:"CONSIDERAÇÕES TÉCNICAS",txt:CONS_TEC,pct:"ICM"}
  ],
  depois:[{k:"unifilar",t:"UNIFILAR GERENCIAL",txt:"A seguir é apresentado o diagrama unifilar do trecho levantado. Os dados são obtidos no servidor do DNIT, no endereço https://icmweb.labtrans.ufsc.br/unifilar.",img:"Figura"}],
  final:"As atividades de manutenção rodoviária em rodovias pavimentadas estão sendo executadas de acordo com os preceitos executivos do DNIT, de forma a permitir aos usuários da rodovia uma trafegabilidade aceitável.",anexos:[]},
 "08B":{nome:"ICMNP – Malha Não Pavimentada",titulo:"RELATÓRIO DE LEVANTAMENTO DO ÍNDICE DE CONDIÇÃO DA MANUTENÇÃO DA MALHA RODOVIÁRIA NÃO PAVIMENTADA – ICMNP",obj:"Levantamento do Índice de Condição da Manutenção da Malha Rodoviária Não Pavimentada (ICMNP) – Produto 8B",
  apres:APRES_BASE+"O Relatório Técnico 8B, de periodicidade mensal, contém as informações detalhadas das ações desenvolvidas na Atividade A.8.2, relativas aos levantamentos de obtenção do Índice de Condição da Manutenção da Malha Rodoviária Não Pavimentada (ICMNP), contemplando os principais requisitos exigidos na Instrução Normativa vigente.",
  escopo:"O Relatório Técnico 8B contém informações detalhadas das ações desenvolvidas na Atividade A.8.2, relativas aos levantamentos expeditos de obtenção do Índice de Condição de Manutenção da Malha Rodoviária Não Pavimentada, assim como os critérios de cálculo e de classificação do ICMNP.\n\n"+INSPECOES,
  antes:[
   {k:"malha",t:"MAPA DA MALHA REFERENCIAL U.L. ALTAMIRA – LOTE ÚNICO",img:"Figura",keep:true},
   {k:"criterios",t:"CRITÉRIOS DE AVALIAÇÃO – RODOVIA NÃO PAVIMENTADA (ICMNP)",txt:ICMNP_CRIT,img:"Tabela",keep:true}
  ],
  contrato:[
   {k:"mapa",t:"MAPA DO CONTRATO",img:"Figura",keep:true,legPad:"MAPA DE LOCALIZAÇÃO – CONTRATO Nº {contrato}"},
   {k:"levantamento",t:"LEVANTAMENTO DE CAMPO",txt:LEV_TXT(40,"ICMNP"),img:"Tabela",legPad:"PLANILHA ICMNP – CONTRATO Nº {contrato}"},
   {k:"consideracoes",t:"CONSIDERAÇÕES TÉCNICAS",txt:CONS_TEC,pct:"ICMNP"}
  ],
  depois:[],final:"As atividades de manutenção rodoviária em rodovias não pavimentadas estão sendo executadas de acordo com os preceitos executivos do DNIT.",anexos:[]}
};
const ORDEM=["01","02","05A","05B","06","07","08A","08B"];
/* Áreas comuns: conteúdo enviado uma vez e usado por todos os relatórios que o apresentam */
const COMUNS=[
 {k:"malha",nivel:"lote",t:"Mapa da malha referencial U.L. Altamira – Lote Único",img:"Figura",legPad:"MAPA DA MALHA REFERENCIAL U.L. ALTAMIRA – LOTE ÚNICO",usos:{"01":"malha","08A":"malha","08B":"malha"},desc:"Um mapa para o lote inteiro."},
 {k:"art",nivel:"lote",t:"ART de obra da supervisora",img:"Figura",usos:{"01":"art"},desc:"Uma ART para todos os contratos supervisionados."},
 {k:"artobra",nivel:"contrato",semBusca:true,t:"ART de obra da construtora",img:"Figura",legPad:"ART DE OBRA – CONTRATO Nº {contrato}",usos:{"01":"quadro"},desc:"A ART da construtora, que entra depois dos quadros de equipe e equipamentos do contrato."},
 {k:"mapa",nivel:"contrato",t:"Mapa do contrato",img:"Figura",legPad:"MAPA DE LOCALIZAÇÃO – CONTRATO Nº {contrato}",usos:{"01":"mapa","02":"mapa","05A":"mapa","05B":"mapa","07":"mapa","08A":"mapa","08B":"mapa"},desc:"Um mapa por contrato, usado em todos os produtos em que o contrato aparece."}
];
const PROD_NOME_APRES={"01":"01","02":"02","05A":"5A","05B":"5B","06":"06","07":"07","08A":"8A","08B":"8B"};

function aberturaSecs(p){const P=PROD[p];if(P.abertura)return P.abertura.map(s=>s.k==="_apres"?{...s,txt:P.apres}:s);return [
  {k:"_apres",t:"APRESENTAÇÃO",n:1,txt:P.apres,sign:true},
  {k:"_dados",t:"DADOS DO RELATÓRIO",txt:DADOS_TXT,auto:"dados"},
  {k:"_escopo",t:"ESCOPO DO SERVIÇO DE SUPERVISÃO",txt:P.escopo},
  {k:"_ident",t:"IDENTIFICAÇÃO DOS CONTRATOS SUPERVISIONADOS",txt:IDENT_TXT,auto:"ident"},
  ...P.antes];}
function encerramentoSecs(p){const P=PROD[p];return [
  ...P.depois.map(s=>({...s,n:1})),
  {k:"_final",t:"CONSIDERAÇÕES FINAIS",n:1,txt:P.final},
  ...P.anexos.map(s=>({n:1,...s})),
  {k:"_termo",t:"TERMO DE ENCERRAMENTO",n:1,auto:"termo"}];}

/* ============ Estado ============ */
const DEF_CFG={
  orgao:"REPÚBLICA FEDERATIVA DO BRASIL\nMINISTÉRIO DOS TRANSPORTES\nDEPARTAMENTO NACIONAL DE INFRAESTRUTURA DE TRANSPORTES – DNIT\nUNIDADE LOCAL ALTAMIRA – DNIT/PA – LOTE ÚNICO",
  supTitulo:"RELATÓRIO DE SUPERVISÃO DAS AÇÕES DE MANUTENÇÃO E RESTAURAÇÃO RODOVIÁRIA DO DNIT/PA – LOTE ÚNICO",
  contratoSup:"02 00393/2022",consorcio:"CONSÓRCIO MAGNA – ENECON (MAGNA ENGENHARIA LTDA – ENECON ENGENHARIA LTDA)",sigla:"CONSÓRCIO MAGNA-ENECON",
  responsavel:"BRUNO CAVALCANTE MARQUES",cargo:"ENGENHEIRO CIVIL",edital:"Pregão Eletrônico nº 051/2022 – DNIT",
  objeto:"Prestação de serviços técnicos especializados de supervisão e apoio à fiscalização na execução das ações de manutenção e restauração rodoviária, sob jurisdição da Superintendência Regional do DNIT no Estado do Pará, Lote Único",
  mesBase:"2022-08",segmentos:[],dadosSup:[],logoId:null,logoUrl:""
};
let cfg=structuredClone(DEF_CFG), contratos=[], rel=null, comuns={lote:{},contratos:{}}, FIN={}, EMPS=null;
let cur={view:"home",prod:"01",ym:null,tab:"abertura"};
let DB=null,ASSETS=null,DL=null,dbReady=false;
const LS={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};

/* ============ Utilidades ============ */
function h(tag,attrs,...kids){const el=document.createElement(tag);
  if(attrs)for(const[k,v]of Object.entries(attrs)){if(v==null||v===false)continue;
    if(k.startsWith("on"))el.addEventListener(k.slice(2),v);else if(k==="class")el.className=v;else if(k==="value")el.value=v;else if(k==="checked")el.checked=!!v;else if(k==="text")el.textContent=v;else el.setAttribute(k,v===true?"":v);}
  for(const c of kids.flat()){if(c==null||c===false)continue;el.append(c.nodeType?c:document.createTextNode(String(c)));}
  return el;}
const fmt2=n=>(n==null||n===""||isNaN(n))?"":Number(n).toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2});
const fmtData=d=>d?d.split("-").reverse().join("/"):"";
const fmtMoeda=n=>(n==null||n===""||isNaN(n))?"":Number(n).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
function ymParts(ym){const[y,m]=ym.split("-").map(Number);return{y,m};}
function ymAdd(ym,d){let{y,m}=ymParts(ym);m+=d;while(m<1){m+=12;y--}while(m>12){m-=12;y++}return `${y}-${String(m).padStart(2,"0")}`;}
function ymDiff(a,b){const A=ymParts(a),B=ymParts(b);return (B.y-A.y)*12+(B.m-A.m);}
function numRel(ym){return ymDiff(cfg.mesBase||"2022-08",ym)+1;}
function diasEntre(a,b){return Math.round((new Date(b)-new Date(a))/864e5);}
function extensao(c){const a=parseFloat(c.kmIni),b=parseFloat(c.kmFim);return isNaN(a)||isNaN(b)?null:Math.round(Math.abs(b-a)*100)/100;}
function prazo(c){return c.inicio&&c.termino?diasEntre(c.inicio,c.termino)+1:null;}
function fill(s,cx){return String(s??"").replace(/\{(\w+)\}/g,(m,k)=>cx[k]!=null&&cx[k]!==""?cx[k]:m);}
function extenso(n){n=Math.floor(n);if(n===0)return"zero";
  const u=["","uma","duas","três","quatro","cinco","seis","sete","oito","nove","dez","onze","doze","treze","quatorze","quinze","dezesseis","dezessete","dezoito","dezenove"];
  const d=["","","vinte","trinta","quarenta","cinquenta","sessenta","setenta","oitenta","noventa"];
  const c=["","cento","duzentas","trezentas","quatrocentas","quinhentas","seiscentas","setecentas","oitocentas","novecentas"];
  const ate999=x=>{if(x===100)return"cem";const p=[];const ce=Math.floor(x/100),r=x%100;if(ce)p.push(c[ce]);if(r){if(r<20)p.push(u[r]);else{const dz=Math.floor(r/10),un=r%10;p.push(un?d[dz]+" e "+u[un]:d[dz]);}}return p.join(" e ");};
  const mil=Math.floor(n/1000),r=n%1000;const p=[];if(mil)p.push(mil===1?"mil":ate999(mil)+" mil");
  if(r)p.push((mil&&(r<100||r%100===0))?"e "+ate999(r):ate999(r));return p.join(" ");}
function sortContratos(list){return [...list].sort((a,b)=>(parseFloat(a.kmIni)||1e9)-(parseFloat(b.kmIni)||1e9)||String(a.numero).localeCompare(b.numero));}
function cById(id){return contratos.find(c=>c.id===id);}
function idDe(numero){return String(numero).trim().replace(/[^0-9A-Za-z]+/g,"-").replace(/^-|-$/g,"")||("c-"+Date.now());}

let toastT;
function toast(msg,tipo){
  document.querySelectorAll(".toast").forEach(el=>el.remove());
  clearTimeout(toastT);
  const txt=String(msg??"");
  const kind=tipo||(
    /\b(erro|falha|não foi possível|indisponível|inválid[ao]|recusad[ao]|cancelad[ao])\b/i.test(txt)?"err":
    /\b(atenção|aviso|nada novo|não há|nenhum|revise|fora de)\b/i.test(txt)?"warn":"ok"
  );
  const svgOk='<svg viewBox="0 0 24 24"><path d="M20 6L9 17l-5-5"/></svg>';
  const svgWarn='<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>';
  const svgErr='<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>';
  const ic=h("span",{class:"toast-ic","aria-hidden":"true"});
  ic.innerHTML=kind==="err"?svgErr:kind==="warn"?svgWarn:svgOk;
  const ms=Math.min(7000,Math.max(4200,txt.length*48));
  const closeToast=()=>{
    clearTimeout(toastT);
    t.classList.add("toast-out");
    setTimeout(()=>t.remove(),200);
  };
  const t=h("div",{class:"toast "+(kind!=="ok"?kind:""),role:"status",style:`--toast-ms:${ms}ms`},
    ic,
    h("div",{class:"toast-body"},txt),
    h("button",{type:"button",class:"toast-close","aria-label":"Fechar notificação",onclick:closeToast},"×"),
    h("div",{class:"toast-bar"},h("i")));
  let rem=ms, started=Date.now();
  t.addEventListener("mouseenter",()=>{clearTimeout(toastT);rem=Math.max(800,rem-(Date.now()-started));});
  t.addEventListener("mouseleave",()=>{started=Date.now();toastT=setTimeout(closeToast,rem);});
  document.body.append(t);
  toastT=setTimeout(closeToast,ms);
}
function setStatus(s){document.getElementById("saveStatus").textContent=s;}

/* ============ Contexto de substituição ============ */
function ctxBase(r){const{y,m}=ymParts(r.ym);const segs=cfg.segmentos||[];const tot=segs.reduce((a,s)=>a+(parseFloat(s.ext)||0),0);
  return{mes:MESES[m-1],mesMin:MESES[m-1].toLowerCase(),ano:y,num:r.numero||numRel(r.ym),prod:r.prod,prodNome:PROD_NOME_APRES[r.prod],rt:"RT-"+r.prod,
    consorcio:cfg.consorcio,sigla:cfg.sigla,contratoSup:cfg.contratoSup,responsavel:cfg.responsavel,edital:cfg.edital,objeto:cfg.objeto,extTotal:fmt2(tot)};}
function ctxC(base,c){
  const is8b437=base&&base.prod==="08B"&&numContrato(c.numero)==="437";
  const kmI=is8b437?746.6:c.kmIni,kmF=is8b437?865.6:c.kmFim;
  const e=is8b437?119.0:extensao(c);
  const sI=is8b437?"230BPA1530":(c.snvIni||""),sF=is8b437?"230BPA1550":(c.snvFim||"");
  return{...base,contrato:c.numero,empresa:c.empresa,rodovia:c.rodovia||"BR-230/PA",kmIni:fmt2(kmI),kmFim:fmt2(kmF),ext:fmt2(e),snvIni:sI,snvFim:sF,inicio:fmtData(c.inicio),termino:fmtData(c.termino),prazo:prazo(c)??""};
}

/* ============ Relatório: acesso a seções ============ */
function incluidos(r){const ids=r.inc??sortContratos(contratos.filter(c=>(c.produtos||[]).includes(r.prod))).map(c=>c.id);return ids.map(cById).filter(Boolean);}
function sv(scope,k,create){rel.sec=rel.sec||{};if(!rel.sec[scope]){if(!create)return{};rel.sec[scope]={};}
  if(!rel.sec[scope][k]){if(!create)return{};rel.sec[scope][k]={};}return rel.sec[scope][k];}
function svOf(r,scope,k){return r.sec?.[scope]?.[k]||{};}
function comumDef(prod,scope,k){return COMUNS.find(d=>d.usos[prod]===k&&(d.nivel==="lote")===(scope==="geral"))||null;}
function comumObj(d,cid,create){if(d.nivel==="lote"){if(!comuns.lote[d.k]&&create)comuns.lote[d.k]={};return comuns.lote[d.k]||{};}
  const m=comuns.contratos;if(!m[cid]){if(!create)return{};m[cid]={};}if(!m[cid][d.k]&&create)m[cid][d.k]={};return m[cid][d.k]||{};}
function salvarComuns(){salvarDoc("config/comuns",comuns);}
/* Imagens que de fato entram na seção: as da área comum, salvo quando o relatório pede imagens próprias */
function imagensSec(r,scope,s){const v=svOf(r,scope,s.k);const d=comumDef(r.prod,scope,s.k);
  if(d&&!v.proprio){const c=comumObj(d,scope,false);if(c.imagens&&c.imagens.length)return c.imagens.map(im=>({...im,tipo:im.tipo||d.img,legenda:im.legenda||d.legPad}));}return v.imagens||[];}

/* ============ Construção do documento (modelo único para Word e PDF) ============ */
/* ============ Planilhas financeiras: histórico de medições (HM), acompanhamento e empenhos (EMP) ============ */
const MES_ABR=["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"];
let xlsxP=null;
function carregarXlsx(){return xlsxP||(xlsxP=new Promise((res,rej)=>{if(window.XLSX)return res(window.XLSX);const sc=document.createElement("script");
  sc.src="https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js";sc.onload=()=>res(window.XLSX);sc.onerror=()=>{xlsxP=null;rej(new Error("o leitor de planilhas não carregou"));};document.head.append(sc);}));}
/* Aceita número do Excel ou texto colado do SIAC ("2.332.051,75", "-R$ 70.321,44") */
function numBR(v){if(typeof v==="number")return isFinite(v)?v:null;if(v==null)return null;let t=String(v).trim().replace(/\s/g,"");const neg=/^-/.test(t)||/^\(.*\)$/.test(t);
  t=t.replace(/^-|^\(|\)$/g,"").replace(/^R\$/,"");if(!t||t.startsWith("#"))return null;if(/^[\d.]*,\d+$/.test(t))t=t.replace(/\./g,"").replace(",",".");const n=Number(t);return isNaN(n)?null:(neg?-n:n);}
function ymDe(v){if(v instanceof Date&&!isNaN(v)){const d=new Date(v.getTime()+12*36e5);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;}
  const t=String(v??"").trim().toLowerCase();let m=t.match(/^([a-zç]{3})[a-zç]*[\/\-. ](\d{2}|\d{4})$/);
  if(m){const i=MES_ABR.indexOf(m[1]);if(i>=0)return `${m[2].length===2?2000+ +m[2]:m[2]}-${String(i+1).padStart(2,"0")}`;}
  m=t.match(/^\d{1,2}\/(\d{1,2})\/(\d{4})$/);if(m)return `${m[2]}-${m[1].padStart(2,"0")}`;return null;}
function perDe(ym){const{y,m}=ymParts(ym);return `${MES_ABR[m-1]}/${String(y).slice(2)}`;}
const fmtR=n=>n==null||n===""?"":Number(n).toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2});
const fmtRS=n=>n==null||n===""?"":"R$ "+fmtR(n);
function numContrato(t){const m=String(t||"").match(/(\d{3,5})\s*\/\s*(?:19|20)\d\d/);return m?String(parseInt(m[1],10)):null;}
const normT=t=>String(t??"").normalize("NFD").replace(/[̀-ͯ]/g,"").toUpperCase().replace(/\s+/g," ").trim();
function acharLinha(L,testes,max=40){for(let i=0;i<Math.min(L.length,max);i++){const r=(L[i]||[]).map(normT);if(testes.every(t=>r.some(c=>t.test(c))))return i;}return -1;}
function tituloAcima(L,i){for(let k=0;k<i;k++){const t=(L[k]||[]).find(c=>typeof c==="string"&&c.trim().length>12);if(t)return t.trim().replace(/\s+/g," ");}return "";}
function parseAcom(L){const h=acharLinha(L,[/^MEDICAO/,/^PERIODO/]);if(h<0)return null;const c0=L[h].map(normT).findIndex(c=>/^MEDICAO/.test(c));const out=[];
  for(let i=h+1;i<L.length;i++){const r=L[i]||[];const med=numBR(r[c0]);const ym=ymDe(r[c0+1]);if(med==null||!ym)continue;const v=k=>numBR(r[c0+k]);
    out.push({med,ym,prev:v(2),prevAc:v(3),exe:v(4),exeAc:v(5),rm:v(6),aj:v(7),ra:v(8),tot:v(9),totAc:v(10)});}
  return{titulo:tituloAcima(L,h),rows:out};}
function parseHM(L){const h=acharLinha(L,[/^MEDICAO/,/^DATA DE/]);if(h<0)return null;const H=L[h].map(normT);const col=re=>H.findIndex(c=>re.test(c));
  const ci={med:col(/^MEDICAO/),ini:col(/^DATA DE INICIO/),exe:col(/PI LIQUIDO/),exeAc:col(/PI ACUMULADO/),rm:col(/^REAJUSTAMENTO LIQUIDO/),aj:col(/AJUSTE CONTRATUAL/),ra:col(/REAJUSTAMENTO ACUMULADO/),tot:col(/^TOTAL LIQUIDO/),totAc:col(/^TOTAL ACUMULADO/)};
  if(ci.ini<0||ci.exe<0)return null;const out=[];
  for(let i=h+1;i<L.length;i++){const r=L[i]||[];const med=numBR(r[ci.med]);const ym=ymDe(r[ci.ini]);if(med==null||!ym)continue;const v=k=>ci[k]>=0?numBR(r[ci[k]]):null;
    out.push({med,ym,exe:v("exe"),exeAc:v("exeAc"),rm:v("rm"),aj:v("aj"),ra:v("ra"),tot:v("tot"),totAc:v("totAc")});}
  return{rows:out};}
function parseEMP(L){const h=acharLinha(L,[/DOCUMENTO/,/EMPENHO/]);if(h<0)return null;const H=L[h].map(normT);const col=re=>H.findIndex(c=>re.test(c));
  const ci={ug:col(/UNIDADE/),doc:col(/DOCUMENTO/),val:col(/EMPENHO/),aj:col(/AJUSTE/),cons:col(/CONSUMIDO/),saldo:col(/SALDO/)};const out=[];
  for(let i=h+1;i<L.length;i++){const r=L[i]||[];const doc=String(r[ci.doc]??"").trim();if(!doc||/TOTAL/i.test(r.slice(0,ci.doc+1).join(" ")))break;
    const v=k=>ci[k]>=0?numBR(r[ci[k]]):null;out.push({ug:ci.ug>=0?String(r[ci.ug]??"").trim():"",doc,val:v("val"),aj:v("aj"),cons:v("cons"),saldo:v("saldo")});}
  return{titulo:tituloAcima(L,h),rows:out};}
function classificarAba(nome){const n=normT(nome);let m;
  if((m=n.match(/^HM\s*(\d{3,5})(.*)$/)))return{tipo:"hm",num:String(+m[1]),exato:!m[2].trim()};
  if((m=n.match(/^EMP\s*(\d{3,5})(.*)$/)))return{tipo:"emp",num:String(+m[1]),exato:!m[2].trim()};
  if((m=n.match(/^(\d{3,5})\s*-\s*ACOM/)))return{tipo:"acom",num:String(+m[1]),exato:true};
  if((m=n.match(/^CC\s*(\d{3,5})\b/)))return{tipo:"cc",num:String(+m[1]),exato:true};return null;}
/* Quadro "Informações administrativas" (abas CC): lê pelos rótulos, que mudam de coluna entre as abas */
const isoDe=v=>{if(v instanceof Date&&!isNaN(v)){const d=new Date(v.getTime()+12*36e5);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;}
  const m=String(v??"").trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);return m?`${m[3]}-${m[2].padStart(2,"0")}-${m[1].padStart(2,"0")}`:null;};
function parseCC(L){const pos=[];L.forEach((r,i)=>(r||[]).forEach((c,j)=>{if(typeof c==="string"&&c.trim())pos.push({i,j,t:normT(c)});}));
  if(!pos.some(p=>/^INFORMA[CÇ]O(E)?S ADMINISTRATIVAS/.test(p.t.replace("Ç","C")))&&!pos.some(p=>/^PROCESSO N/.test(p.t)))return null;
  const ach=(re,k=0)=>pos.filter(p=>re.test(p.t))[k]||null;const lim=v=>typeof v==="string"?v.replace(/\r/g,"").replace(/[ \t]+\n/g,"\n").replace(/\n\s*\n/g,"\n").trim():v;const linha=v=>typeof v==="string"?v.replace(/\s*\n\s*/g," ").replace(/\s{2,}/g," "):v;
  const dir=p=>{if(!p)return null;const r=L[p.i]||[];for(let j=p.j+1;j<r.length;j++)if(r[j]!=null&&String(r[j]).trim()!=="")return lim(r[j]);return null;};
  const abx=p=>{if(!p)return null;for(let i=p.i+1;i<=p.i+2;i++){const v=(L[i]||[])[p.j];if(v!=null&&String(v).trim()!=="")return lim(v);}return null;};
  const temExe=!!ach(/^DADOS DA EXECUTORA/);const iSup=ach(/^DADOS DA SUPERVISORA/),iExe=ach(/^DADOS DA EXECUTORA/);
  const noBloco=(re,bloco)=>{const ps=pos.filter(p=>re.test(p.t));if(!bloco)return ps[0]||null;const ini=bloco==="exe"?iExe.i:(iSup?iSup.i:0),fim=bloco==="sup"&&iExe?iExe.i:1e9;return ps.find(p=>p.i>ini&&p.i<fim)||null;};
  const dir1=p=>linha(dir(p));
  const sup={contrato:dir1(noBloco(/^CONTRATO$/,"sup")),empresa:dir1(noBloco(/^EMPRESA$/,"sup")),inicio:isoDe(dir(noBloco(/^DATA DE INICIO$/,"sup")))};
  const exe=temExe?{contrato:dir1(noBloco(/^CONTRATO$/,"exe")),intervencao:dir1(noBloco(/^INTERVENCAO$/,"exe")),empresa:dir1(noBloco(/^EMPRESA$/,"exe"))}:null;
  const ext=dir(ach(/^EXTENSAO$/));
  const cc={processo:dir1(ach(/^PROCESSO N/)),sup,exe,objeto:dir1(ach(/^OBJETO$/)),
    iniVig:isoDe(abx(ach(/^INICIO VIGENCIA/))),fimVig:isoDe(abx(ach(/^TERMINO VIGENCIA/))),iniServ:isoDe(abx(ach(/^INICIO SERVICOS/))),fimServ:isoDe(abx(ach(/^TERMINO SERVICOS/))),
    rodovias:dir1(ach(/^RODOVIAS?$/)),trecho:dir(ach(/^TRECHO$/)),extensao:typeof ext==="number"?fmt2(ext)+" km":linha(ext),fiscal:dir1(ach(/^FISCAL/)),
    dataBase:isoDe(abx(ach(/^DATA BASE/))),pi:numBR(abx(ach(/^VALOR PI/))),reaj:numBR(abx(ach(/^VALOR REAJUSTE/))),
    ultNum:numBR(abx(ach(/^NUMERO$/))),ultMes:(()=>{const v=abx(ach(/^MES\/ANO/));const y=ymDe(v);return y||(v!=null?String(v):null);})(),ultValor:numBR(abx(ach(/MEDICAO VALOR/)))};
  return{cc,rows:[1],num:numContrato(exe&&exe.contrato||sup.contrato)};}
/* Executado vem do HM (cópia do SIAC); previsto vem do acompanhamento */
function juntarFin(acom,hm){const A=acom?acom.rows:[],H=hm?hm.rows:[];if(!A.length&&!H.length)return null;const pm={};
  for(const r of A)pm[r.med]={...r};
  for(const r of H){const a=pm[r.med]||{med:r.med,prev:null,prevAc:null};const n={...a};for(const k in r)if(r[k]!=null)n[k]=r[k];pm[r.med]=n;}
  return Object.values(pm).sort((a,b)=>a.med-b.med);}
/* Quadros resumo de equipe e de equipamentos (uma aba por quadro; o título diz se é da supervisora) */
const limpa=v=>typeof v==="string"?v.replace(/\s+/g," ").trim():v;
const frase=t=>{t=limpa(String(t||"")).replace(/\/$/,"").trim();return t?t.charAt(0).toUpperCase()+t.slice(1).toLowerCase():"";};
function parseQuadro(L){let titulo="";for(const r of L.slice(0,25)){const t=(r||[]).find(c=>typeof c==="string"&&/QUADRO RESUMO/.test(normT(c)));if(t){titulo=limpa(t);break;}}if(!titulo)return null;
  const h=acharLinha(L,[/^N[°ºO.]*$/]);if(h<0)return null;const cols=[];(L[h]||[]).forEach((c,j)=>{if(c!=null&&String(c).trim())cols.push(j);});if(cols.length<3)return null;
  const cab=cols.map((j,i)=>i===0?"Nº":frase(L[h][j]));const rows=[];
  for(let i=h+1;i<L.length;i++){const r=L[i]||[];const n=numBR(r[cols[0]]);if(n==null)continue;const lin=cols.map((j,k)=>k===0?String(n):limpa(r[j]==null?"":String(r[j])));if(lin.slice(1).every(x=>!x))continue;rows.push(lin);}
  /* O cabeçalho decide o tipo (quantidade = equipamentos; nome/função = equipe); o título só desempata */
  const H=cab.map(normT).join(" ");const tipo=/QUANTIDADE|EQUIPAMENTO/.test(H)?"equip":/NOME|FUNCAO/.test(H)?"equipe":/EQUIPAMENTO/.test(normT(titulo))?"equip":"equipe";
  return{tipo,titulo,cab,rows,sup:/SUPERVISORA/.test(normT(titulo))};}
/* Número do contrato de um quadro: o último número de 3 a 5 dígitos do nome da aba ("EQUIPE - CT 310", "CT 310 - LCM"), depois o título */
function numQuadro(nome,dq,arq){const sup=numContrato(cfg.contratoSup);if(dq.sup)return sup;
  const ult=t=>{const m=[...String(t||"").matchAll(/(?:^|\D)(\d{3,5})(?=\D|$)/g)].map(x=>String(+x[1]));return m.length?m[m.length-1]:null;};
  return numContrato(nome)||ult(nome)||numContrato(dq.titulo)||ult(dq.titulo)||null;}
/* ============ Produto 02: ficha de avaliação e check lists (planilhas mensais) ============ */
const MES3=["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"];
const ymRot=ym=>{const[y,m]=String(ym).split("-");return MES3[+m-1]+"/"+y.slice(2);};
function ymDeCel(v){if(v instanceof Date&&!isNaN(v)){const d=new Date(v.getTime()+12*36e5);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;}
  if(typeof v==="number"&&v>20000&&v<80000){const d=new Date(Math.round((v-25569)*864e5)+12*36e5);return `${d.getUTCFullYear()}-${String(d.getUTCMonth()+1).padStart(2,"0")}`;}
  const m=normT(v).match(/^(JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ)[A-Z]*\W*(\d{2}|\d{4})$/);
  if(m)return `${m[2].length===2?"20"+m[2]:m[2]}-${String(MES3.indexOf(m[1].toLowerCase())+1).padStart(2,"0")}`;return null;}
const celV=v=>v==null||v instanceof Date?"":String(v).trim();
const ultNumero=t=>{const m=[...String(t||"").matchAll(/(?:^|\D)(\d{3,5})(?=\D|$)/g)].map(x=>String(+x[1]));return m.length?m[m.length-1]:null;};
const CK_TIPOS=["aval","geral","dren","amb"];
const CK_NOME={aval:"ficha de avaliação técnica",geral:"check list geral",dren:"check list de drenagem",amb:"check list ambiental"};
const CK_LEG={aval:"RESUMOS DAS AVALIAÇÕES",geral:"CHECK LIST GERAL",dren:"CHECK LIST DE ELEMENTOS DE DRENAGEM",amb:"CHECK LIST AMBIENTAL"};
/* Reconhece a aba pelo conteúdo: "Empresa Executora" + avaliação (ficha) ou ITEM + CONTRATO + meses (check lists) */
function parseP02(L,nome){const N=normT(nome);
  const hs=[];L.forEach((r,i)=>(r||[]).forEach((c,j)=>{if(typeof c==="string"&&normT(c)==="EMPRESA EXECUTORA")hs.push([i,j]);}));
  if(hs.length&&L.slice(0,8).flat().some(c=>typeof c==="string"&&/AVALIACAO DAS CONDICOES/.test(normT(c)))){const blocos=[];let num=null;
    for(const[i,j]of hs){const meses=[],cols=[];(L[i]||[]).forEach((c,k)=>{if(k>j){const ym=ymDeCel(c);if(ym){meses.push(ym);cols.push(k);}}});if(!meses.length)continue;
      const tit=[];for(let a=i-1;a>=Math.max(0,i-4)&&tit.length<2;a--){const t=(L[a]||[]).find(c=>c!=null&&String(c).trim());if(t!=null)tit.unshift(limpa(String(t)));}
      const linhas=[];for(let a=i+1;a<L.length;a++){const r=L[a]||[];const rot=r[j]==null?"":limpa(String(r[j]));if(!rot)break;linhas.push({rot,v:cols.map(k=>celV(r[k]))});if(/^AVALIACAO MEDIA/.test(normT(rot)))break;}
      for(const t of tit)num=num||numContrato(t);if(linhas.length)blocos.push({titulo:tit,meses,linhas});}
    num=num||ultNumero(nome);return blocos.length&&num?{tipo:"aval",num,d:{blocos}}:null;}
  let hi=-1,hj=-1;for(let i=0;i<Math.min(L.length,8)&&hi<0;i++)(L[i]||[]).forEach((c,j)=>{if(hi<0&&typeof c==="string"&&normT(c)==="ITEM"){hi=i;hj=j;}});
  if(hi<0)return null;const r0=L[hi]||[];const jc=r0.findIndex((c,k)=>k>hj&&typeof c==="string"&&/CONTRATO/.test(normT(c)));if(jc<0)return null;
  const cab=limpa(String(r0[hj+1]??"")),titulo=limpa(String(r0[jc]));
  if(!/CHECK|DRENAGEM|ELEMENTOS/.test(normT(cab))&&!/CHECK|DREN|AMBIENT|RESUMO GERAL/.test(N))return null;
  const meses=[],cols=[];(L[hi+1]||[]).forEach((c,k)=>{if(k>=jc&&cols.length<12){const ym=ymDeCel(c);if(ym){meses.push(ym);cols.push(k);}}});if(!meses.length)return null;
  const linhas=[];for(let a=hi+2;a<L.length;a++){const r=L[a]||[];if(r.some(c=>typeof c==="string"&&/^LEGENDA/.test(normT(c))))break;const q=r[hj+1];if(q==null||!String(q).trim())continue;
    linhas.push({item:celV(r[hj]),q:limpa(String(q)),v:cols.map(k=>celV(r[k]))});}
  if(!linhas.length)return null;const tipo=/AMBIENT/.test(N)?"amb":/DREN/.test(N)||/DRENAGEM/.test(normT(cab))?"dren":"geral";
  const num=numContrato(titulo)||ultNumero(nome);return num?{tipo,num,d:{cab,titulo,meses,linhas}}:null;}
const CK_SIMB={dren:{"2":["✔","548235"],"➖":["▬","2F5597"],"-":["▬","2F5597"],"0":["✖","C00000"],"1":["!","BF8F00"]},sn:{"2":["✔","548235"],"0":["✖","C00000"],"1":["!","BF8F00"]}};
const CK_LEGENDA={dren:[["2","BOM"],["➖","REGULAR"],["0","RUIM"],["1","NÃO SE APLICA"]],sn:[["1","NÃO SE APLICA"],["2","SIM"],["0","NÃO"]]};
const COR_NOTA={"1":"C00000","2":"BF8F00","3":"0070C0"};
/* Tabelas do Produto 02 a partir das planilhas; os meses depois do relatório ficam em branco */
function gradesP02(it,ym){const out=[];if(!it)return out;const corte=(meses,v)=>meses.map((m,i)=>m<=ym?(v[i]??""):"");
  if(it.aval){const gs=[];
    for(const b of it.aval.blocos){const n=b.meses.length+1;const rows=[[{t:b.titulo.join("\n"),s:n,titulo:1}],[{t:"Empresa Executora",h:1,al:"left"},...b.meses.map(m=>({t:ymRot(m),h:1}))]];
      for(const l of b.linhas){const med=/^AVALIACAO MEDIA/.test(normT(l.rot));
        rows.push([{t:l.rot,al:"left",neg:1,h:med?1:0,quebra:1},...corte(b.meses,l.v).map(x=>({t:x,neg:1,h:med?1:0,cor:COR_NOTA[x]||null}))]);}
      gs.push({type:"grade",n,fs:7,fixo:true,widths:[2.9,...Array(n-1).fill(0.8)],rows});}
    gs.push({type:"grade",n:2,fs:7.5,fixo:true,frac:0.4,widths:[1,2],rows:[[{t:"LEGENDA",s:2,titulo:1}],[{t:"NOTA",h:1},{t:"CONDIÇÃO",h:1}],
      ...[["x","NÃO SE APLICA"],["0","PÉSSIMO"],["1","INSATISFATÓRIO"],["2","SATISFATÓRIO"],["3","BOM"]].map(([a,b])=>[{t:a,neg:1,cor:COR_NOTA[a]||null},{t:b}])]});
    out.push({tipo:"aval",leg:CK_LEG.aval,grades:gs});}
  for(const tp of ["geral","dren","amb"]){const d=it[tp];if(!d)continue;const S=CK_SIMB[tp==="dren"?"dren":"sn"];const n=d.meses.length+2;
    const rows=[[{t:"",h:1,s:2},{t:d.titulo,h:1,s:n-2}],[{t:"ITEM",h:1},{t:d.cab||"CHECK LIST",h:1},...d.meses.map(m=>({t:ymRot(m),h:1}))]];
    for(const l of d.linhas)rows.push([{t:l.item},{t:l.q,al:"left",quebra:1},...corte(d.meses,l.v).map(x=>{const y=S[x];return y?{t:y[0],cor:y[1],sim:1,neg:1}:{t:x};})]);
    const leg=CK_LEGENDA[tp==="dren"?"dren":"sn"];
    out.push({tipo:tp,leg:CK_LEG[tp],grades:[{type:"grade",n,fs:6.5,fixo:true,cab:2,longa:rows.length>22,widths:[0.7,3.6,...Array(n-2).fill(0.9)],rows},
      {type:"grade",n:2,fs:7.5,fixo:true,frac:0.35,widths:[0.6,2],rows:[[{t:"LEGENDA",s:2,titulo:1}],[{t:"CONDIÇÃO",s:2,h:1}],...leg.map(([a,b])=>[{t:S[a][0],cor:S[a][1],sim:1,neg:1},{t:b}])]}]});}
  return out;}
/* Notas do mês do relatório: vazio quando a planilha ainda não tem a coluna ou a coluna está em branco */
function ckSemMes(d,tipo,ym){const ok=(meses,ls)=>{const i=meses.indexOf(ym);return i>=0&&ls.some(l=>String(l.v[i]??"").trim());};
  return tipo==="aval"?!d.blocos.some(b=>ok(b.meses,b.linhas)):!ok(d.meses,d.linhas);}
/* ============ Produto 02: boletim de desempenho (1ª aba da planilha do contrato) ============ */
/* Lê pelos rótulos ("Contrato:", "Km Início:", "Localização do Defeito", "Fator", "Sub Total"), que mudam de linha entre as planilhas */
function parseBoletim(L){const pos=[];L.forEach((r,i)=>(r||[]).forEach((c,j)=>{if(typeof c==="string"&&c.trim())pos.push({i,j,t:normT(c)});}));
  if(!pos.some(p=>/^BOLETIM DE DESEMPENHO/.test(p.t)))return null;
  const ach=re=>pos.find(p=>re.test(p.t))||null;const dir=p=>{if(!p)return null;const r=L[p.i]||[];for(let k=p.j+1;k<r.length;k++)if(r[k]!=null&&String(r[k]).trim()!=="")return{v:r[k],j:k};return null;};
  const val=re=>{const x=dir(ach(re));return x?x.v:null;};
  const loc=ach(/^LOCALIZACAO DO DEFEITO/);if(!loc)return null;const jl=loc.j;
  const fat=pos.filter(p=>p.i>loc.i&&p.t==="FATOR");if(!fat.length)return null;const fi=fat[0].i;const cols=fat.filter(p=>p.i===fi).map(p=>p.j);
  const grupo=pos.find(p=>p.i>=loc.i&&p.i<fi&&/^GRUPO/.test(p.t));
  const itens=cols.map(j=>{const ts=[];for(let a=(grupo?grupo.i+1:loc.i);a<fi;a++){const c=(L[a]||[])[j];if(c!=null&&String(c).trim())ts.push(limpa(String(c)));}
    const f=dir({i:fi,j});return{nome:ts[0]||"",desc:ts.slice(1).join(" "),fator:f&&f.j<j+2?f.v:null};});
  let ik=-1;for(let a=fi+1;a<L.length&&ik<0;a++)if(normT((L[a]||[])[jl])==="KM")ik=a;if(ik<0)return null;
  const sub=cols.map(j=>celV((L[ik]||[])[j]));
  const linhas=[],resumo=[];let a=ik+1;
  for(;a<L.length;a++){const r=L[a]||[];const t=normT(r[jl]);if(/^SUB ?TOTAL/.test(t))break;if(r[jl]==null||String(r[jl]).trim()==="")continue;
    linhas.push({ini:r[jl],fim:r[jl+2],v:cols.map(j=>r[j])});}
  for(;a<L.length;a++){const r=L[a]||[];const t=normT(r[jl]);if(!t||/^(SIM|NAO|REP|N\/A)$/.test(t))break;const x={rot:limpa(String(r[jl])),v:cols.map(j=>r[j])};const u=resumo[resumo.length-1];
    /* algumas planilhas repetem a linha "Sub Total" (uma vinda da aba Boletim, outra somada): fica uma só */
    if(u&&normT(u.rot)===normT(x.rot)&&u.v.join("|")===x.v.join("|"))continue;resumo.push(x);}
  const contrato=limpa(String(val(/^CONTRATO/)??""));const num=numContrato(contrato);if(!num||!linhas.length)return null;
  return{num,d:{contrato,empresa:limpa(String(val(/^EMPRESA/)??"")),rodovia:limpa(String(val(/^RODOVIA/)??"")),kmIni:val(/^KM INICIO/),kmFim:val(/^KM FIM/),largura:val(/^LARGURA/),
    grupo:grupo?limpa(L[grupo.i][grupo.j]):"",itens,sub,linhas,resumo}};}
const fmtKm=v=>typeof v==="number"?v.toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:3}):celV(v);
const fmtBolV=v=>typeof v==="number"?(Number.isInteger(v)?String(v):v.toLocaleString("pt-BR",{maximumFractionDigits:2})):celV(v);
function gradeBoletim(d){if(!d)return null;const G=d.itens.length,n=3+2*G;
  const lab=(t,s=3)=>({t,s,h:1});const larg=typeof d.largura==="number"?d.largura.toLocaleString("pt-BR",{minimumFractionDigits:1,maximumFractionDigits:2}):celV(d.largura);
  const rows=[[{t:"Boletim de Desempenho",s:n,titulo:1}],
    [lab("Contrato:"),{t:d.contrato,s:n-3,al:"left",neg:1}],[lab("Empresa:"),{t:d.empresa,s:n-3,al:"left",neg:1}],[lab("Rodovia (Trecho):"),{t:d.rodovia,s:n-3,neg:1,quebra:1,al:"center"}]];
  /* Km início, km fim e largura: até a última coluna */
  if(G>=2)rows.push([lab("Km Início:"),{t:fmtKm(d.kmIni),neg:1},{t:"Km Fim:",h:1},{t:fmtKm(d.kmFim),neg:1},{t:"Largura média da rodovia (m)",s:n-7,h:1,quebra:1},{t:larg,neg:1}]);
  else rows.push([lab("Km Início:"),{t:fmtKm(d.kmIni)+"  ·  Km Fim: "+fmtKm(d.kmFim)+"  ·  Largura: "+larg,s:n-3,neg:1}]);
  rows.push([{t:"Resumo dos Defeitos",s:n,titulo:1}]);
  rows.push([{t:"Localização do Defeito",s:3,h:1,rs:4},{t:d.grupo||"",s:2*G,h:1}]);
  rows.push([{v:1,s:3},...d.itens.map(x=>({t:x.nome,s:2,h:1}))]);
  rows.push([{v:1,s:3},...d.itens.map(x=>({t:x.desc,s:2,neg:1,quebra:1}))]);
  rows.push([{v:1,s:3},...d.itens.flatMap(x=>[{t:"Fator"},{t:fmtBolV(x.fator),neg:1}])]);
  rows.push([lab("km"),...d.sub.map(t=>({t,s:2,h:1}))]);
  for(const l of d.linhas)rows.push([{t:fmtKm(l.ini)},{t:"a"},{t:fmtKm(l.fim)},...l.v.map(x=>({t:fmtBolV(x),s:2}))]);
  for(const r of d.resumo)rows.push([{t:r.rot,s:3,h:1,quebra:1},...r.v.map(x=>({t:fmtBolV(x),s:2,h:1}))]);
  return{type:"grade",n,fs:7,fixo:true,longa:rows.length>40,kn:11,widths:[0.75,0.3,0.75,...Array(G).fill([0.62,0.9]).flat()],rows};}
/* ============ Produto 02: curva S e controle pluviométrico (PDF da medição da construtora) ============ */
const PLUV_NOME={B:"BOM",IN:"INSTÁVEL",C:"CHUVOSO",IM:"IMPRATICÁVEL",I:"IMPRATICÁVEL"};
const PLUV_COR={C:"0070C0",IN:"BF8F00",IM:"C00000",I:"C00000"};
const RX_CURVA=/CURVA\s*"?S"?\s*-|CURVA DE MEDICOES ACUMULADAS|CURVA DE FATURAMENTO/;
/* Itens de texto de uma página, em coordenadas da tela (y cresce para baixo) */
function itensPdf(tc,vp){return tc.items.filter(it=>it.str&&it.str.trim()).map(it=>{const[x,y]=vp.convertToViewportPoint(it.transform[4],it.transform[5]);
  return{s:it.str.trim(),x,y,w:(it.width||0)*vp.scale,h:(it.height||Math.abs(it.transform[3])||8)*vp.scale};});}
/* Quebra um item em palavras, com o x de cada uma (o leitor às vezes junta "B B B" num item só) */
function palavrasPdf(its){const out=[];for(const it of its){const ps=[...it.s.matchAll(/\S+/g)];const L=it.s.length||1;
    for(const m of ps)out.push({s:m[0],x:it.x+it.w*(m.index+m[0].length/2)/L,y:it.y});}return out;}
/* Quadro do pluviômetro: dias na linha de cima, MANHÃ/TARDE/NOITE embaixo; cada letra vai para o dia mais próximo na horizontal */
function parsePluvio(its){const W=palavrasPdf(its);const rot=re=>W.find(w=>re.test(normT(w.s)));
  const M=rot(/^MANHA$/),T=rot(/^TARDE$/),N=rot(/^NOITE$/);if(!M||!T||!N)return null;const passo=Math.abs(T.y-M.y)||12;
  const dias=W.filter(w=>/^\d{1,2}$/.test(w.s)&&+w.s>=1&&+w.s<=31&&w.x>M.x&&w.y<M.y-passo*0.3&&w.y>M.y-passo*4).sort((a,b)=>a.x-b.x);
  /* só a sequência 1, 2, 3… (ignora outros números soltos perto do quadro) */
  const seq=[];for(const d of dias)if(+d.s===seq.length+1)seq.push(d);if(seq.length<28)return null;
  const linha=R=>{const v=Array(seq.length).fill("");const vs=W.filter(w=>Math.abs(w.y-R.y)<passo*0.35&&w.x>R.x+1&&/^(B|C|I|IN|IM)$/i.test(w.s));
    for(const w of vs){let k=0;for(let i=1;i<seq.length;i++)if(Math.abs(seq[i].x-w.x)<Math.abs(seq[k].x-w.x))k=i;if(!v[k])v[k]=w.s.toUpperCase();}return v;};
  return{n:seq.length,m:linha(M),t:linha(T),no:linha(N)};}
/* Recorte da página da curva: do título até a última linha cheia da moldura (as assinaturas de baixo ficam de fora) */
function recorteCurva(cv,yTit){const g=cv.getContext("2d");const W=cv.width,H=cv.height;const d=g.getImageData(0,0,W,H).data;
  const esc=(x,y)=>{const i=(y*W+x)*4;return d[i]+d[i+1]+d[i+2]<380;},tinta=(x,y)=>{const i=(y*W+x)*4;return d[i]+d[i+1]+d[i+2]<700;};
  let y0=Math.max(0,Math.floor(yTit)),y1=H-1;
  for(let y=H-1;y>y0+H*0.25;y--){let c=0;for(let x=0;x<W;x+=2)if(esc(x,y))c++;if(c>W*0.5*0.55){y1=Math.min(H-1,y+2);break;}}
  let x0=W,x1=0;for(let y=y0;y<=y1;y+=2)for(let x=0;x<W;x++)if(tinta(x,y)){if(x<x0)x0=x;if(x>x1)x1=x;}
  if(x1<=x0){x0=0;x1=W-1;}
  /* sem moldura: corta o branco de baixo */
  if(y1===H-1){for(let y=H-1;y>y0;y--){let c=0;for(let x=x0;x<=x1;x+=3)if(tinta(x,y))c++;if(c>2){y1=Math.min(H-1,y+6);break;}}}
  x0=Math.max(0,x0-4);x1=Math.min(W-1,x1+4);const o=document.createElement("canvas");o.width=x1-x0+1;o.height=y1-y0+1;
  const og=o.getContext("2d");og.fillStyle="#fff";og.fillRect(0,0,o.width,o.height);og.drawImage(cv,x0,y0,o.width,o.height,0,0,o.width,o.height);return o;}
/* Lê os PDFs de medição: acha a página do pluviômetro e a da curva S pelo título e o contrato pelo cabeçalho da própria página */
async function lerMedicoes(files,aviso){const P=await carregarPdfJs();const itens={},falhas=[];
  for(const f of files){let doc=null;try{doc=await P.getDocument({data:new Uint8Array(await f.arrayBuffer()),isEvalSupported:false}).promise;let numDoc=null,perDoc=null;const ach={};const RX_PER=/(\d{2})\s*\/\s*(\d{2})\s*\/\s*(\d{4})\s*(?:a|à|A|À|-)\s*(\d{2})\s*\/\s*(\d{2})\s*\/\s*(\d{4})/;
      for(let p=1;p<=doc.numPages;p++){aviso&&aviso(f.name,p,doc.numPages);const pg=await doc.getPage(p);const v1=pg.getViewport({scale:1});const tc=await pg.getTextContent();const its=itensPdf(tc,v1);
        const txt=its.map(x=>x.s).join(" "),N=normT(txt);numDoc=numDoc||numContrato(txt);perDoc=perDoc||txt.match(RX_PER);
        const ehP=/INDICADOR PLUVIOMETRICO|PLUVIOMETRIA|PLUVIOMETRO/.test(N),ehC=RX_CURVA.test(N);if(!ehP&&!ehC){pg.cleanup();continue;}
        const num=numContrato(txt)||numDoc||ultNumero(f.name);const per=txt.match(RX_PER)||perDoc;
        const med=(txt.match(/(\d{1,3})\s*ª\s*(?:MP|MEDI[CÇ][AÃ]O)/i)||[])[1]||null;
        const base={ym:per?`${per[3]}-${per[2]}`:null,ini:per?`${per[3]}-${per[2]}-${per[1]}`:null,fim:per?`${per[6]}-${per[5]}-${per[4]}`:null,med,arquivo:f.name,pagina:p};
        if(ehP&&!ach.pluv){const d=parsePluvio(its);if(d&&num)ach.pluv={num,d:{...d,...base}};}
        if(ehC&&!ach.curva&&num){const tit=its.find(x=>RX_CURVA.test(normT(x.s)));const sc=Math.min(2200/Math.max(v1.width,v1.height),4);const v=pg.getViewport({scale:sc});
          const cv=document.createElement("canvas");cv.width=Math.round(v.width);cv.height=Math.round(v.height);const g=cv.getContext("2d");g.fillStyle="#fff";g.fillRect(0,0,cv.width,cv.height);
          await pg.render({canvasContext:g,viewport:v}).promise;const o=recorteCurva(cv,tit?(tit.y-tit.h*1.2)*sc:0);
          const blob=await new Promise(r=>o.toBlob(r,"image/jpeg",0.9));ach.curva={num,blob,d:{w:o.width,h:o.height,...base}};}
        pg.cleanup();}
      if(!ach.pluv&&!ach.curva){falhas.push(f.name);continue;}
      for(const k of ["pluv","curva"])if(ach[k]){const it=itens[ach[k].num]=itens[ach[k].num]||{};it[k]=ach[k];}}
    catch(e){console.warn(e);falhas.push(f.name);}finally{if(doc)await doc.destroy();}}
  return{itens,falhas};}
function gradePluvio(d){if(!d)return null;const n=d.n+1;const cel=x=>({t:x,neg:x&&x!=="B"?1:0,cor:PLUV_COR[x]||null});
  const usados=new Set([...d.m,...d.t,...d.no].filter(Boolean));const leg=["B","IN","C",usados.has("I")&&!usados.has("IM")?"I":"IM"];
  const per=d.ini&&d.fim?` – ${fmtData(d.ini)} a ${fmtData(d.fim)}`:"";
  return[{type:"grade",n,fs:6.5,fixo:true,pad:1,widths:[1.9,...Array(d.n).fill(0.62)],rows:[[{t:"PLUVIÔMETRO"+per,s:n,titulo:1}],
      [{t:"DIAS",h:1},...Array.from({length:d.n},(_,i)=>({t:String(i+1),h:1}))],
      [{t:"MANHÃ",h:1},...d.m.map(cel)],[{t:"TARDE",h:1},...d.t.map(cel)],[{t:"NOITE",h:1},...d.no.map(cel)]]},
    {type:"grade",n:2,fs:7.5,fixo:true,frac:0.35,widths:[0.6,2],rows:[[{t:"LEGENDA DA ESCALA DE CHUVAS",s:2,titulo:1}],...leg.map(k=>[{t:k,neg:1,cor:PLUV_COR[k]||null},{t:PLUV_NOME[k]}])]}];}
async function lerPlanilhasFin(files,modo="fin"){const X=await carregarXlsx();const cand={},hmTodas={};const nomes=[];const semNum=[];
  for(const f of files){nomes.push(f.name);const wb=X.read(new Uint8Array(await f.arrayBuffer()),{type:"array",cellDates:true});
    wb.SheetNames.forEach((nome,i)=>{if(modo==="bol"&&i>0)return;const L=X.utils.sheet_to_json(wb.Sheets[nome],{header:1,raw:true,defval:null,blankrows:true});let c=classificarAba(nome);
      {const bo=parseBoletim(L);if(modo==="bol"){if(bo)cand[bo.num+"|bol"]={tipo:"bol",num:bo.num,exato:true,prio:3,oculto:false,aba:nome,arquivo:f.name,d:bo.d};else semNum.push(f.name);return;}if(bo)return;}
      {const p2=c?null:parseP02(L,nome);if(modo==="ck"&&!p2)return;if(p2&&modo!=="ck")return;if(p2){const oc=!!(wb.Workbook&&wb.Workbook.Sheets&&wb.Workbook.Sheets[i]&&wb.Workbook.Sheets[i].Hidden);if(oc)return;
        const k=p2.num+"|"+p2.tipo;if(!cand[k]||cand[k].prio<3)cand[k]={tipo:p2.tipo,num:p2.num,exato:true,prio:3,oculto:false,aba:nome,arquivo:f.name,d:p2.d};return;}}
      let c0=null;const dq=parseQuadro(L);if(dq){const num=numQuadro(nome,dq,f.name);if(num)c0={tipo:dq.tipo,num,exato:true};else semNum.push(nome);}
      if(c0)c=c0;else if(dq)return;
      if(!c&&acharLinha(L,[/^PROCESSO N/])>=0){const d=parseCC(L);if(d&&d.num)c={tipo:"cc",num:d.num,exato:true};}
      if(!c){const tipo=acharLinha(L,[/^MEDICAO/,/^PERIODO/])>=0?"acom":acharLinha(L,[/^MEDICAO/,/^DATA DE/])>=0?"hm":acharLinha(L,[/DOCUMENTO/,/EMPENHO/])>=0?"emp":null;
        const num=numContrato(nome)||numContrato(f.name)||numContrato(L.slice(0,4).flat().filter(Boolean).join(" "));if(tipo&&num)c={tipo,num,exato:true};}
      if(!c)return;const oculto=!!(wb.Workbook&&wb.Workbook.Sheets&&wb.Workbook.Sheets[i]&&wb.Workbook.Sheets[i].Hidden);
      const d=c.tipo==="acom"?parseAcom(L):c.tipo==="hm"?parseHM(L):c.tipo==="cc"?parseCC(L):c.tipo==="equipe"||c.tipo==="equip"?dq:parseEMP(L);if(!d||!d.rows.length)return;
      const k=c.num+"|"+c.tipo,prio=(c.exato?2:0)+(oculto?0:1);if(c.tipo==="hm")(hmTodas[c.num]=hmTodas[c.num]||[]).push({prio,oculto,aba:nome,arquivo:f.name,d});
      if(!cand[k]||prio>cand[k].prio)cand[k]={...c,prio,oculto,aba:nome,arquivo:f.name,d};});}
  /* O histórico de medição pode ocupar várias abas ("HM 709", "HM 709 - 2"): junta todas pelo número da medição; a aba principal prevalece */
  for(const num in hmTodas){const L=hmTodas[num].sort((a,b)=>b.prio-a.prio);if(L.length<2)continue;const pm={},yms=new Set();
    for(const x of L)for(const r of x.d.rows)if(!(r.med in pm)&&!yms.has(r.ym)){pm[r.med]=r;yms.add(r.ym);}
    const usadas=L.filter(x=>x.d.rows.some(r=>pm[r.med]===r));
    cand[num+"|hm"]={...cand[num+"|hm"],d:{rows:Object.values(pm).sort((a,b)=>a.med-b.med)},oculto:usadas.every(x=>x.oculto),aba:usadas.map(x=>x.aba).join(" + ")};}
  const tmp={};for(const k in cand){const c=cand[k];const t=tmp[c.num]=tmp[c.num]||{fonteT:{},oc:{}};t[c.tipo]=c.d;const g=c.tipo==="acom"||c.tipo==="hm"?"fin":c.tipo;
    (t.fonteT[g]=t.fonteT[g]||[]).push(`${c.arquivo} › ${c.aba}`);t.oc[g]=(t.oc[g]??true)&&c.oculto;}
  const itens={};for(const n in tmp){const t=tmp[n];itens[n]={titulo:(t.acom&&t.acom.titulo)||(t.emp&&t.emp.titulo)||"",fin:juntarFin(t.acom,t.hm),emp:t.emp?t.emp.rows:null,empTitulo:t.emp?t.emp.titulo:"",cc:t.cc?t.cc.cc:null,equipe:t.equipe||null,equip:t.equip||null,aval:t.aval||null,geral:t.geral||null,dren:t.dren||null,amb:t.amb||null,bol:t.bol||null,fonteT:t.fonteT,oculto:t.oc};
    itens[n].fontes=Object.values(t.fonteT).flat();}
  return{itens,arquivos:nomes,semNum};}
/* A importação vale para o mês em que foi feita e para os seguintes, até a próxima */
/* Empenhos fixos (config/empenhos, vindos das telas do SIAC): valem sobre os da planilha EMP em qualquer mês */
function sobreporEmp(F){if(!F||!EMPS||!EMPS.contratos)return F;F.itens=F.itens||{};
  for(const[n,e]of Object.entries(EMPS.contratos)){const it=F.itens[n]=F.itens[n]||{titulo:"",fonteT:{},oculto:{},fontes:[]};it.emp=e.empenhos||[];if(!it.empTitulo&&e.titulo)it.empTitulo=e.titulo;}
  return F;}
function finPara(ym){const ks=Object.keys(FIN).filter(k=>k<=ym).sort();return ks.length?sobreporEmp(FIN[ks[ks.length-1]]):null;}
function finItem(ym,num){const F=finPara(ym);return F&&num&&F.itens?F.itens[num]||null:null;}
const finSup=s=>s.fin==="sup"||s.fin==="ccsup"||s.fin==="eqsup";
function numSecFin(s,cx){return numContrato(finSup(s)?cfg.contratoSup:cx.contrato);}
/* ============ Fichas contratuais do SIAC (PDF) ============ */
const ROT_FICHA=["Número do Contrato","Número do Processo","Nº do Edital","Tipo do Contrato","Tipo de Intervenção","Situação do Contrato","Empresa Executora","Objeto do Contrato","Fiscal","Substituto(s)","Unidade Local (UL)",
  "Data da Assinatura","Início dos Serviços","Término dos Serviços","Início da Vigência","Término da Vigência","Nº dias para a Execução","Data-Base","Preço Inicial","Total de Aditivos","PI Vigente","Total Reajustamento","Total (PI + R)","Extensão Total",
  "LICITAÇÃO","Orgão de Origem","Modal do Contrato","Tipo","PIN","Lotes","Modalidade","Motivo","Situação da Obra/Serviço","Situação TCU","Regime Execução","Administração Contrato","Programa DNIT","Órgão Convenente","Nº do Convênio","Empresa Supervisora",
  "Unid. de Lavratura","Unidade Gestora","Unid. Resp. Fiscalização","Gestor Titular","Gestor Substituto","Fiscal Administrativo","Fiscal Adm. Substituto","Unid. Resp. Gestão Pag.",
  "Data da Proposta","Contagem","Data da Aprovação","Nº dias (Prazo de Execução)","Data da Publicação","Prev. Inicial do Término","Número da OS/OF","Data Emissão da OS/OF","Nº de Dias Paralisados","Data Assinatura da OS","Nº de Dias Prorrogados","Prazo de Vigência",
  "Forma de Cálculo","Data dos Índices Iniciais","Mês Mudança Índices","Percentual do OGU","Entidade Externa","Percentual da Entidade","Percentual","Desempenho Contratual Parcial"];
const TIT_FICHA=["FICHA CONTRATUAL","CADASTRO BÁSICO","UNIDADES RESPONSÁVEIS","LOCALIZAÇÃO DA OBRA","DATAS","PRAZO DE EXECUÇÃO","REAJUSTAMENTO","VALORES (R$)","FONTE DE RECURSOS:","GARANTIA DE EXECUÇÃO DO CONTRATO:","INDICE DE DESEMPENHO CONTRATUAL","OBSERVAÇÕES"];
/* O SIAC troca o travessão por "¿" e às vezes perde acentos no próprio PDF; só se recupera o que é certo (mesma regra do extrair_fichas.py) */
const semFalhaSiac=t=>t.replace(/(^|\s)¿(?=\s|$)/g,"$1–").replace(/¿¿O/g,"ÇÃO").replace(/MEDICIL¿NDIA/g,"MEDICILÂNDIA");
/* Células do PDF: junta as palavras de um texto justificado, mas nunca um rótulo ao seu valor */
function celulasDeItens(items,p){const rot=new Set(ROT_FICHA.map(normT));const cs=items.filter(it=>it.str&&it.str.trim()).map(it=>({p,x:it.transform[4],y:it.transform[5],w:it.width||0,s:semFalhaSiac(it.str.trim())})).sort((a,b)=>b.y-a.y||a.x-b.x);
  const out=[];for(const c of cs){const u=out[out.length-1];if(u&&Math.abs(u.y-c.y)<1.5&&c.x-(u.x+u.w)<10&&c.x>u.x&&!rot.has(normT(u.s))){u.s+=" "+c.s;u.w=c.x+c.w-u.x;}else out.push({...c});}return out;}
function linhasDeCelulas(cs){const out=[];for(const c of cs){const l=out.find(l=>l.p===c.p&&Math.abs(l.y-c.y)<=3);if(l)l.c.push(c);else out.push({p:c.p,y:c.y,c:[c]});}
  return out.sort((a,b)=>a.p-b.p||b.y-a.y).map(l=>l.c.sort((a,b)=>a.x-b.x));}
/* Todos os campos da ficha, cada valor ligado ao rótulo mais próximo (mesma regra do extrair_fichas.py) */
function camposFicha(C){const limpa=t=>t.replace(/\s+/g," ").trim();
  const rotulos=new Map(ROT_FICHA.map(r=>[normT(r),r])),titulos=new Set(TIT_FICHA.map(normT));
  const ordem=[...C].sort((a,b)=>a.p-b.p||b.y-a.y||a.x-b.x);
  const rodape=ordem.filter(c=>/^Solicitado por/.test(c.s)).map(r=>ordem.filter(c=>c.p===r.p&&Math.abs(c.y-r.y)<=3).map(c=>c.s).join(" "))[0]||"";
  const rodapes=ordem.filter(c=>/^Solicitado por/.test(c.s));
  const cs=ordem.filter(c=>!rodapes.some(r=>r.p===c.p&&Math.abs(c.y-r.y)<=3)&&!/^(Departamento Nacional|Diretoria de Administra|Coordenação-Geral de Tecnologia|Página \d+ de)/.test(c.s));
  const marco=t=>cs.find(c=>normT(c.s)===normT(t));const depois=(a,b)=>a.p>b.p||(a.p===b.p&&a.y<b.y-1);
  const iniLoc=marco("LOCALIZAÇÃO DA OBRA"),fimLoc=marco("Extensão Total"),obsT=marco("OBSERVAÇÕES"),garantia=marco("GARANTIA DE EXECUÇÃO DO CONTRATO:");
  const noLocal=c=>iniLoc&&fimLoc&&(c===iniLoc||depois(c,iniLoc))&&(c.p<fimLoc.p||(c.p===fimLoc.p&&c.y>fimLoc.y+3));
  const corpo=cs.filter(c=>!noLocal(c)&&!(obsT&&depois(c,obsT)));
  const nome=r=>{const n=rotulos.get(normT(r.s));
    if((n==="Tipo"||n==="Percentual")&&garantia&&r.p===garantia.p&&r.y<garantia.y)return "Garantia - "+n;
    return n==="Tipo"?"Tipo de Licitação":n;};
  const rots=corpo.filter(c=>rotulos.has(normT(c.s))&&!titulos.has(normT(c.s)));
  const campos={};for(const r of rots)campos[nome(r)]="";const feitos=[];
  for(const v of corpo){if(rotulos.has(normT(v.s))||titulos.has(normT(v.s)))continue;
    const vizinhos=tol=>rots.filter(r=>r.p===v.p&&Math.abs(r.y-v.y)<=tol&&r.x<v.x&&v.x-(r.x+r.w)<175).sort((a,b)=>Math.round(Math.abs(a.y-v.y))-Math.round(Math.abs(b.y-v.y))||(v.x-a.x-a.w)-(v.x-b.x-b.w));
    let chave=null;const perto=vizinhos(2.5);
    if(perto.length)chave=nome(perto[0]);
    else{const acima=feitos.filter(f=>f.v.p===v.p&&Math.abs(f.v.x-v.x)<4&&f.v.y-v.y>0&&f.v.y-v.y<=12);
      if(acima.length)chave=acima[acima.length-1].chave;else{const longe=vizinhos(6);if(longe.length)chave=nome(longe[0]);}}
    if(chave){if(campos[chave]!==v.s)campos[chave]=limpa((campos[chave]||"")+" "+v.s);feitos.push({v,chave});}}
  const ext=fimLoc&&corpo.find(c=>c.p===fimLoc.p&&Math.abs(c.y-fimLoc.y)<=3&&/^[\d.]+,\d+$/.test(c.s));campos["Extensão Total"]=ext?ext.s:"";
  const lei=(campos["LICITAÇÃO"]||"").match(/\d{1,2}\.\d{3}\/\d{4}/);if(lei)campos["LICITAÇÃO"]="Lei "+lei[0];
  const obs=obsT?linhasDeCelulas(cs.filter(c=>depois(c,obsT))).map(l=>limpa(l.map(c=>c.s).join(" "))):[];
  const em=rodape.match(/em (\d{2})\/(\d{2})\/(\d{4})/);
  return{campos,obs,emitidaEm:em?`${em[3]}-${em[2]}-${em[1]}`:null};}
function parseFicha(C){const nt=s=>normT(s);const L=linhasDeCelulas(C);
  const val=(rot,mult)=>{const r=nt(rot);const lab=C.find(c=>nt(c.s)===r);if(!lab)return null;
    const v=C.filter(c=>c.p===lab.p&&c.x>lab.x+1&&c.x-lab.x<260&&Math.abs(c.y-lab.y)<=5).sort((a,b)=>Math.round(Math.abs(a.y-lab.y))-Math.round(Math.abs(b.y-lab.y))||a.x-b.x)[0];
    if(!v)return "";if(!mult)return v.s;let t=v.s,y=v.y;
    for(;;){const n=C.find(c=>c.p===v.p&&Math.abs(c.x-v.x)<4&&c.y<y-3&&c.y>y-14);if(!n||C.some(c=>c.p===n.p&&c.x<n.x-2&&c.x>n.x-120&&Math.abs(c.y-n.y)<=3))break;t+=" "+n.s;y=n.y;}
    return t;};
  const data=t=>{const m=String(t||"").match(/(\d{2})\/(\d{2})\/(\d{4})/);return m?`${m[3]}-${m[2]}-${m[1]}`:null;};
  const num=t=>t==null||t===""?null:numBR(t);
  const exe=val("Empresa Executora")||"";const mE=exe.match(/^([\d./-]{14,20})\s*-\s*(.+)$/);
  const db=val("Data-Base")||"";const mDb=db.match(/^(\d{2})\/(\d{4})$/);
  /* Localização: segmentos com km, PNV e municípios; na ficha da supervisora vêm agrupados por contrato */
  const segs=[];let dono=null,ini=L.findIndex(l=>l.some(c=>nt(c.s)==="LOCALIZACAO DA OBRA"));
  if(ini>=0)for(let i=ini+1;i<L.length;i++){const t=L[i].map(c=>c.s).join(" ");const n=nt(t);if(/^EXTENSAO TOTAL/.test(n))break;
    if(/^SOLICITADO POR|^UF VIA/.test(n))continue;let m;
    if((m=t.match(/^(\d{2}\s*\d{5}\/\d{4})\s*-\s*(.+)$/))){dono={contrato:m[1],empresa:m[2].trim()};continue;}
    if((m=t.match(/^(\S+)\s+((?:BR|PA)-\d+\S*)\s+([\d.]+,\d+)\s+([\d.]+,\d+)\s+([\d.]+,\d+)\s*(.*)$/))){segs.push({contrato:dono&&dono.contrato,empresa:dono&&dono.empresa,uf:m[1],via:m[2],kmIni:numBR(m[3]),kmFim:numBR(m[4]),ext:numBR(m[5]),subtrecho:m[6].trim(),pnvIni:"",pnvFim:"",municipios:""});continue;}
    const s=segs[segs.length-1];if(!s)continue;
    if((m=t.match(/^PNV Inicial:\s*(.*)$/i)))s.pnvIni=m[1].trim();else if((m=t.match(/^PNV Final:\s*(.*)$/i)))s.pnvFim=m[1].trim();
    else if((m=t.match(/^Munic[ií]pio\(s\):\s*(.*)$/i)))s.municipios=m[1].trim();else if(!s.pnvIni)s.subtrecho+=" "+t.trim();}
  const extT=val("Extensão Total");
  const f={numero:val("Número do Contrato"),processo:val("Número do Processo"),edital:val("Nº do Edital"),tipo:val("Tipo do Contrato"),intervencao:val("Tipo de Intervenção",true)||"",
    situacao:val("Situação do Contrato"),cnpj:mE?mE[1]:"",empresa:mE?mE[2].trim():exe,objeto:val("Objeto do Contrato",true)||"",
    fiscal:val("Fiscal")||"",fiscalSubst:val("Substituto(s)")||"",ul:val("Unidade Local (UL)")||"",
    assinatura:data(val("Data da Assinatura")),iniServ:data(val("Início dos Serviços")),fimServ:data(val("Término dos Serviços")),
    iniVig:data(val("Início da Vigência")),fimVig:data(val("Término da Vigência")),prazoExec:num(val("Nº dias para a Execução")),
    dataBase:mDb?`${mDb[2]}-${mDb[1]}`:null,pi:num(val("Preço Inicial")),aditivos:num(val("Total de Aditivos")),piVigente:num(val("PI Vigente")),reaj:num(val("Total Reajustamento")),total:num(val("Total (PI + R)")),
    segs,extTotal:extT?numBR(extT):null};
  return f.numero?{...f,...camposFicha(C)}:null;}

const uf2=u=>/^PAR/.test(normT(u))?"PA":String(u||"").trim();
const fmtDB=d=>d&&d.length===7?d.slice(5)+"/"+d.slice(0,4):fmtData(d);
function fichaSup(){const f=cfg.fichaSup;return f&&numContrato(f.numero)===numContrato(cfg.contratoSup)?f:null;}
/* Junta a aba CC com as fichas do SIAC; a ficha é a fonte oficial (já traz os aditivos) */
function quadroAdm(it,c,sup){const b=it&&it.cc?JSON.parse(JSON.stringify(it.cc)):null;const fs=fichaSup();const f=sup?fs:c&&c.ficha;
  if(!b&&!f)return null;const q=b||{sup:{},exe:null};q.sup=q.sup||{};
  if(fs){q.sup.contrato=fs.numero;q.sup.empresa=q.sup.empresa||fs.empresa;q.sup.inicio=fs.iniServ||q.sup.inicio;}
  if(f){q.processo=f.processo||q.processo;for(const k of ["iniVig","fimVig","iniServ","fimServ","dataBase"])if(f[k])q[k]=f[k];q.fiscal=f.fiscal||q.fiscal;
    if(f.piVigente!=null)q.pi=f.piVigente;if(f.reaj!=null)q.reaj=f.reaj;
    if(!sup){q.exe={contrato:f.numero,intervencao:f.intervencao||(q.exe&&q.exe.intervencao)||"",empresa:c&&alnum(c.empresa)===alnum(f.empresa)?c.empresa:f.empresa||(q.exe&&q.exe.empresa)};
      if((f.segs||[]).length){q.rodovias=[...new Set(f.segs.map(x=>`${x.via}/${uf2(x.uf)} ${x.subtrecho}`.trim()))].join("; ");
        const mun=[...new Set(f.segs.flatMap(x=>String(x.municipios||"").split(",").map(t=>t.trim()).filter(Boolean)))];
        q.trecho=f.segs.map(x=>[x.subtrecho,x.pnvIni&&"PNV Inicial: "+x.pnvIni,x.pnvFim&&"PNV Final: "+x.pnvFim].filter(Boolean).join("\n")).join("\n")+(mun.length?"\nMunicípio(s): "+mun.join(", "):"");
        if(f.extTotal!=null)q.extensao=fmt2(f.extTotal)+" km";}}}
  if(!sup&&c){const t=fiscaisDe(c).titular;if(t)q.fiscal=t.nome;if(c.objeto)q.objeto=c.objeto;}
  if(!q.objeto)q.objeto=(fs&&fs.objeto)||(f&&f.objeto)||"";return q;}
/* Última medição com valor no histórico de medições (HM), mesmo que seja posterior ao mês do relatório */
function ultMedFin(it){const rows=(it.fin||[]).filter(x=>x.tot!=null);return rows[rows.length-1]||null;}
/* Quadro de informações administrativas: dados da aba CC; mês e última medição saem do acompanhamento financeiro, como na planilha */
function tabCC(it,ym,c,sup){const q=quadroAdm(it,c,sup);if(!q)return null;const H=(t,s=1)=>({t,s,h:1}),V=(t,s=1)=>({t:t==null?"":String(t),s}),T=t=>({t,s:6,titulo:1});
  const R=n=>n==null?"":"R$ "+fmtR(n);const term=q.fimVig;const u=ultMedFin(it,ym);
  const pir=q.pi!=null||q.reaj!=null?(q.pi||0)+(q.reaj||0):null;
  const rows=[[T("INFORMAÇÕES ADMINISTRATIVAS")],[H("Processo Nº"),V(q.processo,2),H("Mês do relatório"),V(perDe(ym),2)],
    [T("DADOS DA SUPERVISORA")],[H("Contrato"),V(q.sup.contrato||cfg.contratoSup),H("Empresa"),V(q.sup.empresa||cfg.consorcio),H("Data de início"),V(fmtData(q.sup.inicio))],
    [H("Objeto"),V(q.objeto,5)]];
  if(!sup&&q.exe)rows.push([T("DADOS DA EXECUTORA")],[H("Contrato"),V(q.exe.contrato||(c&&c.numero)),H("Intervenção"),V(q.exe.intervencao),H("Empresa"),V(q.exe.empresa||(c&&c.empresa))]);
  rows.push([H("Início vigência"),H("Término vigência",2),H("Início serviços"),H("Término serviços",2)],[V(fmtData(q.iniVig)),V(fmtData(term),2),V(fmtData(q.iniServ)),V(fmtData(q.fimServ),2)],
    [H("Rodovias"),V(q.rodovias,5)],[H("Trecho"),V(q.trecho,5)],[H("Extensão"),V(q.extensao,5)],[H("Fiscal do contrato"),V(q.fiscal,5)],
    [H("Data-base"),H("Valor PI + aditivo",2),H("Valor reajuste"),H("PI + R",2)],[V(fmtDB(q.dataBase)),V(R(q.pi),2),V(R(q.reaj)),V(R(pir),2)],
    [H("Última medição"),H("Número"),H("Mês/ano",2),H("Valor da medição (PI + R)",2)],
    [H(""),V(u?u.med:q.ultNum),V(u?perDe(u.ym):(/^\d{4}-\d{2}$/.test(q.ultMes||"")?perDe(q.ultMes):q.ultMes),2),V(R(u?u.tot:q.ultValor),2)]);
  return{type:"grade",n:6,fs:8.5,widths:[1.1,1.1,1.05,1.45,0.95,1.25],rows};}
function tabQuadro(q){if(!q||!q.rows.length)return null;const eqp=q.tipo==="equip";
  return{type:"table",topo:[q.titulo.toUpperCase()],rows:[q.cab,...q.rows],centro:eqp?[0,2,3]:[0,2],widths:eqp?[0.5,3.2,1.5,1.1]:[0.5,2.9,1.6,2.2],fs:9};}
/* Para os geradores sem modelo: a grade vira uma tabela simples de 6 colunas */
function gradeTab(b){return{type:"table",rows:b.rows.map(r=>r.flatMap(x=>[x.t,...Array((x.s||1)-1).fill("")])),widths:b.widths};}
function tabFin(it,ym){const rows=(it.fin||[]).filter(x=>x.ym<=ym);if(!rows.length)return null;
  return{type:"table",topo:[it.titulo,"ACOMPANHAMENTO FINANCEIRO CONTRATUAL"].filter(Boolean),fs:6.5,largo:true,num:[2,3,4,5,6,7,8,9,10],centro:[0,1],
    rows:[["Medição nº","Período","Previsto (PI)","Previsto acumulado","Executado (PI)","Executado acumulado","Reajuste do mês","Ajuste contratual","Reajuste acumulado","Total (PI + R)","Total acumulado"],
      ...rows.map(x=>[String(x.med),perDe(x.ym),fmtRS(x.prev),fmtRS(x.prevAc),fmtRS(x.exe),fmtRS(x.exeAc),fmtRS(x.rm),fmtRS(x.aj),fmtRS(x.ra),fmtRS(x.tot),fmtRS(x.totAc)])],
    widths:[0.62,0.7,1.08,1.25,1.08,1.25,1.02,1,1.12,1.1,1.25]};}
function tabEmp(it){const E=it.emp||[];if(!E.length)return null;const sm=k=>E.reduce((a,x)=>a+(x[k]||0),0);
  return{type:"table",topo:[it.empTitulo||it.titulo,"ACOMPANHAMENTO EMPENHO CONTRATUAL"].filter(Boolean),fs:8,num:[2,3,4,5],centro:[0,1],ultNeg:true,
    rows:[["Unidade gestora","Número do documento","Valor do empenho","Valor ajustes","Valor consumido","Saldo"],...E.map(x=>[x.ug,x.doc,fmtRS(x.val),fmtRS(x.aj),fmtRS(x.cons),fmtRS(x.saldo)]),
      ["TOTAL","",fmtRS(sm("val")),fmtRS(sm("aj")),fmtRS(sm("cons")),fmtRS(sm("saldo"))]],widths:[1,1.45,1.3,1.25,1.3,1]};}

function linhasParaBlocos(text){const B=[];let ul=null;
  for(const raw of String(text||"").split(/\n/)){const l=raw.trim();
    if(/^[-•]\s+/.test(l)){if(!ul){ul={type:"ul",items:[]};B.push(ul);}ul.items.push(l.replace(/^[-•]\s+/,""));}
    else{ul=null;if(l)B.push({type:"p",text:l});}}
  return B;}
function parseTSV(tsv){return String(tsv||"").split(/\r?\n/).filter(l=>l.trim()).map(l=>l.split("\t").map(c=>c.trim()));}

function tabelaAuto(r,scope,s,cx){const base=ctxBase(r);
  if(s.auto==="dados"){const segs=cfg.segmentos||[];const tot=segs.reduce((a,x)=>a+(parseFloat(x.ext)||0),0);
    return{titulo:"RESUMO DOS SEGMENTOS RODOVIÁRIOS – LOTE ÚNICO",rows:[["Rodovia","Trecho","Extensão (km)"],...segs.map(x=>[x.rodovia,x.trecho,fmt2(x.ext)]),["","EXTENSÃO TOTAL",fmt2(tot)]],num:[2],widths:[1,4,1.2]};}
  if(s.auto==="segLote")return{titulo:"RESUMO SEGMENTOS RODOVIÁRIOS LOTE ÚNICO",rows:[SEG_CAB,...SEG_EDITAL],num:[4,5,6],centro:[0,1,7,8],fs:8,largo:true,widths:[0.45,0.45,3,3,0.8,0.8,0.7,0.9,1.1]};
  if(s.auto==="plano")return{titulo:"PLANO DE TRABALHO DA SUPERVISORA",rows:PLANO_PAD};
  if(s.auto==="ident"){const cs=incluidos(r);
    return{titulo:"IDENTIFICAÇÃO DOS CONTRATOS SUPERVISIONADOS",rows:[["Contrato","Empresa","Rodovia","km inicial","km final","Ext. (km)","Início","Término"],...cs.map(c=>[c.numero,c.empresa,c.rodovia||"BR-230/PA",fmt2(c.kmIni),fmt2(c.kmFim),fmt2(extensao(c)),fmtData(c.inicio),fmtData(c.termino)])],num:[3,4,5],widths:[1.3,2.2,1,1,1,1,1.1,1.1]};}
  if(s.auto==="prazos"&&cx.contrato){const c=cById(scope);if(!c)return null;
    return{titulo:"PRAZOS E TENDÊNCIAS",semCab:true,rows:[["DATA DE INÍCIO",fmtData(c.inicio)],["DATA DE TÉRMINO",fmtData(c.termino)],["PRAZO",prazo(c)!=null?prazo(c)+" DIAS":""]],centro:[1],widths:[2,2]};}
  if(s.auto==="dadosSupervisora")return{titulo:"DADOS DA EMPRESA SUPERVISORA",rows:[["Item","Informação"],["Número do Contrato",cfg.contratoSup],["Nome da Empresa",cfg.consorcio],["Edital",cfg.edital],["Extensão (km)",base.extTotal],...(cfg.dadosSup||[]).filter(x=>x.k).map(x=>[x.k,x.v])],widths:[1.4,3]};
  if(s.auto==="dadosEmpresa"){const c=cById(scope);if(!c)return null;const rows=[["Item","Informação"],["Número do Contrato",c.numero],["Nome da Empresa",c.empresa],["Rodovia",c.rodovia||"BR-230/PA"],["Extensão (km)",fmt2(extensao(c))],["Data da Ordem de Início",fmtData(c.inicio)],["Data de Término",fmtData(c.termino)],["Prazo (dias)",prazo(c)??""],["Valor do Contrato (PI)",fmtMoeda(c.valorPI)],["Total de Reajustamento",fmtMoeda(c.valorR)],["Valor do Contrato (PI + R)",(c.valorPI||c.valorR)?fmtMoeda((+c.valorPI||0)+(+c.valorR||0)):""],...(c.extras||[]).filter(x=>x.k).map(x=>[x.k,x.v])].filter(x=>x[1]!==""&&x[1]!=null);
    return{titulo:"DADOS DA EMPRESA – CONTRATO Nº "+c.numero,rows,widths:[1.4,3]};}
  return null;}

/* Plano de trabalho: semanas com previsto (preto) e realizado (vermelho) */
function gradePlano(rows){const n=11;const T=(t,o={})=>({t,...o});
  const out=[[T("PLANO DE TRABALHO",{s:n,titulo:1})],
    [T("ATIVIDADES A SEREM REALIZADAS PELO CONSÓRCIO MAGNA/ENECON",{h:1}),..."12345".split("").map(k=>T(`${k}ª SEMANA`,{s:2,h:1}))],
    [T("",{h:1}),...Array.from({length:10},(_,j)=>T(j%2?"REAL.":"PREV.",{h:1}))]];
  for(const r of rows.slice(1)){if(!r.some(x=>String(x||"").trim()))continue;
    out.push([T(r[0]||"",{al:"left",quebra:1}),...Array.from({length:10},(_,j)=>{const x=String(r[j+1]||"").trim().toUpperCase();return T(x,{cor:j%2&&x?"C00000":null,neg:!!x});})]);}
  return{type:"grade",n,fs:7,fixo:true,widths:[3.8,...Array(10).fill(0.88)],rows:out};}

function build(r){
  const P=PROD[r.prod],base=ctxBase(r);const B=[];const cnt=[0,0,0];let nFig=0,nTab=0;
  const H=(lvl,text,junto)=>{cnt[lvl-1]++;for(let i=lvl;i<3;i++)cnt[i]=0;const prev=B[B.length-1];B.push({type:"h",level:lvl,num:lvl===1?cnt[0]+".0":cnt.slice(0,lvl).join("."),text,quebra:lvl===1||!(prev&&prev.type==="h")&&!junto});};
  const PAG_INTEIRA=["diario","diarioSup","corrEnv","corrRec","declaracao","art","checklist","quadro"],FOTOS=["fotos","horizontal","vertical","defensas","registro","condicoes"];
  const cap=(kind,leg)=>`${kind} ${kind==="Figura"?++nFig:++nTab} – ${leg}`;
  B.push({type:"cover",ctx:base,titulo:P.titulo});
  B.push({type:"toc"});
  const sec=(scope,s,cx,lvl)=>{
    if(!s.semTitulo)H(lvl,s.t,s.junto);if(s.grupo)return;const v=svOf(r,scope,s.k);if(s.subt)B.push({type:"p",text:s.subt,neg:true});const start=B.length;let fixFeitas=false;
    const pushFixas=()=>{if(fixFeitas)return;fixFeitas=true;if(s.fixas&&!v.semFixas)for(const f of s.fixas)B.push({type:"img",id:f.id,url:f.url,w:f.w,h:f.h,cap:cap("Tabela",f.leg)});};
    if(s.auto==="dados"||s.lista){B.push({type:"ul",items:[`Nº Relatório: RMP${PROD_NOME_APRES[r.prod]} – ${cx.num}º`,`Nº Contrato: ${cfg.contratoSup}`,`Período: ${cx.mes}/${cx.ano}`,`Objetivo: ${P.obj}`]});}
    if("txt" in s)B.push(...linhasParaBlocos(fill(v.texto??s.txt,cx)));
    if(s.sign)B.push({type:"sign"});
    const doAuto=()=>{const ta=tabelaAuto(r,scope,s,cx);if(ta){const o=v.tabAuto;const usa=o&&o.rows&&o.rows.length;const rows=usa?o.rows:ta.rows;const titulo=o&&o.titulo!=null?o.titulo:ta.titulo;
      if(titulo)B.push({type:"cap",text:cap("Tabela",titulo)});
      if(s.auto==="plano")B.push(gradePlano(rows));
      else B.push({type:"table",rows,semCab:ta.semCab,num:ta.num,centro:ta.centro,fs:ta.fs,largo:ta.largo,widths:usa&&rows[0].length!==ta.rows[0].length?undefined:ta.widths});
      if(s.auto==="segLote"){const nb=x=>parseFloat(String(x||"").replace(/\./g,"").replace(",","."))||0;const corpo=rows.slice(1);
        const tot=corpo.filter(x=>x[7]!=="TRV").reduce((a,x)=>a+nb(x[6]),0),coin=corpo.reduce((a,x)=>a+nb(x[8]),0),ext=corpo.reduce((a,x)=>a+nb(x[6]),0);
        if(corpo.some(x=>x[7]==="TRV"))B.push({type:"note",text:"*Obs: Não foi medido as extensões de Travessia - TRV"});pushFixas();
        B.push({type:"p",text:`EXTENSÃO TOTAL (KM): ${fmt2(tot)} KM`},{type:"p",text:`EXTENSÃO COINCIDENTE (KM): ${fmt2(coin)} KM`},{type:"p",text:`EXTENSÃO TOTAL LOTE ÚNICO (KM): ${fmt2(ext)} KM`});}}};
    if(!s.autoDepois)doAuto();
    if(s.lst&&v.lista){const items=v.lista.split(/\n/).map(x=>x.trim().replace(/^[-•]\s*/,"").replace(/[;.]$/,"")).filter(Boolean);
      if(items.length)B.push({type:"ul",items:items.map((x,i)=>x+(i===items.length-1?".":";"))});}
    if(s.tab)for(const t of (v.tabelas||[])){const rows=parseTSV(t.tsv);if(!rows.length)continue;
      if(t.titulo)B.push({type:"cap",text:cap("Tabela",fill(t.titulo,cx))});B.push({type:"table",rows,auto:true});}
    if(s.pct&&v.pct){const p=v.pct;const vals=["bom","regular","ruim","pessimo"].map(k=>parseFloat(p[k])||0);
      if(vals.some(x=>x>0)){const f=x=>x.toLocaleString("pt-BR",{maximumFractionDigits:2})+"%";
        B.push({type:"p",text:`De acordo com o levantamento do ${s.pct}, ${f(vals[0])} do trecho encontra-se em condição Boa, ${f(vals[1])} Regular, ${f(vals[2])} Ruim e ${f(vals[3])} Péssima.`});
        B.push({type:"cap",text:cap("Tabela",`RESUMO DO ${s.pct} – CONTRATO Nº ${cx.contrato}`)});
        B.push({type:"table",rows:[["Bom","Regular","Ruim","Péssimo"],vals.map(f)],num:[0,1,2,3]});}}
    let finUsado=false;const seqUsadas=[];
    if(s.fin&&!v.semFin){const cstr=finSup(s)?cfg.contratoSup:cx.contrato;const it=finItem(r.ym,numContrato(cstr));
      if(s.fin==="ck"){for(const g of gradesP02(it,r.ym)){B.push({type:"cap",text:cap("Tabela",g.leg)});B.push(...g.grades);seqUsadas.push(g.leg);finUsado=true;}}
      else if(s.fin==="curva"){const c=it&&it.curva;if(c){B.push({type:"img",id:c.id,url:c.url,w:c.w,h:c.h,cap:cap("Figura",fill(s.legPad||s.t,cx))});finUsado=true;}}
      else if(s.fin==="pluv"){const g=it&&gradePluvio(it.pluv);if(g){B.push({type:"cap",text:cap("Tabela",fill(s.legPad||s.t,cx))});B.push(...g);finUsado=true;}}
      else if(s.fin==="bol"){const g=it&&gradeBoletim(it.bol);
        if(g){B.push({type:"cap",text:cap("Tabela",fill(s.legPad||s.t,cx))});B.push(g);finUsado=true;if(s.obs&&!(s.img&&imagensSec(r,scope,s).length))B.push({type:"note",text:OBS_SIAC});}}
      else if(s.fin.startsWith("cc")){const g=tabCC(it||{},r.ym,cById(scope),s.fin==="ccsup");
        if(g){B.push({type:"cap",text:cap("Tabela",fill(s.legPad,{...cx,contratoSup:cfg.contratoSup}))});B.push(g);finUsado=true;
          if(s.obs&&!(s.img&&imagensSec(r,scope,s).length))B.push({type:"note",text:OBS_SIAC});}}
      else if(s.fin.startsWith("eq")){const tq=it&&tabQuadro(it.equipe),tp=it&&tabQuadro(it.equip);
        if(tq){B.push({type:"cap",text:cap("Tabela",`QUADRO RESUMO DA EQUIPE – CONTRATO Nº ${cstr}`)});B.push(tq);finUsado=true;}
        if(tp){B.push({type:"cap",text:cap("Tabela",`QUADRO RESUMO DE EQUIPAMENTOS – CONTRATO Nº ${cstr}`)});B.push(tp);finUsado=true;}}
      else if(it){const tf=tabFin(it,r.ym),te=s.fin==="valores"?null:tabEmp(it);
        if(tf){B.push({type:"cap",text:cap("Tabela",s.fin==="valores"?`ACOMPANHAMENTO FINANCEIRO – CONTRATO Nº ${cstr}`:`SITUAÇÃO FINANCEIRA DO CONTRATO Nº ${cstr}`)});B.push(tf);finUsado=true;}
        if(te){B.push({type:"cap",text:cap("Tabela",`SITUAÇÃO DO EMPENHO CONTRATUAL – CONTRATO Nº ${cstr}`)});B.push(te);finUsado=true;}
        if(finUsado&&s.obs&&!(s.img&&imagensSec(r,scope,s).length))B.push({type:"note",text:OBS_SIAC});}}
    pushFixas();
    if(s.img){const imgs=imagensSec(r,scope,s);const seqEf=s.legSeq&&s.legSeq.filter(l=>!seqUsadas.includes(l));for(const im of imgs)B.push({type:"img",id:im.id,url:im.url,w:im.w,h:im.h,cap:cap(im.tipo||s.img,fill(im.legenda||(seqEf&&seqEf[imgs.indexOf(im)])||s.legPad||s.t,cx)),pagina:PAG_INTEIRA.includes(s.k)&&B[B.length-1]?.type!=="h",foto:FOTOS.includes(s.k)});
      if(s.obs&&imgs.length&&!s.autoDepois)B.push({type:"note",text:OBS_SIAC});}
    if(s.autoDepois){const n0=B.length;doAuto();if(s.obs&&B.length>n0)B.push({type:"note",text:OBS_SIAC});}
    if(s.auto==="termo"){const pg=r.paginas?parseInt(r.paginas):null;
      B.push({type:"termo",pre:`O ${cfg.sigla}, Supervisor do Lote Único, em atendimento ao Edital ${cfg.edital}, cujo objeto é a “${cfg.objeto}”, vem por meio do presente termo declarar que este volume possui `,pg});}
    if(B.length===start&&!s.semTitulo)B.push({type:"p",text:"Sem registros neste período."});
  };
  for(const s of aberturaSecs(r.prod))sec("geral",s,base,s.n||2);
  for(const c of incluidos(r)){const cx=ctxC(base,c);H(1,P.capContrato?fill(P.capContrato,cx):`${c.empresa} – CONTRATO Nº ${c.numero}`);
    if(semSei(r,c.id)){for(const s of P.contrato){if(s.k==="mapa")sec(c.id,s,cx,s.n||2);else if(s.k==="servicos"){H(s.n||2,s.t,s.junto);B.push(...blocosSei(r,c,cx));}
        else if(s.k==="fotos"&&imagensSec(r,c.id,s).length)sec(c.id,s,cx,s.n||2);}continue;}
    for(const s of P.contrato)sec(c.id,s,cx,s.n||2);}
  for(const s of encerramentoSecs(r.prod))sec("geral",s,base,s.n||1);
  return B;}

/* ============ Verificação ============ */
const RX_MES=new RegExp("\\b("+MESES.join("|")+")\\b","gi");
function verificar(r){const out=[];const{y,m}=ymParts(r.ym);const ini=`${r.ym}-01`,fim=new Date(y,m,0).toISOString().slice(0,10);
  let alvo=null;const add=(nivel,onde,msg)=>out.push({nivel,onde,msg,alvo});const P=PROD[r.prod];const cs=incluidos(r);
  if(!cs.length&&P.contrato.length)add("erro","Contratos","Nenhum contrato incluído neste relatório. Marque os contratos no topo ou no Cadastro.");
  const segs=cfg.segmentos||[];if(!segs.length)add("aviso","Cadastro","Nenhum segmento rodoviário cadastrado para a capa.");
  const checkTexto=(onde,t,c)=>{if(!t)return;const ms=[...new Set((t.match(RX_MES)||[]).map(x=>x.toUpperCase()))].filter(x=>x!==MESES[m-1]&&!/\{mes\}/i.test(x));
    for(const x of ms)add("aviso",onde,`O texto menciona ${x}, mas o relatório é de ${MESES[m-1]}/${y}.`);
    const anos=[...t.matchAll(/\b(?:de|\/)\s?(20\d\d)\b/g)].map(a=>+a[1]);
    for(const a of new Set(anos)){if(a!==y&&new RegExp("("+MESES.join("|")+")\\s+(de\\s+)?"+a,"i").test(t))add("aviso",onde,`O texto cita um mês de ${a}; o relatório é de ${y}.`);}
    if(c){const nums=[...t.matchAll(/\b(?:02\s?)?(\d{3,5})\/(20\d\d)\b/g)].map(a=>[a[1].replace(/^0+/,""),a[2]]);const proprio=String(c.numero).match(/(\d{3,5})\/(20\d\d)/);
      if(proprio){const pn=proprio[1].replace(/^0+/,""),pa=proprio[2];for(const[n,a]of nums){if(n!==pn&&!(cfg.contratoSup||"").includes(n))add("aviso",onde,`O texto cita o contrato ${n}/${a}, diferente do contrato desta seção (${c.numero}).`);else if(n===pn&&a!==pa)add("aviso",onde,`O texto cita ${n}/${a}, mas o contrato cadastrado é ${c.numero}.`);}}}};
  const verSecs=(scope,secs,c,tab)=>{for(const s of secs){alvo={tab:tab||scope,scope,k:s.k};const v=svOf(r,scope,s.k);const onde=(c?c.numero+" · ":"")+s.t;
    if(v.texto!=null)checkTexto(onde,v.texto,c);if(v.lista)checkTexto(onde,v.lista,c);
    const imgs=s.img?imagensSec(r,scope,s):[];let temTab=false;
    if(s.fin&&!v.semFin){const cx0=c?{contrato:c.numero}:{};const it=finItem(r.ym,numSecFin(s,cx0));
      if(s.fin==="ck"){const tem=CK_TIPOS.filter(t=>it&&it[t]);temTab=true;
        if(!tem.length){if(!imgs.length)add("aviso",onde,"Avaliações e check lists não importados: importe a ficha de avaliação e os check lists do mês (Áreas comuns ou nesta seção).");}
        else{const falta=CK_TIPOS.filter(t=>!tem.includes(t));if(falta.length&&imgs.length<falta.length)add("aviso",onde,"Não importado: "+falta.map(t=>CK_NOME[t]).join(", ")+".");
          for(const t of tem)if(ckSemMes(it[t],t,r.ym))add("aviso",onde,`A ${CK_NOME[t]} não tem notas de ${perDe(r.ym)}. Importe a planilha deste mês.`);}}
      else if(s.fin==="curva"||s.fin==="pluv"){const d=it&&it[s.fin];const oq=s.fin==="curva"?"Curva S":"Controle pluviométrico";
        if(d){temTab=true;if(d.ym&&d.ym!==r.ym)add("aviso",onde,`${oq}: o que está importado é da medição de ${perDe(d.ym)}, e o relatório é de ${perDe(r.ym)}. Importe o PDF da medição deste mês.`);
          if(s.fin==="pluv"){const vz=[...d.m,...d.t,...d.no].filter(x=>!x).length;if(vz)add("aviso",onde,`Controle pluviométrico com ${vz} célula(s) em branco. Confira com o PDF da medição.`);}}
        else if(!imgs.length){add("aviso",onde,`${oq}: nada importado. Importe o PDF da medição deste contrato (Áreas comuns ou nesta seção).`);temTab=true;}}
      else if(s.fin==="bol"){if(it&&it.bol)temTab=true;else if(!imgs.length){add("aviso",onde,"Boletim de desempenho não importado: importe a planilha do boletim deste contrato (Áreas comuns ou nesta seção).");temTab=true;}}
      else if(s.fin.startsWith("cc")){const q=quadroAdm(it,c,s.fin==="ccsup");const temF=s.fin==="ccsup"?!!fichaSup():!!(c&&c.ficha);
        if(!q){if(!imgs.length)add("aviso",onde,"Quadro de informações administrativas sem dados: importe a ficha contratual (Cadastro) ou a planilha de informações administrativas.");}
        else{const term=s.fin==="ccsup"?null:c&&c.termino;
          if(q.fimVig&&q.fimVig<r.ym+"-01")add("aviso",onde,`O quadro traz término da vigência em ${fmtData(q.fimVig)}, antes do mês do relatório. `+(temF?"Confira se a ficha contratual importada é a mais recente.":"Importe a ficha contratual atualizada no Cadastro."));
          else if(!temF&&term&&q.fimServ&&term!==q.fimServ)add("aviso",onde,`O quadro traz término dos serviços em ${fmtData(q.fimServ)} e o cadastro, ${fmtData(term)}. Confira qual está certo ou importe a ficha contratual.`);
          if(!ultMedFin(it||{},r.ym)&&q.ultNum!=null)add("aviso",onde,"Última medição tirada da aba CC, porque o acompanhamento financeiro deste contrato não foi importado.");}}
      else if(s.fin.startsWith("eq")){if(it&&(it.equipe||it.equip)){temTab=true;if(!it.equipe)add("aviso",onde,"A planilha não tem o quadro de equipe deste contrato.");if(!it.equip)add("aviso",onde,"A planilha não tem o quadro de equipamentos deste contrato.");}
        else if(!imgs.length){add("aviso",onde,"Quadro de equipe e equipamentos não importado para este contrato (planilha de quadros, em Áreas comuns).");temTab=true;}}
      else if(!it){if(!imgs.length)add("aviso",onde,"Planilha financeira (HM e empenhos) não importada para este contrato.");}
      else{const rows=(it.fin||[]).filter(x=>x.ym<=r.ym);const u=rows[rows.length-1];temTab=!!u;
        if(!u)add("aviso",onde,"A planilha financeira não tem medições até este mês.");
        else if(u.ym<ymAdd(r.ym,-1))add("aviso",onde,`A planilha financeira vai só até a medição ${u.med} (${perDe(u.ym)}). Confira se o HM foi atualizado.`);
        if(s.fin!=="valores"&&!(it.emp||[]).length)add("aviso",onde,"Empenhos (EMP) não encontrados na planilha deste contrato.");}}
    if(s.img&&s.k!=="mapa"&&!imgs.length&&!("txt" in s)&&!s.tab&&!s.auto&&!temTab)add("aviso",onde,"Seção sem imagens.");
    if(s.img&&!imgs.length&&s.k==="mapa")add("aviso",onde,"Mapa do contrato não anexado.");
    if(s.lst&&!(v.lista||"").trim())add("aviso",onde,"Lista de serviços executados vazia.");
    if(s.pct){const p=v.pct||{};const vals=["bom","regular","ruim","pessimo"].map(k=>parseFloat(p[k])||0);const soma=vals.reduce((a,b)=>a+b,0);
      if(!soma)add("aviso",onde,`Percentuais do ${s.pct} não preenchidos.`);
      else{if(Math.abs(soma-100)>0.1)add("erro",onde,`Os percentuais do ${s.pct} somam ${soma.toLocaleString("pt-BR")}%, e não 100%.`);
        if(vals[2]+vals[3]>=50)add("aviso",onde,`${(vals[2]+vals[3]).toLocaleString("pt-BR")}% do trecho está ruim ou péssimo. Confira se as considerações finais e o relatório de conservação (5A/5B) registram essa condição.`);}}}};
  verSecs("geral",aberturaSecs(r.prod),null,"abertura");
  for(const c of cs){const on=c.numero;alvo={view:"cad",id:c.id};
    if(!c.inicio||!c.termino)add("aviso",on,"Datas de início ou término não cadastradas.");
    if(c.termino&&c.termino<ini)add("erro",on,`Término cadastrado em ${fmtData(c.termino)}, antes do mês do relatório. Atualize se houve aditivo de prazo.`);
    if(c.inicio&&c.inicio>fim)add("erro",on,`Início cadastrado em ${fmtData(c.inicio)}, depois do mês do relatório.`);
    if(P.contrato.some(s=>/kmIni|snvIni/.test(s.txt||""))){if(c.kmIni===""||c.kmIni==null||c.kmFim===""||c.kmFim==null)add("aviso",on,"km inicial ou final não cadastrado.");
      if(!c.snvIni||!c.snvFim)add("aviso",on,"Código SNV inicial ou final não cadastrado.");}
    if(semSei(r,c.id)){verSecs(c.id,P.contrato.filter(s=>s.k==="mapa"),c);alvo={tab:c.id,scope:c.id,k:"servicos"};const sm=semDe(r,c),sf=P.contrato.find(s=>s.k==="fotos"),nf=sf?imagensSec(r,c.id,sf).length:0;
      add("aviso",c.numero,"Marcado como “medição não disponível no SEI”: "+(sm&&sm.servicos.length||nf?`o contrato sai com o mapa, o aviso${sm&&sm.servicos.length?`, ${sm.servicos.length} serviço(s) dos relatórios semanais`:""}${nf?` e ${nf} foto(s)`:""}.`:"o contrato sai só com o mapa e o aviso. Importe os relatórios semanais da Unidade Local para trazer os serviços executados e as fotos.")+" Inclua os itens pendentes no relatório seguinte.");continue;}
    verSecs(c.id,P.contrato,c);}
  verSecs("geral",encerramentoSecs(r.prod),null,"encerramento");alvo=null;
  return out;}

/* ============ Persistência (com snapshot seguro e flush antes de trocar relatório) ============ */
let saveT=null,saving=false,pendingSave=false,pendingSnapshot=null;
const clonar=obj=>{try{return structuredClone(obj);}catch{return JSON.parse(JSON.stringify(obj));}};
function relPath(r){return `relatorios/${r.prod}_${r.ym}`;}
function changed(){
  if(!rel)return;
  rel.atualizadoEm=new Date().toISOString();
  const caminho=relPath(rel);
  // gravação de outro relatório ainda na fila (falhou ou está esperando) vai para a fila dos cadastros, não se perde
  if(pendingSnapshot&&pendingSnapshot.path!==caminho)salvarDoc(pendingSnapshot.path,pendingSnapshot.data);
  pendingSnapshot={path:caminho,data:clonar(rel)};
  clearTimeout(saveT);
  setStatus("Alterações não salvas…");
  saveT=setTimeout(()=>{saveT=null;salvar();},700);
  debounceChecks();
}
async function salvar(){
  if(!DB){setStatus("Modo sem armazenamento: as alterações não serão salvas.");return;}
  if(saving){pendingSave=true;return;}
  const snap=pendingSnapshot||(rel?{path:relPath(rel),data:clonar(rel)}:null);
  if(!snap)return;
  pendingSnapshot=null;
  saving=true;setStatus("Salvando…");
  let falhou=false;
  try{
    await DB.doc(snap.path).set(snap.data);
    setStatus("Salvo às "+new Date().toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"}));
  }catch(e){
    falhou=true;if(!pendingSnapshot)pendingSnapshot=snap;
    setStatus("Erro ao salvar ("+(e.code||e.message)+"). Tente de novo.");
  }
  saving=false;
  if(!falhou&&(pendingSave||pendingSnapshot)){pendingSave=false;await salvar();}
}
async function flushSave(){
  if(saveT){clearTimeout(saveT);saveT=null;}
  if(pendingSnapshot||saving)await salvar();
}
/* Cadastros: gravação com um pequeno atraso; o que está na fila aparece no aviso antes de sair */
const cfgSaveT={},docsPendentes=new Map();
function salvarDoc(path,obj){clearTimeout(cfgSaveT[path]);setStatus("Alterações não salvas…");
  docsPendentes.set(path,clonar(obj));
  cfgSaveT[path]=setTimeout(()=>gravarDoc(path),600);}
async function gravarDoc(path){clearTimeout(cfgSaveT[path]);const snap=docsPendentes.get(path);if(snap===undefined)return;
  if(!DB){setStatus("Modo sem armazenamento.");return;}
  try{await DB.doc(path).set(snap);if(docsPendentes.get(path)===snap)docsPendentes.delete(path);setStatus("Cadastro salvo");}
  catch(e){setStatus("Erro ao salvar cadastro ("+(e.code||e.message)+")");}}
const flushDocs=()=>Promise.all([...docsPendentes.keys()].map(gravarDoc));
async function carregarCadastro(){if(!DB)return;
  const falhas=[];const falhou=nome=>e=>{falhas.push(nome);console.warn(nome,e);};
  try{const s=await DB.doc("config/supervisao").get();if(s.exists)cfg={...structuredClone(DEF_CFG),...s.data()};}catch(e){falhou("supervisão")(e);}
  try{const q=await DB.collection("contratos").get();contratos=q.docs.map(d=>({...d.data(),id:d.id}));}catch(e){falhou("contratos")(e);}
  await carregarLogos();
  try{const q=await DB.collection("financeiro").get();FIN={};for(const d of q.docs)FIN[d.id]=d.data();}catch(e){falhou("planilhas financeiras")(e);}
  try{const s=await DB.doc("config/comuns").get();if(s.exists)comuns={lote:{},contratos:{},...s.data()};else if(await preencherComuns(false))salvarComuns();}catch(e){falhou("áreas comuns")(e);}
  try{const s=await DB.doc("config/empenhos").get();EMPS=s.exists?s.data():null;}catch(e){falhou("empenhos")(e);}
  if(falhas.length)toast(`Não foi possível ler: ${falhas.join(", ")}. Recarregue a página antes de editar.`,"err");}
/* Preenche as áreas comuns vazias com as imagens já enviadas nos relatórios salvos (o mais recente primeiro) */
async function preencherComuns(sobrescrever){if(!DB)return 0;let n=0;
  let docs=[];try{docs=(await DB.collection("relatorios").get()).docs.map(d=>d.data()).filter(r=>r&&r.ym&&r.sec).sort((a,b)=>b.ym.localeCompare(a.ym));}catch(e){return 0;}
  for(const d of COMUNS){if(d.semBusca)continue;const alvos=d.nivel==="lote"?["geral"]:contratos.map(c=>c.id);
    for(const cid of alvos){const atual=comumObj(d,cid,false);if(atual.imagens&&atual.imagens.length&&!sobrescrever)continue;
      for(const r of docs){const k=d.usos[r.prod];const ims=k&&r.sec[cid]?.[k]?.imagens;if(ims&&ims.length){comumObj(d,cid,true).imagens=ims.map(im=>({...im}));n++;break;}}}}
  return n;}
let cargaRel=0;
async function carregarRel(){const prod=cur.prod,ym=cur.ym,carga=++cargaRel;let r=null;
  if(DB){try{const s=await DB.doc(`relatorios/${prod}_${ym}`).get();if(s.exists)r=JSON.parse(JSON.stringify(s.data()));}catch(e){toast("Não foi possível ler o relatório salvo.");}}
  if(!r){const ant=await ultimoAnterior(prod,ym);
    if(ant)r={prod,ym,sec:montarCopia(ant.data,ant.ym,ym,false),inc:ant.data.inc??null,paginas:"",origem:ant.ym,novo:true};}
  if(carga!==cargaRel)return; // outro mês ou produto foi escolhido enquanto este carregava
  rel=r||{prod,ym,sec:{},inc:null,paginas:""};rel.prod=prod;rel.ym=ym;}

/* ============ Imagens ============ */
function carregarImg(src){return new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=src;});}
async function prepararImagem(file){const url=URL.createObjectURL(file);try{const im=await carregarImg(url);let w=im.naturalWidth,hh=im.naturalHeight;
  const ok=(file.type==="image/png"||file.type==="image/jpeg")&&file.size<4.5e6&&Math.max(w,hh)<=3200;
  if(ok)return{blob:file,w,h:hh};
  const sc=Math.min(1,2400/Math.max(w,hh));w=Math.round(w*sc);hh=Math.round(hh*sc);const cv=document.createElement("canvas");cv.width=w;cv.height=hh;const g=cv.getContext("2d");g.fillStyle="#fff";g.fillRect(0,0,w,hh);g.drawImage(im,0,0,w,hh);
  const blob=await new Promise(r=>cv.toBlob(r,"image/jpeg",0.86));return{blob,w,h:hh};}finally{URL.revokeObjectURL(url);}}
const ehPdf=f=>f.type==="application/pdf"||/\.pdf$/i.test(f.name||"");
let pdfjsP=null;
function carregarPdfJs(){return pdfjsP||(pdfjsP=(async()=>{const base="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/";
  const sc=src=>new Promise((res,rej)=>{const s=document.createElement("script");s.src=src;s.onload=res;s.onerror=()=>rej(new Error("não foi possível carregar o leitor de PDF"));document.head.append(s);});
  await sc(base+"pdf.min.js");await sc(base+"pdf.worker.min.js");const L=window.pdfjsLib;if(!L)throw new Error("leitor de PDF indisponível");L.GlobalWorkerOptions.workerSrc=base+"pdf.worker.min.js";return L;})().catch(e=>{pdfjsP=null;throw e;}));}
async function pdfParaImagens(file,aviso,ler){const L=await carregarPdfJs();const doc=await L.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false}).promise;const out=[];
  try{for(let i=1;i<=doc.numPages;i++){aviso&&aviso(i,doc.numPages);const pg=await doc.getPage(i);const v1=pg.getViewport({scale:1});const v=pg.getViewport({scale:Math.min(2200/Math.max(v1.width,v1.height),4)});
    if(ler){try{ler(itensPdf(await pg.getTextContent(),v1),v1);}catch(e){console.warn(e);}}
    const cv=document.createElement("canvas");cv.width=Math.round(v.width);cv.height=Math.round(v.height);const g=cv.getContext("2d");g.fillStyle="#fff";g.fillRect(0,0,cv.width,cv.height);
    await pg.render({canvasContext:g,viewport:v}).promise;const blob=await new Promise(r=>cv.toBlob(r,"image/jpeg",0.88));out.push({blob,w:cv.width,h:cv.height});pg.cleanup();}}
  finally{await doc.destroy();}return out;}
/* Imagens: cache de blobs e Object URLs reutilizáveis (evita vazamento de memória ao navegar abas) */
const BLOBS={};
const BLOB_URLS=new Map();
async function blobDe(id,url){if(BLOBS[id])return BLOBS[id];let b=null;
  if(window.__rtLerBlob){try{b=await window.__rtLerBlob(id);}catch(e){}}
  if(!b)for(const u of [url,"/_blob/"+id]){if(!u)continue;try{const r=await fetch(u);if(r.ok){b=await r.blob();break;}}catch(e){}}
  if(b&&b.size)BLOBS[id]=b;return b&&b.size?b:null;}
function blobObjectUrl(id,b){
  if(BLOB_URLS.has(id))return BLOB_URLS.get(id);
  const u=URL.createObjectURL(b);
  BLOB_URLS.set(id,u);
  return u;
}
function imgMostra(id,url,attrs){const el=h("img",{loading:"lazy",decoding:"async",...attrs});const falha=()=>{el.removeAttribute("src");el.alt="Imagem não encontrada";el.title="Imagem não encontrada. Envie de novo.";el.classList.add("imgfalha");};
  const porBlob=()=>blobDe(id,url).then(b=>{if(b)el.src=blobObjectUrl(id,b);else falha();});
  if(window.__rtLerBlob)porBlob();else{el.onerror=()=>{el.onerror=null;porBlob();};el.src=url||"/_blob/"+id;}
  return el;}
/* ============ Atividades do diário de obra (RDO) e do relatório fotográfico: alimentam a lista de serviços executados ============ */
const SIGLAS_SV=new Set(["CBUQ","CAUQ","PMF","PMQ","TSD","TSS","OAE","OAC","CAP","RR","DNIT","BR","PA","RDO","EPI","MFC"]);
/* "CONSERVAÇÃO DE FAIXA DE DOMÍNIO" vira "Conservação de faixa de domínio"; texto já em minúsculas fica como está */
function nomeServico(t){let x=String(t||"").replace(/\s+/g," ").replace(/\s+([.,;])/g,"$1").replace(/^[-–•\d.)\s]+(?=\D)/,"").replace(/[;.,\s]+$/,"").trim();if(!x)return"";
  if(x===x.toUpperCase())x=x.toLowerCase().replace(/[a-zà-ú0-9]+/gi,w=>SIGLAS_SV.has(w.toUpperCase())?w.toUpperCase():w);
  return x.charAt(0).toUpperCase()+x.slice(1);}
const RX_NAO_SV=/^(KM|EST(ACA)?|LADO|ANDAMENTO|EM ANDAMENTO|CONCLUID[OA]|PARALISAD[OA]|INICIAD[OA]|NAO INICIAD[OA]|ANTES|DURANTE|DEPOIS|SERVICO|ATIVIDADE|SEGMENTO|SITUACAO|ITEM|COORDENADAS|LOCALIZACAO)\b/;
const ehNumPdf=t=>/^[\d\s.,;:°'"º\-–\/]+[A-Z]?$/i.test(t)&&/\d/.test(t);
/* Atividades de uma página: quadro "Serviços desenvolvidos" do RDO, coluna "Serviço" das fotos da medição e "Descrição:" das fotos da U.L. */
function atividadesPag(its){const out=[];const N=its.map(x=>({...x,n:normT(x.s)}));const mesmaL=(a,b)=>Math.abs(a.y-b.y)<4;
  /* RDO */
  for(const A of N.filter(x=>x.n==="ATIVIDADE")){const cab=N.filter(x=>mesmaL(x,A));const item=cab.filter(x=>x.n==="ITEM"&&x.x<A.x).sort((a,b)=>b.x-a.x)[0];const prox=cab.filter(x=>x.n==="ITEM"&&x.x>A.x).sort((a,b)=>a.x-b.x)[0];
    const esq=item?item.x+item.w:A.x-160,dir=prox?prox.x-2:Infinity;const fim=N.filter(x=>x.y>A.y+4&&/^(EVENTOS COM RESTRI|COMENTARIOS|FOTOS$|CONSTRUTORA)/.test(x.n)).sort((a,b)=>a.y-b.y)[0];const yF=fim?fim.y-2:A.y+140;
    const cel=N.filter(x=>x.y>A.y+4&&x.y<yF&&x.x>=esq-3&&x.x<dir);const linhas=[];for(const c of cel.sort((a,b)=>a.y-b.y||a.x-b.x)){const l=linhas.find(l=>Math.abs(l.y-c.y)<3);if(l)l.c.push(c);else linhas.push({y:c.y,c:[c]});}
    for(const l of linhas){const c=l.c.sort((a,b)=>a.x-b.x);if(!c.length||c[0].x>A.x+A.w)continue;const usa=[];for(const x of c){if(RX_NAO_SV.test(x.n)||ehNumPdf(x.s)){if(usa.length)break;else continue;}usa.push(x);}
      const t=nomeServico(juntaPdf(usa));if(t.length>3&&/[a-zà-ú]{3}/i.test(t))out.push(t);}}
  /* Relatório fotográfico da medição: Coordenadas | Localização | Serviço */
  for(const S of N.filter(x=>x.n==="SERVICO")){const cab=N.filter(x=>mesmaL(x,S));if(!cab.some(x=>x.n==="COORDENADAS"))continue;
    const loc=cab.filter(x=>x.n==="LOCALIZACAO"&&x.x<S.x).sort((a,b)=>b.x-a.x)[0];const prox=cab.filter(x=>x.n==="COORDENADAS"&&x.x>S.x).sort((a,b)=>a.x-b.x)[0];
    const esq=loc?loc.x+loc.w:S.x-50,dir=prox?prox.x-2:Infinity;const baixo=N.filter(x=>x.y>S.y+4&&(x.n==="COORDENADAS"||/^(ANTES|DURANTE|DEPOIS)$/.test(x.n))).sort((a,b)=>a.y-b.y)[0];const yF=Math.min(S.y+60,baixo?baixo.y-2:Infinity);
    const cel=N.filter(x=>x.y>S.y+4&&x.y<yF&&x.x>=esq-2&&x.x+x.w<=dir+2&&!RX_NAO_SV.test(x.n)&&!ehNumPdf(x.s));const linhas=[];for(const c of cel.sort((a,b)=>a.y-b.y||a.x-b.x)){const l=linhas.find(l=>Math.abs(l.y-c.y)<3);if(l)l.c.push(c);else linhas.push({y:c.y,c:[c]});}
    const t=nomeServico(linhas.map(l=>juntaPdf(l.c)).join(" "));if(t.length>3&&/[a-zà-ú]{3}/i.test(t))out.push(t);}
  /* Relatório fotográfico da U.L.: "Descrição: …" sob cada foto */
  for(const l of linhasPdf(its)){const ps=l.split(/Descri[cç][aã]o\s*:/i);for(const x of ps.slice(1)){const t=nomeServico(x);if(t.length>3)out.push(t);}}
  return out;}
/* Junta atividades novas à lista de serviços executados do contrato (uma por linha, sem repetir) */
function somarServicos(scope,novas){const v=sv(scope,"servicos",true);const atuais=String(v.lista||"").split(/\n/).map(x=>x.trim()).filter(Boolean);const vistos=new Set(atuais.map(x=>normT(x.replace(/^[-•]\s*/,"").replace(/[;.]$/,""))));const add=[];
  for(const t of novas){const k=normT(t);if(!k||vistos.has(k))continue;vistos.add(k);add.push(t);}
  if(add.length){v.lista=atuais.concat(add).join("\n");changed();const ta=document.getElementById(`l-${scope}-servicos`);if(ta){ta.value=v.lista;ta.dispatchEvent(new Event("input",{bubbles:true}));}}
  return add;}
function enviarImagens(...args){return comTarefa("Envio de imagens em andamento.",()=>enviarArquivos(...args));}
async function enviarArquivos(files,onEach,onAtiv,onDone){if(!ASSETS){toast("Envio de imagens indisponível neste modo.");return;}
  let n=0,adicionadas=0;const lista=[...files].filter(f=>/^image\//.test(f.type)||ehPdf(f));if(!lista.length){toast("Selecione imagens (PNG ou JPG) ou arquivos PDF.");return;}
  for(const f of lista){n++;
    try{if(ehPdf(f)){const ativ=[];let comTexto=false;const pags=await pdfParaImagens(f,(i,t)=>setStatus(`Convertendo ${f.name}: página ${i} de ${t}…`),onAtiv?its=>{if(its.length>5)comTexto=true;ativ.push(...atividadesPag(its));}:null);
        for(const p of pags){const up=await ASSETS.upload(p.blob,{type:"image/jpeg"});onEach({id:up.id,url:up.url||"",w:p.w,h:p.h,legenda:""},true);adicionadas++;}
        if(onDone)onDone();
        const msg=onAtiv?onAtiv(ativ,comTexto):"";toast(`${f.name}: ${pags.length} página(s) convertida(s) em imagem.`+(msg?" "+msg:""));}
      else{setStatus(`Enviando imagem ${n} de ${lista.length}…`);const p=await prepararImagem(f);const up=await ASSETS.upload(p.blob,{type:p.blob.type||"image/jpeg"});onEach({id:up.id,url:up.url||"",w:p.w,h:p.h,legenda:""},lista.length>1);adicionadas++;}}
    catch(e){toast(`Falha ao enviar ${f.name}: ${e.code==="too_large"?"arquivo grande demais":e.code||e.message}`);}}
  if(adicionadas&&onDone)onDone();
  setStatus("Imagens enviadas");}

/* ============ Render: navegação ============ */
const ICON={
  home:'<rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/>',
  ger:'<rect x="3" y="4" width="4" height="4" rx="1"/><rect x="10" y="4" width="4" height="4" rx="1"/><rect x="17" y="4" width="4" height="4" rx="1"/><rect x="3" y="10" width="4" height="4" rx="1"/><rect x="10" y="10" width="4" height="4" rx="1"/><rect x="17" y="10" width="4" height="4" rx="1"/><rect x="3" y="16" width="4" height="4" rx="1"/><rect x="10" y="16" width="4" height="4" rx="1"/><rect x="17" y="16" width="4" height="4" rx="1"/>',
  hist:'<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/>',
  prat:'<path d="M3 7h18M3 12h18M3 17h18"/><rect x="5" y="4" width="4" height="3" rx="1"/><rect x="13" y="9" width="6" height="3" rx="1"/><rect x="7" y="14" width="5" height="3" rx="1"/>',
  doc:'<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h4"/>',
  comum:'<path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/>',
  cad:'<path d="M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20"/><circle cx="10" cy="8" r="3.5"/><path d="M20 20v-1.5a3.5 3.5 0 0 0-2.5-3.3M15.5 4.7a3.5 3.5 0 0 1 0 6.6"/>'
};
function ic(n){const sp=h("span",{class:"ic","aria-hidden":"true"});sp.innerHTML=`<svg viewBox="0 0 24 24">${ICON[n]}</svg>`;return sp;}
async function irHome(){await flushSave();cur.view="home";LS.set("rt.view","home");render();}
async function irGerenciador(){await flushSave();cur.view="ger";LS.set("rt.view","ger");render();}
async function irHistorico(){await flushSave();cur.view="hist";LS.set("rt.view","hist");render();}
async function irPrateleira(){await flushSave();cur.view="prat";LS.set("rt.view","prat");render();}
function renderNav(){const nav=document.getElementById("nav");nav.innerHTML="";
  const item=(on,icone,code,name,fn)=>h("button",{"aria-current":String(on),"data-tip":name,"data-code":code,"aria-label":`${code} · ${name}`,onclick:fn},ic(icone),h("span",{class:"name"},h("span",null,name),h("span",{class:"code"},code)));
  nav.append(h("div",{class:"grp"},"Visão Geral"));
  nav.append(item(cur.view==="home","home","Home","Início · Painel Geral",()=>irHome()));
  nav.append(item(cur.view==="ger","ger","Gestor","Gerenciador de Relatórios",()=>irGerenciador()));
  nav.append(item(cur.view==="hist","hist","Medições","Histórico de medições",()=>irHistorico()));
  nav.append(item(cur.view==="prat","prat","Prateleira","Prateleira & Empenho",()=>irPrateleira()));
  nav.append(h("div",{class:"grp"},"Relatórios"));
  nav.append(item(cur.view==="produtos"||cur.view==="prod","doc",cur.view==="prod"?"RT-"+cur.prod:"RTs","Produtos",()=>irProdutos()));
  nav.append(h("div",{class:"grp"},"Geral"));
  nav.append(item(cur.view==="comuns","comum","Comum","Áreas comuns",async()=>{await flushSave();cur.view="comuns";LS.set("rt.view","comuns");render();}));
  nav.append(item(cur.view==="cad"||cur.view==="contrato","cad","CT","Contratos",async()=>{await flushSave();cur.view="cad";LS.set("rt.view","cad");render();}));
  const n=numRel(cur.ym);document.getElementById("numInfo").textContent=`${n}º relatório · ${MESES[ymParts(cur.ym).m-1]}/${ymParts(cur.ym).y}`;if(window.__rtSyncMonthUI)window.__rtSyncMonthUI();}
async function irProdutos(){await flushSave();cur.view="produtos";LS.set("rt.view","produtos");render();}
async function irProd(p){await flushSave();cur.view="prod";cur.prod=p;cur.tab="abertura";LS.set("rt.prod",p);LS.set("rt.view","prod");await carregarRel();render();}
async function render(){renderNav();renderTrilha();const v=document.getElementById("view");v.innerHTML="";
  if(!dbReady)v.append(h("div",{class:"banner"},"Armazenamento local ainda inicializando… recarregue a página se o aviso persistir."));
  if(cur.view==="home")renderHome(v);else if(cur.view==="produtos")renderProdutos(v);else if(cur.view==="ger")renderGerenciador(v);else if(cur.view==="hist")renderHistorico(v);else if(cur.view==="prat")renderPrateleira(v);else if(cur.view==="cad")renderCadastro(v);else if(cur.view==="contrato")renderContrato(v);else if(cur.view==="comuns")renderComuns(v);else renderProd(v);
  guardarRota();}

/* Contagem rápida de imagens sem precisar rodar build(rel) completo a cada clique */
function contarImagensRel(r){
  if(!r||!PROD[r.prod])return 0;
  const P=PROD[r.prod],cs=incluidos(r);let n=0;
  const somar=(scope,secs)=>{for(const s of secs){if(s.grupo)continue;const v=svOf(r,scope,s.k);
    if(s.fixas&&!v.semFixas)n+=s.fixas.length;
    if(s.img)n+=imagensSec(r,scope,s).length;
    if(s.fin==="curva"){const c=scope!=="geral"?cById(scope):null;const it=c?finItem(r.ym,numContrato(c.numero)):null;if(it&&it.curva&&it.curva.id&&!v.imagens?.length)n++;}}};
  somar("geral",aberturaSecs(r.prod));
  for(const c of cs){
    if(semSei(r,c.id))somar(c.id,P.contrato.filter(s=>s.k==="mapa"||s.k==="fotos"));
    else somar(c.id,P.contrato);
  }
  somar("geral",encerramentoSecs(r.prod));
  return n;
}


/* ============ Render: produto ============ */
let checksBox=null,checksT=null;function debounceChecks(){clearTimeout(checksT);checksT=setTimeout(()=>checksBox&&preencherChecks(),500);}
function preencherChecks(){const list=verificar(rel);checksBox.innerHTML="";
  const er=list.filter(x=>x.nivel==="erro").length,av=list.length-er;
  document.getElementById("ckCount").textContent=list.length?`${er} erro(s) · ${av} aviso(s)`:"tudo certo";
  const sv_=document.getElementById("stVer"),sp=document.getElementById("stPill");if(sv_){sv_.textContent=String(list.length);sp.textContent=er?`${er} erro(s)`:av?"só avisos":"ok";sp.className="pill"+(er?" bad":av?" mid":"");}
  if(!list.length){checksBox.append(h("div",{class:"okline"},"Nenhuma inconsistência encontrada."));return;}
  for(const x of list.sort((a,b)=>a.nivel===b.nivel?0:a.nivel==="erro"?-1:1)){const a=x.alvo;
    checksBox.append(h(a?"button":"div",{class:"ck "+x.nivel+(a?" ir":""),title:a?(a.view==="cad"?"Abrir o contrato":"Ir para o tópico"):null,onclick:a?()=>irAviso(a):null},h("b",null,x.nivel),h("div",null,h("span",{class:"hint"},x.onde+" · "),x.msg)));}}
/* Clique no aviso: abre a aba (ou o Cadastro) e rola até o tópico */
function irAviso(a){if(a.view==="cad"){const c=cById(a.id);if(c)abrirContrato(c);else{cur.view="cad";LS.set("rt.view","cad");render();}return;}
  cur.tab=a.tab;render();requestAnimationFrame(()=>{const el=document.getElementById(`sec-${a.scope}-${a.k}`)||document.querySelector(".tabs");if(!el)return;
    el.scrollIntoView({behavior:"smooth",block:"start"});el.classList.add("realce");setTimeout(()=>el.classList.remove("realce"),1800);});}

function automatizarRT08B(files){return comTarefa("Preenchimento dos modelos do RT-08B em andamento.",()=>preencherRT08B(files));}
async function preencherRT08B(files){
  try{
    setStatus("Preenchendo modelos 437 e 438 do Produto 8B…");
    toast("Preenchendo Modelo 437 e Modelo 438 com as planilhas do ICM Web…");
    const payload={};
    if(files&&files.length){
      payload.files=[];
      for(const f of files){
        const buf=await f.arrayBuffer();
        const bytes=new Uint8Array(buf);
        let bin="";
        for(let i=0;i<bytes.length;i+=8192){
          bin+=String.fromCharCode.apply(null,bytes.subarray(i,i+8192));
        }
        payload.files.push({name:f.name,base64:btoa(bin)});
      }
    }
    const r=await fetch("/api/icm8b/auto",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
    const d=await r.json();
    if(!d.ok)throw new Error(d.error||"Falha ao preencher modelos do Produto 8B");
    await carregarRel();
    render();
    setStatus("Modelos 8B preenchidos com sucesso");
    const arqs=(d.meses||[]).flatMap(m=>Object.values(m.contratos||{}).map(c=>c.arquivo)).filter(Boolean);
    toast(`Modelos 437 e 438 preenchidos (${arqs.length} arquivo(s) em Produto 8B\\Preenchidos): ${arqs.join(", ")}`);
  }catch(e){
    setStatus("Erro ao preencher modelos 8B");
    toast("Erro ao preencher modelos 8B: "+(e.message||e),"err");
  }
}
window.automatizarRT08B=automatizarRT08B;

function renderProd(v){const P=PROD[cur.prod];const cx=ctxBase(rel);const cs=incluidos(rel);
  const inpIcm8b=cur.prod==="08B"?h("input",{type:"file",accept:".xlsx,.xls",multiple:true,hidden:true,onchange:async e=>{const fs=[...e.target.files];e.target.value="";if(fs.length)await automatizarRT08B(fs);}}):null;
  const head=h("div",{class:"head"},
    h("div",null,h("div",{class:"rt"},`${cx.num}º RELATÓRIO PERIÓDICO RT-${cur.prod} · ${cx.mes}/${cx.ano}`),h("h1",null,P.nome),h("div",{class:"sub"},P.titulo)),
    h("div",{class:"actions"},
      cur.prod==="08B"?h("button",{class:"btn primary",title:"Preenche os seus modelos (Modelo 437.xlsx e Modelo 438.xlsx) com as planilhas do ICM Web em Produto 8B\\Preenchidos sem alterar o layout",onclick:()=>automatizarRT08B()},"\u26A1 Preencher Modelos 8B (ICM Web)"):null,
      cur.prod==="08B"?h("button",{class:"btn",title:"Enviar uma nova planilha baixada do ICM Web (.xlsx) e preencher Modelo 437 e Modelo 438",onclick:()=>inpIcm8b&&inpIcm8b.click()},"\uD83D\uDCE4 Enviar Planilha ICM Web"):null,
      inpIcm8b,
      h("button",{class:"btn",onclick:()=>irProdutos()},"\u2190 Todos os produtos"),
      h("button",{class:"btn",onclick:()=>pedirCopia(v)},"Trazer do mês anterior"),
      h("button",{class:"btn primary",onclick:()=>exportar("docx")},"Exportar Word"),
      h("button",{class:"btn primary",onclick:()=>exportar("pdf")},"Exportar PDF")));
  v.append(head);
  const nImg=contarImagensRel(rel);
  const stat=(k,n,sub,extra)=>h("div",{class:"stat"},h("div",{class:"k"},h("span",null,k),extra||null),h("div",{class:"n"},n),h("div",{class:"s"},sub));
  v.append(h("div",{class:"stats"},stat("Relatório",`${cx.num}º`,`${cx.mes[0]+cx.mes.slice(1).toLowerCase()} de ${cx.ano}`),stat("Contratos",String(cs.length),"incluídos neste mês"),
    stat("Imagens",String(nImg),"figuras e quadros no documento"),stat("Verificação",h("span",{id:"stVer"},"…"),"erros e avisos abaixo",h("span",{class:"pill",id:"stPill"},"…"))));
  const confirmSlot=h("div",{id:"confirmSlot"});v.append(confirmSlot);
  if(rel.origem){const{y,m}=ymParts(rel.origem);v.append(h("div",{class:"note"},rel.novo?`Este mês já veio preenchido com os dados de ${MESES[m-1]}/${y}: textos, listas, tabelas, contratos e imagens fixas (como mapas). Fotos, diários e percentuais começam vazios. O nome do mês foi trocado nos textos; revise o que mudou.`:`Conteúdo trazido de ${MESES[m-1]}/${y}. Revise o que mudou.`));}
  // contratos incluídos
  const elegiveis=sortContratos(contratos);
  const incAberto=LS.get("rt.incAberto")==="1";
  const incCard=h("div",{class:"card"},h("div",{class:"ch"},
      h("div",{style:"display:flex;align-items:center;gap:10px;flex-wrap:wrap"},
        h("h3",null,"Contratos neste relatório"),
        h("span",{class:"hint",style:"line-height:1.25"},`${cs.length} de ${elegiveis.length} · `+(rel.inc?"seleção deste mês":"padrão do cadastro"))),
      h("button",{class:"btn small",style:"margin-left:auto","aria-expanded":String(incAberto),onclick:()=>{LS.set("rt.incAberto",incAberto?"0":"1");render();}},incAberto?"Esconder":"Expandir")),
    h("div",{class:"cb",hidden:!incAberto},elegiveis.length?h("div",{class:"chips"},elegiveis.map(c=>{const on=cs.some(x=>x.id===c.id);
      return h("label",{class:"chip"},h("input",{type:"checkbox",checked:on,onchange:e=>{const ids=cs.map(x=>x.id);const nv=e.target.checked?[...ids,c.id]:ids.filter(i=>i!==c.id);rel.inc=sortContratos(nv.map(cById)).map(x=>x.id);changed();render();}}),`${c.numero} · ${c.empresa}`);})):h("p",{class:"empty"},"Nenhum contrato cadastrado. Cadastre os contratos em Cadastro de contratos.")));
  v.append(incCard);
  // verificação
  checksBox=h("div",{class:"checks"});
  v.append(h("div",{class:"card"},h("div",{class:"ch"},h("h3",null,"Verificação"),h("span",{class:"tag",id:"ckCount"},"…")),h("div",{class:"cb"},checksBox)));
  preencherChecks();
  // abas
  const tabs=[["abertura","Abertura"],...cs.map(c=>[c.id,c.numero]),["encerramento","Encerramento"]];
  if(!tabs.some(t=>t[0]===cur.tab))cur.tab="abertura";
  v.append(h("div",{class:"tabs",role:"tablist"},tabs.map(([id,lab])=>{const c=cById(id);
    return h("button",{class:"tab",role:"tab","aria-selected":String(cur.tab===id),onclick:()=>{cur.tab=id;render();}},lab,c?h("span",{class:"mono"}," · "+c.empresa.split(" ")[0]):null);})));
  const body=h("div",{class:"wrap",style:"gap:12px"});v.append(body);
  if(cur.tab==="abertura")for(const s of aberturaSecs(cur.prod))body.append(secEditor("geral",s,cx));
  else if(cur.tab==="encerramento")for(const s of encerramentoSecs(cur.prod))body.append(secEditor("geral",s,cx));
  else{const c=cById(cur.tab);const cxc=ctxC(cx,c);
    body.append(h("div",{class:"row",style:"align-items:center;justify-content:space-between;gap:10px"},
      h("div",{class:"hint",style:"flex:1 1 auto"},`${c.empresa} · ${c.rodovia||"BR-230/PA"} · km ${fmt2(c.kmIni)} a ${fmt2(c.kmFim)} (${fmt2(extensao(c))} km) · SNV ${c.snvIni||"?"} a ${c.snvFim||"?"} · ${fmtData(c.inicio)||"?"} a ${fmtData(c.termino)||"?"}`)));
    if(temSei(cur.prod)){const on=semSei(rel,c.id);
      const ck=h("input",{type:"checkbox",id:"semSei-"+c.id,checked:on,onchange:e=>{rel.semSei=rel.semSei||{};if(e.target.checked)rel.semSei[c.id]=true;else delete rel.semSei[c.id];changed();render();}});
      body.append(h("div",{class:"row",style:"align-items:center;gap:8px"},h("label",{class:"chip",style:"flex:0 0 auto",title:"A medição deste contrato ainda não está no SEI neste mês"},ck,"Medição não disponível no SEI")));
      if(on){const bl=blocosSei(rel,c,cxc);const sm=semDe(rel,c);const sf=P.contrato.find(x=>x.k==="fotos");const nSem=sf?(sv(c.id,"fotos",false).imagens||[]).filter(im=>im.sem).length:0;
        for(const s of P.contrato.filter(x=>x.k==="mapa"))body.append(secEditor(c.id,s,cxc));
        const per=w=>`${fmtData(w.ini).slice(0,5)} a ${fmtData(w.fim).slice(0,5)}`;
        body.append(h("section",{class:"card"},h("div",{class:"ch"},h("h3",null,"Relatórios semanais da Unidade Local"),h("span",{class:"tag"},sm?`${sm.semanas.length} semana(s) importada(s)`:"não importados")),
          h("div",{class:"cb"},h("p",{class:"hint",style:"margin:0"},sm?`Semanas de ${perDe(rel.ym)}: ${sm.semanas.map(per).join("; ")}. Deste contrato vieram ${sm.servicos.length} serviço(s) e ${nSem} foto(s).`+(nSem?"":" As fotos só são trazidas para os contratos que já estão marcados na hora da importação: importe de novo se precisar delas."):`Importe os relatórios semanais de ${perDe(rel.ym)} (PDF “Resumo semanal das atividades da U.L.”, pode ser vários de uma vez). Os serviços executados e as fotos deste contrato entram sozinhos no relatório.`),
            h("div",null,botaoImportarSem(sm?"Importar de novo":"Importar relatórios semanais (PDF)",()=>render())))));
        body.append(h("section",{class:"card"},h("div",{class:"ch"},h("h3",null,"SERVIÇOS EXECUTADOS"),h("span",{class:"tag"},"preenchido automaticamente")),
          h("div",{class:"cb"},h("div",{class:"preview"},bl.map(b=>b.type==="ul"?h("ul",null,b.items.map(x=>h("li",null,x))):h("p",null,b.text))),
            h("p",{class:"hint",style:"margin:0"},"As demais seções deste contrato ficam de fora deste relatório. O que já estava preenchido nelas continua guardado e volta ao desmarcar a caixa."))));
        /* fotos: as dos relatórios semanais caem aqui e podem ser excluídas, reordenadas e ter a legenda corrigida */
        if(sf)body.append(secEditor(c.id,sf,cxc));
        return;}}
    for(const s of P.contrato)body.append(secEditor(c.id,s,cxc));}}

function autoTA(t){const f=()=>{t.style.height="auto";t.style.height=Math.min(t.scrollHeight+2,600)+"px";};requestAnimationFrame(f);t.addEventListener("input",f);return t;}
function secEditor(scope,s,cx){if(s.grupo)return h("p",{class:"hint",style:"margin:22px 0 2px;font-weight:600;letter-spacing:.02em"},s.t+" (título de grupo)");const v=sv(scope,s.k,false);const cb=h("div",{class:"cb"});
  const tags=[];if(s.img)tags.push(s.img==="Figura"?"figuras":"tabelas em imagem");if(s.lst)tags.push("lista");if(s.tab)tags.push("tabelas");if(s.pct)tags.push(s.pct);if(s.auto)tags.push("automático");
  const card=h("section",{class:"card",id:`sec-${scope}-${s.k}`},h("div",{class:"ch"},h("h3",null,s.t),h("span",{class:"tag"},tags.join(" · ")||"texto")),cb);
  if(s.auto==="dados")cb.append(h("p",{class:"hint"},"Nº do relatório, contrato, período e objetivo entram automaticamente, seguidos do texto abaixo e da tabela de segmentos."));
  if("txt" in s){const ta=autoTA(h("textarea",{id:`t-${scope}-${s.k}`,value:v.texto??s.txt,rows:3}));const prev=h("div",{class:"preview"});
    const restore=h("button",{class:"btn link small",hidden:v.texto==null,onclick:()=>{const o=sv(scope,s.k,true);delete o.texto;ta.value=s.txt;upd();restore.hidden=true;changed();}},"Restaurar texto padrão");
    const upd=()=>{const t=fill(ta.value,cx);prev.textContent=t===ta.value?"":t;prev.hidden=t===ta.value;};
    ta.addEventListener("input",()=>{const o=sv(scope,s.k,true);o.texto=ta.value;restore.hidden=false;upd();changed();});upd();
    cb.append(ta,prev,h("div",{class:"row",style:"align-items:center"},h("span",{class:"hint"},"Campos entre chaves, como {mes} ou {kmIni}, são preenchidos sozinhos. Linhas iniciadas com “- ” viram tópicos."),restore));}
  if(s.sign)cb.append(h("p",{class:"hint"},`Assinatura: ${cfg.responsavel} · ${cfg.cargo}`));
  if(s.lst){const ta=autoTA(h("textarea",{id:`l-${scope}-${s.k}`,value:v.lista||"",rows:4,placeholder:"Um serviço por linha. Ex.:\nRoçada manual\nTapa-buraco\nLimpeza de dispositivos de drenagem"}));
    ta.addEventListener("input",()=>{sv(scope,s.k,true).lista=ta.value;changed();});cb.append(h("div",{class:"field"},h("label",{class:"lbl",for:ta.id},"Serviços executados no mês"),ta));}
  if(s.auto==="segLote")cb.append(h("p",{class:"hint"},"Nº do relatório, contrato, período e objetivo entram automaticamente, seguidos do texto abaixo, da tabela de trechos do edital e das extensões totais."));
  if(s.auto==="plano")cb.append(h("p",{class:"hint"},"Marque com X as semanas previstas (PREV.) e realizadas (REAL.). No relatório, o realizado sai em vermelho."));
  if(["dados","ident","prazos","dadosSupervisora","dadosEmpresa","segLote","plano"].includes(s.auto))cb.append(editorTabAuto(scope,s,cx));
  if(s.fixas){const ck=h("input",{type:"checkbox",id:`fx-${scope}-${s.k}`,checked:!v.semFixas});ck.addEventListener("change",()=>{const o=sv(scope,s.k,true);if(ck.checked)delete o.semFixas;else o.semFixas=true;changed();});
    cb.append(h("div",{class:"row",style:"align-items:center;gap:8px"},ck,h("label",{for:ck.id},`Incluir as ${s.fixas.length} tabelas da composição do orçamento referencial (produtos ${s.fixas.map(f=>f.id.replace("tpl-orc-","")).join(", ")})`)),
      h("div",{style:"display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 10px"},s.fixas.map(f=>h("img",{src:f.url,alt:f.leg,title:f.leg,style:"height:70px;border:1px solid var(--line,#ccc);border-radius:4px;background:#fff"}))));}
  if(s.tab)cb.append(editorTabelas(scope,s));
  if(s.pct)cb.append(editorPct(scope,s));
  if(s.fin)cb.append(editorFin(scope,s,cx));
  if(s.img)cb.append(editorImagensSec(scope,s,cx));
  if(s.auto==="termo"){const inp=h("input",{type:"number",id:"paginas",min:1,value:rel.paginas||"",placeholder:"automático"});
    inp.addEventListener("input",()=>{rel.paginas=inp.value;changed();});
    cb.append(h("p",{class:"hint"},"No PDF, o total de páginas e o número por extenso são calculados sozinhos. No Word, o total entra como campo que se atualiza ao abrir o arquivo; informe o total abaixo se quiser fixar o número e o extenso também no Word."),
      h("div",{class:"field",style:"max-width:220px"},h("label",{class:"lbl",for:"paginas"},"Total de páginas (opcional)"),inp));}
  return card;}

function editorGrade(rows0,onChange,num=[]){let rows=(rows0&&rows0.length?rows0:[["",""],["",""]]).map(r=>[...r]);
  const nc=()=>Math.max(1,...rows.map(r=>r.length));const norm=()=>{const m=nc();rows.forEach(r=>{while(r.length<m)r.push("");});};norm();
  const wrap=h("div",{class:"grade"});const emit=()=>onChange(rows.map(r=>[...r]));
  const draw=()=>{wrap.innerHTML="";const m=nc();
    const tb=h("table",{class:"t ge"},h("tbody",null,rows.map((r,i)=>h("tr",null,r.map((c,j)=>{const inp=h("input",{type:"text",value:c,"aria-label":`Linha ${i+1}, coluna ${j+1}`,class:num.includes(j)&&i>0?"num":null});
        inp.addEventListener("input",()=>{rows[i][j]=inp.value;emit();});return h(i===0?"th":"td",null,inp);}),
      h("td",{class:"ga"},h("button",{class:"btn small ico ico-mais",title:"Inserir linha abaixo","aria-label":`Inserir linha abaixo da linha ${i+1}`,onclick:()=>{rows.splice(i+1,0,Array(m).fill(""));emit();draw();}},"+"),
        i>0?h("button",{class:"btn small danger ico ico-x",title:"Remover linha","aria-label":`Remover linha ${i+1}`,onclick:()=>{rows.splice(i,1);emit();draw();}},"×"):null)))));
    const cola=autoTA(h("textarea",{class:"mono",rows:3,"aria-label":"Colar do Excel",placeholder:"Cole aqui as células copiadas do Excel (a primeira linha é o cabeçalho) e clique em Substituir."}));
    const pane=h("div",{class:"wrap",hidden:true,style:"gap:6px"},cola,h("div",null,h("button",{class:"btn small primary",onclick:()=>{const nr=parseTSV(cola.value);if(nr.length){rows=nr;norm();emit();draw();}}},"Substituir a tabela pelo que foi colado")));
    wrap.append(h("div",{class:"tblwrap"},tb),h("div",{style:"display:flex;flex-wrap:wrap;gap:6px;margin-top:6px"},
      h("button",{class:"btn small",onclick:()=>{rows.push(Array(m).fill(""));emit();draw();}},"Adicionar linha"),
      h("button",{class:"btn small",onclick:()=>{rows.forEach(r=>r.push(""));emit();draw();}},"Adicionar coluna"),
      m>1?h("button",{class:"btn small",onclick:()=>{rows.forEach(r=>r.pop());emit();draw();}},"Remover última coluna"):null,
      h("button",{class:"btn small",onclick:()=>{pane.hidden=!pane.hidden;if(!pane.hidden)cola.focus();}},"Colar do Excel")),pane);};
  draw();return wrap;}

function editorTabAuto(scope,s,cx){const box=h("div",{class:"field"});
  const draw=()=>{box.innerHTML="";const ta=tabelaAuto(rel,scope,s,cx);if(!ta)return;const o=sv(scope,s.k,false).tabAuto;const editado=!!(o&&o.rows&&o.rows.length);
    const tag=h("span",{class:"tag"},editado?"editada neste relatório":"automática, do Cadastro");
    const volta=h("button",{class:"btn link small",style:"margin-left:auto",hidden:!editado&&!(o&&o.titulo!=null),onclick:()=>{const x=sv(scope,s.k,true);delete x.tabAuto;changed();draw();}},"Voltar aos dados do Cadastro");
    const marcar=()=>{tag.textContent="editada neste relatório";volta.hidden=false;};
    const tit=h("input",{type:"text",id:`tat-${scope}-${s.k}`,"aria-label":"Título da tabela",value:o&&o.titulo!=null?o.titulo:ta.titulo});
    tit.addEventListener("input",()=>{const x=sv(scope,s.k,true);x.tabAuto=x.tabAuto||{};x.tabAuto.titulo=tit.value;marcar();changed();});
    const grade=editorGrade(editado?o.rows:ta.rows,rows=>{const x=sv(scope,s.k,true);x.tabAuto=x.tabAuto||{};x.tabAuto.rows=rows;marcar();changed();},ta.num||[]);
    box.append(h("div",{class:"row",style:"align-items:center"},h("span",{class:"lbl"},"Tabela"),tag,volta),tit,grade,
      h("p",{class:"hint"},editado?"Esta tabela foi alterada à mão e passa assim para os próximos meses. Mudanças no Cadastro não entram nela até você voltar aos dados do Cadastro.":"Preenchida com o Cadastro. Edite qualquer célula, linha ou coluna se precisar mudar só neste relatório."));};
  draw();return box;}

function editorTabelas(scope,s){const box=h("div",{class:"field"});
  const draw=()=>{box.innerHTML="";const v=sv(scope,s.k,false);const tabs=v.tabelas||[];
    box.append(h("div",{class:"lbl"},"Tabelas"));
    tabs.forEach((t,i)=>{const ti=h("input",{type:"text",id:`tt-${scope}-${s.k}-${i}`,value:t.titulo||"",placeholder:"Título da tabela, ex.: SERVIÇOS EXECUTADOS – PONTE JACURU"});
      ti.addEventListener("input",()=>{sv(scope,s.k,true).tabelas[i].titulo=ti.value;changed();});
      const grade=editorGrade(parseTSV(t.tsv),rows=>{sv(scope,s.k,true).tabelas[i].tsv=rows.map(r=>r.join("\t")).join("\n");changed();});
      box.append(h("div",{class:"ccard"},h("div",{class:"row",style:"align-items:center"},ti,h("button",{class:"btn small danger",style:"flex:0 0 auto",onclick:()=>{sv(scope,s.k,true).tabelas.splice(i,1);changed();draw();}},"Remover tabela")),grade));});
    box.append(h("div",null,h("button",{class:"btn small",onclick:()=>{const o=sv(scope,s.k,true);(o.tabelas=o.tabelas||[]).push({titulo:"",tsv:"Coluna 1\tColuna 2\n\t"});changed();draw();}},"Adicionar tabela")));};
  draw();return box;}

function editorPct(scope,s){const v=sv(scope,s.k,false);const p=v.pct||{};const sum=h("div",{class:"sum"});
  const calc=()=>{const o=sv(scope,s.k,false).pct||{};const t=["bom","regular","ruim","pessimo"].reduce((a,k)=>a+(parseFloat(o[k])||0),0);sum.textContent="Soma: "+t.toLocaleString("pt-BR",{maximumFractionDigits:2})+"%";sum.classList.toggle("bad",t>0&&Math.abs(t-100)>0.1);};
  const campo=(k,lab)=>{const id=`p-${scope}-${s.k}-${k}`;const i=h("input",{type:"number",step:"0.01",min:0,max:100,id,value:p[k]??""});
    i.addEventListener("input",()=>{const o=sv(scope,s.k,true);o.pct=o.pct||{};o.pct[k]=i.value;calc();changed();});return h("div",{class:"field"},h("label",{class:"lbl",for:id},lab+" (%)"),i);};
  const g=h("div",{class:"pct"},campo("bom","Bom"),campo("regular","Regular"),campo("ruim","Ruim"),campo("pessimo","Péssimo"),sum);calc();
  return h("div",{class:"field"},h("div",{class:"lbl"},`Resultado do ${s.pct} no trecho`),g);}

function editorImagens(scope,s,cx,acc){acc=acc||{get:c=>sv(scope,s.k,c),save:changed,repetir:true};const box=h("div",{class:"field"});const grid=h("div",{class:"imgs"});
  const inp=h("input",{type:"file",accept:"image/*,application/pdf,.pdf",multiple:true,hidden:true,onchange:e=>{add(e.target.files);e.target.value="";}});
  const drop=h("div",{class:"drop",tabindex:0,role:"button","aria-label":"Adicionar imagens"},"Arraste imagens ou PDF aqui, clique para escolher ou cole um print (Ctrl+V). Cada página do PDF vira uma figura.");
  /* PDF do diário de obra ou do relatório fotográfico de um contrato: as atividades entram sozinhas em "Serviços executados" */
  const levaSv=!acc.repetir?false:["fotos","diario"].includes(s.k)&&scope!=="geral"&&PROD[cur.prod].contrato.some(x=>x.k==="servicos"&&x.lst);
  const onAtiv=!levaSv?null:(ativ,comTexto)=>{if(!ativ.length)return comTexto?"Nenhuma atividade foi reconhecida neste PDF para a lista de serviços executados.":"O PDF não tem texto (foi digitalizado como imagem), então as atividades não puderam ser lidas.";
    const novas=somarServicos(scope,ativ);return novas.length?`${novas.length} atividade(s) incluída(s) em “Serviços executados”: ${novas.join("; ")}.`:"As atividades deste PDF já estavam em “Serviços executados”.";};
  const add=async files=>{await enviarImagens(files,(im,lote)=>{const o=acc.get(true);(o.imagens=o.imagens||[]).push({...im,tipo:s.img});if(!lote){acc.save();draw();}},onAtiv,()=>{acc.save();draw();});};
  const sel=new Set();const bar=h("div",{class:"imgbar"});const conf=h("div");
  /* Remove as imagens nas posições dadas e limpa a seleção */
  const excluir=idx=>{const a=acc.get(true).imagens||[];const set=new Set(idx);acc.get(true).imagens=a.filter((_,j)=>!set.has(j));sel.clear();conf.innerHTML="";acc.save();draw();};
  const pedir=(idx,txt)=>{conf.innerHTML="";conf.append(h("div",{class:"confirm"},h("span",null,txt),
    h("button",{class:"btn small danger",onclick:()=>excluir(idx)},"Excluir"),h("button",{class:"btn small",onclick:()=>conf.innerHTML=""},"Cancelar")));};
  const drawBar=n=>{bar.innerHTML="";if(!n){conf.innerHTML="";return;}const k=sel.size;
    bar.append(h("button",{class:"btn small",onclick:()=>{for(let j=0;j<n;j++)sel.add(j);draw();},disabled:k===n},"Selecionar todas"),
      h("button",{class:"btn small",onclick:()=>{sel.clear();draw();},disabled:!k},"Desmarcar"),
      h("button",{class:"btn small danger",disabled:!k,onclick:()=>pedir([...sel],`Excluir ${k} imagem(ns) selecionada(s)? Esta ação não pode ser desfeita.`)},k?`Excluir selecionadas (${k})`:"Excluir selecionadas"),
      h("button",{class:"btn small danger",onclick:()=>pedir([...Array(n).keys()],`Excluir todas as ${n} imagem(ns) desta seção? Esta ação não pode ser desfeita.`)},"Excluir todas"));};
  drop.addEventListener("click",()=>inp.click());drop.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();inp.click();}});
  drop.addEventListener("dragover",e=>{e.preventDefault();drop.classList.add("over");});drop.addEventListener("dragleave",()=>drop.classList.remove("over"));
  drop.addEventListener("drop",e=>{e.preventDefault();drop.classList.remove("over");add(e.dataTransfer.files);});
  drop.addEventListener("paste",e=>{const fs=[...(e.clipboardData?.items||[])].filter(i=>i.kind==="file").map(i=>i.getAsFile()).filter(Boolean);if(fs.length){e.preventDefault();add(fs);}});
  const draw=()=>{grid.innerHTML="";const imgs=acc.get(false).imagens||[];
    imgs.forEach((im,i)=>{const leg=h("input",{type:"text",id:`il-${scope}-${s.k}-${i}`,value:im.legenda||"",placeholder:s.legSeq&&s.legSeq[i]?s.legSeq[i]:s.legPad?fill(s.legPad,cx):"Legenda"});
      leg.addEventListener("input",()=>{acc.get(true).imagens[i].legenda=leg.value;acc.save();});
      const tipo=h("select",{id:`is-${scope}-${s.k}-${i}`,"aria-label":"Tipo de legenda"},["Figura","Tabela"].map(t=>h("option",{value:t,selected:(im.tipo||s.img)===t},t)));
      tipo.addEventListener("change",()=>{acc.get(true).imagens[i].tipo=tipo.value;acc.save();});
      const mv=d=>{const a=acc.get(true).imagens;const j=i+d;if(j<0||j>=a.length)return;[a[i],a[j]]=[a[j],a[i]];const si=sel.has(i),sj=sel.has(j);sel.delete(i);sel.delete(j);if(si)sel.add(j);if(sj)sel.add(i);acc.save();draw();};
      const cardIm=h("div",{class:"im"+(sel.has(i)?" sel":"")});
      const ck=h("input",{type:"checkbox",class:"isel",checked:sel.has(i),"aria-label":`Selecionar imagem ${i+1}`,onchange:e=>{e.target.checked?sel.add(i):sel.delete(i);cardIm.classList.toggle("sel",e.target.checked);drawBar(imgs.length);}});
      cardIm.append(ck,imgMostra(im.id,im.url,{alt:im.legenda||"imagem "+(i+1)}),
        h("div",{class:"ib"},leg,tipo,h("div",{class:"ia"},h("span",null,h("button",{class:"btn small",onclick:()=>mv(-1),"aria-label":"Mover para antes"},"↑")," ",h("button",{class:"btn small",onclick:()=>mv(1),"aria-label":"Mover para depois"},"↓")),
          h("button",{class:"btn small danger",onclick:()=>{acc.get(true).imagens.splice(i,1);const ns=[...sel].filter(j=>j!==i).map(j=>j>i?j-1:j);sel.clear();ns.forEach(j=>sel.add(j));acc.save();draw();}},"Remover"))));
      grid.append(cardIm);});
    for(const j of [...sel])if(j>=imgs.length)sel.delete(j);drawBar(imgs.length);
    cnt.textContent=imgs.length?`${imgs.length} imagem(ns)`:"";};
  const cnt=h("span",{class:"hint"});
  const rep=!acc.repetir?null:h("input",{type:"checkbox",id:`rep-${scope}-${s.k}`,checked:repeteImagens(cur.prod,s.k,acc.get(false)),onchange:e=>{acc.get(true).repetir=e.target.checked;acc.save();}});
  box.append(h("div",{class:"row",style:"align-items:center"},h("span",{class:"lbl"},s.img==="Figura"?"Figuras":"Tabelas e quadros (imagem)"),cnt,
    rep?h("label",{class:"chip",style:"margin-left:auto;flex:0 0 auto",title:"As imagens desta seção vêm automaticamente no relatório do mês seguinte"},rep,"repetir no próximo mês"):null),bar,conf,grid,drop,inp);
  if(!ASSETS)drop.textContent="Envio de imagens indisponível neste modo.";
  draw();return box;}
/* Seção ligada a uma área comum: mostra a imagem comum ou, se o relatório pedir, um editor próprio */
function editorImagensSec(scope,s,cx){const d=comumDef(cur.prod,scope,s.k);if(!d)return editorImagens(scope,s,cx);
  const box=h("div",{class:"field"});const draw=()=>{box.innerHTML="";const v=sv(scope,s.k,false);const c=comumObj(d,scope,false);const ims=c.imagens||[];
    const irComuns=h("button",{class:"btn small",onclick:()=>{cur.view="comuns";LS.set("rt.view","comuns");render();}},"Editar em Áreas comuns");
    if(!v.proprio&&ims.length){box.append(h("div",{class:"comum"},h("div",{class:"comum-t"},h("b",null,"Imagem das Áreas comuns"),h("span",{class:"hint"},d.desc+" Ao trocar lá, muda em todos os relatórios.")),
      h("div",{class:"imgs"},ims.map((im,i)=>h("div",{class:"im"},imgMostra(im.id,im.url,{alt:im.legenda||d.t}),h("div",{class:"ib hint"},fill(im.legenda||s.legPad||d.legPad||s.t,cx))))),
      h("div",{class:"row",style:"gap:8px"},h("div",{style:"flex:0 0 auto"},irComuns),h("button",{class:"btn small link",style:"flex:0 0 auto",onclick:()=>{sv(scope,s.k,true).proprio=true;changed();draw();}},"Usar outra imagem só neste relatório"))));return;}
    if(v.proprio)box.append(h("div",{class:"row",style:"align-items:center"},h("span",{class:"hint"},"Este relatório usa imagem própria nesta seção."),h("button",{class:"btn small link",style:"flex:0 0 auto",onclick:()=>{delete sv(scope,s.k,true).proprio;changed();draw();}},"Voltar a usar a imagem comum")));
    else box.append(h("div",{class:"row",style:"align-items:center"},h("span",{class:"hint"},"Dica: envie esta imagem em Áreas comuns para valer em todos os relatórios de uma vez."),h("div",{style:"flex:0 0 auto"},irComuns)));
    box.append(editorImagens(scope,s,cx));};draw();return box;}

/* ============ Reaproveitar do mês anterior ============ */
function secsDe(prod){const P=PROD[prod];return [...aberturaSecs(prod),...P.contrato,...encerramentoSecs(prod)];}
function repeteImagens(prod,k,v){if(v&&typeof v.repetir==="boolean")return v.repetir;const s=secsDe(prod).find(x=>x.k===k);return !!(s&&s.keep);}
function trocarMes(t,de,para){if(typeof t!=="string")return t;const A=ymParts(de),B=ymParts(para);const ma=MESES[A.m-1],mb=MESES[B.m-1];
  const cap=x=>x.charAt(0)+x.slice(1).toLowerCase();
  let r=t;if(A.y!==B.y)r=r.replace(new RegExp(`(${ma}|${cap(ma)}|${ma.toLowerCase()})(\\s*(?:/|de)\\s*)${A.y}`,"g"),(m0,m1,m2)=>m1+m2+B.y);
  return r.replace(new RegExp(`\\b${ma}\\b`,"g"),mb).replace(new RegExp(`\\b${cap(ma)}\\b`,"g"),cap(mb)).replace(new RegExp(`\\b${ma.toLowerCase()}\\b`,"g"),mb.toLowerCase());}
function montarCopia(src,de,para,tudo){const sec={};
  for(const[scope,obj]of Object.entries(src.sec||{})){sec[scope]={};for(const[k,v]of Object.entries(obj)){const n={};
    if(v.texto!=null)n.texto=trocarMes(v.texto,de,para);if(v.lista)n.lista=trocarMes(v.lista,de,para);
    if(typeof v.repetir==="boolean")n.repetir=v.repetir;
    if(v.tabAuto)n.tabAuto={...v.tabAuto,titulo:trocarMes(v.tabAuto.titulo,de,para),rows:v.tabAuto.rows&&v.tabAuto.rows.map(r=>r.map(c=>trocarMes(c,de,para)))};
    if(v.tabelas)n.tabelas=v.tabelas.map(t=>({...t,titulo:trocarMes(t.titulo,de,para),tsv:trocarMes(t.tsv,de,para)}));
    if(v.imagens&&(tudo||repeteImagens(src.prod||cur.prod,k,v)))n.imagens=v.imagens.map(im=>({...im,legenda:trocarMes(im.legenda,de,para)}));
    if(Object.keys(n).length)sec[scope][k]=n;}}
  return sec;}
async function ultimoAnterior(prod,ym){if(!DB)return null;
  for(let i=1;i<=12;i++){const a=ymAdd(ym,-i);try{const s=await DB.doc(`relatorios/${prod}_${a}`).get();if(s.exists)return{ym:a,data:s.data()};}catch(e){}}
  return null;}
function pedirCopia(){const slot=document.getElementById("confirmSlot");slot.innerHTML="";
  const tudo=h("input",{type:"checkbox",id:"copTudo"});
  slot.append(h("div",{class:"confirm"},h("span",null,"Trazer de novo os textos, listas, tabelas e imagens fixas do último mês preenchido? O conteúdo atual deste mês será substituído."),
    h("label",{class:"chip"},tudo,"incluir também fotos e diários"),
    h("button",{class:"btn small primary",onclick:()=>copiar(tudo.checked)},"Trazer"),h("button",{class:"btn small",onclick:()=>slot.innerHTML=""},"Cancelar")));}
async function copiar(tudo){if(!DB){toast("Sem armazenamento nesta visualização.");return;}
  const ant=await ultimoAnterior(cur.prod,cur.ym);if(!ant){toast("Não há relatório deste produto nos 12 meses anteriores.");return;}
  rel={prod:cur.prod,ym:cur.ym,sec:montarCopia(ant.data,ant.ym,cur.ym,tudo),inc:ant.data.inc??null,paginas:"",origem:ant.ym};changed();render();
  const{y,m}=ymParts(ant.ym);toast(`Conteúdo trazido de ${MESES[m-1]}/${y}. Revise o que mudou.`);}

/* ============ Exportação ============ */
function progresso(msg){let o=document.querySelector(".overlay");if(!msg){o?.remove();return;}
  if(!o){o=h("div",{class:"overlay"},h("div",{class:"card",role:"status"},h("p",{id:"progMsg"})));document.body.append(o);}document.getElementById("progMsg").textContent=msg;}
async function buscarImagens(blocks,modo){const urls={};blocks.forEach(b=>{if(b.type==="img")urls[b.id]=b.url;});if(cfg.logoId)urls[cfg.logoId]=cfg.logoUrl;const ids=Object.keys(urls);const map={};let i=0;
  for(const id of ids){i++;progresso(`Carregando imagens ${i} de ${ids.length}…`);
    try{const blob=await blobDe(id,urls[id]);if(!blob)throw 0;
      if(modo==="docx")map[id]={buf:await blob.arrayBuffer()};
      else map[id]={url:await new Promise(res=>{const fr=new FileReader();fr.onload=()=>res(fr.result);fr.readAsDataURL(blob);})};
      if(!blocks.find(b=>b.id===id)?.w){const tmpUrl=URL.createObjectURL(blob);try{const im=await carregarImg(tmpUrl);map[id].w=im.naturalWidth;map[id].h=im.naturalHeight;}finally{URL.revokeObjectURL(tmpUrl);}}}
    catch(e){map[id]=null;}}
  return map;}
function nomeArquivo(ext){const{y,m}=ymParts(rel.ym);return `${numRel(rel.ym)}_RT-${rel.prod}_${MESES[m-1]}-${y}.${ext}`.replace("Ç","C");}
async function exportar(fmt){
  if(fmt==="docx"&&!window.docx&&!window.JSZip){toast("A biblioteca do Word não carregou. Verifique a conexão e recarregue a página.");return;}
  if(fmt==="pdf"&&!window.pdfMake){toast("A biblioteca de PDF não carregou. Verifique a conexão e recarregue a página.");return;}
  const ers=verificar(rel).filter(x=>x.nivel==="erro").length;
  try{progresso("Montando o documento…");const blocks=build(rel);const imgs=await buscarImagens(blocks,fmt);
    progresso(fmt==="docx"?"Gerando o arquivo Word…":"Gerando o PDF…");
    let aviso="";const blob=fmt==="docx"?await gerarDocxModelo(blocks,imgs).catch(e=>{console.warn(e);aviso=" (sem o modelo original: "+e.message+")";return gerarDocx(blocks,imgs);})
      :await gerarPdfModelo(blocks,imgs).catch(e=>{console.warn(e);aviso=" (sem o modelo original: "+e.message+")";return gerarPdf(blocks,imgs);});progresso(null);
    if(!DL){toast("Download indisponível neste navegador.");return;}
    try{await DL.save({filename:nomeArquivo(fmt),data:blob});toast((ers?`Arquivo gerado com ${ers} erro(s) na verificação. Revise antes de entregar.`:"Arquivo gerado.")+aviso);}
    catch(e){toast(e.code==="declined"?"Download cancelado.":"Não foi possível salvar o arquivo ("+(e.code||e.message)+").");}}
  catch(e){progresso(null);console.error(e);toast("Erro ao gerar o arquivo: "+(e.message||e));}}

function dimImg(b,info,maxW,maxH){const w=b.w||info.w||800,hh=b.h||info.h||600;const sc=Math.min(maxW/w,maxH/hh,1.6);return[Math.round(w*sc),Math.round(hh*sc)];}
function larguras(b,n){if(b.widths)return b.widths;return Array(n).fill(1);}
/* Largura de texto em pt (Times New Roman) */
let ctxMed=null;function medir(t,pt,neg){ctxMed=ctxMed||document.createElement("canvas").getContext("2d");ctxMed.font=`${neg?"bold ":""}${pt}px "Times New Roman","Liberation Serif",Tinos,Times,serif`;return ctxMed.measureText(String(t)).width;}
/* Colunas pelo conteúdo: cada dado cabe numa linha só. Se a soma passa da largura útil, a fonte diminui (até 5,5 pt);
   se nem assim couber, volta à fonte original e deixa quebrar. Cabeçalhos podem quebrar entre palavras. */
function ajusteTabela(b,n,larg,pad){const fs0=b.fs||10;const ult=b.rows.length-1;
  const req=fs=>{const w=Array(n).fill(0);b.rows.forEach((r,i)=>{const neg=i===0||(b.ultNeg&&i===ult);for(let j=0;j<n;j++){const t=String(r[j]??"");if(!t)continue;
      const m=i===0?Math.max(...t.split(/\s+/).map(p=>medir(p,fs,true))):Math.max(...t.split("\n").map(l=>medir(l,fs,neg)));w[j]=Math.max(w[j],m*1.04+2*pad+1);}});return w;};
  return distribuir(req,fs0,larg,larguras(b,n));}
function ajusteGrade(b,larg,pad){const n=b.n,fs0=b.fs||10;
  if(b.fixo){const p=larguras(b,n),t=p.reduce((x,y)=>x+y,0);return{fs:fs0,ws:p.map(x=>x*larg/t),cabe:true};}
  const req=fs=>{const w=Array(n).fill(0),multi=[];for(const r of b.rows){let j=0;for(const c of r){const sp=c.s||1;const t=String(c.t??"");const neg=!!(c.h||c.titulo);
        /* textos longos que ocupam a linha inteira (objeto, trecho) podem quebrar */
        const m=!t||sp>=5||c.quebra?0:(c.h?Math.max(...t.split(/\s+/).map(p=>medir(p,fs,true))):Math.max(...t.split("\n").map(l=>medir(l,fs,neg))))*1.04+2*pad+1;
        if(sp===1)w[j]=Math.max(w[j],m);else if(m)multi.push([j,sp,m]);j+=sp;}}
    for(const[j,sp,m]of multi){const tem=w.slice(j,j+sp).reduce((a,x)=>a+x,0);if(tem<m)for(let k=j;k<j+sp;k++)w[k]+=(m-tem)/sp;}return w;};
  return distribuir(req,fs0,larg,larguras(b,n));}
function distribuir(req,fs0,larg,pesos){const soma=a=>a.reduce((x,y)=>x+y,0);let fs=fs0,w=req(fs);
  while(soma(w)>larg&&fs>5.5){fs=Math.max(5.5,fs-0.5);w=req(fs);}
  const cabe=soma(w)<=larg;if(!cabe){fs=Math.min(fs0,8);w=req(fs);}
  const tp=soma(pesos);if(cabe){const extra=larg-soma(w);w=w.map((x,i)=>x+extra*pesos[i]/tp);}else{const t=soma(w);w=w.map(x=>x*larg/t);}
  return{fs,ws:w,cabe};}

async function gerarDocx(blocks,imgs){const D=window.docx;const{Document,Packer,Paragraph,TextRun,HeadingLevel,AlignmentType,Table,TableRow,TableCell,WidthType,ImageRun,TableOfContents,Footer,Header,PageNumber,ShadingType,BorderStyle}=D;
  const cover=[],body=[];const HL=[HeadingLevel.HEADING_1,HeadingLevel.HEADING_2,HeadingLevel.HEADING_3];let first1=true;
  const P=PROD[rel.prod];
  const cell=(t,o={})=>new TableCell({children:[new Paragraph({alignment:o.right?AlignmentType.RIGHT:o.center?AlignmentType.CENTER:AlignmentType.LEFT,children:[new TextRun({text:String(t??""),bold:!!o.bold,size:o.size||18})]})],
    shading:o.head?{fill:"DCE3EC",type:ShadingType.CLEAR,color:"auto"}:undefined,width:o.w?{size:o.w,type:WidthType.DXA}:undefined,margins:{top:40,bottom:40,left:80,right:80}});
  const tabela=(b)=>{const n=Math.max(...b.rows.map(r=>r.length));const ws=larguras(b,n);const tot=ws.reduce((a,x)=>a+x,0);
    return new Table({width:{size:9354,type:WidthType.DXA},columnWidths:ws.map(w=>Math.round(9354*w/tot)),layout:D.TableLayoutType.FIXED,rows:b.rows.map((r,i)=>new TableRow({tableHeader:(i===0&&!b.semCab),children:Array.from({length:n},(_,j)=>cell(r[j]??"",{head:(i===0&&!b.semCab),bold:(i===0&&!b.semCab)||(b.rows.length>2&&i===b.rows.length-1&&r[0]===""),right:i>0&&(b.num||[]).includes(j),center:(i===0&&!b.semCab),w:Math.round(9354*ws[j]/tot)}))}))});};
  for(const b of blocks){
    if(b.type==="cover"){const cx=b.ctx;
      for(const l of cfg.orgao.split("\n"))cover.push(new Paragraph({alignment:AlignmentType.CENTER,children:[new TextRun({text:l,bold:true,size:22})]}));
      if(cfg.logoId&&imgs[cfg.logoId]){const[w,hh]=dimImg({},imgs[cfg.logoId],220,110);cover.push(new Paragraph({alignment:AlignmentType.CENTER,spacing:{before:200},children:[new ImageRun({data:imgs[cfg.logoId].buf,transformation:{width:w,height:hh}})]}));}
      cover.push(new Paragraph({alignment:AlignmentType.CENTER,spacing:{before:400,after:200},children:[new TextRun({text:"RELATÓRIO DE SUPERVISÃO DE OBRAS",bold:true,size:26})]}));
      const segs=cfg.segmentos||[];const tot=segs.reduce((a,s)=>a+(parseFloat(s.ext)||0),0);
      cover.push(tabela({rows:[["Rodovia","Trecho","Extensão (km)"],...segs.map(s=>[s.rodovia,s.trecho,fmt2(s.ext)]),["","EXTENSÃO TOTAL",fmt2(tot)]],num:[2],widths:[1,4,1.2]}));
      cover.push(new Paragraph({alignment:AlignmentType.CENTER,spacing:{before:700},children:[new TextRun({text:`${cx.num}º RELATÓRIO PERIÓDICO RT-${rel.prod}`,bold:true,size:36})]}));
      cover.push(new Paragraph({alignment:AlignmentType.CENTER,spacing:{after:500},children:[new TextRun({text:`${cx.mes}/${cx.ano}`,bold:true,size:30})]}));
      cover.push(new Paragraph({alignment:AlignmentType.CENTER,children:[new TextRun({text:cfg.supTitulo,size:22})]}));
      cover.push(new Paragraph({alignment:AlignmentType.CENTER,spacing:{before:200},children:[new TextRun({text:b.titulo,bold:true,size:24})]}));
      cover.push(new Paragraph({alignment:AlignmentType.CENTER,spacing:{before:900},children:[new TextRun({text:cfg.sigla,bold:true,size:22})]}));continue;}
    if(b.type==="toc"){body.push(new Paragraph({alignment:AlignmentType.CENTER,spacing:{after:200},children:[new TextRun({text:"SUMÁRIO",bold:true,size:24})]}));body.push(new TableOfContents("Sumário",{hyperlink:true,headingStyleRange:"1-2"}));continue;}
    if(b.type==="h"){body.push(new Paragraph({heading:HL[b.level-1],pageBreakBefore:!!b.quebra,children:[new TextRun(`${b.num} ${b.text}`)]}));first1=false;continue;}
    if(b.type==="p"&&b.neg){body.push(new Paragraph({spacing:{before:200,after:120},children:[new TextRun({text:b.text,bold:true})]}));continue;}
    if(b.type==="p"){body.push(new Paragraph({alignment:AlignmentType.JUSTIFIED,spacing:{after:120,line:300},indent:{firstLine:567},children:[new TextRun(b.text)]}));continue;}
    if(b.type==="note"){body.push(new Paragraph({spacing:{after:160},children:[new TextRun({text:b.text,italics:true,size:18})]}));continue;}
    if(b.type==="ul"){for(const it of b.items)body.push(new Paragraph({bullet:{level:0},spacing:{after:60},children:[new TextRun(it)]}));continue;}
    if(b.type==="cap"){body.push(new Paragraph({alignment:AlignmentType.CENTER,keepNext:true,spacing:{before:160,after:80},children:[new TextRun({text:b.text,bold:true,size:18})]}));continue;}
    if(b.type==="grade"){body.push(tabela(gradeTab(b)));body.push(new Paragraph({spacing:{after:120},children:[]}));continue;}
    if(b.type==="table"){body.push(tabela(b));body.push(new Paragraph({spacing:{after:120},children:[]}));continue;}
    if(b.type==="img"){const info=imgs[b.id];
      if(!info){body.push(new Paragraph({children:[new TextRun({text:"[Imagem indisponível: "+b.cap+"]",italics:true})]}));continue;}
      const[w,hh]=dimImg(b,info,600,780);
      body.push(new Paragraph({alignment:AlignmentType.CENTER,keepNext:true,spacing:{before:120},children:[new ImageRun({data:info.buf,transformation:{width:w,height:hh}})]}));
      body.push(new Paragraph({alignment:AlignmentType.CENTER,spacing:{after:200},children:[new TextRun({text:b.cap,bold:true,size:18})]}));continue;}
    if(b.type==="sign"){body.push(new Paragraph({alignment:AlignmentType.CENTER,spacing:{before:600},children:[new TextRun("_______________________________________________")]}));
      body.push(new Paragraph({alignment:AlignmentType.CENTER,children:[new TextRun({text:cfg.responsavel,bold:true})]}));
      body.push(new Paragraph({alignment:AlignmentType.CENTER,children:[new TextRun(cfg.cargo)]}));continue;}
    if(b.type==="termo"){const runs=[new TextRun(b.pre)];
      if(b.pg)runs.push(new TextRun(`${b.pg} (${extenso(b.pg)}) páginas numeradas sequencialmente de 1 a ${b.pg}, incluindo esta, e é encerrado por este termo.`));
      else runs.push(new TextRun({children:[PageNumber.TOTAL_PAGES]}),new TextRun(" páginas numeradas sequencialmente de 1 a "),new TextRun({children:[PageNumber.TOTAL_PAGES]}),new TextRun(", incluindo esta, e é encerrado por este termo."));
      body.push(new Paragraph({alignment:AlignmentType.JUSTIFIED,spacing:{line:300},indent:{firstLine:567},children:runs}));
      body.push(new Paragraph({alignment:AlignmentType.CENTER,spacing:{before:600},children:[new TextRun("_______________________________________________")]}));
      body.push(new Paragraph({alignment:AlignmentType.CENTER,children:[new TextRun({text:cfg.responsavel,bold:true})]}));
      body.push(new Paragraph({alignment:AlignmentType.CENTER,children:[new TextRun(cfg.cargo)]}));continue;}}
  const cx=ctxBase(rel);
  const margens={top:1418,bottom:1134,left:1418,right:1134};
  const doc=new Document({creator:cfg.sigla,title:`${cx.num}º RT-${rel.prod} ${cx.mes}/${cx.ano}`,features:{updateFields:true},
    styles:{default:{document:{run:{font:"Arial",size:22}},heading1:{run:{font:"Arial",size:24,bold:true,color:"000000"},paragraph:{spacing:{before:240,after:160}}},
      heading2:{run:{font:"Arial",size:22,bold:true,color:"000000"},paragraph:{spacing:{before:240,after:120}}},heading3:{run:{font:"Arial",size:22,bold:true,color:"000000"},paragraph:{spacing:{before:200,after:100}}}}},
    sections:[{properties:{page:{margin:margens}},children:cover},
      {properties:{page:{margin:margens}},
       headers:{default:new Header({children:[new Paragraph({alignment:AlignmentType.RIGHT,border:{bottom:{style:BorderStyle.SINGLE,size:4,color:"999999",space:4}},children:[new TextRun({text:`${cx.num}º RELATÓRIO PERIÓDICO RT-${rel.prod} – ${cx.mes}/${cx.ano} · ${P.nome.toUpperCase()}`,size:16,color:"555555"})]})]})},
       footers:{default:new Footer({children:[new Paragraph({alignment:AlignmentType.RIGHT,children:[new TextRun({children:[PageNumber.CURRENT],size:18})]})]})},children:body}]});
  return await Packer.toBlob(doc);}

async function gerarPdf(blocks,imgs){const P=PROD[rel.prod];const cx=ctxBase(rel);
  const larg=481;
  const tabela=b=>{const n=Math.max(...b.rows.map(r=>r.length));const ws=larguras(b,n);
    return{table:{headerRows:b.semCab?0:1,widths:(()=>{const t=ws.reduce((a,x)=>a+x,0);return ws.map(w=>Math.floor(larg*w/t)-10);})(),body:b.rows.map((r,i)=>Array.from({length:n},(_,j)=>({text:String(r[j]??""),bold:(i===0&&!b.semCab)||(b.rows.length>2&&i===b.rows.length-1&&r[0]===""),fillColor:(i===0&&!b.semCab)?"#DCE3EC":null,alignment:(i===0&&!b.semCab)?"center":(b.num||[]).includes(j)?"right":"left"})))},
      layout:{hLineWidth:()=>0.5,vLineWidth:()=>0.5,hLineColor:()=>"#888",vLineColor:()=>"#888",paddingTop:()=>2,paddingBottom:()=>2},fontSize:8,margin:[0,0,0,8]};};
  const montar=pgTotal=>{const content=[];
    for(const b of blocks){
      if(b.type==="cover"){const segs=cfg.segmentos||[];const tot=segs.reduce((a,s)=>a+(parseFloat(s.ext)||0),0);
        content.push({stack:[...cfg.orgao.split("\n").map(l=>({text:l,bold:true,alignment:"center",fontSize:11})),
          ...(cfg.logoId&&imgs[cfg.logoId]?[{image:imgs[cfg.logoId].url,fit:[180,90],alignment:"center",margin:[0,10,0,0]}]:[]),
          {text:"RELATÓRIO DE SUPERVISÃO DE OBRAS",bold:true,alignment:"center",fontSize:13,margin:[0,24,0,10]},
          tabela({rows:[["Rodovia","Trecho","Extensão (km)"],...segs.map(s=>[s.rodovia,s.trecho,fmt2(s.ext)]),["","EXTENSÃO TOTAL",fmt2(tot)]],num:[2],widths:[1,4,1.2]}),
          {text:`${cx.num}º RELATÓRIO PERIÓDICO RT-${rel.prod}`,bold:true,alignment:"center",fontSize:18,margin:[0,50,0,4]},
          {text:`${cx.mes}/${cx.ano}`,bold:true,alignment:"center",fontSize:15,margin:[0,0,0,30]},
          {text:cfg.supTitulo,alignment:"center",fontSize:11},{text:b.titulo,bold:true,alignment:"center",fontSize:12,margin:[0,10,0,0]},
          {text:cfg.sigla,bold:true,alignment:"center",fontSize:11,margin:[0,70,0,0]}]});continue;}
      if(b.type==="toc"){content.push({toc:{title:{text:"SUMÁRIO",bold:true,alignment:"center",fontSize:12,margin:[0,0,0,12]},numberStyle:{fontSize:10},textStyle:{fontSize:10}},pageBreak:"before"});continue;}
      if(b.type==="h"){content.push({text:`${b.num} ${b.text}`,bold:true,fontSize:b.level===1?12:11,tocItem:b.level<=3,tocMargin:[b.level===1?0:b.level===2?14:28,2,0,0],margin:[0,b.level===1?0:10,0,6],pageBreak:b.quebra?"before":undefined,headlineLevel:b.level});continue;}
      if(b.type==="p"&&b.neg){content.push({text:b.text,bold:true,margin:[0,8,0,6]});continue;}
      if(b.type==="p"){content.push({text:b.text,alignment:"justify",margin:[0,0,0,6],leadingIndent:28,lineHeight:1.2});continue;}
      if(b.type==="note"){content.push({text:b.text,italics:true,fontSize:8,margin:[0,0,0,8]});continue;}
      if(b.type==="ul"){content.push({ul:b.items,margin:[10,0,0,6],lineHeight:1.15});continue;}
      if(b.type==="cap"){content.push({text:b.text,bold:true,fontSize:9,alignment:"center",margin:[0,6,0,4],headlineLevel:9});continue;}
      if(b.type==="grade"){content.push(tabela(gradeTab(b)));continue;}
      if(b.type==="table"){content.push(tabela(b));continue;}
      if(b.type==="img"){const info=imgs[b.id];if(!info){content.push({text:"[Imagem indisponível: "+b.cap+"]",italics:true});continue;}
        const[w,hh]=dimImg(b,info,larg,640);content.push({stack:[{image:info.url,width:w,height:hh,alignment:"center"},{text:b.cap,bold:true,fontSize:9,alignment:"center",margin:[0,4,0,10]}],unbreakable:true});continue;}
      if(b.type==="sign"){content.push({stack:[{text:"_______________________________________________",margin:[0,40,0,0]},{text:cfg.responsavel,bold:true},{text:cfg.cargo}],alignment:"center"});continue;}
      if(b.type==="termo"){const pg=b.pg||pgTotal;content.push({text:b.pre+(pg?`${pg} (${extenso(pg)}) páginas numeradas sequencialmente de 1 a ${pg}, incluindo esta, e é encerrado por este termo.`:"___ páginas, incluindo esta, e é encerrado por este termo."),alignment:"justify",leadingIndent:28,lineHeight:1.2});
        content.push({stack:[{text:"_______________________________________________",margin:[0,40,0,0]},{text:cfg.responsavel,bold:true},{text:cfg.cargo}],alignment:"center"});continue;}}
    return content;};
  let total=0;
  const dd=pg=>({pageSize:"A4",pageMargins:[71,60,57,50],defaultStyle:{fontSize:10},content:montar(pg),
    pageBreakBefore:(node,followingOnPage)=>!!node.headlineLevel&&node.headlineLevel!==1&&followingOnPage.length===0,
    header:(page)=>page===1?null:{text:`${cx.num}º RELATÓRIO PERIÓDICO RT-${rel.prod} – ${cx.mes}/${cx.ano} · ${P.nome.toUpperCase()}`,alignment:"right",fontSize:7,color:"#555",margin:[71,28,57,0]},
    footer:(page,count)=>{total=count;return page===1?null:{text:String(page),alignment:"right",fontSize:9,margin:[71,16,57,0]};},
    info:{title:`${cx.num}º RT-${rel.prod} ${cx.mes}/${cx.ano}`,author:cfg.sigla}});
  const gerar=def=>new Promise((res,rej)=>{const t=setTimeout(()=>{window.removeEventListener("error",onErr);rej(new Error("o gerador de PDF não respondeu"));},180000);const onErr=e=>{clearTimeout(t);window.removeEventListener("error",onErr);rej(e.error||new Error(e.message));};window.addEventListener("error",onErr);try{window.pdfMake.createPdf(def).getBlob(b=>{clearTimeout(t);window.removeEventListener("error",onErr);res(b);});}catch(e){clearTimeout(t);window.removeEventListener("error",onErr);rej(e);}});
  if(rel.paginas)return await gerar(dd(null));
  await gerar(dd(null));progresso("Ajustando o termo de encerramento…");
  return await gerar(dd(total));}

/* ============ Exportação fiel aos modelos originais (cabeçalho, rodapé, capa, estilos) ============ */
const xesc=s=>String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
const semNs=x=>String(x||"").replace(/<w:\w+(?:\s+[^<>]*?)?\/?>/g,t=>t.replace(/\s+xmlns:\w+="[^"]*"/g,""));
const PPR_ORDEM=["pStyle","keepNext","keepLines","pageBreakBefore","framePr","widowControl","numPr","suppressLineNumbers","pBdr","shd","tabs","suppressAutoHyphens","kinsoku","wordWrap","overflowPunct","topLinePunct","autoSpaceDE","autoSpaceDN","bidi","adjustRightInd","snapToGrid","spacing","ind","contextualSpacing","mirrorIndents","suppressOverlap","jc","textDirection","textAlignment","textboxTightWrap","outlineLvl","divId","cnfStyle","rPr","sectPr","pPrChange"];
function pprCom(pPr,tag){pPr=semNs(pPr);if(!pPr||/^<w:pPr\s*\/>$/.test(pPr))return `<w:pPr><w:${tag}/></w:pPr>`;if(pPr.includes(`<w:${tag}/>`)||pPr.includes(`<w:${tag} `))return pPr;
  const pos=PPR_ORDEM.indexOf(tag);const abre=pPr.match(/^<w:pPr[^>]*>/)[0];let corpo=pPr.slice(abre.length,-"</w:pPr>".length);
  const re=/<w:(\w+)\b(?:[^>]*\/>|[^>]*>[\s\S]*?<\/w:\1>)/g;let m,at=corpo.length;
  while((m=re.exec(corpo))){if(PPR_ORDEM.indexOf(m[1])>pos){at=m.index;break;}}
  return abre+corpo.slice(0,at)+`<w:${tag}/>`+corpo.slice(at)+"</w:pPr>";}
const TNR='<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>';
function wrun(t,rPr){return `<w:r>${semNs(rPr)}<w:t xml:space="preserve">${xesc(t)}</w:t></w:r>`;}
function bytes64(a){let s="";for(let i=0;i<a.length;i+=32768)s+=String.fromCharCode.apply(null,a.subarray(i,i+32768));return btoa(s);}
const MODELO_CACHE=new Map();
async function baixarModelo(path,tipo){
  const ck=tipo+":"+path;
  if(MODELO_CACHE.has(ck)){
    const cached=MODELO_CACHE.get(ck);
    if(tipo==="json")return clonar(cached);
    if(tipo==="buf")return cached.slice(0);
    return cached;
  }
  const r=await fetch(path);if(!r.ok)throw new Error("modelo indisponível ("+path+")");
  const val=tipo==="json"?await r.json():tipo==="buf"?await r.arrayBuffer():await r.blob();
  MODELO_CACHE.set(ck,val);
  if(tipo==="json")return clonar(val);
  if(tipo==="buf")return val.slice(0);
  return val;
}

async function gerarDocxModelo(blocks,imgs){
  if(!window.JSZip)throw new Error("JSZip não carregou");
  const prod=rel.prod;const[T,buf]=await Promise.all([baixarModelo(`tpl/${prod}.json`,"json"),baixarModelo(`tpl/${prod}.docx.b64.txt`,"blob").then(b=>b.text()).then(t=>{const bin=atob(t.trim());const u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u.buffer;})]);
  const zip=await JSZip.loadAsync(buf);const cx=ctxBase(rel);
  const W=T.txtW||8504;const maxPx=Math.floor(W/15);
  const media=[];let did=9000;
  const sig=()=>semNs(T.sig).replace(/\{\{RESP\}\}/g,xesc(cfg.responsavel)).replace(/\{\{CARGO\}\}/g,xesc(cfg.cargo)).replace(/<wp:docPr id="\d+"/g,()=>`<wp:docPr id="${++did}"`).replace(/<pic:cNvPr id="\d+"/g,()=>`<pic:cNvPr id="${did}"`);
  const P=t=>`<w:p>${semNs(T.pPr)}${wrun(t,T.rPr)}</w:p>`;
  const li=t=>T.liPPr?`<w:p>${semNs(T.liPPr)}${wrun(t,T.liRPr||T.rPr)}</w:p>`:`<w:p><w:pPr><w:spacing w:after="60"/><w:ind w:left="720" w:hanging="360"/><w:jc w:val="both"/></w:pPr>${wrun("•\t"+t,T.rPr)}</w:p>`;
  const cap=t=>`<w:p>${pprCom(T.capPPr||'<w:pPr><w:jc w:val="center"/></w:pPr>',"keepNext")}${wrun(t,T.capRPr||`<w:rPr>${TNR}<w:b/><w:sz w:val="20"/></w:rPr>`)}</w:p>`;
  const tblStyle=(semNs(T.tblPr).match(/<w:tblStyle [^>]*\/>/)||[""])[0];
  const brd=["top","left","bottom","right","insideH","insideV"].map(s=>`<w:${s} w:val="single" w:sz="4" w:space="0" w:color="000000"/>`).join("");
  const tabela=b=>{const n=Math.max(...b.rows.map(r=>r.length));const ws=larguras(b,n);const tot=ws.reduce((a,x)=>a+x,0);
    /* Tabelas largas (11 colunas) usam um pouco das margens, como os quadros do relatório original */
    const Wt=b.largo?Math.min(W+1700,11906-1134):W;const mar=b.fs&&b.fs<9?35:70;const aj=ajusteTabela(b,n,Wt/20,mar/20);
    const cw=aj.ws.map(w=>Math.floor(w*20));const sz=Math.round(aj.fs*2);const nw=aj.cabe?"<w:noWrap/>":"";
    const rpr=(neg,z)=>`<w:rPr>${TNR}${neg?"<w:b/>":""}<w:sz w:val="${z}"/><w:szCs w:val="${z}"/></w:rPr>`;
    /* keepNext em todas as linhas menos a última: a tabela fica inteira numa página */
    const par=(t,al,neg,z,kn=true)=>`<w:p><w:pPr>${kn?"<w:keepNext/>":""}<w:spacing w:before="10" w:after="10" w:line="240" w:lineRule="auto"/><w:ind w:left="0" w:right="0" w:firstLine="0"/><w:jc w:val="${al}"/></w:pPr>${wrun(t,rpr(neg,z))}</w:p>`;
    let x=`<w:tbl><w:tblPr>${tblStyle}<w:tblW w:w="${cw.reduce((a,v)=>a+v,0)}" w:type="dxa"/><w:jc w:val="center"/><w:tblBorders>${brd}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="${mar}" w:type="dxa"/><w:right w:w="${mar}" w:type="dxa"/></w:tblCellMar><w:tblLook w:val="04A0" w:firstRow="1" w:lastRow="0" w:firstColumn="1" w:lastColumn="0" w:noHBand="0" w:noVBand="1"/></w:tblPr><w:tblGrid>${cw.map(w=>`<w:gridCol w:w="${w}"/>`).join("")}</w:tblGrid>`;
    for(const t of b.topo||[])x+=`<w:tr><w:trPr><w:cantSplit/><w:tblHeader/></w:trPr><w:tc><w:tcPr><w:tcW w:w="${cw.reduce((a,v)=>a+v,0)}" w:type="dxa"/><w:gridSpan w:val="${n}"/><w:shd w:val="clear" w:color="auto" w:fill="BFBFBF"/><w:vAlign w:val="center"/></w:tcPr>${par(t,"center",true,sz+2)}</w:tc></w:tr>`;
    b.rows.forEach((r,i)=>{const ult=i===b.rows.length-1;const neg=(i===0&&!b.semCab)||(b.ultNeg&&ult)||(b.rows.length>2&&ult&&r[0]==="");
      x+=`<w:tr>${(i===0&&!b.semCab)?"<w:trPr><w:cantSplit/><w:tblHeader/></w:trPr>":"<w:trPr><w:cantSplit/></w:trPr>"}`;
      for(let j=0;j<n;j++){const al=(i===0&&!b.semCab)||(b.centro||[]).includes(j)?"center":(b.num||[]).includes(j)?"right":"left";
        x+=`<w:tc><w:tcPr><w:tcW w:w="${cw[j]}" w:type="dxa"/>${(i===0&&!b.semCab)||(b.ultNeg&&ult)?'<w:shd w:val="clear" w:color="auto" w:fill="D9D9D9"/>':""}${(i===0&&!b.semCab)?"":nw}<w:vAlign w:val="center"/></w:tcPr>${par(r[j]??"",al,neg,sz,!ult)}</w:tc>`;}
      x+="</w:tr>";});
    return x+"</w:tbl>"+'<w:p><w:pPr><w:spacing w:before="0" w:after="120"/></w:pPr></w:p>';};
  /* Quadro com células mescladas (informações administrativas) */
  const grade=b=>{const n=b.n,Wg=Math.round(W*(b.frac||1)),aj=ajusteGrade(b,Wg/20,70/20),cw=aj.ws.map(w=>Math.floor(w*20)),sz=Math.round(aj.fs*2);
    const rpr=(neg,cor,sim)=>`<w:rPr>${sim?'<w:rFonts w:ascii="Segoe UI Symbol" w:hAnsi="Segoe UI Symbol" w:cs="Segoe UI Symbol"/>':TNR}${neg?"<w:b/>":""}${cor?`<w:color w:val="${cor}"/>`:""}<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/></w:rPr>`;
    const par=(t,al,neg,kn,cor,sim)=>String(t??"").split("\n").map(l=>`<w:p><w:pPr>${kn?"<w:keepNext/>":""}<w:spacing w:before="10" w:after="10" w:line="240" w:lineRule="auto"/><w:ind w:left="0" w:right="0" w:firstLine="0"/><w:jc w:val="${al}"/></w:pPr>${wrun(l,rpr(neg,cor,sim))}</w:p>`).join("");
    let x=`<w:tbl><w:tblPr>${tblStyle}<w:tblW w:w="${Wg}" w:type="dxa"/><w:jc w:val="center"/><w:tblBorders>${brd}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="${Math.round((b.pad??3.5)*20)}" w:type="dxa"/><w:right w:w="${Math.round((b.pad??3.5)*20)}" w:type="dxa"/></w:tblCellMar><w:tblLook w:val="04A0" w:firstRow="0" w:lastRow="0" w:firstColumn="0" w:lastColumn="0" w:noHBand="1" w:noVBand="1"/></w:tblPr><w:tblGrid>${cw.map(w=>`<w:gridCol w:w="${w}"/>`).join("")}</w:tblGrid>`;
    b.rows.forEach((r,ri)=>{x+=`<w:tr><w:trPr><w:cantSplit/>${ri<(b.cab||0)?"<w:tblHeader/>":""}</w:trPr>`;let j=0;const kn=ri<b.rows.length-1&&(!b.longa||ri<(b.kn??(b.cab||0)+1));
      for(const c of r){const sp=c.s||1;const w=cw.slice(j,j+sp).reduce((a,v)=>a+v,0);j+=sp;const fill=c.titulo?"BFBFBF":c.h?"D9D9D9":null;
        if(c.v){x+=`<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${sp>1?`<w:gridSpan w:val="${sp}"/>`:""}<w:vMerge/></w:tcPr><w:p/></w:tc>`;continue;}
        x+=`<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${sp>1?`<w:gridSpan w:val="${sp}"/>`:""}${c.rs?'<w:vMerge w:val="restart"/>':""}${fill?`<w:shd w:val="clear" w:color="auto" w:fill="${fill}"/>`:""}${aj.cabe&&sp<5&&!c.h&&!c.quebra?"<w:noWrap/>":""}<w:vAlign w:val="center"/></w:tcPr>${par(c.t,c.al||(c.h||c.titulo||sp<5?"center":"left"),!!(c.h||c.titulo||c.neg),kn,c.cor,c.sim)}</w:tc>`;}
      x+="</w:tr>";});
    return x+"</w:tbl>"+'<w:p><w:pPr><w:spacing w:before="0" w:after="120"/></w:pPr></w:p>';};
  const imagem=(info,w,hh)=>{const u=new Uint8Array(info.buf);const ext=u[0]===0x89?"png":"jpeg";const n=media.length+1;const rid="rIdRt"+n;media.push({name:`word/media/rt_${n}.${ext}`,buf:info.buf,rid,ext});
    const id=++did,cxE=Math.round(w*9525),cyE=Math.round(hh*9525);
    return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cxE}" cy="${cyE}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:docPr id="${id}" name="Imagem ${id}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${id}" name="rt_${n}.${ext}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cxE}" cy="${cyE}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;};
  const campo=(instr,rPr)=>{rPr=semNs(rPr);return `<w:r>${rPr}<w:fldChar w:fldCharType="begin"/></w:r><w:r>${rPr}<w:instrText xml:space="preserve"> ${instr} </w:instrText></w:r><w:r>${rPr}<w:fldChar w:fldCharType="separate"/></w:r><w:r>${rPr}<w:t>1</w:t></w:r><w:r>${rPr}<w:fldChar w:fldCharType="end"/></w:r>`;};
  /* Título de nível 3 (1.2.1): estilo do modelo numerado no 3º nível da lista dos títulos */
  const estilos=zip.file("word/styles.xml")?await zip.file("word/styles.xml").async("string"):"";
  /* Se o título 2 do modelo usa uma lista diferente da do título 1, a numeração automática não reinicia a cada capítulo: numera à mão */
  const nid=x=>(String(x||"").match(/numId w:val="(\d+)"/)||[])[1];const h2manual=!!(T.h2auto&&nid(T.h1pPr)&&nid(T.h2pPr)&&nid(T.h1pPr)!==nid(T.h2pPr));
  const h2pp=h2manual?String(T.h2pPr).replace(/<w:numPr>[\s\S]*?<\/w:numPr>/,""):T.h2pPr;
  const h3pPr=/w:styleId="SemEspaamento"[\s\S]{0,400}?<w:ilvl w:val="2"\/>/.test(estilos)?'<w:pPr><w:pStyle w:val="SemEspaamento"/></w:pPr>':null;
  let x="";
  for(const b of blocks){
    if(b.type==="cover"||b.type==="toc")continue;
    if(b.type==="h"){const um=b.level===1;const tres=b.level===3&&h3pPr;const pp=tres?h3pPr:um?T.h1pPr:h2pp;const auto=um?T.h1auto:T.h2auto&&!h2manual&&(b.level<3||tres);const ppr=b.quebra?pprCom(pp,"pageBreakBefore"):semNs(pp);
      x+=`<w:p>${ppr}${wrun(auto?b.text:`${b.num} ${b.text}`,um?T.h1rPr:T.h2rPr)}</w:p>`;continue;}
    if(b.type==="p"&&b.neg){x+=`<w:p><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="120"/><w:jc w:val="both"/></w:pPr>${wrun(b.text,`<w:rPr>${TNR}<w:b/><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr>`)}</w:p>`;continue;}
    if(b.type==="p"){x+=P(b.text);continue;}
    if(b.type==="note"){x+=`<w:p><w:pPr><w:spacing w:after="160"/><w:jc w:val="both"/></w:pPr>${wrun(b.text,`<w:rPr>${TNR}<w:i/><w:sz w:val="18"/></w:rPr>`)}</w:p>`;continue;}
    if(b.type==="ul"){for(const it of b.items)x+=li(it);continue;}
    if(b.type==="cap"){x+=cap(b.text);continue;}
    if(b.type==="grade"){x+=grade(b);continue;}
    if(b.type==="table"){x+=tabela(b);continue;}
    if(b.type==="img"){const info=imgs[b.id];if(!info){x+=P("[Imagem indisponível: "+b.cap+"]");continue;}
      const[w,hh]=dimImg(b,info,maxPx,b.foto?340:b.pagina?800:600);
      x+=`<w:p><w:pPr><w:keepNext/>${b.pagina?"<w:pageBreakBefore/>":""}<w:spacing w:before="120" w:after="60" w:line="240" w:lineRule="auto"/><w:ind w:left="0" w:right="0" w:firstLine="0"/><w:jc w:val="center"/></w:pPr>${imagem(info,w,hh)}</w:p>`;
      x+=`<w:p>${semNs(T.capPPr)||'<w:pPr><w:jc w:val="center"/></w:pPr>'}${wrun(b.cap,T.capRPr||`<w:rPr>${TNR}<w:b/><w:sz w:val="20"/></w:rPr>`)}</w:p>`;continue;}
    if(b.type==="sign"){x+=sig();continue;}
    if(b.type==="termo"){let r=wrun(b.pre,T.rPr);
      if(b.pg)r+=wrun(`${b.pg} (${extenso(b.pg)}) páginas numeradas sequencialmente de 1 a ${b.pg}, incluindo esta, e é encerrado por este termo.`,T.rPr);
      else r+=campo("NUMPAGES",T.rPr)+wrun(" páginas numeradas sequencialmente de 1 a ",T.rPr)+campo("NUMPAGES",T.rPr)+wrun(", incluindo esta, e é encerrado por este termo.",T.rPr);
      x+=`<w:p>${semNs(T.pPr)}${r}</w:p>`+sig();continue;}}
  let doc=await zip.file("word/document.xml").async("string");
  doc=doc.replace(/\{\{NUM\}\}/g,cx.num).replace(/\{\{MES\}\}/g,cx.mes).replace(/\{\{ANO\}\}/g,cx.ano);
  const marca="<w:p><w:r><w:t>{{CORPO}}</w:t></w:r></w:p>";if(!doc.includes(marca))throw new Error("modelo sem marcador de conteúdo");
  doc=doc.replace(marca,()=>x);zip.file("word/document.xml",doc);
  if(media.length){let rels=await zip.file("word/_rels/document.xml.rels").async("string");
    rels=rels.replace("</Relationships>",()=>media.map(m=>`<Relationship Id="${m.rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${m.name.split("/").pop()}"/>`).join("")+"</Relationships>");
    zip.file("word/_rels/document.xml.rels",rels);for(const m of media)zip.file(m.name,m.buf);
    let ct=await zip.file("[Content_Types].xml").async("string");
    for(const e of ["png","jpeg"])if(!new RegExp(`Extension="${e}"`,"i").test(ct))ct=ct.replace(/(<Types[^>]*>)/,`$1<Default Extension="${e}" ContentType="image/${e}"/>`);
    zip.file("[Content_Types].xml",ct);}
  let core=zip.file("docProps/core.xml");if(core){let c=await core.async("string");c=c.replace(/<dc:title>[\s\S]*?<\/dc:title>|<dc:title\/>/,`<dc:title>${xesc(`${cx.num}º RT-${prod} ${cx.mes}/${cx.ano}`)}</dc:title>`);zip.file("docProps/core.xml",c);}
  return await zip.generateAsync({type:"blob",mimeType:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",compression:"DEFLATE",compressionOptions:{level:6}});}

let fontesPdf=false;
async function carregarFontes(){if(fontesPdf)return;const nomes=["LiberationSerif-Regular.ttf","LiberationSerif-Bold.ttf","LiberationSerif-Italic.ttf","LiberationSerif-BoldItalic.ttf","LiberationSans-Bold.ttf","Simbolos.ttf"];
  const bufs=await Promise.all(nomes.map(n=>baixarModelo("fonts/"+n,"buf")));pdfMake.vfs=pdfMake.vfs||{};nomes.forEach((n,i)=>pdfMake.vfs[n]=bytes64(new Uint8Array(bufs[i])));
  pdfMake.fonts={Roboto:{normal:"Roboto-Regular.ttf",bold:"Roboto-Medium.ttf",italics:"Roboto-Italic.ttf",bolditalics:"Roboto-MediumItalic.ttf"},
    Times:{normal:nomes[0],bold:nomes[1],italics:nomes[2],bolditalics:nomes[3]},SansB:{normal:nomes[4],bold:nomes[4],italics:nomes[4],bolditalics:nomes[4]},Sim:{normal:nomes[5],bold:nomes[5],italics:nomes[5],bolditalics:nomes[5]}};fontesPdf=true;}
const blobUrl=b=>new Promise(res=>{const fr=new FileReader();fr.onload=()=>res(fr.result);fr.readAsDataURL(b);});

async function gerarPdfModelo(blocks,imgs){
  const prod=rel.prod;const T=await baixarModelo(`tpl/${prod}.json`,"json");const Q=T.pdf;if(!Q)throw new Error("modelo de PDF ausente");
  progresso("Carregando o modelo do PDF…");await carregarFontes();
  const[cab,rod,...capas]=await Promise.all([`tpl/${prod}_cab.png`,`tpl/${prod}_rod.png`,...Q.capas.map(c=>"tpl/"+c)].map(async u=>blobUrl(await baixarModelo(u,"blob"))));
  const cx=ctxBase(rel);const PW=595.28,PH=841.89;const nc=capas.length;
  const[ml,mt,mr,mb]=Q.mg;const top=Math.max(mt,Q.cabH+10),bottom=Math.max(mb,PH-Q.rodTop+6);const larg=PW-ml-mr;
  const sub=s=>String(s).replace(/\{\{NUM\}\}/g,cx.num).replace(/\{\{MES\}\}/g,cx.mes).replace(/\{\{ANO\}\}/g,cx.ano);
  const caixa=(text,x0,y,w,al,o={})=>({absolutePosition:{x:x0,y},layout:{defaultBorder:false,paddingLeft:()=>0,paddingRight:()=>0,paddingTop:()=>0,paddingBottom:()=>0},table:{widths:[w],body:[[{text,alignment:al,border:[false,false,false,false],...o}]]}});
  const marca=m=>{const t=sub(m.txt);const o={bold:true,fontSize:m.fs,font:m.serif?"Times":"SansB"};
    if(m.al==="right")return caixa(t,m.x1-400,m.y0,400,"right",o);const c=(m.x0+m.x1)/2;return caixa(t,c-250,m.y0,500,"center",o);};
  const numero=(p,n,off=0)=>{const pn=Q.pn;if(!pn)return null;const fs=12;const temG=pn.fmt.includes("Página");const base=pn.y1-(temG?2.6:0);
    return caixa(pn.fmt.replace("{p}",p).replace("{n}",n),pn.x1-300,base-fs*0.891-off,300,"right",{fontSize:fs,font:"Times"});};
  const tabela=b=>{const n=Math.max(...b.rows.map(r=>r.length));const ws=larguras(b,n);const t=ws.reduce((a,x)=>a+x,0);
    const topo=b.topo||[];const lw=b.largo?larg+90:larg;const pad=b.fs&&b.fs<9?2:3.5;const ult=b.rows.length-1;const aj=ajusteTabela(b,n,lw,pad);const sobra=lw-aj.ws.reduce((a,x)=>a+x,0);
    const linhasTopo=topo.map(tx=>Array.from({length:n},(_,j)=>j===0?{text:String(tx),colSpan:n,bold:true,fillColor:"#BFBFBF",alignment:"center",fontSize:aj.fs+1}:{}));
    const corpo=b.rows.map((r,i)=>{const tot=b.ultNeg?i===ult&&i>0:(b.rows.length>2&&i===ult&&r[0]==="");
      return Array.from({length:n},(_,j)=>({text:String(r[j]??""),noWrap:aj.cabe&&i>0,bold:(i===0&&!b.semCab)||tot,fillColor:(i===0&&!b.semCab)?"#D9D9D9":tot&&b.ultNeg?"#F2F2F2":null,alignment:(i===0&&!b.semCab)||(b.centro||[]).includes(j)?"center":(b.num||[]).includes(j)?"right":"left"}));});
    return{table:{headerRows:topo.length+(b.semCab?0:1),dontBreakRows:true,widths:aj.ws.map(w=>Math.max(4,w-pad*2-0.5)),body:[...linhasTopo,...corpo]},
      layout:{hLineWidth:()=>0.5,vLineWidth:()=>0.5,hLineColor:()=>"#000",vLineColor:()=>"#000",paddingTop:()=>1.5,paddingBottom:()=>1.5,paddingLeft:()=>pad,paddingRight:()=>pad},fontSize:aj.fs,lineHeight:1,margin:b.largo?[-45+sobra/2,0,-45,10]:[0,0,0,10]};};
  const grade=b=>{const n=b.n,aj=ajusteGrade(b,larg*(b.frac||1),3.5);
    const body=b.rows.map(r=>{const out=[];for(const c of r){const sp=c.s||1;if(c.v){for(let k=0;k<sp;k++)out.push({});continue;}out.push({text:String(c.t??""),colSpan:sp>1?sp:undefined,rowSpan:c.rs||undefined,noWrap:aj.cabe&&sp<5&&!c.h&&!c.quebra,bold:!!(c.h||c.titulo||c.neg),font:c.sim?"Sim":undefined,color:c.cor?"#"+c.cor:undefined,fillColor:c.titulo?"#BFBFBF":c.h?"#D9D9D9":null,alignment:c.al||(c.h||c.titulo||sp<5?"center":"left")});for(let k=1;k<sp;k++)out.push({});}return out;});
    return{table:{dontBreakRows:true,headerRows:b.cab||0,widths:aj.ws.map(w=>Math.max(4,w-2*(b.pad??3.5)-0.5)),body},
      layout:{hLineWidth:()=>0.5,vLineWidth:()=>0.5,hLineColor:()=>"#000",vLineColor:()=>"#000",paddingTop:()=>1.5,paddingBottom:()=>1.5,paddingLeft:()=>b.pad??3.5,paddingRight:()=>b.pad??3.5},fontSize:aj.fs,lineHeight:1,margin:[0,0,0,10]};};
  const ass=()=>({stack:[{text:"_______________________________________________",margin:[0,40,0,0]},{text:cfg.responsavel,bold:true},{text:cfg.cargo}],alignment:"center",unbreakable:true});
  const montar=pgTotal=>{const content=[];
    capas.forEach((img,i)=>{content.push({stack:[{image:img,width:PW,height:PH,absolutePosition:{x:0,y:0}},...Q.marcas.filter(m=>m.pg===i+1).map(marca),{text:" ",fontSize:1}],pageBreak:i>0?"before":undefined});});
    for(const b of blocks){
      if(b.type==="cover")continue;
      if(b.type==="toc"){content.push({toc:{title:{text:"ÍNDICE",bold:true,alignment:"center",fontSize:12,margin:[0,0,0,14]},numberStyle:{fontSize:11},textStyle:{fontSize:11}},pageBreak:nc?"before":undefined});continue;}
      if(b.type==="h"){content.push({text:`${b.num} ${b.text}`,bold:true,fontSize:12,tocItem:b.level<=3,tocMargin:[b.level===1?0:b.level===2?16:32,3,0,0],tocStyle:b.level===1?{bold:true}:{},margin:[0,b.quebra?0:12,0,10],pageBreak:b.quebra?"before":undefined,headlineLevel:b.level});continue;}
      if(b.type==="p"&&b.neg){content.push({text:b.text,bold:true,margin:[0,10,0,8]});continue;}
      if(b.type==="p"){content.push({text:b.text,alignment:"justify",margin:[0,0,0,8],leadingIndent:35,lineHeight:1.35});continue;}
      if(b.type==="note"){content.push({text:b.text,italics:true,fontSize:9,margin:[0,0,0,10]});continue;}
      if(b.type==="ul"){content.push({ul:b.items,margin:[18,0,0,8],lineHeight:1.25,alignment:"justify"});continue;}
      if(b.type==="cap"){content.push({text:b.text,bold:true,fontSize:10,alignment:"center",margin:[0,6,0,4],headlineLevel:9});continue;}
      /* legenda e tabela inteiras na mesma página */
      if(b.type==="grade"||b.type==="table"){const tb=b.type==="grade"?grade(b):tabela(b);const ant=content[content.length-1];
        if(ant&&ant.headlineLevel===9&&!ant.stack){content.pop();const{headlineLevel,...cp}=ant;content.push(b.longa?{stack:[cp,tb]}:{stack:[cp,tb],unbreakable:true});}else content.push(b.longa?{stack:[tb]}:{stack:[tb],unbreakable:true});continue;}
      if(b.type==="img"){const info=imgs[b.id];if(!info){content.push({text:"[Imagem indisponível: "+b.cap+"]",italics:true});continue;}
        const disp=PH-top-bottom;const[w,hh]=dimImg(b,info,larg,b.foto?(disp-80)/2:b.pagina?disp-40:disp-60);content.push({pageBreak:b.pagina?"before":undefined,stack:[{image:info.url,width:w,height:hh,alignment:"center"},{text:b.cap,bold:true,fontSize:10,alignment:"center",margin:[0,4,0,12]}],unbreakable:true});continue;}
      if(b.type==="sign"){content.push(ass());continue;}
      if(b.type==="termo"){const pg=b.pg||pgTotal;content.push({text:b.pre+(pg?`${pg} (${extenso(pg)}) páginas numeradas sequencialmente de 1 a ${pg}, incluindo esta, e é encerrado por este termo.`:"___ páginas, incluindo esta, e é encerrado por este termo."),alignment:"justify",leadingIndent:35,lineHeight:1.35});content.push(ass());continue;}}
    return content;};
  let total=0;
  const dd=pg=>({pageSize:"A4",pageMargins:[ml,top,mr,bottom],defaultStyle:{font:"Times",fontSize:12},content:montar(pg),
    pageBreakBefore:(node,followingOnPage)=>!!node.headlineLevel&&node.headlineLevel!==1&&followingOnPage.length===0,
    header:page=>page<=nc?null:{image:cab,width:PW,absolutePosition:{x:0,y:0}},
    footer:(page,count)=>{total=count;const off=PH-bottom;const num=numero(page,count,off);return page<=nc?(num?[num]:null):[{image:rod,width:PW,absolutePosition:{x:0,y:Q.rodTop-off}},...(num?[num]:[])];},
    info:{title:`${cx.num}º RT-${prod} ${cx.mes}/${cx.ano}`,author:cfg.sigla}});
  const gerar=def=>new Promise((res,rej)=>{const t=setTimeout(()=>{window.removeEventListener("error",onErr);rej(new Error("o gerador de PDF não respondeu"));},240000);const onErr=e=>{clearTimeout(t);window.removeEventListener("error",onErr);rej(e.error||new Error(e.message));};window.addEventListener("error",onErr);try{window.pdfMake.createPdf(def).getBlob(b=>{clearTimeout(t);window.removeEventListener("error",onErr);res(b);});}catch(e){clearTimeout(t);window.removeEventListener("error",onErr);rej(e);}});
  progresso("Gerando o PDF…");
  if(rel.paginas)return await gerar(dd(null));
  await gerar(dd(null));progresso("Ajustando o termo de encerramento…");
  return await gerar(dd(total));}

/* ============ Cadastro ============ */
function campo(lab,id,val,on,o={}){const i=o.area?autoTA(h("textarea",{id,value:val??"",rows:o.rows||2})):h("input",{type:o.type||"text",id,value:val??"",step:o.step,placeholder:o.ph});
  i.addEventListener("input",()=>on(o.type==="number"?(i.value===""?"":parseFloat(i.value)):i.value));return h("div",{class:"field"},h("label",{class:"lbl",for:id},lab),i);}
function renderCadastro(v){const salvaCfg=()=>salvarDoc("config/supervisao",cfg);
  // Contratos em cartões primeiro; a conferência de fichas em andamento aparece no topo
  if(FICHAS_PREVIA)v.append(secaoContratos(cartaoFichas()));else v.append(secaoContratos(),cartaoFichas());
  // Supervisão
  v.append(h("h2",{style:"font-size:22px"},"Supervisão"),h("p",{class:"hint",style:"margin-top:-8px"},"Dados do consórcio usados na capa, nos índices e nas tabelas de todos os produtos."));
  const sup=h("div",{class:"cb"},
    h("div",{class:"row"},campo("Contrato de supervisão","c-sup",cfg.contratoSup,x=>{cfg.contratoSup=x;salvaCfg();}),campo("Sigla do consórcio","c-sig",cfg.sigla,x=>{cfg.sigla=x;salvaCfg();}),campo("Mês do 1º relatório","c-base",cfg.mesBase,x=>{cfg.mesBase=x;salvaCfg();renderNav();},{type:"month"})),
    campo("Nome completo do consórcio","c-cons",cfg.consorcio,x=>{cfg.consorcio=x;salvaCfg();}),
    h("div",{class:"row"},campo("Responsável que assina","c-resp",cfg.responsavel,x=>{cfg.responsavel=x;salvaCfg();}),campo("Cargo","c-cargo",cfg.cargo,x=>{cfg.cargo=x;salvaCfg();}),campo("Edital","c-ed",cfg.edital,x=>{cfg.edital=x;salvaCfg();})),
    campo("Objeto do contrato (termo de encerramento)","c-obj",cfg.objeto,x=>{cfg.objeto=x;salvaCfg();},{area:true}),
    campo("Cabeçalho da capa (uma linha por linha)","c-org",cfg.orgao,x=>{cfg.orgao=x;salvaCfg();},{area:true,rows:4}),
    campo("Título geral da capa","c-tit",cfg.supTitulo,x=>{cfg.supTitulo=x;salvaCfg();}),
    logoEditor(salvaCfg));
  v.append(h("section",{class:"card"},h("div",{class:"ch"},h("h3",null,"Contrato de supervisão"),h("span",{class:"tag"},`${numRel(cur.ym)}º relatório em ${MESES[ymParts(cur.ym).m-1]}/${ymParts(cur.ym).y}`)),sup));
  // Segmentos
  const segBox=h("div",{class:"cb"});const drawSeg=()=>{segBox.innerHTML="";const segs=cfg.segmentos=cfg.segmentos||[];
    segs.forEach((s,i)=>segBox.append(h("div",{class:"row",style:"align-items:end"},campo("Rodovia",`sg-r-${i}`,s.rodovia,x=>{s.rodovia=x;salvaCfg();}),
      h("div",{style:"flex:3 1 260px"},campo("Trecho",`sg-t-${i}`,s.trecho,x=>{s.trecho=x;salvaCfg();})),campo("Extensão (km)",`sg-e-${i}`,s.ext,x=>{s.ext=x;salvaCfg();totalSeg();},{type:"number",step:"0.01"}),
      h("button",{class:"btn small danger",style:"flex:0 0 auto",onclick:()=>{segs.splice(i,1);salvaCfg();drawSeg();}},"Remover"))));
    const tot=h("div",{class:"hint",id:"segTot"});segBox.append(h("div",{class:"row",style:"align-items:center"},h("div",null,h("button",{class:"btn small",onclick:()=>{segs.push({rodovia:"BR-230/PA",trecho:"",ext:""});salvaCfg();drawSeg();}},"Adicionar segmento")),tot));totalSeg();};
  const totalSeg=()=>{const t=(cfg.segmentos||[]).reduce((a,s)=>a+(parseFloat(s.ext)||0),0);const el=document.getElementById("segTot");if(el)el.textContent="Extensão total (soma): "+fmt2(t)+" km";};
  v.append(h("section",{class:"card"},h("div",{class:"ch"},h("h3",null,"Segmentos da capa"),h("span",{class:"tag"},"soma automática")),segBox));drawSeg();
  // Dados extras da supervisora (RT-06)
  const exBox=h("div",{class:"cb"});const drawEx=()=>{exBox.innerHTML="";const ex=cfg.dadosSup=cfg.dadosSup||[];
    exBox.append(h("p",{class:"hint"},"Linhas extras da tabela “Dados da empresa supervisora” do RT-06 (ex.: CNPJ, endereço, fiscal do contrato)."));
    ex.forEach((x,i)=>exBox.append(h("div",{class:"row",style:"align-items:end"},campo("Item",`ex-k-${i}`,x.k,y=>{x.k=y;salvaCfg();}),h("div",{style:"flex:2 1 240px"},campo("Informação",`ex-v-${i}`,x.v,y=>{x.v=y;salvaCfg();})),h("button",{class:"btn small danger",style:"flex:0 0 auto",onclick:()=>{ex.splice(i,1);salvaCfg();drawEx();}},"Remover"))));
    exBox.append(h("div",null,h("button",{class:"btn small",onclick:()=>{ex.push({k:"",v:""});salvaCfg();drawEx();}},"Adicionar linha")));};drawEx();
  v.append(h("section",{class:"card"},h("div",{class:"ch"},h("h3",null,"Dados da supervisora (RT-06)")),exBox));}
function logoEditor(salvaCfg){const box=h("div",{class:"row",style:"align-items:center"});const draw=()=>{box.innerHTML="";
  box.append(h("span",{class:"lbl",style:"flex:0 0 auto"},"Logotipo da capa"));
  if(cfg.logoId)box.append(imgMostra(cfg.logoId,cfg.logoUrl,{alt:"Logotipo",style:"max-height:48px;flex:0 0 auto;width:auto"}),h("button",{class:"btn small danger",style:"flex:0 0 auto",onclick:()=>{cfg.logoId=null;salvaCfg();draw();}},"Remover"));
  const inp=h("input",{type:"file",accept:"image/*",hidden:true,onchange:async e=>{await enviarImagens(e.target.files,im=>{cfg.logoId=im.id;cfg.logoUrl=im.url;salvaCfg();draw();});}});
  box.append(h("button",{class:"btn small",style:"flex:0 0 auto",onclick:()=>inp.click()},cfg.logoId?"Trocar":"Enviar logotipo"),inp);};draw();return box;}
function extrasEditor(c,salva,oculta){const box=h("details",null);const draw=()=>{box.innerHTML="";const ex=c.extras=c.extras||[];
  box.append(h("summary",{class:"lbl",style:"cursor:pointer"},`Outros dados do contrato (${ex.filter(x=>!oculta?.(x)).length}) – CNPJ, processo${oculta?"":", fiscal"}…`));
  ex.forEach((x,i)=>oculta?.(x)||box.append(h("div",{class:"row",style:"align-items:end;margin-top:8px"},campo("Item",`cx-k-${c.id}-${i}`,x.k,y=>{x.k=y;salva();}),h("div",{style:"flex:2 1 220px"},campo("Informação",`cx-v-${c.id}-${i}`,x.v,y=>{x.v=y;salva();})),h("button",{class:"btn small danger",style:"flex:0 0 auto",onclick:()=>{ex.splice(i,1);salva();draw();box.open=true;}},"Remover"))));
  box.append(h("div",{style:"margin-top:8px"},h("button",{class:"btn small",onclick:()=>{ex.push({k:"",v:""});salva();draw();box.open=true;}},"Adicionar item")));};draw();return box;}
/* ============ Importar fichas contratuais (PDF do SIAC) ============ */
let FICHAS_PREVIA=null;
async function lerFichas(files){const P=await carregarPdfJs();const ok=[],falhas=[];
  for(const f of files){try{const doc=await P.getDocument({data:new Uint8Array(await f.arrayBuffer()),isEvalSupported:false}).promise;const C=[];
      for(let p=1;p<=doc.numPages;p++){const tc=await (await doc.getPage(p)).getTextContent();C.push(...celulasDeItens(tc.items,p));}
      const fi=parseFicha(C);if(fi){fi.arquivo=f.name;fi.lidaEm=new Date().toISOString();ok.push(fi);}else falhas.push(f.name);}catch(e){falhas.push(f.name);}}
  return{ok,falhas};}
const alnum=t=>normT(t).replace(/[^0-9A-Z]/g,"");
const snvDe=t=>(String(t||"").match(/^\s*([0-9]{3}[A-Z]{3}[0-9]{3,4})/)||[])[1]||"";
/* Monta a lista do que muda no cadastro; cada linha pode ser desmarcada antes de aplicar */
function mudancasFicha(fi){const n=numContrato(fi.numero);const ehSup=n===numContrato(cfg.contratoSup);const c=ehSup?null:contratos.find(x=>numContrato(x.numero)===n);
  const itens=[];const add=(k,rot,de,para,fmt,marcar=true)=>{if(para==null||para==="")return;const igual=typeof para==="number"?Number(de)===para:String(de??"").trim()===String(para).trim();
    if(!igual)itens.push({k,rot,de:de==null||de===""?"":(fmt?fmt(de):String(de)),para:fmt?fmt(para):String(para),valor:para,marcado:marcar||de==null||de===""});};
  const extras=[["CNPJ",fi.cnpj],["Edital nº",fi.edital],["Nº do Processo Administrativo",fi.processo],["Data Base",fi.dataBase?fmtDB(fi.dataBase):""],["Fiscal do Contrato",fi.fiscal],["Data de Assinatura do Contrato",fmtData(fi.assinatura)]];
  const lista=ehSup?(cfg.dadosSup||[]):((c&&c.extras)||[]);
  const exAdd=()=>{for(const[k,v]of extras){const e=lista.find(x=>normT(x.k)===normT(k));add("x:"+k,k,e?e.v:"",v);}};
  if(ehSup){exAdd();return{tipo:"sup",fi,itens,titulo:`${fi.numero} · supervisão`};}
  const segs=[...(fi.segs||[])].sort((a,b)=>a.kmIni-b.kmIni);const s0=segs[0],sN=segs.reduce((a,x)=>!a||x.kmFim>a.kmFim?x:a,null);const base=c||{};
  if(!c||alnum(c.empresa)!==alnum(fi.empresa))add("empresa","Empresa",base.empresa,fi.empresa,null,false);
  if(s0)add("rodovia","Rodovia",base.rodovia,`${s0.via}/${uf2(s0.uf)}`,null,false);
  /* km e SNV do cadastro seguem a referência usada nos relatórios; só vêm marcados quando estão vazios */
  if(s0){add("kmIni","km inicial",base.kmIni,s0.kmIni,fmt2,false);add("kmFim","km final",base.kmFim,sN.kmFim,fmt2,false);add("snvIni","SNV inicial",base.snvIni,snvDe(s0.pnvIni),null,false);add("snvFim","SNV final",base.snvFim,snvDe(sN.pnvFim),null,false);}
  add("inicio","Data de início (serviços)",base.inicio,fi.iniServ,fmtData);add("termino","Data de término (serviços, com aditivos)",base.termino,fi.fimServ,fmtData);
  add("valorPI","Valor PI vigente (R$)",base.valorPI,fi.piVigente,fmtR);add("valorR","Reajuste (R$)",base.valorR,fi.reaj,fmtR);exAdd();
  return{tipo:c?"contrato":"novo",c,fi,itens,titulo:`${fi.numero} · ${(c&&c.empresa)||fi.empresa}`,incluir:!!c};}
function aplicarFichas(){const P=FICHAS_PREVIA;if(!P)return;let nC=0,nN=0;
  for(const g of P.grupos){if(g.tipo==="novo"&&!g.incluir)continue;const fi=g.fi;
    if(g.tipo==="sup"){const ex=cfg.dadosSup=cfg.dadosSup||[];for(const it of g.itens)if(it.marcado){const k=it.k.slice(2);const e=ex.find(x=>normT(x.k)===normT(k));if(e)e.v=it.valor;else ex.push({k,v:it.valor});}
      cfg.fichaSup=fi;salvarDoc("config/supervisao",cfg);nC++;continue;}
    let c=g.c;if(!c){c={id:idDe(fi.numero),numero:fi.numero,empresa:fi.empresa,rodovia:"BR-230/PA",produtos:["01"]};contratos.push(c);nN++;}else nC++;
    for(const it of g.itens){if(!it.marcado)continue;if(it.k.startsWith("x:")){const k=it.k.slice(2);const ex=c.extras=c.extras||[];const e=ex.find(x=>normT(x.k)===normT(k));if(e)e.v=it.valor;else ex.push({k,v:it.valor});}else c[it.k]=it.valor;}
    if(c.ficha&&String(c.ficha.fiscalSubst||"")!==String(fi.fiscalSubst||""))delete c.fiscalSubst;
    c.ficha=fi;const{id,...dados}=c;salvarDoc("contratos/"+c.id,dados);}
  FICHAS_PREVIA=null;toast(`Fichas aplicadas: ${nC} atualizada(s)`+(nN?`, ${nN} contrato(s) novo(s) no cadastro (marque os produtos em que aparecem)`:"")+".");render();}
function cartaoFichas(){const card=h("section",{class:"card"});const P=FICHAS_PREVIA;
  const inp=h("input",{type:"file",accept:".pdf,application/pdf",multiple:true,hidden:true,onchange:async e=>{const fs=[...e.target.files];e.target.value="";if(!fs.length)return;
    progresso("Lendo as fichas…");let r;try{r=await lerFichas(fs);}catch(err){progresso(null);toast("Não foi possível ler os PDFs: "+(err.message||err));return;}progresso(null);
    if(!r.ok.length){toast("Nenhuma ficha contratual reconhecida nos arquivos.");return;}
    /* duas fichas do mesmo contrato: vale a emitida por último */
    const vistos={};for(const fi of r.ok){const n=numContrato(fi.numero);if(!vistos[n]||String(fi.emitidaEm||"")>=String(vistos[n].emitidaEm||""))vistos[n]=fi;}
    FICHAS_PREVIA={grupos:Object.values(vistos).map(mudancasFicha),falhas:r.falhas};render();}});
  const fichas=[fichaSup(),...contratos.map(c=>c.ficha)].filter(Boolean);
  card.append(h("div",{class:"ch"},h("h3",null,"Fichas contratuais (SIAC)"),h("span",{class:"tag"},fichas.length?`${fichas.length} ficha(s) guardada(s)`:"nenhuma importada")));
  const cb=h("div",{class:"cb"},h("p",{class:"hint",style:"margin:0"},"Envie os PDFs “Ficha Contratual” do SIAC (um por contrato, pode ser vários de uma vez). O elaborador mostra o que muda no cadastro antes de aplicar e usa a ficha no quadro de informações administrativas do RT-01: processo, vigência e serviços com aditivos, fiscal, data-base, PI vigente, reajuste, trecho e extensão."),
    h("div",null,h("span",{style:"display:inline-flex"},h("button",{class:"btn small"+(P?"":" primary"),onclick:()=>inp.click()},P?"Escolher outras fichas":"Importar fichas (PDF)"),inp)));
  if(P){if(P.falhas.length)cb.append(h("p",{class:"hint",style:"margin:0;color:var(--warn)"},"Não reconhecidas como ficha: "+P.falhas.join(", ")));
    for(const g of P.grupos){const box=h("div",{class:"comum"});
      const head=h("div",{class:"comum-t"},h("b",null,g.titulo),h("span",{class:"hint"},g.tipo==="sup"?"Contrato de supervisão: atualiza os dados da supervisora e o quadro do controle administrativo.":g.tipo==="novo"?"Este contrato não está no cadastro.":g.itens.length?`${g.itens.length} campo(s) diferente(s) do cadastro.`:"Cadastro já igual à ficha. A ficha fica guardada para o quadro de informações administrativas."));
      box.append(head);
      if(g.tipo==="novo")box.append(h("label",{class:"chip",style:"align-self:flex-start"},h("input",{type:"checkbox",checked:g.incluir,onchange:e=>{g.incluir=e.target.checked;}}),"Adicionar ao cadastro"));
      if(g.itens.length)box.append(h("div",{class:"tblwrap"},h("table",{class:"t"},h("thead",null,h("tr",null,["","Campo","No cadastro","Na ficha"].map(x=>h("th",null,x)))),
        h("tbody",null,g.itens.map(it=>h("tr",null,h("td",null,h("input",{type:"checkbox",checked:it.marcado,onchange:e=>{it.marcado=e.target.checked;}})),h("td",null,it.rot),h("td",null,it.de||"—"),h("td",null,h("b",null,it.para))))))));
      cb.append(box);}
    cb.append(h("div",{class:"row",style:"gap:8px;justify-content:flex-end"},h("button",{class:"btn small",style:"flex:0 0 auto",onclick:()=>{FICHAS_PREVIA=null;render();}},"Cancelar"),h("button",{class:"btn small primary",style:"flex:0 0 auto",onclick:aplicarFichas},"Aplicar no cadastro")));}
  card.append(cb);return card;}
/* ============ Importar planilhas financeiras ============ */
function botaoImportarFin(rotulo,depois,modo="fin"){const inp=h("input",{type:"file",accept:".xlsx,.xlsm,.xls",multiple:true,hidden:true,onchange:async e=>{const fs=[...e.target.files];e.target.value="";if(fs.length)await importarFin(fs,modo);depois&&depois();}});
  return h("span",{style:"display:inline-flex"},h("button",{class:"btn small",onclick:()=>inp.click()},rotulo),inp);}
async function importarFin(files,modo="fin"){progresso("Lendo as planilhas…");let res;const ck=modo==="ck",bol=modo==="bol";
  try{res=await lerPlanilhasFin(files,modo);}catch(e){progresso(null);toast("Não foi possível ler a planilha: "+(e.message||e));return;}
  progresso(null);const nums=Object.keys(res.itens);if(!nums.length){toast(bol?"Nenhum boletim de desempenho foi reconhecido na primeira aba das planilhas. Confira se a primeira aba é a “Boletim - Resumo”, com o número do contrato em “Contrato:”.":ck?"Nenhuma aba de ficha de avaliação técnica ou de check list (geral, drenagem, ambiental) foi reconhecida.":"Nenhuma aba de HM, acompanhamento financeiro, EMP, informações administrativas (CC) ou quadro de equipe e equipamentos foi reconhecida.");return;}
  const ym=cur.ym;const atual=FIN[ym]||finPara(ym)||{itens:{},arquivos:[]};const itens=JSON.parse(JSON.stringify(atual.itens||{}));
  /* Junta por tipo: um arquivo só com as abas CC não apaga o HM já importado, e abas ocultas (cópias antigas) não substituem as visíveis */
  for(const n of nums){const nv=res.itens[n],o=itens[n];if(!o){itens[n]=nv;continue;}o.fonteT=o.fonteT||{};o.oculto=o.oculto||{};
    for(const k of ["fin","emp","cc","equipe","equip",...CK_TIPOS,"bol"]){if(nv[k]==null)continue;if(o[k]!=null&&nv.oculto[k]&&!o.oculto[k])continue;
      o[k]=nv[k];o.oculto[k]=nv.oculto[k];o.fonteT[k]=nv.fonteT[k];if(k==="emp")o.empTitulo=nv.empTitulo;if(k==="fin"&&nv.titulo)o.titulo=nv.titulo;}
    if(!o.titulo)o.titulo=nv.titulo;o.fontes=Object.values(o.fonteT).flat();if(!o.fontes.length)o.fontes=nv.fontes;}
  const agora=new Date().toISOString();
  const doc={...atual,ym,itens,...(bol?{bolImportadoEm:agora,arquivosBol:[...new Set([...(atual.arquivosBol||[]),...res.arquivos])]}:ck?{ckImportadoEm:agora,arquivosCk:[...new Set([...(atual.arquivosCk||[]),...res.arquivos])]}:{importadoEm:agora,arquivos:[...new Set([...(atual.arquivos||[]),...res.arquivos])]})};
  FIN[ym]=doc;salvarDoc("financeiro/"+ym,doc);
  const conhecidos=new Set([numContrato(cfg.contratoSup),...contratos.map(c=>numContrato(c.numero))]);const fora=nums.filter(n=>!conhecidos.has(n));
  const qd=nums.filter(n=>res.itens[n].equipe||res.itens[n].equip);
  if(bol){toast(`Boletim de desempenho de ${nums.length} contrato(s) importado(s) para ${perDe(ym)}: ${nums.join(", ")}.`+(fora.length?` Fora do cadastro: ${fora.join(", ")}.`:"")+(res.semNum.length?` Sem boletim na primeira aba (ignorados): ${res.semNum.join(", ")}.`:""));return;}
  toast(ck?`Avaliações e check lists de ${nums.length} contrato(s) importados para ${perDe(ym)}: ${nums.join(", ")}.`+(fora.length?` Fora do cadastro: ${fora.join(", ")}.`:""):`${nums.length} contrato(s) importado(s) para ${perDe(ym)}.`+(qd.length?` Quadros de equipe/equipamentos: ${qd.join(", ")}.`:"")+(fora.length?` Fora do cadastro: ${fora.join(", ")}.`:"")+(res.semNum.length?` Abas de quadro sem número de contrato no nome (ignoradas): ${res.semNum.join(", ")}.`:""));}
/* ============ Importar relatórios semanais da U.L. (PDF): serviços executados e fotos por contrato ============ */
/* Posição de cada imagem desenhada na página, em pontos do PDF (acompanha as transformações do conteúdo) */
function imagensPdf(P,ops,vp){const O=P.OPS;const mul=(a,b)=>[a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];
  let m=[1,0,0,1,0,0];const pilha=[],out=[];
  ops.fnArray.forEach((fn,i)=>{const a=ops.argsArray[i];
    if(fn===O.save)pilha.push(m);else if(fn===O.restore){if(pilha.length)m=pilha.pop();}else if(fn===O.transform)m=mul(m,a);
    else if(fn===O.paintFormXObjectBegin){pilha.push(m);if(a&&a[0])m=mul(m,a[0]);}else if(fn===O.paintFormXObjectEnd){if(pilha.length)m=pilha.pop();}
    else if(fn===O.paintImageXObject||fn===O.paintInlineImageXObject||fn===O.paintJpegXObject){const ps=[[0,0],[1,0],[0,1],[1,1]].map(([x,y])=>vp.convertToViewportPoint(m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]));
      const xs=ps.map(q=>q[0]),ys=ps.map(q=>q[1]);out.push({x:Math.min(...xs),y:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys)});}});
  return out;}
/* Junta itens de uma mesma linha: só põe espaço onde há vão de verdade (o PDF costuma partir "02 00" "310" "/20" "23") */
function juntaPdf(c){let t="",fim=null;for(const it of [...c].sort((a,b)=>a.x-b.x)){if(fim!==null&&it.x-fim>Math.max(1.5,it.h*0.2))t+=" ";t+=it.s;fim=it.x+it.w;}return t.replace(/\s+/g," ").trim();}
/* Linhas de texto da página, de cima para baixo */
function linhasPdf(its){const ls=[];for(const it of [...its].sort((a,b)=>a.y-b.y||a.x-b.x)){const l=ls.find(l=>Math.abs(l.y-it.y)<3);if(l)l.c.push(it);else ls.push({y:it.y,c:[it]});}
  return ls.map(l=>juntaPdf(l.c));}
/* fotosDe: contratos (número) de que as fotos devem ser recortadas; os serviços vêm de todos */
async function lerSemanais(files,fotosDe,ym,aviso){const P=await carregarPdfJs();const semanas=[],falhas=[];const RX_PER=/(\d{2})\s*\/\s*(\d{2})\s*\/\s*(\d{4})\s*(?:a|à|A|À|-)\s*(\d{2})\s*\/\s*(\d{2})\s*\/\s*(\d{4})/;
  for(const f of files){let doc=null;try{doc=await P.getDocument({data:new Uint8Array(await f.arrayBuffer()),isEvalSupported:false}).promise;let per=null;const cs={};const de=n=>cs[n]=cs[n]||{servicos:[],fotos:[]};
      let cab=null,lendo=false,fimSv=false;/* contrato do último cabeçalho "LOTE … CONTRATO Nº"; a lista pode continuar na página seguinte */
      for(let p=1;p<=doc.numPages&&!fimSv;p++){aviso&&aviso(f.name,p,doc.numPages);const pg=await doc.getPage(p);const v1=pg.getViewport({scale:1});const its=itensPdf(await pg.getTextContent(),v1);
        const ls=linhasPdf(its);const txt=ls.join(" "),N=normT(txt);per=per||(p<=2?txt.replace(/(\d)\s+(?=\d)/g,"$1").match(RX_PER):null);
        if(/RELATORIO FOTOGRAFICO/.test(N)&&/CONTRATO\s*:/.test(N)){lendo=false;const num=numContrato(txt.slice(txt.search(/Contrato\s*:/i)));
          if(num&&fotosDe.has(num)&&per&&[per[3]+"-"+per[2],per[6]+"-"+per[5]].includes(ym)){const ims=imagensPdf(P,await pg.getOperatorList(),v1).filter(m=>m.w>130&&m.h>90&&m.w<v1.width*0.9).sort((a,b)=>Math.abs(a.y-b.y)>20?a.y-b.y:a.x-b.x);
            if(ims.length){const sc=3;const v=pg.getViewport({scale:sc});const cv=document.createElement("canvas");cv.width=Math.round(v.width);cv.height=Math.round(v.height);const g=cv.getContext("2d");g.fillStyle="#fff";g.fillRect(0,0,cv.width,cv.height);
              await pg.render({canvasContext:g,viewport:v}).promise;const ds=its.filter(x=>/^DESCRICAO/.test(normT(x.s)));
              for(const m of ims){const cx=m.x+m.w/2;const perto=ds.filter(x=>x.y>m.y+m.h-4&&x.y<m.y+m.h+140);const y0=Math.min(...perto.map(x=>x.y));
                /* cada legenda vai do seu "Descrição:" até o próximo da mesma linha; vale a que estiver centrada sob a foto */
                const lin=perto.filter(x=>Math.abs(x.y-y0)<3).sort((a,b)=>a.x-b.x);const segs=lin.map((d,k)=>{const c=its.filter(x=>Math.abs(x.y-d.y)<3&&x.x>=d.x-1&&(k+1>=lin.length||x.x<lin[k+1].x-1));const ult=c.reduce((a,x)=>Math.max(a,x.x+x.w),d.x);return{c,meio:(d.x+ult)/2};});
                const sg=segs.sort((a,b)=>Math.abs(a.meio-cx)-Math.abs(b.meio-cx))[0];
                const leg=sg&&Math.abs(sg.meio-cx)<m.w/2?juntaPdf(sg.c).replace(/^Descri[cç][aã]o\s*:?\s*/i,"").replace(/\s+([.,;])/g,"$1").replace(/[.;]\s*$/,"").trim():"";
                const o=document.createElement("canvas");o.width=Math.round(m.w*sc);o.height=Math.round(m.h*sc);o.getContext("2d").drawImage(cv,Math.round(m.x*sc),Math.round(m.y*sc),o.width,o.height,0,0,o.width,o.height);
                de(num).fotos.push({blob:await new Promise(r=>o.toBlob(r,"image/jpeg",0.85)),w:o.width,h:o.height,legenda:leg?leg.charAt(0).toUpperCase()+leg.slice(1):""});}}}
          pg.cleanup();continue;}
        for(let k=0;k<ls.length;k++){const l=ls[k],n=normT(l);
          if(/^PLANEJAMENTO DA PROXIMA SEMANA/.test(n)){fimSv=true;break;}
          if(/CONTRATO\s*N\s*[º°O.]/.test(n)){cab=numContrato(l.slice(l.search(/CONTRATO\s*N/i))+" "+(ls[k+1]||""));lendo=false;if(cab)de(cab);continue;}
          if(/^SERVICOS EXECUTADOS\s*:?$/.test(n)){lendo=!!cab;continue;}
          if(!lendo)continue;
          if(/^LOTE\b/.test(n)){lendo=false;continue;}
          const novo=/^[•●▪\-–]/.test(l);const t=l.replace(/^[•●▪\-–]\s*/,"").trim();if(!t)continue;const sv=de(cab).servicos;
          if(novo||!sv.length||/[;.]$/.test(sv[sv.length-1]))sv.push(t);else sv[sv.length-1]+=" "+t;}
        pg.cleanup();}
      for(const n in cs){const vistos=new Set();cs[n].servicos=cs[n].servicos.map(t=>t.replace(/\s+([.,;])/g,"$1").replace(/[;.]\s*$/,"").trim()).filter(t=>{const k=normT(t);if(!t||/^SEM ATIVIDADE/.test(k)||vistos.has(k))return false;vistos.add(k);return true;});}
      if(!per||!Object.keys(cs).length){falhas.push(f.name);continue;}
      semanas.push({ini:`${per[3]}-${per[2]}-${per[1]}`,fim:`${per[6]}-${per[5]}-${per[4]}`,arquivo:f.name,contratos:cs});}
    catch(e){console.warn(e);falhas.push(f.name);}finally{if(doc)await doc.destroy();}}
  return{semanas,falhas};}
function botaoImportarSem(rotulo,depois){const inp=h("input",{type:"file",accept:".pdf,application/pdf",multiple:true,hidden:true,onchange:async e=>{const fs=[...e.target.files];e.target.value="";if(fs.length)await importarSemanais(fs);depois&&depois();}});
  return h("span",{style:"display:inline-flex"},h("button",{class:"btn small",onclick:()=>inp.click()},rotulo),inp);}
async function importarSemanais(files){const ym=rel.ym;const marc=incluidos(rel).filter(c=>semSei(rel,c.id));const fotosDe=new Set(ASSETS?marc.map(c=>numContrato(c.numero)):[]);
  const conhecidos=new Set(contratos.map(c=>numContrato(c.numero)));progresso("Lendo os relatórios semanais…");let res;
  try{res=await lerSemanais(files,fotosDe,ym,(nome,p,t)=>progresso(`Lendo ${nome}: página ${p} de ${t}…`));}catch(e){progresso(null);toast("Não foi possível ler o PDF: "+(e.message||e));return;}
  if(!res.semanas.length){progresso(null);toast("Nenhum relatório semanal foi reconhecido. O PDF precisa ter o período da semana na capa e as páginas “Serviços executados” de cada contrato.");return;}
  const atual=FIN[ym]||finPara(ym)||{itens:{},arquivos:[]};const itens=JSON.parse(JSON.stringify(atual.itens||{}));let nF=0;const fora=[];
  try{for(const w of res.semanas){if(![w.ini,w.fim].some(d=>d.slice(0,7)===ym))fora.push(w.arquivo);
      for(const n in w.contratos){if(!conhecidos.has(n))continue;const cw=w.contratos[n];const o=itens[n]=itens[n]||{titulo:"",fonteT:{},oculto:{},fontes:[]};o.sem=o.sem||{};
        o.sem[w.ini]={ini:w.ini,fim:w.fim,arquivo:w.arquivo,servicos:cw.servicos};if(!cw.fotos.length)continue;const novas=[];
        for(const f of cw.fotos){progresso(`Guardando as fotos do contrato ${n} (${++nF})…`);const up=await ASSETS.upload(f.blob,{type:"image/jpeg"});novas.push({id:up.id,url:up.url||"",w:f.w,h:f.h,legenda:f.legenda,tipo:"Figura",sem:w.ini});}
        /* as fotos entram na seção de fotos do contrato; reimportar a mesma semana troca as dela e mantém as demais */
        for(const c of marc.filter(c=>numContrato(c.numero)===n)){const sc=sv(c.id,"fotos",true);sc.imagens=(sc.imagens||[]).filter(im=>im.sem!==w.ini).concat(novas).sort((a,b)=>String(a.sem||"").localeCompare(String(b.sem||"")));}}}}
  catch(e){progresso(null);toast("Não foi possível guardar as fotos: "+(e.code||e.message||e));return;}
  progresso(null);const doc={...atual,ym,itens,semImportadoEm:new Date().toISOString()};FIN[ym]=doc;salvarDoc("financeiro/"+ym,doc);if(nF)changed();
  toast(`${res.semanas.length} relatório(s) semanal(is) importado(s): ${res.semanas.map(w=>fmtData(w.ini).slice(0,5)+" a "+fmtData(w.fim).slice(0,5)).join("; ")}. ${nF} foto(s) trazida(s) para ${marc.length} contrato(s) marcado(s).`+(fora.length?` Fora de ${perDe(ym)} (não entram neste relatório): ${fora.join(", ")}.`:"")+(!ASSETS?" As fotos não foram guardadas (envio de imagens indisponível).":"")+(res.falhas.length?` Não reconhecidos: ${res.falhas.join(", ")}.`:""));}
/* ============ Importar medições (PDF): curva S e controle pluviométrico do RT-02 ============ */
function botaoImportarMed(rotulo,depois){const inp=h("input",{type:"file",accept:".pdf,application/pdf",multiple:true,hidden:true,onchange:async e=>{const fs=[...e.target.files];e.target.value="";if(fs.length)await importarMedicoes(fs);depois&&depois();}});
  return h("span",{style:"display:inline-flex"},h("button",{class:"btn small",onclick:()=>inp.click()},rotulo),inp);}
async function importarMedicoes(files){progresso("Lendo as medições…");let res;
  try{res=await lerMedicoes(files,(nome,p,t)=>progresso(`Lendo ${nome}: página ${p} de ${t}…`));}catch(e){progresso(null);toast("Não foi possível ler o PDF: "+(e.message||e));return;}
  const nums=Object.keys(res.itens);if(!nums.length){progresso(null);toast("Nenhuma página de curva S ou de pluviômetro foi reconhecida nos PDFs. O PDF precisa ter texto (não pode ser digitalizado como imagem).");return;}
  const ym=cur.ym;const atual=FIN[ym]||finPara(ym)||{itens:{},arquivos:[]};const itens=JSON.parse(JSON.stringify(atual.itens||{}));const semImg=[];
  try{for(const n of nums){const nv=res.itens[n];const o=itens[n]=itens[n]||{titulo:"",fonteT:{},oculto:{},fontes:[]};
      if(nv.pluv)o.pluv=nv.pluv.d;
      if(nv.curva){if(!ASSETS){semImg.push(n);continue;}progresso(`Guardando a curva S do contrato ${n}…`);const up=await ASSETS.upload(nv.curva.blob,{type:"image/jpeg"});o.curva={...nv.curva.d,id:up.id,url:up.url||""};}}}
  catch(e){progresso(null);toast("Não foi possível guardar a imagem da curva S: "+(e.code||e.message||e));return;}
  progresso(null);const doc={...atual,ym,itens,medImportadoEm:new Date().toISOString(),arquivosMed:[...new Set([...(atual.arquivosMed||[]),...files.map(f=>f.name)])]};
  FIN[ym]=doc;salvarDoc("financeiro/"+ym,doc);
  const conhecidos=new Set(contratos.map(c=>numContrato(c.numero)));const fora=nums.filter(n=>!conhecidos.has(n));
  const semC=nums.filter(n=>!res.itens[n].curva),semP=nums.filter(n=>!res.itens[n].pluv);const outroMes=nums.filter(n=>["curva","pluv"].some(k=>res.itens[n][k]&&res.itens[n][k].d.ym&&res.itens[n][k].d.ym!==ym));
  toast(`Medições de ${nums.length} contrato(s) importadas para ${perDe(ym)}: ${nums.join(", ")}.`+(semC.length?` Sem curva S: ${semC.join(", ")}.`:"")+(semP.length?` Sem pluviômetro: ${semP.join(", ")}.`:"")+(outroMes.length?` De outro mês: ${outroMes.join(", ")}.`:"")+(semImg.length?" A imagem da curva S não foi guardada (envio de imagens indisponível).":"")+(fora.length?` Fora do cadastro: ${fora.join(", ")}.`:"")+(res.falhas.length?` Não reconhecidos: ${res.falhas.join(", ")}.`:""));}
function dataHora(iso){try{return new Date(iso).toLocaleString("pt-BR",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"});}catch(e){return "";}}
function previaFin(it,ym,quantas){const rows=(it.fin||[]).filter(x=>x.ym<=ym).slice(-quantas);if(!rows.length)return null;
  return h("div",{class:"tblwrap"},h("table",{class:"t"},h("thead",null,h("tr",null,["Med.","Período","Executado (PI)","Reajuste","Total","Total acumulado"].map(x=>h("th",null,x)))),
    h("tbody",null,rows.map(x=>h("tr",null,h("td",null,String(x.med)),h("td",null,perDe(x.ym)),...[x.exe,x.rm,x.tot,x.totAc].map(n=>h("td",{class:"num"},fmtR(n))))))));}
function gradeHTML(b){return h("div",{class:"tblwrap"},h("table",{class:"t grade"},h("tbody",null,b.rows.map(r=>h("tr",null,r.filter(x=>!x.v).map(x=>h(x.h||x.titulo?"th":"td",{colspan:x.s||1,rowspan:x.rs||null,style:x.titulo?"text-align:center;background:var(--soft,#eef2ec)":x.h?"":"white-space:pre-line"+(x.cor?`;color:#${x.cor}`:"")+(x.al?`;text-align:${x.al}`:"")},x.t)))))));}
function editorFin(scope,s,cx){const box=h("div",{class:"comum"});const draw=()=>{box.innerHTML="";const v=sv(scope,s.k,false);
  const cstr=finSup(s)?cfg.contratoSup:cx.contrato;const F=finPara(rel.ym);const it=finItem(rel.ym,numContrato(cstr));const ehCC=s.fin.startsWith("cc");
  const imp=botaoImportarFin(F?"Importar de novo":"Importar planilha financeira",()=>render());
  if(s.fin==="ck"){const tem=CK_TIPOS.filter(t=>it&&it[t]);
    box.append(h("div",{class:"comum-t"},h("b",null,"Ficha de avaliação e check lists (planilhas)"),h("span",{class:"hint"},tem.length?`Da importação de ${dataHora(F.ckImportadoEm||F.importadoEm)}: ${tem.map(t=>CK_NOME[t]).join(", ")}. As tabelas entram sozinhas, na ordem do relatório, com os meses até ${perDe(rel.ym)}.`+(tem.length<4?` Falta: ${CK_TIPOS.filter(t=>!tem.includes(t)).map(t=>CK_NOME[t]).join(", ")} (use uma imagem se precisar).`:""):`Importe as planilhas do mês (ficha de avaliação técnica, check list geral, de drenagem e ambiental): as tabelas do contrato ${cstr} entram sozinhas no relatório. Pode ser tudo de uma vez.`)));
    if(v.semFin){box.append(h("div",{class:"row",style:"align-items:center"},h("span",{class:"hint"},"Este relatório não usa as planilhas nesta seção."),h("button",{class:"btn small link",style:"flex:0 0 auto",onclick:()=>{delete sv(scope,s.k,true).semFin;changed();draw();}},"Voltar a usar")));return;}
    for(const g of gradesP02(it,rel.ym)){const sem=ckSemMes(it[g.tipo],g.tipo,rel.ym);const det=h("details",null,h("summary",null,g.leg+(sem?` – sem notas de ${perDe(rel.ym)}`:"")));
      det.append(...g.grades.map(gradeHTML));box.append(det);}
    box.append(h("div",{class:"row",style:"gap:8px;align-items:center"},h("div",{style:"flex:0 0 auto"},botaoImportarFin(tem.length?"Importar de novo":"Importar avaliações e check lists",()=>render(),"ck")),tem.length?h("button",{class:"btn small link",style:"flex:0 0 auto",onclick:()=>{sv(scope,s.k,true).semFin=true;changed();draw();}},"Não usar neste relatório"):null));return;}
  if(s.fin==="curva"||s.fin==="pluv"){const ehC=s.fin==="curva";const d=it&&it[s.fin];const de=d?`${d.med?d.med+"ª medição, ":""}${d.ym?perDe(d.ym):"mês não identificado"} (${d.arquivo}, pág. ${d.pagina})`:"";
    box.append(h("div",{class:"comum-t"},h("b",null,ehC?"Curva S (PDF da medição)":"Controle pluviométrico (PDF da medição)"),h("span",{class:"hint"},d?`Da importação de ${dataHora(F.medImportadoEm)}: ${de}. ${ehC?"A figura":"A tabela"} entra antes das imagens desta seção.`:`Importe o PDF da medição do contrato ${cstr}: ${ehC?"a página da curva S entra como figura":"o quadro do pluviômetro vira a tabela"} desta seção.`)));
    if(d&&d.ym&&d.ym!==rel.ym)box.append(h("p",{class:"hint",style:"margin:0;color:var(--warn)"},`Atenção: esta medição é de ${perDe(d.ym)} e o relatório é de ${perDe(rel.ym)}.`));
    if(v.semFin){box.append(h("div",{class:"row",style:"align-items:center"},h("span",{class:"hint"},"Este relatório não usa a medição nesta seção."),h("button",{class:"btn small link",style:"flex:0 0 auto",onclick:()=>{delete sv(scope,s.k,true).semFin;changed();draw();}},"Voltar a usar")));return;}
    if(d){const det=h("details",null,h("summary",null,ehC?"Ver a figura":"Ver a tabela"));
      if(ehC)det.append(imgMostra(d.id,d.url,{alt:"Curva S",style:"max-width:100%;height:auto;border:1px solid var(--line);border-radius:6px"}));else det.append(...gradePluvio(d).map(gradeHTML));box.append(det);}
    box.append(h("div",{class:"row",style:"gap:8px;align-items:center"},h("div",{style:"flex:0 0 auto"},botaoImportarMed(d?"Importar de novo":"Importar medição (PDF)",()=>render())),d?h("button",{class:"btn small link",style:"flex:0 0 auto",onclick:()=>{sv(scope,s.k,true).semFin=true;changed();draw();}},"Não usar neste relatório"):null));return;}
  if(s.fin==="bol"){const d=it&&it.bol;
    box.append(h("div",{class:"comum-t"},h("b",null,"Boletim de desempenho (planilha)"),h("span",{class:"hint"},d?`Da importação de ${dataHora(F.bolImportadoEm||F.importadoEm)}: ${d.linhas.length} segmento(s), km ${fmtKm(d.kmIni)} a ${fmtKm(d.kmFim)}. A tabela entra antes das imagens desta seção.`:`Importe a planilha do boletim de desempenho do contrato ${cstr}: só a primeira aba (“Boletim - Resumo”) é usada e a tabela entra sozinha no relatório.`)));
    if(v.semFin){box.append(h("div",{class:"row",style:"align-items:center"},h("span",{class:"hint"},"Este relatório não usa a planilha nesta seção."),h("button",{class:"btn small link",style:"flex:0 0 auto",onclick:()=>{delete sv(scope,s.k,true).semFin;changed();draw();}},"Voltar a usar")));return;}
    if(d){const det=h("details",null,h("summary",null,"Ver a tabela"));det.append(gradeHTML(gradeBoletim(d)));box.append(det);}
    box.append(h("div",{class:"row",style:"gap:8px;align-items:center"},h("div",{style:"flex:0 0 auto"},botaoImportarFin(d?"Importar de novo":"Importar boletim de desempenho",()=>render(),"bol")),d?h("button",{class:"btn small link",style:"flex:0 0 auto",onclick:()=>{sv(scope,s.k,true).semFin=true;changed();draw();}},"Não usar neste relatório"):null));return;}
  if(s.fin.startsWith("eq")){const tem=it&&(it.equipe||it.equip);
    box.append(h("div",{class:"comum-t"},h("b",null,"Quadros de equipe e equipamentos (planilha)"),h("span",{class:"hint"},tem?`Da planilha importada em ${dataHora(F.importadoEm)}: ${it.equipe?it.equipe.rows.length+" pessoa(s)":"sem quadro de equipe"} e ${it.equip?it.equip.rows.length+" equipamento(s)":"sem quadro de equipamentos"}. As tabelas entram antes das imagens desta seção.`:`Importe a planilha de quadros de equipe e equipamentos (em Áreas comuns ou aqui): os quadros do contrato ${cstr} entram sozinhos no relatório.`)));
    if(v.semFin){box.append(h("div",{class:"row",style:"align-items:center"},h("span",{class:"hint"},"Este relatório não usa a planilha nesta seção."),h("button",{class:"btn small link",style:"flex:0 0 auto",onclick:()=>{delete sv(scope,s.k,true).semFin;changed();draw();}},"Voltar a usar")));return;}
    for(const q of [it&&it.equipe,it&&it.equip])if(q&&q.rows.length)box.append(h("div",{class:"tblwrap"},h("table",{class:"t"},h("thead",null,h("tr",null,q.cab.map(x=>h("th",null,x)))),h("tbody",null,q.rows.slice(0,6).map(r=>h("tr",null,r.map(x=>h("td",null,x)))),q.rows.length>6?h("tr",null,h("td",{colspan:q.cab.length,class:"hint"},`… mais ${q.rows.length-6}`)):null))));
    box.append(h("div",{class:"row",style:"gap:8px;align-items:center"},h("div",{style:"flex:0 0 auto"},botaoImportarFin(F?"Importar de novo":"Importar planilha",()=>render())),tem?h("button",{class:"btn small link",style:"flex:0 0 auto",onclick:()=>{sv(scope,s.k,true).semFin=true;changed();draw();}},"Não usar neste relatório"):null));return;}
  if(ehCC){box.append(h("div",{class:"comum-t"},h("b",null,"Informações administrativas (aba CC)"),
      h("span",{class:"hint"},(()=>{const f=s.fin==="ccsup"?fichaSup():cById(scope)&&cById(scope).ficha;const temCC=it&&it.cc;
        if(!f&&!temCC)return `Importe a ficha contratual no Cadastro (ou a planilha de informações administrativas): o quadro do contrato ${cstr} entra sozinho no relatório.`;
        return [f?`Dados da ficha contratual do SIAC (${f.arquivo||"PDF"}, importada em ${dataHora(f.lidaEm)}).`:"",temCC?`${f?"Complementado pela":"Da"} aba CC importada em ${dataHora(F.importadoEm)}.`:"","O mês e a última medição vêm do acompanhamento financeiro."].filter(Boolean).join(" ");})())));
    if(v.semFin){box.append(h("div",{class:"row",style:"align-items:center"},h("span",{class:"hint"},"Este relatório não usa a planilha nesta seção."),h("button",{class:"btn small link",style:"flex:0 0 auto",onclick:()=>{delete sv(scope,s.k,true).semFin;changed();draw();}},"Voltar a usar")));return;}
    const g=tabCC(it||{},rel.ym,cById(scope),s.fin==="ccsup");if(g)box.append(gradeHTML(g));
    box.append(h("div",{class:"row",style:"gap:8px;align-items:center"},h("div",{style:"flex:0 0 auto"},botaoImportarFin(F?"Importar de novo":"Importar planilha",()=>render())),g?h("button",{class:"btn small link",style:"flex:0 0 auto",onclick:()=>{sv(scope,s.k,true).semFin=true;changed();draw();}},"Não usar neste relatório"):null));return;}
  box.append(h("div",{class:"comum-t"},h("b",null,s.fin==="valores"?"Acompanhamento financeiro (planilha HM)":"Situação financeira e empenhos (planilhas HM e EMP)"),
    h("span",{class:"hint"},it?`Da planilha importada em ${dataHora(F.importadoEm)} (${(it.fontes||[]).map(x=>x.split(" › ")[1]).join(", ")}). As tabelas entram sozinhas no relatório.`:
      F?`A planilha importada não tem abas do contrato ${cstr}.`:"Importe a planilha de acompanhamento financeiro. As tabelas de medições e de empenhos entram sozinhas em cada contrato.")));
  if(v.semFin){box.append(h("div",{class:"row",style:"align-items:center"},h("span",{class:"hint"},"Este relatório não usa a planilha nesta seção."),h("button",{class:"btn small link",style:"flex:0 0 auto",onclick:()=>{delete sv(scope,s.k,true).semFin;changed();draw();}},"Voltar a usar")));return;}
  if(it){const rows=(it.fin||[]).filter(x=>x.ym<=rel.ym);const u=rows[rows.length-1];const E=it.emp||[];
    box.append(h("div",{class:"hint"},u?`${rows.length} medições até ${perDe(rel.ym)}. Última: nº ${u.med} (${perDe(u.ym)}), total acumulado R$ ${fmtR(u.totAc)}.`:"Sem medições até este mês.",s.fin!=="valores"?` ${E.length} empenho(s).`:""));
    const pv=previaFin(it,rel.ym,4);if(pv)box.append(pv);}
  box.append(h("div",{class:"row",style:"gap:8px;align-items:center"},h("div",{style:"flex:0 0 auto"},imp),it?h("button",{class:"btn small link",style:"flex:0 0 auto",onclick:()=>{sv(scope,s.k,true).semFin=true;changed();draw();}},"Não usar neste relatório"):null));};
  draw();return box;}
function cartaoFinComuns(){const F=finPara(cur.ym);const card=h("section",{class:"card"});
  const ch=h("div",{class:"ch"},h("h3",null,"Planilhas financeiras (HM, empenhos, informações administrativas e quadros de equipe)"),h("span",{class:"tag"},F&&F.importadoEm?"importada em "+dataHora(F.importadoEm):"não importada"));
  const cb=h("div",{class:"cb"},h("p",{class:"hint",style:"margin:0"},`Importe a planilha "Acomp Fin. Contratual", a de informações administrativas e a de quadros de equipe e equipamentos (e, se quiser, as dos históricos de medições e empenhos). Pode ser tudo de uma vez ou um arquivo de cada vez. Cada contrato recebe suas tabelas no RT-01 (controle do contrato, situação financeira, empenhos e quadros de equipe e equipamentos) e no RT-02 (valores previstos e realizados). Vale para ${perDe(cur.ym)} e os meses seguintes, até a próxima importação.`),
    h("div",null,botaoImportarFin(F?"Importar de novo":"Importar planilhas",()=>render())));
  {const usam=[{n:numContrato(cfg.contratoSup),rot:cfg.contratoSup+" (supervisora)"},...sortContratos(contratos.filter(c=>(c.produtos||[]).includes("01"))).map(c=>({n:numContrato(c.numero),rot:`${c.numero} (${c.empresa.split(" ")[0]})`}))];
    const falta=usam.filter(x=>{const it=F&&F.itens[x.n];return !(it&&it.equipe&&it.equip);}).map(x=>{const it=F&&F.itens[x.n];return x.rot+(it&&it.equipe?" – falta equipamentos":it&&it.equip?" – falta equipe":"");});
    if(falta.length)cb.append(h("p",{class:"hint",style:"margin:0;color:var(--warn)"},"Sem quadro de equipe e equipamentos no RT-01: "+falta.join("; ")+". Na planilha, crie uma aba de equipe e outra de equipamentos para cada um, com o número do contrato no nome da aba (ex.: “EQUIPE - CT 310” e “EQUIPAMENTO - CT 310”)."));}
  if(F){const sup=numContrato(cfg.contratoSup);const nomeDe=n=>n===sup?"Supervisão":(contratos.find(c=>numContrato(c.numero)===n)||{}).empresa||null;
    const linhas=Object.keys(F.itens).filter(n=>["fin","emp","cc","equipe","equip"].some(k=>F.itens[n][k])).sort((a,b)=>+a-+b).map(n=>{const it=F.itens[n];const rows=(it.fin||[]).filter(x=>x.ym<=cur.ym);const u=rows[rows.length-1];const nm=nomeDe(n);
      return h("tr",null,h("td",null,n),h("td",null,nm||h("span",{style:"color:var(--warn)"},"fora do cadastro")),h("td",null,u?`nº ${u.med} · ${perDe(u.ym)}`:"—"),h("td",{class:"num"},u?fmtR(u.totAc):""),h("td",{class:"num"},String((it.emp||[]).length)),h("td",null,it.cc?"sim":"—"),h("td",{class:"num"},it.equipe||it.equip?`${it.equipe?it.equipe.rows.length:0} / ${it.equip?it.equip.rows.length:0}`:"—"));});
    cb.append(h("div",{class:"tblwrap"},h("table",{class:"t"},h("thead",null,h("tr",null,["Contrato","Empresa","Última medição","Total acumulado (R$)","Empenhos","Quadro adm.","Equipe / equip."].map(x=>h("th",null,x)))),h("tbody",null,linhas))),
      h("p",{class:"hint",style:"margin:0"},"Arquivos: "+(F.arquivos||[]).join(", ")));}
  card.append(ch,cb);return card;}
/* Cartão separado: ficha de avaliação e check lists do RT-02 */
function cartaoCkComuns(){const F=finPara(cur.ym);const card=h("section",{class:"card"});const quando=F&&F.ckImportadoEm;
  const ch=h("div",{class:"ch"},h("h3",null,"Avaliações e check lists (RT-02)"),h("span",{class:"tag"},quando?"importados em "+dataHora(quando):"não importados"));
  const cb=h("div",{class:"cb"},h("p",{class:"hint",style:"margin:0"},`Importe as planilhas do mês: ficha de avaliação técnica, check list geral, check list de drenagem e check list ambiental. Pode ser tudo de uma vez. Cada aba vai para o contrato pelo número; abas ocultas ficam de fora. As tabelas entram sozinhas na seção “Avaliações, check list do contrato” do RT-02. Vale para ${perDe(cur.ym)} e os meses seguintes, até a próxima importação.`),
    h("div",null,botaoImportarFin(quando?"Importar de novo":"Importar avaliações e check lists",()=>render(),"ck")));
  const cs=sortContratos(contratos.filter(c=>(c.produtos||[]).includes("02")));
  if(cs.length){const ok=x=>x?"✔":h("span",{style:"color:var(--warn)"},"falta");
    const linhas=cs.map(c=>{const it=F&&F.itens[numContrato(c.numero)];return h("tr",null,h("td",null,c.numero),h("td",null,c.empresa.split(" ")[0]),...CK_TIPOS.map(t=>{const d=it&&it[t];return h("td",{style:"text-align:center"},d?(ckSemMes(d,t,cur.ym)?h("span",{style:"color:var(--warn)",title:"Sem notas de "+perDe(cur.ym)},"sem "+perDe(cur.ym)):"✔"):ok(false));}));});
    cb.append(h("div",{class:"tblwrap"},h("table",{class:"t"},h("thead",null,h("tr",null,["Contrato","Empresa","Ficha de avaliação","Check list geral","Drenagem","Ambiental"].map(x=>h("th",null,x)))),h("tbody",null,linhas))));}
  if(F&&F.arquivosCk&&F.arquivosCk.length)cb.append(h("p",{class:"hint",style:"margin:0"},"Arquivos: "+F.arquivosCk.join(", ")));
  card.append(ch,cb);return card;}

/* Cartão separado: boletim de desempenho do RT-02 (1ª aba de cada planilha) */
function cartaoBolComuns(){const F=finPara(cur.ym);const card=h("section",{class:"card"});const quando=F&&F.bolImportadoEm;
  const ch=h("div",{class:"ch"},h("h3",null,"Boletim de desempenho (RT-02)"),h("span",{class:"tag"},quando?"importado em "+dataHora(quando):"não importado"));
  const cb=h("div",{class:"cb"},h("p",{class:"hint",style:"margin:0"},`Importe as planilhas do boletim de desempenho (uma por contrato, pode ser várias de uma vez). Só a primeira aba de cada arquivo é lida; o contrato vem do campo “Contrato:” da planilha. A tabela entra sozinha na seção “Boletim desempenho” do RT-02. Vale para ${perDe(cur.ym)} e os meses seguintes, até a próxima importação.`),
    h("div",null,botaoImportarFin(quando?"Importar de novo":"Importar boletins de desempenho",()=>render(),"bol")));
  const cs=sortContratos(contratos.filter(c=>(c.produtos||[]).includes("02")));
  if(cs.length){const linhas=cs.map(c=>{const it=F&&F.itens[numContrato(c.numero)];const d=it&&it.bol;
      return h("tr",null,h("td",null,c.numero),h("td",null,c.empresa.split(" ")[0]),h("td",{style:"text-align:center"},d?"✔":h("span",{style:"color:var(--warn)"},"falta")),h("td",null,d?`km ${fmtKm(d.kmIni)} a ${fmtKm(d.kmFim)} · ${d.linhas.length} segmento(s)`:""));});
    cb.append(h("div",{class:"tblwrap"},h("table",{class:"t"},h("thead",null,h("tr",null,["Contrato","Empresa","Boletim","Trecho"].map(x=>h("th",null,x)))),h("tbody",null,linhas))));}
  if(F&&F.arquivosBol&&F.arquivosBol.length)cb.append(h("p",{class:"hint",style:"margin:0"},"Arquivos: "+F.arquivosBol.join(", ")));
  card.append(ch,cb);return card;}

/* Empenhos fixos do SIAC: o arquivo empenhos_siac.json (na pasta do elaborador) é lido e guardado em config/empenhos.
   Para atualizar quando saírem novos empenhos: trocar o arquivo e apertar o botão. */
async function atualizarEmpenhosDoArquivo(){
  try{const r=await fetch("/empenhos_siac.json?t="+Date.now());if(!r.ok)throw new Error("arquivo empenhos_siac.json não encontrado");const j=await r.json();
    const contratos={};for(const[c,v]of Object.entries(j.contratos||{}))contratos[String(parseInt(c,10))]={saldoDoContrato:v.saldoDoContrato,ultimaAtualizacaoNoSiac:v.ultimaAtualizacaoNoSiac,total:v.total,empenhos:v.empenhos||[]};
    EMPS={fonte:j.fonte||"",consultadoEm:j.consultadoEm||"",importadoEm:new Date().toISOString(),contratos};salvarDoc("config/empenhos",EMPS);
    toast(`Empenhos do SIAC de ${fmtData(EMPS.consultadoEm)} guardados: ${Object.keys(contratos).length} contrato(s).`);changed();render();}
  catch(e){toast("Não foi possível ler os empenhos: "+(e.message||e),"err");}}
function cartaoEmpComuns(){const card=h("section",{class:"card"});const E=EMPS;
  const ch=h("div",{class:"ch"},h("h3",null,"Empenhos do SIAC (fixos)"),h("span",{class:"tag"},E?`consulta de ${fmtData(E.consultadoEm)}`:"não guardados"));
  const cb=h("div",{class:"cb"},h("p",{class:"hint",style:"margin:0"},"Os empenhos ficam guardados aqui e valem para qualquer mês, no lugar dos da planilha EMP. Quando saírem novos, troque o arquivo empenhos_siac.json (pasta do elaborador) e aperte o botão."),
    h("div",{style:"margin-top:8px"},h("button",{class:"btn small",onclick:()=>atualizarEmpenhosDoArquivo()},E?"Atualizar do arquivo":"Guardar do arquivo")));
  if(E&&E.contratos){const linhas=Object.entries(E.contratos).sort((a,b)=>a[0]-b[0]).map(([n,v])=>{const c=contratos.find(x=>numContrato(x.numero)===n);
      return h("tr",null,h("td",null,n),h("td",null,c?c.empresa.split(" ")[0]:h("span",{style:"color:var(--warn)"},"fora do cadastro")),h("td",{class:"num"},String(v.empenhos.length)),h("td",{class:"num"},fmtR(v.saldoDoContrato)),h("td",null,v.ultimaAtualizacaoNoSiac||""));});
    cb.append(h("div",{class:"tblwrap"},h("table",{class:"t"},h("thead",null,h("tr",null,["Contrato","Empresa","Empenhos","Saldo do contrato (R$)","Últ. atualização no SIAC"].map(x=>h("th",null,x)))),h("tbody",null,linhas))));}
  card.append(ch,cb);return card;}
/* Cartão separado: curva S e pluviômetro tirados dos PDFs de medição (RT-02) */
function cartaoMedComuns(){const F=finPara(cur.ym);const card=h("section",{class:"card"});const quando=F&&F.medImportadoEm;
  const ch=h("div",{class:"ch"},h("h3",null,"Medições: curva S e controle pluviométrico (RT-02)"),h("span",{class:"tag"},quando?"importadas em "+dataHora(quando):"não importadas"));
  const cb=h("div",{class:"cb"},h("p",{class:"hint",style:"margin:0"},`Importe os PDFs das medições das construtoras (um por contrato, pode ser vários de uma vez). O elaborador acha a página da curva S, que entra como figura, e o quadro do pluviômetro, que vira tabela, e preenche as seções “Curva S” e “Controle pluviométrico” do RT-02. O contrato e o período vêm do cabeçalho da própria página. Vale para ${perDe(cur.ym)}; no mês seguinte, importe as medições novas.`),
    h("div",null,botaoImportarMed(quando?"Importar de novo":"Importar medições (PDF)",()=>render())));
  const cs=sortContratos(contratos.filter(c=>(c.produtos||[]).includes("02")));
  if(cs.length){const st=d=>!d?h("span",{style:"color:var(--warn)"},"falta"):d.ym&&d.ym!==cur.ym?h("span",{style:"color:var(--warn)",title:"A medição importada é de outro mês"},"✔ "+perDe(d.ym)):"✔";
    const linhas=cs.map(c=>{const it=F&&F.itens[numContrato(c.numero)];const d=it&&(it.curva||it.pluv);
      return h("tr",null,h("td",null,c.numero),h("td",null,c.empresa.split(" ")[0]),h("td",{style:"text-align:center"},st(it&&it.curva)),h("td",{style:"text-align:center"},st(it&&it.pluv)),h("td",null,d?`${d.med?d.med+"ª · ":""}${d.arquivo}`:""));});
    cb.append(h("div",{class:"tblwrap"},h("table",{class:"t"},h("thead",null,h("tr",null,["Contrato","Empresa","Curva S","Pluviômetro","Medição"].map(x=>h("th",null,x)))),h("tbody",null,linhas))));}
  card.append(ch,cb);return card;}

/* ============ Render: áreas comuns ============ */
function renderComuns(v){const cx=ctxBase(rel);
  const sincOD=h("button",{class:"btn primary",onclick:()=>sincronizarTudoOneDrive()},"Sincronizar Tudo do OneDrive");
  const buscar=h("button",{class:"btn",onclick:async()=>{const n=await preencherComuns(false);if(n){salvarComuns();render();}toast(n?`${n} item(ns) preenchido(s) com imagens dos relatórios salvos.`:"Nada novo para trazer dos relatórios salvos.");}},"Buscar nos relatórios salvos");
  v.append(h("div",{class:"head"},h("div",null,h("div",{class:"rt"},"ÁREAS COMUNS"),h("h1",null,"Conteúdo compartilhado"),h("div",{class:"sub"},"Envie uma vez e o conteúdo entra em todos os relatórios que o apresentam. Ao trocar aqui, muda em todos.")),h("div",{class:"actions"},sincOD,buscar)));
  const usos=d=>h("div",{class:"chips"},Object.keys(d.usos).map(p=>h("button",{class:"chip",title:"Abrir "+PROD[p].nome,onclick:()=>irProd(p)},"RT-"+p)));
  const sDe=d=>({k:d.k,t:d.t,img:d.img,legPad:d.legPad});
  const acc=(d,cid)=>({get:c=>comumObj(d,cid,c),save:salvarComuns,repetir:false});
  v.append(cartaoFinComuns());v.append(cartaoEmpComuns());v.append(cartaoCkComuns());v.append(cartaoBolComuns());v.append(cartaoMedComuns());
  v.append(h("h2",{class:"sec-t"},"Lote Único"));
  const g=h("div",{class:"cgrid"});v.append(g);
  for(const d of COMUNS.filter(x=>x.nivel==="lote"))g.append(h("section",{class:"card"},h("div",{class:"ch"},h("h3",null,d.t),h("span",{class:"tag"},"1 para todos")),
    h("div",{class:"cb"},h("p",{class:"hint"},d.desc+" Aparece em:"),usos(d),editorImagens("geral",sDe(d),cx,acc(d,"geral")))));
  for(const d of COMUNS.filter(x=>x.nivel==="contrato")){
    v.append(h("h2",{class:"sec-t"},d.t+" (por contrato)"),h("p",{class:"hint",style:"margin-top:-8px"},d.desc));
    const cs=sortContratos(contratos.filter(c=>(c.produtos||[]).some(p=>d.usos[p])));
    if(!cs.length){v.append(h("p",{class:"empty"},"Nenhum contrato cadastrado nos produtos que usam este item."));continue;}
    const g2=h("div",{class:"cgrid"});v.append(g2);
    for(const c of cs)g2.append(h("section",{class:"card"},h("div",{class:"ch"},h("h3",null,c.numero),h("span",{class:"tag"},c.empresa.split(" ").slice(0,2).join(" "))),
      h("div",{class:"cb"},h("div",{class:"chips"},(c.produtos||[]).filter(p=>d.usos[p]).map(p=>h("span",{class:"tag"},"RT-"+p))),editorImagens(c.id,sDe(d),ctxC(cx,c),acc(d,c.id)))));}}

/* ============ Início ============ */
async function irMes(novoYm){
  if(!/^\d{4}-\d{2}$/.test(novoYm))return;
  if(novoYm===cur.ym)return;
  await flushSave();
  cur.ym=novoYm;
  LS.set("rt.ym",cur.ym);
  const mesEl=document.getElementById("mes");
  if(mesEl)mesEl.value=cur.ym;
  if(window.__rtSyncMonthUI)window.__rtSyncMonthUI();
  await carregarRel();
  render();
}
(async function iniciar(){
  const mes=document.getElementById("mes");
  const hoje=new Date();const padrao=`${hoje.getFullYear()}-${String(hoje.getMonth()+1).padStart(2,"0")}`;
  cur.ym=LS.get("rt.ym")||ymAdd(padrao,-1);cur.prod=LS.get("rt.prod")||"01";if(!PROD[cur.prod])cur.prod="01";cur.view="home";
  const rota=lerRota(); // ao atualizar, a pessoa continua na mesma página, mês e aba
  if(rota){cur.ym=rota.ym;if(PROD[rota.prod])cur.prod=rota.prod;cur.tab=rota.tab||"abertura";}
  document.querySelector(".brand")?.addEventListener("click",()=>irHome());
  const brEl=document.querySelector(".brand");if(brEl)brEl.style.cursor="pointer";
  mes.value=cur.ym;
  mes.addEventListener("change",()=>{const v=mes.value;irMes(v);});
  rel={prod:cur.prod,ym:cur.ym,sec:{},inc:null,paginas:""};if(!rota||rota.view==="home")render();
  const cl=window.claude;
  if(cl&&cl.use){[DB,ASSETS,DL]=await Promise.all([cl.use("db"),cl.use("assets"),cl.use("downloads")].map(p=>p.catch(()=>null)));}
  dbReady=!!DB;await carregarCadastro();
  // Ao abrir (não ao atualizar), o app vai para a medição em montagem, gravada no cadastro e válida em qualquer computador.
  if(!rota&&/^\d{4}-\d{2}$/.test(cfg.mesTrabalho||"")){cur.ym=cfg.mesTrabalho;LS.set("rt.ym",cur.ym);mes.value=cur.ym;window.__rtSyncMonthUI?.();}
  window.__rtSyncMonthUI?.();
  await carregarRel();abrirRota(rota);
  if(DB)setStatus("Conectado");
})();

