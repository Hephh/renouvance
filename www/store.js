'use strict';
/* Files of the phone. The ledger lives in the storage of the page, which iPhone may empty when space runs out: the
   installed app keeps a second copy in a real file, and the web version asks the browser not to clear it. */
const Native=(()=>{const c=window.Capacitor;return c&&c.isNativePlatform&&c.isNativePlatform()?c:null;})();
const plugin=name=>Native&&Native.Plugins&&Native.Plugins[name]||null;
const Store=(()=>{
 const KEYS=['ledger','previous','aside','sync','prefs'],FILE='comptes.json',at=k=>'renouvance.'+k;
 let timer=0,writing=Promise.resolve();
 const read=k=>localStorage.getItem(at(k))||'';
 function write(k,text){
  try{if(text)localStorage.setItem(at(k),text);else localStorage.removeItem(at(k));}
  catch(e){throw Error('Enregistrement impossible. Espace de stockage peut-être insuffisant.');}
  mirror();
 }
 function mirror(){if(!Native)return;clearTimeout(timer);timer=setTimeout(flush,250);}
 function flush(){
  const fs=plugin('Filesystem');if(!fs)return;clearTimeout(timer);
  const data=JSON.stringify(Object.fromEntries(KEYS.map(k=>[k,read(k)])));
  // One write at a time, to a second file that then takes the place of the first.
  writing=writing.then(async()=>{
   await fs.writeFile({path:FILE+'.new',data,directory:'DATA',encoding:'utf8'});
   await fs.rename({from:FILE+'.new',to:FILE,directory:'DATA',toDirectory:'DATA'}).catch(async()=>{await fs.deleteFile({path:FILE,directory:'DATA'});await fs.rename({from:FILE+'.new',to:FILE,directory:'DATA',toDirectory:'DATA'});});
  }).catch(e=>console.error(e));
 }
 /** Brings the file back when the system has emptied the storage of the page. */
 async function ready(){
  if(!Native){if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});return;}
  if(read('ledger')){mirror();return;}
  const fs=plugin('Filesystem');if(!fs)return;
  for(const path of [FILE,FILE+'.new'])try{
   const r=await fs.readFile({path,directory:'DATA',encoding:'utf8'}),o=JSON.parse(r.data);
   if(o.ledger){for(const k of KEYS)if(o[k])localStorage.setItem(at(k),o[k]);return;}
  }catch(e){/* First opening. */}
 }
 const prefs=()=>{try{return JSON.parse(read('prefs'))||{};}catch(e){return {};}};
 return {
  ready,flush,load:(older=false)=>read(older?'previous':'ledger'),data:()=>JSON.parse(read('ledger')),
  /** Change made on this phone. The former state can be restored. */
  save(text){const old=read('ledger');write('ledger',text);if(old)write('previous',old);},
  /** Changes received from another phone. The former state follows, so that restoring it only cancels local work. */
  merge(changes){
   const next=L.apply(this.data(),changes);L.calc(next,null,true);write('ledger',JSON.stringify(next));
   const old=read('previous');if(old)try{const back=L.apply(JSON.parse(old),changes);L.calc(back,null,true);write('previous',JSON.stringify(back));}catch(e){write('previous','');}
  },
  replace(text){write('ledger',text);write('previous','');},
  keepAside(yes){write('aside',yes?read('ledger'):'');},aside:()=>read('aside'),
  sync:()=>read('sync'),setSync:text=>write('sync',text),
  pref:(k,v)=>{const p=prefs();if(v===undefined)return p[k];p[k]=v;write('prefs',JSON.stringify(p));return v;}
 };
})();
