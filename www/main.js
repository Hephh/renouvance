'use strict';
/* Screens, forms and actions. */
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>Array.from(r.querySelectorAll(s));
const VERSION='1.0.0';

/* Numbers and words */
const group=n=>(n<0?'−':'')+String(Math.abs(n)).replace(/\B(?=(\d{3})+$)/g,'\u202f');
const sum=(c,sign)=>(c<0?'−':'')+group(Math.floor(Math.abs(c)/100))+','+String(Math.abs(c)%100).padStart(2,'0')+'\u00a0'+sign;
const euro=c=>sum(c,'€'),dollar=c=>sum(c,'$'),money=c=>discreet?'•••••':euro(c);
const decimal=c=>(c/100).toFixed(2).replace('.',','),comma=n=>String(n).replace('.',',');
const plural=(n,s)=>group(n)+'\u00a0'+s+(Math.abs(n)>1?'s':'');
const units=n=>plural(n,'unité');
const tone=c=>c<0?'bad':c>0?'good':'';
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
const soft=s=>s.slice(1)===s.slice(1).toLowerCase()?s.toLowerCase():s;
const plain=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const ago=n=>{const x=new Date();x.setDate(x.getDate()-n);return L.today(x);};
const days=new Map();
function day(iso,full=false){const k=iso+full;if(!days.has(k))days.set(k,spell(iso,full));return days.get(k);}
function spell(iso,full){
 if(iso===L.today())return full?'Aujourd’hui':'aujourd’hui';
 if(iso===ago(1))return full?'Hier':'hier';
 const x=new Date(iso+'T12:00:00'),o=full?{weekday:'long',day:'numeric',month:'long'}:{day:'numeric',month:'short'};
 if(x.getFullYear()!==new Date().getFullYear())o.year='numeric';
 const s=x.toLocaleDateString('fr-FR',o);return full?cap(s):s;
}

/* State */
const PAGE=60,TABS=[['home','Accueil'],['journal','Journal'],['stock','Stock'],['report','Bilan']],TITLES={journal:'Journal',stock:'Stock',report:'Bilan',settings:'Réglages'};
const PERIODS=[['all','Toutes les dates'],['today','Aujourd’hui'],['month','Ce mois-ci'],['last','Le mois dernier'],['year','Cette année']];
let d=null,all=null,tab='home',period='all',from=null,to=null,filter='',query='',discreet=false,shown=PAGE,undo=null;
let link={on:false,live:false,text:'',names:{}},theme=0;

/* Storage */
function write(next){
 // A new operation is dated and signed here, so that it keeps its place on every phone.
 const now=Date.now(),x=L.order({...next,entries:next.entries.map(t=>t.at===undefined?{...t,at:now,...(Sync.on()?{by:Sync.device()}:{})}:t)});
 L.calc(x,null,true);const text=JSON.stringify(x);Store.save(text);Sync.changed();return text;
}
function take(text){const x=JSON.parse(text);all=L.calc(x,null,true);d=x;}
const split=L.split;
/** A ledger with one operation or article added or replaced. */
function put(list,x,ledger=d){const l=ledger[list],i=l.findIndex(o=>o.id===x.id);return {...ledger,[list]:i<0?[...l,x]:l.map((o,k)=>k===i?x:o)};}
const drop=(list,id)=>({...d,[list]:d[list].filter(o=>o.id!==id)});
function commit(next,msg){
 const gap=L.gap(all,L.calc(next,null,true));L.check(!gap,gap);
 const old=split(d),want=split(next),keys=[...new Set([...old.keys(),...want.keys()])].filter(k=>old.get(k)!==want.get(k));
 if(!keys.length)return shut();
 take(write(next));const kept=split(d);undo={before:keys.map(k=>[k,old.get(k)]),after:keys.map(k=>[k,kept.get(k)])};
 shut();draw(true);toast(msg,true);
}
/** Cancels the last change only, and refuses when another phone has touched the same record since. */
function revert(){
 if(!undo)return;const now=split(d);let next=d;
 for(const [k,v] of undo.after)L.check(now.get(k)===v,'Annulation impossible : fiche modifiée sur un autre téléphone.');
 for(const [k,v] of undo.before){
  const list=k[0]==='p'?'products':'entries';
  if(k==='s/fx')next={...next,fx:Number(v)};else if(v===undefined)next={...next,[list]:next[list].filter(o=>o.id!==k.slice(2))};else next=put(list,JSON.parse(v),next);
 }
 const gap=L.gap(all,L.calc(next,null,true));L.check(!gap,gap);take(write(next));undo=null;draw(true);toast('Modification annulée');
}

/* Pieces */
const button=(act,html,cls='',more='')=>`<button type="button" class="${cls}" data-act="${esc(act)}" ${more}>${html}</button>`;
const tool=(act,name,said,cls='')=>button(act,icon(name,24),'tool '+cls,`aria-label="${esc(said)}"`);
const press=(act,text,cls='plain',sign='')=>button(act,(sign?icon(sign,20):'')+`<span>${text}</span>`,'press '+cls);
const chip=(act,text,on,sign='')=>button(act,(sign?icon(sign,18):'')+esc(text),'chip',`aria-pressed="${on}"`);
const section=(name,act='',text='')=>`<div class="section"><h2>${name}</h2>${act?button(act,esc(text),'link'):''}</div>`;
const line=(name,value,cls='')=>`<div class="line"><span>${name}</span><b class="${cls}">${value}</b></div>`;
const note=text=>`<p class="note">${text}</p>`;
const gauge=(share,said='')=>`<i class="gauge" ${said?`role="img" aria-label="${said}"`:'aria-hidden="true"'}><i style="width:${Math.max(0,Math.min(1,share))*100}%"></i></i>`;
const segments=(act,names,on)=>`<div class="segments" role="group">${names.map((n,i)=>button(act+':'+i,n,'',`aria-pressed="${i===on}"`)).join('')}</div>`;
const go=(act,name,value='',id='')=>button(act,`<span class="what"><b>${esc(name)}</b></span><small class="value"${id?` id="${id}"`:''}>${esc(value)}</small>${icon('right',18,'soft')}`,'item menu');
const empty=(text,act='',name='')=>`<div class="card empty"><p>${text}</p>${act?button(act,name,'link'):''}</div>`;
const isUsed=id=>d.entries.some(t=>t.pid===id);
/** One operation in a list. The extra columns only show on a large screen. */
function row(r,dated=true){
 const {t,p}=r,sale=t.kind==='sale',out=t.kind==='out',flow=sale?r.net:out?0:-r.gross,who=link.names[t.by],usual=t.method==='Non précisé'?'':t.method;
 const kind=L.kindName[t.kind]+(dated?', '+day(t.date):''),pay=!dated&&usual?`<span class="then">, ${esc(soft(usual))}</span>`:'',more=!dated&&t.note&&!out?`<span class="also">, ${esc(t.note)}</span>`:'';
 const value=discreet?'•••••':out?'−'+units(t.qty):(flow>0?'+':flow<0?'−':'')+euro(Math.abs(flow));
 const below=!t.paid?`<small class="bad">${sale?'À encaisser':'À payer'}</small>`:t.currency==='USD'&&!out&&!discreet?`<small>${dollar(r.original-t.fee)}</small>`:'';
 const each=out||t.kind==='cost'?'':discreet?'•••••':t.currency==='USD'?dollar(sale?t.amount:Math.round(t.amount/t.qty)):euro(sale?t.amount:Math.round(t.amount/t.qty));
 return button('entry:'+t.id,`<span class="what"><b>${esc(p?p.name:t.label)}${t.qty>1&&!out?' × '+group(t.qty):''}</b><small>${kind}${pay}${who?', '+esc(who):''}${more}</small></span>
 <span class="cell">${esc(out?t.note:t.paid?cap(usual):usual||'En attente')}</span><span class="cell end">${each}</span><span class="cell end">${sale?money(r.margin):out?money(-r.direct):''}</span>
 <span class="worth ${sale?'good':''}"><b>${value}</b>${below}</span>`,'item');
}
const boxed=(list,none)=>list.length?`<div class="card">${list.join('')}</div>`:none;

/* Page */
function nav(){
 const one=([k,name])=>button('tab:'+k,icon(k,24)+`<span>${name}</span>`,'slot',k===tab?'aria-current="page"':'');
 return one(TABS[0])+one(TABS[1])+button('scan',icon('scan',28),'plus','aria-label="Scanner un code-barres"')+one(TABS[2])+one(TABS[3]);
}
const bell=()=>link.on?tool('share',link.live?'sync':'away','Synchronisation : '+link.text,link.live?'gold':'soft'):'';
function header(){
 const own=tab==='settings';
 return `<header>${tab==='home'?`<h1>${brand()}</h1>`:(own?tool('tab:home','left','Retour','back'):'')+`<h1>${TITLES[tab]}</h1>`}
 ${own?'':`${discreet&&tab!=='home'?tool('hide','hide','Afficher les montants','gold'):''}<span id="bell">${bell()}</span>${tool('add','plus','Ajouter une opération')}${tool('tab:settings','sliders','Réglages')}`}</header>`;
}
/** Some amounts keep one line and shrink instead of being cut. */
function fit(root=document){
 for(const e of $$('.shrink',root)){e.style.fontSize='';const w=e.clientWidth,s=e.scrollWidth;if(w&&s>w)e.style.fontSize=Math.max(11,Math.floor(parseFloat(getComputedStyle(e).fontSize)*w/s))+'px';}
}
function draw(stay=false){
 days.clear();const page=$('#nav')&&$('#page'),here=document.activeElement&&document.activeElement.dataset.act,top=page?page.scrollTop:0;
 const html=`<div class="wrap${stay?'':' in'}">${header()}${{home,journal,stock,report,settings}[tab]()}</div>`;
 if(page){$('#nav').innerHTML=nav();page.innerHTML=html;page.scrollTop=stay?top:0;}
 else $('#app').innerHTML=`${defs()}<nav id="nav" aria-label="Navigation">${nav()}</nav><main id="page">${html}</main>`;
 fit($('#page'));for(const e of $$('.strip [aria-pressed=true]'))reveal(e);
 if(here&&$('#veil').hidden)refocus(here);
}
/** Moves a strip sideways so that its chosen value stays in sight. */
function reveal(e){const s=e.closest('.strip'),a=e.offsetLeft-s.offsetLeft,end=a+e.offsetWidth+36-s.clientWidth;if(end>s.scrollLeft)s.scrollLeft=end;}
function refocus(act){const b=$$('[data-act]').find(b=>b.dataset.act===act);if(b)b.focus({preventScroll:true});}

/* Home */
function home(){
 const one=all.rows.slice(0,8);
 if(!d.products.length&&!one.length)return welcome();
 return `<div class="two"><div>${balance()}<div class="actions">${press('new:sale','Vente','main','plus')}${press('new:buy','Achat','plain','buy')}${press('new:cost','Frais','plain','cost')}</div>${notices()}${recent()}${supplies()}</div>
 <div>${section('Dernières opérations',one.length?'tab:journal':'','Tout voir')}<div class="last">${boxed(one.map(r=>row(r)),empty('Aucune opération.','add','Ajouter une opération'))}</div></div></div>`;
}
/** Nothing is known yet: the only useful step is the first article. */
function welcome(){
 return `<div class="welcome">${seal(120,'big-seal')}<h2>Aucun produit au catalogue</h2>
 ${press('scan','Scanner un produit','main','scan')}${press('refs','Références '+Refs.BRAND)}<div class="links">${button('product:new','Ajouter sans code-barres','link')}${button('import','Restaurer une sauvegarde','link')}${button('share','Rejoindre un espace partagé','link')}</div></div>`;
}
function balance(){
 const flow=(name,c)=>`<div><small>${name}</small><b class="shrink">${money(c)}</b></div>`;
 return `<section class="plate"><div class="top"><span class="shrink">Solde des opérations</span>${tool('hide',discreet?'hide':'eye',discreet?'Afficher les montants':'Masquer les montants')}</div>
 <p class="total shrink">${money(all.cash)}</p><div class="flows">${flow('Encaissé',all.received)}${flow('Décaissé',all.spent)}</div></section>`;
}
function notices(){
 const l=all.all.filter(a=>a.q<0).map(a=>['item:'+a.p.id,'warn',`${esc(a.p.name)} : stock négatif (−${group(-a.q)})`]);
 const a=all.dueIn,b=all.dueOut;if(a+b>0)l.push(['pending','clock',a&&b?`${money(a)} à encaisser et ${money(b)} à payer`:a?money(a)+' à encaisser':money(b)+' à payer']);
 if(backupDue())l.push(['export:json','save','Aucune sauvegarde depuis 30 jours']);
 return l.slice(0,3).map(([act,sign,text])=>button(act,`${icon(sign,22)}<span>${text}</span>${icon('right',18)}`,'notice')).join('');
}
const isLow=a=>a.q<=a.p.low;
/** The articles that moved last. The whole list is in the stock. */
function recent(){
 const fresh=new Map();all.rows.forEach((r,i)=>{if(r.p&&!fresh.has(r.p.id))fresh.set(r.p.id,i);});
 const rank=a=>fresh.has(a.p.id)?fresh.get(a.p.id):1e9,items=[...all.items].sort((a,b)=>rank(a)-rank(b)).slice(0,5);
 return section('Stock',items.length?'tab:stock':'','Tout voir')+boxed(items.map(article),empty('Aucun produit.','scan','Scanner un produit'));
}
function article(a){
 const {p,q}=a,low=isLow(a);
 return button('item:'+p.id,`<span class="what"><b>${esc(p.name)}</b><small>${esc([p.detail,money(p.price)].filter(Boolean).join(', '))}</small></span><span class="worth count ${low?'bad':''}"><strong>${group(q)}</strong>${low?`<small class="bad">${q<=0?'Épuisé':'Stock bas'}</small>`:''}</span>`,'item',`aria-label="${esc(p.name)}, ${units(q)} en stock${discreet?'':`, prix ${euro(p.price)}`}"`);
}
function supplies(){
 if(!all.supplies.length)return '';
 return `<div class="card">${all.supplies.map(a=>{const miss=a.need-a.q;
  return button('item:'+a.p.id,`<span class="what"><b>${esc(a.p.name)}</b><small class="${miss>0?'bad':''}">${miss>0?`Manque ${units(miss)} pour le stock actuel`:esc(a.p.detail||'Fourniture')}</small></span><span class="worth ${isLow(a)?'bad':''}"><b>${units(a.q)}</b></span>`,'item');}).join('')}</div>`;
}

/* Journal */
const KINDS=[['','Tout'],['sale','Ventes'],['buy','Achats'],['cost','Frais'],['out','Sorties'],['pending','En attente']];
const periodName=()=>{const p=PERIODS.find(p=>p[0]===period);return p?p[1]:from===to?day(from,true):`Du ${day(from)} au ${day(to)}`;};
function journal(){
 return `<div class="find box">${icon('search',22)}<input type="search" id="find" autocomplete="off" enterkeyhint="search" placeholder="Produit, code, note, date" value="${esc(query)}" aria-label="Rechercher dans le journal">${button('wipe',icon('close',22),'tool soft',`aria-label="Effacer la recherche" id="wipe" ${query?'':'hidden'}`)}</div>
 <div class="strip">${chip('dates',period==='all'?'Dates':periodName(),period!=='all','calendar')}${KINDS.map(([k,n])=>chip('filter:'+k,n,filter===k)).join('')}</div><div id="rows">${rows()}</div>`;
}
function found(){
 const words=plain(query.trim()).split(/\s+/).filter(Boolean);
 return L.calc(d,from?{start:from,end:to}:null,true).rows.filter(({t,p,gross})=>{
  if(filter&&(filter==='pending'?t.paid:t.kind!==filter))return false;if(!words.length)return true;
  const text=plain([p?p.name:'',p?p.code:'',t.label,t.note,t.method,L.kindName[t.kind],t.date,day(t.date,true),euro(gross),link.names[t.by]||''].join(' '));return words.every(w=>text.includes(w));
 });
}
function rows(){
 const list=found(),narrow=query.trim()||filter||from;
 if(!list.length)return narrow?empty('Aucune opération ne correspond.','reset','Tout afficher'):empty('Aucune opération.','add','Ajouter une opération');
 const total=k=>list.reduce((s,r)=>s+(k==='sale'?r.t.kind==='sale'?r.gross:0:r.t.kind==='buy'||r.t.kind==='cost'?r.gross:0),0),sales=total('sale'),spent=total('');
 let s=`<p class="note found">${plural(list.length,'opération')}${sales?`, ${money(sales)} de ventes`:''}${spent?`, ${money(spent)} d’achats et de frais`:''}.</p><div class="cols" aria-hidden="true"><span>Opération</span><span>Paiement</span><span>Prix unitaire</span><span>Marge</span><span>Montant</span></div>`,last=null;
 for(const r of list.slice(0,shown)){if(r.t.date!==last){s+=`${last===null?'':'</div>'}<h3 class="day">${day(r.t.date,true)}</h3><div class="card wide">`;last=r.t.date;}s+=row(r,false);}
 return s+'</div>'+(list.length>shown?press('more','Afficher la suite'):'');
}
function setPeriod(id,a=null,b=null){
 const n=new Date(),y=n.getFullYear(),m=n.getMonth(),f=(y,m,k)=>L.today(new Date(y,m,k));period=id;
 [from,to]={today:[L.today(),L.today()],month:[f(y,m,1),f(y,m+1,0)],last:[f(y,m-1,1),f(y,m,0)],year:[f(y,0,1),f(y,11,31)],custom:[a,b]}[id]||[null,null];
 shown=PAGE;shut();draw();
}
function dates(){
 sheet('Période',`<div class="card">${PERIODS.map(([k,n])=>button('period:'+k,`<span>${n}</span>${k===period?icon('check',22):''}`,'pickrow',`aria-pressed="${k===period}"`)).join('')}</div>
 <h3>Choisir deux dates</h3><div class="pair">${field('start','Du',from||ago(30),{type:'date',max:L.today()})}${field('end','Au',to&&to<L.today()?to:L.today(),{type:'date',max:L.today()})}</div>`,submit('Afficher ces dates'));
 saving=()=>{const a=val('start'),b=val('end');if(!L.validDate(a))throw new Wrong('start','Date obligatoire.');if(!L.validDate(b))throw new Wrong('end','Date obligatoire.');setPeriod('custom',a<b?a:b,a<b?b:a);};
}

/* Stock */
let seek='';
function stock(){
 return `<div class="two"><div>${note(`${plural(all.qty,'unité')}, valeur d’achat ${money(all.value)}${all.supplies.length?' (fournitures comprises)':''}`)}
 ${all.items.length>6?`<div class="find box">${icon('search',22)}<input type="search" id="seek" autocomplete="off" enterkeyhint="search" placeholder="Nom ou code-barres" value="${esc(seek)}" aria-label="Chercher un article"></div>`:''}<div id="articles">${articles()}</div>
 <div class="pair">${press('scan:stock','Scanner','main','scan')}${press('product:new','Nouvel article')}</div><div class="links">${button('refs','Références '+Refs.BRAND,'link')}</div></div>
 <div>${section('Fournitures','product:supply','Ajouter')}${supplies()||empty('Aucune fourniture.')}${all.items.length?`${section('Valeur de vente du stock','prices','Prix')}<div class="card pad"><p class="big shrink">${money(all.potential)}</p>${note('Hors remises et frais de vente.')}${all.supplies.filter(a=>a.need).map(a=>line(esc(a.p.name)+(a.q<a.need?' à racheter':' après les ventes'),units(Math.abs(a.q-a.need)),a.q<a.need?'bad':'')).join('')}</div>`:''}</div></div>`;
}
function articles(){
 const words=plain(seek.trim()).split(/\s+/).filter(Boolean),items=all.items.filter(({p})=>words.every(w=>plain(p.name+' '+p.detail+' '+p.code).includes(w))).sort((a,b)=>a.p.name.localeCompare(b.p.name,'fr'));
 return boxed(items.map(article),empty(seek?'Aucun article ne correspond.':'Aucun produit.'));
}
const rateTile=(name,value,id)=>button('price:'+id,`<small>${name}</small><b class="shrink">${value}</b>${icon('edit',18)}`,'rate');
/** What one unit earns, before fees and taxes. */
const gainText=(cost,price)=>price>0?`<p class="gain ${price<cost?'bad':''}">${price<cost?'Perte':'Marge'} : ${euro(Math.abs(price-cost))} par unité, ${Math.round(100*Math.abs(price-cost)/price)}\u00a0% du prix</p>`:'';
function item(id){
 const a=all.stock.get(id);if(!a)return shut();
 const {p,q,cost}=a,sale=L.isItem(p),low=isLow(a),uses=Object.entries(p.uses).filter(([k])=>all.stock.has(k));
 const state='unité'+(q>1?'s':'')+' en stock',own=all.rows.filter(r=>r.t.pid===id||r.t.uses[id]);
 const used=r=>button('entry:'+r.t.id,`<span class="what"><b>${esc(r.p.name)}${r.t.qty>1?' × '+group(r.t.qty):''}</b><small>Vente, ${day(r.t.date)}</small></span><span class="worth"><b>−${units(r.t.qty*r.t.uses[id])}</b></span>`,'item');
 sheet(p.name,`<div class="about"><strong class="${low?'bad':''}">${group(q)}</strong><div><p class="${low?'bad':''}">${q<=0?'Épuisé':low?state+', stock bas':state}</p>${p.detail?`<small>${esc(p.detail)}</small>`:''}</div></div>
 <div class="pair">${sale?q>0?press(`new:sale:${id}`,'Vendre','main','stock')+press(`receive:${id}`,'Ajouter','plain','plus'):press(`receive:${id}`,'Ajouter du stock','main','plus'):press(`receive:${id}`,'Ajouter','main','plus')+press(`new:out:${id}`,'Sortie','plain','out')}</div>
 <div class="rates">${rateTile('Prix d’achat',p.cost===undefined?'À indiquer':money(p.cost),id)}${sale?rateTile('Prix de vente',money(p.price),id):''}</div>${sale&&p.cost!==undefined&&!discreet?gainText(p.cost,p.price):''}
 <div class="card pad">${line('Valeur d’achat en stock',money(cost))}${line('Coût moyen par unité',q>0?money(Math.round(cost/q)):'Aucun stock')}${uses.length?line('Utilisé à chaque vente',uses.map(([k,n])=>`${group(n)} × ${esc(all.stock.get(k).p.name)}`).join('<br>')):''}${sale?line('Unités vendues',group(a.sold))+line('Marge cumulée',money(a.margin),tone(a.margin)):''}${line('Code-barres',p.code?esc(p.code):button('product:'+id+'::scan','Scanner','link'),'code')}</div>
 <div class="links">${button('product:'+id,'Modifier l’article','link')}${sale?button(`new:out:${id}`,'Sortie de stock','link'):''}</div>${section('Historique')}${boxed(own.slice(0,25).map(r=>r.t.pid===id?row(r):used(r)),empty('Aucune opération.'))}`);
 live=()=>{const y=$('#form').scrollTop;item(id);if($('#form'))$('#form').scrollTop=y;};
}

/* Report */
function report(){
 const s=from?L.calc(d,{start:from,end:to},true):all,other=s.costs+s.waste,spent=s.buys+s.costs+s.fees;
 const text=!s.rows.length?'Aucune opération sur cette période.':!s.count?'Aucune vente sur cette période.':`${plural(s.count,'unité')} vendue${s.count>1?'s':''}, marge ${money(s.margin)}, autres frais et sorties ${money(other)}`;
 const parts=[['Produits',s.group.items],['Fournitures',s.group.supply],['Frais',s.group.cost+s.group.fee]].filter(p=>p[1]).sort((a,b)=>b[1]-a[1]);
 return `<div class="strip first">${PERIODS.map(([k,n])=>chip('period:'+k,n,period===k)).join('')}${chip('dates',period==='custom'?periodName():'Choisir',period==='custom')}</div>
 <div class="two"><div><h2 class="lead">Résultat estimé</h2><p class="result shrink ${s.result>0?'good':''}">${money(s.result)}</p>${note(text)}${months()}${section('Compte de résultat','explain','Méthode')}
 <div class="card pad">${line('Ventes après remises',money(s.sales))}${line('Coût des articles vendus',money(-s.cogs))}${line('Frais de vente',money(-s.fees))}<hr>${line('Marge sur les ventes',money(s.margin),tone(s.margin))}${line('Autres frais',money(-s.costs))}${line('Sorties sans vente',money(-s.waste))}<hr>${line('Résultat avant impôts',money(s.result),tone(s.result))}</div></div>
 <div>${section('Dépenses')}<div class="card pad">${spent?parts.map(([n,c])=>`<div class="part"><span>${n}</span><small>${Math.round(100*c/spent)}\u00a0%</small><b>${money(c)}</b>${gauge(c/spent)}</div>`).join('')+line('Total',money(spent)):note('Aucune dépense sur cette période.')}</div>
 ${s.items.length?section('Marge par produit'):''}${boxed([...s.items].sort((a,b)=>b.margin-a.margin).slice(0,30).map(a=>button('item:'+a.p.id,`<span class="what"><b>${esc(a.p.name)}</b><small>${a.sold?`${group(a.sold)} vendue${a.sold>1?'s':''}, ${money(a.sales)}`:'Aucune vente'}</small></span><span class="worth ${tone(a.margin)}"><b>${money(a.margin)}</b></span>`,'item')),'')}
 ${section('Trésorerie')}<div class="card pad">${line('Encaissé',money(s.received))}${line('Décaissé',money(-s.spent))}<hr>${line('Solde',money(s.cash),tone(s.cash))}${s.dueIn?line('À encaisser',money(s.dueIn)):''}${s.dueOut?line('À payer',money(s.dueOut)):''}${line('Valeur du stock aujourd’hui',money(all.value))}</div>${note('Estimation de gestion, avant impôts et cotisations.')}</div></div>`;
}
/** Sales of the last six months. One series, so no legend, and each bar gives its own month. */
let monthOn=5;
const monthData=()=>Array.from({length:6},(_,i)=>{const n=new Date(),a=new Date(n.getFullYear(),n.getMonth()-5+i,1),b=new Date(n.getFullYear(),n.getMonth()-4+i,0),s=L.calc(d,{start:L.today(a),end:L.today(b)},true);return {sales:s.sales,count:s.count,name:a.toLocaleDateString('fr-FR',{month:'short'}).replace('.',''),full:cap(a.toLocaleDateString('fr-FR',{month:'long',year:'numeric'}))};});
const monthText=m=>`<b class="big shrink">${money(m.sales)}</b><small>${m.full}, ${plural(m.count,'unité')} vendue${m.count>1?'s':''}</small>`;
function months(){
 const m=monthData(),top=Math.max(...m.map(x=>x.sales));if(!top)return '';
 return `${section('Ventes par mois')}<div class="card pad"><div id="month" role="status">${monthText(m[monthOn])}</div><div class="months">${m.map((x,i)=>button('month:'+i,`<i style="--h:${x.sales>0?Math.max(2.5,Math.round(100*x.sales/top)):0}"></i><small>${x.name}</small>`,'',`aria-pressed="${i===monthOn}" aria-label="${x.full}, ${money(x.sales)}"`)).join('')}</div></div>`;
}
function explain(){
 sheet('Méthode de calcul',[['Solde des opérations','Encaissements moins décaissements. Une opération en attente est comptée une fois réglée, à sa date d’origine.'],
  ['Coût des articles vendus','Coût moyen pondéré, recalculé à chaque achat, fournitures comprises.'],
  ['Marge et résultat','Marge : ventes après remises, moins frais de vente et coût des articles vendus. Résultat : marge moins autres frais et sorties sans vente, opérations en attente comprises.'],
  ['Dollars et arrondis','Montant en dollars divisé par le taux de l’opération, arrondi au centime.'],
  ['Limites','Estimation de gestion, hors impôts, cotisations et dépenses non saisies.']].map(([a,b])=>`<h3 class="gold">${a}</h3>${note(b)}`).join(''));
}

/* Settings */
const OFFER='Désactivée';
const themes=['Système','Clair','Sombre'],backupDue=()=>{const last=Store.pref('saved')||'';return d.entries.length>=10&&last<ago(30);};
function settings(){
 const last=Store.pref('saved')||'';
 return `<div class="two"><div>${section('Appareils')}<div class="card">${go('share','Synchronisation',link.on?link.text:OFFER,'linked')}</div>
 ${section('Apparence')}${segments('theme',themes,theme)}
 ${section('Comptes')}<div class="card">${go('rate','Taux de change',`1 € = ${comma(d.fx)} $`)}${go('explain','Méthode de calcul')}</div></div>
 <div>${section('Sauvegarde')}<div class="card">${go('export:json','Sauvegarder',last?day(last):'Jamais')}${go('import','Restaurer une sauvegarde')}${go('previous','Revenir à la copie précédente')}${go('export:csv','Exporter le journal','CSV')}</div>
 ${note('Fichiers de sauvegarde non chiffrés, à conserver en lieu sûr.')}<div class="colophon"><small>Renouvance ${VERSION}</small></div></div></div>`;
}
/** The share sheet lets an iPhone put the file in Files, Mail or Messages. A computer downloads it. */
async function exportFile(type){
 const data=type==='csv'?L.csv(d):JSON.stringify(d),name='Renouvance-'+L.today()+'.'+type,mime=type==='csv'?'text/csv':'application/json';
 try{
  const fs=plugin('Filesystem'),sh=plugin('Share');
  if(fs&&sh){const r=await fs.writeFile({path:name,data,directory:'CACHE',encoding:'utf8'});await sh.share({title:name,files:[r.uri]});}
  else{
   const f=new File([data],name,{type:mime}),touch=matchMedia('(pointer:coarse)').matches;
   if(touch&&navigator.canShare&&navigator.canShare({files:[f]}))await navigator.share({files:[f]});
   else{const a=document.createElement('a'),url=URL.createObjectURL(f);a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),4000);}
  }
  if(type==='json')Store.pref('saved',L.today());if($('#veil').hidden)draw(true);
 }catch(e){if(e.name!=='AbortError'&&!/cancel/i.test(e.message||'')){console.error(e);toast('Le fichier n’a pas pu être créé.');}}
}

/* Sheets */
let opener='',guard=null,saving=null,live=null,leaving=0,choose=()=>{},typed=()=>{};
const val=id=>$('#'+id)?$('#'+id).value.trim():'';
/** A mistake tied to one field, shown in place. */
class Wrong extends Error{constructor(at,msg){super(msg);this.at=at;}}
const number=id=>{const s=val(id).replace(',','.');if(!/^(\d+\.?\d*|\.\d+)$/.test(s))throw new Wrong(id,'Nombre invalide.');return Number(s);};
const whole=id=>{const n=number(id);if(!Number.isInteger(n))throw new Wrong(id,'Nombre entier attendu.');return n;};
const cents=id=>val(id)?Math.round(number(id)*100):0;
function field(id,name,value='',{type='text',max=60,hint='',end='',row=false,...more}={}){
 const n=type==='decimal'||type==='numeric',extra=Object.entries(more).map(([k,v])=>`${k}="${esc(v)}"`).join(' ');
 const input=row?`<textarea id="${id}" rows="1" maxlength="${max}" placeholder="${esc(hint)}">${esc(value)}</textarea>`:`<input id="${id}" type="${n?'text':type}" ${n?`inputmode="${type}" data-n`:''} ${type==='date'?'':`maxlength="${max}"`} value="${esc(value)}" placeholder="${esc(hint)}" autocomplete="off" ${extra}>`;
 return `<div class="field"><label for="${id}">${name}</label><div class="box">${input}${end}</div><small class="why" role="alert" hidden></small></div>`;
}
const submit=text=>`<p class="alert" id="alert" role="alert" hidden></p><button type="submit" form="form" class="press main"><span>${text}</span></button>`;
function sheet(title,body,foot=''){
 clearTimeout(leaving);const v=$('#veil'),s=$('#sheet');if(v.hidden)opener=document.activeElement&&document.activeElement.dataset.act||opener;
 const other=$('#sheet-title');if(!v.hidden&&other&&other.textContent!==title){s.style.animation='none';s.getBoundingClientRect();s.style.animation='';}
 guard=saving=live=null;choose=typed=()=>{};v.hidden=false;v.classList.remove('leave');s.style.transform='';$('#app').inert=true;
 s.innerHTML=`<div class="grab"><i></i><div class="head"><h2 id="sheet-title">${esc(title)}</h2>${tool('close','close','Fermer','soft')}</div></div><form class="body" id="form" novalidate>${body}</form>${foot?`<div class="foot">${foot}</div>`:''}`;
 s.focus({preventScroll:true});toastOff();fit(s);
}
function shut(){
 const v=$('#veil');if(v.hidden||v.classList.contains('leave'))return;
 guard=saving=live=null;$('#app').inert=false;v.classList.add('leave');clearTimeout(leaving);
 leaving=setTimeout(()=>{v.hidden=true;$('#sheet').textContent='';},matchMedia('(prefers-reduced-motion:reduce)').matches?0:210);if(opener)refocus(opener);opener='';
}
/** Closes the sheet, after a warning when something was typed, then goes on. */
function leave(then=()=>{}){
 if(!guard||!guard()){shut();return then();}
 $('#sheet').style.transform='';ask('Abandonner la saisie ?','Les informations saisies ne seront pas enregistrées.','Abandonner','Continuer la saisie',()=>{shut();then();});
}
let answer=null;
function ask(title,text,yes,no,then,risk=true){
 answer=then;$('#sheet').inert=$('#app').inert=true;$('#doubt').hidden=false;const s=$('#ask');
 s.innerHTML=`<div class="grab"><i></i><div class="head"><h2 id="ask-title">${title}</h2></div></div><div class="body">${note(text)}</div><div class="foot">${press('yes',yes,risk?'risk':'main')}${press('no',no,'quiet')}</div>`;s.focus({preventScroll:true});
}
function told(yes){
 const then=answer;answer=null;$('#doubt').hidden=true;$('#sheet').inert=false;$('#app').inert=!$('#veil').hidden;if(!$('#veil').hidden)$('#sheet').focus({preventScroll:true});if(yes&&then)then();
}
function fail(e){
 if(!(e instanceof Wrong)&&e.constructor!==Error){console.error(e);e={message:'Action impossible.'};}
 const w=e.at&&$('#'+e.at);
 if(w){const f=w.closest('.field'),y=$('.why',f),p=f.closest('details');if(p)p.open=true;f.classList.add('wrong');w.setAttribute('aria-invalid','true');y.textContent=e.message;y.hidden=false;w.focus({preventScroll:true});f.scrollIntoView({block:'center'});return;}
 const a=$('#alert');if(a&&!$('#veil').hidden){a.textContent=e.message;a.hidden=false;}else toast(e.message);
}
let timer=0;
function toastOff(){clearTimeout(timer);$('#toast').textContent='';}
function toast(msg,back=false){clearTimeout(timer);$('#toast').innerHTML=`<div><span>${esc(msg)}</span>${back?button('undo','Annuler'):''}</div>`;timer=setTimeout(toastOff,back?6000:3600);}

/* One operation */
const MODES=['Carte','Espèces','Virement','PayPal'],REASONS=['Transport','Commission','Publicité','Abonnement'];
let f=null,later=0;
function entry(kind,old=null,hint='',again=false){
 const sale=kind==='sale',buy=kind==='buy',cost=kind==='cost',out=kind==='out',fresh=!old||again,items=d.products.filter(p=>!sale||L.isItem(p));
 if(!cost&&!items.length)return product('new',kind,hint);
 const t=old?{...old}:L.blank(kind,'EUR',d.fx);if(fresh){t.id=L.id();t.date=L.today();t.fx=d.fx;delete t.at;delete t.by;}
 let p=cost?null:items.find(p=>p.id===(old?t.pid:hint))||sale&&items.find(p=>all.stock.get(p.id).q>0)||items[0];if(p&&!old&&sale)Object.assign(t,{amount:p.price,uses:{...p.uses}});
 const known=t.method==='Non précisé'||MODES.includes(t.method);
 // A purchase is typed by unit, or as the total of the lot when it does not divide.
 const per=buy&&(!old||t.amount%t.qty===0),first=buy?old?t.amount?decimal(per?t.amount/t.qty:t.amount):fresh?'':'0,00':p&&p.cost?decimal(p.cost):'':'';
 f={kind,t,old,fresh,per,pid:p?p.id:'',usd:t.currency==='USD',paid:t.paid,method:known?t.method:'Autre',date:t.date};
 const title=fresh?{sale:'Nouvelle vente',buy:'Nouvel achat',cost:'Nouveaux frais',out:'Sortie de stock'}[kind]:{sale:'Modifier la vente',buy:'Modifier l’achat',cost:'Modifier les frais',out:'Modifier la sortie'}[kind];
 const stuff=all.supplies.map(a=>a.p),latest=new Map();all.rows.forEach((r,i)=>{if(r.p&&!latest.has(r.p.id))latest.set(r.p.id,i);});
 items.sort((a,b)=>(b===p)-(a===p)||(latest.has(a.id)?latest.get(a.id):1e9)-(latest.has(b.id)?latest.get(b.id):1e9));
 const picks=()=>`${items.length>6?`<div class="find box">${icon('search',20)}<input type="search" id="among" autocomplete="off" placeholder="Chercher un article" aria-label="Chercher un article"></div>`:''}<div class="picks strip">${button('scan-pick',icon('scan',26)+'<b>Scanner</b>','pick aimed')}${items.map(p=>button('pick:'+p.id,'','pick',`id="pick-${p.id}"`)).join('')}</div>`;
 const count=field('qty','Quantité',t.qty,{type:'numeric',max:7}).replace('<div class="box">',`<div class="box step">${tool('step:-1','minus','Diminuer')}`).replace(/<\/div>(?=<small class="why")/,`${tool('step:1','plus','Augmenter')}</div>`);
 const amount=out?'':field('amount',sale?'Prix par unité':buy?per?'Prix d’achat par unité':'Prix total du lot':'Montant',buy?first:old||sale?decimal(t.amount):'',{type:'decimal',max:13,hint:'0,00',end:button('money','€','currency','id="money"')});
 const body=`${cost?field('label','Motif',t.label)+(fresh?`<div class="strip">${REASONS.map(x=>chip('reason:'+x,x,false)).join('')}</div>`:''):picks()}
 ${cost?amount:out?count:`<div class="pair even">${count}${amount}</div>${buy?segments('per',['Prix par unité','Prix du lot'],per?0:1):''}`}
 ${out?'':`<div id="fx-row" hidden>${field('fx','Dollars pour 1 €',comma(t.fx),{type:'decimal',max:12})}</div><p class="soft" id="so" hidden></p>
 <h3>Paiement</h3>${segments('paid',sale?['Encaissée','À encaisser']:['Payé','À payer'],t.paid?0:1)}<div class="strip">${[...MODES,'Autre'].map(x=>chip('mode:'+x,x,f.method===x)).join('')}</div><div id="other-row" ${known?'hidden':''}>${field('other','Mode de paiement',known?'':t.method,{max:45})}</div>`}
 <h3>Date</h3><div class="strip">${chip('date:'+L.today(),'Aujourd’hui',false)}${chip('date:'+ago(1),'Hier',false)}<label class="chip date" id="day-chip">${icon('calendar',18)}<span id="day-name"></span><input type="date" id="day" max="${L.today()}" aria-label="Choisir une date"></label></div>
 ${sale?`<details class="fold" ${t.discount+t.fee?'open':''}><summary><span>Remise et frais de vente</span><small id="cut"></small>${icon('down',20)}</summary><div class="pair even">${field('discount','Remise totale',t.discount?decimal(t.discount):'',{type:'decimal',max:13,hint:'0,00'})}${field('fee','Frais de vente',t.fee?decimal(t.fee):'',{type:'decimal',max:13,hint:'0,00'})}</div></details>
 ${stuff.length?`<details class="fold"><summary><span>Fournitures</span><small id="use"></small>${icon('down',20)}</summary>${usesFields(stuff,t.uses)}${note('Quantité par unité vendue.')}</details>`:''}<hr>`:''}
 ${field('note','Note',t.note,{max:240,hint:out?'Raison de la sortie':'Client, référence, détail',row:true})}
 ${fresh?'':`<div class="links">${button('copy',icon('copy',20)+'Dupliquer','link')}${button('delete',icon('trash',20)+'Supprimer','link bad')}</div>`}`;
 const action=!fresh?'Enregistrer':{sale:'Enregistrer la vente',buy:'Enregistrer l’achat',cost:'Enregistrer les frais',out:'Enregistrer la sortie'}[kind];
 sheet(title,body,`<div class="sum"><div><small id="sum-name"></small><output id="sum"></output></div><p id="side"></p></div>${submit(action)}`);
 setDate(t.date);refresh();measure();for(const e of $$('#sheet .strip [aria-pressed=true]'))reveal(e);f.first=state();guard=()=>state()!==f.first;saving=store;live=refresh;
}
/** Supplies taken by one unit sold. */
const usesFields=(stuff,uses)=>`<div class="uses">${stuff.map(p=>field('use-'+p.id,esc(p.name),uses[p.id]||0,{type:'numeric',max:3})).join('')}</div>`;
const readUses=stuff=>Object.fromEntries(stuff.map(p=>[p.id,$('#use-'+p.id)?whole('use-'+p.id):0]).filter(x=>x[1]>0));
const inputs=()=>$$('#form input:not(#day):not(#among),#form textarea').map(i=>i.value.trim()).join('\n');
const state=()=>[f.pid,f.date,f.method,f.usd,f.paid,f.per,inputs()].join('\n');
function setDate(iso){
 f.date=iso;const quick=[L.today(),ago(1)].includes(iso),own=$('#day-chip');for(const x of [L.today(),ago(1)])pressed('date:'+x,iso===x);
 own.classList.toggle('on',!quick);$('#day').value=iso||'';$('#day-name').textContent=quick?'Choisir':iso?day(iso):'Ouverture, sans date';
}
const pressed=(act,on)=>{const b=$(`#sheet [data-act="${act}"]`);if(b)b.setAttribute('aria-pressed',on);};
/** Immediate total. The margin needs the whole journal, so it waits for a short pause. */
function refresh(){
 const {kind}=f,sale=kind==='sale',buy=kind==='buy',out=kind==='out',cost=kind==='cost';
 for(const p of cost?[]:d.products){const b=$('#pick-'+p.id);if(!b)continue;const a=all.stock.get(p.id),on=p.id===f.pid;b.innerHTML=`<b>${esc(p.name)}</b><small class="${isLow(a)?'bad':''}">${a.q<=0?'épuisé':group(a.q)+' en stock'}</small>`;b.setAttribute('aria-pressed',on);}
 if(!out){$('#fx-row').hidden=!f.usd;const m=$('#money');m.textContent=f.usd?'$':'€';m.setAttribute('aria-label',f.usd?'Devise : dollars. Passer en euros':'Devise : euros. Passer en dollars');}
 let total=out?'–':euro(0),so='';const quiet=g=>{try{return g();}catch(e){return null;}},n=cost?1:Math.trunc(quiet(()=>number('qty'))||0);
 quiet(()=>{
  if(out){const a=all.stock.get(f.pid);total=units(a.q-n);return;}if(!val('amount'))return;
  const own=sale?n*cents('amount')-cents('discount')-cents('fee'):cents('amount')*(f.per?n:1),rate=f.usd?number('fx'):1;total=euro(Math.round(own/rate));
  if(f.usd)so=`Soit ${total} au taux de ${val('fx')}.`;else if(buy&&n>1&&!f.per)so=`Soit ${euro(Math.round(cents('amount')/n))} par unité.`;
 });
 if(sale){const c=quiet(()=>cents('discount')+cents('fee'));$('#cut').textContent=c?'−'+euro(c):'';const u=$('#use');if(u)u.textContent=quiet(()=>{const k=Object.values(readUses(all.supplies.map(a=>a.p))).reduce((s,x)=>s+x,0)*n;return k?units(k):'aucune';})||'';}
 $('#sum').textContent=total;$('#sum').classList.toggle('soft',!out&&!val('amount'));$('#sum-name').textContent=sale?f.paid?'Net encaissé':'Net à encaisser':out?'Stock restant':f.paid?'Payé':'À payer';
 if(!out){$('#so').textContent=so;$('#so').hidden=!so;}
 clearTimeout(later);later=setTimeout(measure,160);
}
function measure(){
 const s=$('#side');if(!s||!f)return;s.className='';s.textContent='';if(f.kind==='cost')return;
 try{
  const t=collect(),after=L.calc(put('entries',t),null,true),r=after.rows.find(r=>r.t.id===t.id),left=units(after.stock.get(f.pid).q);
  if(L.gap(all,after)){s.className='bad';s.textContent='Stock insuffisant';return;}
  s.textContent=f.kind==='sale'?`Marge ${money(r.margin)}\nReste ${left}`:f.kind==='out'?'Coût '+money(r.direct):'Stock '+left;
 }catch(e){/* The form is not complete yet. */}
}
function collect(){
 const {kind}=f,sale=kind==='sale',out=kind==='out',cost=kind==='cost',n=cost?1:whole('qty');if(n<1)throw new Wrong('qty','Quantité minimale : 1.');
 if(!out&&!val('amount'))throw new Wrong('amount',sale?'Prix de vente obligatoire.':'Montant obligatoire.');
 const fx=f.usd&&!out?number('fx'):d.fx;if(!L.validFX(fx))throw new Wrong('fx','Entre 0,01 et 100.');
 return {...f.t,date:f.date,label:cost?val('label'):'',pid:f.pid,qty:n,amount:out?0:cents('amount')*(f.per?n:1),currency:f.usd&&!out?'USD':'EUR',fx,uses:sale?readUses(all.supplies.map(a=>a.p)):{},fee:sale?cents('fee'):0,discount:sale?cents('discount'):0,paid:out||f.paid,note:val('note'),method:out?'Non précisé':(f.method==='Autre'?val('other'):f.method)||'Non précisé'};
}
function store(){
 const {kind,fresh}=f;if(kind==='cost'&&!val('label'))throw new Wrong('label','Motif obligatoire.');
 L.check(kind==='cost'||d.products.some(p=>p.id===f.pid),'Article supprimé sur un autre téléphone.');const t=collect();
 if(kind==='sale'&&!t.amount)throw new Wrong('amount','Prix obligatoire. Échantillon : passer par « Sortie de stock ».');if(kind==='cost'&&!t.amount)throw new Wrong('amount','Montant obligatoire.');
 if(kind==='sale'&&t.discount+t.fee>t.qty*t.amount)throw new Wrong('discount','La remise et les frais dépassent le montant.');L.check(!t.date||t.date<=L.today(),'La date est dans le futur.');
 const hidden=tab==='journal'&&from&&!L.inside(t.date,{start:from,end:to});
 // The purchase price of the article follows its last purchase.
 const p=kind==='buy'&&d.products.find(p=>p.id===t.pid),paidFor=p?L.unit(t):0,follow=paidFor&&(fresh||p.cost===undefined||p.cost===L.unit(f.old));
 commit(put('entries',t,follow&&p.cost!==paidFor?put('products',{...p,cost:paidFor}):d),(fresh?{sale:'Vente enregistrée',buy:'Achat enregistré',cost:'Frais enregistrés',out:'Sortie enregistrée'}[kind]:'Opération modifiée')+(hidden?', hors de la période affichée':''));
}

/* Articles */
/** After a scan: the sheet of a known article, or a new one with its code already filled in. */
function scanned(code){
 const p=d.products.find(p=>p.code===code);
 if(!p)return product('new',scanFor==='sale'?'sale':'',code);
 if(scanFor==='stock')receive(p.id);else if(scanFor==='sale'&&L.isItem(p))entry('sale',null,p.id);else item(p.id);
}
/** What the scanner does with a code. The last choice is kept. */
const SCANS=[['stock','Ajouter du stock'],['sale','Vendre'],['item','Fiche']];
let scanFor='stock';
function scan(aim){
 const known=SCANS.map(x=>x[0]);scanFor=[aim,Store.pref('scan')].find(k=>known.includes(k))||'stock';Store.pref('scan',scanFor);shut();
 Scan.open(SCANS.find(x=>x[0]===scanFor)[1],scanned,`<div class="modes" role="group" aria-label="Après le scan">${SCANS.map(([k,n])=>button('scan-for:'+k,n,'',`aria-pressed="${k===scanFor}"`)).join('')}</div>`);
}
/* Prices */
const askCost=()=>{if(!val('cost'))throw new Wrong('cost','Prix d’achat obligatoire (0 si offert).');try{return L.newPrice(val('cost'),0);}catch(e){throw new Wrong('cost',e.message);}};
const askPrice=old=>{try{return L.newPrice(val('price'),old);}catch(e){throw new Wrong('price',e.message);}};
const rateFields=(p,make)=>`<div class="pair even">${field('cost','Prix d’achat en €',p.cost===undefined?'':decimal(p.cost),{type:'decimal',max:12,hint:'0,00'})}<div class="for-sale" ${p.supply?'hidden':''}>${field('price','Prix de vente en €',make?'':decimal(p.price),{type:'decimal',max:12,hint:'0,00'})}</div></div><div id="gain" role="status"></div>`;
/** Shows the margin while both prices are typed. */
function showGain(supply){let s='';if(!supply)try{s=gainText(L.newPrice(val('cost'),0),L.newPrice(val('price'),1));}catch(e){/* A price is being typed. */}$('#gain').innerHTML=s;}
/** When a purchase price changes, past purchases entered at the old one can follow. */
function pastFields(p){const n=L.sameBuys(d,p).length;return n?`<div id="past" hidden><p class="soft tag">Appliquer le prix d’achat</p>${segments('past',['Achats futurs','Futurs et passés ('+n+')'],0)}${note('Une correction des achats passés modifie la valeur du stock, la marge et le solde.')}</div>`:'';}
const showPast=p=>{const b=$('#past');if(!b)return;let on=false;try{on=L.newPrice(val('cost'),0)!==p.cost;}catch(e){/* A price is being typed. */}b.hidden=!on;};
const pastOn=()=>{const b=$('#past');return !!b&&!b.hidden&&$('[data-act="past:1"]',b).getAttribute('aria-pressed')==='true';};
function priceSheet(id){
 const p=d.products.find(p=>p.id===id);if(!p)return shut();const now=()=>d.products.find(x=>x.id===id);
 sheet('Modifier les prix',`${heading(p)}${rateFields(p)}${pastFields(p)}`,submit('Enregistrer'));
 const show=()=>{showGain(p.supply);showPast(p);};show();const first=inputs();guard=()=>inputs()!==first;typed=show;
 saving=()=>{
  L.check(now(),'Article supprimé sur un autre téléphone.');const cost=val('cost')||p.cost!==undefined?askCost():undefined,price=p.supply?0:askPrice(p.price);
  let next=put('products',{...now(),price});if(cost!==undefined&&cost!==p.cost)next=L.reprice(next,now(),cost,pastOn());commit(next,'Prix enregistrés');item(id);toast('Prix enregistrés',true);
 };
}
const heading=(p,under='')=>`<div class="heading"><b>${esc(p.name)}</b><small>${under||esc(p.detail)}</small></div>`;
/** One scan, one quantity: the units enter the stock and the purchase is written in the journal. */
let another=false,receiving='';
function receive(id){
 const p=d.products.find(p=>p.id===id);if(!p)return shut();receiving=id;const now=()=>d.products.find(x=>x.id===id),have=()=>all.stock.get(id).q;let paid=true;
 sheet('Ajouter du stock',`${heading(p,`<span id="have"></span>`)}
 <div class="much">${field('qty','Quantité à ajouter',1,{type:'numeric',max:4}).replace('<div class="box">',`<div class="box step">${tool('step:-1','minus','Diminuer')}`).replace(/<\/div>(?=<small class="why")/,`${tool('step:1','plus','Augmenter')}</div>`)}</div>
 <div class="quick">${[5,10,20,50].map(n=>button('qty:'+n,n,'chip',`aria-label="${units(n)}"`)).join('')}</div>
 ${rateFields(p)}<h3>Paiement</h3>${segments('paid',['Payé','À payer'],0)}<div class="links">${button('full','Saisie complète','link')}</div>`,
 `<div class="sum"><div><small id="sum-name">Payé</small><output id="sum"></output></div><p id="side"></p></div>${submit('Ajouter au stock')}${press('again','Ajouter et scanner le suivant','quiet','scan')}`);
 const show=()=>{
  if(!now())return;const n=parseInt(val('qty'),10)||0;let s='–';try{s=euro(n*L.newPrice(val('cost'),0));}catch(e){/* A price is being typed. */}
  $('#have').textContent=[p.detail,units(have())+' en stock'].filter(Boolean).join(', ');$('#sum').textContent=s;$('#sum-name').textContent=paid?'Payé':'À payer';$('#side').textContent=`Stock ${group(have())} → ${group(have()+n)}`;
  for(const k of [5,10,20,50])pressed('qty:'+k,k===n);pressed('paid:0',paid);pressed('paid:1',!paid);showGain(p.supply);
 };
 show();const first=inputs();guard=()=>inputs()!==first||!paid;typed=live=show;choose=k=>{paid=k==='paid:0';show();};
 saving=()=>{
  L.check(now(),'Article supprimé sur un autre téléphone.');const n=whole('qty');if(n<1)throw new Wrong('qty','Quantité minimale : 1.');
  const cost=askCost(),price=p.supply?0:askPrice(p.price),x=put('products',{...now(),price,...(cost?{cost}:{})}),more=another;
  commit(put('entries',{...L.blank('buy','EUR',d.fx),pid:id,qty:n,amount:n*cost,paid},x),`${brief(p.name)} : ${units(n)} en plus`);if(more)scan('stock');
 };
}
const brief=s=>s.length>30?s.slice(0,29)+'…':s;
/** The PiLeJe list helps to fill in an article. Nothing in it is in the catalogue until it is saved with a price. */
let wanted='',held=0;
const refText=r=>`${Refs.BRAND}, ${r.detail}`;
/** Two boxes of the same product need two names: the second one takes its format. */
const refName=r=>{const taken=n=>d.products.some(p=>p.name.trim().toLowerCase()===n.toLowerCase());return taken(r.name)?(r.name+' '+r.detail).slice(0,48):r.name;};
const refFind=(text,max=1e3)=>{const words=plain(text.trim()).split(/\s+/).filter(Boolean);return Refs.LIST.filter(r=>words.every(w=>plain(r.name+' '+r.detail).includes(w)||/^\d{5,}$/.test(w)&&r.code.includes(w))).slice(0,max);};
function refRows(){
 const l=refFind(wanted),own=new Map(d.products.filter(p=>p.code).map(p=>[p.code,p]));
 return boxed(l.map(r=>{const p=own.get(r.code);return button(p?'item:'+p.id:'ref:'+r.code,`<span class="what"><b>${esc(r.name)}</b><small>${esc(r.detail)}</small></span>${p?'<small class="soft">Au catalogue</small>':icon('plus',20,'soft')}`,'item');}),empty('Aucune référence ne correspond.'));
}
function refs(){
 sheet('Références '+Refs.BRAND,`<div class="find box">${icon('search',20)}<input type="search" id="wanted" autocomplete="off" enterkeyhint="search" placeholder="Nom, format ou code-barres" value="${esc(wanted)}" aria-label="Chercher une référence"></div><div id="refs">${refRows()}</div>`);
 live=()=>{$('#refs').innerHTML=refRows();};$('#form').scrollTop=held;
}
function product(id,back='',code=''){
 const make=id==='new'||id==='supply',old=make?{id:L.id(),name:'',detail:'',price:0,low:2,code:code==='scan'?'':code,supply:id==='supply',uses:{}}:d.products.find(p=>p.id===id);if(!old)return;
 const now=()=>d.products.find(p=>p.id===old.id)||old,stuff=all.supplies.map(a=>a.p).filter(p=>p.id!==old.id),stocked=make&&back!=='buy',fixed=!make&&(isUsed(id)||d.products.some(p=>p.uses[id]));
 let supply=old.supply;const what=()=>supply?'la fourniture':'l’article';
 
 // A known barcode fills the form, unless a name was typed. While a name is typed, close references are offered.
 let from=null,given='',seen='';
 const use=(r,keep)=>{from=r;$('#name').value=given=refName(r);$('#detail').value=refText(r);if(!keep)$('#code').value=r.code;for(const k of ['name','code'])clean($('#'+k));};
 const show=()=>{
  if(make&&!supply){
   const c=L.code(val('code')),r=c!==seen&&Refs.get(c);seen=c;if(r&&(!val('name')||from))use(r);
   if(from&&val('name')!==given)from=null;
   const near=!from&&val('name').length>1?refFind(val('name'),4):[];
   $('#known').hidden=!from;$('#near').hidden=!near.length;$('#near').innerHTML=near.map(r=>button('near:'+r.code,`<b>${esc(r.name)}</b><small>${esc(refText(r))}</small>`,'hint')).join('');
  }else if(make)$('#known').hidden=$('#near').hidden=true;
  if(make){pressed('role:0',!supply);pressed('role:1',supply);}for(const e of $$('.for-sale'))e.hidden=supply;showGain(supply);showPast(old);$('#look').hidden=!L.gtin(val('code'))||!!from;
 };
 sheet(make?code?'Nouveau produit':'Nouvel article':'Modifier '+what(),`${field('code','Code-barres',old.code,{max:48,hint:'Facultatif',end:tool('scan-code','scan','Scanner le code-barres','gold'),autocapitalize:'none',spellcheck:'false'})}<div id="look" class="links left" hidden>${button('lookup',icon('web',18)+'Rechercher sur Open Food Facts','link')}</div>${make?`<p id="known" class="known" role="status" hidden>${icon('check',18)}<span>Référence ${Refs.BRAND}</span></p>`:''}
 ${field('name','Nom',old.name,{max:48,hint:'Magnésium bisglycinate'})}${make?'<div id="near" class="near" hidden></div>':''}${field('detail','Dosage ou format',old.detail,{max:70,hint:'60 gélules'})}${rateFields(old,make)}${make?'':pastFields(old)}
 <div class="pair even">${stocked?field('qty','Quantité à ajouter','',{type:'numeric',max:4,hint:'0'}).replace('<div class="box">',`<div class="box step">${tool('step:-1','minus','Diminuer')}`).replace(/<\/div>(?=<small class="why")/,`${tool('step:1','plus','Augmenter')}</div>`):''}${field('low','M’alerter sous',old.low,{type:'numeric',max:7})}</div>${make?`<p class="soft tag">Type d’article</p>${segments('role',['Produit à vendre','Fourniture'],supply?1:0)}`:''}${stuff.length?`<div class="for-sale"><h3>Fournitures par unité vendue</h3>${usesFields(stuff,old.uses)}</div>`:''}
 ${make?'':note('Sans effet sur les ventes passées.')}${!make&&!fixed?`<div class="links">${button('remove:'+id,'Supprimer cet article','link bad')}</div>`:''}`,submit(make?'Ajouter au catalogue':'Enregistrer')+(make&&code&&code!=='scan'&&!back?press('again','Ajouter et scanner le suivant','quiet','scan'):''));
 show();const first=inputs();guard=()=>inputs()!==first||supply!==old.supply;typed=show;
 choose=k=>{if(k.code)use(k,!!val('code'));else supply=k==='1';show();};
 saving=()=>{
  const name=val('name'),code=L.code(val('code')),others=d.products.filter(p=>p.id!==old.id),bad=L.badCode(code),twin=code&&others.find(p=>p.code===code);
  if(bad)throw new Wrong('code',bad);if(twin)throw new Wrong('code',`Code déjà attribué à « ${twin.name} ».`);
  if(!name)throw new Wrong('name','Nom obligatoire.');if(others.some(p=>p.name.trim().toLowerCase()===name.toLowerCase()))throw new Wrong('name','Ce nom est déjà utilisé.');
  const n=stocked&&val('qty')?whole('qty'):0,cost=val('cost')||n||old.cost!==undefined?askCost():undefined,price=supply?0:askPrice(make?1:old.price),more=another;
  let next=put('products',{...now(),name,detail:val('detail'),price,low:whole('low'),code,supply,uses:supply?{}:readUses(stuff),...(make&&cost!==undefined?{cost}:{})});
  if(!make&&cost!==undefined&&cost!==old.cost)next=L.reprice(next,now(),cost,pastOn());
  if(n)next=put('entries',{...L.blank('buy','EUR',d.fx),pid:old.id,qty:n,amount:n*cost},next);
  commit(next,make?`${supply?'Fourniture ajoutée':'Produit ajouté'}${n?', '+units(n)+' en stock':''}`:'Article modifié');if(more)return scan('stock');
  if(back==='refs'){refs();toast('Produit ajouté');}
  else if(back&&!(back==='sale'&&supply))entry(back,null,old.id);else if(make&&!supply)item(old.id);
 };
 if(code==='scan')acts['scan-code']();
}
/** Asked by hand only: the code leaves the phone for a public product database. */
async function lookup(){
 const code=L.code(val('code')),b=$('#look button');if(!L.gtin(code)||b.disabled)return;b.disabled=true;
 const here=()=>$('#look')&&$('#look').contains(b);
 try{
  const stop=new AbortController();setTimeout(()=>stop.abort(),12000);
  const r=await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=product_name,product_name_fr,quantity`,{signal:stop.signal,credentials:'omit',referrerPolicy:'no-referrer'});
  if(!r.ok&&r.status!==404)throw Error('http');const x=(await r.json()).product||{},name=String(x.product_name_fr||x.product_name||'').trim().slice(0,48);if(!here())return;
  if(!name)toast('Produit absent d’Open Food Facts.');
  else{if(!val('name')){$('#name').value=name;clean($('#name'));}if(!val('detail')&&x.quantity)$('#detail').value=String(x.quantity).slice(0,70);toast('Nom trouvé, à vérifier.');}
 }catch(e){if(here())toast('Open Food Facts ne répond pas.');}
 b.disabled=false;
}
function prices(){
 const items=all.items;if(!items.length)return product('new');
 sheet('Prix d’achat et de vente',note('Sans effet sur les opérations passées.')+items.map(({p,q})=>`<div class="price both"><span class="what"><b>${esc(p.name)}</b><small>${esc([p.detail,units(q)+' en stock'].filter(Boolean).join(', '))}</small></span><div class="pair even">${field('in-'+p.id,'Achat',p.cost===undefined?'':decimal(p.cost),{type:'decimal',max:12,hint:'0,00',end:'<i>€</i>','aria-label':`Prix d’achat de ${p.name} en euros`})}${field('to-'+p.id,'Vente',decimal(p.price),{type:'decimal',max:12,end:'<i>€</i>','aria-label':`Prix de vente de ${p.name} en euros`})}</div></div>`).join(''),
  `<div class="sum"><small>Valeur de vente du stock</small><output id="sum"></output></div>${submit('Enregistrer les prix')}`);
 const read=({p})=>{try{return L.newPrice(val('to-'+p.id),p.price);}catch(e){throw new Wrong('to-'+p.id,e.message);}};
 const paid=({p})=>{const k='in-'+p.id;if(!val(k)&&p.cost===undefined)return undefined;try{return L.newPrice(val(k),0);}catch(e){throw new Wrong(k,e.message);}};
 typed=()=>{let s='–';try{s=euro(items.reduce((s,a)=>s+Math.max(0,a.q)*read(a),0));}catch(e){/* A price is being typed. */}$('#sum').textContent=s;};typed();const first=inputs();guard=()=>inputs()!==first;
 saving=()=>{let next=d,n=0;for(const a of items){const v=read(a),c=paid(a),p=d.products.find(p=>p.id===a.p.id);if(p&&(v!==a.p.price||c!==a.p.cost)){next=put('products',{...p,price:v,...(c===undefined?{}:{cost:c})},next);n++;}}if(!n)return shut();commit(next,n>1?'Prix enregistrés':'Prix enregistré');};
}
function rate(){
 sheet('Taux de change',field('fx','Dollars pour 1 €',comma(d.fx),{type:'decimal',max:12})+note('Taux proposé pour les opérations en dollars. Valeur initiale : BCE, 22 décembre 2026.'),submit('Enregistrer le taux'));
 const first=inputs();guard=()=>inputs()!==first;
 saving=()=>{const fx=number('fx');if(!L.validFX(fx))throw new Wrong('fx','Entre 0,01 et 100.');commit({...d,fx},'Taux enregistré');};
}
function add(){
 sheet('Ajouter',`<div class="card">${[['new:sale','Vente'],['new:buy','Achat'],['new:cost','Frais'],['new:out','Sortie de stock'],['scan:stock','Scanner et ajouter du stock'],['refs','Références '+Refs.BRAND],['product:new','Nouvel article']].map(x=>go(...x)).join('')}</div>`);
}

/* Actions */
const acts={
 close:()=>leave(),yes:()=>told(true),no:()=>told(false),add,dates,prices,rate,explain,lookup,refs(){wanted='';held=0;refs();},ref(code){held=$('#form').scrollTop;product('new','refs',code);},near:code=>choose(Refs.get(code)),...Share.acts,
 scan,'scan-for'(k){scanFor=k;Store.pref('scan',k);for(const [x,n] of SCANS){$(`#scan [data-act="scan-for:${x}"]`).setAttribute('aria-pressed',x===k);if(x===k)$('#scan-title').textContent=n;}},
 receive,price:priceSheet,past(i){pressed('past:0',i==='0');pressed('past:1',i==='1');},
 again(){another=true;try{saving();}finally{another=false;}},
 /** The complete form keeps what was typed in the short one. */
 full(){const n=val('qty'),c=val('cost'),id=receiving;entry('buy',null,id);$('#qty').value=n;$('#amount').value=c;refresh();},
 'scan-pick'(){const kind=f.kind;Scan.open('Scanner le produit',code=>{const p=d.products.find(p=>p.code===code);
  const r=!p&&Refs.get(code);
  if(!p)return ask(r?'Produit à ajouter':'Produit inconnu',r?`${esc(r.name)} (${esc(refText(r))}) : absent du catalogue.`:`Code ${esc(code)} absent du catalogue.`,'Ajouter ce produit','Revenir',()=>product('new',kind,code),false);
  L.check(kind!=='sale'||L.isItem(p),`« ${p.name} » est une fourniture : elle ne se vend pas.`);acts.pick(p.id);const b=$('#pick-'+p.id);b.hidden=false;b.scrollIntoView({block:'nearest',inline:'center'});});},
 'scan-code'(){Scan.open('Scanner le code-barres',code=>{const i=$('#code');i.value=code;clean(i);typed();});},
 'scan-close':()=>Scan.close(),'scan-type':()=>Scan.type(),'scan-ok':()=>Scan.typed(),'scan-torch':()=>Scan.torch(),
 role:i=>choose(i),
 tab(k){if(k===tab){$('#page').scrollTo({top:0,behavior:'smooth'});return;}tab=k;shown=PAGE;filter=query=seek='';draw();},
 new:(kind,id)=>entry(kind,null,id),entry(id){const t=d.entries.find(t=>t.id===id);if(t)entry(t.kind,t);},item,product,
 hide(){discreet=!discreet;draw(true);},pending(){tab='journal';filter='pending';query='';shown=PAGE;draw();},
 filter(k){filter=k;shown=PAGE;for(const b of $$('#page .strip .chip'))if(b.dataset.act.startsWith('filter:'))b.setAttribute('aria-pressed',b.dataset.act==='filter:'+k);$('#rows').innerHTML=rows();},
 more(){shown+=PAGE;$('#rows').innerHTML=rows();},wipe(){query='';const i=$('#find');i.value='';$('#wipe').hidden=true;$('#rows').innerHTML=rows();i.focus();},reset(){filter=query='';setPeriod('all');},
 period:k=>setPeriod(k),month(i){monthOn=+i;const m=monthData();$('#month').innerHTML=monthText(m[monthOn]);$$('.months button').forEach((b,k)=>b.setAttribute('aria-pressed',k===monthOn));fit($('#month'));},
 theme(i){theme=+i;Store.pref('theme',theme);$$('.segments button').forEach((b,k)=>b.setAttribute('aria-pressed',k===theme));mood();},
 share:()=>Share.open(),
 export(type){shut();exportFile(type);},import(){$('#fallback').click();},previous(){restore(Store.load(true));},undo(){toastOff();revert();},
 pick(id){const moved=id!==f.pid;f.pid=id;if(moved&&f.kind==='sale'){const p=d.products.find(p=>p.id===id);f.usd=false;$('#amount').value=decimal(p.price);for(const a of all.supplies){const i=$('#use-'+a.p.id);if(i)i.value=p.uses[a.p.id]||0;}}if(moved&&f.kind==='buy'&&f.fresh&&f.per){const p=d.products.find(p=>p.id===id);f.usd=false;$('#amount').value=p.cost?decimal(p.cost):'';clean($('#amount'));}refresh();},
 step(n){const i=$('#qty');i.value=Math.max(1,(parseInt(i.value,10)||0)+Number(n));clean(i);if(live===refresh)refresh();else typed();},qty(n){const i=$('#qty');i.value=n;clean(i);typed();},
 per(i){const per=i==='0';if(per===f.per)return;const n=parseInt(val('qty'),10)||1;try{if(val('amount'))$('#amount').value=decimal(Math.round(per?cents('amount')/n:cents('amount')*n));}catch(e){/* Not a number yet. */}f.per=per;pressed('per:0',per);pressed('per:1',!per);$('label[for=amount]').textContent=per?'Prix d’achat par unité':'Prix total du lot';clean($('#amount'));refresh();},
 money(){f.usd=!f.usd;refresh();},paid(i){if(live!==refresh){choose('paid:'+i);return;}f.paid=i==='0';pressed('paid:0',f.paid);pressed('paid:1',!f.paid);refresh();},
 mode(x){f.method=f.method===x?'Non précisé':x;for(const m of [...MODES,'Autre'])pressed('mode:'+m,m===f.method);const o=$('#other-row');o.hidden=f.method!=='Autre';if(!o.hidden)$('#other').focus();},
 reason(x){$('#label').value=x;clean($('#label'));},date:setDate,copy(){const {t,kind}=f;leave(()=>entry(kind,t,'',true));},
 delete(){const next=drop('entries',f.t.id);if(L.gap(all,L.calc(next,null,true)))throw Error('Suppression impossible : stock déjà utilisé par des ventes.');commit(next,'Opération supprimée');},remove:id=>commit(drop('products',id),'Article supprimé')
};
/** A mistake leaves as soon as its field changes. */
function clean(i){const w=i.closest('.field');if(w&&w.classList.contains('wrong')){w.classList.remove('wrong');i.removeAttribute('aria-invalid');$('.why',w).hidden=true;}const a=$('#alert');if(a)a.hidden=true;}
document.addEventListener('click',ev=>{
 const b=ev.target.closest('[data-act]');
 try{
  if(b){ev.preventDefault();const [name,...rest]=b.dataset.act.split(':');acts[name](...rest);}
  else if(ev.target.id==='veil')leave();else if(ev.target.id==='doubt')told(false);
  else if(ev.target.id==='day'&&ev.target.showPicker)try{ev.target.showPicker();}catch(e){/* The field opens by itself. */}
 }catch(e){fail(e);}
});
document.addEventListener('input',ev=>{
 const i=ev.target;if('n' in i.dataset){const s=i.value.replace(i.inputMode==='numeric'?/\D/g:/[^\d.,]/g,'');if(s!==i.value)i.value=s;}clean(i);
 if(i.id==='find'){query=i.value;shown=PAGE;$('#wipe').hidden=!query;$('#rows').innerHTML=rows();}
 else if(i.id==='seek'){seek=i.value;$('#articles').innerHTML=articles();}
 else if(i.id==='wanted'){wanted=i.value;$('#refs').innerHTML=refRows();}
 else if(i.id==='among'){const w=plain(i.value.trim());for(const p of d.products){const b=$('#pick-'+p.id);if(b)b.hidden=!!w&&p.id!==f.pid&&!plain(p.name+' '+p.detail+' '+p.code).includes(w);}}
 else if(i.id==='day'){if(L.validDate(i.value))setDate(i.value);}
 else if(live===refresh)refresh();else if(guard)typed();
});
document.addEventListener('focusin',ev=>{if('n' in ev.target.dataset)ev.target.select();});
document.addEventListener('submit',ev=>{ev.preventDefault();try{const a=$('#alert');if(a)a.hidden=true;if(saving)saving();}catch(e){fail(e);}});
document.addEventListener('keydown',ev=>{if(ev.key==='Escape')goBack();else if(ev.key==='Enter'&&['find','seek','among','wanted'].includes(ev.target.id))ev.target.blur();});
addEventListener('resize',()=>{roomy();fit();});
$('#fallback').addEventListener('change',function(){const x=this.files[0];if(x)x.text().then(restore).catch(()=>toast('Fichier illisible.'));this.value='';});
/* The sheet follows the finger on its upper part. */
{let y0=0,t0=0,on=false;const s=$('#sheet');
 s.addEventListener('pointerdown',e=>{if(!e.target.closest('.grab')||e.target.closest('button'))return;on=true;y0=e.clientY;t0=e.timeStamp;s.setPointerCapture(e.pointerId);s.classList.add('held');});
 s.addEventListener('pointermove',e=>{if(on)s.style.transform=`translateY(${Math.max(0,e.clientY-y0)}px)`;});
 for(const x of ['pointerup','pointercancel'])s.addEventListener(x,e=>{if(!on)return;on=false;s.classList.remove('held');const dy=e.clientY-y0,fast=dy>24&&dy/(e.timeStamp-t0)>.9;if(x==='pointerup'&&(fast||dy>s.offsetHeight*.32))leave();else s.style.transform='';});}

/* Life of the app */
function restore(text){
 let next=null;try{
  next=JSON.parse(text.replace(/^\uFEFF/,''));next={version:1,brand:next.brand,fx:next.fx,products:next.products,entries:next.entries};const s=L.calc(next,null,true);
  ask('Remplacer les comptes actuels ?',`Contenu de la sauvegarde : ${plural(next.products.length,'article')}, ${plural(next.entries.length,'opération')}, solde ${euro(s.cash)}.${link.on?' Remplacement sur tous les téléphones synchronisés.':''}`,'Remplacer','Annuler',()=>{shut();take(write(next));undo=null;tab='home';setPeriod('all');toast('Sauvegarde restaurée');});
 }catch(e){if(!text)toast('Aucune copie précédente sur cet appareil.');else ask('Sauvegarde illisible','Format attendu : fichier JSON exporté depuis Renouvance. Comptes inchangés.','Choisir un autre fichier','Fermer',acts.import);}
}
const dark=matchMedia('(prefers-color-scheme:dark)');
function mood(){
 const night=theme===2||theme===0&&dark.matches;document.documentElement.dataset.mood=night?'night':'day';
 $('meta[name=theme-color]').content=night?'#172638':'#f2f4f8';const bars=plugin('SystemBars');if(bars)bars.setStyle({style:night?'DARK':'LIGHT'}).catch(()=>{});
}
dark.addEventListener('change',mood);
const about=()=>{link={on:Sync.on(),live:Sync.live(),text:Sync.status(),names:Sync.names()};};
Sync.hooks.state=()=>{about();const b=$('#bell'),l=$('#linked');if(b)b.innerHTML=bell();if(l)l.textContent=link.on?link.text:OFFER;if(live&&$('#s-state'))live();};
/** Another phone changed the ledger. The page follows without disturbing a search or a form. */
Sync.hooks.merged=added=>{
 take(Store.load());about();const e=document.activeElement;if(e&&(e.id==='find'||e.id==='seek')){if(e.id==='find')$('#rows').innerHTML=rows();else $('#articles').innerHTML=articles();}else draw(true);if(live)live();
 if(added.length&&$('#veil').hidden){const t=added[0],p=d.products.find(p=>p.id===t.pid);toast(added.length>1?plural(added.length,'nouvelle opération').replace('nouvelle opérations','nouvelles opérations'):`${L.kindName[t.kind]} : ${p?p.name:t.label}${link.names[t.by]?', '+link.names[t.by]:''}`);}
};
const roomy=()=>document.documentElement.classList.toggle('roomy',innerWidth<290);
/** Closes what is on top. Answers false when there is nothing left to close. */
function goBack(){
 if(Scan.shown){Scan.close();return true;}if(!$('#doubt').hidden){told(false);return true;}if(!$('#veil').hidden&&!$('#veil').classList.contains('leave')){leave();return true;}
 if(d&&tab!=='home'){acts.tab('home');return true;}return false;
}
/** The keyboard of an iPhone covers the page instead of shrinking it: the sheets move above it. */
function keyboard(){
 const v=window.visualViewport;if(!v)return;const k=Math.max(0,Math.round(innerHeight-v.height-v.offsetTop)),up=k>120&&v.scale<1.05;
 document.documentElement.style.setProperty('--kb',(up?k:0)+'px');document.documentElement.classList.toggle('typing',up||innerHeight<screen.height*.62&&matchMedia('(pointer:coarse)').matches&&innerWidth<600);
}
if(window.visualViewport){visualViewport.addEventListener('resize',keyboard);visualViewport.addEventListener('scroll',keyboard);}
document.addEventListener('visibilitychange',()=>{if(document.hidden){Scan.close();Store.flush();Sync.stop();}else{Sync.start();if(d&&$('#veil').hidden)draw(true);}});
addEventListener('online',()=>Sync.wake());
async function start(){
 await Store.ready();theme=Store.pref('theme')||0;mood();roomy();
 try{
  if(!Store.load())Store.replace(JSON.stringify(L.initial()));
  Sync.load();take(Store.load());about();$('#app').textContent='';draw();Sync.start();
 }catch(e){
  console.error(e);d=null;$('#app').innerHTML=`${defs()}<main id="page"><div class="wrap broken">${brand()}<h1>Comptes illisibles</h1>${note('Aucune donnée effacée. Restauration possible depuis la copie précédente ou un fichier de sauvegarde.')}${press('previous','Reprendre la copie précédente','main')}${press('import','Choisir une sauvegarde')}</div></main>`;
 }
 const a=plugin('App'),splash=plugin('SplashScreen');if(a)a.addListener('backButton',()=>{if(!goBack())a.minimizeApp();});if(splash)splash.hide();
 if(!Native&&'serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
}
start();
