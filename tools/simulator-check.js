'use strict';
/* Only used by tools/simulator.sh: reads a drawn barcode, records an article, then writes what happened to a file. */
addEventListener('load',()=>setTimeout(async()=>{
 const r={};
 try{
  const c=document.createElement('canvas');c.width=700;c.height=300;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,700,300);g.fillStyle='#000';
  const A=['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'],inv=x=>x.replace(/./g,c=>1-c),rev=x=>[...x].reverse().join(''),s='3760123450010',set=['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'][s[0]];
  const bars='101'+[...s.slice(1,7)].map((n,i)=>set[i]==='L'?A[n]:rev(inv(A[n]))).join('')+'01010'+[...s.slice(7)].map(n=>inv(A[n])).join('')+'101';
  [...bars].forEach((b,i)=>{if(b==='1')g.fillRect(100+i*5,50,5,200);});
  r.code=await Scan.read(g.getImageData(0,0,700,300));r.camera=!!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia);r.plugins=Object.keys(Capacitor.Plugins);
  commit(put('products',{id:'essai',name:'Essai magnésium',detail:'90 gélules',icon:'capsule',price:2490,low:2,code:r.code,supply:false,uses:{}}),'Produit ajouté');
  commit(put('entries',{...L.blank('buy','EUR',1),pid:'essai',qty:8,amount:6400}),'Achat enregistré');r.fonts=[...document.fonts].map(f=>f.family+' '+f.status);
  await new Promise(ok=>setTimeout(ok,1500));
 }catch(e){r.error=String(e&&e.stack||e);}
 await Capacitor.Plugins.Filesystem.writeFile({path:'essai.json',data:JSON.stringify(r),directory:'DATA',encoding:'utf8'});
},1500));
