/*
 * Drives the app in a phone-sized browser: PiLeJe references, one scan then a quantity, purchase and sale prices.
 * Codes are typed in the scanner, test-scan.cjs reads them from a camera. Usage: node tools/test-stock.cjs [folder for pictures]
 */
const {chromium,devices}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict'),serve=require('./serve.cjs'),O=process.argv[2];
(async()=>{
 const srv=await serve(),b=await chromium.launch(),{deviceScaleFactor,...phone}=devices['iPhone 15'],bad=[];if(O)fs.mkdirSync(O,{recursive:true});
 const c=await b.newContext({...phone,deviceScaleFactor:1,colorScheme:'light',locale:'fr-FR'}),p=await c.newPage();p.setDefaultTimeout(5000);
 p.on('pageerror',e=>bad.push(e.stack));p.on('console',m=>m.type()==='error'&&bad.push(m.text()));
 const wait=(n=350)=>p.waitForTimeout(n),shot=async n=>{if(O){await wait(450);await p.screenshot({path:`${O}/${n}.png`});}};
 const act=a=>p.locator(`[data-act="${a}"]:visible`).first().click(),save=async()=>{await p.locator('#sheet button[type=submit]').click();await wait();},shut=async()=>{await act('close');await wait();};
 const v=(...k)=>Promise.all(k.map(x=>p.inputValue('#'+x))),title=()=>p.textContent('#sheet-title'),text=s=>p.textContent(s);
 const type=async code=>{await act('scan-type');await p.fill('#typed-code',code);await p.keyboard.press('Enter');await wait(150);};
 const book=()=>p.evaluate(()=>({n:d.products.length,cash:all.cash,value:all.value,stock:Object.fromEntries(all.all.map(a=>[a.p.name,a.q])),cost:Object.fromEntries(d.products.map(p=>[p.name,p.cost])),price:Object.fromEntries(d.products.map(p=>[p.name,p.price])),buys:d.entries.filter(t=>t.kind==='buy').map(t=>[t.qty,t.amount])}));
 await p.goto(srv.url);await wait(700);assert.equal((await book()).n,0);await shot('01-vide');

 // A PiLeJe box is recognised. Prices and quantity are given at once.
 const REF='3401560504828';await act('scan');await shot('02-scan');await type(REF);
 assert.deepEqual(await v('code','name','detail'),[REF,'Lactibiane Référence','PiLeJe, 30 gélules']);assert(await p.isVisible('#known')&&!await p.isVisible('#look'));
 await p.fill('#qty','6');await save();assert.match(await text('.field.wrong .why'),/Prix d’achat obligatoire/);
 await p.fill('#cost','15');await p.fill('#price','25');assert.match(await text('#gain'),/10,00.*40/);await shot('03-reconnu');await save();
 let s=await book();assert.deepEqual([s.n,s.stock['Lactibiane Référence'],s.cash,s.value],[1,6,-9000,9000]);assert.match(await text('.rates'),/15,00.*25,00/);await shot('04-fiche');await shut();

 // The same box again: one scan, then the quantity.
 await act('scan');await type(REF);assert.equal(await title(),'Ajouter du stock');assert.match(await text('#have'),/6.unités en stock/);assert.deepEqual(await v('qty','cost','price'),['1','15,00','25,00']);
 await act('qty:10');await act('step:1');await act('step:1');assert.deepEqual(await v('qty'),['12']);assert.match(await text('#side'),/6 → 18/);assert.match(await text('#sum'),/180,00/);await shot('05-ajout');
 await p.fill('#cost','16,50');await save();s=await book();assert.deepEqual([s.stock['Lactibiane Référence'],s.cost['Lactibiane Référence'],s.value],[18,1650,9000+19800]);
 assert.match(await text('#toast'),/12.unités en plus/);await act('undo');await wait();s=await book();assert.deepEqual([s.stock['Lactibiane Référence'],s.cost['Lactibiane Référence'],s.cash],[6,1500,-9000]);

 // Several boxes in a row.
 await act('scan');await type(REF);await p.fill('#qty','4');await act('again');await wait();assert(await p.isVisible('#scan'));await shot('06-suivant');
 await type('3401560504477');assert.equal((await v('name'))[0],'Lactibiane Référence 10 gélules');await p.fill('#cost','6');await p.fill('#price','9,9');await p.fill('#qty','3');await act('again');await wait();assert(await p.isVisible('#scan'));await act('scan-close');await wait();
 s=await book();assert.deepEqual([s.n,s.stock['Lactibiane Référence'],s.stock['Lactibiane Référence 10 gélules'],s.cash],[2,10,3,-15000-1800]);

 // Prices of an article: next purchases only, then past ones too.
 await act('tab:stock');await p.locator('#articles button').first().click();await p.locator('.rate').first().click();assert(!await p.isVisible('#past'));await p.fill('#cost','14');assert(await p.isVisible('#past'));await shot('07-prix');await save();
 s=await book();assert.deepEqual([s.cost['Lactibiane Référence'],s.cash],[1400,-16800]);
 await p.locator('.rate').first().click();await p.fill('#cost','15');await save();await p.locator('.rate').first().click();await p.fill('#cost','14');await p.fill('#price','26');await act('past:1');await save();
 s=await book();assert.deepEqual([s.cost['Lactibiane Référence'],s.price['Lactibiane Référence'],s.cash,s.value],[1400,2600,-14000-1800,14000+1800]);await shut();
 await act('prices');await shot('08-tous-les-prix');const id=await p.evaluate(()=>d.products[1].id);await p.fill('#in-'+id,'6,5');await p.fill('#to-'+id,'11');await save();s=await book();assert.deepEqual([s.cost['Lactibiane Référence 10 gélules'],s.price['Lactibiane Référence 10 gélules'],s.cash],[650,1100,-15800]);

 // The complete purchase form: by unit, or by lot.
 await act('tab:home');await act('new:buy');assert.equal((await v('amount'))[0],'14,00');await p.fill('#qty','3');assert.match(await text('#sum'),/42,00/);await act('per:1');assert.equal((await v('amount'))[0],'42,00');await p.fill('#amount','100');assert.match(await text('#so'),/33,33/);await shot('09-achat');await save();
 s=await book();assert.deepEqual([s.buys.at(-1),s.cost['Lactibiane Référence'],s.cash],[[3,10000],3333,-25800]);
 await act('tab:journal');await p.locator('#rows button').first().click();assert.equal(await p.getAttribute('[data-act="per:1"]','aria-pressed'),'true');assert.equal((await v('amount'))[0],'100,00');await shut();
 // From the short form to the complete one.
 await act('tab:home');await act('scan');await type(REF);await p.fill('#qty','2');await p.fill('#cost','12');await act('full');assert.deepEqual(await v('qty','amount'),['2','12']);await act('close');await act('yes');await wait();

 // Other uses of the scanner. The choice is kept.
 await act('scan');await act('scan-for:sale');assert.equal(await text('#scan-title'),'Vendre');await type(REF);assert.equal(await title(),'Nouvelle vente');assert.equal((await v('amount'))[0],'26,00');await shut();
 await act('scan');assert.equal(await text('#scan-title'),'Vendre');await act('scan-for:item');await type(REF);assert.equal(await title(),'Lactibiane Référence');await shut();

 // An own name wins over the reference, and an unknown code keeps its number.
 await act('add');await act('scan:stock');await type('3401528537417');await p.fill('#name','');assert.equal((await v('name'))[0],'');await p.fill('#name','Mon nom');assert(!await p.isVisible('#known'));await act('close');await act('yes');await wait();
 const own=await p.evaluate(()=>{for(let i=0;i<10;i++)if(L.gtin('376012345001'+i))return '376012345001'+i;});await act('scan');await type(own);assert(!await p.isVisible('#known'));await p.fill('#name','d3 biane gou');await shot('10-propositions');
 await p.locator('#near button').first().click();const [code,name]=await v('code','name');assert.equal(code,own);assert.equal(name,'D3 Biane gouttes');await act('role:1');assert(!await p.isVisible('#known')&&!await p.isVisible('#price'));await act('close');await act('yes');await wait();

 // The whole list, and an article added from it.
 await act('add');await shot('11-ajouter');await act('refs');await shot('12-references');const total=await p.locator('#refs button').count();assert.equal(total,await p.evaluate(()=>Refs.LIST.length));
 await p.fill('#wanted','lacti ref 30 gel');assert.match(await text('#refs'),/Au catalogue/);await p.fill('#wanted','noctesia 90');assert.equal(await p.locator('#refs button').count(),1);await p.locator('#refs button').first().click();await wait(150);await p.fill('#price','12');await save();
 assert.equal(await title(),'Références PiLeJe');assert.match(await text('#refs'),/Au catalogue/);await p.fill('#wanted','zzz');assert.match(await text('#refs'),/Aucune référence/);await shut();
 assert.equal((await book()).cost['Melioran Noctesia'],undefined);await p.evaluate(()=>{theme=2;mood();});await act('scan');await act('scan-for:stock');await type(REF);await shot('13-nuit');await shut();
 await act('tab:stock');await shot('14-stock');assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);assert.deepEqual(bad,[]);
 console.log('Références, scan puis quantité, prix d’achat et de vente : tout passe.');await b.close();srv.close();
})().catch(e=>{console.error(e);process.exit(1);});
