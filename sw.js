const CACHE='pedidos-ipm-v249';
const ASSETS=['./','./index.html','./styles.css','./startup.css','./startup.js','./auth.js','./app.js','./controle-ipm.js','./controle-ipm.css','./products.json','./manifest.webmanifest','./icon.svg?v=3','./apple-touch-icon.png?v=3'];
const NETWORK_FIRST=['./','./index.html','./styles.css','./startup.css','./startup.js','./auth.js','./app.js','./controle-ipm.js','./controle-ipm.css','./products.json','./manifest.webmanifest'];

self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    await cache.addAll(ASSETS);
  })());
});

self.addEventListener('message',event=>{
  if(event.data?.type==='SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(key=>key.startsWith('pedidos-ipm-')&&key!==CACHE).map(key=>caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET') return;
  const url=new URL(event.request.url);
  if(url.origin!==self.location.origin) return;
  const path=url.pathname;
  const networkFirst=NETWORK_FIRST.some(asset=>path.endsWith(asset.replace(/^\.\//,''))||asset==='./'&&path.endsWith('/'));
  if(networkFirst){
    event.respondWith((async()=>{
      try{
        const response=await fetch(event.request,{cache:'no-store'});
        if(response&&response.ok){
          const cache=await caches.open(CACHE);
          await cache.put(event.request,response.clone());
        }
        return response;
      }catch(error){
        const cached=await caches.match(event.request);
        return cached||caches.match('./index.html');
      }
    })());
    return;
  }
  event.respondWith(caches.match(event.request).then(cached=>cached||fetch(event.request)));
});
