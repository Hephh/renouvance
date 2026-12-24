'use strict';
/* Sheets of the live sharing: open a space, invite a phone, join, and follow the state. */
const Share=(()=>{
 const step=(n,title,text,more='')=>`<li><b>${title}</b><span class="soft">${text}</span>${more}</li>`;
 const soft=(act,text,sign)=>button(act,icon(sign,18)+text,'chip on');
 const named=()=>field('phone','Nom de ce téléphone',Sync.phone(),{max:30});
 const paste=id=>tool('paste:'+id,'paste','Coller','gold');
 /** Runs a network task: the button waits, then a mistake appears above it. */
 async function wait(text,task){
  const b=$('#sheet .foot button[type=submit]'),s=b.innerHTML;b.disabled=true;b.innerHTML=`<span>${text}</span>`;
  try{await task();}catch(e){if(b.isConnected){b.disabled=false;b.innerHTML=s;}throw e;}
 }
 const later=f=>{saving=()=>{f().catch(fail);};};
 function open(){if(!Sync.on())intro();else if(Sync.state()==='closed')expired();else space();}
 function intro(){
  sheet('Synchronisation',`<p>Une vente saisie sur un téléphone apparaît aussitôt sur les autres.</p>${note('Sans réseau, chacun continue de travailler. Les changements partent quand la connexion revient.')}<div class="tip">${icon('hide',20)}${note('Tes comptes sont chiffrés avant de quitter ton téléphone. Seuls les téléphones que tu invites peuvent les lire.')}</div>${Store.aside()?`<div class="links">${button('aside','Reprendre les comptes d’avant le partage','link')}</div>`:''}`,
   press('share-create','Créer l’espace partagé','main')+press('share-join','J’ai reçu une invitation'));
 }
 function create(){
  sheet('Créer l’espace partagé',`${note('À faire une seule fois, sur un seul téléphone. Il te faut un compte Google. L’offre gratuite de Firebase suffit et ne demande pas de carte bancaire.')}<ol class="steps tall">
  ${step(1,'Crée un projet Firebase','Donne-lui le nom de ton choix. Tu peux refuser Google Analytics.',`<a class="chip on" href="https://console.firebase.google.com/" target="_blank" rel="noopener noreferrer">${icon('web',18)}Ouvrir Firebase</a>`)}
  ${step(2,'Ajoute une base','Dans le menu, ouvre « Realtime Database », puis crée une base de données. Choisis la Belgique et le mode verrouillé.')}
  ${step(3,'Publie les règles Renouvance','Dans l’onglet des règles, efface tout, colle les règles, puis publie.',soft('rules','Copier les règles','copy'))}
  ${step(4,'Colle l’adresse de ta base','Elle s’affiche dans l’onglet des données et commence par https://.')}</ol>
  ${field('url','Adresse de la base','',{max:200,hint:'https://….firebasedatabase.app',end:paste('url'),autocapitalize:'none',spellcheck:'false'})}${named()}`,submit('Créer l’espace'));
  guard=()=>!!val('url');later(async()=>{
   try{Wire.address(val('url'));}catch(e){throw new Wrong('url',e.message);}
   await wait('Vérification de la base…',()=>Sync.create(val('url'),val('phone')));await invite();
  });
 }
 function join(){
  sheet('Rejoindre un espace',`${note('Copie le message reçu, puis colle-le ici en entier.')}${field('code','Invitation','',{max:1500,hint:'RENOUVANCE1.…',row:true,end:paste('code')})}${named()}`,submit('Continuer'));
  guard=()=>!!val('code');later(async()=>{
   const phone=val('phone');let p;try{await Vault.read(val('code'));}catch(e){throw new Wrong('code',e.message);}
   await wait('Lecture de l’espace…',async()=>{p=await Sync.preview(val('code'));});found(p,phone);
  });
 }
 /** Shows what the space contains before it replaces the ledger of this phone. */
 function found(p,phone){
  let add=p.mine>0;const who=!p.phones.length?'':p.phones.length===1?', partagées avec '+esc(p.phones[0]):`, partagées avec ${p.phones.length} téléphones`;
  sheet('Espace trouvé',`<p>Il contient ${plural(p.lines,'opération')}${who}.</p>${p.mine?note(`Ce téléphone a ${plural(p.mine,'élément')} que l’espace n’a pas. Que veux-tu en faire ?`)+segments('keep',['Ajouter à l’espace','Ne pas garder'],0):''}${note('Quand les deux ont la même opération, celle de l’espace est gardée. Une copie des comptes actuels reste sur ce téléphone.')}`,submit('Rejoindre l’espace'));
  choose=i=>{add=i==='0';pressed('keep:0',add);pressed('keep:1',!add);};
  later(async()=>{await wait('Connexion…',()=>Sync.join(p,add,phone));undo=null;shut();toast('Téléphone synchronisé');});
 }
 function expired(){sheet('Nouvelle invitation nécessaire',note('Le code de l’espace a été changé depuis un autre téléphone. Tes comptes sont toujours ici, mais ils ne se mettent plus à jour.'),press('share-join','J’ai la nouvelle invitation','main','paste')+press('share-stop','Arrêter la synchronisation','quiet'));}
 function since(t){
  const m=(Date.now()-t)/60000;if(m<25)return 'Vu à l’instant';if(m<60)return 'Vu il y a moins d’une heure';const iso=L.today(new Date(t));
  return 'Vu '+(m<1440&&iso===L.today()?`il y a ${Math.floor(m/60)} h`:/hui|hier/.test(day(iso))?day(iso):'le '+day(iso));
 }
 function space(){
  sheet('Synchronisation',`<div class="state" role="status"><b id="s-state"></b><p class="note" id="s-help"></p></div><div class="card" id="s-phones"></div><div class="card">${go('share-rename','edit','Renommer ce téléphone','Nom affiché sur les autres')}${go('share-renew','swap','Changer le code','Si un téléphone est perdu ou ne doit plus lire les comptes')}${go('share-stop','close','Arrêter sur ce téléphone','Tes comptes restent ici')}</div>`,press('share-invite','Inviter un téléphone','main','share'));
  const paint=()=>{
   if(!$('#s-state'))return;if(Sync.state()==='closed')return expired();$('#s-state').textContent=Sync.status();
   $('#s-help').textContent=Sync.state()==='denied'?'Ouvre ta base Firebase et vérifie que les règles Renouvance sont publiées.':Sync.live()?'Les changements apparaissent aussitôt quand l’application est ouverte.':'Tu peux continuer. Tout partira au retour du réseau.';
   $('#s-phones').innerHTML=Sync.phones().map(p=>`<div class="item">${medal('phones')}<span class="what"><b>${esc(p.name)}</b><small>${p.me?'Ce téléphone':since(p.seen)}</small></span></div>`).join('');
  };live=paint;paint();
 }
 let message='';
 async function invite(){
  const code=await Sync.invitation();message=`Rejoins mes comptes Renouvance.\n\nDans l’application, ouvre Réglages, puis Synchronisation en direct, et touche « J’ai reçu une invitation ». Colle ce message en entier.\n\n${code}`;
  sheet('Inviter un téléphone',`<p>Envoie ce code à l’autre téléphone, qui doit avoir l’application Renouvance.</p><p class="secret">${code}</p><div class="tip">${icon('warn',20,'bad')}${note('Ce code ouvre tous tes comptes. Envoie-le seulement à une personne de confiance, dans une conversation privée.')}</div>`,press('share-send','Envoyer l’invitation','main','share')+press('share-copy','Copier le message','quiet'));
 }
 function rename(){sheet('Nom de ce téléphone',named(),submit('Enregistrer'));saving=()=>{if(!val('phone'))throw new Wrong('phone','Indique un nom.');Sync.rename(val('phone'));shut();draw(true);};}
 function renew(){
  sheet('Changer le code ?',note('L’ancien code ne donnera plus accès aux comptes. Tous les autres téléphones devront coller la nouvelle invitation. Un téléphone perdu gardera la copie qu’il a déjà, mais ne recevra plus rien.'),submit('Changer le code').replace('press main','press risk')+press('close','Garder le code actuel','quiet'));
  later(async()=>{await wait('Changement en cours…',Sync.renew);await invite();toast('Le code a changé');});
 }
 const stop=()=>ask('Arrêter la synchronisation ?','Tes comptes restent sur ce téléphone, mais ils ne suivront plus les autres. Les autres téléphones continuent entre eux.','Arrêter','Continuer à synchroniser',()=>{shut();Sync.leave().then(()=>{draw(true);toast('Synchronisation arrêtée');});});
 async function send(){
  const s=plugin('Share');
  try{if(s)await s.share({text:message});else if(navigator.share)await navigator.share({text:message});else await copy();}catch(e){/* Closed without sending. */}
 }
 async function copy(text=message,said='Invitation copiée'){try{await navigator.clipboard.writeText(text);toast(said);}catch(e){toast('La copie est bloquée. Sélectionne le texte à la main.');}}
 async function clip(id){try{const t=await navigator.clipboard.readText();if(!t)return toast('Rien à coller pour l’instant.');const i=$('#'+id);i.value=t.trim();clean(i);}catch(e){$('#'+id).focus();toast('Touche longuement le champ, puis Coller.');}}
 return {open,acts:{'share-create':create,'share-join':join,'share-rename':rename,'share-renew':renew,'share-stop':stop,'share-invite':()=>{invite().catch(fail);},'share-send':send,'share-copy':()=>copy(),rules:()=>copy(Sync.RULES,'Règles copiées'),paste:clip,keep:i=>choose(i),aside:()=>restore(Store.aside())}};
})();
