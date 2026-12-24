/* Checks the stock, the average cost, the cash, the margins, the barcodes and the backups. Usage: node tools/check.cjs */
const L=require('../www/ledger.js'),Refs=require('../www/references.js'),assert=require('node:assert/strict'),copy=x=>JSON.parse(JSON.stringify(x));
const d=L.initial();assert.deepEqual([d.products.length,d.entries.length],[0,0]);assert.equal(L.calc(d).cash,0);
const P=(id,price,uses={},code='')=>({id,name:id.toUpperCase(),detail:'',price,low:2,code,supply:false,uses});
d.products.push({...P('box',0),supply:true},P('mag',2490,{box:1}),P('vit',1490,{box:2}));
const add=(kind,pid,qty,amount,more={})=>{const t={...L.blank(kind,'EUR',d.fx),pid,qty,amount,...more};if(kind==='sale'&&!more.uses)t.uses={...d.products.find(p=>p.id===pid).uses};d.entries.push(t);return t;};
add('buy','mag',10,8000);add('buy','vit',10,5000);add('buy','box',30,900);d.entries.push({...L.blank('cost','EUR',d.fx),label:'Transport',amount:700});
let r=L.calc(d);assert.deepEqual([r.cash,r.qty,r.value,r.result,r.potential],[-14600,20,13900,-700,39800]);assert.equal(r.supplies[0].need,30);
add('sale','mag',3,2490);r=L.calc(d);assert.deepEqual([r.cash,r.cogs,r.margin,r.supplies[0].q,r.stock.get('mag').q],[-7130,2490,4980,27,7]);
const wait=add('sale','vit',1,1490,{paid:false,fee:50,discount:100});r=L.calc(d);assert.deepEqual([r.cash,r.dueIn,r.supplies[0].q],[-7130,1340,25]);wait.paid=true;assert.equal(L.calc(d).cash,-7130+1340);
let x=copy(d);x.entries.push({...copy(wait),id:'late',qty:20});assert.throws(()=>L.calc(x),/insuffisant/);assert.match(L.gap(L.calc(d),L.calc(x,null,true)),/insuffisant/);
// Whatever the operations, what was earned is what is in cash plus what is in stock.
const m=L.initial();m.products=copy(d.products);let seed=7;const rnd=n=>(seed=seed*16807%2147483647)%n;
for(let i=0;i<400;i++){
 const kind=['buy','buy','sale','out','cost'][rnd(5)],pid=kind==='sale'?['mag','vit'][rnd(2)]:['box','mag','vit'][rnd(3)],t={...L.blank(kind,kind==='buy'&&rnd(2)?'USD':'EUR',1+rnd(300)/1000),id:'t'+i,pid:kind==='cost'?'':pid,qty:kind==='cost'?1:1+rnd(9),amount:kind==='out'?0:1+rnd(9000)};
 if(kind==='cost')t.label='Frais';if(kind==='sale')t.uses={box:1+rnd(2)};m.entries.push(t);try{L.calc(m);}catch(e){m.entries.pop();}
}
r=L.calc(m);assert(r.count>50);assert.equal(r.cash+r.value,r.result);for(const a of r.all)if(!a.q)assert.equal(a.cost,0);
// Barcodes
assert.equal(L.code('3 760123 450010'),'3760123450010');assert.equal(L.code('036000291452'),'0036000291452');assert.equal(L.code('\u001d010376012345001017271231\u001d10LOT'),'3760123450010');assert.equal(L.code(']C1ABC-12'),'ABC-12');
assert.equal(L.badCode('3760123450010'),'');assert(L.badCode('3760123450011'));assert(L.badCode('é1'));assert.equal(L.badCode('96385074'),'');
x=copy(d);x.products[1].code=x.products[2].code='3760123450010';assert.throws(()=>L.calc(x),/code-barres/);L.calc(x,null,true);
// Prices: a new purchase price is for the next purchases, or also for the past ones entered at the old one
x=copy(d);let mag=x.products.find(p=>p.id==='mag');mag.cost=800;assert.equal(L.unit(x.entries[0]),800);assert.equal(L.sameBuys(x,mag).length,1);assert.equal(L.sameBuys(x,x.products[2]).length,0);
const before=L.calc(x),next=L.calc(L.reprice(x,mag,900,false)),past=L.reprice(x,mag,900,true),after=L.calc(past);assert.deepEqual([next.cash,next.stock.get('mag').cost],[before.cash,before.stock.get('mag').cost]);
assert.deepEqual([past.products[1].cost,after.cash,after.stock.get('mag').cost,after.margin],[900,before.cash-1000,900*7,before.margin-300]);assert.equal(x.products[1].cost,800);
mag.cost=-1;assert.throws(()=>L.calc(x));mag.cost=1.5;assert.throws(()=>L.calc(x));mag.cost=0;L.calc(x);
// PiLeJe references: each one can become an article
const refs=new Map(Refs.LIST.map(r=>[r.code,r])),forms=new Set(Refs.LIST.map(r=>r.name+' '+r.detail));assert(refs.size>150&&refs.size===Refs.LIST.length&&forms.size===refs.size);
for(const r of refs.values()){assert(L.gtin(r.code)&&L.code(r.code)===r.code&&r.code.length===13,r.code);assert(/^\d/.test(r.detail)&&(r.name+' '+r.detail).length<=70,r.name);L.checkProduct({...P('a',0),name:r.name,detail:Refs.BRAND+', '+r.detail,code:r.code});}
// Files
for(const bad of [b=>b.fx=0,b=>b.brand='autre',b=>b.entries.push(b.entries[0]),b=>b.entries[0].pid='rien',b=>b.products[1].uses={box:-1},b=>b.entries[0].date='2026-02-31',b=>b.products[1].name=' '])assert.throws(()=>{const b=copy(d);bad(b);L.calc(b);});
x=copy(d);x.products[1].name='=TEST';assert(L.csv(x).includes("'=TEST"));
const s=L.split(d);assert.deepEqual(L.apply({...d,entries:[],products:[]},s).entries.map(t=>t.id).sort(),d.entries.map(t=>t.id).sort());
console.log('Calculs, prix, codes-barres, références et sauvegardes : tout est juste.');
