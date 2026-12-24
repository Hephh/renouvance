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
  sheet('Synchronisation',`${note('Comptes communs à plusieurs téléphones, par une base Firebase. Données chiffrées sur le téléphone avant envoi. Utilisable hors ligne.')}${Store.aside()?`<div class="links">${button('aside','Reprendre les comptes antérieurs au partage','link')}</div>`:''}`,
   press('share-create','Créer un espace partagé','main')+press('share-join','Rejoindre avec une invitation'));
 }
 function create(){
  sheet('Créer un espace partagé',`${note('Un seul téléphone crée l’espace. Compte Google nécessaire, offre gratuite de Firebase suffisante.')}<ol class="steps tall">
  ${step(1,'Projet Firebase','Projet existant ou nouveau, sans Google Analytics.',`<a class="chip on" href="https://console.firebase.google.com/" target="_blank" rel="noopener noreferrer">${icon('web',18)}Ouvrir Firebase</a>`)}
  ${step(2,'Base de données','Base existante ou nouvelle : Realtime Database, région Belgique, mode verrouillé.')}
  ${step(3,'Règles d’accès','À coller et publier dans l’onglet Règles, à la place des règles existantes.',soft('rules','Copier les règles','copy'))}
  ${step(4,'Adresse de la base','Affichée dans l’onglet Données.')}</ol>
  ${field('url','Adresse de la base','',{max:200,hint:'https://….firebasedatabase.app',end:paste('url'),autocapitalize:'none',spellcheck:'false'})}${named()}`,submit('Créer l’espace'));
  guard=()=>!!val('url');later(async()=>{
   try{Wire.address(val('url'));}catch(e){throw new Wrong('url',e.message);}
   await wait('Vérification de la base…',()=>Sync.create(val('url'),val('phone')));await invite();
  });
 }
 function join(){
  sheet('Rejoindre un espace',`${field('code','Invitation','',{max:1500,hint:'RENOUVANCE1.…',row:true,end:paste('code')})}${named()}`,submit('Continuer'));
  guard=()=>!!val('code');later(async()=>{
   const phone=val('phone');let p;try{await Vault.read(val('code'));}catch(e){throw new Wrong('code',e.message);}
   await wait('Lecture de l’espace…',async()=>{p=await Sync.preview(val('code'));});found(p,phone);
  });
 }
 /** Shows what the space contains before it replaces the ledger of this phone. */
 function found(p,phone){
  let add=p.mine>0;const who=!p.phones.length?'':p.phones.length===1?', partagées avec '+esc(p.phones[0]):`, partagées avec ${p.phones.length} téléphones`;
  sheet('Espace trouvé',`<p>Il contient ${plural(p.lines,'opération')}${who}.</p>${p.mine?note(`${plural(p.mine,'élément')} de ce téléphone absent${p.mine>1?'s':''} de l’espace.`)+segments('keep',['Ajouter à l’espace','Ignorer'],0):''}${note('En cas de doublon, la version de l’espace est conservée. Copie des comptes actuels gardée sur ce téléphone.')}`,submit('Rejoindre l’espace'));
  choose=i=>{add=i==='0';pressed('keep:0',add);pressed('keep:1',!add);};
  later(async()=>{await wait('Connexion…',()=>Sync.join(p,add,phone));undo=null;shut();toast('Téléphone synchronisé');});
 }
 function expired(){sheet('Nouvelle invitation nécessaire',note('Code de l’espace modifié depuis un autre téléphone. Comptes conservés ici, sans mise à jour.'),press('share-join','Saisir la nouvelle invitation','main','paste')+press('share-stop','Arrêter la synchronisation','quiet'));}
 function since(t){
  const m=(Date.now()-t)/60000;if(m<25)return 'Vu à l’instant';if(m<60)return 'Vu il y a moins d’une heure';const iso=L.today(new Date(t));
  return 'Vu '+(m<1440&&iso===L.today()?`il y a ${Math.floor(m/60)} h`:/hui|hier/.test(day(iso))?day(iso):'le '+day(iso));
 }
 function space(){
  sheet('Synchronisation',`<div class="state" role="status"><b id="s-state"></b><p class="note" id="s-help"></p></div><div class="card" id="s-phones"></div><div class="card">${go('share-rename','Renommer ce téléphone')}${go('share-renew','Changer le code')}${go('share-stop','Arrêter sur ce téléphone')}</div>`,press('share-invite','Inviter un téléphone','main','share'));
  const paint=()=>{
   if(!$('#s-state'))return;if(Sync.state()==='closed')return expired();$('#s-state').textContent=Sync.status();
   $('#s-help').textContent=Sync.state()==='denied'?'Règles Renouvance à publier dans la base Firebase.':Sync.live()?'':'Envoi au retour du réseau.';
   $('#s-phones').innerHTML=Sync.phones().map(p=>`<div class="item"><span class="what"><b>${esc(p.name)}</b><small>${p.me?'Ce téléphone':since(p.seen)}</small></span></div>`).join('');
  };live=paint;paint();
 }
 let message='';
 async function invite(){
  const code=await Sync.invitation();message=`Invitation à un espace Renouvance.\nRéglages > Synchronisation > Rejoindre avec une invitation.\n\n${code}`;
  sheet('Inviter un téléphone',`<p class="secret">${code}</p>${note('Ce code donne accès à l’ensemble des comptes. À transmettre uniquement par un canal privé.')}`,press('share-send','Envoyer l’invitation','main','share')+press('share-copy','Copier le message','quiet'));
 }
 function rename(){sheet('Nom de ce téléphone',named(),submit('Enregistrer'));saving=()=>{if(!val('phone'))throw new Wrong('phone','Nom obligatoire.');Sync.rename(val('phone'));shut();draw(true);};}
 function renew(){
  sheet('Changer le code ?',note('L’ancien code cesse de fonctionner. Une nouvelle invitation est nécessaire sur chaque téléphone. Les copies déjà présentes sur un téléphone perdu y restent, sans mise à jour.'),submit('Changer le code').replace('press main','press risk')+press('close','Garder le code actuel','quiet'));
  later(async()=>{await wait('Changement en cours…',Sync.renew);await invite();toast('Le code a changé');});
 }
 const stop=()=>ask('Arrêter la synchronisation ?','Comptes conservés sur ce téléphone, sans mise à jour. Aucun effet sur les autres téléphones.','Arrêter','Annuler',()=>{shut();Sync.leave().then(()=>{draw(true);toast('Synchronisation arrêtée');});});
 async function send(){
  const s=plugin('Share');
  try{if(s)await s.share({text:message});else if(navigator.share)await navigator.share({text:message});else await copy();}catch(e){/* Closed without sending. */}
 }
 async function copy(text=message,said='Invitation copiée'){try{await navigator.clipboard.writeText(text);toast(said);}catch(e){toast('Copie bloquée par le téléphone.');}}
 async function clip(id){try{const t=await navigator.clipboard.readText();if(!t)return toast('Presse-papiers vide.');const i=$('#'+id);i.value=t.trim();clean(i);}catch(e){$('#'+id).focus();toast('Collage automatique bloqué par le téléphone.');}}
 return {open,acts:{'share-create':create,'share-join':join,'share-rename':rename,'share-renew':renew,'share-stop':stop,'share-invite':()=>{invite().catch(fail);},'share-send':send,'share-copy':()=>copy(),rules:()=>copy(Sync.RULES,'Règles copiées'),paste:clip,keep:i=>choose(i),aside:()=>restore(Store.aside())}};
})();
