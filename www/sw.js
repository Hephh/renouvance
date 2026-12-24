'use strict';
/* Keeps the web version working without network. The number changes with each release. */
const NAME='renouvance-1.0.1';
const FILES=['./','index.html','style.css','ledger.js','references.js','store.js','sync.js','art.js','scan.js','share.js','main.js','zxing/reader.js','zxing/zxing_reader.wasm','fonts/marcellus.woff2','fonts/montserrat.woff2','manifest.webmanifest','icons/icon-180.png','icons/icon-192.png','icons/icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(NAME).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(l=>Promise.all(l.filter(n=>n.startsWith('renouvance-')&&n!==NAME).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
 e.respondWith(caches.open(NAME).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)));
});
