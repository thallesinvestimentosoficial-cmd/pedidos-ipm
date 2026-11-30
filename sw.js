const CACHE='pedidos-ipm-v141';;
const ASSETS=['./','./index.html','./styles.css','./auth.js','./app.js','./products.json','./manifest.webmanifest','./icon.svg','./apple-touch-icon.png'];
const NETWORK_FIRST=['./index.html','./styles.css','./auth.js','./app.js','./products.json'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS)).then(()=>{if(!self.registration.active)return self.skipWaiting();})));
self.addEventListener("message",event=>{if(event.data?.type==="SKIP_WAITING")self.skipWaiting();});
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET')return;
 const url=new URL(event.request.url),path=url.pathname;
 const networkFirst=NETWORK_FIRST.some(asset=>path.endsWith(asset.replace(/^\.\//,'')));
 if(networkFirst){
  event.respondWith(fetch(event.request).then(response=>{
   if(response&&response.ok){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(event.request,copy));}
   return response;
  }).catch(()=>caches.match(event.request).then(cached=>cached||caches.match('./index.html'))));
  return;
 }
 event.respondWith(caches.match(event.request).then(cached=>cached||fetch(event.request)));
});
