// C6-QuadScan offline support. Uses the newest version when online and the saved copy when not.
// It never reloads an open page, so an update can't interrupt a scan.
const C="c6-quadscan",FILES=["./","manifest.webmanifest","icon-192.png","icon-512.png","icon-mask-512.png"];
self.addEventListener("install",e=>e.waitUntil(caches.open(C).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:"reload"})))).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(self.clients.claim()));
self.addEventListener("fetch",e=>{
  const u=new URL(e.request.url),scope=new URL(self.registration.scope);
  if(e.request.method!=="GET"||u.origin!==scope.origin||!u.pathname.startsWith(scope.pathname))return;
  const key=e.request.mode==="navigate"?scope.href:u.origin+u.pathname;
  const net=fetch(u.origin+u.pathname,{cache:"no-cache"}).then(async r=>{if(r.ok&&!r.redirected)await(await caches.open(C)).put(key,r.clone());return r});
  const saved=()=>caches.open(C).then(c=>c.match(key));
  e.waitUntil(net.catch(()=>{}));
  // Weak garage Wi-Fi: after 3 seconds, open the saved copy.
  const slow=new Promise(r=>setTimeout(r,3000)).then(saved).then(r=>r||net);
  e.respondWith(Promise.race([net.then(async r=>r.ok?r:await saved()||r),slow]).catch(async()=>await saved()||Response.error()));
});
