self.addEventListener("install",()=>self.skipWaiting());
self.addEventListener("activate",e=>e.waitUntil(self.clients.claim()));

// Reutiliza uma única conexão IndexedDB em vez de abrir nova conexão por imagem
let dbp=null;
const abrir=()=>dbp||(dbp=new Promise((res,rej)=>{
  const r=indexedDB.open("elaborador-rt",1);
  r.onupgradeneeded=()=>{
    if(!r.result.objectStoreNames.contains("docs"))r.result.createObjectStore("docs");
    if(!r.result.objectStoreNames.contains("blobs"))r.result.createObjectStore("blobs");
  };
  r.onsuccess=()=>{
    r.result.onclose=()=>{dbp=null;};
    res(r.result);
  };
  r.onerror=()=>{dbp=null;rej(r.error);};
}));

self.addEventListener("fetch",e=>{
  const u=new URL(e.request.url);
  if(u.origin!==self.location.origin||!u.pathname.startsWith("/_blob/"))return;
  e.respondWith((async()=>{
    try{
      const d=await abrir();
      const b=await new Promise(res=>{
        const g=d.transaction("blobs").objectStore("blobs").get(u.pathname.slice(7));
        g.onsuccess=()=>res(g.result);
        g.onerror=()=>res(null);
      });
      return b
        ? new Response(b,{headers:{"Content-Type":b.type||"image/jpeg","Cache-Control":"private, max-age=3600"}})
        : new Response("",{status:404});
    }catch(err){
      return new Response("",{status:500});
    }
  })());
});
