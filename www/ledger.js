'use strict';
/* Reads and checks a ledger, then replays it in date order to work out stock, costs and margins. */
const L=(()=>{
const PRICE_LIMIT=1000000000;
function today(d=new Date()){
 return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
const id=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,9);
const blank=(kind,currency,fx)=>({id:id(),kind,pid:'',date:today(),currency,fx,qty:1,amount:0,discount:0,fee:0,uses:{},label:'',note:'',paid:true,method:'Non précisé'});
/** A new install knows no article: they come in with the scanner. */
const initial=()=>({version:1,brand:'renouvance',fx:1.069,products:[],entries:[]});
function newPrice(text,old){
 const s=String(text).trim();
 check(/^[0-9]+([.,][0-9]{1,2})?$/.test(s),'Prix invalide (deux décimales au maximum).');
 const [euros,fraction='']=s.split(/[.,]/);
 const amount=Number(euros)*100+Number(fraction.padEnd(2,'0'));
 check(whole(amount),'Le prix dépasse le plafond de 10 000 000 €.');
 check(amount>0||old===0,'Le prix doit être supérieur à 0 €.');
 return amount;
}
/* Barcodes */
/** Last digit of an EAN-8, UPC-A, EAN-13 or GTIN-14. */
function digit(s){let n=0;for(let i=s.length-2,k=3;i>=0;i--,k=4-k)n+=Number(s[i])*k;return (10-n%10)%10;}
const gtin=s=>/^(\d{8}|\d{12,14})$/.test(s)&&digit(s)===Number(s[s.length-1]);
/** One spelling for each code: a UPC-A is an EAN-13 that starts with 0, a DataMatrix carries the GTIN after (01). */
function code(text){
 let s=String(text==null?'':text).trim().replace(/^\][A-Za-z]\d/,'').replace(/^[\u001d(]+/,'');
 const m=/^01\)?(\d{14})/.exec(s);if(m&&gtin(m[1]))s=m[1];
 s=s.replace(/[\s\u001d]/g,'');
 if(gtin(s)){if(s.length===14&&s[0]==='0')s=s.slice(1);if(s.length===12)s='0'+s;}
 return s;
}
const validCode=s=>typeof s==='string'&&(s===''||/^[\x21-\x7e]{3,48}$/.test(s));
/** Explains what is wrong with a code typed by hand, else nothing. */
function badCode(s){
 if(!s)return '';if(!validCode(s))return 'De 3 à 48 chiffres ou lettres.';
 return /^(\d{8}|\d{12,14})$/.test(s)&&!gtin(s)?'Code incorrect : clé de contrôle invalide.':'';
}
function validDate(v){return typeof v==='string'&&/^\d{4}-\d\d-\d\d$/.test(v)&&!isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;}
const validFX=x=>typeof x==='number'&&x>=0.01&&x<=100;
const whole=(x,max=PRICE_LIMIT)=>Number.isSafeInteger(x)&&x>=0&&x<=max;
const txt=(t,n)=>typeof t==='string'&&t.length<=n;
const key=t=>typeof t==='string'&&/^[a-z0-9-]{1,40}$/.test(t);
const isItem=p=>!p.supply;
/** Supplies used by one unit sold: {article: quantity}. */
const validUses=u=>u&&typeof u==='object'&&!Array.isArray(u)&&Object.keys(u).length<=20&&Object.entries(u).every(([k,n])=>key(k)&&whole(n,100)&&n>0);
/** Articles without which an operation cannot be read. */
const needs=t=>[...(t.kind==='cost'?[]:[t.pid]),...Object.keys(t.uses||{})];
function check(ok,msg='Le format de cette sauvegarde est incorrect.'){if(!ok)throw Error(msg);}
function checkProduct(p){
 check(p&&key(p.id)&&txt(p.name,48)&&p.name.trim()&&txt(p.detail,70)&&validCode(p.code)&&typeof p.supply==='boolean');
 check(p.cost===undefined||whole(p.cost));
 check(whole(p.price)&&whole(p.low,1000000)&&validUses(p.uses)&&(!p.supply||!Object.keys(p.uses).length));
}
/** The map holds the articles by name of record. */
function checkEntry(t,products){
 check(t&&key(t.id)&&['sale','buy','cost','out'].includes(t.kind)&&txt(t.label,60)&&txt(t.note,240)&&txt(t.method,45)&&typeof t.paid==='boolean');
 check(validUses(t.uses)&&(t.kind==='sale'||!Object.keys(t.uses).length)&&needs(t).every(k=>products.has(k)));
 check(t.kind==='cost'?t.pid===''&&t.label.trim().length:t.kind!=='sale'||isItem(products.get(t.pid)));
 check(Object.keys(t.uses).every(k=>products.get(k).supply));
 check(validDate(t.date),'Date invalide.');
 check(['USD','EUR'].includes(t.currency)&&validFX(t.fx),'Le taux doit être compris entre 0,01 et 100.');
 check(whole(t.qty,1000000)&&t.qty>0,'La quantité doit être un entier positif.');
 check(whole(t.amount)&&whole(t.fee)&&whole(t.discount),'Montant ou quantité invalide.');
 check(t.at===undefined||whole(t.at,Number.MAX_SAFE_INTEGER));check(t.by===undefined||key(t.by));
 check(t.kind==='sale'||(!t.discount&&!t.fee));
 check(t.kind!=='out'||(!t.amount&&t.paid));
 check(t.kind!=='sale'||t.discount<=t.qty*t.amount,'La remise dépasse le montant de la vente.');
 check(t.kind!=='sale'||t.fee<=t.qty*t.amount-t.discount,'Les frais dépassent le montant après remise.');
 check(t.kind!=='cost'||t.amount>0,'Montant des frais obligatoire.');
 check(t.kind!=='sale'||t.qty*t.amount<=PRICE_LIMIT,'Le montant de cette vente est trop élevé.');
}
/** Two phones can create the same name while offline. Such a ledger stays readable, the forms refuse a new double. */
function validate(d,shared=false){
 check(d&&d.version===1&&d.brand==='renouvance'&&validFX(d.fx)&&Array.isArray(d.products)&&Array.isArray(d.entries));
 const products=new Map(),names=new Set(),codes=new Set();
 for(const p of d.products){
  checkProduct(p);check(!products.has(p.id));const name=p.name.trim().toLowerCase();
  check(shared||!names.has(name),'Ce nom est déjà utilisé.');check(shared||!p.code||!codes.has(p.code),'Ce code-barres est déjà utilisé.');
  products.set(p.id,p);names.add(name);codes.add(p.code);
 }
 const keys=new Set();
 for(const t of d.entries){check(t&&!keys.has(t.id));checkEntry(t,products);keys.add(t.id);}
}
const eur=(t,cents)=>t.currency==='EUR'?cents:Math.round(cents/t.fx);
function amounts(t){
 let original=t.kind==='sale'?t.qty*t.amount-t.discount:t.amount;
 let gross=eur(t,original),net=eur(t,original-t.fee);
 return {gross,net,fee:gross-net,original};
}
/** Purchase price of one unit, in euro cents. */
const unit=t=>Math.round(eur(t,t.amount)/t.qty);
/** Past purchases entered at the purchase price that an article has now. */
const sameBuys=(d,p)=>p.cost===undefined?[]:d.entries.filter(t=>t.kind==='buy'&&t.pid===p.id&&t.currency==='EUR'&&unit(t)===p.cost);
/** The same ledger with a new purchase price for an article, and for its past purchases when asked. */
function reprice(d,p,cost,past){
 const old=new Set(past?sameBuys(d,p).map(t=>t.id):[]);
 return {...d,products:d.products.map(x=>x.id===p.id?{...x,cost}:x),entries:d.entries.map(t=>old.has(t.id)?{...t,amount:t.qty*cost}:t)};
}
const inside=(date,range)=>!range||!range.start||(date>=range.start&&date<=range.end);
/**
 * Operations of one day are replayed in file order, which decides the average cost. Each record carries its own
 * rank in "at", so every phone and every undo puts it back at the same place.
 */
function order(d,now=0){
 let last=0;const entries=d.entries.map(t=>{const at=typeof t.at==='number'?t.at:Math.max(last+1,now);last=Math.max(last,at);return t.at===at?t:{...t,at};});
 entries.sort((a,b)=>a.at-b.at||(a.id<b.id?-1:a.id>b.id?1:0));return {...d,entries};
}
/**
 * Replays the ledger in date order. Two phones can also each sell the last unit while offline: a shared ledger is
 * then read with its missing units, and gap() tells whether a change made by hand adds to them.
 */
function calc(d,range=null,shared=false){
 validate(d,shared);
 const stock=new Map(d.products.map(p=>[p.id,{p,q:0,cost:0,basisCost:0,basisQty:0,sold:0,sales:0,margin:0,bought:0,worst:0,gap:'',need:0}]));
 let buys=0,costs=0,sales=0,fees=0,received=0,spent=0,dueIn=0,dueOut=0,cogs=0,waste=0,count=0;
 const rows=[],group={items:0,supply:0,cost:0,fee:0};
 const sorted=d.entries.map((t,i)=>({t,i})).sort((a,b)=>a.t.date===b.t.date?a.i-b.i:a.t.date<b.t.date?-1:1);
 function take(k,n){
  if(n===0)return 0;
  const a=stock.get(k);
  check(shared||a.q>=n,'Stock insuffisant pour '+a.p.name+' (disponible '+a.q+', demandé '+n+').');
  // Allocate from the cost at the last purchase. Round cumulative consumption once per article. Missing units carry no cost.
  const have=Math.max(0,a.q),used=Math.min(have,n),before=a.cost;
  if(used>0)a.cost=a.basisCost-Math.round(a.basisCost*(a.basisQty-(have-used))/a.basisQty);
  if(used<n&&!a.gap)a.gap='Stock insuffisant pour '+a.p.name+'. Disponible à cette date : '+have+'\u00a0unité'+(have>1?'s':'')+'.';
  a.q-=n;if(a.q<0)a.worst=Math.max(a.worst,-a.q);
  return before-a.cost;
 }
 for(const {t} of sorted){
  const a=stock.get(t.pid);
  const {gross,net,fee,original}=amounts(t);
  const included=inside(t.date,range);
  let direct=0;
  if(t.kind==='buy'){
   a.q+=t.qty;a.cost+=gross;a.basisCost=a.cost;a.basisQty=Math.max(0,a.q);
   if(included){buys+=gross;a.bought+=gross;group[isItem(a.p)?'items':'supply']+=gross;}
  }
  if(t.kind==='sale'){
   direct=take(t.pid,t.qty);for(const [k,n] of Object.entries(t.uses))direct+=take(k,n*t.qty);
   if(included){
    cogs+=direct;count+=t.qty;sales+=gross;fees+=fee;group.fee+=fee;
    a.sold+=t.qty;a.sales+=gross;a.margin+=net-direct;
   }
  }
  if(t.kind==='out'){direct=take(t.pid,t.qty);if(included)waste+=direct;}
  if(!included)continue;
  if(t.kind==='cost'){costs+=gross;group.cost+=gross;}
  if(t.paid){if(t.kind==='sale'){received+=gross;spent+=fee;}else spent+=gross;}
  else if(t.kind==='sale')dueIn+=net;else dueOut+=gross;
  rows.push({t,p:a&&a.p,gross,net,original,fee,direct,margin:net-direct});
 }
 const all=Array.from(stock.values()),items=all.filter(a=>isItem(a.p)),supplies=all.filter(a=>!isItem(a.p));
 const qty=items.reduce((s,a)=>s+a.q,0),value=all.reduce((s,a)=>s+a.cost,0),left=a=>Math.max(0,a.q),potential=items.reduce((s,a)=>s+left(a)*a.p.price,0);
 // Supplies needed to sell everything that is left.
 for(const a of items)for(const [k,n] of Object.entries(a.p.uses)){const s=stock.get(k);if(s)s.need+=left(a)*n;}
 return {stock,all,items,supplies,rows:rows.reverse(),group,sales,count,buys,costs,fees,cogs,waste,received,spent,dueIn,dueOut,qty,value,potential,
 cash:received-spent,margin:sales-fees-cogs,result:sales-fees-cogs-costs-waste};
}
/** Message to show when the second state misses more units than the first, else nothing. */
function gap(before,after){
 for(const a of after.all){const old=before&&before.stock.get(a.p.id);if(a.worst>(old?old.worst:0))return a.gap;}
 return '';
}
const kindName={sale:'Vente',buy:'Achat',cost:'Frais',out:'Sortie'};
function csv(d){
 const money=c=>(c/100).toFixed(2).replace('.',',');
 const quote=v=>{let s=String(v);if(typeof v==='string'&&/^[\s]*[=+@-]/.test(v)&&!/^-\d+,\d+$/.test(v))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
 const names=new Map(d.products.map(p=>[p.id,p.name]));
 const lines=[['Date','Type','Article ou motif','Code-barres','Quantité','Devise','Prix unitaire vente','Remise','Frais de vente','Montant après remise','USD pour 1 EUR','Montant EUR','Coût du stock sorti EUR','Fournitures','Paiement','Mode','Flux net EUR','Note','Référence']];
 for(const r of calc(d,null,true).rows.reverse()){
  const t=r.t,s=t.kind==='sale',c=t.kind==='cost',o=t.kind==='out';
  lines.push([t.date,kindName[t.kind],c?t.label:r.p.name,c?'':r.p.code,c?'':t.qty,t.currency,s?money(t.amount):'',money(t.discount),money(t.fee),money(r.original),t.currency==='USD'?String(t.fx).replace('.',','):'',money(r.gross),money(r.direct),Object.entries(t.uses).map(([k,n])=>names.get(k)+' × '+n*t.qty).join(', '),o?'':t.paid?'Réglé':'En attente',o?'':t.method,money(t.paid?(s?1:-1)*r.net:0),t.note,t.id]);
 }
 return '\uFEFF'+lines.map(line=>line.map(quote).join(';')).join('\r\n');
}
/* Records: one per operation ("e/id"), one per article ("p/id") and the default rate ("s/fx"). */
/** Same text for the same content, whatever the order of the keys. */
const flat=v=>v&&typeof v==='object'?Array.isArray(v)?'['+v.map(flat).join(',')+']':'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+flat(v[k])).join(',')+'}':JSON.stringify(v);
const split=d=>new Map([['s/fx',String(d.fx)],...d.products.map(p=>['p/'+p.id,flat(p)]),...d.entries.map(t=>['e/'+t.id,flat(t)])]);
/** Applies changes to a ledger. A null value removes the record. */
function apply(d,changes){
 const list=(old,kind)=>{const m=new Map(old.map(o=>[kind+o.id,o]));for(const [k,v] of changes)if(k.startsWith(kind)){if(v===null)m.delete(k);else m.set(k,JSON.parse(v));}return [...m.values()];};
 const fx=changes.get('s/fx');return order({...d,products:list(d.products,'p/'),entries:list(d.entries,'e/'),fx:fx?Number(fx):d.fx});
}
return {today,id,blank,initial,newPrice,code,validCode,badCode,gtin,calc,gap,amounts,unit,sameBuys,reprice,validDate,validFX,inside,isItem,needs,checkProduct,checkEntry,order,csv,kindName,check,flat,split,apply};
})();
if(typeof module!=='undefined')module.exports=L;
