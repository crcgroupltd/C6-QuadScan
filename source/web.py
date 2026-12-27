"""Builds docs/ (the installable web app) from the same HTML as the download."""
import os,json,cairosvg
SW='''// C6-QuadScan offline support. Uses the newest version when online and the saved copy when not.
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
'''
def icon(pad):
    s=512;k=(s-2*pad)/512
    pins=''.join(f'<rect x="{x}" y="{y}" width="34" height="50" rx="5" fill="{"#ffb050" if (i,y)==(1,268) else "#eef3f4"}"/>' for y,xs in((186,(118,198,278,358)),(268,(142,206,270,334))) for i,x in enumerate(xs))
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="{0 if pad else 96}" fill="#1d292f"/><g transform="translate({pad} {pad}) scale({k})"><path d="M78 146H434Q458 146 453 170L420 344Q416 366 394 366H118Q96 366 92 344L59 170Q54 146 78 146Z" fill="#31444d" stroke="#eef3f4" stroke-width="20"/>{pins}</g></svg>'
def build(html):
    os.makedirs('docs',exist_ok=True);w=lambda n,t:open('docs/'+n,'w').write(t)
    w('index.html',html);w('sw.js',SW);w('.nojekyll','')
    w('manifest.webmanifest',json.dumps({"id":"./","name":"C6-QuadScan","short_name":"C6-QuadScan","description":"Diagnostic scan tool for the CFMOTO CFORCE C6, C6 Pro and C6 Pro Touring","start_url":"./","scope":"./","display":"standalone","background_color":"#26343b","theme_color":"#1d292f","icons":[{"src":"icon-192.png","sizes":"192x192","type":"image/png"},{"src":"icon-512.png","sizes":"512x512","type":"image/png"},{"src":"icon-mask-512.png","sizes":"512x512","type":"image/png","purpose":"maskable"}]},indent=1))
    for n,z,p in(('icon-192',192,0),('icon-512',512,0),('icon-mask-512',512,60)):cairosvg.svg2png(icon(p).encode(),write_to=f'docs/{n}.png',output_width=z,output_height=z)
