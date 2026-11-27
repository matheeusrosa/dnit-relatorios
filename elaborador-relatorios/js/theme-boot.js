// Aplica tema, paleta, cor personalizada e largura do menu ANTES do 1º frame (zero flash verde/branco)
(function(){
  try{
    const mode=localStorage.getItem("rt.theme.mode")||"system";
    const pal=localStorage.getItem("rt.theme.palette")||"verde";
    const custom=localStorage.getItem("rt.theme.customHex")||"#2d8a2e";
    const sideW=localStorage.getItem("rt.sidebar.width");
    const root=document.documentElement;
    if(sideW&&Number(sideW)>=205&&Number(sideW)<=420)root.style.setProperty("--side-w",sideW+"px");
    if(mode==="light")root.setAttribute("data-theme","light");
    else if(mode==="dark")root.setAttribute("data-theme","dark");
    else root.removeAttribute("data-theme");
    const dark=mode==="dark"||(mode==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);
    const P={
      verde:{l:{bg:"#f1f4ea",panel:"#ffffff",soft:"#f6f8f2",line:"#e2e7da",tint:"#e6f2df",accent:"#2d8a2e",accentInk:"#ffffff",mark:"#3fa535",side:"#0e210f",sideMuted:"#8fa58a"},d:{bg:"#0c120c",panel:"#141c14",soft:"#1a231a",line:"#253125",tint:"#1b2f1c",accent:"#5bbf4e",accentInk:"#071108",mark:"#4cb43f",side:"#081208",sideMuted:"#869a81"}},
      azul:{l:{bg:"#eef3fa",panel:"#ffffff",soft:"#f5f8fc",line:"#dce5f2",tint:"#dbeafe",accent:"#1d4ed8",accentInk:"#ffffff",mark:"#2563eb",side:"#0b1c36",sideMuted:"#8ea4c4"},d:{bg:"#090f1a",panel:"#111b2b",soft:"#162236",line:"#23334d",tint:"#172a4a",accent:"#60a5fa",accentInk:"#071224",mark:"#3b82f6",side:"#071224",sideMuted:"#849bbb"}},
      petroleo:{l:{bg:"#edf6f5",panel:"#ffffff",soft:"#f4fafa",line:"#d7e8e6",tint:"#ccfbf1",accent:"#0f766e",accentInk:"#ffffff",mark:"#14b8a6",side:"#082124",sideMuted:"#89b0b3"},d:{bg:"#081213",panel:"#101e20",soft:"#152629",line:"#22393d",tint:"#133235",accent:"#2dd4bf",accentInk:"#041a18",mark:"#14b8a6",side:"#061618",sideMuted:"#7da3a6"}},
      indigo:{l:{bg:"#f1f1fa",panel:"#ffffff",soft:"#f7f7fc",line:"#e1e1f2",tint:"#e0e7ff",accent:"#4f46e5",accentInk:"#ffffff",mark:"#6366f1",side:"#141436",sideMuted:"#9b9cc4"},d:{bg:"#0b0b18",panel:"#141428",soft:"#1b1b33",line:"#2b2b4a",tint:"#22224a",accent:"#818cf8",accentInk:"#0b0b1f",mark:"#6366f1",side:"#0d0d24",sideMuted:"#9092ba"}},
      terracota:{l:{bg:"#faf2ee",panel:"#ffffff",soft:"#fcf7f4",line:"#eeded6",tint:"#ffedd5",accent:"#c2410c",accentInk:"#ffffff",mark:"#ea580c",side:"#241109",sideMuted:"#bc9b8c"},d:{bg:"#140c09",panel:"#1f140f",soft:"#281a14",line:"#3d281f",tint:"#3b1e11",accent:"#fb923c",accentInk:"#1c0c04",mark:"#f97316",side:"#180b06",sideMuted:"#b39282"}},
      vinho:{l:{bg:"#faf0f3",panel:"#ffffff",soft:"#fcf6f8",line:"#eedae0",tint:"#ffe4e6",accent:"#be123c",accentInk:"#ffffff",mark:"#e11d48",side:"#260b14",sideMuted:"#be92a0"},d:{bg:"#140a0e",panel:"#201117",soft:"#29161e",line:"#3f222e",tint:"#3d1423",accent:"#fb7185",accentInk:"#1f060d",mark:"#f43f5e",side:"#18070d",sideMuted:"#b58897"}},
      ambar:{l:{bg:"#faf5ec",panel:"#ffffff",soft:"#fcf9f3",line:"#ede3d1",tint:"#fef3c7",accent:"#b45309",accentInk:"#ffffff",mark:"#d97706",side:"#211708",sideMuted:"#b8a484"},d:{bg:"#120f08",panel:"#1c170d",soft:"#241e12",line:"#382f1d",tint:"#36280d",accent:"#fbbf24",accentInk:"#1a1203",mark:"#f59e0b",side:"#161005",sideMuted:"#ad9a7a"}},
      grafite:{l:{bg:"#f3f5f8",panel:"#ffffff",soft:"#f8fafc",line:"#e2e8f0",tint:"#e2e8f0",accent:"#334155",accentInk:"#ffffff",mark:"#475569",side:"#0f172a",sideMuted:"#94a3b8"},d:{bg:"#0b0f17",panel:"#131926",soft:"#192130",line:"#283347",tint:"#1f2a3d",accent:"#cbd5e1",accentInk:"#0b0f17",mark:"#94a3b8",side:"#090d16",sideMuted:"#8b9bb3"}}
    };
    const st=root.style;
    if(pal==="custom"){
      if(dark){
        st.setProperty("--accent",`color-mix(in srgb, ${custom} 72%, #ffffff)`);st.setProperty("--accent-ink","#0a0f0a");st.setProperty("--mark",custom);
        st.setProperty("--tint",`color-mix(in srgb, ${custom} 24%, #121712)`);st.setProperty("--side",`color-mix(in srgb, ${custom} 16%, #090c10)`);
        st.setProperty("--bg",`color-mix(in srgb, ${custom} 6%, #0c0e11)`);st.setProperty("--panel",`color-mix(in srgb, ${custom} 8%, #14181e)`);
        st.setProperty("--soft",`color-mix(in srgb, ${custom} 10%, #1a1f27)`);st.setProperty("--line",`color-mix(in srgb, ${custom} 16%, #272f3a)`);
      }else{
        st.setProperty("--accent",custom);st.setProperty("--accent-ink","#ffffff");st.setProperty("--mark",`color-mix(in srgb, ${custom} 88%, #ffffff)`);
        st.setProperty("--tint",`color-mix(in srgb, ${custom} 14%, #ffffff)`);st.setProperty("--side",`color-mix(in srgb, ${custom} 26%, #0d1216)`);
        st.setProperty("--bg",`color-mix(in srgb, ${custom} 6%, #f5f6f7)`);st.setProperty("--soft",`color-mix(in srgb, ${custom} 4%, #f9fafb)`);
        st.setProperty("--line",`color-mix(in srgb, ${custom} 12%, #e2e6ea)`);
      }
    }else{
      const t=(P[pal]||P.verde)[dark?"d":"l"];
      st.setProperty("--bg",t.bg);st.setProperty("--panel",t.panel);st.setProperty("--soft",t.soft);st.setProperty("--line",t.line);
      st.setProperty("--tint",t.tint);st.setProperty("--accent",t.accent);st.setProperty("--accent-ink",t.accentInk);
      st.setProperty("--mark",t.mark);st.setProperty("--side",t.side);st.setProperty("--side-muted",t.sideMuted);
    }
  }catch(e){}
})();
