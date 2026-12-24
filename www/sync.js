'use strict';
/*
 * Keeps the same ledger on several phones. Each record travels alone, encrypted, with the time of its last change: the
 * latest one wins everywhere. A full copy stays on every phone, so all of them keep working offline and send their
 * changes when the network returns. The database only sees random looking names and encrypted contents.
 */
const Vault=(()=>{
 const enc=new TextEncoder(),dec=new TextDecoder(),MARK='RENOUVANCE1.';
 const text=b=>{let s='';for(const x of b)s+=String.fromCharCode(x);return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');};
 const bytes=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
 const random=n=>crypto.getRandomValues(new Uint8Array(n));
 const join=(...l)=>{const o=new Uint8Array(l.reduce((s,a)=>s+a.length,0));let i=0;for(const a of l){o.set(a,i);i+=a.length;}return o;};
 const hmac=k=>crypto.subtle.importKey('raw',k,{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const mac=async(k,data)=>new Uint8Array(await crypto.subtle.sign('HMAC',await hmac(k),data));
 const digest=async b=>new Uint8Array(await crypto.subtle.digest('SHA-256',b));
 /** Keys of a shared space, all derived from the 128 bit secret carried by the invitation. */
 async function open(secret){
  // HKDF-SHA256, one block for each use.
  const root=await mac(enc.encode('renouvance.partage'),secret),derive=use=>mac(root,join(enc.encode(use),new Uint8Array([1])));
  const room=text(await derive('room')),data=await crypto.subtle.importKey('raw',await derive('data'),'AES-GCM',false,['encrypt','decrypt']),names=await hmac(await derive('names'));
  const with_=(iv,name)=>({name:'AES-GCM',iv,additionalData:enc.encode(room+'/'+name)});
  return {
   secret,room,
   /** Stable name of a record, without revealing what it is. */
   name:async key=>text(new Uint8Array(await crypto.subtle.sign('HMAC',names,enc.encode(key))).slice(0,16)),
   async seal(name,s){const iv=random(12);return text(join(iv,new Uint8Array(await crypto.subtle.encrypt(with_(iv,name),data,enc.encode(s)))));},
   /** Fails when the content was changed, or moved from another record. */
   async open(name,sealed){const all=bytes(sealed);return dec.decode(await crypto.subtle.decrypt(with_(all.slice(0,12),name),data,all.slice(12)));}
  };
 }
 /** Code to send to another phone: a checksum, the secret, then the address of the database. */
 async function invitation(secret,base){const b=join(secret,enc.encode(base));return MARK+text(join((await digest(b)).slice(0,3),b));}
 /** Secret and address found in a message, even with other words around the code. */
 async function read(message){
  const said=String(message||''),msg='Cette invitation est incomplète. Copie de nouveau le message entier.',m=/RENOUVANCE1\.([A-Za-z0-9_-]{30,600})/.exec(said);
  L.check(m,said.includes(MARK)?msg:'Aucune invitation Renouvance dans ce texte. Le code commence par RENOUVANCE1.');
  let all;try{all=bytes(m[1]);}catch(e){throw Error(msg);}const b=all.slice(3),sum=await digest(b);
  L.check(b.length>=20&&[0,1,2].every(i=>sum[i]===all[i]),msg);return {secret:b.slice(0,16),base:dec.decode(b.slice(16))};
 }
 return {open,invitation,read,text,bytes,random};
})();

/** Talks to a Firebase Realtime Database over HTTPS, without any library. */
class Refused extends Error{constructor(code){super('HTTP '+code);this.code=code;}}
const Wire={
 ok:h=>h.endsWith('.firebaseio.com')||h.endsWith('.firebasedatabase.app'),
 /** Checks the address typed by the reader and keeps the part that names the database. */
 address(typed){
  let s=typed.trim(),u;if(!s.includes('://'))s='https://'+s;try{u=new URL(s);}catch(e){throw Error('Cette adresse est incomplète.');}
  L.check(!u.hostname.endsWith('google.com'),'C’est l’adresse de la page Firebase. Copie plutôt celle de ta base, qui finit par firebasedatabase.app ou firebaseio.com.');
  L.check(u.protocol==='https:'&&!u.username&&Wire.ok(u.hostname),'L’adresse doit finir par firebasedatabase.app ou firebaseio.com.');return 'https://'+u.host;
 },
 async send(base,method,path,query='',body){
  const stop=new AbortController(),t=setTimeout(()=>stop.abort(),25000);
  try{
   const r=await fetch(base+path+'.json'+(query?'?'+query:''),{method,body:body&&JSON.stringify(body),signal:stop.signal,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
   if(!r.ok)throw new Refused(r.status);const s=await r.text();return s?JSON.parse(s):null;
  }finally{clearTimeout(t);}
 }
};

const Sync=(()=>{
 const CHUNK=120,ZERO='0000000000000.0000';
 /** Rules to paste in the database. Only somebody who knows the address of a space can reach it. */
 const RULES=JSON.stringify({rules:{renouvance:{$espace:{'.read':'$espace.length === 43','.write':'$espace.length === 43','.validate':"newData.hasChildren(['t'])",
  t:{'.validate':'newData.val() === now'},r:{'.indexOn':'u','.validate':'newData.hasChildren()',$fiche:{'.validate':"$fiche.length === 22 && newData.hasChildren(['d', 'u'])",
  d:{'.validate':'newData.isString() && newData.val().length < 8000'},u:{'.validate':'newData.val() === now'},$autre:{'.validate':false}}},$autre:{'.validate':false}}}}},null,2);
 const hooks={state(){},merged(){}};
 let state='off',ear=null,box=null;
 /* Saved. A record {t: version, h: print of its content, k: kept text, dirty, gone, wait}: the print is empty when the
    ledger does not hold the record, the text is kept for what is not in the ledger and for articles, which may come back. */
 let s={device:'',name:'',clock:ZERO,seen:0,recs:{}};
 const save=()=>Store.setSync(JSON.stringify(s));
 const isLedger=k=>k.startsWith('e/')||k.startsWith('p/')||k==='s/fx';
 /** Short print of a content, to notice that it changed. It never leaves the phone. */
 function print(t){if(t==null)return '';let a=0xdeadbeef,b=0x41c6ce57;for(let i=0;i<t.length;i++){const c=t.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677);}
  a=Math.imul(a^a>>>16,2246822507)^Math.imul(b^b>>>13,3266489909);b=Math.imul(b^b>>>16,2246822507)^Math.imul(a^a>>>13,3266489909);return (b>>>0).toString(36)+'.'+(a>>>0).toString(36)+'.'+t.length;}
 const set=x=>{if(state!==x){state=x;hooks.state();}};
 const on=()=>!!s.secret;
 const pending=()=>Object.entries(s.recs).filter(([k,r])=>r.dirty&&!k.startsWith('d/')).length;

 /* Versions */
 const stamp=(ms,n)=>String(ms).padStart(13,'0')+'.'+n.toString(16).padStart(4,'0');
 /** Hybrid clock: follows the real time, but never goes back behind a change already seen. */
 function tick(){let ms=Number(s.clock.slice(0,13)),n=parseInt(s.clock.slice(14),16);const now=Date.now();if(now>ms){ms=now;n=0;}else if(++n>0xffff){ms++;n=0;}s.clock=stamp(ms,n);return s.clock+'.'+s.device;}
 /** The version right after another one. It wins over that one, and over nothing written since. */
 function after(t){let ms=Number(t.slice(0,13)),n=parseInt(t.slice(14,18),16);if(++n>0xffff){ms++;n=0;}const x=stamp(ms,n);if(x>s.clock)s.clock=x;return x+'.'+s.device;}

 function load(){
  try{const o=JSON.parse(Store.sync()||'null');if(o)s=o;}catch(e){/* Sharing starts again from nothing. */}
  if(!s.device)s.device=[...Vault.random(8)].map(x=>'abcdefghijkmnpqrstuvwxyz23456789'[x&31]).join('');
  if(!s.name)s.name=/iPhone/.test(navigator.userAgent)?'iPhone':/iPad/.test(navigator.userAgent)?'iPad':/Android/.test(navigator.userAgent)?'Téléphone Android':'Ordinateur';
  state=!on()?'off':s.closed?'closed':'away';if(s.journal)land();
 }
 /** Finishes a merge cut halfway by the system. */
 function land(){if(!s.journal)return;Store.merge(new Map(s.journal));delete s.journal;save();}
 /** Reads the ledger and gives a version to everything that changed on this phone since the last look. */
 function look(){
  land();const d=Store.data(),live=L.split(d);
  for(const [k,v] of live){let r=s.recs[k];const h=print(v);if(r&&!r.gone&&h===r.h)continue;r=s.recs[k]={t:tick(),h,dirty:1};if(k.startsWith('p/'))r.k=v;}
  for(const [k,r] of Object.entries(s.recs)){if(!isLedger(k)||r.gone||live.has(k)||r.wait&&!r.h)continue;Object.assign(r,{t:tick(),h:'',gone:1,dirty:1});delete r.wait;}
  return {d,live};
 }
 /** Called after each change made on this phone. It is dated at once, so that the latest one wins even without network. */
 function changed(){if(!on())return;look();save();hooks.state();later(0);if(ear&&!ear.ready)ear.ring();}

 /* Reading */
 async function open(v,id,raw){
  const o=JSON.parse(await v.open(id,raw.d));L.check(/^\d{13}[.][0-9a-f]{4}[.][a-z0-9]{1,12}$/.test(o.t)&&typeof o.k==='string');
  const norm=x=>x==null?null:L.flat(JSON.parse(x));return {key:o.k,t:o.t,time:raw.u,text:norm(o.v),last:norm(o.l)};
 }
 /** A content that does not open was not written by a phone of this space. It is left alone. */
 const list=async(v,o)=>(await Promise.all(Object.entries(o||{}).map(([id,raw])=>open(v,id,raw).catch(()=>null)))).filter(Boolean);
 class Closed extends Error{}
 /** The note left by a change of code stops here: kept with the records, it would close the next space too. */
 const closedBy=g=>g.key==='meta'&&g.text&&JSON.parse(g.text).closed;
 const good=(f)=>{try{f();return true;}catch(e){return false;}};
 /**
  * Decides what the received records change in a ledger. The result always stays readable: an article that is still
  * used cannot disappear, and an operation waits when its article is not known yet.
  */
 function plan(live,all){
  const fresh=new Map(),want=new Map(),changes=new Map(),back=new Map(),hold=new Set(),stock=new Map();
  for(const g of all){const r=s.recs[g.key],o=fresh.get(g.key);if((!r||g.t>r.t)&&(!o||g.t>o.t)){fresh.set(g.key,g);if(isLedger(g.key))want.set(g.key,g.text);}}
  for(const [k,r] of Object.entries(s.recs))if(r.wait&&!want.has(k))want.set(k,r.k);
  for(const [k,v] of live)if(k.startsWith('p/'))stock.set(k.slice(2),JSON.parse(v));
  // Articles first, then the operations that need them.
  for(const [k,v] of want)if(k.startsWith('p/')&&v!=null){const p=JSON.parse(v);if(good(()=>{L.checkProduct(p);L.check(k==='p/'+p.id);})){stock.set(p.id,p);changes.set(k,v);}else hold.add(k);}
  for(const [k,v] of want)if(k.startsWith('e/')){
   if(v==null){if(live.has(k))changes.set(k,null);continue;}
   if(!good(()=>{
    const t=JSON.parse(v);
    for(const id of L.needs(t))if(!stock.has(id)){
     // Article deleted on a phone while another one uses it.
     const p='p/'+id,r=s.recs[p],g=fresh.get(p),last=g&&g.last||(r&&r.gone?r.k:null);
     if(last){const o=JSON.parse(last);L.checkProduct(o);stock.set(id,o);changes.set(p,last);back.set(p,last);}
    }
    L.checkEntry(t,stock);L.check(k==='e/'+t.id);changes.set(k,v);
   }))hold.add(k);
  }
  const used=new Set();for(const [k,v] of new Map([...live,...changes]))if(k.startsWith('e/')&&v!=null)for(const id of L.needs(JSON.parse(v)))used.add('p/'+id);
  for(const [k,v] of want)if(k.startsWith('p/')&&v==null&&live.has(k)&&!changes.has(k)){if(used.has(k))back.set(k,live.get(k));else changes.set(k,null);}
  const fx=want.get('s/fx');if(fx!=null){if(L.validFX(Number(fx)))changes.set('s/fx',fx);else hold.add('s/fx');}
  for(const [k,v] of [...changes])if(v===live.get(k))changes.delete(k);
  return {changes,accept(){
   for(const g of all){
    if(g.t.slice(0,18)>s.clock)s.clock=g.t.slice(0,18);s.seen=Math.max(s.seen,g.time||0);
    // An older version than ours in the space must be sent again, an equal one has arrived.
    const r=s.recs[g.key];if(r&&!fresh.has(g.key))r.dirty=g.t===r.t?0:1;
   }
   for(const [k,g] of fresh){
    const wait=hold.has(k),r=s.recs[k]={t:g.t,h:print(wait?live.get(k):g.text)};if(g.text==null)r.gone=1;if(wait)r.wait=1;
    const keep=g.text==null?g.last:wait||k.startsWith('p/')||!isLedger(k)?g.text:null;if(keep!=null)r.k=keep;
   }
   // Bringing them back must win over the deletion, but not over a change made since by somebody.
   for(const [k,v] of back)s.recs[k]={t:after(s.recs[k].t),h:print(v),k:v,dirty:1};
   for(const [k,r] of Object.entries(s.recs))if(r.wait&&!hold.has(k)){delete r.wait;r.h=print(r.k);if(k.startsWith('e/'))delete r.k;}
  }};
 }
 /**
  * Brings received changes into the ledger. They are noted beforehand with their versions: without that, a phone stopped
  * between the two writings would take them for its own changes and send them again.
  */
 function bring(p){
  const old=JSON.stringify(s);
  try{p.accept();if(p.changes.size){s.journal=[...p.changes];save();Store.merge(p.changes);delete s.journal;}save();}
  catch(e){s=JSON.parse(old);save();throw e;}
 }
 const card=()=>{const t=Date.now();return L.flat({name:s.name,seen:t-t%600000});};
 /** Keeps this phone in the list. A change of code removes the others, sometimes after they have joined again. */
 function present(visit){const k='d/'+s.device,me=s.recs[k],c=card();if(me&&!me.gone&&(!visit||c===me.k))return;s.recs[k]={t:tick(),h:'',k:c,dirty:1};save();}
 async function arrive(v){
  const id=await v.name('meta'),raw=await Wire.send(s.base,'GET',`/renouvance/${v.room}/r/${id}`);if(box!==v)return;
  // Somebody emptied the database. Every phone holds a full copy, so send it again.
  if(!raw){for(const r of Object.values(s.recs))r.dirty=1;s.seen=0;save();}else if(closedBy(await open(v,id,raw)))throw new Closed();
  await pull(v);if(box===v)present(true);
 }
 /** Reads what changed since the last visit, with a small overlap. */
 async function pull(v){
  const from=Math.max(0,s.seen-10000),path=`/renouvance/${v.room}/r`;let o;
  try{o=await Wire.send(s.base,'GET',path,from?'orderBy=%22u%22&startAt='+from:'');}
  catch(e){if(e.code!==400)throw e;o=await Wire.send(s.base,'GET',path);} // The index of the rules is missing: read everything.
  const all=await list(v,o);if(box!==v||!all.length)return;if(all.some(closedBy))throw new Closed();
  const {live}=look(),p=plan(live,all),added=[];bring(p);present(false);
  for(const [k,x] of p.changes)if(x!=null&&k.startsWith('e/')&&!live.has(k))added.push(JSON.parse(x));
  if(p.changes.size)hooks.merged(added);hooks.state();
 }
 /** Sends every change that the space does not have yet. One sending at a time. */
 let sending=Promise.resolve();
 const push=()=>{const p=sending.then(send);sending=p.catch(()=>{});return p;};
 async function send(){
  for(;;){
   const v=box;if(!v)return;const {live}=look(),sent=[];
   for(const [k,r] of Object.entries(s.recs)){
    if(!r.dirty)continue;if(sent.length===CHUNK)break;const text=r.gone?null:r.wait||!isLedger(k)?r.k:live.get(k);if(text==null&&!r.gone)continue;
    const o={k,t:r.t,v:text};if(r.gone&&r.k!=null)o.l=r.k;sent.push([k,r.t,JSON.stringify(o)]);
   }
   save();if(!sent.length){if(s.closing)await close();return;}
   const now={'.sv':'timestamp'},body={};
   await Promise.all(sent.map(async([k,,text])=>{const id=await v.name(k);body['r/'+id]={d:await v.seal(id,text),u:now};}));body.t=now;
   await Wire.send(s.base,'PATCH','/renouvance/'+v.room,'print=silent',body);if(box!==v)return;
   for(const [k,t] of sent){const r=s.recs[k];if(r&&r.t===t)r.dirty=0;}save();
  }
 }
 /** Empties the former space and leaves a note for the phones that still open it. */
 async function close(){
  const code=s.closing,old=await Vault.open(Vault.bytes(code)),id=await old.name('meta'),now={'.sv':'timestamp'};
  await Wire.send(s.base,'PATCH','/renouvance/'+old.room,'print=silent',{r:{[id]:{d:await old.seal(id,JSON.stringify({k:'meta',t:tick(),v:'{"closed":true,"v":1}'})),u:now}},t:now});
  if(s.closing===code){delete s.closing;save();}
 }

 /* Life of the connection. The space carries one bell, rung with each change: it tells when to read. */
 let soon=0;
 function later(ms){
  clearTimeout(soon);soon=setTimeout(async()=>{
   const e=ear;if(!e||!e.ready)return;
   try{await push();if(ear===e&&e.ready)set('live');}
   catch(x){if(x.code===401){set('denied');e.cut();}else later(x instanceof Refused?8000:4000);}
   hooks.state();
  },ms);
 }
 function start(){if(ear||!on()||state==='closed')return;ear=listen();}
 function pause(){const e=ear;ear=null;if(e)e.cut();}
 /** Called when the app leaves the screen. Changes already made are sent first. */
 async function stop(){const e=ear;if(!e)return;if(e.ready)try{await push();}catch(x){/* Sent at the next opening. */}if(ear===e&&document.hidden){pause();if(state!=='closed')set('away');}}
 function listen(){
  const me={ready:false,cut(){if(es)es.close();me.ring();},ring(){if(wake)wake();}};let es=null,wake=null,fails=0;
  const mine=()=>ear===me;
  /** One connection. Ends with the reason of its end. */
  const hear=v=>new Promise(end=>{
   let queue=Promise.resolve(),heard=false,quiet=0;const done=e=>{clearTimeout(quiet);es.close();end({e,heard});};
   // Firebase says something every 30 seconds. Silence means that the line was lost.
   const alive=()=>{clearTimeout(quiet);quiet=setTimeout(()=>done(),75000);};
   const bell=()=>{alive();queue=queue.then(async()=>{if(!mine())return done();if(heard)await pull(v);else await arrive(v);heard=me.ready=true;later(0);}).catch(done);};
   es=new EventSource(`${s.base}/renouvance/${v.room}/t.json`);alive();
   es.addEventListener('put',bell);es.addEventListener('patch',bell);es.addEventListener('keep-alive',alive);
   for(const x of ['cancel','auth_revoked'])es.addEventListener(x,()=>done(new Refused(401)));
   es.onerror=()=>done();me.cut=()=>{done();me.ring();};
  });
  (async()=>{
   await null; // The caller first has to know this listener.
   while(mine()){
    set('connecting');let r={};
    try{
     if(!box)box=await Vault.open(Vault.bytes(s.secret));r=await hear(box);
     // A stream does not tell why it was refused. A plain reading does.
     if(!r.e&&!r.heard&&mine())await Wire.send(s.base,'GET',`/renouvance/${box.room}/t`);
    }catch(e){r.e=e;}
    me.ready=false;if(!mine())return;
    if(r.e instanceof Closed){ear=null;s.closed=1;save();set('closed');return;}
    if(r.e&&!(r.e instanceof Refused))console.warn(r.e);
    set(r.e&&[401,403,404].includes(r.e.code)?'denied':'away');
    const quick=r.heard&&state!=='denied';fails=quick?0:fails+1;
    await new Promise(ok=>{wake=ok;setTimeout(ok,(quick?400:Math.min(60000,900*2**Math.min(7,fails)))+Math.random()*500);});wake=null;
   }
  })();
  return me;
 }

 /* Setting up. A mistake comes back as a sentence to show. */
 const explain=f=>async(...a)=>{
  try{return await f(...a);}
  catch(e){
   if(e instanceof Refused)throw Error(e.code===401?'La base refuse l’accès. Vérifie que les règles Renouvance sont bien publiées.':e.code===404?'Aucune base à cette adresse.':`La base a répondu par une erreur (${e.code}). Réessaie dans un instant.`);
   if(e instanceof Closed)throw Error('Le code vient d’être changé depuis un autre téléphone.');
   if(e instanceof TypeError||e.name==='AbortError')throw Error('Pas de connexion avec la base. Vérifie Internet et l’adresse.');
   throw e;
  }
 };
 function begin(v,base,phone){box=v;s={device:s.device,name:phone.trim()||s.name,secret:Vault.text(v.secret),base,clock:ZERO,seen:0,recs:{}};state='away';}
 function forget(){pause();box=null;s={device:s.device,name:s.name,clock:ZERO,seen:0,recs:{}};save();state='off';hooks.state();}
 /** First phone: opens the space and sends the whole ledger. */
 async function create(address,phone){
  const base=Wire.address(address),v=await Vault.open(Vault.random(16));
  // Refuses a database that everybody can read, then checks that the rules let the space work.
  let wide=true;try{await Wire.send(base,'GET','/','shallow=true');}catch(e){if(e.code!==401)throw e;wide=false;}
  L.check(!wide,'Ta base est ouverte à tout le monde. Colle les règles Renouvance dans l’onglet des règles, publie-les, puis réessaie.');
  await Wire.send(base,'GET',`/renouvance/${v.room}/t`);
  Store.keepAside(true);begin(v,base,phone);s.recs.meta={t:tick(),h:'',k:'{"v":1}',dirty:1};present(true);
  try{await push();}catch(e){forget();Store.keepAside(false);throw e;}start();
 }
 /** Content of a space before joining it. */
 async function preview(message){
  const c=await Vault.read(message),base=Wire.address(c.base),v=await Vault.open(c.secret),all=await list(v,await Wire.send(base,'GET',`/renouvance/${v.room}/r`)),known=new Map(all.map(g=>[g.key,g])),meta=known.get('meta');
  L.check(meta&&meta.text,'Cet espace n’existe plus. Demande une nouvelle invitation.');L.check(!closedBy(meta),'Ce code a été remplacé. Demande la nouvelle invitation.');
  // After a change of code, this phone already shares the history of the space.
  const again=on()&&state==='closed',there=all.filter(g=>g.text!=null);
  return {v,base,all,again,lines:there.filter(g=>g.key.startsWith('e/')).length,phones:there.filter(g=>g.key.startsWith('d/')&&g.key!=='d/'+s.device).map(g=>JSON.parse(g.text).name),
   mine:again?0:[...L.split(Store.data()).keys()].filter(k=>k!=='s/fx'&&!known.has(k)).length};
 }
 /** Joins the space. What it already contains wins, and the rest of this phone is added only if asked. */
 async function enter(p,add,phone){
  pause();
  if(p.again){
   // What went to the former space while it was closing never reached the others: send it again.
   box=p.v;Object.assign(s,{secret:Vault.text(p.v.secret),base:p.base,seen:0,name:phone.trim()||s.name});delete s.closed;state='away';
   const there=new Set(p.all.map(g=>g.key));for(const [k,r] of Object.entries(s.recs))if(!there.has(k))r.dirty=1;bring(plan(look().live,p.all));
  }else{
   Store.keepAside(true);const known=new Set(p.all.map(g=>g.key)),before=Store.load(),live=L.split(Store.data()),drop=new Map();begin(p.v,p.base,phone);
   for(const g of p.all)if(g.t.slice(0,18)>s.clock)s.clock=g.t.slice(0,18);
   // Version zero: what the space knows wins over this phone.
   for(const [k,v] of live)if(k==='s/fx'||known.has(k)){s.recs[k]={t:'0',h:print(v)};if(k.startsWith('p/'))s.recs[k].k=v;}else if(!add)drop.set(k,null);
   try{
    // Operations first removed with what they need: only the final state has to be readable.
    const kept=new Map([...live].filter(([k])=>!drop.has(k))),x=plan(kept,p.all),next=L.apply(Store.data(),new Map([...drop,...x.changes]));L.calc(next,null,true);
    x.accept();Store.replace(JSON.stringify(next));look();save();
   }catch(e){Store.replace(before);forget();throw e;}
  }
  start();hooks.merged([]);hooks.state();
 }
 /** New code for the same database: every record moves to a new space and the old one is closed. */
 async function renew(){
  const old=box||await Vault.open(Vault.bytes(s.secret));box=old;const v=await Vault.open(Vault.random(16));
  // Take the last changes of the other phones before leaving.
  await arrive(old);await push();pause();
  const secret=s.secret,before=Object.entries(s.recs).map(([k,r])=>[k,r.dirty]);
  for(const r of Object.values(s.recs))r.dirty=1;box=v;s.secret=Vault.text(v.secret);save();
  try{await push();}catch(e){box=old;s.secret=secret;for(const [k,x] of before)if(s.recs[k])s.recs[k].dirty=x;save();start();throw e;}
  // The other phones come back in the list once they have the new invitation.
  for(const [k,r] of Object.entries(s.recs))if(k.startsWith('d/')&&k!=='d/'+s.device&&!r.gone)Object.assign(r,{gone:1,t:tick(),dirty:1});
  s.closing=secret;s.seen=0;save();
  // The list first, then the note that brings the other phones here. Both are sent again later if the network stops.
  try{await push();}catch(e){/* Later. */}start();
 }
 /** Stops sharing on this phone. The ledger stays here and in the space. */
 async function leave(){
  pause();const me=s.recs['d/'+s.device];if(me&&state!=='closed'){Object.assign(me,{gone:1,t:tick(),dirty:1});try{if(!box)box=await Vault.open(Vault.bytes(s.secret));await push();}catch(e){/* Without network. */}}forget();
 }
 const card_=r=>{try{return JSON.parse(r.k);}catch(e){return null;}};
 return {
  RULES,hooks,load,start,stop,changed,on,state:()=>state,live:()=>state==='live',create:explain(create),preview:explain(preview),join:explain(enter),renew:explain(renew),leave,
  wake:()=>{if(ear)ear.ring();},phone:()=>s.name,device:()=>s.device,invitation:()=>Vault.invitation(Vault.bytes(s.secret),s.base),
  rename(n){if(!n.trim())return;s.name=n.trim();if(on()){present(true);changed();}else save();},
  /** Names of all the other phones, even those that have left since. */
  names:()=>Object.fromEntries(Object.entries(s.recs).filter(([k,r])=>k.startsWith('d/')&&k!=='d/'+s.device&&r.k).map(([k,r])=>[k.slice(2),(card_(r)||{}).name||''])),
  phones:()=>Object.entries(s.recs).filter(([k,r])=>k.startsWith('d/')&&!r.gone&&card_(r)).map(([k,r])=>({...card_(r),me:k==='d/'+s.device})).sort((a,b)=>b.me-a.me||b.seen-a.seen),
  status(){
   const n=pending(),wait=n?`, ${n} modification${n>1?'s':''} à envoyer`:'';
   return {off:'Désactivée',live:n?'Envoi en cours':'À jour, en direct',connecting:'Connexion'+wait,denied:'Accès refusé par la base'+wait,closed:'Le code a changé, il faut une nouvelle invitation'}[state]||'Hors ligne'+wait;
  }
 };
})();
