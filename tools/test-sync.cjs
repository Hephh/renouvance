/* Two phones share a ledger through an imitation of Firebase. Usage: node tools/test-sync.cjs (needs Playwright and openssl). */
const {chromium}=require('playwright'),https=require('https'),fs=require('fs'),os=require('os'),path=require('path'),{execFileSync}=require('child_process'),assert=require('node:assert/strict'),serve=require('./serve.cjs');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'sync-'));execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','2','-subj','/CN=x','-keyout',dir+'/k','-out',dir+'/c'],{stdio:'ignore'});
const rooms={},ears=new Map();let last=0,writes=0,wide=false;const seen=[];
const db=https.createServer({key:fs.readFileSync(dir+'/k'),cert:fs.readFileSync(dir+'/c')},(q,r)=>{
 const u=new URL(q.url,'https://x'),m=/^\/renouvance\/([\w-]{43})(?:\/(t|r)(?:\/([\w-]{22}))?)?\.json$/.exec(u.pathname);r.setHeader('access-control-allow-origin','*');r.setHeader('access-control-allow-methods','GET,PATCH');r.setHeader('access-control-allow-headers','content-type');
 if(q.method==='OPTIONS')return r.writeHead(200).end();if(!m){r.writeHead(wide?200:401);return r.end('null');}
 const [,id,part,rec]=m,room=rooms[id]||(rooms[id]={t:null,r:{}});
 if((q.headers.accept||'').includes('event-stream')){r.writeHead(200,{'content-type':'text/event-stream'});r.write(`event: put\ndata: ${JSON.stringify({path:'/',data:room.t})}\n\n`);if(!ears.has(id))ears.set(id,new Set());ears.get(id).add(r);q.on('close',()=>ears.get(id).delete(r));return;}
 if(q.method==='GET'){let o=part==='t'?room.t:rec?room.r[rec]:room.r;if(u.searchParams.get('startAt'))o=Object.fromEntries(Object.entries(o).filter(([,x])=>x.u>=Number(u.searchParams.get('startAt'))));return r.end(JSON.stringify(o&&typeof o==='object'&&!Object.keys(o).length?null:o===undefined?null:o));}
 let b='';q.on('data',x=>b+=x);q.on('end',()=>{writes++;seen.push(b);const now=last=Math.max(Date.now(),last+1),o=JSON.parse(b);for(const [k,v] of Object.entries(o)){if(k==='t')room.t=now;else if(k==='r'){room.r={};for(const [n,x] of Object.entries(v))room.r[n]={d:x.d,u:now};}else room.r[k.slice(2)]={d:v.d,u:now};}
  r.writeHead(204).end();for(const e of ears.get(id)||[])e.write(`event: put\ndata: ${JSON.stringify({path:'/',data:now})}\n\n`);});
});
(async()=>{
 await new Promise(ok=>db.listen(0,'127.0.0.1',ok));const srv=await serve(),b=await chromium.launch({env:Object.fromEntries(Object.entries(process.env).filter(([k])=>!/_proxy$/i.test(k))),args:['--no-proxy-server',`--host-resolver-rules=MAP *.firebasedatabase.app 127.0.0.1:${db.address().port}`]});
 const errors=[],phone=async()=>{const c=await b.newContext({ignoreHTTPSErrors:true,viewport:{width:393,height:852}}),p=await c.newPage();p.setDefaultTimeout(8000);p.on('pageerror',e=>errors.push(e.message));await p.goto(srv.url);await p.waitForSelector('[data-act=scan]');return p;};
 const URL_='https://essai.europe-west1.firebasedatabase.app',until=(p,f,x)=>p.waitForFunction(f,x,{polling:50}),books=p=>p.evaluate(()=>[...L.split(d)].sort().join('\n')),same=async(p,q)=>{for(let i=0;i<80;i++){if(await books(p)===await books(q))return;await p.waitForTimeout(80);}assert.equal(await books(p),await books(q));};
 const make=(p,id,o={})=>p.evaluate(([id,o])=>commit(put('products',{id,name:id,detail:'',icon:'leaf',price:1000,low:1,code:'',supply:false,uses:{},...o}),'ok'),[id,o]),op=(p,kind,pid,qty,o={})=>p.evaluate(([kind,pid,qty,o])=>{const t={...L.blank(kind,'EUR',1),pid,qty,amount:kind==='out'?0:1000,...o};commit(put('entries',t),'ok');return t.id;},[kind,pid,qty,o]);
 try{
  const [x,y]=await Promise.all([phone(),phone()]);
  await make(x,'carton',{supply:true,icon:'box'});await make(x,'omega',{uses:{carton:1},code:'3760123450010'});await op(x,'buy','omega',5);await op(x,'buy','carton',9);await make(y,'zinc');await op(y,'buy','zinc',2);
  wide=true;assert.match(await x.evaluate(u=>Sync.create(u,'A').catch(e=>e.message),URL_),/ouverte à tout le monde/);wide=false;
  // Through the real screens
  await x.click('[data-act="tab:settings"]');await x.click('#page [data-act=share]');await x.click('[data-act=share-create]');await x.fill('#url',URL_);await x.fill('#phone','Téléphone A');await x.click('#sheet button[type=submit]');await x.waitForSelector('.secret');const code=await x.textContent('.secret');await until(x,()=>Sync.live());
  await y.click('[data-act="tab:settings"]');await y.click('#page [data-act=share]');await y.click('[data-act=share-join]');await y.fill('#code','Bonjour, voici : '+code+' merci');await y.fill('#phone','Téléphone B');await y.click('#sheet button[type=submit]');await y.waitForSelector('text=Il contient 2 opérations');await y.click('#sheet button[type=submit]');await until(y,()=>Sync.live());
  await same(x,y);assert.equal(await x.evaluate(()=>d.products.length),3);console.log('Création, invitation et fusion : les deux téléphones ont les mêmes comptes.');
  await op(y,'sale','omega',1,{uses:{carton:1}});await until(x,()=>all.count===1);assert.equal(await x.evaluate(()=>link.names[all.rows[0].t.by]),'Téléphone B');console.log('Une vente faite sur B arrive sur A, signée.');
  // Both offline: the last units are sold twice, an article is deleted while the other sells it, the same record is edited twice.
  for(const p of [x,y]){await p.context().setOffline(true);await p.evaluate(()=>Sync.stop.call&&dispatchEvent(new Event('offline')));}
  await op(x,'sale','omega',4,{uses:{carton:1}});await op(y,'sale','omega',3,{uses:{carton:1}});
  await make(x,'fer');await x.evaluate(()=>commit({...d,products:d.products.filter(p=>p.id!=='fer')},'ok'));
  await make(x,'zinc',{price:1100});await y.waitForTimeout(20);await make(y,'zinc',{price:1200});
  for(const p of [x,y])await p.context().setOffline(false);for(const p of [x,y])await p.evaluate(()=>{for(const id of [1])Sync.wake();});
  await until(x,()=>all.count===8);await until(y,()=>all.count===8);await same(x,y);assert.equal(await x.evaluate(()=>all.stock.get('omega').q),-3);assert.equal(await x.evaluate(()=>d.products.find(p=>p.id==='zinc').price),1200);console.log('Hors ligne des deux côtés : rien n’est perdu, la dernière modification l’emporte.');
  // A deletes an article that B has just used.
  await make(x,'fer');await until(y,()=>d.products.some(p=>p.id==='fer'));await y.context().setOffline(true);await op(y,'buy','fer',1);await x.evaluate(()=>commit(drop('products','fer'),'ok'));await y.context().setOffline(false);await y.evaluate(()=>Sync.wake());
  await until(x,()=>d.products.some(p=>p.id==='fer')&&d.entries.some(t=>t.pid==='fer'));await same(x,y);console.log('Un article supprimé mais utilisé ailleurs revient.');
  // Reload, then undo
  await y.reload();await until(y,()=>typeof Sync!=='undefined'&&Sync.live());await same(x,y);const id=await op(x,'cost','',1,{label:'Colis'});await until(y,i=>d.entries.some(t=>t.id===i),id);await x.evaluate(()=>revert());await until(y,i=>!d.entries.some(t=>t.id===i),id);await same(x,y);
  // New code
  await x.evaluate(()=>Sync.renew());await until(y,()=>Sync.state()==='closed');await op(x,'cost','',1,{label:'Secret'});await y.waitForTimeout(300);assert.equal(await y.evaluate(()=>d.entries.some(t=>t.label==='Secret')),false);
  const next=await x.evaluate(()=>Sync.invitation());assert.match(await y.evaluate(c=>Sync.preview(c).catch(e=>e.message),code),/remplacé/);await y.evaluate(async c=>Sync.join(await Sync.preview(c),true,'B'),next);await until(y,()=>Sync.live()&&d.entries.some(t=>t.label==='Secret'));await same(x,y);console.log('Changement de code : l’ancien ne donne plus rien, le nouveau rétablit tout.');
  await x.waitForTimeout(500);const n=writes;await x.waitForTimeout(1500);assert.equal(writes,n,'les téléphones se répondent sans fin');
  assert(!seen.some(s=>/omega|Colis|3760123450010/.test(s)));assert(!Object.values(rooms).some(r=>JSON.stringify(r).includes('omega')));console.log('La base ne contient aucun texte lisible.');
  await y.evaluate(()=>Sync.leave());assert.equal(await y.evaluate(()=>Sync.on()),false);assert.deepEqual(errors,[]);
 }finally{await b.close();srv.close();db.closeAllConnections();db.close();fs.rmSync(dir,{recursive:true});}
})().catch(e=>{console.error(e);process.exit(1);});
