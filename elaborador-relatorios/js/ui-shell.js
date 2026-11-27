/* ============ Header: Aparência (Claro/Escuro/Sistema), Paletas & Perfil ============ */
(function initHeaderPersonalizacao(){
  const PALETAS=[
    {id:"verde",nome:"Verde DNIT",accent:"#2d8a2e",side:"#0e210f",
      light:{bg:"#f1f4ea",panel:"#ffffff",soft:"#f6f8f2",line:"#e2e7da",tint:"#e6f2df",accent:"#2d8a2e",accentInk:"#ffffff",mark:"#3fa535",side:"#0e210f",sideMuted:"#8fa58a"},
      dark:{bg:"#0c120c",panel:"#141c14",soft:"#1a231a",line:"#253125",tint:"#1b2f1c",accent:"#5bbf4e",accentInk:"#071108",mark:"#4cb43f",side:"#081208",sideMuted:"#869a81"}},
    {id:"azul",nome:"Azul Rodoviário",accent:"#1d4ed8",side:"#0b1c36",
      light:{bg:"#eef3fa",panel:"#ffffff",soft:"#f5f8fc",line:"#dce5f2",tint:"#dbeafe",accent:"#1d4ed8",accentInk:"#ffffff",mark:"#2563eb",side:"#0b1c36",sideMuted:"#8ea4c4"},
      dark:{bg:"#090f1a",panel:"#111b2b",soft:"#162236",line:"#23334d",tint:"#172a4a",accent:"#60a5fa",accentInk:"#071224",mark:"#3b82f6",side:"#071224",sideMuted:"#849bbb"}},
    {id:"petroleo",nome:"Petróleo",accent:"#0f766e",side:"#082124",
      light:{bg:"#edf6f5",panel:"#ffffff",soft:"#f4fafa",line:"#d7e8e6",tint:"#ccfbf1",accent:"#0f766e",accentInk:"#ffffff",mark:"#14b8a6",side:"#082124",sideMuted:"#89b0b3"},
      dark:{bg:"#081213",panel:"#101e20",soft:"#152629",line:"#22393d",tint:"#133235",accent:"#2dd4bf",accentInk:"#041a18",mark:"#14b8a6",side:"#061618",sideMuted:"#7da3a6"}},
    {id:"indigo",nome:"Índigo Corp",accent:"#4f46e5",side:"#141436",
      light:{bg:"#f1f1fa",panel:"#ffffff",soft:"#f7f7fc",line:"#e1e1f2",tint:"#e0e7ff",accent:"#4f46e5",accentInk:"#ffffff",mark:"#6366f1",side:"#141436",sideMuted:"#9b9cc4"},
      dark:{bg:"#0b0b18",panel:"#141428",soft:"#1b1b33",line:"#2b2b4a",tint:"#22224a",accent:"#818cf8",accentInk:"#0b0b1f",mark:"#6366f1",side:"#0d0d24",sideMuted:"#9092ba"}},
    {id:"terracota",nome:"Terracota Obra",accent:"#c2410c",side:"#241109",
      light:{bg:"#faf2ee",panel:"#ffffff",soft:"#fcf7f4",line:"#eeded6",tint:"#ffedd5",accent:"#c2410c",accentInk:"#ffffff",mark:"#ea580c",side:"#241109",sideMuted:"#bc9b8c"},
      dark:{bg:"#140c09",panel:"#1f140f",soft:"#281a14",line:"#3d281f",tint:"#3b1e11",accent:"#fb923c",accentInk:"#1c0c04",mark:"#f97316",side:"#180b06",sideMuted:"#b39282"}},
    {id:"vinho",nome:"Vinho Exec",accent:"#be123c",side:"#260b14",
      light:{bg:"#faf0f3",panel:"#ffffff",soft:"#fcf6f8",line:"#eedae0",tint:"#ffe4e6",accent:"#be123c",accentInk:"#ffffff",mark:"#e11d48",side:"#260b14",sideMuted:"#be92a0"},
      dark:{bg:"#140a0e",panel:"#201117",soft:"#29161e",line:"#3f222e",tint:"#3d1423",accent:"#fb7185",accentInk:"#1f060d",mark:"#f43f5e",side:"#18070d",sideMuted:"#b58897"}},
    {id:"ambar",nome:"Âmbar Dourado",accent:"#b45309",side:"#211708",
      light:{bg:"#faf5ec",panel:"#ffffff",soft:"#fcf9f3",line:"#ede3d1",tint:"#fef3c7",accent:"#b45309",accentInk:"#ffffff",mark:"#d97706",side:"#211708",sideMuted:"#b8a484"},
      dark:{bg:"#120f08",panel:"#1c170d",soft:"#241e12",line:"#382f1d",tint:"#36280d",accent:"#fbbf24",accentInk:"#1a1203",mark:"#f59e0b",side:"#161005",sideMuted:"#ad9a7a"}},
    {id:"grafite",nome:"Grafite Neutro",accent:"#334155",side:"#0f172a",
      light:{bg:"#f3f5f8",panel:"#ffffff",soft:"#f8fafc",line:"#e2e8f0",tint:"#e2e8f0",accent:"#334155",accentInk:"#ffffff",mark:"#475569",side:"#0f172a",sideMuted:"#94a3b8"},
      dark:{bg:"#0b0f17",panel:"#131926",soft:"#192130",line:"#283347",tint:"#1f2a3d",accent:"#cbd5e1",accentInk:"#0b0f17",mark:"#94a3b8",side:"#090d16",sideMuted:"#8b9bb3"}}
  ];

  const K_MODE="rt.theme.mode", K_PAL="rt.theme.palette", K_CUSTOM="rt.theme.customHex", K_PROF="rt.user.profile";
  const mq=window.matchMedia("(prefers-color-scheme: dark)");
  const getLS=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:v;}catch{return d;}};
  const setLS=(k,v)=>{try{localStorage.setItem(k,v);}catch{}};

  let curMode=getLS(K_MODE,"system");
  let curPal=getLS(K_PAL,"verde");
  let curCustom=getLS(K_CUSTOM,"#2d8a2e");

  function isDarkNow(){return curMode==="dark"||(curMode==="system"&&mq.matches);}
  function applyTheme(){
    const root=document.documentElement;
    if(curMode==="light")root.setAttribute("data-theme","light");
    else if(curMode==="dark")root.setAttribute("data-theme","dark");
    else root.removeAttribute("data-theme");

    const dark=isDarkNow();
    const st=root.style;
    const vars=["--bg","--panel","--soft","--line","--tint","--accent","--accent-ink","--mark","--side","--side-muted"];
    vars.forEach(v=>st.removeProperty(v));

    if(curPal==="custom"){
      const hex=curCustom||"#2d8a2e";
      if(dark){
        st.setProperty("--accent",`color-mix(in srgb, ${hex} 72%, #ffffff)`);
        st.setProperty("--accent-ink","#0a0f0a");
        st.setProperty("--mark",hex);
        st.setProperty("--tint",`color-mix(in srgb, ${hex} 24%, #121712)`);
        st.setProperty("--side",`color-mix(in srgb, ${hex} 16%, #090c10)`);
        st.setProperty("--bg",`color-mix(in srgb, ${hex} 6%, #0c0e11)`);
        st.setProperty("--panel",`color-mix(in srgb, ${hex} 8%, #14181e)`);
        st.setProperty("--soft",`color-mix(in srgb, ${hex} 10%, #1a1f27)`);
        st.setProperty("--line",`color-mix(in srgb, ${hex} 16%, #272f3a)`);
      }else{
        st.setProperty("--accent",hex);
        st.setProperty("--accent-ink","#ffffff");
        st.setProperty("--mark",`color-mix(in srgb, ${hex} 88%, #ffffff)`);
        st.setProperty("--tint",`color-mix(in srgb, ${hex} 14%, #ffffff)`);
        st.setProperty("--side",`color-mix(in srgb, ${hex} 26%, #0d1216)`);
        st.setProperty("--bg",`color-mix(in srgb, ${hex} 6%, #f5f6f7)`);
        st.setProperty("--soft",`color-mix(in srgb, ${hex} 4%, #f9fafb)`);
        st.setProperty("--line",`color-mix(in srgb, ${hex} 12%, #e2e6ea)`);
      }
    }else{
      const p=PALETAS.find(x=>x.id===curPal)||PALETAS[0];
      const t=dark?p.dark:p.light;
      st.setProperty("--bg",t.bg);
      st.setProperty("--panel",t.panel);
      st.setProperty("--soft",t.soft);
      st.setProperty("--line",t.line);
      st.setProperty("--tint",t.tint);
      st.setProperty("--accent",t.accent);
      st.setProperty("--accent-ink",t.accentInk);
      st.setProperty("--mark",t.mark);
      st.setProperty("--side",t.side);
      st.setProperty("--side-muted",t.sideMuted);
    }

    // Update mode buttons
    document.querySelectorAll("#themeModeGroup button").forEach(b=>{
      b.setAttribute("aria-pressed",String(b.dataset.mode===curMode));
    });
    // Update palette items
    document.querySelectorAll("#paletteGrid .pal-item").forEach(b=>{
      b.setAttribute("aria-checked",String(b.dataset.pal===curPal));
    });
    const hexLbl=document.getElementById("customHexLbl");
    const colorInp=document.getElementById("customColorInput");
    if(hexLbl)hexLbl.textContent=curCustom;
    if(colorInp)colorInp.value=curCustom;
  }

  // Build palette grid
  const palGrid=document.getElementById("paletteGrid");
  if(palGrid){
    palGrid.innerHTML=PALETAS.map(p=>`
      <button type="button" class="pal-item" data-pal="${p.id}" role="radio" aria-checked="${p.id===curPal}">
        <span class="pal-dots"><i style="background:${p.accent}"></i><i style="background:${p.side}"></i></span>
        <span>${p.nome}</span>
      </button>
    `).join("");
    palGrid.addEventListener("click",e=>{
      const b=e.target.closest(".pal-item");if(!b)return;
      curPal=b.dataset.pal;setLS(K_PAL,curPal);applyTheme();
    });
  }

  document.querySelectorAll("#themeModeGroup button").forEach(b=>{
    b.addEventListener("click",()=>{curMode=b.dataset.mode;setLS(K_MODE,curMode);applyTheme();});
  });

  const colorInp=document.getElementById("customColorInput");
  if(colorInp){
    colorInp.addEventListener("input",()=>{
      curCustom=colorInp.value;curPal="custom";
      setLS(K_CUSTOM,curCustom);setLS(K_PAL,"custom");applyTheme();
    });
  }

  const btnReset=document.getElementById("btnResetTheme");
  if(btnReset){
    btnReset.addEventListener("click",()=>{
      curMode="system";curPal="verde";curCustom="#2d8a2e";
      setLS(K_MODE,curMode);setLS(K_PAL,curPal);setLS(K_CUSTOM,curCustom);
      applyTheme();if(typeof toast==="function")toast("Tema restaurado para o padrão DNIT.");
    });
  }

  // Popover toggle
  const btnPal=document.getElementById("btnPalette");
  const pop=document.getElementById("themePopover");
  if(btnPal&&pop){
    btnPal.addEventListener("click",e=>{
      e.stopPropagation();
      const open=pop.hidden;
      pop.hidden=!open;
      btnPal.setAttribute("aria-expanded",String(open));
    });
    pop.addEventListener("click",e=>e.stopPropagation());
    document.addEventListener("click",()=>{if(!pop.hidden){pop.hidden=true;btnPal.setAttribute("aria-expanded","false");}});
  }

  // Mode badge (Local vs Nuvem)
  const badge=document.getElementById("tbModeBadge");
  if(badge)badge.textContent=window.RT_NUVEM?"Nuvem Supabase":"Modo Local";

  mq.addEventListener("change",()=>{if(curMode==="system")applyTheme();});
  applyTheme();

  /* ---- Perfil do Usuário com Foto ---- */
  const defaultProf={nome:"Matheus Nascimento Rosa",cargo:"Gestão de Relatórios",unidade:"UL Altamira · Consórcio Magna-Enecon",foto:null};
  function loadProfile(){
    try{const raw=localStorage.getItem(K_PROF);return raw?{...defaultProf,...JSON.parse(raw)}:{...defaultProf};}
    catch{return{...defaultProf};}
  }
  function saveProfile(p){try{localStorage.setItem(K_PROF,JSON.stringify(p));}catch(e){alert("Não foi possível salvar a foto (tamanho excedido).");}}
  function initialsOf(nome){
    const parts=String(nome||"U").trim().split(/\s+/).filter(Boolean);
    return ((parts[0]?.[0]||"")+(parts.length>1?parts[parts.length-1][0]:"")).toUpperCase()||"U";
  }

  let profile=loadProfile();
  let draftPhoto=profile.foto;

  function renderAvatarEl(el,foto,nome){
    if(!el)return;
    el.innerHTML="";
    if(foto){const img=document.createElement("img");img.src=foto;img.alt=nome||"Foto do usuário";el.appendChild(img);}
    else el.textContent=initialsOf(nome);
  }
  function renderProfileHeader(){
    renderAvatarEl(document.getElementById("headerAvatar"),profile.foto,profile.nome);
    const n=document.getElementById("headerProfileName");
    const r=document.getElementById("headerProfileRole");
    if(n)n.textContent=profile.nome||"Usuário";
    if(r)r.textContent=profile.cargo||profile.unidade||"";
  }

  const modalBg=document.getElementById("profileModalBg");
  const photoInp=document.getElementById("profilePhotoInput");
  const btnRemPhoto=document.getElementById("btnRemovePhoto");
  const modalPreview=document.getElementById("modalAvatarPreview");

  function openProfileModal(){
    draftPhoto=profile.foto;
    document.getElementById("profNome").value=profile.nome||"";
    document.getElementById("profCargo").value=profile.cargo||"";
    document.getElementById("profUnidade").value=profile.unidade||"";
    renderAvatarEl(modalPreview,draftPhoto,profile.nome);
    btnRemPhoto.hidden=!draftPhoto;
    modalBg.hidden=false;
  }
  function closeProfileModal(){modalBg.hidden=true;}

  function resizeSquarePhoto(file){
    return new Promise((resolve,reject)=>{
      const rd=new FileReader();
      rd.onerror=()=>reject(new Error("Erro ao ler imagem"));
      rd.onload=()=>{
        const img=new Image();
        img.onerror=()=>reject(new Error("Imagem inválida"));
        img.onload=()=>{
          const size=256;
          const cv=document.createElement("canvas");
          cv.width=size;cv.height=size;
          const ctx=cv.getContext("2d");
          const minSide=Math.min(img.width,img.height);
          const sx=(img.width-minSide)/2, sy=(img.height-minSide)/2;
          ctx.drawImage(img,sx,sy,minSide,minSide,0,0,size,size);
          resolve(cv.toDataURL("image/jpeg",0.88));
        };
        img.src=rd.result;
      };
      rd.readAsDataURL(file);
    });
  }

  document.getElementById("btnProfile")?.addEventListener("click",openProfileModal);
  document.getElementById("btnCloseProfile")?.addEventListener("click",closeProfileModal);
  document.getElementById("btnCancelProfile")?.addEventListener("click",closeProfileModal);
  modalBg?.addEventListener("click",e=>{if(e.target===modalBg)closeProfileModal();});
  document.getElementById("btnUploadPhoto")?.addEventListener("click",()=>photoInp.click());
  modalPreview?.addEventListener("click",()=>photoInp.click());

  photoInp?.addEventListener("change",async()=>{
    const f=photoInp.files?.[0];if(!f)return;
    try{
      draftPhoto=await resizeSquarePhoto(f);
      renderAvatarEl(modalPreview,draftPhoto,document.getElementById("profNome").value||profile.nome);
      btnRemPhoto.hidden=false;
    }catch(err){alert(err.message);}
    photoInp.value="";
  });

  btnRemPhoto?.addEventListener("click",()=>{
    draftPhoto=null;
    renderAvatarEl(modalPreview,null,document.getElementById("profNome").value||profile.nome);
    btnRemPhoto.hidden=true;
  });

  document.getElementById("profileForm")?.addEventListener("submit",e=>{
    e.preventDefault();
    profile={
      nome:document.getElementById("profNome").value.trim()||defaultProf.nome,
      cargo:document.getElementById("profCargo").value.trim(),
      unidade:document.getElementById("profUnidade").value.trim(),
      foto:draftPhoto
    };
    saveProfile(profile);
    renderProfileHeader();
    closeProfileModal();
    if(typeof cur!=="undefined"&&cur.view==="home"&&typeof render==="function")render();
    if(typeof toast==="function")toast("Perfil atualizado!");
  });

  document.addEventListener("keydown",e=>{
    if(e.key==="Escape"){
      if(modalBg&&!modalBg.hidden)closeProfileModal();
      if(pop&&!pop.hidden){pop.hidden=true;btnPal?.setAttribute("aria-expanded","false");}
    }
  });

  renderProfileHeader();

  /* ---- Seletor de Mês & Medição Customizado ---- */
  const MESES_TIT=["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
  const MESES_CURTO=["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];
  const mesInp=document.getElementById("mes");
  const mesBtn=document.getElementById("mesBtn");
  const mesLabel=document.getElementById("mesLabel");
  const mesMedPill=document.getElementById("mesMedPill");
  const mesPrev=document.getElementById("mesPrev");
  const mesNext=document.getElementById("mesNext");
  const mpPop=document.getElementById("monthPickerPop");
  const mpYearTitle=document.getElementById("mpYearTitle");
  const mpYearPills=document.getElementById("mpYearPills");
  const mpGrid=document.getElementById("mpMonthGrid");

  let mpViewYear=2026;
  let savedYmsSet=new Set();

  function ymNow(){const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;}
  function minBaseYm(){return (typeof cfg!=="undefined"&&cfg.mesBase)?cfg.mesBase:"2022-08";}

  async function refreshSavedYms(){
    savedYmsSet=new Set();
    if(typeof DB==="undefined"||!DB)return;
    try{
      const q=await DB.collection("relatorios").get();
      const prod=(typeof cur!=="undefined"&&cur.prod)?cur.prod:"01";
      const prefix=prod+"_";
      for(const d of q.docs){
        if(d.id&&d.id.startsWith(prefix))savedYmsSet.add(d.id.slice(prefix.length));
      }
    }catch{}
  }

  function syncMonthTrigger(){
    const ym=(typeof cur!=="undefined"&&cur.ym)?cur.ym:(mesInp?.value||ymNow());
    if(!/^\d{4}-\d{2}$/.test(ym))return;
    const [y,m]=ym.split("-").map(Number);
    const n=(typeof numRel==="function")?numRel(ym):1;
    if(mesInp&&mesInp.value!==ym)mesInp.value=ym;
    if(mesLabel)mesLabel.textContent=`${MESES_TIT[m-1]} ${y}`;
    const subCtx=(typeof cur!=="undefined"&&cur.view==="home")?"Visão Geral":`RT-${typeof cur!=="undefined"?cur.prod:"01"}`;
    if(mesMedPill)mesMedPill.textContent=`${n}º relatório · ${subCtx}`;
    if(mesBtn){mesBtn.setAttribute("data-short-num",`${n}º`);mesBtn.setAttribute("data-tip",`${MESES_TIT[m-1]} ${y}`);mesBtn.setAttribute("data-code",`${n}º RT`);}
    if(mesPrev)mesPrev.disabled=ym<=minBaseYm();
  }
  window.__rtSyncMonthUI=syncMonthTrigger;

  function selectYm(newYm){
    if(!/^\d{4}-\d{2}$/.test(newYm))return;
    if(newYm<minBaseYm())return;
    closeMonthPop();
    if(typeof irMes==="function"){
      irMes(newYm);
    }else if(mesInp){
      mesInp.value=newYm;
      mesInp.dispatchEvent(new Event("change",{bubbles:true}));
    }
  }

  function renderMonthPop(){
    const activeYm=(typeof cur!=="undefined"&&cur.ym)?cur.ym:ymNow();
    const todayYm=ymNow();
    const baseYm=minBaseYm();
    const baseYear=Number(baseYm.slice(0,4))||2022;
    const maxPillYear=Math.max(Number(todayYm.slice(0,4))+1,mpViewYear,2027);

    mpYearTitle.textContent=String(mpViewYear);

    const years=[];
    for(let y=baseYear;y<=Math.min(baseYear+5,maxPillYear);y++)years.push(y);
    if(!years.includes(mpViewYear))years.push(mpViewYear);
    years.sort((a,b)=>a-b);

    mpYearPills.innerHTML=years.map(y=>`
      <button type="button" class="mp-yr-pill" data-y="${y}" aria-pressed="${y===mpViewYear}">${y}</button>
    `).join("");

    let cells="";
    for(let m=1;m<=12;m++){
      const ym=`${mpViewYear}-${String(m).padStart(2,"0")}`;
      const num=(typeof numRel==="function")?numRel(ym):m;
      const disabled=num<1;
      const isSel=ym===activeYm;
      const isToday=ym===todayYm;
      const hasSaved=savedYmsSet.has(ym);
      const cls=["mp-cell",isSel?"selected":"",isToday?"today":""].filter(Boolean).join(" ");
      cells+=`
        <button type="button" class="${cls}" data-ym="${ym}" ${disabled?"disabled":""} title="${MESES_TIT[m-1]} de ${mpViewYear}${!disabled?" · "+num+"º relatório":""}${hasSaved?" (salvo)":""}">
          ${hasSaved&&!disabled?'<span class="mp-saved-dot" aria-hidden="true"></span>':""}
          <span class="mp-m">${MESES_CURTO[m-1]}</span>
          <span class="mp-n">${disabled?"—":num+"º"}</span>
        </button>
      `;
    }
    mpGrid.innerHTML=cells;
  }

  function positionMonthPop(){
    if(!mesBtn||!mpPop||mpPop.hidden)return;
    const r=mesBtn.getBoundingClientRect();
    const pw=mpPop.offsetWidth||304, ph=mpPop.offsetHeight||320;
    let left=r.left-32;
    if(left<10)left=10;
    if(left+pw>window.innerWidth-10)left=window.innerWidth-pw-10;
    let top=r.bottom+8;
    if(top+ph>window.innerHeight-10)top=Math.max(10,r.top-ph-8);
    mpPop.style.left=left+"px";
    mpPop.style.top=top+"px";
  }

  async function openMonthPop(){
    const activeYm=(typeof cur!=="undefined"&&cur.ym)?cur.ym:ymNow();
    mpViewYear=Number(activeYm.slice(0,4))||2026;
    mpPop.hidden=false;
    mesBtn?.setAttribute("aria-expanded","true");
    renderMonthPop();
    positionMonthPop();
    await refreshSavedYms();
    if(!mpPop.hidden)renderMonthPop();
  }
  function closeMonthPop(){
    if(!mpPop)return;
    mpPop.hidden=true;
    mesBtn?.setAttribute("aria-expanded","false");
  }

  mesBtn?.addEventListener("click",e=>{e.stopPropagation();if(mpPop.hidden)openMonthPop();else closeMonthPop();});
  mpPop?.addEventListener("click",e=>e.stopPropagation());
  document.addEventListener("click",()=>{if(mpPop&&!mpPop.hidden)closeMonthPop();});
  window.addEventListener("resize",positionMonthPop);
  document.addEventListener("keydown",e=>{if(e.key==="Escape"&&mpPop&&!mpPop.hidden)closeMonthPop();});

  document.getElementById("mpYearPrev")?.addEventListener("click",()=>{mpViewYear=Math.max(2020,mpViewYear-1);renderMonthPop();});
  document.getElementById("mpYearNext")?.addEventListener("click",()=>{mpViewYear=Math.min(2035,mpViewYear+1);renderMonthPop();});
  mpYearPills?.addEventListener("click",e=>{const b=e.target.closest(".mp-yr-pill");if(!b)return;mpViewYear=Number(b.dataset.y);renderMonthPop();});
  mpGrid?.addEventListener("click",e=>{const b=e.target.closest(".mp-cell");if(!b||b.disabled)return;selectYm(b.dataset.ym);});

  mesPrev?.addEventListener("click",()=>{
    const ym=(typeof cur!=="undefined"&&cur.ym)?cur.ym:ymNow();
    if(typeof ymAdd==="function")selectYm(ymAdd(ym,-1));
  });
  mesNext?.addEventListener("click",()=>{
    const ym=(typeof cur!=="undefined"&&cur.ym)?cur.ym:ymNow();
    if(typeof ymAdd==="function")selectYm(ymAdd(ym,1));
  });
  document.getElementById("mpBtnPrevMonth")?.addEventListener("click",()=>{
    if(typeof ymAdd==="function")selectYm(ymAdd(ymNow(),-1));
  });
  document.getElementById("mpBtnToday")?.addEventListener("click",()=>selectYm(ymNow()));

  syncMonthTrigger();

  /* ---- Sidebar: Redimensionar (drag) + Minimizar só ícones + Tooltips ---- */
  const K_SIDE_W="rt.sidebar.width", K_SIDE_COL="rt.sidebar.collapsed";
  const DEFAULT_W=264, MIN_W=205, MAX_W=420, SNAP_COLLAPSE=138;
  const rootEl=document.documentElement;
  const toggleBtn=document.getElementById("btnToggleSide");
  const resizer=document.getElementById("sideResizer");
  const sideTip=document.getElementById("sideTip");
  const sideEl=document.querySelector(".side");

  let sideWidth=Math.min(MAX_W,Math.max(MIN_W,Number(getLS(K_SIDE_W,DEFAULT_W))||DEFAULT_W));
  let sideCollapsed=getLS(K_SIDE_COL,"0")==="1";

  function applySidebarState(){
    rootEl.style.setProperty("--side-w",sideWidth+"px");
    document.body.classList.toggle("side-collapsed",sideCollapsed);
    if(toggleBtn){
      toggleBtn.setAttribute("aria-expanded",String(!sideCollapsed));
      toggleBtn.title=sideCollapsed?"Expandir menu lateral (Ctrl+B)":"Recolher menu lateral (Ctrl+B)";
    }
    if(!sideCollapsed&&sideTip)sideTip.classList.remove("show");
  }

  function setCollapsed(val){
    sideCollapsed=!!val;
    setLS(K_SIDE_COL,sideCollapsed?"1":"0");
    applySidebarState();
    setTimeout(positionMonthPop,290);
  }

  toggleBtn?.addEventListener("click",()=>setCollapsed(!sideCollapsed));

  // Atalho Ctrl+B para recolher/expandir menu lateral
  document.addEventListener("keydown",e=>{
    if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&!e.altKey&&e.key.toLowerCase()==="b"){
      const tag=(document.activeElement?.tagName||"").toLowerCase();
      if(tag==="input"||tag==="textarea")return;
      e.preventDefault();
      setCollapsed(!sideCollapsed);
    }
  });

  // Arrastar borda direita para redimensionar largura (60fps via GPU ghost line + commit instantâneo ao soltar)
  const ghostLine=document.createElement("div");
  ghostLine.className="side-ghost-line";
  document.body.appendChild(ghostLine);

  let dragging=false, dragRaf=0, pendingX=sideWidth, draftWidth=sideWidth, draftCollapsed=sideCollapsed;
  resizer?.addEventListener("pointerdown",e=>{
    if(window.innerWidth<=760)return;
    e.preventDefault();
    dragging=true;
    draftWidth=sideWidth;
    draftCollapsed=sideCollapsed;
    pendingX=sideCollapsed?72:sideWidth;
    ghostLine.style.transform=`translate3d(${pendingX}px,0,0)`;
    document.body.classList.add("side-resizing");
    resizer.setPointerCapture?.(e.pointerId);
  });

  function paintGhost(){
    dragRaf=0;
    if(!dragging)return;
    const x=pendingX;
    if(x<SNAP_COLLAPSE){
      draftCollapsed=true;
      ghostLine.style.transform="translate3d(72px,0,0)";
    }else{
      draftCollapsed=false;
      draftWidth=Math.min(MAX_W,Math.max(MIN_W,Math.round(x)));
      ghostLine.style.transform=`translate3d(${draftWidth}px,0,0)`;
    }
  }

  window.addEventListener("pointermove",e=>{
    if(!dragging)return;
    pendingX=e.clientX;
    if(!dragRaf)dragRaf=requestAnimationFrame(paintGhost);
  },{passive:true});

  function endDrag(){
    if(!dragging)return;
    dragging=false;
    if(dragRaf){cancelAnimationFrame(dragRaf);dragRaf=0;}
    sideWidth=draftWidth;
    sideCollapsed=draftCollapsed;
    document.body.classList.remove("side-resizing");
    setLS(K_SIDE_W,String(sideWidth));
    setLS(K_SIDE_COL,sideCollapsed?"1":"0");
    applySidebarState();
  }
  window.addEventListener("pointerup",endDrag);
  window.addEventListener("pointercancel",endDrag);

  // Duplo clique na borda restaura largura padrão (ou reexpande)
  resizer?.addEventListener("dblclick",()=>{
    sideWidth=DEFAULT_W;
    sideCollapsed=false;
    setLS(K_SIDE_W,String(sideWidth));
    setLS(K_SIDE_COL,"0");
    applySidebarState();
    if(typeof toast==="function")toast("Largura do menu restaurada.");
  });

  // Tooltip flutuante suave ao passar o mouse nos ícones quando minimizado
  function showSideTip(target){
    if(!sideCollapsed||!sideTip||!target)return;
    const txt=target.getAttribute("data-tip");
    const code=target.getAttribute("data-code");
    if(!txt)return;
    sideTip.innerHTML="";
    sideTip.append(document.createTextNode(txt));
    if(code){const sm=document.createElement("small");sm.textContent=code;sideTip.append(sm);}
    const r=target.getBoundingClientRect();
    sideTip.style.left=(r.right+12)+"px";
    sideTip.style.top=Math.round(r.top+r.height/2-15)+"px";
    sideTip.classList.add("show");
  }
  function hideSideTip(){sideTip?.classList.remove("show");}

  sideEl?.addEventListener("mouseover",e=>{
    if(!sideCollapsed)return;
    const t=e.target.closest("[data-tip]");
    if(t)showSideTip(t);else hideSideTip();
  });
  sideEl?.addEventListener("mouseout",e=>{
    if(!e.relatedTarget||!sideEl.contains(e.relatedTarget))hideSideTip();
  });
  sideEl?.addEventListener("scroll",hideSideTip,{passive:true});

  applySidebarState();

  /* ---- Lenis Smooth Scroll (inércia sedosa + proteção anti-jump de encoder de mouse e limites) ---- */
  if(typeof window.Lenis==="function"&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches){
    const lenisInstances=new Set();

    // Filtro anti-bounce para rodinha de mouse com encoder gasto/sujo:
    // se em <85ms vier um pulso contrário isolado após uma sequência na mesma direção, ignora o glitch.
    let lastDir=0, lastTime=0, streak=0;
    window.addEventListener("wheel",e=>{
      if(!e.deltaY)return;
      const dir=Math.sign(e.deltaY);
      const now=performance.now();
      const dt=now-lastTime;
      if(dir===lastDir&&dt<180){
        streak++;
        lastTime=now;
        return;
      }
      if(lastDir!==0&&dir!==lastDir&&dt<85&&streak>=1&&Math.abs(e.deltaY)<=140){
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }
      lastDir=dir;
      streak=1;
      lastTime=now;
    },{capture:true,passive:false});

    const attachLenis=(el,opts={})=>{
      if(!el||el.__rtLenis)return el?.__rtLenis;
      const inst=new window.Lenis({
        wrapper:el,
        content:el,
        lerp:0.085,
        smoothWheel:true,
        wheelMultiplier:1.15,
        touchMultiplier:1.4,
        autoResize:true,
        ...opts
      });
      el.__rtLenis=inst;
      lenisInstances.add(inst);
      return inst;
    };

    const lenis=new window.Lenis({
      lerp:0.08,
      smoothWheel:true,
      wheelMultiplier:1.15,
      touchMultiplier:1.5,
      autoResize:true,
      prevent:node=>{
        if(!node||!(node instanceof Element))return false;
        const inner=node.closest(".side,.med-modal-bd,.checks,textarea,select");
        if(!inner)return false;
        return inner.scrollHeight>inner.clientHeight+2;
      }
    });
    window.__rtLenis=lenis;
    lenisInstances.add(lenis);

    if(sideEl)attachLenis(sideEl,{lerp:0.09,wheelMultiplier:1.1});

    // Sincroniza limites do Lenis somente quando o layout muda (com debounce para não travar)
    let moT=0;
    const mo=new MutationObserver(()=>{
      if(moT)return;
      moT=setTimeout(()=>{
        moT=0;
        lenis.resize();
        document.querySelectorAll(".med-modal-bd,.checks").forEach(el=>{
          if(!el.__rtLenis&&el.scrollHeight>el.clientHeight+4)attachLenis(el,{lerp:0.085,wheelMultiplier:1.15});
        });
        for(const inst of [...lenisInstances]){
          if(inst!==lenis&&inst.options?.wrapper instanceof Element&&!document.body.contains(inst.options.wrapper)){
            try{inst.destroy();}catch{}
            lenisInstances.delete(inst);
          }
        }
      },120);
    });
    mo.observe(document.body,{childList:true,subtree:true});

    function rafLenis(time){
      for(const inst of lenisInstances)inst.raf(time);
      requestAnimationFrame(rafLenis);
    }
    requestAnimationFrame(rafLenis);
  }
})();
